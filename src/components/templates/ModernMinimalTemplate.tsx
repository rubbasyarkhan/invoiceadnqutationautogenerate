"use client";

import React from "react";
import { InvoiceDocument, TemplateTheme } from "@/types";
import {
  formatCurrency,
  recalculateDocument,
} from "@/lib/math-engine";
import { normalizeManualReferenceNumber } from "@/lib/sequence-manager";

interface TemplateProps {
  document: InvoiceDocument;
  theme: TemplateTheme;
  isEditable?: boolean;
  onUpdateDocument?: (doc: InvoiceDocument) => void;
}

export const ModernMinimalTemplate: React.FC<TemplateProps> = ({
  document: doc,
  theme,
  isEditable = true,
  onUpdateDocument,
}) => {
  const { company, client, items, currency, deliveryDetails } = doc;
  const isDC = doc.type === "dc";
  const isInvoice = doc.type === "invoice";
  const primaryColor = theme.primaryColor || "#4f46e5";

  const commitUpdate = (partial: Partial<InvoiceDocument>) => {
    if (!onUpdateDocument) return;
    onUpdateDocument(recalculateDocument({ ...doc, ...partial }));
  };

  const handleUpdateItem = (index: number, field: string, value: any) => {
    const newItems = [...doc.items];
    newItems[index] = { ...newItems[index], [field]: value };
    commitUpdate({ items: newItems });
  };

  const totalQty = items.reduce((s, it) => s + (Number(it.quantity) || 0), 0);
  const titleText = isDC
    ? "Delivery Challan"
    : isInvoice
    ? "Tax Invoice"
    : "Quotation";

  return (
    <div
      data-doc-type={doc.type}
      className="a4-page shadow-2xl rounded-sm font-sans flex flex-col justify-between"
      style={{ fontFamily: "var(--font-outfit)" }}
    >
      <div>
        {/* Modern Header */}
        <div className="flex justify-between items-start gap-4">
          <div>
            <div className="flex items-center space-x-3">
              {theme.showLogo && company.logoUrl ? (
                <img
                  src={company.logoUrl}
                  alt={company.name}
                  className="h-12 w-auto object-contain"
                />
              ) : theme.showLogo ? (
                <div
                  className="w-10 h-10 rounded-lg flex items-center justify-center text-white font-bold text-lg"
                  style={{ backgroundColor: primaryColor }}
                >
                  {(company.name || "C").charAt(0)}
                </div>
              ) : null}
              <h2
                contentEditable={isEditable}
                suppressContentEditableWarning
                onBlur={(e) =>
                  commitUpdate({
                    company: {
                      ...company,
                      name: (e.currentTarget.textContent || "").trim(),
                    },
                  })
                }
                className="text-xl font-bold text-slate-900 tracking-tight editable-field"
              >
                {company.name}
              </h2>
            </div>
            <div className="mt-2 text-xs text-slate-500 space-y-0.5">
              {company.address && (
                <p>
                  {company.address}
                  {company.city && !company.address.includes(company.city)
                    ? `, ${company.city}`
                    : ""}
                </p>
              )}
              <p>{[company.phone, company.email].filter(Boolean).join(" • ")}</p>
              {company.ntnNumber && (
                <p className="font-mono text-slate-700">NTN: {company.ntnNumber}</p>
              )}
            </div>
          </div>

          <div className="text-right">
            <h2
              className="text-2xl font-black tracking-tight uppercase"
              style={{ color: primaryColor }}
            >
              {titleText}
            </h2>
            <p
              contentEditable={isEditable}
              suppressContentEditableWarning
              onBlur={(e) => {
                const normalizedRef = normalizeManualReferenceNumber(
                  doc.type,
                  e.currentTarget.textContent || ""
                );
                commitUpdate(
                  doc.type === "invoice"
                    ? { invoiceNo: normalizedRef }
                    : doc.type === "dc"
                    ? { dcNo: normalizedRef }
                    : { quotationNo: normalizedRef }
                );
              }}
              className="font-mono text-sm font-bold text-slate-900 mt-1 editable-field"
            >
              {doc.docNumber}
            </p>
            <p className="font-mono text-[10px] text-slate-500">
              Linked Set: {doc.quotationNo} | {doc.invoiceNo} | {doc.dcNo}
            </p>
            <div className="mt-2 text-xs text-slate-600 space-y-0.5">
              <p>
                {isDC ? "Dispatch Date:" : "Issue Date:"}{" "}
                <strong className="text-slate-900 font-mono">{doc.issueDate}</strong>
              </p>
              {doc.referenceNo && (
                <p>
                  PO / Ref:{" "}
                  <strong className="text-slate-900 font-mono">
                    {doc.referenceNo}
                  </strong>
                </p>
              )}
              {!isDC && doc.validUntil && (
                <p>
                  {isInvoice ? "Due Date:" : "Valid Until:"}{" "}
                  <strong className="text-slate-900 font-mono">{doc.validUntil}</strong>
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Minimal Divider */}
        <div className="h-0.5 bg-slate-100 my-5" />

        {/* Client details */}
        <div className="mb-5 grid grid-cols-2 gap-6 text-xs">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 block mb-1">
              {isDC ? "Deliver To / Consignee:" : "Issued To:"}
            </span>
            <p
              contentEditable={isEditable}
              suppressContentEditableWarning
              onBlur={(e) => {
                const v = (e.currentTarget.textContent || "").trim();
                commitUpdate({
                  client: { ...client, companyName: v, name: v },
                });
              }}
              className="text-sm font-bold text-slate-900 editable-field"
            >
              {client.companyName || client.name}
            </p>
            {client.contactPerson && (
              <p className="text-slate-600">Attn: {client.contactPerson}</p>
            )}
            {(deliveryDetails?.deliveryAddress || client.address) && (
              <p className="text-slate-500 mt-0.5">
                {isDC && deliveryDetails?.deliveryAddress
                  ? deliveryDetails.deliveryAddress
                  : client.address}
              </p>
            )}
          </div>
          <div className="text-right space-y-0.5 text-slate-600">
            {client.phone && <p>Tel: {client.phone}</p>}
            {client.email && <p>Email: {client.email}</p>}
            {client.ntnNumber && (
              <p className="font-mono text-slate-800">Buyer NTN: {client.ntnNumber}</p>
            )}
            {isDC && deliveryDetails?.dispatchThrough && (
              <p className="font-semibold text-slate-800">
                Dispatch: {deliveryDetails.dispatchThrough}
                {deliveryDetails.vehicleNo ? ` (${deliveryDetails.vehicleNo})` : ""}
              </p>
            )}
          </div>
        </div>

        {/* Table */}
        <div className="mt-4">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b-2 border-slate-900 text-slate-900 uppercase font-black tracking-wider text-[10px]">
                <th className="py-2 text-left w-10">Sr.#</th>
                <th className="py-2 text-left w-24">Serial/Code</th>
                <th className="py-2 text-left">Description</th>
                <th className="py-2 text-center w-20">Qty</th>
                {isDC ? (
                  <th className="py-2 text-right w-36">Remarks</th>
                ) : (
                  <>
                    <th className="py-2 text-right w-28">Rate ({currency.code})</th>
                    <th className="py-2 text-right w-32">Total ({currency.code})</th>
                  </>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((item, idx) => (
                <tr key={item.id || idx}>
                  <td className="py-3 text-slate-500 font-mono font-bold">
                    {item.serialNo || idx + 1}
                  </td>
                  <td className="py-3 text-slate-600 font-mono text-[11px]">
                    {item.itemCode || `SN-${(idx + 1).toString().padStart(3, "0")}`}
                  </td>
                  <td className="py-3">
                    <p
                      contentEditable={isEditable}
                      suppressContentEditableWarning
                      onBlur={(e) =>
                        handleUpdateItem(
                          idx,
                          "description",
                          e.currentTarget.textContent || ""
                        )
                      }
                      className="font-semibold text-slate-900 editable-field"
                    >
                      {item.description}
                    </p>
                    {item.specification && (
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {item.specification}
                      </p>
                    )}
                  </td>
                  <td className="py-3 text-center font-mono font-semibold text-slate-800">
                    <span
                      contentEditable={isEditable}
                      suppressContentEditableWarning
                      onBlur={(e) =>
                        handleUpdateItem(
                          idx,
                          "quantity",
                          parseFloat(e.currentTarget.textContent || "0") || 0
                        )
                      }
                      className="editable-field"
                    >
                      {item.quantity}
                    </span>{" "}
                    {item.unit}
                  </td>
                  {isDC ? (
                    <td
                      contentEditable={isEditable}
                      suppressContentEditableWarning
                      onBlur={(e) =>
                        handleUpdateItem(
                          idx,
                          "remarks",
                          e.currentTarget.textContent || ""
                        )
                      }
                      className="py-3 text-right text-slate-700 editable-field"
                    >
                      {item.remarks || "Good Order"}
                    </td>
                  ) : (
                    <>
                      <td
                        contentEditable={isEditable}
                        suppressContentEditableWarning
                        onBlur={(e) => {
                          const cleanNum =
                            parseFloat(
                              e.currentTarget.textContent?.replace(/[^0-9.]/g, "") || "0"
                            ) || 0;
                          handleUpdateItem(idx, "unitPrice", cleanNum);
                        }}
                        className="py-3 text-right font-mono text-slate-700 editable-field"
                      >
                        {formatCurrency(item.unitPrice, currency)}
                      </td>
                      <td className="py-3 text-right font-mono font-bold text-slate-900">
                        {formatCurrency(item.total, currency)}
                      </td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Totals / DC Summary */}
        {isDC ? (
          <div className="mt-6 flex justify-between items-start gap-6">
            <div className="w-[55%] text-xs text-slate-600 bg-slate-50 p-3 rounded-lg border border-slate-200">
              {doc.dcNotes ||
                "Please receive the above-mentioned goods in good order and condition."}
            </div>
            <div
              className="w-[38%] flex justify-between py-2.5 px-3 rounded-lg text-white font-black text-sm"
              style={{ backgroundColor: primaryColor }}
            >
              <span>Total Qty Delivered:</span>
              <span className="font-mono">{totalQty}</span>
            </div>
          </div>
        ) : (
          <div className="mt-6 flex justify-between items-start">
            <div className="w-[50%] space-y-3">
              {theme.showAmountInWords && (
                <div className="text-xs">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                    Amount in Words:
                  </span>
                  <p className="font-semibold text-slate-800 italic mt-0.5">
                    {doc.amountInWords}
                  </p>
                </div>
              )}
              {doc.notes && (
                <div className="text-xs text-slate-600">
                  <p className="bg-slate-50 p-2.5 rounded border border-slate-200/60 leading-relaxed">
                    {doc.notes}
                  </p>
                </div>
              )}
            </div>

            <div className="w-[42%] text-xs space-y-2">
              <div className="flex justify-between py-1 border-b border-slate-100 text-slate-600">
                <span>Subtotal:</span>
                <span className="font-mono font-bold text-slate-900">
                  {formatCurrency(doc.subtotal, currency)}
                </span>
              </div>
              {doc.overallDiscountAmount ? (
                <div className="flex justify-between py-1 border-b border-slate-100 text-rose-600">
                  <span>
                    {doc.overallDiscountType === "fixed"
                      ? "Discount:"
                      : `Discount (${doc.overallDiscountValue}%):`}
                  </span>
                  <span className="font-mono font-bold">
                    -{formatCurrency(doc.overallDiscountAmount, currency)}
                  </span>
                </div>
              ) : null}
              {doc.taxes.map((t, i) => (
                <div
                  key={i}
                  className="flex justify-between py-1 border-b border-slate-100 text-slate-600"
                >
                  <span>
                    {t.name} ({t.rate}%):
                  </span>
                  <span className="font-mono font-bold text-slate-900">
                    +{formatCurrency(t.amount, currency)}
                  </span>
                </div>
              ))}
              {doc.shippingFee ? (
                <div className="flex justify-between py-1 border-b border-slate-100 text-slate-600">
                  <span>Shipping:</span>
                  <span className="font-mono font-bold text-slate-900">
                    +{formatCurrency(doc.shippingFee, currency)}
                  </span>
                </div>
              ) : null}
              <div
                className="flex justify-between py-2.5 px-3 rounded-lg text-white font-black text-sm"
                style={{ backgroundColor: primaryColor }}
              >
                <span>Grand Total:</span>
                <span className="font-mono">
                  {formatCurrency(doc.grandTotal, currency)}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="mt-8 pt-4 border-t border-slate-200 text-xs">
        {isDC ? (
          <div className="grid grid-cols-2 gap-8 pt-4">
            <div>
              <div className="border-b border-slate-300 w-44 mb-1.5" />
              <p className="font-bold text-slate-800">Received By (Sign & Stamp)</p>
              <p className="text-[10px] text-slate-500">
                {client.companyName || client.name}
              </p>
            </div>
            <div className="text-right">
              <div className="border-b border-slate-300 w-44 ml-auto mb-1.5" />
              <p className="font-bold text-slate-800">Dispatched By • {company.name}</p>
              <p className="text-[10px] text-slate-500">
                {company.signatoryTitle || "Authorized Signature"}
              </p>
            </div>
          </div>
        ) : (
          <div className="flex justify-between items-end">
            <div className="w-[60%]">
              {theme.showTerms && doc.termsAndConditions && (
                <ul className="text-[11px] text-slate-500 space-y-0.5 list-disc list-inside">
                  {doc.termsAndConditions.map((t, i) => (
                    <li key={i}>{t}</li>
                  ))}
                </ul>
              )}
            </div>
            <div className="text-right">
              <p className="font-bold text-slate-800">{company.name}</p>
              <p className="text-[10px] text-slate-500">
                {company.signatoryTitle || "Authorized Signature"}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
