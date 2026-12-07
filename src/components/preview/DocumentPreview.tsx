"use client";

import React, { useState } from "react";
import {
  DocumentType,
  InvoiceDocument,
  PreviewMode,
  TemplateTheme,
} from "@/types";
import { getCompleteDocumentSet } from "@/lib/math-engine";
import { EngineeringCorporateTemplate } from "../templates/EngineeringCorporateTemplate";
import { ModernMinimalTemplate } from "../templates/ModernMinimalTemplate";
import { ClassicBorderedTemplate } from "../templates/ClassicBorderedTemplate";
import { CompactTableTemplate } from "../templates/CompactTableTemplate";
import {
  ZoomIn,
  ZoomOut,
  Maximize2,
  MousePointerClick,
  Layers,
  FileText,
  Receipt,
  Truck,
} from "lucide-react";

interface DocumentPreviewProps {
  document: InvoiceDocument;
  theme: TemplateTheme;
  previewMode: PreviewMode;
  onChangePreviewMode: (mode: PreviewMode) => void;
  isEditable?: boolean;
  onUpdateDocument?: (doc: InvoiceDocument) => void;
}

export const DocumentPreview: React.FC<DocumentPreviewProps> = ({
  document: doc,
  theme,
  previewMode,
  onChangePreviewMode,
  isEditable = true,
  onUpdateDocument,
}) => {
  const [zoom, setZoom] = useState<number>(0.76);

  const completeSet = getCompleteDocumentSet(doc);

  const renderSingleDoc = (targetDoc: InvoiceDocument, editable: boolean) => {
    switch (theme.layout) {
      case "modern-minimal":
        return (
          <ModernMinimalTemplate
            document={targetDoc}
            theme={theme}
            isEditable={editable}
            onUpdateDocument={onUpdateDocument}
          />
        );
      case "classic-bordered":
        return (
          <ClassicBorderedTemplate
            document={targetDoc}
            theme={theme}
            isEditable={editable}
            onUpdateDocument={onUpdateDocument}
          />
        );
      case "compact-table":
        return (
          <CompactTableTemplate
            document={targetDoc}
            theme={theme}
            isEditable={editable}
            onUpdateDocument={onUpdateDocument}
          />
        );
      case "engineering-corporate":
      case "custom-imported":
      default:
        return (
          <EngineeringCorporateTemplate
            document={targetDoc}
            theme={theme}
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
    doc: InvoiceDocument;
  }[] = [
    {
      type: "quotation",
      label: "1/3 • Commercial Quotation",
      badge: completeSet.quotation.quotationNo,
      doc: completeSet.quotation,
    },
    {
      type: "invoice",
      label: "2/3 • Tax Invoice",
      badge: completeSet.invoice.invoiceNo,
      doc: completeSet.invoice,
    },
    {
      type: "dc",
      label: "3/3 • Delivery Challan (DC)",
      badge: completeSet.dc.dcNo,
      doc: completeSet.dc,
    },
  ];

  const activeSingleDoc =
    previewMode === "invoice"
      ? completeSet.invoice
      : previewMode === "dc"
      ? completeSet.dc
      : completeSet.quotation;

  return (
    <div
      id="preview-panel-root"
      className="flex flex-col h-full min-h-0 bg-[#EEF2F5] overflow-hidden print-visible-container"
    >
      {/* Clean Top Preview Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 border-b border-[#E4E9EE] bg-white select-none shrink-0 no-print">
        {/* Document Type Switcher Pills */}
        <div className="flex items-center bg-[#F4F7F8] p-1 rounded-xl border border-[#E4E9EE] text-xs gap-1">
          <button
            type="button"
            id="preview-tab-set"
            onClick={() => onChangePreviewMode("set")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg whitespace-nowrap transition ${
              previewMode === "set"
                ? "bg-[#073B3A] text-white font-semibold shadow-sm"
                : "text-[#5B6777] hover:text-slate-900 font-medium"
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Complete Set</span>
          </button>

          <button
            type="button"
            id="preview-tab-quotation"
            onClick={() => onChangePreviewMode("quotation")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg whitespace-nowrap transition ${
              previewMode === "quotation"
                ? "bg-[#073B3A] text-white font-semibold shadow-sm"
                : "text-[#5B6777] hover:text-slate-900 font-medium"
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Quotation</span>
          </button>

          <button
            type="button"
            id="preview-tab-invoice"
            onClick={() => onChangePreviewMode("invoice")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg whitespace-nowrap transition ${
              previewMode === "invoice"
                ? "bg-[#073B3A] text-white font-semibold shadow-sm"
                : "text-[#5B6777] hover:text-slate-900 font-medium"
            }`}
          >
            <Receipt className="w-3.5 h-3.5" />
            <span>Invoice</span>
          </button>

          <button
            type="button"
            id="preview-tab-dc"
            onClick={() => onChangePreviewMode("dc")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg whitespace-nowrap transition ${
              previewMode === "dc"
                ? "bg-[#073B3A] text-white font-semibold shadow-sm"
                : "text-[#5B6777] hover:text-slate-900 font-medium"
            }`}
          >
            <Truck className="w-3.5 h-3.5" />
            <span>DC Challan</span>
          </button>
        </div>

        {/* Right Hint + Zoom */}
        <div className="flex items-center gap-2.5">
          <span className="hidden 2xl:inline-flex items-center gap-1.5 text-[11px] font-medium text-[#5B6777]">
            <MousePointerClick className="w-3.5 h-3.5 text-[#109E78]" />
            <span>Click any text on paper to edit</span>
          </span>

          <div className="flex items-center bg-[#F4F7F8] rounded-xl p-1 border border-[#E4E9EE] text-xs">
            <button
              type="button"
              onClick={() =>
                setZoom((prev) => Math.max(0.55, +(prev - 0.08).toFixed(2)))
              }
              className="p-1 hover:bg-white rounded-lg text-slate-600 hover:text-slate-900 transition"
              title="Zoom Out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="px-2 font-mono font-semibold text-xs text-slate-700">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() =>
                setZoom((prev) => Math.min(1.25, +(prev + 0.08).toFixed(2)))
              }
              className="p-1 hover:bg-white rounded-lg text-slate-600 hover:text-slate-900 transition"
              title="Zoom In"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setZoom(1.0)}
              className="px-2 py-0.5 ml-0.5 hover:bg-white rounded-lg text-slate-600 hover:text-slate-900 font-semibold transition inline-flex items-center gap-1"
              title="Reset to 100%"
            >
              <Maximize2 className="w-3 h-3" />
              <span>100%</span>
            </button>
          </div>
        </div>
      </div>

      {/* Spacious A4 Canvas Viewport */}
      <div className="flex-1 min-h-0 overflow-auto p-5 sm:p-7 print-visible-container">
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
                className="space-y-10 print:space-y-0"
              >
                {setPages.map((entry) => (
                  <div key={entry.type} className="space-y-2.5 print:space-y-0">
                    <div className="flex items-center justify-between px-4 py-2 rounded-xl bg-[#073B3A] text-white text-xs font-semibold shadow-sm no-print">
                      <span>{entry.label}</span>
                      <span className="font-mono text-[#6EE7B7]">
                        {entry.badge}
                      </span>
                    </div>
                    {renderSingleDoc(entry.doc, isEditable)}
                  </div>
                ))}
              </div>
            ) : (
              renderSingleDoc(activeSingleDoc, isEditable)
            )}
          </div>
        </div>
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
