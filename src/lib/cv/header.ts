// Name, headline and city from the lines above the first section heading.
import { CITIES, REMOTE_ID, type Term } from "./dictionaries/places";
import { REDACTED_EMAIL, REDACTED_PHONE } from "./redact";
import { matchEntries } from "./text";

export type Header = { fullName?: string; headline?: string; city?: Term };

const NAME = /^[A-Za-z][A-Za-z.'-]*(?:\s+[A-Za-z][A-Za-z.'-]*){1,3}$/;
const CONTACT = /@|https?:|www\.|\.com|\.in\b|\.dev\b|\.io\b|linkedin|github|\[(phone|email) removed\]|\d{3,}/i;

function titleCase(name: string): string {
  return name
    .split(/\s+/)
    .map((w) => (w === w.toUpperCase() && w.length > 1 ? w[0] + w.slice(1).toLowerCase() : w))
    .join(" ");
}

export function extractHeader(headerLines: string[]): Header {
  const header: Header = {};
  const lines = headerLines.slice(0, 6).map((l) => l.replace(/^(full\s+)?name\s*[:\-–]\s*/i, ""));
  const nameIdx = lines.findIndex((l) => NAME.test(l) && !/\b(resume|curriculum|vitae|cv)\b/i.test(l));
  if (nameIdx !== -1 && nameIdx <= 1) header.fullName = titleCase(lines[nameIdx]);

  const rest = lines.filter((_, i) => i !== nameIdx);
  const headline = rest.find((l) => !CONTACT.test(l) && /[a-z]/i.test(l) && l.length <= 120);
  // A short line with a city in it is an address line ("Jaipur, Rajasthan"), not a headline.
  const isAddress = (l: string) => l.split(/\s+/).length <= 4 && matchEntries(l, CITIES).length > 0;
  if (headline && !isAddress(headline)) header.headline = headline;

  for (const line of rest) {
    const text = line.replaceAll(REDACTED_PHONE, " ").replaceAll(REDACTED_EMAIL, " ");
    const city = matchEntries(text, CITIES).find((c) => c.id !== REMOTE_ID);
    if (city) {
      header.city = city;
      break;
    }
  }
  return header;
}
