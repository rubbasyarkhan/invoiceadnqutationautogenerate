import JSZip from "jszip";
import {
  CompanyProfile,
  DocxColumnRole,
  DocxEmbeddedImage,
  DocxRichParagraph,
  DocxTableColumn,
  DocxVisualBlock,
  DocxVisualParagraph,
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
  rawTextWithLeadingSpaces: string;
  align?: "left" | "center" | "right";
  bold: boolean;
  italic: boolean;
  underline: boolean;
  fontSizeHalfPt: number;
  indentPx: number;
  textColor?: string;
  bgColor?: string;
  hasBorder: boolean;
  hasBottomBorder: boolean;
  images: DocxEmbeddedImage[];
}

interface XmlTableCell {
  text: string;
  lines: string[];
  paragraphs: XmlParagraph[];
  widthTwips: number;
  gridSpan: number;
  align?: "left" | "center" | "right";
  bold: boolean;
  textColor?: string;
  bgColor?: string;
  hasBorders: boolean;
  images: DocxEmbeddedImage[];
}

interface XmlTableRow {
  cells: XmlTableCell[];
  heightTwips: number;
}

interface XmlTable {
  rows: XmlTableRow[];
  gridWidths: number[];
  borderStyle: "full-grid" | "horizontal" | "minimal";
  hasInsideH: boolean;
  hasInsideV: boolean;
  hasOuterFrame: boolean;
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

function parseHexRgb(hex?: string): [number, number, number] | null {
  if (!hex) return null;
  const c = hex.replace(/^#/, "");
  if (c.length !== 6) return null;
  return [
    parseInt(c.slice(0, 2), 16),
    parseInt(c.slice(2, 4), 16),
    parseInt(c.slice(4, 6), 16),
  ];
}

function isNearWhite(hex?: string): boolean {
  const rgb = parseHexRgb(hex);
  if (!rgb) return true;
  return rgb[0] > 240 && rgb[1] > 240 && rgb[2] > 240;
}

/**
 * True for ALL achromatic greys (from black #000000 through mid-grey #808080 to light grey #E5E5E5).
 * Prevents light-grey Word header text (#D9D9D9) from ever being mistaken for a brand color!
 */
function isAchromaticGray(hex?: string): boolean {
  const rgb = parseHexRgb(hex);
  if (!rgb) return true;
  const spread = Math.max(...rgb) - Math.min(...rgb);
  return spread < 24;
}

function getLuminance(hex?: string): number {
  const rgb = parseHexRgb(hex);
  if (!rgb) return 0;
  return (0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]) / 255;
}

function isDarkColor(hex?: string): boolean {
  return getLuminance(hex) < 0.55;
}

function isVibrantBrandColor(hex?: string): boolean {
  if (!hex || isNearWhite(hex) || isAchromaticGray(hex)) return false;
  // Must not be pastel/washed-out on white paper
  return getLuminance(hex) < 0.65;
}

/**
 * Strips <mc:Fallback>...</mc:Fallback> blocks so Word AlternateContent
 * never duplicates shapes, images, or textboxes.
 */
function stripMcFallback(xml: string): string {
  return xml.replace(/<mc:Fallback\b[^>]*>[\s\S]*?<\/mc:Fallback>/gi, "");
}

function extractImagesFromFragment(
  xmlFragment: string,
  relsMap: Record<string, string>,
  align?: "left" | "center" | "right"
): DocxEmbeddedImage[] {
  const images: DocxEmbeddedImage[] = [];

  // 1. DrawingML (<w:drawing> ... <wp:extent cx="..." cy="..."/> ... r:embed="rId...")
  const drawingRegex = /<w:drawing\b[^>]*>([\s\S]*?)<\/w:drawing>/gi;
  let dm: RegExpExecArray | null;
  while ((dm = drawingRegex.exec(xmlFragment)) !== null) {
    const dBody = dm[1];
    const blipMatch = dBody.match(/\br:(?:embed|link)="([^"]+)"/i);
    const rId = blipMatch?.[1];
    const dataUrl = rId ? relsMap[rId] : undefined;
    if (!dataUrl) continue;

    const extMatch = dBody.match(/<wp:extent\b[^>]*cx="(\d+)"[^>]*cy="(\d+)"/i);
    // 1 CSS px = 9525 EMUs (914400 EMUs per inch / 96 dpi)
    const widthPx = extMatch
      ? Math.round(parseInt(extMatch[1], 10) / 9525)
      : undefined;
    const heightPx = extMatch
      ? Math.round(parseInt(extMatch[2], 10) / 9525)
      : undefined;

    images.push({
      dataUrl,
      widthPx,
      heightPx,
      align,
      isBanner: widthPx ? widthPx >= 240 : true,
    });
  }

  // 2. Legacy VML (<w:pict> ... <v:shape style="width:...pt;height:...pt"> ... <v:imagedata r:id="rId..."/>)
  const pictRegex = /<w:pict\b[^>]*>([\s\S]*?)<\/w:pict>/gi;
  let pm: RegExpExecArray | null;
  while ((pm = pictRegex.exec(xmlFragment)) !== null) {
    const pBody = pm[1];
    const imgMatch = pBody.match(/<v:imagedata\b[^>]*\br:(?:id|href)="([^"]+)"/i);
    const rId = imgMatch?.[1];
    const dataUrl = rId ? relsMap[rId] : undefined;
    if (!dataUrl) continue;

    let widthPx: number | undefined;
    let heightPx: number | undefined;
    const wMatch = pBody.match(/width\s*:\s*([\d.]+)\s*(pt|px|in)/i);
    const hMatch = pBody.match(/height\s*:\s*([\d.]+)\s*(pt|px|in)/i);
    if (wMatch) {
      const val = parseFloat(wMatch[1]);
      const unit = wMatch[2].toLowerCase();
      widthPx = Math.round(unit === "in" ? val * 96 : unit === "pt" ? val * 1.333 : val);
    }
    if (hMatch) {
      const val = parseFloat(hMatch[1]);
      const unit = hMatch[2].toLowerCase();
      heightPx = Math.round(unit === "in" ? val * 96 : unit === "pt" ? val * 1.333 : val);
    }

    images.push({
      dataUrl,
      widthPx,
      heightPx,
      align,
      isBanner: widthPx ? widthPx >= 240 : true,
    });
  }

  return images;
}

