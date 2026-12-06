// `pnpm smoke [BASE_URL]`: runs the whole 5-step flow over HTTP against a
// running app (local `pnpm dev`/`pnpm start` or the Vercel URL) as a brand-new
// anonymous session, and exits non-zero on the first failure.
//
//   1. Background: download /sample-cv.pdf from the app, upload it, answers, confirm
//   2. Find people: compute + list matches
//   3. Profile: open the top founder (checks email masking)
//   4. Drafts: draft the top 2, test send the first one
//   5. Pipeline: mark it sent, check progress
//
// Mail: the only message it can cause is the app's own guarded test send, and
// only when the app reports the Ethereal transport (never delivers, gives a
// preview link). With any other transport the send is skipped. It never sends
// a recipient: the app's test-send route has no recipient parameter.
//
// Options (env): BASE_URL (or first arg, default http://localhost:3000),
// SMOKE_EXPECT_MASKED=1 to fail unless guessed emails are masked (hosted).
// Each run leaves one session's rows behind; docs/DEPLOY.md shows how to wipe them.

const BASE_URL = (process.argv[2] ?? process.env.BASE_URL ?? "http://localhost:3000").replace(/\/+$/, "");
const EXPECT_MASKED = process.env.SMOKE_EXPECT_MASKED === "1";
const TIMEOUT_MS = 60_000;

let cookie = "";

class SmokeError extends Error {}

function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw new SmokeError(message);
}

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = {};
  if (cookie) headers.cookie = cookie;
  let payload: BodyInit | undefined;
  if (body instanceof FormData) payload = body;
  else if (body !== undefined) {
    headers["content-type"] = "application/json";
    payload = JSON.stringify(body);
  }
  const res = await fetch(BASE_URL + path, { method, headers, body: payload, redirect: "manual", signal: AbortSignal.timeout(TIMEOUT_MS) });
  // Keep the session cookie the proxy sets on the first request.
  const sid = res.headers.getSetCookie().find((c) => c.startsWith("proofr_sid="));
  if (sid) cookie = sid.split(";")[0];
  const text = await res.text();
  check(res.ok, `${method} ${path} → ${res.status}: ${text.slice(0, 300)}`);
  try {
    return JSON.parse(text) as T;
  } catch {
    return text as T;
  }
}

type Step = { name: string; run: () => Promise<string> };
const state: {
  topPersonId?: string;
  drafts?: { id: string; person: { fullName: string }; startup: { name: string }; outreach: { id: string; status: string } | null }[];
  sent?: boolean;
} = {};

