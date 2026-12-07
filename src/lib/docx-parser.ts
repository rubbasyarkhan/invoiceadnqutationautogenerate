import JSZip from "jszip";
import {
  CompanyProfile,
  DocxColumnRole,
  DocxTableColumn,
  DocumentType,
  ImportedDocxBlueprint,
  TemplateTheme,
} from "@/types";

export interface ParsedDocxResult {
  text: string;
  html: string;
  messages: string[];
  detectedDocType: DocumentType;
  blueprint: ImportedDocxBlueprint;
  extractedCompany: Partial<CompanyProfile>;
  suggestedTemplateName: string;
  primaryColor: string;
  fontFamily: "inter" | "outfit" | "mono" | "serif";
}

interface XmlParagraph {
  text: string;
  align?: "left" | "center" | "right";
  bold: boolean;
  fontSizeHalfPt: number;
  textColor?: string;
  bgColor?: string;
  hasBorder: boolean;
  hasBottomBorder: boolean;
}

interface XmlTableCell {
  text: string;
  lines: string[];
  widthTwips: number;
  gridSpan: number;
  align?: "left" | "center" | "right";
  bold: boolean;
  textColor?: string;
  bgColor?: string;
  hasBorders: boolean;
}

interface XmlTableRow {
  cells: XmlTableCell[];
}

interface XmlTable {
  rows: XmlTableRow[];
  gridWidths: number[];
  borderStyle: "full-grid" | "horizontal" | "minimal";
  borderColor?: string;
}

type DocBlock =
  | { kind: "p"; p: XmlParagraph }
  | { kind: "tbl"; tbl: XmlTable };

function decodeXmlEntities(raw: string): string {
  return raw
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) =>
      String.fromCodePoint(parseInt(hex, 16))
    )
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)));
}

function normalizeHexColor(raw?: string | null): string | undefined {
  if (!raw) return undefined;
  const clean = raw.trim().replace(/^#/, "").toUpperCase();
  if (clean === "AUTO" || clean === "NONE" || clean === "NIL") return undefined;
  if (/^[0-9A-F]{6}$/.test(clean)) {
    return `#${clean}`;
  }
  return undefined;
}

function isNearWhite(hex?: string): boolean {
  if (!hex) return true;
  const c = hex.replace(/^#/, "");
  if (c.length !== 6) return false;
  const r = parseInt(c.slice(0, 2), 16);
  const g = parseInt(c.slice(2, 4), 16);
  const b = parseInt(c.slice(4, 6), 16);
  return r > 242 && g > 242 && b > 242;
}

function isNearBlackOrGray(hex?: string): boolean {
  if (!hex) return true;
  const c = hex.replace(/^#/, "");
  if (c.length !== 6) return true;
  const r = parseInt(c.slice(0, 2), 16);
  const g = parseInt(c.slice(2, 4), 16);
  const b = parseInt(c.slice(4, 6), 16);
  const spread = Math.max(r, g, b) - Math.min(r, g, b);
  return spread < 18 && Math.max(r, g, b) < 90;
}

function isDarkColor(hex?: string): boolean {
  if (!hex) return false;
  const c = hex.replace(/^#/, "");
  if (c.length !== 6) return false;
  const r = parseInt(c.slice(0, 2), 16);
  const g = parseInt(c.slice(2, 4), 16);
  const b = parseInt(c.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance < 0.55;
}

function parseParagraphXml(pXml: string): XmlParagraph {
  // Alignment
  const jcMatch = pXml.match(/<w:jc\b[^>]*w:val="([^"]+)"/i);
  let align: "left" | "center" | "right" | undefined;
  if (jcMatch) {
    const v = jcMatch[1].toLowerCase();
    if (v === "center") align = "center";
    else if (v === "right" || v === "end") align = "right";
    else align = "left";
  }

  // Paragraph shading
  const pPrMatch = pXml.match(/<w:pPr>([\s\S]*?)<\/w:pPr>/);
  const pPr = pPrMatch ? pPrMatch[1] : "";
  const shdMatch = pPr.match(/<w:shd\b[^>]*w:fill="([^"]+)"/i);
  const bgColor = normalizeHexColor(shdMatch?.[1]);

  const hasBorder = /<w:pBdr>[\s\S]*?w:val="(?!none|nil)[^"]+"/i.test(pPr);
  const hasBottomBorder =
    /<w:pBdr>[\s\S]*?<w:bottom\b[^>]*w:val="(?!none|nil)[^"]+"/i.test(pPr);

  // Runs
  let text = "";
  let bold = /<w:b\b(?![^>]*w:val="(?:false|0)")/i.test(pPr);
  let maxSz = 0;
  let firstRunColor: string | undefined;

  const pSzMatch = pPr.match(/<w:sz\b[^>]*w:val="(\d+)"/i);
  if (pSzMatch) maxSz = Math.max(maxSz, parseInt(pSzMatch[1], 10));

  const runRegex = /<w:r\b[^>]*>([\s\S]*?)<\/w:r>/g;
  let rMatch: RegExpExecArray | null;
  while ((rMatch = runRegex.exec(pXml)) !== null) {
    const rBody = rMatch[1];
    if (/<w:b\b(?![^>]*w:val="(?:false|0)")/i.test(rBody)) {
      bold = true;
    }
    const szM = rBody.match(/<w:sz\b[^>]*w:val="(\d+)"/i);
    if (szM) maxSz = Math.max(maxSz, parseInt(szM[1], 10));

    const colM = rBody.match(/<w:color\b[^>]*w:val="([^"]+)"/i);
    const col = normalizeHexColor(colM?.[1]);
    if (col && !firstRunColor) {
      firstRunColor = col;
    }

    const tokenRegex =
      /<w:t(?:\s+[^>]*)?>([\s\S]*?)<\/w:t>|<w:tab\b[^>]*\/>|<w:br\b[^>]*\/>/g;
    let tMatch: RegExpExecArray | null;
    while ((tMatch = tokenRegex.exec(rBody)) !== null) {
      if (tMatch[1] !== undefined) {
        text += decodeXmlEntities(tMatch[1]);
      } else if (tMatch[0].startsWith("<w:tab")) {
        text += "\t";
      } else if (tMatch[0].startsWith("<w:br")) {
        text += "\n";
      }
    }
  }

  // Fallback if text is inside hyperlinks or sdt outside simple <w:r>
  if (!text) {
    const rawTRegex = /<w:t(?:\s+[^>]*)?>([\s\S]*?)<\/w:t>/g;
    let m: RegExpExecArray | null;
    while ((m = rawTRegex.exec(pXml)) !== null) {
      text += decodeXmlEntities(m[1]);
    }
  }

  return {
    text: text.replace(/\u00A0/g, " ").trim(),
    align,
    bold,
    fontSizeHalfPt: maxSz || 22,
    textColor: firstRunColor,
    bgColor: bgColor && !isNearWhite(bgColor) ? bgColor : undefined,
    hasBorder,
    hasBottomBorder,
  };
}

