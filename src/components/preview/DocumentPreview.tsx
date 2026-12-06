"use client";

import React, { useState } from "react";
import { DocumentType, InvoiceDocument, PreviewMode, TemplateTheme } from "@/types";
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
  Link2,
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
  const [zoom, setZoom] = useState<number>(0.92);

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

  const setPages: { type: DocumentType; label: string; badge: string; doc: InvoiceDocument }[] = [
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
      className="flex flex-col h-full bg-slate-200/70 border border-slate-300/80 rounded-2xl overflow-hidden shadow-md print-visible-container"
    >
      {/* Top Preview Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-slate-200 bg-white select-none no-print">
        {/* View Switcher Tabs */}
        <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs font-bold gap-1">
          <button
            type="button"
            id="preview-tab-set"
            onClick={() => onChangePreviewMode("set")}
            className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg transition ${
              previewMode === "set"
                ? "bg-slate-900 text-white shadow-sm"
                : "text-slate-600 hover:text-slate-900 hover:bg-white/70"
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Complete Set (3-in-1)</span>
          </button>

          <button
            type="button"
            id="preview-tab-quotation"
            onClick={() => onChangePreviewMode("quotation")}
            className={`flex items-center space-x-1 px-2.5 py-1.5 rounded-lg transition ${
              previewMode === "quotation"
                ? "bg-amber-400 text-slate-950 shadow-sm font-black"
                : "text-slate-600 hover:text-slate-900 hover:bg-white/70"
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Quotation</span>
          </button>

          <button
            type="button"
            id="preview-tab-invoice"
            onClick={() => onChangePreviewMode("invoice")}
            className={`flex items-center space-x-1 px-2.5 py-1.5 rounded-lg transition ${
              previewMode === "invoice"
                ? "bg-emerald-600 text-white shadow-sm font-black"
                : "text-slate-600 hover:text-slate-900 hover:bg-white/70"
            }`}
          >
            <Receipt className="w-3.5 h-3.5" />
            <span>Invoice</span>
          </button>

          <button
            type="button"
            id="preview-tab-dc"
            onClick={() => onChangePreviewMode("dc")}
            className={`flex items-center space-x-1 px-2.5 py-1.5 rounded-lg transition ${
              previewMode === "dc"
                ? "bg-sky-600 text-white shadow-sm font-black"
                : "text-slate-600 hover:text-slate-900 hover:bg-white/70"
            }`}
          >
            <Truck className="w-3.5 h-3.5" />
            <span>DC Challan</span>
          </button>
        </div>

        {/* Aligned Serial Status + Zoom Controls */}
        <div className="flex items-center space-x-2">
          <div className="hidden xl:flex items-center space-x-1.5 px-2.5 py-1 rounded-lg bg-teal-50 border border-teal-200 text-[11px] text-teal-800 font-mono font-bold">
            <Link2 className="w-3.5 h-3.5 text-teal-600" />
            <span>
              {doc.quotationNo} • {doc.invoiceNo} • {doc.dcNo}
            </span>
          </div>

          <div className="hidden md:flex items-center space-x-1 px-2 py-1 rounded-lg bg-slate-100 text-[11px] text-slate-600 font-semibold">
            <MousePointerClick className="w-3.5 h-3.5 text-slate-500" />
            <span>Click text to edit all 3</span>
          </div>

          <div className="flex items-center bg-slate-100 rounded-xl p-1 border border-slate-200 text-xs">
            <button
              type="button"
              onClick={() => setZoom((prev) => Math.max(0.55, +(prev - 0.1).toFixed(2)))}
              className="p-1 hover:bg-white rounded-lg text-slate-700 hover:text-slate-950 transition"
              title="Zoom Out"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <span className="px-2 font-mono font-bold text-xs text-slate-800">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((prev) => Math.min(1.3, +(prev + 0.1).toFixed(2)))}
              className="p-1 hover:bg-white rounded-lg text-slate-700 hover:text-slate-950 transition"
              title="Zoom In"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setZoom(1.0)}
              className="px-2 py-1 ml-0.5 hover:bg-white rounded-lg text-slate-600 hover:text-slate-950 font-bold transition flex items-center space-x-1"
              title="100% Zoom"
            >
              <Maximize2 className="w-3 h-3" />
              <span>100%</span>
            </button>
          </div>
        </div>
      </div>

      {/* Canvas Viewport */}
      <div className="flex-1 overflow-auto p-4 sm:p-7 flex justify-center items-start bg-slate-200/50 print-visible-container">
        <div
          id="invoice-document-canvas"
          className="transition-transform duration-200 origin-top"
          style={{ transform: `scale(${zoom})` }}
        >
          {previewMode === "set" ? (
            <div id="complete-set-export-container" className="space-y-8 print:space-y-0">
              {setPages.map((entry) => (
                <div key={entry.type} className="space-y-2 print:space-y-0">
                  <div className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-bold shadow no-print">
                    <span>{entry.label}</span>
                    <span className="font-mono text-amber-300">
                      Aligned Serial: {entry.badge}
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

      {/* Offscreen Complete Set Render Container when viewing a single tab,
          ensuring 1-click "Download Complete Set PDF (3-in-1)" always works in one go! */}
      {previewMode !== "set" && (
        <div
          id="complete-set-export-container"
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
            <div key={`export_${entry.type}`}>{renderSingleDoc(entry.doc, false)}</div>
          ))}
        </div>
      )}
    </div>
  );
};
