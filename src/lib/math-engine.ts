import { CurrencyConfig, InvoiceDocument, LineItem, TaxItem } from "@/types";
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
 * Formats a number according to the Pakistani / Indian numbering system (Lakhs & Crores: 12,34,567.89)
 */
export function formatLakhsAndCrores(num: number): string {
  if (isNaN(num)) return "0.00";
  const isNegative = num < 0;
  const abs = Math.abs(num);
  const parts = abs.toFixed(2).split(".");
  let integerPart = parts[0];
  const decimalPart = parts[1];

  // If length is 3 or less, standard formatting
  if (integerPart.length <= 3) {
    return (isNegative ? "-" : "") + integerPart + "." + decimalPart;
  }

  // Last 3 digits
  const lastThree = integerPart.substring(integerPart.length - 3);
  const otherNumbers = integerPart.substring(0, integerPart.length - 3);

  // Remaining digits separated by commas in pairs of 2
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
 * Calculates a single line item's total
 */
export function calculateLineItem(item: Partial<LineItem>): LineItem {
  const quantity = Number(item.quantity) || 0;
  const unitPrice = Number(item.unitPrice) || 0;
  const discountPercent = Number(item.discountPercent) || 0;

  const baseAmount = quantity * unitPrice;
  const discountAmount = (baseAmount * discountPercent) / 100;
  const total = Math.max(0, baseAmount - discountAmount);

  return {
    id: item.id || "item_row",
    itemCode: item.itemCode || "",
    description: item.description || "",
    specification: item.specification || "",
    quantity,
    unit: item.unit || "pcs",
    unitPrice,
    discountPercent,
    taxPercent: Number(item.taxPercent) || 0,
    total: Math.round(total * 100) / 100,
  };
}

/**
 * Recalculates document totals deterministically
 */
export function recalculateDocument(doc: Partial<InvoiceDocument>): InvoiceDocument {
  const items = (doc.items || []).map(calculateLineItem);
  const subtotal = items.reduce((sum, item) => sum + item.total, 0);

  // Overall Discount
  let overallDiscountAmount = 0;
  if (doc.overallDiscountValue && doc.overallDiscountValue > 0) {
    if (doc.overallDiscountType === "fixed") {
      overallDiscountAmount = doc.overallDiscountValue;
    } else {
      overallDiscountAmount = (subtotal * doc.overallDiscountValue) / 100;
    }
  }

  const discountedSubtotal = Math.max(0, subtotal - overallDiscountAmount);

  // Taxes
  const taxes: TaxItem[] = (doc.taxes || []).map((tax, idx) => {
    const taxAmount = (discountedSubtotal * (Number(tax.rate) || 0)) / 100;
    return {
      id: tax.id || `tax_${idx}`,
      name: tax.name || "Sales Tax (GST)",
      rate: Number(tax.rate) || 0,
      amount: Math.round(taxAmount * 100) / 100,
    };
  });

  const totalTaxes = taxes.reduce((sum, tax) => sum + tax.amount, 0);
  const shippingFee = Number(doc.shippingFee) || 0;
  const grandTotal = Math.round((discountedSubtotal + totalTaxes + shippingFee) * 100) / 100;

  const activeCurrency = doc.currency || DEFAULT_CURRENCIES.PKR;
  const amountInWords = convertAmountToWords(grandTotal, activeCurrency.code);

  return {
    id: doc.id || "doc_sample_1001",
    type: doc.type || "quotation",
    docNumber: doc.docNumber || "QT-2026-1001",
    referenceNo: doc.referenceNo || "",
    issueDate: doc.issueDate || "2026-08-30",
    validUntil: doc.validUntil || "2026-09-14",
    company: doc.company || DEFAULT_SAMPLE_COMPANIES[0],
    client: doc.client || {
      name: "Millat Engineering Works",
      companyName: "Millat Engineering Works",
      contactPerson: "Mr. Tariq Mehmood",
      email: "procurement@millateng.com",
      phone: "+92 321 4455667",
      address: "Plot 88, Sundar Industrial Estate, Raiwind Road, Lahore",
      city: "Lahore",
      country: "Pakistan",
      ntnNumber: "3298412-1",
    },
    items,
    subtotal: Math.round(subtotal * 100) / 100,
    overallDiscountType: doc.overallDiscountType || "percent",
    overallDiscountValue: doc.overallDiscountValue || 0,
    overallDiscountAmount: Math.round(overallDiscountAmount * 100) / 100,
    taxes,
    taxTotal: Math.round(totalTaxes * 100) / 100,
    shippingFee,
    grandTotal,
    amountInWords,
    currency: activeCurrency,
    templateId: doc.templateId || "engineering-corporate",
    themeColor: doc.themeColor || "#0f766e",
    notes: doc.notes || "Rates are based on standard specifications. Goods once sold cannot be returned without prior written approval.",
    termsAndConditions: doc.termsAndConditions || [
      "Validity: 15 days from issuance date.",
      "Payment: 50% advance along with Purchase Order, 50% on delivery.",
      "Delivery: Within 2 to 3 weeks after confirmation.",
      "Warranty: 12 months comprehensive warranty against manufacturing defects."
    ],
    status: doc.status || "draft",
    createdAt: doc.createdAt || 1725000000000,
    updatedAt: doc.updatedAt || 1725000000000,
  };
}

/**
 * Factory for initial sample quotation
 */
export function createInitialSampleQuotation(): InvoiceDocument {
  const company = DEFAULT_SAMPLE_COMPANIES[0];
  const initialItems: LineItem[] = [
    {
      id: "item_1",
      itemCode: "MTR-5HP-01",
      description: "5HP Heavy Duty 3-Phase Industrial Induction Motor",
      specification: "1440 RPM, 400V 50Hz, Cast Iron Frame, Class F Insulation, IP55 Enclosure",
      quantity: 2,
      unit: "units",
      unitPrice: 50000,
      discountPercent: 0,
      total: 100000,
    },
    {
      id: "item_2",
      itemCode: "VLV-SOL-02",
      description: "High Pressure Solenoid Valve Assembly 2-Inch",
      specification: "Stainless Steel 316 Body, 24V DC Coils, Operating Pressure up to 40 Bar",
      quantity: 4,
      unit: "pcs",
      unitPrice: 15000,
      discountPercent: 5,
      total: 57000,
    },
  ];

  return recalculateDocument({
    type: "quotation",
    company,
    items: initialItems,
    taxes: [{ id: "tax_1", name: "Sales Tax (GST)", rate: 18, amount: 0 }],
    currency: DEFAULT_CURRENCIES.PKR,
  });
}
