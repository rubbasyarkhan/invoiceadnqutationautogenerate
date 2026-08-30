import mammoth from "mammoth";

export interface ParsedDocxResult {
  text: string;
  html: string;
  messages: string[];
}

/**
 * Extracts plain text and HTML structure from a .docx file buffer
 */
export async function parseDocxFile(arrayBuffer: ArrayBuffer): Promise<ParsedDocxResult> {
  try {
    const rawTextResult = await mammoth.extractRawText({ arrayBuffer });
    const htmlResult = await mammoth.convertToHtml({ arrayBuffer });

    return {
      text: rawTextResult.value || "",
      html: htmlResult.value || "",
      messages: [...rawTextResult.messages, ...htmlResult.messages].map((m) => m.message),
    };
  } catch (error: any) {
    console.error("Error parsing .docx file:", error);
    throw new Error(`Failed to extract text from Word document: ${error.message || error}`);
  }
}
