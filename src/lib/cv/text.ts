// Small text helpers shared by the CV and answers parsers.

/** "JECRC University, Jaipur" -> "jecrc-university-jaipur". Used for ids and `normalized`. */
export function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\+/g, "p")
    .replace(/#/g, "sharp")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const termCache = new Map<string, RegExp>();

/**
 * Regex that finds `term` as a whole word, case-insensitive. Word edges are
 * letters/digits, so "java" does not match inside "javascript", but
 * punctuation-heavy terms like "c++", "next.js" and "node.js" still work.
 */
export function termRegExp(term: string): RegExp {
  let re = termCache.get(term);
  if (!re) {
    const body = escapeRegExp(term.toLowerCase()).replace(/\s+/g, "[\\s-]+");
    re = new RegExp(`(?<![a-z0-9])${body}(?![a-z0-9+#])`, "i");
    termCache.set(term, re);
  }
  return re;
}

/** Splits text into trimmed, non-empty lines with inner whitespace collapsed. */
export function toLines(text: string): string[] {
  return text
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.replace(/[\t\u00a0 ]+/g, " ").trim())
    .filter(Boolean);
}

/** Lines that start with a bullet glyph are descriptions, not titles. */
export function isBullet(line: string): boolean {
  return /^[-–•*▪◦●○■□➢➤►>·]\s*/.test(line);
}

export function stripBullet(line: string): string {
  return line.replace(/^[-–•*▪◦●○■□➢➤►>·]\s*/, "");
}

const MONTH =
  "(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\\.?";
const YEAR = "(?:'\\d{2}|(?:19|20)\\d{2})";
const DATE = `(?:${MONTH}\\s*,?\\s*${YEAR}|\\d{1,2}\\s*/\\s*(?:19|20)\\d{2}|(?:19|20)\\d{2})`;
const END = `(?:${DATE}|present|current|now|ongoing|till date|today)`;

/** "May 2025 - Jul 2025", "2022 – Present", "06/2023 to now", "Jun '23 – Present". */
export const DATE_RANGE = new RegExp(`\\(?\\s*${DATE}\\s*(?:-|–|—|to|until)\\s*${END}\\s*\\)?`, "gi");
const LONE_DATE = new RegExp(`\\(?\\b(?:since\\s+)?${DATE}\\s*\\)?`, "gi");

export function hasDateRange(line: string): boolean {
  DATE_RANGE.lastIndex = 0;
  return DATE_RANGE.test(line);
}

/** Removes date ranges and stray dates/years from a line. */
export function stripDates(line: string): string {
  return line
    .replace(DATE_RANGE, " ")
    .replace(LONE_DATE, " ")
    .replace(/\s+/g, " ")
    .replace(/[\s,|–—-]+$/g, "")
    .replace(/^[\s,|–—-]+/g, "")
    .trim();
}

/** A dictionary entry with whole-word aliases. */
export type Aliased = { id: string; aliases: string[] };

/**
 * Finds which dictionary entries appear in `text`. Longer matches win over
 * shorter ones they overlap, so "machine learning" is not also read as
 * "learning", and "JECRC Foundation" is not also read as "JECRC".
 * Returns each entry once, in order of first appearance.
 */
export function matchEntries<T extends Aliased>(
  text: string,
  entries: readonly T[],
  aliasesOf: (entry: T) => readonly string[] = (entry) => entry.aliases,
): T[] {
  type Hit = { entry: T; start: number; end: number };
  const hits: Hit[] = [];
  for (const entry of entries) {
    for (const alias of aliasesOf(entry)) {
      const re = new RegExp(termRegExp(alias).source, "gi");
      for (const m of text.matchAll(re)) {
        hits.push({ entry, start: m.index, end: m.index + m[0].length });
      }
    }
  }
  hits.sort((a, b) => b.end - b.start - (a.end - a.start) || a.start - b.start);
  const accepted: Hit[] = [];
  for (const hit of hits) {
    if (!accepted.some((a) => hit.start < a.end && a.start < hit.end)) accepted.push(hit);
  }
  accepted.sort((a, b) => a.start - b.start);
  const seen = new Set<string>();
  const out: T[] = [];
  for (const { entry } of accepted) {
    if (!seen.has(entry.id)) {
      seen.add(entry.id);
      out.push(entry);
    }
  }
  return out;
}
