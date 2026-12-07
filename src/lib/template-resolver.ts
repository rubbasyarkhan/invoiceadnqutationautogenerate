import {
  CompanyProfile,
  DocumentType,
  InvoiceDocument,
  TemplateTheme,
} from "@/types";
import { BUILTIN_TEMPLATES } from "@/types/template";

/**
 * Resolves the dedicated template for a given document type (quotation | invoice | dc)
 * from the document set, the company's 3 linked templates, or the active fallback template.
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

  // 1. Explicit per-type template saved on the document set
  const fromDocMap = findTpl(doc.templateIds?.[docType]);
  if (fromDocMap) return fromDocMap;

  // 2. Company's linked template for this document type
  const company =
    activeCompany && activeCompany.id === doc.company?.id
      ? activeCompany
      : doc.company || activeCompany;

  const fromCompanyLinked = findTpl(company?.linkedTemplates?.[docType]);
  if (fromCompanyLinked) return fromCompanyLinked;

  // 3. Any custom uploaded template bound to this company & document type
  if (company?.id) {
    const matchingUploaded = allTemplates.find(
      (t) =>
        t.isCustomImported &&
        t.companyId === company.id &&
        t.targetDocType === docType
    );
    if (matchingUploaded) return matchingUploaded;
  }

  // 4. If fallbackTemplate specifically targets a single DIFFERENT docType and is custom-imported,
  //    check if there's a general/built-in fallback or use doc.templateId if general
  const primaryDocTpl = findTpl(doc.templateId);
  if (
    primaryDocTpl &&
    (!primaryDocTpl.isCustomImported ||
      !primaryDocTpl.targetDocType ||
      primaryDocTpl.targetDocType === "all" ||
      primaryDocTpl.targetDocType === docType)
  ) {
    return primaryDocTpl;
  }

  if (
    !fallbackTemplate.isCustomImported ||
    !fallbackTemplate.targetDocType ||
    fallbackTemplate.targetDocType === "all" ||
    fallbackTemplate.targetDocType === docType
  ) {
    return fallbackTemplate;
  }

  return BUILTIN_TEMPLATES[0];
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
  const universalFallbackId =
    defaultTpl &&
    (!defaultTpl.isCustomImported ||
      !defaultTpl.targetDocType ||
      defaultTpl.targetDocType === "all")
      ? defaultTpl.id
      : BUILTIN_TEMPLATES[0].id;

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
    return universalFallbackId;
  };

  return {
    quotation: resolveSlot("quotation"),
    invoice: resolveSlot("invoice"),
    dc: resolveSlot("dc"),
  };
}
