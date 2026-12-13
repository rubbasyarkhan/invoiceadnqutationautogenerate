import {
  CompanyProfile,
  DocumentType,
  InvoiceDocument,
  TemplateTheme,
} from "@/types";
import { BUILTIN_TEMPLATES } from "@/types/template";

/**
 * Resolves the dedicated template for a given document type (quotation | invoice | dc)
 * from the document set, the company's 3 linked templates, or another uploaded template
 * belonging to the same company (adapted cleanly for companion slots until dedicated files are uploaded).
 */
export function resolveTemplateForDocType(
  docType: DocumentType,
  doc: InvoiceDocument,
  activeCompany: CompanyProfile | undefined,
  fallbackTemplate: TemplateTheme,
  allTemplates: TemplateTheme[]
): TemplateTheme {
  const findTpl = (id?: string) =>
    id ? allTemplates.find((t) => t.id === id) : undefined;

  // 1. Explicit per-type template saved on the document set (prefer custom uploaded for that exact slot)
  const fromDocMap = findTpl(doc.templateIds?.[docType]);
  if (
    fromDocMap &&
    (!fromDocMap.isCustomImported ||
      !fromDocMap.targetDocType ||
      fromDocMap.targetDocType === "all" ||
      fromDocMap.targetDocType === docType)
  ) {
    return fromDocMap;
  }

  // 2. Company's linked template for this document type
  const company =
    activeCompany && activeCompany.id === doc.company?.id
      ? activeCompany
      : doc.company || activeCompany;

  const fromCompanyLinked = findTpl(company?.linkedTemplates?.[docType]);
  if (fromCompanyLinked) return fromCompanyLinked;

  // 3. Any custom uploaded template bound to this company & exact document type (newest first)
  if (company?.id) {
    const newestFirst = [...allTemplates].reverse();
    const matchingUploaded = newestFirst.find(
      (t) =>
        t.isCustomImported &&
        t.companyId === company.id &&
        t.targetDocType === docType
    );
    if (matchingUploaded) return matchingUploaded;

    // 4. Reuse the company's currently active linked uploaded template (e.g. uploaded Quotation/Invoice .docx)
    //    so Quotation, Invoice, and DC ALWAYS keep the EXACT same uploaded design!
    const linkedFallback =
      findTpl(company.linkedTemplates?.quotation) ||
      findTpl(company.linkedTemplates?.invoice) ||
      findTpl(company.linkedTemplates?.dc);
    if (linkedFallback) return linkedFallback;

    const newestCompanyUploaded = newestFirst.find(
      (t) => t.isCustomImported && t.companyId === company.id
    );
    if (newestCompanyUploaded) return newestCompanyUploaded;
  }

  if (fromDocMap) return fromDocMap;

  const primaryDocTpl = findTpl(doc.templateId);
  if (primaryDocTpl) return primaryDocTpl;

  return fallbackTemplate || BUILTIN_TEMPLATES[0];
}

/**
 * Builds the 3-slot templateIds map for a company so Quotation, Invoice, and DC
 * automatically link together as one document set with the exact same uploaded design.
 */
export function buildCompanyTemplateIdsMap(
  company: CompanyProfile,
  allTemplates: TemplateTheme[],
  defaultTemplateId?: string
): {
  quotation?: string;
  invoice?: string;
  dc?: string;
} {
  const findTpl = (id?: string) =>
    id ? allTemplates.find((t) => t.id === id) : undefined;
  const newestFirst = [...allTemplates].reverse();

  const defaultTpl = findTpl(defaultTemplateId);

  const activeLinkedAny =
    findTpl(company.linkedTemplates?.quotation) ||
    findTpl(company.linkedTemplates?.invoice) ||
    findTpl(company.linkedTemplates?.dc);

  const newestCompanyUploaded = newestFirst.find(
    (t) => t.isCustomImported && t.companyId === company.id
  );

  const fallbackId =
    activeLinkedAny?.id ||
    newestCompanyUploaded?.id ||
    (defaultTpl ? defaultTpl.id : BUILTIN_TEMPLATES[0].id);

  const resolveSlot = (slot: DocumentType): string | undefined => {
    const explicit = company.linkedTemplates?.[slot];
    if (explicit && allTemplates.some((t) => t.id === explicit)) {
      return explicit;
    }
    const uploadedForSlot = newestFirst.find(
      (t) =>
        t.isCustomImported &&
        t.companyId === company.id &&
        t.targetDocType === slot
    );
    if (uploadedForSlot) return uploadedForSlot.id;
    if (defaultTpl && defaultTpl.targetDocType === slot) {
      return defaultTpl.id;
    }
    return fallbackId;
  };

  return {
    quotation: resolveSlot("quotation"),
    invoice: resolveSlot("invoice"),
    dc: resolveSlot("dc"),
  };
}
