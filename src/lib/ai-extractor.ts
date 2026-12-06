import { DEFAULT_CURRENCIES } from "./math-engine";

/**
 * Deterministic Conversational Smart Parser (runs identically on Server & Client)
 * Extracts or modifies Complete Set data (Quotation + Tax Invoice + DC Challan)
 */
export function fallbackConversationalExtraction(
  prompt: string,
  companyContext: any,
  currentDoc: any
) {
  const lower = (prompt || "").toLowerCase();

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
        name: "Millat Engineering Works",
        companyName: "Millat Engineering Works",
      }),
    },
    deliveryDetails: { ...(currentDoc?.deliveryDetails || {}) },
    items: currentDoc?.items ? currentDoc.items.map((it: any) => ({ ...it })) : [],
    taxes: currentDoc?.taxes
      ? currentDoc.taxes.map((t: any) => ({ ...t }))
      : [{ name: "Sales Tax (GST)", rate: 18 }],
    overallDiscountType: currentDoc?.overallDiscountType || "percent",
    overallDiscountValue: currentDoc?.overallDiscountValue || 0,
    shippingFee: currentDoc?.shippingFee || 0,
    notes: currentDoc?.notes ?? "Rates are based on standard specifications.",
    termsAndConditions: currentDoc?.termsAndConditions
      ? [...currentDoc.termsAndConditions]
      : ["Validity: 15 days from issuance date."],
  };

  function parseAmount(str: string): number {
    if (!str) return 0;
    const clean = str.toLowerCase().replace(/,/g, "").trim();
    if (clean.includes("lakh") || clean.includes("lac")) {
      return (parseFloat(clean.replace(/[^0-9.]/g, "")) || 0) * 100000;
    }
    if (clean.includes("thousand") || clean.includes("k")) {
      return (parseFloat(clean.replace(/[^0-9.]/g, "")) || 0) * 1000;
    }
    if (clean.includes("crore")) {
      return (parseFloat(clean.replace(/[^0-9.]/g, "")) || 0) * 10000000;
    }
    return parseFloat(clean.replace(/[^0-9.]/g, "")) || 0;
  }

  // --- 0. SERIAL NUMBER & DELIVERY DETAILS DETECTION ---
  const serialMatch = prompt.match(
    /serial\s*(?:number|no|#)?\s*(?:to|as|is|:)?\s*([A-Za-z0-9-]+)/i
  );
  if (serialMatch) {
    result.serialNumber = serialMatch[1].trim();
  }

  const vehicleMatch = prompt.match(
    /vehicle\s*(?:number|no|#)?\s*(?:to|as|is|:)?\s*([A-Za-z0-9-]+)(?:,|\.|\s+and|$)/i
  );
  if (vehicleMatch) {
    result.deliveryDetails.vehicleNo = vehicleMatch[1].trim();
  }

  const driverMatch = prompt.match(
    /driver\s*(?:name)?\s*(?:to|as|is|:)?\s*([A-Za-z\s]+?)(?:,|\.|\s+and|$)/i
  );
  if (driverMatch) {
    result.deliveryDetails.driverName = driverMatch[1].trim();
  }

  // --- 1. CURRENCY DETECTION ---
  if (lower.includes("dollar") || lower.includes("usd") || lower.includes("$")) {
    result.currency = DEFAULT_CURRENCIES.USD;
  } else if (lower.includes("rupee") || lower.includes("pkr")) {
    result.currency = DEFAULT_CURRENCIES.PKR;
  } else if (lower.includes("euro") || lower.includes("eur") || lower.includes("€")) {
    result.currency = DEFAULT_CURRENCIES.EUR;
  } else if (lower.includes("dirham") || lower.includes("aed")) {
    result.currency = DEFAULT_CURRENCIES.AED;
  } else if (lower.includes("riyal") || lower.includes("sar")) {
    result.currency = DEFAULT_CURRENCIES.SAR;
  } else if (lower.includes("pound") || lower.includes("gbp") || lower.includes("£")) {
    result.currency = DEFAULT_CURRENCIES.GBP;
  }

  // Tax & discount updates apply in BOTH creation and modification modes
  if (
    lower.includes("remove tax") ||
    lower.includes("no tax") ||
    lower.includes("delete tax") ||
    lower.includes("0% tax")
  ) {
    result.taxes = [];
  } else {
    const taxMatch = prompt.match(
      /(\d+(?:\.\d+)?)\s*%\s*(?:sales\s*)?(?:tax|gst)|(?:tax|gst)\s*(?:to|as|rate)?\s*(\d+(?:\.\d+)?)\s*%/i
    );
    if (taxMatch) {
      result.taxes = [
        { name: "Sales Tax (GST)", rate: parseFloat(taxMatch[1] || taxMatch[2]) },
      ];
    }
  }

  if (
    lower.includes("remove discount") ||
    lower.includes("no discount") ||
    lower.includes("0% discount")
  ) {
    result.overallDiscountValue = 0;
  } else {
    const discMatch = prompt.match(
      /(\d+(?:\.\d+)?)\s*%\s*discount|discount\s*(?:to|as|rate)?\s*(\d+(?:\.\d+)?)\s*%/i
    );
    if (discMatch) {
      result.overallDiscountType = "percent";
      result.overallDiscountValue = parseFloat(discMatch[1] || discMatch[2]);
    }
  }

  const isCreationIntent =
    /(?:make|create|generate|prepare)\s+(?:a\s+)?(?:complete\s+set|set|quotation|quote|invoice|bill|dc|delivery\s+challan|challan)/i.test(
      prompt
    );

  const isModification =
    !isCreationIntent &&
    (lower.includes("change") ||
      lower.includes("update") ||
      lower.includes("remove") ||
      lower.includes("delete") ||
      lower.includes("set ") ||
      lower.includes("modify") ||
      lower.includes("replace") ||
      lower.startsWith("add "));

  if (isModification && currentDoc) {
    const compNameMatch = prompt.match(
      /(?:change|update|set)\s+(?:the\s+)?company\s*(?:name)?\s*(?:from\s+[A-Za-z0-9\s&]+\s+)?(?:to|as|is)\s+([A-Za-z0-9\s&]+?)(?:\.|$|,|\s+and|\s+remove|\s+change)/i
    );
    if (
      compNameMatch &&
      !compNameMatch[1].toLowerCase().includes("address") &&
      !compNameMatch[1].toLowerCase().includes("plot")
    ) {
      result.company.name = compNameMatch[1].trim();
    }

    const plotChange = prompt.match(
      /(?:plot|street|office|house|unit)\s*(?:number|no|#)?\s*(?:from\s+\w+\s+)?(?:to\s+|is\s+)?(\d+[A-Za-z0-9\s,-]*)/i
    );
    if (plotChange) {
      const newPlot = plotChange[1].trim();
      if (result.company.address) {
        result.company.address = result.company.address.replace(
          /plot\s*\d+/i,
          `Plot ${newPlot}`
        );
      } else {
        result.company.address = `Plot ${newPlot}, Industrial Area, Lahore`;
      }
      if (
        result.client.address &&
        (lower.includes("client") || lower.includes("buyer"))
      ) {
        result.client.address = result.client.address.replace(
          /plot\s*\d+/i,
          `Plot ${newPlot}`
        );
      }
    }

    const addressMatch = prompt.match(
      /(?:change|update|set)\s+(?:company\s+|client\s+)?address\s+(?:to|as)\s+([A-Za-z0-9\s,-]+?)(?:\.|$|,|\s+and)/i
    );
    if (addressMatch) {
      if (lower.includes("client") || lower.includes("buyer")) {
        result.client.address = addressMatch[1].trim();
      } else {
        result.company.address = addressMatch[1].trim();
      }
    }

    const priceChange = prompt.match(
      /(?:amount|price|rate|cost|total)\s*(?:of\s+first\s+item\s+|from\s+[\w\s,.]+?\s+)?(?:to|is|as)\s*(?:rs\.?|₨|\$|pkr)?\s*([0-9,.]+(?:\s*k|\s*thousand|\s*lakh|\s*lac)?)/i
    );
    if (priceChange) {
      const newPrice = parseAmount(priceChange[1]);
      if (newPrice > 0 && result.items.length > 0) {
        result.items[0] = {
          ...result.items[0],
          unitPrice: newPrice,
          total: (result.items[0].quantity || 1) * newPrice,
        };
      }
    }

    const clientNameMatch = prompt.match(
      /(?:change|update|set)\s+(?:client|buyer|customer)\s*(?:name|company)?\s*(?:to|as)\s+([A-Za-z0-9\s&]+?)(?:\.|$|,|\s+and)/i
    );
    if (clientNameMatch) {
      result.client.name = clientNameMatch[1].trim();
      result.client.companyName = clientNameMatch[1].trim();
    }

    const dateMatch = prompt.match(
      /(?:change|update|set)\s+(?:issue\s+)?date\s+(?:to|as)\s+([0-9]{4}-[0-9]{2}-[0-9]{2}|[0-9]{1,2}-[0-9]{1,2}-[0-9]{4}|today|tomorrow)/i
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
    }

    const validityMatch = prompt.match(
      /valid(?:ity)?\s*(?:to|as|for)?\s*(\d+)\s*days/i
    );
    if (validityMatch) {
      result.validUntil = new Date(
        Date.now() + parseInt(validityMatch[1], 10) * 24 * 60 * 60 * 1000
      )
        .toISOString()
        .split("T")[0];
    }

    const itemAddMatch = prompt.match(
      /add\s+(\d+(?:\.\d+)?)\s*(pcs|units?|meters?|kg|hours?|sets?|bags?|nos?|sqft)?\s*(?:of\s+)?([A-Za-z0-9\s\-_"'/().]+?)\s*(?:at|@|for|rate|price|cost)\s*(?:rs\.?|₨|\$|pkr)?\s*([0-9,.]+(?:\s*k|\s*thousand|\s*lakh|\s*lac)?)/i
    );
    if (itemAddMatch) {
      const qty = parseFloat(itemAddMatch[1]) || 1;
      const unit = itemAddMatch[2] || "pcs";
      const desc = itemAddMatch[3].trim();
      const price = parseAmount(itemAddMatch[4]);
      if (desc && price > 0) {
        result.items.push({
          id: `item_${Date.now()}`,
          serialNo: result.items.length + 1,
          itemCode: `SN-${(result.items.length + 1).toString().padStart(3, "0")}`,
          description: desc,
          specification: "",
          quantity: qty,
          unit: unit.replace(/s$/, ""),
          unitPrice: price,
          discountPercent: 0,
          total: qty * price,
          remarks: "Delivered in Good Order",
        });
      }
    }

    return result;
  }

  // --- BRAND NEW COMPLETE SET (QUOTATION + INVOICE + DC) CREATION MODE ---
  if (lower.includes("challan") || /\bdc\b/.test(lower)) {
    result.type = "dc";
  } else if (lower.includes("invoice") || lower.includes("bill")) {
    result.type = "invoice";
  } else {
    result.type = "quotation";
  }

  const clientMatch = prompt.match(
    /(?:for|to|client|customer)\s+([A-Za-z0-9\s&]+?)(?::|,|\.|\s+with|\s+having|\s+add|\s+valid|\s+date|\s+\d|$)/i
  );
  if (clientMatch && clientMatch[1].trim().length > 2) {
    result.client.name = clientMatch[1].trim();
    result.client.companyName = clientMatch[1].trim();
  }

  const newItems: any[] = [];
  const itemRegex =
    /(?:add\s+)?(\d+(?:\.\d+)?)\s*(pcs|units?|meters?|kg|hours?|sets?|bags?|nos?|sqft)?\s*(?:of\s+)?([A-Za-z0-9\s\-_"'/().]+?)\s*(?:at|@|for|rate|price|cost)\s*(?:rs\.?|₨|\$|pkr)?\s*([0-9,.]+(?:\s*k|\s*thousand|\s*lakh|\s*lac)?)/gi;

  let match;
  let index = 1;
  while ((match = itemRegex.exec(prompt)) !== null) {
    const qty = parseFloat(match[1]) || 1;
    const unit = match[2] || "pcs";
    const desc = match[3].trim();
    const price = parseAmount(match[4]);

    if (desc.length > 1 && price > 0) {
      newItems.push({
        id: `item_${index}_${Date.now()}`,
        serialNo: index,
        itemCode: `SN-${index.toString().padStart(3, "0")}`,
        description: desc,
        specification: "",
        quantity: qty,
        unit: unit === "pcs" ? "pcs" : unit.replace(/s$/, ""),
        unitPrice: price,
        discountPercent: 0,
        total: qty * price,
        remarks: "Delivered in Good Order",
      });
      index++;
    }
  }

  if (newItems.length > 0) {
    result.items = newItems;
  }

  return result;
}
