import { CompanyProfile } from "./company";

export type DocumentType = "quotation" | "invoice";
export type DocumentStatus = "draft" | "sent" | "accepted" | "rejected" | "paid" | "converted";

export interface LineItem {
  id: string;
  itemCode?: string;
  description: string;
  specification?: string; // For engineering, hardware, model specifications
  quantity: number;
  unit: string; // 'pcs', 'meter', 'kg', 'hour', 'set', 'bag', 'sqft', 'unit', etc.
  unitPrice: number;
  discountPercent?: number;
  taxPercent?: number;
  total: number;
}

export interface TaxItem {
  id: string;
  name: string; // e.g. "Sales Tax (GST)", "Further Tax", "Withholding Tax"
  rate: number; // percentage, e.g. 18
  amount: number;
}

export interface ClientDetails {
  name: string;
  companyName?: string;
  contactPerson?: string;
  email?: string;
  phone?: string;
  whatsapp?: string;
  address?: string;
  city?: string;
  country?: string;
  ntnNumber?: string; // Optional
  strnNumber?: string; // Optional
}

export interface CurrencyConfig {
  code: string; // "PKR", "USD", "EUR", "AED", "SAR", "GBP"
  symbol: string; // "₨", "$", "€", "AED", "SR", "£"
  position: "prefix" | "suffix";
  useLakhsAndCrores?: boolean; // South Asian formatting
}

export interface InvoiceDocument {
  id: string;
  type: DocumentType;
  docNumber: string; // e.g., "QT-2026-001" or "INV-2026-001"
  referenceNo?: string; // e.g. "PO-8819" or "Inquiry-Ref"
  issueDate: string; // YYYY-MM-DD
  validUntil?: string; // Valid until date for quotation, or Due Date for invoice
  
  company: CompanyProfile;
  client: ClientDetails;
  
  items: LineItem[];
  
  // Calculations
  subtotal: number;
  overallDiscountType?: "percent" | "fixed";
  overallDiscountValue?: number;
  overallDiscountAmount?: number;
  
  taxes: TaxItem[];
  taxTotal: number;
  shippingFee?: number;
  
  grandTotal: number;
  amountInWords: string;
  
  currency: CurrencyConfig;
  
  notes?: string;
  termsAndConditions?: string[];
  
  // Customization & Presentation
  templateId: string;
  themeColor?: string;
  fontFamily?: string;
  
  status: DocumentStatus;
  createdAt: number;
  updatedAt: number;
}
