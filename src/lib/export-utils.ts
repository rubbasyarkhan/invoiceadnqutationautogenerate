import jsPDF from "jspdf";
import html2canvas from "html2canvas";
import { DocumentType, InvoiceDocument } from "@/types";
import { deriveDocumentForType, formatCurrency } from "./math-engine";

const colorCache = new Map<string, string>();

/**
 * Converts modern CSS color functions (oklch, oklab, lab, lch, color-mix, color)
 * into standard rgb()/rgba() strings supported by html2canvas 1.4.x.
 */
function convertModernCssColorsInString(cssText: string): string {
  if (
    !cssText ||
    (!cssText.includes("oklch") &&
      !cssText.includes("oklab") &&
      !cssText.includes("color-mix") &&
      !cssText.includes("lch(") &&
      !cssText.includes("lab("))
  ) {
    return cssText;
  }

  let ctx: CanvasRenderingContext2D | null = null;
  const getCtx = () => {
    if (!ctx && typeof document !== "undefined") {
      const c = document.createElement("canvas");
      c.width = 1;
      c.height = 1;
      ctx = c.getContext("2d", { willReadFrequently: true });
    }
    return ctx;
  };

  const resolveSingleColor = (expr: string): string => {
    const cached = colorCache.get(expr);
    if (cached) return cached;

    const context = getCtx();
    if (!context) return "#0f172a";

    try {
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = "#000000";
      context.fillStyle = expr;
      context.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = context.getImageData(0, 0, 1, 1).data;
      const result =
        a === 255
          ? `rgb(${r}, ${g}, ${b})`
          : `rgba(${r}, ${g}, ${b}, ${(a / 255).toFixed(3)})`;
      colorCache.set(expr, result);
      return result;
    } catch {
      return "rgb(15, 23, 42)";
    }
  };

  // Scan balanced parentheses for modern color functions
  const fnNames = ["color-mix(", "oklch(", "oklab(", "lch(", "lab("];
  let out = "";
  let i = 0;

  while (i < cssText.length) {
    let matchedFn: string | null = null;
    for (const fn of fnNames) {
      if (cssText.startsWith(fn, i)) {
        matchedFn = fn;
        break;
      }
    }

    if (!matchedFn) {
      out += cssText[i];
      i++;
      continue;
    }

    let depth = 1;
    let j = i + matchedFn.length;
    while (j < cssText.length && depth > 0) {
      if (cssText[j] === "(") depth++;
      else if (cssText[j] === ")") depth--;
      j++;
    }

    const fullExpr = cssText.slice(i, j);
    out += resolveSingleColor(fullExpr);
    i = j;
  }

  return out;
}

/**
 * Normalizes cloned document stylesheets and transforms so html2canvas renders Tailwind v4 cleanly
 */
function sanitizeClonedDocumentForHtml2Canvas(clonedDoc: Document) {
  try {
    // 1. Replace modern CSS colors in inline <style> tags
    clonedDoc.querySelectorAll("style").forEach((styleEl) => {
      if (styleEl.textContent) {
        styleEl.textContent = convertModernCssColorsInString(styleEl.textContent);
      }
    });

    // 2. Convert linked stylesheets from live document into sanitized <style> tags
    const liveSheets = Array.from(document.styleSheets);
    const clonedLinks = Array.from(clonedDoc.querySelectorAll('link[rel="stylesheet"]'));

    if (clonedLinks.length > 0 && liveSheets.length > 0) {
      let combinedRules = "";
      for (const sheet of liveSheets) {
        try {
          const rules = Array.from(sheet.cssRules || []);
          for (const rule of rules) {
            combinedRules += rule.cssText + "\n";
          }
        } catch {
          // Cross-origin font sheet; safe to leave link or ignore
        }
      }

      if (combinedRules) {
        const sanitizedCss = convertModernCssColorsInString(combinedRules);
        const injectedStyle = clonedDoc.createElement("style");
        injectedStyle.textContent = sanitizedCss;
        clonedDoc.head.appendChild(injectedStyle);
        clonedLinks.forEach((lnk) => {
          const href = lnk.getAttribute("href") || "";
          if (!href.includes("fonts.googleapis")) {
            lnk.remove();
          }
        });
      }
    }

    // 3. Reset any preview zoom transform & unhide offscreen export container
    const zoomCanvas = clonedDoc.getElementById("invoice-document-canvas");
    if (zoomCanvas) {
      zoomCanvas.style.transform = "none";
    }
    const hiddenSet = clonedDoc.getElementById("complete-set-export-container");
    if (hiddenSet) {
      hiddenSet.style.position = "static";
      hiddenSet.style.left = "0";
      hiddenSet.style.top = "0";
      hiddenSet.style.opacity = "1";
      hiddenSet.style.pointerEvents = "auto";
      hiddenSet.style.zIndex = "1";
    }
  } catch (err) {
    console.warn("Clone style normalization warning:", err);
  }
}

