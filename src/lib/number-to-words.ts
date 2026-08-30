const ONES = [
  "",
  "One",
  "Two",
  "Three",
  "Four",
  "Five",
  "Six",
  "Seven",
  "Eight",
  "Nine",
  "Ten",
  "Eleven",
  "Twelve",
  "Thirteen",
  "Fourteen",
  "Fifteen",
  "Sixteen",
  "Seventeen",
  "Eighteen",
  "Nineteen",
];

const TENS = [
  "",
  "",
  "Twenty",
  "Thirty",
  "Forty",
  "Fifty",
  "Sixty",
  "Seventy",
  "Eighty",
  "Ninety",
];

function convertLessThanThousand(num: number): string {
  if (num === 0) return "";
  if (num < 20) return ONES[num];
  if (num < 100) {
    const tens = TENS[Math.floor(num / 10)];
    const rest = ONES[num % 10];
    return rest ? `${tens}-${rest}` : tens;
  }
  const hundreds = ONES[Math.floor(num / 100)] + " Hundred";
  const rest = num % 100;
  if (rest === 0) return hundreds;
  return `${hundreds} and ${convertLessThanThousand(rest)}`;
}

/**
 * Converts a number to words using the South Asian / Pakistani numbering system (Crores, Lakhs, Thousands)
 */
export function numberToWordsPKR(amount: number, currencyName: string = "Rupees"): string {
  if (isNaN(amount) || amount === 0) return `${currencyName} Zero Only`;

  const isNegative = amount < 0;
  const absAmount = Math.abs(amount);
  
  const wholePart = Math.floor(absAmount);
  const decimalPart = Math.round((absAmount - wholePart) * 100);

  if (wholePart === 0 && decimalPart === 0) {
    return `${currencyName} Zero Only`;
  }

  let words = "";

  // Crores (10^7)
  const crores = Math.floor(wholePart / 10000000);
  let remainder = wholePart % 10000000;

  if (crores > 0) {
    words += `${convertLessThanThousand(crores)} Crore `;
  }

  // Lakhs (10^5)
  const lakhs = Math.floor(remainder / 100000);
  remainder = remainder % 100000;

  if (lakhs > 0) {
    words += `${convertLessThanThousand(lakhs)} Lakh `;
  }

  // Thousands (10^3)
  const thousands = Math.floor(remainder / 1000);
  remainder = remainder % 1000;

  if (thousands > 0) {
    words += `${convertLessThanThousand(thousands)} Thousand `;
  }

  // Hundreds & rest
  if (remainder > 0) {
    words += convertLessThanThousand(remainder);
  }

  words = words.trim();
  let result = `${currencyName} ${words}`;

  if (decimalPart > 0) {
    result += ` and ${convertLessThanThousand(decimalPart)} Paisas`;
  }

  result += " Only";

  return isNegative ? `Minus ${result}` : result;
}

/**
 * International converter (Millions, Billions)
 */
export function numberToWordsInternational(amount: number, currencyName: string = "Dollars"): string {
  if (isNaN(amount) || amount === 0) return `${currencyName} Zero Only`;

  const isNegative = amount < 0;
  const absAmount = Math.abs(amount);
  
  const wholePart = Math.floor(absAmount);
  const decimalPart = Math.round((absAmount - wholePart) * 100);

  const units = ["", "Thousand", "Million", "Billion", "Trillion"];
  let words = "";
  let temp = wholePart;
  let unitIndex = 0;

  while (temp > 0) {
    const chunk = temp % 1000;
    if (chunk > 0) {
      const chunkWords = convertLessThanThousand(chunk);
      const unit = units[unitIndex];
      words = `${chunkWords} ${unit} ${words}`.trim();
    }
    temp = Math.floor(temp / 1000);
    unitIndex++;
  }

  words = words.trim() || "Zero";
  let result = `${currencyName} ${words}`;

  if (decimalPart > 0) {
    result += ` and ${convertLessThanThousand(decimalPart)} Cents`;
  }

  result += " Only";
  return isNegative ? `Minus ${result}` : result;
}

export function convertAmountToWords(amount: number, currencyCode: string = "PKR"): string {
  if (currencyCode === "PKR") {
    return numberToWordsPKR(amount, "Rupees");
  } else if (currencyCode === "USD") {
    return numberToWordsInternational(amount, "US Dollars");
  } else if (currencyCode === "EUR") {
    return numberToWordsInternational(amount, "Euros");
  } else if (currencyCode === "AED") {
    return numberToWordsInternational(amount, "UAE Dirhams");
  } else if (currencyCode === "SAR") {
    return numberToWordsInternational(amount, "Saudi Riyals");
  } else if (currencyCode === "GBP") {
    return numberToWordsInternational(amount, "Pounds");
  }
  return numberToWordsPKR(amount, currencyCode);
}
