"use client";

import React from "react";
import { PreviewMode } from "@/types";
import {
  Sparkles,
  FileText,
  Receipt,
  Truck,
  Check,
  Mic,
  ArrowUpRight,
} from "lucide-react";

interface HeroDocumentsIllustrationProps {
  onOpenPreviewMode: (mode: PreviewMode) => void;
  onStartWithAI?: () => void;
}

const PREVIEW_DOCS: {
  mode: PreviewMode;
  title: string;
  subtitle: string;
  serial: string;
  accentColor: string;
  softBg: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    mode: "quotation",
    title: "Quotation",
    subtitle: "Price estimate for your customer",
    serial: "QT-0001",
    accentColor: "#0D6E66",
    softBg: "#EAF8F3",
    icon: FileText,
  },
  {
    mode: "invoice",
    title: "Tax Invoice",
    subtitle: "Final bill with totals & tax",
    serial: "INV-0001",
    accentColor: "#073B3A",
    softBg: "#E6F4F1",
    icon: Receipt,
  },
  {
    mode: "dc",
    title: "Delivery Challan",
    subtitle: "Delivery slip without prices",
    serial: "DC-0001",
    accentColor: "#109E78",
    softBg: "#EAF8F3",
    icon: Truck,
  },
];

/**
 * Clean, minimal, brand-neutral SaaS product illustration
 * Communicates: 1 Simple Input -> 3 Matching Business Documents
 */
export const HeroDocumentsIllustration: React.FC<
  HeroDocumentsIllustrationProps
> = ({ onOpenPreviewMode, onStartWithAI }) => {
  return (
    <div
      className="relative w-full max-w-[500px] mx-auto"
      aria-label="One input generates Quotation, Tax Invoice, and Delivery Challan automatically"
    >
      {/* Calm Soft-Mint Studio Frame */}
      <div className="rounded-3xl bg-[#F2FAF7] border border-[#D5EDE4] p-5 sm:p-6 space-y-4">
        {/* Step 1: Single AI / Voice Input Card */}
        <button
          type="button"
          onClick={() =>
            onStartWithAI ? onStartWithAI() : onOpenPreviewMode("set")
          }
          className="w-full text-left rounded-2xl bg-white border border-[#DCE8E3] shadow-[0_6px_20px_-8px_rgba(7,59,58,0.12)] p-4 transition hover:border-[#0D6E66] group"
        >
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-lg bg-[#0D6E66] text-white flex items-center justify-center shrink-0">
                <Sparkles className="w-3.5 h-3.5" />
              </span>
              <span className="text-xs font-bold text-slate-900">
                1. Type or Speak Once
              </span>
            </div>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-[#EAF8F3] text-[#0D6E66] text-[10.5px] font-semibold whitespace-nowrap">
              <Mic className="w-3 h-3" />
              <span>AI + Voice</span>
            </span>
          </div>

          <div className="px-3 py-2 rounded-xl bg-[#F7FAF9] border border-slate-100 text-xs text-slate-600 flex items-center justify-between gap-2">
            <span className="truncate">
              &ldquo;5 Office Desks at 24,000 each + 18% tax&rdquo;
            </span>
            <span className="text-[11px] font-semibold text-[#0D6E66] shrink-0 whitespace-nowrap group-hover:translate-x-0.5 transition-transform">
              Try →
            </span>
          </div>
        </button>

        {/* Minimal Visual Connector */}
        <div
          className="flex flex-col items-center justify-center -my-1"
          aria-hidden="true"
        >
          <div className="w-px h-3.5 bg-[#109E78]/45" />
          <span className="px-3 py-0.5 rounded-full bg-white border border-[#CDE8DF] text-[10.5px] font-semibold text-[#0D6E66] shadow-2xs whitespace-nowrap">
            2. All 3 Documents Ready Together
          </span>
          <div className="w-px h-3.5 bg-[#109E78]/45" />
        </div>

        {/* Step 2: Three Clean, Aligned, Brand-Neutral Document Previews */}
        <div className="space-y-2.5">
          {PREVIEW_DOCS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.mode}
                type="button"
                onClick={() => onOpenPreviewMode(item.mode)}
                className="w-full text-left rounded-2xl bg-white border border-[#E2ECE8] hover:border-[#0D6E66] shadow-[0_4px_14px_-6px_rgba(15,23,42,0.08)] px-4 py-3.5 flex items-center justify-between gap-3 transition hover:-translate-y-0.5 group"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: item.softBg,
                      color: item.accentColor,
                    }}
                  >
                    <Icon className="w-5 h-5" />
                  </div>

                  <div className="min-w-0">
                    <span className="block font-outfit font-bold text-sm text-slate-900 whitespace-nowrap">
                      {item.title}
                    </span>
                    <p className="text-xs text-[#5B6777] truncate mt-0.5">
                      {item.subtitle}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EAF8F3] text-[#0D6E66] font-mono text-[11px] font-semibold whitespace-nowrap">
                    <Check className="w-3 h-3 stroke-[2.5] shrink-0" />
                    <span>{item.serial}</span>
                  </span>
                  <ArrowUpRight className="w-4 h-4 text-slate-300 group-hover:text-[#0D6E66] transition-colors shrink-0" />
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
