import { toast } from "sonner";
import confetti from "canvas-confetti";
import { useEffect, type ReactNode } from "react";
import { Link, Navigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Lock, CalendarClock, Clock, AlarmClock, ExternalLink } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { fromDbStage } from "@/lib/stageDbMapping";
import { PORTAL_STEPS, itemDueDate, stageToStep, stepState, welcomeUnlocked, type PortalStep, type StepState } from "@/lib/portalPath";
import { PortalStepFiles, type StepFile, type MyUpload } from "@/components/portal/PortalStepFiles";
import { formForItem } from "@/lib/portalForms/logic";
import logo from "@/assets/neuron-garage-logo.png";
import { usePortalPathRefresh } from "@/hooks/usePortalPathRefresh";
import { fddAccessAllowed } from "@/lib/fddPortalAccess";
import { safeMeetUrl } from "../../../supabase/functions/_shared/portalNoticeRules";

interface PathData {
  first_name: string | null;
  stage: string;
  step_dates: Record<string, string>;
  next_call: { starts_at: string; duration_minutes: number; all_day: boolean; title: string; host: string | null; meet_url?: string | null } | null;
}

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { weekday: "short", month: "long", day: "numeric", year: "numeric" });
const fmtTime = (iso: string) =>
  new Date(iso).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit", timeZoneName: "short" });

