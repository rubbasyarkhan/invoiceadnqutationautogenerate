"use client";

import React from "react";
import { InvoiceDocument, PreviewMode } from "@/types";
import { formatCurrency } from "@/lib/math-engine";
import { Check, Link2, Truck, FileText, Receipt } from "lucide-react";

interface HeroDocumentsIllustrationProps {
  document: InvoiceDocument;
  onOpenPreviewMode: (mode: PreviewMode) => void;
}

interface MiniA4CardProps {
  title: string;
  docNo: string;
  date: string;
  companyName: string;
  companyInitial: string;
  clientName: string;
  accentBg: string;
  accentSoft: string;
  icon: React.ReactNode;
  isChallans?: boolean;
  items: { code: string; name: string; qty: string; amount?: string }[];
  footerLabel: string;
  footerValue: string;
  crossRef?: string;
  className?: string;
  onClick?: () => void;
}

/**
 * Reusable miniature A4 document sheet component for SaaS product preview
 */
export const MiniA4DocumentCard: React.FC<MiniA4CardProps> = ({
  title,
  docNo,
  date,
  companyName,
  companyInitial,
  clientName,
  accentBg,
  accentSoft,
  icon,
  isChallans = false,
  items,
  footerLabel,
  footerValue,
  crossRef,
  className = "",
  onClick,
}) => {
  return (
    <div
      onClick={onClick}
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={(e) => {
        if (onClick && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          onClick();
        }
      }}
      className={`bg-white rounded-xl border border-[#DCE4EC] shadow-[0_18px_40px_-14px_rgba(7,59,58,0.16),0_4px_12px_-3px_rgba(15,23,42,0.06)] p-3.5 text-left select-none transition-all duration-300 hover:-translate-y-1.5 hover:shadow-[0_24px_48px_-14px_rgba(7,59,58,0.24)] cursor-pointer ${className}`}
    >
      {/* Mini Letterhead */}
      <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-slate-100">
        <div className="flex items-center gap-2 min-w-0">
          <div
            className="w-6 h-6 rounded-md flex items-center justify-center text-white font-bold text-[11px] shrink-0"
            style={{ backgroundColor: accentBg }}
          >
            {companyInitial}
          </div>
          <div className="min-w-0">
            <p className="text-[10.5px] font-bold text-slate-900 truncate leading-tight">
              {companyName}
            </p>
            <p className="text-[8px] text-slate-400 truncate">
              Verified Commercial Set
            </p>
          </div>
        </div>
        <div
          className="px-1.5 py-0.5 rounded text-[8px] font-bold uppercase tracking-wider flex items-center gap-1 shrink-0"
          style={{ backgroundColor: accentSoft, color: accentBg }}
        >
          {icon}
          <span>A4</span>
        </div>
      </div>

      {/* Document Title Banner */}
      <div
        className="mt-2.5 px-2.5 py-1.5 rounded-md text-white flex items-center justify-between"
        style={{ backgroundColor: accentBg }}
      >
        <span className="text-[8.5px] font-extrabold uppercase tracking-wider">
          {title}
        </span>
        <span className="text-[8.5px] font-mono font-semibold opacity-95">
          {docNo}
        </span>
      </div>

      {/* Buyer & Date Meta */}
      <div className="mt-2 flex items-start justify-between gap-2 text-[8.5px]">
        <div className="min-w-0">
          <span className="text-slate-400 uppercase font-semibold block text-[7.5px]">
            {isChallans ? "Consignee" : "Prepared For"}
          </span>
          <span className="font-bold text-slate-800 truncate block">
            {clientName}
          </span>
        </div>
        <div className="text-right shrink-0">
          <span className="text-slate-400 block text-[7.5px]">{date}</span>
          {crossRef && (
            <span className="font-mono text-[7.5px] text-[#0D6E66] font-semibold">
              {crossRef}
            </span>
          )}
        </div>
      </div>

      {/* Miniature Line-Item Table */}
      <div className="mt-2.5 rounded-md border border-slate-100 overflow-hidden">
        <div className="grid grid-cols-12 bg-slate-50 px-2 py-1 text-[7.5px] font-bold uppercase text-slate-500 border-b border-slate-100">
          <span className="col-span-3">Code</span>
          <span className="col-span-5">Item</span>
          <span className="col-span-2 text-center">Qty</span>
          <span className="col-span-2 text-right">
            {isChallans ? "Status" : "Total"}
          </span>
        </div>
        <div className="divide-y divide-slate-100">
          {items.map((it, idx) => (
            <div
              key={idx}
              className="grid grid-cols-12 px-2 py-1.5 text-[8px] items-center bg-white"
            >
              <span className="col-span-3 font-mono text-slate-500 truncate">
                {it.code}
              </span>
              <span className="col-span-5 font-medium text-slate-800 truncate pr-1">
                {it.name}
              </span>
              <span className="col-span-2 text-center font-mono text-slate-700 font-semibold">
                {it.qty}
              </span>
              <span className="col-span-2 text-right font-mono font-semibold text-slate-900 truncate">
                {isChallans ? "OK" : it.amount}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Miniature Summary / Signature Footer */}
      <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between">
        <span className="text-[8px] font-semibold text-slate-400 uppercase tracking-wide">
          {footerLabel}
        </span>
        <span
          className="text-[9.5px] font-mono font-extrabold px-2 py-0.5 rounded"
          style={{ backgroundColor: accentSoft, color: accentBg }}
        >
          {footerValue}
        </span>
      </div>

      {isChallans && (
        <div className="mt-2 pt-1.5 grid grid-cols-2 gap-3 text-[7px] text-slate-400">
          <div className="border-t border-dashed border-slate-200 pt-0.5">
            Received By
          </div>
          <div className="border-t border-dashed border-slate-200 pt-0.5 text-right">
            Dispatched By
          </div>
        </div>
      )}
    </div>
  );
};

export const HeroDocumentsIllustration: React.FC<
  HeroDocumentsIllustrationProps
> = ({ document: doc, onOpenPreviewMode }) => {
  const companyName = doc.company?.name || "Naim Engineering Concerns";
  const companyInitial = companyName.charAt(0).toUpperCase();
  const clientName =
    doc.client?.companyName || doc.client?.name || "Millat Engineering Works";

  const previewItems =
    doc.items && doc.items.length > 0
      ? doc.items.slice(0, 2).map((it, idx) => ({
          code: it.itemCode || `SN-00${idx + 1}`,
          name: it.description || "Industrial Assembly",
          qty: `${it.quantity}`,
          amount:
            it.total >= 1000
              ? `${Math.round(it.total / 1000)}k`
              : `${it.total}`,
        }))
      : [
          {
            code: "MTR-5HP",
            name: "5HP Induction Motor",
            qty: "2",
            amount: "100k",
          },
          {
            code: "VLV-SOL",
            name: "Solenoid Valve 2-In",
            qty: "4",
            amount: "57k",
          },
        ];

  const totalQty =
    doc.items?.reduce((s, i) => s + (Number(i.quantity) || 0), 0) || 6;
  const formattedTotal = formatCurrency(doc.grandTotal || 185260, doc.currency);

  return (
    <div
      className="relative w-full max-w-[590px] mx-auto py-4 px-2"
      aria-label="Synchronized Quotation, Tax Invoice, and Delivery Challan product preview"
    >
      {/* Subtle Organic Mint Backdrop Shape */}
      <div className="absolute inset-x-6 inset-y-6 rounded-[32px] bg-[#EAF8F3] border border-[#D3EFE5]/80 -z-10" />

      {/* Top Shared Source Hub Pill */}
      <div className="relative z-20 flex justify-center mb-2">
        <div className="inline-flex items-center gap-2.5 px-4 py-2 rounded-full bg-[#073B3A] text-white shadow-md text-xs">
          <span className="w-5 h-5 rounded-full bg-[#109E78] flex items-center justify-center">
            <Link2 className="w-3 h-3 text-white" />
          </span>
          <span className="font-medium text-teal-100">Shared Master Set:</span>
          <span className="font-mono font-bold text-white">
            #{doc.serialNumber}
          </span>
        </div>
      </div>

      {/* SVG Connection Curves Communicating 1-to-3 Data Synchronization */}
      <div className="relative h-11 w-full max-w-[460px] mx-auto -mb-2 z-10 pointer-events-none">
        <svg
          viewBox="0 0 460 52"
          fill="none"
          className="w-full h-full overflow-visible"
          aria-hidden="true"
        >
          {/* Left branch -> Commercial Quotation */}
          <path
            d="M230 2 C 230 24, 82 14, 82 46"
            stroke="#109E78"
            strokeWidth="1.75"
            strokeDasharray="4 3"
          />
          <circle cx="82" cy="46" r="3.5" fill="#109E78" />

          {/* Center branch -> Tax Invoice */}
          <path d="M230 2 L 230 44" stroke="#073B3A" strokeWidth="2" />
          <circle cx="230" cy="44" r="4" fill="#073B3A" />

          {/* Right branch -> Delivery Challan */}
          <path
            d="M230 2 C 230 24, 378 14, 378 46"
            stroke="#109E78"
            strokeWidth="1.75"
            strokeDasharray="4 3"
          />
          <circle cx="378" cy="46" r="3.5" fill="#109E78" />
        </svg>
      </div>

      {/* Three Realistic Overlapping A4 Document Previews */}
      <div className="relative min-h-[305px] sm:min-h-[325px] flex items-center justify-center pt-2 pb-6">
        {/* 1. Back-Left A4 Sheet: Commercial Quotation */}
        <div className="w-[205px] sm:w-[225px] sm:absolute sm:left-0 sm:top-6 sm:-rotate-[3.5deg] z-10 hidden sm:block">
          <MiniA4DocumentCard
            title="Commercial Quotation"
            docNo={doc.quotationNo}
            date={doc.issueDate}
            companyName={companyName}
            companyInitial={companyInitial}
            clientName={clientName}
            accentBg="#0D6E66"
            accentSoft="#EAF8F3"
            icon={<FileText className="w-2.5 h-2.5" />}
            items={previewItems}
            footerLabel="Quoted Total"
            footerValue={formattedTotal}
            onClick={() => onOpenPreviewMode("quotation")}
          />
        </div>

        {/* 2. Center-Elevated Focal A4 Sheet: Tax Invoice */}
        <div className="w-full max-w-[265px] sm:w-[252px] relative z-30">
          <MiniA4DocumentCard
            title="Tax Invoice"
            docNo={doc.invoiceNo}
            date={doc.issueDate}
            companyName={companyName}
            companyInitial={companyInitial}
            clientName={clientName}
            accentBg="#073B3A"
            accentSoft="#E6F4F1"
            icon={<Receipt className="w-2.5 h-2.5" />}
            crossRef={`Ref: ${doc.quotationNo}`}
            items={previewItems}
            footerLabel="Grand Total (Incl. GST)"
            footerValue={formattedTotal}
            className="ring-1 ring-[#0D6E66]/15"
            onClick={() => onOpenPreviewMode("invoice")}
          />
        </div>

        {/* 3. Front-Right A4 Sheet: Delivery Challan (DC) */}
        <div className="w-[205px] sm:w-[225px] sm:absolute sm:right-0 sm:top-7 sm:rotate-[3.5deg] z-20 hidden sm:block">
          <MiniA4DocumentCard
            title="Delivery Challan"
            docNo={doc.dcNo}
            date={doc.issueDate}
            companyName={companyName}
            companyInitial={companyInitial}
            clientName={clientName}
            accentBg="#108565"
            accentSoft="#EAF8F3"
            icon={<Truck className="w-2.5 h-2.5" />}
            crossRef={`Ref: ${doc.invoiceNo}`}
            isChallans={true}
            items={previewItems}
            footerLabel="Qty Dispatched"
            footerValue={`${totalQty} Units`}
            onClick={() => onOpenPreviewMode("dc")}
          />
        </div>

        {/* Mobile Compact Pill Stack for Quotation & DC on extra-narrow viewports */}
        <div className="sm:hidden mt-3 flex gap-2 justify-center w-full">
          <button
            type="button"
            onClick={() => onOpenPreviewMode("quotation")}
            className="px-3 py-1.5 rounded-lg bg-white border border-[#DCE4EC] text-[11px] font-semibold text-[#073B3A]"
          >
            {doc.quotationNo}
          </button>
          <button
            type="button"
            onClick={() => onOpenPreviewMode("dc")}
            className="px-3 py-1.5 rounded-lg bg-white border border-[#DCE4EC] text-[11px] font-semibold text-[#073B3A]"
          >
            {doc.dcNo}
          </button>
        </div>
      </div>

      {/* Bottom Synced Status Pill */}
      <div className="relative z-30 -mt-3 flex justify-center">
        <button
          type="button"
          onClick={() => onOpenPreviewMode("set")}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-[#C5EBE0] shadow-md text-xs font-semibold text-[#073B3A] hover:bg-[#EAF8F3] transition"
        >
          <span className="w-5 h-5 rounded-full bg-[#109E78] text-white flex items-center justify-center">
            <Check className="w-3 h-3 stroke-[3]" />
          </span>
          <span>
            {doc.quotationNo} • {doc.invoiceNo} • {doc.dcNo} — Synchronized
          </span>
        </button>
      </div>
    </div>
  );
};
