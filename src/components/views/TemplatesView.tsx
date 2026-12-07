"use client";

import React from "react";
import { CompanyProfile, DocumentType, TemplateTheme } from "@/types";
import { resolveTemplateForDocType } from "@/lib/template-resolver";
import { createInitialSampleQuotation } from "@/lib/math-engine";
import {
  Check,
  UploadCloud,
  ArrowRight,
  SlidersHorizontal,
  Palette,
  Building2,
  FileText,
  Receipt,
  Truck,
  Link2,
  Trash2,
} from "lucide-react";

interface TemplatesViewProps {
  templates: TemplateTheme[];
  companies: CompanyProfile[];
  activeCompany: CompanyProfile;
  activeTemplate: TemplateTheme;
  onSelectCompany: (companyId: string) => void;
  onSelectTemplate: (templateId: string, forDocType?: DocumentType) => void;
  onAssignCompanySlotTemplate: (
    companyId: string,
    slot: DocumentType,
    templateId: string
  ) => void;
  onDeleteTemplate?: (templateId: string) => Promise<void>;
  onUpdateTheme: (theme: TemplateTheme) => void;
  onOpenTemplateImporter: (
    docType?: DocumentType,
    companyId?: string
  ) => void;
  onStartFromTemplate: (
    template: TemplateTheme,
    docType?: DocumentType
  ) => void;
}

const THEME_COLORS = [
  { name: "Classic Black", hex: "#000000" },
  { name: "Deep Teal", hex: "#0f766e" },
  { name: "Corporate Slate", hex: "#1e293b" },
  { name: "Commercial Emerald", hex: "#059669" },
  { name: "Industrial Sky", hex: "#0369a1" },
  { name: "Executive Blue", hex: "#1d4ed8" },
  { name: "Warm Amber", hex: "#d97706" },
];

const LINKED_SLOTS: {
  type: DocumentType;
  title: string;
  createLabel: string;
  refExample: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    type: "quotation",
    title: "1. Quotation Template",
    createLabel: "Create Quotation",
    refExample: "QT-001",
    icon: FileText,
  },
  {
    type: "invoice",
    title: "2. Invoice Template",
    createLabel: "Create Invoice",
    refExample: "INV-001",
    icon: Receipt,
  },
  {
    type: "dc",
    title: "3. Delivery Challan (DC)",
    createLabel: "Create Challan",
    refExample: "DC-001",
    icon: Truck,
  },
];

