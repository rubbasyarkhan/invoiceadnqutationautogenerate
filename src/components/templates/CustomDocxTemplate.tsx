"use client";

import React from "react";
import {
  DocxEmbeddedImage,
  DocxRichParagraph,
  DocxTableColumn,
  DocxVisualBlock,
  DocxVisualParagraph,
  ImportedDocxBlueprint,
  InvoiceDocument,
  TemplateTheme,
} from "@/types";
import { formatCurrency, recalculateDocument } from "@/lib/math-engine";
import { normalizeManualReferenceNumber } from "@/lib/sequence-manager";

interface CustomDocxTemplateProps {
  document: InvoiceDocument;
  theme: TemplateTheme;
  isEditable?: boolean;
  onUpdateDocument?: (doc: InvoiceDocument) => void;
}

const DEFAULT_BLUEPRINT: ImportedDocxBlueprint = {
  headingTitle: "TAX INVOICE",
  headerLayout: "split",
  titleStyle: "underlined",
  titleAlignment: "center",
  metaLayout: "boxed-table",
  buyerHeadingLabel: "BILL TO",
  docNoLabel: "Invoice No:",
  dateLabel: "Date:",
  poLabel: "P.O. No:",
  dueOrValidLabel: "Due Date:",
  tableBorderStyle: "full-grid",
  tableBorderColor: "#000000",
  tableHeaderBg: "#FFFFFF",
  tableHeaderTextColor: "#000000",
  columns: [
    { id: "c_sr", headerText: "S/NO", role: "serial", widthPercent: 9, align: "center" },
    { id: "c_desc", headerText: "DESCRIPTION", role: "description", widthPercent: 49, align: "left" },
    { id: "c_qty", headerText: "QTY", role: "quantity", widthPercent: 10, align: "center" },
    { id: "c_rate", headerText: "RATE", role: "unitPrice", widthPercent: 15, align: "right" },
    { id: "c_amt", headerText: "AMOUNT", role: "total", widthPercent: 17, align: "right" },
  ],
  totalsInTable: false,
  totalsStyle: "standalone-amount-box",
  subtotalLabel: "Sub Total",
  discountLabel: "Discount",
  taxLabel: "Sales Tax",
  grandTotalLabel: "TOTAL AMOUNT",
  amountInWordsLabel: "Amount in Words:",
  signatureColumns: [],
};

