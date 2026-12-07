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

export const DEFAULT_SAMPLE_COMPANIES: CompanyProfile[] = [
  {
    id: "comp_naim_eng",
    name: "Naim Engineering Concerns",
    tagline: "Industrial Machinery, Fabrication & Precision Engineering",
    phone: "+92 300 1234567",
    whatsapp: "+92 300 1234567",
    email: "info@naimengineering.pk",
    address: "Plot 42, Industrial Area, Kot Lakhpat",
    city: "Lahore",
    country: "Pakistan",
    ntnNumber: "4198234-7",
    defaultCurrency: "PKR",
    signatoryTitle: "Managing Director",
    defaultTerms: [
      "Quotation validity: 15 days from the date of issuance.",
      "Payment terms: 50% advance along with confirmed Purchase Order, 50% upon delivery.",
      "Delivery schedule: 2 to 3 weeks after confirmation of order.",
      "Standard manufacturer warranty of 1 year against manufacturing defects."
    ],
    defaultNotes: "Thank you for your business interest. We assure you our best quality and technical support at all times.",
    isDefault: true
  },
  {
    id: "comp_tech_sol",
    name: "Apex Digital Solutions",
    tagline: "Custom Software Development & Cloud Infrastructure",
    phone: "+92 321 9876543",
    email: "contact@apexsolutions.io",
    address: "Suite 404, Software Technology Park",
    city: "Karachi",
    country: "Pakistan",
    ntnNumber: "7821903-2",
    defaultCurrency: "PKR",
    bankDetails: {
      bankName: "Meezan Bank Ltd",
      accountTitle: "Apex Digital Solutions",
      accountNumber: "010203040506",
      iban: "PK89MEZN00010203040506"
    },
    signatoryTitle: "Director Operations",
    defaultTerms: [
      "Payment terms: 40% upfront, 40% on milestone beta, 20% upon final deployment.",
      "Validity: 30 days.",
      "Support: Includes 3 months complimentary maintenance and bug-fixing."
    ],
    defaultNotes: "Looking forward to partnering with your esteemed organization."
  }
];