function parseParagraphXml(
  pXml: string,
  relsMap: Record<string, string>
): XmlParagraph {
  const pPrMatch = pXml.match(/<w:pPr>([\s\S]*?)<\/w:pPr>/);
  const pPr = pPrMatch ? pPrMatch[1] : "";

  // Alignment
  const jcMatch = pPr.match(/<w:jc\b[^>]*w:val="([^"]+)"/i);
  let align: "left" | "center" | "right" | undefined;
  if (jcMatch) {
    const v = jcMatch[1].toLowerCase();
    if (v === "center") align = "center";
    else if (v === "right" || v === "end") align = "right";
    else align = "left";
  }

  // Indentation (<w:ind w:left="720"/> -> 720 twips = 48px)
  let indentPx = 0;
  const indMatch = pPr.match(/<w:ind\b[^>]*w:(?:left|start)="(\d+)"/i);
  if (indMatch) {
    indentPx = Math.min(180, Math.round(parseInt(indMatch[1], 10) / 15));
  }

  // Paragraph shading & borders
  const shdMatch = pPr.match(/<w:shd\b[^>]*w:fill="([^"]+)"/i);
  const bgColor = normalizeHexColor(shdMatch?.[1]);

  const hasBorder = /<w:pBdr>[\s\S]*?w:val="(?!none|nil)[^"]+"/i.test(pPr);
  const hasBottomBorder =
    /<w:pBdr>[\s\S]*?<w:bottom\b[^>]*w:val="(?!none|nil)[^"]+"/i.test(pPr) &&
    !/<w:pBdr>[\s\S]*?<w:top\b[^>]*w:val="(?!none|nil)[^"]+"/i.test(pPr);

  const images = extractImagesFromFragment(pXml, relsMap, align);

  // Extract runs (avoiding nested <w:txbxContent> confusion by scanning all <w:r> and <a:r>)
  let rawText = "";
  let bold = /<w:b\b(?![^>]*w:val="(?:false|0)")/i.test(pPr);
  let italic = /<w:i\b(?![^>]*w:val="(?:false|0)")/i.test(pPr);
  let underline = /<w:u\b(?![^>]*w:val="(?:none|false|0)")/i.test(pPr);
  let maxSz = 0;
  let firstRunColor: string | undefined;

  const pSzMatch = pPr.match(/<w:sz\b[^>]*w:val="(\d+)"/i);
  if (pSzMatch) maxSz = Math.max(maxSz, parseInt(pSzMatch[1], 10));

  // Scan run properties across pXml
  if (/<w:b\b(?![^>]*w:val="(?:false|0)")/i.test(pXml)) bold = true;
  if (/<w:i\b(?![^>]*w:val="(?:false|0)")/i.test(pXml)) italic = true;
  if (/<w:u\b(?![^>]*w:val="(?:none|false|0)")/i.test(pXml)) underline = true;

  for (const szM of pXml.matchAll(/<w:sz\b[^>]*w:val="(\d+)"/gi)) {
    maxSz = Math.max(maxSz, parseInt(szM[1], 10));
  }
  for (const colM of pXml.matchAll(/<w:color\b[^>]*w:val="([^"]+)"/gi)) {
    const col = normalizeHexColor(colM[1]);
    if (col && !firstRunColor) {
      firstRunColor = col;
    }
  }

  // Extract all text tokens in document order (<w:t>, <w:tab/>, <w:br/>)
  const tokenRegex =
    /<w:t(?:\s+[^>]*)?>([\s\S]*?)<\/w:t>|<w:tab\b[^>]*\/>|<w:br\b[^>]*\/>/g;
  let tMatch: RegExpExecArray | null;
  while ((tMatch = tokenRegex.exec(pXml)) !== null) {
    if (tMatch[1] !== undefined) {
      rawText += decodeXmlEntities(tMatch[1]);
    } else if (tMatch[0].startsWith("<w:tab")) {
      rawText += "\t";
    } else if (tMatch[0].startsWith("<w:br")) {
      rawText += "\n";
    }
  }

  // Also capture DrawingML shape text (<a:t>) if not already present via <w:t>
  if (/<a:t(?:\s+[^>]*)?>/i.test(pXml)) {
    const aTokens: string[] = [];
    for (const am of pXml.matchAll(/<a:t(?:\s+[^>]*)?>([\s\S]*?)<\/a:t>/gi)) {
      const piece = decodeXmlEntities(am[1]).trim();
      if (piece && !rawText.includes(piece)) {
        aTokens.push(piece);
      }
    }
    if (aTokens.length > 0) {
      rawText = rawText
        ? `${rawText}\t${aTokens.join(" ")}`
        : aTokens.join(" ");
    }
  }

  const normalizedSpaces = rawText.replace(/\u00A0/g, " ");
  const leadingSpacesMatch = normalizedSpaces.match(/^([ \t]+)/);
  if (leadingSpacesMatch) {
    const spaceCount = leadingSpacesMatch[1].replace(/\t/g, "    ").length;
    indentPx = Math.min(180, indentPx + spaceCount * 6);
  }

  return {
    text: normalizedSpaces.trim(),
    rawTextWithLeadingSpaces: normalizedSpaces,
    align,
    bold,
    italic,
    underline,
    fontSizeHalfPt: maxSz || 22,
    indentPx,
    textColor: firstRunColor,
    bgColor: bgColor && !isNearWhite(bgColor) ? bgColor : undefined,
    hasBorder,
    hasBottomBorder,
    images,
  };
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

function extractTopLevelBlocks(
  rawContainerXml: string,
  relsMap: Record<string, string>
): DocBlock[] {
  const containerXml = stripMcFallback(rawContainerXml);
  const blocks: DocBlock[] = [];
  let idx = 0;

  while (idx < containerXml.length) {
    const nextP = containerXml.indexOf("<w:p", idx);
    const nextTbl = containerXml.indexOf("<w:tbl", idx);

    if (nextP === -1 && nextTbl === -1) break;

    const chooseTbl =
      nextTbl !== -1 &&
      (nextP === -1 || nextTbl < nextP) &&
      (containerXml[nextTbl + 6] === ">" ||
        containerXml[nextTbl + 6] === " " ||
        containerXml[nextTbl + 6] === "\r" ||
        containerXml[nextTbl + 6] === "\n");

    if (chooseTbl) {
      const endTbl = findBalancedEnd(containerXml, nextTbl, "w:tbl");
      if (endTbl === -1) break;
      const tblXml = containerXml.slice(nextTbl, endTbl);
      blocks.push({ kind: "tbl", tbl: parseTableXml(tblXml, relsMap) });
      idx = endTbl;
    } else if (nextP !== -1) {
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
      const parsedP = parseParagraphXml(pXml, relsMap);
      if (parsedP.text || parsedP.images.length > 0) {
        blocks.push({ kind: "p", p: parsedP });
      }
      idx = endP;
    } else {
      break;
    }
  }

  return blocks;
}

function parseTableXml(
  tblXml: string,
  relsMap: Record<string, string>
): XmlTable {
  const tblPrMatch = tblXml.match(/<w:tblPr>([\s\S]*?)<\/w:tblPr>/);
  const tblPr = tblPrMatch ? tblPrMatch[1] : "";

  let hasInsideV = /<w:insideV\b[^>]*w:val="(?!none|nil)[^"]+"/i.test(tblPr);
  let hasInsideH = /<w:insideH\b[^>]*w:val="(?!none|nil)[^"]+"/i.test(tblPr);
  let hasOuterFrame =
    /<w:(?:top|bottom|left|right)\b[^>]*w:val="(?!none|nil)[^"]+"/i.test(tblPr);

  // Word's built-in "TableGrid" style implies full 1px black grid borders unless overridden
  if (/<w:tblStyle\b[^>]*w:val="TableGrid"/i.test(tblPr)) {
    if (!/<w:insideV\b[^>]*w:val="(?:none|nil)"/i.test(tblPr)) hasInsideV = true;
    if (!/<w:insideH\b[^>]*w:val="(?:none|nil)"/i.test(tblPr)) hasInsideH = true;
    hasOuterFrame = true;
  }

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

  const innerStart = tblXml.indexOf(">") + 1;
  const innerXml = tblXml.slice(innerStart, tblXml.length - "</w:tbl>".length);

  const trXmls = extractBalancedChildren(innerXml, "w:tr");
  let anyCellVerticalBorders = false;
  let anyCellBorders = false;

  const rows: XmlTableRow[] = trXmls.map((trXml) => {
    const trPrMatch = trXml.match(/<w:trPr>([\s\S]*?)<\/w:trPr>/);
    const trHeightM = trPrMatch?.[1]?.match(/<w:trHeight\b[^>]*w:val="(\d+)"/i);
    const heightTwips = trHeightM ? parseInt(trHeightM[1], 10) : 0;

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
      if (
        /<w:tcBorders>[\s\S]*?<w:(?:left|right)\b[^>]*w:val="(?!none|nil)[^"]+"/i.test(
          tcPr
        )
      ) {
        anyCellVerticalBorders = true;
      }

      const tcInner = tcXml.slice(
        tcXml.indexOf(">") + 1,
        tcXml.length - "</w:tc>".length
      );
      const pXmls = extractBalancedChildren(tcInner, "w:p");
      const parsedPs = pXmls
        .map((p) => parseParagraphXml(p, relsMap))
        .filter((p) => p.text.length > 0 || p.images.length > 0);

      const lines = parsedPs.map((p) => p.text).filter(Boolean);
      const images = parsedPs.flatMap((p) => p.images);
      const firstAlign = parsedPs.find((p) => p.align)?.align;
      const anyBold = parsedPs.some((p) => p.bold);
      const firstTextColor = parsedPs.find((p) => p.textColor)?.textColor;
      const pBg = parsedPs.find((p) => p.bgColor)?.bgColor;
      const finalBg = cellBg && !isNearWhite(cellBg) ? cellBg : pBg;

      return {
        text: lines.join("\n").trim(),
        lines,
        paragraphs: parsedPs,
        widthTwips,
        gridSpan,
        align: firstAlign,
        bold: anyBold,
        textColor: firstTextColor,
        bgColor: finalBg,
        hasBorders: cellHasBorders,
        images,
      };
    });

    return { cells, heightTwips };
  });

  if (anyCellVerticalBorders) hasInsideV = true;
  if (anyCellBorders) hasOuterFrame = true;

  let borderStyle: "full-grid" | "horizontal" | "minimal" = "horizontal";
  if (hasInsideV || anyCellBorders) {
    borderStyle = "full-grid";
  } else if (hasInsideH || hasOuterFrame) {
    borderStyle = "horizontal";
  } else {
    borderStyle = "minimal";
  }

  return {
    rows: rows.filter((r) => r.cells.length > 0),
    gridWidths,
    borderStyle,
    hasInsideH,
    hasInsideV,
    hasOuterFrame,
    borderColor,
  };
}