const steps: Step[] = [
  {
    name: "app is up and sets a session cookie",
    async run() {
      const html = await call<string>("GET", "/");
      check(typeof html === "string" && html.includes("<html"), "GET / did not return HTML");
      check(cookie, "no proofr_sid cookie on the first response");
      return "landing page 200";
    },
  },
  {
    name: "step 1: upload the sample CV",
    async run() {
      const res = await fetch(`${BASE_URL}/sample-cv.pdf`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
      check(res.ok, `GET /sample-cv.pdf → ${res.status} (sample CV missing from the deployment)`);
      const pdf = await res.blob();
      const form = new FormData();
      form.set("file", new File([pdf], "sample-cv.pdf", { type: "application/pdf" }));
      const r = await call<{ profile: { fullName: string | null }; facts: { kind: string; source: string }[] }>("POST", "/api/profile/cv", form);
      const cv = r.facts.filter((f) => f.source === "cv");
      check(cv.length >= 5, `only ${cv.length} facts read from the sample CV`);
      for (const kind of ["education", "company", "skill"]) check(cv.some((f) => f.kind === kind), `no ${kind} fact read from the sample CV`);
      return `${(pdf.size / 1024).toFixed(0)} KB PDF, ${cv.length} facts, name "${r.profile.fullName}"`;
    },
  },
  {
    name: "step 1: answers",
    async run() {
      const r = await call<{ facts: { source: string }[] }>("POST", "/api/profile/answers", {
        background: "Full-stack engineer, built payments dashboards at Razorpay",
        outsideWork: "I play competitive chess and write a small dev blog",
        lookingFor: "An early-stage dev tools or AI startup where I can ship product",
        sectors: ["devtools", "ai"],
        stages: ["seed"],
        cities: ["bengaluru"],
        remoteOk: true,
      });
      const n = r.facts.filter((f) => f.source === "answer").length;
      check(n > 0, "answers produced no facts");
      return `${n} facts from answers`;
    },
  },
  {
    name: "step 1: confirm facts",
    async run() {
      const r = await call<{ facts: { confirmed: boolean }[] }>("PUT", "/api/profile/facts", { confirm: true });
      check(r.facts.length > 0 && r.facts.every((f) => f.confirmed), "not every fact is confirmed after confirm");
      return `${r.facts.length} facts confirmed`;
    },
  },
  {
    name: "step 2: rank founders",
    async run() {
      const c = await call<{ count: number }>("POST", "/api/matches/compute");
      check(c.count > 0, "compute ranked 0 founders (is the database seeded?)");
      const list = await call<{ total: number; items: { personId: string; rank: number; reason: string; person: { fullName: string }; startup: { name: string } }[] }>("GET", "/api/matches");
      check(list.items.length > 0, "GET /api/matches returned no items");
      check(list.items.every((i) => i.reason.trim()), "a match has an empty reason");
      const top = list.items[0];
      check(top.rank === 1, "first item is not rank 1");
      state.topPersonId = top.personId;
      return `${list.total} ranked; #1 ${top.person.fullName} (${top.startup.name}): "${top.reason}"`;
    },
  },
  {
    name: "step 3: open the top founder's profile",
    async run() {
      const p = await call<{ person: { fullName: string }; match: unknown; emailCandidates: { masked: boolean; items: { address: string }[] } }>(
        "GET",
        `/api/people/${state.topPersonId}`,
      );
      check(p.match, "profile has no match block");
      const ec = p.emailCandidates;
      if (EXPECT_MASKED) {
        check(ec.masked, "email candidates are not masked (expected HOSTED=1 or production)");
        check(ec.items.every((c) => /^.\*{4}@/.test(c.address)), "a candidate address is not masked");
      }
      check(ec.items.length > 0, "no email candidates (run `pnpm emails:find` against this database)");
      return `${p.person.fullName}: ${ec.items.length} email candidates, ${ec.masked ? "masked" : "NOT masked"} (e.g. ${ec.items[0].address})`;
    },
  },
  {
    name: "step 4: draft the top 2",
    async run() {
      const r = await call<{ items: NonNullable<typeof state.drafts> }>("POST", "/api/drafts", { top: 2 });
      check(r.items.length >= 2, `expected 2 drafts, got ${r.items.length}`);
      state.drafts = r.items;
      check(r.items.every((d) => d.outreach?.status === "drafted"), "a new draft has no `drafted` outreach row");
      return r.items.map((d) => `${d.person.fullName} (${d.startup.name})`).join(", ");
    },
  },
  {
    name: "step 4: test send to yourself (Ethereal only)",
    async run() {
      const d = await call<{ testSend: { enabled: boolean; transport: string; recipient: string | null; reason: string | null } }>("GET", "/api/drafts");
      const ts = d.testSend;
      if (!ts.enabled) return `SKIPPED: test send disabled on this app (${ts.reason})`;
      if (ts.transport !== "ethereal") return `SKIPPED: transport is ${ts.transport}; the smoke test only sends via Ethereal`;
      const draft = state.drafts![0];
      const r = await call<{ send: { transport: string; recipient: string; previewUrl: string | null; subject: string }; draft: { outreach: { status: string } | null } }>(
        "POST",
        `/api/drafts/${draft.id}/test-send`,
      );
      check(r.send.transport === "ethereal", `sent via ${r.send.transport}, expected ethereal`);
      check(r.send.subject.startsWith("[TEST]"), "subject lacks the [TEST] prefix");
      check(r.send.previewUrl, "Ethereal returned no preview URL");
      check(r.draft.outreach?.status === "test_sent", `outreach status is ${r.draft.outreach?.status}, expected test_sent`);
      state.sent = true;
      return `to ${r.send.recipient}, preview ${r.send.previewUrl}`;
    },
  },
  {
    name: "step 5: pipeline status change",
    async run() {
      const draft = state.drafts![0];
      const r = await call<{ item: { status: string }; events: { type: string }[] }>("PATCH", `/api/outreach/${draft.outreach!.id}`, { status: "sent" });
      check(r.item.status === "sent", `status is ${r.item.status}, expected sent`);
      check(r.events.some((e) => e.type === "marked_sent"), "no marked_sent event");
      const list = await call<{ items: { id: string; status: string }[] }>("GET", "/api/outreach");
      check(list.items.some((i) => i.id === draft.outreach!.id && i.status === "sent"), "row not `sent` in GET /api/outreach");
      return `${list.items.length} rows in the pipeline, one marked sent`;
    },
  },
  {
    name: "progress: all steps done",
    async run() {
      const p = await call<{ steps: { id: string; done: boolean }[] }>("GET", "/api/progress");
      const notDone = p.steps.filter((s) => !s.done && (state.sent || s.id !== "drafts")).map((s) => s.id);
      check(notDone.length === 0, `steps not done: ${notDone.join(", ")}`);
      return p.steps.map((s) => `${s.id} ${s.done ? "✓" : "-"}`).join(", ");
    },
  },
  {
    name: "pages render",
    async run() {
      const paths = ["/start", "/people", `/people/${state.topPersonId}`, "/drafts", "/pipeline", "/data"];
      for (const p of paths) await call<string>("GET", p);
      return paths.join(" ");
    },
  },
];

async function main() {
  console.log(`Smoke test against ${BASE_URL}${EXPECT_MASKED ? " (expect masked emails)" : ""}\n`);
  const started = Date.now();
  for (const [i, step] of steps.entries()) {
    const t = Date.now();
    try {
      const detail = await step.run();
      console.log(`✓ ${i + 1}. ${step.name} (${Date.now() - t} ms)\n    ${detail}`);
    } catch (err) {
      console.error(`✗ ${i + 1}. ${step.name}\n    ${err instanceof Error ? err.message : String(err)}`);
      if (!(err instanceof SmokeError) && err instanceof Error && err.cause) console.error("    cause:", err.cause);
      process.exit(1);
    }
  }
  const sid = cookie.split("=")[1];
  console.log(`\nAll ${steps.length} checks passed in ${((Date.now() - started) / 1000).toFixed(1)} s. Session ${sid} (wipe: see docs/DEPLOY.md).`);
}

main();
