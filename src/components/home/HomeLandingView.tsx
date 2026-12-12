"use client";

import React, { useState } from "react";
import {
  CompanyProfile,
  DocumentType,
  InvoiceDocument,
  PreviewMode,
  TemplateTheme,
} from "@/types";
import { WorkspaceSection } from "../layout/AppSidebar";
import { formatCurrency } from "@/lib/math-engine";
import {
  ArrowRight,
  FileText,
  Receipt,
  Truck,
  UploadCloud,
  CheckCircle2,
  Cloud,
  Loader2,
  Trash2,
  Sparkles,
  Clock,
} from "lucide-react";

export type EditorFocusTarget = "ai" | "customer" | "items" | "preview";

interface HomeLandingViewProps {
  savedDocs: InvoiceDocument[];
  companies: CompanyProfile[];
  activeCompany: CompanyProfile;
  templates: TemplateTheme[];
  cloudSynced: boolean;
  onQuickUploadDocx: (file: File, docType: DocumentType) => Promise<void>;
  onDeleteTemplate: (templateId: string) => Promise<void>;
  onStartCreateSet: (
    mode?: PreviewMode,
    focusTarget?: EditorFocusTarget
  ) => void;
  onNavigate: (section: WorkspaceSection) => void;
  onOpenTemplateImporter: () => void;
  onLoadSavedDocument: (doc: InvoiceDocument, mode?: PreviewMode) => void;
}

const SLOTS: {
  type: DocumentType;
  title: string;
  subtitle: string;
  refHint: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    type: "quotation",
    title: "1. Quotation",
    subtitle: "Upload your Quotation Word (.docx) file",
    refHint: "QT-001",
    icon: FileText,
  },
  {
    type: "invoice",
    title: "2. Invoice",
    subtitle: "Upload your Invoice Word (.docx) file",
    refHint: "INV-001",
    icon: Receipt,
  },
  {
    type: "dc",
    title: "3. Delivery Challan",
    subtitle: "Upload your Challan Word (.docx) file",
    refHint: "DC-001",
    icon: Truck,
  },
];

