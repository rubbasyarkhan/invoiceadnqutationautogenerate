"use client";

import React, { useState, useEffect } from "react";
import { CompanyProfile, DocumentType, TemplateTheme } from "@/types";
import {
  buildImportedTemplateAndCompany,
  parseDocxFile,
  ParsedDocxResult,
} from "@/lib/docx-parser";
import {
  X,
  FileText,
  UploadCloud,
  Sparkles,
  Check,
  Loader2,
  AlertCircle,
  Building2,
  Receipt,
  Truck,
  PlusCircle,
} from "lucide-react";

interface ImporterModalProps {
  isOpen: boolean;
  onClose: () => void;
  companies: CompanyProfile[];
  activeCompany: CompanyProfile;
  initialDocType?: DocumentType;
  initialCompanyId?: string;
  onTemplateImported: (
    template: TemplateTheme,
    company: CompanyProfile,
    options?: { openInEditor?: boolean; targetDocType?: DocumentType }
  ) => Promise<void>;
}

const DOC_TYPE_OPTIONS: {
  id: DocumentType;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "quotation", label: "Quotation", shortLabel: "QT", icon: FileText },
  { id: "invoice", label: "Invoice", shortLabel: "INV", icon: Receipt },
  {
    id: "dc",
    label: "Delivery Challan (DC)",
    shortLabel: "DC",
    icon: Truck,
  },
];

