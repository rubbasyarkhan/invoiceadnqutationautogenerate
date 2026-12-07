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
  Mic,
  Download,
  UploadCloud,
  LayoutGrid,
  Sparkles,
  ArrowUpRight,
} from "lucide-react";

export type EditorFocusTarget = "ai" | "customer" | "items" | "preview";

interface HomeLandingViewProps {
  savedDocs: InvoiceDocument[];
  onStartCreateSet: (mode?: PreviewMode, focusTarget?: EditorFocusTarget) => void;
  onNavigate: (section: WorkspaceSection) => void;
  onOpenTemplateImporter: () => void;
  onLoadSavedDocument: (doc: InvoiceDocument, mode?: PreviewMode) => void;
}

export const HomeLandingView: React.FC<HomeLandingViewProps> = ({
  savedDocs,
  onStartCreateSet,
  onNavigate,
  onOpenTemplateImporter,
  onLoadSavedDocument,
}) => {
  return (
    <div className="flex-1 overflow-y-auto">
      <div className="max-w-6xl mx-auto px-5 sm:px-8 py-8 sm:py-11 space-y-10">
        {/* 1. Hero Section — Clear Purpose & Brand-Neutral Product Diagram */}
        <section className="rounded-3xl bg-white border border-[#E4E9EE] shadow-[0_4px_24px_-6px_rgba(15,23,42,0.04)] p-6 sm:p-10 lg:p-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            {/* Left Copy & Primary Actions */}
            <div className="lg:col-span-6 space-y-5">
              <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#0D6E66]">
                3 Business Documents • One Simple Step
              </p>

              <h1 className="font-outfit text-3xl sm:text-4xl xl:text-[40px] font-bold text-slate-900 tracking-tight leading-[1.16]">
                All Your Business Documents. One Smart Workspace.
              </h1>

              <p className="text-base text-[#5B6777] leading-relaxed max-w-xl">
                Stop typing the same order three times. Just speak or type your
                items once — DocSet prepares your{" "}
                <strong className="font-semibold text-slate-800">
                  Quotation
                </strong>
                ,{" "}
                <strong className="font-semibold text-slate-800">
                  Tax Invoice
                </strong>{" "}
                and{" "}
                <strong className="font-semibold text-slate-800">
                  Delivery Challan
                </strong>{" "}
                together with synchronized details and separate reference
                sequences.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  id="hero-create-set-btn"
                  onClick={() => onStartCreateSet("set", "ai")}
                  className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-xl bg-[#0D6E66] hover:bg-[#095952] text-white font-semibold text-sm shadow-sm transition active:scale-[0.99]"
                >
                  <Sparkles className="w-4 h-4" />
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
                  <span>Upload Word (.docx)</span>
                </button>
              </div>

              <p className="text-xs text-slate-400 pt-1">
                Free to start • Works with AI &amp; Voice • Instant A4 PDF
                download
              </p>
            </div>

            {/* Right Simplified, Brand-Neutral Product Illustration */}
            <div className="lg:col-span-6">
              <HeroDocumentsIllustration
                onOpenPreviewMode={(mode) => onStartCreateSet(mode)}
                onStartWithAI={() => onStartCreateSet("set", "ai")}
              />
            </div>
          </div>
        </section>

        {/* 2. What Gets Created Together (Simple, Easy-to-Understand Document Cards) */}
        <section className="space-y-4">
          <div>
            <h2 className="font-outfit text-xl font-bold text-slate-900 tracking-tight">
              Enter Once, Get All Three Documents
            </h2>
            <p className="text-sm text-[#5B6777] mt-0.5">
              Click any document below to open and preview it in the workspace.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <button
              type="button"
              onClick={() => onStartCreateSet("quotation")}
              className="text-left rounded-2xl bg-white border border-[#E4E9EE] hover:border-[#0D6E66] p-6 flex flex-col justify-between transition hover:shadow-sm group"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 rounded-xl bg-[#EAF8F3] text-[#0D6E66] flex items-center justify-center">
                    <FileText className="w-5 h-5" />
                  </div>
                  <span className="font-mono text-xs font-semibold text-[#0D6E66] bg-[#EAF8F3] px-2.5 py-1 rounded-lg">
                    QT-0001
                  </span>
                </div>
                <h3 className="font-outfit text-lg font-bold text-slate-900">
                  1. Quotation
                </h3>
                <p className="text-sm text-[#5B6777] leading-relaxed">
                  Share clear prices, item details and validity dates with your
                  customer before confirming the order.
                </p>
              </div>
              <span className="mt-5 pt-3 border-t border-slate-100 text-xs font-semibold text-[#0D6E66] inline-flex items-center gap-1.5 group-hover:gap-2 transition-all">
                <span>Create Quotation</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </button>

            <button
              type="button"
              onClick={() => onStartCreateSet("invoice")}
              className="text-left rounded-2xl bg-white border border-[#E4E9EE] hover:border-[#0D6E66] p-6 flex flex-col justify-between transition hover:shadow-sm group"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 rounded-xl bg-[#EAF8F3] text-[#073B3A] flex items-center justify-center">
                    <Receipt className="w-5 h-5" />
                  </div>
                  <span className="font-mono text-xs font-semibold text-[#073B3A] bg-[#EAF8F3] px-2.5 py-1 rounded-lg">
                    INV-0001
                  </span>
                </div>
                <h3 className="font-outfit text-lg font-bold text-slate-900">
                  2. Tax Invoice
                </h3>
                <p className="text-sm text-[#5B6777] leading-relaxed">
                  Bill your customer accurately with automatic totals, tax
                  calculation, amount in words and bank details.
                </p>
              </div>
              <span className="mt-5 pt-3 border-t border-slate-100 text-xs font-semibold text-[#0D6E66] inline-flex items-center gap-1.5 group-hover:gap-2 transition-all">
                <span>Create Invoice</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </button>

            <button
              type="button"
              onClick={() => onStartCreateSet("dc")}
              className="text-left rounded-2xl bg-white border border-[#E4E9EE] hover:border-[#0D6E66] p-6 flex flex-col justify-between transition hover:shadow-sm group"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 rounded-xl bg-[#EAF8F3] text-[#109E78] flex items-center justify-center">
                    <Truck className="w-5 h-5" />
                  </div>
                  <span className="font-mono text-xs font-semibold text-[#0D6E66] bg-[#EAF8F3] px-2.5 py-1 rounded-lg">
                    DC-0001
                  </span>
                </div>
                <h3 className="font-outfit text-lg font-bold text-slate-900">
                  3. Delivery Challan
                </h3>
                <p className="text-sm text-[#5B6777] leading-relaxed">
                  Print a clean delivery slip showing item quantities and
                  signature spaces — without displaying prices.
                </p>
              </div>
              <span className="mt-5 pt-3 border-t border-slate-100 text-xs font-semibold text-[#0D6E66] inline-flex items-center gap-1.5 group-hover:gap-2 transition-all">
                <span>Create Delivery Challan</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </button>
          </div>
        </section>

        {/* 3. Clickable Feature Cards — Navigate Directly to Each Feature */}
        <section className="space-y-4">
          <div>
            <h2 className="font-outfit text-xl font-bold text-slate-900 tracking-tight">
              Explore Features
            </h2>
            <p className="text-sm text-[#5B6777] mt-0.5">
              Select a feature to jump straight to it.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Feature 1: Voice & AI Assistance -> Opens Editor & focuses AI prompt */}
            <button
              type="button"
              id="feature-card-voice-ai"
              onClick={() => onStartCreateSet("set", "ai")}
              className="text-left rounded-2xl bg-white border border-[#E4E9EE] hover:border-[#0D6E66] p-5 flex flex-col justify-between gap-4 transition hover:-translate-y-0.5 hover:shadow-sm group"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="w-9 h-9 rounded-xl bg-[#EAF8F3] text-[#0D6E66] flex items-center justify-center">
                    <Mic className="w-4 h-4" />
                  </div>
                  <ArrowUpRight className="w-4 h-4 text-slate-300 group-hover:text-[#0D6E66] transition-colors" />
                </div>
                <h3 className="font-semibold text-sm text-slate-900">
                  Voice &amp; AI Assistance
                </h3>
                <p className="text-xs text-[#5B6777] leading-relaxed">
                  Speak or type what you are selling in plain words and let AI
                  fill in the items and prices.
                </p>
              </div>
              <span className="text-xs font-semibold text-[#0D6E66]">
                Try Voice &amp; AI →
              </span>
            </button>

            {/* Feature 2: Separate Reference Sequences -> Opens Customer & Reference Numbers section */}
            <button
              type="button"
              id="feature-card-serials"
              onClick={() => onStartCreateSet("set", "customer")}
              className="text-left rounded-2xl bg-white border border-[#E4E9EE] hover:border-[#0D6E66] p-5 flex flex-col justify-between gap-4 transition hover:-translate-y-0.5 hover:shadow-sm group"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="w-9 h-9 rounded-xl bg-[#EAF8F3] text-[#0D6E66] flex items-center justify-center">
                    <Link2 className="w-4 h-4" />
                  </div>
                  <ArrowUpRight className="w-4 h-4 text-slate-300 group-hover:text-[#0D6E66] transition-colors" />
                </div>
                <h3 className="font-semibold text-sm text-slate-900">
                  Separate Reference Numbers
                </h3>
                <p className="text-xs text-[#5B6777] leading-relaxed">
                  Independent QT-001, INV-001 and DC-001 sequences that
                  increment only when each document is created.
                </p>
              </div>
              <span className="text-xs font-semibold text-[#0D6E66]">
                Manage Ref Numbers →
              </span>
            </button>

            {/* Feature 3: 3 Linked Word Templates -> Navigates to Templates section */}
            <button
              type="button"
              id="feature-card-templates"
              onClick={() => onNavigate("templates")}
              className="text-left rounded-2xl bg-white border border-[#E4E9EE] hover:border-[#0D6E66] p-5 flex flex-col justify-between gap-4 transition hover:-translate-y-0.5 hover:shadow-sm group"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="w-9 h-9 rounded-xl bg-[#EAF8F3] text-[#0D6E66] flex items-center justify-center">
                    <LayoutGrid className="w-4 h-4" />
                  </div>
                  <ArrowUpRight className="w-4 h-4 text-slate-300 group-hover:text-[#0D6E66] transition-colors" />
                </div>
                <h3 className="font-semibold text-sm text-slate-900">
                  3 Linked Word Templates
                </h3>
                <p className="text-xs text-[#5B6777] leading-relaxed">
                  Upload separate Word (.docx) templates for Quotation, Invoice
                  and Delivery Challan per company.
                </p>
              </div>
              <span className="text-xs font-semibold text-[#0D6E66]">
                Upload Templates →
              </span>
            </button>

            {/* Feature 4: PDF Download & WhatsApp -> Opens Complete Set Preview */}
            <button
              type="button"
              id="feature-card-export"
              onClick={() => onStartCreateSet("set", "preview")}
              className="text-left rounded-2xl bg-white border border-[#E4E9EE] hover:border-[#0D6E66] p-5 flex flex-col justify-between gap-4 transition hover:-translate-y-0.5 hover:shadow-sm group"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="w-9 h-9 rounded-xl bg-[#EAF8F3] text-[#0D6E66] flex items-center justify-center">
                    <Download className="w-4 h-4" />
                  </div>
                  <ArrowUpRight className="w-4 h-4 text-slate-300 group-hover:text-[#0D6E66] transition-colors" />
                </div>
                <h3 className="font-semibold text-sm text-slate-900">
                  PDF &amp; WhatsApp Share
                </h3>
                <p className="text-xs text-[#5B6777] leading-relaxed">
                  Download all 3 pages in one PDF file, print on A4 paper or
                  send a summary on WhatsApp.
                </p>
              </div>
              <span className="text-xs font-semibold text-[#0D6E66]">
                Preview &amp; Export →
              </span>
            </button>
          </div>
        </section>

        {/* 4. Recent Saved Sets (Only shown if the user has saved sets) */}
        {savedDocs.length > 0 && (
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-outfit text-lg font-bold text-slate-900">
                Your Recent Sets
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
                <button
                  key={sDoc.id}
                  type="button"
                  onClick={() => onLoadSavedDocument(sDoc, "set")}
                  className="text-left rounded-2xl bg-white border border-[#E4E9EE] hover:border-[#0D6E66] p-4 flex items-center justify-between gap-4 transition"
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
                </button>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
