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

export const ClassicBorderedTemplate: React.FC<TemplateProps> = ({
  document: doc,
  theme,
  isEditable = true,
  onUpdateDocument,
}) => {
  const { company, client, items, currency, deliveryDetails } = doc;
  const isDC = doc.type === "dc";
  const isInvoice = doc.type === "invoice";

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
  const headerTitle = isDC
    ? "OFFICIAL DELIVERY CHALLAN (DC)"
    : isInvoice
    ? "TAX INVOICE"
    : "OFFICIAL QUOTATION";

  return (
    <div
      data-doc-type={doc.type}
      className="a4-page shadow-2xl rounded-sm border-4 border-slate-900 p-6 flex flex-col justify-between font-serif text-slate-900 bg-white"
    >
      <div>
        {/* Double-line Header Frame */}
        <div className="border-b-2 border-slate-900 pb-4 text-center">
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
            className="text-2xl font-black tracking-widest uppercase text-slate-950 editable-field"
          >
            {company.name}
          </h2>
          {company.tagline && (
            <p className="text-xs italic text-slate-600 font-sans mt-0.5">
              {company.tagline}
            </p>
          )}
          <p className="text-xs font-sans text-slate-600 mt-1">
            {[company.address, company.city, company.phone, company.email]
              .filter(Boolean)
              .join(" | ")}
          </p>
          {company.ntnNumber && (
            <p className="font-mono text-xs font-bold text-slate-800 mt-0.5">
              NTN No: {company.ntnNumber}
            </p>
          )}
        </div>

        {/* Title & Aligned Serial Metadata Box */}
        <div className="flex flex-wrap justify-between items-center py-2.5 px-3 bg-slate-100 border-b border-slate-900 font-sans text-xs gap-2">
          <div>
            <span className="font-bold uppercase tracking-wider text-slate-900">
              {headerTitle}
            </span>
          </div>
          <div className="flex flex-wrap gap-x-5 gap-y-1 font-mono text-[11px]">
            <span>
              <strong>No:</strong>{" "}
              <span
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
                className="editable-field font-bold"
              >
                {doc.docNumber}
              </span>
            </span>
            <span>
              <strong>Refs:</strong> {doc.quotationNo} | {doc.invoiceNo} |{" "}
              {doc.dcNo}
            </span>
            <span>
              <strong>Date:</strong> {doc.issueDate}
            </span>
            {!isDC && doc.validUntil && (
              <span>
                <strong>{isInvoice ? "Due:" : "Valid Till:"}</strong> {doc.validUntil}
              </span>
            )}
          </div>
        </div>

        {/* Client details */}
        <div className="grid grid-cols-2 gap-4 p-3 border-b border-slate-900 font-sans text-xs">
          <div>
            <span className="font-bold text-slate-900 block mb-0.5">
              {isDC ? "M/S (Consignee / Deliver To):" : "M/S (Client):"}
            </span>
            <p
              contentEditable={isEditable}
              suppressContentEditableWarning
              onBlur={(e) => {
                const v = (e.currentTarget.textContent || "").trim();
                commitUpdate({ client: { ...client, companyName: v, name: v } });
              }}
              className="font-bold text-sm text-slate-950 editable-field"
            >
              {client.companyName || client.name}
            </p>
            {(deliveryDetails?.deliveryAddress || client.address) && (
              <p className="text-slate-600">
                {isDC && deliveryDetails?.deliveryAddress
                  ? deliveryDetails.deliveryAddress
                  : client.address}
              </p>
            )}
            {client.contactPerson && (
              <p className="text-slate-600">Kind Attn: {client.contactPerson}</p>
            )}
          </div>
          <div className="text-right space-y-0.5 text-slate-600">
            {client.phone && <p>Contact: {client.phone}</p>}
            {doc.referenceNo && (
              <p className="font-mono font-semibold text-slate-800">
                PO / Ref: {doc.referenceNo}
              </p>
            )}
            {client.ntnNumber && (
              <p className="font-mono font-bold text-slate-900">
                NTN: {client.ntnNumber}
              </p>
            )}
            {isDC && deliveryDetails?.dispatchThrough && (
              <p className="font-semibold text-slate-900">
                Dispatch: {deliveryDetails.dispatchThrough}
                {deliveryDetails.vehicleNo ? ` (${deliveryDetails.vehicleNo})` : ""}
              </p>
            )}
          </div>
        </div>

        {/* Bordered Table */}
        <div className="mt-4 border border-slate-900 font-sans">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-900 text-white font-bold text-[11px] uppercase">
                <th className="py-2 px-2.5 border-r border-slate-700 w-10 text-center">
                  Sr.
                </th>
                <th className="py-2 px-2.5 border-r border-slate-700 w-24">
                  Serial/Code
                </th>
                <th className="py-2 px-3 border-r border-slate-700">
                  Particulars / Technical Description
                </th>
                <th className="py-2 px-2.5 border-r border-slate-700 w-16 text-center">
                  Qty
                </th>
                <th className="py-2 px-2.5 border-r border-slate-700 w-16 text-center">
                  Unit
                </th>
                {isDC ? (
                  <th className="py-2 px-3 w-36 text-left">Condition / Remarks</th>
                ) : (
                  <>
                    <th className="py-2 px-3 border-r border-slate-700 w-28 text-right">
                      Rate ({currency.code})
                    </th>
                    <th className="py-2 px-3 w-32 text-right">
                      Amount ({currency.code})
                    </th>
                  </>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-300">
              {items.map((item, idx) => (
                <tr
                  key={item.id || idx}
                  className={idx % 2 === 0 ? "bg-white" : "bg-slate-50"}
                >
                  <td className="py-2 px-2.5 border-r border-slate-300 text-center font-mono font-bold text-slate-700">
                    {item.serialNo || idx + 1}
                  </td>
                  <td className="py-2 px-2.5 border-r border-slate-300 font-mono text-[11px] text-slate-700">
                    {item.itemCode || `SN-${(idx + 1).toString().padStart(3, "0")}`}
                  </td>
                  <td className="py-2 px-3 border-r border-slate-300">
                    <span
                      contentEditable={isEditable}
                      suppressContentEditableWarning
                      onBlur={(e) =>
                        handleUpdateItem(
                          idx,
                          "description",
                          e.currentTarget.textContent || ""
                        )
                      }
                      className="font-bold text-slate-900 editable-field"
                    >
                      {item.description}
                    </span>
                    {item.specification && (
                      <p className="text-[11px] text-slate-600 italic mt-0.5">
                        {item.specification}
                      </p>
                    )}
                  </td>
                  <td
                    contentEditable={isEditable}
                    suppressContentEditableWarning
                    onBlur={(e) =>
                      handleUpdateItem(
                        idx,
                        "quantity",
                        parseFloat(e.currentTarget.textContent || "0") || 0
                      )
                    }
                    className="py-2 px-2.5 border-r border-slate-300 text-center font-mono font-semibold editable-field"
                  >
                    {item.quantity}
                  </td>
                  <td className="py-2 px-2.5 border-r border-slate-300 text-center capitalize">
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
                      className="py-2 px-3 text-slate-800 editable-field"
                    >
                      {item.remarks || "Delivered in Good Order"}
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
                        className="py-2 px-3 border-r border-slate-300 text-right font-mono editable-field"
                      >
                        {formatCurrency(item.unitPrice, currency)}
                      </td>
                      <td className="py-2 px-3 text-right font-mono font-bold">
                        {formatCurrency(item.total, currency)}
                      </td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Calculations / DC Summary */}
        {isDC ? (
          <div className="mt-4 flex justify-between items-start font-sans text-xs gap-4">
            <div className="w-[58%] p-2.5 border border-slate-900 bg-slate-50">
              <strong>Delivery Note:</strong>{" "}
              {doc.dcNotes ||
                "Please receive the above-mentioned goods in good order and condition."}
            </div>
            <div className="w-[38%] border border-slate-900 bg-slate-900 text-white font-black text-sm p-2.5 flex justify-between">
              <span>TOTAL QTY:</span>
              <span className="font-mono">{totalQty}</span>
            </div>
          </div>
        ) : (
          <div className="mt-4 flex justify-between items-start font-sans text-xs">
            <div className="w-[55%] space-y-2">
              <div className="p-2.5 border border-slate-900 bg-slate-50">
                <span className="text-[10px] font-bold uppercase block text-slate-700">
                  Amount In Words:
                </span>
                <p className="font-serif italic font-bold text-slate-900 mt-0.5">
                  {doc.amountInWords}
                </p>
              </div>
              {doc.notes && (
                <div className="p-2 border border-slate-300 text-slate-700 bg-slate-50 text-[11px]">
                  <strong>Notes:</strong> {doc.notes}
                </div>
              )}
            </div>

            <div className="w-[40%] border border-slate-900 font-sans">
              <table className="w-full text-xs">
                <tbody className="divide-y divide-slate-300">
                  <tr>
                    <td className="py-1.5 px-2.5 font-semibold text-slate-700">
                      Subtotal:
                    </td>
                    <td className="py-1.5 px-2.5 text-right font-mono font-bold">
                      {formatCurrency(doc.subtotal, currency)}
                    </td>
                  </tr>
                  {doc.overallDiscountAmount ? (
                    <tr className="text-rose-700">
                      <td className="py-1.5 px-2.5 font-semibold">
                        {doc.overallDiscountType === "fixed"
                          ? "Discount:"
                          : `Discount (${doc.overallDiscountValue}%):`}
                      </td>
                      <td className="py-1.5 px-2.5 text-right font-mono font-bold">
                        -{formatCurrency(doc.overallDiscountAmount, currency)}
                      </td>
                    </tr>
                  ) : null}
                  {doc.taxes.map((t, i) => (
                    <tr key={i}>
                      <td className="py-1.5 px-2.5 font-semibold">
                        {t.name} ({t.rate}%):
                      </td>
                      <td className="py-1.5 px-2.5 text-right font-mono font-bold">
                        +{formatCurrency(t.amount, currency)}
                      </td>
                    </tr>
                  ))}
                  {doc.shippingFee ? (
                    <tr>
                      <td className="py-1.5 px-2.5 font-semibold">
                        Shipping / Freight:
                      </td>
                      <td className="py-1.5 px-2.5 text-right font-mono font-bold">
                        +{formatCurrency(doc.shippingFee, currency)}
                      </td>
                    </tr>
                  ) : null}
                  <tr className="bg-slate-900 text-white font-black text-sm">
                    <td className="py-2 px-2.5 uppercase">Grand Total:</td>
                    <td className="py-2 px-2.5 text-right font-mono">
                      {formatCurrency(doc.grandTotal, currency)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Classic Footer */}
      <div className="mt-8 pt-4 border-t-2 border-slate-900 font-sans text-xs">
        {isDC ? (
          <div className="flex justify-between items-end pt-4">
            <div className="text-center w-[40%]">
              <div className="h-12 border-b border-slate-900 mb-1" />
              <p className="font-bold text-slate-950">
                Received By (Sign, Name & Stamp)
              </p>
              <p className="text-[10px] uppercase text-slate-600">
                {client.companyName || client.name}
              </p>
            </div>
            <div className="text-center w-[40%]">
              <div className="h-12 border-b border-slate-900 mb-1" />
              <p className="font-bold text-slate-950">
                Dispatched By • For {company.name}
              </p>
              <p className="text-[10px] uppercase text-slate-600">
                {company.signatoryTitle || "Authorized Signatory"}
              </p>
            </div>
          </div>
        ) : (
          <div className="flex justify-between items-end">
            <div className="w-[60%]">
              {doc.termsAndConditions && doc.termsAndConditions.length > 0 && (
                <div>
                  <span className="font-bold uppercase text-[10px] block mb-1">
                    Terms & Conditions:
                  </span>
                  <ul className="text-[11px] text-slate-700 list-decimal list-inside space-y-0.5">
                    {doc.termsAndConditions.map((t, i) => (
                      <li key={i}>{t}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
            <div className="text-center w-[30%]">
              <div className="h-14 border-b border-slate-900 mb-1" />
              <p className="font-bold text-slate-950">For {company.name}</p>
              <p className="text-[10px] uppercase text-slate-600">
                {company.signatoryTitle || "Authorized Signatory"}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
