"use client";

import React from "react";
import { InvoiceDocument, TemplateTheme } from "@/types";
import { formatCurrency } from "@/lib/math-engine";

interface TemplateProps {
  document: InvoiceDocument;
  theme: TemplateTheme;
}

export const ClassicBorderedTemplate: React.FC<TemplateProps> = ({
  document: doc,
  theme,
}) => {
  const { company, client, items, currency } = doc;
  const primaryColor = theme.primaryColor || "#1e293b";

  return (
    <div className="a4-page shadow-2xl rounded-sm border-4 border-slate-900 p-6 flex flex-col justify-between font-serif text-slate-900 bg-white">
      <div>
        {/* Double-line Header Frame */}
        <div className="border-b-2 border-slate-900 pb-4 text-center">
          <h1 className="text-2xl font-black tracking-widest uppercase text-slate-950">
            {company.name}
          </h1>
          {company.tagline && (
            <p className="text-xs italic text-slate-600 font-sans mt-0.5">{company.tagline}</p>
          )}
          <p className="text-xs font-sans text-slate-600 mt-1">
            {[company.address, company.city, company.phone, company.email].filter(Boolean).join(" | ")}
          </p>
          {company.ntnNumber && (
            <p className="font-mono text-xs font-bold text-slate-800 mt-0.5">NTN No: {company.ntnNumber}</p>
          )}
        </div>

        {/* Title & Metadata Box */}
        <div className="flex justify-between items-center py-2.5 px-3 bg-slate-100 border-b border-slate-900 font-sans text-xs">
          <div>
            <span className="font-bold uppercase tracking-wider text-slate-900">
              {doc.type === "quotation" ? "OFFICIAL QUOTATION" : "TAX INVOICE"}
            </span>
          </div>
          <div className="flex space-x-6">
            <span><strong>No:</strong> {doc.docNumber}</span>
            <span><strong>Date:</strong> {doc.issueDate}</span>
            {doc.validUntil && <span><strong>Valid Till:</strong> {doc.validUntil}</span>}
          </div>
        </div>

        {/* Client details */}
        <div className="grid grid-cols-2 gap-4 p-3 border-b border-slate-900 font-sans text-xs">
          <div>
            <span className="font-bold text-slate-900 block mb-0.5">M/S (Client):</span>
            <p className="font-bold text-sm text-slate-950">{client.companyName || client.name}</p>
            {client.address && <p className="text-slate-600">{client.address}</p>}
            {client.contactPerson && <p className="text-slate-600">Kind Attn: {client.contactPerson}</p>}
          </div>
          <div className="text-right space-y-0.5 text-slate-600">
            {client.phone && <p>Contact: {client.phone}</p>}
            {client.email && <p>Email: {client.email}</p>}
            {client.ntnNumber && <p className="font-mono font-bold text-slate-900">NTN: {client.ntnNumber}</p>}
          </div>
        </div>

        {/* Bordered Table */}
        <div className="mt-4 border border-slate-900 font-sans">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-900 text-white font-bold text-[11px] uppercase">
                <th className="py-2 px-2.5 border-r border-slate-800 w-10 text-center">Sr.</th>
                <th className="py-2 px-3 border-r border-slate-800">Particulars / Technical Description</th>
                <th className="py-2 px-2.5 border-r border-slate-800 w-16 text-center">Qty</th>
                <th className="py-2 px-2.5 border-r border-slate-800 w-16 text-center">Unit</th>
                <th className="py-2 px-3 border-r border-slate-800 w-28 text-right">Rate ({currency.code})</th>
                <th className="py-2 px-3 w-32 text-right">Amount ({currency.code})</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-300">
              {items.map((item, idx) => (
                <tr key={idx} className={idx % 2 === 0 ? "bg-white" : "bg-slate-50"}>
                  <td className="py-2 px-2.5 border-r border-slate-300 text-center font-mono text-slate-600">{idx + 1}</td>
                  <td className="py-2 px-3 border-r border-slate-300">
                    <span className="font-bold text-slate-900">{item.description}</span>
                    {item.specification && (
                      <p className="text-[11px] text-slate-600 italic mt-0.5">{item.specification}</p>
                    )}
                  </td>
                  <td className="py-2 px-2.5 border-r border-slate-300 text-center font-mono font-semibold">{item.quantity}</td>
                  <td className="py-2 px-2.5 border-r border-slate-300 text-center capitalize">{item.unit}</td>
                  <td className="py-2 px-3 border-r border-slate-300 text-right font-mono">{formatCurrency(item.unitPrice, currency)}</td>
                  <td className="py-2 px-3 text-right font-mono font-bold">{formatCurrency(item.total, currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Calculations */}
        <div className="mt-4 flex justify-between items-start font-sans text-xs">
          <div className="w-[55%] space-y-2">
            <div className="p-2.5 border border-slate-900 bg-slate-50">
              <span className="text-[10px] font-bold uppercase block text-slate-700">Amount In Words:</span>
              <p className="font-serif italic font-bold text-slate-900 mt-0.5">{doc.amountInWords}</p>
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
                  <td className="py-1.5 px-2.5 font-semibold text-slate-700">Subtotal:</td>
                  <td className="py-1.5 px-2.5 text-right font-mono font-bold">{formatCurrency(doc.subtotal, currency)}</td>
                </tr>
                {doc.overallDiscountAmount ? (
                  <tr className="text-rose-700">
                    <td className="py-1.5 px-2.5 font-semibold">Discount ({doc.overallDiscountValue}%):</td>
                    <td className="py-1.5 px-2.5 text-right font-mono font-bold">-{formatCurrency(doc.overallDiscountAmount, currency)}</td>
                  </tr>
                ) : null}
                {doc.taxes.map((t, i) => (
                  <tr key={i}>
                    <td className="py-1.5 px-2.5 font-semibold">{t.name} ({t.rate}%):</td>
                    <td className="py-1.5 px-2.5 text-right font-mono font-bold">+{formatCurrency(t.amount, currency)}</td>
                  </tr>
                ))}
                {doc.shippingFee ? (
                  <tr>
                    <td className="py-1.5 px-2.5 font-semibold">Shipping / Freight:</td>
                    <td className="py-1.5 px-2.5 text-right font-mono font-bold">+{formatCurrency(doc.shippingFee, currency)}</td>
                  </tr>
                ) : null}
                <tr className="bg-slate-900 text-white font-black text-sm">
                  <td className="py-2 px-2.5 uppercase">Grand Total:</td>
                  <td className="py-2 px-2.5 text-right font-mono">{formatCurrency(doc.grandTotal, currency)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Classic Footer */}
      <div className="mt-8 pt-4 border-t-2 border-slate-900 font-sans text-xs">
        <div className="flex justify-between items-end">
          <div className="w-[60%]">
            {doc.termsAndConditions && (
              <div>
                <span className="font-bold uppercase text-[10px] block mb-1">Terms of Sale:</span>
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
            <p className="text-[10px] uppercase text-slate-600">{company.signatoryTitle || "Authorized Signatory"}</p>
          </div>
        </div>
      </div>
    </div>
  );
};