export default function PortalHome() {
  const { session, user, loading, accessChecked, role, portalCandidateId, signOut } = useAuth();
  const qc = useQueryClient();
  usePortalPathRefresh(user?.id, portalCandidateId);

  useEffect(() => {
    if (portalCandidateId) supabase.rpc("portal_mark_activated").then(() => {});
  }, [portalCandidateId]);

  const path = useQuery({
    queryKey: ["portal-path", portalCandidateId],
    enabled: !!portalCandidateId,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("portal_my_path");
      if (error) throw error;
      return data as unknown as PathData | null;
    },
  });
  const ticks = useQuery({
    queryKey: ["portal-ticks", portalCandidateId],
    enabled: !!portalCandidateId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("candidate_portal_checklist").select("step_num, item_key").eq("candidate_id", portalCandidateId ?? "");
      if (error) throw error;
      return new Set((data ?? []).map((r) => `${r.step_num}:${r.item_key}`));
    },
  });

  const fddAccess = useQuery({
    queryKey: ["portal-fdd-access", portalCandidateId, path.data?.stage],
    enabled: !!portalCandidateId,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("portal_fdd_access");
      if (error) throw error;
      return data === true;
    },
  });

  // The finished franchise agreement (Exhibit A filled in) that was emailed, with its 7-day wait.
  const agreement = useQuery({
    queryKey: ["portal-agreement", portalCandidateId],
    enabled: !!portalCandidateId,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("fa_finished_copy_status", { _candidate_id: portalCandidateId! });
      if (error) throw error;
      const copy = data?.[0] ?? null;
      if (!copy || copy.wait_over) return copy;
      // Staff can open signing early for one prospect with the compliance override.
      const overridden = await supabase.rpc("fa_wait_overridden", { _candidate_id: portalCandidateId! });
      return { ...copy, wait_overridden: overridden.data === true };
    },
  });

  const signing = useQuery({
    queryKey: ["portal-agreement-signing-status", portalCandidateId],
    enabled: !!portalCandidateId,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("portal_my_agreement_signing");
      if (error) throw error;
      return data?.[0] ?? null;
    },
  });

  const stepFiles = useQuery({
    queryKey: ["portal-step-files", portalCandidateId, path.data?.stage],
    enabled: !!portalCandidateId && !!path.data,
    queryFn: async () => {
      const { data, error } = await supabase.from("portal_step_files")
        .select("id, step_num, title, bucket_path, file_name, is_fdd").order("created_at");
      if (error) throw error;
      return (data ?? []) as StepFile[];
    },
  });
  const myUploads = useQuery({
    queryKey: ["portal-my-uploads", portalCandidateId],
    enabled: !!portalCandidateId,
    queryFn: async () => {
      const { data, error } = await supabase.from("candidate_files")
        .select("id, portal_step, file_name, created_at").eq("uploaded_by_prospect", true)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as MyUpload[];
    },
  });

  const forms = useQuery({
    queryKey: ["portal-forms", portalCandidateId],
    enabled: !!portalCandidateId,
    queryFn: async () => {
      const { data, error } = await supabase.from("candidate_portal_forms")
        .select("form_key, status, progress, reopen_reason").eq("candidate_id", portalCandidateId ?? "");
      if (error) throw error;
      return Object.fromEntries((data ?? []).map((r) => [r.form_key, r])) as FormStatusMap;
    },
  });

  const stepNow = path.data ? stageToStep(fromDbStage(path.data.stage)) : null;
  useEffect(() => {
    // FDD audit trail: note when the current FDD version first becomes available to this prospect.
    if (portalCandidateId && stepNow && stepNow >= 2 && fddAccess.data) supabase.rpc("portal_log_fdd_available").then(() => {});
  }, [portalCandidateId, stepNow, fddAccess.data]);

  const toggle = async (step: number, key: string, label: string, on: boolean) => {
    if (!portalCandidateId || !user) return;
    if (on) {
      await supabase.from("candidate_portal_checklist").insert({
        candidate_id: portalCandidateId, step_num: step, item_key: key, item_label: label, done_by: user.id,
      });
    } else {
      await supabase.from("candidate_portal_checklist").delete()
        .eq("candidate_id", portalCandidateId).eq("step_num", step).eq("item_key", key);
    }
    qc.invalidateQueries({ queryKey: ["portal-ticks", portalCandidateId] });
  };

  if (loading || (session && !accessChecked)) {
    return <div className="min-h-screen flex items-center justify-center text-sm text-muted-foreground">Loading…</div>;
  }
  if (!session) return <Navigate to="/portal/sign-in" replace state={{ from: "/portal" }} />;
  if (!portalCandidateId) return <Navigate to={role ? "/" : "/portal/sign-in"} replace />;

  const data = path.data;
  const current = data ? stageToStep(fromDbStage(data.stage)) : null;
  const closed = data && current === null;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="bg-portal-navy text-portal-navy-foreground">
        <div className="mx-auto max-w-5xl px-5 py-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <img src={logo} alt="Neuron Garage" className="h-10 w-auto rounded bg-background p-1" />
            <div>
              <div className="text-sm opacity-80">Neuron Garage</div>
              <h1 className="text-xl md:text-2xl font-extrabold tracking-wide">YOUR PATH TO OWNERSHIP</h1>
            </div>
          </div>
          <Button variant="secondary" size="sm" onClick={() => signOut()}>Sign out</Button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-5 py-8 space-y-8">
        {data?.first_name && <p className="text-lg font-semibold">Welcome, {data.first_name}!</p>}
        <div className="space-y-3">
          <p className="text-muted-foreground">
            Over the next few weeks, we’ll have five conversations, each one a step deeper than the last —
            your background and goals, how the business works, what running camp is really like.
            Between calls, you’ll have a few things to complete so the next conversation can build on the one before.
          </p>
          <p className="text-muted-foreground">
            By the end, you’ll know whether this is right for you, and we’ll know whether it’s right for us.
            Let’s start the conversation.
          </p>
        </div>


        {path.isLoading && <p className="text-sm text-muted-foreground">Loading your path…</p>}
        {path.isError && <p className="text-sm text-destructive">We couldn’t load your path. Please refresh the page.</p>}

        {closed && (
          <div className="rounded-xl border p-6 text-center space-y-2">
            <h2 className="text-lg font-semibold">This process is closed</h2>
            <p className="text-sm text-muted-foreground">
              Thank you for your time and interest in Neuron Garage. Your application process is now closed.
              If you have questions, please reach out to Skyler Bossen at 512-593-2750.
            </p>
          </div>
        )}

        {data && current !== null && (
          <>
            <NextCallCard call={data.next_call} />
            <ol className="relative">
              {PORTAL_STEPS.map((s, i) => (
                <StepRow
                  key={s.num}
                  step={s}
                  state={stepState(s.num, current)}
                  last={i === PORTAL_STEPS.length - 1}
                  date={data.step_dates?.[String(s.num)]}
                  ticked={ticks.data ?? new Set()}
                  onToggle={toggle}
                  forms={forms.data ?? {}}
                  fddUnlocked={fddAccessAllowed(fddAccess.data)}
                  nextCall={data.next_call?.starts_at ?? null}
                  files={
                    <PortalStepFiles
                      stepNum={s.num}
                      fddUnlocked={fddAccessAllowed(fddAccess.data)}
                      candidateId={portalCandidateId}
                      agreement={s.num === 2 || s.num === 5 ? agreement.data ?? null : null}
                      signing={s.num === 5 ? signing.data ?? null : null}
                      files={(stepFiles.data ?? []).filter((f) => f.step_num === s.num)}
                      uploads={(myUploads.data ?? []).filter((u) => u.portal_step === s.num)}
                      onUploaded={() => qc.invalidateQueries({ queryKey: ["portal-my-uploads", portalCandidateId] })}
                    />
                  }
                />
              ))}
            </ol>
            {welcomeUnlocked(signing.data) ? (
              <p className="flex items-center justify-center gap-2 text-center text-xl font-bold text-portal-navy" data-testid="portal-welcome-open">
                <Check className="h-6 w-6 text-success" aria-hidden /> Welcome to Neuron Garage!
              </p>
            ) : (
              <div className="text-center text-muted-foreground" data-testid="portal-welcome-locked">
                <p className="flex items-center justify-center gap-2 text-xl font-bold opacity-60">
                  <Lock className="h-5 w-5" aria-hidden /> Welcome to Neuron Garage!
                </p>
                <p className="mt-1 text-xs">Unlocks when your franchise agreement is fully signed.</p>
              </div>
            )}
          </>
        )}
      </main>

      <footer className="border-t mt-8">
        <div className="mx-auto max-w-5xl px-5 py-5 flex flex-col md:flex-row gap-2 justify-between text-xs text-muted-foreground">
          <span>Neuron Garage Franchise Support, LLC · neurongaragefranchise.com · Franchise@NeuronGarage.com</span>
          <span className="font-medium">Questions? Skyler Bossen · 512-593-2750</span>
        </div>
      </footer>
    </div>
  );
}