export const HomeLandingView: React.FC<HomeLandingViewProps> = ({
  savedDocs,
  activeCompany,
  templates,
  cloudSynced,
  onQuickUploadDocx,
  onDeleteTemplate,
  onStartCreateSet,
  onNavigate,
  onLoadSavedDocument,
}) => {
  const [uploadingSlot, setUploadingSlot] = useState<DocumentType | null>(null);
  const [uploadError, setUploadError] = useState<string>("");

  const customTemplates = templates.filter((t) => Boolean(t.isCustomImported));
  const hasAnyUploadedTemplate = customTemplates.length > 0;

  const getUploadedForSlot = (slot: DocumentType): TemplateTheme | undefined => {
    const linkedId = activeCompany.linkedTemplates?.[slot];
    if (linkedId) {
      const found = customTemplates.find((t) => t.id === linkedId);
      if (found) return found;
    }
    return customTemplates.find((t) => t.targetDocType === slot);
  };

  const handleFilePick = async (
    e: React.ChangeEvent<HTMLInputElement>,
    slot: DocumentType
  ) => {
    setUploadError("");
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (
      !file.name.toLowerCase().endsWith(".docx") &&
      !file.name.toLowerCase().endsWith(".doc")
    ) {
      setUploadError("Please select a Microsoft Word (.docx) file.");
      return;
    }

    setUploadingSlot(slot);
    try {
      await onQuickUploadDocx(file, slot);
    } catch (err: any) {
      setUploadError(
        err?.message || "Could not read this Word file. Please try another .docx file."
      );
    } finally {
      setUploadingSlot(null);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto overflow-x-hidden">
      <div className="max-w-4xl mx-auto px-4 sm:px-8 pt-5 sm:pt-9 pb-24 lg:pb-10 space-y-5 sm:space-y-6">
        {/* Clean Header + Cloud Sync Status */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="font-outfit text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
              {hasAnyUploadedTemplate
                ? "Your Document Workspace is Ready"
                : "Upload Your Word Template to Begin"}
            </h1>
            <p className="text-sm text-[#5B6777] mt-1">
              {hasAnyUploadedTemplate
                ? "Enter your customer and items once — DocSet fills your exact uploaded template automatically."
                : "Just pick your Microsoft Word (.docx) file below. No setup or formatting needed."}
            </p>
          </div>

          <div
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold border self-start sm:self-auto shrink-0 ${
              cloudSynced
                ? "bg-[#EAF8F3] border-[#C5EBE0] text-[#073B3A]"
                : "bg-slate-50 border-slate-200 text-slate-600"
            }`}
          >
            <Cloud className="w-4 h-4 text-[#0D6E66]" />
            <span>
              {cloudSynced
                ? "Synced on Laptop & Mobile"
                : "Connecting Cloud Sync..."}
            </span>
          </div>
        </div>

        {/* STEP 1: DIRECT 1-CLICK WORD TEMPLATE UPLOAD CARDS */}
        <section className="rounded-3xl bg-white border border-[#DCE6EC] p-5 sm:p-7 space-y-5 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#0D6E66] block">
                Step 1
              </span>
              <h2 className="font-outfit text-lg font-bold text-slate-900">
                Your Word (.docx) Templates
              </h2>
              <p className="text-xs text-[#5B6777] mt-0.5">
                Upload 1, 2, or all 3 files. Even 1 uploaded Word file works right
                away for Quotation, Invoice, and Delivery Challan.
              </p>
            </div>
            {activeCompany.name && (
              <span className="px-3 py-1 rounded-full bg-[#F4F7F8] border border-[#E4E9EE] text-xs font-semibold text-slate-700">
                {activeCompany.name}
              </span>
            )}
          </div>

          {uploadError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-800">
              {uploadError}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {SLOTS.map((slot) => {
              const Icon = slot.icon;
              const uploaded = getUploadedForSlot(slot.type);
              const isUploading = uploadingSlot === slot.type;

              return (
                <div
                  key={slot.type}
                  className={`rounded-2xl p-4 border flex flex-col justify-between gap-4 transition ${
                    uploaded
                      ? "bg-[#F4FBF8] border-[#99DEC9]"
                      : "bg-[#F8FAFB] border-[#E4E9EE]"
                  }`}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                            uploaded
                              ? "bg-[#0D6E66] text-white"
                              : "bg-white border border-[#E4E9EE] text-[#0D6E66]"
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <h3 className="font-outfit font-bold text-sm text-slate-900">
                          {slot.title}
                        </h3>
                      </div>

                      {uploaded ? (
                        <CheckCircle2 className="w-5 h-5 text-[#109E78] shrink-0" />
                      ) : (
                        <span className="font-mono text-[10.5px] font-semibold text-slate-400">
                          {slot.refHint}
                        </span>
                      )}
                    </div>

                    {uploaded ? (
                      <div className="rounded-xl bg-white border border-[#D4EFE6] px-3 py-2 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-[11px] font-bold text-[#073B3A] truncate">
                            {uploaded.importedMetadata?.sourceFileName ||
                              uploaded.name}
                          </p>
                          <p className="text-[10.5px] text-[#0D6E66]">
                            Ready to use
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onDeleteTemplate(uploaded.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition shrink-0"
                          title="Remove this template"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <p className="text-xs text-[#5B6777] leading-relaxed">
                        {slot.subtitle}
                      </p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <label
                      htmlFor={`quick-upload-${slot.type}`}
                      className={`w-full py-2.5 px-3 rounded-xl font-semibold text-xs inline-flex items-center justify-center gap-2 cursor-pointer transition ${
                        uploaded
                          ? "bg-white hover:bg-[#EAF8F3] border border-[#C5EBE0] text-[#073B3A]"
                          : "bg-[#0D6E66] hover:bg-[#095952] text-white shadow-2xs"
                      }`}
                    >
                      <input
                        id={`quick-upload-${slot.type}`}
                        type="file"
                        accept=".docx,.doc"
                        disabled={isUploading}
                        onChange={(e) => handleFilePick(e, slot.type)}
                        className="hidden"
                      />
                      {isUploading ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Uploading...</span>
                        </>
                      ) : (
                        <>
                          <UploadCloud className="w-4 h-4" />
                          <span>
                            {uploaded ? "Change Word File" : "Upload Word File"}
                          </span>
                        </>
                      )}
                    </label>

                    {uploaded && (
                      <button
                        type="button"
                        onClick={() => onStartCreateSet(slot.type, "items")}
                        className="w-full py-2 px-3 rounded-xl bg-[#073B3A] hover:bg-[#0B4F4E] text-white font-semibold text-xs inline-flex items-center justify-center gap-1.5 transition"
                      >
                        <span>Use Now</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* STEP 2: CREATE DOCUMENTS (Prominent once at least 1 Word template is uploaded) */}
        {hasAnyUploadedTemplate && (
          <section className="rounded-3xl bg-[#073B3A] text-white p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-5 shadow-sm">
            <div className="space-y-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#6EE7B7] block">
                Step 2
              </span>
              <h2 className="font-outfit text-xl font-bold">
                Start Creating Your Documents
              </h2>
              <p className="text-xs sm:text-sm text-teal-100/85 max-w-lg">
                Type or speak your customer and items once. All 3 documents
                (Quotation, Invoice, Delivery Challan) fill automatically on your
                uploaded template.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                id="hero-create-set-btn"
                onClick={() => onStartCreateSet("quotation", "items")}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#109E78] hover:bg-[#0D8A68] text-white font-bold text-sm shadow-md transition"
              >
                <Sparkles className="w-4 h-4" />
                <span>Create Document</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </section>
        )}

        {/* RECENT SAVED DOCUMENTS */}
        {savedDocs.length > 0 && (
          <section className="rounded-3xl bg-white border border-[#DCE6EC] p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#0D6E66]" />
                <h2 className="font-outfit text-base font-bold text-slate-900">
                  Recent Saved Documents
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate("saved")}
                className="text-xs font-semibold text-[#0D6E66] hover:underline"
              >
                View All ({savedDocs.length})
              </button>
            </div>

            <div className="divide-y divide-slate-100">
              {savedDocs.slice(0, 4).map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => onLoadSavedDocument(d, "quotation")}
                  className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-50 px-2 rounded-xl transition"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-sm text-slate-900 truncate">
                      {d.client.companyName ||
                        d.client.name ||
                        d.client.contactPerson ||
                        "Untitled Customer"}
                    </p>
                    <p className="text-xs text-slate-500 font-mono">
                      {d.quotationNo} • {d.invoiceNo} • {d.dcNo}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono font-bold text-xs text-slate-900">
                      {formatCurrency(d.grandTotal, d.currency)}
                    </p>
                    <p className="text-[11px] text-slate-400">{d.issueDate}</p>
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