/**
 * Renders a list of .a4-page HTMLElements into a crisp multi-page A4 jsPDF document
 */
async function renderPagesToPdf(pages: HTMLElement[], filename: string): Promise<boolean> {
  if (!pages.length) return false;

  try {
    const pdf = new jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: "a4",
    });

    const pdfWidth = pdf.internal.pageSize.getWidth(); // 210mm
    const pdfHeight = pdf.internal.pageSize.getHeight(); // 297mm
    let isFirstPdfPage = true;

    for (const pageEl of pages) {
      const canvas = await html2canvas(pageEl, {
        scale: 2.2,
        useCORS: true,
        logging: false,
        backgroundColor: "#ffffff",
        windowWidth: 1024,
        onclone: (clonedDoc) => {
          sanitizeClonedDocumentForHtml2Canvas(clonedDoc);
        },
      });

      const imgWidthMm = pdfWidth;
      const imgHeightMm = (canvas.height * pdfWidth) / canvas.width;

      // If fits on 1 A4 page (with 4% tolerance so minor padding doesn't create blank 2nd page)
      if (imgHeightMm <= pdfHeight * 1.04) {
        if (!isFirstPdfPage) pdf.addPage();
        isFirstPdfPage = false;
        const imgData = canvas.toDataURL("image/jpeg", 0.96);
        const renderHeight = Math.min(imgHeightMm, pdfHeight);
        pdf.addImage(imgData, "JPEG", 0, 0, imgWidthMm, renderHeight, undefined, "FAST");
      } else {
        // Slice tall canvas cleanly across multiple A4 pages preserving exact aspect ratio
        const pxPerMm = canvas.width / pdfWidth;
        const pageHeightPx = Math.floor(pdfHeight * pxPerMm);
        let offsetY = 0;

        while (offsetY < canvas.height) {
          const sliceHeightPx = Math.min(pageHeightPx, canvas.height - offsetY);
          const sliceCanvas = document.createElement("canvas");
          sliceCanvas.width = canvas.width;
          sliceCanvas.height = sliceHeightPx;
          const sCtx = sliceCanvas.getContext("2d");
          if (sCtx) {
            sCtx.fillStyle = "#ffffff";
            sCtx.fillRect(0, 0, sliceCanvas.width, sliceCanvas.height);
            sCtx.drawImage(
              canvas,
              0,
              offsetY,
              canvas.width,
              sliceHeightPx,
              0,
              0,
              canvas.width,
              sliceHeightPx
            );
          }

          if (!isFirstPdfPage) pdf.addPage();
          isFirstPdfPage = false;

          const sliceImg = sliceCanvas.toDataURL("image/jpeg", 0.96);
          const sliceHeightMm = sliceHeightPx / pxPerMm;
          pdf.addImage(sliceImg, "JPEG", 0, 0, imgWidthMm, sliceHeightMm, undefined, "FAST");

          offsetY += pageHeightPx;
        }
      }
    }

    pdf.save(filename);
    return true;
  } catch (error) {
    console.error("PDF generation failed:", error);
    return false;
  }
}

