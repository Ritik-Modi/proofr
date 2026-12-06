// Test inputs built from real repo data: the fictional sample CV
// (public/sample-cv.pdf) plus a fixed set of answers, and the seed dataset
// turned into candidates exactly as the loader would store it.
import { readFileSync } from "node:fs";
import { answersSchema, parseAnswers, parseCv } from "@/lib/cv";
import { extractPdfText } from "@/lib/cv/extract-pdf";
import { readSeedFile, toRows } from "@/lib/seed";
import type { Candidate, UserFact } from "../types";

/** What the sample CV user would answer: dev tools + AI, early stage, Bengaluru or remote. */
export const SAMPLE_ANSWERS = answersSchema.parse({
  background: "Grew up in Jaipur and studied at MNIT Jaipur.",
  outsideWork: "Open source and hackathons",
  lookingFor: "Small early-stage teams building developer tools or AI products",
  sectors: ["devtools", "ai"],
  stages: ["pre-seed", "seed"],
  cities: ["bengaluru"],
  remoteOk: true,
});

export async function sampleFacts(): Promise<UserFact[]> {
  const cv = parseCv(await extractPdfText(new Uint8Array(readFileSync("public/sample-cv.pdf"))));
  return [...cv.facts, ...parseAnswers(SAMPLE_ANSWERS)];
}

export async function seedCandidates(): Promise<Candidate[]> {
  const startups = await readSeedFile();
  return startups.flatMap((s) => {
    const { startup, people } = toRows(s);
    return people.map<Candidate>((p) => ({
      person: { id: `${s.slug}/${p.fullName}`, fullName: p.fullName, role: p.role, isTechnical: p.isTechnical },
      startup: {
        name: startup.name,
        city: startup.city,
        sectors: startup.sectors,
        stage: startup.stage,
        techStack: startup.techStack,
        hiringSignal: startup.hiringSignal,
        remoteOk: startup.remoteOk,
        foundedYear: startup.foundedYear,
        sources: startup.sources,
      },
      experiences: p.experiences,
    }));
  });
}

/** A minimal candidate for unit tests; override what the test is about. */
export function candidate(over: { person?: Partial<Candidate["person"]>; startup?: Partial<Candidate["startup"]>; experiences?: Candidate["experiences"] } = {}): Candidate {
  return {
    person: { id: "p1", fullName: "Test Founder", role: "Founder", isTechnical: false, ...over.person },
    startup: {
      name: "Example Co",
      city: "bengaluru",
      sectors: [],
      stage: null,
      techStack: [],
      hiringSignal: null,
      remoteOk: false,
      foundedYear: 2024,
      sources: [{ url: "https://example.com/about", note: "About page" }],
      ...over.startup,
    },
    experiences: over.experiences ?? [],
  };
}

export const fact = (kind: UserFact["kind"], value: string, normalized: string): UserFact => ({ kind, value, normalized });
