"use client";

import React, { useState } from "react";
import {
  CompanyProfile,
  DocumentType,
  InvoiceDocument,
} from "@/types";
import { WorkspaceSection } from "./AppSidebar";
import {
  Building2,
  ChevronDown,
  CheckCircle2,
  Plus,
  Download,
  Save,
  Menu,
  FilePlus2,
} from "lucide-react";

interface TopHeaderProps {
  activeSection: WorkspaceSection;
  document: InvoiceDocument;
  companies: CompanyProfile[];
  activeCompany: CompanyProfile;
  onSelectCompany: (companyId: string) => void;
  onNavigate: (section: WorkspaceSection) => void;
  onCreateNewSet: (targetMode?: "set" | DocumentType) => void;
  onSaveDocument: () => Promise<void>;
  onExportCompleteSetPdf: () => Promise<void>;
  onExportSinglePdf: (type: DocumentType) => Promise<void>;
  onExportCompleteSetDocx?: () => Promise<void>;
  onExportSingleDocx?: (type: DocumentType) => Promise<void>;
  onOpenCompanyModal: () => void;
  onOpenMobileSidebar: () => void;
  isSaving?: boolean;
  isExportingPdf?: boolean;
}

const SECTION_TITLE: Record<WorkspaceSection, string> = {
  home: "Home & Templates",
  editor: "Create Document",
  saved: "Saved History",
  templates: "Templates",
  companies: "Companies",
  settings: "Settings",
};