/**
 * Downloads the Complete 3-in-1 Document Set (Quotation + Tax Invoice + Delivery Challan)
 * in a single aligned multi-page A4 PDF!
 */
export async function exportCompleteSetToPdf(
  doc: InvoiceDocument,
  filename?: string
): Promise<boolean> {
  const setContainer =
    document.getElementById("complete-set-export-container") ||
    document.getElementById("invoice-document-canvas");

  if (!setContainer) {
    console.error("Set container not found");
    return false;
  }

  const pages = Array.from(setContainer.querySelectorAll(".a4-page")) as HTMLElement[];
  const safeComp = doc.company.name.replace(/[^a-zA-Z0-9]/g, "_");
  const cleanName =
    filename || `CompleteSet_QT_INV_DC_${doc.serialNumber}_${safeComp}.pdf`;

  return renderPagesToPdf(pages, cleanName);
}

/**
 * Downloads a single specific document type (Quotation, Tax Invoice, or Delivery Challan) as A4 PDF
 */
export async function exportToPdf(
  doc: InvoiceDocument,
  targetType?: DocumentType,
  filename?: string
): Promise<boolean> {
  const effectiveType = targetType || doc.type;
  const setContainer = document.getElementById("complete-set-export-container");
  const canvasContainer = document.getElementById("invoice-document-canvas");

  let pageEl: HTMLElement | null = null;
  if (setContainer) {
    pageEl = setContainer.querySelector(
      `.a4-page[data-doc-type="${effectiveType}"]`
    ) as HTMLElement | null;
  }
  if (!pageEl && canvasContainer) {
    pageEl =
      (canvasContainer.querySelector(
        `.a4-page[data-doc-type="${effectiveType}"]`
      ) as HTMLElement | null) ||
      (canvasContainer.querySelector(".a4-page") as HTMLElement | null);
  }

  if (!pageEl) {
    console.error("Target .a4-page element not found");
    return false;
  }

  const derived = deriveDocumentForType(doc, effectiveType);
  const label =
    effectiveType === "quotation"
      ? "Quotation"
      : effectiveType === "invoice"
      ? "TaxInvoice"
      : "DeliveryChallan_DC";
  const safeComp = doc.company.name.replace(/[^a-zA-Z0-9]/g, "_");
  const cleanName = filename || `${label}_${derived.docNumber}_${safeComp}.pdf`;

  return renderPagesToPdf([pageEl], cleanName);
}

/**
 * Generates WhatsApp-formatted text summary for Quotation, Invoice, DC Challan, or Complete Set
 */
