// Optional local rewrite with Ollama (PLAN.md D6). Off unless OLLAMA_URL is
// set, so the hosted app and the tests never need a model. The model gets the
// template draft and the facts list only, and its output must pass
// validateRewrite(); otherwise the template is kept and the reason is noted.
import { z } from "zod";
import { writeTemplateDraft } from "./template";
import type { Draft, DraftInput, GeneratedDraft } from "./types";
import { validateRewrite } from "./validate";

export const DEFAULT_OLLAMA_MODEL = "llama3.2:3b";

export type RewriteOptions = {
  /** Ollama base URL, e.g. http://localhost:11434. Unset = rewrite off. */
  url?: string;
  model?: string;
  timeoutMs?: number;
  fetch?: typeof fetch;
};

const outputSchema = z.object({ subject: z.string().min(1).max(200), body: z.string().min(1).max(2000) });
const ollamaResponse = z.object({ response: z.string() });

export function buildPrompt(template: Draft): string {
  const facts = template.factsUsed.map((f) => `- ${f.value}`).join("\n");
  return [
    "Rewrite this short cold email so it reads naturally. Rules:",
    "- Use only the facts below. Do not add any name, company, product, number, date or claim that is not in the email or the facts.",
    "- Keep the greeting, the ask and the sign-off. Stay under 120 words. Plain text, no markdown.",
    template.sharedClaim ? "" : "- Do not say the sender and recipient share anything.",
    'Reply with JSON only: {"subject": "...", "body": "..."}',
    "",
    "Facts:",
    facts,
    "",
    `Subject: ${template.subject}`,
    "",
    template.body,
  ]
    .filter((line) => line !== "")
    .join("\n");
}

/** Keeps only the facts whose text still appears in the rewritten email. */
function factsStillUsed(template: Draft, subject: string, body: string) {
  const text = `${subject}\n${body}`.toLowerCase();
  return template.factsUsed.filter((f) => text.includes(f.value.toLowerCase()));
}

/** The template draft, rewritten by Ollama when it is configured and the rewrite passes the validator. */
export async function generateDraft(input: DraftInput, options: RewriteOptions = {}): Promise<GeneratedDraft> {
  const template = writeTemplateDraft(input);
  if (!options.url) return { ...template, generator: "template" };

  const fallback = (note: string): GeneratedDraft => ({ ...template, generator: "template", rewriteNote: note });
  try {
    const res = await (options.fetch ?? fetch)(`${options.url.replace(/\/+$/, "")}/api/generate`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        model: options.model || DEFAULT_OLLAMA_MODEL,
        prompt: buildPrompt(template),
        format: "json",
        stream: false,
        options: { temperature: 0.3 },
      }),
      signal: AbortSignal.timeout(options.timeoutMs ?? 30_000),
    });
    if (!res.ok) return fallback(`Ollama returned ${res.status}`);
    const raw = ollamaResponse.safeParse(await res.json());
    if (!raw.success) return fallback("unexpected Ollama response");
    let json: unknown;
    try {
      json = JSON.parse(raw.data.response);
    } catch {
      return fallback("rewrite was not JSON");
    }
    const out = outputSchema.safeParse(json);
    if (!out.success) return fallback("rewrite missing subject or body");
    const subject = out.data.subject.trim();
    const body = out.data.body.trim();
    const check = validateRewrite({ subject, body }, template, template.factsUsed.map((f) => f.value));
    if (!check.ok) return fallback(`rewrite rejected: ${check.reason}`);
    return { subject, body, factsUsed: factsStillUsed(template, subject, body), sharedClaim: template.sharedClaim, generator: "ollama" };
  } catch (err) {
    return fallback(`Ollama unavailable (${err instanceof Error ? err.name : "error"})`);
  }
}
