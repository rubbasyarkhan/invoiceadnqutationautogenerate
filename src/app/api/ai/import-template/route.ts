import { NextRequest, NextResponse } from "next/server";
import { TemplateTheme } from "@/types/template";
import { CompanyProfile } from "@/types/company";

export async function POST(req: NextRequest) {
  try {
    const { rawText, htmlContent, fileName } = await req.json();

    if (!rawText || typeof rawText !== "string") {
      return NextResponse.json(
        { error: "Document content is required" },
        { status: 400 }
      );
    }

    const apiKey =
      process.env.GEMINI_API_KEY ||
      process.env.GOOGLE_API_KEY ||
      process.env.NEXT_PUBLIC_GEMINI_API_KEY;

    let extractedData: {
      template: Partial<TemplateTheme>;
      company: Partial<CompanyProfile>;
    };

    if (!apiKey) {
      // Fallback heuristic parser for local testing
      extractedData = fallbackDocumentAnalyzer(rawText, fileName);
    } else {
      const { GoogleGenAI } = await import("@google/genai");
      const ai = new GoogleGenAI({ apiKey });

      const prompt = `
Analyze the following text extracted from a business quotation or invoice Word document (.docx):
"""
${rawText.substring(0, 5000)}
"""

Extract and determine:
1. Company Information: Name, address, phone/WhatsApp, email, NTN number (if present), bank account details (if present).
2. Document Layout & Structure:
   - What columns are present in their table? (e.g. S.No, Item Code, Description, Specifications/Model, Quantity, Unit, Rate/Unit Price, Discount, Tax, Amount).
   - What default Terms & Conditions or Payment terms are written?
   - What default notes or remarks are written?
3. Recommended visual theme (primary color accent, layout style: engineering-corporate, modern-minimal, classic-bordered, or compact-table).
`;

      const responseSchema = {
        type: "object",
        properties: {
          company: {
            type: "object",
            properties: {
              name: { type: "string" },
              tagline: { type: "string" },
              email: { type: "string" },
              phone: { type: "string" },
              whatsapp: { type: "string" },
              address: { type: "string" },
              city: { type: "string" },
              ntnNumber: { type: "string" },
              strnNumber: { type: "string" },
              signatoryTitle: { type: "string" },
              defaultNotes: { type: "string" },
              defaultTerms: {
                type: "array",
                items: { type: "string" },
              },
            },
            required: ["name"],
          },
          template: {
            type: "object",
            properties: {
              name: { type: "string" },
              layout: {
                type: "string",
                enum: [
                  "engineering-corporate",
                  "modern-minimal",
                  "classic-bordered",
                  "compact-table",
                  "custom-imported",
                ],
              },
              primaryColor: { type: "string" },
              showItemCode: { type: "boolean" },
              showSpecifications: { type: "boolean" },
              showUnit: { type: "boolean" },
              showLineDiscount: { type: "boolean" },
              showLineTax: { type: "boolean" },
              showBankDetails: { type: "boolean" },
              showSignatureStamp: { type: "boolean" },
              showTerms: { type: "boolean" },
              detectedColumns: {
                type: "array",
                items: { type: "string" },
              },
            },
            required: ["name", "layout", "primaryColor"],
          },
        },
        required: ["company", "template"],
      };

      const result = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        config: {
          responseMimeType: "application/json",
          responseSchema: responseSchema as any,
          temperature: 0.1,
        },
      });

      extractedData = JSON.parse(result.text || "{}");
    }

    const templateId = `custom_tpl_${Date.now()}`;
    const companyId = `comp_${Date.now()}`;

    const finalCompany: CompanyProfile = {
      id: companyId,
      name: extractedData.company?.name || "Imported Company",
      tagline: extractedData.company?.tagline || "",
      email: extractedData.company?.email || "",
      phone: extractedData.company?.phone || "",
      whatsapp: extractedData.company?.whatsapp || extractedData.company?.phone || "",
      address: extractedData.company?.address || "",
      city: extractedData.company?.city || "Pakistan",
      ntnNumber: extractedData.company?.ntnNumber || "",
      strnNumber: extractedData.company?.strnNumber || "",
      signatoryTitle: extractedData.company?.signatoryTitle || "Authorized Signatory",
      defaultNotes: extractedData.company?.defaultNotes || "Thank you for considering our proposal.",
      defaultTerms: extractedData.company?.defaultTerms || [
        "Validity: 15 days from issuance date.",
        "Payment: 50% advance along with Purchase Order, 50% upon delivery.",
      ],
      defaultCurrency: "PKR",
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    const finalTemplate: TemplateTheme = {
      id: templateId,
      name: extractedData.template?.name || `${finalCompany.name} Custom Template`,
      description: `Imported from ${fileName || "Word document"} — generates aligned Quotation, Invoice & DC Challan.`,
      companyId: finalCompany.id,
      isCustomImported: true,
      layout:
        extractedData.template?.layout &&
        extractedData.template.layout !== "custom-imported"
          ? (extractedData.template.layout as any)
          : "engineering-corporate",
      primaryColor: extractedData.template?.primaryColor || "#0f766e",
      secondaryColor: "#0f172a",
      accentColor: "#f59e0b",
      fontFamily: "inter",
      showLogo: true,
      showItemCode: extractedData.template?.showItemCode ?? true,
      showSpecifications: extractedData.template?.showSpecifications ?? true,
      showUnit: extractedData.template?.showUnit ?? true,
      showLineDiscount: extractedData.template?.showLineDiscount ?? false,
      showLineTax: extractedData.template?.showLineTax ?? false,
      showAmountInWords: true,
      showBankDetails: extractedData.template?.showBankDetails ?? Boolean(finalCompany.bankDetails),
      showSignatureStamp: extractedData.template?.showSignatureStamp ?? true,
      showTerms: extractedData.template?.showTerms ?? true,
      customHeaderHtml: htmlContent ? htmlContent.substring(0, 3000) : "",
      importedMetadata: {
        sourceFileName: fileName || "document.docx",
        detectedColumns: (extractedData.template as any)?.detectedColumns || [
          "Sr#",
          "Description",
          "Specifications",
          "Qty",
          "Unit",
          "Rate",
          "Amount",
        ],
        parsedAt: Date.now(),
      },
    };

    return NextResponse.json({
      success: true,
      template: finalTemplate,
      company: finalCompany,
      data: {
        template: finalTemplate,
        company: finalCompany,
      },
    });
  } catch (error: any) {
    console.error("Template import error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to process Word template" },
      { status: 500 }
    );
  }
}

