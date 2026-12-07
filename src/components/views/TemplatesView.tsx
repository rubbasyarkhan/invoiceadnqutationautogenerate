"use client";

import React from "react";
import { TemplateTheme } from "@/types";
import {
  Check,
  UploadCloud,
  ArrowRight,
  SlidersHorizontal,
  Palette,
} from "lucide-react";

interface TemplatesViewProps {
  templates: TemplateTheme[];
  activeTemplate: TemplateTheme;
  onSelectTemplate: (templateId: string) => void;
  onUpdateTheme: (theme: TemplateTheme) => void;
  onOpenTemplateImporter: () => void;
  onOpenEditor: () => void;
}

const THEME_COLORS = [
  { name: "Deep Teal", hex: "#0f766e" },
  { name: "Corporate Slate", hex: "#1e293b" },
  { name: "Commercial Emerald", hex: "#059669" },
  { name: "Industrial Sky", hex: "#0369a1" },
  { name: "Executive Blue", hex: "#1d4ed8" },
  { name: "Warm Amber", hex: "#d97706" },
];

export const TemplatesView: React.FC<TemplatesViewProps> = ({
  templates,
  activeTemplate,
  onSelectTemplate,
  onUpdateTheme,
  onOpenTemplateImporter,
  onOpenEditor,
}) => {
  return (
    <div className="flex-1 overflow-y-auto">
      <div className="max-w-5xl mx-auto px-5 sm:px-8 py-8 space-y-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-outfit text-2xl font-bold text-slate-900 tracking-tight">
              Document Templates
            </h1>
            <p className="text-sm text-[#5B6777] mt-0.5">
              Choose a pre-built layout or import your company&apos;s Word
              (.docx) template. Each template formats Quotation, Tax Invoice and
              Delivery Challan automatically.
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onOpenTemplateImporter}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 border border-[#E4E9EE] text-slate-800 font-semibold text-xs transition"
            >
              <UploadCloud className="w-4 h-4 text-[#0D6E66]" />
              <span>Import .docx</span>
            </button>

            <button
              type="button"
              onClick={onOpenEditor}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0D6E66] hover:bg-[#095952] text-white font-semibold text-xs shadow-sm transition"
            >
              <span>Open in Editor</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Templates Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {templates.map((tpl) => {
            const isSelected = tpl.id === activeTemplate.id;
            return (
              <div
                key={tpl.id}
                onClick={() => onSelectTemplate(tpl.id)}
                className={`rounded-2xl bg-white p-6 border transition cursor-pointer flex flex-col justify-between gap-5 ${
                  isSelected
                    ? "border-[#0D6E66] ring-2 ring-[#0D6E66]/15"
                    : "border-[#E4E9EE] hover:border-[#C5EBE0]"
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span
                        className="w-4 h-10 rounded-full shrink-0"
                        style={{ backgroundColor: tpl.primaryColor }}
                      />
                      <div>
                        <h2 className="font-outfit text-base font-bold text-slate-900">
                          {tpl.name}
                        </h2>
                        <span className="text-[11px] font-medium text-slate-400 capitalize">
                          {tpl.isCustomImported
                            ? "Custom Imported .docx Layout"
                            : `${tpl.fontFamily} Typography • 3-in-1 A4 Set`}
                        </span>
                      </div>
                    </div>

                    {isSelected && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#EAF8F3] text-[#0D6E66] text-[11px] font-semibold shrink-0">
                        <Check className="w-3.5 h-3.5" />
                        <span>Active</span>
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-[#5B6777] leading-relaxed">
                    {tpl.description ||
                      "Synchronized layout for Commercial Quotation, Tax Invoice and Delivery Challan."}
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                  <span className="text-slate-400 font-medium">
                    Supports QT • INV • DC
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectTemplate(tpl.id);
                      onOpenEditor();
                    }}
                    className="font-semibold text-[#0D6E66] hover:text-[#073B3A] inline-flex items-center gap-1"
                  >
                    <span>Use Template</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Active Template Customization Panel */}
        <div className="rounded-2xl bg-white border border-[#E4E9EE] p-6 space-y-6">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-[#0D6E66]" />
            <h2 className="font-outfit text-base font-bold text-slate-900">
              Customize Active Template ({activeTemplate.name})
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Accent Color */}
            <div className="space-y-2.5">
              <label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                <Palette className="w-3.5 h-3.5 text-[#0D6E66]" />
                <span>Document Accent Colour</span>
              </label>
              <div className="flex flex-wrap gap-2.5">
                {THEME_COLORS.map((c) => (
                  <button
                    key={c.hex}
                    type="button"
                    onClick={() =>
                      onUpdateTheme({ ...activeTemplate, primaryColor: c.hex })
                    }
                    className="w-8 h-8 rounded-full flex items-center justify-center transition hover:scale-105 shadow-sm"
                    style={{ backgroundColor: c.hex }}
                    title={c.name}
                  >
                    {activeTemplate.primaryColor === c.hex && (
                      <Check className="w-4 h-4 text-white" />
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* Column & Section Toggles */}
            <div className="space-y-2.5">
              <span className="text-xs font-semibold text-slate-700 block">
                Visible Columns & Sections
              </span>
              <div className="grid grid-cols-2 gap-2 text-xs">
                {[
                  { key: "showItemCode", label: "Serial / Part Code" },
                  { key: "showSpecifications", label: "Technical Specs" },
                  { key: "showLineDiscount", label: "Line Discount %" },
                  { key: "showBankDetails", label: "Bank Details" },
                  { key: "showSignatureStamp", label: "Sign & Stamp" },
                  { key: "showTerms", label: "Terms & Conditions" },
                ].map((opt) => (
                  <label
                    key={opt.key}
                    className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[#F4F7F8] border border-[#E4E9EE] cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={Boolean((activeTemplate as any)[opt.key])}
                      onChange={(e) =>
                        onUpdateTheme({
                          ...activeTemplate,
                          [opt.key]: e.target.checked,
                        })
                      }
                      className="rounded accent-[#0D6E66]"
                    />
                    <span className="font-medium text-slate-700">
                      {opt.label}
                    </span>
                  </label>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
