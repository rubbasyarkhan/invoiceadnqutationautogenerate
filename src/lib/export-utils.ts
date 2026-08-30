import jsPDF from "jspdf";
import html2canvas from "html2canvas";
import { InvoiceDocument } from "@/types";
import { formatCurrency } from "./math-engine";

/**
 * Downloads the active invoice/quotation container as high-resolution A4 PDF
 */
export async function exportToPdf(doc: InvoiceDocument, filename?: string): Promise<boolean> {
  const element = document.getElementById("invoice-document-canvas");
  if (!element) {
    console.error("Canvas element #invoice-document-canvas not found");
    return false;
  }

  try {
    // Find the inner .a4-page
    const pageElement = element.querySelector(".a4-page") as HTMLElement || element;

    const canvas = await html2canvas(pageElement, {
      scale: 2.5, // High DPI for crisp vector-like text
      useCORS: true,
      logging: false,
      backgroundColor: "#ffffff",
      windowWidth: 1024,
    });

    const imgData = canvas.toDataURL("image/jpeg", 0.98);
    const pdf = new jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: "a4",
    });

    const pdfWidth = pdf.internal.pageSize.getWidth();
    const pdfHeight = pdf.internal.pageSize.getHeight();

    pdf.addImage(imgData, "JPEG", 0, 0, pdfWidth, pdfHeight, undefined, "FAST");

    const cleanName = filename || `${doc.type === "quotation" ? "Quotation" : "Invoice"}_${doc.docNumber}_${doc.company.name.replace(/[^a-zA-Z0-9]/g, "_")}.pdf`;
    pdf.save(cleanName);
    return true;
  } catch (error) {
    console.error("PDF generation failed:", error);
    return false;
  }
}

/**
 * Generates WhatsApp-formatted text summary
 */
export function generateWhatsAppMessage(doc: InvoiceDocument): string {
  const { company, client, items, currency } = doc;
  const isQuote = doc.type === "quotation";

  let msg = `*${isQuote ? "📄 COMMERCIAL QUOTATION" : "🧾 TAX INVOICE"}*\n`;
  msg += `*From:* ${company.name}\n`;
  if (company.phone) msg += `*Contact:* ${company.phone}\n`;
  msg += `*To:* ${client.companyName || client.name}\n`;
  if (client.contactPerson) msg += `*Attn:* ${client.contactPerson}\n`;
  msg += `*Doc No:* ${doc.docNumber}\n`;
  msg += `*Date:* ${doc.issueDate}\n`;
  if (doc.validUntil) msg += `*Validity:* ${doc.validUntil}\n`;
  msg += `\n--------------------------------\n`;
  msg += `*ITEMS & PARTICULARS:*\n`;

  items.forEach((item, idx) => {
    msg += `${idx + 1}. *${item.description}*\n`;
    if (item.specification) msg += `   _${item.specification}_\n`;
    msg += `   ${item.quantity} ${item.unit} @ ${formatCurrency(item.unitPrice, currency)} = *${formatCurrency(item.total, currency)}*\n`;
  });

  msg += `--------------------------------\n`;
  msg += `*Subtotal:* ${formatCurrency(doc.subtotal, currency)}\n`;

  if (doc.overallDiscountAmount) {
    msg += `*Discount (${doc.overallDiscountValue}%):* -${formatCurrency(doc.overallDiscountAmount, currency)}\n`;
  }

  doc.taxes.forEach((t) => {
    msg += `*${t.name} (${t.rate}%):* +${formatCurrency(t.amount, currency)}\n`;
  });

  if (doc.shippingFee) {
    msg += `*Shipping/Freight:* +${formatCurrency(doc.shippingFee, currency)}\n`;
  }

  msg += `*GRAND TOTAL:* *${formatCurrency(doc.grandTotal, currency)}*\n`;
  msg += `*In Words:* _${doc.amountInWords}_\n`;

  if (company.bankDetails && company.bankDetails.bankName) {
    msg += `\n*BANK DETAILS:*\n`;
    msg += `Bank: ${company.bankDetails.bankName}\n`;
    msg += `Title: ${company.bankDetails.accountTitle}\n`;
    if (company.bankDetails.accountNumber) msg += `A/C: ${company.bankDetails.accountNumber}\n`;
    if (company.bankDetails.iban) msg += `IBAN: ${company.bankDetails.iban}\n`;
  }

  if (doc.termsAndConditions && doc.termsAndConditions.length > 0) {
    msg += `\n*KEY TERMS:*\n`;
    doc.termsAndConditions.slice(0, 3).forEach((t) => {
      msg += `• ${t}\n`;
    });
  }

  msg += `\n_Generated via QuotAI Automation_`;
  return msg;
}

/**
 * Direct WhatsApp Link opener
 */
export function openWhatsAppShare(doc: InvoiceDocument, targetPhone?: string): void {
  const message = generateWhatsAppMessage(doc);
  const encoded = encodeURIComponent(message);
  const cleanPhone = (targetPhone || doc.client.phone || doc.client.whatsapp || "").replace(/[^0-9]/g, "");

  const url = cleanPhone
    ? `https://wa.me/${cleanPhone}?text=${encoded}`
    : `https://api.whatsapp.com/send?text=${encoded}`;

  window.open(url, "_blank");
}
