// zod schema for data/seed/startups.json (PLAN.md section 5). The seed loader
// and the dataset test both parse the file with this, so a bad edit to the
// JSON fails `pnpm test` before it can reach the database.
import { z } from "zod";
import { STAGES } from "@/db/schema";
import { CITIES, SECTORS } from "@/lib/cv";

const cityIds = CITIES.map((c) => c.id) as [string, ...string[]];
const sectorIds = SECTORS.map((s) => s.id) as [string, ...string[]];

const url = z.url({ protocol: /^https$/ });
const year = z.number().int().min(1950).max(2030);

/** Free-mail domains: a founder's personal inbox is never stored. */
export const PERSONAL_EMAIL_DOMAINS = [
  "gmail.com",
  "googlemail.com",
  "yahoo.com",
  "yahoo.co.in",
  "outlook.com",
  "hotmail.com",
  "live.com",
  "icloud.com",
  "me.com",
  "proton.me",
  "protonmail.com",
  "rediffmail.com",
];

export const sourceSchema = z.object({
  url,
  note: z.string().min(1).optional(),
});

export const experienceSchema = z.object({
  kind: z.enum(["work", "education"]),
  org: z.string().min(1),
  title: z.string().min(1).optional(),
  start_year: year.optional(),
  end_year: year.optional(),
  /** The page this fact was read from. Required: no unsourced facts. */
  source_url: url,
});

export const founderSchema = z.object({
  full_name: z.string().min(2),
  role: z.string().min(1),
  is_technical: z.boolean(),
  /** One short paraphrased sentence, or null when the page gave nothing to paraphrase. */
  bio: z.string().min(1).max(200).nullable(),
  experiences: z.array(experienceSchema),
  public_urls: z
    .object({ company_page: url })
    .catchall(url)
    .describe("company_page plus optional x, github, personal_site"),
  /** Only a work address the founder or company printed on a public page. */
  public_email: z
    .email()
    .refine((e) => !PERSONAL_EMAIL_DOMAINS.includes(e.split("@")[1]!.toLowerCase()), "personal email domains are not stored")
    .nullable(),
});

export const startupSchema = z
  .object({
    slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
    name: z.string().min(1),
    domain: z.string().regex(/^[a-z0-9.-]+\.[a-z]{2,}$/),
    website: url,
    city: z.enum(cityIds),
    sectors: z.array(z.enum(sectorIds)).min(1),
    stage: z.enum(STAGES).nullable(),
    stage_basis: z.string().min(1).nullable(),
    founded_year: year.nullable(),
    team_size: z.enum(["1-10", "11-50", "51-200", "200+"]).nullable(),
    tech_stack: z.array(z.string().min(1)),
    hiring_signal: z.string().min(1).nullable(),
    remote_ok: z.boolean(),
    why_me: z.string().min(1),
    generic_email: z.email().nullable(),
    one_liner: z.string().min(1),
    yc_batch: z.string().min(1).nullable(),
    sources: z.array(sourceSchema).min(1),
    verified_at: z.iso.date(),
    founders: z.array(founderSchema).min(1).max(3),
  })
  .refine((s) => (s.stage === null) === (s.stage_basis === null), {
    message: "stage and stage_basis must both be set or both be null",
    path: ["stage_basis"],
  });

export const seedFileSchema = z.array(startupSchema).superRefine((list, ctx) => {
  const seen = new Set<string>();
  for (const [i, s] of list.entries()) {
    if (seen.has(s.slug)) ctx.addIssue({ code: "custom", message: `duplicate slug ${s.slug}`, path: [i, "slug"] });
    seen.add(s.slug);
  }
});

export type SeedStartup = z.infer<typeof startupSchema>;
export type SeedFounder = z.infer<typeof founderSchema>;
export type SeedExperience = z.infer<typeof experienceSchema>;