export const TemplatesView: React.FC<TemplatesViewProps> = ({
  templates,
  companies,
  activeCompany,
  activeTemplate,
  onSelectCompany,
  onSelectTemplate,
  onAssignCompanySlotTemplate,
  onDeleteTemplate,
  onUpdateTheme,
  onOpenTemplateImporter,
  onStartFromTemplate,
}) => {
  const customTemplates = React.useMemo(
    () => templates.filter((t) => Boolean(t.isCustomImported)),
    [templates]
  );

  const hasCompanies = companies.length > 0 && activeCompany.id !== "comp_empty";

  const dummyDoc = React.useMemo(
    () => ({
      ...createInitialSampleQuotation(),
      company: activeCompany,
      templateId: activeTemplate.id,
      templateIds: activeCompany.linkedTemplates,
    }),
    [activeCompany, activeTemplate.id]
  );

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
              Upload your company&apos;s linked Word (.docx) templates — Quotation,
              Invoice and Delivery Challan — so all three generate together with
              their own preserved designs.
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              id="templates-upload-docx-btn"
              onClick={() =>
                onOpenTemplateImporter(
                  undefined,
                  hasCompanies ? activeCompany.id : undefined
                )
              }
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0D6E66] hover:bg-[#095952] text-white font-semibold text-xs shadow-sm transition"
            >
              <UploadCloud className="w-4 h-4" />
              <span>Upload .docx Template</span>
            </button>
          </div>
        </div>

        {/* FRESH EMPTY WORKSPACE STATE */}
        {customTemplates.length === 0 && !hasCompanies ? (
          <section className="rounded-3xl bg-white border border-[#DCE6EC] p-8 sm:p-10 text-center space-y-6 shadow-2xs">
            <div className="w-14 h-14 rounded-2xl bg-[#EAF8F3] text-[#0D6E66] flex items-center justify-center mx-auto">
              <UploadCloud className="w-7 h-7" />
            </div>

            <div className="max-w-lg mx-auto space-y-2">
              <h2 className="font-outfit text-xl font-bold text-slate-900">
                No Templates Uploaded Yet
              </h2>
              <p className="text-sm text-[#5B6777] leading-relaxed">
                Your workspace is completely clean. Upload your Word (.docx)
                templates below to set up your Quotation, Invoice and Delivery
                Challan set.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 max-w-2xl mx-auto pt-1">
              {LINKED_SLOTS.map((slot) => {
                const Icon = slot.icon;
                return (
                  <button
                    key={slot.type}
                    type="button"
                    id={`empty-upload-slot-${slot.type}`}
                    onClick={() => onOpenTemplateImporter(slot.type, undefined)}
                    className="p-4 rounded-2xl bg-[#F8FAFB] hover:bg-[#EAF8F3] border border-[#E4E9EE] hover:border-[#0D6E66] transition text-left space-y-2.5 group"
                  >
                    <div className="flex items-center justify-between">
                      <div className="w-9 h-9 rounded-xl bg-white border border-[#E4E9EE] text-[#0D6E66] flex items-center justify-center">
                        <Icon className="w-4 h-4" />
                      </div>
                      <span className="font-mono text-[10.5px] font-semibold text-slate-400">
                        {slot.refExample}
                      </span>
                    </div>
                    <div>
                      <p className="font-outfit font-bold text-sm text-slate-900">
                        {slot.title.replace(/^\d+\.\s*/, "")}
                      </p>
                      <p className="text-[11px] font-semibold text-[#0D6E66] mt-0.5 inline-flex items-center gap-1">
                        <span>Upload .docx</span>
                        <ArrowRight className="w-3 h-3" />
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        ) : (
          <>
            {/* 1. THREE LINKED TEMPLATES FOR ACTIVE COMPANY */}
            {hasCompanies && (
              <section className="rounded-3xl bg-white border border-[#DCE6EC] p-6 space-y-5 shadow-2xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-[#0D6E66] text-xs font-bold uppercase tracking-wider">
                      <Link2 className="w-4 h-4" />
                      <span>Linked 3-Template Set Per Company</span>
                    </div>
                    <h2 className="font-outfit text-lg font-bold text-slate-900">
                      Linked Templates for {activeCompany.name}
                    </h2>
                    <p className="text-xs text-[#5B6777]">
                      Creating a document from any one template automatically
                      prepares the other two using their linked templates below.
                    </p>
                  </div>

                  {companies.length > 1 && (
                    <div className="flex items-center gap-2 shrink-0">
                      <Building2 className="w-4 h-4 text-[#0D6E66]" />
                      <select
                        id="templates-company-select"
                        value={activeCompany.id}
                        onChange={(e) => onSelectCompany(e.target.value)}
                        className="px-3.5 py-2 rounded-xl bg-[#F4F7F8] border border-[#E4E9EE] text-xs font-semibold text-slate-900 focus:outline-none focus:border-[#0D6E66]"
                      >
                        {companies.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {LINKED_SLOTS.map((slot) => {
                    const Icon = slot.icon;
                    const explicitSlotId =
                      activeCompany.linkedTemplates?.[slot.type];
                    const explicitTpl = explicitSlotId
                      ? customTemplates.find((t) => t.id === explicitSlotId)
                      : undefined;
                    const resolvedTpl = resolveTemplateForDocType(
                      slot.type,
                      dummyDoc,
                      activeCompany,
                      activeTemplate,
                      templates
                    );
                    const hasDedicatedUpload = Boolean(explicitTpl);
                    const eligibleCustomTemplates = customTemplates.filter(
                      (t) =>
                        !t.targetDocType ||
                        t.targetDocType === "all" ||
                        t.targetDocType === slot.type
                    );

                    return (
                      <div
                        key={slot.type}
                        className="rounded-2xl bg-[#F8FAFB] border border-[#E4E9EE] p-4 flex flex-col justify-between gap-4"
                      >
                        <div className="space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <div className="w-8 h-8 rounded-xl bg-[#EAF8F3] text-[#0D6E66] flex items-center justify-center">
                                <Icon className="w-4 h-4" />
                              </div>
                              <h3 className="font-outfit font-bold text-sm text-slate-900">
                                {slot.title}
                              </h3>
                            </div>
                            <span className="font-mono text-[10.5px] font-semibold text-slate-500 bg-white border border-slate-200 px-2 py-0.5 rounded-md whitespace-nowrap shrink-0">
                              {slot.refExample}
                            </span>
                          </div>

                          {eligibleCustomTemplates.length > 0 ? (
                            <div className="space-y-1">
                              <div className="flex items-center justify-between text-[11px]">
                                <span className="text-slate-500 font-medium">
                                  Assigned Template:
                                </span>
                                {hasDedicatedUpload ? (
                                  <span className="text-[#0D6E66] font-semibold">
                                    ✓ Uploaded .docx
                                  </span>
                                ) : (
                                  <span className="text-amber-600 font-medium">
                                    Not linked yet
                                  </span>
                                )}
                              </div>
                              <select
                                id={`slot-select-${slot.type}`}
                                value={explicitTpl?.id || ""}
                                onChange={(e) => {
                                  if (e.target.value) {
                                    onAssignCompanySlotTemplate(
                                      activeCompany.id,
                                      slot.type,
                                      e.target.value
                                    );
                                  }
                                }}
                                className="w-full px-3 py-2 rounded-xl bg-white border border-[#DCE4EC] text-xs font-semibold text-slate-900 focus:outline-none focus:border-[#0D6E66]"
                              >
                                {!explicitTpl && (
                                  <option value="">
                                    Select uploaded template...
                                  </option>
                                )}
                                {eligibleCustomTemplates.map((t) => (
                                  <option key={t.id} value={t.id}>
                                    {t.name}
                                  </option>
                                ))}
                              </select>
                            </div>
                          ) : (
                            <div className="p-3 rounded-xl bg-white border border-dashed border-slate-200 text-[11px] text-slate-500">
                              No {slot.title.replace(/^\d+\.\s*/, "")} uploaded
                              yet.
                            </div>
                          )}

                          {explicitTpl?.importedMetadata?.sourceFileName && (
                            <div className="p-2.5 rounded-xl bg-white border border-slate-200/80 text-[11px] space-y-1">
                              <p className="font-semibold text-slate-800 truncate">
                                File:{" "}
                                {explicitTpl.importedMetadata.sourceFileName}
                              </p>
                              {explicitTpl.importedMetadata.detectedColumns && (
                                <p className="text-slate-500 truncate">
                                  Cols:{" "}
                                  {explicitTpl.importedMetadata.detectedColumns.join(
                                    " | "
                                  )}
                                </p>
                              )}
                            </div>
                          )}
                        </div>

                        <div className="space-y-2 pt-2 border-t border-slate-200/70">
                          <button
                            type="button"
                            id={`upload-slot-${slot.type}`}
                            onClick={() =>
                              onOpenTemplateImporter(
                                slot.type,
                                activeCompany.id
                              )
                            }
                            className="w-full py-2 px-3 rounded-xl bg-white hover:bg-[#EAF8F3] border border-[#DCE4EC] hover:border-[#0D6E66] text-slate-800 font-semibold text-xs inline-flex items-center justify-center gap-1.5 transition"
                          >
                            <UploadCloud className="w-3.5 h-3.5 text-[#0D6E66]" />
                            <span>
                              {hasDedicatedUpload
                                ? "Replace .docx Template"
                                : "Upload .docx Template"}
                            </span>
                          </button>

                          {(hasDedicatedUpload ||
                            customTemplates.length > 0) && (
                            <button
                              type="button"
                              id={`create-from-slot-${slot.type}`}
                              onClick={() =>
                                onStartFromTemplate(
                                  explicitTpl || resolvedTpl,
                                  slot.type
                                )
                              }
                              className="w-full py-2 px-3 rounded-xl bg-[#0D6E66] hover:bg-[#095952] text-white font-semibold text-xs inline-flex items-center justify-center gap-1.5 transition shadow-2xs"
                            >
                              <span>{slot.createLabel}</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* 2. YOUR UPLOADED TEMPLATES */}
            {customTemplates.length > 0 && (
              <section className="space-y-4">
                <h2 className="font-outfit text-lg font-bold text-slate-900">
                  Your Uploaded Templates ({customTemplates.length})
                </h2>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {customTemplates.map((tpl) => {
                    const isSelected = tpl.id === activeTemplate.id;
                    const targetType: DocumentType | undefined =
                      tpl.targetDocType && tpl.targetDocType !== "all"
                        ? tpl.targetDocType
                        : undefined;
                    const roleBadge =
                      targetType === "invoice"
                        ? "Invoice Template"
                        : targetType === "dc"
                        ? "Delivery Challan Template"
                        : targetType === "quotation"
                        ? "Quotation Template"
                        : "3-in-1 Universal Set";

                    return (
                      <div
                        key={tpl.id}
                        onClick={() => onSelectTemplate(tpl.id, targetType)}
                        className={`rounded-2xl bg-white p-6 border transition cursor-pointer flex flex-col justify-between gap-5 ${
                          isSelected
                            ? "border-[#0D6E66] ring-2 ring-[#0D6E66]/15"
                            : "border-[#E4E9EE] hover:border-[#C5EBE0]"
                        }`}
                      >
                        <div className="space-y-3">
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                              <span
                                className="w-4 h-10 rounded-full shrink-0 border border-slate-200"
                                style={{ backgroundColor: tpl.primaryColor }}
                              />
                              <div className="min-w-0">
                                <h3 className="font-outfit text-base font-bold text-slate-900 truncate">
                                  {tpl.name}
                                </h3>
                                <span className="text-[11px] font-semibold text-[#0D6E66]">
                                  {roleBadge}
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              {isSelected && (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#EAF8F3] text-[#0D6E66] text-[11px] font-semibold">
                                  <Check className="w-3.5 h-3.5" />
                                  <span>Selected</span>
                                </span>
                              )}

                              {onDeleteTemplate && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onDeleteTemplate(tpl.id);
                                  }}
                                  className="p-1.5 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                                  title="Delete Template"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </div>

                          <p className="text-xs text-[#5B6777] leading-relaxed">
                            {tpl.description}
                          </p>
                        </div>

                        <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                          <span className="text-slate-400 font-medium">
                            {tpl.docxBlueprint?.columns.length || 0} Preserved
                            Word Columns
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onStartFromTemplate(tpl, targetType);
                            }}
                            className="font-semibold text-[#0D6E66] hover:text-[#073B3A] inline-flex items-center gap-1"
                          >
                            <span>
                              {targetType === "invoice"
                                ? "Create Invoice"
                                : targetType === "dc"
                                ? "Create Challan"
                                : targetType === "quotation"
                                ? "Create Quotation"
                                : "Use Template"}
                            </span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* 3. Active Template Customization Panel (shown once at least one template is uploaded) */}
            {customTemplates.length > 0 && activeTemplate.isCustomImported && (
              <div className="rounded-2xl bg-white border border-[#E4E9EE] p-6 space-y-6">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal className="w-4 h-4 text-[#0D6E66]" />
                  <h2 className="font-outfit text-base font-bold text-slate-900">
                    Customize Selected Template ({activeTemplate.name})
                  </h2>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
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
                            onUpdateTheme({
                              ...activeTemplate,
                              primaryColor: c.hex,
                            })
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

                  <div className="space-y-2.5">
                    <span className="text-xs font-semibold text-slate-700 block">
                      Optional Sections
                    </span>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      {[
                        { key: "showAmountInWords", label: "Amount in Words" },
                        { key: "showSpecifications", label: "Technical Specs" },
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
            )}
          </>
        )}
      </div>
    </div>
  );
};
