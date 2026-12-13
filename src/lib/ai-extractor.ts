import { DEFAULT_CURRENCIES } from "./math-engine";

const WORD_NUMBERS: Record<string, number> = {
  // English
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  dozen: 12,
  // Roman Urdu
  ek: 1,
  aik: 1,
  do: 2,
  teen: 3,
  char: 4,
  chaar: 4,
  panch: 5,
  paanch: 5,
  chay: 6,
  cheh: 6,
  saat: 7,
  aath: 8,
  nau: 9,
  das: 10,
  gyarah: 11,
  barah: 12,
  pandrah: 15,
  bees: 20,
  pachas: 50,
  darjan: 12,
};

const URDU_WORD_NUMBERS: [RegExp, string][] = [
  [/ایک/g, "1"],
  [/دو/g, "2"],
  [/تین/g, "3"],
  [/چار/g, "4"],
  [/پانچ/g, "5"],
  [/چھ/g, "6"],
  [/سات/g, "7"],
  [/آٹھ/g, "8"],
  [/نو/g, "9"],
  [/دس/g, "10"],
  [/گیارہ/g, "11"],
  [/بارہ/g, "12"],
  [/پندرہ/g, "15"],
  [/بیس/g, "20"],
  [/تیس/g, "30"],
  [/چالیس/g, "40"],
  [/پچاس/g, "50"],
  [/درجن/g, "12"],
];

function normalizeUrduAndRomanInput(input: string): string {
  let text = input || "";

  // 1. Convert Urdu/Persian (۰-۹) and Arabic-Indic (٠-٩) digits to ASCII 0-9
  text = text
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/،/g, ",")
    .replace(/؛/g, ";")
    .replace(/۔/g, ".");

  // 2. Normalize Urdu scale words & symbols
  text = text
    .replace(/فیصد/g, "%")
    .replace(/ہزار/g, " thousand ")
    .replace(/\bhazaa?r\b/gi, " thousand ")
    .replace(/لاکھ/g, " lakh ")
    .replace(/کروڑ/g, " crore ");

  const replaceUrduWord = (src: string, pattern: string, replacement: string) =>
    src.replace(
      new RegExp(`(^|[\\s,;:+-])(?:${pattern})(?=[\\s,;:+-]|$)`, "g"),
      `$1${replacement}`
    );

  // 3. Normalize Urdu / Roman Urdu business keywords (standalone words only so ٹیکس never splits ٹیکسٹائل!)
  text = text
    .replace(/جی\s*ایس\s*ٹی/g, " gst ")
    .replace(/سیلز\s*ٹیکس/g, " sales tax ")
    .replace(/بغیر\s*ٹیکس|ٹیکس\s*ختم|ٹیکس\s*نہیں/g, " no tax ");

  text = replaceUrduWord(text, "ٹیکس", " tax ");
  text = replaceUrduWord(text, "ڈسکاؤنٹ|رعایت", " discount ");
  text = replaceUrduWord(text, "اٹینشن|توجہ|بنام", " att: ");
  text = replaceUrduWord(text, "کسٹمر|کلائنٹ|پارٹی", " customer ");
  text = replaceUrduWord(text, "کمپنی", " company ");
  text = replaceUrduWord(text, "روپے|روپیہ", " rs ");
  text = text.replace(/فی\s*(?:عدد|پیس|نگ)/g, " each ");
  text = replaceUrduWord(text, "ریٹ|قیمت", " rate ");
  text = replaceUrduWord(text, "آج", " today ");
  text = replaceUrduWord(text, "کل", " tomorrow ");
  text = replaceUrduWord(text, "اور", " and ");
  text = text
    .replace(/\baur\b/gi, " and ")
    // Urdu / Roman Urdu "for <customer>" patterns: "<name> کے لیے" or "<name> ke liye"
    .replace(/([^\n,;:]+?)\s*(?:کے\s*لیے|کیلئے|ke\s+liye|k\s+liye)\s*/gi, "for $1, ");

  // 4. Normalize Urdu number words (only when standalone or surrounded by spaces/punctuation)
  for (const [re, digit] of URDU_WORD_NUMBERS) {
    text = text.replace(
      new RegExp(`(^|[\\s,;:+-])(${re.source})(?=[\\s,;:+-]|$)`, "g"),
      `$1${digit}`
    );
  }

  // 5. Normalize English & Roman Urdu spoken number words
  text = text.replace(
    /\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|dozen|ek|aik|do|teen|char|chaar|panch|paanch|chay|cheh|saat|aath|nau|das|gyarah|barah|pandrah|bees|pachas|darjan)\b/gi,
    (m) => {
      const val = WORD_NUMBERS[m.toLowerCase()];
      return val !== undefined ? String(val) : m;
    }
  );

  // 6. Normalize common Urdu units to English abbreviations
  text = text
    .replace(/(?:^|\s)(?:عدد|پیس|نگ)(?=\s|$)/g, " pcs ")
    .replace(/(?:^|\s)کلو(?=\s|$)/g, " kg ")
    .replace(/(?:^|\s)میٹر(?=\s|$)/g, " m ")
    .replace(/(?:^|\s)سیٹ(?=\s|$)/g, " sets ")
    .replace(/(?:^|\s)(?:ڈبے|ڈبہ|باکس)(?=\s|$)/g, " boxes ")
    .replace(/(?:^|\s)(?:بوری|بوریاں)(?=\s|$)/g, " bags ");

  return text.replace(/\s+/g, " ").trim();
}

