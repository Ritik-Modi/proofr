import { getTableName } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import * as schema from "../schema";

describe("schema", () => {
  it("defines every table from PLAN.md section 3", () => {
    const tables = [
      schema.profiles,
      schema.profileFacts,
      schema.startups,
      schema.people,
      schema.experiences,
      schema.emailCandidates,
      schema.matches,
      schema.drafts,
      schema.outreach,
      schema.outreachEvents,
    ].map(getTableName);
    expect(tables).toEqual([
      "profiles",
      "profile_facts",
      "startups",
      "people",
      "experiences",
      "email_candidates",
      "matches",
      "drafts",
      "outreach",
      "outreach_events",
    ]);
  });
});
