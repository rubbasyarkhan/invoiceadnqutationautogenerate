import { DocumentType, InvoiceDocument } from "@/types";

export interface ReferenceSequences {
  quotation: number;
  invoice: number;
  dc: number;
}

const SEQUENCE_STORAGE_KEY = "quotai_doc_sequences_v2";

const TYPE_PREFIX: Record<DocumentType, string> = {
  quotation: "QT",
  invoice: "INV",
  dc: "DC",
};

/**
 * Formats an integer sequence value for a specific document type:
 * - quotation -> QT-001
 * - invoice   -> INV-001
 * - dc        -> DC-001
 */
export function formatReferenceNumber(
  type: DocumentType,
  seq: number,
  minDigits: number = 3
): string {
  const prefix = TYPE_PREFIX[type];
  const safeSeq = Math.max(1, Math.floor(Number(seq) || 1));
  return `${prefix}-${safeSeq.toString().padStart(minDigits, "0")}`;
}

/**
 * Parses the trailing sequence integer strictly for the given document type.
 * Returns 0 if the string belongs to another prefix or has no numeric sequence.
 */
export function parseReferenceSequenceForType(
  refNo: string | undefined,
  type: DocumentType
): number {
  if (!refNo || !refNo.trim()) return 0;
  const trimmed = refNo.trim().toUpperCase();
  const expectedPrefix = TYPE_PREFIX[type];

  // Reject numbers belonging to a different document type prefix
  for (const [otherType, otherPrefix] of Object.entries(TYPE_PREFIX)) {
    if (
      otherType !== type &&
      new RegExp(`^${otherPrefix}[-#/\\s_]`, "i").test(trimmed)
    ) {
      return 0;
    }
  }

  const prefixRegex = new RegExp(`^${expectedPrefix}[-#/\\s_]*`, "i");
  if (!prefixRegex.test(trimmed)) {
    return 0;
  }

  const remainder = trimmed.replace(prefixRegex, "").trim();
  // Handle legacy "2026-0002" by reading trailing sequence part after year
  const yearPrefixed = remainder.match(/^20\d{2}[-/](\d+)$/);
  if (yearPrefixed) {
    const val = parseInt(yearPrefixed[1], 10);
    return !isNaN(val) && val > 0 && val < 999999 ? val : 0;
  }

  const trailingMatch = remainder.match(/(\d+)$/);
  if (trailingMatch) {
    const val = parseInt(trailingMatch[1], 10);
    return !isNaN(val) && val > 0 && val < 999999 ? val : 0;
  }

  return 0;
}

export function readRawStoredSequences(): ReferenceSequences {
  if (typeof window === "undefined") {
    return { quotation: 0, invoice: 0, dc: 0 };
  }
  try {
    const raw = localStorage.getItem(SEQUENCE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        quotation: Math.max(0, Number(parsed?.quotation) || 0),
        invoice: Math.max(0, Number(parsed?.invoice) || 0),
        dc: Math.max(0, Number(parsed?.dc) || 0),
      };
    }
  } catch {
    // Ignore storage read errors
  }
  return { quotation: 0, invoice: 0, dc: 0 };
}

export function setStoredSequencesFromCloud(seq: ReferenceSequences): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(
      SEQUENCE_STORAGE_KEY,
      JSON.stringify({
        quotation: Math.max(0, Number(seq?.quotation) || 0),
        invoice: Math.max(0, Number(seq?.invoice) || 0),
        dc: Math.max(0, Number(seq?.dc) || 0),
      })
    );
  } catch {
    // Ignore storage quota errors
  }
}

function writeStoredSequences(seq: ReferenceSequences): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(SEQUENCE_STORAGE_KEY, JSON.stringify(seq));
  } catch {
    // Ignore storage quota errors
  }
  // Sync sequences to cloud so mobile & desktop stay aligned
  fetch("/api/workspace", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sequences: seq }),
  }).catch(() => {});
}

/**
 * Computes the authoritative last-used sequence numbers per document type
 * by combining persisted counters with any saved documents where that type was created.
 */
export function getReferenceSequences(
  savedDocs: InvoiceDocument[] = []
): ReferenceSequences {
  const stored = readRawStoredSequences();
  let maxQuotation = stored.quotation;
  let maxInvoice = stored.invoice;
  let maxDc = stored.dc;

  for (const doc of savedDocs) {
    const generated =
      Array.isArray(doc.generatedTypes) && doc.generatedTypes.length > 0
        ? doc.generatedTypes
        : (["quotation", "invoice", "dc"] as DocumentType[]);

    if (generated.includes("quotation")) {
      maxQuotation = Math.max(
        maxQuotation,
        parseReferenceSequenceForType(doc.quotationNo, "quotation")
      );
    }
    if (generated.includes("invoice")) {
      maxInvoice = Math.max(
        maxInvoice,
        parseReferenceSequenceForType(doc.invoiceNo, "invoice")
      );
    }
    if (generated.includes("dc")) {
      maxDc = Math.max(maxDc, parseReferenceSequenceForType(doc.dcNo, "dc"));
    }
  }

  return {
    quotation: maxQuotation,
    invoice: maxInvoice,
    dc: maxDc,
  };
}

