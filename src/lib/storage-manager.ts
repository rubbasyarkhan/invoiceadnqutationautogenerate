import { CompanyProfile, DEFAULT_SAMPLE_COMPANIES } from "@/types/company";
import { InvoiceDocument } from "@/types/document";
import { TemplateTheme, BUILTIN_TEMPLATES } from "@/types/template";
import {
  db,
  getCurrentUser,
  ensureAuthenticatedUser,
  saveDocumentToFirestore,
  deleteDocumentFromFirestore,
  saveCompanyToFirestore,
  saveTemplateToFirestore,
} from "./firebase";
import { doc, getDocs, collection, deleteDoc } from "firebase/firestore";

const STORAGE_KEYS = {
  COMPANIES: "quotai_saved_companies",
  TEMPLATES: "quotai_saved_templates",
  DOCUMENTS: "quotai_saved_documents",
};

const LEGACY_SAMPLE_COMPANY_IDS = new Set(["comp_naim_eng", "comp_tech_sol"]);

function cleanCompanyList(list: CompanyProfile[]): CompanyProfile[] {
  const filtered = list.filter((c) => !LEGACY_SAMPLE_COMPANY_IDS.has(c.id));
  return filtered.length > 0 ? filtered : DEFAULT_SAMPLE_COMPANIES;
}

function sanitizeCustomTemplate(tpl: TemplateTheme): TemplateTheme {
  if (!tpl.isCustomImported || !tpl.docxBlueprint) return tpl;
  const bp = tpl.docxBlueprint;
  const cleanedPre = bp.preTableParagraphs?.map((p) => {
    if (p.role !== "recipient-line") return p;
    const keepAtt =
      p.recipientField === "att" || /^att/i.test(p.text || "");
    return {
      ...p,
      text: keepAtt ? "ATT:" : "",
    };
  });
  return {
    ...tpl,
    docxBlueprint: {
      ...bp,
      extractedClient: undefined,
      preTableParagraphs: cleanedPre,
    },
  };
}

/**
 * Load Companies
 */
export async function getStoredCompanies(): Promise<CompanyProfile[]> {
  if (typeof window === "undefined") return DEFAULT_SAMPLE_COMPANIES;

  const user = getCurrentUser() || (await ensureAuthenticatedUser());
  if (user && db) {
    try {
      const snap = await getDocs(collection(db, `users/${user.uid}/companies`));
      if (!snap.empty) {
        const list: CompanyProfile[] = [];
        snap.forEach((d) => list.push(d.data() as CompanyProfile));
        const cleaned = cleanCompanyList(list);
        localStorage.setItem(STORAGE_KEYS.COMPANIES, JSON.stringify(cleaned));
        return cleaned;
      }
    } catch (err) {
      console.warn("Firestore companies fetch failed, falling back to local:", err);
    }
  }

  const raw = localStorage.getItem(STORAGE_KEYS.COMPANIES);
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const cleaned = cleanCompanyList(parsed);
        localStorage.setItem(STORAGE_KEYS.COMPANIES, JSON.stringify(cleaned));
        return cleaned;
      }
    } catch (e) {}
  }

  localStorage.setItem(STORAGE_KEYS.COMPANIES, JSON.stringify(DEFAULT_SAMPLE_COMPANIES));
  return DEFAULT_SAMPLE_COMPANIES;
}

/**
 * Save Company
 */
export async function saveCompanyProfile(company: CompanyProfile): Promise<CompanyProfile[]> {
  const list = (await getStoredCompanies()).filter(
    (c) => c.id !== "comp_default" || company.id === "comp_default"
  );
  const index = list.findIndex((c) => c.id === company.id);
  const updatedCompany = { ...company, updatedAt: Date.now() };

  let updatedList: CompanyProfile[];
  if (index >= 0) {
    updatedList = [...list];
    updatedList[index] = updatedCompany;
  } else {
    updatedList = [...list, { ...updatedCompany, createdAt: Date.now() }];
  }

  localStorage.setItem(STORAGE_KEYS.COMPANIES, JSON.stringify(updatedList));

  const user = getCurrentUser() || (await ensureAuthenticatedUser());
  if (user && db) {
    try {
      await saveCompanyToFirestore(user.uid, updatedCompany);
    } catch (err) {
      console.error("Firestore company save failed:", err);
    }
  }

  return updatedList;
}

/**
 * Delete Company
 */
export async function deleteCompanyProfile(companyId: string): Promise<CompanyProfile[]> {
  const list = await getStoredCompanies();
  const updatedList = list.filter((c) => c.id !== companyId);
  localStorage.setItem(STORAGE_KEYS.COMPANIES, JSON.stringify(updatedList));

  const user = getCurrentUser() || (await ensureAuthenticatedUser());
  if (user && db) {
    try {
      await deleteDoc(doc(db, `users/${user.uid}/companies`, companyId));
    } catch (err) {
      console.error("Firestore company delete failed:", err);
    }
  }

  return updatedList.length > 0 ? updatedList : DEFAULT_SAMPLE_COMPANIES;
}

let sessionCustomTemplatesCache: TemplateTheme[] = [];

/**
 * Load Templates
 */
