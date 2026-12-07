"use client";

import React, { useState } from "react";
import { TemplateTheme, CompanyProfile } from "@/types";
import { parseDocxFile } from "@/lib/docx-parser";
import { X, FileText, UploadCloud, Sparkles, Check, Loader2, AlertCircle } from "lucide-react";

interface ImporterModalProps {
  isOpen: boolean;
  onClose: () => void;
  onTemplateImported: (template: TemplateTheme, company: CompanyProfile) => Promise<void>;
}

export const WordTemplateImporterModal: React.FC<ImporterModalProps> = ({
  isOpen,
  onClose,
  onTemplateImported,
}) => {
  const [file, setFile] = useState<File | null>(null);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>("");
  const [extractedResult, setExtractedResult] = useState<{
    template: TemplateTheme;
    company: CompanyProfile;
  } | null>(null);

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMsg("");
    if (e.target.files && e.target.files[0]) {
      const selected = e.target.files[0];
      if (!selected.name.endsWith(".docx") && !selected.name.endsWith(".doc")) {
        setErrorMsg("Please upload a Microsoft Word (.docx) quotation or invoice document.");
        return;
      }
      setFile(selected);
    }
  };

  const handleProcessFile = async () => {
    if (!file) return;

    setIsProcessing(true);
    setErrorMsg("");

    try {
      const buffer = await file.arrayBuffer();
      const parsedDoc = await parseDocxFile(buffer);

      if (!parsedDoc.text.trim()) {
        throw new Error("Could not extract text from this Word document. It might be empty or scanned image only.");
      }

      // Call AI endpoint
      const response = await fetch("/api/ai/import-template", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rawText: parsedDoc.text,
          htmlContent: parsedDoc.html,
          fileName: file.name,
        }),
      });

      const resData = await response.json();
      if (!response.ok || !resData.success) {
        throw new Error(resData.error || "Failed to analyze document with AI");
      }

      const payload = resData.data || resData;
      if (!payload?.template || !payload?.company) {
        throw new Error("Invalid template extraction response from server.");
      }
      setExtractedResult({
        template: payload.template,
        company: payload.company,
      });
    } catch (err: any) {
      console.error("Template import error:", err);
      setErrorMsg(err.message || "Failed to process Word document.");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleApplyImport = async () => {
    if (!extractedResult) return;
    await onTemplateImported(extractedResult.template, extractedResult.company);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
      <div className="relative w-full max-w-2xl rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50">
          <div className="flex items-center space-x-2">
            <UploadCloud className="w-5 h-5 text-[#0D6E66]" />
            <h2 className="text-lg font-bold text-slate-900">
              Import Word Document (.docx) Template
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 hover:bg-slate-200 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-4 text-xs text-slate-800">
          {!extractedResult ? (
            <>
              <p className="text-slate-600 leading-relaxed">
                Upload your company&apos;s existing Microsoft Word quotation or invoice document (.docx). DocSet analyzes your letterhead, table columns and terms so you can generate aligned Quotations, Tax Invoices and Delivery Challans right away.
              </p>

              {/* Upload Dropzone */}
              <label className="border-2 border-dashed border-slate-300 hover:border-[#0D6E66] rounded-2xl p-8 flex flex-col items-center justify-center cursor-pointer transition bg-[#F4F7F8] hover:bg-[#EAF8F3]/60">
                <input
                  type="file"
                  accept=".docx,.doc"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <FileText className="w-12 h-12 text-[#0D6E66] mb-2" />
                <p className="font-bold text-sm text-slate-800">
                  {file ? file.name : "Click to browse or drop your .docx file here"}
                </p>
                <p className="text-slate-500 text-xs mt-1">
                  Supports Microsoft Word (.docx, .doc)
                </p>
              </label>

              {errorMsg && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 flex items-center space-x-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={handleProcessFile}
                  disabled={!file || isProcessing}
                  className="px-5 py-2.5 rounded-xl bg-[#0D6E66] hover:bg-[#095952] text-white font-semibold flex items-center space-x-2 shadow-sm transition disabled:opacity-50"
                >
                  {isProcessing ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Analyzing Template...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>Extract & Build Template</span>
                    </>
                  )}
                </button>
              </div>
            </>
          ) : (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-[#EAF8F3] border border-[#C5EBE0] text-[#073B3A] flex items-start space-x-3">
                <Check className="w-5 h-5 text-[#109E78] shrink-0 mt-0.5" />
                <div>
                  <h4 className="font-bold text-sm">Template Extracted Successfully!</h4>
                  <p className="text-xs text-[#0D6E66] mt-0.5">
                    Detected company <strong>&ldquo;{extractedResult.company.name}&rdquo;</strong> with custom table headers and layout.
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[#F4F7F8] border border-[#E4E9EE] space-y-2">
                <p><strong>Template Name:</strong> {extractedResult.template.name}</p>
                <p><strong>Detected Company:</strong> {extractedResult.company.name}</p>
                {extractedResult.company.address && (
                  <p><strong>Detected Address:</strong> {extractedResult.company.address}</p>
                )}
                {extractedResult.company.ntnNumber && (
                  <p><strong>Detected NTN:</strong> {extractedResult.company.ntnNumber}</p>
                )}
              </div>

              <div className="flex justify-end space-x-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setExtractedResult(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold"
                >
                  Upload Another
                </button>
                <button
                  type="button"
                  onClick={handleApplyImport}
                  className="px-5 py-2 rounded-xl bg-[#0D6E66] hover:bg-[#095952] text-white font-semibold shadow-sm"
                >
                  Save & Use This Template Now
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
