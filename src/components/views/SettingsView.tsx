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
  LogIn,
  LogOut,
  Building2,
  Layers,
  Trash2,
} from "lucide-react";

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

  const customTemplates = templates.filter((t) => Boolean(t.isCustomImported));

  useEffect(() => {
    setUser(getCurrentUser());
    const handleAuthChange = () => setUser(getCurrentUser());
    window.addEventListener("auth_state_changed", handleAuthChange);
    return () =>
      window.removeEventListener("auth_state_changed", handleAuthChange);
  }, []);

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="max-w-4xl mx-auto px-5 sm:px-8 py-8 space-y-6">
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

        {/* 3. Account & Cloud Sync */}
        <div className="rounded-2xl bg-white border border-[#E4E9EE] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Cloud className="w-4 h-4 text-[#109E78]" />
              <h2 className="font-outfit text-base font-bold text-slate-900">
                Cloud Sync & Workspace Storage
              </h2>
            </div>
            <p className="text-xs text-[#5B6777]">
              {user && !user.isAnonymous
                ? `Signed in as ${user.displayName || user.email}. Document sets (${savedCount}), companies (${companies.length}), and uploaded templates (${customTemplates.length}) sync automatically.`
                : `Workspace currently holds ${savedCount} saved sets, ${companies.length} companies, and ${customTemplates.length} uploaded templates. Sign in with Google to sync across devices.`}
            </p>
          </div>

          {user && !user.isAnonymous ? (
            <button
              type="button"
              onClick={async () => {
                await signOutUser();
                setUser(null);
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-xs transition shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={async () => {
                const u = await signInWithGoogle();
                setUser(u);
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0D6E66] hover:bg-[#095952] text-white font-semibold text-xs shadow-sm transition shrink-0"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Sign in with Google</span>
            </button>
          )}
        </div>

        {/* 4. Reset Workspace (Fresh Start) */}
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

