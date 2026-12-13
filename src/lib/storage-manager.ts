import { CompanyProfile } from "@/types/company";
import { InvoiceDocument } from "@/types/document";
import { TemplateTheme, BUILTIN_TEMPLATES } from "@/types/template";
import {
  resetAllSequences,
  readRawStoredSequences,
  setStoredSequencesFromCloud,
} from "./sequence-manager";
import { compressDataUrlImage } from "./image-compress";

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

async function optimizeTemplateForCloud(
  tpl: TemplateTheme
): Promise<TemplateTheme> {
  const sanitized = sanitizeCustomTemplate(tpl);
  if (!sanitized.docxBlueprint) return sanitized;

  const dedup = new Map<string, string>();
  const compressOnce = async (
    url: string | undefined,
    maxW = 1400,
    maxH = 900
  ): Promise<string | undefined> => {
    if (!url) return url;
    const cached = dedup.get(url);
    if (cached) return cached;
    const compressed =
      (await compressDataUrlImage(url, {
        maxWidth: maxW,
        maxHeight: maxH,
        quality: 0.84,
      })) || url;
    dedup.set(url, compressed);
    return compressed;
  };

  const bp = { ...sanitized.docxBlueprint };

  if (bp.logoDataUrl) {
    bp.logoDataUrl = await compressOnce(bp.logoDataUrl, 1200, 800);
  }

  if (Array.isArray(bp.headerImages) && bp.headerImages.length > 0) {
    bp.headerImages = await Promise.all(
      bp.headerImages.map(async (img) => ({
        ...img,
        dataUrl: (await compressOnce(img.dataUrl, 1400, 900)) || img.dataUrl,
      }))
    );
  }

  if (Array.isArray(bp.preTableParagraphs) && bp.preTableParagraphs.length > 0) {
    bp.preTableParagraphs = await Promise.all(
      bp.preTableParagraphs.map(async (p) => {
        if (!p.images?.length) return p;
        return {
          ...p,
          images: await Promise.all(
            p.images.map(async (img) => ({
              ...img,
              dataUrl:
                (await compressOnce(img.dataUrl, 1400, 900)) || img.dataUrl,
            }))
          ),
        };
      })
    );
  }

  if (
    Array.isArray(bp.postTableParagraphs) &&
    bp.postTableParagraphs.length > 0
  ) {
    bp.postTableParagraphs = await Promise.all(
      bp.postTableParagraphs.map(async (p) => {
        if (!p.images?.length) return p;
        return {
          ...p,
          images: await Promise.all(
            p.images.map(async (img) => ({
              ...img,
              dataUrl:
                (await compressOnce(img.dataUrl, 1400, 900)) || img.dataUrl,
            }))
          ),
        };
      })
    );
  }

  const compressVisualBlocks = async (
    blocks: NonNullable<typeof bp.exactPreBlocks>
  ) => {
    return Promise.all(
      blocks.map(async (blk) => {
        if (blk.kind === "p") {
          if (!blk.p.images?.length) return blk;
          return {
            ...blk,
            p: {
              ...blk.p,
              images: await Promise.all(
                blk.p.images.map(async (img) => ({
                  ...img,
                  dataUrl:
                    (await compressOnce(img.dataUrl, 1400, 900)) || img.dataUrl,
                }))
              ),
            },
          };
        }
        return {
          ...blk,
          rows: await Promise.all(
            blk.rows.map(async (row) => ({
              ...row,
              cells: await Promise.all(
                row.cells.map(async (cell) => ({
                  ...cell,
                  paragraphs: await Promise.all(
                    cell.paragraphs.map(async (cp) => {
                      if (!cp.images?.length) return cp;
                      return {
                        ...cp,
                        images: await Promise.all(
                          cp.images.map(async (img) => ({
                            ...img,
                            dataUrl:
                              (await compressOnce(img.dataUrl, 1400, 900)) ||
                              img.dataUrl,
                          }))
                        ),
                      };
                    })
                  ),
                }))
              ),
            }))
          ),
        };
      })
    );
  };

  if (Array.isArray(bp.exactPreBlocks) && bp.exactPreBlocks.length > 0) {
    bp.exactPreBlocks = await compressVisualBlocks(bp.exactPreBlocks);
  }
  if (Array.isArray(bp.exactPostBlocks) && bp.exactPostBlocks.length > 0) {
    bp.exactPostBlocks = await compressVisualBlocks(bp.exactPostBlocks);
  }

  return {
    ...sanitized,
    docxBlueprint: bp,
  };
}

