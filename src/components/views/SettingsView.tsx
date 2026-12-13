"use client";

import React, { useState, useEffect } from "react";
import {
  CompanyProfile,
  InvoiceDocument,
  PreviewMode,
  TemplateTheme,
} from "@/types";
import { normalizeManualReferenceNumber } from "@/lib/sequence-manager";
import {
  getCurrentUser,
  signInWithGoogle,
  signOutUser,
} from "@/lib/firebase";
import {
  Settings,
  Link2,
  Cloud,
  Building2,
  Layers,
  Trash2,
  ScrollText,
  RefreshCw,
} from "lucide-react";
import {
  AppLogEntry,
  fetchCloudLogs,
  clearCloudLogs,
} from "@/lib/logger";

interface SettingsViewProps {
  document: InvoiceDocument;
  companies: CompanyProfile[];
  templates: TemplateTheme[];
  activeCompany: CompanyProfile;
  activeTemplate: TemplateTheme;
  previewMode: PreviewMode;
  savedCount: number;
  onSelectCompany: (companyId: string) => void;
  onSelectTemplate: (templateId: string) => void;
  onSelectCurrency: (currencyCode: string) => void;
  onChangePreviewMode: (mode: PreviewMode) => void;
  onUpdateReferenceNumbers: (refs: {
    quotationNo?: string;
    invoiceNo?: string;
    dcNo?: string;
  }) => void;
  onResetWorkspace?: () => Promise<void>;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  document: doc,
  companies,
  templates,
  activeCompany,
  activeTemplate,
  previewMode,
  savedCount,
  onSelectCompany,
  onSelectTemplate,
  onSelectCurrency,
  onChangePreviewMode,
  onUpdateReferenceNumbers,
  onResetWorkspace,
}) => {
  const [user, setUser] = useState<any>(null);
  const [isResetting, setIsResetting] = useState<boolean>(false);
  const [logs, setLogs] = useState<AppLogEntry[]>([]);
  const [isLoadingLogs, setIsLoadingLogs] = useState<boolean>(false);

  const customTemplates = templates.filter((t) => Boolean(t.isCustomImported));

  const loadLogs = async () => {
    setIsLoadingLogs(true);
    try {
      const list = await fetchCloudLogs();
      setLogs(list);
    } finally {
      setIsLoadingLogs(false);
    }
  };

  useEffect(() => {
    setUser(getCurrentUser());
    loadLogs();
    const handleAuthChange = () => setUser(getCurrentUser());
    window.addEventListener("auth_state_changed", handleAuthChange);
    return () =>
      window.removeEventListener("auth_state_changed", handleAuthChange);
  }, []);

  return (
    <div className="flex-1 overflow-y-auto overflow-x-hidden">
      <div className="max-w-4xl mx-auto px-4 sm:px-8 pt-6 sm:pt-8 pb-24 lg:pb-10 space-y-5 sm:space-y-6">
        {/* Header */}
        <div>
          <h1 className="font-outfit text-2xl font-bold text-slate-900 tracking-tight">
            Workspace Settings
          </h1>
          <p className="text-sm text-[#5B6777] mt-0.5">
            Configure separate reference number sequences (QT / INV / DC),
            currency formatting, active business profile and workspace reset.
          </p>
        </div>

        {/* 1. Independent Reference Number Sequences & Document Defaults */}
        <div className="rounded-2xl bg-white border border-[#E4E9EE] p-6 space-y-5">
          <div className="flex items-center gap-2">
            <Link2 className="w-4 h-4 text-[#0D6E66]" />
            <h2 className="font-outfit text-base font-bold text-slate-900">
              Independent Reference Number Sequences
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1.5">
                Quotation Ref #
              </label>
              <input
                type="text"
                value={doc.quotationNo}
                onChange={(e) =>
                  onUpdateReferenceNumbers({ quotationNo: e.target.value })
                }
                onBlur={(e) =>
                  onUpdateReferenceNumbers({
                    quotationNo: normalizeManualReferenceNumber(
                      "quotation",
                      e.target.value
                    ),
                  })
                }
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F4F7F8] border border-[#E4E9EE] font-mono font-semibold text-slate-900 focus:outline-none focus:bg-white focus:border-[#0D6E66]"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1.5">
                Invoice Ref #
              </label>
              <input
                type="text"
                value={doc.invoiceNo}
                onChange={(e) =>
                  onUpdateReferenceNumbers({ invoiceNo: e.target.value })
                }
                onBlur={(e) =>
                  onUpdateReferenceNumbers({
                    invoiceNo: normalizeManualReferenceNumber(
                      "invoice",
                      e.target.value
                    ),
                  })
                }
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F4F7F8] border border-[#E4E9EE] font-mono font-semibold text-slate-900 focus:outline-none focus:bg-white focus:border-[#0D6E66]"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1.5">
                Delivery Challan Ref #
              </label>
              <input
                type="text"
                value={doc.dcNo}
                onChange={(e) =>
                  onUpdateReferenceNumbers({ dcNo: e.target.value })
                }
                onBlur={(e) =>
                  onUpdateReferenceNumbers({
                    dcNo: normalizeManualReferenceNumber("dc", e.target.value),
                  })
                }
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F4F7F8] border border-[#E4E9EE] font-mono font-semibold text-slate-900 focus:outline-none focus:bg-white focus:border-[#0D6E66]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs pt-2 border-t border-slate-100">
            <div>
              <label className="block font-semibold text-slate-700 mb-1.5">
                Default Currency
              </label>
              <select
                value={doc.currency.code}
                onChange={(e) => onSelectCurrency(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F4F7F8] border border-[#E4E9EE] font-semibold text-slate-900 focus:outline-none focus:bg-white focus:border-[#0D6E66]"
              >
                <option value="PKR">PKR (Rs.) — Lakhs & Crores</option>
                <option value="USD">USD ($) — International</option>
                <option value="EUR">EUR (€) — International</option>
                <option value="AED">AED — UAE Dirham</option>
                <option value="SAR">SAR — Saudi Riyal</option>
                <option value="GBP">GBP (£) — British Pound</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1.5">
                Default Preview Tab
              </label>
              <select
                value={previewMode}
                onChange={(e) =>
                  onChangePreviewMode(e.target.value as PreviewMode)
                }
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F4F7F8] border border-[#E4E9EE] font-semibold text-slate-900 focus:outline-none focus:bg-white focus:border-[#0D6E66]"
              >
                <option value="set">Complete Set (All 3 Pages)</option>
                <option value="quotation">Commercial Quotation</option>
                <option value="invoice">Tax Invoice</option>
                <option value="dc">Delivery Challan (DC)</option>
              </select>
            </div>
          </div>
        </div>

        {/* 2. Active Business & Template Binding */}
        <div className="rounded-2xl bg-white border border-[#E4E9EE] p-6 space-y-5">
          <div className="flex items-center gap-2">
            <Settings className="w-4 h-4 text-[#0D6E66]" />
            <h2 className="font-outfit text-base font-bold text-slate-900">
              Active Profile & Layout
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="font-semibold text-slate-700 mb-1.5 flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-[#0D6E66]" />
                <span>Active Company Profile</span>
              </label>
              {companies.length > 0 ? (
                <select
                  value={activeCompany.id}
                  onChange={(e) => onSelectCompany(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F4F7F8] border border-[#E4E9EE] font-semibold text-slate-900 focus:outline-none focus:bg-white focus:border-[#0D6E66]"
                >
                  {companies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              ) : (
                <div className="px-3.5 py-2.5 rounded-xl bg-[#F4F7F8] border border-[#E4E9EE] text-slate-500">
                  No companies added yet
                </div>
              )}
            </div>

            <div>
              <label className="font-semibold text-slate-700 mb-1.5 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-[#0D6E66]" />
                <span>Uploaded Document Template</span>
              </label>
              {customTemplates.length > 0 ? (
                <select
                  value={
                    activeTemplate.isCustomImported
                      ? activeTemplate.id
                      : customTemplates[0].id
                  }
                  onChange={(e) => onSelectTemplate(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F4F7F8] border border-[#E4E9EE] font-semibold text-slate-900 focus:outline-none focus:bg-white focus:border-[#0D6E66]"
                >
                  {customTemplates.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              ) : (
                <div className="px-3.5 py-2.5 rounded-xl bg-[#F4F7F8] border border-[#E4E9EE] text-slate-500">
                  No templates uploaded yet
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 3. Automatic Cross-Device Cloud Sync */}
        <div className="rounded-2xl bg-white border border-[#E4E9EE] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Cloud className="w-4 h-4 text-[#109E78]" />
              <h2 className="font-outfit text-base font-bold text-slate-900">
                Automatic Cloud Sync (Laptop &amp; Mobile)
              </h2>
            </div>
            <p className="text-xs text-[#5B6777]">
              Your uploaded templates ({customTemplates.length}), companies (
              {companies.length}), saved sets ({savedCount}), and reference
              numbers sync automatically to the cloud — no sign-in needed.
              Anything you upload on laptop shows up immediately on your phone.
            </p>
          </div>

          <span className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#EAF8F3] border border-[#C5EBE0] text-[#073B3A] font-semibold text-xs shrink-0">
            <Cloud className="w-3.5 h-3.5 text-[#0D6E66]" />
            <span>Auto-Sync Active</span>
          </span>
        </div>

        {/* 4. Activity Logs (Saved in Cloud DB for 2 Days, Then Auto-Deleted) */}
        <div className="rounded-2xl bg-white border border-[#E4E9EE] p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <ScrollText className="w-4 h-4 text-[#0D6E66]" />
                <h2 className="font-outfit text-base font-bold text-slate-900">
                  Activity Logs (Auto-Deleted After 2 Days)
                </h2>
              </div>
              <p className="text-xs text-[#5B6777]">
                Every upload, cloud sync, voice command, prompt, save, and PDF
                export is logged in the cloud database and automatically deleted
                after 48 hours.
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={loadLogs}
                disabled={isLoadingLogs}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F4F7F8] hover:bg-[#EAF0F2] border border-[#E4E9EE] text-slate-700 font-semibold text-xs transition disabled:opacity-50"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${isLoadingLogs ? "animate-spin" : ""}`}
                />
                <span>Refresh</span>
              </button>
              {logs.length > 0 && (
                <button
                  type="button"
                  onClick={async () => {
                    await clearCloudLogs();
                    setLogs([]);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 font-semibold text-xs transition"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear</span>
                </button>
              )}
            </div>
          </div>

          {logs.length === 0 ? (
            <div className="rounded-xl bg-[#F8FAFB] border border-[#E4E9EE] py-6 px-4 text-center text-xs text-slate-500">
              {isLoadingLogs
                ? "Loading logs..."
                : "No logs in the last 48 hours yet."}
            </div>
          ) : (
            <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 rounded-xl border border-[#E4E9EE] bg-[#FBFDFE]">
              {logs.slice(0, 60).map((entry) => {
                const levelStyle =
                  entry.level === "error"
                    ? "bg-rose-100 text-rose-700"
                    : entry.level === "warn"
                    ? "bg-amber-100 text-amber-800"
                    : "bg-[#EAF8F3] text-[#073B3A]";
                const timeStr = new Date(entry.timestamp).toLocaleString(
                  undefined,
                  {
                    month: "short",
                    day: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                    second: "2-digit",
                  }
                );
                return (
                  <div
                    key={entry.id}
                    className="px-3.5 py-2.5 text-xs space-y-1"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`px-1.5 py-0.5 rounded font-mono text-[10px] font-bold uppercase ${levelStyle}`}
                        >
                          {entry.category}
                        </span>
                        <span className="font-mono text-[10.5px] text-slate-500">
                          {entry.action}
                        </span>
                        {entry.device && (
                          <span className="text-[10px] text-slate-400">
                            • {entry.device}
                          </span>
                        )}
                      </div>
                      <span className="font-mono text-[10px] text-slate-400 shrink-0">
                        {timeStr}
                      </span>
                    </div>
                    <p className="text-slate-700 break-words leading-snug">
                      {entry.message}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* 5. Reset Workspace (Fresh Start) */}
        {onResetWorkspace && (
          <div className="rounded-2xl bg-white border border-rose-200 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Trash2 className="w-4 h-4 text-rose-600" />
                <h2 className="font-outfit text-base font-bold text-slate-900">
                  Fresh Start — Reset All Workspace Data
                </h2>
              </div>
              <p className="text-xs text-[#5B6777]">
                Deletes all companies, uploaded templates, and saved document
                sets, and resets reference numbers back to QT-001, INV-001, and
                DC-001.
              </p>
            </div>

            <button
              type="button"
              id="reset-workspace-btn"
              disabled={isResetting}
              onClick={async () => {
                setIsResetting(true);
                try {
                  await onResetWorkspace();
                } finally {
                  setIsResetting(false);
                }
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs shadow-sm transition shrink-0 disabled:opacity-50"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{isResetting ? "Resetting..." : "Delete All Data"}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

