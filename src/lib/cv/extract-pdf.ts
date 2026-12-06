// PDF bytes -> plain text with unpdf (a pdf.js build that runs in Node and
// serverless, no native deps). unpdf keeps one CV line per text line, which
// is what the section splitter needs.
import { extractText, getDocumentProxy } from "unpdf";

export const MAX_CV_BYTES = 4 * 1024 * 1024;

export class CvFileError extends Error {}

export async function extractPdfText(bytes: Uint8Array): Promise<string> {
  if (bytes.byteLength > MAX_CV_BYTES) throw new CvFileError("The PDF is larger than 4 MB.");
  const magic = new TextDecoder().decode(bytes.subarray(0, 5));
  if (magic !== "%PDF-") throw new CvFileError("That file is not a PDF.");
  let text: string;
  try {
    const pdf = await getDocumentProxy(bytes);
    ({ text } = await extractText(pdf, { mergePages: true }));
  } catch {
    throw new CvFileError("We couldn't read that PDF. Try pasting the text instead.");
  }
  if (text.replace(/\s/g, "").length < 50) {
    throw new CvFileError(
      "We found almost no text in that PDF (is it a scanned image?). Paste the text instead.",
    );
  }
  return text;
}
