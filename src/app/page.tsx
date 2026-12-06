// Landing: what Common Ground does in four steps, then into /start.
import Link from "next/link";
import { ArrowRight, Database, FileUp, KanbanSquare, Mail, ShieldCheck, Users } from "lucide-react";
import { getDb } from "@/db";
import { people, startups } from "@/db/schema";
import { Logo } from "@/components/shell/logo";
import { Button } from "@/components/ui/button";

// Shows live dataset counts.
export const dynamic = "force-dynamic";

const STEPS = [
  {
    icon: FileUp,
    title: "Add your background",
    text: "Upload a CV (or try the sample) and answer three questions. You confirm every fact we read before it is used.",
  },
  {
    icon: Users,
    title: "Find founders",
    text: "Founders of Indian startups, ranked by what you share: college, past company, stack, sector, city. Each reason links to its source.",
  },
  {
    icon: Mail,
    title: "Review and send",
    text: "A short email built only from those shared facts, with the facts listed beside it. Edit it, then send a test to yourself.",
  },
  {
    icon: KanbanSquare,
    title: "Track",
    text: "A board of who you contacted and what happened next: sent, replied, follow-up due, meeting booked.",
  },
];

export default async function Home() {
  const db = getDb();
  const [startupCount, founderCount] = await Promise.all([db.$count(startups), db.$count(people)]);

  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col px-6 py-8">
      <header className="flex items-center gap-2.5">
        <Logo className="size-8" />
        <span className="text-base font-semibold tracking-tight">Common Ground</span>
      </header>

      <section className="py-16 sm:py-20">
        <p className="mb-3 text-sm font-medium text-primary">Cold email for Indian startups, without the cold part</p>
        <h1 className="max-w-3xl text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
          Find the founders you have something in common with, and write to them about it.
        </h1>
        <p className="mt-4 max-w-2xl text-lg text-muted-foreground">
          {startupCount} early-stage Indian startups and {founderCount} founders, hand-curated from public pages that allow it. Every
          connection and every line of every email traces back to a fact you confirmed and a page you can open.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Button size="lg" asChild>
            <Link href="/start">
              Get started <ArrowRight />
            </Link>
          </Button>
          <Button size="lg" variant="outline" asChild>
            <Link href="/data">
              <Database /> Browse the data
            </Link>
          </Button>
        </div>
      </section>

      <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {STEPS.map(({ icon: Icon, title, text }, i) => (
          <li key={title} className="rounded-xl border bg-card p-5">
            <div className="mb-3 flex items-center gap-2">
              <span className="flex size-7 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
                {i + 1}
              </span>
              <Icon className="size-4 text-muted-foreground" aria-hidden />
            </div>
            <h2 className="font-medium">{title}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{text}</p>
          </li>
        ))}
      </ol>

      <p className="mt-10 flex items-start gap-2 text-sm text-muted-foreground">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-emerald-600" aria-hidden />
        Nothing is ever emailed to a founder. Test sends go only to your own allowlisted address, and guessed founder addresses are never a
        send target.
      </p>
      <footer className="mt-auto pt-10 text-xs text-muted-foreground">No sign-up: your work is kept in an anonymous session cookie on this browser.</footer>
    </main>
  );
}
