import { StartupTable, type Labels } from "@/components/data/startup-table";
import { Database } from "lucide-react";
import { EmptyState } from "@/components/shell/empty-state";
import { PageHeader } from "@/components/shell/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CITIES, SECTORS, SKILLS, STAGE_TERMS } from "@/lib/cv";
import { getExplorerData } from "@/lib/data/explorer";
import { BandBadge } from "@/components/people/email-candidates";
import { BANDS } from "@/lib/emailfind/score";
import type { EmailStats } from "@/lib/emailfind/stats";

export const metadata = { title: "Data" };

// Reads the database on every request (and keeps `next build` DB-free).
export const dynamic = "force-dynamic";

const toMap = (xs: { id: string; name: string }[]) => Object.fromEntries(xs.map((x) => [x.id, x.name]));
const labels: Labels = { city: toMap(CITIES), sector: toMap(SECTORS), stage: toMap(STAGE_TERMS), skill: toMap(SKILLS) };

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div>
      <div className="text-2xl font-semibold tabular-nums">{value}</div>
      <div className="text-xs text-muted-foreground">{label}</div>
    </div>
  );
}

const PROVIDERS: [keyof EmailStats["providers"], string][] = [
  ["google", "Google Workspace"],
  ["microsoft", "Microsoft 365"],
  ["zoho", "Zoho"],
  ["other", "Other"],
  ["none", "No MX"],
  ["unknown", "Lookup failed"],
];

function EmailCard({ s }: { s: EmailStats }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Founder emails</CardTitle>
        <CardDescription>
          {s.candidates
            ? `${s.candidates} candidate addresses for ${s.founders} founders, from name patterns and one MX lookup per domain. None is SMTP-probed, so catch-all is unknown, and none is ever a send target.`
            : "Not looked up yet. Run pnpm emails:find."}
        </CardDescription>
      </CardHeader>
      {s.candidates > 0 && (
        <CardContent className="space-y-3 text-sm">
          <div>
            <div className="mb-1 text-xs text-muted-foreground">Founders by best candidate</div>
            <div className="flex flex-wrap gap-3">
              {BANDS.map((b) => (
                <span key={b} className="flex items-center gap-1.5">
                  <BandBadge band={b} />
                  <span className="font-medium tabular-nums">{s.foundersByBand[b]}</span>
                </span>
              ))}
            </div>
          </div>
          <div>
            <div className="mb-1 text-xs text-muted-foreground">
              Mail provider ({s.domainsWithMx} of {s.domains} domains have MX)
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1">
              {PROVIDERS.filter(([p]) => s.providers[p] > 0 || p === "google" || p === "microsoft" || p === "zoho").map(([p, label]) => (
                <span key={p}>
                  {label} <span className="font-medium tabular-nums">{s.providers[p]}</span>
                </span>
              ))}
            </div>
          </div>
        </CardContent>
      )}
    </Card>
  );
}

export default async function DataPage() {
  const data = await getExplorerData();
  const { totals, sourcePages } = data;
  const verifiedOn = data.startups.map((s) => s.verifiedAt).filter(Boolean).sort().at(-1);

  return (
    <>
      <PageHeader
        title="Data"
        description="The hand-curated database of Indian startups and founders the tool recommends from. Every fact links to the page it came from."
      />

      <div className="mb-6 grid gap-4 lg:grid-cols-[1fr_1.4fr]">
        <div className="space-y-4">
          <Card>
            <CardContent className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <Stat value={totals.startups} label="startups" />
              <Stat value={totals.founders} label="founders" />
              <Stat value={totals.technicalFounders} label="technical founders" />
              <Stat value={totals.facts} label="sourced past roles and degrees" />
            </CardContent>
          </Card>
          <EmailCard s={data.emails} />
        </div>
        <Card>
          <CardHeader>
            <CardTitle>How this was sourced</CardTitle>
            <CardDescription>
              {sourcePages.yc} YC company pages, {sourcePages.own_site} startup-site pages, {sourcePages.news} funding
              articles and {sourcePages.github} GitHub orgs, read one page at a time{verifiedOn ? ` (last verified ${verifiedOn})` : ""}.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-muted-foreground">
            <p>
              Candidates came from YC company pages, startups&apos; own about pages and funding news. Each was scored 0 to 2 on
              stack fit, domain fit, founder-track signal, recent momentum and location, and only startups with an India
              HQ or India engineering team, founded 2019 or later, below Series B, with named founders were kept. The full
              sheet, including the ones dropped and why, is in <code>data/seed/selection.csv</code>.
            </p>
            <p>
              Founder names, roles, past companies and colleges are only taken from a page we opened; bios are
              paraphrased. Stage is shown only when a page names the round, or for brand-new YC companies with no later
              round (hover a stage to see why). No LinkedIn, Wellfound, Crunchbase or other login-gated or scraping-restricted
              sources, and no phone numbers, personal emails or photos.
            </p>
          </CardContent>
        </Card>
      </div>

      {data.startups.length ? (
        <StartupTable startups={data.startups} labels={labels} />
      ) : (
        <EmptyState icon={Database} title="No startups yet">
          Run <code>pnpm db:seed</code> to load <code>data/seed/startups.json</code>.
        </EmptyState>
      )}
    </>
  );
}
