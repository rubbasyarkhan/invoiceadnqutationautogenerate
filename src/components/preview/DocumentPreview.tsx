"use client";

import React, { useState } from "react";
import { InvoiceDocument, TemplateTheme } from "@/types";
import { EngineeringCorporateTemplate } from "../templates/EngineeringCorporateTemplate";
import { ModernMinimalTemplate } from "../templates/ModernMinimalTemplate";
import { ClassicBorderedTemplate } from "../templates/ClassicBorderedTemplate";
import { CompactTableTemplate } from "../templates/CompactTableTemplate";
import { ZoomIn, ZoomOut, Maximize2, MousePointerClick } from "lucide-react";

interface DocumentPreviewProps {
  document: InvoiceDocument;
  theme: TemplateTheme;
  isEditable?: boolean;
  onUpdateDocument?: (doc: InvoiceDocument) => void;
}

export const DocumentPreview: React.FC<DocumentPreviewProps> = ({
  document: doc,
  theme,
  isEditable = true,
  onUpdateDocument,
}) => {
  const [zoom, setZoom] = useState<number>(1.0); // 100% full crisp view for elderly legibility

  const renderTemplate = () => {
    switch (theme.layout) {
      case "modern-minimal":
        return (
          <ModernMinimalTemplate
            document={doc}
            theme={theme}
            isEditable={isEditable}
          />
        );
      case "classic-bordered":
        return (
          <ClassicBorderedTemplate
            document={doc}
            theme={theme}
          />
        );
      case "compact-table":
        return (
          <CompactTableTemplate
            document={doc}
            theme={theme}
          />
        );
      case "engineering-corporate":
      case "custom-imported":
      default:
        return (
          <EngineeringCorporateTemplate
            document={doc}
            theme={theme}
            isEditable={isEditable}
            onUpdateDocument={onUpdateDocument}
          />
        );
    }
  };

  return (
    <div className="flex flex-col h-full bg-slate-200/60 border border-slate-300/80 rounded-2xl overflow-hidden shadow-md">
      {/* Top Preview Toolbar */}
      <div className="flex items-center justify-between px-5 py-3 border-b border-slate-200 bg-white select-none">
        <div className="flex items-center space-x-2">
          <div className="flex items-center space-x-1 px-2.5 py-1 rounded-lg bg-indigo-50 border border-indigo-200 text-xs text-indigo-700 font-bold">
            <MousePointerClick className="w-3.5 h-3.5" />
            <span>Interactive Live Paper (Click any text to edit)</span>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          <div className="flex items-center bg-slate-100 rounded-xl p-1 border border-slate-200 text-xs">
            <button
              type="button"
              onClick={() => setZoom((prev) => Math.max(0.6, prev - 0.1))}
              className="p-1.5 hover:bg-white rounded-lg text-slate-700 hover:text-slate-950 transition"
              title="Zoom Out"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <span className="px-2 font-mono font-bold text-xs text-slate-800">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((prev) => Math.min(1.4, prev + 0.1))}
              className="p-1.5 hover:bg-white rounded-lg text-slate-700 hover:text-slate-950 transition"
              title="Zoom In"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setZoom(1.0)}
              className="px-2.5 py-1 ml-1 hover:bg-white rounded-lg text-slate-600 hover:text-slate-950 font-bold transition flex items-center space-x-1"
              title="100% Zoom"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              <span>100%</span>
            </button>
          </div>
        </div>
      </div>

      {/* Canvas Viewport */}
      <div className="flex-1 overflow-auto p-4 sm:p-8 flex justify-center items-start bg-slate-200/50">
        <div
          id="invoice-document-canvas"
          key={`${doc.id}_${doc.updatedAt}_${doc.subtotal}_${doc.grandTotal}_${doc.company.name}_${doc.company.address}_${doc.client.name}_${doc.client.address}_${doc.currency?.code}_${doc.issueDate}`}
          className="transition-transform duration-200 origin-top shadow-xl rounded-sm"
          style={{
            transform: `scale(${zoom})`,
          }}
        >
          {renderTemplate()}
        </div>
      </div>
    </div>
  );
};