export const WordTemplateImporterModal: React.FC<ImporterModalProps> = ({
  isOpen,
  onClose,
  companies,
  activeCompany,
  initialDocType,
  initialCompanyId,
  onTemplateImported,
}) => {
  const [file, setFile] = useState<File | null>(null);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>("");

  const hasExistingCompanies = companies.length > 0;

  const [companyMode, setCompanyMode] = useState<"existing" | "new">(
    hasExistingCompanies ? "existing" : "new"
  );
  const [selectedCompanyId, setSelectedCompanyId] = useState<string>(
    initialCompanyId || companies[0]?.id || activeCompany.id
  );
  const [selectedDocType, setSelectedDocType] = useState<DocumentType>(
    initialDocType || "quotation"
  );
  const [hasManualTypeOverride, setHasManualTypeOverride] = useState<boolean>(
    Boolean(initialDocType)
  );

  const [parsedDoc, setParsedDoc] = useState<ParsedDocxResult | null>(null);
  const [extractedResult, setExtractedResult] = useState<{
    template: TemplateTheme;
    company: CompanyProfile;
  } | null>(null);
  const wasOpenRef = React.useRef<boolean>(false);

  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      wasOpenRef.current = true;
      setFile(null);
      setErrorMsg("");
      setParsedDoc(null);
      setExtractedResult(null);
      if (companies.length > 0) {
        const validInit = companies.some((c) => c.id === initialCompanyId)
          ? initialCompanyId!
          : companies[0].id;
        setSelectedCompanyId(validInit);
        setCompanyMode("existing");
      } else {
        setCompanyMode("new");
      }
      if (initialDocType) {
        setSelectedDocType(initialDocType);
        setHasManualTypeOverride(true);
      } else {
        setSelectedDocType("quotation");
        setHasManualTypeOverride(false);
      }
    } else if (!isOpen) {
      wasOpenRef.current = false;
    }
  }, [isOpen, initialDocType, initialCompanyId, companies]);

  // Rebuild template & company binding live whenever user changes slot or company binding after parsing
  useEffect(() => {
    if (!parsedDoc) return;
    const targetComp =
      companyMode === "existing" && companies.length > 0
        ? companies.find((c) => c.id === selectedCompanyId) || companies[0]
        : undefined;

    const built = buildImportedTemplateAndCompany(parsedDoc, {
      overrideDocType: selectedDocType,
      existingCompany: targetComp,
      fileName: file?.name,
    });
    setExtractedResult(built);
  }, [
    parsedDoc,
    selectedDocType,
    companyMode,
    selectedCompanyId,
    companies,
    file?.name,
  ]);

  if (!isOpen) return null;

  const processSelectedFile = async (selected: File) => {
    setIsProcessing(true);
    setErrorMsg("");

    try {
      const buffer = await selected.arrayBuffer();
      const localParsed = await parseDocxFile(buffer, selected.name);

      if (!localParsed.text.trim() && localParsed.blueprint.columns.length === 0) {
        throw new Error(
          "Could not extract layout or text from this Word document. Please upload a valid .docx file."
        );
      }

      const effectiveDocType = hasManualTypeOverride
        ? selectedDocType
        : localParsed.detectedDocType;

      if (!hasManualTypeOverride) {
        setSelectedDocType(effectiveDocType);
      }

      const targetComp =
        companyMode === "existing" && companies.length > 0
          ? companies.find((c) => c.id === selectedCompanyId) || companies[0]
          : undefined;

      // Also call server endpoint for optional AI enrichment while preserving OOXML blueprint
      try {
        const formData = new FormData();
        formData.append("file", selected);
        formData.append("targetDocType", effectiveDocType);
        if (targetComp) {
          formData.append("existingCompany", JSON.stringify(targetComp));
        }

        const response = await fetch("/api/ai/import-template", {
          method: "POST",
          body: formData,
        });

        if (response.ok) {
          const resData = await response.json();
          const payload = resData.data || resData;
          if (payload?.template?.docxBlueprint && payload?.company) {
            setParsedDoc(localParsed);
            setExtractedResult({
              template: payload.template,
              company: payload.company,
            });
            return;
          }
        }
      } catch (apiErr) {
        console.warn("Using local OOXML parser result:", apiErr);
      }

      const fallbackBuilt = buildImportedTemplateAndCompany(localParsed, {
        overrideDocType: effectiveDocType,
        existingCompany: targetComp,
        fileName: selected.name,
      });
      setParsedDoc(localParsed);
      setExtractedResult(fallbackBuilt);
    } catch (err: any) {
      console.error("Template import error:", err);
      setErrorMsg(
        err.message ||
          "Failed to process Word document. Please ensure it is a valid .docx file."
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMsg("");
    if (e.target.files && e.target.files[0]) {
      const selected = e.target.files[0];
      if (
        !selected.name.toLowerCase().endsWith(".docx") &&
        !selected.name.toLowerCase().endsWith(".doc")
      ) {
        setErrorMsg(
          "Please upload a Microsoft Word (.docx) template file."
        );
        return;
      }
      setFile(selected);
      await processSelectedFile(selected);
    }
  };

  const handleSaveAndOpen = async () => {
    if (!extractedResult || isSaving) return;
    setIsSaving(true);
    try {
      await onTemplateImported(
        extractedResult.template,
        extractedResult.company,
        {
          openInEditor: true,
          targetDocType: selectedDocType,
        }
      );
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveAndUploadNextSlot = async () => {
    if (!extractedResult || isSaving) return;
    setIsSaving(true);
    try {
      const savedComp = extractedResult.company;
      await onTemplateImported(extractedResult.template, savedComp, {
        openInEditor: false,
        targetDocType: selectedDocType,
      });

      // Switch to existing mode bound to this company and select next unuploaded slot
      setCompanyMode("existing");
      setSelectedCompanyId(savedComp.id);

      const linkedAfter = {
        ...(savedComp.linkedTemplates || {}),
        [selectedDocType]: extractedResult.template.id,
      };
      const nextSlot: DocumentType = !linkedAfter.quotation
        ? "quotation"
        : !linkedAfter.invoice
        ? "invoice"
        : !linkedAfter.dc
        ? "dc"
        : selectedDocType === "quotation"
        ? "invoice"
        : selectedDocType === "invoice"
        ? "dc"
        : "quotation";

      setSelectedDocType(nextSlot);
      setHasManualTypeOverride(true);
      setFile(null);
      setParsedDoc(null);
      setExtractedResult(null);
      setErrorMsg("");
    } finally {
      setIsSaving(false);
    }
  };

  const activeTypeLabel =
    selectedDocType === "dc"
      ? "Delivery Challan"
      : selectedDocType === "invoice"
      ? "Invoice"
      : "Quotation";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
      <div className="relative w-full max-w-2xl rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50 shrink-0">
          <div className="flex items-center space-x-2.5">
            <UploadCloud className="w-5 h-5 text-[#0D6E66]" />
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Upload Word (.docx) Template
              </h2>
              <p className="text-[11px] text-slate-500">
                Preserves headings, tables, column widths, borders &amp; links to
                your company&apos;s 3-in-1 set
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 hover:bg-slate-200 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5 text-xs text-slate-800 overflow-y-auto">
          {/* 1. Company Binding & Template Slot Selector */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-2xl bg-[#F4F7F8] border border-[#E4E9EE]">
            {/* Company Assignment */}
            <div className="space-y-1.5">
              <label className="font-bold text-slate-700 flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-[#0D6E66]" />
                <span>Company Profile</span>
              </label>

              <div className="flex gap-1.5 mb-1.5">
                {hasExistingCompanies && (
                  <button
                    type="button"
                    onClick={() => setCompanyMode("existing")}
                    className={`flex-1 py-1.5 px-2.5 rounded-lg font-semibold border transition ${
                      companyMode === "existing"
                        ? "bg-[#073B3A] text-white border-[#073B3A]"
                        : "bg-white text-slate-600 border-slate-200 hover:text-slate-900"
                    }`}
                  >
                    Existing Company
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setCompanyMode("new")}
                  className={`flex-1 py-1.5 px-2.5 rounded-lg font-semibold border transition ${
                    companyMode === "new"
                      ? "bg-[#073B3A] text-white border-[#073B3A]"
                      : "bg-white text-slate-600 border-slate-200 hover:text-slate-900"
                  }`}
                >
                  New Company
                </button>
              </div>

              {companyMode === "existing" && hasExistingCompanies ? (
                <select
                  id="importer-company-select"
                  value={selectedCompanyId}
                  onChange={(e) => setSelectedCompanyId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-[#DCE4EC] font-semibold text-slate-900 focus:outline-none focus:border-[#0D6E66]"
                >
                  {companies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              ) : (
                <div className="px-3 py-2 rounded-xl bg-white border border-[#DCE4EC] text-slate-600">
                  Creates a new company profile (you can edit the name after
                  selecting your .docx file)
                </div>
              )}
            </div>

            {/* Document Type Slot */}
            <div className="space-y-1.5">
              <label className="font-bold text-slate-700 block">
                Template Role in 3-Document Set
              </label>
              <div className="space-y-1.5">
                {DOC_TYPE_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  const active = selectedDocType === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      id={`importer-slot-${opt.id}`}
                      onClick={() => {
                        setSelectedDocType(opt.id);
                        setHasManualTypeOverride(true);
                      }}
                      className={`w-full px-3 py-2 rounded-xl border flex items-center justify-between font-semibold transition ${
                        active
                          ? "bg-[#EAF8F3] border-[#0D6E66] text-[#073B3A]"
                          : "bg-white border-[#DCE4EC] text-slate-600 hover:border-slate-300"
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <Icon className="w-3.5 h-3.5 text-[#0D6E66]" />
                        <span>{opt.label}</span>
                      </span>
                      {active && (
                        <Check className="w-3.5 h-3.5 text-[#0D6E66]" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 2. Upload Dropzone or Extracted Blueprint Summary */}
          {!extractedResult ? (
            <>
              <label className="border-2 border-dashed border-slate-300 hover:border-[#0D6E66] rounded-2xl p-8 flex flex-col items-center justify-center cursor-pointer transition bg-[#F9FBFC] hover:bg-[#EAF8F3]/50">
                <input
                  id="docx-file-input"
                  type="file"
                  accept=".docx,.doc"
                  onChange={handleFileChange}
                  className="hidden"
                />
                {isProcessing ? (
                  <>
                    <Loader2 className="w-10 h-10 text-[#0D6E66] animate-spin mb-2.5" />
                    <p className="font-bold text-sm text-slate-800">
                      Extracting Word Layout, Tables &amp; Formatting...
                    </p>
                  </>
                ) : (
                  <>
                    <FileText className="w-11 h-11 text-[#0D6E66] mb-2" />
                    <p className="font-bold text-sm text-slate-800 text-center">
                      {file
                        ? file.name
                        : `Click to upload your ${activeTypeLabel} Word (.docx) template`}
                    </p>
                    <p className="text-slate-500 text-xs mt-1 text-center">
                      Preserves table columns, borders, shading, headings, logo &amp;
                      terms
                    </p>
                  </>
                )}
              </label>

              {errorMsg && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 flex items-center space-x-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {file && !isProcessing && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => processSelectedFile(file)}
                    className="px-5 py-2.5 rounded-xl bg-[#0D6E66] hover:bg-[#095952] text-white font-semibold flex items-center space-x-2 shadow-sm transition"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>Analyze Template</span>
                  </button>
                </div>
              )}
            </>
          ) : (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-[#EAF8F3] border border-[#C5EBE0] text-[#073B3A] flex items-start justify-between gap-3">
                <div className="flex items-start space-x-3">
                  <Check className="w-5 h-5 text-[#109E78] shrink-0 mt-0.5" />
                  <div>
                    <h4 className="font-bold text-sm">
                      {activeTypeLabel} Template Ready!
                    </h4>
                    <p className="text-xs text-[#0D6E66] mt-0.5">
                      Linked to <strong>{extractedResult.company.name}</strong>{" "}
                      as its official <strong>{activeTypeLabel}</strong> layout.
                    </p>
                  </div>
                </div>

                <label className="px-3 py-1.5 rounded-lg bg-white border border-[#C5EBE0] text-[#073B3A] font-semibold cursor-pointer hover:bg-slate-50 shrink-0">
                  <span>Change File</span>
                  <input
                    type="file"
                    accept=".docx,.doc"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>
              </div>

              {/* Preserved Structure Summary + Editable Company & Template Names */}
              <div className="p-4 rounded-2xl bg-[#F4F7F8] border border-[#E4E9EE] space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                      Company Name
                    </label>
                    <input
                      type="text"
                      value={extractedResult.company.name}
                      disabled={companyMode === "existing" && hasExistingCompanies}
                      onChange={(e) => {
                        const nextName = e.target.value;
                        setExtractedResult((prev) =>
                          prev
                            ? {
                                company: { ...prev.company, name: nextName },
                                template: {
                                  ...prev.template,
                                  name: `${nextName || "Uploaded"} — ${activeTypeLabel} (.docx)`,
                                },
                              }
                            : prev
                        );
                      }}
                      placeholder="Enter company name"
                      className="w-full px-3 py-1.5 rounded-xl bg-white border border-[#DCE4EC] font-bold text-slate-900 focus:outline-none focus:border-[#0D6E66] disabled:bg-slate-100"
                    />
                  </div>

                  <div>
                    <label className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                      Template Name
                    </label>
                    <input
                      type="text"
                      value={extractedResult.template.name}
                      onChange={(e) => {
                        const nextTplName = e.target.value;
                        setExtractedResult((prev) =>
                          prev
                            ? {
                                ...prev,
                                template: {
                                  ...prev.template,
                                  name: nextTplName,
                                },
                              }
                            : prev
                        );
                      }}
                      className="w-full px-3 py-1.5 rounded-xl bg-white border border-[#DCE4EC] font-bold text-slate-900 focus:outline-none focus:border-[#0D6E66]"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-0.5">
                  <span
                    className="w-4 h-4 rounded-full border border-white shadow-xs"
                    style={{
                      backgroundColor: extractedResult.template.primaryColor,
                    }}
                  />
                  <span className="font-mono text-[11px] font-semibold text-slate-600">
                    Heading:{" "}
                    {extractedResult.template.docxBlueprint?.headingTitle}
                  </span>
                </div>

                <div>
                  <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400 block mb-1.5">
                    Preserved Word Table Columns (
                    {extractedResult.template.docxBlueprint?.columns.length || 0}
                    )
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      extractedResult.template.docxBlueprint?.columns || []
                    ).map((col) => (
                      <span
                        key={col.id}
                        className="px-2.5 py-1 rounded-lg bg-white border border-[#DCE4EC] text-slate-800 font-semibold text-[11px]"
                      >
                        {col.headerText}{" "}
                        <span className="text-slate-400 font-mono">
                          ({col.widthPercent}%)
                        </span>
                      </span>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1 text-[11px] text-slate-600">
                  <span>
                    <strong>Header:</strong>{" "}
                    {extractedResult.template.docxBlueprint?.headerLayout}
                  </span>
                  <span>
                    <strong>Table Grid:</strong>{" "}
                    {extractedResult.template.docxBlueprint?.tableBorderStyle}
                  </span>
                  <span>
                    <strong>Metadata:</strong>{" "}
                    {extractedResult.template.docxBlueprint?.metaLayout}
                  </span>
                </div>
              </div>

              {/* Footer Actions */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  id="save-and-upload-next-slot-btn"
                  disabled={isSaving}
                  onClick={handleSaveAndUploadNextSlot}
                  className="px-4 py-2.5 rounded-xl bg-[#F4F7F8] hover:bg-[#EAF0F2] border border-[#DCE4EC] text-slate-800 font-semibold inline-flex items-center gap-1.5 transition disabled:opacity-50"
                >
                  <PlusCircle className="w-4 h-4 text-[#0D6E66]" />
                  <span>Save &amp; Upload Another Slot (QT / INV / DC)</span>
                </button>

                <button
                  type="button"
                  id="save-and-use-template-btn"
                  disabled={isSaving}
                  onClick={handleSaveAndOpen}
                  className="px-5 py-2.5 rounded-xl bg-[#0D6E66] hover:bg-[#095952] text-white font-semibold shadow-sm transition disabled:opacity-50 ml-auto"
                >
                  Save &amp; Create {activeTypeLabel} Now →
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
