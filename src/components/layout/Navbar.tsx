"use client";

import React, { useState, useEffect } from "react";
import { CompanyProfile, InvoiceDocument, TemplateTheme } from "@/types";
import {
  signInWithGoogle,
  signOutUser,
  getCurrentUser,
} from "@/lib/firebase";
import {
  Building2,
  FileText,
  Download,
  Printer,
  Share2,
  History,
  Sparkles,
  ChevronDown,
  Plus,
  Save,
  LogIn,
  LogOut,
  UploadCloud,
  FileCode2,
  CheckCircle2,
  Layers,
} from "lucide-react";
import confetti from "canvas-confetti";

interface NavbarProps {
  document: InvoiceDocument;
  companies: CompanyProfile[];
  templates: TemplateTheme[];
  activeCompany: CompanyProfile;
  activeTemplate: TemplateTheme;
  onSelectCompany: (companyId: string) => void;
  onSelectTemplate: (templateId: string) => void;
  onSelectCurrency?: (currencyCode: string) => void;
  onToggleDocType: () => void;
  onSaveDocument: () => Promise<void>;
  onExportPdf: () => Promise<void>;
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
  companies,
  templates,
  activeCompany,
  activeTemplate,
  onSelectCompany,
  onSelectTemplate,
  onSelectCurrency,
  onToggleDocType,
  onSaveDocument,
  onExportPdf,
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
  const [isAuthLoading, setIsAuthLoading] = useState(false);

  useEffect(() => {
    setUser(getCurrentUser());
    const handleAuthChange = () => {
      setUser(getCurrentUser());
    };
    window.addEventListener("auth_state_changed", handleAuthChange);
    return () => window.removeEventListener("auth_state_changed", handleAuthChange);
  }, []);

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
    <header className="sticky top-0 z-40 w-full bg-white border-b border-slate-200 shadow-sm px-4 sm:px-6 py-3">
      <div className="flex items-center justify-between gap-4">
        {/* Left: Brand & Company Switcher */}
        <div className="flex items-center space-x-4">
          <div className="flex items-center space-x-2.5">
            <div className="w-10 h-10 rounded-2xl bg-indigo-600 flex items-center justify-center text-white font-black text-xl shadow-md">
              Q
            </div>
            <div>
              <div className="flex items-center space-x-1.5">
                <span className="font-black text-lg tracking-tight text-slate-900 font-outfit">
                  QuotAI
                </span>
                <span className="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 text-[10px] font-bold uppercase tracking-wider">
                  Easy SME
                </span>
              </div>
              <p className="text-xs text-slate-500 font-medium hidden sm:block">
                Simple Voice Quotation Maker
              </p>
            </div>
          </div>

          <div className="h-7 w-px bg-slate-200 hidden md:block" />

          {/* Company Selector Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setIsCompanyDropdownOpen(!isCompanyDropdownOpen);
                setIsTemplateDropdownOpen(false);
              }}
              className="flex items-center space-x-2 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-xs font-bold text-slate-900 transition shadow-sm"
              title="Click to Switch or Edit Company Profile"
            >
              <Building2 className="w-4 h-4 text-indigo-600" />
              <span className="max-w-[160px] truncate">{activeCompany.name}</span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
            </button>

            {isCompanyDropdownOpen && (
              <div className="absolute left-0 mt-2 w-72 rounded-2xl bg-white border border-slate-200 shadow-2xl p-2.5 z-50 text-xs animate-in fade-in">
                <span className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                  Select Your Company
                </span>
                <div className="max-h-56 overflow-y-auto space-y-1 my-1">
                  {companies.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        onSelectCompany(c.id);
                        setIsCompanyDropdownOpen(false);
                      }}
                      className={`w-full text-left px-3 py-2.5 rounded-xl flex items-center justify-between transition ${
                        c.id === activeCompany.id
                          ? "bg-indigo-50 text-indigo-900 border border-indigo-200 font-bold"
                          : "text-slate-700 hover:bg-slate-100 font-medium"
                      }`}
                    >
                      <span className="truncate">{c.name}</span>
                      {c.id === activeCompany.id && (
                        <CheckCircle2 className="w-4 h-4 text-indigo-600 shrink-0" />
                      )}
                    </button>
                  ))}
                </div>

                <div className="pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => {
                      setIsCompanyDropdownOpen(false);
                      onOpenCompanyModal();
                    }}
                    className="w-full px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center justify-center space-x-1.5 shadow"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Manage / Add Companies</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Template Selector Dropdown */}
          <div className="relative hidden lg:block">
            <button
              type="button"
              onClick={() => {
                setIsTemplateDropdownOpen(!isTemplateDropdownOpen);
                setIsCompanyDropdownOpen(false);
              }}
              className="flex items-center space-x-2 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-xs font-bold text-slate-900 transition shadow-sm"
              title="Change Template Layout"
            >
              <Layers className="w-4 h-4 text-purple-600" />
              <span className="max-w-[140px] truncate">{activeTemplate.name}</span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
            </button>

