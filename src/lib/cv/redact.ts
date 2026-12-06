// Drops contact details from CV text before anything is parsed or stored.
// We never keep phone numbers (PLAN.md section 4, Step 1); email addresses are
// dropped too because the app never needs the user's own address from the CV.

// A run of digits with optional +, spaces, dots, dashes and brackets.
const PHONE_CANDIDATE = /\+?\(?\d[\d\s().-]{7,}\d/g;
const YEAR_RANGE = /^\(?(?:19|20)\d{2}\)?\s*[-–.\s]+\s*\(?(?:19|20)\d{2}\)?$/;
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;

export const REDACTED_PHONE = "[phone removed]";
export const REDACTED_EMAIL = "[email removed]";

/**
 * True for strings that look like phone numbers: "+<10-13 digits>", an Indian
 * mobile (10 digits starting 6-9, optionally with 91 or 0 in front) or an
 * 11-digit landline starting with 0. Year ranges like "2022 - 2026" never match.
 */
export function looksLikePhone(candidate: string): boolean {
  const trimmed = candidate.trim();
  if (YEAR_RANGE.test(trimmed)) return false;
  const digits = trimmed.replace(/\D/g, "");
  if (trimmed.startsWith("+")) return digits.length >= 10 && digits.length <= 13;
  if (digits.length === 10) return /^[6-9]/.test(digits);
  if (digits.length === 11) return digits.startsWith("0");
  if (digits.length === 12) return /^91[6-9]/.test(digits);
  return false;
}

export function redactContacts(text: string): string {
  return text
    .replace(EMAIL, REDACTED_EMAIL)
    .replace(PHONE_CANDIDATE, (match) => (looksLikePhone(match) ? REDACTED_PHONE : match));
}