export function generateWhatsAppMessage(
  doc: InvoiceDocument,
  mode: "set" | DocumentType = "set"
): string {
  const { company, client, items, currency } = doc;
  const isFixedDisc = doc.overallDiscountType === "fixed";

  let msg = "";
  if (mode === "set") {
    msg += `*📦 COMPLETE COMMERCIAL DOCUMENT SET (Serial #${doc.serialNumber})*\n`;
    msg += `• *Quotation No:* ${doc.quotationNo}\n`;
    msg += `• *Tax Invoice No:* ${doc.invoiceNo}\n`;
    msg += `• *DC Challan No:* ${doc.dcNo}\n`;
  } else if (mode === "quotation") {
    msg += `*📄 COMMERCIAL QUOTATION (${doc.quotationNo})*\n`;
  } else if (mode === "invoice") {
    msg += `*🧾 TAX INVOICE (${doc.invoiceNo})*\n`;
    msg += `*Ref Quotation:* ${doc.quotationNo} | *DC:* ${doc.dcNo}\n`;
  } else {
    msg += `*🚚 DELIVERY CHALLAN - DC (${doc.dcNo})*\n`;
    msg += `*Ref Invoice:* ${doc.invoiceNo} | *Ref Quote:* ${doc.quotationNo}\n`;
  }

  msg += `*From:* ${company.name}\n`;
  if (company.phone) msg += `*Contact:* ${company.phone}\n`;
  msg += `*To:* ${client.companyName || client.name}\n`;
  if (client.contactPerson) msg += `*Attn:* ${client.contactPerson}\n`;
  msg += `*Date:* ${doc.issueDate}\n`;
  if (doc.referenceNo) msg += `*PO / Ref #:* ${doc.referenceNo}\n`;
  if (mode === "quotation" && doc.validUntil) msg += `*Validity:* ${doc.validUntil}\n`;
  if (mode === "dc" && doc.deliveryDetails?.dispatchThrough) {
    msg += `*Dispatch Via:* ${doc.deliveryDetails.dispatchThrough}`;
    if (doc.deliveryDetails.vehicleNo) msg += ` (${doc.deliveryDetails.vehicleNo})`;
    msg += `\n`;
  }

  msg += `\n--------------------------------\n`;
  msg += `*ITEMS & ALIGNED SERIALS:*\n`;

  items.forEach((item, idx) => {
    const sr = item.serialNo || idx + 1;
    const codePart = item.itemCode ? ` [${item.itemCode}]` : "";
    msg += `${sr}.${codePart} *${item.description}*\n`;
    if (item.specification) msg += `   _${item.specification}_\n`;
    if (mode === "dc") {
      msg += `   Qty Delivered: *${item.quantity} ${item.unit}*${
        item.remarks ? ` (${item.remarks})` : ""
      }\n`;
    } else {
      msg += `   ${item.quantity} ${item.unit} @ ${formatCurrency(
        item.unitPrice,
        currency
      )} = *${formatCurrency(item.total, currency)}*\n`;
    }
  });

  msg += `--------------------------------\n`;

  if (mode === "dc") {
    const totalQty = items.reduce((s, i) => s + (Number(i.quantity) || 0), 0);
    msg += `*Total Line Items:* ${items.length}\n`;
    msg += `*Total Quantity Dispatched:* *${totalQty}*\n`;
    if (doc.dcNotes) msg += `\n*Delivery Note:* _${doc.dcNotes}_\n`;
  } else {
    msg += `*Subtotal:* ${formatCurrency(doc.subtotal, currency)}\n`;

    if (doc.overallDiscountAmount) {
      const discLabel = isFixedDisc
        ? "Discount"
        : `Discount (${doc.overallDiscountValue}%)`;
      msg += `*${discLabel}:* -${formatCurrency(doc.overallDiscountAmount, currency)}\n`;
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
      if (company.bankDetails.accountTitle) msg += `Title: ${company.bankDetails.accountTitle}\n`;
      if (company.bankDetails.accountNumber) msg += `A/C: ${company.bankDetails.accountNumber}\n`;
      if (company.bankDetails.iban) msg += `IBAN: ${company.bankDetails.iban}\n`;
    }

    if (doc.termsAndConditions && doc.termsAndConditions.length > 0) {
      msg += `\n*KEY TERMS:*\n`;
      doc.termsAndConditions.slice(0, 3).forEach((t) => {
        msg += `• ${t}\n`;
      });
    }
  }

  msg += `\n_Generated via DocSet Suite (Quotation • Invoice • DC Challan)_`;
  return msg;
}

/**
 * Direct WhatsApp Link opener
 */
export function openWhatsAppShare(
  doc: InvoiceDocument,
  targetPhone?: string,
  mode: "set" | DocumentType = "set"
): void {
  const message = generateWhatsAppMessage(doc, mode);
  const encoded = encodeURIComponent(message);
  const cleanPhone = (targetPhone || doc.client.phone || doc.client.whatsapp || "").replace(
    /[^0-9]/g,
    ""
  );

  const url = cleanPhone
    ? `https://wa.me/${cleanPhone}?text=${encoded}`
    : `https://api.whatsapp.com/send?text=${encoded}`;

  window.open(url, "_blank");
}
