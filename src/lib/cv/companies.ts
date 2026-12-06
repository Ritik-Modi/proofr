// Companies from the Experience section. Handles the common line shapes:
//   "Software Engineer Intern at Razorpay  May 2025 - Jul 2025"
//   "Full Stack Intern | Pixelcraft Labs Pvt Ltd | Remote  Dec 2024 - Feb 2025"
//   "Razorpay — Backend Intern (Jun '23 – Present)"
//   "Razorpay  2023 - 2024" followed by a title line, or
//   "Razorpay" on its own line followed by "SDE Intern  Jan 2024 - Mar 2024".
// Bullet lines are descriptions and are skipped.
import { CITIES } from "./dictionaries/places";
import { hasDateRange, isBullet, matchEntries, stripDates } from "./text";

const TITLE_WORDS =
  /\b(intern|internship|engineer|engineering|developer|development|founder|co-founder|cofounder|cto|ceo|coo|cpo|manager|lead|analyst|designer|consultant|sde|swe|architect|scientist|researcher|research|associate|trainee|head|director|member|volunteer|freelance|freelancer|contributor|fellow|executive|specialist|programmer|officer|president|coordinator|mentor|assistant|apprentice|staff|principal|tech)\b/i;
const PLACE_WORDS = /^(remote|hybrid|on-?site|in-?office|india|work from home|wfh)$/i;
const NOT_COMPANY = /^(self[- ]employed|freelance|freelancing|independent|personal|various|n\/?a)$/i;

function isPlace(part: string): boolean {
  if (PLACE_WORDS.test(part)) return true;
  const withoutCountry = part.replace(/,?\s*(india|rajasthan|karnataka|maharashtra|telangana|tamil nadu|delhi ncr|haryana|uttar pradesh|gujarat|west bengal|kerala)$/i, "").trim();
  if (!withoutCountry) return true;
  const hits = matchEntries(withoutCountry, CITIES);
  return hits.length > 0 && withoutCountry.split(/\s+/).length <= 3;
}

function cleanCompany(raw: string): string | undefined {
  const name = raw
    .replace(/^[@\s]+/, "")
    .replace(/[.,;:|–—-]+$/, "")
    .trim();
  if (!name || NOT_COMPANY.test(name)) return undefined;
  if (!/^[A-Z0-9]/.test(name)) return undefined; // proper nouns only
  if (name.split(/\s+/).length > 6 || name.length > 60) return undefined;
  return name;
}

function parts(line: string): string[] {
  return line
    .split(/\s+[|–—]\s+|\s+-\s+|\s*\|\s*|,\s+|\s*\(\s*|\s*\)\s*/)
    .map((p) => p.trim())
    .filter(Boolean);
}

/** Company named in one line, or undefined. `prev` is the previous non-bullet line. */
function companyFromLine(line: string, prev: string | undefined): string | undefined {
  const dated = hasDateRange(line);
  const text = stripDates(line);
  if (!text) return undefined;
  // Long undated lines are description sentences, not "Title, Company" lines.
  if (!dated && text.split(/\s+/).length > 10) return undefined;

  // "Title at Company" / "Title @ Company"
  const at = /^(.*?\S)\s+(?:at|@)\s+(.+)$/i.exec(text);
  if (at && TITLE_WORDS.test(at[1])) {
    return cleanCompany(parts(at[2])[0] ?? "");
  }

  const pieces = parts(text).filter((p) => !isPlace(p));
  const nonTitle = pieces.filter((p) => !TITLE_WORDS.test(p));
  const hasTitle = pieces.length > nonTitle.length;

  if (pieces.length >= 2 && hasTitle && nonTitle.length >= 1) return cleanCompany(nonTitle[0]);
  if (!dated) return undefined; // undated lines without a separator are descriptions
  if (pieces.length === 1 && !hasTitle) return cleanCompany(pieces[0]); // "Razorpay  2023 - 2024"
  if (hasTitle && nonTitle.length === 0 && prev) {
    // Title line with dates; the company is the short line above it.
    const above = stripDates(prev);
    if (!hasDateRange(prev) && !TITLE_WORDS.test(above) && above.split(/\s+/).length <= 5) {
      return cleanCompany(parts(above).filter((p) => !isPlace(p))[0] ?? "");
    }
  }
  return undefined;
}

export function extractCompanies(experienceLines: string[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  let prev: string | undefined;
  for (const line of experienceLines) {
    if (isBullet(line)) {
      prev = undefined;
      continue;
    }
    const company = companyFromLine(line, prev);
    if (company && !seen.has(company.toLowerCase())) {
      seen.add(company.toLowerCase());
      out.push(company);
    }
    prev = line;
  }
  return out;
}
