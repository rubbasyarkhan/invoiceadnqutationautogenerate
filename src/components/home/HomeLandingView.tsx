"use client";

import React from "react";
import { InvoiceDocument, PreviewMode } from "@/types";
import { HeroDocumentsIllustration } from "./HeroDocumentsIllustration";
import { WorkspaceSection } from "../layout/AppSidebar";
import { formatCurrency } from "@/lib/math-engine";
import {
  ArrowRight,
  FileText,
  Receipt,
  Truck,
  Link2,
  Sparkles,
  Download,
  MousePointerClick,
  UploadCloud,
  LayoutGrid,
  History,
  FilePlus2,
} from "lucide-react";

interface HomeLandingViewProps {
  document: InvoiceDocument;
  savedDocs: InvoiceDocument[];
  onStartCreateSet: (mode?: PreviewMode) => void;
  onNavigate: (section: WorkspaceSection) => void;
  onOpenTemplateImporter: () => void;
  onLoadSavedDocument: (doc: InvoiceDocument, mode?: PreviewMode) => void;
}

export const HomeLandingView: React.FC<HomeLandingViewProps> = ({
  document: doc,
  savedDocs,
  onStartCreateSet,
  onNavigate,
  onOpenTemplateImporter,
  onLoadSavedDocument,
}) => {
  return (
    <div className="flex-1 overflow-y-auto">
      <div className="max-w-6xl mx-auto px-5 sm:px-8 py-8 sm:py-12 space-y-12">
        {/* 1. Hero Section */}
        <section className="rounded-3xl bg-white border border-[#E4E9EE] shadow-[0_4px_24px_-6px_rgba(15,23,42,0.04)] p-6 sm:p-10 lg:p-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
            {/* Left Copy & CTA */}
            <div className="lg:col-span-6 space-y-6">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#0D6E66]">
                Unified Commercial Document Suite
              </p>

              <h1 className="font-outfit text-3xl sm:text-4xl xl:text-[42px] font-bold text-slate-900 tracking-tight leading-[1.15]">
                All Your Business Documents. One Smart Workspace.
              </h1>

              <p className="text-base text-[#5B6777] leading-relaxed max-w-xl">
                Create Quotations, Tax Invoices and Delivery Challans together.
                Enter your information once and generate all three documents
                with synchronized data.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  id="hero-create-set-btn"
                  onClick={() => onStartCreateSet("set")}
                  className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-xl bg-[#0D6E66] hover:bg-[#095952] text-white font-semibold text-sm shadow-sm transition active:scale-[0.99]"
                >
                  <FilePlus2 className="w-4 h-4" />
                  <span>Create New Set</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  id="hero-import-docx-btn"
                  onClick={onOpenTemplateImporter}
                  className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl bg-[#F4F7F8] hover:bg-[#EAF0F2] border border-[#E4E9EE] text-slate-800 font-semibold text-sm transition"
                >
                  <UploadCloud className="w-4 h-4 text-[#0D6E66]" />
                  <span>Import .docx</span>
                </button>
              </div>

              {/* Minimal Quick Action Links */}
              <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-[#5B6777]">
                <button
                  type="button"
                  id="hero-templates-btn"
                  onClick={() => onNavigate("templates")}
                  className="inline-flex items-center gap-1.5 hover:text-[#0D6E66] transition"
                >
                  <LayoutGrid className="w-3.5 h-3.5 text-[#109E78]" />
                  <span>4 Pre-Built Templates</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate("saved")}
                  className="inline-flex items-center gap-1.5 hover:text-[#0D6E66] transition"
                >
                  <History className="w-3.5 h-3.5 text-[#109E78]" />
                  <span>
                    Saved Sets{savedDocs.length > 0 ? ` (${savedDocs.length})` : ""}
                  </span>
                </button>
                <span className="inline-flex items-center gap-1.5">
                  <Link2 className="w-3.5 h-3.5 text-[#109E78]" />
                  <span>Aligned Serial Numbers</span>
                </span>
              </div>
            </div>

            {/* Right Interactive Product Illustration */}
            <div className="lg:col-span-6">
              <HeroDocumentsIllustration
                document={doc}
                onOpenPreviewMode={(mode) => onStartCreateSet(mode)}
              />
            </div>
          </div>
        </section>

        {/* 2. Three Documents Overview */}
        <section className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <h2 className="font-outfit text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                Three Aligned Documents from a Single Entry
              </h2>
              <p className="text-sm text-[#5B6777] mt-1">
                Every customer, line item, part code and serial number stays
                consistent across your entire workflow.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onStartCreateSet("set")}
              className="text-xs font-semibold text-[#0D6E66] hover:text-[#073B3A] inline-flex items-center gap-1"
            >
              <span>Open 3-in-1 Workspace</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {/* Card 1: Commercial Quotation */}
            <div className="rounded-2xl bg-white border border-[#E4E9EE] p-6 flex flex-col justify-between hover:border-[#C5EBE0] transition">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 rounded-xl bg-[#EAF8F3] text-[#0D6E66] flex items-center justify-center">
                    <FileText className="w-5 h-5" />
                  </div>
                  <span className="font-mono text-xs font-semibold text-[#0D6E66] bg-[#EAF8F3] px-2.5 py-1 rounded-lg">
                    QT-Series
                  </span>
                </div>
                <h3 className="font-outfit text-lg font-bold text-slate-900">
                  Commercial Quotation
                </h3>
                <p className="text-sm text-[#5B6777] leading-relaxed">
                  Present clear itemized proposals with technical
                  specifications, line discounts, validity dates and commercial
                  terms.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onStartCreateSet("quotation")}
                className="mt-5 pt-3 border-t border-slate-100 text-xs font-semibold text-[#0D6E66] hover:text-[#073B3A] inline-flex items-center gap-1.5"
              >
                <span>Open Quotation View</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Card 2: Tax Invoice */}
            <div className="rounded-2xl bg-white border border-[#E4E9EE] p-6 flex flex-col justify-between hover:border-[#C5EBE0] transition">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 rounded-xl bg-[#EAF8F3] text-[#073B3A] flex items-center justify-center">
                    <Receipt className="w-5 h-5" />
                  </div>
                  <span className="font-mono text-xs font-semibold text-[#073B3A] bg-[#EAF8F3] px-2.5 py-1 rounded-lg">
                    INV-Series
                  </span>
                </div>
                <h3 className="font-outfit text-lg font-bold text-slate-900">
                  Tax Invoice
                </h3>
                <p className="text-sm text-[#5B6777] leading-relaxed">
                  Issue aligned tax or commercial invoices with automatic GST
                  calculations, amount-in-words, quotation references and bank
                  remittance details.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onStartCreateSet("invoice")}
                className="mt-5 pt-3 border-t border-slate-100 text-xs font-semibold text-[#0D6E66] hover:text-[#073B3A] inline-flex items-center gap-1.5"
              >
                <span>Open Invoice View</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Card 3: Delivery Challan */}
            <div className="rounded-2xl bg-white border border-[#E4E9EE] p-6 flex flex-col justify-between hover:border-[#C5EBE0] transition">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 rounded-xl bg-[#EAF8F3] text-[#109E78] flex items-center justify-center">
                    <Truck className="w-5 h-5" />
                  </div>
                  <span className="font-mono text-xs font-semibold text-[#0D6E66] bg-[#EAF8F3] px-2.5 py-1 rounded-lg">
                    DC-Series
                  </span>
                </div>
                <h3 className="font-outfit text-lg font-bold text-slate-900">
                  Delivery Challan (DC)
                </h3>
                <p className="text-sm text-[#5B6777] leading-relaxed">
                  Dispatch goods with a price-free challan listing matching item
                  serials, quantities delivered, vehicle details and consignee
                  sign-off blocks.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onStartCreateSet("dc")}
                className="mt-5 pt-3 border-t border-slate-100 text-xs font-semibold text-[#0D6E66] hover:text-[#073B3A] inline-flex items-center gap-1.5"
              >
                <span>Open Delivery Challan View</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </section>

        {/* 3. Key Workspace Highlights */}
        <section className="rounded-2xl bg-white border border-[#E4E9EE] p-6 sm:p-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="space-y-2">
              <div className="w-9 h-9 rounded-lg bg-[#EAF8F3] text-[#0D6E66] flex items-center justify-center">
                <Link2 className="w-4 h-4" />
              </div>
              <h3 className="font-semibold text-sm text-slate-900">
                Synchronized Serials
              </h3>
              <p className="text-xs text-[#5B6777] leading-relaxed">
                One master serial automatically aligns QT, INV and DC document
                numbers and line-item serial codes.
              </p>
            </div>

            <div className="space-y-2">
              <div className="w-9 h-9 rounded-lg bg-[#EAF8F3] text-[#0D6E66] flex items-center justify-center">
                <Sparkles className="w-4 h-4" />
              </div>
              <h3 className="font-semibold text-sm text-slate-900">
                Voice & AI Assistant
              </h3>
              <p className="text-xs text-[#5B6777] leading-relaxed">
                Speak or type plain instructions to populate items, update
                prices, add GST or assign dispatch vehicles.
              </p>
            </div>

            <div className="space-y-2">
              <div className="w-9 h-9 rounded-lg bg-[#EAF8F3] text-[#0D6E66] flex items-center justify-center">
                <MousePointerClick className="w-4 h-4" />
              </div>
              <h3 className="font-semibold text-sm text-slate-900">
                Direct Paper Editing
              </h3>
              <p className="text-xs text-[#5B6777] leading-relaxed">
                Click any field directly on the live A4 preview to edit in place
                with instant totals recalculation.
              </p>
            </div>

            <div className="space-y-2">
              <div className="w-9 h-9 rounded-lg bg-[#EAF8F3] text-[#0D6E66] flex items-center justify-center">
                <Download className="w-4 h-4" />
              </div>
              <h3 className="font-semibold text-sm text-slate-900">
                One-Click 3-Page PDF
              </h3>
              <p className="text-xs text-[#5B6777] leading-relaxed">
                Download the complete 3-document A4 PDF in one go, export single
                documents or share via WhatsApp.
              </p>
            </div>
          </div>
        </section>

        {/* 4. Recent Saved Sets (Shown cleanly if user has saved sets) */}
        {savedDocs.length > 0 && (
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-outfit text-lg font-bold text-slate-900">
                Recent Document Sets
              </h2>
              <button
                type="button"
                onClick={() => onNavigate("saved")}
                className="text-xs font-semibold text-[#0D6E66] hover:underline"
              >
                View All ({savedDocs.length})
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {savedDocs.slice(0, 4).map((sDoc) => (
                <div
                  key={sDoc.id}
                  onClick={() => onLoadSavedDocument(sDoc, "set")}
                  className="rounded-2xl bg-white border border-[#E4E9EE] hover:border-[#0D6E66]/40 p-4 flex items-center justify-between gap-4 cursor-pointer transition"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded-md bg-[#EAF8F3] text-[#073B3A] font-mono font-bold text-[11px]">
                        #{sDoc.serialNumber}
                      </span>
                      <span className="text-xs text-slate-400">
                        {sDoc.issueDate}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-slate-900 truncate">
                      {sDoc.client.companyName || sDoc.client.name}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono font-bold text-sm text-slate-900">
                      {formatCurrency(sDoc.grandTotal, sDoc.currency)}
                    </p>
                    <p className="text-[11px] text-[#0D6E66] font-semibold">
                      Open Set →
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
