"use client";

import React from "react";
import {
  DocxTableColumn,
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
  tableBorderColor: "#94A3B8",
  tableHeaderBg: "#1E293B",
  tableHeaderTextColor: "#FFFFFF",
  columns: [
    { id: "c_sr", headerText: "S.No.", role: "serial", widthPercent: 8, align: "center" },
    { id: "c_desc", headerText: "Description", role: "description", widthPercent: 46, align: "left" },
    { id: "c_qty", headerText: "Qty", role: "quantity", widthPercent: 12, align: "center" },
    { id: "c_rate", headerText: "Unit Rate", role: "unitPrice", widthPercent: 16, align: "right" },
    { id: "c_amt", headerText: "Amount", role: "total", widthPercent: 18, align: "right" },
  ],
  totalsInTable: false,
  subtotalLabel: "Sub Total",
  discountLabel: "Discount",
  taxLabel: "Sales Tax",
  grandTotalLabel: "Grand Total",
  amountInWordsLabel: "Amount in Words:",
  signatureColumns: ["Prepared By", "Authorized Signatory"],
};

function isDarkHex(hex: string): boolean {
  const c = (hex || "").replace(/^#/, "");
  if (c.length !== 6) return true;
  const r = parseInt(c.slice(0, 2), 16);
  const g = parseInt(c.slice(2, 4), 16);
  const b = parseInt(c.slice(4, 6), 16);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 < 0.58;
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

  const primaryColor = theme.primaryColor || bp.tableHeaderBg || "#1E293B";
  const borderColor = bp.tableBorderColor || "#94A3B8";
  const headerBg =
    theme.primaryColor && theme.primaryColor !== bp.tableHeaderBg
      ? theme.primaryColor
      : bp.tableHeaderBg || primaryColor;
  const headerTextColor = isDarkHex(headerBg)
    ? "#FFFFFF"
    : bp.tableHeaderTextColor || "#0F172A";

  const logoSrc = company.logoUrl || bp.logoDataUrl;
  const hasSeparateSpecCol = bp.columns.some((c) => c.role === "specification");

  // Adapt columns cleanly if a non-DC template is viewed in DC tab
  const effectiveColumns: DocxTableColumn[] = isDC && theme.targetDocType !== "dc"
    ? bp.columns.filter(
        (c) =>
          c.role !== "unitPrice" &&
          c.role !== "discount" &&
          c.role !== "tax" &&
          c.role !== "total"
      )
    : bp.columns;

  // Adapt title if viewing a companion docType without its own dedicated uploaded template
  const matchesUploadedType =
    !theme.targetDocType ||
    theme.targetDocType === "all" ||
    theme.targetDocType === doc.type;

  const displayHeading = matchesUploadedType
    ? bp.headingTitle
    : isDC
    ? "DELIVERY CHALLAN"
    : isInvoice
    ? "TAX INVOICE"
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
      ? "Georgia, 'Times New Roman', Times, serif"
      : theme.fontFamily === "mono"
      ? "'Courier New', Consolas, monospace"
      : theme.fontFamily === "outfit"
      ? "var(--font-outfit), sans-serif"
      : "var(--font-inter), sans-serif";

  const cellBorderCss =
    bp.tableBorderStyle === "full-grid"
      ? `1px solid ${borderColor}`
      : undefined;
  const rowBorderCss =
    bp.tableBorderStyle === "horizontal"
      ? `1px solid ${borderColor}`
      : bp.tableBorderStyle === "minimal"
      ? "1px solid #E2E8F0"
      : undefined;

  const totalQty = items.reduce((s, it) => s + (Number(it.quantity) || 0), 0);

  const renderTitleBlock = () => {
    if (bp.titleStyle === "inline-right" && bp.headerLayout === "split") {
      return null;
    }

    const alignClass =
      bp.titleAlignment === "left"
        ? "text-left"
        : bp.titleAlignment === "right"
        ? "text-right"
        : "text-center";

    if (bp.titleStyle === "banner") {
      return (
        <div
          className={`my-3.5 px-4 py-2 rounded-sm font-bold tracking-widest uppercase text-sm ${alignClass}`}
          style={{
            backgroundColor: primaryColor,
            color: isDarkHex(primaryColor) ? "#FFFFFF" : "#0F172A",
          }}
        >
          {displayHeading}
        </div>
      );
    }

    if (bp.titleStyle === "boxed") {
      return (
        <div className={`my-3.5 ${alignClass}`}>
          <span
            className="inline-block px-6 py-1.5 font-extrabold tracking-widest uppercase text-sm"
            style={{
              border: `2px solid ${primaryColor}`,
              color: primaryColor,
            }}
          >
            {displayHeading}
          </span>
        </div>
      );
    }

    return (
      <div className={`my-3.5 ${alignClass}`}>
        <span
          className="inline-block pb-1 px-3 font-extrabold tracking-widest uppercase text-base"
          style={{
            color: primaryColor,
            borderBottom: `2px solid ${primaryColor}`,
          }}
        >
          {displayHeading}
        </span>
      </div>
    );
  };

  return (
    <div
      data-doc-type={doc.type}
      className="a4-page shadow-2xl rounded-sm flex flex-col justify-between text-slate-900"
      style={{ fontFamily: fontStack }}
    >
      <div>
        {/* 1. PRESERVED WORD HEADER / LETTERHEAD */}
        {bp.headerLayout === "banner" ? (
          <div
            className="p-5 rounded-sm mb-3 flex items-center justify-between gap-4"
            style={{
              backgroundColor: primaryColor,
              color: isDarkHex(primaryColor) ? "#FFFFFF" : "#0F172A",
            }}
          >
            <div className="flex items-center gap-3.5">
              {theme.showLogo && logoSrc && (
                <img
                  src={logoSrc}
                  alt={company.name}
                  className="h-12 w-auto object-contain bg-white/95 p-1 rounded"
                />
              )}
              <div>
                <h2
                  contentEditable={isEditable}
                  suppressContentEditableWarning
                  onBlur={(e) =>
                    handleUpdateCompany("name", e.currentTarget.textContent || "")
                  }
                  className="text-xl font-bold tracking-tight editable-field"
                >
                  {company.name}
                </h2>
                {company.tagline && (
                  <p className="text-[11px] opacity-90">{company.tagline}</p>
                )}
              </div>
            </div>
            <div className="text-right text-[11px] space-y-0.5 opacity-95">
              {company.address && <p>{company.address}</p>}
              <p>
                {[company.phone, company.email].filter(Boolean).join(" • ")}
              </p>
              {company.ntnNumber && (
                <p className="font-mono font-semibold">NTN: {company.ntnNumber}</p>
              )}
            </div>
          </div>
        ) : bp.headerLayout === "center" ? (
          <div
            className="text-center pb-3.5 border-b-2 space-y-1"
            style={{ borderColor: primaryColor }}
          >
            {theme.showLogo && logoSrc && (
              <img
                src={logoSrc}
                alt={company.name}
                className="h-13 w-auto object-contain mx-auto mb-1.5"
              />
            )}
            <h2
              contentEditable={isEditable}
              suppressContentEditableWarning
              onBlur={(e) =>
                handleUpdateCompany("name", e.currentTarget.textContent || "")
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
            {(company.ntnNumber || company.strnNumber) && (
              <p className="text-[11px] font-mono font-semibold text-slate-700">
                {[
                  company.ntnNumber ? `NTN: ${company.ntnNumber}` : "",
                  company.strnNumber ? `STRN: ${company.strnNumber}` : "",
                ]
                  .filter(Boolean)
                  .join("   •   ")}
              </p>
            )}
          </div>
        ) : (
          <div
            className="pb-3.5 border-b-2 flex items-start justify-between gap-4"
            style={{ borderColor: primaryColor }}
          >
            <div className="flex items-start gap-3 max-w-[62%]">
              {theme.showLogo && logoSrc ? (
                <img
                  src={logoSrc}
                  alt={company.name}
                  className="h-13 w-auto object-contain shrink-0"
                />
              ) : theme.showLogo ? (
                <div
                  className="w-11 h-11 rounded-lg flex items-center justify-center font-bold text-lg shrink-0"
                  style={{
                    backgroundColor: primaryColor,
                    color: isDarkHex(primaryColor) ? "#FFFFFF" : "#0F172A",
                  }}
                >
                  {(company.name || "C").charAt(0)}
                </div>
              ) : null}
              <div className="space-y-0.5">
                <h2
                  contentEditable={isEditable}
                  suppressContentEditableWarning
                  onBlur={(e) =>
                    handleUpdateCompany("name", e.currentTarget.textContent || "")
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
                  <p className="text-[11px] text-slate-600">{company.address}</p>
                )}
                <p className="text-[11px] text-slate-600">
                  {[company.phone, company.email].filter(Boolean).join("  •  ")}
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
              {company.strnNumber && (
                <p className="text-[11px] font-mono font-semibold text-slate-700">
                  STRN: {company.strnNumber}
                </p>
              )}
            </div>
          </div>
        )}

        {/* 2. PRESERVED HEADING TITLE */}
        {renderTitleBlock()}

        {/* 3. PRESERVED CUSTOMER & DOCUMENT METADATA LAYOUT */}
        {bp.metaLayout === "boxed-table" ? (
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
                    className="font-bold text-sm text-slate-900 editable-field"
                  >
                    {client.companyName || client.name || "Customer Name"}
                  </div>
                  {client.contactPerson && (
                    <div className="text-[11px] text-slate-700 mt-0.5">
                      Attn:{" "}
                      <span
                        contentEditable={isEditable}
                        suppressContentEditableWarning
                        onBlur={(e) =>
                          handleUpdateClient(
                            "contactPerson",
                            e.currentTarget.textContent || ""
                          )
                        }
                        className="editable-field"
                      >
                        {client.contactPerson}
                      </span>
                    </div>
                  )}
                  {(isDC
                    ? deliveryDetails?.deliveryAddress || client.address
                    : client.address) && (
                    <div
                      contentEditable={isEditable}
                      suppressContentEditableWarning
                      onBlur={(e) =>
                        handleUpdateClient(
                          "address",
                          e.currentTarget.textContent || ""
                        )
                      }
                      className="text-[11px] text-slate-600 mt-0.5 editable-field"
                    >
                      {isDC
                        ? deliveryDetails?.deliveryAddress || client.address
                        : client.address}
                    </div>
                  )}
                  <div className="text-[11px] text-slate-600 mt-1 flex flex-wrap gap-x-3">
                    {client.phone && <span>Tel: {client.phone}</span>}
                    {client.ntnNumber && (
                      <span className="font-mono">NTN: {client.ntnNumber}</span>
                    )}
                  </div>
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
                            title="Click to edit reference number"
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
                          {isDC
                            ? deliveryDetails?.deliveryDate || doc.issueDate
                            : doc.issueDate}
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
                      {isDC ? (
                        <>
                          {deliveryDetails?.dispatchThrough && (
                            <tr>
                              <td className="py-0.5 font-semibold text-slate-600">
                                Dispatch Via:
                              </td>
                              <td className="py-0.5 text-right text-slate-800">
                                {deliveryDetails.dispatchThrough}
                              </td>
                            </tr>
                          )}
                          {deliveryDetails?.vehicleNo && (
                            <tr>
                              <td className="py-0.5 font-semibold text-slate-600">
                                Vehicle #:
                              </td>
                              <td className="py-0.5 text-right font-mono text-slate-800">
                                {deliveryDetails.vehicleNo}
                              </td>
                            </tr>
                          )}
                        </>
                      ) : (
                        (isInvoice ? doc.dueDate : doc.validUntil) && (
                          <tr>
                            <td className="py-0.5 font-semibold text-slate-600">
                              {isInvoice ? "Due Date:" : "Valid Until:"}
                            </td>
                            <td className="py-0.5 text-right font-mono text-slate-800">
                              {isInvoice ? doc.dueDate : doc.validUntil}
                            </td>
                          </tr>
                        )
                      )}
                    </tbody>
                  </table>
                </td>
              </tr>
            </tbody>
          </table>
        ) : (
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
                className="font-bold text-sm text-slate-900 editable-field"
              >
                {client.companyName || client.name || "Customer Name"}
              </div>
              {client.contactPerson && (
                <p className="text-[11px] text-slate-700">
                  Attn: {client.contactPerson}
                </p>
              )}
              {client.address && (
                <p className="text-[11px] text-slate-600">{client.address}</p>
              )}
              <p className="text-[11px] text-slate-600">
                {[
                  client.phone ? `Tel: ${client.phone}` : "",
                  client.ntnNumber ? `NTN: ${client.ntnNumber}` : "",
                ]
                  .filter(Boolean)
                  .join("  •  ")}
              </p>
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
                <span className="font-semibold text-slate-600">
                  {bp.dateLabel}
                </span>
                <span className="font-mono text-slate-800">{doc.issueDate}</span>
              </div>
              {(doc.poNumber || doc.referenceNo) && (
                <div className="flex justify-between gap-2">
                  <span className="font-semibold text-slate-600">
                    {bp.poLabel}
                  </span>
                  <span className="font-mono text-slate-800">
                    {doc.poNumber || doc.referenceNo}
                  </span>
                </div>
              )}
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
              {isDC && deliveryDetails?.vehicleNo && (
                <div className="flex justify-between gap-2">
                  <span className="font-semibold text-slate-600">Vehicle #:</span>
                  <span className="font-mono text-slate-800">
                    {deliveryDetails.vehicleNo}
                  </span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* 4. PRESERVED WORD LINE-ITEMS TABLE (Exact Columns, Headers, Widths, Borders & Shading) */}
        <table
          className="w-full text-xs mb-4"
          style={{
            borderCollapse: "collapse",
            border:
              bp.tableBorderStyle === "full-grid"
                ? `1px solid ${borderColor}`
                : undefined,
          }}
        >
          <colgroup>
            {effectiveColumns.map((col) => (
              <col key={col.id} style={{ width: `${col.widthPercent}%` }} />
            ))}
          </colgroup>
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
                  className="px-2.5 py-2 font-bold text-[11px] tracking-wide"
                  style={{
                    textAlign: col.align,
                    border: cellBorderCss,
                    borderBottom:
                      bp.tableBorderStyle !== "full-grid"
                        ? `2px solid ${primaryColor}`
                        : cellBorderCss,
                  }}
                >
                  {col.headerText}
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {items.map((item, idx) => {
              const rowBg =
                bp.tableStripedRows && idx % 2 === 1 ? "#F8FAFC" : "#FFFFFF";

              return (
                <tr
                  key={item.id || idx}
                  style={{
                    backgroundColor: rowBg,
                    borderBottom: rowBorderCss,
                  }}
                >
                  {effectiveColumns.map((col) => {
                    const commonStyle: React.CSSProperties = {
                      textAlign: col.align,
                      border: cellBorderCss,
                    };

                    switch (col.role) {
                      case "serial":
                        return (
                          <td
                            key={col.id}
                            className="px-2.5 py-2 font-mono text-slate-700 align-top"
                            style={commonStyle}
                          >
                            {item.serialNo || idx + 1}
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
                            className="px-2.5 py-2 font-mono text-[11px] text-slate-700 align-top editable-field"
                            style={commonStyle}
                          >
                            {item.itemCode || `SN-00${idx + 1}`}
                          </td>
                        );

                      case "description":
                        return (
                          <td
                            key={col.id}
                            className="px-2.5 py-2 align-top"
                            style={commonStyle}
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
                              className="font-semibold text-slate-900 editable-field"
                            >
                              {item.description}
                            </div>
                            {!hasSeparateSpecCol &&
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
                                  className="text-[10.5px] text-slate-500 mt-0.5 editable-field"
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
                            className="px-2.5 py-2 text-[11px] text-slate-600 align-top editable-field"
                            style={commonStyle}
                          >
                            {item.specification || "-"}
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
                                (e.currentTarget.textContent || "").replace(
                                  /[^0-9.]/g,
                                  ""
                                )
                              );
                              if (!isNaN(parsed)) {
                                handleUpdateItem(idx, "quantity", parsed);
                              }
                            }}
                            className="px-2.5 py-2 font-mono font-semibold text-slate-900 align-top editable-field"
                            style={commonStyle}
                          >
                            {item.quantity}
                            {!effectiveColumns.some((c) => c.role === "unit") &&
                            item.unit
                              ? ` ${item.unit}`
                              : ""}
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
                            className="px-2.5 py-2 text-slate-700 align-top editable-field"
                            style={commonStyle}
                          >
                            {item.unit}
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
                                (e.currentTarget.textContent || "").replace(
                                  /[^0-9.]/g,
                                  ""
                                )
                              );
                              if (!isNaN(parsed)) {
                                handleUpdateItem(idx, "unitPrice", parsed);
                              }
                            }}
                            className="px-2.5 py-2 font-mono text-slate-800 align-top editable-field"
                            style={commonStyle}
                          >
                            {formatCurrency(item.unitPrice, currency)}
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
                                (e.currentTarget.textContent || "").replace(
                                  /[^0-9.]/g,
                                  ""
                                )
                              );
                              handleUpdateItem(
                                idx,
                                "discountPercent",
                                isNaN(parsed) ? 0 : parsed
                              );
                            }}
                            className="px-2.5 py-2 font-mono text-slate-600 align-top editable-field"
                            style={commonStyle}
                          >
                            {item.discountPercent ? `${item.discountPercent}%` : "-"}
                          </td>
                        );

                      case "tax":
                        return (
                          <td
                            key={col.id}
                            className="px-2.5 py-2 font-mono text-slate-600 align-top"
                            style={commonStyle}
                          >
                            {doc.taxes[0]?.rate
                              ? `${doc.taxes[0].rate}%`
                              : item.taxPercent
                              ? `${item.taxPercent}%`
                              : "-"}
                          </td>
                        );

                      case "total":
                        return (
                          <td
                            key={col.id}
                            className="px-2.5 py-2 font-mono font-bold text-slate-900 align-top"
                            style={commonStyle}
                          >
                            {formatCurrency(item.total, currency)}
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
                            className="px-2.5 py-2 text-[11px] text-slate-700 align-top editable-field"
                            style={commonStyle}
                          >
                            {item.remarks || "In Good Order"}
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
                            className="px-2.5 py-2 text-[11px] text-slate-700 align-top editable-field"
                            style={commonStyle}
                          >
                            {item.customFields?.[col.id] || col.defaultValue || "-"}
                          </td>
                        );
                    }
                  })}
                </tr>
              );
            })}
          </tbody>

          {/* In-Table Summary Rows when the uploaded .docx placed totals inside the items table */}
          {!isDC && bp.totalsInTable && effectiveColumns.length >= 2 && (
            <tfoot>
              <tr>
                <td
                  colSpan={effectiveColumns.length - 1}
                  className="px-3 py-1.5 text-right font-semibold text-slate-700"
                  style={{ border: cellBorderCss }}
                >
                  {bp.subtotalLabel}:
                </td>
                <td
                  className="px-2.5 py-1.5 text-right font-mono font-semibold text-slate-900"
                  style={{ border: cellBorderCss }}
                >
                  {formatCurrency(doc.subtotal, currency)}
                </td>
              </tr>

              {(doc.overallDiscountAmount ?? 0) > 0 && (
                <tr>
                  <td
                    colSpan={effectiveColumns.length - 1}
                    className="px-3 py-1.5 text-right font-semibold text-slate-700"
                    style={{ border: cellBorderCss }}
                  >
                    {bp.discountLabel}:
                  </td>
                  <td
                    className="px-2.5 py-1.5 text-right font-mono text-rose-700"
                    style={{ border: cellBorderCss }}
                  >
                    -{formatCurrency(doc.overallDiscountAmount || 0, currency)}
                  </td>
                </tr>
              )}

              {doc.taxes.map((tx) => (
                <tr key={tx.id}>
                  <td
                    colSpan={effectiveColumns.length - 1}
                    className="px-3 py-1.5 text-right font-semibold text-slate-700"
                    style={{ border: cellBorderCss }}
                  >
                    {tx.name} ({tx.rate}%):
                  </td>
                  <td
                    className="px-2.5 py-1.5 text-right font-mono text-slate-800"
                    style={{ border: cellBorderCss }}
                  >
                    {formatCurrency(tx.amount, currency)}
                  </td>
                </tr>
              ))}

              {(doc.shippingFee ?? 0) > 0 && (
                <tr>
                  <td
                    colSpan={effectiveColumns.length - 1}
                    className="px-3 py-1.5 text-right font-semibold text-slate-700"
                    style={{ border: cellBorderCss }}
                  >
                    Freight / Shipping:
                  </td>
                  <td
                    className="px-2.5 py-1.5 text-right font-mono text-slate-800"
                    style={{ border: cellBorderCss }}
                  >
                    {formatCurrency(doc.shippingFee || 0, currency)}
                  </td>
                </tr>
              )}

              <tr
                style={{
                  backgroundColor: headerBg,
                  color: headerTextColor,
                }}
              >
                <td
                  colSpan={effectiveColumns.length - 1}
                  className="px-3 py-2 text-right font-bold uppercase tracking-wide"
                  style={{ border: cellBorderCss }}
                >
                  {bp.grandTotalLabel}:
                </td>
                <td
                  className="px-2.5 py-2 text-right font-mono font-bold"
                  style={{ border: cellBorderCss }}
                >
                  {formatCurrency(doc.grandTotal, currency)}
                </td>
              </tr>
            </tfoot>
          )}
        </table>

        {/* 5. TOTALS & AMOUNT IN WORDS / DC QUANTITY SUMMARY */}
        {isDC ? (
          <div className="space-y-3 my-4 text-xs">
            <div
              className="p-3 rounded-sm flex items-center justify-between font-semibold"
              style={{
                border: `1px solid ${borderColor}`,
                backgroundColor: "#F8FAFC",
              }}
            >
              <span>Total Line Items: {items.length}</span>
              <span className="font-mono font-bold text-sm">
                Total Quantity Dispatched: {totalQty}
              </span>
            </div>
            <div className="text-[11.5px] text-slate-700">
              <strong>Delivery Note: </strong>
              <span
                contentEditable={isEditable}
                suppressContentEditableWarning
                onBlur={(e) =>
                  commitUpdate({
                    dcNotes: (e.currentTarget.textContent || "").trim(),
                  })
                }
                className="editable-field"
              >
                {doc.dcNotes ||
                  "Please receive the above goods in good order and return a signed copy."}
              </span>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-12 gap-5 my-4 text-xs items-start">
            <div className={bp.totalsInTable ? "col-span-12 space-y-2.5" : "col-span-7 space-y-2.5"}>
              {theme.showAmountInWords && (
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

              {doc.notes && (
                <div className="text-[11px] text-slate-700">
                  <strong className="text-slate-900">Notes / Remarks: </strong>
                  <span
                    contentEditable={isEditable}
                    suppressContentEditableWarning
                    onBlur={(e) =>
                      commitUpdate({
                        notes: (e.currentTarget.textContent || "").trim(),
                      })
                    }
                    className="editable-field"
                  >
                    {doc.notes}
                  </span>
                </div>
              )}
            </div>

            {!bp.totalsInTable && (
              <div className="col-span-5">
                <table
                  className="w-full text-xs"
                  style={{
                    borderCollapse: "collapse",
                    border: `1px solid ${borderColor}`,
                  }}
                >
                  <tbody>
                    <tr>
                      <td
                        className="px-3 py-1.5 font-semibold text-slate-600"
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

                    {(doc.overallDiscountAmount ?? 0) > 0 && (
                      <tr>
                        <td
                          className="px-3 py-1.5 font-semibold text-slate-600"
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

                    {doc.taxes.map((tx) => (
                      <tr key={tx.id}>
                        <td
                          className="px-3 py-1.5 font-semibold text-slate-600"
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

                    {(doc.shippingFee ?? 0) > 0 && (
                      <tr>
                        <td
                          className="px-3 py-1.5 font-semibold text-slate-600"
                          style={{ borderBottom: `1px solid ${borderColor}` }}
                        >
                          Shipping:
                        </td>
                        <td
                          className="px-3 py-1.5 text-right font-mono text-slate-800"
                          style={{ borderBottom: `1px solid ${borderColor}` }}
                        >
                          {formatCurrency(doc.shippingFee || 0, currency)}
                        </td>
                      </tr>
                    )}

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
            )}
          </div>
        )}

        {/* 6. BANK DETAILS & TERMS */}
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
            <div className="my-3 text-[10.5px] text-slate-600 space-y-1">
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
      </div>

      {/* 7. PRESERVED SIGNATURE BLOCKS & WORD FOOTER */}
      <div className="pt-8 mt-4 space-y-4">
        {theme.showSignatureStamp && bp.signatureColumns.length > 0 && (
          <div
            className="grid gap-8 pt-6 text-xs"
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
                {idx === bp.signatureColumns.length - 1 && !isDC && (
                  <div className="text-[10px] text-slate-500 mt-0.5">
                    For {company.name}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        <div
          className="pt-2 border-t text-[10px] text-slate-500 flex flex-wrap items-center justify-between gap-2"
          style={{ borderColor: "#E2E8F0" }}
        >
          <span>
            {bp.footerLines && bp.footerLines.length > 0
              ? bp.footerLines.join("  •  ")
              : `${company.name} — ${displayHeading}`}
          </span>
          <span className="font-mono">
            Ref: {doc.docNumber}
          </span>
        </div>
      </div>
    </div>
  );
};