/**
 * Fallback document analyzer when API key is not present
 */
function fallbackDocumentAnalyzer(text: string, fileName?: string) {
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  const firstLine = lines[0] || "Custom Company Profile";

  const phoneMatch = text.match(/(?:\+92|03\d{2})[\s-]?\d{7,8}/);
  const emailMatch = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const ntnMatch = text.match(/NTN[\s#:]*([0-9-]{7,9})/i);

  const terms: string[] = [];
  lines.forEach((line) => {
    if (
      line.toLowerCase().includes("validity") ||
      line.toLowerCase().includes("payment") ||
      line.toLowerCase().includes("delivery") ||
      line.toLowerCase().includes("warranty") ||
      line.toLowerCase().includes("condition")
    ) {
      if (line.length < 150) terms.push(line);
    }
  });

  return {
    company: {
      name: firstLine.length > 50 ? firstLine.substring(0, 50) : firstLine,
      tagline: lines[1] && lines[1].length < 80 ? lines[1] : "",
      phone: phoneMatch ? phoneMatch[0] : "",
      email: emailMatch ? emailMatch[0] : "",
      ntnNumber: ntnMatch ? ntnMatch[1] : undefined,
      defaultTerms: terms.length > 0 ? terms : undefined,
    },
    template: {
      name: `${firstLine.substring(0, 30)} Quotation Template`,
      layout: "engineering-corporate" as const,
      primaryColor: "#0f766e",
      showItemCode: true,
      showSpecifications: true,
      showUnit: true,
      showLineDiscount: true,
      showLineTax: false,
      showBankDetails: false,
      showSignatureStamp: true,
      showTerms: true,
    },
  };
}
