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

export const CompactTableTemplate: React.FC<TemplateProps> = ({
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

  const handleUpdateCompany = (field: string, value: string) => {
    commitUpdate({ company: { ...doc.company, [field]: value.trim() } });
  };

  const handleUpdateClient = (field: string, value: string) => {
    const clean = value.trim();
    if (field === "companyName") {
      commitUpdate({ client: { ...doc.client, companyName: clean, name: clean } });
    } else {
      commitUpdate({ client: { ...doc.client, [field]: clean } });
    }
  };

  const handleUpdateItem = (index: number, field: string, value: any) => {
    const newItems = [...doc.items];
    newItems[index] = { ...newItems[index], [field]: value };
    commitUpdate({ items: newItems });
  };

  const totalQty = items.reduce((s, it) => s + (Number(it.quantity) || 0), 0);

  return (
    <div
      data-doc-type={doc.type}
      className="a4-page shadow-2xl rounded-sm font-sans flex flex-col justify-between text-xs"
      style={{ fontFamily: "var(--font-inter)" }}
    >
      <div>
        {/* Compact Header */}
        <div className="flex justify-between items-center pb-3 border-b border-slate-300">
          <div>
            <h2
              contentEditable={isEditable}
              suppressContentEditableWarning
              onBlur={(e) =>
                handleUpdateCompany("name", e.currentTarget.textContent || "")
              }
              className="text-xl font-bold text-slate-900 editable-field"
            >
              {company.name}
            </h2>
            <p className="text-[11px] text-slate-600">
              {[company.address, company.phone, company.email]
                .filter(Boolean)
                .join(" | ")}
            </p>
            {company.ntnNumber && (
              <p className="font-mono text-[10px] text-slate-700 font-bold">
                NTN: {company.ntnNumber}
              </p>
            )}
          </div>
          <div className="text-right">
            <span className="text-lg font-black uppercase tracking-wider text-slate-800">
              {isDC ? "DELIVERY CHALLAN (DC)" : isInvoice ? "TAX INVOICE" : "QUOTATION"}
            </span>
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
              className="font-mono text-[11px] font-bold text-slate-900 editable-field"
            >
              {doc.docNumber}
            </p>
            <p className="font-mono text-[10px] text-slate-500">
              Refs: {doc.quotationNo} • {doc.invoiceNo} • {doc.dcNo}
            </p>
            <p className="text-[11px] text-slate-600">Date: {doc.issueDate}</p>
          </div>
        </div>

        {/* Compact Client Row */}
        <div className="py-2.5 px-3 bg-slate-100 my-3 rounded-xl flex justify-between items-center text-[11px] border border-slate-200 gap-3">
          <div>
            <span className="font-bold text-slate-700">
              {isDC ? "Consignee: " : "Client: "}
            </span>
            <strong
              contentEditable={isEditable}
              suppressContentEditableWarning
              onBlur={(e) =>
                handleUpdateClient("companyName", e.currentTarget.textContent || "")
              }
              className="text-slate-900 editable-field font-bold"
            >
              {client.companyName || client.name}
            </strong>
            {(deliveryDetails?.deliveryAddress || client.address) && (
              <span className="text-slate-600 ml-2">
                (
                {isDC && deliveryDetails?.deliveryAddress
                  ? deliveryDetails.deliveryAddress
                  : client.address}
                )
              </span>
            )}
          </div>
          <div className="font-mono text-right">
            {client.phone && <span className="mr-3">Ph: {client.phone}</span>}
            {client.ntnNumber && <span>NTN: {client.ntnNumber}</span>}
          </div>
        </div>

        {/* High Density Table */}
        <div className="border border-slate-300 rounded-xl overflow-hidden shadow-sm">
          <table className="w-full text-left text-[11px]">
            <thead className="bg-slate-800 text-white font-bold uppercase text-[10px]">
              <tr>
                <th className="py-2 px-2.5 w-8 text-center">Sr.</th>
                <th className="py-2 px-2.5 w-24">Serial/Code</th>
                <th className="py-2 px-2.5">Item Description & Specs</th>
                <th className="py-2 px-2.5 w-14 text-center">Qty</th>
                <th className="py-2 px-2.5 w-14 text-center">Unit</th>
                {isDC ? (
                  <th className="py-2 px-2.5 w-32 text-left">Condition</th>
                ) : (
                  <>
                    <th className="py-2 px-2.5 w-24 text-right">Rate</th>
                    <th className="py-2 px-2.5 w-28 text-right">Total</th>
                  </>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {items.map((item, idx) => (
                <tr
                  key={item.id || idx}
                  className={idx % 2 === 0 ? "bg-white" : "bg-slate-50/60"}
                >
                  <td className="py-2 px-2.5 text-center text-slate-600 font-mono font-bold">
                    {item.serialNo || idx + 1}
                  </td>
                  <td className="py-2 px-2.5 font-mono text-[10px] text-slate-600">
                    {item.itemCode || `SN-${(idx + 1).toString().padStart(3, "0")}`}
                  </td>
                  <td className="py-2 px-2.5">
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
                      <span
                        contentEditable={isEditable}
                        suppressContentEditableWarning
                        onBlur={(e) =>
                          handleUpdateItem(
                            idx,
                            "specification",
                            e.currentTarget.textContent || ""
                          )
                        }
                        className="text-[10px] text-slate-500 block editable-field"
                      >
                        {item.specification}
                      </span>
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
                    className="py-2 px-2.5 text-center font-mono font-bold editable-field"
                  >
                    {item.quantity}
                  </td>
                  <td
                    contentEditable={isEditable}
                    suppressContentEditableWarning
                    onBlur={(e) =>
                      handleUpdateItem(
                        idx,
                        "unit",
                        e.currentTarget.textContent || "pcs"
                      )
                    }
                    className="py-2 px-2.5 text-center text-slate-600 editable-field"
                  >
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
                      className="py-2 px-2.5 text-slate-700 editable-field"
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
                        className="py-2 px-2.5 text-right font-mono font-bold text-slate-800 editable-field"
                      >
                        {formatCurrency(item.unitPrice, currency)}
                      </td>
                      <td className="py-2 px-2.5 text-right font-mono font-black text-slate-900">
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
          <div className="mt-3 flex justify-between items-center bg-slate-100 p-2.5 rounded-xl border border-slate-300 text-[11px]">
            <span>
              {doc.dcNotes || "Goods received in good order and condition."}
            </span>
            <strong className="font-mono text-xs text-slate-900">
              Total Qty Delivered: {totalQty}
            </strong>
          </div>
        ) : (
          <div className="mt-3 flex justify-between items-start">
            <div className="w-[55%] text-[11px] space-y-1.5">
              <p className="italic text-slate-800 bg-slate-50 p-2.5 rounded-xl border border-slate-200">
                <strong>In Words:</strong> {doc.amountInWords}
              </p>
              {doc.notes && <p className="text-slate-600 text-[10px]">{doc.notes}</p>}
            </div>

            <div className="w-[38%] text-[11px]">
              <table className="w-full">
                <tbody className="divide-y divide-slate-200">
                  <tr>
                    <td className="py-1 px-1 text-slate-600">Subtotal:</td>
                    <td className="py-1 px-1 text-right font-mono font-bold">
                      {formatCurrency(doc.subtotal, currency)}
                    </td>
                  </tr>
                  {doc.overallDiscountAmount ? (
                    <tr className="text-rose-600">
                      <td className="py-1 px-1">
                        {doc.overallDiscountType === "fixed"
                          ? "Discount:"
                          : `Discount (${doc.overallDiscountValue}%):`}
                      </td>
                      <td className="py-1 px-1 text-right font-mono font-bold">
                        -{formatCurrency(doc.overallDiscountAmount, currency)}
                      </td>
                    </tr>
                  ) : null}
                  {doc.taxes.map((t, i) => (
                    <tr key={i}>
                      <td className="py-1 px-1 text-slate-600">
                        {t.name} ({t.rate}%):
                      </td>
                      <td className="py-1 px-1 text-right font-mono font-bold">
                        +{formatCurrency(t.amount, currency)}
                      </td>
                    </tr>
                  ))}
                  {doc.shippingFee ? (
                    <tr>
                      <td className="py-1 px-1 text-slate-600">Shipping:</td>
                      <td className="py-1 px-1 text-right font-mono font-bold">
                        +{formatCurrency(doc.shippingFee, currency)}
                      </td>
                    </tr>
                  ) : null}
                  <tr className="font-bold text-slate-900 border-t-2 border-slate-800 text-xs">
                    <td className="py-1.5 px-1 uppercase">Total:</td>
                    <td className="py-1.5 px-1 text-right font-mono text-sm">
                      {formatCurrency(doc.grandTotal, currency)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="mt-4 pt-2 border-t border-slate-300 flex justify-between items-center text-[10px] text-slate-500">
        {isDC ? (
          <>
            <div className="font-bold text-slate-800">
              Received By (Sign & Stamp): ______________________
            </div>
            <div className="font-bold text-slate-800">
              Dispatched By - {company.name}
            </div>
          </>
        ) : (
          <>
            <div>{doc.termsAndConditions?.[0] || ""}</div>
            <div className="font-bold text-slate-800">
              Auth. Signatory - {company.name}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
