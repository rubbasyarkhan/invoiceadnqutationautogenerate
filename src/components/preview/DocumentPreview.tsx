"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  CompanyProfile,
  DocumentType,
  InvoiceDocument,
  PreviewMode,
  TemplateTheme,
} from "@/types";
import { getCompleteDocumentSet } from "@/lib/math-engine";
import { resolveTemplateForDocType } from "@/lib/template-resolver";
import { EngineeringCorporateTemplate } from "../templates/EngineeringCorporateTemplate";
import { ModernMinimalTemplate } from "../templates/ModernMinimalTemplate";
import { ClassicBorderedTemplate } from "../templates/ClassicBorderedTemplate";
import { CompactTableTemplate } from "../templates/CompactTableTemplate";
import { CustomDocxTemplate } from "../templates/CustomDocxTemplate";
import {
  ZoomIn,
  ZoomOut,
  Layers,
  FileText,
  Receipt,
  Truck,
  Printer,
  Share2,
  UploadCloud,
  Loader2,
} from "lucide-react";

interface DocumentPreviewProps {
  document: InvoiceDocument;
  theme: TemplateTheme;
  templates?: TemplateTheme[];
  activeCompany?: CompanyProfile;
  previewMode: PreviewMode;
  onChangePreviewMode: (mode: PreviewMode) => void;
  onPrint?: () => void;
  onOpenWhatsApp?: () => void;
  onQuickUploadDocx?: (file: File, docType: DocumentType) => Promise<void>;
  isEditable?: boolean;
  onUpdateDocument?: (doc: InvoiceDocument) => void;
}

const A4_WIDTH_PX = 794;