function classifyColumnRole(headerText: string, index: number): DocxColumnRole {
  const h = headerText.toLowerCase().replace(/\s+/g, " ").trim();

  if (
    /^(?:s\s*\/\s*no\.?|s\.?\s*no\.?|sr\.?\s*#?|sr\.?\s*no\.?|sl\.?\s*no\.?|#|no\.?|item\s*#)$/i.test(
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
  if (
    /\b(?:gst|vat|sales\s*tax|tax\s*%|tax\s*rate|tax)\b/i.test(h) &&
    !/total\s*incl/i.test(h)
  ) {
    return "tax";
  }
  if (
    /\b(?:unit\s*price|unit\s*rate|offer\s*price|rate|price|unit\s*cost|cost)\b/i.test(
      h
    ) &&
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
      return 8;
    case "itemCode":
      return 13;
    case "description":
      return 44;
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
      return 18;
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
  const topText = fullText.slice(0, 1400).toLowerCase();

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
    /\b(?:quotation|quote|estimate|proposal)\b/.test(h) ||
    /\b(?:quotation|quote|qt)\b/.test(fn) ||
    /\b(?:quotation)\b/.test(topText)
  ) {
    return "quotation";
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

  return "invoice";
}

function detectFontFamily(
  stylesXml: string,
  docXml: string
): "inter" | "outfit" | "mono" | "serif" {
  const combined = (stylesXml + "\n" + docXml.slice(0, 8000)).toLowerCase();
  const fontMatches = Array.from(
    combined.matchAll(/w:(?:ascii|hAnsi)="([^"]+)"/gi)
  ).map((m) => m[1]);

  const joined = fontMatches.join(" ");
  if (
    /\b(?:times|georgia|cambria|garamond|palatino|serif|book\s*antiqua)\b/i.test(
      joined
    )
  ) {
    return "serif";
  }
  if (/\b(?:consolas|courier|monaco|lucida\s*console|mono)\b/i.test(joined)) {
    return "mono";
  }
  if (
    /\b(?:outfit|poppins|montserrat|century\s*gothic|trebuchet|futura)\b/i.test(
      joined
    )
  ) {
    return "outfit";
  }
  return "inter";
}

async function loadPartRelsImages(
  zip: JSZip,
  partPath: string,
  mediaCache: Record<string, string>
): Promise<Record<string, string>> {
  // e.g. partPath = "word/header1.xml" -> relsPath = "word/_rels/header1.xml.rels"
  const slashIdx = partPath.lastIndexOf("/");
  const dir = slashIdx >= 0 ? partPath.slice(0, slashIdx + 1) : "";
  const base = slashIdx >= 0 ? partPath.slice(slashIdx + 1) : partPath;
  const relsPath = `${dir}_rels/${base}.rels`;

  const relsMap: Record<string, string> = {};
  const relsFile = zip.files[relsPath];
  if (!relsFile) return relsMap;

  const relsXml = await relsFile.async("string");
  const relTagRegex = /<Relationship\b([^>]+)\/?>/gi;
  let rm: RegExpExecArray | null;
  while ((rm = relTagRegex.exec(relsXml)) !== null) {
    const attrs = rm[1];
    const idM = attrs.match(/\bId="([^"]+)"/i);
    const targetM = attrs.match(/\bTarget="([^"]+)"/i);
    if (!idM || !targetM) continue;

    const rId = idM[1];
    let target = targetM[1].replace(/^\/+/, "");
    if (!target.startsWith("word/")) {
      target = `${dir}${target}`.replace(/word\/media\/\.\.\//g, "word/");
    }

    if (!/\.(?:png|jpe?g|gif|webp|svg)$/i.test(target)) continue;

    if (mediaCache[target]) {
      relsMap[rId] = mediaCache[target];
      continue;
    }

    const mediaEntry = zip.files[target];
    if (!mediaEntry) continue;
    const b64 = await mediaEntry.async("base64");
    // Allow up to ~1.8MB base64 so full-width letterhead banners never get dropped
    if (b64.length > 1900000) continue;

    const ext = target.split(".").pop()?.toLowerCase() || "png";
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
    const dataUrl = `data:${mime};base64,${b64}`;
    mediaCache[target] = dataUrl;
    relsMap[rId] = dataUrl;
  }

  return relsMap;
}

/**
 * High-fidelity OOXML (.docx) template parser & exact-flow blueprint builder.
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

  const mediaCache: Record<string, string> = {};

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
    const hRels = await loadPartRelsImages(zip, hp, mediaCache);
    headerBlocks.push(...extractTopLevelBlocks(hXml, hRels));
  }

  const docRels = await loadPartRelsImages(zip, "word/document.xml", mediaCache);
  const bodyMatch = docXml.match(/<w:body>([\s\S]*?)<\/w:body>/);
  const bodyXml = bodyMatch ? bodyMatch[1] : docXml;
  const bodyBlocks = extractTopLevelBlocks(bodyXml, docRels);

  const footerBlocks: DocBlock[] = [];
  for (const fp of footerPaths) {
    const fXml = await zip.files[fp].async("string");
    const fRels = await loadPartRelsImages(zip, fp, mediaCache);
    footerBlocks.push(...extractTopLevelBlocks(fXml, fRels));
  }

  // Fallback: if zip had word/media/* not referenced via standard rels, grab first image
  const allMediaDataUrls = Object.values(mediaCache);
  if (allMediaDataUrls.length === 0) {
    const fallbackMedia = Object.keys(zip.files)
      .filter((p) => /^word\/media\/.+\.(?:png|jpe?g|gif|webp|svg)$/i.test(p))
      .sort()[0];
    if (fallbackMedia) {
      const b64 = await zip.files[fallbackMedia].async("base64");
      if (b64.length <= 1900000) {
        const ext = fallbackMedia.split(".").pop()?.toLowerCase() || "png";
        const mime = ext === "jpg" || ext === "jpeg" ? "image/jpeg" : "image/png";
        allMediaDataUrls.push(`data:${mime};base64,${b64}`);
      }
    }
  }

  const allBlocks: DocBlock[] = [...headerBlocks, ...bodyBlocks];
  const fontFamily = detectFontFamily(stylesXml, docXml);

  // Build plain text & HTML summary
  const plainLines: string[] = [];
  const htmlParts: string[] = [];

  for (const b of [...allBlocks, ...footerBlocks]) {
    if (b.kind === "p") {
      if (b.p.text) {
        plainLines.push(b.p.text);
        htmlParts.push(`<p>${b.p.text}</p>`);
      }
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

  // 1. Locate the main Line-Items Header Table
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
          score +=
            role === "description" || role === "quantity" || role === "total"
              ? 3
              : 2;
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

  // Check if the template uses a Split Header Table + Separate Tall Body Table (like NEC's Word template!)
  let hasSplitHeaderTable = false;
  let tallFramedBodyBox = false;
  let consumedBodyTableIdx = -1;

  if (itemsTableIndexInAll >= 0) {
    const hdrTblBlock = allBlocks[itemsTableIndexInAll];
    if (hdrTblBlock.kind === "tbl") {
      const hdrTbl = hdrTblBlock.tbl;
      const headerColCount = hdrTbl.rows[itemsHeaderRowIdx]?.cells.length || 0;

      if (hdrTbl.rows.length === 1 && headerColCount >= 2) {
        // Look ahead up to 2 blocks for the companion body box table
        for (
          let look = itemsTableIndexInAll + 1;
          look <= Math.min(allBlocks.length - 1, itemsTableIndexInAll + 2);
          look++
        ) {
          const cand = allBlocks[look];
          if (cand.kind === "p" && cand.p.text.length > 0) break;
          if (cand.kind === "tbl") {
            const candColCount =
              cand.tbl.rows[0]?.cells.length || cand.tbl.gridWidths.length;
            if (candColCount === headerColCount) {
              hasSplitHeaderTable = true;
              consumedBodyTableIdx = look;
              if (
                cand.tbl.rows.length === 1 ||
                !cand.tbl.hasInsideH ||
                cand.tbl.rows.some((r) => r.heightTwips >= 1200)
              ) {
                tallFramedBodyBox = true;
              }
            }
            break;
          }
        }
      } else if (hdrTbl.rows.length >= 2) {
        const bodyRows = hdrTbl.rows.slice(itemsHeaderRowIdx + 1);
        const allBodyBlank = bodyRows.every((r) =>
          r.cells.every((c) => !c.text.trim())
        );
        if (
          (bodyRows.length === 1 && allBodyBlank) ||
          (!hdrTbl.hasInsideH && hdrTbl.hasInsideV) ||
          bodyRows.some((r) => r.heightTwips >= 1400)
        ) {
          tallFramedBodyBox = true;
        }
      }
    }
  }

  // 2. Detect Heading Title & Document Type
  let headingTitle = "";
  let titleAlignment: "left" | "center" | "right" = "center";
  let titleStyle: "banner" | "boxed" | "underlined" | "inline-right" =
    "underlined";
  let headerLayout: "center" | "split" | "banner" | "image-letterhead" =
    "split";

  const preItemsBlocks =
    itemsTableIndexInAll >= 0
      ? allBlocks.slice(0, itemsTableIndexInAll)
      : allBlocks.slice(0, Math.min(14, allBlocks.length));

  for (const b of preItemsBlocks) {
    if (b.kind === "p") {
      const clean = b.p.text.trim();
      if (DOC_TITLE_REGEX.test(clean)) {
        headingTitle = clean.toUpperCase();
        titleAlignment = b.p.align || "center";
        if (b.p.bgColor && !isNearWhite(b.p.bgColor)) titleStyle = "banner";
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
                titleStyle = c.bgColor
                  ? "banner"
                  : c.hasBorders
                  ? "boxed"
                  : "underlined";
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

  // 3. Extract Vibrant Brand Color (NEVER washed-out light grey #D9D9D9!)
  const vibrantColors: string[] = [];
  for (const b of allBlocks) {
    if (b.kind === "p") {
      if (isVibrantBrandColor(b.p.bgColor)) vibrantColors.push(b.p.bgColor!);
      if (isVibrantBrandColor(b.p.textColor)) vibrantColors.push(b.p.textColor!);
    } else {
      if (isVibrantBrandColor(b.tbl.borderColor)) {
        vibrantColors.push(b.tbl.borderColor!);
      }
      for (const r of b.tbl.rows.slice(0, 2)) {
        for (const c of r.cells) {
          if (isVibrantBrandColor(c.bgColor)) vibrantColors.push(c.bgColor!);
          if (isVibrantBrandColor(c.textColor)) vibrantColors.push(c.textColor!);
        }
      }
    }
  }

  // Classic black-and-white Word templates (like NEC!) use crisp #000000 black
  let primaryColor = vibrantColors[0] || "#000000";

  // 4. Build Exact Line-Items Columns & Table Styling
  let columns: DocxTableColumn[] = [];
  let tableBorderStyle: "full-grid" | "horizontal" | "minimal" = "full-grid";
  let tableBorderColor = "#000000";
  let tableHeaderBg = "#FFFFFF";
  let tableHeaderTextColor = "#000000";
  let tableStripedRows = false;
  let totalsInTable = false;
  let totalsStyle: "standalone-amount-box" | "in-table" | "summary-box" =
    "summary-box";
  let subtotalLabel = "Sub Total";
  let discountLabel = "Discount";
  let taxLabel = "Sales Tax (GST)";
  let grandTotalLabel =
    detectedDocType === "invoice" ? "TOTAL AMOUNT" : "TOTAL AMOUNT";

  if (itemsTableIndexInAll >= 0) {
    const itemsTblBlock = allBlocks[itemsTableIndexInAll];
    if (itemsTblBlock.kind === "tbl") {
      const tbl = itemsTblBlock.tbl;
      tableBorderStyle = tbl.borderStyle;
      tableBorderColor = tbl.borderColor || "#000000";

      const headerRow = tbl.rows[itemsHeaderRowIdx];
      const headerCellBg = headerRow.cells.find(
        (c) => c.bgColor && !isNearWhite(c.bgColor)
      )?.bgColor;

      if (headerCellBg) {
        tableHeaderBg = headerCellBg;
        if (isVibrantBrandColor(headerCellBg)) {
          primaryColor = headerCellBg;
        }
        tableHeaderTextColor = isDarkColor(headerCellBg)
          ? "#FFFFFF"
          : headerRow.cells.find(
              (c) => c.textColor && getLuminance(c.textColor) < 0.5
            )?.textColor || "#000000";
      } else {
        // Unshaded Word table header (like NEC's white header bar with black borders!)
        tableHeaderBg = "#FFFFFF";
        tableHeaderTextColor = "#000000";
      }

      const rawWidths = headerRow.cells.map((c, idx) => {
        if (c.widthTwips > 0) return c.widthTwips;
        if (tbl.gridWidths[idx] > 0) return tbl.gridWidths[idx];
        const role = classifyColumnRole(c.lines[0] || c.text, idx);
        return defaultWidthForRole(role) * 100;
      });
      const totalWidth = rawWidths.reduce((s, w) => s + w, 0) || 100;

      columns = headerRow.cells.map((c, idx) => {
        const headerText = (
          c.lines.join(" ").trim() || `Column ${idx + 1}`
        ).slice(0, 42);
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
          totalsStyle = "in-table";
          for (const c of r.cells) {
            const ct = c.text.trim();
            if (/^sub\s*-?\s*total/i.test(ct))
              subtotalLabel = ct.replace(/[:\s]+$/, "");
            else if (
              /\b(?:gst|vat|sales\s*tax|tax)\b/i.test(ct) &&
              ct.length < 30
            )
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

  if (columns.length === 0) {
    if (detectedDocType === "dc") {
      columns = [
        { id: "col_sr", headerText: "S/NO", role: "serial", widthPercent: 10, align: "center" },
        { id: "col_desc", headerText: "DESCRIPTION", role: "description", widthPercent: 56, align: "left" },
        { id: "col_qty", headerText: "QTY", role: "quantity", widthPercent: 14, align: "center" },
        { id: "col_rem", headerText: "REMARKS", role: "remarks", widthPercent: 20, align: "left" },
      ];
    } else {
      columns = [
        { id: "col_sr", headerText: "S/NO", role: "serial", widthPercent: 9, align: "center" },
        { id: "col_desc", headerText: "DESCRIPTION", role: "description", widthPercent: 49, align: "left" },
        { id: "col_qty", headerText: "QTY", role: "quantity", widthPercent: 10, align: "center" },
        { id: "col_rate", headerText: "RATE", role: "unitPrice", widthPercent: 15, align: "right" },
        { id: "col_total", headerText: "AMOUNT", role: "total", widthPercent: 17, align: "right" },
      ];
    }
  }

  // 5. Inspect Post-Items Blocks for Standalone "TOTAL AMOUNT" Row + Post-Table Paragraphs
  const postStartIdx =
    consumedBodyTableIdx >= 0
      ? consumedBodyTableIdx + 1
      : itemsTableIndexInAll >= 0
      ? itemsTableIndexInAll + 1
      : allBlocks.length;

  const rawPostBlocks = allBlocks.slice(postStartIdx);
  const consumedPostIndices = new Set<number>();

  // Detect standalone "TOTAL AMOUNT" + boxed cell right after the items table (like NEC's template!)
  if (!totalsInTable) {
    for (let i = 0; i < Math.min(3, rawPostBlocks.length); i++) {
      const b = rawPostBlocks[i];
      const txt =
        b.kind === "p"
          ? b.p.text.trim()
          : b.tbl.rows
              .map((r) => r.cells.map((c) => c.text.trim()).filter(Boolean).join(" "))
              .join(" ")
              .trim();

      const cleanedTotal = txt.replace(/[\d.,Rs$PKR\s:|-]+$/i, "").trim();
      if (
        /^(?:total\s*amount|grand\s*total|net\s*amount|total\s*payable|total)$/i.test(
          cleanedTotal
        )
      ) {
        totalsStyle = "standalone-amount-box";
        grandTotalLabel = cleanedTotal.toUpperCase();
        consumedPostIndices.add(i);
        break;
      }
    }
  }

  // 6. Build Exact Pre-Table & Post-Table Rich Paragraph Flows
  let hasPreMetaTable = false;
  let metaLayout: "boxed-table" | "two-column" | "att-block" = "two-column";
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
  let dateLabel = "Date:";
  let poLabel = "P.O. / Ref No:";
  let dueOrValidLabel =
    detectedDocType === "dc"
      ? "Dispatch Via:"
      : detectedDocType === "invoice"
      ? "Due Date:"
      : "Valid Until:";

  const preTableParagraphs: DocxRichParagraph[] = [];
  const headerImages: DocxEmbeddedImage[] = [];
  let inRecipientSection = false;
  const recipientLinesText: string[] = [];

  for (let i = 0; i < preItemsBlocks.length; i++) {
    const b = preItemsBlocks[i];

    if (b.kind === "tbl") {
      // Check if this pre-table is a pure image letterhead table vs a Bill-To / Metadata table
      const tblImages = b.tbl.rows.flatMap((r) => r.cells.flatMap((c) => c.images));
      const tblText = b.tbl.rows
        .map((r) => r.cells.map((c) => c.text.trim()).filter(Boolean).join(" "))
        .join("\n")
        .trim();

      if (tblImages.length > 0 && tblText.length < 40) {
        headerImages.push(...tblImages);
        preTableParagraphs.push({
          id: `pre_img_tbl_${i}`,
          text: "",
          role: "banner-only",
          images: tblImages,
          align: "center",
        });
        if (!/\b(?:ref\.?|date\.?)\b/i.test(tblText)) continue;
      }

      if (
        /\b(?:bill\s*to|billed\s*to|invoice\s*to|customer|client|buyer|consignee|deliver\s*to|invoice\s*no|quotation\s*no|challan\s*no)\b/i.test(
          tblText
        ) &&
        b.tbl.rows[0]?.cells.length >= 2
      ) {
        hasPreMetaTable = true;
        metaLayout = b.tbl.borderStyle === "full-grid" ? "boxed-table" : "two-column";

        const billM = tblText.match(
          /\b(Bill\s*To|Billed\s*To|Invoice\s*To|Quotation\s*For|Prepared\s*For|Customer\s*Details|Consignee|Deliver\s*To|M\/s\.?)\b/i
        );
        if (billM) buyerHeadingLabel = billM[1].toUpperCase();

        const docNoM = tblText.match(
          /\b((?:Tax\s*)?Invoice\s*(?:No\.?|#)|Quotation\s*(?:No\.?|Ref)|Challan\s*(?:No\.?|#)|DC\s*(?:No\.?|#))\s*:?/i
        );
        if (docNoM) docNoLabel = `${docNoM[1].replace(/:$/, "").trim()}:`;

        const dateM = tblText.match(
          /\b((?:Invoice|Quotation|Issue|Delivery|Dispatch|Billing)\s*Date|Dated|Date)\s*:?/i
        );
        if (dateM) dateLabel = `${dateM[1].replace(/:$/, "").trim()}:`;

        const poM = tblText.match(
          /\b(P\.?O\.?\s*(?:No\.?|#)|Purchase\s*Order|Order\s*Ref)\s*:?/i
        );
        if (poM) poLabel = `${poM[1].replace(/:$/, "").trim()}:`;
        continue;
      }

      // Otherwise flatten small borderless header/ref table cells into paragraphs
      for (const r of b.tbl.rows) {
        const joinedCells = r.cells
          .map((c) => c.text.trim())
          .filter(Boolean)
          .join("\t");
        const rowImgs = r.cells.flatMap((c) => c.images);
        if (rowImgs.length > 0) headerImages.push(...rowImgs);
        if (joinedCells || rowImgs.length > 0) {
          preTableParagraphs.push(
            classifyPreParagraph(
              {
                text: joinedCells,
                rawTextWithLeadingSpaces: joinedCells,
                align: "left",
                bold: r.cells.some((c) => c.bold),
                italic: false,
                underline: false,
                fontSizeHalfPt: 22,
                indentPx: 0,
                hasBorder: false,
                hasBottomBorder: false,
                images: rowImgs,
              },
              `pre_tbl_row_${i}`,
              () => inRecipientSection,
              (v) => {
                inRecipientSection = v;
              },
              recipientLinesText
            )
          );
        }
      }
      continue;
    }

    // Regular paragraph
    if (b.p.images.length > 0) {
      headerImages.push(...b.p.images);
    }
    preTableParagraphs.push(
      classifyPreParagraph(
        b.p,
        `pre_p_${i}`,
        () => inRecipientSection,
        (v) => {
          inRecipientSection = v;
        },
        recipientLinesText
      )
    );
  }

  // Assign specific recipientField slots ("att", "role", "company") while stripping old customer data from the template
  const recipientParas = preTableParagraphs.filter(
    (p) => p.role === "recipient-line"
  );
  const extractedClient: ImportedDocxBlueprint["extractedClient"] = undefined;
  if (recipientParas.length > 0) {
    metaLayout = "att-block";
    if (recipientParas.length === 1) {
      const isAtt = /^att/i.test(recipientParas[0].text);
      recipientParas[0].recipientField = isAtt ? "att" : "company";
      recipientParas[0].text = isAtt ? "ATT:" : "";
    } else if (recipientParas.length === 2) {
      const isAtt = /^att/i.test(recipientParas[0].text);
      recipientParas[0].recipientField = "att";
      recipientParas[0].text = isAtt ? "ATT:" : "";
      recipientParas[1].recipientField = "company";
      recipientParas[1].text = "";
    } else {
      const isAtt = /^att/i.test(recipientParas[0].text);
      recipientParas[0].recipientField = "att";
      recipientParas[0].text = isAtt ? "ATT:" : "";
      recipientParas[1].recipientField = "role";
      recipientParas[1].text = "";
      recipientParas[2].recipientField = "company";
      recipientParas[2].text = "";
      for (let k = 3; k < recipientParas.length; k++) {
        recipientParas[k].recipientField = "extra";
        recipientParas[k].text = "";
      }
    }
  }

  // Determine if the template uses a full-width banner image letterhead (like NEC!)
  const hasBannerImage = headerImages.some(
    (img) => img.isBanner || (img.widthPx && img.widthPx >= 240)
  );
  const nonRoleStaticHeaderLines = preTableParagraphs.filter(
    (p) => p.role === "static" && p.text.length > 0
  );
  if (hasBannerImage && nonRoleStaticHeaderLines.length === 0) {
    headerLayout = "image-letterhead";
  } else {
    const topPs = preItemsBlocks
      .filter((b): b is { kind: "p"; p: XmlParagraph } => b.kind === "p" && Boolean(b.p.text))
      .slice(0, 4);
    if (topPs.length >= 2 && topPs.filter((tp) => tp.p.align === "center").length >= 2) {
      headerLayout = "center";
    } else if (topPs[0]?.p.bgColor && isDarkColor(topPs[0].p.bgColor)) {
      headerLayout = "banner";
    }
  }

  // Build Post-Table Rich Paragraphs (preserving Note :, NAEEM ENGINEERING CONCERNS, ASIF YAR KHAN, THANKS, etc.)
  const postTableParagraphs: DocxRichParagraph[] = [];
  rawPostBlocks.forEach((b, idx) => {
    if (consumedPostIndices.has(idx)) return;
    if (b.kind === "p") {
      const t = b.p.text.trim();
      const isNote = /^(?:note|notes|remarks)\s*:?/i.test(t);
      postTableParagraphs.push({
        id: `post_p_${idx}`,
        text: t,
        role: isNote ? "note-line" : "static",
        align: b.p.align || "left",
        bold: b.p.bold,
        italic: b.p.italic,
        underline: b.p.underline,
        fontSizePt: Math.max(9, Math.round(b.p.fontSizeHalfPt / 2)),
        textColor:
          b.p.textColor && !isAchromaticGray(b.p.textColor) && getLuminance(b.p.textColor) < 0.6
            ? b.p.textColor
            : "#0F172A",
        indentPx: b.p.indentPx,
        images: b.p.images.length > 0 ? b.p.images : undefined,
      });
    } else {
      for (const r of b.tbl.rows) {
        const line = r.cells
          .map((c) => c.text.trim())
          .filter(Boolean)
          .join("    ");
        if (line) {
          postTableParagraphs.push({
            id: `post_tbl_${idx}_${postTableParagraphs.length}`,
            text: line,
            role: "static",
            align: "left",
            bold: r.cells.some((c) => c.bold),
            fontSizePt: 10,
            textColor: "#0F172A",
          });
        }
      }
    }
  });

  // 7. Feature Flags Actually Present in This .docx (NEVER invent boilerplate absent from the .docx!)
  const hasTaxInTemplate =
    /\b(?:sales\s*tax|gst|vat|tax\s*amount|tax\s*@|\d+%\s*tax)\b/i.test(fullText);
  const hasAmountInWordsInTemplate =
    /\b(?:amount\s*in\s*words|in\s*words|rupees\s+only)\b/i.test(fullText);
  const logoDataUrl = headerImages[0]?.dataUrl || allMediaDataUrls[0];

  const extractedCompany = extractCompanyAndTerms(
    preItemsBlocks,
    footerBlocks,
    fullText,
    fileName,
    recipientLinesText,
    logoDataUrl
  );

  const hasBankDetailsInTemplate = Boolean(extractedCompany.bankDetails?.bankName);
  const signatureColumns = extractSignatureLabels(rawPostBlocks);
  const hasExplicitSignatureRow = signatureColumns.length >= 2;

  // Build full-fidelity visual blocks (preserves exact Word tables, borders, cell colors, logos & live field tokens)
  const detectedTemplateFields: { key: string; label: string; defaultValue?: string }[] = [];
  const registerCustomField = (label: string, defaultValue?: string): string => {
    const cleanLabel = label.replace(/[:.]+$/, "").trim();
    const key = cleanLabel
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_|_$/g, "");
    if (!key) return "";
    if (!detectedTemplateFields.some((f) => f.key === key)) {
      detectedTemplateFields.push({
        key,
        label: cleanLabel,
        defaultValue: defaultValue?.trim() || undefined,
      });
    }
    return `{{FIELD_${key}}}`;
  };

  const tokenizeSingleSegment = (rawSeg: string, blockIdx: number): string => {
    const t = (rawSeg || "").trim();
    if (!t) return "";

    // Standalone document title (e.g. QUOTATION / TAX INVOICE / DELIVERY CHALLAN)
    if (
      /^(?:commercial\s+|sales\s+|price\s+)?(?:quotation|quote|tax\s+invoice|proforma\s+invoice|invoice|delivery\s+challan|challan)$/i.test(
        t
      )
    ) {
      return "{{DOC_TITLE}}";
    }

    // Never tokenize seller registration / company identity lines in top letterhead
    if (/^(?:reg\.?\s*no|ntn|strn|iso|www\.|http|email|tel|cell|mob|ph)/i.test(t) && blockIdx <= 2) {
      return t;
    }

    // Quote / Invoice / Challan / Ref number line (e.g. "QUOTE NO.:  EV-Q-2026-001")
    const docNoLine = t.match(
      /^((?:quote|quotation|tax\s*invoice|invoice|challan|dc|ref(?:erence)?)\s*(?:no\.?|#)?\s*:?)\s+.*$/i
    );
    if (docNoLine && !/^date\b/i.test(t) && !/date\s*[:.]/i.test(t)) {
      const label = docNoLine[1].replace(/:?\s*$/, "").trim();
      return `${label}: {{DOC_NO}}`;
    }

    // Combined Ref & Date line
    if (/\bref(?:erence)?\.?/i.test(t) && /\bdate\.?/i.test(t)) {
      return "Ref.: {{DOC_NO}}    Date: {{DATE}}";
    }

    // Date line (e.g. "DATE: ____ / ____ / 20____" or "Date: 19-09-2019")
    const dateLine = t.match(
      /^((?:issue\s+|invoice\s+|quotation\s+|delivery\s+)?date|dated)\s*[:.]\s*.*$/i
    );
    if (dateLine) {
      const label = dateLine[1].trim();
      return `${label}: {{DATE}}`;
    }

    // Attention line (e.g. "Attn: FAISAL MASOOD SAB:" or "ATT: Mr. Aftab")
    const attLine = t.match(/^(att(?:n|ention)?\.?)\s*[:.]?\s*.*$/i);
    if (attLine) {
      const label = attLine[1].replace(/\.?$/, "").trim();
      return `${label}: {{CLIENT_ATT}}`;
    }

    // Customer / Company line (e.g. "Company: MID PAKISTAN" or "M/s: ...")
    const compLine = t.match(
      /^((?:company|customer|client|buyer|m\/s|party|bill\s+to|to))\s*[:.]\s*.*$/i
    );
    if (compLine && !/^company\s+reg/i.test(t)) {
      const label = compLine[1].trim();
      return `${label}: {{CLIENT_COMPANY}}`;
    }

    // Designation line
    const desigLine = t.match(/^(designation|title)\s*[:.]\s*.*$/i);
    if (desigLine) {
      return `${desigLine[1].trim()}: {{CLIENT_DESIGNATION}}`;
    }

    // Any OTHER dynamic "Label: value" field (e.g. VALIDITY: 15 Days, PROJECT: ..., SITE: ..., P.O. NO.: ..., VEHICLE NO.: ..., PHONE: ..., ADDRESS: ...)
    const genericField = t.match(/^([A-Za-z][A-Za-z0-9\s./#&-]{1,26})\s*:\s*(.*)$/);
    if (genericField) {
      const rawLabel = genericField[1].trim();
      const rawVal = (genericField[2] || "").trim();
      // Skip static headings that shouldn't become form fields
      if (
        !/^(?:prepared\s+for|terms|notes?|bank|reg\.?\s*no|http|https|mailto)$/i.test(
          rawLabel
        )
      ) {
        // Keep helpful default values like "15 Days" for Validity, but strip blank underscores or old sample names
        const isValidityOrTerms = /^(?:validity|valid\s+for|payment\s+terms|delivery\s+time|currency)$/i.test(
          rawLabel
        );
        const cleanDefault =
          isValidityOrTerms && rawVal && !/^[_.\-/\s]+$/.test(rawVal)
            ? rawVal
            : "";
        const token = registerCustomField(rawLabel, cleanDefault);
        if (token) {
          return `${rawLabel}: ${token}`;
        }
      }
    }

    return t;
  };

  const tokenizePreFieldText = (rawText: string, blockIdx: number): string => {
    const t = (rawText || "").trim();
    if (!t) return "";
    // Support multiple fields on the same line separated by tabs or 4+ spaces (e.g. "Company: MID PAKISTAN\tPROJECT:")
    if (t.includes("\t")) {
      return t
        .split("\t")
        .map((seg) => tokenizeSingleSegment(seg, blockIdx))
        .filter(Boolean)
        .join("    ");
    }
    return tokenizeSingleSegment(t, blockIdx);
  };

  const toVisualParagraph = (
    p: XmlParagraph,
    id: string,
    isPreSection: boolean,
    blockIdx: number,
    cellBg?: string
  ): DocxVisualParagraph => {
    const rawText = p.text || "";
    const text = isPreSection
      ? tokenizePreFieldText(rawText, blockIdx)
      : rawText.trim();
    const effectiveBg = p.bgColor || cellBg;
    const bgIsDark = Boolean(effectiveBg && isDarkColor(effectiveBg));

    let textColor = p.textColor;
    if (bgIsDark) {
      // Keep crisp white/light text on dark header/title cells
      if (!textColor || isDarkColor(textColor)) {
        textColor = "#FFFFFF";
      }
    } else if (!textColor || (isNearWhite(textColor) && !bgIsDark)) {
      textColor = "#0F172A";
    }

    return {
      id,
      text,
      align: p.align || "left",
      bold: p.bold,
      italic: p.italic,
      underline: p.underline,
      fontSizePt: Math.max(8, Math.min(26, Math.round((p.fontSizeHalfPt || 20) / 2))),
      textColor,
      bgColor: p.bgColor,
      indentPx: p.indentPx || undefined,
      hasBorder: p.hasBorder || undefined,
      hasBottomBorder: p.hasBottomBorder || undefined,
      images: p.images && p.images.length > 0 ? p.images : undefined,
    };
  };

  const isFloatingPageDecoration = (img: DocxEmbeddedImage): boolean => {
    const w = img.widthPx || 0;
    const h = img.heightPx || 0;
    // Tall thin left/right page-edge accent bar (e.g. 17x1123)
    if (w > 0 && w <= 36 && h >= 220) return true;
    // Large square background watermark graphic (e.g. 348x348)
    if (w >= 260 && h >= 260 && Math.abs(w - h) <= 45) return true;
    return false;
  };

  const buildExactVisualBlocks = (
    blocks: DocBlock[],
    isPreSection: boolean,
    skipIndices?: Set<number>
  ): DocxVisualBlock[] => {
    const out: DocxVisualBlock[] = [];
    blocks.forEach((b, idx) => {
      if (skipIndices?.has(idx)) return;
      if (b.kind === "p") {
        const cleanImgs = (b.p.images || []).filter(
          (im) => !isFloatingPageDecoration(im)
        );
        const hasText = Boolean(b.p.text?.trim());
        const hasImgs = cleanImgs.length > 0;
        if (!hasText && !hasImgs && !b.p.hasBottomBorder && !b.p.bgColor) return;
        out.push({
          kind: "p",
          p: toVisualParagraph(
            { ...b.p, images: cleanImgs },
            `vb_${isPreSection ? "pre" : "post"}_p_${idx}`,
            isPreSection,
            idx
          ),
        });
      } else {
        const totalTwips =
          b.tbl.gridWidths.reduce((s, w) => s + (w || 0), 0) ||
          (b.tbl.rows[0]?.cells.reduce((s, c) => s + (c.widthTwips || 0), 0) || 0);

        const rows = b.tbl.rows
          .map((row, rIdx) => {
            const cells = row.cells.map((cell, cIdx) => {
              const widthPercent =
                totalTwips > 0 && cell.widthTwips > 0
                  ? Math.max(5, Math.min(100, Math.round((cell.widthTwips / totalTwips) * 100)))
                  : undefined;

              const rawParas =
                cell.paragraphs && cell.paragraphs.length > 0
                  ? cell.paragraphs
                  : [
                      {
                        text: cell.text,
                        rawTextWithLeadingSpaces: cell.text,
                        align: cell.align,
                        bold: cell.bold,
                        italic: false,
                        underline: false,
                        fontSizeHalfPt: 20,
                        indentPx: 0,
                        textColor: cell.textColor,
                        bgColor: undefined,
                        hasBorder: false,
                        hasBottomBorder: false,
                        images: cell.images,
                      } as XmlParagraph,
                    ];

              const filteredRawParas = rawParas
                .map((cp) => ({
                  ...cp,
                  images: (cp.images || []).filter(
                    (im) => !isFloatingPageDecoration(im)
                  ),
                }))
                .filter(
                  (cp) =>
                    Boolean(cp.text?.trim()) ||
                    Boolean(cp.images?.length) ||
                    Boolean(cp.hasBottomBorder)
                );

              const mappedParas = filteredRawParas.map((cp, pIdx) =>
                toVisualParagraph(
                  cp,
                  `vb_${isPreSection ? "pre" : "post"}_t${idx}_r${rIdx}_c${cIdx}_p${pIdx}`,
                  isPreSection,
                  idx,
                  cell.bgColor
                )
              );

              // Strip old sample value line immediately following a tokenized label in the same cell
              // (e.g. "PROJECT: {{FIELD_project}}" followed by old sample "COIL STIPPING MACHINE")
              const visualParas: DocxVisualParagraph[] = [];
              for (let pIdx = 0; pIdx < mappedParas.length; pIdx++) {
                const cur = mappedParas[pIdx];
                const prev = visualParas[visualParas.length - 1];
                if (
                  isPreSection &&
                  prev &&
                  /\{\{(?:FIELD_[a-z0-9_]+|CLIENT_[A-Z_]+|PROJECT)\}\}\s*$/.test(
                    prev.text
                  ) &&
                  cur.text &&
                  !cur.text.includes(":") &&
                  !cur.text.includes("{{") &&
                  (!cur.images || cur.images.length === 0)
                ) {
                  continue;
                }
                visualParas.push(cur);
              }

              return {
                colSpan: cell.gridSpan > 1 ? cell.gridSpan : undefined,
                widthPercent,
                align: cell.align || "left",
                bgColor: cell.bgColor,
                hasBorders: cell.hasBorders,
                paragraphs: visualParas,
              };
            });

            return { cells };
          })
          .filter((r) =>
            r.cells.some(
              (c) => c.paragraphs.length > 0 || Boolean(c.bgColor)
            )
          );

        if (rows.length > 0) {
          out.push({
            kind: "tbl",
            id: `vb_${isPreSection ? "pre" : "post"}_tbl_${idx}`,
            borderStyle: b.tbl.borderStyle,
            hasOuterFrame: b.tbl.hasOuterFrame,
            hasInsideH: b.tbl.hasInsideH,
            hasInsideV: b.tbl.hasInsideV,
            borderColor: b.tbl.borderColor,
            rows,
          });
        }
      }
    });
    return out;
  };

  const exactPreBlocks = buildExactVisualBlocks(preItemsBlocks, true);
  const exactPostBlocks = buildExactVisualBlocks(rawPostBlocks, false, consumedPostIndices);

  // Decide whether to use exact paragraph flow (for letterheads/ATT blocks like NEC) vs structured corporate grid
  const preserveExactFlow =
    headerLayout === "image-letterhead" ||
    metaLayout === "att-block" ||
    hasSplitHeaderTable ||
    tallFramedBodyBox ||
    totalsStyle === "standalone-amount-box";

  const rawFooterLines = footerBlocks
    .flatMap((b) =>
      b.kind === "p"
        ? [b.p.text]
        : b.tbl.rows.map((r) =>
            r.cells.map((c) => c.text).filter(Boolean).join("  •  ")
          )
    )
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter((l) => l.length > 0);

  const seenFooter = new Set<string>();
  const footerLines: string[] = [];
  for (const line of rawFooterLines) {
    const key = line.toLowerCase();
    if (!seenFooter.has(key)) {
      seenFooter.add(key);
      footerLines.push(line);
    }
  }
  footerLines.splice(3);

  const blueprint: ImportedDocxBlueprint = {
    headingTitle,
    headerLayout,
    titleStyle,
    titleAlignment,
    logoDataUrl,
    headerImages,
    preserveExactFlow,
    hasPreMetaTable,
    preTableParagraphs,
    postTableParagraphs,
    exactPreBlocks,
    exactPostBlocks,
    detectedTemplateFields,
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
    hasSplitHeaderTable,
    tallFramedBodyBox,
    columns,
    totalsInTable,
    totalsStyle,
    hasTaxInTemplate,
    hasAmountInWordsInTemplate,
    hasBankDetailsInTemplate,
    hasExplicitSignatureRow,
    subtotalLabel,
    discountLabel,
    taxLabel,
    grandTotalLabel,
    amountInWordsLabel: "Amount in Words:",
    extractedClient,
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

function classifyPreParagraph(
  p: XmlParagraph,
  id: string,
  getInRecipient: () => boolean,
  setInRecipient: (v: boolean) => void,
  recipientLinesText: string[]
): DocxRichParagraph {
  const t = p.text.trim();
  const safeTextColor =
    p.textColor && !isAchromaticGray(p.textColor) && getLuminance(p.textColor) < 0.65
      ? p.textColor
      : "#0F172A";

  if (!t && p.images.length > 0) {
    return {
      id,
      text: "",
      role: "banner-only",
      align: p.align || "center",
      images: p.images,
    };
  }

  if (DOC_TITLE_REGEX.test(t)) {
    setInRecipient(false);
    return {
      id,
      text: t.toUpperCase(),
      role: "doc-title",
      align: p.align || "center",
      bold: true,
      underline: p.underline || (!p.bgColor && !p.hasBorder),
      fontSizePt: Math.max(14, Math.round(p.fontSizeHalfPt / 2)),
      textColor: p.bgColor && isDarkColor(p.bgColor) ? "#FFFFFF" : safeTextColor,
      bgColor: p.bgColor,
      hasBoxBorder: p.hasBorder && !p.hasBottomBorder,
      hasBottomBorder: p.hasBottomBorder,
      images: p.images.length > 0 ? p.images : undefined,
    };
  }

  // Ref + Date on one line OR Ref line (e.g. "Ref. 22-12-165.nec     Date. 22/12/2023" or "Ref. 22-12-165.nec")
  const hasRefPrefix =
    /^(?:ref\.?|ref\s*no\.?|reference\s*no\.?|quotation\s*(?:no|ref)\.?|invoice\s*no\.?|challan\s*no\.?|dc\s*no\.?)\s*[:.]?/i.test(
      t
    );
  const hasDateToken = /\b(?:date\.?|dated)\s*[:.]?\s*\d{1,4}[/-]\d{1,2}[/-]\d{2,4}/i.test(
    t
  );

  if (hasRefPrefix) {
    const refPrefixMatch = t.match(
      /^((?:ref\.?|ref\s*no\.?|reference\s*no\.?|quotation\s*(?:no|ref)\.?|invoice\s*no\.?|challan\s*no\.?|dc\s*no\.?)\s*[:.]?\s*)/i
    );
    const datePrefixMatch = t.match(/\b((?:date\.?|dated)\s*[:.]?\s*)/i);
    const slashDate = /\d{1,2}\/\d{1,2}\/\d{2,4}/.test(t);

    return {
      id,
      text: t,
      role: "ref-and-date",
      align: "left",
      bold: p.bold,
      fontSizePt: Math.max(10, Math.round(p.fontSizeHalfPt / 2)),
      textColor: "#1E293B",
      refPrefix: refPrefixMatch ? refPrefixMatch[1] : "Ref. ",
      datePrefix: datePrefixMatch ? datePrefixMatch[1] : "Date. ",
      dateFormat: slashDate || /^ref\./i.test(t) ? "DMY_SLASH" : "ISO",
      images: p.images.length > 0 ? p.images : undefined,
    };
  }

  if (hasDateToken && t.length < 35) {
    return {
      id,
      text: t,
      role: "date-only",
      align: p.align || "right",
      bold: p.bold,
      fontSizePt: Math.max(10, Math.round(p.fontSizeHalfPt / 2)),
      textColor: "#1E293B",
      datePrefix: "Date. ",
      dateFormat: /\//.test(t) ? "DMY_SLASH" : "ISO",
    };
  }

  // Recipient / Attention block ("ATT: MR AFTAB SAB", "TO:", "M/S", plus following lines before QUOTATION)
  if (/^(?:att|attn|attention|to|m\/s|bill\s*to|consignee)\b\s*[.:]?/i.test(t)) {
    setInRecipient(true);
    recipientLinesText.push(t);
    return {
      id,
      text: t,
      role: "recipient-line",
      align: p.align || "left",
      bold: p.bold,
      underline: p.underline,
      fontSizePt: Math.max(10, Math.round(p.fontSizeHalfPt / 2)),
      textColor: "#000000",
      indentPx: p.indentPx,
    };
  }

  if (getInRecipient() && t.length <= 75) {
    recipientLinesText.push(t);
    return {
      id,
      text: t,
      role: "recipient-line",
      align: p.align || "left",
      bold: p.bold,
      underline: p.underline,
      fontSizePt: Math.max(10, Math.round(p.fontSizeHalfPt / 2)),
      textColor: "#000000",
      indentPx: p.indentPx,
    };
  }

  return {
    id,
    text: t,
    role: "static",
    align: p.align || "left",
    bold: p.bold,
    italic: p.italic,
    underline: p.underline,
    fontSizePt: Math.max(10, Math.round(p.fontSizeHalfPt / 2)),
    textColor: safeTextColor,
    bgColor: p.bgColor,
    indentPx: p.indentPx,
    images: p.images.length > 0 ? p.images : undefined,
  };
}

function isNonCompanyLine(line: string, recipientLines: string[]): boolean {
  const l = line.trim();
  if (!l || l.length < 3 || l.length > 85) return true;
  if (DOC_TITLE_REGEX.test(l)) return true;
  if (recipientLines.some((rl) => rl.toLowerCase() === l.toLowerCase())) return true;
  if (
    /^(?:ref\.?\b|ref\s*[:#]|reference\b|date\.?\b|dated\b|att\.?\b|attn\.?\b|attention\b|to\s*:|m\/s\b|bill\s*to\b|billed\s*to\b|invoice\s*(?:to|no|date|#)|quotation\s*(?:for|no|date|#|ref)|challan\s*(?:no|date)|ntn\b|strn\b|tel\b|phone\b|email\b|customer\b|buyer\b|consignee\b|note\s*:?|notes\s*:?|remarks\s*:?|thanks\b|thank\s*you\b|total\b|sub\s*total\b|s\/no\b|s\.no\b|sr\.?#?\b|description\b|item\s*description\b|particulars\b|qty\b|qnty\b|quantity\b|rate\b|unit\s*price\b|price\b|amount\b|uom\b|unit\b|discount\b|tax\b|prepared\s*by\b|authorized\b|approved\s*by\b|dispatched\s*by\b|received\s*by\b|driver\b)/i.test(
      l
    )
  ) {
    return true;
  }
  if (/\{\{.*\}\}/.test(l)) return true;
  return false;
}

function extractCompanyAndTerms(
  preItemsBlocks: DocBlock[],
  footerBlocks: DocBlock[],
  fullText: string,
  fileName: string | undefined,
  recipientLines: string[],
  logoDataUrl?: string
): Partial<CompanyProfile> {
  const topLines: string[] = [];
  for (const b of preItemsBlocks.slice(0, 8)) {
    if (b.kind === "p" && b.p.text) {
      topLines.push(...b.p.text.split("\n").map((l) => l.trim()));
    } else if (b.kind === "tbl") {
      for (const r of b.tbl.rows.slice(0, 2)) {
        for (const c of r.cells) {
          topLines.push(...c.lines.map((l) => l.trim()));
        }
      }
    }
  }

  const allDocLines = fullText
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  const cleanTopCandidates = topLines.filter(
    (l) => !isNonCompanyLine(l, recipientLines)
  );
  const cleanAllCandidates = allDocLines.filter(
    (l) => !isNonCompanyLine(l, recipientLines)
  );

  const BUSINESS_ENTITY_REGEX =
    /\b(?:engineering|concerns|industries|industrial|systems|solutions|enterprises|traders|trading|corporation|corp|company|co\.|ltd|limited|pvt|private|services|works|mills|technologies|tech|group|associates|international|constructors|builders|motors|pharma|chemicals|logistics)\b/i;

  // 1. Prefer top line with business entity keyword, else top candidate, else bottom sign-off business entity (like "NAEEM ENGINEERING CONCERNS"!)
  const topEntity = cleanTopCandidates.find((l) => BUSINESS_ENTITY_REGEX.test(l));
  const anyEntity = cleanAllCandidates.find(
    (l) => BUSINESS_ENTITY_REGEX.test(l) && !/\|/.test(l) && l.length <= 60
  );

  const cleanStem = (fileName || "")
    .replace(/\.docx?$/i, "")
    .replace(/\b(?:quotation|invoice|tax|delivery|challan|dc|template|format|copy|final|\d+)\b/gi, " ")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  const companyName =
    topEntity ||
    cleanTopCandidates[0] ||
    anyEntity ||
    (cleanStem.length >= 3 ? cleanStem : "Business Profile");

  const secondTop = cleanTopCandidates.find((l) => l !== companyName) || "";
  const tagline =
    secondTop &&
    secondTop.length <= 75 &&
    !/\b(?:plot|street|road|suite|office|floor|lahore|karachi|islamabad|\d{4,})\b/i.test(
      secondTop
    )
      ? secondTop
      : "";

  const addressLine = cleanTopCandidates.find(
    (l) =>
      l !== companyName &&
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

  // Bank Details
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

  // Extract ONLY terms & notes that actually exist in the .docx (never invent boilerplate!)
  const defaultTerms: string[] = [];
  let inTermsSection = false;

  for (const line of allDocLines) {
    if (
      /^(?:terms\s*(?:&|and)\s*conditions|terms\s*:|conditions\s*:)/i.test(line)
    ) {
      inTermsSection = true;
      continue;
    }
    if (inTermsSection) {
      if (
        /^(?:authorized|prepared\s*by|signature|received\s*by|thank\s*you|thanks\b)/i.test(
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
      /\b(?:validity\s*:|payment\s*terms\s*:|payment\s*due\s+within|warranty\s*:|delivery\s*within)\b/i.test(
        line
      ) &&
      line.length <= 160
    ) {
      defaultTerms.push(line.replace(/^(?:\d+[.)]|[-•*])\s*/, ""));
    }
  }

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
      defaultTerms.length > 0
        ? Array.from(new Set(defaultTerms)).slice(0, 6)
        : [],
    defaultNotes: "",
  };
}

