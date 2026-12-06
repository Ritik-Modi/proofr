// Client-side calls to the drafts API.
import { notifyProgress } from "@/components/shell/progress-events";
import type { CreateDraftsInput, CreateDraftsResponse, DraftDTO, DraftsResponse, TestSendResponse } from "@/lib/drafts/types";

async function call<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const body = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(body.error ?? `Request failed (${res.status})`);
  if (init?.method && init.method !== "GET") notifyProgress();
  return body;
}

const json = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { "content-type": "application/json" },
  body: JSON.stringify(body),
});

export const fetchDrafts = () => call<DraftsResponse>("/api/drafts");
export const createDrafts = (input: CreateDraftsInput) => call<CreateDraftsResponse>("/api/drafts", json("POST", input));
export const saveDraft = (id: string, patch: { subject?: string; body?: string }) => call<DraftDTO>(`/api/drafts/${id}`, json("PATCH", patch));
export const sendTest = (id: string) => call<TestSendResponse>(`/api/drafts/${id}/test-send`, { method: "POST" });
