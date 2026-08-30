"use client";

import React from "react";
import { InvoiceDocument, TemplateTheme } from "@/types";
import { formatCurrency } from "@/lib/math-engine";

interface TemplateProps {
  document: InvoiceDocument;
  theme: TemplateTheme;
  isEditable?: boolean;
  onUpdateField?: (path: string, value: any) => void;
}

export const ModernMinimalTemplate: React.FC<TemplateProps> = ({
  document: doc,
  theme,
}) => {
  const { company, client, items, currency } = doc;
  const primaryColor = theme.primaryColor || "#4f46e5";

  return (
    <div
      className="a4-page shadow-2xl rounded-sm font-sans flex flex-col justify-between"
      style={{
        fontFamily: "var(--font-outfit)",
      }}
    >
      <div>
        {/* Modern Header */}
        <div className="flex justify-between items-start">
          <div>
            <div className="flex items-center space-x-3">
              {company.logoUrl ? (
                <img src={company.logoUrl} alt={company.name} className="h-12 w-auto object-contain" />
              ) : (
                <div
                  className="w-10 h-10 rounded-lg flex items-center justify-center text-white font-bold text-lg"
                  style={{ backgroundColor: primaryColor }}
                >
                  {company.name.charAt(0)}
                </div>
              )}
              <h1 className="text-xl font-bold text-slate-900 tracking-tight">
                {company.name}
              </h1>
            </div>
            <div className="mt-2 text-xs text-slate-500 space-y-0.5">
              {company.address && <p>{company.address}{company.city ? `, ${company.city}` : ""}</p>}
              <p>{[company.phone, company.email].filter(Boolean).join(" • ")}</p>
              {company.ntnNumber && <p className="font-mono text-slate-700">NTN: {company.ntnNumber}</p>}
            </div>
          </div>

          <div className="text-right">
            <h2
              className="text-3xl font-black tracking-tight uppercase"
              style={{ color: primaryColor }}
            >
              {doc.type === "quotation" ? "Quotation" : "Invoice"}
            </h2>
            <p className="font-mono text-xs font-semibold text-slate-500 mt-1">
              #{doc.docNumber}
            </p>
            <div className="mt-2 text-xs text-slate-600 space-y-0.5">
              <p>Issue Date: <strong className="text-slate-900 font-mono">{doc.issueDate}</strong></p>
              {doc.validUntil && (
                <p>Valid Until: <strong className="text-slate-900 font-mono">{doc.validUntil}</strong></p>
              )}
            </div>
          </div>
        </div>

        {/* Minimal Divider */}
        <div className="h-0.5 bg-slate-100 my-6" />

        {/* Client details */}
        <div className="mb-6 grid grid-cols-2 gap-6 text-xs">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 block mb-1">
              Issued To:
            </span>
            <p className="text-sm font-bold text-slate-900">{client.companyName || client.name}</p>
            {client.contactPerson && <p className="text-slate-600">Attn: {client.contactPerson}</p>}
            {client.address && <p className="text-slate-500 mt-0.5">{client.address}</p>}
          </div>
          <div className="text-right space-y-0.5 text-slate-600">
            {client.phone && <p>Tel: {client.phone}</p>}
            {client.email && <p>Email: {client.email}</p>}
            {client.ntnNumber && <p className="font-mono text-slate-800">Buyer NTN: {client.ntnNumber}</p>}
          </div>
        </div>

        {/* Table */}
        <div className="mt-4">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b-2 border-slate-900 text-slate-900 uppercase font-black tracking-wider text-[10px]">
                <th className="py-2 text-left w-10">#</th>
                <th className="py-2 text-left">Description</th>
                <th className="py-2 text-center w-16">Qty</th>
                <th className="py-2 text-right w-28">Rate ({currency.code})</th>
                <th className="py-2 text-right w-32">Total ({currency.code})</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((item, idx) => (
                <tr key={item.id || idx}>
                  <td className="py-3 text-slate-400 font-mono">{idx + 1}</td>
                  <td className="py-3">
                    <p className="font-semibold text-slate-900">{item.description}</p>
                    {item.specification && (
                      <p className="text-[11px] text-slate-500 mt-0.5">{item.specification}</p>
                    )}
                  </td>
                  <td className="py-3 text-center font-mono font-medium text-slate-700">
                    {item.quantity} {item.unit}
                  </td>
                  <td className="py-3 text-right font-mono text-slate-700">
                    {formatCurrency(item.unitPrice, currency)}
                  </td>
                  <td className="py-3 text-right font-mono font-bold text-slate-900">
                    {formatCurrency(item.total, currency)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Totals */}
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
              <span className="font-mono font-bold text-slate-900">{formatCurrency(doc.subtotal, currency)}</span>
            </div>
            {doc.overallDiscountAmount ? (
              <div className="flex justify-between py-1 border-b border-slate-100 text-rose-600">
                <span>Discount ({doc.overallDiscountValue}%):</span>
                <span className="font-mono font-bold">-{formatCurrency(doc.overallDiscountAmount, currency)}</span>
              </div>
            ) : null}
            {doc.taxes.map((t, i) => (
              <div key={i} className="flex justify-between py-1 border-b border-slate-100 text-slate-600">
                <span>{t.name} ({t.rate}%):</span>
                <span className="font-mono font-bold text-slate-900">+{formatCurrency(t.amount, currency)}</span>
              </div>
            ))}
            {doc.shippingFee ? (
              <div className="flex justify-between py-1 border-b border-slate-100 text-slate-600">
                <span>Shipping:</span>
                <span className="font-mono font-bold text-slate-900">+{formatCurrency(doc.shippingFee, currency)}</span>
              </div>
            ) : null}
            <div
              className="flex justify-between py-2.5 px-3 rounded-lg text-white font-black text-sm"
              style={{ backgroundColor: primaryColor }}
            >
              <span>Total:</span>
              <span className="font-mono">{formatCurrency(doc.grandTotal, currency)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="mt-8 pt-4 border-t border-slate-200 text-xs">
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
            <p className="text-[10px] text-slate-500">{company.signatoryTitle || "Authorized Signature"}</p>
          </div>
        </div>
      </div>
    </div>
  );
};
