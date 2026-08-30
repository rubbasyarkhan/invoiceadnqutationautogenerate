"use client";

import React from "react";
import { InvoiceDocument, TemplateTheme } from "@/types";
import { formatCurrency } from "@/lib/math-engine";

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
  const { company, client, items, currency } = doc;
  const primaryColor = theme.primaryColor || "#0369a1";

  const handleUpdateCompany = (field: string, value: any) => {
    if (!onUpdateDocument) return;
    onUpdateDocument({
      ...doc,
      company: { ...doc.company, [field]: value },
    });
  };

  const handleUpdateClient = (field: string, value: any) => {
    if (!onUpdateDocument) return;
    onUpdateDocument({
      ...doc,
      client: { ...doc.client, [field]: value },
    });
  };

  const handleUpdateItem = (index: number, field: string, value: any) => {
    if (!onUpdateDocument) return;
    const newItems = [...doc.items];
    const target = { ...newItems[index], [field]: value };

    const qty = field === "quantity" ? parseFloat(value) || 0 : target.quantity;
    const price = field === "unitPrice" ? parseFloat(value) || 0 : target.unitPrice;
    target.total = qty * price;
    newItems[index] = target;

    onUpdateDocument({
      ...doc,
      items: newItems,
    });
  };

  return (
    <div
      className="a4-page shadow-2xl rounded-sm font-sans flex flex-col justify-between text-xs"
      style={{
        fontFamily: "var(--font-inter)",
      }}
    >
      <div>
        {/* Compact Header */}
        <div className="flex justify-between items-center pb-3 border-b border-slate-300">
          <div>
            <h1
              contentEditable={isEditable}
              suppressContentEditableWarning
              onBlur={(e) => handleUpdateCompany("name", e.currentTarget.textContent || "")}
              className="text-xl font-bold text-slate-900 editable-field"
            >
              {company.name}
            </h1>
            <p
              contentEditable={isEditable}
              suppressContentEditableWarning
              onBlur={(e) => handleUpdateCompany("address", e.currentTarget.textContent || "")}
              className="text-[11px] text-slate-600 editable-field"
            >
              {company.address || "Plot 42, Industrial Area, Kot Lakhpat, Lahore"} | {company.phone || "+92 300 1234567"}
            </p>
            {company.ntnNumber && (
              <p className="font-mono text-[10px] text-slate-700 font-bold">NTN: {company.ntnNumber}</p>
            )}
          </div>
          <div className="text-right">
            <span className="text-lg font-black uppercase tracking-wider text-slate-800">
              {doc.type === "quotation" ? "QUOTATION" : "INVOICE"}
            </span>
            <p className="font-mono text-[11px] font-bold text-slate-600">Doc: {doc.docNumber}</p>
            <p className="text-[11px] text-slate-600">Date: {doc.issueDate}</p>
          </div>
        </div>

        {/* Compact Client Row */}
        <div className="py-2.5 px-3 bg-slate-100 my-3 rounded-xl flex justify-between items-center text-[11px] border border-slate-200">
          <div>
            <span className="font-bold text-slate-700">Client: </span>
            <strong
              contentEditable={isEditable}
              suppressContentEditableWarning
              onBlur={(e) => handleUpdateClient("companyName", e.currentTarget.textContent || "")}
              className="text-slate-900 editable-field font-bold"
            >
              {client.companyName || client.name}
            </strong>
            <span
              contentEditable={isEditable}
              suppressContentEditableWarning
              onBlur={(e) => handleUpdateClient("address", e.currentTarget.textContent || "")}
              className="text-slate-600 ml-2 editable-field"
            >
              ({client.address || "Sundar Industrial Estate, Lahore"})
            </span>
          </div>
          <div className="font-mono">
            {client.phone && <span className="mr-3">Ph: {client.phone}</span>}
            {client.ntnNumber && <span>NTN: {client.ntnNumber}</span>}
          </div>
        </div>

        {/* High Density Table */}
        <div className="border border-slate-300 rounded-xl overflow-hidden shadow-sm">
          <table className="w-full text-left text-[11px]">
            <thead className="bg-slate-800 text-white font-bold uppercase text-[10px]">
              <tr>
                <th className="py-2 px-2.5 w-8 text-center">#</th>
                <th className="py-2 px-2.5 w-20">Code</th>
                <th className="py-2 px-2.5">Item Description & Specs</th>
                <th className="py-2 px-2.5 w-14 text-center">Qty</th>
                <th className="py-2 px-2.5 w-14 text-center">Unit</th>
                <th className="py-2 px-2.5 w-24 text-right">Rate</th>
                <th className="py-2 px-2.5 w-28 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {items.map((item, idx) => (
                <tr key={idx} className={idx % 2 === 0 ? "bg-white" : "bg-slate-50/60"}>
                  <td className="py-2 px-2.5 text-center text-slate-500 font-mono">{idx + 1}</td>
                  <td className="py-2 px-2.5 font-mono text-[10px] text-slate-600">{item.itemCode || "-"}</td>
                  <td className="py-2 px-2.5">
                    <span
                      contentEditable={isEditable}
                      suppressContentEditableWarning
                      onBlur={(e) => handleUpdateItem(idx, "description", e.currentTarget.textContent || "")}
                      className="font-bold text-slate-900 editable-field"
                    >
                      {item.description}
                    </span>
                    {item.specification && (
                      <span
                        contentEditable={isEditable}
                        suppressContentEditableWarning
                        onBlur={(e) => handleUpdateItem(idx, "specification", e.currentTarget.textContent || "")}
                        className="text-[10px] text-slate-500 block editable-field"
                      >
                        {item.specification}
                      </span>
                    )}
                  </td>
                  <td
                    contentEditable={isEditable}
                    suppressContentEditableWarning
                    onBlur={(e) => handleUpdateItem(idx, "quantity", parseFloat(e.currentTarget.textContent || "1") || 1)}
                    className="py-2 px-2.5 text-center font-mono font-bold editable-field"
                  >
                    {item.quantity}
                  </td>
                  <td
                    contentEditable={isEditable}
                    suppressContentEditableWarning
                    onBlur={(e) => handleUpdateItem(idx, "unit", e.currentTarget.textContent || "pcs")}
                    className="py-2 px-2.5 text-center text-slate-600 editable-field"
                  >
                    {item.unit}
                  </td>
                  <td
                    contentEditable={isEditable}
                    suppressContentEditableWarning
                    onBlur={(e) => {
                      const cleanNum = parseFloat(e.currentTarget.textContent?.replace(/[^0-9.]/g, "") || "0");
                      handleUpdateItem(idx, "unitPrice", cleanNum);
                    }}
                    className="py-2 px-2.5 text-right font-mono font-bold text-slate-800 editable-field"
                  >
                    {formatCurrency(item.unitPrice, currency)}
                  </td>
                  <td className="py-2 px-2.5 text-right font-mono font-black text-slate-900">
                    {formatCurrency(item.total, currency)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Totals */}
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
                  <td className="py-1 px-1 text-right font-mono font-bold">{formatCurrency(doc.subtotal, currency)}</td>
                </tr>
                {doc.taxes.map((t, i) => (
                  <tr key={i}>
                    <td className="py-1 px-1 text-slate-600">{t.name} ({t.rate}%):</td>
                    <td className="py-1 px-1 text-right font-mono font-bold">+{formatCurrency(t.amount, currency)}</td>
                  </tr>
                ))}
                <tr className="font-bold text-slate-900 border-t-2 border-slate-800 text-xs">
                  <td className="py-1.5 px-1 uppercase">Total:</td>
                  <td className="py-1.5 px-1 text-right font-mono text-sm">{formatCurrency(doc.grandTotal, currency)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="mt-4 pt-2 border-t border-slate-300 flex justify-between items-center text-[10px] text-slate-500">
        <div>{doc.termsAndConditions?.[0] || "Valid for 15 days from issuance."}</div>
        <div className="font-bold text-slate-800">Auth. Signatory - {company.name}</div>
      </div>
    </div>
  );
};