/**
 * Extracts balanced XML tags (<tagName ...>...</tagName>) cleanly even when nested (such as nested <w:tbl>).
 */
function extractTopLevelBlocks(containerXml: string): DocBlock[] {
  const blocks: DocBlock[] = [];
  let idx = 0;

  while (idx < containerXml.length) {
    const nextP = containerXml.indexOf("<w:p", idx);
    const nextTbl = containerXml.indexOf("<w:tbl", idx);

    if (nextP === -1 && nextTbl === -1) break;

    const chooseTbl =
      nextTbl !== -1 && (nextP === -1 || nextTbl < nextP) &&
      (containerXml[nextTbl + 6] === ">" ||
        containerXml[nextTbl + 6] === " " ||
        containerXml[nextTbl + 6] === "\r" ||
        containerXml[nextTbl + 6] === "\n");

    if (chooseTbl) {
      const endTbl = findBalancedEnd(containerXml, nextTbl, "w:tbl");
      if (endTbl === -1) break;
      const tblXml = containerXml.slice(nextTbl, endTbl);
      blocks.push({ kind: "tbl", tbl: parseTableXml(tblXml) });
      idx = endTbl;
    } else if (nextP !== -1) {
      // Make sure it's <w:p> or <w:p ...>, not <w:pPr>
      const ch = containerXml[nextP + 4];
      if (ch !== ">" && ch !== " " && ch !== "/" && ch !== "\r" && ch !== "\n") {
        idx = nextP + 4;
        continue;
      }
      if (containerXml.slice(nextP, nextP + 20).startsWith("<w:p/>")) {
        idx = nextP + 6;
        continue;
      }
      const endP = findBalancedEnd(containerXml, nextP, "w:p");
      if (endP === -1) break;
      const pXml = containerXml.slice(nextP, endP);
      const parsedP = parseParagraphXml(pXml);
      if (parsedP.text) {
        blocks.push({ kind: "p", p: parsedP });
      }
      idx = endP;
    } else {
      break;
    }
  }

  return blocks;
}

function findBalancedEnd(xml: string, startIdx: number, tagName: string): number {
  const openToken = `<${tagName}`;
  const closeToken = `</${tagName}>`;
  let depth = 0;
  let i = startIdx;

  while (i < xml.length) {
    const nextOpen = xml.indexOf(openToken, i);
    const nextClose = xml.indexOf(closeToken, i);

    if (nextClose === -1) return -1;

    if (nextOpen !== -1 && nextOpen < nextClose) {
      const afterCh = xml[nextOpen + openToken.length];
      if (
        afterCh === ">" ||
        afterCh === " " ||
        afterCh === "/" ||
        afterCh === "\r" ||
        afterCh === "\n"
      ) {
        // Check self-closing
        const gt = xml.indexOf(">", nextOpen);
        if (gt !== -1 && xml[gt - 1] === "/") {
          if (depth === 0 && nextOpen === startIdx) return gt + 1;
        } else {
          depth++;
        }
      }
      i = nextOpen + openToken.length;
    } else {
      depth--;
      i = nextClose + closeToken.length;
      if (depth <= 0) return i;
    }
  }

  return -1;
}

function extractBalancedChildren(xml: string, tagName: string): string[] {
  const results: string[] = [];
  const openToken = `<${tagName}`;
  let idx = 0;

  while (idx < xml.length) {
    const pos = xml.indexOf(openToken, idx);
    if (pos === -1) break;
    const after = xml[pos + openToken.length];
    if (
      after !== ">" &&
      after !== " " &&
      after !== "/" &&
      after !== "\r" &&
      after !== "\n"
    ) {
      idx = pos + openToken.length;
      continue;
    }
    const end = findBalancedEnd(xml, pos, tagName);
    if (end === -1) break;
    results.push(xml.slice(pos, end));
    idx = end;
  }

  return results;
}

function parseTableXml(tblXml: string): XmlTable {
  const tblPrMatch = tblXml.match(/<w:tblPr>([\s\S]*?)<\/w:tblPr>/);
  const tblPr = tblPrMatch ? tblPrMatch[1] : "";

  const hasInsideV =
    /<w:insideV\b[^>]*w:val="(?!none|nil)[^"]+"/i.test(tblPr);
  const hasInsideH =
    /<w:insideH\b[^>]*w:val="(?!none|nil)[^"]+"/i.test(tblPr);
  const hasTopOrBottom =
    /<w:(?:top|bottom)\b[^>]*w:val="(?!none|nil)[^"]+"/i.test(tblPr);

  const bdrColorMatch = tblPr.match(
    /<w:(?:top|bottom|insideH|insideV|left|right)\b[^>]*w:color="([^"]+)"/i
  );
  const borderColor = normalizeHexColor(bdrColorMatch?.[1]);

  const gridWidths: number[] = [];
  const tblGridMatch = tblXml.match(/<w:tblGrid>([\s\S]*?)<\/w:tblGrid>/);
  if (tblGridMatch) {
    const colRegex = /<w:gridCol\b[^>]*w:w="(\d+)"/gi;
    let gm: RegExpExecArray | null;
    while ((gm = colRegex.exec(tblGridMatch[1])) !== null) {
      gridWidths.push(parseInt(gm[1], 10));
    }
  }

  // Strip outer <w:tbl> wrapper so extractBalancedChildren finds top-level <w:tr>
  const innerStart = tblXml.indexOf(">") + 1;
  const innerXml = tblXml.slice(innerStart, tblXml.length - "</w:tbl>".length);

  const trXmls = extractBalancedChildren(innerXml, "w:tr");
  let anyCellBorders = false;

  const rows: XmlTableRow[] = trXmls.map((trXml) => {
    const trInner = trXml.slice(
      trXml.indexOf(">") + 1,
      trXml.length - "</w:tr>".length
    );
    const tcXmls = extractBalancedChildren(trInner, "w:tc");

    const cells: XmlTableCell[] = tcXmls.map((tcXml) => {
      const tcPrMatch = tcXml.match(/<w:tcPr>([\s\S]*?)<\/w:tcPr>/);
      const tcPr = tcPrMatch ? tcPrMatch[1] : "";

      const tcWMatch = tcPr.match(/<w:tcW\b[^>]*w:w="(\d+)"/i);
      const widthTwips = tcWMatch ? parseInt(tcWMatch[1], 10) : 0;

      const spanMatch = tcPr.match(/<w:gridSpan\b[^>]*w:val="(\d+)"/i);
      const gridSpan = spanMatch ? Math.max(1, parseInt(spanMatch[1], 10)) : 1;

      const shdMatch = tcPr.match(/<w:shd\b[^>]*w:fill="([^"]+)"/i);
      const cellBg = normalizeHexColor(shdMatch?.[1]);

      const cellHasBorders =
        /<w:tcBorders>[\s\S]*?w:val="(?!none|nil)[^"]+"/i.test(tcPr);
      if (cellHasBorders) anyCellBorders = true;

      const tcInner = tcXml.slice(
        tcXml.indexOf(">") + 1,
        tcXml.length - "</w:tc>".length
      );
      const pXmls = extractBalancedChildren(tcInner, "w:p");
      const parsedPs = pXmls
        .map((p) => parseParagraphXml(p))
        .filter((p) => p.text.length > 0);

      const lines = parsedPs.map((p) => p.text);
      const firstAlign = parsedPs.find((p) => p.align)?.align;
      const anyBold = parsedPs.some((p) => p.bold);
      const firstTextColor = parsedPs.find((p) => p.textColor)?.textColor;
      const pBg = parsedPs.find((p) => p.bgColor)?.bgColor;

      return {
        text: lines.join("\n").trim(),
        lines,
        widthTwips,
        gridSpan,
        align: firstAlign,
        bold: anyBold,
        textColor: firstTextColor,
        bgColor: cellBg || pBg,
        hasBorders: cellHasBorders,
      };
    });

    return { cells };
  });

  let borderStyle: "full-grid" | "horizontal" | "minimal" = "horizontal";
  if (hasInsideV || anyCellBorders) {
    borderStyle = "full-grid";
  } else if (hasInsideH || hasTopOrBottom) {
    borderStyle = "horizontal";
  } else {
    borderStyle = "minimal";
  }

  return {
    rows: rows.filter((r) => r.cells.length > 0),
    gridWidths,
    borderStyle,
    borderColor,
  };
}