function extractSignatureLabels(postItemsBlocks: DocBlock[]): string[] {
  const found: string[] = [];
  for (const b of postItemsBlocks) {
    const texts =
      b.kind === "p"
        ? [b.p.text]
        : b.tbl.rows.flatMap((r) =>
            r.cells.map((c) => c.lines[c.lines.length - 1] || c.text)
          );
    for (const t of texts) {
      const clean = t.replace(/[_\-.]{3,}/g, "").trim();
      if (
        clean.length >= 4 &&
        clean.length <= 36 &&
        /\b(?:prepared\s*by|checked\s*by|approved\s*by|authorized\s*sign(?:atory|ature)|receiver(?:'s)?\s*sign(?:ature)?|received\s*by|dispatched\s*by|driver(?:'s)?\s*sign(?:ature)?|customer\s*sign(?:ature)?)\b/i.test(
          clean
        )
      ) {
        found.push(clean);
      }
    }
  }

  return Array.from(new Set(found)).slice(0, 3);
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
        name: parsed.extractedCompany.name || "Business Profile",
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
        defaultNotes: parsed.extractedCompany.defaultNotes ?? "",
        defaultTerms: parsed.extractedCompany.defaultTerms ?? [],
        defaultCurrency: "PKR",
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };

  const adjustedHeading =
    options?.overrideDocType &&
    options.overrideDocType !== parsed.detectedDocType
      ? targetDocType === "dc"
        ? "DELIVERY CHALLAN"
        : targetDocType === "invoice"
        ? "INVOICE"
        : "QUOTATION"
      : parsed.blueprint.headingTitle;

  const adjustedBlueprint: ImportedDocxBlueprint = {
    ...parsed.blueprint,
    headingTitle: adjustedHeading,
  };

  const roles = new Set(adjustedBlueprint.columns.map((c) => c.role));
  const templateId = `custom_${targetDocType}_${Date.now()}`;

  const template: TemplateTheme = {
    id: templateId,
    name: baseComp
      ? `${company.name} — ${typeLabel} (.docx)`
      : parsed.suggestedTemplateName,
    description: `Uploaded ${typeLabel} template from "${
      options?.fileName || "document.docx"
    }" — preserves ${adjustedBlueprint.columns.length} columns (${adjustedBlueprint.columns
      .map((c) => c.headerText)
      .join(" | ")}), letterhead & layout.`,
    companyId: company.id,
    targetDocType,
    isCustomImported: true,
    layout: "custom-imported",
    primaryColor: parsed.primaryColor,
    secondaryColor: "#0f172a",
    accentColor: parsed.primaryColor,
    fontFamily: parsed.fontFamily,
    showLogo: true,
    showItemCode: roles.has("itemCode"),
    showSpecifications: roles.has("specification") || roles.has("description"),
    showUnit: roles.has("unit"),
    showLineDiscount: roles.has("discount"),
    showLineTax: roles.has("tax"),
    showAmountInWords: Boolean(adjustedBlueprint.hasAmountInWordsInTemplate),
    showBankDetails: Boolean(adjustedBlueprint.hasBankDetailsInTemplate),
    showSignatureStamp: Boolean(
      adjustedBlueprint.hasExplicitSignatureRow ||
        !adjustedBlueprint.preserveExactFlow
    ),
    showTerms: Boolean(
      parsed.extractedCompany.defaultTerms &&
        parsed.extractedCompany.defaultTerms.length > 0
    ),
    docxBlueprint: adjustedBlueprint,
    importedMetadata: {
      sourceFileName: options?.fileName || "template.docx",
      detectedColumns: adjustedBlueprint.columns.map((c) => c.headerText),
      detectedTerms: company.defaultTerms,
      parsedAt: Date.now(),
    },
  };

  company.linkedTemplates = {
    ...(company.linkedTemplates || {}),
    [targetDocType]: template.id,
  };

  return { template, company };
}