async function optimizeCompanyForCloud(
  comp: CompanyProfile
): Promise<CompanyProfile> {
  if (!comp.logoUrl) return comp;
  const compressedLogo = await compressDataUrlImage(comp.logoUrl, {
    maxWidth: 800,
    maxHeight: 600,
    quality: 0.85,
  });
  return {
    ...comp,
    logoUrl: compressedLogo,
  };
}

let sessionCustomTemplatesCache: TemplateTheme[] = [];
let sessionCompaniesCache: CompanyProfile[] = [];
let sessionDocumentsCache: InvoiceDocument[] = [];
let hasHydratedFromCloud = false;
let pendingWritesCount = 0;
let lastLocalWriteAt = 0;
let lastCloudUpdatedAt = 0;

export function isCloudWriteInProgress(): boolean {
  return pendingWritesCount > 0;
}

export function wasRecentlyWrittenLocally(windowMs = 6000): boolean {
  return Date.now() - lastLocalWriteAt < windowMs;
}

function writeLocalCaches() {
  try {
    localStorage.setItem(
      STORAGE_KEYS.COMPANIES,
      JSON.stringify(sessionCompaniesCache)
    );
  } catch {}
  try {
    localStorage.setItem(
      STORAGE_KEYS.TEMPLATES,
      JSON.stringify(sessionCustomTemplatesCache)
    );
  } catch {}
  try {
    localStorage.setItem(
      STORAGE_KEYS.DOCUMENTS,
      JSON.stringify(sessionDocumentsCache)
    );
  } catch {}
}

/**
 * Atomically persists the FULL workspace snapshot to /api/workspace so
 * concurrent or sequential saves NEVER lose templates, companies, or documents.
 */
async function syncFullWorkspaceToCloud(): Promise<{
  ok: boolean;
  error?: string;
}> {
  if (typeof window === "undefined") return { ok: false, error: "No window" };

  pendingWritesCount += 1;
  lastLocalWriteAt = Date.now();

  const bodyStr = JSON.stringify({
    companies: sessionCompaniesCache,
    templates: sessionCustomTemplatesCache,
    documents: sessionDocumentsCache,
    sequences: readRawStoredSequences(),
  });

  try {
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const resp = await fetch("/api/workspace", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: bodyStr,
        });

        if (resp.ok) {
          const data = await resp.json().catch(() => ({}));
          if (data?.updatedAt) {
            lastCloudUpdatedAt = Number(data.updatedAt) || Date.now();
          }
          lastLocalWriteAt = Date.now();
          return { ok: true };
        }

        const errText = await resp.text().catch(() => "");
        if (resp.status === 413) {
          return {
            ok: false,
            error:
              "File is too large for cloud sync. Please use a smaller letterhead image in your Word file.",
          };
        }
        if (attempt === 2) {
          return {
            ok: false,
            error: `Cloud save failed (HTTP ${resp.status})${
              errText ? `: ${errText.slice(0, 120)}` : ""
            }`,
          };
        }
      } catch (netErr: any) {
        if (attempt === 2) {
          return {
            ok: false,
            error: netErr?.message || "Network error while saving to cloud.",
          };
        }
      }
      await new Promise((r) => setTimeout(r, 400));
    }
    return { ok: false, error: "Could not save to cloud." };
  } finally {
    pendingWritesCount = Math.max(0, pendingWritesCount - 1);
  }
}

/**
 * Fetches the authoritative shared workspace state from the cloud (/api/workspace)
 * so uploads on laptop appear immediately on mobile and vice-versa.
 * Never overwrites state while a local write is in flight or fresher than the cloud response.
 */
