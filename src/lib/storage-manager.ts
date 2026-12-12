import { CompanyProfile } from "@/types/company";
import { InvoiceDocument } from "@/types/document";
import { TemplateTheme, BUILTIN_TEMPLATES } from "@/types/template";
import {
  resetAllSequences,
  readRawStoredSequences,
  setStoredSequencesFromCloud,
} from "./sequence-manager";

const STORAGE_KEYS = {
  COMPANIES: "quotai_saved_companies",
  TEMPLATES: "quotai_saved_templates",
  DOCUMENTS: "quotai_saved_documents",
};

const PLACEHOLDER_COMPANY_IDS = new Set([
  "comp_naim_eng",
  "comp_tech_sol",
  "comp_default",
  "comp_empty",
]);

function cleanCompanyList(list: CompanyProfile[]): CompanyProfile[] {
  return list.filter(
    (c) =>
      c &&
      c.id &&
      !PLACEHOLDER_COMPANY_IDS.has(c.id) &&
      Boolean(c.name?.trim())
  );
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

let sessionCustomTemplatesCache: TemplateTheme[] = [];
let sessionCompaniesCache: CompanyProfile[] = [];
let sessionDocumentsCache: InvoiceDocument[] = [];
let hasHydratedFromCloud = false;

async function syncWorkspacePatchToCloud(patch: {
  companies?: CompanyProfile[];
  templates?: TemplateTheme[];
  documents?: InvoiceDocument[];
}): Promise<boolean> {
  if (typeof window === "undefined") return false;
  try {
    const resp = await fetch("/api/workspace", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...patch,
        sequences: readRawStoredSequences(),
      }),
    });
    return resp.ok;
  } catch (err) {
    console.warn("Cloud workspace sync failed:", err);
    return false;
  }
}

/**
 * Fetches the authoritative shared workspace state from the cloud (/api/workspace)
 * so uploads on laptop appear immediately on mobile and vice-versa.
 */
export async function hydrateWorkspaceFromCloud(): Promise<{
  companies: CompanyProfile[];
  templates: TemplateTheme[];
  documents: InvoiceDocument[];
  cloudSynced: boolean;
}> {
  if (typeof window === "undefined") {
    return {
      companies: [],
      templates: BUILTIN_TEMPLATES,
      documents: [],
      cloudSynced: false,
    };
  }

  const { recalculateDocument } = await import("./math-engine");

  try {
    const resp = await fetch(`/api/workspace?t=${Date.now()}`, {
      cache: "no-store",
    });
    if (resp.ok) {
      const data = await resp.json();
      const cloudCompanies = cleanCompanyList(
        Array.isArray(data?.companies) ? data.companies : []
      );
      const cloudCustomTemplates = (
        Array.isArray(data?.templates) ? data.templates : []
      )
        .filter((t: TemplateTheme) => Boolean(t?.isCustomImported))
        .map(sanitizeCustomTemplate);
      const cloudDocuments = (
        Array.isArray(data?.documents) ? data.documents : []
      )
        .map((d: InvoiceDocument) => recalculateDocument(d))
        .sort(
          (a: InvoiceDocument, b: InvoiceDocument) =>
            (b.updatedAt || 0) - (a.updatedAt || 0)
        );

      if (data?.sequences) {
        setStoredSequencesFromCloud(data.sequences);
      }

      sessionCompaniesCache = cloudCompanies;
      sessionCustomTemplatesCache = cloudCustomTemplates;
      sessionDocumentsCache = cloudDocuments;
      hasHydratedFromCloud = true;

      // Update local cache safely
      try {
        localStorage.setItem(
          STORAGE_KEYS.COMPANIES,
          JSON.stringify(cloudCompanies)
        );
      } catch {}
      try {
        localStorage.setItem(
          STORAGE_KEYS.TEMPLATES,
          JSON.stringify(cloudCustomTemplates)
        );
      } catch {}
      try {
        localStorage.setItem(
          STORAGE_KEYS.DOCUMENTS,
          JSON.stringify(cloudDocuments)
        );
      } catch {}

      return {
        companies: cloudCompanies,
        templates: [...BUILTIN_TEMPLATES, ...cloudCustomTemplates],
        documents: cloudDocuments,
        cloudSynced: true,
      };
    }
  } catch (err) {
    console.warn("Cloud workspace fetch failed, falling back to local:", err);
  }

  // Fallback to localStorage if offline
  const companies = await getStoredCompanies();
  const templates = await getStoredTemplates();
  const documents = await getSavedDocuments();
  return { companies, templates, documents, cloudSynced: false };
}

