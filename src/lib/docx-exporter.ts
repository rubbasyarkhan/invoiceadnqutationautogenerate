import {
  AlignmentType,
  BorderStyle,
  Document,
  ImageRun,
  Packer,
  PageBreak,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from "docx";
import {
  CompanyProfile,
  DocumentType,
  DocxEmbeddedImage,
  DocxVisualBlock,
  DocxVisualParagraph,
  InvoiceDocument,
  TemplateTheme,
} from "@/types";
import { deriveDocumentForType, formatCurrency } from "./math-engine";
import { resolveTemplateForDocType } from "./template-resolver";

function cleanHex(hex?: string): string | undefined {
  if (!hex) return undefined;
  const c = hex.trim().replace(/^#/, "").toUpperCase();
  return /^[0-9A-F]{6}$/.test(c) ? c : undefined;
}

function isDarkHex(hex?: string): boolean {
  const c = cleanHex(hex);
  if (!c) return false;
  const r = parseInt(c.slice(0, 2), 16);
  const g = parseInt(c.slice(2, 4), 16);
  const b = parseInt(c.slice(4, 6), 16);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 < 0.52;
}

function toAlignment(align?: "left" | "center" | "right") {
  if (align === "center") return AlignmentType.CENTER;
  if (align === "right") return AlignmentType.RIGHT;
  return AlignmentType.LEFT;
}

function isFloatingDecoration(img: DocxEmbeddedImage): boolean {
  const w = img.widthPx || 0;
  const h = img.heightPx || 0;
  if (w > 0 && w <= 36 && h >= 220) return true;
  if (w >= 260 && h >= 260 && Math.abs(w - h) <= 45) return true;
  return false;
}

function dataUrlToUint8Array(dataUrl: string): {
  bytes: Uint8Array;
  type: "png" | "jpg" | "gif" | "bmp";
} | null {
  try {
    const m = dataUrl.match(/^data:image\/([a-zA-Z0-9+.-]+);base64,(.+)$/);
    if (!m) return null;
    const rawMime = m[1].toLowerCase();
    const imgType: "png" | "jpg" | "gif" | "bmp" =
      rawMime.includes("png")
        ? "png"
        : rawMime.includes("gif")
        ? "gif"
        : rawMime.includes("bmp")
        ? "bmp"
        : "jpg";
    const binStr = atob(m[2]);
    const bytes = new Uint8Array(binStr.length);
    for (let i = 0; i < binStr.length; i++) {
      bytes[i] = binStr.charCodeAt(i);
    }
    return { bytes, type: imgType };
  } catch {
    return null;
  }
}

function makeImageRun(img: DocxEmbeddedImage, maxW = 540, maxH = 140): ImageRun | null {
  const decoded = dataUrlToUint8Array(img.dataUrl);
  if (!decoded) return null;
  const origW = img.widthPx || (img.isBanner ? 540 : 64);
  const origH = img.heightPx || (img.isBanner ? 95 : 64);
  const ratio = Math.min(1, maxW / origW, maxH / origH);
  const w = Math.max(10, Math.round(origW * ratio));
  const h = Math.max(10, Math.round(origH * ratio));
  return new ImageRun({
    data: decoded.bytes,
    type: decoded.type,
    transformation: { width: w, height: h },
  });
}

function buildPageChildren(
  masterDoc: InvoiceDocument,
  template: TemplateTheme,
  targetType: DocumentType
): (Paragraph | Table)[] {
  const doc = deriveDocumentForType(masterDoc, targetType);
  const bp = template.docxBlueprint;
  const isDC = targetType === "dc";
  const isInvoice = targetType === "invoice";
  const hiddenIds = new Set<string>(doc.hiddenTemplateBlockIds || []);

  const primaryHex = cleanHex(template.primaryColor) || "1E3A5F";
  const borderHex = cleanHex(bp?.tableBorderColor) || "CBD5E1";
  const headerBgHex = cleanHex(bp?.tableHeaderBg) || primaryHex;
  const headerTextHex = isDarkHex(headerBgHex)
    ? "FFFFFF"
    : cleanHex(bp?.tableHeaderTextColor) || "0F172A";

  const activeDocNumber = isDC
    ? doc.dcNo || doc.docNumber
    : isInvoice
    ? doc.invoiceNo || doc.docNumber
    : doc.quotationNo || doc.docNumber;

  const activeDocDate = isDC
    ? doc.dcDate || doc.issueDate
    : isInvoice
    ? doc.invoiceDate || doc.issueDate
    : doc.quotationDate || doc.issueDate;

  const displayHeading = isDC
    ? "DELIVERY CHALLAN"
    : isInvoice
    ? "INVOICE"
    : "QUOTATION";

  const defaultsByKey = new Map<string, string>();
  for (const f of bp?.detectedTemplateFields || []) {
    if (f.defaultValue) defaultsByKey.set(f.key, f.defaultValue);
  }

  const resolveText = (raw: string): string => {
    if (!raw) return "";
    let out = raw
      .replace(/\{\{DOC_TITLE\}\}/g, displayHeading)
      .replace(/\{\{DOC_NO\}\}/g, activeDocNumber || "")
      .replace(/\{\{DATE\}\}/g, activeDocDate || "")
      .replace(
        /\{\{CLIENT_COMPANY\}\}/g,
        doc.client.companyName || doc.client.name || ""
      )
      .replace(/\{\{CLIENT_ATT\}\}/g, doc.client.contactPerson || "")
      .replace(/\{\{CLIENT_DESIGNATION\}\}/g, doc.client.designation || "")
      .replace(/\{\{PROJECT\}\}/g, doc.referenceNo || "")
      .replace(/\{\{FIELD_([a-z0-9_]+)\}\}/g, (_, key: string) => {
        const val = doc.customFieldValues?.[key];
        if (val !== undefined && val !== "") return val;
        return defaultsByKey.get(key) || "";
      });

    if (/\{\{DOC_NO\}\}/.test(raw)) {
      out = out.replace(
        /^(?:quote|quotation|tax\s*invoice|invoice|challan|dc|ref(?:erence)?)\s*(?:no\.?|#)?\s*:/i,
        "REF NO.:"
      );
    }
    return out;
  };

  const children: (Paragraph | Table)[] = [];

  const renderVisualParagraphsToDocx = (
    p: DocxVisualParagraph,
    isPostSection: boolean,
    cellBg?: string
  ): Paragraph[] => {
    if (hiddenIds.has(p.id)) return [];
    const tokenKeyMatch = p.text.match(/\{\{FIELD_([a-z0-9_]+)\}\}/i);
    if (tokenKeyMatch && hiddenIds.has(`field_${tokenKeyMatch[1].toLowerCase()}`)) {
      return [];
    }
    if (!isPostSection && (isInvoice || isDC) && /^validity\s*:/i.test(p.text.trim())) {
      return [];
    }

    const edited = doc.editedTemplateTexts?.[p.id];
    const resolved = edited !== undefined ? edited : resolveText(p.text);
    const visibleImages = (p.images || []).filter((im) => !isFloatingDecoration(im));
    if (!resolved && visibleImages.length === 0) return [];

    if (
      isPostSection &&
      /^•?\s*note\s*:?\s*$/i.test(resolved.trim()) &&
      !(isDC ? doc.dcNotes : doc.notes)?.trim()
    ) {
      return [];
    }

    const bgHex = cleanHex(p.bgColor || cellBg);
    const darkBg = isDarkHex(bgHex);
    const textHex = darkBg
      ? "FFFFFF"
      : cleanHex(p.textColor) || "0F172A";
    const sizeHalfPt = Math.max(16, Math.min(44, (p.fontSizePt || 10) * 2));

    // Post-table live Totals rows
    if (isPostSection && resolved) {
      const low = resolved.toLowerCase();
      if (/^sub\s*total\b/i.test(low)) {
        if (isDC) return [];
        return [
          new Paragraph({
            alignment: AlignmentType.RIGHT,
            spacing: { after: 60 },
            children: [
              new TextRun({ text: "Total:   ", size: 20, color: "334155" }),
              new TextRun({
                text: formatCurrency(doc.subtotal, doc.currency),
                bold: true,
                size: 20,
                color: "0F172A",
              }),
            ],
          }),
        ];
      }
      if (/^(?:sales\s*)?(?:tax|gst|vat)\b/i.test(low)) {
        if (isDC) return [];
        return [
          new Paragraph({
            alignment: AlignmentType.RIGHT,
            spacing: { after: 60 },
            children: [
              new TextRun({ text: `${resolved}:   `, size: 20, color: "334155" }),
              new TextRun({
                text: formatCurrency(doc.taxTotal, doc.currency),
                bold: true,
                size: 20,
                color: "0F172A",
              }),
            ],
          }),
        ];
      }
      if (/^(?:grand\s*total|net\s*total|total\s*amount)\b/i.test(low)) {
        if (isDC) {
          const totalQty =
            doc.totalQuantity ??
            doc.items.reduce((s, it) => s + (Number(it.quantity) || 0), 0);
          return [
            new Paragraph({
              alignment: AlignmentType.RIGHT,
              spacing: { before: 80, after: 60 },
              children: [
                new TextRun({
                  text: `Total Quantity:   ${totalQty} Units`,
                  bold: true,
                  size: 22,
                  color: primaryHex,
                }),
              ],
            }),
          ];
        }
        return [
          new Paragraph({
            alignment: AlignmentType.RIGHT,
            spacing: { before: 80, after: 60 },
            children: [
              new TextRun({
                text: `${resolved}:   ${formatCurrency(doc.grandTotal, doc.currency)}`,
                bold: true,
                size: 22,
                color: primaryHex,
              }),
            ],
          }),
        ];
      }
    }

    // Special formatting for Label: Value pairs (e.g. PROJECT: in cyan + value in bold black below)
    const fieldPairMatch =
      edited === undefined
        ? p.text.match(
            /^([^:]+:)\s*(\{\{(?:FIELD_([a-z0-9_]+)|PROJECT|CLIENT_[A-Z_]+|DOC_NO|DATE)\}\})$/i
          )
        : null;

    if (fieldPairMatch && !darkBg) {
      const isDocNo = /\{\{DOC_NO\}\}/i.test(fieldPairMatch[2]);
      const rawLabel = isDocNo ? "REF NO.:" : fieldPairMatch[1];
      const val = resolveText(fieldPairMatch[2]);
      const fKey = (fieldPairMatch[3] || "").toLowerCase();
      if (fKey === "project" || /^project\s*:$/i.test(rawLabel.trim())) {
        const paras = [
          new Paragraph({
            alignment: toAlignment(p.align),
            spacing: { after: 40 },
            children: [
              new TextRun({
                text: rawLabel,
                bold: Boolean(p.bold),
                size: sizeHalfPt,
                color: textHex,
              }),
            ],
          }),
        ];
        if (val) {
          paras.push(
            new Paragraph({
              alignment: toAlignment(p.align),
              spacing: { after: 60 },
              children: [
                new TextRun({
                  text: val,
                  bold: true,
                  size: 21,
                  color: "0F172A",
                }),
              ],
            })
          );
        }
        return paras;
      }

      return [
        new Paragraph({
          alignment: toAlignment(p.align),
          spacing: { after: 40 },
          children: [
            new TextRun({
              text: `${rawLabel} `,
              bold: Boolean(p.bold),
              size: sizeHalfPt,
              color: textHex,
            }),
            new TextRun({
              text: val,
              bold: true,
              size: sizeHalfPt,
              color: "0F172A",
            }),
          ],
        }),
      ];
    }

    const runs: (TextRun | ImageRun)[] = [];
    for (const im of visibleImages) {
      const isIcon = (im.widthPx || 0) <= 24 && (im.heightPx || 0) <= 24;
      const ir = makeImageRun(
        im,
        isIcon ? 14 : im.isBanner ? 540 : 120,
        isIcon ? 14 : im.isBanner ? 130 : 80
      );
      if (ir) runs.push(ir);
    }
    if (resolved) {
      if (runs.length > 0) runs.push(new TextRun({ text: "  " }));
      runs.push(
        new TextRun({
          text: resolved,
          bold: Boolean(p.bold),
          italics: Boolean(p.italic),
          size: sizeHalfPt,
          color: textHex,
        })
      );
    }

    return [
      new Paragraph({
        alignment: toAlignment(p.align),
        spacing: { after: 60 },
        children: runs,
      }),
    ];
  };

  const renderVisualBlockToDocx = (
    blk: DocxVisualBlock,
    isPostSection: boolean
  ) => {
    if (blk.kind === "p") {
      children.push(...renderVisualParagraphsToDocx(blk.p, isPostSection));
      return;
    }

    const tblBorder = cleanHex(blk.borderColor) || borderHex;
    const rows = blk.rows.map((row) => {
      const cells = row.cells.map((cell) => {
        const cellHasTerms =
          isPostSection &&
          cell.paragraphs.some((cp) =>
            /^\s*(?:terms\s*(?:&|and)\s*notes?|terms\s*(?:&|and)\s*conditions?)\s*$/i.test(
              cp.text || ""
            )
          );
        const hideCell = cellHasTerms && (isInvoice || isDC);
        const cellBgHex = cleanHex(cell.bgColor);
        const showBorder =
          cell.hasBorders ||
          blk.borderStyle === "full-grid" ||
          blk.hasInsideH ||
          blk.hasInsideV ||
          blk.hasOuterFrame;

        const cellParas = hideCell
          ? [new Paragraph({ text: "" })]
          : cell.paragraphs.flatMap((cp) =>
              renderVisualParagraphsToDocx(cp, isPostSection, cell.bgColor)
            );

        return new TableCell({
          columnSpan: cell.colSpan,
          width: cell.widthPercent
            ? { size: cell.widthPercent, type: WidthType.PERCENTAGE }
            : undefined,
          shading: cellBgHex
            ? { type: ShadingType.CLEAR, color: "auto", fill: cellBgHex }
            : undefined,
          borders: showBorder
            ? {
                top: { style: BorderStyle.SINGLE, size: 4, color: tblBorder },
                bottom: { style: BorderStyle.SINGLE, size: 4, color: tblBorder },
                left: { style: BorderStyle.SINGLE, size: 4, color: tblBorder },
                right: { style: BorderStyle.SINGLE, size: 4, color: tblBorder },
              }
            : {
                top: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
                bottom: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
                left: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
                right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
              },
          margins: { top: 80, bottom: 80, left: 110, right: 110 },
          children:
            cellParas.length > 0 ? cellParas : [new Paragraph({ text: "" })],
        });
      });
      return new TableRow({ children: cells });
    });

    const isCompactMeta =
      !isPostSection &&
      blk.rows.length === 1 &&
      blk.rows[0].cells.length === 1 &&
      Boolean(blk.rows[0].cells[0].bgColor) &&
      !isDarkHex(blk.rows[0].cells[0].bgColor);

    children.push(
      new Table({
        width: {
          size: isCompactMeta ? 42 : 100,
          type: WidthType.PERCENTAGE,
        },
        rows,
      })
    );
    children.push(new Paragraph({ spacing: { after: 80 }, text: "" }));
  };

  // 1. PRE-TABLE SECTION (Exact uploaded Word blocks OR clean fallback header)
  if (bp?.exactPreBlocks && bp.exactPreBlocks.length > 0) {
    for (const blk of bp.exactPreBlocks) {
      renderVisualBlockToDocx(blk, false);
    }
  } else {
    if (bp?.logoDataUrl) {
      const ir = makeImageRun({ dataUrl: bp.logoDataUrl, isBanner: true }, 540, 130);
      if (ir) {
        children.push(
          new Paragraph({ alignment: AlignmentType.CENTER, children: [ir] })
        );
      }
    }
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 120, after: 120 },
        children: [
          new TextRun({
            text: displayHeading,
            bold: true,
            size: 32,
            color: primaryHex,
          }),
        ],
      })
    );
    children.push(
      new Paragraph({
        spacing: { after: 80 },
        children: [
          new TextRun({
            text: `REF NO.: ${activeDocNumber}    |    DATE: ${activeDocDate}`,
            bold: true,
            size: 20,
          }),
        ],
      })
    );
    children.push(
      new Paragraph({
        spacing: { after: 120 },
        children: [
          new TextRun({
            text: `Customer: ${doc.client.companyName || doc.client.name || ""}${
              doc.client.contactPerson ? `   |   Attn: ${doc.client.contactPerson}` : ""
            }`,
            size: 20,
          }),
        ],
      })
    );
  }

  // User-added extra custom fields
  const extraFields = (doc.extraCustomFields || []).filter(
    (ef) => ef.label.trim() || ef.value.trim()
  );
  if (extraFields.length > 0) {
    children.push(
      new Paragraph({
        spacing: { after: 100 },
        children: extraFields.flatMap((ef, idx) => [
          new TextRun({
            text: `${idx > 0 ? "    |    " : ""}${
              ef.label.replace(/:$/, "")
            }: `,
            bold: true,
            size: 20,
            color: primaryHex,
          }),
          new TextRun({ text: ef.value, size: 20, color: "0F172A" }),
        ]),
      })
    );
  }

  // 2. ITEMS TABLE (hides prices & amounts on Delivery Challan)
  const rawCols = bp?.columns?.length
    ? bp.columns
    : [
        { id: "sn", headerText: "#", role: "serial" as const, align: "center" as const, widthPercent: 8 },
        { id: "desc", headerText: "ITEM / DESCRIPTION", role: "description" as const, align: "left" as const, widthPercent: 48 },
        { id: "qty", headerText: "QTY", role: "quantity" as const, align: "center" as const, widthPercent: 12 },
        { id: "rate", headerText: "UNIT RATE", role: "unitPrice" as const, align: "right" as const, widthPercent: 16 },
        { id: "amt", headerText: "AMOUNT", role: "total" as const, align: "right" as const, widthPercent: 16 },
      ];

  const activeCols = isDC
    ? rawCols.filter(
        (c) =>
          c.role !== "unitPrice" &&
          c.role !== "discount" &&
          c.role !== "tax" &&
          c.role !== "total"
      )
    : rawCols;

  const headerRow = new TableRow({
    tableHeader: true,
    children: activeCols.map(
      (col) =>
        new TableCell({
          width: col.widthPercent
            ? { size: col.widthPercent, type: WidthType.PERCENTAGE }
            : undefined,
          shading: {
            type: ShadingType.CLEAR,
            color: "auto",
            fill: headerBgHex,
          },
          borders: {
            top: { style: BorderStyle.SINGLE, size: 6, color: borderHex },
            bottom: { style: BorderStyle.SINGLE, size: 6, color: borderHex },
            left: { style: BorderStyle.SINGLE, size: 4, color: borderHex },
            right: { style: BorderStyle.SINGLE, size: 4, color: borderHex },
          },
          margins: { top: 90, bottom: 90, left: 100, right: 100 },
          children: [
            new Paragraph({
              alignment: toAlignment(col.align),
              children: [
                new TextRun({
                  text: col.headerText || "",
                  bold: true,
                  size: 19,
                  color: headerTextHex,
                }),
              ],
            }),
          ],
        })
    ),
  });

  const itemRows = doc.items.map(
    (item, idx) =>
      new TableRow({
        children: activeCols.map((col) => {
          let val = "";
          if (col.role === "serial") val = String(idx + 1);
          else if (col.role === "description") val = item.description || "";
          else if (col.role === "specification") val = item.specification || "";
          else if (col.role === "quantity") val = String(item.quantity ?? "");
          else if (col.role === "unit") val = item.unit || "";
          else if (col.role === "unitPrice")
            val = formatCurrency(item.unitPrice, doc.currency);
          else if (col.role === "total")
            val = formatCurrency(item.total, doc.currency);
          else if (col.role === "remarks") val = item.remarks || "";

          return new TableCell({
            borders: {
              top: { style: BorderStyle.SINGLE, size: 4, color: borderHex },
              bottom: { style: BorderStyle.SINGLE, size: 4, color: borderHex },
              left: { style: BorderStyle.SINGLE, size: 4, color: borderHex },
              right: { style: BorderStyle.SINGLE, size: 4, color: borderHex },
            },
            margins: { top: 80, bottom: 80, left: 100, right: 100 },
            children: [
              new Paragraph({
                alignment: toAlignment(col.align),
                children: [
                  new TextRun({
                    text: val,
                    size: 19,
                    color: "0F172A",
                  }),
                ],
              }),
            ],
          });
        }),
      })
  );

  children.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [headerRow, ...itemRows],
    })
  );
  children.push(new Paragraph({ spacing: { after: 100 }, text: "" }));

  // 3. POST-TABLE SECTION (Exact uploaded Word post-table blocks OR clean totals)
  if (bp?.exactPostBlocks && bp.exactPostBlocks.length > 0) {
    for (const blk of bp.exactPostBlocks) {
      renderVisualBlockToDocx(blk, true);
    }
  } else if (!isDC) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.RIGHT,
        spacing: { after: 60 },
        children: [
          new TextRun({ text: "Total:   ", size: 20 }),
          new TextRun({
            text: formatCurrency(doc.subtotal, doc.currency),
            bold: true,
            size: 20,
          }),
        ],
      })
    );
    if (doc.taxTotal > 0) {
      children.push(
        new Paragraph({
          alignment: AlignmentType.RIGHT,
          spacing: { after: 60 },
          children: [
            new TextRun({ text: "Tax / GST:   ", size: 20 }),
            new TextRun({
              text: formatCurrency(doc.taxTotal, doc.currency),
              bold: true,
              size: 20,
            }),
          ],
        })
      );
    }
    children.push(
      new Paragraph({
        alignment: AlignmentType.RIGHT,
        spacing: { after: 120 },
        children: [
          new TextRun({
            text: `Grand Total:   ${formatCurrency(doc.grandTotal, doc.currency)}`,
            bold: true,
            size: 22,
            color: primaryHex,
          }),
        ],
      })
    );
  } else {
    const totalQty =
      doc.totalQuantity ??
      doc.items.reduce((s, it) => s + (Number(it.quantity) || 0), 0);
    children.push(
      new Paragraph({
        alignment: AlignmentType.RIGHT,
        spacing: { after: 120 },
        children: [
          new TextRun({
            text: `Total Quantity:   ${totalQty} Units`,
            bold: true,
            size: 22,
            color: primaryHex,
          }),
        ],
      })
    );
  }

  // 4. DEDUPLICATED FOOTER ADDRESS
  if (bp?.footerLines && bp.footerLines.length > 0 && !hiddenIds.has("doc_footer_line")) {
    const rawParts = bp.footerLines
      .flatMap((line) => line.split(/\s*•\s*/))
      .map((s) => s.replace(/\s+/g, " ").trim())
      .filter(Boolean);
    const seen = new Set<string>();
    const uniqueParts: string[] = [];
    for (const part of rawParts) {
      const k = part.toLowerCase();
      if (!seen.has(k)) {
        seen.add(k);
        uniqueParts.push(part);
      }
    }
    const footerText =
      doc.editedTemplateTexts?.["doc_footer_line"] ?? uniqueParts.join("  •  ");
    if (footerText.trim()) {
      children.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 160 },
          children: [
            new TextRun({
              text: footerText,
              size: 17,
              color: "64748B",
            }),
          ],
        })
      );
    }
  }

  return children;
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Exports a single document (Quotation, Invoice, or Delivery Challan) as a native .docx Word file.
 */
