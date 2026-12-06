export type TemplateLayout =
  | "engineering-corporate"
  | "modern-minimal"
  | "classic-bordered"
  | "compact-table"
  | "custom-imported";

export interface TemplateTheme {
  id: string;
  name: string;
  description?: string;
  companyId?: string; // If bound to specific company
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
  
  // Custom imported attributes from Word doc / PDF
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
