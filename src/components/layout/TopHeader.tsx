"use client";

import React, { useState, useEffect } from "react";
import {
  CompanyProfile,
  DocumentType,
  InvoiceDocument,
  TemplateTheme,
} from "@/types";
import {
  signInWithGoogle,
  signOutUser,
  getCurrentUser,
} from "@/lib/firebase";
import { WorkspaceSection } from "./AppSidebar";
import {
  Building2,
  ChevronDown,
  CheckCircle2,
  Plus,
  Layers,
  UploadCloud,
  Download,
  Save,
  Printer,
  Share2,
  LogIn,
  LogOut,
  Menu,
  FilePlus2,
} from "lucide-react";
import confetti from "canvas-confetti";

interface TopHeaderProps {
  activeSection: WorkspaceSection;
  document: InvoiceDocument;
  companies: CompanyProfile[];
  templates: TemplateTheme[];
  activeCompany: CompanyProfile;
  activeTemplate: TemplateTheme;
  onSelectCompany: (companyId: string) => void;
  onSelectTemplate: (templateId: string) => void;
  onSelectCurrency: (currencyCode: string) => void;
  onNavigate: (section: WorkspaceSection) => void;
  onCreateNewSet: () => void;
  onSaveDocument: () => Promise<void>;
  onExportCompleteSetPdf: () => Promise<void>;
  onExportSinglePdf: (type: DocumentType) => Promise<void>;
  onPrint: () => void;
  onOpenWhatsApp: () => void;
  onOpenCompanyModal: () => void;
  onOpenTemplateImporter: () => void;
  onOpenMobileSidebar: () => void;
  isSaving?: boolean;
  isExportingPdf?: boolean;
}

