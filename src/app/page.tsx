"use client";

import React, { useState, useEffect } from "react";
import {
  CompanyProfile,
  DocumentType,
  InvoiceDocument,
  PreviewMode,
  TemplateTheme,
} from "@/types";
import { BUILTIN_TEMPLATES } from "@/types/template";
import { DEFAULT_SAMPLE_COMPANIES } from "@/types/company";
import {
  createInitialSampleQuotation,
  deriveDocumentForType,
  generateNextSerialNumber,
  recalculateDocument,
  DEFAULT_CURRENCIES,
} from "@/lib/math-engine";
import { fallbackConversationalExtraction } from "@/lib/ai-extractor";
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
import { exportCompleteSetToPdf, exportToPdf } from "@/lib/export-utils";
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
  const [companies, setCompanies] = useState<CompanyProfile[]>(
    DEFAULT_SAMPLE_COMPANIES
  );
  const [templates, setTemplates] = useState<TemplateTheme[]>(BUILTIN_TEMPLATES);
  const [activeCompany, setActiveCompany] = useState<CompanyProfile>(
    DEFAULT_SAMPLE_COMPANIES[0]
  );
  const [activeTemplate, setActiveTemplate] = useState<TemplateTheme>(
    BUILTIN_TEMPLATES[0]
  );
  const [currentDoc, setCurrentDoc] = useState<InvoiceDocument>(() =>
    createInitialSampleQuotation()
  );
  const [previewMode, setPreviewMode] = useState<PreviewMode>("set");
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

        // Align initial unsaved workspace serial to next available sequence if history exists
        if (docs.length > 0) {
          const nextSerial = generateNextSerialNumber(docs);
          setCurrentDoc((prev) =>
            recalculateDocument({
              ...prev,
              id: `set_${nextSerial}`,
              setId: `set_${nextSerial}`,
              serialNumber: nextSerial,
              company: defComp || prev.company,
            })
          );
        }

        if (user && user.uid) {
          const unsub = subscribeToUserDocuments(user.uid, (firestoreDocs) => {
            if (firestoreDocs && firestoreDocs.length > 0) {
              setSavedDocs(firestoreDocs.map((d) => recalculateDocument(d)));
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

  // Switch preview mode (Complete Set vs Quotation vs Invoice vs DC Challan)
  // Keeping serial numbers & all data 100% aligned!
  const handleChangePreviewMode = (mode: PreviewMode) => {
    setPreviewMode(mode);
    if (mode !== "set") {
      setCurrentDoc((prev) => deriveDocumentForType(prev, mode));
    }
  };

  // Start a brand new aligned 3-in-1 Document Set with sequential serial number
  const handleCreateNewSet = () => {
    const pool = [...savedDocs, currentDoc];
    const nextSerial = generateNextSerialNumber(pool);
    const todayIso = new Date().toISOString().split("T")[0];
    const validIso = new Date(Date.now() + 15 * 24 * 60 * 60 * 1000)
      .toISOString()
      .split("T")[0];

    const freshDoc = recalculateDocument({
      id: `set_${nextSerial}_${Date.now()}`,
      setId: `set_${nextSerial}`,
      serialNumber: nextSerial,
      type: previewMode === "set" ? "quotation" : previewMode,
      issueDate: todayIso,
      validUntil: validIso,
      dueDate: validIso,
      referenceNo: "",
      poNumber: "",
      company: activeCompany,
      client: {
        name: "",
        companyName: "",
        contactPerson: "",
        phone: "",
        email: "",
        address: "",
        ntnNumber: "",
      },
      items: [
        {
          id: `item_${Date.now()}`,
          serialNo: 1,
          itemCode: "SN-001",
          description: "Enter Item / Material Description",
          specification: "",
          quantity: 1,
          unit: "pcs",
          unitPrice: 0,
          discountPercent: 0,
          total: 0,
          remarks: "Delivered in Good Order",
        },
      ],
      taxes: currentDoc.taxes,
      currency: currentDoc.currency,
      templateId: activeTemplate.id,
      themeColor: activeTemplate.primaryColor,
      notes: activeCompany.defaultNotes ?? "",
      termsAndConditions: activeCompany.defaultTerms ?? [],
    });

    setCurrentDoc(freshDoc);
    setPreviewMode("set");
    showToast(
      `New Aligned Set #${nextSerial} created (${freshDoc.quotationNo} • ${freshDoc.invoiceNo} • ${freshDoc.dcNo})`
    );
  };

  // Company selection
  const handleSelectCompany = (companyId: string) => {
    const comp = companies.find((c) => c.id === companyId);
    if (!comp) return;
    setActiveCompany(comp);

    const updated = recalculateDocument({
      ...currentDoc,
      company: comp,
      notes: comp.defaultNotes ?? currentDoc.notes,
      termsAndConditions: comp.defaultTerms ?? currentDoc.termsAndConditions,
    });
    setCurrentDoc(updated);
    showToast(`Switched company to: ${comp.name}`);
  };

  // Pre-Built Template selection (applies immediately to Quotation, Invoice & DC Challan)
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
    showToast(`Applied template "${tpl.name}" to Quotation, Invoice & DC Challan`);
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

  // AI Generation from Voice / Prompt -> Updates Complete Set in one go
  const handleGenerateAI = async (prompt: string) => {
    if (!prompt || !prompt.trim()) return;
    setIsGeneratingAI(true);
    try {
      let extracted: any = null;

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

        if (response.ok) {
          const resData = await response.json();
          if (resData?.success && resData?.data) {
            extracted = resData.data;
          }
        }
      } catch (netErr) {
        console.warn("API fetch fallback to local parser:", netErr);
      }

      if (!extracted) {
        extracted = fallbackConversationalExtraction(
          prompt,
          activeCompany,
          currentDoc
        );
      }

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
        serialNumber: extracted.serialNumber || currentDoc.serialNumber,
        referenceNo: extracted.referenceNo ?? currentDoc.referenceNo,
        issueDate: extracted.issueDate || currentDoc.issueDate,
        validUntil: extracted.validUntil || currentDoc.validUntil,
        client: {
          ...currentDoc.client,
          ...(extracted.client || {}),
        },
        deliveryDetails: {
          ...(currentDoc.deliveryDetails || {}),
          ...(extracted.deliveryDetails || {}),
        },
        items:
          Array.isArray(extracted.items) && extracted.items.length > 0
            ? extracted.items
            : currentDoc.items,
        taxes: Array.isArray(extracted.taxes) ? extracted.taxes : currentDoc.taxes,
        currency: extracted.currency || currentDoc.currency,
        overallDiscountType:
          extracted.overallDiscountType || currentDoc.overallDiscountType,
        overallDiscountValue:
          extracted.overallDiscountValue !== undefined
            ? extracted.overallDiscountValue
            : currentDoc.overallDiscountValue,
        shippingFee:
          extracted.shippingFee !== undefined
            ? extracted.shippingFee
            : currentDoc.shippingFee,
        notes: extracted.notes ?? currentDoc.notes,
        termsAndConditions:
          extracted.termsAndConditions || currentDoc.termsAndConditions,
      });

      setCurrentDoc(merged);
      try {
        confetti({ particleCount: 40, spread: 70, origin: { y: 0.2 } });
      } catch {}
      showToast(
        `Complete Set #${merged.serialNumber} Updated (${merged.quotationNo} • ${merged.invoiceNo} • ${merged.dcNo})`
      );
    } catch (err: any) {
      console.warn("AI Generation handled error:", err);
      showToast("Document set updated");
    } finally {
      setIsGeneratingAI(false);
    }
  };

  // Save Complete Set (Quotation + Invoice + DC Challan)
  const handleSaveDocument = async () => {
    setIsSaving(true);
    try {
      const updatedList = await saveDocument(currentDoc);
      setSavedDocs(updatedList);
      confetti({ particleCount: 50, spread: 60, origin: { y: 0.1 } });
      showToast(
        `Saved Complete Set #${currentDoc.serialNumber} (${currentDoc.quotationNo}, ${currentDoc.invoiceNo}, ${currentDoc.dcNo})!`
      );
    } catch (err) {
      console.error("Save error:", err);
      showToast("Failed to save document set.");
    } finally {
      setIsSaving(false);
    }
  };

  // Export Complete 3-in-1 Set PDF (Quotation + Invoice + DC Challan in one go)
  const handleExportCompleteSetPdf = async () => {
    setIsExportingPdf(true);
    try {
      const success = await exportCompleteSetToPdf(currentDoc);
      if (success) {
        confetti({ particleCount: 60, spread: 80, origin: { y: 0.3 } });
        showToast(
          `Downloaded Complete Set PDF (${currentDoc.quotationNo} + ${currentDoc.invoiceNo} + ${currentDoc.dcNo})!`
        );
      } else {
        showToast("Could not generate PDF. Try Print -> Save as PDF.");
      }
    } catch {
      showToast("PDF download failed.");
    } finally {
      setIsExportingPdf(false);
    }
  };

  // Export Single Document PDF (Quotation only, Invoice only, or DC only)
  const handleExportSinglePdf = async (targetType: DocumentType) => {
    setIsExportingPdf(true);
    try {
      const success = await exportToPdf(currentDoc, targetType);
      if (success) {
        const num =
          targetType === "invoice"
            ? currentDoc.invoiceNo
            : targetType === "dc"
            ? currentDoc.dcNo
            : currentDoc.quotationNo;
        showToast(`Downloaded ${num} PDF!`);
      } else {
        showToast("Could not generate PDF.");
      }
    } catch {
      showToast("PDF download failed.");
    } finally {
      setIsExportingPdf(false);
    }
  };

  // Word Template Imported Handler
  const handleTemplateImported = async (
    newTpl: TemplateTheme,
    newComp: CompanyProfile
  ) => {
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
    showToast(`Template "${newTpl.name}" imported for Quotation, Invoice & DC!`);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-100 text-slate-900 selection:bg-teal-700 selection:text-white">
      {/* Top Navigation */}
      <Navbar
        document={currentDoc}
        previewMode={previewMode}
        companies={companies}
        templates={templates}
        activeCompany={activeCompany}
        activeTemplate={activeTemplate}
        onSelectCompany={handleSelectCompany}
        onSelectTemplate={handleSelectTemplate}
        onSelectCurrency={handleSelectCurrency}
        onChangePreviewMode={handleChangePreviewMode}
        onCreateNewSet={handleCreateNewSet}
        onSaveDocument={handleSaveDocument}
        onExportCompleteSetPdf={handleExportCompleteSetPdf}
        onExportSinglePdf={handleExportSinglePdf}
        onPrint={() => window.print()}
        onOpenWhatsApp={() => setIsWhatsAppModalOpen(true)}
        onOpenHistory={() => setIsHistoryModalOpen(true)}
        onOpenCompanyModal={() => setIsCompanyModalOpen(true)}
        onOpenTemplateImporter={() => setIsTemplateImporterOpen(true)}
        isSaving={isSaving}
        isExportingPdf={isExportingPdf}
      />

      {/* Main Split-Screen Workspace */}
      <main className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-0 overflow-hidden lg:h-[calc(100vh-62px)]">
        {/* Left Side: Input, Voice, Serials & Pre-Built Template Controls (5 Cols) */}
        <div className="lg:col-span-5 h-full overflow-hidden no-print">
          <EditorSidebar
            document={currentDoc}
            theme={activeTemplate}
            templates={templates}
            onUpdateDocument={(updated) => setCurrentDoc(recalculateDocument(updated))}
            onUpdateTheme={setActiveTemplate}
            onGenerateAI={handleGenerateAI}
            isGeneratingAI={isGeneratingAI}
          />
        </div>

        {/* Right Side: Live A4 Complete Set Preview — Quotation + Invoice + DC (7 Cols) */}
        <div className="lg:col-span-7 h-full overflow-hidden p-3 sm:p-4 flex flex-col print-visible-container">
          <DocumentPreview
            document={currentDoc}
            theme={activeTemplate}
            previewMode={previewMode}
            onChangePreviewMode={handleChangePreviewMode}
            isEditable={true}
            onUpdateDocument={(updated) => setCurrentDoc(recalculateDocument(updated))}
          />
        </div>
      </main>

      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 px-5 py-3.5 rounded-2xl bg-slate-900 border border-teal-500 shadow-2xl text-sm font-bold text-white flex items-center space-x-2.5 animate-in slide-in-from-bottom-5 no-print">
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
          setCurrentDoc((prev) => recalculateDocument({ ...prev, company: comp }));
          showToast(`Company profile "${comp.name}" saved!`);
        }}
        onDeleteCompany={async (id) => {
          const updated = await deleteCompanyProfile(id);
          setCompanies(updated);
          if (activeCompany.id === id && updated[0]) {
            setActiveCompany(updated[0]);
            setCurrentDoc((prev) =>
              recalculateDocument({ ...prev, company: updated[0] })
            );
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
        onLoadDocument={(doc, targetMode = "set") => {
          const normalized = recalculateDocument(doc);
          setCurrentDoc(normalized);
          setPreviewMode(targetMode);
          const comp =
            companies.find((c) => c.id === normalized.company.id) ||
            normalized.company;
          setActiveCompany(comp);
          const tpl =
            templates.find((t) => t.id === normalized.templateId) || templates[0];
          setActiveTemplate(tpl);
          showToast(
            `Loaded Set #${normalized.serialNumber} (${normalized.quotationNo} • ${normalized.invoiceNo} • ${normalized.dcNo})`
          );
        }}
        onDeleteDocument={async (docId) => {
          const updated = await deleteDocument(docId);
          setSavedDocs(updated);
          showToast("Document set removed from history.");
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
