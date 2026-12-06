// Skills by dictionary. Strict aliases count anywhere in the CV (a skill used
// in a project is still a skill); loose aliases ("next", "express", "go")
// only count inside the Skills section, where they can't be ordinary words.
import { SKILLS, type SkillEntry } from "./dictionaries/skills";
import { matchEntries } from "./text";

export function extractSkills(fullText: string, skillsLines: string[]): SkillEntry[] {
  const strict = matchEntries(fullText, SKILLS);
  const loose = matchEntries(skillsLines.join("\n"), SKILLS, (s) => [...s.aliases, ...(s.looseAliases ?? [])]);
  const seen = new Set(strict.map((s) => s.id));
  return [...strict, ...loose.filter((s) => !seen.has(s.id))];
}
