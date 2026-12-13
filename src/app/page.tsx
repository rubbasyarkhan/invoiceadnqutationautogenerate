"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  CompanyProfile,
  DocumentType,
  InvoiceDocument,
  PreviewMode,
  TemplateTheme,
} from "@/types";
import { BUILTIN_TEMPLATES } from "@/types/template";
import {
  DEFAULT_SAMPLE_COMPANIES,
  EMPTY_COMPANY_PLACEHOLDER,
} from "@/types/company";
import {
  createInitialSampleQuotation,
  deriveDocumentForType,
  recalculateDocument,
  DEFAULT_CURRENCIES,
} from "@/lib/math-engine";
import {
  allocateReferenceNumbersForTypes,
  peekNextReferenceNumber,
} from "@/lib/sequence-manager";
import {
  buildCompanyTemplateIdsMap,
  resolveTemplateForDocType,
} from "@/lib/template-resolver";
import { fallbackConversationalExtraction } from "@/lib/ai-extractor";
import {
  hydrateWorkspaceFromCloud,
  saveTemplateAndCompany,
  saveCompanyProfile,
  deleteCompanyProfile,
  saveCustomTemplate,
  deleteCustomTemplate,
  saveDocument,
  deleteDocument,
  resetAllWorkspaceData,
  isCloudWriteInProgress,
  wasRecentlyWrittenLocally,
} from "@/lib/storage-manager";
import {
  parseDocxFile,
  buildImportedTemplateAndCompany,
} from "@/lib/docx-parser";
import { exportCompleteSetToPdf, exportToPdf } from "@/lib/export-utils";
import {
  exportCompleteSetToDocx,
  exportSingleToDocx,
} from "@/lib/docx-exporter";
import { logEvent } from "@/lib/logger";
import {
  AppSidebar,
  WorkspaceSection,
} from "@/components/layout/AppSidebar";
import { TopHeader } from "@/components/layout/TopHeader";
import {
  HomeLandingView,
  EditorFocusTarget,
} from "@/components/home/HomeLandingView";
import { SavedSetsView } from "@/components/views/SavedSetsView";
import { TemplatesView } from "@/components/views/TemplatesView";
import { CompaniesView } from "@/components/views/CompaniesView";
import { SettingsView } from "@/components/views/SettingsView";
import {
  EditorSidebar,
  AccordionSection,
} from "@/components/editor/EditorSidebar";
import { DocumentPreview } from "@/components/preview/DocumentPreview";
import { CompanyModal } from "@/components/modals/CompanyModal";
import { WordTemplateImporterModal } from "@/components/modals/WordTemplateImporterModal";
import { WhatsAppModal } from "@/components/modals/WhatsAppModal";
import confetti from "canvas-confetti";