function NextCallCard({ call }: { call: PathData["next_call"] }) {
  return (
    <section className="rounded-xl bg-portal-navy text-portal-navy-foreground p-5 flex items-start gap-4">
      <CalendarClock className="h-7 w-7 shrink-0 text-portal-yellow" />
      {call ? (
        <div className="space-y-1">
          <div className="text-xs uppercase tracking-wider opacity-80">Your next call</div>
          <div className="text-lg font-bold">{call.title}</div>
          <div className="text-sm">
            {fmtDate(call.starts_at)}
            {!call.all_day && <> · {fmtTime(call.starts_at)}</>}
            {call.duration_minutes ? <> · {call.duration_minutes} minutes</> : null}
          </div>
          {call.host && <div className="text-sm opacity-90">With {call.host}</div>}
          {safeMeetUrl(call.meet_url) && <Button asChild variant="secondary" size="sm"><a href={safeMeetUrl(call.meet_url)} target="_blank" rel="noopener noreferrer">Join Google Meet</a></Button>}
        </div>
      ) : (
        <div>
          <div className="text-xs uppercase tracking-wider opacity-80">Your next call</div>
          <div className="text-sm mt-1">No call is scheduled yet. We’ll reach out to set one up.</div>
        </div>
      )}
    </section>
  );
}

type FormStatusMap = Record<string, { form_key: string; status: string; progress: number; reopen_reason?: string | null }>;

const SIGNED_KEY = "signed";

/** Confetti + a short congratulations when the prospect marks the Franchise Agreement signed. */
function celebrate() {
  const end = Date.now() + 2500;
  const colors = ["#FF4438", "#FAE345", "#F5B335", "#8DC6E8", "#0A2240", "#ffffff"];
  (function frame() {
    confetti({ particleCount: 6, angle: 60, spread: 70, origin: { x: 0 }, colors });
    confetti({ particleCount: 6, angle: 120, spread: 70, origin: { x: 1 }, colors });
    if (Date.now() < end) requestAnimationFrame(frame);
  })();
  confetti({ particleCount: 160, spread: 100, origin: { y: 0.6 }, colors });
  toast.success("🎉 Congratulations — welcome to the Neuron Garage family! 🎉", { duration: 8000 });
}