function parseAmount(str: string): number {
  if (!str) return 0;
  const clean = str.toLowerCase().replace(/,/g, "").trim();
  if (clean.includes("crore")) {
    return (parseFloat(clean.replace(/[^0-9.]/g, "")) || 0) * 10000000;
  }
  if (clean.includes("lakh") || clean.includes("lac")) {
    return (parseFloat(clean.replace(/[^0-9.]/g, "")) || 0) * 100000;
  }
  if (clean.includes("thousand") || /\dk\b/i.test(clean) || clean.endsWith("k")) {
    return (parseFloat(clean.replace(/[^0-9.]/g, "")) || 0) * 1000;
  }
  return parseFloat(clean.replace(/[^0-9.]/g, "")) || 0;
}

const UNIT_PATTERN =
  "pcs|pieces?|units?|nos?|meters?|mtrs?|m|kg|kgs?|grams?|hours?|hrs?|sets?|bags?|boxes?|rolls?|feet|ft|sqft|liters?|ltrs?|pairs?|packs?|cartons?";

// Supports both Latin and Urdu/Arabic Unicode characters for descriptions & names
const TEXT_CHAR = "[A-Za-z\\u0600-\\u06FF]";
const TEXT_BODY = "[A-Za-z0-9\\u0600-\\u06FF\\s\\-_\"/'().&]";

interface ParsedItemCandidate {
  description: string;
  quantity: number;
  unit: string;
  unitPrice: number;
}

