"use client";

import React, { useState, useEffect } from "react";
import { DocumentType, InvoiceDocument } from "@/types";
import { generateWhatsAppMessage, openWhatsAppShare } from "@/lib/export-utils";
import { X, Send, Copy, Check, MessageSquare } from "lucide-react";

interface WhatsAppModalProps {
  isOpen: boolean;
  onClose: () => void;
  document: InvoiceDocument;
}

export const WhatsAppModal: React.FC<WhatsAppModalProps> = ({
  isOpen,
  onClose,
  document: doc,
}) => {
  const [copied, setCopied] = useState(false);
  const [shareMode, setShareMode] = useState<"set" | DocumentType>("set");
  const [customPhone, setCustomPhone] = useState(
    doc.client.phone || doc.client.whatsapp || ""
  );

  useEffect(() => {
    setCustomPhone(doc.client.phone || doc.client.whatsapp || "");
  }, [doc.client.phone, doc.client.whatsapp, isOpen]);

  if (!isOpen) return null;

  const message = generateWhatsAppMessage(doc, shareMode);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (e) {}
  };

  const handleSend = () => {
    openWhatsAppShare(doc, customPhone, shareMode);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
      <div className="relative w-full max-w-xl rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50">
          <div className="flex items-center space-x-2">
            <MessageSquare className="w-5 h-5 text-emerald-600" />
            <h2 className="text-lg font-bold text-slate-900">
              Share via WhatsApp (Serial #{doc.serialNumber})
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
        <div className="p-6 space-y-4 text-xs">
          {/* Format Mode Selector */}
          <div>
            <label className="block text-slate-700 font-bold mb-1.5">
              Select Document Summary to Share:
            </label>
            <div className="grid grid-cols-4 gap-1.5 bg-slate-100 p-1 rounded-xl font-bold">
              {[
                { id: "set", label: "Complete Set" },
                { id: "quotation", label: "Quotation" },
                { id: "invoice", label: "Tax Invoice" },
                { id: "dc", label: "DC Challan" },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setShareMode(m.id as any)}
                  className={`py-1.5 px-2 rounded-lg transition text-center ${
                    shareMode === m.id
                      ? "bg-emerald-600 text-white shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-slate-700 font-bold mb-1">
              Recipient WhatsApp Number
            </label>
            <input
              type="text"
              value={customPhone}
              onChange={(e) => setCustomPhone(e.target.value)}
              placeholder="e.g. +923214455667"
              className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-semibold focus:outline-none focus:bg-white focus:border-emerald-500 font-mono text-sm"
            />
          </div>

          <div>
            <div className="flex justify-between items-center mb-1">
              <label className="text-slate-700 font-bold">
                Formatted Message Preview:
              </label>
              <button
                type="button"
                onClick={handleCopy}
                className="text-emerald-700 hover:text-emerald-800 font-bold flex items-center space-x-1"
              >
                {copied ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copied ? "Copied!" : "Copy Text"}</span>
              </button>
            </div>
            <pre className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 font-mono text-xs max-h-52 overflow-y-auto whitespace-pre-wrap leading-relaxed">
              {message}
            </pre>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex justify-end space-x-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-200 text-slate-700 font-bold"
          >
            Close
          </button>
          <button
            type="button"
            onClick={handleSend}
            className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center space-x-1.5 shadow"
          >
            <Send className="w-4 h-4" />
            <span>Open WhatsApp Chat</span>
          </button>
        </div>
      </div>
    </div>
  );
};