export const DocumentPreview: React.FC<DocumentPreviewProps> = ({
  document: doc,
  theme,
  templates,
  activeCompany,
  previewMode,
  onChangePreviewMode,
  onPrint,
  onOpenWhatsApp,
  onQuickUploadDocx,
  isEditable = true,
  onUpdateDocument,
}) => {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const [fitZoom, setFitZoom] = useState<number>(0.76);
  const [manualZoom, setManualZoom] = useState<number | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  const zoom = manualZoom ?? fitZoom;

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;

    const computeFit = (width: number) => {
      if (width <= 0) return;
      const horizontalPadding = width < 640 ? 20 : 48;
      const computed = Math.min(
        0.82,
        Math.max(0.32, (width - horizontalPadding) / A4_WIDTH_PX)
      );
      setFitZoom(Number(computed.toFixed(2)));
    };

    computeFit(el.clientWidth);

    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver((entries) => {
        for (const entry of entries) {
          computeFit(entry.contentRect.width);
        }
      });
      ro.observe(el);
      return () => ro.disconnect();
    }
  }, []);

  const completeSet = getCompleteDocumentSet(doc);
  const availableTemplates =
    templates && templates.length > 0 ? templates : [theme];
  const hasAnyUploadedTemplate = availableTemplates.some((t) =>
    Boolean(t.isCustomImported)
  );

  const getThemeForType = (docType: DocumentType): TemplateTheme =>
    resolveTemplateForDocType(
      docType,
      doc,
      activeCompany,
      theme,
      availableTemplates
    );

  const renderSingleDoc = (targetDoc: InvoiceDocument, editable: boolean) => {
    const resolvedTheme = getThemeForType(targetDoc.type);

    if (
      resolvedTheme.layout === "custom-imported" ||
      (resolvedTheme.isCustomImported && resolvedTheme.docxBlueprint)
    ) {
      return (
        <CustomDocxTemplate
          document={targetDoc}
          theme={resolvedTheme}
          isEditable={editable}
          onUpdateDocument={onUpdateDocument}
        />
      );
    }

    switch (resolvedTheme.layout) {
      case "modern-minimal":
        return (
          <ModernMinimalTemplate
            document={targetDoc}
            theme={resolvedTheme}
            isEditable={editable}
            onUpdateDocument={onUpdateDocument}
          />
        );
      case "classic-bordered":
        return (
          <ClassicBorderedTemplate
            document={targetDoc}
            theme={resolvedTheme}
            isEditable={editable}
            onUpdateDocument={onUpdateDocument}
          />
        );
      case "compact-table":
        return (
          <CompactTableTemplate
            document={targetDoc}
            theme={resolvedTheme}
            isEditable={editable}
            onUpdateDocument={onUpdateDocument}
          />
        );
      case "engineering-corporate":
      default:
        return (
          <EngineeringCorporateTemplate
            document={targetDoc}
            theme={resolvedTheme}
            isEditable={editable}
            onUpdateDocument={onUpdateDocument}
          />
        );
    }
  };

  const setPages: {
    type: DocumentType;
    label: string;
    badge: string;
    templateName: string;
    isUploadedDocx: boolean;
    doc: InvoiceDocument;
  }[] = [
    {
      type: "quotation",
      label: "1 of 3 — Quotation",
      badge: completeSet.quotation.quotationNo,
      templateName: getThemeForType("quotation").name,
      isUploadedDocx: Boolean(getThemeForType("quotation").isCustomImported),
      doc: completeSet.quotation,
    },
    {
      type: "invoice",
      label: "2 of 3 — Tax Invoice",
      badge: completeSet.invoice.invoiceNo,
      templateName: getThemeForType("invoice").name,
      isUploadedDocx: Boolean(getThemeForType("invoice").isCustomImported),
      doc: completeSet.invoice,
    },
    {
      type: "dc",
      label: "3 of 3 — Delivery Challan",
      badge: completeSet.dc.dcNo,
      templateName: getThemeForType("dc").name,
      isUploadedDocx: Boolean(getThemeForType("dc").isCustomImported),
      doc: completeSet.dc,
    },
  ];

  const activeSingleDoc =
    previewMode === "invoice"
      ? completeSet.invoice
      : previewMode === "dc"
      ? completeSet.dc
      : completeSet.quotation;

  const activeSingleTheme =
    previewMode !== "set" ? getThemeForType(previewMode) : null;

  return (
    <div
      id="preview-panel-root"
      className="flex flex-col h-full min-h-0 bg-[#EEF2F5] overflow-hidden print-visible-container"
    >
      {/* Clean Preview Bar: Document Tabs on Left, Share/Print/Zoom on Right */}
      <div className="flex items-center justify-between gap-2 px-3 sm:px-5 py-2 border-b border-[#E4E9EE] bg-white select-none shrink-0 overflow-x-auto no-print">
        {/* Document Switcher Pills */}
        <div className="flex items-center bg-[#F4F7F8] p-1 rounded-xl border border-[#E4E9EE] text-xs gap-1 shrink-0">
          <button
            type="button"
            id="preview-tab-quotation"
            onClick={() => onChangePreviewMode("quotation")}
            className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg whitespace-nowrap transition ${
              previewMode === "quotation"
                ? "bg-[#073B3A] text-white font-semibold shadow-2xs"
                : "text-[#5B6777] hover:text-slate-900 font-medium"
            }`}
          >
            <FileText className="w-3.5 h-3.5 hidden sm:block" />
            <span>Quotation</span>
            <span className="hidden md:inline font-mono text-[10.5px] opacity-80">
              {completeSet.quotation.quotationNo}
            </span>
          </button>

          <button
            type="button"
            id="preview-tab-invoice"
            onClick={() => onChangePreviewMode("invoice")}
            className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg whitespace-nowrap transition ${
              previewMode === "invoice"
                ? "bg-[#073B3A] text-white font-semibold shadow-2xs"
                : "text-[#5B6777] hover:text-slate-900 font-medium"
            }`}
          >
            <Receipt className="w-3.5 h-3.5 hidden sm:block" />
            <span>Invoice</span>
            <span className="hidden md:inline font-mono text-[10.5px] opacity-80">
              {completeSet.invoice.invoiceNo}
            </span>
          </button>

          <button
            type="button"
            id="preview-tab-dc"
            onClick={() => onChangePreviewMode("dc")}
            className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg whitespace-nowrap transition ${
              previewMode === "dc"
                ? "bg-[#073B3A] text-white font-semibold shadow-2xs"
                : "text-[#5B6777] hover:text-slate-900 font-medium"
            }`}
          >
            <Truck className="w-3.5 h-3.5 hidden sm:block" />
            <span>Challan</span>
            <span className="hidden md:inline font-mono text-[10.5px] opacity-80">
              {completeSet.dc.dcNo}
            </span>
          </button>

          <button
            type="button"
            id="preview-tab-set"
            onClick={() => onChangePreviewMode("set")}
            className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg whitespace-nowrap transition ${
              previewMode === "set"
                ? "bg-[#073B3A] text-white font-semibold shadow-2xs"
                : "text-[#5B6777] hover:text-slate-900 font-medium"
            }`}
          >
            <Layers className="w-3.5 h-3.5 hidden sm:block" />
            <span>All 3</span>
          </button>
        </div>

        {/* Contextual Preview Tools: WhatsApp, Print & Zoom */}
        <div className="flex items-center gap-1.5 shrink-0">
          {onOpenWhatsApp && (
            <button
              type="button"
              id="whatsapp-share-btn"
              onClick={onOpenWhatsApp}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#F4F7F8] hover:bg-[#EAF8F3] border border-[#E4E9EE] text-slate-700 hover:text-[#073B3A] text-xs font-medium transition"
              title="Share via WhatsApp"
            >
              <Share2 className="w-3.5 h-3.5 text-[#109E78]" />
              <span className="hidden xl:inline">WhatsApp</span>
            </button>
          )}

          {onPrint && (
            <button
              type="button"
              id="print-btn"
              onClick={onPrint}
              className="p-1.5 rounded-xl bg-[#F4F7F8] hover:bg-slate-200/70 border border-[#E4E9EE] text-slate-700 transition"
              title="Print Document"
            >
              <Printer className="w-3.5 h-3.5" />
            </button>
          )}

          <div className="hidden sm:flex items-center bg-[#F4F7F8] rounded-xl px-1 py-0.5 border border-[#E4E9EE] text-xs">
            <button
              type="button"
              onClick={() =>
                setManualZoom(Math.max(0.3, +(zoom - 0.08).toFixed(2)))
              }
              className="p-1 hover:bg-white rounded-lg text-slate-600 hover:text-slate-900 transition"
              title="Zoom Out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setManualZoom(null)}
              className="px-1.5 font-mono font-semibold text-[11px] text-slate-700 hover:text-[#0D6E66]"
              title="Reset Auto Fit"
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              onClick={() =>
                setManualZoom(Math.min(1.25, +(zoom + 0.08).toFixed(2)))
              }
              className="p-1 hover:bg-white rounded-lg text-slate-600 hover:text-slate-900 transition"
              title="Zoom In"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Spacious A4 Canvas Viewport */}
      <div
        ref={viewportRef}
        className="flex-1 min-h-0 overflow-auto px-2.5 py-4 sm:p-6 pb-24 lg:pb-8 print-visible-container"
      >
        {!hasAnyUploadedTemplate ? (
          <div className="max-w-md mx-auto my-10 rounded-3xl bg-white border border-[#DCE6EC] p-8 text-center space-y-5 shadow-sm no-print">
            <div className="w-14 h-14 rounded-2xl bg-[#EAF8F3] text-[#0D6E66] flex items-center justify-center mx-auto">
              <UploadCloud className="w-7 h-7" />
            </div>
            <div className="space-y-1.5">
              <h3 className="font-outfit text-lg font-bold text-slate-900">
                Upload Your Word (.docx) Template
              </h3>
              <p className="text-xs text-[#5B6777] leading-relaxed">
                This app works directly on your own company&rsquo;s Word file.
                Upload your Quotation, Invoice, or Delivery Challan (.docx) file
                once — it will appear here and sync automatically to your phone.
              </p>
            </div>

            {onQuickUploadDocx && (
              <label className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#0D6E66] hover:bg-[#095952] text-white font-semibold text-xs shadow-sm cursor-pointer transition">
                <input
                  type="file"
                  accept=".docx,.doc"
                  disabled={isUploading}
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (!file) return;
                    setIsUploading(true);
                    try {
                      const targetType: DocumentType =
                        previewMode === "set" ? "quotation" : previewMode;
                      await onQuickUploadDocx(file, targetType);
                    } finally {
                      setIsUploading(false);
                    }
                  }}
                  className="hidden"
                />
                {isUploading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Uploading Template...</span>
                  </>
                ) : (
                  <>
                    <UploadCloud className="w-4 h-4" />
                    <span>Choose Word (.docx) File</span>
                  </>
                )}
              </label>
            )}
          </div>
        ) : (
          <div
            className="mx-auto print-visible-container"
            style={{ width: `calc(210mm * ${zoom})` }}
          >
            <div
              id="invoice-document-canvas"
              className="transition-transform duration-200 origin-top-left"
              style={{ transform: `scale(${zoom})`, width: "210mm" }}
            >
              {previewMode === "set" ? (
                <div
                  id="complete-set-export-container"
                  className="space-y-8 print:space-y-0"
                >
                  {setPages.map((entry) => (
                    <div key={entry.type} className="space-y-1.5 print:space-y-0">
                      <div className="flex items-center justify-between px-1 text-[11px] font-semibold text-slate-500 no-print">
                        <span>{entry.label}</span>
                        <span className="font-mono text-[#0D6E66]">
                          {entry.badge}
                        </span>
                      </div>
                      {renderSingleDoc(entry.doc, isEditable)}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="print:space-y-0">
                  {renderSingleDoc(activeSingleDoc, isEditable)}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Offscreen Complete Set Render Container for 1-click 3-page PDF export when viewing a single tab */}
      {previewMode !== "set" && (
        <div
          id="complete-set-offscreen-container"
          aria-hidden="true"
          className="no-print"
          style={{
            position: "fixed",
            left: "-10000px",
            top: 0,
            pointerEvents: "none",
            opacity: 0,
            zIndex: -50,
          }}
        >
          {setPages.map((entry) => (
            <div key={`export_${entry.type}`}>
              {renderSingleDoc(entry.doc, false)}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
