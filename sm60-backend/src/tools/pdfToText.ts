import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";

// base64 PDF → plain text (runs on the server)
export async function pdfToText(base64: string): Promise<string> {
  const data = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)); // base64 → bytes
  const pdf = await getDocument({ data }).promise;

  const pages: string[] = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const pageText = content.items
      .map((item) => ("str" in item ? item.str + (item.hasEOL ? "\n" : " ") : ""))
      .join("");
    pages.push(pageText.trim());
  }
  return pages.join("\n\n");
}