function DueChip({ due, done, show, days = 0 }: { due: Date | null; done: boolean; show: boolean; days?: number }) {
  if (done) return <span className="inline-flex items-center gap-1 text-xs font-semibold text-success"><Check className="h-3 w-3" /> Done and submitted — thank you!</span>;
  if (!show) return null;
  const late = !!due && due.getTime() < Date.now();
  return (
    <div className="space-y-1">
      <span className="block text-xs font-medium">{days ? `Due ${days} ${days === 1 ? "day" : "days"} before your next call` : "Due before your next call"}</span>
      {due && <span className={`inline-flex flex-wrap items-center gap-1 rounded-md px-2 py-0.5 text-xs font-bold ${late ? "bg-destructive text-destructive-foreground" : "bg-portal-yellow text-portal-yellow-foreground"}`}>
        <AlarmClock className="h-3.5 w-3.5 shrink-0" />
        {late && "Overdue · "}{due.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric", year: "numeric", timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone })}
      </span>}
    </div>
  );
}

function FormItem({ formKey, label, status, due, blocked = false }: { formKey: string; label: string; status?: FormStatusMap[string]; due: ReactNode; blocked?: boolean }) {
  const done = status?.status === "submitted";
  const started = !!status && !done;
  return (
    <li className={`rounded-lg border-2 p-3 space-y-2 shadow-sm ${done ? "border-success bg-success/10" : "border-border bg-card"}`}>
      <div className="flex items-start gap-2.5">
        <span className={`mt-0.5 h-4 w-4 shrink-0 rounded-sm border flex items-center justify-center ${done ? "bg-success border-success text-success-foreground" : ""}`}>
          {done && <Check className="h-3 w-3" />}
        </span>
        <div className="space-y-1">
          <span className={`block text-sm ${done ? "text-muted-foreground" : "font-medium"}`}>{label}</span>
          {due}
        </div>
      </div>
      <div className="flex items-center justify-between gap-2 pl-6">
        <span className={`text-xs rounded-full px-2 py-0.5 ${done ? "bg-success/15 text-success" : started ? "bg-portal-yellow/25" : "bg-muted text-muted-foreground"}`}>
          {done ? "Submitted ✓" : status?.status === "reopened" ? "Correction requested" : started ? `In progress — ${status?.progress}%` : "Not started"}
        </span>
        {blocked && !done ? <Button size="sm" variant="outline" disabled><Lock className="h-3.5 w-3.5" /> Locked</Button> : <Button asChild size="sm" variant={done ? "outline" : "default"}
          className={done ? "" : "bg-portal-red text-portal-red-foreground hover:bg-portal-red/90"}>
          <Link to={`/portal/form/${formKey}`}>{done ? "View" : started ? "Continue" : "Start"}</Link>
        </Button>}
      </div>
      {status?.status === "reopened" && <p className="text-sm pl-6">{status.reopen_reason}</p>}
      {blocked && !done && <p className="text-xs pl-6 text-muted-foreground">Available after the Neuron Garage team emails your FDD.</p>}
    </li>
  );
}

function StepRow({ step, state, last, date, ticked, onToggle, files, forms, nextCall, fddUnlocked }: {
  step: PortalStep; state: StepState; last: boolean; date?: string; files: ReactNode; forms: FormStatusMap; nextCall: string | null;
  ticked: Set<string>; onToggle: (s: number, k: string, l: string, on: boolean) => void;
  fddUnlocked: boolean;
}) {
  const locked = state === "locked";
  const circle =
    state === "current"
      ? "bg-portal-yellow text-portal-yellow-foreground ring-4 ring-portal-yellow/30"
      : state === "done"
        ? "bg-portal-navy text-portal-navy-foreground"
        : "bg-muted text-muted-foreground";
  return (
    <li className="relative flex gap-4 pb-8">
      {!last && <span aria-hidden className="absolute left-6 top-12 bottom-0 border-l-2 border-dotted border-portal-navy/40" />}
      <div className={`relative z-10 h-12 w-12 shrink-0 rounded-full flex items-center justify-center text-lg font-extrabold ${circle}`}>
        {state === "done" ? <Check className="h-6 w-6" /> : locked ? <Lock className="h-5 w-5" /> : step.num}
      </div>
      <div className={`flex-1 grid gap-4 md:grid-cols-[1.3fr_1fr] ${locked ? "opacity-60" : ""}`}>
        <div className={`rounded-xl border p-5 ${state === "current" ? "border-portal-yellow shadow-md" : ""}`}>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-extrabold uppercase tracking-wide text-portal-navy">{step.title}</h2>
            <span className="inline-flex items-center gap-1 rounded-full bg-portal-yellow/20 px-2.5 py-0.5 text-xs font-medium">
              <Clock className="h-3 w-3" /> {step.time}
            </span>
            {state === "done" && <span className="text-xs font-semibold text-muted-foreground">Completed</span>}
            {locked && <span className="text-xs text-muted-foreground">Unlocks later</span>}
          </div>
          {!locked && <p className="mt-2 text-sm text-muted-foreground">{step.description}</p>}
          <p className="mt-3 text-sm"><span className="font-semibold">Date scheduled:</span>{" "}
            {date ? fmtDate(date) : <span className="text-muted-foreground">—</span>}
          </p>
          {!locked && files}
        </div>
        {!locked && (
          <div className="rounded-xl bg-muted/50 p-5">
            <div className="text-xs font-bold uppercase tracking-wider text-portal-navy mb-3">{step.afterLabel}</div>
            <ul className="space-y-2.5">
              {step.items.map((it) => {
                const id = `${step.num}:${it.key}`;
                const on = ticked.has(id);
                const fdef = formForItem(step.num, it.key);
                const showDue = !locked && !it.noDue;
                const isSigned = it.key === SIGNED_KEY;
                const due = itemDueDate(nextCall, it.dueDaysBefore);
                if (fdef) {
                  const st = forms[fdef.key];
                  return <FormItem key={it.key} formKey={fdef.key} label={it.label} status={st}
                    blocked={fdef.key === "item23" && !fddUnlocked}
                    due={<DueChip due={due} days={it.dueDaysBefore} done={st?.status === "submitted"} show={showDue} />} />;
                }
                return (
                  <li key={it.key} className={`flex items-start gap-2.5 rounded-lg border-2 p-3 shadow-sm transition-colors ${on ? "border-success bg-success/10" : "border-border bg-card"}`}>
                    <Checkbox id={id} checked={on} onCheckedChange={(v) => { onToggle(step.num, it.key, it.label, !!v); if (v && isSigned) celebrate(); }} className="mt-0.5" />
                    <div className="space-y-1">
                      <label htmlFor={id} className={`block text-sm cursor-pointer ${on ? "font-semibold text-success" : "font-medium"}`}>{it.label}</label>
                      {it.url && (
                        <a className="inline-flex items-center gap-1 text-xs font-semibold text-portal-navy underline underline-offset-2 hover:text-portal-navy/80"
                          href={it.url} target="_blank" rel="noopener noreferrer">
                          {it.urlLabel ?? "Open in a new tab"} <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                      {it.key === "talk_site_director" && (
                        <ul className="text-xs text-muted-foreground space-y-1">
                          {SITE_DIRECTORS.map((d) => (
                            <li key={d.email}>
                              <span className="font-semibold text-foreground">{d.name}</span> ·{" "}
                              <a className="underline" href={`mailto:${d.email}`}>{d.email}</a> ·{" "}
                              <a className="underline" href={`tel:${d.phone.replace(/-/g, "")}`}>{d.phone}</a>
                            </li>
                          ))}
                        </ul>
                      )}
                      {!it.noDue || on ? <DueChip due={due} days={it.dueDaysBefore} done={on} show={showDue || on} /> : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>
    </li>
  );
}

const SITE_DIRECTORS = [
  { name: "Zainab White", email: "Zainab.White@NeuronGarage.com", phone: "512-537-4448" },
  { name: "Tanya Livingston", email: "Tanya.Livingston@NeuronGarage.com", phone: "512-593-1476" },
];
