"use client";

import React, { useState, useEffect } from "react";
import { CompanyProfile, InvoiceDocument, TemplateTheme } from "@/types";
import { BUILTIN_TEMPLATES } from "@/types/template";
import { DEFAULT_SAMPLE_COMPANIES } from "@/types/company";
import {
  createInitialSampleQuotation,
  recalculateDocument,
  DEFAULT_CURRENCIES,
} from "@/lib/math-engine";
import {
  getStoredCompanies,
  saveCompanyProfile,
  deleteCompanyProfile,
  getStoredTemplates,
  saveCustomTemplate,
  getSavedDocuments,
  saveDocument,
  deleteDocument,
} from "@/lib/storage-manager";
import { exportToPdf } from "@/lib/export-utils";
import { Navbar } from "@/components/layout/Navbar";
import { EditorSidebar } from "@/components/editor/EditorSidebar";
import { DocumentPreview } from "@/components/preview/DocumentPreview";
import { CompanyModal } from "@/components/modals/CompanyModal";
import { WordTemplateImporterModal } from "@/components/modals/WordTemplateImporterModal";
import { DocumentHistoryModal } from "@/components/modals/DocumentHistoryModal";
import { WhatsAppModal } from "@/components/modals/WhatsAppModal";
import confetti from "canvas-confetti";

import {
  getCurrentUser,
  ensureAuthenticatedUser,
  subscribeToUserDocuments,
} from "@/lib/firebase";