/**
 * Load Companies
 */
export async function getStoredCompanies(): Promise<CompanyProfile[]> {
  if (typeof window === "undefined") return [];
  if (hasHydratedFromCloud) return sessionCompaniesCache;

  const raw = localStorage.getItem(STORAGE_KEYS.COMPANIES);
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const cleaned = cleanCompanyList(parsed);
        sessionCompaniesCache = cleaned;
        return cleaned;
      }
    } catch {}
  }

  return [];
}

/**
 * Save Company (local + instant cloud sync)
 */
export async function saveCompanyProfile(
  company: CompanyProfile
): Promise<CompanyProfile[]> {
  const list = await getStoredCompanies();
  const index = list.findIndex((c) => c.id === company.id);
  const updatedCompany = { ...company, updatedAt: Date.now() };

  let updatedList: CompanyProfile[];
  if (index >= 0) {
    updatedList = [...list];
    updatedList[index] = updatedCompany;
  } else {
    updatedList = [...list, { ...updatedCompany, createdAt: Date.now() }];
  }

  sessionCompaniesCache = updatedList;
  try {
    localStorage.setItem(STORAGE_KEYS.COMPANIES, JSON.stringify(updatedList));
  } catch {}

  await syncWorkspacePatchToCloud({ companies: updatedList });
  return updatedList;
}

/**
 * Delete Company (local + instant cloud sync)
 */
export async function deleteCompanyProfile(
  companyId: string
): Promise<CompanyProfile[]> {
  const list = await getStoredCompanies();
  const updatedList = list.filter((c) => c.id !== companyId);

  sessionCompaniesCache = updatedList;
  try {
    localStorage.setItem(STORAGE_KEYS.COMPANIES, JSON.stringify(updatedList));
  } catch {}

  await syncWorkspacePatchToCloud({ companies: updatedList });
  return updatedList;
}

/**
 * Load Templates
 */
export async function getStoredTemplates(): Promise<TemplateTheme[]> {
  if (typeof window === "undefined") return BUILTIN_TEMPLATES;

  let customTemplates: TemplateTheme[] = sessionCustomTemplatesCache.map(
    sanitizeCustomTemplate
  );

  if (!hasHydratedFromCloud && customTemplates.length === 0) {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.TEMPLATES);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          customTemplates = parsed.map(sanitizeCustomTemplate);
          sessionCustomTemplatesCache = customTemplates;
        }
      }
    } catch {}
  }

  const allTemplates = [...BUILTIN_TEMPLATES];
  for (const custom of customTemplates) {
    if (!allTemplates.some((t) => t.id === custom.id)) {
      allTemplates.push(custom);
    }
  }

  return allTemplates;
}

/**
 * Save Custom Uploaded .docx Template (local + instant cloud sync)
 */
export async function saveCustomTemplate(
  template: TemplateTheme
): Promise<TemplateTheme[]> {
  const sanitized = sanitizeCustomTemplate(template);
  const customList = [...sessionCustomTemplatesCache];

  const index = customList.findIndex((t) => t.id === sanitized.id);
  if (index >= 0) {
    customList[index] = sanitized;
  } else {
    customList.push(sanitized);
  }

  sessionCustomTemplatesCache = customList;

  try {
    localStorage.setItem(STORAGE_KEYS.TEMPLATES, JSON.stringify(customList));
  } catch (quotaErr) {
    console.warn("Template image exceeds localStorage quota; syncing to cloud:", quotaErr);
  }

  await syncWorkspacePatchToCloud({ templates: customList });
  return [...BUILTIN_TEMPLATES, ...customList];
}