export async function getStoredTemplates(): Promise<TemplateTheme[]> {
  if (typeof window === "undefined") return BUILTIN_TEMPLATES;

  let customTemplates: TemplateTheme[] = sessionCustomTemplatesCache.map(
    sanitizeCustomTemplate
  );
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.TEMPLATES);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        for (const t of parsed) {
          if (!customTemplates.some((ct) => ct.id === t.id)) {
            customTemplates.push(sanitizeCustomTemplate(t));
          }
        }
      }
    }
  } catch {}

  const user = getCurrentUser() || (await ensureAuthenticatedUser());
  if (user && db) {
    try {
      const snap = await getDocs(collection(db, `users/${user.uid}/templates`));
      if (!snap.empty) {
        const firestoreTemplates: TemplateTheme[] = [];
        snap.forEach((d) =>
          firestoreTemplates.push(sanitizeCustomTemplate(d.data() as TemplateTheme))
        );
        for (const ft of firestoreTemplates) {
          if (!customTemplates.some((ct) => ct.id === ft.id)) {
            customTemplates.push(ft);
          }
        }
        try {
          localStorage.setItem(
            STORAGE_KEYS.TEMPLATES,
            JSON.stringify(customTemplates)
          );
        } catch {}
      }
    } catch (err) {
      console.warn("Firestore templates fetch fallback:", err);
    }
  }

  sessionCustomTemplatesCache = customTemplates;

  const allTemplates = [...BUILTIN_TEMPLATES];
  for (const custom of customTemplates) {
    if (!allTemplates.some((t) => t.id === custom.id)) {
      allTemplates.push(custom);
    }
  }

  return allTemplates;
}

/**
 * Save Custom Template
 */
export async function saveCustomTemplate(template: TemplateTheme): Promise<TemplateTheme[]> {
  let customList: TemplateTheme[] = [...sessionCustomTemplatesCache];
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.TEMPLATES);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        for (const t of parsed) {
          if (!customList.some((ct) => ct.id === t.id)) {
            customList.push(t);
          }
        }
      }
    }
  } catch {}

  const index = customList.findIndex((t) => t.id === template.id);
  if (index >= 0) {
    customList[index] = template;
  } else {
    customList.push(template);
  }

  sessionCustomTemplatesCache = customList;

  try {
    localStorage.setItem(STORAGE_KEYS.TEMPLATES, JSON.stringify(customList));
  } catch (quotaErr) {
    console.warn("Template image exceeds localStorage quota; kept in session & cloud:", quotaErr);
  }

  const user = getCurrentUser() || (await ensureAuthenticatedUser());
  if (user && db) {
    try {
      await saveTemplateToFirestore(user.uid, template);
    } catch (err) {
      console.error("Firestore template save failed:", err);
    }
  }

  return getStoredTemplates();
}

/**
 * Load Saved Complete Sets (Quotations + Invoices + DC Challans)
 */
export async function getSavedDocuments(): Promise<InvoiceDocument[]> {
  if (typeof window === "undefined") return [];

  const { recalculateDocument } = await import("./math-engine");

  const raw = localStorage.getItem(STORAGE_KEYS.DOCUMENTS);
  let docs: InvoiceDocument[] = [];
  if (raw) {
    try {
      docs = JSON.parse(raw);
    } catch (e) {}
  }

  const user = getCurrentUser() || (await ensureAuthenticatedUser());
  if (user && db) {
    try {
      const snap = await getDocs(collection(db, `users/${user.uid}/documents`));
      if (!snap.empty) {
        const firestoreDocs: InvoiceDocument[] = [];
        snap.forEach((d) => firestoreDocs.push(d.data() as InvoiceDocument));
        docs = firestoreDocs;
        localStorage.setItem(STORAGE_KEYS.DOCUMENTS, JSON.stringify(docs));
      }
    } catch (err) {
      console.warn("Firestore documents fetch fallback:", err);
    }
  }

  return docs
    .map((d) => recalculateDocument(d))
    .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
}

/**
 * Save Complete Document Set (Quotation + Invoice + DC Challan) to Cloud & Local
 */
export async function saveDocument(docData: InvoiceDocument): Promise<InvoiceDocument[]> {
  const { recalculateDocument } = await import("./math-engine");
  const normalized = recalculateDocument({
    ...docData,
    isCompleteSet: true,
    updatedAt: Date.now(),
  });

  const docs = await getSavedDocuments();
  const index = docs.findIndex(
    (d) => d.id === normalized.id || (d.setId && d.setId === normalized.setId)
  );

  let updatedList: InvoiceDocument[];
  if (index >= 0) {
    updatedList = [...docs];
    updatedList[index] = normalized;
  } else {
    updatedList = [normalized, ...docs];
  }

  localStorage.setItem(STORAGE_KEYS.DOCUMENTS, JSON.stringify(updatedList));

  const user = getCurrentUser() || (await ensureAuthenticatedUser());
  if (user && db) {
    try {
      await saveDocumentToFirestore(user.uid, normalized);
    } catch (err) {
      console.error("Firestore document save error:", err);
    }
  }

  return updatedList;
}

/**
 * Delete Document
 */
export async function deleteDocument(docId: string): Promise<InvoiceDocument[]> {
  const docs = await getSavedDocuments();
  const updatedList = docs.filter((d) => d.id !== docId);
  localStorage.setItem(STORAGE_KEYS.DOCUMENTS, JSON.stringify(updatedList));

  const user = getCurrentUser() || (await ensureAuthenticatedUser());
  if (user && db) {
    try {
      await deleteDocumentFromFirestore(user.uid, docId);
    } catch (err) {
      console.error("Firestore document delete error:", err);
    }
  }

  return updatedList;
}
