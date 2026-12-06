"use client";

// /start: three steps on the left (CV, questions, confirm), the live
// "What we read" panel on the right. Every action calls the profile API and
// replaces the local state with what the server returns.
import { useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, CircleCheck, ClipboardPaste, FileText, FileUp, LoaderCircle, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { CITIES, REMOTE_ID, SECTORS, STAGE_TERMS } from "@/lib/cv/dictionaries/places";
import { QUESTIONS, type AnswersInput } from "@/lib/cv/parse-answers";
import type { FactEditsInput, ProfileState } from "@/lib/profile/types";
import { cn } from "@/lib/utils";
import * as api from "./api";
import { FactsPanel } from "./facts-panel";

const MAX_BYTES = 4 * 1024 * 1024;
const PICK_CITIES = ["bengaluru", "mumbai", "delhi", "gurugram", "noida", "hyderabad", "pune", "chennai", "jaipur"];

type Step = 1 | 2 | 3;

function StepCard({
  n,
  step,
  title,
  description,
  done,
  onOpen,
  children,
}: {
  n: Step;
  step: Step;
  title: string;
  description: string;
  done: boolean;
  onOpen: () => void;
  children: React.ReactNode;
}) {
  const open = n === step;
  return (
    <Card className={cn("transition-shadow", open && "ring-2 ring-primary/10")}>
      <CardHeader className="cursor-pointer" onClick={onOpen}>
        <CardTitle className="flex items-center gap-2 text-base">
          <span
            className={cn(
              "flex size-6 items-center justify-center rounded-full border text-xs",
              done ? "border-emerald-600 bg-emerald-600 text-white" : open ? "border-primary" : "text-muted-foreground",
            )}
          >
            {done ? <CircleCheck className="size-4" /> : n}
          </span>
          {title}
        </CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      {open && <CardContent>{children}</CardContent>}
    </Card>
  );
}

function Toggle({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={cn(
        "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
        on ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted",
      )}
    >
      {children}
    </button>
  );
}

function toggle(list: string[], id: string) {
  return list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
}

type AnswersForm = Required<Omit<AnswersInput, "remoteOk">> & { remoteOk: boolean };

function initialAnswers(saved: Record<string, unknown> | null): AnswersForm {
  const a = (saved ?? {}) as Partial<AnswersForm>;
  return {
    background: a.background ?? "",
    outsideWork: a.outsideWork ?? "",
    lookingFor: a.lookingFor ?? "",
    sectors: a.sectors ?? [],
    stages: a.stages ?? [],
    cities: a.cities ?? [],
    remoteOk: a.remoteOk ?? false,
  };
}

export function StartFlow({ initial }: { initial: ProfileState }) {
  const [state, setState] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState<Step>(initial.profile.hasCv ? (initial.profile.answers ? 3 : 2) : 1);
  const [pasting, setPasting] = useState(false);
  const [pasted, setPasted] = useState("");
  const [answers, setAnswers] = useState(() => initialAnswers(initial.profile.answers));
  const fileInput = useRef<HTMLInputElement>(null);

  const { profile, facts } = state;
  const confirmed = facts.length > 0 && facts.every((f) => f.confirmed) && Boolean(profile.onboardedAt);

  async function run(action: () => Promise<ProfileState>, success?: string, next?: Step) {
    setBusy(true);
    try {
      setState(await action());
      if (success) toast.success(success);
      if (next) setStep(next);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  function upload(file: File | undefined) {
    if (!file) return;
    if (file.size > MAX_BYTES) return void toast.error("The PDF is larger than 4 MB.");
    void run(() => api.uploadCv(file), `Read ${file.name}`, 2);
  }

  async function trySample() {
    const res = await fetch("/sample-cv.pdf");
    const blob = await res.blob();
    upload(new File([blob], "sample-cv.pdf", { type: "application/pdf" }));
  }

  const editFacts = (edits: FactEditsInput) => void run(() => api.editFacts(edits));
  const cvFacts = facts.filter((f) => f.source === "cv").length;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]">
      <div className="space-y-4">
        <StepCard
          n={1}
          step={step}
          onOpen={() => setStep(1)}
          done={profile.hasCv}
          title="Add your CV"
          description="A PDF up to 4 MB, or paste the text. We drop phone numbers and emails before reading it."
        >
          <div className="space-y-4">
            {profile.hasCv && (
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <FileText className="size-4" />
                Using {profile.cvFilename ?? "pasted text"}
                {profile.fullName ? ` (${profile.fullName})` : ""}. {cvFacts} facts read. Upload again to replace it.
              </p>
            )}
            {!pasting ? (
              <div
                className="flex flex-col items-center gap-3 rounded-lg border border-dashed p-6 text-center"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  upload(e.dataTransfer.files[0]);
                }}
              >
                <FileUp className="size-6 text-muted-foreground" />
                <p className="text-sm text-muted-foreground">Drop your CV here, or</p>
                <div className="flex flex-wrap justify-center gap-2">
                  <Button disabled={busy} onClick={() => fileInput.current?.click()}>
                    {busy ? <LoaderCircle className="animate-spin" /> : <FileUp />} Choose PDF
                  </Button>
                  <Button variant="outline" disabled={busy} onClick={() => void trySample()}>
                    <Sparkles /> Try sample CV
                  </Button>
                  <Button variant="ghost" disabled={busy} onClick={() => setPasting(true)}>
                    <ClipboardPaste /> Paste text instead
                  </Button>
                </div>
                <input
                  ref={fileInput}
                  type="file"
                  accept="application/pdf,.pdf"
                  className="hidden"
                  onChange={(e) => {
                    upload(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
              </div>
            ) : (
              <form
                className="space-y-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  void run(() => api.pasteCv(pasted), "Read your pasted CV", 2);
                }}
              >
                <Label htmlFor="cv-text">CV text</Label>
                <Textarea
                  id="cv-text"
                  rows={10}
                  value={pasted}
                  maxLength={50_000}
                  onChange={(e) => setPasted(e.target.value)}
                  placeholder={"Your Name\nEducation\nB.Tech CSE, ... University\nExperience\nIntern at ...\nSkills\nTypeScript, React, ..."}
                />
                <div className="flex gap-2">
                  <Button type="submit" disabled={busy || pasted.trim().length < 30}>
                    Read this
                  </Button>
                  <Button type="button" variant="ghost" onClick={() => setPasting(false)}>
                    Upload a PDF instead
                  </Button>
                </div>
              </form>
            )}
            <button type="button" className="text-xs text-muted-foreground underline" onClick={() => setStep(2)}>
              Skip, I&apos;ll add facts by hand
            </button>
          </div>
        </StepCard>

        <StepCard
          n={2}
          step={step}
          onOpen={() => setStep(2)}
          done={Boolean(profile.answers)}
          title="A few questions"
          description="What a CV doesn't say: where you're from, what you do for fun, what you're looking for."
        >
          <form
            className="space-y-5"
            onSubmit={(e) => {
              e.preventDefault();
              void run(() => api.saveAnswers(answers), "Answers saved", 3);
            }}
          >
            <div className="space-y-1.5">
              <Label htmlFor="q-background">{QUESTIONS.background}</Label>
              <Textarea
                id="q-background"
                rows={2}
                maxLength={1000}
                value={answers.background}
                onChange={(e) => setAnswers({ ...answers, background: e.target.value })}
                placeholder="Grew up in Kota, studying B.Tech at JECRC University in Jaipur"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="q-outside">{QUESTIONS.outsideWork}</Label>
              <Textarea
                id="q-outside"
                rows={2}
                maxLength={1000}
                value={answers.outsideWork}
                onChange={(e) => setAnswers({ ...answers, outsideWork: e.target.value })}
                placeholder="Run a coding club, play chess, write about developer tools"
              />
            </div>
            <div className="space-y-3">
              <Label>{QUESTIONS.lookingFor}</Label>
              <div>
                <p className="mb-1.5 text-xs text-muted-foreground">Sectors</p>
                <div className="flex flex-wrap gap-1.5">
                  {SECTORS.map((s) => (
                    <Toggle key={s.id} on={answers.sectors.includes(s.id)} onClick={() => setAnswers({ ...answers, sectors: toggle(answers.sectors, s.id) })}>
                      {s.name}
                    </Toggle>
                  ))}
                </div>
              </div>
              <div>
                <p className="mb-1.5 text-xs text-muted-foreground">Stage</p>
                <div className="flex flex-wrap gap-1.5">
                  {STAGE_TERMS.map((s) => (
                    <Toggle key={s.id} on={answers.stages.includes(s.id)} onClick={() => setAnswers({ ...answers, stages: toggle(answers.stages, s.id) })}>
                      {s.name}
                    </Toggle>
                  ))}
                </div>
              </div>
              <div>
                <p className="mb-1.5 text-xs text-muted-foreground">City</p>
                <div className="flex flex-wrap gap-1.5">
                  {CITIES.filter((c) => PICK_CITIES.includes(c.id)).map((c) => (
                    <Toggle key={c.id} on={answers.cities.includes(c.id)} onClick={() => setAnswers({ ...answers, cities: toggle(answers.cities, c.id) })}>
                      {c.name}
                    </Toggle>
                  ))}
                  <Toggle on={answers.remoteOk} onClick={() => setAnswers({ ...answers, remoteOk: !answers.remoteOk })}>
                    {CITIES.find((c) => c.id === REMOTE_ID)?.name}
                  </Toggle>
                </div>
              </div>
              <Textarea
                rows={2}
                maxLength={1000}
                value={answers.lookingFor}
                onChange={(e) => setAnswers({ ...answers, lookingFor: e.target.value })}
                placeholder="Anything else? e.g. small seed-stage teams building AI tools for developers"
                aria-label="Anything else about the startup you want to join"
              />
            </div>
            <Button type="submit" disabled={busy}>
              {busy && <LoaderCircle className="animate-spin" />} Save answers <ArrowRight />
            </Button>
          </form>
        </StepCard>

        <StepCard
          n={3}
          step={step}
          onOpen={() => setStep(3)}
          done={confirmed}
          title="Confirm what we read"
          description="Fix or remove anything wrong in the panel, add what we missed, then confirm. Matching only uses confirmed facts."
        >
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              {facts.length
                ? `${facts.length} facts: ${cvFacts} from your CV, ${facts.length - cvFacts} from your answers and edits.`
                : "Nothing yet. Add a CV, answer the questions or add facts by hand."}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <Button disabled={busy || !facts.length || confirmed} onClick={() => editFacts({ confirm: true })}>
                <CircleCheck /> {confirmed ? "Confirmed" : "Confirm these facts"}
              </Button>
              {confirmed && (
                <Button variant="outline" asChild>
                  <Link href="/people">
                    Find people <ArrowRight />
                  </Link>
                </Button>
              )}
            </div>
          </div>
        </StepCard>
      </div>

      <div className="lg:sticky lg:top-8 lg:self-start">
        <FactsPanel facts={facts} busy={busy} onEdit={editFacts} />
      </div>
    </div>
  );
}
