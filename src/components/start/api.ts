// Client-side calls to the profile API. Each returns the new profile state.
import { notifyProgress } from "@/components/shell/progress-events";
import type { AnswersInput } from "@/lib/cv/parse-answers";
import type { FactEditsInput, ProfileState } from "@/lib/profile/types";

async function call(url: string, init: RequestInit): Promise<ProfileState> {
  const res = await fetch(url, init);
  const body = (await res.json().catch(() => ({}))) as ProfileState & { error?: string };
  if (!res.ok) throw new Error(body.error ?? `Request failed (${res.status})`);
  if (init?.method && init.method !== "GET") notifyProgress();
  return body;
}

const json = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { "content-type": "application/json" },
  body: JSON.stringify(body),
});

export function uploadCv(file: File) {
  const form = new FormData();
  form.append("file", file);
  return call("/api/profile/cv", { method: "POST", body: form });
}

export const pasteCv = (text: string) => call("/api/profile/cv", json("POST", { text }));
export const saveAnswers = (answers: AnswersInput) => call("/api/profile/answers", json("POST", answers));
export const editFacts = (edits: FactEditsInput) => call("/api/profile/facts", json("PUT", edits));
