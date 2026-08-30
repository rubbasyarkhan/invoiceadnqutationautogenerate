"use client";

import React, { useState } from "react";
import { InvoiceDocument } from "@/types";
import { formatCurrency } from "@/lib/math-engine";
import { X, History, Search, FileText, Trash2, ArrowUpRight, CheckCircle2 } from "lucide-react";

interface HistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  documents: InvoiceDocument[];
  onLoadDocument: (doc: InvoiceDocument) => void;
  onDeleteDocument: (docId: string) => Promise<void>;
  onConvertToInvoice: (doc: InvoiceDocument) => void;
}

export const DocumentHistoryModal: React.FC<HistoryModalProps> = ({
  isOpen,
  onClose,
  documents,
  onLoadDocument,
  onDeleteDocument,
  onConvertToInvoice,
}) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<"all" | "quotation" | "invoice">("all");

  if (!isOpen) return null;

  const filteredDocs = documents.filter((doc) => {
    const matchesSearch =
      doc.docNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (doc.client.companyName || doc.client.name).toLowerCase().includes(searchQuery.toLowerCase()) ||
      doc.company.name.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesType = typeFilter === "all" || doc.type === typeFilter;

    return matchesSearch && matchesType;
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
      <div className="relative w-full max-w-4xl rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50">
          <div className="flex items-center space-x-2">
            <History className="w-5 h-5 text-indigo-600" />
            <h2 className="text-lg font-bold text-slate-900">
              Saved Quotations & Invoices ({documents.length})
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 hover:bg-slate-200 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Filters */}
        <div className="p-4 border-b border-slate-200 bg-slate-50/50 flex flex-wrap gap-3 items-center justify-between">
          <div className="relative flex-1 min-w-[240px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by client name, doc number, or company..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div className="flex bg-slate-200 rounded-xl p-1 text-xs font-bold">
            <button
              type="button"
              onClick={() => setTypeFilter("all")}
              className={`px-3 py-1 rounded-lg transition ${
                typeFilter === "all" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"
              }`}
            >
              All ({documents.length})
            </button>
            <button
              type="button"
              onClick={() => setTypeFilter("quotation")}
              className={`px-3 py-1 rounded-lg transition ${
                typeFilter === "quotation" ? "bg-amber-400 text-slate-950 shadow-sm" : "text-slate-600"
              }`}
            >
              Quotations
            </button>
            <button
              type="button"
              onClick={() => setTypeFilter("invoice")}
              className={`px-3 py-1 rounded-lg transition ${
                typeFilter === "invoice" ? "bg-emerald-500 text-white shadow-sm" : "text-slate-600"
              }`}
            >
              Invoices
            </button>
          </div>
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto p-6 space-y-3">
          {filteredDocs.length === 0 ? (
            <div className="py-12 text-center text-slate-400 text-xs">
              <FileText className="w-10 h-10 mx-auto mb-2 opacity-40 text-slate-400" />
              <p>No saved documents found.</p>
            </div>
          ) : (
            filteredDocs.map((doc) => (
              <div
                key={doc.id}
                className="p-4 rounded-2xl bg-white border border-slate-200 hover:border-indigo-400 transition flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm"
              >
                <div>
                  <div className="flex items-center space-x-2">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                        doc.type === "quotation"
                          ? "bg-amber-100 text-amber-900 border border-amber-300"
                          : "bg-emerald-100 text-emerald-900 border border-emerald-300"
                      }`}
                    >
                      {doc.type}
                    </span>
                    <span className="font-mono font-bold text-sm text-slate-900">
                      {doc.docNumber}
                    </span>
                    <span className="text-xs text-slate-400">• {doc.issueDate}</span>
                  </div>

                  <p className="font-bold text-sm text-slate-800 mt-1">
                    Buyer: {doc.client.companyName || doc.client.name}
                  </p>
                  <p className="text-xs text-slate-500">
                    From: {doc.company.name} | Items: {doc.items.length}
                  </p>
                </div>

                <div className="flex items-center justify-between sm:justify-end space-x-3">
                  <div className="text-right">
                    <span className="text-xs text-slate-400 block">Grand Total</span>
                    <span className="font-mono font-black text-base text-slate-900">
                      {formatCurrency(doc.grandTotal, doc.currency)}
                    </span>
                  </div>

                  <div className="flex items-center space-x-1.5 pl-2 border-l border-slate-200">
                    <button
                      type="button"
                      onClick={() => {
                        onLoadDocument(doc);
                        onClose();
                      }}
                      className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition shadow"
                    >
                      Open
                    </button>

                    {doc.type === "quotation" && (
                      <button
                        type="button"
                        onClick={() => {
                          onConvertToInvoice(doc);
                          onClose();
                        }}
                        className="px-2.5 py-1.5 rounded-xl bg-emerald-100 hover:bg-emerald-200 text-emerald-900 text-xs font-bold transition"
                        title="Convert to Tax Invoice"
                      >
                        Convert
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onDeleteDocument(doc.id)}
                      className="p-1.5 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                      title="Delete"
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