export const TopHeader: React.FC<TopHeaderProps> = ({
  activeSection,
  document: doc,
  companies,
  templates,
  activeCompany,
  activeTemplate,
  onSelectCompany,
  onSelectTemplate,
  onSelectCurrency,
  onNavigate,
  onCreateNewSet,
  onSaveDocument,
  onExportCompleteSetPdf,
  onExportSinglePdf,
  onPrint,
  onOpenWhatsApp,
  onOpenCompanyModal,
  onOpenTemplateImporter,
  onOpenMobileSidebar,
  isSaving = false,
  isExportingPdf = false,
}) => {
  const [user, setUser] = useState<any>(null);
  const [openMenu, setOpenMenu] = useState<
    "company" | "template" | "export" | null
  >(null);
  const [isAuthLoading, setIsAuthLoading] = useState(false);

  useEffect(() => {
    setUser(getCurrentUser());
    const handleAuthChange = () => setUser(getCurrentUser());
    window.addEventListener("auth_state_changed", handleAuthChange);
    return () =>
      window.removeEventListener("auth_state_changed", handleAuthChange);
  }, []);

  const handleGoogleLogin = async () => {
    setIsAuthLoading(true);
    try {
      const loggedUser = await signInWithGoogle();
      setUser(loggedUser);
      confetti({ particleCount: 40, spread: 60, origin: { y: 0.1 } });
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

  const userInitials = user?.displayName
    ? user.displayName
        .split(" ")
        .map((n: string) => n[0])
        .join("")
        .slice(0, 2)
        .toUpperCase()
    : "GU";

  return (
    <header className="sticky top-0 z-20 w-full h-16 bg-white border-b border-[#E4E9EE] px-4 sm:px-6 flex items-center justify-between gap-3 no-print">
      {/* Left: Mobile Trigger, Active Company Switcher & Context Template Pill */}
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileSidebar}
          className="lg:hidden p-2 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition"
          aria-label="Open navigation sidebar"
        >
          <Menu className="w-5 h-5" />
        </button>

        {/* Company Profile Switcher */}
        <div className="relative">
          <button
            type="button"
            id="company-selector-btn"
            onClick={() =>
              setOpenMenu(openMenu === "company" ? null : "company")
            }
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#F4F7F8] hover:bg-[#EAF0F2] border border-[#E4E9EE] text-xs font-semibold text-slate-800 transition"
            title="Switch Active Company Profile"
          >
            <Building2 className="w-4 h-4 text-[#0D6E66] shrink-0" />
            <span className="max-w-[165px] sm:max-w-[210px] truncate">
              {activeCompany.name}
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          </button>

          {openMenu === "company" && (
            <div className="absolute left-0 mt-2 w-72 rounded-2xl bg-white border border-[#E4E9EE] shadow-xl p-2 z-50 text-xs">
              <span className="px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                Active Company Profile
              </span>
              <div className="max-h-56 overflow-y-auto space-y-1 my-1">
                {companies.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      onSelectCompany(c.id);
                      setOpenMenu(null);
                    }}
                    className={`w-full text-left px-3 py-2.5 rounded-xl flex items-center justify-between transition ${
                      c.id === activeCompany.id
                        ? "bg-[#EAF8F3] text-[#073B3A] border border-[#C5EBE0] font-semibold"
                        : "text-slate-700 hover:bg-slate-50 font-medium"
                    }`}
                  >
                    <span className="truncate">{c.name}</span>
                    {c.id === activeCompany.id && (
                      <CheckCircle2 className="w-4 h-4 text-[#109E78] shrink-0" />
                    )}
                  </button>
                ))}
              </div>
              <div className="pt-1.5 border-t border-slate-100 flex gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setOpenMenu(null);
                    onNavigate("companies");
                  }}
                  className="flex-1 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-center transition"
                >
                  All Companies
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOpenMenu(null);
                    onOpenCompanyModal();
                  }}
                  className="flex-1 px-3 py-2 rounded-xl bg-[#0D6E66] hover:bg-[#095952] text-white font-semibold flex items-center justify-center gap-1 transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add / Edit</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Template Quick Switcher (shown in Editor) */}
        {activeSection === "editor" && (
          <div className="relative hidden md:block">
            <button
              type="button"
              id="template-selector-btn"
              onClick={() =>
                setOpenMenu(openMenu === "template" ? null : "template")
              }
              className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white hover:bg-slate-50 border border-[#E4E9EE] text-xs font-medium text-slate-700 transition"
              title="Change Pre-Built Document Template"
            >
              <Layers className="w-3.5 h-3.5 text-[#0D6E66] shrink-0" />
              <span className="max-w-[140px] truncate">
                {activeTemplate.name}
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            </button>

            {openMenu === "template" && (
              <div className="absolute left-0 mt-2 w-72 rounded-2xl bg-white border border-[#E4E9EE] shadow-xl p-2 z-50 text-xs">
                <span className="px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                  Pre-Built Templates
                </span>
                <div className="max-h-56 overflow-y-auto space-y-1 my-1">
                  {templates.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => {
                        onSelectTemplate(tpl.id);
                        setOpenMenu(null);
                      }}
                      className={`w-full text-left px-3 py-2.5 rounded-xl flex items-center justify-between transition ${
                        tpl.id === activeTemplate.id
                          ? "bg-[#EAF8F3] text-[#073B3A] border border-[#C5EBE0] font-semibold"
                          : "text-slate-700 hover:bg-slate-50 font-medium"
                      }`}
                    >
                      <div className="min-w-0">
                        <span className="block truncate">{tpl.name}</span>
                        {tpl.isCustomImported && (
                          <span className="text-[10px] text-[#0D6E66] font-medium">
                            Imported .docx Template
                          </span>
                        )}
                      </div>
                      {tpl.id === activeTemplate.id && (
                        <CheckCircle2 className="w-4 h-4 text-[#109E78] shrink-0" />
                      )}
                    </button>
                  ))}
                </div>
                <div className="pt-1.5 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      onOpenTemplateImporter();
                    }}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 hover:bg-slate-100 border border-[#E4E9EE] text-slate-800 font-semibold flex items-center justify-center gap-1.5 transition"
                  >
                    <UploadCloud className="w-3.5 h-3.5 text-[#0D6E66]" />
                    <span>Import Word (.docx) Template</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Right: Currency, Context Actions & Profile */}
      <div className="flex items-center gap-2 shrink-0">
        {/* Currency Selector Pill */}
        <div className="hidden sm:flex items-center bg-[#F4F7F8] border border-[#E4E9EE] rounded-xl px-2.5 py-1.5 text-xs shrink-0">
          <select
            id="navbar-currency-select"
            aria-label="Document Currency"
            value={doc.currency?.code || "PKR"}
            onChange={(e) => onSelectCurrency(e.target.value)}
            className="bg-transparent font-semibold text-slate-800 focus:outline-none cursor-pointer text-xs"
          >
            <option value="PKR">PKR (Rs.)</option>
            <option value="USD">USD ($)</option>
            <option value="EUR">EUR (€)</option>
            <option value="AED">AED</option>
            <option value="SAR">SAR</option>
            <option value="GBP">GBP (£)</option>
          </select>
        </div>

        {activeSection === "editor" ? (
          <>
            {/* Increment Next Sequential Set */}
            <button
              type="button"
              id="new-document-set-btn"
              onClick={onCreateNewSet}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#EAF8F3] hover:bg-[#D7F3E9] border border-[#C5EBE0] text-[#073B3A] font-semibold text-xs whitespace-nowrap shrink-0 transition"
              title="Start fresh aligned set with next sequential serial number"
            >
              <FilePlus2 className="w-3.5 h-3.5 text-[#109E78] shrink-0" />
              <span>+ New Set</span>
            </button>

            {/* WhatsApp Share */}
            <button
              type="button"
              id="whatsapp-share-btn"
              onClick={onOpenWhatsApp}
              className="hidden md:flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-slate-50 border border-[#E4E9EE] text-slate-700 font-semibold text-xs whitespace-nowrap shrink-0 transition"
              title="Share on WhatsApp"
            >
              <Share2 className="w-3.5 h-3.5 text-[#109E78] shrink-0" />
              <span className="hidden 2xl:inline">WhatsApp</span>
            </button>

            {/* Print */}
            <button
              type="button"
              id="print-btn"
              onClick={onPrint}
              className="hidden sm:flex p-2 rounded-xl bg-white hover:bg-slate-50 border border-[#E4E9EE] text-slate-700 shrink-0 transition"
              title="Print Document / Complete Set"
            >
              <Printer className="w-4 h-4" />
            </button>

            {/* Save Set */}
            <button
              type="button"
              id="save-set-btn"
              onClick={onSaveDocument}
              disabled={isSaving}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 border border-[#CBD5E1] text-slate-900 font-semibold text-xs whitespace-nowrap shrink-0 transition"
            >
              <Save className="w-3.5 h-3.5 text-[#0D6E66] shrink-0" />
              <span>{isSaving ? "Saving..." : "Save Set"}</span>
            </button>

            {/* Split PDF Download Button */}
            <div className="relative flex items-center shrink-0">
              <button
                type="button"
                id="download-complete-set-pdf-btn"
                onClick={onExportCompleteSetPdf}
                disabled={isExportingPdf}
                className="flex items-center gap-1.5 pl-3.5 pr-2.5 py-2 rounded-l-xl bg-[#0D6E66] hover:bg-[#095952] text-white font-semibold text-xs whitespace-nowrap shadow-sm transition disabled:opacity-60"
                title="Download Quotation + Tax Invoice + DC Challan in one 3-page PDF"
              >
                <Download className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">
                  {isExportingPdf ? "Exporting..." : "Download PDF"}
                </span>
              </button>
              <button
                type="button"
                id="download-pdf-options-btn"
                onClick={() =>
                  setOpenMenu(openMenu === "export" ? null : "export")
                }
                disabled={isExportingPdf}
                className="px-2 py-2 rounded-r-xl bg-[#095952] hover:bg-[#073B3A] border-l border-white/15 text-white text-xs transition"
                title="Choose PDF Export Option"
              >
                <ChevronDown className="w-3.5 h-3.5" />
              </button>

              {openMenu === "export" && (
                <div className="absolute right-0 top-full mt-2 w-64 rounded-2xl bg-white border border-[#E4E9EE] shadow-xl p-2 z-50 text-xs space-y-1">
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      onExportCompleteSetPdf();
                    }}
                    className="w-full text-left px-3 py-2.5 rounded-xl bg-[#EAF8F3] hover:bg-[#D7F3E9] text-[#073B3A] font-semibold flex items-center justify-between"
                  >
                    <span>Complete Set (3-in-1)</span>
                    <span className="text-[10px] font-mono bg-[#0D6E66] text-white px-1.5 py-0.5 rounded">
                      3 Pages
                    </span>
                  </button>
                  <div className="border-t border-slate-100 my-1" />
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      onExportSinglePdf("quotation");
                    }}
                    className="w-full text-left px-3 py-2 rounded-xl hover:bg-slate-50 text-slate-700 font-medium flex justify-between"
                  >
                    <span>Quotation Only</span>
                    <span className="font-mono text-slate-400">
                      {doc.quotationNo}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      onExportSinglePdf("invoice");
                    }}
                    className="w-full text-left px-3 py-2 rounded-xl hover:bg-slate-50 text-slate-700 font-medium flex justify-between"
                  >
                    <span>Tax Invoice Only</span>
                    <span className="font-mono text-slate-400">
                      {doc.invoiceNo}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      onExportSinglePdf("dc");
                    }}
                    className="w-full text-left px-3 py-2 rounded-xl hover:bg-slate-50 text-slate-700 font-medium flex justify-between"
                  >
                    <span>DC Challan Only</span>
                    <span className="font-mono text-slate-400">{doc.dcNo}</span>
                  </button>
                </div>
              )}
            </div>
          </>
        ) : (
          <button
            type="button"
            onClick={() => onNavigate("editor")}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0D6E66] hover:bg-[#095952] text-white font-semibold text-xs whitespace-nowrap shadow-sm transition"
          >
            <FilePlus2 className="w-3.5 h-3.5 shrink-0" />
            <span>Open Editor</span>
          </button>
        )}

        {/* User Avatar / Auth Control */}
        <div className="pl-2 border-l border-[#E4E9EE] flex items-center gap-1.5 shrink-0">
          {user && !user.isAnonymous ? (
            <div className="flex items-center gap-1.5">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || "Account"}
                  className="w-8 h-8 rounded-full border border-[#C5EBE0] object-cover"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-[#073B3A] text-white font-semibold text-xs flex items-center justify-center">
                  {userInitials}
                </div>
              )}
              <button
                type="button"
                onClick={handleLogout}
                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-slate-100 transition"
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
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#F4F7F8] hover:bg-[#EAF0F2] border border-[#E4E9EE] text-slate-700 font-semibold text-xs whitespace-nowrap transition"
              title="Sign in with Google to sync across devices"
            >
              <div className="w-6 h-6 rounded-full bg-[#073B3A] text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                {user ? "G" : <LogIn className="w-3 h-3" />}
              </div>
              <span className="hidden xl:inline">
                {isAuthLoading ? "Signing in..." : "Sign In"}
              </span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