export async function exportSingleToDocx(
  masterDoc: InvoiceDocument,
  template: TemplateTheme,
  targetType: DocumentType
): Promise<boolean> {
  try {
    const children = buildPageChildren(masterDoc, template, targetType);
    const wordDoc = new Document({
      sections: [
        {
          properties: {
            page: {
              margin: { top: 720, bottom: 720, left: 720, right: 720 },
            },
          },
          children,
        },
      ],
    });
    const blob = await Packer.toBlob(wordDoc);
    const refNo =
      targetType === "invoice"
        ? masterDoc.invoiceNo
        : targetType === "dc"
        ? masterDoc.dcNo
        : masterDoc.quotationNo;
    const prefix =
      targetType === "invoice"
        ? "Invoice"
        : targetType === "dc"
        ? "DeliveryChallan"
        : "Quotation";
    const safeComp = (masterDoc.company.name || "DocSet")
      .replace(/[^a-zA-Z0-9]+/g, "_")
      .slice(0, 28);
    triggerBlobDownload(blob, `${prefix}_${refNo}_${safeComp}.docx`);
    return true;
  } catch (err) {
    console.error("DOCX single export failed:", err);
    return false;
  }
}

/**
 * Exports all 3 documents (Quotation + Invoice + Delivery Challan) into one 3-page .docx Word file.
 */
