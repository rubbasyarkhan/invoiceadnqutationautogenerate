import { NextRequest, NextResponse } from "next/server";
import { fallbackConversationalExtraction } from "@/lib/ai-extractor";
import { recordServerLog } from "@/lib/server-logs";

export async function POST(req: NextRequest) {
  let promptText = "";
  let compCtx: any = null;
  let docCtx: any = null;

  try {
    const body = await req.json();
    promptText = body?.prompt || "";
    compCtx = body?.companyContext || null;
    docCtx = body?.currentDoc || null;

    if (!promptText || typeof promptText !== "string") {
      return NextResponse.json(
        { error: "Prompt is required" },
        { status: 400 }
      );
    }

    const apiKey =
      process.env.GEMINI_API_KEY ||
      process.env.GOOGLE_API_KEY ||
      process.env.NEXT_PUBLIC_GEMINI_API_KEY;

    if (!apiKey) {
      const fallbackResult = fallbackConversationalExtraction(
        promptText,
        compCtx,
        docCtx
      );
      await recordServerLog({
        level: fallbackResult._matched ? "info" : "warn",
        category: "prompt",
        action: "ai_extract_fallback",
        message: fallbackResult._matched
          ? `Prompt parsed: ${fallbackResult._summary}`
          : `Prompt not matched: "${promptText.slice(0, 120)}"`,
        details: { prompt: promptText.slice(0, 180), matched: fallbackResult._matched },
      });
      return NextResponse.json({
        success: true,
        data: fallbackResult,
        isFallback: true,
      });
    }

    const { GoogleGenAI } = await import("@google/genai");
    const ai = new GoogleGenAI({ apiKey });

    const systemInstruction = `
You are an expert commercial accountant, quotation creator, and interactive document editor for a 3-in-1 Document Set (Quotation, Tax Invoice, and Delivery Challan / DC).
The user interacts with you using voice dictation or typing in English, Urdu (اردو), or Roman Urdu.

You have two operating modes based on the user's intent:
1. MODIFICATION MODE (Commands like "Change plot number from 42 to 43", "Set serial number to 2026-0025", "Update amount to 60,000", "Set sales tax to 18% and give 5% discount"):
   - Modify the provided current document JSON accordingly.
   - NEVER put conversational instructions as an item description!
2. CREATION MODE (Prompts in English, Urdu, or Roman Urdu like "Hanif Textile: 2 Motors 18500", "حنیف ٹیکسٹائل کے لیے 2 موٹر 18500 روپے"):
   - Create a fresh itemized set adhering to commercial standards.

Pakistani/Urdu number terminology: 1.5 lakh / ڈیڑھ لاکھ = 150000, 50k / پچاس ہزار = 50000, 60 thousand / ساٹھ ہزار = 60000.
Return only valid JSON adhering to the specified schema.
`;

    const responseSchema = {
      type: "object",
      properties: {
        type: { type: "string", enum: ["quotation", "invoice", "dc"] },
        serialNumber: { type: "string" },
        docNumber: { type: "string" },
        referenceNo: { type: "string" },
        issueDate: { type: "string" },
        validUntil: { type: "string" },
        deliveryDetails: {
          type: "object",
          properties: {
            deliveryDate: { type: "string" },
            dispatchThrough: { type: "string" },
            vehicleNo: { type: "string" },
            driverName: { type: "string" },
            deliveryAddress: { type: "string" },
          },
        },
        currency: {
          type: "object",
          properties: {
            code: { type: "string" },
            symbol: { type: "string" },
            position: { type: "string" },
            useLakhsAndCrores: { type: "boolean" },
          },
        },
        company: {
          type: "object",
          properties: {
            name: { type: "string" },
            tagline: { type: "string" },
            phone: { type: "string" },
            email: { type: "string" },
            address: { type: "string" },
            city: { type: "string" },
            ntnNumber: { type: "string" },
            strnNumber: { type: "string" },
          },
        },
        client: {
          type: "object",
          properties: {
            name: { type: "string" },
            companyName: { type: "string" },
            contactPerson: { type: "string" },
            email: { type: "string" },
            phone: { type: "string" },
            whatsapp: { type: "string" },
            address: { type: "string" },
            city: { type: "string" },
            ntnNumber: { type: "string" },
            strnNumber: { type: "string" },
          },
          required: ["name"],
        },
        items: {
          type: "array",
          items: {
            type: "object",
            properties: {
              itemCode: { type: "string" },
              description: { type: "string" },
              specification: { type: "string" },
              quantity: { type: "number" },
              unit: { type: "string" },
              unitPrice: { type: "number" },
              discountPercent: { type: "number" },
              taxPercent: { type: "number" },
            },
            required: ["description", "quantity", "unitPrice"],
          },
        },
        taxes: {
          type: "array",
          items: {
            type: "object",
            properties: {
              name: { type: "string" },
              rate: { type: "number" },
            },
            required: ["name", "rate"],
          },
        },
        overallDiscountType: { type: "string", enum: ["percent", "fixed"] },
        overallDiscountValue: { type: "number" },
        shippingFee: { type: "number" },
        notes: { type: "string" },
        termsAndConditions: {
          type: "array",
          items: { type: "string" },
        },
      },
      required: ["client", "items"],
    };

    const userPromptContent = `
Current Document State:
${JSON.stringify(
  {
    type: docCtx?.type,
    serialNumber: docCtx?.serialNumber,
    docNumber: docCtx?.docNumber,
    issueDate: docCtx?.issueDate,
    validUntil: docCtx?.validUntil,
    currency: docCtx?.currency,
    company: {
      name: docCtx?.company?.name,
      address: docCtx?.company?.address,
      phone: docCtx?.company?.phone,
      ntnNumber: docCtx?.company?.ntnNumber,
    },
    client: docCtx?.client,
    deliveryDetails: docCtx?.deliveryDetails,
    items: docCtx?.items,
    taxes: docCtx?.taxes,
    overallDiscountValue: docCtx?.overallDiscountValue,
    notes: docCtx?.notes,
    termsAndConditions: docCtx?.termsAndConditions,
  },
  null,
  2
)}

User Voice Command / Prompt:
"""
${promptText}
"""
`;

    const result = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: [{ role: "user", parts: [{ text: userPromptContent }] }],
      config: {
        systemInstruction,
        responseMimeType: "application/json",
        responseSchema: responseSchema as any,
        temperature: 0.1,
      },
    });

    const parsedJson = JSON.parse(result.text || "{}");

    return NextResponse.json({
      success: true,
      data: parsedJson,
      isFallback: false,
    });
  } catch (error: any) {
    console.warn("AI generation caught error, executing safe fallback parser:", error);
    const fallbackResult = fallbackConversationalExtraction(
      promptText || "",
      compCtx,
      docCtx
    );
    return NextResponse.json({
      success: true,
      data: fallbackResult,
      isFallback: true,
      note: error?.message || "Using smart offline conversational engine",
    });
  }
}