export default function Home() {
  const [companies, setCompanies] = useState<CompanyProfile[]>(DEFAULT_SAMPLE_COMPANIES);
  const [templates, setTemplates] = useState<TemplateTheme[]>(BUILTIN_TEMPLATES);
  const [activeCompany, setActiveCompany] = useState<CompanyProfile>(DEFAULT_SAMPLE_COMPANIES[0]);
  const [activeTemplate, setActiveTemplate] = useState<TemplateTheme>(BUILTIN_TEMPLATES[0]);
  const [currentDoc, setCurrentDoc] = useState<InvoiceDocument>(createInitialSampleQuotation());
  const [savedDocs, setSavedDocs] = useState<InvoiceDocument[]>([]);

  // Loading / Generation states
  const [isGeneratingAI, setIsGeneratingAI] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Modals state
  const [isCompanyModalOpen, setIsCompanyModalOpen] = useState(false);
  const [isTemplateImporterOpen, setIsTemplateImporterOpen] = useState(false);
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);
  const [isWhatsAppModalOpen, setIsWhatsAppModalOpen] = useState(false);

  // Load stored data on mount & subscribe to Firestore
  useEffect(() => {
    let unsubscribeFirestore: (() => void) | null = null;

    async function loadData() {
      try {
        const user = getCurrentUser() || (await ensureAuthenticatedUser());

        const storedComps = await getStoredCompanies();
        setCompanies(storedComps);
        const defComp = storedComps.find((c) => c.isDefault) || storedComps[0];
        if (defComp) setActiveCompany(defComp);

        const storedTpls = await getStoredTemplates();
        setTemplates(storedTpls);
        if (storedTpls[0]) setActiveTemplate(storedTpls[0]);

        const docs = await getSavedDocuments();
        setSavedDocs(docs);

        if (user && user.uid) {
          const unsub = subscribeToUserDocuments(user.uid, (firestoreDocs) => {
            if (firestoreDocs && firestoreDocs.length > 0) {
              setSavedDocs(firestoreDocs);
            }
          });
          if (unsub) unsubscribeFirestore = unsub;
        }
      } catch (err) {
        console.error("Initial load error:", err);
      }
    }

    loadData();

    const handleAuthChange = () => {
      loadData();
    };
    window.addEventListener("auth_state_changed", handleAuthChange);

    return () => {
      window.removeEventListener("auth_state_changed", handleAuthChange);
      if (unsubscribeFirestore) unsubscribeFirestore();
    };
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Company selection
  const handleSelectCompany = (companyId: string) => {
    const comp = companies.find((c) => c.id === companyId);
    if (!comp) return;
    setActiveCompany(comp);

    const updated = recalculateDocument({
      ...currentDoc,
      company: comp,
      notes: comp.defaultNotes || currentDoc.notes,
      termsAndConditions: comp.defaultTerms || currentDoc.termsAndConditions,
    });
    setCurrentDoc(updated);
    showToast(`Switched company to: ${comp.name}`);
  };

  // Template selection
  const handleSelectTemplate = (templateId: string) => {
    const tpl = templates.find((t) => t.id === templateId);
    if (!tpl) return;
    setActiveTemplate(tpl);

    const updated = recalculateDocument({
      ...currentDoc,
      templateId: tpl.id,
      themeColor: tpl.primaryColor,
    });
    setCurrentDoc(updated);
  };

  // Currency selection
  const handleSelectCurrency = (currencyCode: string) => {
    const curr = DEFAULT_CURRENCIES[currencyCode] || DEFAULT_CURRENCIES.PKR;
    const updated = recalculateDocument({
      ...currentDoc,
      currency: curr,
    });
    setCurrentDoc(updated);
    showToast(`Currency changed to ${curr.code} (${curr.symbol})`);
  };

  // Toggle Quotation 🔁 Invoice
  const handleToggleDocType = () => {
    const isNowInvoice = currentDoc.type === "quotation";
    const newType = isNowInvoice ? "invoice" : "quotation";
    const prefix = isNowInvoice ? "INV" : "QT";

    const updated = recalculateDocument({
      ...currentDoc,
      type: newType,
      docNumber: `${prefix}-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
    });
    setCurrentDoc(updated);
    showToast(`Converted document to ${isNowInvoice ? "Tax Invoice" : "Quotation"}`);
  };

  // AI Generation from Voice / Prompt
  const handleGenerateAI = async (prompt: string) => {
    if (!prompt || !prompt.trim()) return;
    setIsGeneratingAI(true);
    try {
      const response = await fetch("/api/ai/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt,
          companyContext: activeCompany,
          currentDoc,
        }),
      });

      let resData: any = {};
      try {
        resData = await response.json();
      } catch (jsonErr) {
        console.warn("JSON parse issue:", jsonErr);
      }

      const extracted = resData?.data || {};

      // Merge extracted fields deterministically
      const updatedCompany = extracted.company
        ? { ...currentDoc.company, ...extracted.company }
        : currentDoc.company;

      if (extracted.company) {
        setActiveCompany(updatedCompany);
        saveCompanyProfile(updatedCompany);
      }

      const merged = recalculateDocument({
        ...currentDoc,
        company: updatedCompany,
        type: extracted.type || currentDoc.type,
        docNumber: extracted.docNumber || currentDoc.docNumber,
        referenceNo: extracted.referenceNo || currentDoc.referenceNo,
        issueDate: extracted.issueDate || currentDoc.issueDate,
        validUntil: extracted.validUntil || currentDoc.validUntil,
        client: {
          ...currentDoc.client,
          ...(extracted.client || {}),
        },
        items:
          Array.isArray(extracted.items) && extracted.items.length > 0
            ? extracted.items
            : currentDoc.items,
        taxes:
          Array.isArray(extracted.taxes)
            ? extracted.taxes
            : currentDoc.taxes,
        currency: extracted.currency || currentDoc.currency,
        overallDiscountValue:
          extracted.overallDiscountValue !== undefined
            ? extracted.overallDiscountValue
            : currentDoc.overallDiscountValue,
        shippingFee:
          extracted.shippingFee !== undefined
            ? extracted.shippingFee
            : currentDoc.shippingFee,
        notes: extracted.notes || currentDoc.notes,
        termsAndConditions:
          extracted.termsAndConditions || currentDoc.termsAndConditions,
      });

      setCurrentDoc(merged);
      try {
        confetti({ particleCount: 40, spread: 70, origin: { y: 0.2 } });
      } catch (confettiErr) {}
      showToast("✅ Quotation Updated Successfully!");
    } catch (err: any) {
      console.warn("AI Generation handled error:", err);
      showToast("Quotation updated");
    } finally {
      setIsGeneratingAI(false);
    }
  };

  // Save Document
  const handleSaveDocument = async () => {
    setIsSaving(true);
    try {
      const updatedList = await saveDocument(currentDoc);
      setSavedDocs(updatedList);
      confetti({ particleCount: 50, spread: 60, origin: { y: 0.1 } });
      showToast(`Document #${currentDoc.docNumber} saved successfully!`);
    } catch (err) {
      console.error("Save error:", err);
      showToast("Failed to save document.");
    } finally {
      setIsSaving(false);
    }
  };

  // PDF Export
  const handleExportPdf = async () => {
    setIsExportingPdf(true);
    try {
      const success = await exportToPdf(currentDoc);
      if (success) {
        confetti({ particleCount: 60, spread: 80, origin: { y: 0.3 } });
        showToast("PDF downloaded successfully!");
      } else {
        showToast("Could not generate PDF. You can also use Print -> Save as PDF.");
      }
    } catch (e) {
      showToast("PDF download failed.");
    } finally {
      setIsExportingPdf(false);
    }
  };

  // Word Template Imported Handler
  const handleTemplateImported = async (newTpl: TemplateTheme, newComp: CompanyProfile) => {
    const updatedCompanies = await saveCompanyProfile(newComp);
    setCompanies(updatedCompanies);
    setActiveCompany(newComp);

    const updatedTemplates = await saveCustomTemplate(newTpl);
    setTemplates(updatedTemplates);
    setActiveTemplate(newTpl);

    const updatedDoc = recalculateDocument({
      ...currentDoc,
      company: newComp,
      templateId: newTpl.id,
      themeColor: newTpl.primaryColor,
      termsAndConditions: newComp.defaultTerms || currentDoc.termsAndConditions,
      notes: newComp.defaultNotes || currentDoc.notes,
    });

    setCurrentDoc(updatedDoc);
    confetti({ particleCount: 80, spread: 100, origin: { y: 0.3 } });
    showToast(`Template "${newTpl.name}" imported and activated!`);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-100 text-slate-900 selection:bg-indigo-600 selection:text-white">
      {/* Top Navigation */}
      <Navbar
        document={currentDoc}
        companies={companies}
        templates={templates}
        activeCompany={activeCompany}
        activeTemplate={activeTemplate}
        onSelectCompany={handleSelectCompany}
        onSelectTemplate={handleSelectTemplate}
        onSelectCurrency={handleSelectCurrency}
        onToggleDocType={handleToggleDocType}
        onSaveDocument={handleSaveDocument}
        onExportPdf={handleExportPdf}
        onPrint={() => window.print()}
        onOpenWhatsApp={() => setIsWhatsAppModalOpen(true)}
        onOpenHistory={() => setIsHistoryModalOpen(true)}
        onOpenCompanyModal={() => setIsCompanyModalOpen(true)}
        onOpenTemplateImporter={() => setIsTemplateImporterOpen(true)}
        isSaving={isSaving}
        isExportingPdf={isExportingPdf}
      />

      {/* Main Split-Screen Workspace */}
      <main className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-0 overflow-hidden min-h-[calc(100vh-65px)]">
        {/* Left Side: Input, Voice & Controls (5 Cols) */}
        <div className="lg:col-span-5 h-full overflow-hidden no-print">
          <EditorSidebar
            document={currentDoc}
            theme={activeTemplate}
            templates={templates}
            onUpdateDocument={setCurrentDoc}
            onUpdateTheme={setActiveTemplate}
            onGenerateAI={handleGenerateAI}
            isGeneratingAI={isGeneratingAI}
          />
        </div>

        {/* Right Side: Live Pixel-Perfect A4 Document Preview (7 Cols) */}
        <div className="lg:col-span-7 h-full overflow-hidden p-3 sm:p-5 flex flex-col">
          <DocumentPreview
            document={currentDoc}
            theme={activeTemplate}
            isEditable={true}
            onUpdateDocument={setCurrentDoc}
          />
        </div>
      </main>

      {/* Senior-Friendly Large Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 px-5 py-3.5 rounded-2xl bg-slate-900 border-2 border-indigo-500 shadow-2xl text-sm font-bold text-white flex items-center space-x-2.5 animate-in slide-in-from-bottom-5">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse inline-block" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Modals */}
      <CompanyModal
        isOpen={isCompanyModalOpen}
        onClose={() => setIsCompanyModalOpen(false)}
        companies={companies}
        activeCompanyId={activeCompany.id}
        onSelectCompany={handleSelectCompany}
        onSaveCompany={async (comp) => {
          const updated = await saveCompanyProfile(comp);
          setCompanies(updated);
          setActiveCompany(comp);
          showToast(`Company profile "${comp.name}" saved!`);
        }}
        onDeleteCompany={async (id) => {
          const updated = await deleteCompanyProfile(id);
          setCompanies(updated);
          if (activeCompany.id === id && updated[0]) {
            setActiveCompany(updated[0]);
          }
          showToast("Company profile deleted.");
        }}
      />

      <WordTemplateImporterModal
        isOpen={isTemplateImporterOpen}
        onClose={() => setIsTemplateImporterOpen(false)}
        onTemplateImported={handleTemplateImported}
      />

      <DocumentHistoryModal
        isOpen={isHistoryModalOpen}
        onClose={() => setIsHistoryModalOpen(false)}
        documents={savedDocs}
        onLoadDocument={(doc) => {
          setCurrentDoc(doc);
          const comp = companies.find((c) => c.id === doc.company.id) || doc.company;
          setActiveCompany(comp);
          const tpl = templates.find((t) => t.id === doc.templateId) || templates[0];
          setActiveTemplate(tpl);
          showToast(`Loaded ${doc.type} #${doc.docNumber}`);
        }}
        onDeleteDocument={async (docId) => {
          const updated = await deleteDocument(docId);
          setSavedDocs(updated);
          showToast("Document removed from history.");
        }}
        onConvertToInvoice={(doc) => {
          const converted = recalculateDocument({
            ...doc,
            type: "invoice",
            docNumber: `INV-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
          });
          setCurrentDoc(converted);
          showToast(`Converted quotation #${doc.docNumber} to Tax Invoice!`);
        }}
      />

      <WhatsAppModal
        isOpen={isWhatsAppModalOpen}
        onClose={() => setIsWhatsAppModalOpen(false)}
        document={currentDoc}
      />
    </div>
  );
}
