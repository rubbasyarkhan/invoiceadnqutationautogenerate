import { NextRequest, NextResponse } from "next/server";
import { CompanyProfile, DocumentType } from "@/types";
import {
  buildImportedTemplateAndCompany,
  parseDocxFile,
  ParsedDocxResult,
} from "@/lib/docx-parser";

export async function POST(req: NextRequest) {
  try {
    const contentType = req.headers.get("content-type") || "";
    let parsedResult: ParsedDocxResult | null = null;
    let overrideDocType: DocumentType | undefined;
    let existingCompany: CompanyProfile | undefined;
    let fileName = "template.docx";

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const uploaded = formData.get("file");
      const docTypeRaw = formData.get("targetDocType");
      const existingCompRaw = formData.get("existingCompany");

      if (typeof docTypeRaw === "string" && ["quotation", "invoice", "dc"].includes(docTypeRaw)) {
        overrideDocType = docTypeRaw as DocumentType;
      }
      if (typeof existingCompRaw === "string" && existingCompRaw.trim()) {
        try {
          existingCompany = JSON.parse(existingCompRaw);
        } catch {}
      }

      if (!uploaded || typeof (uploaded as Blob).arrayBuffer !== "function") {
        return NextResponse.json(
          { error: "Please upload a valid .docx file." },
          { status: 400 }
        );
      }

      fileName = (uploaded as File).name || "template.docx";
      const buffer = await (uploaded as Blob).arrayBuffer();
      parsedResult = await parseDocxFile(buffer, fileName);
    } else {
      const body = await req.json();
      fileName = body.fileName || "template.docx";
      if (
        typeof body.targetDocType === "string" &&
        ["quotation", "invoice", "dc"].includes(body.targetDocType)
      ) {
        overrideDocType = body.targetDocType as DocumentType;
      }
      if (body.existingCompany && typeof body.existingCompany === "object") {
        existingCompany = body.existingCompany as CompanyProfile;
      }

      if (body.parsedResult && body.parsedResult.blueprint) {
        parsedResult = body.parsedResult as ParsedDocxResult;
      } else if (body.base64File && typeof body.base64File === "string") {
        const buf = Buffer.from(body.base64File, "base64");
        const ab = buf.buffer.slice(
          buf.byteOffset,
          buf.byteOffset + buf.byteLength
        );
        parsedResult = await parseDocxFile(ab, fileName);
      } else if (body.rawText && typeof body.rawText === "string") {
        // Legacy plain-text fallback
        const lower = (body.rawText + " " + fileName).toLowerCase();
        const detectedDocType: DocumentType = lower.includes("challan")
          ? "dc"
          : lower.includes("invoice")
          ? "invoice"
          : "quotation";
        parsedResult = {
          text: body.rawText,
          html: body.htmlContent || "",
          messages: [],
          detectedDocType,
          primaryColor: "#1E293B",
          fontFamily: "inter",
          suggestedTemplateName: `${fileName.replace(/\.docx?$/i, "")} Template`,
          extractedCompany: {
            name:
              body.rawText
                .split("\n")
                .map((l: string) => l.trim())
                .find((l: string) => l.length > 2 && !/^(?:tax\s*)?invoice|quotation|challan/i.test(l)) ||
              "Imported Business Profile",
          },
          blueprint: {
            headingTitle:
              detectedDocType === "dc"
                ? "DELIVERY CHALLAN"
                : detectedDocType === "invoice"
                ? "TAX INVOICE"
                : "QUOTATION",
            headerLayout: "split",
            titleStyle: "underlined",
            titleAlignment: "center",
            metaLayout: "two-column",
            buyerHeadingLabel: detectedDocType === "dc" ? "DELIVER TO" : "BILL TO",
            docNoLabel:
              detectedDocType === "dc"
                ? "Challan No:"
                : detectedDocType === "invoice"
                ? "Invoice No:"
                : "Quotation No:",
            dateLabel: "Date:",
            poLabel: "P.O. No:",
            dueOrValidLabel: detectedDocType === "invoice" ? "Due Date:" : "Valid Until:",
            tableBorderStyle: "full-grid",
            tableBorderColor: "#94A3B8",
            tableHeaderBg: "#1E293B",
            tableHeaderTextColor: "#FFFFFF",
            columns: [
              { id: "c1", headerText: "S.No.", role: "serial", widthPercent: 8, align: "center" },
              { id: "c2", headerText: "Description", role: "description", widthPercent: 46, align: "left" },
              { id: "c3", headerText: "Qty", role: "quantity", widthPercent: 12, align: "center" },
              { id: "c4", headerText: "Rate", role: "unitPrice", widthPercent: 16, align: "right" },
              { id: "c5", headerText: "Amount", role: "total", widthPercent: 18, align: "right" },
            ],
            totalsInTable: false,
            subtotalLabel: "Sub Total",
            discountLabel: "Discount",
            taxLabel: "Sales Tax",
            grandTotalLabel: "Grand Total",
            amountInWordsLabel: "Amount in Words:",
            signatureColumns: ["Prepared By", "Authorized Signatory"],
          },
        };
      } else {
        return NextResponse.json(
          { error: "Document content or .docx file is required" },
          { status: 400 }
        );
      }
    }

    // Optionally enrich extracted company details via Gemini if API key is present,
    // while strictly preserving the OOXML docxBlueprint & custom-imported layout.
    const apiKey =
      process.env.GEMINI_API_KEY ||
      process.env.GOOGLE_API_KEY ||
      process.env.NEXT_PUBLIC_GEMINI_API_KEY;

    if (apiKey && !existingCompany && parsedResult.text.trim()) {
      try {
        const { GoogleGenAI } = await import("@google/genai");
        const ai = new GoogleGenAI({ apiKey });
        const aiRes = await ai.models.generateContent({
          model: "gemini-2.5-flash",
          contents: [
            {
              role: "user",
              parts: [
                {
                  text: `Extract seller company details (never use document titles like "TAX INVOICE" as company name) from this business template:\n"""\n${parsedResult.text.slice(0, 4000)}\n"""`,
                },
              ],
            },
          ],
          config: {
            responseMimeType: "application/json",
            temperature: 0.1,
          },
        });
        const aiJson = JSON.parse(aiRes.text || "{}");
        const aiComp = aiJson.company || aiJson;
        if (aiComp && typeof aiComp.name === "string" && aiComp.name.trim()) {
          parsedResult.extractedCompany = {
            ...parsedResult.extractedCompany,
            name: aiComp.name.trim(),
            tagline: aiComp.tagline || parsedResult.extractedCompany.tagline,
            address: aiComp.address || parsedResult.extractedCompany.address,
            phone: aiComp.phone || parsedResult.extractedCompany.phone,
            email: aiComp.email || parsedResult.extractedCompany.email,
            ntnNumber: aiComp.ntnNumber || parsedResult.extractedCompany.ntnNumber,
          };
        }
      } catch (aiErr) {
        console.warn("Optional Gemini company enrichment skipped:", aiErr);
      }
    }

    const { template, company } = buildImportedTemplateAndCompany(parsedResult, {
      overrideDocType,
      existingCompany,
      fileName,
    });

    return NextResponse.json({
      success: true,
      detectedDocType: parsedResult.detectedDocType,
      template,
      company,
      data: {
        detectedDocType: parsedResult.detectedDocType,
        template,
        company,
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
