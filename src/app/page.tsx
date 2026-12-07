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
import {
  AppSidebar,
  WorkspaceSection,
} from "@/components/layout/AppSidebar";
import { TopHeader } from "@/components/layout/TopHeader";
import { HomeLandingView } from "@/components/home/HomeLandingView";
import { SavedSetsView } from "@/components/views/SavedSetsView";
import { TemplatesView } from "@/components/views/TemplatesView";
import { CompaniesView } from "@/components/views/CompaniesView";
import { SettingsView } from "@/components/views/SettingsView";
import { EditorSidebar } from "@/components/editor/EditorSidebar";
import { DocumentPreview } from "@/components/preview/DocumentPreview";
import { CompanyModal } from "@/components/modals/CompanyModal";
import { WordTemplateImporterModal } from "@/components/modals/WordTemplateImporterModal";
import { WhatsAppModal } from "@/components/modals/WhatsAppModal";
import confetti from "canvas-confetti";

import {
  getCurrentUser,
  ensureAuthenticatedUser,
  subscribeToUserDocuments,
} from "@/lib/firebase";

export default function Home() {
  // Primary Navigation State — First Screen lands on Home Page
  const [activeSection, setActiveSection] =
    useState<WorkspaceSection>("home");
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] =
    useState<boolean>(false);

  // Core Business Data States
  const [companies, setCompanies] = useState<CompanyProfile[]>(
    DEFAULT_SAMPLE_COMPANIES
  );
  const [templates, setTemplates] =
    useState<TemplateTheme[]>(BUILTIN_TEMPLATES);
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
  const [isWhatsAppModalOpen, setIsWhatsAppModalOpen] = useState(false);

  // Load stored data on mount & subscribe to Firestore
  useEffect(() => {
    let unsubscribeFirestore: (() => void) | null = null;

    async function loadData() {
      try {
        const user = getCurrentUser() || (await ensureAuthenticatedUser());

        const storedComps = await getStoredCompanies();
        setCompanies(storedComps);
        const defComp =
          storedComps.find((c) => c.isDefault) || storedComps[0];
        if (defComp) setActiveCompany(defComp);

        const storedTpls = await getStoredTemplates();
        setTemplates(storedTpls);
        if (storedTpls[0]) setActiveTemplate(storedTpls[0]);

        const docs = await getSavedDocuments();
        setSavedDocs(docs);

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
  const handleChangePreviewMode = (mode: PreviewMode) => {
    setPreviewMode(mode);
    if (mode !== "set") {
      setCurrentDoc((prev) => deriveDocumentForType(prev, mode));
    }
  };

  // Open the Document Editor workspace from Home / CTAs
  const handleOpenEditor = (mode: PreviewMode = "set") => {
    handleChangePreviewMode(mode);
    setActiveSection("editor");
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
    setActiveSection("editor");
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

  // Pre-Built Template selection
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
    showToast(
      `Applied template "${tpl.name}" to Quotation, Invoice & DC Challan`
    );
  };

  // Theme customization update
  const handleUpdateTheme = (updatedTheme: TemplateTheme) => {
    setActiveTemplate(updatedTheme);
    setCurrentDoc((prev) =>
      recalculateDocument({
        ...prev,
        templateId: updatedTheme.id,
        themeColor: updatedTheme.primaryColor,
      })
    );
  };

  // Currency selection
  const handleSelectCurrency = (currencyCode: string) => {
    const curr =
      DEFAULT_CURRENCIES[currencyCode] || DEFAULT_CURRENCIES.PKR;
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
        taxes: Array.isArray(extracted.taxes)
          ? extracted.taxes
          : currentDoc.taxes,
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
        confetti({ particleCount: 35, spread: 65, origin: { y: 0.2 } });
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
      confetti({ particleCount: 45, spread: 60, origin: { y: 0.1 } });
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
        confetti({ particleCount: 55, spread: 75, origin: { y: 0.3 } });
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
      termsAndConditions:
        newComp.defaultTerms || currentDoc.termsAndConditions,
      notes: newComp.defaultNotes || currentDoc.notes,
    });

    setCurrentDoc(updatedDoc);
    setActiveSection("editor");
    confetti({ particleCount: 70, spread: 90, origin: { y: 0.3 } });
    showToast(
      `Template "${newTpl.name}" imported for Quotation, Invoice & DC!`
    );
  };

  // Load Saved Set into Editor
  const handleLoadSavedDocument = (
    doc: InvoiceDocument,
    targetMode: PreviewMode = "set"
  ) => {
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
    setActiveSection("editor");
    showToast(
      `Loaded Set #${normalized.serialNumber} (${normalized.quotationNo} • ${normalized.invoiceNo} • ${normalized.dcNo})`
    );
  };

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden flex bg-[#F4F7F8] text-slate-900 selection:bg-[#0D6E66] selection:text-white print-visible-container">
      {/* Persistent Collapsible Left Sidebar */}
      <AppSidebar
        activeSection={activeSection}
        onNavigate={(section) => setActiveSection(section)}
        savedCount={savedDocs.length}
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={() => setIsSidebarCollapsed((prev) => !prev)}
        isMobileOpen={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
      />

      {/* Right Main Workspace Column */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0 lg:h-full print-visible-container">
        <TopHeader
          activeSection={activeSection}
          document={currentDoc}
          companies={companies}
          templates={templates}
          activeCompany={activeCompany}
          activeTemplate={activeTemplate}
          onSelectCompany={handleSelectCompany}
          onSelectTemplate={handleSelectTemplate}
          onSelectCurrency={handleSelectCurrency}
          onNavigate={setActiveSection}
          onCreateNewSet={handleCreateNewSet}
          onSaveDocument={handleSaveDocument}
          onExportCompleteSetPdf={handleExportCompleteSetPdf}
          onExportSinglePdf={handleExportSinglePdf}
          onPrint={() => window.print()}
          onOpenWhatsApp={() => setIsWhatsAppModalOpen(true)}
          onOpenCompanyModal={() => setIsCompanyModalOpen(true)}
          onOpenTemplateImporter={() => setIsTemplateImporterOpen(true)}
          onOpenMobileSidebar={() => setIsMobileSidebarOpen(true)}
          isSaving={isSaving}
          isExportingPdf={isExportingPdf}
        />

        {/* Workspace Active Section Content */}
        {activeSection === "home" && (
          <HomeLandingView
            document={currentDoc}
            savedDocs={savedDocs}
            onStartCreateSet={(mode) => handleOpenEditor(mode || "set")}
            onNavigate={setActiveSection}
            onOpenTemplateImporter={() => setIsTemplateImporterOpen(true)}
            onLoadSavedDocument={handleLoadSavedDocument}
          />
        )}

        {activeSection === "editor" && (
          <main className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-0 overflow-hidden print-visible-container">
            {/* Left Split Panel: Organized Document Forms & Docked AI Assistant (5 Cols) */}
            <div className="lg:col-span-5 h-full min-h-0 overflow-hidden no-print">
              <EditorSidebar
                document={currentDoc}
                theme={activeTemplate}
                templates={templates}
                onUpdateDocument={(updated) =>
                  setCurrentDoc(recalculateDocument(updated))
                }
                onUpdateTheme={handleUpdateTheme}
                onGenerateAI={handleGenerateAI}
                isGeneratingAI={isGeneratingAI}
              />
            </div>

            {/* Right Split Panel: Spacious Live A4 Preview (7 Cols) */}
            <div className="lg:col-span-7 h-full min-h-0 overflow-hidden flex flex-col print-visible-container">
              <DocumentPreview
                document={currentDoc}
                theme={activeTemplate}
                previewMode={previewMode}
                onChangePreviewMode={handleChangePreviewMode}
                isEditable={true}
                onUpdateDocument={(updated) =>
                  setCurrentDoc(recalculateDocument(updated))
                }
              />
            </div>
          </main>
        )}

        {activeSection === "saved" && (
          <SavedSetsView
            documents={savedDocs}
            onLoadDocument={handleLoadSavedDocument}
            onDeleteDocument={async (docId) => {
              const updated = await deleteDocument(docId);
              setSavedDocs(updated);
              showToast("Document set removed.");
            }}
            onCreateNewSet={() => handleOpenEditor("set")}
          />
        )}

        {activeSection === "templates" && (
          <TemplatesView
            templates={templates}
            activeTemplate={activeTemplate}
            onSelectTemplate={handleSelectTemplate}
            onUpdateTheme={handleUpdateTheme}
            onOpenTemplateImporter={() => setIsTemplateImporterOpen(true)}
            onOpenEditor={() => handleOpenEditor("set")}
          />
        )}

        {activeSection === "companies" && (
          <CompaniesView
            companies={companies}
            activeCompany={activeCompany}
            onSelectCompany={handleSelectCompany}
            onOpenCompanyModal={() => setIsCompanyModalOpen(true)}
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
        )}

        {activeSection === "settings" && (
          <SettingsView
            document={currentDoc}
            companies={companies}
            templates={templates}
            activeCompany={activeCompany}
            activeTemplate={activeTemplate}
            previewMode={previewMode}
            savedCount={savedDocs.length}
            onSelectCompany={handleSelectCompany}
            onSelectTemplate={handleSelectTemplate}
            onSelectCurrency={handleSelectCurrency}
            onChangePreviewMode={handleChangePreviewMode}
            onUpdateSerial={(serial) =>
              setCurrentDoc((prev) =>
                recalculateDocument({ ...prev, serialNumber: serial })
              )
            }
          />
        )}
      </div>

      {/* Subtle Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl bg-[#073B3A] border border-[#135D5A] shadow-xl text-xs font-semibold text-white flex items-center gap-2.5 no-print">
          <span className="w-2 h-2 rounded-full bg-[#34D399] inline-block" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Reused Modals */}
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
          setCurrentDoc((prev) =>
            recalculateDocument({ ...prev, company: comp })
          );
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

      <WhatsAppModal
        isOpen={isWhatsAppModalOpen}
        onClose={() => setIsWhatsAppModalOpen(false)}
        document={currentDoc}
      />
    </div>
  );
}