/**
 * Delete Custom Template (local + instant cloud sync)
 */
export async function deleteCustomTemplate(
  templateId: string
): Promise<TemplateTheme[]> {
  const nextCustom = sessionCustomTemplatesCache.filter(
    (t) => t.id !== templateId
  );
  sessionCustomTemplatesCache = nextCustom;

  try {
    localStorage.setItem(STORAGE_KEYS.TEMPLATES, JSON.stringify(nextCustom));
  } catch {}

  await syncWorkspacePatchToCloud({ templates: nextCustom });
  return [...BUILTIN_TEMPLATES, ...nextCustom];
}

/**
 * Load Saved Complete Sets
 */
export async function getSavedDocuments(): Promise<InvoiceDocument[]> {
  if (typeof window === "undefined") return [];
  const { recalculateDocument } = await import("./math-engine");

  if (hasHydratedFromCloud) return sessionDocumentsCache;

  const raw = localStorage.getItem(STORAGE_KEYS.DOCUMENTS);
  let docs: InvoiceDocument[] = [];
  if (raw) {
    try {
      docs = JSON.parse(raw);
    } catch {}
  }

  const normalized = docs
    .map((d) => recalculateDocument(d))
    .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  sessionDocumentsCache = normalized;
  return normalized;
}

/**
 * Save Complete Document Set (local + instant cloud sync)
 */
export async function saveDocument(
  docData: InvoiceDocument
): Promise<InvoiceDocument[]> {
  const { recalculateDocument } = await import("./math-engine");
  const normalized = recalculateDocument({
    ...docData,
    isCompleteSet: true,
    updatedAt: Date.now(),
  });

  const docs = await getSavedDocuments();
  const index = docs.findIndex(
    (d) =>
      d.id === normalized.id || (d.setId && d.setId === normalized.setId)
  );

  let updatedList: InvoiceDocument[];
  if (index >= 0) {
    updatedList = [...docs];
    updatedList[index] = normalized;
  } else {
    updatedList = [normalized, ...docs];
  }

  sessionDocumentsCache = updatedList;
  try {
    localStorage.setItem(STORAGE_KEYS.DOCUMENTS, JSON.stringify(updatedList));
  } catch {}

  await syncWorkspacePatchToCloud({ documents: updatedList });
  return updatedList;
}

/**
 * Delete Saved Document (local + instant cloud sync)
 */
export async function deleteDocument(
  docId: string
): Promise<InvoiceDocument[]> {
  const docs = await getSavedDocuments();
  const updatedList = docs.filter((d) => d.id !== docId);

  sessionDocumentsCache = updatedList;
  try {
    localStorage.setItem(STORAGE_KEYS.DOCUMENTS, JSON.stringify(updatedList));
  } catch {}

  await syncWorkspacePatchToCloud({ documents: updatedList });
  return updatedList;
}

/**
 * Completely wipes all saved companies, custom templates, saved document sets,
 * and reference sequences from both localStorage and Cloud storage for a 100% fresh start.
 */
export async function resetAllWorkspaceData(): Promise<void> {
  if (typeof window === "undefined") return;

  sessionCustomTemplatesCache = [];
  sessionCompaniesCache = [];
  sessionDocumentsCache = [];
  hasHydratedFromCloud = true;

  try {
    localStorage.removeItem(STORAGE_KEYS.COMPANIES);
    localStorage.removeItem(STORAGE_KEYS.TEMPLATES);
    localStorage.removeItem(STORAGE_KEYS.DOCUMENTS);
    resetAllSequences();
  } catch {}

  try {
    await fetch("/api/workspace", { method: "DELETE" });
  } catch (err) {
    console.warn("Cloud workspace reset failed:", err);
  }
}
