// POST /api/profile/cv: a CV as a PDF upload (multipart field "file", max 4 MB)
// or as pasted text (JSON {"text": "..."}). Replaces the facts from the previous
// CV with new, unconfirmed ones and returns the profile state.
import { NextResponse } from "next/server";
import { z } from "zod";
import { parseCv } from "@/lib/cv";
import { CvFileError, MAX_CV_BYTES, extractPdfText } from "@/lib/cv/extract-pdf";
import { getProfileState, saveCv } from "@/lib/profile/store";
import { refreshMatches } from "@/lib/people/store";
import { getOrCreateProfile } from "@/lib/session";
import { badRequest, readJson } from "@/lib/http";

// unpdf (pdf.js) needs the Node.js runtime. Vercel caps request bodies at
// 4.5 MB, which is why MAX_CV_BYTES is 4 MB.
export const runtime = "nodejs";
export const maxDuration = 30;

const pastedSchema = z.object({ text: z.string().trim().min(30, "paste at least a few lines").max(50_000) });

export async function POST(request: Request) {
  const contentType = request.headers.get("content-type") ?? "";
  let text: string;
  let filename: string | null = null;

  if (contentType.startsWith("multipart/form-data")) {
    const length = Number(request.headers.get("content-length") ?? 0);
    if (length > MAX_CV_BYTES + 64 * 1024) return badRequest("The PDF is larger than 4 MB.", 413);
    const form = await request.formData().catch(() => null);
    const file = form?.get("file");
    if (!(file instanceof File)) return badRequest('Send the PDF in a form field named "file".');
    if (file.size > MAX_CV_BYTES) return badRequest("The PDF is larger than 4 MB.", 413);
    try {
      text = await extractPdfText(new Uint8Array(await file.arrayBuffer()));
    } catch (error) {
      if (error instanceof CvFileError) return badRequest(error.message);
      throw error;
    }
    filename = file.name.slice(0, 200) || "cv.pdf";
  } else {
    const body = await readJson(request, pastedSchema);
    if ("response" in body) return body.response;
    text = body.data.text;
  }

  const profile = await getOrCreateProfile();
  const cv = parseCv(text);
  await saveCv(profile, { ...cv, filename });
  await refreshMatches(profile.id);
  return NextResponse.json(await getProfileState(profile.id));
}