function parseItemFromSegment(rawSegment: string): ParsedItemCandidate | null {
  const seg = rawSegment
    .replace(/^(?:and|plus|with|add|also)\s+/i, "")
    .replace(/\b(?:each|per\s+unit|per\s+piece|per\s+pcs|only|rupees?|pkr|rs\.?)\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!seg || seg.length < 2) return null;

  if (
    /^(?:att(?:n|ention)?|to|for|customer|client|buyer|company|designation|date|valid|tax|gst|discount|note|vehicle|driver|serial)\b/i.test(
      seg
    )
  ) {
    return null;
  }

  const priceToken =
    "(?:rs\\.?|₨|\\$|pkr)?\\s*([0-9][0-9,]*(?:\\.[0-9]+)?(?:\\s*(?:k|thousand|lakh|lac|crore))?)";

  // Pattern 1: "<qty> [unit] [of] <desc> (at|@|for|rate|price|cost|=|-) <price>"
  const p1 = seg.match(
    new RegExp(
      `^(\\d+(?:\\.\\d+)?)\\s*(?:x\\s*)?(?:(${UNIT_PATTERN})\\b)?\\s*(?:of\\s+)?(.+?)\\s*(?:at|@|for|rate|price|cost|=|-)\\s*${priceToken}$`,
      "i"
    )
  );
  if (p1) {
    const qty = parseFloat(p1[1]) || 1;
    const unit = (p1[2] || "pcs").toLowerCase();
    const desc = p1[3].trim();
    const price = parseAmount(p1[4]);
    if (desc.length > 1 && price > 0) {
      return { description: desc, quantity: qty, unit, unitPrice: price };
    }
  }

  // Pattern 2: "<qty> [unit] <desc> <price>" (e.g. "2 Motors 18500", "2 موٹر 18500")
  const p2 = seg.match(
    new RegExp(
      `^(\\d+(?:\\.\\d+)?)\\s*(?:x\\s*)?(?:(${UNIT_PATTERN})\\b)?\\s*(?:of\\s+)?(${TEXT_CHAR}${TEXT_BODY}+?)\\s+${priceToken}$`,
      "i"
    )
  );
  if (p2) {
    const qty = parseFloat(p2[1]) || 1;
    const unit = (p2[2] || "pcs").toLowerCase();
    const desc = p2[3].trim();
    const price = parseAmount(p2[4]);
    if (desc.length > 1 && price > 0) {
      return { description: desc, quantity: qty, unit, unitPrice: price };
    }
  }

  // Pattern 3: "<desc> <qty> [unit] (at|@|rate|=)? <price>"
  const p3 = seg.match(
    new RegExp(
      `^(${TEXT_CHAR}${TEXT_BODY}+?)\\s+(?:x\\s*)?(\\d+(?:\\.\\d+)?)\\s*(?:(${UNIT_PATTERN})\\b)?\\s*(?:at|@|for|rate|price|=|-)?\\s*${priceToken}$`,
      "i"
    )
  );
  if (p3) {
    const desc = p3[1].trim();
    const qty = parseFloat(p3[2]) || 1;
    const unit = (p3[3] || "pcs").toLowerCase();
    const price = parseAmount(p3[4]);
    if (desc.length > 1 && price > 0) {
      return { description: desc, quantity: qty, unit, unitPrice: price };
    }
  }

  // Pattern 4: "<desc> (at|@|rate|=|-)? <price>" (qty defaults to 1)
  const p4 = seg.match(
    new RegExp(
      `^(${TEXT_CHAR}${TEXT_BODY}+?)\\s*(?:at|@|for|rate|price|cost|=|-|\\s)\\s*${priceToken}$`,
      "i"
    )
  );
  if (p4) {
    const desc = p4[1].trim();
    const price = parseAmount(p4[2]);
    if (desc.length > 1 && price > 0) {
      return { description: desc, quantity: 1, unit: "pcs", unitPrice: price };
    }
  }

  return null;
}

/**
 * Deterministic Conversational Smart Parser (runs identically on Server & Client)
 * Handles English, Urdu (اردو), and Roman Urdu voice dictation & typing.
 */
