// Display names for dictionary ids (the `normalized` vocabulary shared by
// profile facts and the startup database).
import { CITIES, COLLEGES, SECTORS, SKILLS, STAGE_TERMS } from "@/lib/cv";

const toMap = (xs: readonly { id: string; name: string }[]) => new Map(xs.map((x) => [x.id, x.name]));
const SKILL_NAMES = toMap(SKILLS);
const SECTOR_NAMES = toMap(SECTORS);
const CITY_NAMES = toMap(CITIES);
const STAGE_NAMES = toMap(STAGE_TERMS);
const COLLEGE_CITY = new Map(COLLEGES.map((c) => [c.id, c.city]));

export const skillName = (id: string) => SKILL_NAMES.get(id) ?? id;
export const sectorName = (id: string) => SECTOR_NAMES.get(id) ?? id;
/** College cities like "pilani" are not all in CITIES, so unknown ids are title-cased. */
export const cityName = (id: string) =>
  CITY_NAMES.get(id) ?? id.replace(/(^|-)([a-z])/g, (_, sep: string, c: string) => (sep ? " " : "") + c.toUpperCase());
export const stageName = (id: string) => STAGE_NAMES.get(id) ?? id;

/** City id of a known college, or undefined for colleges not in the dictionary. */
export const collegeCity = (id: string) => COLLEGE_CITY.get(id);
