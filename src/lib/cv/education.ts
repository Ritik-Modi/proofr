// Education: known colleges via the alias dictionary, plus any other line in
// the Education section that names a university/institute/college. Schools
// (Class X/XII) are skipped because founders' records rarely list them.
import { COLLEGES, type CollegeEntry } from "./dictionaries/colleges";
import { slugify, stripDates, matchEntries, stripBullet } from "./text";

export type Institution = { name: string; id: string; known: boolean };

const INSTITUTION_WORD = /\b(university|institute|college|iit|iiit|nit|vidyapeeth|vidyapith|polytechnic)\b/i;
const SCHOOL = /\b(school|class\s*(x|xii|10|12)(th)?|cbse|icse|hsc|ssc|matriculation|senior secondary|higher secondary)\b/i;

export function findColleges(text: string): CollegeEntry[] {
  return matchEntries(text, COLLEGES);
}

/** "Pune Inst. of Tech, Pune (2019 - 2023) CGPA 8.1" -> "Pune Inst. of Tech". */
function cleanInstitution(line: string): string | undefined {
  const parts = stripDates(stripBullet(line))
    .split(/\s+[|–—]\s+|\s+-\s+|,\s*|;\s*|\(|\)/)
    .map((p) => p.trim())
    .filter(Boolean);
  const part = parts.find((p) => INSTITUTION_WORD.test(p));
  if (!part) return undefined;
  const words = part.split(/\s+/);
  if (words.length > 10) return undefined;
  return part.replace(/[.:]+$/, "");
}

export function extractEducation(educationLines: string[], fullText: string): Institution[] {
  const out: Institution[] = [];
  const seen = new Set<string>();
  const push = (inst: Institution) => {
    if (!seen.has(inst.id)) {
      seen.add(inst.id);
      out.push(inst);
    }
  };

  for (const line of educationLines) {
    const known = findColleges(line);
    if (known.length) {
      known.forEach((c) => push({ name: c.name, id: c.id, known: true }));
      continue;
    }
    if (SCHOOL.test(line)) continue;
    const name = cleanInstitution(line);
    if (name) push({ name, id: slugify(name), known: false });
  }

  // No Education section found (pasted text, odd layout): fall back to
  // dictionary hits anywhere in the CV.
  if (educationLines.length === 0) {
    findColleges(fullText).forEach((c) => push({ name: c.name, id: c.id, known: true }));
  }
  return out;
}