            {isTemplateDropdownOpen && (
              <div className="absolute left-0 mt-2 w-72 rounded-2xl bg-white border border-slate-200 shadow-2xl p-2.5 z-50 text-xs animate-in fade-in">
                <span className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                  Select Template
                </span>
                <div className="max-h-56 overflow-y-auto space-y-1 my-1">
                  {templates.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => {
                        onSelectTemplate(tpl.id);
                        setIsTemplateDropdownOpen(false);
                      }}
                      className={`w-full text-left px-3 py-2.5 rounded-xl flex items-center justify-between transition ${
                        tpl.id === activeTemplate.id
                          ? "bg-indigo-50 text-indigo-900 border border-indigo-200 font-bold"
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
                        <CheckCircle2 className="w-4 h-4 text-indigo-600 shrink-0" />
                      )}
                    </button>
                  ))}
                </div>

                <div className="pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => {
                      setIsTemplateDropdownOpen(false);
                      onOpenTemplateImporter();
                    }}
                    className="w-full px-3 py-2 rounded-xl bg-purple-50 hover:bg-purple-100 border border-purple-200 text-purple-800 text-xs font-bold flex items-center justify-center space-x-1.5"
                  >
                    <UploadCloud className="w-4 h-4 text-purple-600" />
                    <span>Upload Word (.docx) Template</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Center: Quotation 🔁 Invoice Toggle & Currency Selector */}
        <div className="flex items-center space-x-2">
          <div className="flex items-center bg-slate-100 border border-slate-200 rounded-xl p-1 text-xs font-bold shadow-inner">
            <button
              type="button"
              onClick={() => {
                if (doc.type !== "quotation") onToggleDocType();
              }}
              className={`px-4 py-2 rounded-lg transition ${
                doc.type === "quotation"
                  ? "bg-amber-400 text-slate-950 font-black shadow-md"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Quotation
            </button>
            <button
              type="button"
              onClick={() => {
                if (doc.type !== "invoice") onToggleDocType();
              }}
              className={`px-4 py-2 rounded-lg transition ${
                doc.type === "invoice"
                  ? "bg-emerald-500 text-white font-black shadow-md"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Tax Invoice
            </button>
          </div>

          {/* Quick Currency Selector */}
          <div className="hidden sm:flex items-center bg-slate-100 border border-slate-200 rounded-xl px-2.5 py-1 text-xs font-bold shadow-inner">
            <span className="text-[10px] text-slate-500 uppercase mr-1.5 font-bold">Currency:</span>
            <select
              value={doc.currency?.code || "PKR"}
              onChange={(e) => onSelectCurrency && onSelectCurrency(e.target.value)}
              className="bg-transparent font-black text-slate-900 focus:outline-none cursor-pointer text-xs"
            >
              <option value="PKR">Rs. PKR (Rupees)</option>
              <option value="USD">$ USD (Dollars)</option>
              <option value="EUR">€ EUR (Euros)</option>
              <option value="AED">AED (Dirhams)</option>
              <option value="SAR">SAR (Riyals)</option>
              <option value="GBP">£ GBP (Pounds)</option>
            </select>
          </div>
        </div>

        {/* Right: Actions */}
        <div className="flex items-center space-x-2">
          {/* History Button */}
          <button
            type="button"
            onClick={onOpenHistory}
            className="flex items-center space-x-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-800 text-xs font-bold transition shadow-sm"
            title="Saved Quotations History"
          >
            <History className="w-4 h-4 text-indigo-600" />
            <span className="hidden sm:inline">Saved History</span>
          </button>

          {/* WhatsApp Share Button */}
          <button
            type="button"
            onClick={onOpenWhatsApp}
            className="flex items-center space-x-1.5 px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-800 text-xs font-bold transition shadow-sm"
            title="Share via WhatsApp"
          >
            <Share2 className="w-4 h-4 text-emerald-600" />
            <span className="hidden sm:inline">WhatsApp</span>
          </button>

          {/* Print Button */}
          <button
            type="button"
            onClick={onPrint}
            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-800 transition hidden md:flex"
            title="Print Document"
          >
            <Printer className="w-4 h-4" />
          </button>

          {/* Save Document */}
          <button
            type="button"
            onClick={onSaveDocument}
            disabled={isSaving}
            className="flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs shadow-md transition"
          >
            <Save className="w-4 h-4" />
            <span>{isSaving ? "Saving..." : "Save"}</span>
          </button>

          {/* PDF Download */}
          <button
            type="button"
            onClick={onExportPdf}
            disabled={isExportingPdf}
            className="flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-md shadow-indigo-600/30 transition active:scale-95"
          >
            <Download className="w-4 h-4" />
            <span>{isExportingPdf ? "Exporting..." : "Download PDF"}</span>
          </button>

          {/* Google Auth / Profile */}
          <div className="pl-1 sm:pl-2 border-l border-slate-200 flex items-center space-x-2">
            {user ? (
              <div className="flex items-center space-x-2">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || "User"}
                    className="w-8 h-8 rounded-full border border-indigo-500 object-cover ring-2 ring-indigo-200"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-indigo-600 font-bold text-white flex items-center justify-center text-xs shadow">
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
                className="flex items-center space-x-1.5 px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-xs shadow transition active:scale-95"
              >
                <LogIn className="w-4 h-4" />
                <span className="hidden xl:inline">Sign in with Google</span>
                <span className="xl:hidden">Login</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
