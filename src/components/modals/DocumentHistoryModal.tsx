"use client";

import React, { useState } from "react";
import { InvoiceDocument, PreviewMode } from "@/types";
import { formatCurrency } from "@/lib/math-engine";
import { X, History, Search, FileText, Trash2, Layers } from "lucide-react";

interface HistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  documents: InvoiceDocument[];
  onLoadDocument: (doc: InvoiceDocument, targetMode?: PreviewMode) => void;
  onDeleteDocument: (docId: string) => Promise<void>;
}

export const DocumentHistoryModal: React.FC<HistoryModalProps> = ({
  isOpen,
  onClose,
  documents,
  onLoadDocument,
  onDeleteDocument,
}) => {
  const [searchQuery, setSearchQuery] = useState("");

  if (!isOpen) return null;

  const filteredDocs = documents.filter((doc) => {
    const q = searchQuery.toLowerCase();
    return (
      (doc.serialNumber || "").toLowerCase().includes(q) ||
      (doc.quotationNo || "").toLowerCase().includes(q) ||
      (doc.invoiceNo || "").toLowerCase().includes(q) ||
      (doc.dcNo || "").toLowerCase().includes(q) ||
      doc.docNumber.toLowerCase().includes(q) ||
      (doc.client.companyName || doc.client.name).toLowerCase().includes(q) ||
      doc.company.name.toLowerCase().includes(q)
    );
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
      <div className="relative w-full max-w-4xl rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50">
          <div className="flex items-center space-x-2">
            <History className="w-5 h-5 text-teal-700" />
            <h2 className="text-lg font-bold text-slate-900">
              Saved Document Sets — Quotation, Invoice & DC ({documents.length})
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 hover:bg-slate-200 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search */}
        <div className="p-4 border-b border-slate-200 bg-slate-50/50">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by aligned serial #, QT/INV/DC number, client name, or company..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-teal-600"
            />
          </div>
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto p-6 space-y-3">
          {filteredDocs.length === 0 ? (
            <div className="py-12 text-center text-slate-400 text-xs">
              <FileText className="w-10 h-10 mx-auto mb-2 opacity-40 text-slate-400" />
              <p>No saved document sets found.</p>
            </div>
          ) : (
            filteredDocs.map((doc) => (
              <div
                key={doc.id}
                className="p-4 rounded-2xl bg-white border border-slate-200 hover:border-teal-500 transition flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-sm"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded bg-slate-900 text-white text-[10px] font-mono font-bold">
                      SET #{doc.serialNumber}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-mono font-bold">
                      {doc.quotationNo}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-900 border border-emerald-300 text-[10px] font-mono font-bold">
                      {doc.invoiceNo}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-sky-100 text-sky-900 border border-sky-300 text-[10px] font-mono font-bold">
                      {doc.dcNo}
                    </span>
                    <span className="text-xs text-slate-400">• {doc.issueDate}</span>
                  </div>

                  <p className="font-bold text-sm text-slate-800">
                    Buyer: {doc.client.companyName || doc.client.name}
                  </p>
                  <p className="text-xs text-slate-500">
                    From: {doc.company.name} | Items: {doc.items.length} | Total Qty:{" "}
                    {doc.totalQuantity ||
                      doc.items.reduce((s, i) => s + (Number(i.quantity) || 0), 0)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between lg:justify-end gap-3">
                  <div className="text-right">
                    <span className="text-[11px] text-slate-400 block">
                      Set Value
                    </span>
                    <span className="font-mono font-black text-base text-slate-900">
                      {formatCurrency(doc.grandTotal, doc.currency)}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 pl-2 border-l border-slate-200">
                    <button
                      type="button"
                      onClick={() => {
                        onLoadDocument(doc, "set");
                        onClose();
                      }}
                      className="px-3 py-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold transition shadow flex items-center space-x-1"
                    >
                      <Layers className="w-3.5 h-3.5" />
                      <span>Open Set (All 3)</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        onLoadDocument(doc, "quotation");
                        onClose();
                      }}
                      className="px-2.5 py-1.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 text-xs font-bold transition"
                    >
                      Quote
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        onLoadDocument(doc, "invoice");
                        onClose();
                      }}
                      className="px-2.5 py-1.5 rounded-xl bg-emerald-100 hover:bg-emerald-200 text-emerald-950 text-xs font-bold transition"
                    >
                      Invoice
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        onLoadDocument(doc, "dc");
                        onClose();
                      }}
                      className="px-2.5 py-1.5 rounded-xl bg-sky-100 hover:bg-sky-200 text-sky-950 text-xs font-bold transition"
                    >
                      DC
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeleteDocument(doc.id)}
                      className="p-1.5 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                      title="Delete Set"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
