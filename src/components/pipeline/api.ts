// Client-side calls to the outreach API.
import { notifyProgress } from "@/components/shell/progress-events";
import type { OutreachDetail, OutreachListResponse } from "@/lib/outreach/types";
import type { OutreachStatus } from "@/lib/outreach/status";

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

export type OutreachPatch = { status?: OutreachStatus; notes?: string | null; nextStep?: string | null; nextStepOn?: string | null };
export type OutreachEventInput = { type: string; text?: string; outcome?: "won" | "no_fit" };

export const fetchOutreach = () => call<OutreachListResponse>("/api/outreach");
export const fetchOutreachDetail = (id: string) => call<OutreachDetail>(`/api/outreach/${id}`);
export const patchOutreach = (id: string, patch: OutreachPatch) => call<OutreachDetail>(`/api/outreach/${id}`, json("PATCH", patch));
export const postOutreachEvent = (id: string, input: OutreachEventInput) => call<OutreachDetail>(`/api/outreach/${id}/events`, json("POST", input));