/**
 * Peeks at the next reference number for a document type WITHOUT incrementing counters.
 */
export function peekNextReferenceNumber(
  type: DocumentType,
  savedDocs: InvoiceDocument[] = []
): string {
  const seq = getReferenceSequences(savedDocs);
  return formatReferenceNumber(type, seq[type] + 1);
}

/**
 * Allocates and persists independent next reference numbers ONLY for the specified document types.
 * Guarantees each document type increments independently, continues from the last used number,
 * and never duplicates an existing reference number.
 */
export function allocateReferenceNumbersForTypes(
  typesToAllocate: DocumentType[],
  savedDocs: InvoiceDocument[] = [],
  existingRefsToAvoid: Partial<Record<DocumentType, string[]>> = {}
): Record<DocumentType, string | undefined> {
  const uniqueTypes = Array.from(new Set(typesToAllocate));
  const seq = getReferenceSequences(savedDocs);

  const usedByType: Record<DocumentType, Set<string>> = {
    quotation: new Set<string>(),
    invoice: new Set<string>(),
    dc: new Set<string>(),
  };

  for (const doc of savedDocs) {
    const generated =
      Array.isArray(doc.generatedTypes) && doc.generatedTypes.length > 0
        ? doc.generatedTypes
        : (["quotation", "invoice", "dc"] as DocumentType[]);

    if (generated.includes("quotation") && doc.quotationNo) {
      usedByType.quotation.add(doc.quotationNo.trim().toUpperCase());
    }
    if (generated.includes("invoice") && doc.invoiceNo) {
      usedByType.invoice.add(doc.invoiceNo.trim().toUpperCase());
    }
    if (generated.includes("dc") && doc.dcNo) {
      usedByType.dc.add(doc.dcNo.trim().toUpperCase());
    }
  }

  (["quotation", "invoice", "dc"] as DocumentType[]).forEach((t) => {
    (existingRefsToAvoid[t] || []).forEach((ref) => {
      if (ref) {
        usedByType[t].add(ref.trim().toUpperCase());
        seq[t] = Math.max(seq[t], parseReferenceSequenceForType(ref, t));
      }
    });
  });

  const allocated: Record<DocumentType, string | undefined> = {
    quotation: undefined,
    invoice: undefined,
    dc: undefined,
  };

  for (const t of uniqueTypes) {
    let nextVal = seq[t] + 1;
    let candidate = formatReferenceNumber(t, nextVal);
    while (usedByType[t].has(candidate.toUpperCase())) {
      nextVal += 1;
      candidate = formatReferenceNumber(t, nextVal);
    }
    seq[t] = nextVal;
    usedByType[t].add(candidate.toUpperCase());
    allocated[t] = candidate;
  }

  if (uniqueTypes.length > 0) {
    writeStoredSequences(seq);
  }

  return allocated;
}

/**
 * Normalizes a user-edited reference number so it always keeps its own type prefix
 * (QT-xxx, INV-xxx, DC-xxx) and updates that type's last-used counter if higher.
 */
export function normalizeManualReferenceNumber(
  type: DocumentType,
  rawInput: string,
  savedDocs: InvoiceDocument[] = []
): string {
  const prefix = TYPE_PREFIX[type];
  const cleaned = (rawInput || "")
    .trim()
    .replace(/^(?:QT|QUO|INV|DC|CH|SET)[-#/\s_]*/i, "")
    .trim();

  if (!cleaned) {
    return peekNextReferenceNumber(type, savedDocs);
  }

  const formatted = /^\d+$/.test(cleaned)
    ? `${prefix}-${cleaned.padStart(3, "0")}`
    : `${prefix}-${cleaned.toUpperCase()}`;

  const parsedVal = parseReferenceSequenceForType(formatted, type);
  if (parsedVal > 0) {
    const seq = getReferenceSequences(savedDocs);
    if (parsedVal > seq[type]) {
      writeStoredSequences({
        ...seq,
        [type]: parsedVal,
      });
    }
  }

  return formatted;
}

/**
 * Resets all reference number counters back to 0 so the next generated documents
 * start cleanly at QT-001, INV-001, and DC-001.
 */
export function resetAllSequences(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(SEQUENCE_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

