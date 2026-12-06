"use client";

import React, { useState, useEffect } from "react";
import {
  CompanyProfile,
  DocumentType,
  InvoiceDocument,
  PreviewMode,
  TemplateTheme,
} from "@/types";
import {
  signInWithGoogle,
  signOutUser,
  getCurrentUser,
} from "@/lib/firebase";
import {
  Building2,
  Download,
  Printer,
  Share2,
  History,
  ChevronDown,
  Plus,
  Save,
  LogIn,
  LogOut,
  UploadCloud,
  CheckCircle2,
  Layers,
  FilePlus2,
} from "lucide-react";
import confetti from "canvas-confetti";

interface NavbarProps {
  document: InvoiceDocument;
  previewMode: PreviewMode;
  companies: CompanyProfile[];
  templates: TemplateTheme[];
  activeCompany: CompanyProfile;
  activeTemplate: TemplateTheme;
  onSelectCompany: (companyId: string) => void;
  onSelectTemplate: (templateId: string) => void;
  onSelectCurrency?: (currencyCode: string) => void;
  onChangePreviewMode: (mode: PreviewMode) => void;
  onCreateNewSet: () => void;
  onSaveDocument: () => Promise<void>;
  onExportCompleteSetPdf: () => Promise<void>;
  onExportSinglePdf: (type: DocumentType) => Promise<void>;
  onPrint: () => void;
  onOpenWhatsApp: () => void;
  onOpenHistory: () => void;
  onOpenCompanyModal: () => void;
  onOpenTemplateImporter: () => void;
  isSaving?: boolean;
  isExportingPdf?: boolean;
}

