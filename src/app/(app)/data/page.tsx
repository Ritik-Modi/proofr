import { StartupTable, type Labels } from "@/components/data/startup-table";
import { PageHeader } from "@/components/shell/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CITIES, SECTORS, SKILLS, STAGE_TERMS } from "@/lib/cv";
import { getExplorerData } from "@/lib/data/explorer";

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
        <Card>
          <CardContent className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <Stat value={totals.startups} label="startups" />
            <Stat value={totals.founders} label="founders" />
            <Stat value={totals.technicalFounders} label="technical founders" />
            <Stat value={totals.facts} label="sourced past roles and degrees" />
          </CardContent>
        </Card>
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
        <Card className="border-dashed">
          <CardHeader>
            <CardTitle>No startups yet</CardTitle>
            <CardDescription>
              Run <code>pnpm db:seed</code> to load <code>data/seed/startups.json</code>.
            </CardDescription>
          </CardHeader>
        </Card>
      )}
    </>
  );
}
