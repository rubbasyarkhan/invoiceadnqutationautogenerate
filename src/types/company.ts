export interface BankDetails {
  bankName?: string;
  accountTitle?: string;
  accountNumber?: string;
  iban?: string;
  branchCode?: string;
  swiftCode?: string;
}

export interface CompanyProfile {
  id: string;
  name: string;
  tagline?: string;
  logoUrl?: string;
  email?: string;
  phone?: string;
  whatsapp?: string;
  address?: string;
  city?: string;
  country?: string;
  website?: string;
  
  // Optional legal / tax identifiers (often omitted for informal businesses)
  ntnNumber?: string;
  strnNumber?: string; // Sales Tax Registration Number
  
  // Optional banking & payment credentials
  bankDetails?: BankDetails;
  
  // Optional authorization stamps / signatures
  digitalStampUrl?: string;
  signatureUrl?: string;
  signatoryTitle?: string; // e.g., "Authorized Signatory", "CEO", "Partner"
  
  // Defaults
  defaultNotes?: string;
  defaultTerms?: string[];
  defaultCurrency?: string; // Defaults to PKR (₨ / Rs.)
  isDefault?: boolean;

  // Linked 3-in-1 document templates for this company
  linkedTemplates?: {
    quotation?: string;
    invoice?: string;
    dc?: string;
  };

  createdAt?: number;
  updatedAt?: number;
}

export const EMPTY_COMPANY_PLACEHOLDER: CompanyProfile = {
  id: "comp_empty",
  name: "",
  tagline: "",
  phone: "",
  whatsapp: "",
  email: "",
  address: "",
  city: "",
  country: "",
  ntnNumber: "",
  defaultCurrency: "PKR",
  signatoryTitle: "",
  defaultTerms: [],
  defaultNotes: "",
};

export const DEFAULT_SAMPLE_COMPANIES: CompanyProfile[] = [
  EMPTY_COMPANY_PLACEHOLDER,
];


