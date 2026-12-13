import { CompanyProfile } from "./company";

export type DocumentType = "quotation" | "invoice" | "dc";
export type PreviewMode = "set" | "quotation" | "invoice" | "dc";
export type DocumentStatus = "draft" | "sent" | "accepted" | "rejected" | "paid" | "delivered" | "converted";

export interface LineItem {
  id: string;
  serialNo?: number; // Aligned 1-based serial number (1, 2, 3...) across Quotation, Invoice & DC
  itemCode?: string; // Aligned Part Code / Hardware Serial No. across Quotation, Invoice & DC
  description: string;
  specification?: string; // For engineering, hardware, model specifications
  quantity: number;
  unit: string; // 'pcs', 'meter', 'kg', 'hour', 'set', 'bag', 'sqft', 'unit', etc.
  unitPrice: number;
  discountPercent?: number;
  taxPercent?: number;
  total: number;
  remarks?: string; // Optional delivery remarks / condition for DC Challan
  customFields?: Record<string, string>; // Custom column values for uploaded .docx tables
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
  designation?: string; // e.g. "ELECTRICAL MANAGER", "PROCUREMENT HEAD"
  email?: string;
  phone?: string;
  whatsapp?: string;
  address?: string;
  city?: string;
  country?: string;
  ntnNumber?: string; // Optional
  strnNumber?: string; // Optional
}

export interface DeliveryDetails {
  deliveryDate?: string; // Defaults to issueDate
  dispatchThrough?: string; // e.g., "Company Vehicle", "Courier", "By Hand"
  vehicleNo?: string; // e.g., "LEA-2026"
  driverName?: string;
  driverPhone?: string;
  deliveryAddress?: string; // Defaults to client.address if omitted
  receivedBy?: string;
}

export interface CurrencyConfig {
  code: string; // "PKR", "USD", "EUR", "AED", "SAR", "GBP"
  symbol: string; // "Rs.", "$", "€", "AED", "SAR", "£"
  position: "prefix" | "suffix";
  useLakhsAndCrores?: boolean; // South Asian formatting
}

export interface InvoiceDocument {
  id: string;
  setId: string; // Identifies the unified Quotation + Invoice + DC Challan set
  type: DocumentType;

  // Independent reference numbers per document type (QT-001, INV-001, DC-001)
  serialNumber: string; // Set identifier
  quotationNo: string; // Independent Quotation sequence, e.g., "QT-001"
  invoiceNo: string; // Independent Invoice sequence, e.g., "INV-001"
  dcNo: string; // Independent Delivery Challan sequence, e.g., "DC-001"
  generatedTypes?: DocumentType[]; // Tracks which document types have been created/allocated in this set

  docNumber: string; // Active document number matching `type`
  referenceNo?: string; // e.g., "PO-8819" or "RFQ-104"
  poNumber?: string; // Purchase Order number (shared across Invoice & DC)
  issueDate: string; // YYYY-MM-DD (default/active date)
  quotationDate?: string; // Separate date for Quotation
  invoiceDate?: string; // Separate date for Invoice
  dcDate?: string; // Separate date for Delivery Challan
  validUntil?: string; // Valid until date for Quotation
  dueDate?: string; // Due date for Invoice

  company: CompanyProfile;
  client: ClientDetails;
  deliveryDetails?: DeliveryDetails;

  items: LineItem[];
  totalQuantity?: number;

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
  dcNotes?: string;
  customFieldValues?: Record<string, string>;
  hiddenTemplateBlockIds?: string[];
  editedTemplateTexts?: Record<string, string>;
  extraCustomFields?: { id: string; label: string; value: string }[];

  // Customization & Presentation (supports 3 linked company templates)
  templateId: string;
  templateIds?: {
    quotation?: string;
    invoice?: string;
    dc?: string;
  };
  themeColor?: string;
  fontFamily?: string;

  status: DocumentStatus;
  isCompleteSet?: boolean;
  createdAt: number;
  updatedAt: number;
}
