"use client";

import React from "react";
import { InvoiceDocument, TemplateTheme, LineItem } from "@/types";
import { formatCurrency } from "@/lib/math-engine";
import { Phone, Mail, MapPin, Globe, Plus, Trash2 } from "lucide-react";

interface TemplateProps {
  document: InvoiceDocument;
  theme: TemplateTheme;
  isEditable?: boolean;
  onUpdateDocument?: (doc: InvoiceDocument) => void;
}

export const EngineeringCorporateTemplate: React.FC<TemplateProps> = ({
  document: doc,
  theme,
  isEditable = true,
  onUpdateDocument,
}) => {
  const { company, client, items, currency } = doc;
  const primaryColor = theme.primaryColor || "#0f766e";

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

  const handleUpdateDocField = (field: string, value: any) => {
    if (!onUpdateDocument) return;
    onUpdateDocument({
      ...doc,
      [field]: value,
    });
  };

  const handleUpdateItem = (index: number, field: string, value: any) => {
    if (!onUpdateDocument) return;
    const newItems = [...doc.items];
    const target = { ...newItems[index], [field]: value };

    // Auto-calculate row total
    const qty = field === "quantity" ? parseFloat(value) || 0 : target.quantity;
    const price = field === "unitPrice" ? parseFloat(value) || 0 : target.unitPrice;
    const disc = field === "discountPercent" ? parseFloat(value) || 0 : (target.discountPercent || 0);

    const base = qty * price;
    const discAmt = (base * disc) / 100;
    target.total = Math.max(0, base - discAmt);
    newItems[index] = target;

    onUpdateDocument({
      ...doc,
      items: newItems,
    });
  };

  return (
    <div
      className="a4-page shadow-2xl rounded-sm font-sans flex flex-col justify-between"
      style={{
        fontFamily: theme.fontFamily === "outfit" ? "var(--font-outfit)" : "var(--font-inter)",
      }}
    >
      <div>
        {/* Header Section */}
        <div className="border-b-2 pb-5" style={{ borderColor: primaryColor }}>
          <div className="flex justify-between items-start">
            {/* Company Info */}
            <div className="max-w-[62%]">
              <div className="flex items-center space-x-3">
                {company.logoUrl ? (
                  <img
                    src={company.logoUrl}
                    alt={company.name}
                    className="h-14 w-auto object-contain rounded"
                  />
                ) : (
                  <div
                    className="w-12 h-12 rounded-xl flex items-center justify-center text-white font-black text-xl shadow-md"
                    style={{ backgroundColor: primaryColor }}
                  >
                    {company.name.charAt(0)}
                  </div>
                )}
                <div>
                  <h1
                    contentEditable={isEditable}
                    suppressContentEditableWarning
                    onBlur={(e) => handleUpdateCompany("name", e.currentTarget.textContent || "")}
                    className="text-2xl font-black text-slate-900 tracking-tight leading-tight editable-field"
                    title="Click to edit Company Name directly"
                  >
                    {company.name}
                  </h1>
                  <p
                    contentEditable={isEditable}
                    suppressContentEditableWarning
                    onBlur={(e) => handleUpdateCompany("tagline", e.currentTarget.textContent || "")}
                    className="text-xs font-semibold text-slate-500 uppercase tracking-wider mt-0.5 editable-field"
                    title="Click to edit Tagline"
                  >
                    {company.tagline || "Industrial Machinery & Precision Engineering"}
                  </p>
                </div>
              </div>

              {/* Company Contact Details */}
              <div className="mt-3 text-xs text-slate-600 space-y-1">
                <div className="flex items-center space-x-1.5">
                  <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span
                    contentEditable={isEditable}
                    suppressContentEditableWarning
                    onBlur={(e) => handleUpdateCompany("address", e.currentTarget.textContent || "")}
                    className="editable-field"
                    title="Click to edit Address / Plot number directly"
                  >
                    {company.address || "Plot 42, Industrial Area, Kot Lakhpat, Lahore, Pakistan"}
                  </span>
                </div>

                <div className="flex flex-wrap gap-x-4 gap-y-1">
                  <div className="flex items-center space-x-1.5">
                    <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span
                      contentEditable={isEditable}
                      suppressContentEditableWarning
                      onBlur={(e) => handleUpdateCompany("phone", e.currentTarget.textContent || "")}
                      className="editable-field"
                      title="Click to edit Phone"
                    >
                      {company.phone || "+92 300 1234567"}
                    </span>
                  </div>

                  <div className="flex items-center space-x-1.5">
                    <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span
                      contentEditable={isEditable}
                      suppressContentEditableWarning
                      onBlur={(e) => handleUpdateCompany("email", e.currentTarget.textContent || "")}
                      className="editable-field"
                      title="Click to edit Email"
                    >
                      {company.email || "info@naimengineering.pk"}
                    </span>
                  </div>
                </div>

                {/* Optional Tax Numbers (NTN / STRN) */}
                <div className="flex space-x-4 pt-1 font-mono text-[11px] text-slate-800 font-semibold">
                  <span>
                    NTN:{" "}
                    <span
                      contentEditable={isEditable}
                      suppressContentEditableWarning
                      onBlur={(e) => handleUpdateCompany("ntnNumber", e.currentTarget.textContent || "")}
                      className="editable-field"
                      title="Click to edit NTN"
                    >
                      {company.ntnNumber || "4198234-7"}
                    </span>
                  </span>
                  {company.strnNumber && (
                    <span>
                      STRN/GST:{" "}
                      <span
                        contentEditable={isEditable}
                        suppressContentEditableWarning
                        onBlur={(e) => handleUpdateCompany("strnNumber", e.currentTarget.textContent || "")}
                        className="editable-field"
                      >
                        {company.strnNumber}
                      </span>
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Document Title & Meta Box */}
            <div className="text-right">
              <span
                className="inline-block px-3 py-1.5 rounded-lg text-xs font-black uppercase tracking-widest text-white mb-2 shadow-sm"
                style={{ backgroundColor: primaryColor }}
              >
                {doc.type === "quotation" ? "Commercial Quotation" : "Tax Invoice"}
              </span>

              <table className="text-xs text-right ml-auto border-separate border-spacing-y-1">
                <tbody>
                  <tr>
                    <td className="text-slate-400 font-medium pr-3">Doc #:</td>
                    <td
                      contentEditable={isEditable}
                      suppressContentEditableWarning
                      onBlur={(e) => handleUpdateDocField("docNumber", e.currentTarget.textContent || "")}
                      className="font-mono font-bold text-slate-900 editable-field"
                    >
                      {doc.docNumber}
                    </td>
                  </tr>
                  <tr>
                    <td className="text-slate-400 font-medium pr-3">Ref / RFQ #:</td>
                    <td
                      contentEditable={isEditable}
                      suppressContentEditableWarning
                      onBlur={(e) => handleUpdateDocField("referenceNo", e.currentTarget.textContent || "")}
                      className="font-mono font-semibold text-slate-800 editable-field"
                    >
                      {doc.referenceNo || "RFQ-994"}
                    </td>
                  </tr>
                  <tr>
                    <td className="text-slate-400 font-medium pr-3">Date:</td>
                    <td
                      contentEditable={isEditable}
                      suppressContentEditableWarning
                      onBlur={(e) => handleUpdateDocField("issueDate", e.currentTarget.textContent || "")}
                      className="font-semibold text-slate-900 editable-field"
                    >
                      {doc.issueDate}
                    </td>
                  </tr>
                  <tr>
                    <td className="text-slate-400 font-medium pr-3">
                      {doc.type === "quotation" ? "Validity:" : "Due Date:"}
                    </td>
                    <td
                      contentEditable={isEditable}
                      suppressContentEditableWarning
                      onBlur={(e) => handleUpdateDocField("validUntil", e.currentTarget.textContent || "")}
                      className="font-semibold text-slate-900 editable-field"
                    >
                      {doc.validUntil || "15 Days"}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Bill To / Client Details Banner */}
        <div className="my-4 p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex justify-between items-start text-xs">
          <div className="space-y-1 max-w-[60%]">
            <span
              className="text-[10px] font-bold uppercase tracking-wider block"
              style={{ color: primaryColor }}
            >
              {doc.type === "quotation" ? "Quotation Prepared For (Buyer):" : "Bill To / Buyer:"}
            </span>
            <p
              contentEditable={isEditable}
              suppressContentEditableWarning
              onBlur={(e) => handleUpdateClient("companyName", e.currentTarget.textContent || "")}
              className="font-bold text-sm text-slate-900 editable-field"
              title="Click to edit Client Company Name"
            >
              {client.companyName || client.name || "Millat Engineering Works"}
            </p>
            <p
              contentEditable={isEditable}
              suppressContentEditableWarning
              onBlur={(e) => handleUpdateClient("contactPerson", e.currentTarget.textContent || "")}
              className="text-slate-700 editable-field"
              title="Click to edit Contact Person"
            >
              Attn: {client.contactPerson || "Procurement Department"}
            </p>
            <p
              contentEditable={isEditable}
              suppressContentEditableWarning
              onBlur={(e) => handleUpdateClient("address", e.currentTarget.textContent || "")}
              className="text-slate-600 editable-field"
              title="Click to edit Client Address"
            >
              {client.address || "Industrial Estate, Lahore"}
            </p>
          </div>

          <div className="text-right space-y-1 text-slate-600">
            <p>
              Phone:{" "}
              <span
                contentEditable={isEditable}
                suppressContentEditableWarning
                onBlur={(e) => handleUpdateClient("phone", e.currentTarget.textContent || "")}
                className="editable-field"
              >
                {client.phone || "+92 321 0000000"}
              </span>
            </p>
            <p>
              Email:{" "}
              <span
                contentEditable={isEditable}
                suppressContentEditableWarning
                onBlur={(e) => handleUpdateClient("email", e.currentTarget.textContent || "")}
                className="editable-field"
              >
                {client.email || "procurement@client.com"}
              </span>
            </p>
            <p className="font-mono text-[11px] font-semibold text-slate-800">
              Buyer NTN:{" "}
              <span
                contentEditable={isEditable}
                suppressContentEditableWarning
                onBlur={(e) => handleUpdateClient("ntnNumber", e.currentTarget.textContent || "")}
                className="editable-field"
              >
                {client.ntnNumber || "3298412-1"}
              </span>
            </p>
          </div>
        </div>

        {/* Line Items Table */}
        <div className="mt-4 overflow-hidden rounded-xl border border-slate-200 shadow-sm">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr
                className="text-white uppercase font-bold tracking-wider text-[11px]"
                style={{ backgroundColor: primaryColor }}
              >
                <th className="py-2.5 px-3 w-10 text-center">Sr.</th>
                {theme.showItemCode && <th className="py-2.5 px-3 w-24">Item Code</th>}
                <th className="py-2.5 px-3">Description & Technical Specifications</th>
                <th className="py-2.5 px-3 w-16 text-center">Qty</th>
                {theme.showUnit && <th className="py-2.5 px-3 w-16 text-center">Unit</th>}
                <th className="py-2.5 px-3 w-28 text-right">Unit Rate ({currency.code})</th>
                {theme.showLineDiscount && (
                  <th className="py-2.5 px-3 w-16 text-center">Disc %</th>
                )}
                <th className="py-2.5 px-3 w-32 text-right">Amount ({currency.code})</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-slate-800">
              {items.map((item, idx) => (
                <tr
                  key={item.id || idx}
                  className={idx % 2 === 0 ? "bg-white" : "bg-slate-50/70"}
                >
                  <td className="py-2.5 px-3 text-center font-mono text-slate-500">{idx + 1}</td>
                  {theme.showItemCode && (
                    <td
                      contentEditable={isEditable}
                      suppressContentEditableWarning
                      onBlur={(e) => handleUpdateItem(idx, "itemCode", e.currentTarget.textContent || "")}
                      className="py-2.5 px-3 font-mono font-medium text-slate-600 text-[11px] editable-field"
                    >
                      {item.itemCode || `ITM-${idx + 1}`}
                    </td>
                  )}
                  <td className="py-2.5 px-3">
                    <p
                      contentEditable={isEditable}
                      suppressContentEditableWarning
                      onBlur={(e) => handleUpdateItem(idx, "description", e.currentTarget.textContent || "")}
                      className="font-bold text-slate-900 editable-field leading-snug"
                      title="Click to edit Item Description"
                    >
                      {item.description}
                    </p>
                    {theme.showSpecifications && (
                      <p
                        contentEditable={isEditable}
                        suppressContentEditableWarning
                        onBlur={(e) => handleUpdateItem(idx, "specification", e.currentTarget.textContent || "")}
                        className="text-[11px] text-slate-500 mt-0.5 whitespace-pre-line leading-relaxed font-sans editable-field"
                        title="Click to edit Specifications"
                      >
                        {item.specification || ""}
                      </p>
                    )}
                  </td>
                  <td
                    contentEditable={isEditable}
                    suppressContentEditableWarning
                    onBlur={(e) => handleUpdateItem(idx, "quantity", parseFloat(e.currentTarget.textContent || "1") || 1)}
                    className="py-2.5 px-3 text-center font-mono font-bold text-slate-800 editable-field"
                    title="Click to edit Quantity"
                  >
                    {item.quantity}
                  </td>
                  {theme.showUnit && (
                    <td
                      contentEditable={isEditable}
                      suppressContentEditableWarning
                      onBlur={(e) => handleUpdateItem(idx, "unit", e.currentTarget.textContent || "pcs")}
                      className="py-2.5 px-3 text-center text-slate-600 capitalize editable-field"
                      title="Click to edit Unit"
                    >
                      {item.unit}
                    </td>
                  )}
                  <td
                    contentEditable={isEditable}
                    suppressContentEditableWarning
                    onBlur={(e) => {
                      const cleanNum = parseFloat(e.currentTarget.textContent?.replace(/[^0-9.]/g, "") || "0");
                      handleUpdateItem(idx, "unitPrice", cleanNum);
                    }}
                    className="py-2.5 px-3 text-right font-mono font-bold text-slate-800 editable-field"
                    title="Click to edit Unit Price directly"
                  >
                    {formatCurrency(item.unitPrice, currency)}
                  </td>
                  {theme.showLineDiscount && (
                    <td
                      contentEditable={isEditable}
                      suppressContentEditableWarning
                      onBlur={(e) => handleUpdateItem(idx, "discountPercent", parseFloat(e.currentTarget.textContent || "0") || 0)}
                      className="py-2.5 px-3 text-center font-mono text-slate-600 editable-field"
                    >
                      {item.discountPercent ? `${item.discountPercent}%` : "-"}
                    </td>
                  )}
                  <td className="py-2.5 px-3 text-right font-mono font-black text-slate-900">
                    {formatCurrency(item.total, currency)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Calculations & Summary Section */}
        <div className="mt-4 flex justify-between items-start">
          {/* Amount in Words & Notes */}
          <div className="w-[56%] space-y-2.5">
            {theme.showAmountInWords && (
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                  Amount in Words:
                </span>
                <p className="text-xs font-bold text-slate-900 italic mt-0.5 leading-relaxed">
                  {doc.amountInWords}
                </p>
              </div>
            )}

            {/* Bank Details */}
            {theme.showBankDetails && company.bankDetails && company.bankDetails.bankName && (
              <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 text-xs">
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-800 block">
                  Bank Remittance Details:
                </span>
                <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 text-slate-700 mt-1 font-mono text-[11px]">
                  <div>Bank: <strong className="text-slate-900">{company.bankDetails.bankName}</strong></div>
                  <div>Title: <strong className="text-slate-900">{company.bankDetails.accountTitle}</strong></div>
                  {company.bankDetails.accountNumber && (
                    <div>A/C: <strong className="text-slate-900">{company.bankDetails.accountNumber}</strong></div>
                  )}
                  {company.bankDetails.iban && (
                    <div>IBAN: <strong className="text-slate-900">{company.bankDetails.iban}</strong></div>
                  )}
                </div>
              </div>
            )}

            {/* Notes */}
            <div className="text-xs text-slate-600">
              <span className="font-bold text-slate-700 block mb-0.5">Special Remarks:</span>
              <p
                contentEditable={isEditable}
                suppressContentEditableWarning
                onBlur={(e) => handleUpdateDocField("notes", e.currentTarget.textContent || "")}
                className="leading-relaxed bg-amber-50/60 p-2.5 rounded-xl border border-amber-200 text-slate-800 editable-field"
                title="Click to edit Remarks"
              >
                {doc.notes || "Rates are based on standard technical specifications."}
              </p>
            </div>
          </div>

          {/* Subtotals & Taxes Table */}
          <div className="w-[40%] rounded-xl bg-slate-50 border border-slate-200 overflow-hidden shadow-sm">
            <table className="w-full text-xs">
              <tbody className="divide-y divide-slate-200 text-slate-700">
                <tr>
                  <td className="py-2 px-3 font-medium text-slate-600">Subtotal:</td>
                  <td className="py-2 px-3 text-right font-mono font-bold text-slate-900">
                    {formatCurrency(doc.subtotal, currency)}
                  </td>
                </tr>

                {doc.overallDiscountAmount ? (
                  <tr className="text-rose-600">
                    <td className="py-2 px-3 font-medium">
                      Discount ({doc.overallDiscountValue}%):
                    </td>
                    <td className="py-2 px-3 text-right font-mono font-bold">
                      -{formatCurrency(doc.overallDiscountAmount, currency)}
                    </td>
                  </tr>
                ) : null}

                {doc.taxes.map((t, i) => (
                  <tr key={t.id || i}>
                    <td className="py-2 px-3 font-medium text-slate-600">
                      {t.name} ({t.rate}%):
                    </td>
                    <td className="py-2 px-3 text-right font-mono font-bold text-slate-900">
                      +{formatCurrency(t.amount, currency)}
                    </td>
                  </tr>
                ))}

                {doc.shippingFee ? (
                  <tr>
                    <td className="py-2 px-3 font-medium text-slate-600">
                      Freight / Shipping:
                    </td>
                    <td className="py-2 px-3 text-right font-mono font-bold text-slate-900">
                      +{formatCurrency(doc.shippingFee, currency)}
                    </td>
                  </tr>
                ) : null}

                <tr
                  className="text-white font-black text-sm"
                  style={{ backgroundColor: primaryColor }}
                >
                  <td className="py-2.5 px-3 uppercase tracking-wider">Grand Total:</td>
                  <td className="py-2.5 px-3 text-right font-mono">
                    {formatCurrency(doc.grandTotal, currency)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Footer: Terms & Authorized Signatory */}
      <div className="mt-6 pt-4 border-t border-slate-200">
        <div className="flex justify-between items-end">
          {/* Terms & Conditions */}
          <div className="w-[60%]">
            {theme.showTerms && (
              <div className="space-y-1">
                <span
                  className="text-[10px] font-bold uppercase tracking-wider block"
                  style={{ color: primaryColor }}
                >
                  Terms & Conditions:
                </span>
                <ul className="text-[11px] text-slate-700 space-y-0.5 list-disc list-inside leading-relaxed">
                  {(doc.termsAndConditions || [
                    "Validity: 15 days from issuance date.",
                    "Payment: 50% advance along with confirmed Purchase Order, 50% upon delivery."
                  ]).map((term, i) => (
                    <li key={i}>{term}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Authorized Signature Block */}
          {theme.showSignatureStamp && (
            <div className="w-[35%] text-center">
              <div className="h-14 flex items-center justify-center">
                {company.digitalStampUrl || company.signatureUrl ? (
                  <img
                    src={company.digitalStampUrl || company.signatureUrl}
                    alt="Authorized Stamp"
                    className="max-h-14 object-contain"
                  />
                ) : (
                  <div className="border-b-2 border-dashed border-slate-300 w-40 mx-auto mt-8" />
                )}
              </div>
              <p className="text-xs font-bold text-slate-900 mt-1">
                For {company.name}
              </p>
              <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider">
                {company.signatoryTitle || "Authorized Signatory"}
              </p>
            </div>
          )}
        </div>

        {/* Page Footer Baseline */}
        <div className="mt-3 pt-2 border-t border-slate-100 flex justify-between items-center text-[10px] text-slate-400">
          <span>Generated via QuotAI Engine</span>
          <span>Computer-generated commercial document.</span>
          <span>Page 1 of 1</span>
        </div>
      </div>
    </div>
  );
};