export async function exportCompleteSetToDocx(
  masterDoc: InvoiceDocument,
  allTemplates: TemplateTheme[],
  activeCompany: CompanyProfile,
  fallbackTemplate: TemplateTheme
): Promise<boolean> {
  try {
    const types: DocumentType[] = ["quotation", "invoice", "dc"];
    const allChildren: (Paragraph | Table)[] = [];

    types.forEach((dt, idx) => {
      if (idx > 0) {
        allChildren.push(new Paragraph({ children: [new PageBreak()] }));
      }
      const tpl = resolveTemplateForDocType(
        dt,
        masterDoc,
        activeCompany,
        fallbackTemplate,
        allTemplates
      );
      allChildren.push(...buildPageChildren(masterDoc, tpl, dt));
    });

    const wordDoc = new Document({
      sections: [
        {
          properties: {
            page: {
              margin: { top: 720, bottom: 720, left: 720, right: 720 },
            },
          },
          children: allChildren,
        },
      ],
    });
    const blob = await Packer.toBlob(wordDoc);
    const safeComp = (masterDoc.company.name || "DocSet")
      .replace(/[^a-zA-Z0-9]+/g, "_")
      .slice(0, 28);
    triggerBlobDownload(
      blob,
      `CompleteSet_${masterDoc.quotationNo}_${masterDoc.invoiceNo}_${masterDoc.dcNo}_${safeComp}.docx`
    );
    return true;
  } catch (err) {
    console.error("DOCX complete set export failed:", err);
    return false;
  }
}