export const Navbar: React.FC<NavbarProps> = ({
  document: doc,
  previewMode,
  companies,
  templates,
  activeCompany,
  activeTemplate,
  onSelectCompany,
  onSelectTemplate,
  onSelectCurrency,
  onChangePreviewMode,
  onCreateNewSet,
  onSaveDocument,
  onExportCompleteSetPdf,
  onExportSinglePdf,
  onPrint,
  onOpenWhatsApp,
  onOpenHistory,
  onOpenCompanyModal,
  onOpenTemplateImporter,
  isSaving = false,
  isExportingPdf = false,
}) => {
  const [user, setUser] = useState<any>(null);
  const [isCompanyDropdownOpen, setIsCompanyDropdownOpen] = useState(false);
  const [isTemplateDropdownOpen, setIsTemplateDropdownOpen] = useState(false);
  const [isExportDropdownOpen, setIsExportDropdownOpen] = useState(false);
  const [isAuthLoading, setIsAuthLoading] = useState(false);

  useEffect(() => {
    setUser(getCurrentUser());
    const handleAuthChange = () => {
      setUser(getCurrentUser());
    };
    window.addEventListener("auth_state_changed", handleAuthChange);
    return () => window.removeEventListener("auth_state_changed", handleAuthChange);
  }, []);

  const closeAllDropdowns = () => {
    setIsCompanyDropdownOpen(false);
    setIsTemplateDropdownOpen(false);
    setIsExportDropdownOpen(false);
  };

  const handleGoogleLogin = async () => {
    setIsAuthLoading(true);
    try {
      const loggedUser = await signInWithGoogle();
      setUser(loggedUser);
      confetti({ particleCount: 50, spread: 60, origin: { y: 0.1 } });
    } catch (e) {
      console.error("Login failed:", e);
    } finally {
      setIsAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    await signOutUser();
    setUser(null);
  };

  return (
    <header className="sticky top-0 z-40 w-full bg-white border-b border-slate-200 shadow-sm px-3 sm:px-5 py-2.5 no-print">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Left: Brand, Company & Pre-Built Template Switcher */}
        <div className="flex items-center space-x-3">
          <div className="flex items-center space-x-2.5">
            <div className="w-9 h-9 rounded-xl bg-teal-700 flex items-center justify-center text-white font-black text-base shadow-sm">
              DS
            </div>
            <div>
              <h1 className="font-black text-base tracking-tight text-slate-900 font-outfit leading-tight">
                DocSet 3-in-1
              </h1>
              <p className="text-[11px] text-slate-500 font-medium hidden sm:block">
                Quotation • Invoice • DC Challan
              </p>
            </div>
          </div>

          <div className="h-6 w-px bg-slate-200 hidden md:block" />

          {/* Company Selector Dropdown */}
          <div className="relative">
            <button
              type="button"
              id="company-selector-btn"
              onClick={() => {
                const next = !isCompanyDropdownOpen;
                closeAllDropdowns();
                setIsCompanyDropdownOpen(next);
              }}
              className="flex items-center space-x-2 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-xs font-bold text-slate-900 transition shadow-sm"
              title="Switch or Manage Company Profile"
            >
              <Building2 className="w-4 h-4 text-teal-700" />
              <span className="max-w-[140px] truncate">{activeCompany.name}</span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
            </button>

            {isCompanyDropdownOpen && (
              <div className="absolute left-0 mt-2 w-72 rounded-2xl bg-white border border-slate-200 shadow-2xl p-2.5 z-50 text-xs animate-in fade-in">
                <span className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                  Select Company Profile
                </span>
                <div className="max-h-56 overflow-y-auto space-y-1 my-1">
                  {companies.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        onSelectCompany(c.id);
                        closeAllDropdowns();
                      }}
                      className={`w-full text-left px-3 py-2.5 rounded-xl flex items-center justify-between transition ${
                        c.id === activeCompany.id
                          ? "bg-teal-50 text-teal-950 border border-teal-200 font-bold"
                          : "text-slate-700 hover:bg-slate-100 font-medium"
                      }`}
                    >
                      <span className="truncate">{c.name}</span>
                      {c.id === activeCompany.id && (
                        <CheckCircle2 className="w-4 h-4 text-teal-700 shrink-0" />
                      )}
                    </button>
                  ))}
                </div>

                <div className="pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => {
                      closeAllDropdowns();
                      onOpenCompanyModal();
                    }}
                    className="w-full px-3 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold flex items-center justify-center space-x-1.5 shadow"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Manage / Add Companies</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Pre-Built Template Selector Dropdown */}
          <div className="relative">
            <button
              type="button"
              id="template-selector-btn"
              onClick={() => {
                const next = !isTemplateDropdownOpen;
                closeAllDropdowns();
                setIsTemplateDropdownOpen(next);
              }}
              className="flex items-center space-x-2 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-xs font-bold text-slate-900 transition shadow-sm"
              title="Select Pre-Built Template"
            >
              <Layers className="w-4 h-4 text-slate-700" />
              <span className="max-w-[135px] truncate">{activeTemplate.name}</span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
            </button>

            {isTemplateDropdownOpen && (
              <div className="absolute left-0 mt-2 w-72 rounded-2xl bg-white border border-slate-200 shadow-2xl p-2.5 z-50 text-xs animate-in fade-in">
                <span className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                  Pre-Built Templates (All 3 Docs)
                </span>
                <div className="max-h-56 overflow-y-auto space-y-1 my-1">
                  {templates.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => {
                        onSelectTemplate(tpl.id);
                        closeAllDropdowns();
                      }}
                      className={`w-full text-left px-3 py-2.5 rounded-xl flex items-center justify-between transition ${
                        tpl.id === activeTemplate.id
                          ? "bg-teal-50 text-teal-950 border border-teal-200 font-bold"
                          : "text-slate-700 hover:bg-slate-100 font-medium"
                      }`}
                    >
                      <div>
                        <span className="block">{tpl.name}</span>
                        {tpl.isCustomImported && (
                          <span className="text-[10px] text-amber-600 font-semibold">
                            Uploaded Word Template
                          </span>
                        )}
                      </div>
                      {tpl.id === activeTemplate.id && (
                        <CheckCircle2 className="w-4 h-4 text-teal-700 shrink-0" />
                      )}
                    </button>
                  ))}
                </div>

                <div className="pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => {
                      closeAllDropdowns();
                      onOpenTemplateImporter();
                    }}
                    className="w-full px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-900 text-xs font-bold flex items-center justify-center space-x-1.5"
                  >
                    <UploadCloud className="w-4 h-4 text-teal-700" />
                    <span>Import Word (.docx) Template</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Center: New Set (+1 Serial) & Currency */}
        <div className="flex items-center space-x-2">
          <button
            type="button"
            id="new-document-set-btn"
            onClick={onCreateNewSet}
            className="flex items-center space-x-1.5 px-3 py-2 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 font-black text-xs shadow-sm transition active:scale-95"
            title="Start a brand new aligned Quotation + Invoice + DC Challan set with next sequential serial number"
          >
            <FilePlus2 className="w-4 h-4" />
            <span>New Set (+Serial)</span>
          </button>

          <div className="hidden xl:flex items-center bg-slate-100 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-bold">
            <span className="text-[10px] text-slate-500 uppercase mr-1.5 font-bold">
              Currency:
            </span>
            <select
              id="navbar-currency-select"
              value={doc.currency?.code || "PKR"}
              onChange={(e) => onSelectCurrency && onSelectCurrency(e.target.value)}
              className="bg-transparent font-black text-slate-900 focus:outline-none cursor-pointer text-xs"
            >
              <option value="PKR">Rs. PKR</option>
              <option value="USD">$ USD</option>
              <option value="EUR">€ EUR</option>
              <option value="AED">AED</option>
              <option value="SAR">SAR</option>
              <option value="GBP">£ GBP</option>
            </select>
          </div>
        </div>

        {/* Right: History, WhatsApp, Print, Save Set & 3-in-1 PDF Export */}
        <div className="flex items-center space-x-2">
          <button
            type="button"
            id="history-modal-btn"
            onClick={onOpenHistory}
            className="flex items-center space-x-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-800 text-xs font-bold transition shadow-sm"
            title="Saved Document Sets History"
          >
            <History className="w-4 h-4 text-teal-700" />
            <span className="hidden md:inline">Saved Sets</span>
          </button>

          <button
            type="button"
            id="whatsapp-share-btn"
            onClick={onOpenWhatsApp}
            className="flex items-center space-x-1.5 px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-800 text-xs font-bold transition shadow-sm"
            title="Share Set via WhatsApp"
          >
            <Share2 className="w-4 h-4 text-emerald-600" />
            <span className="hidden md:inline">WhatsApp</span>
          </button>

          <button
            type="button"
            id="print-btn"
            onClick={onPrint}
            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-800 transition hidden sm:flex"
            title={
              previewMode === "set"
                ? "Print Complete Set (All 3 Pages)"
                : "Print Active Document"
            }
          >
            <Printer className="w-4 h-4" />
          </button>

          <button
            type="button"
            id="save-set-btn"
            onClick={onSaveDocument}
            disabled={isSaving}
            className="flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs shadow-md transition"
          >
            <Save className="w-4 h-4" />
            <span>{isSaving ? "Saving..." : "Save Set"}</span>
          </button>

          {/* Split PDF Download Button: 1-Click Complete Set (All 3) + Individual Options */}
          <div className="relative flex items-center">
            <button
              type="button"
              id="download-complete-set-pdf-btn"
              onClick={onExportCompleteSetPdf}
              disabled={isExportingPdf}
              className="flex items-center space-x-1.5 pl-3.5 pr-2.5 py-2 rounded-l-xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-xs shadow-md transition active:scale-95 disabled:opacity-60"
              title="Download Quotation + Tax Invoice + DC Challan in one aligned PDF"
            >
              <Download className="w-4 h-4" />
              <span>
                {isExportingPdf ? "Exporting..." : "Download Set PDF (3-in-1)"}
              </span>
            </button>
            <button
              type="button"
              id="download-pdf-options-btn"
              onClick={() => {
                const next = !isExportDropdownOpen;
                closeAllDropdowns();
                setIsExportDropdownOpen(next);
              }}
              disabled={isExportingPdf}
              className="px-2 py-2 rounded-r-xl bg-teal-800 hover:bg-teal-900 border-l border-teal-600 text-white text-xs font-bold shadow-md transition"
              title="More PDF Export Options"
            >
              <ChevronDown className="w-4 h-4" />
            </button>

            {isExportDropdownOpen && (
              <div className="absolute right-0 top-full mt-2 w-64 rounded-2xl bg-white border border-slate-200 shadow-2xl p-2 z-50 text-xs animate-in fade-in space-y-1">
                <button
                  type="button"
                  onClick={() => {
                    closeAllDropdowns();
                    onExportCompleteSetPdf();
                  }}
                  className="w-full text-left px-3 py-2.5 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-950 font-bold flex items-center justify-between"
                >
                  <span>Complete Set (QT + INV + DC)</span>
                  <span className="text-[10px] font-mono bg-teal-700 text-white px-1.5 py-0.5 rounded">
                    3 Pages
                  </span>
                </button>
                <div className="border-t border-slate-100 my-1" />
                <button
                  type="button"
                  onClick={() => {
                    closeAllDropdowns();
                    onExportSinglePdf("quotation");
                  }}
                  className="w-full text-left px-3 py-2 rounded-xl hover:bg-slate-100 text-slate-800 font-semibold flex justify-between"
                >
                  <span>Quotation Only</span>
                  <span className="font-mono text-slate-500">{doc.quotationNo}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    closeAllDropdowns();
                    onExportSinglePdf("invoice");
                  }}
                  className="w-full text-left px-3 py-2 rounded-xl hover:bg-slate-100 text-slate-800 font-semibold flex justify-between"
                >
                  <span>Tax Invoice Only</span>
                  <span className="font-mono text-slate-500">{doc.invoiceNo}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    closeAllDropdowns();
                    onExportSinglePdf("dc");
                  }}
                  className="w-full text-left px-3 py-2 rounded-xl hover:bg-slate-100 text-slate-800 font-semibold flex justify-between"
                >
                  <span>DC Challan Only</span>
                  <span className="font-mono text-slate-500">{doc.dcNo}</span>
                </button>
              </div>
            )}
          </div>

          {/* Google Auth / Profile */}
          <div className="pl-1 sm:pl-2 border-l border-slate-200 flex items-center space-x-2">
            {user ? (
              <div className="flex items-center space-x-1.5">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || "User"}
                    className="w-8 h-8 rounded-full border border-teal-600 object-cover"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-teal-700 font-bold text-white flex items-center justify-center text-xs shadow">
                    {(user.displayName || "U").charAt(0)}
                  </div>
                )}
                <button
                  type="button"
                  onClick={handleLogout}
                  className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-slate-100 transition"
                  title="Sign Out"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={isAuthLoading}
                className="flex items-center space-x-1 px-2.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-900 font-bold text-xs transition"
              >
                <LogIn className="w-4 h-4 text-teal-700" />
                <span className="hidden 2xl:inline">Sign In</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
