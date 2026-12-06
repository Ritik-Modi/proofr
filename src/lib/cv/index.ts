// Public surface of the CV/answers parser (PLAN.md section 4, Step 1).
// Everything here is pure; extract-pdf.ts is the only file that reads a PDF.
export { parseCv, type ParsedCv } from "./parse-cv";
export { parseAnswers, answersSchema, QUESTIONS, type Answers, type AnswersInput } from "./parse-answers";
export { normalizeFact, normalizeCompany, dedupeFacts, type FactKind, type ParsedFact } from "./normalize";
export { redactContacts, looksLikePhone } from "./redact";
export { splitSections } from "./sections";
export { slugify } from "./text";
export { SKILLS } from "./dictionaries/skills";
export { COLLEGES } from "./dictionaries/colleges";
export { CITIES, SECTORS, STAGE_TERMS, REMOTE_ID } from "./dictionaries/places";
