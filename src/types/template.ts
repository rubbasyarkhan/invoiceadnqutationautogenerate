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
    description: "Tailored for engineering, manufacturing, and industrial quotation with technical specifications column and clean bold headers.",
    layout: "engineering-corporate",
    primaryColor: "#0f766e", // Teal 700 / Engineering Blue-Green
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
    showTerms: true
  },
  {
    id: "modern-minimal",
    name: "Modern Minimalist",
    description: "Sleek, high-contrast, modern typography and clean dividers for tech, consulting, and modern agencies.",
    layout: "modern-minimal",
    primaryColor: "#4f46e5", // Indigo 600
    secondaryColor: "#1e1b4b",
    accentColor: "#06b6d4",
    fontFamily: "outfit",
    showLogo: true,
    showItemCode: false,
    showSpecifications: false,
    showUnit: true,
    showLineDiscount: true,
    showLineTax: false,
    showAmountInWords: true,
    showBankDetails: true,
    showSignatureStamp: true,
    showTerms: true
  },
  {
    id: "classic-bordered",
    name: "Classic Formal",
    description: "Traditional formal business invoice layout with framed borders, distinct stamp section, and formal signoff.",
    layout: "classic-bordered",
    primaryColor: "#1e293b", // Slate 800
    secondaryColor: "#334155",
    accentColor: "#2563eb",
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
    showTerms: true
  },
  {
    id: "compact-table",
    name: "Compact Industrial",
    description: "High density tabular layout for long lists of parts, materials, and hardware items.",
    layout: "compact-table",
    primaryColor: "#0369a1", // Sky 700
    secondaryColor: "#0f172a",
    accentColor: "#10b981",
    fontFamily: "mono",
    showLogo: true,
    showItemCode: true,
    showSpecifications: false,
    showUnit: true,
    showLineDiscount: true,
    showLineTax: true,
    showAmountInWords: true,
    showBankDetails: true,
    showSignatureStamp: true,
    showTerms: true
  }
];
