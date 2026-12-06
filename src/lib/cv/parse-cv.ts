// CV text -> profile fields + facts. Pure function, no I/O: the PDF is turned
// into text by extract-pdf.ts first. Contact details are removed before
// anything else so they can't leak into facts or the stored text.
import { extractCompanies } from "./companies";
import { extractEducation } from "./education";
import { extractHeader } from "./header";
import { dedupeFacts, normalizeCompany, type ParsedFact } from "./normalize";
import { redactContacts } from "./redact";
import { splitSections, type Sections } from "./sections";
import { extractSkills } from "./skills";

export type ParsedCv = {
  /** CV text with phone numbers and emails removed; safe to store. */
  text: string;
  fullName?: string;
  headline?: string;
  city?: string;
  facts: ParsedFact[];
  sections: Sections;
};

export function parseCv(rawText: string): ParsedCv {
  const text = redactContacts(rawText);
  const sections = splitSections(text);
  const header = extractHeader(sections.header);

  const facts: ParsedFact[] = [];
  for (const inst of extractEducation(sections.education, text)) {
    facts.push({ kind: "education", value: inst.name, normalized: inst.id });
  }
  for (const company of extractCompanies(sections.experience)) {
    facts.push({ kind: "company", value: company, normalized: normalizeCompany(company) });
  }
  for (const skill of extractSkills(text, sections.skills)) {
    facts.push({ kind: "skill", value: skill.name, normalized: skill.id });
  }
  if (header.city) {
    facts.push({ kind: "location", value: header.city.name, normalized: header.city.id });
  }

  return {
    text,
    fullName: header.fullName,
    headline: header.headline,
    city: header.city?.name,
    facts: dedupeFacts(facts),
    sections,
  };
}
