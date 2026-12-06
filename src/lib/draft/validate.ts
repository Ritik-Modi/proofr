// The "no new facts" check for an Ollama rewrite (PLAN.md section 7). A
// rewrite may reword and reorder the template, but it may not add a proper
// noun, number or company that isn't already in the template draft or the
// facts list, may not invent a "we both" claim when the template has none,
// and must stay at or under 130 words. Anything that fails falls back to the
// template. The check is deliberately strict: a false rejection costs a
// slightly plainer email, a false accept could put a made-up fact in it.
import { wordCount } from "./template";
import type { Draft } from "./types";

export const MAX_REWRITE_WORDS = 130;
const MAX_SUBJECT_WORDS = 16;

/** Capitalised words that can start a sentence without naming anything. */
const COMMON_WORDS = new Set(
  (
    "a an and also as at best but can cheers could dear do does for from glad happy hello hey hi " +
    "how i i'd i'll i'm i've if in is it it's i’m i’ve i’d keen kind let looking many my noticed " +
    "of on or our please quick quickly really recently regards sincerely so thank thanks that the " +
    "then there this thought to together warm warmly we what when while would you you're your yours"
  ).split(" "),
);

const WORD = /[\p{L}\p{N}][\p{L}\p{N}.+#'’&-]*/gu;
const NUMBER = /\d+(?:[.,:]\d+)*/g;

/** Words of a text, lower-cased, with trailing dots stripped ("Next.js." -> "next.js"). */
function words(text: string): string[] {
  return (text.match(WORD) ?? []).map((w) => w.replace(/[.'’-]+$/u, ""));
}

function vocabulary(texts: string[]): Set<string> {
  return new Set(texts.flatMap(words).map((w) => w.toLowerCase()));
}

/** A word that names something: starts upper-case or mixes case/digits ("iOS", "B2B"). */
const looksProper = (w: string) => /^\p{Lu}/u.test(w) || /\p{Ll}\p{Lu}/u.test(w) || (/\d/.test(w) && /\p{L}/u.test(w));

/** Words that start a sentence (after . ! ? or a line break, or the first word). */
function sentenceStarts(text: string): Set<number> {
  const starts = new Set<number>();
  for (const m of text.matchAll(/(^|[.!?:]\s+|\n\s*)(?=[\p{L}\p{N}])/gu)) starts.add(m.index + m[0].length);
  return starts;
}

const SHARED_CLAIM = /\b(we both|both of us|like you|just like you|same as you|we (?:both )?(?:studied|worked|share)|(?:also|too) (?:studied|worked))\b/i;

export type RewriteCheck = { ok: true } | { ok: false; reason: string };

/**
 * Checks a rewritten {subject, body} against the template draft it came from
 * and the facts given to the model.
 */
export function validateRewrite(candidate: { subject: string; body: string }, template: Draft, factValues: string[]): RewriteCheck {
  const subject = candidate.subject.trim();
  const body = candidate.body.trim();
  if (!subject || !body) return { ok: false, reason: "empty subject or body" };
  const n = wordCount(body);
  if (n > MAX_REWRITE_WORDS) return { ok: false, reason: `${n} words (max ${MAX_REWRITE_WORDS})` };
  if (wordCount(subject) > MAX_SUBJECT_WORDS) return { ok: false, reason: "subject too long" };

  const allowedText = [template.subject, template.body, ...factValues];
  const allowed = vocabulary(allowedText);
  const allowedNumbers = new Set(allowedText.flatMap((t) => t.match(NUMBER) ?? []));

  for (const text of [subject, body]) {
    for (const num of text.match(NUMBER) ?? []) {
      if (!allowedNumbers.has(num)) return { ok: false, reason: `new number "${num}"` };
    }
    const starts = sentenceStarts(text);
    for (const m of text.matchAll(WORD)) {
      const w = m[0].replace(/[.'’-]+$/u, "");
      if (!looksProper(w)) continue;
      const lower = w.toLowerCase();
      if (allowed.has(lower) || /^i(?:['’](?:m|ve|d|ll))?$/.test(lower)) continue;
      if (starts.has(m.index) && COMMON_WORDS.has(lower)) continue;
      return { ok: false, reason: `new name or term "${w}"` };
    }
  }

  if (!template.sharedClaim && (SHARED_CLAIM.test(subject) || SHARED_CLAIM.test(body))) {
    return { ok: false, reason: "claims something shared, but there is no shared evidence" };
  }
  return { ok: true };
}
