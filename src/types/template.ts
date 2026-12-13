export type TemplateLayout =
  | "engineering-corporate"
  | "modern-minimal"
  | "classic-bordered"
  | "compact-table"
  | "custom-imported";

export type TemplateTargetDocType = "quotation" | "invoice" | "dc" | "all";

export type DocxColumnRole =
  | "serial"
  | "itemCode"
  | "description"
  | "specification"
  | "quantity"
  | "unit"
  | "unitPrice"
  | "discount"
  | "tax"
  | "total"
  | "remarks"
  | "custom";

export interface DocxTableColumn {
  id: string;
  headerText: string;
  role: DocxColumnRole;
  widthPercent: number;
  align: "left" | "center" | "right";
  defaultValue?: string;
}

export interface DocxEmbeddedImage {
  dataUrl: string;
  widthPx?: number;
  heightPx?: number;
  align?: "left" | "center" | "right";
  isBanner?: boolean;
}

export interface DocxRichParagraph {
  id: string;
  text: string;
  role:
    | "banner-only"
    | "ref-and-date"
    | "ref-only"
    | "date-only"
    | "recipient-line"
    | "doc-title"
    | "note-line"
    | "static";
  align?: "left" | "center" | "right";
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  fontSizePt?: number;
  textColor?: string;
  bgColor?: string;
  indentPx?: number;
  hasBoxBorder?: boolean;
  hasBottomBorder?: boolean;
  images?: DocxEmbeddedImage[];
  refPrefix?: string;
  datePrefix?: string;
  dateFormat?: "DMY_SLASH" | "DMY_DASH" | "ISO";
  recipientField?: "att" | "role" | "company" | "extra";
}

export interface DocxVisualParagraph {
  id: string;
  text: string;
  align?: "left" | "center" | "right";
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  fontSizePt?: number;
  textColor?: string;
  bgColor?: string;
  indentPx?: number;
  hasBorder?: boolean;
  hasBottomBorder?: boolean;
  images?: DocxEmbeddedImage[];
}

export interface DocxVisualCell {
  colSpan?: number;
  widthPercent?: number;
  align?: "left" | "center" | "right";
  bgColor?: string;
  hasBorders?: boolean;
  paragraphs: DocxVisualParagraph[];
}

export interface DocxVisualRow {
  cells: DocxVisualCell[];
}

export type DocxVisualBlock =
  | {
      kind: "p";
      p: DocxVisualParagraph;
    }
  | {
      kind: "tbl";
      id: string;
      borderStyle: "full-grid" | "horizontal" | "minimal";
      hasOuterFrame: boolean;
      hasInsideH: boolean;
      hasInsideV: boolean;
      borderColor?: string;
      rows: DocxVisualRow[];
    };

export interface DocxTemplateField {
  key: string;
  label: string;
  defaultValue?: string;
}

export interface ImportedDocxBlueprint {
  headingTitle: string;
  headerLayout: "center" | "split" | "banner" | "image-letterhead";
  titleStyle: "banner" | "boxed" | "underlined" | "inline-right";
  titleAlignment: "left" | "center" | "right";
  logoDataUrl?: string;
  headerImages?: DocxEmbeddedImage[];
  extraHeaderLines?: string[];

  // Exact Word flow blocks (preserves real paragraph order, banners, ATT blocks, notes & sign-off lines)
  preserveExactFlow?: boolean;
  hasPreMetaTable?: boolean;
  preTableParagraphs?: DocxRichParagraph[];
  postTableParagraphs?: DocxRichParagraph[];

  // Full-fidelity Word visual blocks (tables, colors, borders, logos & live field tokens)
  exactPreBlocks?: DocxVisualBlock[];
  exactPostBlocks?: DocxVisualBlock[];
  detectedTemplateFields?: DocxTemplateField[];

  metaLayout: "boxed-table" | "two-column" | "att-block";
  buyerHeadingLabel: string;
  docNoLabel: string;
  dateLabel: string;
  poLabel: string;
  dueOrValidLabel: string;

  tableBorderStyle: "full-grid" | "horizontal" | "minimal";
  tableBorderColor: string;
  tableHeaderBg: string;
  tableHeaderTextColor: string;
  tableStripedRows?: boolean;
  hasSplitHeaderTable?: boolean;
  tallFramedBodyBox?: boolean;
  columns: DocxTableColumn[];

