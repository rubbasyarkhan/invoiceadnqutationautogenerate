"use client";

import React, { useState } from "react";
import { InvoiceDocument, PreviewMode } from "@/types";
import { formatCurrency } from "@/lib/math-engine";
import {
  Search,
  FileText,
  Trash2,
  Layers,
  FilePlus2,
  Calendar,
} from "lucide-react";

interface SavedSetsViewProps {
  documents: InvoiceDocument[];
  onLoadDocument: (doc: InvoiceDocument, mode?: PreviewMode) => void;
  onDeleteDocument: (docId: string) => Promise<void>;
  onCreateNewSet: () => void;
}

export const SavedSetsView: React.FC<SavedSetsViewProps> = ({
  documents,
  onLoadDocument,
  onDeleteDocument,
  onCreateNewSet,
}) => {
  const [searchQuery, setSearchQuery] = useState("");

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
    <div className="flex-1 overflow-y-auto overflow-x-hidden">
      <div className="max-w-5xl mx-auto px-4 sm:px-8 pt-6 sm:pt-8 pb-24 lg:pb-10 space-y-5 sm:space-y-6">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-outfit text-2xl font-bold text-slate-900 tracking-tight">
              Saved Document Sets
            </h1>
            <p className="text-sm text-[#5B6777] mt-0.5">
              Access and reopen your synchronized Quotation, Tax Invoice and
              Delivery Challan sets.
            </p>
          </div>

          <button
            type="button"
            onClick={onCreateNewSet}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0D6E66] hover:bg-[#095952] text-white font-semibold text-xs shadow-sm transition self-start sm:self-auto"
          >
            <FilePlus2 className="w-4 h-4" />
            <span>Create New Set</span>
          </button>
        </div>

        {/* Search Bar */}
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by serial #, QT / INV / DC number, buyer name or company..."
            className="w-full pl-10 pr-4 py-3 rounded-2xl bg-white border border-[#E4E9EE] text-base sm:text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#0D6E66] transition"
          />
        </div>

        {/* Saved Sets List */}
        {filteredDocs.length === 0 ? (
          <div className="rounded-2xl bg-white border border-[#E4E9EE] py-16 px-6 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-[#EAF8F3] text-[#0D6E66] flex items-center justify-center mx-auto">
              <FileText className="w-6 h-6" />
            </div>
            <h2 className="font-outfit text-base font-bold text-slate-900">
              {documents.length === 0
                ? "No saved document sets yet"
                : "No matching document sets"}
            </h2>
            <p className="text-xs text-[#5B6777] max-w-sm mx-auto">
              {documents.length === 0
                ? "When you save a document set in the editor, its aligned Quotation, Tax Invoice and Delivery Challan will appear here."
                : "Try searching with a different serial number or buyer name."}
            </p>
            {documents.length === 0 && (
              <div className="pt-2">
                <button
                  type="button"
                  onClick={onCreateNewSet}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0D6E66] hover:bg-[#095952] text-white font-semibold text-xs transition"
                >
                  <FilePlus2 className="w-3.5 h-3.5" />
                  <span>Create Your First Set</span>
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {filteredDocs.map((doc) => (
              <div
                key={doc.id}
                className="p-5 rounded-2xl bg-white border border-[#E4E9EE] hover:border-[#0D6E66]/40 transition flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-md bg-[#073B3A] text-white text-[11px] font-mono font-semibold">
                      Set #{doc.serialNumber}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-[#EAF8F3] text-[#0D6E66] border border-[#C5EBE0] text-[11px] font-mono font-medium">
                      {doc.quotationNo}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-[#EAF8F3] text-[#073B3A] border border-[#C5EBE0] text-[11px] font-mono font-medium">
                      {doc.invoiceNo}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-[#EAF8F3] text-[#109E78] border border-[#C5EBE0] text-[11px] font-mono font-medium">
                      {doc.dcNo}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                      <Calendar className="w-3 h-3" />
                      <span>{doc.issueDate}</span>
                    </span>
                  </div>

                  <p className="font-semibold text-sm text-slate-900 truncate">
                    {doc.client.companyName || doc.client.name || "Unnamed Buyer"}
                  </p>
                  <p className="text-xs text-[#5B6777]">
                    From: {doc.company.name} • {doc.items.length} Line Items •{" "}
                    {doc.totalQuantity ||
                      doc.items.reduce(
                        (s, i) => s + (Number(i.quantity) || 0),
                        0
                      )}{" "}
                    Total Units
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between lg:justify-end gap-3 shrink-0">
                  <div className="text-left lg:text-right pr-2">
                    <span className="text-[11px] text-slate-400 block">
                      Total Amount
                    </span>
                    <span className="font-mono font-bold text-base text-slate-900">
                      {formatCurrency(doc.grandTotal, doc.currency)}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 pl-3 border-l border-slate-100">
                    <button
                      type="button"
                      onClick={() => onLoadDocument(doc, "set")}
                      className="px-3.5 py-2 rounded-xl bg-[#0D6E66] hover:bg-[#095952] text-white text-xs font-semibold transition flex items-center gap-1.5"
                    >
                      <Layers className="w-3.5 h-3.5" />
                      <span>Open Set</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onLoadDocument(doc, "quotation")}
                      className="px-2.5 py-2 rounded-xl bg-[#F4F7F8] hover:bg-[#EAF0F2] text-slate-700 text-xs font-semibold transition"
                    >
                      Quote
                    </button>

                    <button
                      type="button"
                      onClick={() => onLoadDocument(doc, "invoice")}
                      className="px-2.5 py-2 rounded-xl bg-[#F4F7F8] hover:bg-[#EAF0F2] text-slate-700 text-xs font-semibold transition"
                    >
                      Invoice
                    </button>

                    <button
                      type="button"
                      onClick={() => onLoadDocument(doc, "dc")}
                      className="px-2.5 py-2 rounded-xl bg-[#F4F7F8] hover:bg-[#EAF0F2] text-slate-700 text-xs font-semibold transition"
                    >
                      DC
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeleteDocument(doc.id)}
                      className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                      title="Delete Document Set"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
