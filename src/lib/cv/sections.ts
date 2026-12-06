// Splits CV text into sections by heading lines ("EDUCATION", "Work Experience:",
// "Technical Skills"). Lines before the first heading are the header (name,
// headline, contact line). "Skills: React, Node" style lines start a section
// and keep the rest of the line as its first content line.
import { toLines } from "./text";

export const SECTION_KEYS = [
  "header",
  "summary",
  "education",
  "experience",
  "projects",
  "skills",
  "achievements",
  "other",
] as const;
export type SectionKey = (typeof SECTION_KEYS)[number];
export type Sections = Record<SectionKey, string[]>;

const HEADINGS: Record<Exclude<SectionKey, "header">, string[]> = {
  summary: ["summary", "professional summary", "profile", "about", "about me", "objective", "career objective"],
  education: ["education", "academics", "academic background", "academic details", "academic qualifications", "qualifications", "educational qualifications", "education and training"],
  experience: [
    "experience",
    "work experience",
    "professional experience",
    "industry experience",
    "relevant experience",
    "employment",
    "employment history",
    "work history",
    "internships",
    "internship",
    "internship experience",
    "experience and internships",
  ],
  projects: ["projects", "personal projects", "academic projects", "key projects", "selected projects", "side projects"],
  skills: [
    "skills",
    "technical skills",
    "tech stack",
    "technologies",
    "tools and technologies",
    "skills and tools",
    "core competencies",
    "technical proficiencies",
    "skills and interests",
  ],
  achievements: [
    "achievements",
    "awards",
    "honors",
    "honours",
    "awards and achievements",
    "accomplishments",
    "certifications",
    "extracurriculars",
    "extracurricular activities",
    "activities",
    "positions of responsibility",
    "leadership",
    "volunteering",
    "hackathons",
  ],
  other: ["languages", "interests", "hobbies", "references", "declaration", "publications"],
};

const LOOKUP = new Map<string, SectionKey>();
for (const [key, names] of Object.entries(HEADINGS)) {
  for (const name of names) LOOKUP.set(name, key as SectionKey);
}

function headingKey(text: string): SectionKey | undefined {
  const cleaned = text
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return LOOKUP.get(cleaned);
}

/** Returns the section a heading line opens, plus any inline content after a colon. */
export function parseHeading(line: string): { key: SectionKey; rest: string } | undefined {
  const whole = line.length <= 60 ? headingKey(line) : undefined;
  if (whole) return { key: whole, rest: "" };
  const inline = /^([A-Za-z &/]{3,40}?)\s*[:：]\s*(.*)$/.exec(line);
  if (inline) {
    const key = headingKey(inline[1]);
    // "Skills: React, Node" opens Skills. "Languages: TypeScript" inside
    // Skills is a sub-label, so only top-level headings switch sections here.
    if (key && key !== "other") return { key, rest: inline[2].trim() };
  }
  return undefined;
}

export function splitSections(text: string): Sections {
  const sections = Object.fromEntries(SECTION_KEYS.map((k) => [k, [] as string[]])) as Sections;
  let current: SectionKey = "header";
  for (const line of toLines(text)) {
    const heading = parseHeading(line);
    if (heading) {
      current = heading.key;
      if (heading.rest) sections[current].push(heading.rest);
    } else {
      sections[current].push(line);
    }
  }
  return sections;
}