  totalsInTable: boolean;
  totalsStyle?: "standalone-amount-box" | "in-table" | "summary-box";
  hasTaxInTemplate?: boolean;
  hasAmountInWordsInTemplate?: boolean;
  hasBankDetailsInTemplate?: boolean;
  hasExplicitSignatureRow?: boolean;
  subtotalLabel: string;
  discountLabel: string;
  taxLabel: string;
  grandTotalLabel: string;
  amountInWordsLabel: string;

  extractedClient?: {
    name?: string;
    companyName?: string;
    contactPerson?: string;
    designation?: string;
    address?: string;
  };

  signatureColumns: string[];
  footerLines?: string[];
}

export interface TemplateTheme {
  id: string;
  name: string;
  description?: string;
  companyId?: string; // If bound to specific company
  targetDocType?: TemplateTargetDocType; // Linked document role: quotation | invoice | dc | all
  isCustomImported?: boolean;

  // Layout & Styling
  layout: TemplateLayout;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  fontFamily: "inter" | "outfit" | "mono" | "serif";

  // Dynamic Column Toggles
  showLogo: boolean;
  showItemCode: boolean;
  showSpecifications: boolean;
  showUnit: boolean;
  showLineDiscount: boolean;
  showLineTax: boolean;
  showAmountInWords: boolean;
  showBankDetails: boolean;
  showSignatureStamp: boolean;
  showTerms: boolean;

  // Preserved Word (.docx) structure & formatting blueprint
  docxBlueprint?: ImportedDocxBlueprint;
  customHeaderHtml?: string;
  customFooterHtml?: string;
  importedMetadata?: {
    sourceFileName?: string;
    detectedColumns?: string[];
    detectedTerms?: string[];
    parsedAt?: number;
  };
}

export const BUILTIN_TEMPLATES: TemplateTheme[] = [
  {
    id: "engineering-corporate",
    name: "Engineering Corporate",
    description:
      "Pre-built for engineering, manufacturing & industrial sets (Quotation + Tax Invoice + DC Challan) with technical specs & serial codes.",
    layout: "engineering-corporate",
    primaryColor: "#0f766e", // Teal 700
    secondaryColor: "#0f172a",
    accentColor: "#f59e0b",
    fontFamily: "inter",
    showLogo: true,
    showItemCode: true,
    showSpecifications: true,
    showUnit: true,
    showLineDiscount: true,
    showLineTax: false,
    showAmountInWords: true,
    showBankDetails: true,
    showSignatureStamp: true,
    showTerms: true,
  },
  {
    id: "modern-minimal",
    name: "Modern Minimalist",
    description:
      "Clean, high-contrast executive layout for aligned Quotations, Tax Invoices & Delivery Challans.",
    layout: "modern-minimal",
    primaryColor: "#1d4ed8", // Royal Blue 700
    secondaryColor: "#0f172a",
    accentColor: "#0284c7",
    fontFamily: "outfit",
    showLogo: true,
    showItemCode: true,
    showSpecifications: true,
    showUnit: true,
    showLineDiscount: true,
    showLineTax: false,
    showAmountInWords: true,
    showBankDetails: true,
    showSignatureStamp: true,
    showTerms: true,
  },
  {
    id: "classic-bordered",
    name: "Classic Formal",
    description:
      "Traditional framed business Quotation, Tax Invoice & Official Delivery Challan (DC) with dual sign-off blocks.",
    layout: "classic-bordered",
    primaryColor: "#1e293b", // Slate 800
    secondaryColor: "#334155",
    accentColor: "#0f766e",
    fontFamily: "serif",
    showLogo: true,
    showItemCode: true,
    showSpecifications: true,
    showUnit: true,
    showLineDiscount: false,
    showLineTax: true,
    showAmountInWords: true,
    showBankDetails: true,
    showSignatureStamp: true,
    showTerms: true,
  },
  {
    id: "compact-table",
    name: "Compact Industrial",
    description:
      "High-density tabular template for multi-part orders across aligned Quotation, Invoice & DC Challan.",
    layout: "compact-table",
    primaryColor: "#0369a1", // Sky 700
    secondaryColor: "#0f172a",
    accentColor: "#059669",
    fontFamily: "mono",
    showLogo: true,
    showItemCode: true,
    showSpecifications: true,
    showUnit: true,
    showLineDiscount: true,
    showLineTax: true,
    showAmountInWords: true,
    showBankDetails: true,
    showSignatureStamp: true,
    showTerms: true,
  },
];