export function fallbackConversationalExtraction(
  rawPrompt: string,
  companyContext: any,
  currentDoc: any
) {
  const prompt = normalizeUrduAndRomanInput(rawPrompt || "");
  const lower = prompt.toLowerCase();

  const defaultSerial = `${new Date().getFullYear()}-0001`;
  const activeSerial = currentDoc?.serialNumber || defaultSerial;

  const result: any = {
    type: currentDoc?.type || "quotation",
    serialNumber: activeSerial,
    docNumber: currentDoc?.docNumber || `QT-${activeSerial}`,
    referenceNo: currentDoc?.referenceNo ?? "",
    issueDate: currentDoc?.issueDate || new Date().toISOString().split("T")[0],
    validUntil:
      currentDoc?.validUntil ||
      new Date(Date.now() + 15 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
    currency: currentDoc?.currency || DEFAULT_CURRENCIES.PKR,
    company: { ...(currentDoc?.company || companyContext || {}) },
    client: {
      ...(currentDoc?.client || {
        name: "",
        companyName: "",
      }),
    },
    deliveryDetails: { ...(currentDoc?.deliveryDetails || {}) },
    items: currentDoc?.items ? currentDoc.items.map((it: any) => ({ ...it })) : [],
    taxes: currentDoc?.taxes ? currentDoc.taxes.map((t: any) => ({ ...t })) : [],
    overallDiscountType: currentDoc?.overallDiscountType || "percent",
    overallDiscountValue: currentDoc?.overallDiscountValue || 0,
    shippingFee: currentDoc?.shippingFee || 0,
    notes: currentDoc?.notes ?? "",
    termsAndConditions: currentDoc?.termsAndConditions
      ? [...currentDoc.termsAndConditions]
      : [],
    _matched: false,
    _changes: [] as string[],
  };

  // --- 1. CURRENCY DETECTION ---
  if (lower.includes("dollar") || lower.includes("usd") || lower.includes("$")) {
    result.currency = DEFAULT_CURRENCIES.USD;
    result._matched = true;
    result._changes.push("currency USD");
  } else if (lower.includes("euro") || lower.includes("eur") || lower.includes("€")) {
    result.currency = DEFAULT_CURRENCIES.EUR;
    result._matched = true;
    result._changes.push("currency EUR");
  } else if (lower.includes("dirham") || lower.includes("aed")) {
    result.currency = DEFAULT_CURRENCIES.AED;
    result._matched = true;
    result._changes.push("currency AED");
  } else if (lower.includes("riyal") || lower.includes("sar")) {
    result.currency = DEFAULT_CURRENCIES.SAR;
    result._matched = true;
    result._changes.push("currency SAR");
  } else if (lower.includes("pound") || lower.includes("gbp") || lower.includes("£")) {
    result.currency = DEFAULT_CURRENCIES.GBP;
    result._matched = true;
    result._changes.push("currency GBP");
  } else if (lower.includes("rupee") || lower.includes("pkr")) {
    result.currency = DEFAULT_CURRENCIES.PKR;
  }

  // --- 2. TAX & DISCOUNT ---
  if (
    lower.includes("remove tax") ||
    lower.includes("no tax") ||
    lower.includes("delete tax") ||
    lower.includes("0% tax")
  ) {
    result.taxes = [];
    result._matched = true;
    result._changes.push("removed tax");
  } else {
    const taxMatch = prompt.match(
      /(\d+(?:\.\d+)?)\s*%\s*(?:sales\s*)?(?:tax|gst)|(?:tax|gst)\s*(?:to|as|rate|is|:)?\s*(\d+(?:\.\d+)?)\s*%/i
    );
    if (taxMatch) {
      const rate = parseFloat(taxMatch[1] || taxMatch[2]);
      result.taxes = [{ id: `tax_${Date.now()}`, name: "Sales Tax", rate, amount: 0 }];
      result._matched = true;
      result._changes.push(`${rate}% tax`);
    }
  }

  if (
    lower.includes("remove discount") ||
    lower.includes("no discount") ||
    lower.includes("0% discount")
  ) {
    result.overallDiscountValue = 0;
    result._matched = true;
    result._changes.push("removed discount");
  } else {
    const discMatch = prompt.match(
      /(\d+(?:\.\d+)?)\s*%\s*discount|discount\s*(?:to|as|rate|is|:)?\s*(\d+(?:\.\d+)?)\s*%/i
    );
    if (discMatch) {
      const disc = parseFloat(discMatch[1] || discMatch[2]);
      result.overallDiscountType = "percent";
      result.overallDiscountValue = disc;
      result._matched = true;
      result._changes.push(`${disc}% discount`);
    }
  }

  // --- 3. ATTENTION (ATT:) & DESIGNATION ---
  const attMatch = prompt.match(
    new RegExp(
      `\\b(?:att(?:n|ention)?|contact(?:\\s+person)?)\\s*(?::|is|to)?\\s*((?:mr\\.?|mrs\\.?|ms\\.?|engr\\.?|dr\\.?)?\\s*${TEXT_CHAR}[A-Za-z\\u0600-\\u06FF.\\s]{1,35}?)(?=,|;|\\.|\\n|\\b(?:designation|manager|engineer|director|\\d)\\b|$)`,
      "i"
    )
  );
  if (attMatch && attMatch[1].trim().length > 1) {
    result.client.contactPerson = attMatch[1].trim();
    result._matched = true;
    result._changes.push(`ATT: ${result.client.contactPerson}`);
  }

  const desigMatch = prompt.match(
    new RegExp(
      `\\b(?:designation|title)\\s*(?::|is|to)?\\s*(${TEXT_CHAR}[A-Za-z\\u0600-\\u06FF\\s/&]{1,35}?)(?=,|;|\\.|\\n|\\d|$)`,
      "i"
    )
  );
  if (desigMatch && desigMatch[1].trim().length > 1) {
    result.client.designation = desigMatch[1].trim();
    result._matched = true;
    result._changes.push(`designation ${result.client.designation}`);
  }

  // --- 4. CUSTOMER / COMPANY NAME EXTRACTION ---
  let workingPromptForItems = prompt;

  workingPromptForItems = workingPromptForItems
    .replace(
      new RegExp(
        `\\b(?:att(?:n|ention)?|contact(?:\\s+person)?)\\s*(?::|is|to)?\\s*(?:mr\\.?|mrs\\.?|ms\\.?|engr\\.?|dr\\.?)?\\s*${TEXT_CHAR}[A-Za-z\\u0600-\\u06FF.\\s]{1,35}?(?=,|;|\\.|\\n|\\b(?:designation|\\d)\\b|$)`,
        "gi"
      ),
      " "
    )
    .replace(
      new RegExp(
        `\\b(?:designation|title)\\s*(?::|is|to)?\\s*${TEXT_CHAR}[A-Za-z\\u0600-\\u06FF\\s/&]{1,35}?(?=,|;|\\.|\\n|\\d|$)`,
        "gi"
      ),
      " "
    )
    .replace(/(\d+(?:\.\d+)?)\s*%\s*(?:sales\s*)?(?:tax|gst|discount)/gi, " ")
    .replace(/(?:tax|gst|discount)\s*(?:to|as|rate|is|:)?\s*(\d+(?:\.\d+)?)\s*%/gi, " ");

  let extractedClientName = "";

  // Case A: Explicit prefix "Hanif Textile: 2 Motors 18500..." or "حنیف ٹیکسٹائل: 2 موٹر 18500"
  const colonPrefix = prompt.match(
    new RegExp(
      `^(?:(?:make|create|prepare|generate)\\s+(?:a\\s+)?(?:quotation|quote|invoice|bill|challan|dc|set)\\s+(?:for|to)\\s+)?(${TEXT_CHAR}[A-Za-z0-9\\u0600-\\u06FF\\s&.'()-]{1,45}?)\\s*:\\s*(.+)$`,
      "i"
    )
  );
  if (
    colonPrefix &&
    !/^(?:att|attn|attention|date|note|tax|discount|items?)$/i.test(
      colonPrefix[1].trim()
    )
  ) {
    extractedClientName = colonPrefix[1].trim();
    workingPromptForItems = colonPrefix[2].trim();
  }

  // Case B: "for Hanif Textile ..." / "customer ..." / "حنیف ٹیکسٹائل کے لیے ..." (normalized to "for ...")
  if (!extractedClientName) {
    const forMatch = prompt.match(
      new RegExp(
        `(?:(?:change|update|set)\\s+)?(?:for|to|client|customer|buyer|company)\\s+(?:name\\s+)?(?:to\\s+|is\\s+|:\\s*)?(${TEXT_CHAR}[A-Za-z0-9\\u0600-\\u06FF\\s&.'-]{1,45}?)(?::|,|;|\\.|\\n|\\s+(?:att|attn|attention|with|having|add|and\\s+\\d|\\d)|$)`,
        "i"
      )
    );
    if (forMatch && forMatch[1].trim().length > 1) {
      const candidate = forMatch[1].trim();
      if (
        !/^(?:me|us|this|that|document|quotation|invoice|challan|dc|set|today|tomorrow)$/i.test(
          candidate
        )
      ) {
        extractedClientName = candidate;
        workingPromptForItems = workingPromptForItems.replace(forMatch[0], " ");
      }
    }
  }

  // Case C: First comma/newline segment has no numbers -> e.g. "حنیف ٹیکسٹائل, 2 موٹر 18500"
  if (!extractedClientName) {
    const firstChunk = prompt.split(/[,;\n]/)[0]?.trim() || "";
    const hasRest = prompt.split(/[,;\n]/).length > 1;
    if (
      hasRest &&
      firstChunk.length >= 2 &&
      firstChunk.length <= 48 &&
      !/\d/.test(firstChunk) &&
      !/^(?:add|change|update|remove|delete|set|make|create|no\s+tax|no\s+discount)/i.test(
        firstChunk
      )
    ) {
      extractedClientName = firstChunk
        .replace(/^(?:for|to|customer|client)\s+/i, "")
        .trim();
      workingPromptForItems = prompt.slice(
        prompt.indexOf(firstChunk) + firstChunk.length + 1
      );
    }
  }

  if (extractedClientName) {
    result.client.name = extractedClientName;
    result.client.companyName = extractedClientName;
    result._matched = true;
    result._changes.push(`customer "${extractedClientName}"`);
  }

  // --- 5. DATE UPDATES ---
  const dateMatch = prompt.match(
    /(?:change|update|set)?\s*(?:issue\s+)?date\s*(?:to|as|is|:)?\s*([0-9]{4}-[0-9]{2}-[0-9]{2}|today|tomorrow)/i
  );
  if (dateMatch) {
    if (dateMatch[1].toLowerCase() === "today") {
      result.issueDate = new Date().toISOString().split("T")[0];
    } else if (dateMatch[1].toLowerCase() === "tomorrow") {
      result.issueDate = new Date(Date.now() + 24 * 60 * 60 * 1000)
        .toISOString()
        .split("T")[0];
    } else {
      result.issueDate = dateMatch[1];
    }
    result._matched = true;
    result._changes.push(`date ${result.issueDate}`);
  }

  // --- 6. ITEM EXTRACTION ---
  const isAppendMode = /^\s*add\s+/i.test(prompt) && !extractedClientName;

  const segments = workingPromptForItems
    .replace(
      new RegExp(`\\s+(?:and|&|\\+)\\s+(?=\\d|${TEXT_CHAR}+\\s+\\d)`, "gi"),
      " | "
    )
    .split(/[,;\n|]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const parsedItems: ParsedItemCandidate[] = [];
  for (const seg of segments) {
    const parsed = parseItemFromSegment(seg);
    if (parsed) {
      parsedItems.push(parsed);
    }
  }

  if (parsedItems.length === 0) {
    const priceChange = prompt.match(
      /(?:amount|price|rate|cost)\s*(?:to|is|as|:)?\s*(?:rs\.?|₨|\$|pkr)?\s*([0-9,.]+(?:\s*(?:k|thousand|lakh|lac))?)/i
    );
    if (priceChange && result.items.length > 0) {
      const newPrice = parseAmount(priceChange[1]);
      if (newPrice > 0) {
        result.items[0] = {
          ...result.items[0],
          unitPrice: newPrice,
          total: (result.items[0].quantity || 1) * newPrice,
        };
        result._matched = true;
        result._changes.push(`rate ${newPrice}`);
      }
    }
  } else {
    const formattedNewItems = parsedItems.map((it, idx) => ({
      id: `item_${idx + 1}_${Date.now()}`,
      serialNo: idx + 1,
      itemCode: "",
      description: it.description,
      specification: "",
      quantity: it.quantity,
      unit: it.unit === "pcs" ? "pcs" : it.unit.replace(/s$/, ""),
      unitPrice: it.unitPrice,
      discountPercent: 0,
      total: it.quantity * it.unitPrice,
      remarks: "",
    }));

    if (isAppendMode && result.items.length > 0) {
      const existingNonEmpty = result.items.filter(
        (x: any) => x.description?.trim() || Number(x.unitPrice) > 0
      );
      result.items = [...existingNonEmpty, ...formattedNewItems].map((x, i) => ({
        ...x,
        serialNo: i + 1,
      }));
    } else {
      result.items = formattedNewItems;
    }

    result._matched = true;
    result._changes.push(
      `${formattedNewItems.length} ${
        formattedNewItems.length === 1 ? "item" : "items"
      }`
    );
  }

  result._summary =
    result._changes.length > 0 ? `Filled ${result._changes.join(", ")}` : "";

  return result;
}