export async function hydrateWorkspaceFromCloud(): Promise<{
  companies: CompanyProfile[];
  templates: TemplateTheme[];
  documents: InvoiceDocument[];
  cloudSynced: boolean;
  skippedBecauseBusy?: boolean;
}> {
  if (typeof window === "undefined") {
    return {
      companies: [],
      templates: BUILTIN_TEMPLATES,
      documents: [],
      cloudSynced: false,
    };
  }

  // Never clobber in-flight uploads/saves
  if (pendingWritesCount > 0) {
    return {
      companies: sessionCompaniesCache,
      templates: [...BUILTIN_TEMPLATES, ...sessionCustomTemplatesCache],
      documents: sessionDocumentsCache,
      cloudSynced: true,
      skippedBecauseBusy: true,
    };
  }

  const fetchStartedAt = Date.now();
  const { recalculateDocument } = await import("./math-engine");

  try {
    const resp = await fetch(`/api/workspace?t=${Date.now()}`, {
      cache: "no-store",
    });
    if (resp.ok) {
      const data = await resp.json();

      // If a local write started while this GET was in flight, discard stale GET
      if (pendingWritesCount > 0 || lastLocalWriteAt > fetchStartedAt) {
        return {
          companies: sessionCompaniesCache,
          templates: [...BUILTIN_TEMPLATES, ...sessionCustomTemplatesCache],
          documents: sessionDocumentsCache,
          cloudSynced: true,
          skippedBecauseBusy: true,
        };
      }

      const incomingUpdatedAt = Number(data?.updatedAt) || 0;
      if (
        hasHydratedFromCloud &&
        lastCloudUpdatedAt > 0 &&
        incomingUpdatedAt > 0 &&
        incomingUpdatedAt < lastCloudUpdatedAt
      ) {
        return {
          companies: sessionCompaniesCache,
          templates: [...BUILTIN_TEMPLATES, ...sessionCustomTemplatesCache],
          documents: sessionDocumentsCache,
          cloudSynced: true,
          skippedBecauseBusy: true,
        };
      }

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

      if (incomingUpdatedAt > 0) {
        lastCloudUpdatedAt = incomingUpdatedAt;
      }

      sessionCompaniesCache = cloudCompanies;
      sessionCustomTemplatesCache = cloudCustomTemplates;
      sessionDocumentsCache = cloudDocuments;
      hasHydratedFromCloud = true;

      writeLocalCaches();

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
 * Atomic single-request save for uploading a Word template + updating its linked company.
 * Compresses large embedded images and persists everything in ONE cloud write.
 */
export async function saveTemplateAndCompany(
  template: TemplateTheme,
  company: CompanyProfile
): Promise<{
  templates: TemplateTheme[];
  companies: CompanyProfile[];
  cloudOk: boolean;
  cloudError?: string;
}> {
  const [optTpl, optComp] = await Promise.all([
    optimizeTemplateForCloud(template),
    optimizeCompanyForCloud(company),
  ]);

  // Replace any older template in the same (companyId, targetDocType) slot so stale copies never linger
  const nextTemplates = sessionCustomTemplatesCache.filter((t) => {
    if (t.id === optTpl.id) return false;
    if (
      optTpl.companyId &&
      optTpl.targetDocType &&
      optTpl.targetDocType !== "all" &&
      t.companyId === optTpl.companyId &&
      t.targetDocType === optTpl.targetDocType
    ) {
      return false;
    }
    return true;
  });
  nextTemplates.push(optTpl);
  sessionCustomTemplatesCache = nextTemplates;

  // Update companies cache
  const compList = await getStoredCompanies();
  const compIdx = compList.findIndex((c) => c.id === optComp.id);
  const stampedComp = { ...optComp, updatedAt: Date.now() };
  let nextCompanies: CompanyProfile[];
  if (compIdx >= 0) {
    nextCompanies = [...compList];
    nextCompanies[compIdx] = stampedComp;
  } else {
    nextCompanies = [...compList, { ...stampedComp, createdAt: Date.now() }];
  }
  sessionCompaniesCache = nextCompanies;

  writeLocalCaches();

  const sync = await syncFullWorkspaceToCloud();
  return {
    templates: [...BUILTIN_TEMPLATES, ...nextTemplates],
    companies: nextCompanies,
    cloudOk: sync.ok,
    cloudError: sync.error,
  };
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
 * Save Company (local + instant atomic cloud sync)
 */
export async function saveCompanyProfile(
  company: CompanyProfile
): Promise<CompanyProfile[]> {
  const optComp = await optimizeCompanyForCloud(company);
  const list = await getStoredCompanies();
  const index = list.findIndex((c) => c.id === optComp.id);
  const updatedCompany = { ...optComp, updatedAt: Date.now() };

  let updatedList: CompanyProfile[];
  if (index >= 0) {
    updatedList = [...list];
    updatedList[index] = updatedCompany;
  } else {
    updatedList = [...list, { ...updatedCompany, createdAt: Date.now() }];
  }

  sessionCompaniesCache = updatedList;
  writeLocalCaches();

  await syncFullWorkspaceToCloud();
  return updatedList;
}

/**
 * Delete Company (local + instant atomic cloud sync)
 */
export async function deleteCompanyProfile(
  companyId: string
): Promise<CompanyProfile[]> {
  const list = await getStoredCompanies();
  const updatedList = list.filter((c) => c.id !== companyId);

  sessionCompaniesCache = updatedList;
  writeLocalCaches();

  await syncFullWorkspaceToCloud();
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
 * Save Custom Uploaded .docx Template (local + instant atomic cloud sync)
 */
export async function saveCustomTemplate(
  template: TemplateTheme
): Promise<TemplateTheme[]> {
  const optimized = await optimizeTemplateForCloud(template);
  const customList = [...sessionCustomTemplatesCache];

  const index = customList.findIndex((t) => t.id === optimized.id);
  if (index >= 0) {
    customList[index] = optimized;
  } else {
    customList.push(optimized);
  }

  sessionCustomTemplatesCache = customList;
  writeLocalCaches();

  const sync = await syncFullWorkspaceToCloud();
  if (!sync.ok) {
    throw new Error(sync.error || "Failed to save template to cloud.");
  }
  return [...BUILTIN_TEMPLATES, ...customList];
}

/**
 * Delete Custom Template (local + instant atomic cloud sync)
 */
export async function deleteCustomTemplate(
  templateId: string
): Promise<TemplateTheme[]> {
  const nextCustom = sessionCustomTemplatesCache.filter(
    (t) => t.id !== templateId
  );
  sessionCustomTemplatesCache = nextCustom;

  // Also clear dangling linkedTemplates references on companies
  sessionCompaniesCache = sessionCompaniesCache.map((c) => {
    if (!c.linkedTemplates) return c;
    const nextLinked = { ...c.linkedTemplates };
    if (nextLinked.quotation === templateId) delete nextLinked.quotation;
    if (nextLinked.invoice === templateId) delete nextLinked.invoice;
    if (nextLinked.dc === templateId) delete nextLinked.dc;
    return { ...c, linkedTemplates: nextLinked };
  });

  writeLocalCaches();

  await syncFullWorkspaceToCloud();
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
 * Save Complete Document Set (local + instant atomic cloud sync)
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
  writeLocalCaches();

  const sync = await syncFullWorkspaceToCloud();
  if (!sync.ok) {
    throw new Error(sync.error || "Failed to save document to cloud.");
  }
  return updatedList;
}

/**
 * Delete Saved Document (local + instant atomic cloud sync)
 */
export async function deleteDocument(
  docId: string
): Promise<InvoiceDocument[]> {
  const docs = await getSavedDocuments();
  const updatedList = docs.filter((d) => d.id !== docId);

  sessionDocumentsCache = updatedList;
  writeLocalCaches();

  await syncFullWorkspaceToCloud();
  return updatedList;
}

/**
 * Completely wipes all saved companies, custom templates, saved document sets,
 * and reference sequences from both localStorage and Cloud storage for a 100% fresh start.
 */
export async function resetAllWorkspaceData(): Promise<void> {
  if (typeof window === "undefined") return;

  pendingWritesCount += 1;
  lastLocalWriteAt = Date.now();
  lastCloudUpdatedAt = 0;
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
  } finally {
    pendingWritesCount = Math.max(0, pendingWritesCount - 1);
  }
}
