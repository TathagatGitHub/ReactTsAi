import * as pdfjsLib from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

// pdf.js does the heavy parsing in a background "worker" file
pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;

//export async function pdfToText(file: File): Promise<string> {
//  const data = await file.arrayBuffer();       
  
  export async function pdfToText(base64: string): Promise<string> {
  const data = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)); // base64 → bytes// file → raw bytes
  const pdf = await pdfjsLib.getDocument({ data }).promise; // bytes → PDF document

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