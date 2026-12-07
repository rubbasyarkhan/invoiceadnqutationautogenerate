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

  // 3. Any custom uploaded template bound to this company & exact document type
  if (company?.id) {
    const matchingUploaded = allTemplates.find(
      (t) =>
        t.isCustomImported &&
        t.companyId === company.id &&
        t.targetDocType === docType
    );
    if (matchingUploaded) return matchingUploaded;

    // 4. If this company uploaded a custom .docx letterhead for at least one slot,
    //    adapt that company's uploaded .docx template for any not-yet-uploaded companion slot
    //    so all 3 documents share the company's real letterhead until dedicated slots are uploaded.
    const anyCompanyUploaded = allTemplates.find(
      (t) => t.isCustomImported && t.companyId === company.id
    );
    if (anyCompanyUploaded) return anyCompanyUploaded;
  }

  if (fromDocMap) return fromDocMap;

  const primaryDocTpl = findTpl(doc.templateId);
  if (primaryDocTpl) return primaryDocTpl;

  return fallbackTemplate || BUILTIN_TEMPLATES[0];
}

/**
 * Builds the 3-slot templateIds map for a company so Quotation, Invoice, and DC
 * automatically link together as one document set.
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
  const defaultTpl = defaultTemplateId
    ? allTemplates.find((t) => t.id === defaultTemplateId)
    : undefined;

  const anyCompanyUploaded = allTemplates.find(
    (t) => t.isCustomImported && t.companyId === company.id
  );

  const fallbackId =
    anyCompanyUploaded?.id ||
    (defaultTpl &&
    (!defaultTpl.isCustomImported ||
      !defaultTpl.targetDocType ||
      defaultTpl.targetDocType === "all")
      ? defaultTpl.id
      : BUILTIN_TEMPLATES[0].id);

  const resolveSlot = (slot: DocumentType): string | undefined => {
    const explicit = company.linkedTemplates?.[slot];
    if (explicit && allTemplates.some((t) => t.id === explicit)) {
      return explicit;
    }
    const uploadedForSlot = allTemplates.find(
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
