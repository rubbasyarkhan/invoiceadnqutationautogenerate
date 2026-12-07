import { CurrencyConfig, DocumentType, InvoiceDocument, LineItem, TaxItem } from "@/types";
import { DEFAULT_SAMPLE_COMPANIES } from "@/types/company";
import { convertAmountToWords } from "./number-to-words";

export const DEFAULT_CURRENCIES: Record<string, CurrencyConfig> = {
  PKR: { code: "PKR", symbol: "Rs.", position: "prefix", useLakhsAndCrores: true },
  USD: { code: "USD", symbol: "$", position: "prefix", useLakhsAndCrores: false },
  EUR: { code: "EUR", symbol: "€", position: "prefix", useLakhsAndCrores: false },
  AED: { code: "AED", symbol: "AED", position: "prefix", useLakhsAndCrores: false },
  SAR: { code: "SAR", symbol: "SAR", position: "prefix", useLakhsAndCrores: false },
  GBP: { code: "GBP", symbol: "£", position: "prefix", useLakhsAndCrores: false },
};

/**
 * Extracts clean aligned serial core from any serial or document number string.
 * e.g. "QT-2026-0001" -> "2026-0001", "INV-105" -> "105", "DC-2026-0005" -> "2026-0005"
 */
export function extractSerialCore(raw?: string): string {
  if (!raw || !raw.trim()) {
    const year = new Date().getFullYear();
    return `${year}-0001`;
  }
  const cleaned = raw.trim().replace(/^(?:QT|QUO|INV|DC|CH|SET)[-\s#/]+/i, "").trim();
  return cleaned || `${new Date().getFullYear()}-0001`;
}

/**
 * Generates aligned document numbers for Quotation, Invoice, and Delivery Challan (DC)
 * from a single shared serial number.
 */
export function buildAlignedNumbers(serialInput?: string) {
  const serialNumber = extractSerialCore(serialInput);
  return {
    serialNumber,
    quotationNo: `QT-${serialNumber}`,
    invoiceNo: `INV-${serialNumber}`,
    dcNo: `DC-${serialNumber}`,
  };
}

/**
 * Formats next sequential serial number based on existing saved documents/sets
 */
export function generateNextSerialNumber(existingDocs: InvoiceDocument[] = []): string {
  const year = new Date().getFullYear();
  let maxSeq = 0;

  for (const d of existingDocs) {
    const core = extractSerialCore(d.serialNumber || d.docNumber);
    // Match trailing number in e.g. "2026-0004" or "0004"
    const match = core.match(/(\d+)$/);
    if (match) {
      const val = parseInt(match[1], 10);
      if (!isNaN(val) && val < 999999 && val > maxSeq) {
        maxSeq = val;
      }
    }
  }

  const nextSeq = maxSeq + 1;
  return `${year}-${nextSeq.toString().padStart(4, "0")}`;
}

/**
 * Formats a number according to the Pakistani / Indian numbering system (Lakhs & Crores: 12,34,567.89)
 */
export function formatLakhsAndCrores(num: number): string {
  if (isNaN(num)) return "0.00";
  const isNegative = num < 0;
  const abs = Math.abs(num);
  const parts = abs.toFixed(2).split(".");
  const integerPart = parts[0];
  const decimalPart = parts[1];

  if (integerPart.length <= 3) {
    return (isNegative ? "-" : "") + integerPart + "." + decimalPart;
  }

  const lastThree = integerPart.substring(integerPart.length - 3);
  const otherNumbers = integerPart.substring(0, integerPart.length - 3);
  const formattedOther = otherNumbers.replace(/\B(?=(\d{2})+(?!\d))/g, ",");

  return (isNegative ? "-" : "") + formattedOther + "," + lastThree + "." + decimalPart;
}

/**
 * Standard format with thousands separator (1,234,567.89)
 */
export function formatStandard(num: number): string {
  if (isNaN(num)) return "0.00";
  return num.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

/**
 * Format currency with clear symbol and numbering system
 */
export function formatCurrency(
  amount: number,
  currency: CurrencyConfig = DEFAULT_CURRENCIES.PKR
): string {
  const formattedNum = currency?.useLakhsAndCrores
    ? formatLakhsAndCrores(amount)
    : formatStandard(amount);

  const sym = currency?.symbol || "Rs.";

  if (currency?.position === "suffix") {
    return `${formattedNum} ${sym}`;
  }
  return `${sym} ${formattedNum}`;
}

/**
 * Calculates a single line item's total with aligned serial index
 */
export function calculateLineItem(item: Partial<LineItem>, index: number = 0): LineItem {
  const quantity = Number(item.quantity) >= 0 ? Number(item.quantity) : 0;
  const unitPrice = Number(item.unitPrice) >= 0 ? Number(item.unitPrice) : 0;
  const discountPercent = Math.min(100, Math.max(0, Number(item.discountPercent) || 0));

  const baseAmount = quantity * unitPrice;
  const discountAmount = (baseAmount * discountPercent) / 100;
  const total = Math.max(0, baseAmount - discountAmount);

  return {
    id: item.id || `item_${index + 1}`,
    serialNo: index + 1,
    itemCode: item.itemCode ?? `SN-${(index + 1).toString().padStart(3, "0")}`,
    description: item.description ?? "",
    specification: item.specification ?? "",
    quantity,
    unit: item.unit || "pcs",
    unitPrice,
    discountPercent,
    taxPercent: Number(item.taxPercent) || 0,
    total: Math.round(total * 100) / 100,
    remarks: item.remarks ?? "In Good Order",
    customFields: item.customFields,
  };
}

/**
 * Recalculates document set totals while preserving independent reference numbers
 * for Quotation (QT-xxx), Tax Invoice (INV-xxx), and Delivery Challan (DC-xxx).
 */
export function recalculateDocument(doc: Partial<InvoiceDocument>): InvoiceDocument {
  const items = (doc.items || []).map((it, idx) => calculateLineItem(it, idx));
  const subtotal = items.reduce((sum, item) => sum + item.total, 0);
  const totalQuantity = items.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);

  // Overall Discount
  const overallDiscountType = doc.overallDiscountType || "percent";
  const overallDiscountValue = Math.max(0, Number(doc.overallDiscountValue) || 0);
  let overallDiscountAmount = 0;
  if (overallDiscountValue > 0) {
    if (overallDiscountType === "fixed") {
      overallDiscountAmount = Math.min(subtotal, overallDiscountValue);
    } else {
      overallDiscountAmount = (subtotal * Math.min(100, overallDiscountValue)) / 100;
    }
  }

  const discountedSubtotal = Math.max(0, subtotal - overallDiscountAmount);

  // Taxes
  const taxes: TaxItem[] = (doc.taxes || []).map((tax, idx) => {
    const rate = Math.max(0, Number(tax.rate) || 0);
    const taxAmount = (discountedSubtotal * rate) / 100;
    return {
      id: tax.id || `tax_${idx}`,
      name: tax.name ?? "Sales Tax (GST)",
      rate,
      amount: Math.round(taxAmount * 100) / 100,
    };
  });

  const totalTaxes = taxes.reduce((sum, tax) => sum + tax.amount, 0);
  const shippingFee = Math.max(0, Number(doc.shippingFee) || 0);
  const grandTotal = Math.round((discountedSubtotal + totalTaxes + shippingFee) * 100) / 100;

  const activeCurrency = doc.currency || DEFAULT_CURRENCIES.PKR;
  const amountInWords = convertAmountToWords(grandTotal, activeCurrency.code);

  const activeType: DocumentType = doc.type || "quotation";

  // Independent Reference Numbers per Document Type (never overwrite across types)
  const fallbackCore = doc.serialNumber ? extractSerialCore(doc.serialNumber) : "001";
  const quotationNo =
    doc.quotationNo && doc.quotationNo.trim()
      ? doc.quotationNo.trim()
      : `QT-${fallbackCore}`;
  const invoiceNo =
    doc.invoiceNo && doc.invoiceNo.trim()
      ? doc.invoiceNo.trim()
      : `INV-${fallbackCore}`;
  const dcNo =
    doc.dcNo && doc.dcNo.trim() ? doc.dcNo.trim() : `DC-${fallbackCore}`;

  const activeDocNumber =
    activeType === "invoice"
      ? invoiceNo
      : activeType === "dc"
      ? dcNo
      : quotationNo;

  const setSerialLabel =
    doc.serialNumber && doc.serialNumber.trim()
      ? doc.serialNumber.trim()
      : fallbackCore;

  const todayIso = new Date().toISOString().split("T")[0];
  const defaultValidIso = new Date(Date.now() + 15 * 24 * 60 * 60 * 1000)
    .toISOString()
    .split("T")[0];

  const issueDate = doc.issueDate || todayIso;
  const validUntil = doc.validUntil ?? defaultValidIso;
  const dueDate = doc.dueDate ?? validUntil;

  const company = doc.company || DEFAULT_SAMPLE_COMPANIES[0];
  const client = doc.client || {
    name: "Millat Engineering Works",
    companyName: "Millat Engineering Works",
    contactPerson: "Mr. Tariq Mehmood",
    email: "procurement@millateng.com",
    phone: "+92 321 4455667",
    address: "Plot 88, Sundar Industrial Estate, Raiwind Road, Lahore",
    city: "Lahore",
    country: "Pakistan",
    ntnNumber: "3298412-1",
  };

  return {
    id: doc.id || `set_${setSerialLabel}`,
    setId: doc.setId || doc.id || `set_${setSerialLabel}`,
    type: activeType,
    serialNumber: setSerialLabel,
    quotationNo,
    invoiceNo,
    dcNo,
    generatedTypes: doc.generatedTypes,
    docNumber: activeDocNumber,
    referenceNo: doc.referenceNo ?? "",
    poNumber: doc.poNumber ?? doc.referenceNo ?? "",
    issueDate,
    validUntil,
    dueDate,
    company,
    client,
    deliveryDetails: {
      deliveryDate: doc.deliveryDetails?.deliveryDate ?? issueDate,
      dispatchThrough: doc.deliveryDetails?.dispatchThrough ?? "Company Transport / By Hand",
      vehicleNo: doc.deliveryDetails?.vehicleNo ?? "",
      driverName: doc.deliveryDetails?.driverName ?? "",
      driverPhone: doc.deliveryDetails?.driverPhone ?? "",
      deliveryAddress: doc.deliveryDetails?.deliveryAddress ?? "",
      receivedBy: doc.deliveryDetails?.receivedBy ?? "",
    },
    items,
    totalQuantity: Math.round(totalQuantity * 100) / 100,
    subtotal: Math.round(subtotal * 100) / 100,
    overallDiscountType,
    overallDiscountValue,
    overallDiscountAmount: Math.round(overallDiscountAmount * 100) / 100,
    taxes,
    taxTotal: Math.round(totalTaxes * 100) / 100,
    shippingFee,
    grandTotal,
    amountInWords,
    currency: activeCurrency,
    templateId: doc.templateId || "engineering-corporate",
    templateIds: doc.templateIds,
    themeColor: doc.themeColor || "#0f766e",
    fontFamily: doc.fontFamily || "inter",
    notes:
      doc.notes ??
      "Rates are based on standard specifications. Goods once sold cannot be returned without prior written approval.",
    dcNotes:
      doc.dcNotes ??
      "Please receive the above-mentioned goods/materials in good order and condition and return signed copy.",
    termsAndConditions: doc.termsAndConditions ?? [
      "Validity: 15 days from issuance date.",
      "Payment: 50% advance along with Purchase Order, 50% on delivery.",
      "Delivery: Within 2 to 3 weeks after order confirmation.",
      "Warranty: 12 months comprehensive warranty against manufacturing defects.",
    ],
    status: doc.status || "draft",
    isCompleteSet: true,
    createdAt: doc.createdAt || Date.now(),
    updatedAt: doc.updatedAt || Date.now(),
  };
}

/**
 * Derives a specific document view (Quotation, Tax Invoice, or Delivery Challan)
 * from the unified master document set while keeping each document type's own independent reference number.
 */
export function deriveDocumentForType(
  masterDoc: InvoiceDocument,
  targetType: DocumentType
): InvoiceDocument {
  const quotationNo = masterDoc.quotationNo || "QT-001";
  const invoiceNo = masterDoc.invoiceNo || "INV-001";
  const dcNo = masterDoc.dcNo || "DC-001";
  const docNumber =
    targetType === "invoice"
      ? invoiceNo
      : targetType === "dc"
      ? dcNo
      : quotationNo;

  return {
    ...masterDoc,
    type: targetType,
    quotationNo,
    invoiceNo,
    dcNo,
    docNumber,
  };
}

/**
 * Generates the complete 3-in-1 synchronized set (Quotation + Invoice + Delivery Challan) in one go
 */
export function getCompleteDocumentSet(masterDoc: InvoiceDocument): {
  quotation: InvoiceDocument;
  invoice: InvoiceDocument;
  dc: InvoiceDocument;
} {
  const normalized = recalculateDocument(masterDoc);
  return {
    quotation: deriveDocumentForType(normalized, "quotation"),
    invoice: deriveDocumentForType(normalized, "invoice"),
    dc: deriveDocumentForType(normalized, "dc"),
  };
}

/**
 * Factory for initial sample document set (Quotation + Invoice + DC Challan)
 */
export function createInitialSampleQuotation(serialNumber?: string): InvoiceDocument {
  const company = DEFAULT_SAMPLE_COMPANIES[0];
  const serial = serialNumber || "001";

  const initialItems: LineItem[] = [
    {
      id: "item_1",
      serialNo: 1,
      itemCode: "MTR-5HP-001",
      description: "5HP Heavy Duty 3-Phase Industrial Induction Motor",
      specification: "1440 RPM, 400V 50Hz, Cast Iron Frame, Class F Insulation, IP55 Enclosure",
      quantity: 2,
      unit: "units",
      unitPrice: 50000,
      discountPercent: 0,
      total: 100000,
      remarks: "Tested & Packed",
    },
    {
      id: "item_2",
      serialNo: 2,
      itemCode: "VLV-SOL-002",
      description: "High Pressure Solenoid Valve Assembly 2-Inch",
      specification: "Stainless Steel 316 Body, 24V DC Coils, Operating Pressure up to 40 Bar",
      quantity: 4,
      unit: "pcs",
      unitPrice: 15000,
      discountPercent: 5,
      total: 57000,
      remarks: "Complete with Coils",
    },
  ];

  return recalculateDocument({
    id: `set_${serial}`,
    setId: `set_${serial}`,
    serialNumber: serial,
    quotationNo: "QT-001",
    invoiceNo: "INV-001",
    dcNo: "DC-001",
    generatedTypes: ["quotation", "invoice", "dc"],
    type: "quotation",
    referenceNo: "PO-2026-104",
    poNumber: "PO-2026-104",
    company,
    items: initialItems,
    taxes: [{ id: "tax_1", name: "Sales Tax (GST)", rate: 18, amount: 0 }],
    currency: DEFAULT_CURRENCIES.PKR,
  });
}