export const TopHeader: React.FC<TopHeaderProps> = ({
  activeSection,
  document: doc,
  companies,
  activeCompany,
  onSelectCompany,
  onNavigate,
  onCreateNewSet,
  onSaveDocument,
  onExportCompleteSetPdf,
  onExportSinglePdf,
  onExportCompleteSetDocx,
  onExportSingleDocx,
  onOpenCompanyModal,
  onOpenMobileSidebar,
  isSaving = false,
  isExportingPdf = false,
}) => {
  const [openMenu, setOpenMenu] = useState<"company" | "export" | null>(null);

  return (
    <header className="sticky top-0 z-20 w-full h-14 bg-white border-b border-[#E4E9EE] px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-3 shrink-0 no-print">
      {/* Left: Mobile Menu + Clean Section Title (plus Company Switcher only if multiple companies exist) */}
      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileSidebar}
          className="lg:hidden p-2 -ml-1 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition shrink-0"
          aria-label="Open menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <span className="font-outfit font-bold text-sm sm:text-base text-slate-900 truncate">
          {SECTION_TITLE[activeSection]}
        </span>

        {companies.length > 1 && (
          <div className="relative">
            <button
              type="button"
              id="company-selector-btn"
              onClick={() =>
                setOpenMenu(openMenu === "company" ? null : "company")
              }
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F4F7F8] hover:bg-[#EAF0F2] border border-[#E4E9EE] text-xs font-semibold text-slate-700 transition"
            >
              <Building2 className="w-3.5 h-3.5 text-[#0D6E66] shrink-0" />
              <span className="max-w-[140px] truncate">{activeCompany.name}</span>
              <ChevronDown className="w-3 h-3 text-slate-400 shrink-0" />
            </button>

            {openMenu === "company" && (
              <div className="absolute left-0 mt-2 w-64 rounded-2xl bg-white border border-[#E4E9EE] shadow-xl p-2 z-50 text-xs">
                <div className="max-h-52 overflow-y-auto space-y-1">
                  {companies.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        onSelectCompany(c.id);
                        setOpenMenu(null);
                      }}
                      className={`w-full text-left px-3 py-2 rounded-xl flex items-center justify-between transition ${
                        c.id === activeCompany.id
                          ? "bg-[#EAF8F3] text-[#073B3A] font-semibold"
                          : "text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      <span className="truncate">{c.name}</span>
                      {c.id === activeCompany.id && (
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#109E78] shrink-0" />
                      )}
                    </button>
                  ))}
                </div>
                <div className="pt-1.5 mt-1.5 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      onOpenCompanyModal();
                    }}
                    className="w-full px-3 py-2 rounded-xl bg-[#0D6E66] hover:bg-[#095952] text-white font-semibold flex items-center justify-center gap-1 transition"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Company</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Right: Only 3 Simple Action Buttons in Editor */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        {activeSection === "editor" ? (
          <>
            <button
              type="button"
              id="new-document-set-btn"
              onClick={() => onCreateNewSet("quotation")}
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl bg-white hover:bg-slate-50 border border-[#E4E9EE] text-slate-700 font-semibold text-xs whitespace-nowrap transition"
              title="Start a blank document"
            >
              <FilePlus2 className="w-3.5 h-3.5 text-[#0D6E66]" />
              <span className="hidden sm:inline">New</span>
            </button>

            <button
              type="button"
              id="save-document-btn"
              onClick={onSaveDocument}
              disabled={isSaving}
              className="flex items-center gap-1.5 px-2.5 sm:px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 border border-[#E4E9EE] text-slate-800 font-semibold text-xs whitespace-nowrap transition disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5 text-[#0D6E66]" />
              <span>{isSaving ? "Saving..." : "Save"}</span>
            </button>

            <div className="relative flex items-center shrink-0">
              <button
                type="button"
                id="export-pdf-btn"
                onClick={onExportCompleteSetPdf}
                disabled={isExportingPdf}
                className="flex items-center gap-1.5 pl-3 pr-2 sm:pl-3.5 sm:pr-2.5 py-2 rounded-l-xl bg-[#0D6E66] hover:bg-[#095952] text-white font-semibold text-xs whitespace-nowrap shadow-xs transition disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{isExportingPdf ? "Wait..." : "PDF"}</span>
              </button>
              <button
                type="button"
                id="export-pdf-menu-btn"
                onClick={() =>
                  setOpenMenu(openMenu === "export" ? null : "export")
                }
                disabled={isExportingPdf}
                className="px-2 py-2 rounded-r-xl bg-[#095952] hover:bg-[#073B3A] text-white border-l border-white/15 text-xs transition"
                aria-label="Choose which PDF to download"
              >
                <ChevronDown className="w-3.5 h-3.5" />
              </button>

              {openMenu === "export" && (
                <div className="absolute right-0 top-full mt-2 w-60 rounded-2xl bg-white border border-[#E4E9EE] shadow-xl p-1.5 z-50 text-xs space-y-0.5">
                  <div className="px-3 pt-1 pb-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Download PDF
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      onExportCompleteSetPdf();
                    }}
                    className="w-full text-left px-3 py-2 rounded-xl bg-[#EAF8F3] hover:bg-[#D7F3E9] text-[#073B3A] font-semibold"
                  >
                    All 3 Pages PDF (QT + INV + DC)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      onExportSinglePdf("quotation");
                    }}
                    className="w-full text-left px-3 py-2 rounded-xl hover:bg-slate-50 text-slate-700 font-medium flex justify-between"
                  >
                    <span>Quotation PDF</span>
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
                    <span>Invoice PDF</span>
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
                    <span>Challan PDF</span>
                    <span className="font-mono text-slate-400">{doc.dcNo}</span>
                  </button>

                  {(onExportCompleteSetDocx || onExportSingleDocx) && (
                    <>
                      <div className="my-1 border-t border-slate-100" />
                      <div className="px-3 pt-1 pb-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Download Word (.docx)
                      </div>
                      {onExportCompleteSetDocx && (
                        <button
                          type="button"
                          onClick={() => {
                            setOpenMenu(null);
                            onExportCompleteSetDocx();
                          }}
                          className="w-full text-left px-3 py-2 rounded-xl bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1E3A8A] font-semibold"
                        >
                          All 3 Pages Word (.docx)
                        </button>
                      )}
                      {onExportSingleDocx && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenu(null);
                              onExportSingleDocx("quotation");
                            }}
                            className="w-full text-left px-3 py-2 rounded-xl hover:bg-slate-50 text-slate-700 font-medium flex justify-between"
                          >
                            <span>Quotation Word (.docx)</span>
                            <span className="font-mono text-slate-400">
                              {doc.quotationNo}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenu(null);
                              onExportSingleDocx("invoice");
                            }}
                            className="w-full text-left px-3 py-2 rounded-xl hover:bg-slate-50 text-slate-700 font-medium flex justify-between"
                          >
                            <span>Invoice Word (.docx)</span>
                            <span className="font-mono text-slate-400">
                              {doc.invoiceNo}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenu(null);
                              onExportSingleDocx("dc");
                            }}
                            className="w-full text-left px-3 py-2 rounded-xl hover:bg-slate-50 text-slate-700 font-medium flex justify-between"
                          >
                            <span>Challan Word (.docx)</span>
                            <span className="font-mono text-slate-400">
                              {doc.dcNo}
                            </span>
                          </button>
                        </>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          </>
        ) : (
          <button
            type="button"
            onClick={() => onNavigate("editor")}
            className="flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl bg-[#0D6E66] hover:bg-[#095952] text-white font-semibold text-xs whitespace-nowrap shadow-xs transition"
          >
            <FilePlus2 className="w-3.5 h-3.5" />
            <span className="sm:hidden">Create</span>
            <span className="hidden sm:inline">Create Document</span>
          </button>
        )}
      </div>
    </header>
  );
};