function isDarkHex(hex?: string): boolean {
  const c = (hex || "").replace(/^#/, "");
  if (c.length !== 6) return false;
  const r = parseInt(c.slice(0, 2), 16);
  const g = parseInt(c.slice(2, 4), 16);
  const b = parseInt(c.slice(4, 6), 16);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 < 0.58;
}

function isWhiteHex(hex?: string): boolean {
  if (!hex) return true;
  const c = hex.replace(/^#/, "");
  if (c.length !== 6) return false;
  const r = parseInt(c.slice(0, 2), 16);
  const g = parseInt(c.slice(2, 4), 16);
  const b = parseInt(c.slice(4, 6), 16);
  return r > 240 && g > 240 && b > 240;
}

function formatDateForTemplate(
  isoDate: string,
  fmt?: "DMY_SLASH" | "DMY_DASH" | "ISO"
): string {
  if (!isoDate) return "";
  const m = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return isoDate;
  if (fmt === "DMY_SLASH") return `${m[3]}/${m[2]}/${m[1]}`;
  if (fmt === "DMY_DASH") return `${m[3]}-${m[2]}-${m[1]}`;
  return isoDate;
}

export const CustomDocxTemplate: React.FC<CustomDocxTemplateProps> = ({
  document: doc,
  theme,
  isEditable = true,
  onUpdateDocument,
}) => {
  const bp: ImportedDocxBlueprint = theme.docxBlueprint || DEFAULT_BLUEPRINT;
  const { company, client, items, currency, deliveryDetails } = doc;
  const isDC = doc.type === "dc";
  const isInvoice = doc.type === "invoice";

  const primaryColor = theme.primaryColor || "#000000";
  const borderColor = bp.tableBorderColor || "#000000";
  const borderWidth = bp.tallFramedBodyBox || bp.hasSplitHeaderTable ? "1.5px" : "1px";

  // Keep white header white unless user explicitly chose a non-black custom accent swatch
  const userChangedAccent =
    theme.primaryColor &&
    theme.primaryColor !== "#000000" &&
    theme.primaryColor !== bp.tableHeaderBg &&
    !isWhiteHex(bp.tableHeaderBg);

  const headerBg = userChangedAccent
    ? theme.primaryColor
    : bp.tableHeaderBg || "#FFFFFF";
  const headerTextColor = isDarkHex(headerBg)
    ? "#FFFFFF"
    : bp.tableHeaderTextColor || "#000000";

  const logoSrc = company.logoUrl || bp.logoDataUrl;
  const hasSeparateSpecCol = bp.columns.some((c) => c.role === "specification");

  // Delivery Challan (DC) NEVER shows prices, taxes, discounts, or amounts
  const effectiveColumns: DocxTableColumn[] = isDC
    ? bp.columns.filter(
        (c) =>
          c.role !== "unitPrice" &&
          c.role !== "discount" &&
          c.role !== "tax" &&
          c.role !== "total"
      )
    : bp.columns;

  const matchesUploadedType =
    !theme.targetDocType ||
    theme.targetDocType === "all" ||
    theme.targetDocType === doc.type;

  const displayHeading = matchesUploadedType
    ? bp.headingTitle
    : isDC
    ? "DELIVERY CHALLAN"
    : isInvoice
    ? "INVOICE"
    : "QUOTATION";

  const displayBuyerHeading = matchesUploadedType
    ? bp.buyerHeadingLabel
    : isDC
    ? "DELIVER TO"
    : isInvoice
    ? "BILL TO"
    : "QUOTATION FOR";

  const displayDocNoLabel = matchesUploadedType
    ? bp.docNoLabel
    : isDC
    ? "Challan No:"
    : isInvoice
    ? "Invoice No:"
    : "Quotation No:";

  const commitUpdate = (partial: Partial<InvoiceDocument>) => {
    if (!onUpdateDocument) return;
    onUpdateDocument(recalculateDocument({ ...doc, ...partial }));
  };

  const handleUpdateCompany = (field: string, value: string) => {
    commitUpdate({ company: { ...doc.company, [field]: value.trim() } });
  };

  const handleUpdateClient = (field: string, value: string) => {
    const clean = value.trim();
    if (field === "companyName") {
      commitUpdate({
        client: { ...doc.client, companyName: clean, name: clean },
      });
    } else {
      commitUpdate({ client: { ...doc.client, [field]: clean } });
    }
  };

  const handleUpdateRefNumber = (rawValue: string) => {
    const normalizedRef = normalizeManualReferenceNumber(doc.type, rawValue);
    if (doc.type === "invoice") {
      commitUpdate({ invoiceNo: normalizedRef });
    } else if (doc.type === "dc") {
      commitUpdate({ dcNo: normalizedRef });
    } else {
      commitUpdate({ quotationNo: normalizedRef });
    }
  };

  const handleUpdateItem = (index: number, field: string, value: any) => {
    const updated = [...doc.items];
    updated[index] = { ...updated[index], [field]: value };
    commitUpdate({ items: updated });
  };

  const handleUpdateCustomCell = (
    index: number,
    colId: string,
    value: string
  ) => {
    const updated = [...doc.items];
    updated[index] = {
      ...updated[index],
      customFields: {
        ...(updated[index].customFields || {}),
        [colId]: value.trim(),
      },
    };
    commitUpdate({ items: updated });
  };

  const fontStack =
    theme.fontFamily === "serif"
      ? "Calibri, Georgia, 'Times New Roman', serif"
      : theme.fontFamily === "mono"
      ? "'Courier New', Consolas, monospace"
      : theme.fontFamily === "outfit"
      ? "var(--font-outfit), Calibri, sans-serif"
      : "Calibri, var(--font-inter), Arial, sans-serif";

  const totalQty = items.reduce((s, it) => s + (Number(it.quantity) || 0), 0);
  const hasAnyEnteredItem = items.some(
    (it) =>
      (it.description &&
        it.description.trim() !== "" &&
        it.description.trim() !== "Enter Item / Material Description") ||
      it.unitPrice > 0
  );

  const renderEmbeddedImages = (
    imgs?: DocxEmbeddedImage[],
    defaultAlign?: "left" | "center" | "right"
  ) => {
    if (!imgs || imgs.length === 0) return null;
    if (imgs.length >= 2) {
      return (
        <div className="flex items-center justify-between gap-4 my-1.5 w-full">
          {imgs.map((img, i) => (
            <img
              key={i}
              src={img.dataUrl}
              alt="Template Header Graphic"
              style={{
                maxWidth: img.widthPx ? `${Math.min(img.widthPx, 340)}px` : "48%",
                maxHeight: "145px",
              }}
              className="h-auto object-contain"
            />
          ))}
        </div>
      );
    }

    const single = imgs[0];
    const align = single.align || defaultAlign || "center";
    const isWide = single.isBanner || !single.widthPx || single.widthPx >= 240;

    return (
      <div
        className={`my-1 w-full flex ${
          align === "left"
            ? "justify-start"
            : align === "right"
            ? "justify-end"
            : "justify-center"
        }`}
      >
        <img
          src={single.dataUrl}
          alt="Company Letterhead"
          style={{
            width: isWide
              ? single.widthPx
                ? `${Math.min(single.widthPx, 680)}px`
                : "100%"
              : single.widthPx
              ? `${single.widthPx}px`
              : "auto",
            maxWidth: "100%",
            maxHeight: "165px",
          }}
          className="h-auto object-contain"
        />
      </div>
    );
  };

  const renderExactPreParagraph = (p: DocxRichParagraph) => {
    if (p.role === "banner-only") {
      return (
        <div key={p.id} className="mb-2">
          {renderEmbeddedImages(p.images, p.align)}
        </div>
      );
    }

    if (p.role === "ref-and-date") {
      return (
        <div key={p.id} className="my-2.5 space-y-1.5">
          {renderEmbeddedImages(p.images, p.align)}
          <div className="flex items-center justify-between gap-4 text-[12.5px] font-semibold text-slate-800">
            <div>
              <span>{p.refPrefix || "Ref. "}</span>
              <span
                contentEditable={isEditable}
                suppressContentEditableWarning
                onBlur={(e) =>
                  handleUpdateRefNumber(e.currentTarget.textContent || "")
                }
                className="font-bold text-slate-900 editable-field"
                title="Click to edit reference number"
              >
                {doc.docNumber}
              </span>
            </div>
            <div>
              <span>{p.datePrefix || "Date. "}</span>
              <span className="font-semibold text-slate-900">
                {formatDateForTemplate(doc.issueDate, p.dateFormat)}
              </span>
            </div>
          </div>
        </div>
      );
    }

    if (p.role === "date-only") {
      return null; // Handled cleanly on the right of ref-and-date when paired
    }

    if (p.role === "recipient-line") {
      const hasDedicatedCompanyLine = Boolean(
        bp.preTableParagraphs?.some(
          (rp) => rp.role === "recipient-line" && rp.recipientField === "company"
        )
      );

      const baseTextStyle: React.CSSProperties = {
        paddingLeft: p.indentPx ? `${p.indentPx}px` : undefined,
        fontWeight: p.bold !== false ? 700 : 500,
        fontSize: p.fontSizePt
          ? `${Math.min(14, Math.max(10.5, p.fontSizePt))}pt`
          : "11pt",
        color: "#000000",
      };

      if (p.recipientField === "att") {
        const prefix =
          /^att/i.test(p.text) || p.recipientField === "att" ? "ATT: " : "";
        const val = hasDedicatedCompanyLine
          ? client.contactPerson || ""
          : client.contactPerson || client.companyName || client.name || "";

        return (
          <div
            key={p.id}
            className="mt-4 mb-1 leading-snug"
            style={{
              ...baseTextStyle,
              textDecoration: val && p.underline ? "underline" : undefined,
              textUnderlineOffset: val && p.underline ? "3px" : undefined,
            }}
          >
            <span
              style={{
                textDecoration: p.underline ? "underline" : undefined,
                textUnderlineOffset: p.underline ? "3px" : undefined,
              }}
            >
              {prefix}
            </span>
            <span
              contentEditable={isEditable}
              suppressContentEditableWarning
              onBlur={(e) =>
                handleUpdateClient(
                  hasDedicatedCompanyLine ? "contactPerson" : "companyName",
                  e.currentTarget.textContent || ""
                )
              }
              className="editable-field uppercase inline-block min-w-[140px]"
            >
              {val}
            </span>
          </div>
        );
      }

      if (p.recipientField === "role") {
        const roleVal = client.designation || "";
        if (!roleVal) return null;
        return (
          <div
            key={p.id}
            className="my-1 leading-snug"
            style={{
              ...baseTextStyle,
              textDecoration: p.underline ? "underline" : undefined,
              textUnderlineOffset: p.underline ? "3px" : undefined,
            }}
          >
            <span
              contentEditable={isEditable}
              suppressContentEditableWarning
              onBlur={(e) =>
                handleUpdateClient(
                  "designation",
                  e.currentTarget.textContent || ""
                )
              }
              className="editable-field uppercase"
            >
              {roleVal}
            </span>
          </div>
        );
      }

      if (p.recipientField === "company") {
        const compVal = client.companyName || client.name || "";
        if (!compVal) return null;
        return (
          <div
            key={p.id}
            className="my-1 mb-3 leading-snug"
            style={{
              ...baseTextStyle,
              textDecoration: p.underline ? "underline" : undefined,
              textUnderlineOffset: p.underline ? "3px" : undefined,
            }}
          >
            <span
              contentEditable={isEditable}
              suppressContentEditableWarning
              onBlur={(e) =>
                handleUpdateClient(
                  "companyName",
                  e.currentTarget.textContent || ""
                )
              }
              className="editable-field uppercase"
            >
              {compVal}
            </span>
          </div>
        );
      }

      return null;
    }

    if (p.role === "doc-title") {
      const alignClass =
        p.align === "left"
          ? "text-left"
          : p.align === "right"
          ? "text-right"
          : "text-center";

      if (p.bgColor && !isWhiteHex(p.bgColor)) {
        return (
          <div
            key={p.id}
            className={`my-3.5 px-4 py-2 font-extrabold tracking-wider uppercase ${alignClass}`}
            style={{
              backgroundColor: p.bgColor,
              color: isDarkHex(p.bgColor) ? "#FFFFFF" : "#000000",
              fontSize: p.fontSizePt ? `${Math.min(18, p.fontSizePt)}pt` : "14pt",
            }}
          >
            {displayHeading}
          </div>
        );
      }

      if (p.hasBoxBorder) {
        return (
          <div key={p.id} className={`my-3.5 ${alignClass}`}>
            <span
              className="inline-block px-6 py-1 font-extrabold tracking-wider uppercase"
              style={{
                border: `2px solid ${primaryColor}`,
                color: primaryColor,
                fontSize: p.fontSizePt ? `${Math.min(18, p.fontSizePt)}pt` : "14pt",
              }}
            >
              {displayHeading}
            </span>
          </div>
        );
      }

      return (
        <div key={p.id} className={`my-3.5 ${alignClass}`}>
          <span
            className="inline-block font-extrabold tracking-wide uppercase"
            style={{
              color: primaryColor,
              fontSize: p.fontSizePt ? `${Math.min(20, Math.max(14, p.fontSizePt))}pt` : "16pt",
              borderBottom: p.underline !== false ? `2.5px solid ${primaryColor}` : undefined,
              paddingBottom: "1px",
            }}
          >
            {displayHeading}
          </span>
        </div>
      );
    }

    // Static header/intro paragraph from .docx
    return (
      <div
        key={p.id}
        className={`my-1 ${
          p.align === "center"
            ? "text-center"
            : p.align === "right"
            ? "text-right"
            : "text-left"
        }`}
        style={{
          paddingLeft: p.indentPx ? `${p.indentPx}px` : undefined,
          fontWeight: p.bold ? 700 : 400,
          fontStyle: p.italic ? "italic" : undefined,
          textDecoration: p.underline ? "underline" : undefined,
          fontSize: p.fontSizePt ? `${Math.min(18, p.fontSizePt)}pt` : "10.5pt",
          color: p.textColor || "#0F172A",
        }}
      >
        {renderEmbeddedImages(p.images, p.align)}
        {p.text && <span>{p.text}</span>}
      </div>
    );
  };

  const renderItemCellContent = (
    item: InvoiceDocument["items"][number],
    idx: number,
    col: DocxTableColumn
  ) => {
    const isBlankStarterRow =
      items.length === 1 &&
      (!item.description.trim() ||
        item.description.trim() === "Enter Item / Material Description") &&
      item.unitPrice === 0;

    const bodyCellAlign: "left" | "center" | "right" =
      col.role === "description" ||
      col.role === "specification" ||
      col.role === "remarks" ||
      col.role === "custom"
        ? "left"
        : col.role === "unitPrice" ||
          col.role === "total" ||
          col.role === "discount" ||
          col.role === "tax"
        ? "right"
        : "center";

    const verticalOnlyBorder: React.CSSProperties = bp.tallFramedBodyBox
      ? {
          textAlign: bodyCellAlign,
          borderLeft: `${borderWidth} solid ${borderColor}`,
          borderRight: `${borderWidth} solid ${borderColor}`,
        }
      : {
          textAlign: bodyCellAlign,
          border:
            bp.tableBorderStyle === "full-grid"
              ? `${borderWidth} solid ${borderColor}`
              : undefined,
        };

    switch (col.role) {
      case "serial":
        return (
          <td
            key={col.id}
            className="px-2.5 py-2 font-semibold text-slate-900 align-top"
            style={verticalOnlyBorder}
          >
            {isBlankStarterRow ? "" : item.serialNo || idx + 1}
          </td>
        );

      case "itemCode":
        return (
          <td
            key={col.id}
            contentEditable={isEditable}
            suppressContentEditableWarning
            onBlur={(e) =>
              handleUpdateItem(
                idx,
                "itemCode",
                (e.currentTarget.textContent || "").trim()
              )
            }
            className="px-2.5 py-2 font-mono text-[11px] text-slate-800 align-top editable-field"
            style={verticalOnlyBorder}
          >
            {isBlankStarterRow ? "" : item.itemCode || `SN-00${idx + 1}`}
          </td>
        );

      case "description":
        return (
          <td
            key={col.id}
            className="px-3 py-2 align-top"
            style={verticalOnlyBorder}
          >
            <div
              contentEditable={isEditable}
              suppressContentEditableWarning
              onBlur={(e) =>
                handleUpdateItem(
                  idx,
                  "description",
                  (e.currentTarget.textContent || "").trim()
                )
              }
              className="font-semibold text-slate-900 editable-field min-h-[20px]"
            >
              {isBlankStarterRow ? "" : item.description}
            </div>
            {!isBlankStarterRow &&
              !hasSeparateSpecCol &&
              theme.showSpecifications &&
              item.specification && (
                <div
                  contentEditable={isEditable}
                  suppressContentEditableWarning
                  onBlur={(e) =>
                    handleUpdateItem(
                      idx,
                      "specification",
                      (e.currentTarget.textContent || "").trim()
                    )
                  }
                  className="text-[10.5px] text-slate-600 mt-0.5 editable-field"
                >
                  {item.specification}
                </div>
              )}
          </td>
        );

      case "specification":
        return (
          <td
            key={col.id}
            contentEditable={isEditable}
            suppressContentEditableWarning
            onBlur={(e) =>
              handleUpdateItem(
                idx,
                "specification",
                (e.currentTarget.textContent || "").trim()
              )
            }
            className="px-2.5 py-2 text-[11px] text-slate-700 align-top editable-field"
            style={verticalOnlyBorder}
          >
            {isBlankStarterRow ? "" : item.specification || ""}
          </td>
        );

      case "quantity":
        return (
          <td
            key={col.id}
            contentEditable={isEditable}
            suppressContentEditableWarning
            onBlur={(e) => {
              const parsed = parseFloat(
                (e.currentTarget.textContent || "").replace(/[^0-9.]/g, "")
              );
              if (!isNaN(parsed)) {
                handleUpdateItem(idx, "quantity", parsed);
              }
            }}
            className="px-2.5 py-2 font-semibold text-slate-900 align-top editable-field"
            style={verticalOnlyBorder}
          >
            {isBlankStarterRow
              ? ""
              : `${item.quantity}${
                  !effectiveColumns.some((c) => c.role === "unit") &&
                  item.unit &&
                  item.unit !== "pcs"
                    ? ` ${item.unit}`
                    : ""
                }`}
          </td>
        );

      case "unit":
        return (
          <td
            key={col.id}
            contentEditable={isEditable}
            suppressContentEditableWarning
            onBlur={(e) =>
              handleUpdateItem(
                idx,
                "unit",
                (e.currentTarget.textContent || "").trim() || "pcs"
              )
            }
            className="px-2.5 py-2 text-slate-800 align-top editable-field"
            style={verticalOnlyBorder}
          >
            {isBlankStarterRow ? "" : item.unit}
          </td>
        );

      case "unitPrice":
        return (
          <td
            key={col.id}
            contentEditable={isEditable}
            suppressContentEditableWarning
            onBlur={(e) => {
              const parsed = parseFloat(
                (e.currentTarget.textContent || "").replace(/[^0-9.]/g, "")
              );
              if (!isNaN(parsed)) {
                handleUpdateItem(idx, "unitPrice", parsed);
              }
            }}
            className="px-1.5 py-2 font-mono text-[11px] whitespace-nowrap text-slate-900 align-top editable-field"
            style={verticalOnlyBorder}
          >
            {isBlankStarterRow ? "" : formatCurrency(item.unitPrice, currency)}
          </td>
        );

      case "discount":
        return (
          <td
            key={col.id}
            contentEditable={isEditable}
            suppressContentEditableWarning
            onBlur={(e) => {
              const parsed = parseFloat(
                (e.currentTarget.textContent || "").replace(/[^0-9.]/g, "")
              );
              handleUpdateItem(idx, "discountPercent", isNaN(parsed) ? 0 : parsed);
            }}
            className="px-1.5 py-2 font-mono text-[11px] whitespace-nowrap text-slate-700 align-top editable-field"
            style={verticalOnlyBorder}
          >
            {!isBlankStarterRow && item.discountPercent
              ? `${item.discountPercent}%`
              : ""}
          </td>
        );

      case "tax":
        return (
          <td
            key={col.id}
            className="px-1.5 py-2 font-mono text-[11px] whitespace-nowrap text-slate-700 align-top"
            style={verticalOnlyBorder}
          >
            {!isBlankStarterRow && doc.taxes[0]?.rate
              ? `${doc.taxes[0].rate}%`
              : ""}
          </td>
        );

      case "total":
        return (
          <td
            key={col.id}
            className="px-1.5 py-2 font-mono text-[11px] whitespace-nowrap font-bold text-slate-900 align-top"
            style={verticalOnlyBorder}
          >
            {isBlankStarterRow ? "" : formatCurrency(item.total, currency)}
          </td>
        );

      case "remarks":
        return (
          <td
            key={col.id}
            contentEditable={isEditable}
            suppressContentEditableWarning
            onBlur={(e) =>
              handleUpdateItem(
                idx,
                "remarks",
                (e.currentTarget.textContent || "").trim()
              )
            }
            className="px-2.5 py-2 text-[11px] text-slate-800 align-top editable-field"
            style={verticalOnlyBorder}
          >
            {isBlankStarterRow ? "" : item.remarks || ""}
          </td>
        );

      default:
        return (
          <td
            key={col.id}
            contentEditable={isEditable}
            suppressContentEditableWarning
            onBlur={(e) =>
              handleUpdateCustomCell(
                idx,
                col.id,
                e.currentTarget.textContent || ""
              )
            }
            className="px-2.5 py-2 text-[11px] text-slate-800 align-top editable-field"
            style={verticalOnlyBorder}
          >
            {item.customFields?.[col.id] || col.defaultValue || ""}
          </td>
        );
    }
  };

  const renderColGroup = () => (
    <colgroup>
      {effectiveColumns.map((col) => (
        <col key={col.id} style={{ width: `${col.widthPercent}%` }} />
      ))}
    </colgroup>
  );

  const renderTableHeaderRow = () => (
    <thead>
      <tr
        style={{
          backgroundColor: headerBg,
          color: headerTextColor,
        }}
      >
        {effectiveColumns.map((col) => (
          <th
            key={col.id}
            className="px-2.5 py-1.5 font-extrabold text-[11.5px] tracking-wide"
            style={{
              textAlign: col.align,
              border:
                bp.tableBorderStyle === "full-grid" || bp.hasSplitHeaderTable
                  ? `${borderWidth} solid ${borderColor}`
                  : undefined,
              borderBottom:
                bp.tableBorderStyle !== "full-grid" && !bp.hasSplitHeaderTable
                  ? `2px solid ${primaryColor}`
                  : `${borderWidth} solid ${borderColor}`,
            }}
          >
            {col.headerText}
          </th>
        ))}
      </tr>
    </thead>
  );

  // Compute filler height so tall framed Word tables (like NEC!) keep full-height vertical dividers
  const fillerHeightPx = bp.tallFramedBodyBox
    ? Math.max(40, 230 - items.length * 34)
    : 0;

  const renderTableBodyRows = () => (
    <tbody>
      {items.map((item, idx) => {
        const rowBg =
          !bp.tallFramedBodyBox && bp.tableStripedRows && idx % 2 === 1
            ? "#F8FAFC"
            : "#FFFFFF";
        const rowBorderBottom =
          !bp.tallFramedBodyBox && bp.tableBorderStyle === "horizontal"
            ? `1px solid ${borderColor}`
            : !bp.tallFramedBodyBox && bp.tableBorderStyle === "minimal"
            ? "1px solid #E2E8F0"
            : undefined;

        return (
          <tr
            key={item.id || idx}
            style={{
              backgroundColor: rowBg,
              borderBottom: rowBorderBottom,
            }}
          >
            {effectiveColumns.map((col) =>
              renderItemCellContent(item, idx, col)
            )}
          </tr>
        );
      })}

      {fillerHeightPx > 0 && (
        <tr style={{ height: `${fillerHeightPx}px` }}>
          {effectiveColumns.map((col) => (
            <td
              key={`filler_${col.id}`}
              style={{
                borderLeft: `${borderWidth} solid ${borderColor}`,
                borderRight: `${borderWidth} solid ${borderColor}`,
                borderBottom: `${borderWidth} solid ${borderColor}`,
              }}
            />
          ))}
        </tr>
      )}
    </tbody>
  );

  const renderMetadataTableIfApplicable = () => {
    if (bp.preserveExactFlow && !bp.hasPreMetaTable) return null;

    if (bp.metaLayout === "boxed-table") {
      return (
        <table
          className="w-full text-xs mb-4"
          style={{
            borderCollapse: "collapse",
            border: `1px solid ${borderColor}`,
          }}
        >
          <tbody>
            <tr>
              <td
                className="p-3 align-top w-[55%]"
                style={{ borderRight: `1px solid ${borderColor}` }}
              >
                <div
                  className="text-[10.5px] font-bold uppercase tracking-wider mb-1"
                  style={{ color: primaryColor }}
                >
                  {displayBuyerHeading}
                </div>
                <div
                  contentEditable={isEditable}
                  suppressContentEditableWarning
                  onBlur={(e) =>
                    handleUpdateClient(
                      "companyName",
                      e.currentTarget.textContent || ""
                    )
                  }
                  className="font-bold text-sm text-slate-900 editable-field min-h-[20px]"
                >
                  {client.companyName || client.name || ""}
                </div>
                {client.contactPerson && (
                  <div className="text-[11px] text-slate-700 mt-0.5">
                    Attn: {client.contactPerson}
                  </div>
                )}
                {client.address && (
                  <div className="text-[11px] text-slate-600 mt-0.5">
                    {client.address}
                  </div>
                )}
              </td>

              <td className="p-3 align-top w-[45%]">
                <table className="w-full text-[11.5px]">
                  <tbody>
                    <tr>
                      <td className="py-0.5 font-semibold text-slate-600">
                        {displayDocNoLabel}
                      </td>
                      <td className="py-0.5 text-right font-mono font-bold text-slate-900">
                        <span
                          contentEditable={isEditable}
                          suppressContentEditableWarning
                          onBlur={(e) =>
                            handleUpdateRefNumber(
                              e.currentTarget.textContent || ""
                            )
                          }
                          className="editable-field"
                        >
                          {doc.docNumber}
                        </span>
                      </td>
                    </tr>
                    <tr>
                      <td className="py-0.5 font-semibold text-slate-600">
                        {bp.dateLabel}
                      </td>
                      <td className="py-0.5 text-right font-mono text-slate-800">
                        {doc.issueDate}
                      </td>
                    </tr>
                    {(doc.poNumber || doc.referenceNo) && (
                      <tr>
                        <td className="py-0.5 font-semibold text-slate-600">
                          {bp.poLabel}
                        </td>
                        <td className="py-0.5 text-right font-mono text-slate-800">
                          {doc.poNumber || doc.referenceNo}
                        </td>
                      </tr>
                    )}
                    {!isDC && (isInvoice ? doc.dueDate : doc.validUntil) && (
                      <tr>
                        <td className="py-0.5 font-semibold text-slate-600">
                          {isInvoice ? "Due Date:" : "Valid Until:"}
                        </td>
                        <td className="py-0.5 text-right font-mono text-slate-800">
                          {isInvoice ? doc.dueDate : doc.validUntil}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </td>
            </tr>
          </tbody>
        </table>
      );
    }

    return (
      <div className="grid grid-cols-12 gap-4 my-4 text-xs">
        <div className="col-span-7 space-y-0.5">
          <div
            className="text-[10.5px] font-bold uppercase tracking-wider"
            style={{ color: primaryColor }}
          >
            {displayBuyerHeading}
          </div>
          <div
            contentEditable={isEditable}
            suppressContentEditableWarning
            onBlur={(e) =>
              handleUpdateClient(
                "companyName",
                e.currentTarget.textContent || ""
              )
            }
            className="font-bold text-sm text-slate-900 editable-field min-h-[20px]"
          >
            {client.companyName || client.name || ""}
          </div>
          {client.contactPerson && (
            <p className="text-[11px] text-slate-700">
              Attn: {client.contactPerson}
            </p>
          )}
          {client.address && (
            <p className="text-[11px] text-slate-600">{client.address}</p>
          )}
        </div>

        <div className="col-span-5 space-y-1 text-[11.5px]">
          <div className="flex justify-between gap-2">
            <span className="font-semibold text-slate-600">
              {displayDocNoLabel}
            </span>
            <span
              contentEditable={isEditable}
              suppressContentEditableWarning
              onBlur={(e) =>
                handleUpdateRefNumber(e.currentTarget.textContent || "")
              }
              className="font-mono font-bold text-slate-900 editable-field"
            >
              {doc.docNumber}
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="font-semibold text-slate-600">{bp.dateLabel}</span>
            <span className="font-mono text-slate-800">{doc.issueDate}</span>
          </div>
          {!isDC && (isInvoice ? doc.dueDate : doc.validUntil) && (
            <div className="flex justify-between gap-2">
              <span className="font-semibold text-slate-600">
                {isInvoice ? "Due Date:" : "Valid Until:"}
              </span>
              <span className="font-mono text-slate-800">
                {isInvoice ? doc.dueDate : doc.validUntil}
              </span>
            </div>
          )}
        </div>
      </div>
    );
  };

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

  const resolveVisualText = (raw: string): string => {
    if (!raw) return "";
    const defaultsByKey = new Map<string, string>();
    for (const f of bp.detectedTemplateFields || []) {
      if (f.defaultValue) defaultsByKey.set(f.key, f.defaultValue);
    }

    let resolvedStr = raw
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

    // Always display REF NO.: instead of QUOTE NO.: / INVOICE NO.: / CHALLAN NO.:
    if (/\{\{DOC_NO\}\}/.test(raw)) {
      resolvedStr = resolvedStr.replace(
        /^(?:quote|quotation|tax\s*invoice|invoice|challan|dc|ref(?:erence)?)\s*(?:no\.?|#)?\s*:/i,
        "REF NO.:"
      );
    }

    return resolvedStr;
  };

  const isFloatingPageDecoration = (img: DocxEmbeddedImage): boolean => {
    const w = img.widthPx || 0;
    const h = img.heightPx || 0;
    if (w > 0 && w <= 36 && h >= 220) return true;
    if (w >= 260 && h >= 260 && Math.abs(w - h) <= 45) return true;
    return false;
  };

  const hiddenIds = React.useMemo(
    () => new Set<string>(doc.hiddenTemplateBlockIds || []),
    [doc.hiddenTemplateBlockIds]
  );

  const handleHideBlock = (blockId: string) => {
    const next = Array.from(
      new Set([...(doc.hiddenTemplateBlockIds || []), blockId])
    );
    commitUpdate({ hiddenTemplateBlockIds: next });
  };

  const handleEditBlockText = (blockId: string, newText: string) => {
    commitUpdate({
      editedTemplateTexts: {
        ...(doc.editedTemplateTexts || {}),
        [blockId]: newText,
      },
    });
  };

  const renderVisualParagraph = (
    p: DocxVisualParagraph,
    insideCell = false,
    isPostSection = false
  ) => {
    // Respect user-deleted lines/fields
    if (hiddenIds.has(p.id)) return null;
    const tokenKeyMatch = p.text.match(/\{\{FIELD_([a-z0-9_]+)\}\}/i);
    if (tokenKeyMatch && hiddenIds.has(`field_${tokenKeyMatch[1].toLowerCase()}`)) {
      return null;
    }

    // Hide VALIDITY line in Invoice & Delivery Challan (Quotation only!)
    if (
      !isPostSection &&
      (isInvoice || isDC) &&
      /^validity\s*:/i.test((p.text || "").trim())
    ) {
      return null;
    }

    const editedOverride = doc.editedTemplateTexts?.[p.id];
    const resolved =
      editedOverride !== undefined ? editedOverride : resolveVisualText(p.text);
    const visibleImages = (p.images || []).filter(
      (im) => !isFloatingPageDecoration(im)
    );
    const hasImgs = visibleImages.length > 0;
    if (!resolved && !hasImgs && !p.hasBottomBorder && !p.bgColor) return null;

    // Hide empty "• Note:" line automatically when user hasn't typed a note
    if (
      isPostSection &&
      /^•?\s*note\s*:?\s*$/i.test(resolved.trim()) &&
      !(isDC ? doc.dcNotes : doc.notes)?.trim()
    ) {
      return null;
    }

    // If this is a post-table totals label row (Total / Tax / Grand Total):
    // - On Quotation & Invoice: render live calculated currency amounts ("Subtotal" renamed to "Total")
    // - On Delivery Challan (DC): NEVER show prices/amounts — show Total Quantity only!
    if (isPostSection && insideCell && resolved) {
      const lowerRes = resolved.toLowerCase();
      if (/^sub\s*total\b/i.test(lowerRes)) {
        if (isDC) return null;
        return (
          <div
            key={p.id}
            className="flex items-center justify-between gap-2 py-0.5 text-[10pt]"
            style={{ color: p.textColor || "#0F172A" }}
          >
            <span>Total</span>
            <span className="font-mono font-semibold">
              {formatCurrency(doc.subtotal, doc.currency)}
            </span>
          </div>
        );
      }
      if (/^(?:sales\s*)?(?:tax|gst|vat)\b/i.test(lowerRes)) {
        if (isDC) return null;
        return (
          <div
            key={p.id}
            className="flex items-center justify-between gap-2 py-0.5 text-[10pt]"
            style={{ color: p.textColor || "#0F172A" }}
          >
            <span>{resolved}</span>
            <span className="font-mono font-semibold">
              {formatCurrency(doc.taxTotal, doc.currency)}
            </span>
          </div>
        );
      }
      if (/^(?:grand\s*total|net\s*total|total\s*amount)\b/i.test(lowerRes)) {
        if (isDC) {
          const totalQty =
            doc.totalQuantity ??
            doc.items.reduce((s, it) => s + (Number(it.quantity) || 0), 0);
          return (
            <div
              key={p.id}
              className="flex items-center justify-between gap-2 pt-1 mt-1 border-t font-bold text-[10.5pt]"
              style={{
                color: p.textColor || primaryColor,
                borderColor: borderColor,
              }}
            >
              <span>Total Quantity</span>
              <span className="font-mono">{totalQty} Units</span>
            </div>
          );
        }
        return (
          <div
            key={p.id}
            className="flex items-center justify-between gap-2 pt-1 mt-1 border-t font-bold text-[10.5pt]"
            style={{
              color: p.textColor || primaryColor,
              borderColor: borderColor,
            }}
          >
            <span>{resolved}</span>
            <span className="font-mono">
              {formatCurrency(doc.grandTotal, doc.currency)}
            </span>
          </div>
        );
      }
      if (/^•?\s*note\s*:?\s*$/i.test(lowerRes) && (isDC ? doc.dcNotes : doc.notes)) {
        return (
          <div
            key={p.id}
            className="group relative leading-snug pr-5"
            style={{
              fontSize: p.fontSizePt ? `${p.fontSizePt}pt` : "9.5pt",
              color: p.textColor || "#0F172A",
            }}
          >
            {resolved} {isDC ? doc.dcNotes : doc.notes}
            {isEditable && (
              <button
                type="button"
                onClick={() => handleHideBlock(p.id)}
                title="Remove this line"
                className="no-print opacity-0 group-hover:opacity-100 absolute right-0 top-0 w-4 h-4 rounded-full bg-rose-100 hover:bg-rose-600 text-rose-600 hover:text-white text-[10px] font-bold flex items-center justify-center transition"
              >
                ×
              </button>
            )}
          </div>
        );
      }
    }

    const alignClass =
      p.align === "center"
        ? "text-center"
        : p.align === "right"
        ? "text-right"
        : "text-left";

    const justifyClass =
      p.align === "center"
        ? "justify-center"
        : p.align === "right"
        ? "justify-end"
        : "justify-start";

    const areSmallInlineIcons =
      hasImgs &&
      Boolean(resolved) &&
      visibleImages.every(
        (im) => (im.widthPx || 0) <= 24 && (im.heightPx || 0) <= 24
      );

    const isDarkBg = Boolean(p.bgColor && isDarkHex(p.bgColor));
    const canDeleteLine =
      isEditable &&
      !p.text.includes("{{DOC_TITLE}}") &&
      !hasImgs;

    return (
      <div
        key={p.id}
        className={`group relative ${alignClass} ${
          insideCell ? "leading-snug py-0.5" : "my-1 leading-snug"
        }`}
        style={{
          fontWeight: p.bold ? 700 : 400,
          fontStyle: p.italic ? "italic" : undefined,
          textDecoration: p.underline ? "underline" : undefined,
          fontSize: p.fontSizePt ? `${p.fontSizePt}pt` : "10pt",
          color: p.textColor || "#0F172A",
          backgroundColor: p.bgColor || undefined,
          padding: p.bgColor ? "4px 8px" : undefined,
          paddingLeft: p.indentPx ? `${p.indentPx}px` : undefined,
          borderBottom: p.hasBottomBorder
            ? `1.5px solid ${p.textColor || borderColor}`
            : undefined,
          border: p.hasBorder ? `1px solid ${borderColor}` : undefined,
        }}
      >
        {canDeleteLine && (
          <button
            type="button"
            onClick={() => handleHideBlock(p.id)}
            title="Remove this line from document"
            className="no-print opacity-0 group-hover:opacity-100 absolute -right-1 top-0.5 z-10 w-4 h-4 rounded-full bg-rose-100 hover:bg-rose-600 text-rose-600 hover:text-white text-[10px] font-bold flex items-center justify-center transition shadow-xs"
          >
            ×
          </button>
        )}

        {areSmallInlineIcons ? (
          <div
            className={`inline-flex items-center gap-1.5 ${justifyClass} w-full ${
              p.align === "right" ? "flex-row-reverse" : ""
            }`}
          >
            {visibleImages.map((img, i) => (
              <img
                key={i}
                src={img.dataUrl}
                alt=""
                className="object-contain shrink-0"
                style={{
                  width: `${Math.min(img.widthPx || 14, 18)}px`,
                  height: `${Math.min(img.heightPx || 14, 18)}px`,
                }}
              />
            ))}
            <span
              contentEditable={isEditable}
              suppressContentEditableWarning
              onBlur={(e) =>
                handleEditBlockText(p.id, e.currentTarget.textContent || "")
              }
              className="whitespace-pre-wrap break-words editable-field"
            >
              {resolved}
            </span>
          </div>
        ) : (
          <>
            {hasImgs && (
              <div
                className={`flex flex-wrap items-center gap-2 ${justifyClass} ${
                  resolved ? "mb-1" : ""
                }`}
              >
                {visibleImages.map((img, i) => (
                  <img
                    key={i}
                    src={img.dataUrl}
                    alt="Template graphic"
                    className="object-contain"
                    style={{
                      maxWidth: img.widthPx
                        ? `${Math.min(img.widthPx, 680)}px`
                        : img.isBanner
                        ? "100%"
                        : "140px",
                      maxHeight: img.heightPx
                        ? `${Math.min(img.heightPx, 160)}px`
                        : img.isBanner
                        ? "150px"
                        : "72px",
                      width: img.isBanner ? "100%" : "auto",
                      height: "auto",
                    }}
                  />
                ))}
              </div>
            )}
            {resolved &&
              (() => {
                const fieldPairMatch =
                  editedOverride === undefined
                    ? p.text.match(
                        /^([^:]+:)\s*(\{\{(?:FIELD_([a-z0-9_]+)|PROJECT|CLIENT_[A-Z_]+|DOC_NO|DATE)\}\})$/i
                      )
                    : null;
                if (fieldPairMatch && !isDarkBg) {
                  const isDocNoToken = /\{\{DOC_NO\}\}/i.test(fieldPairMatch[2]);
                  const rawLabel = isDocNoToken ? "REF NO.:" : fieldPairMatch[1];
                  const resolvedValue = resolveVisualText(fieldPairMatch[2]);
                  const fieldKey = (fieldPairMatch[3] || "").toLowerCase();
                  const isProjectField =
                    fieldKey === "project" ||
                    /^project\s*:$/i.test(rawLabel.trim());

                  if (isProjectField) {
                    return (
                      <div className="space-y-0.5">
                        <div>{rawLabel}</div>
                        {resolvedValue && (
                          <div
                            className="whitespace-pre-wrap break-words font-bold"
                            style={{ color: "#0F172A", fontSize: "10.5pt" }}
                          >
                            {resolvedValue}
                          </div>
                        )}
                      </div>
                    );
                  }

                  if (isDocNoToken) {
                    return (
                      <span className="whitespace-pre-wrap break-words">
                        <span>{rawLabel} </span>
                        <span
                          contentEditable={isEditable}
                          suppressContentEditableWarning
                          onBlur={(e) => {
                            const val = (e.currentTarget.textContent || "").trim();
                            if (!val) return;
                            if (isDC) commitUpdate({ dcNo: val });
                            else if (isInvoice) commitUpdate({ invoiceNo: val });
                            else commitUpdate({ quotationNo: val });
                          }}
                          className="editable-field"
                          style={{ color: "#0F172A", fontWeight: 700 }}
                        >
                          {resolvedValue}
                        </span>
                      </span>
                    );
                  }

                  return (
                    <span className="whitespace-pre-wrap break-words">
                      <span>{rawLabel} </span>
                      <span style={{ color: "#0F172A", fontWeight: 600 }}>
                        {resolvedValue}
                      </span>
                    </span>
                  );
                }
                return (
                  <span
                    contentEditable={isEditable && !p.text.includes("{{DOC_TITLE}}")}
                    suppressContentEditableWarning
                    onBlur={(e) => {
                      if (!p.text.includes("{{DOC_TITLE}}")) {
                        handleEditBlockText(
                          p.id,
                          e.currentTarget.textContent || ""
                        );
                      }
                    }}
                    className="whitespace-pre-wrap break-words editable-field"
                  >
                    {resolved}
                  </span>
                );
              })()}
          </>
        )}
      </div>
    );
  };

  const renderExactVisualBlock = (
    blk: DocxVisualBlock,
    isPostSection = false
  ) => {
    if (blk.kind === "p") {
      return renderVisualParagraph(blk.p, false, isPostSection);
    }

    const tblBorderCol = blk.borderColor || "#CBD5E1";
    const outerBorder = blk.hasOuterFrame
      ? `1px solid ${tblBorderCol}`
      : undefined;

    // Detect compact single-column metadata box (like QUOTE NO. / DATE / VALIDITY) so it doesn't stretch across 100% width
    const isCompactMetaBox =
      !isPostSection &&
      blk.rows.length === 1 &&
      blk.rows[0].cells.length === 1 &&
      Boolean(blk.rows[0].cells[0].bgColor) &&
      !isDarkHex(blk.rows[0].cells[0].bgColor) &&
      blk.rows[0].cells[0].paragraphs.length >= 2 &&
      blk.rows[0].cells[0].paragraphs.every(
        (cp) => (cp.text || "").length <= 48 && !(cp.images && cp.images.length)
      );

    return (
      <table
        key={blk.id}
        className={`border-collapse my-2 ${isCompactMetaBox ? "" : "w-full"}`}
        style={{
          width: isCompactMetaBox ? "38%" : "100%",
          minWidth: isCompactMetaBox ? "230px" : undefined,
          border:
            outerBorder ||
            (isCompactMetaBox ? `1px solid ${tblBorderCol}` : undefined),
          tableLayout: "fixed",
        }}
      >
        <tbody>
          {blk.rows.map((row, rIdx) => (
            <tr key={rIdx}>
              {row.cells.map((cell, cIdx) => {
                const showCellBorder =
                  cell.hasBorders ||
                  blk.borderStyle === "full-grid" ||
                  blk.hasInsideH ||
                  blk.hasInsideV;
                const isDarkHeaderCell = Boolean(
                  cell.bgColor && isDarkHex(cell.bgColor)
                );

                // TERMS & NOTES should ONLY appear on Quotation — hide that cell's contents on Invoice & Delivery Challan!
                const cellHasTermsAndNotes =
                  isPostSection &&
                  cell.paragraphs.some((cp) =>
                    /^\s*(?:terms\s*(?:&|and)\s*notes?|terms\s*(?:&|and)\s*conditions?)\s*$/i.test(
                      cp.text || ""
                    )
                  );
                const hideCellForDocType =
                  cellHasTermsAndNotes && (isInvoice || isDC);

                return (
                  <td
                    key={cIdx}
                    colSpan={cell.colSpan}
                    className={`${
                      isDarkHeaderCell ? "align-middle" : "align-top"
                    } px-2.5 py-2`}
                    style={{
                      width:
                        !isCompactMetaBox && cell.widthPercent
                          ? `${cell.widthPercent}%`
                          : undefined,
                      backgroundColor: cell.bgColor || undefined,
                      textAlign: cell.align || "left",
                      border: showCellBorder
                        ? `1px solid ${tblBorderCol}`
                        : undefined,
                    }}
                  >
                    {!hideCellForDocType &&
                      cell.paragraphs.map((cp) =>
                        renderVisualParagraph(cp, true, isPostSection)
                      )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    );
  };

  const useExactVisualBlocks =
    !bp.preserveExactFlow &&
    Array.isArray(bp.exactPreBlocks) &&
    bp.exactPreBlocks.length > 0;

  const exactPostHasTotals =
    useExactVisualBlocks &&
    Array.isArray(bp.exactPostBlocks) &&
    bp.exactPostBlocks.some(
      (b) =>
        b.kind === "tbl" &&
        b.rows.some((r) =>
          r.cells.some((c) =>
            c.paragraphs.some((p) =>
              /\b(?:grand\s*total|sub\s*total)\b/i.test(p.text || "")
            )
          )
        )
    );

  const hasDocTitleInPreFlow = Boolean(
    bp.preTableParagraphs?.some((p) => p.role === "doc-title")
  );
  const lastColWidth =
    effectiveColumns[effectiveColumns.length - 1]?.widthPercent || 18;
  const effectiveTotalsStyle =
    bp.totalsStyle || (bp.totalsInTable ? "in-table" : "summary-box");
  const activeTaxes = doc.taxes.filter((t) => Number(t.rate) > 0);

  return (
    <div
      data-doc-type={doc.type}
      className="a4-page shadow-2xl rounded-sm flex flex-col justify-between text-slate-900"
      style={{ fontFamily: fontStack }}
    >
      <div>
        {/* 1. HEADER & PRE-TABLE SECTION */}
        {bp.preserveExactFlow && bp.preTableParagraphs ? (
          <div>
            {bp.preTableParagraphs.map((p) => renderExactPreParagraph(p))}
            {!hasDocTitleInPreFlow && (
              <div className="my-3.5 text-center">
                <span
                  className="inline-block font-extrabold uppercase tracking-wide text-lg"
                  style={{
                    color: primaryColor,
                    borderBottom: `2.5px solid ${primaryColor}`,
                  }}
                >
                  {displayHeading}
                </span>
              </div>
            )}
            {renderMetadataTableIfApplicable()}
          </div>
        ) : useExactVisualBlocks ? (
          <div className="mb-3">
            {bp.exactPreBlocks!.map((blk) => renderExactVisualBlock(blk))}
            {doc.extraCustomFields &&
              doc.extraCustomFields.some(
                (ef) => ef.label.trim() || ef.value.trim()
              ) && (
                <div
                  className="grid grid-cols-2 gap-x-4 gap-y-1 px-2.5 py-2 my-2 border text-[10pt]"
                  style={{ borderColor: borderColor || "#CBD5E1" }}
                >
                  {doc.extraCustomFields
                    .filter((ef) => ef.label.trim() || ef.value.trim())
                    .map((ef) => (
                      <div
                        key={ef.id}
                        className="group relative flex items-baseline gap-1.5 pr-4"
                      >
                        {ef.label.trim() && (
                          <span
                            className="font-semibold shrink-0"
                            style={{ color: primaryColor }}
                          >
                            {ef.label.replace(/:$/, "")}:
                          </span>
                        )}
                        <span className="font-semibold text-slate-900 break-words">
                          {ef.value}
                        </span>
                        {isEditable && (
                          <button
                            type="button"
                            onClick={() =>
                              commitUpdate({
                                extraCustomFields: (
                                  doc.extraCustomFields || []
                                ).filter((x) => x.id !== ef.id),
                              })
                            }
                            title="Delete field"
                            className="no-print opacity-0 group-hover:opacity-100 absolute right-0 top-0.5 w-4 h-4 rounded-full bg-rose-100 hover:bg-rose-600 text-rose-600 hover:text-white text-[10px] font-bold flex items-center justify-center transition"
                          >
                            ×
                          </button>
                        )}
                      </div>
                    ))}
                </div>
              )}
          </div>
        ) : (
          <>
            {/* Structured Corporate Letterhead */}
            {bp.headerLayout === "center" ? (
              <div
                className="text-center pb-3.5 border-b-2 space-y-1"
                style={{ borderColor: primaryColor }}
              >
                {theme.showLogo && logoSrc && (
                  <img
                    src={logoSrc}
                    alt={company.name}
                    className="max-h-20 w-auto object-contain mx-auto mb-1.5"
                  />
                )}
                <h2
                  contentEditable={isEditable}
                  suppressContentEditableWarning
                  onBlur={(e) =>
                    handleUpdateCompany(
                      "name",
                      e.currentTarget.textContent || ""
                    )
                  }
                  className="text-2xl font-extrabold tracking-tight editable-field"
                  style={{ color: primaryColor }}
                >
                  {company.name}
                </h2>
                {company.tagline && (
                  <p className="text-xs font-medium text-slate-600">
                    {company.tagline}
                  </p>
                )}
                <p className="text-[11px] text-slate-600">
                  {[company.address, company.phone, company.email]
                    .filter(Boolean)
                    .join("  |  ")}
                </p>
                {company.ntnNumber && (
                  <p className="text-[11px] font-mono font-semibold text-slate-700">
                    NTN: {company.ntnNumber}
                  </p>
                )}
              </div>
            ) : (
              <div
                className="pb-3.5 border-b-2 flex items-start justify-between gap-4"
                style={{ borderColor: primaryColor }}
              >
                <div className="flex items-start gap-3 max-w-[65%]">
                  {theme.showLogo && logoSrc && (
                    <img
                      src={logoSrc}
                      alt={company.name}
                      className="max-h-16 w-auto object-contain shrink-0"
                    />
                  )}
                  <div className="space-y-0.5">
                    <h2
                      contentEditable={isEditable}
                      suppressContentEditableWarning
                      onBlur={(e) =>
                        handleUpdateCompany(
                          "name",
                          e.currentTarget.textContent || ""
                        )
                      }
                      className="text-xl font-extrabold tracking-tight text-slate-900 editable-field"
                    >
                      {company.name}
                    </h2>
                    {company.tagline && (
                      <p className="text-[11px] font-medium text-slate-600">
                        {company.tagline}
                      </p>
                    )}
                    {company.address && (
                      <p className="text-[11px] text-slate-600">
                        {company.address}
                      </p>
                    )}
                    <p className="text-[11px] text-slate-600">
                      {[company.phone, company.email]
                        .filter(Boolean)
                        .join("  •  ")}
                    </p>
                  </div>
                </div>
                <div className="text-right space-y-1">
                  {bp.titleStyle === "inline-right" && (
                    <h1
                      className="text-xl font-black uppercase tracking-wider"
                      style={{ color: primaryColor }}
                    >
                      {displayHeading}
                    </h1>
                  )}
                  {company.ntnNumber && (
                    <p className="text-[11px] font-mono font-semibold text-slate-700">
                      NTN: {company.ntnNumber}
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* Structured Heading */}
            {bp.titleStyle !== "inline-right" && (
              <div
                className={`my-3.5 ${
                  bp.titleAlignment === "left"
                    ? "text-left"
                    : bp.titleAlignment === "right"
                    ? "text-right"
                    : "text-center"
                }`}
              >
                {bp.titleStyle === "banner" ? (
                  <div
                    className="px-4 py-2 font-bold tracking-widest uppercase text-sm"
                    style={{
                      backgroundColor: primaryColor,
                      color: isDarkHex(primaryColor) ? "#FFFFFF" : "#000000",
                    }}
                  >
                    {displayHeading}
                  </div>
                ) : bp.titleStyle === "boxed" ? (
                  <span
                    className="inline-block px-6 py-1.5 font-extrabold tracking-widest uppercase text-sm"
                    style={{
                      border: `2px solid ${primaryColor}`,
                      color: primaryColor,
                    }}
                  >
                    {displayHeading}
                  </span>
                ) : (
                  <span
                    className="inline-block pb-1 px-2 font-extrabold tracking-wider uppercase text-base"
                    style={{
                      color: primaryColor,
                      borderBottom: `2px solid ${primaryColor}`,
                    }}
                  >
                    {displayHeading}
                  </span>
                )}
              </div>
            )}

            {renderMetadataTableIfApplicable()}
          </>
        )}

        {/* 2. PRESERVED WORD LINE-ITEMS TABLE (Split Header + Tall Framed Box OR Combined Table) */}
        {bp.hasSplitHeaderTable ? (
          <div className="my-2">
            {/* Separate Framed Header Bar */}
            <table
              className="w-full text-xs"
              style={{
                borderCollapse: "collapse",
                border: `${borderWidth} solid ${borderColor}`,
              }}
            >
              {renderColGroup()}
              {renderTableHeaderRow()}
            </table>

            {/* Exact Word Gap Between Header Bar and Tall Body Box */}
            <div className="h-2.5" />

            {/* Separate Tall Framed Body Box */}
            <table
              className="w-full text-xs"
              style={{
                borderCollapse: "collapse",
                border: `${borderWidth} solid ${borderColor}`,
              }}
            >
              {renderColGroup()}
              {renderTableBodyRows()}
            </table>
          </div>
        ) : (
          <table
            className="w-full text-xs mb-3"
            style={{
              borderCollapse: "collapse",
              border:
                bp.tableBorderStyle === "full-grid" || bp.tallFramedBodyBox
                  ? `${borderWidth} solid ${borderColor}`
                  : undefined,
            }}
          >
            {renderColGroup()}
            {renderTableHeaderRow()}
            {renderTableBodyRows()}

            {!isDC &&
              effectiveTotalsStyle === "in-table" &&
              effectiveColumns.length >= 2 && (
                <tfoot>
                  <tr>
                    <td
                      colSpan={effectiveColumns.length - 1}
                      className="px-3 py-1.5 text-right font-semibold text-slate-700"
                      style={{ border: `1px solid ${borderColor}` }}
                    >
                      {bp.subtotalLabel}:
                    </td>
                    <td
                      className="px-2.5 py-1.5 text-right font-mono font-semibold text-slate-900"
                      style={{ border: `1px solid ${borderColor}` }}
                    >
                      {formatCurrency(doc.subtotal, currency)}
                    </td>
                  </tr>

                  {(doc.overallDiscountAmount ?? 0) > 0 && (
                    <tr>
                      <td
                        colSpan={effectiveColumns.length - 1}
                        className="px-3 py-1.5 text-right font-semibold text-slate-700"
                        style={{ border: `1px solid ${borderColor}` }}
                      >
                        {bp.discountLabel}:
                      </td>
                      <td
                        className="px-2.5 py-1.5 text-right font-mono text-rose-700"
                        style={{ border: `1px solid ${borderColor}` }}
                      >
                        -{formatCurrency(doc.overallDiscountAmount || 0, currency)}
                      </td>
                    </tr>
                  )}

                  {activeTaxes.map((tx) => (
                    <tr key={tx.id}>
                      <td
                        colSpan={effectiveColumns.length - 1}
                        className="px-3 py-1.5 text-right font-semibold text-slate-700"
                        style={{ border: `1px solid ${borderColor}` }}
                      >
                        {tx.name} ({tx.rate}%):
                      </td>
                      <td
                        className="px-2.5 py-1.5 text-right font-mono text-slate-800"
                        style={{ border: `1px solid ${borderColor}` }}
                      >
                        {formatCurrency(tx.amount, currency)}
                      </td>
                    </tr>
                  ))}

                  <tr
                    style={{
                      backgroundColor: headerBg,
                      color: headerTextColor,
                    }}
                  >
                    <td
                      colSpan={effectiveColumns.length - 1}
                      className="px-3 py-2 text-right font-bold uppercase tracking-wide"
                      style={{ border: `1px solid ${borderColor}` }}
                    >
                      {bp.grandTotalLabel}:
                    </td>
                    <td
                      className="px-2.5 py-2 text-right font-mono font-bold"
                      style={{ border: `1px solid ${borderColor}` }}
                    >
                      {formatCurrency(doc.grandTotal, currency)}
                    </td>
                  </tr>
                </tfoot>
              )}
          </table>
        )}

        {/* 3. TOTALS SECTION */}
        {isDC ? (
          <div className="my-3 text-xs">
            <div className="flex items-center justify-end gap-6 py-1.5 font-bold text-slate-900">
              <span>TOTAL QUANTITY</span>
              <span
                className="px-3 py-1.5 min-w-[90px] text-center font-mono"
                style={{ border: `${borderWidth} solid ${borderColor}` }}
              >
                {hasAnyEnteredItem ? totalQty : ""}
              </span>
            </div>
          </div>
        ) : effectiveTotalsStyle === "standalone-amount-box" ? (
          <div className="mt-3 mb-4 space-y-1.5 text-xs">
            {((doc.overallDiscountAmount ?? 0) > 0 || activeTaxes.length > 0) &&
              hasAnyEnteredItem && (
                <>
                  <div className="flex items-center justify-end gap-4">
                    <span className="font-semibold text-slate-700">
                      {bp.subtotalLabel}:
                    </span>
                    <span
                      style={{ width: `${lastColWidth}%` }}
                      className="px-2.5 py-1 text-right font-mono font-semibold"
                    >
                      {formatCurrency(doc.subtotal, currency)}
                    </span>
                  </div>
                  {(doc.overallDiscountAmount ?? 0) > 0 && (
                    <div className="flex items-center justify-end gap-4">
                      <span className="font-semibold text-slate-700">
                        {bp.discountLabel}:
                      </span>
                      <span
                        style={{ width: `${lastColWidth}%` }}
                        className="px-2.5 py-1 text-right font-mono text-rose-700"
                      >
                        -{formatCurrency(doc.overallDiscountAmount || 0, currency)}
                      </span>
                    </div>
                  )}
                  {activeTaxes.map((tx) => (
                    <div
                      key={tx.id}
                      className="flex items-center justify-end gap-4"
                    >
                      <span className="font-semibold text-slate-700">
                        {tx.name} ({tx.rate}%):
                      </span>
                      <span
                        style={{ width: `${lastColWidth}%` }}
                        className="px-2.5 py-1 text-right font-mono"
                      >
                        {formatCurrency(tx.amount, currency)}
                      </span>
                    </div>
                  ))}
                </>
              )}

            {/* Exact Standalone TOTAL AMOUNT + Framed Amount Box */}
            <div className="flex items-center justify-between gap-4 pt-0.5">
              <div className="flex-1 text-center pl-16">
                <span className="font-extrabold text-sm tracking-wide uppercase text-black">
                  {bp.grandTotalLabel}
                </span>
              </div>
              <div
                style={{
                  width: `${lastColWidth}%`,
                  minWidth: "105px",
                  minHeight: "30px",
                  border: `${borderWidth} solid ${borderColor}`,
                }}
                className="px-2 py-1 flex items-center justify-end font-mono font-bold text-[11.5px] whitespace-nowrap text-black bg-white"
              >
                {hasAnyEnteredItem ? formatCurrency(doc.grandTotal, currency) : ""}
              </div>
            </div>
          </div>
        ) : effectiveTotalsStyle === "summary-box" && !exactPostHasTotals ? (
          <div className="grid grid-cols-12 gap-5 my-4 text-xs items-start">
            <div className="col-span-7 space-y-2.5">
              {theme.showAmountInWords && hasAnyEnteredItem && (
                <div
                  className="p-2.5 rounded-sm bg-slate-50"
                  style={{ border: `1px solid ${borderColor}` }}
                >
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                    {bp.amountInWordsLabel}
                  </span>
                  <span className="font-semibold italic text-slate-900">
                    {doc.amountInWords}
                  </span>
                </div>
              )}
            </div>

            <div className="col-span-5">
              <table
                className="w-full text-xs"
                style={{
                  borderCollapse: "collapse",
                  border: `1px solid ${borderColor}`,
                }}
              >
                <tbody>
                  {(activeTaxes.length > 0 ||
                    (doc.overallDiscountAmount ?? 0) > 0) && (
                    <tr>
                      <td
                        className="px-3 py-1.5 font-semibold text-slate-700"
                        style={{ borderBottom: `1px solid ${borderColor}` }}
                      >
                        {bp.subtotalLabel}:
                      </td>
                      <td
                        className="px-3 py-1.5 text-right font-mono font-semibold text-slate-900"
                        style={{ borderBottom: `1px solid ${borderColor}` }}
                      >
                        {formatCurrency(doc.subtotal, currency)}
                      </td>
                    </tr>
                  )}

                  {(doc.overallDiscountAmount ?? 0) > 0 && (
                    <tr>
                      <td
                        className="px-3 py-1.5 font-semibold text-slate-700"
                        style={{ borderBottom: `1px solid ${borderColor}` }}
                      >
                        {bp.discountLabel}:
                      </td>
                      <td
                        className="px-3 py-1.5 text-right font-mono text-rose-700"
                        style={{ borderBottom: `1px solid ${borderColor}` }}
                      >
                        -{formatCurrency(doc.overallDiscountAmount || 0, currency)}
                      </td>
                    </tr>
                  )}

                  {activeTaxes.map((tx) => (
                    <tr key={tx.id}>
                      <td
                        className="px-3 py-1.5 font-semibold text-slate-700"
                        style={{ borderBottom: `1px solid ${borderColor}` }}
                      >
                        {tx.name} ({tx.rate}%):
                      </td>
                      <td
                        className="px-3 py-1.5 text-right font-mono text-slate-800"
                        style={{ borderBottom: `1px solid ${borderColor}` }}
                      >
                        {formatCurrency(tx.amount, currency)}
                      </td>
                    </tr>
                  ))}

                  <tr
                    style={{
                      backgroundColor: headerBg,
                      color: headerTextColor,
                    }}
                  >
                    <td className="px-3 py-2 font-bold uppercase">
                      {bp.grandTotalLabel}:
                    </td>
                    <td className="px-3 py-2 text-right font-mono font-bold text-sm">
                      {formatCurrency(doc.grandTotal, currency)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        ) : null}

        {/* Optional Amount in Words when toggled ON for in-table/standalone styles */}
        {!isDC &&
          effectiveTotalsStyle !== "summary-box" &&
          theme.showAmountInWords &&
          hasAnyEnteredItem && (
            <div
              className="p-2.5 rounded-sm bg-slate-50 my-3 text-xs"
              style={{ border: `1px solid ${borderColor}` }}
            >
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                {bp.amountInWordsLabel}
              </span>
              <span className="font-semibold italic text-slate-900">
                {doc.amountInWords}
              </span>
            </div>
          )}

        {/* 4. OPTIONAL BANK DETAILS & TERMS (Only rendered if present in .docx or toggled ON) */}
        {!isDC &&
          theme.showBankDetails &&
          company.bankDetails &&
          company.bankDetails.bankName && (
            <div
              className="p-3 rounded-sm my-3 text-[11px] bg-slate-50"
              style={{ border: `1px solid ${borderColor}` }}
            >
              <div
                className="font-bold uppercase tracking-wider text-[10.5px] mb-1"
                style={{ color: primaryColor }}
              >
                Bank Remittance Details
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-0.5 text-slate-700">
                <span>
                  <strong>Bank:</strong> {company.bankDetails.bankName}
                </span>
                {company.bankDetails.accountTitle && (
                  <span>
                    <strong>Title:</strong> {company.bankDetails.accountTitle}
                  </span>
                )}
                {company.bankDetails.accountNumber && (
                  <span className="font-mono">
                    <strong>A/C No:</strong> {company.bankDetails.accountNumber}
                  </span>
                )}
                {company.bankDetails.iban && (
                  <span className="font-mono">
                    <strong>IBAN:</strong> {company.bankDetails.iban}
                  </span>
                )}
              </div>
            </div>
          )}

        {theme.showTerms &&
          doc.termsAndConditions &&
          doc.termsAndConditions.length > 0 && (
            <div className="my-3 text-[10.5px] text-slate-700 space-y-1">
              <div
                className="font-bold uppercase tracking-wider text-[10.5px]"
                style={{ color: primaryColor }}
              >
                Terms &amp; Conditions
              </div>
              <ol className="list-decimal list-inside space-y-0.5">
                {doc.termsAndConditions.map((term, i) => (
                  <li key={i}>{term}</li>
                ))}
              </ol>
            </div>
          )}

        {/* 5. PRESERVED POST-TABLE BLOCKS (Exact Word tables/boxes or NEC paragraphs) */}
        {useExactVisualBlocks &&
        bp.exactPostBlocks &&
        bp.exactPostBlocks.length > 0 ? (
          <div className="mt-4 space-y-2">
            {bp.exactPostBlocks.map((blk) => renderExactVisualBlock(blk, true))}
          </div>
        ) : (
          bp.postTableParagraphs &&
          bp.postTableParagraphs.length > 0 && (
            <div className="mt-5 space-y-2.5">
              {bp.postTableParagraphs
                .filter(
                  (p) =>
                    !(
                      theme.showSignatureStamp &&
                      bp.hasExplicitSignatureRow &&
                      bp.signatureColumns.some(
                        (sc) => sc.toLowerCase() === p.text.toLowerCase()
                      )
                    ) &&
                    !/^(?:terms\s*(?:&|and)\s*conditions|\d+\.\s+payment|habib\s+bank|meezan\s+bank)/i.test(
                      p.text
                    )
                )
                .map((p) => {
                  if (p.role === "note-line") {
                    const prefixMatch = p.text.match(
                      /^((?:note|notes|remarks)\s*:?\s*)/i
                    );
                    const rawPrefix = prefixMatch ? prefixMatch[1] : "Note : ";
                    const notePrefix = /\s$/.test(rawPrefix)
                      ? rawPrefix
                      : `${rawPrefix} `;
                    return (
                      <div
                        key={p.id}
                        className="text-xs text-slate-900"
                        style={{
                          paddingLeft: p.indentPx ? `${p.indentPx}px` : undefined,
                        }}
                      >
                        <span className={p.bold ? "font-bold" : "font-medium"}>
                          {notePrefix}
                        </span>
                        <span
                          contentEditable={isEditable}
                          suppressContentEditableWarning
                          onBlur={(e) =>
                            commitUpdate({
                              [isDC ? "dcNotes" : "notes"]: (
                                e.currentTarget.textContent || ""
                              ).trim(),
                            })
                          }
                          className="editable-field min-w-[120px] inline-block"
                        >
                          {(isDC ? doc.dcNotes : doc.notes) || ""}
                        </span>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={p.id}
                      className={
                        p.align === "center"
                          ? "text-center"
                          : p.align === "right"
                          ? "text-right"
                          : "text-left"
                      }
                      style={{
                        paddingLeft: p.indentPx ? `${p.indentPx}px` : undefined,
                        fontWeight: p.bold ? 800 : 500,
                        textDecoration: p.underline ? "underline" : undefined,
                        fontSize: p.fontSizePt
                          ? `${Math.min(14, Math.max(10, p.fontSizePt))}pt`
                          : "11pt",
                        color: "#000000",
                      }}
                    >
                      {renderEmbeddedImages(p.images, p.align)}
                      {p.text}
                    </div>
                  );
                })}
            </div>
          )
        )}
      </div>

      {/* 6. EXPLICIT SIGNATURE ROW & WORD FOOTER (Only if present in .docx and not already in exactPostBlocks) */}
      <div>
        {!useExactVisualBlocks &&
          theme.showSignatureStamp &&
          bp.hasExplicitSignatureRow &&
          bp.signatureColumns.length >= 2 && (
            <div
              className="grid gap-8 pt-10 mt-6 text-xs"
              style={{
                gridTemplateColumns: `repeat(${bp.signatureColumns.length}, minmax(0, 1fr))`,
              }}
            >
              {bp.signatureColumns.map((sigLabel, idx) => (
                <div key={idx} className="text-center">
                  <div
                    className="pt-1.5 font-semibold text-slate-800"
                    style={{ borderTop: `1px solid ${borderColor}` }}
                  >
                    {sigLabel}
                  </div>
                </div>
              ))}
            </div>
          )}

        {bp.footerLines &&
          bp.footerLines.length > 0 &&
          !hiddenIds.has("doc_footer_line") && (() => {
            const rawParts = bp.footerLines
              .flatMap((line) => line.split(/\s*•\s*/))
              .map((s) => s.replace(/\s+/g, " ").trim())
              .filter(Boolean);
            const seen = new Set<string>();
            const uniqueParts: string[] = [];
            for (const part of rawParts) {
              const key = part.toLowerCase();
              if (!seen.has(key)) {
                seen.add(key);
                uniqueParts.push(part);
              }
            }
            const footerText =
              doc.editedTemplateTexts?.["doc_footer_line"] ??
              uniqueParts.join("  •  ");
            if (!footerText.trim()) return null;
            return (
              <div className="group relative pt-2 mt-4 text-[10px] text-slate-600 text-center">
                <span
                  contentEditable={isEditable}
                  suppressContentEditableWarning
                  onBlur={(e) =>
                    handleEditBlockText(
                      "doc_footer_line",
                      e.currentTarget.textContent || ""
                    )
                  }
                  className="editable-field"
                >
                  {footerText}
                </span>
                {isEditable && (
                  <button
                    type="button"
                    onClick={() => handleHideBlock("doc_footer_line")}
                    title="Remove footer address"
                    className="no-print opacity-0 group-hover:opacity-100 absolute right-0 top-1.5 w-4 h-4 rounded-full bg-rose-100 hover:bg-rose-600 text-rose-600 hover:text-white text-[10px] font-bold flex items-center justify-center transition"
                  >
                    ×
                  </button>
                )}
              </div>
            );
          })()}
      </div>
    </div>
  );
};