function classifyColumnRole(headerText: string, index: number): DocxColumnRole {
  const h = headerText.toLowerCase().replace(/\s+/g, " ").trim();

  if (
    /^(?:s\.?\s*no\.?|sr\.?\s*#?|sr\.?\s*no\.?|sl\.?\s*no\.?|#|no\.?|item\s*#)$/i.test(
      h
    )
  ) {
    return "serial";
  }
  if (
    /\b(?:item\s*code|part\s*(?:no|code|#)|sku|product\s*code|article|cat\s*no|code|serial\s*code)\b/i.test(
      h
    ) &&
    !/description/i.test(h)
  ) {
    return "itemCode";
  }
  if (
    /\b(?:spec|specification|technical|details|dimensions|size)\b/i.test(h) &&
    !/\b(?:description|item|particulars|product|goods)\b/i.test(h)
  ) {
    return "specification";
  }
  if (
    /\b(?:description|particulars|item|product|service|goods|material|work|supply)\b/i.test(
      h
    )
  ) {
    return "description";
  }
  if (
    /^(?:uom|unit|units|measure|packing)$/i.test(h) ||
    (/\buom\b/i.test(h) && !/qty|quantity/i.test(h))
  ) {
    return "unit";
  }
  if (/\b(?:qty|qnty|quantity|dispatched|delivered|ordered|pcs|nos)\b/i.test(h)) {
    return "quantity";
  }
  if (/\b(?:disc|discount|rebate)\b/i.test(h)) {
    return "discount";
  }
  if (/\b(?:gst|vat|sales\s*tax|tax\s*%|tax\s*rate|tax)\b/i.test(h) && !/total\s*incl/i.test(h)) {
    return "tax";
  }
  if (
    /\b(?:unit\s*price|unit\s*rate|rate|price|unit\s*cost|cost)\b/i.test(h) &&
    !/\b(?:total|amount|net|ext)\b/i.test(h)
  ) {
    return "unitPrice";
  }
  if (
    /\b(?:amount|total|line\s*total|net\s*amount|value|ext\.?\s*price|subtotal)\b/i.test(
      h
    )
  ) {
    return "total";
  }
  if (/\b(?:remark|remarks|condition|note|notes|status)\b/i.test(h)) {
    return "remarks";
  }

  if (index === 0 && h.length <= 5) return "serial";
  return "custom";
}

function defaultWidthForRole(role: DocxColumnRole): number {
  switch (role) {
    case "serial":
      return 7;
    case "itemCode":
      return 13;
    case "description":
      return 38;
    case "specification":
      return 20;
    case "quantity":
      return 10;
    case "unit":
      return 9;
    case "unitPrice":
      return 15;
    case "discount":
      return 9;
    case "tax":
      return 9;
    case "total":
      return 17;
    case "remarks":
      return 18;
    default:
      return 12;
  }
}

function defaultAlignForRole(role: DocxColumnRole): "left" | "center" | "right" {
  switch (role) {
    case "serial":
    case "quantity":
    case "unit":
    case "discount":
    case "tax":
      return "center";
    case "unitPrice":
    case "total":
      return "right";
    default:
      return "left";
  }
}

const DOC_TITLE_REGEX =
  /^(?:tax\s+invoice|commercial\s+invoice|sales\s+invoice|proforma\s+invoice|invoice|commercial\s+quotation|price\s+quotation|quotation|price\s+quote|estimate|delivery\s+challan(?:\s*\(dc\))?|delivery\s+note|dispatch\s+challan|challan)$/i;

function detectDocumentType(
  fullText: string,
  headingCandidate: string,
  fileName?: string
): DocumentType {
  const fn = (fileName || "").toLowerCase();
  const h = headingCandidate.toLowerCase();
  const topText = fullText.slice(0, 1200).toLowerCase();

  if (
    /\b(?:delivery\s*challan|dispatch\s*challan|delivery\s*note|gate\s*pass)\b/.test(
      h
    ) ||
    /\b(?:challan|dc)\b/.test(fn) ||
    /\bdelivery\s*challan\b/.test(topText)
  ) {
    return "dc";
  }

  if (
    /\b(?:tax\s*invoice|commercial\s*invoice|sales\s*invoice|proforma\s*invoice|invoice)\b/.test(
      h
    ) ||
    /\b(?:invoice|inv)\b/.test(fn) ||
    /\b(?:tax\s*invoice|invoice\s*no|invoice\s*#)\b/.test(topText)
  ) {
    return "invoice";
  }

  if (
    /\b(?:quotation|quote|estimate|proposal)\b/.test(h) ||
    /\b(?:quotation|quote|qt)\b/.test(fn) ||
    /\b(?:quotation|valid\s*until)\b/.test(topText)
  ) {
    return "quotation";
  }

  return "invoice";
}

function detectFontFamily(stylesXml: string, docXml: string): "inter" | "outfit" | "mono" | "serif" {
  const combined = (stylesXml + "\n" + docXml.slice(0, 8000)).toLowerCase();
  const fontMatches = Array.from(
    combined.matchAll(/w:(?:ascii|hAnsi)="([^"]+)"/gi)
  ).map((m) => m[1]);

  const joined = fontMatches.join(" ");
  if (/\b(?:times|georgia|cambria|garamond|palatino|serif|book\s*antiqua)\b/i.test(joined)) {
    return "serif";
  }
  if (/\b(?:consolas|courier|monaco|lucida\s*console|mono)\b/i.test(joined)) {
    return "mono";
  }
  if (/\b(?:outfit|poppins|montserrat|century\s*gothic|trebuchet|futura)\b/i.test(joined)) {
    return "outfit";
  }
  return "inter";
}

async function extractFirstEmbeddedLogo(zip: JSZip): Promise<string | undefined> {
  const mediaFiles = Object.keys(zip.files).filter((path) =>
    /^word\/media\/.+\.(?:png|jpe?g|gif|webp|svg)$/i.test(path)
  );
  if (mediaFiles.length === 0) return undefined;

  // Sort smaller/first media files (logos are typically image1.png)
  mediaFiles.sort();
  for (const mediaPath of mediaFiles) {
    const entry = zip.files[mediaPath];
    if (!entry) continue;
    const base64 = await entry.async("base64");
    // Keep data URL under ~350KB base64 so localStorage/Firestore stays fast
    if (base64.length > 360000) continue;
    const ext = mediaPath.split(".").pop()?.toLowerCase() || "png";
    const mime =
      ext === "jpg" || ext === "jpeg"
        ? "image/jpeg"
        : ext === "svg"
        ? "image/svg+xml"
        : ext === "gif"
        ? "image/gif"
        : ext === "webp"
        ? "image/webp"
        : "image/png";
    return `data:${mime};base64,${base64}`;
  }

  return undefined;
}

/**
 * High-fidelity OOXML (.docx) template parser & structure extractor.
 * Works identically in Node.js (API route / Vercel serverless) and browser.
 */
export async function parseDocxFile(
  arrayBuffer: ArrayBuffer,
  fileName?: string
): Promise<ParsedDocxResult> {
  const zip = await JSZip.loadAsync(arrayBuffer);

  const docEntry = zip.files["word/document.xml"];
  if (!docEntry) {
    throw new Error(
      "Invalid .docx file: word/document.xml not found. Please upload a valid Microsoft Word (.docx) file."
    );
  }

  const docXml = await docEntry.async("string");
  const stylesXml = zip.files["word/styles.xml"]
    ? await zip.files["word/styles.xml"].async("string")
    : "";

  const headerPaths = Object.keys(zip.files)
    .filter((k) => /^word\/header\d*\.xml$/i.test(k))
    .sort();
  const footerPaths = Object.keys(zip.files)
    .filter((k) => /^word\/footer\d*\.xml$/i.test(k))
    .sort();

  const headerBlocks: DocBlock[] = [];
  for (const hp of headerPaths) {
    const hXml = await zip.files[hp].async("string");
    headerBlocks.push(...extractTopLevelBlocks(hXml));
  }

  const bodyMatch = docXml.match(/<w:body>([\s\S]*?)<\/w:body>/);
  const bodyXml = bodyMatch ? bodyMatch[1] : docXml;
  const bodyBlocks = extractTopLevelBlocks(bodyXml);

  const footerBlocks: DocBlock[] = [];
  for (const fp of footerPaths) {
    const fXml = await zip.files[fp].async("string");
    footerBlocks.push(...extractTopLevelBlocks(fXml));
  }

  const allBlocks: DocBlock[] = [...headerBlocks, ...bodyBlocks];
  const logoDataUrl = await extractFirstEmbeddedLogo(zip);
  const fontFamily = detectFontFamily(stylesXml, docXml);

  // Build plain text & clean HTML preview
  const plainLines: string[] = [];
  const htmlParts: string[] = [];

  for (const b of [...allBlocks, ...footerBlocks]) {
    if (b.kind === "p") {
      plainLines.push(b.p.text);
      htmlParts.push(`<p>${b.p.text}</p>`);
    } else {
      for (const r of b.tbl.rows) {
        const rowLine = r.cells
          .map((c) => c.text.replace(/\n+/g, " "))
          .filter(Boolean)
          .join(" | ");
        if (rowLine) plainLines.push(rowLine);
      }
      const trHtml = b.tbl.rows
        .map(
          (r) =>
            `<tr>${r.cells.map((c) => `<td>${c.text}</td>`).join("")}</tr>`
        )
        .join("");
      htmlParts.push(`<table>${trHtml}</table>`);
    }
  }

  const fullText = plainLines.join("\n");

  // 1. Locate the main Line-Items Table among all tables
  let itemsTableIndexInAll = -1;
  let itemsHeaderRowIdx = 0;
  let bestScore = 0;

  allBlocks.forEach((b, bIdx) => {
    if (b.kind !== "tbl") return;
    const checkRows = Math.min(3, b.tbl.rows.length);
    for (let rIdx = 0; rIdx < checkRows; rIdx++) {
      const row = b.tbl.rows[rIdx];
      if (row.cells.length < 2) continue;
      let score = 0;
      const rolesFound = new Set<DocxColumnRole>();
      row.cells.forEach((cell, cIdx) => {
        const firstLine = (cell.lines[0] || cell.text).trim();
        if (!firstLine || firstLine.length > 45) return;
        const role = classifyColumnRole(firstLine, cIdx);
        if (role !== "custom") {
          score += role === "description" || role === "quantity" || role === "total" ? 3 : 2;
          rolesFound.add(role);
        }
      });
      if (
        rolesFound.size >= 2 &&
        (rolesFound.has("description") || rolesFound.has("quantity")) &&
        score > bestScore
      ) {
        bestScore = score;
        itemsTableIndexInAll = bIdx;
        itemsHeaderRowIdx = rIdx;
      }
    }
  });

  // 2. Detect Heading Title & Style
  let headingTitle = "";
  let titleAlignment: "left" | "center" | "right" = "center";
  let titleStyle: "banner" | "boxed" | "underlined" | "inline-right" = "underlined";
  let headerLayout: "center" | "split" | "banner" = "split";

  const preItemsBlocks =
    itemsTableIndexInAll >= 0
      ? allBlocks.slice(0, itemsTableIndexInAll)
      : allBlocks.slice(0, Math.min(12, allBlocks.length));

  for (const b of preItemsBlocks) {
    if (b.kind === "p") {
      const clean = b.p.text.trim();
      if (DOC_TITLE_REGEX.test(clean)) {
        headingTitle = clean.toUpperCase();
        titleAlignment = b.p.align || "center";
        if (b.p.bgColor) titleStyle = "banner";
        else if (b.p.hasBorder && !b.p.hasBottomBorder) titleStyle = "boxed";
        else if (titleAlignment === "right") titleStyle = "inline-right";
        else titleStyle = "underlined";
        break;
      }
    } else if (b.kind === "tbl") {
      for (const r of b.tbl.rows) {
        for (let ci = 0; ci < r.cells.length; ci++) {
          const c = r.cells[ci];
          for (const ln of c.lines) {
            if (DOC_TITLE_REGEX.test(ln.trim())) {
              headingTitle = ln.trim().toUpperCase();
              if (r.cells.length >= 2 && ci === r.cells.length - 1) {
                titleAlignment = "right";
                titleStyle = c.bgColor ? "banner" : "inline-right";
                headerLayout = "split";
              } else {
                titleAlignment = c.align || "center";
                titleStyle = c.bgColor ? "banner" : c.hasBorders ? "boxed" : "underlined";
              }
              break;
            }
          }
        }
      }
    }
  }

  const detectedDocType = detectDocumentType(fullText, headingTitle, fileName);

  if (!headingTitle) {
    headingTitle =
      detectedDocType === "dc"
        ? "DELIVERY CHALLAN"
        : detectedDocType === "invoice"
        ? "TAX INVOICE"
        : "QUOTATION";
  }

  // Determine top header layout (centered letterhead vs split vs banner)
  const topParagraphs = preItemsBlocks
    .filter((b): b is { kind: "p"; p: XmlParagraph } => b.kind === "p")
    .slice(0, 4);
  if (
    topParagraphs.length >= 2 &&
    topParagraphs.filter((tp) => tp.p.align === "center").length >= 2
  ) {
    headerLayout = "center";
  } else if (topParagraphs[0]?.p.bgColor && isDarkColor(topParagraphs[0].p.bgColor)) {
    headerLayout = "banner";
  }

  // 3. Extract Dominant Accent Color & Table Styling from the .docx
  const candidateColors: string[] = [];
  for (const b of allBlocks) {
    if (b.kind === "p") {
      if (b.p.bgColor && !isNearWhite(b.p.bgColor)) candidateColors.push(b.p.bgColor);
      if (
        b.p.textColor &&
        !isNearWhite(b.p.textColor) &&
        !isNearBlackOrGray(b.p.textColor)
      ) {
        candidateColors.push(b.p.textColor);
      }
    } else {
      if (
        b.tbl.borderColor &&
        !isNearWhite(b.tbl.borderColor) &&
        !isNearBlackOrGray(b.tbl.borderColor)
      ) {
        candidateColors.push(b.tbl.borderColor);
      }
      for (const r of b.tbl.rows.slice(0, 2)) {
        for (const c of r.cells) {
          if (c.bgColor && !isNearWhite(c.bgColor)) {
            candidateColors.push(c.bgColor);
          }
          if (
            c.textColor &&
            !isNearWhite(c.textColor) &&
            !isNearBlackOrGray(c.textColor)
          ) {
            candidateColors.push(c.textColor);
          }
        }
      }
    }
  }

  let primaryColor = candidateColors.find((c) => !isNearBlackOrGray(c)) || candidateColors[0] || "#1E293B";

  // 4. Build Exact Line-Items Columns & Table Styling from the uploaded .docx table
  let columns: DocxTableColumn[] = [];
  let tableBorderStyle: "full-grid" | "horizontal" | "minimal" = "full-grid";
  let tableBorderColor = "#CBD5E1";
  let tableHeaderBg = primaryColor;
  let tableHeaderTextColor = "#FFFFFF";
  let tableStripedRows = false;
  let totalsInTable = false;
  let subtotalLabel = "Sub Total";
  let discountLabel = "Discount";
  let taxLabel = "Sales Tax (GST)";
  let grandTotalLabel =
    detectedDocType === "invoice" ? "Total Payable" : "Grand Total";

  if (itemsTableIndexInAll >= 0) {
    const itemsTblBlock = allBlocks[itemsTableIndexInAll];
    if (itemsTblBlock.kind === "tbl") {
      const tbl = itemsTblBlock.tbl;
      tableBorderStyle = tbl.borderStyle;
      tableBorderColor = tbl.borderColor || (tbl.borderStyle === "full-grid" ? "#94A3B8" : "#CBD5E1");

      const headerRow = tbl.rows[itemsHeaderRowIdx];
      const headerCellBg = headerRow.cells.find((c) => c.bgColor)?.bgColor;

      if (headerCellBg) {
        tableHeaderBg = headerCellBg;
        if (!isNearWhite(headerCellBg) && !isNearBlackOrGray(headerCellBg)) {
          primaryColor = headerCellBg;
        }
        tableHeaderTextColor = isDarkColor(headerCellBg)
          ? "#FFFFFF"
          : headerRow.cells.find((c) => c.textColor)?.textColor || "#0F172A";
      } else if (tbl.borderStyle === "full-grid") {
        // Classic Word bordered table with light/white header row
        tableHeaderBg = "#F1F5F9";
        tableHeaderTextColor = "#0F172A";
      }

      // Compute relative column widths directly from .docx gridWidths or cell widthTwips
      const rawWidths = headerRow.cells.map((c, idx) => {
        if (c.widthTwips > 0) return c.widthTwips;
        if (tbl.gridWidths[idx] > 0) return tbl.gridWidths[idx];
        const role = classifyColumnRole(c.lines[0] || c.text, idx);
        return defaultWidthForRole(role) * 100;
      });
      const totalWidth = rawWidths.reduce((s, w) => s + w, 0) || 100;

      columns = headerRow.cells.map((c, idx) => {
        const headerText =
          (c.lines.join(" ").trim() || `Column ${idx + 1}`).slice(0, 42);
        const role = classifyColumnRole(headerText, idx);
        const widthPercent = Math.max(
          6,
          Math.round((rawWidths[idx] / totalWidth) * 100)
        );
        const align = c.align || defaultAlignForRole(role);

        return {
          id: `col_${idx}_${role}`,
          headerText,
          role,
          widthPercent,
          align,
        };
      });

      // Inspect rows below header for striped shading & in-table summary totals
      const bodyRows = tbl.rows.slice(itemsHeaderRowIdx + 1);
      const shadedBodyRows = bodyRows.filter((r) =>
        r.cells.some((c) => c.bgColor && !isNearWhite(c.bgColor))
      );
      if (shadedBodyRows.length >= 2) {
        tableStripedRows = true;
      }

      for (const r of bodyRows) {
        const joinedRow = r.cells.map((c) => c.text).join(" ");
        if (
          /\b(?:sub\s*total|net\s*total|grand\s*total|total\s*amount|total\s*payable|amount\s*due)\b/i.test(
            joinedRow
          )
        ) {
          totalsInTable = true;
          for (const c of r.cells) {
            const ct = c.text.trim();
            if (/^sub\s*-?\s*total/i.test(ct)) subtotalLabel = ct.replace(/[:\s]+$/, "");
            else if (/\b(?:gst|vat|sales\s*tax|tax)\b/i.test(ct) && ct.length < 30)
              taxLabel = ct.replace(/[:\s]+$/, "");
            else if (/\bdiscount\b/i.test(ct) && ct.length < 25)
              discountLabel = ct.replace(/[:\s]+$/, "");
            else if (
              /\b(?:grand\s*total|net\s*(?:total|payable|amount)|total\s*(?:payable|amount|due))\b/i.test(
                ct
              ) &&
              ct.length < 32
            ) {
              grandTotalLabel = ct.replace(/[:\s]+$/, "");
            }
          }
        }
      }
    }
  }

  // Fallback columns tailored to detectedDocType if the .docx had no table
  if (columns.length === 0) {
    if (detectedDocType === "dc") {
      columns = [
        { id: "col_sr", headerText: "Sr.#", role: "serial", widthPercent: 8, align: "center" },
        { id: "col_code", headerText: "Item Code", role: "itemCode", widthPercent: 16, align: "left" },
        { id: "col_desc", headerText: "Material Description", role: "description", widthPercent: 44, align: "left" },
        { id: "col_qty", headerText: "Qty Delivered", role: "quantity", widthPercent: 14, align: "center" },
        { id: "col_rem", headerText: "Remarks", role: "remarks", widthPercent: 18, align: "left" },
      ];
    } else {
      columns = [
        { id: "col_sr", headerText: "S.No.", role: "serial", widthPercent: 8, align: "center" },
        { id: "col_desc", headerText: "Description", role: "description", widthPercent: 44, align: "left" },
        { id: "col_qty", headerText: "Qty", role: "quantity", widthPercent: 12, align: "center" },
        { id: "col_rate", headerText: "Unit Rate", role: "unitPrice", widthPercent: 17, align: "right" },
        { id: "col_total", headerText: "Amount", role: "total", widthPercent: 19, align: "right" },
      ];
    }
  }

  // 5. Detect Metadata Layout & Exact Field Labels from Pre-Items Blocks
  let metaLayout: "boxed-table" | "two-column" = "two-column";
  let buyerHeadingLabel =
    detectedDocType === "dc"
      ? "DELIVER TO"
      : detectedDocType === "invoice"
      ? "BILL TO"
      : "QUOTATION FOR";
  let docNoLabel =
    detectedDocType === "dc"
      ? "Challan No:"
      : detectedDocType === "invoice"
      ? "Invoice No:"
      : "Quotation No:";
  let dateLabel =
    detectedDocType === "dc"
      ? "Delivery Date:"
      : detectedDocType === "invoice"
      ? "Invoice Date:"
      : "Issue Date:";
  let poLabel = "P.O. / Ref No:";
  let dueOrValidLabel =
    detectedDocType === "dc"
      ? "Dispatch Via:"
      : detectedDocType === "invoice"
      ? "Due Date:"
      : "Valid Until:";

  for (const b of preItemsBlocks) {
    if (b.kind === "tbl") {
      const tblText = b.tbl.rows
        .map((r) => r.cells.map((c) => c.text).join(" "))
        .join("\n");
      if (
        /\b(?:bill\s*to|invoice\s*to|customer|client|buyer|consignee|m\/s|deliver\s*to|invoice\s*no|quotation\s*no|challan\s*no|date)\b/i.test(
          tblText
        )
      ) {
        if (b.tbl.borderStyle === "full-grid") {
          metaLayout = "boxed-table";
        }
      }
    }
  }

  const preText = preItemsBlocks
    .map((b) =>
      b.kind === "p"
        ? b.p.text
        : b.tbl.rows.map((r) => r.cells.map((c) => c.text).join("\n")).join("\n")
    )
    .join("\n");

  const billLabelMatch = preText.match(
    /\b(Bill\s*To|Invoice\s*To|Billed\s*To|Quotation\s*For|Prepared\s*For|Customer\s*Details|Client\s*Details|Consignee|Deliver\s*To|Ship\s*To|M\/s\.?)\b/i
  );
  if (billLabelMatch) {
    buyerHeadingLabel = billLabelMatch[1].toUpperCase();
  }

  const docNoMatch = preText.match(
    /\b((?:Tax\s*)?Invoice\s*(?:No\.?|#|Number)|Quotation\s*(?:No\.?|#|Ref)|Quote\s*(?:No\.?|#)|(?:Delivery\s*)?Challan\s*(?:No\.?|#)|DC\s*(?:No\.?|#))\s*:?/i
  );
  if (docNoMatch) {
    docNoLabel = `${docNoMatch[1].replace(/:$/, "").trim()}:`;
  }

  const dateLabelMatch = preText.match(
    /\b((?:Invoice|Quotation|Issue|Delivery|Dispatch|Billing)\s*Date|Dated)\s*:?/i
  );
  if (dateLabelMatch) {
    dateLabel = `${dateLabelMatch[1].replace(/:$/, "").trim()}:`;
  }

  const poLabelMatch = preText.match(
    /\b(P\.?O\.?\s*(?:No\.?|#|Number)|Purchase\s*Order|Order\s*Ref|Customer\s*Ref)\s*:?/i
  );
  if (poLabelMatch) {
    poLabel = `${poLabelMatch[1].replace(/:$/, "").trim()}:`;
  }

  // 6. Extract Company Info, Bank Details, Terms, Signatures & Footer
  const extractedCompany = extractCompanyAndTerms(allBlocks, footerBlocks, fullText, logoDataUrl);

  const postItemsBlocks =
    itemsTableIndexInAll >= 0 ? allBlocks.slice(itemsTableIndexInAll + 1) : [];
  const signatureColumns = extractSignatureLabels(postItemsBlocks, detectedDocType);

  const footerLines = footerBlocks
    .flatMap((b) =>
      b.kind === "p"
        ? [b.p.text]
        : b.tbl.rows.map((r) => r.cells.map((c) => c.text).filter(Boolean).join("  •  "))
    )
    .map((l) => l.trim())
    .filter((l) => l.length > 0)
    .slice(0, 3);

  const blueprint: ImportedDocxBlueprint = {
    headingTitle,
    headerLayout,
    titleStyle,
    titleAlignment,
    logoDataUrl,
    metaLayout,
    buyerHeadingLabel,
    docNoLabel,
    dateLabel,
    poLabel,
    dueOrValidLabel,
    tableBorderStyle,
    tableBorderColor,
    tableHeaderBg,
    tableHeaderTextColor,
    tableStripedRows,
    columns,
    totalsInTable,
    subtotalLabel,
    discountLabel,
    taxLabel,
    grandTotalLabel,
    amountInWordsLabel: "Amount in Words:",
    signatureColumns,
    footerLines,
  };

  const typeDisplay =
    detectedDocType === "dc"
      ? "Delivery Challan"
      : detectedDocType === "invoice"
      ? "Invoice"
      : "Quotation";
  const cleanFileStem = fileName
    ? fileName.replace(/\.docx?$/i, "").replace(/[_-]+/g, " ").trim()
    : "";
  const suggestedTemplateName = extractedCompany.name
    ? `${extractedCompany.name} — ${typeDisplay} (.docx)`
    : cleanFileStem
    ? `${cleanFileStem} (${typeDisplay})`
    : `Uploaded ${typeDisplay} Template`;

  return {
    text: fullText,
    html: htmlParts.join("\n"),
    messages: [],
    detectedDocType,
    blueprint,
    extractedCompany,
    suggestedTemplateName,
    primaryColor,
    fontFamily,
  };
}

function extractCompanyAndTerms(
  allBlocks: DocBlock[],
  footerBlocks: DocBlock[],
  fullText: string,
  logoDataUrl?: string
): Partial<CompanyProfile> {
  const candidateHeaderLines: string[] = [];

  for (const b of allBlocks.slice(0, 8)) {
    if (b.kind === "p") {
      candidateHeaderLines.push(...b.p.text.split("\n").map((l) => l.trim()));
    } else {
      for (const r of b.tbl.rows.slice(0, 2)) {
        for (const c of r.cells) {
          candidateHeaderLines.push(...c.lines.map((l) => l.trim()));
        }
      }
    }
  }

  const filteredTopLines = candidateHeaderLines.filter(
    (l) =>
      l.length >= 3 &&
      l.length <= 85 &&
      !DOC_TITLE_REGEX.test(l) &&
      !/^(?:bill\s*to|invoice\s*(?:to|no|date|#)|quotation\s*(?:for|no|date|#)|challan\s*(?:no|date)|date\s*:|ntn\s*:|strn\s*:|tel\s*:|phone\s*:|email\s*:|m\/s\b|customer\b|buyer\b)/i.test(
        l
      ) &&
      !/\{\{.*\}\}/.test(l)
  );

  const companyName = filteredTopLines[0] || "Your Business Profile";
  const secondLine = filteredTopLines[1] || "";
  const tagline =
    secondLine &&
    secondLine.length <= 75 &&
    !/\b(?:plot|street|road|suite|office|floor|lahore|karachi|islamabad|\d{4,})\b/i.test(
      secondLine
    )
      ? secondLine
      : "";

  const addressLine = filteredTopLines.find(
    (l, i) =>
      i > 0 &&
      l !== tagline &&
      /\b(?:plot|street|st\.?|road|rd\.?|avenue|ave|phase|sector|block|suite|office|floor|plaza|building|industrial\s+(?:area|estate|zone)|estate|town|city|lahore|karachi|islamabad|rawalpindi|faisalabad|multan|peshawar)\b/i.test(
        l
      )
  );

  const combinedText =
    fullText +
    "\n" +
    footerBlocks
      .map((b) =>
        b.kind === "p"
          ? b.p.text
          : b.tbl.rows.map((r) => r.cells.map((c) => c.text).join(" ")).join(" ")
      )
      .join("\n");

  const phoneMatch = combinedText.match(
    /(?:\+\d{1,3}[\s-]?)?(?:\(?\d{2,4}\)?[\s-]?)?\d{3,4}[\s-]?\d{4,7}/
  );
  const emailMatch = combinedText.match(
    /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/
  );
  const ntnMatch = combinedText.match(/\bNTN[\s#:-]*([A-Z0-9-]{6,14})/i);
  const strnMatch = combinedText.match(/\bSTRN[\s#:-]*([A-Z0-9-]{6,18})/i);
  const websiteMatch = combinedText.match(
    /\b(?:https?:\/\/|www\.)[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}\b/i
  );

  // Bank Details Extraction
  const bankNameMatch = combinedText.match(
    /\b([A-Z][A-Za-z& ]+(?:Bank|Islamic|Microfinance)(?:\s+Ltd\.?|\s+Limited)?)\b/
  );
  const ibanMatch = combinedText.match(/\b([A-Z]{2}\d{2}[A-Z0-9]{12,26})\b/);
  const accNoMatch = combinedText.match(
    /\b(?:Account\s*(?:No\.?|#|Number)|A\/C\s*(?:No\.?|#)?)\s*[:=-]?\s*([0-9-]{7,24})/i
  );
  const accTitleMatch = combinedText.match(
    /\b(?:Account\s*Title|Beneficiary)\s*[:=-]?\s*([^\n|]{3,55})/i
  );

  const bankDetails =
    bankNameMatch || ibanMatch || accNoMatch
      ? {
          bankName: bankNameMatch?.[1]?.trim(),
          accountTitle: accTitleMatch?.[1]?.trim() || companyName,
          accountNumber: accNoMatch?.[1]?.trim(),
          iban: ibanMatch?.[1]?.trim(),
        }
      : undefined;

  // Terms & Notes Extraction
  const lines = fullText
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  const defaultTerms: string[] = [];
  let inTermsSection = false;

  for (const line of lines) {
    if (/^(?:terms\s*(?:&|and)\s*conditions|terms\s*:|conditions\s*:)/i.test(line)) {
      inTermsSection = true;
      continue;
    }
    if (inTermsSection) {
      if (
        /^(?:authorized|prepared\s*by|signature|received\s*by|thank\s*you)/i.test(
          line
        )
      ) {
        inTermsSection = false;
        continue;
      }
      if (line.length >= 8 && line.length <= 180) {
        defaultTerms.push(line.replace(/^(?:\d+[.)]|[-•*])\s*/, ""));
      }
    } else if (
      /\b(?:validity|payment\s*terms|advance|warranty|goods\s*once\s*sold|delivery\s*within)\b/i.test(
        line
      ) &&
      line.length <= 160
    ) {
      defaultTerms.push(line.replace(/^(?:\d+[.)]|[-•*])\s*/, ""));
    }
  }

  const noteLine = lines.find((l) =>
    /\b(?:thank\s*you\s*for|please\s*feel\s*free|note\s*:|remarks\s*:)/i.test(l)
  );

  return {
    name: companyName,
    tagline: tagline || undefined,
    logoUrl: logoDataUrl,
    phone: phoneMatch ? phoneMatch[0].trim() : undefined,
    whatsapp: phoneMatch ? phoneMatch[0].trim() : undefined,
    email: emailMatch ? emailMatch[0].trim() : undefined,
    website: websiteMatch ? websiteMatch[0].trim() : undefined,
    address: addressLine || undefined,
    ntnNumber: ntnMatch ? ntnMatch[1].trim() : undefined,
    strnNumber: strnMatch ? strnMatch[1].trim() : undefined,
    bankDetails,
    defaultTerms:
      defaultTerms.length > 0 ? Array.from(new Set(defaultTerms)).slice(0, 6) : undefined,
    defaultNotes: noteLine ? noteLine.replace(/^(?:note|remarks)\s*:\s*/i, "") : undefined,
  };
}

function extractSignatureLabels(
  postItemsBlocks: DocBlock[],
  docType: DocumentType
): string[] {
  const found: string[] = [];
  for (const b of postItemsBlocks) {
    const texts =
      b.kind === "p"
        ? [b.p.text]
        : b.tbl.rows.flatMap((r) => r.cells.map((c) => c.lines[c.lines.length - 1] || c.text));
    for (const t of texts) {
      const clean = t.replace(/[_\-.]{3,}/g, "").trim();
      if (
        clean.length >= 4 &&
        clean.length <= 36 &&
        /\b(?:prepared\s*by|checked\s*by|approved\s*by|authorized\s*sign(?:atory|ature)|receiver(?:'s)?\s*sign(?:ature)?|received\s*by|dispatched\s*by|driver(?:'s)?\s*sign(?:ature)?|customer\s*sign(?:ature)?|for\s+[A-Z])/i.test(
          clean
        )
      ) {
        found.push(clean);
      }
    }
  }

  const unique = Array.from(new Set(found)).slice(0, 3);
  if (unique.length >= 2) return unique;

  if (docType === "dc") {
    return ["Prepared / Dispatched By", "Carrier / Driver", "Received By (Sign & Stamp)"];
  }
  return ["Prepared By", "Authorized Signatory"];
}

/**
 * Builds a complete custom-imported TemplateTheme & CompanyProfile directly from ParsedDocxResult.
 */
export function buildImportedTemplateAndCompany(
  parsed: ParsedDocxResult,
  options?: {
    overrideDocType?: DocumentType;
    existingCompany?: CompanyProfile;
    fileName?: string;
  }
): {
  template: TemplateTheme;
  company: CompanyProfile;
} {
  const targetDocType = options?.overrideDocType || parsed.detectedDocType;
  const typeLabel =
    targetDocType === "dc"
      ? "Delivery Challan"
      : targetDocType === "invoice"
      ? "Invoice"
      : "Quotation";

  const baseComp = options?.existingCompany;
  const companyId = baseComp?.id || `comp_${Date.now()}`;

  const company: CompanyProfile = baseComp
    ? {
        ...baseComp,
        logoUrl: baseComp.logoUrl || parsed.extractedCompany.logoUrl,
        bankDetails: baseComp.bankDetails || parsed.extractedCompany.bankDetails,
        updatedAt: Date.now(),
      }
    : {
        id: companyId,
        name: parsed.extractedCompany.name || "Imported Business Profile",
        tagline: parsed.extractedCompany.tagline || "",
        logoUrl: parsed.extractedCompany.logoUrl,
        email: parsed.extractedCompany.email || "",
        phone: parsed.extractedCompany.phone || "",
        whatsapp: parsed.extractedCompany.whatsapp || "",
        website: parsed.extractedCompany.website || "",
        address: parsed.extractedCompany.address || "",
        city: "Pakistan",
        ntnNumber: parsed.extractedCompany.ntnNumber || "",
        strnNumber: parsed.extractedCompany.strnNumber || "",
        bankDetails: parsed.extractedCompany.bankDetails,
        signatoryTitle: "Authorized Signatory",
        defaultNotes:
          parsed.extractedCompany.defaultNotes ||
          "Thank you for your valued business.",
        defaultTerms: parsed.extractedCompany.defaultTerms || [
          "Payment due as per agreed commercial terms.",
          "Please quote the document reference number on all correspondence.",
        ],
        defaultCurrency: "PKR",
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };

  const adjustedBlueprint: ImportedDocxBlueprint = {
    ...parsed.blueprint,
    headingTitle:
      options?.overrideDocType && options.overrideDocType !== parsed.detectedDocType
        ? targetDocType === "dc"
          ? "DELIVERY CHALLAN"
          : targetDocType === "invoice"
          ? "TAX INVOICE"
          : "QUOTATION"
        : parsed.blueprint.headingTitle,
  };

  const roles = new Set(adjustedBlueprint.columns.map((c) => c.role));
  const templateId = `custom_${targetDocType}_${Date.now()}`;

  const template: TemplateTheme = {
    id: templateId,
    name: baseComp
      ? `${company.name} — ${typeLabel} Template`
      : parsed.suggestedTemplateName,
    description: `Uploaded ${typeLabel} template from "${
      options?.fileName || "document.docx"
    }" — preserves ${adjustedBlueprint.columns.length} table columns (${adjustedBlueprint.columns
      .map((c) => c.headerText)
      .join(", ")}), headings & formatting.`,
    companyId: company.id,
    targetDocType,
    isCustomImported: true,
    layout: "custom-imported",
    primaryColor: parsed.primaryColor,
    secondaryColor: "#0f172a",
    accentColor: parsed.primaryColor,
    fontFamily: parsed.fontFamily,
    showLogo: Boolean(company.logoUrl || adjustedBlueprint.logoDataUrl || true),
    showItemCode: roles.has("itemCode"),
    showSpecifications: roles.has("specification") || roles.has("description"),
    showUnit: roles.has("unit"),
    showLineDiscount: roles.has("discount"),
    showLineTax: roles.has("tax"),
    showAmountInWords: targetDocType !== "dc",
    showBankDetails:
      targetDocType === "invoice" || Boolean(company.bankDetails?.bankName),
    showSignatureStamp: true,
    showTerms: targetDocType !== "dc" || Boolean(parsed.extractedCompany.defaultTerms?.length),
    docxBlueprint: adjustedBlueprint,
    importedMetadata: {
      sourceFileName: options?.fileName || "template.docx",
      detectedColumns: adjustedBlueprint.columns.map((c) => c.headerText),
      detectedTerms: company.defaultTerms,
      parsedAt: Date.now(),
    },
  };

  // Link this uploaded template slot directly onto the company profile
  company.linkedTemplates = {
    ...(company.linkedTemplates || {}),
    [targetDocType]: template.id,
  };

  return { template, company };
}