export default function Home() {
  // Primary Navigation State — First Screen lands on Home & Templates
  const [activeSection, setActiveSection] =
    useState<WorkspaceSection>("home");
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] =
    useState<boolean>(false);
  const [mobileEditorTab, setMobileEditorTab] = useState<"form" | "preview">(
    "form"
  );
  const [editorInitialSection, setEditorInitialSection] =
    useState<AccordionSection>("items");
  const [aiFocusTrigger, setAiFocusTrigger] = useState<number>(0);
  const [cloudSynced, setCloudSynced] = useState<boolean>(false);

  // Tracks whether an initial working document has been allocated in this session
  const hasAllocatedSessionDocRef = useRef<boolean>(false);

  // Core Business Data States — starts completely clean and hydrates from Cloud (/api/workspace)
  const [companies, setCompanies] = useState<CompanyProfile[]>([]);
  const [templates, setTemplates] =
    useState<TemplateTheme[]>(BUILTIN_TEMPLATES);
  const [activeCompany, setActiveCompany] = useState<CompanyProfile>(
    EMPTY_COMPANY_PLACEHOLDER
  );
  const [activeTemplate, setActiveTemplate] = useState<TemplateTheme>(
    BUILTIN_TEMPLATES[0]
  );
  const [currentDoc, setCurrentDoc] = useState<InvoiceDocument>(() =>
    createInitialSampleQuotation()
  );
  const [previewMode, setPreviewMode] = useState<PreviewMode>("quotation");
  const [savedDocs, setSavedDocs] = useState<InvoiceDocument[]>([]);

  // Loading / Generation states
  const [isGeneratingAI, setIsGeneratingAI] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Modals state
  const [isCompanyModalOpen, setIsCompanyModalOpen] = useState(false);
  const [isTemplateImporterOpen, setIsTemplateImporterOpen] = useState(false);
  const [importerInitialDocType, setImporterInitialDocType] = useState<
    DocumentType | undefined
  >(undefined);
  const [importerInitialCompanyId, setImporterInitialCompanyId] = useState<
    string | undefined
  >(undefined);
  const [isWhatsAppModalOpen, setIsWhatsAppModalOpen] = useState(false);

  // Hydrate shared workspace from Cloud (/api/workspace) on mount and whenever device tab regains focus
  useEffect(() => {
    let isMounted = true;

    async function loadData(isBackgroundRefresh = false) {
      if (
        isBackgroundRefresh &&
        (isCloudWriteInProgress() || wasRecentlyWrittenLocally(8000))
      ) {
        return;
      }
      try {
        const cloud = await hydrateWorkspaceFromCloud();
        if (!isMounted || cloud.skippedBecauseBusy) return;

        setCloudSynced(cloud.cloudSynced);
        setCompanies(cloud.companies);
        setTemplates(cloud.templates);
        setSavedDocs(cloud.documents);

        const defComp =
          cloud.companies.find(
            (c) =>
              c.linkedTemplates && Object.values(c.linkedTemplates).some(Boolean)
          ) ||
          cloud.companies.find((c) => c.isDefault) ||
          cloud.companies[0] ||
          EMPTY_COMPANY_PLACEHOLDER;
        setActiveCompany(defComp);

        const customForComp =
          defComp.id !== "comp_empty"
            ? cloud.templates.find(
                (t) =>
                  t.id === defComp.linkedTemplates?.quotation ||
                  t.id === defComp.linkedTemplates?.invoice ||
                  t.id === defComp.linkedTemplates?.dc ||
                  (t.isCustomImported && t.companyId === defComp.id)
              )
            : undefined;
        const initialTpl =
          customForComp ||
          cloud.templates.find((t) => t.isCustomImported) ||
          cloud.templates[0];
        if (initialTpl) setActiveTemplate(initialTpl);

        if (!hasAllocatedSessionDocRef.current) {
          const nextQt = peekNextReferenceNumber("quotation", cloud.documents);
          const nextInv = peekNextReferenceNumber("invoice", cloud.documents);
          const nextDc = peekNextReferenceNumber("dc", cloud.documents);
          const linkedMap = buildCompanyTemplateIdsMap(
            defComp,
            cloud.templates,
            initialTpl?.id
          );

          setCurrentDoc((prev) =>
            recalculateDocument({
              ...prev,
              quotationNo: nextQt,
              invoiceNo: nextInv,
              dcNo: nextDc,
              generatedTypes: [],
              company: defComp,
              templateId: initialTpl?.id || prev.templateId,
              templateIds: linkedMap,
              themeColor: initialTpl?.primaryColor || prev.themeColor,
            })
          );
        }
      } catch (err) {
        console.error("Initial load error:", err);
      }
    }

    loadData(false);

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        loadData(true);
      }
    };
    const handleFocus = () => {
      loadData(true);
    };
    window.addEventListener("focus", handleFocus);
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      isMounted = false;
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  /**
   * Collects already-generated reference numbers in currentDoc so a subsequent
   * "New" creation increments past unsaved in-memory numbers as well.
   */
  const getInMemoryGeneratedRefs = (
    docToCheck: InvoiceDocument
  ): Partial<Record<DocumentType, string[]>> => {
    const gen = docToCheck.generatedTypes || [];
    return {
      quotation:
        gen.includes("quotation") && docToCheck.quotationNo
          ? [docToCheck.quotationNo]
          : [],
      invoice:
        gen.includes("invoice") && docToCheck.invoiceNo
          ? [docToCheck.invoiceNo]
          : [],
      dc: gen.includes("dc") && docToCheck.dcNo ? [docToCheck.dcNo] : [],
    };
  };

  /**
   * Ensures the requested document type(s) have allocated independent reference numbers
   * on the current working document set, incrementing ONLY unallocated types.
   */
  const ensureCurrentDocTypesAllocated = (
    baseDoc: InvoiceDocument,
    mode: PreviewMode
  ): InvoiceDocument => {
    const neededTypes: DocumentType[] =
      mode === "set" ? ["quotation", "invoice", "dc"] : [mode];
    const existingGen = hasAllocatedSessionDocRef.current
      ? baseDoc.generatedTypes || []
      : [];
    const missingTypes = neededTypes.filter((t) => !existingGen.includes(t));

    let nextQt = baseDoc.quotationNo;
    let nextInv = baseDoc.invoiceNo;
    let nextDc = baseDoc.dcNo;
    let updatedGen = [...existingGen];

    if (missingTypes.length > 0) {
      const allocated = allocateReferenceNumbersForTypes(
        missingTypes,
        savedDocs,
        getInMemoryGeneratedRefs(baseDoc)
      );
      hasAllocatedSessionDocRef.current = true;

      if (allocated.quotation) nextQt = allocated.quotation;
      if (allocated.invoice) nextInv = allocated.invoice;
      if (allocated.dc) nextDc = allocated.dc;
      updatedGen = Array.from(new Set([...existingGen, ...missingTypes]));

      // Keep ungenerated companion types previewing their next independent sequence without incrementing
      if (!updatedGen.includes("quotation")) {
        nextQt = peekNextReferenceNumber("quotation", savedDocs);
      }
      if (!updatedGen.includes("invoice")) {
        nextInv = peekNextReferenceNumber("invoice", savedDocs);
      }
      if (!updatedGen.includes("dc")) {
        nextDc = peekNextReferenceNumber("dc", savedDocs);
      }
    }

    const activeDocType: DocumentType = mode === "set" ? baseDoc.type : mode;
    return recalculateDocument({
      ...baseDoc,
      type: activeDocType,
      quotationNo: nextQt,
      invoiceNo: nextInv,
      dcNo: nextDc,
      generatedTypes: updatedGen,
    });
  };

  // Switch preview mode (All 3 Set vs Quotation vs Invoice vs DC Challan)
  const handleChangePreviewMode = (mode: PreviewMode) => {
    setPreviewMode(mode);
    setCurrentDoc((prev) => {
      const withAllocated = ensureCurrentDocTypesAllocated(prev, mode);
      return mode === "set"
        ? withAllocated
        : deriveDocumentForType(withAllocated, mode);
    });
  };

  // Open the Document Editor workspace from Home / Sidebar / Clickable Feature Cards
  const handleOpenEditor = (
    mode: PreviewMode = "set",
    focusTarget?: EditorFocusTarget
  ) => {
    if (focusTarget === "customer") {
      setEditorInitialSection("customer");
    } else {
      setEditorInitialSection("items");
    }
    if (focusTarget === "ai") {
      setAiFocusTrigger((n) => n + 1);
    } else {
      setAiFocusTrigger(0);
    }

    setPreviewMode(mode);
    setCurrentDoc((prev) => {
      const withAllocated = ensureCurrentDocTypesAllocated(prev, mode);
      return mode === "set"
        ? withAllocated
        : deriveDocumentForType(withAllocated, mode);
    });
    setActiveSection("editor");
  };

  // Start a brand new document or complete 3-in-1 set with independent sequence increment
  const handleCreateNewSet = (
    targetMode: PreviewMode = "set",
    overrideCompany?: CompanyProfile,
    overrideTemplate?: TemplateTheme,
    allTplsOverride?: TemplateTheme[]
  ) => {
    const comp = overrideCompany || activeCompany;
    const tpl = overrideTemplate || activeTemplate;
    const tplPool = allTplsOverride || templates;

    const typesToCreate: DocumentType[] =
      targetMode === "set" ? ["quotation", "invoice", "dc"] : [targetMode];

    const avoidRefs = hasAllocatedSessionDocRef.current
      ? getInMemoryGeneratedRefs(currentDoc)
      : {};
    const allocated = allocateReferenceNumbersForTypes(
      typesToCreate,
      savedDocs,
      avoidRefs
    );
    hasAllocatedSessionDocRef.current = true;

    const quotationNo =
      allocated.quotation || peekNextReferenceNumber("quotation", savedDocs);
    const invoiceNo =
      allocated.invoice || peekNextReferenceNumber("invoice", savedDocs);
    const dcNo = allocated.dc || peekNextReferenceNumber("dc", savedDocs);

    const todayIso = new Date().toISOString().split("T")[0];
    const validIso = new Date(Date.now() + 15 * 24 * 60 * 60 * 1000)
      .toISOString()
      .split("T")[0];

    const linkedMap = buildCompanyTemplateIdsMap(comp, tplPool, tpl.id);
    if (
      overrideTemplate &&
      overrideTemplate.targetDocType &&
      overrideTemplate.targetDocType !== "all"
    ) {
      linkedMap[overrideTemplate.targetDocType] = overrideTemplate.id;
    }

    const primaryRef =
      targetMode === "invoice"
        ? invoiceNo
        : targetMode === "dc"
        ? dcNo
        : quotationNo;

    const bp = tpl.isCustomImported ? tpl.docxBlueprint : undefined;

    const initialTaxes =
      bp && bp.hasTaxInTemplate
        ? [{ id: "tax_1", name: "Sales Tax (GST)", rate: 18, amount: 0 }]
        : [];

    const freshDoc = recalculateDocument({
      id: `doc_${primaryRef}_${Date.now()}`,
      setId: `set_${primaryRef}_${Date.now()}`,
      serialNumber: primaryRef,
      quotationNo,
      invoiceNo,
      dcNo,
      generatedTypes: typesToCreate,
      type: targetMode === "set" ? "quotation" : targetMode,
      issueDate: todayIso,
      validUntil: validIso,
      dueDate: validIso,
      referenceNo: "",
      poNumber: "",
      company: comp,
      client: {
        name: "",
        companyName: "",
        contactPerson: "",
        designation: "",
        phone: "",
        email: "",
        address: "",
        ntnNumber: "",
      },
      items: [
        {
          id: `item_${Date.now()}`,
          serialNo: 1,
          itemCode: "",
          description: "",
          specification: "",
          quantity: 1,
          unit: "pcs",
          unitPrice: 0,
          discountPercent: 0,
          total: 0,
          remarks: "",
        },
      ],
      taxes: initialTaxes,
      overallDiscountValue: 0,
      currency: currentDoc.currency,
      templateId: tpl.id,
      templateIds: linkedMap,
      themeColor: tpl.primaryColor,
      notes: "",
      dcNotes: "",
      termsAndConditions: comp.defaultTerms ?? [],
    });

    setCurrentDoc(freshDoc);
    setPreviewMode(targetMode);
    setActiveSection("editor");

    if (targetMode === "set") {
      showToast(
        `New Document Set created (${freshDoc.quotationNo} • ${freshDoc.invoiceNo} • ${freshDoc.dcNo})`
      );
    } else {
      const label =
        targetMode === "invoice"
          ? `New Invoice ${freshDoc.invoiceNo}`
          : targetMode === "dc"
          ? `New Delivery Challan ${freshDoc.dcNo}`
          : `New Quotation ${freshDoc.quotationNo}`;
      showToast(`${label} created!`);
    }
  };

  // Clear all customer, items, discount, tax, and note fields while keeping active template & reference numbers
  const handleClearDocumentData = () => {
    setCurrentDoc((prev) =>
      recalculateDocument({
        ...prev,
        referenceNo: "",
        poNumber: "",
        client: {
          name: "",
          companyName: "",
          contactPerson: "",
          designation: "",
          phone: "",
          email: "",
          address: "",
          ntnNumber: "",
        },
        items: [
          {
            id: `item_${Date.now()}`,
            serialNo: 1,
            itemCode: "",
            description: "",
            specification: "",
            quantity: 1,
            unit: "pcs",
            unitPrice: 0,
            discountPercent: 0,
            total: 0,
            remarks: "",
          },
        ],
        overallDiscountValue: 0,
        taxes: [],
        shippingFee: 0,
        notes: "",
        dcNotes: "",
        termsAndConditions: [],
      })
    );
    showToast("Cleared all document fields — template is blank and ready.");
  };

  // Company selection (automatically activates that company's 3 linked templates)
  const handleSelectCompany = (companyId: string) => {
    const comp = companies.find((c) => c.id === companyId);
    if (!comp) return;
    setActiveCompany(comp);

    const linkedMap = buildCompanyTemplateIdsMap(
      comp,
      templates,
      activeTemplate.id
    );
    const activeSlotType: DocumentType =
      previewMode === "set" ? currentDoc.type : previewMode;
    const preferredTplId = linkedMap[activeSlotType] || activeTemplate.id;
    const preferredTpl =
      templates.find((t) => t.id === preferredTplId) || activeTemplate;
    setActiveTemplate(preferredTpl);

    const updated = recalculateDocument({
      ...currentDoc,
      company: comp,
      templateId: preferredTpl.id,
      templateIds: linkedMap,
      themeColor: preferredTpl.primaryColor,
      notes: comp.defaultNotes ?? currentDoc.notes,
      termsAndConditions: comp.defaultTerms ?? currentDoc.termsAndConditions,
    });
    setCurrentDoc(updated);
    showToast(`Switched company to: ${comp.name}`);
  };

  // Assign a template to one of a company's 3 linked slots (quotation | invoice | dc)
  const handleAssignCompanySlotTemplate = async (
    companyId: string,
    slot: DocumentType,
    templateId: string
  ) => {
    const comp = companies.find((c) => c.id === companyId);
    const tpl = templates.find((t) => t.id === templateId);
    if (!comp || !tpl) return;

    const updatedComp: CompanyProfile = {
      ...comp,
      linkedTemplates: {
        ...(comp.linkedTemplates || {}),
        [slot]: templateId,
      },
    };

    const updatedCompanies = await saveCompanyProfile(updatedComp);
    setCompanies(updatedCompanies);
    if (activeCompany.id === companyId) {
      setActiveCompany(updatedComp);
      setCurrentDoc((prev) =>
        recalculateDocument({
          ...prev,
          company: updatedComp,
          templateIds: buildCompanyTemplateIdsMap(
            updatedComp,
            templates,
            prev.templateId
          ),
        })
      );
    }
    showToast(`Linked "${tpl.name}" to ${comp.name} (${slot.toUpperCase()})`);
  };

  // Select a Template in TemplatesView / SettingsView
  const handleSelectTemplate = (
    templateId: string,
    forDocType?: DocumentType
  ) => {
    const tpl = templates.find((t) => t.id === templateId);
    if (!tpl) return;
    setActiveTemplate(tpl);

    const targetSlot =
      forDocType ||
      (tpl.targetDocType && tpl.targetDocType !== "all"
        ? tpl.targetDocType
        : undefined);

    const nextTemplateIds = targetSlot
      ? {
          ...(currentDoc.templateIds || {}),
          [targetSlot]: tpl.id,
        }
      : {
          quotation: tpl.id,
          invoice: tpl.id,
          dc: tpl.id,
        };

    const updated = recalculateDocument({
      ...currentDoc,
      templateId: tpl.id,
      templateIds: nextTemplateIds,
      themeColor: tpl.primaryColor,
    });
    setCurrentDoc(updated);
    showToast(`Selected template "${tpl.name}"`);
  };

  // Start creating a document directly from a chosen template (e.g. an uploaded Invoice .docx)
  const handleStartFromTemplate = (
    tpl: TemplateTheme,
    docType?: DocumentType
  ) => {
    const targetComp =
      (tpl.companyId && companies.find((c) => c.id === tpl.companyId)) ||
      activeCompany;
    setActiveCompany(targetComp);
    setActiveTemplate(tpl);

    const effectiveMode: PreviewMode =
      docType ||
      (tpl.targetDocType && tpl.targetDocType !== "all"
        ? tpl.targetDocType
        : "set");

    handleCreateNewSet(effectiveMode, targetComp, tpl, templates);
  };

  // Theme customization update
  const handleUpdateTheme = (updatedTheme: TemplateTheme) => {
    setActiveTemplate(updatedTheme);
    setTemplates((prev) =>
      prev.map((t) => (t.id === updatedTheme.id ? updatedTheme : t))
    );
    if (updatedTheme.isCustomImported) {
      saveCustomTemplate(updatedTheme);
    }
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

  // Open Word (.docx) Importer Modal (optionally pre-targeted to a company & slot)
  const handleOpenTemplateImporter = (
    docType?: DocumentType,
    companyId?: string
  ) => {
    setImporterInitialDocType(docType);
    setImporterInitialCompanyId(companyId || activeCompany.id);
    setIsTemplateImporterOpen(true);
  };

  // AI Generation from Voice / Prompt -> Updates synchronized document set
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

      if (extracted._matched === false) {
        logEvent({
          level: "warn",
          category: "prompt",
          action: "prompt_unmatched",
          message: `Prompt could not be parsed: "${prompt.slice(0, 120)}"`,
        });
        showToast(
          'Could not read items. Try: "Hanif Textile, 2 Motors 18500, 4 Coils 4200"'
        );
        return;
      }

      const updatedCompany = extracted.company
        ? { ...currentDoc.company, ...extracted.company }
        : currentDoc.company;

      const merged = recalculateDocument({
        ...currentDoc,
        company: updatedCompany,
        type: extracted.type || currentDoc.type,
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
      logEvent({
        category: "prompt",
        action: "prompt_applied",
        message:
          extracted._summary ||
          `Applied prompt to ${merged.quotationNo} (${merged.items.length} items)`,
        details: {
          prompt: prompt.slice(0, 160),
          client: merged.client.companyName || merged.client.name,
          itemCount: merged.items.length,
        },
      });
      try {
        confetti({ particleCount: 30, spread: 60, origin: { y: 0.2 } });
      } catch {}
      showToast(
        extracted._summary ||
          `Document updated (${merged.quotationNo} • ${merged.invoiceNo} • ${merged.dcNo})`
      );
    } catch (err: any) {
      console.warn("AI Generation handled error:", err);
      logEvent({
        level: "error",
        category: "prompt",
        action: "prompt_error",
        message: err?.message || "Prompt processing failed",
      });
      showToast("Could not process prompt. Please try again.");
    } finally {
      setIsGeneratingAI(false);
    }
  };

  // Save Document / Set
  const handleSaveDocument = async () => {
    setIsSaving(true);
    try {
      const docToSave = ensureCurrentDocTypesAllocated(currentDoc, previewMode);
      setCurrentDoc(docToSave);
      const updatedList = await saveDocument(docToSave);
      setSavedDocs(updatedList);
      logEvent({
        category: "document",
        action: "save_document",
        message: `Saved ${docToSave.quotationNo} / ${docToSave.invoiceNo} / ${docToSave.dcNo} for ${docToSave.client.companyName || docToSave.client.name || "Untitled"}`,
        details: {
          quotationNo: docToSave.quotationNo,
          invoiceNo: docToSave.invoiceNo,
          dcNo: docToSave.dcNo,
          grandTotal: docToSave.grandTotal,
        },
      });
      confetti({ particleCount: 45, spread: 60, origin: { y: 0.1 } });
      showToast(
        `Saved (${docToSave.quotationNo} • ${docToSave.invoiceNo} • ${docToSave.dcNo})!`
      );
    } catch (err: any) {
      console.error("Save error:", err);
      logEvent({
        level: "error",
        category: "document",
        action: "save_document_error",
        message: err?.message || "Failed to save document set",
      });
      showToast(err?.message || "Failed to save document set.");
    } finally {
      setIsSaving(false);
    }
  };

  // Export Complete 3-in-1 Set PDF (Quotation + Invoice + DC Challan in one go)
  const handleExportCompleteSetPdf = async () => {
    setIsExportingPdf(true);
    try {
      const allocatedSetDoc = ensureCurrentDocTypesAllocated(currentDoc, "set");
      setCurrentDoc(allocatedSetDoc);
      const success = await exportCompleteSetToPdf(allocatedSetDoc);
      logEvent({
        level: success ? "info" : "error",
        category: "pdf",
        action: "export_complete_set",
        message: success
          ? `Exported 3-in-1 PDF (${allocatedSetDoc.quotationNo} + ${allocatedSetDoc.invoiceNo} + ${allocatedSetDoc.dcNo})`
          : "Failed to export 3-in-1 PDF",
      });
      if (success) {
        confetti({ particleCount: 55, spread: 75, origin: { y: 0.3 } });
        showToast(
          `Downloaded Complete Set PDF (${allocatedSetDoc.quotationNo} + ${allocatedSetDoc.invoiceNo} + ${allocatedSetDoc.dcNo})!`
        );
      } else {
        showToast("Could not generate PDF. Try Print -> Save as PDF.");
      }
    } catch (err: any) {
      logEvent({
        level: "error",
        category: "pdf",
        action: "export_complete_set_error",
        message: err?.message || "PDF download failed",
      });
      showToast("PDF download failed.");
    } finally {
      setIsExportingPdf(false);
    }
  };

  // Export Single Document PDF (Quotation only, Invoice only, or DC only)
  const handleExportSinglePdf = async (targetType: DocumentType) => {
    setIsExportingPdf(true);
    try {
      const allocatedDoc = ensureCurrentDocTypesAllocated(
        currentDoc,
        targetType
      );
      setCurrentDoc(allocatedDoc);
      const success = await exportToPdf(allocatedDoc, targetType);
      const num =
        targetType === "invoice"
          ? allocatedDoc.invoiceNo
          : targetType === "dc"
          ? allocatedDoc.dcNo
          : allocatedDoc.quotationNo;
      logEvent({
        level: success ? "info" : "error",
        category: "pdf",
        action: "export_single_pdf",
        message: success
          ? `Exported ${targetType.toUpperCase()} PDF (${num})`
          : `Failed to export ${targetType.toUpperCase()} PDF`,
      });
      if (success) {
        showToast(`Downloaded ${num} PDF!`);
      } else {
        showToast("Could not generate PDF.");
      }
    } catch (err: any) {
      logEvent({
        level: "error",
        category: "pdf",
        action: "export_single_pdf_error",
        message: err?.message || "Single PDF download failed",
      });
      showToast("PDF download failed.");
    } finally {
      setIsExportingPdf(false);
    }
  };

  // Export Complete 3-in-1 Set as Word (.docx)
  const handleExportCompleteSetDocx = async () => {
    setIsExportingPdf(true);
    try {
      const allocatedSetDoc = ensureCurrentDocTypesAllocated(currentDoc, "set");
      setCurrentDoc(allocatedSetDoc);
      const success = await exportCompleteSetToDocx(
        allocatedSetDoc,
        templates,
        activeCompany,
        activeTemplate
      );
      logEvent({
        level: success ? "info" : "error",
        category: "pdf",
        action: "export_complete_set_docx",
        message: success
          ? `Exported 3-in-1 Word (.docx) (${allocatedSetDoc.quotationNo} + ${allocatedSetDoc.invoiceNo} + ${allocatedSetDoc.dcNo})`
          : "Failed to export 3-in-1 Word (.docx)",
      });
      if (success) {
        showToast(
          `Downloaded Complete Set Word (.docx) (${allocatedSetDoc.quotationNo} + ${allocatedSetDoc.invoiceNo} + ${allocatedSetDoc.dcNo})!`
        );
      } else {
        showToast("Could not generate Word file.");
      }
    } catch (err: any) {
      logEvent({
        level: "error",
        category: "pdf",
        action: "export_complete_set_docx_error",
        message: err?.message || "Word export failed",
      });
      showToast("Word file download failed.");
    } finally {
      setIsExportingPdf(false);
    }
  };

  // Export Single Document as Word (.docx)
  const handleExportSingleDocx = async (targetType: DocumentType) => {
    setIsExportingPdf(true);
    try {
      const allocatedDoc = ensureCurrentDocTypesAllocated(
        currentDoc,
        targetType
      );
      setCurrentDoc(allocatedDoc);
      const tpl = resolveTemplateForDocType(
        targetType,
        allocatedDoc,
        activeCompany,
        activeTemplate,
        templates
      );
      const success = await exportSingleToDocx(allocatedDoc, tpl, targetType);
      const num =
        targetType === "invoice"
          ? allocatedDoc.invoiceNo
          : targetType === "dc"
          ? allocatedDoc.dcNo
          : allocatedDoc.quotationNo;
      logEvent({
        level: success ? "info" : "error",
        category: "pdf",
        action: "export_single_docx",
        message: success
          ? `Exported ${targetType.toUpperCase()} Word (.docx) (${num})`
          : `Failed to export ${targetType.toUpperCase()} Word (.docx)`,
      });
      if (success) {
        showToast(`Downloaded ${num} Word (.docx)!`);
      } else {
        showToast("Could not generate Word file.");
      }
    } catch (err: any) {
      logEvent({
        level: "error",
        category: "pdf",
        action: "export_single_docx_error",
        message: err?.message || "Single Word export failed",
      });
      showToast("Word file download failed.");
    } finally {
      setIsExportingPdf(false);
    }
  };

  // Word Template Imported Handler — Links uploaded template to company slot & opens editor if requested
  const handleTemplateImported = async (
    newTpl: TemplateTheme,
    newComp: CompanyProfile,
    options?: { openInEditor?: boolean; targetDocType?: DocumentType }
  ) => {
    const slot =
      options?.targetDocType ||
      (newTpl.targetDocType && newTpl.targetDocType !== "all"
        ? newTpl.targetDocType
        : "invoice");

    // Reuse existing company profile if ID or normalized company name matches
    const existingMatch = companies.find(
      (c) =>
        c.id === newComp.id ||
        c.name.trim().toLowerCase() === newComp.name.trim().toLowerCase()
    );
    const mergedCompBase: CompanyProfile = existingMatch
      ? {
          ...existingMatch,
          tagline: existingMatch.tagline || newComp.tagline,
          address: existingMatch.address || newComp.address,
          phone: existingMatch.phone || newComp.phone,
          email: existingMatch.email || newComp.email,
          ntnNumber: existingMatch.ntnNumber || newComp.ntnNumber,
          bankDetails: existingMatch.bankDetails || newComp.bankDetails,
          logoUrl: existingMatch.logoUrl || newComp.logoUrl,
        }
      : newComp;

    const enrichedTpl: TemplateTheme = {
      ...newTpl,
      companyId: mergedCompBase.id,
      targetDocType: slot,
    };

    const enrichedComp: CompanyProfile = {
      ...mergedCompBase,
      linkedTemplates: {
        ...(mergedCompBase.linkedTemplates || {}),
        [slot]: enrichedTpl.id,
      },
    };

    const {
      templates: updatedTemplates,
      companies: updatedCompanies,
      cloudOk,
      cloudError,
    } = await saveTemplateAndCompany(enrichedTpl, enrichedComp);

    const savedTpl =
      updatedTemplates.find((t) => t.id === enrichedTpl.id) || enrichedTpl;
    const savedComp =
      updatedCompanies.find((c) => c.id === enrichedComp.id) || enrichedComp;

    setTemplates(updatedTemplates);
    setActiveTemplate(savedTpl);
    setCompanies(updatedCompanies);
    setActiveCompany(savedComp);
    setCloudSynced(cloudOk);

    logEvent({
      level: cloudOk ? "info" : "error",
      category: "upload",
      action: cloudOk ? "template_uploaded_synced" : "template_upload_sync_failed",
      message: cloudOk
        ? `Uploaded & synced ${slot.toUpperCase()} template "${savedTpl.name}" for ${savedComp.name}`
        : `Uploaded "${savedTpl.name}" locally but cloud sync failed: ${cloudError || "Unknown error"}`,
      details: { slot, templateId: savedTpl.id, companyName: savedComp.name, cloudOk },
    });

    const linkedMap = buildCompanyTemplateIdsMap(
      savedComp,
      updatedTemplates,
      savedTpl.id
    );

    if (options?.openInEditor !== false) {
      handleCreateNewSet(slot, savedComp, savedTpl, updatedTemplates);
      try {
        confetti({ particleCount: 55, spread: 75, origin: { y: 0.3 } });
      } catch {}
      showToast(
        cloudOk
          ? `Uploaded & synced "${savedTpl.name}" (${slot.toUpperCase()})!`
          : cloudError || "Saved locally, but cloud sync failed. Check internet."
      );
    } else {
      setCurrentDoc((prev) =>
        recalculateDocument({
          ...prev,
          company: savedComp,
          templateId: savedTpl.id,
          templateIds: linkedMap,
          themeColor: savedTpl.primaryColor,
        })
      );
      showToast(
        cloudOk
          ? `Saved ${slot.toUpperCase()} template & synced across all devices!`
          : cloudError || "Saved locally, but cloud sync failed. Check internet."
      );
    }
  };

  // 1-Click Direct Word (.docx) Upload — Zero-Modal Flow for Non-Tech Users
  const handleQuickUploadDocx = async (file: File, docType: DocumentType) => {
    logEvent({
      category: "upload",
      action: "docx_upload_start",
      message: `Uploading "${file.name}" (${Math.round(file.size / 1024)} KB) for ${docType.toUpperCase()}`,
      details: { fileName: file.name, sizeBytes: file.size, docType },
    });
    const buffer = await file.arrayBuffer();
    const parsed = await parseDocxFile(buffer, file.name);
    if (!parsed.text.trim() && parsed.blueprint.columns.length === 0) {
      logEvent({
        level: "error",
        category: "upload",
        action: "docx_parse_failed",
        message: `Could not read Word file "${file.name}"`,
      });
      throw new Error(
        "Could not read this Word file. Please upload a valid .docx file."
      );
    }

    const existingComp =
      companies.length > 0 && activeCompany.id !== "comp_empty"
        ? activeCompany
        : undefined;

    const built = buildImportedTemplateAndCompany(parsed, {
      overrideDocType: docType,
      existingCompany: existingComp,
      fileName: file.name,
    });

    await handleTemplateImported(built.template, built.company, {
      openInEditor: activeSection === "editor",
      targetDocType: docType,
    });
  };

  const handleDeleteTemplate = async (tplId: string) => {
    const updatedTpls = await deleteCustomTemplate(tplId);
    setTemplates(updatedTpls);
    const nextCustom = updatedTpls.find((t) => t.isCustomImported);
    const nextActiveTpl =
      activeTemplate.id === tplId
        ? nextCustom || BUILTIN_TEMPLATES[0]
        : activeTemplate;
    setActiveTemplate(nextActiveTpl);
    setCurrentDoc((prev) =>
      recalculateDocument({
        ...prev,
        templateId: nextActiveTpl.id,
        themeColor: nextActiveTpl.primaryColor,
      })
    );
    logEvent({
      level: "warn",
      category: "upload",
      action: "template_deleted",
      message: `Deleted template ${tplId}`,
      details: { templateId: tplId },
    });
    showToast("Template removed & synced to cloud.");
  };

  // Load Saved Set into Editor
  const handleLoadSavedDocument = (
    doc: InvoiceDocument,
    targetMode: PreviewMode = "quotation"
  ) => {
    hasAllocatedSessionDocRef.current = true;
    const normalized = recalculateDocument(doc);
    const comp =
      companies.find((c) => c.id === normalized.company.id) ||
      normalized.company;
    setActiveCompany(comp);

    const linkedMap =
      normalized.templateIds ||
      buildCompanyTemplateIdsMap(comp, templates, normalized.templateId);
    const withTemplates = recalculateDocument({
      ...normalized,
      company: comp,
      templateIds: linkedMap,
    });

    setCurrentDoc(withTemplates);
    setPreviewMode(targetMode);
    const tpl =
      templates.find((t) => t.id === withTemplates.templateId) || templates[0];
    setActiveTemplate(tpl);
    setActiveSection("editor");
    showToast(
      `Loaded (${withTemplates.quotationNo} • ${withTemplates.invoiceNo} • ${withTemplates.dcNo})`
    );
  };

  const handleSidebarNavigate = (section: WorkspaceSection) => {
    if (section === "editor") {
      handleOpenEditor(previewMode);
    } else {
      setActiveSection(section);
    }
  };

  return (
    <div className="h-[100dvh] overflow-hidden flex bg-[#F4F7F8] text-slate-900 selection:bg-[#0D6E66] selection:text-white print-visible-container">
      {/* Persistent Collapsible Left Sidebar */}
      <AppSidebar
        activeSection={activeSection}
        onNavigate={handleSidebarNavigate}
        savedCount={savedDocs.length}
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={() => setIsSidebarCollapsed((prev) => !prev)}
        isMobileOpen={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
      />

      {/* Right Main Workspace Column */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0 h-full print-visible-container">
        <TopHeader
          activeSection={activeSection}
          document={currentDoc}
          companies={companies}
          activeCompany={activeCompany}
          onSelectCompany={handleSelectCompany}
          onNavigate={handleSidebarNavigate}
          onCreateNewSet={(mode) => handleCreateNewSet(mode || "quotation")}
          onSaveDocument={handleSaveDocument}
          onExportCompleteSetPdf={handleExportCompleteSetPdf}
          onExportSinglePdf={handleExportSinglePdf}
          onExportCompleteSetDocx={handleExportCompleteSetDocx}
          onExportSingleDocx={handleExportSingleDocx}
          onOpenCompanyModal={() => setIsCompanyModalOpen(true)}
          onOpenMobileSidebar={() => setIsMobileSidebarOpen(true)}
          isSaving={isSaving}
          isExportingPdf={isExportingPdf}
        />

        {/* Workspace Active Section Content */}
        {activeSection === "home" && (
          <HomeLandingView
            savedDocs={savedDocs}
            companies={companies}
            activeCompany={activeCompany}
            templates={templates}
            cloudSynced={cloudSynced}
            onQuickUploadDocx={handleQuickUploadDocx}
            onDeleteTemplate={handleDeleteTemplate}
            onStartCreateSet={(mode, focusTarget) =>
              handleOpenEditor(mode || "quotation", focusTarget)
            }
            onNavigate={handleSidebarNavigate}
            onOpenTemplateImporter={() => handleOpenTemplateImporter()}
            onLoadSavedDocument={handleLoadSavedDocument}
          />
        )}

        {activeSection === "editor" && (
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden print-visible-container">
            {/* Mobile Edit / Preview Switcher Bar */}
            <div className="lg:hidden flex items-center gap-2 px-3 py-2 bg-white border-b border-[#E4E9EE] no-print shrink-0">
              <button
                type="button"
                onClick={() => setMobileEditorTab("form")}
                className={`flex-1 py-2 rounded-xl text-xs font-bold transition ${
                  mobileEditorTab === "form"
                    ? "bg-[#073B3A] text-white"
                    : "bg-[#F4F7F8] text-slate-600"
                }`}
              >
                1. Fill Details
              </button>
              <button
                type="button"
                onClick={() => setMobileEditorTab("preview")}
                className={`flex-1 py-2 rounded-xl text-xs font-bold transition ${
                  mobileEditorTab === "preview"
                    ? "bg-[#073B3A] text-white"
                    : "bg-[#F4F7F8] text-slate-600"
                }`}
              >
                2. View Document
              </button>
            </div>

            <main className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-0 overflow-hidden print-visible-container">
              {/* Left Split Panel: AI Assistant + Simple Form Sections (5 Cols) */}
              <div
                className={`lg:col-span-5 h-full min-h-0 overflow-hidden no-print ${
                  mobileEditorTab === "form" ? "block" : "hidden lg:block"
                }`}
              >
                <EditorSidebar
                  document={currentDoc}
                  theme={activeTemplate}
                  templates={templates}
                  onUpdateDocument={(updated) =>
                    setCurrentDoc(recalculateDocument(updated))
                  }
                  onUpdateTheme={handleUpdateTheme}
                  onOpenTemplateImporter={(dt) =>
                    handleOpenTemplateImporter(dt, activeCompany.id)
                  }
                  onClearData={handleClearDocumentData}
                  onOpenPreview={() => setMobileEditorTab("preview")}
                  onGenerateAI={handleGenerateAI}
                  isGeneratingAI={isGeneratingAI}
                  initialSection={editorInitialSection}
                  aiFocusTrigger={aiFocusTrigger}
                />
              </div>

              {/* Right Split Panel: Live A4 Preview of Uploaded Template (7 Cols) */}
              <div
                className={`lg:col-span-7 h-full min-h-0 overflow-hidden flex flex-col print-visible-container ${
                  mobileEditorTab === "preview" ? "flex" : "hidden lg:flex"
                }`}
              >
                <DocumentPreview
                  document={currentDoc}
                  theme={activeTemplate}
                  templates={templates}
                  activeCompany={activeCompany}
                  previewMode={previewMode}
                  onChangePreviewMode={handleChangePreviewMode}
                  onPrint={() => window.print()}
                  onOpenWhatsApp={() => setIsWhatsAppModalOpen(true)}
                  onQuickUploadDocx={handleQuickUploadDocx}
                  isEditable={true}
                  onUpdateDocument={(updated) =>
                    setCurrentDoc(recalculateDocument(updated))
                  }
                />
              </div>
            </main>
          </div>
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
            onCreateNewSet={() => handleCreateNewSet("quotation")}
          />
        )}

        {activeSection === "templates" && (
          <TemplatesView
            templates={templates}
            companies={companies}
            activeCompany={activeCompany}
            activeTemplate={activeTemplate}
            onSelectCompany={handleSelectCompany}
            onSelectTemplate={handleSelectTemplate}
            onAssignCompanySlotTemplate={handleAssignCompanySlotTemplate}
            onDeleteTemplate={handleDeleteTemplate}
            onUpdateTheme={handleUpdateTheme}
            onOpenTemplateImporter={handleOpenTemplateImporter}
            onStartFromTemplate={handleStartFromTemplate}
          />
        )}

        {activeSection === "companies" && (
          <CompaniesView
            companies={companies}
            activeCompany={activeCompany}
            templates={templates}
            onSelectCompany={handleSelectCompany}
            onOpenCompanyModal={() => setIsCompanyModalOpen(true)}
            onManageTemplates={(companyId) => {
              handleSelectCompany(companyId);
              setActiveSection("templates");
            }}
            onDeleteCompany={async (id) => {
              const updated = await deleteCompanyProfile(id);
              setCompanies(updated);
              if (activeCompany.id === id) {
                const nextComp = updated[0] || EMPTY_COMPANY_PLACEHOLDER;
                setActiveCompany(nextComp);
                setCurrentDoc((prev) =>
                  recalculateDocument({ ...prev, company: nextComp })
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
            onUpdateReferenceNumbers={(refs) =>
              setCurrentDoc((prev) => recalculateDocument({ ...prev, ...refs }))
            }
            onResetWorkspace={async () => {
              await resetAllWorkspaceData();
              hasAllocatedSessionDocRef.current = false;
              setCompanies([]);
              setTemplates(BUILTIN_TEMPLATES);
              setSavedDocs([]);
              setActiveCompany(EMPTY_COMPANY_PLACEHOLDER);
              setActiveTemplate(BUILTIN_TEMPLATES[0]);
              setCurrentDoc(
                recalculateDocument({
                  ...createInitialSampleQuotation("001"),
                  company: EMPTY_COMPANY_PLACEHOLDER,
                  quotationNo: "QT-001",
                  invoiceNo: "INV-001",
                  dcNo: "DC-001",
                  generatedTypes: [],
                })
              );
              showToast(
                "Workspace completely reset — all companies, templates, and saved sets deleted."
              );
            }}
          />
        )}
      </div>

      {/* Subtle Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-20 lg:bottom-5 left-4 right-4 sm:left-auto sm:right-5 z-50 px-4 py-3 rounded-xl bg-[#073B3A] border border-[#135D5A] shadow-xl text-xs font-semibold text-white flex items-center gap-2.5 no-print">
          <span className="w-2 h-2 rounded-full bg-[#34D399] inline-block shrink-0" />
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
          if (activeCompany.id === id) {
            const nextComp = updated[0] || EMPTY_COMPANY_PLACEHOLDER;
            setActiveCompany(nextComp);
            setCurrentDoc((prev) =>
              recalculateDocument({ ...prev, company: nextComp })
            );
          }
          showToast("Company profile deleted.");
        }}
      />

      <WordTemplateImporterModal
        isOpen={isTemplateImporterOpen}
        onClose={() => setIsTemplateImporterOpen(false)}
        companies={companies}
        activeCompany={activeCompany}
        initialDocType={importerInitialDocType}
        initialCompanyId={importerInitialCompanyId}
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
