import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { PORTAL_STEPS, homeworkSummary, itemDueDate } from "@/lib/portalPath";
import { formForItem } from "@/lib/portalForms/logic";
import { Candidate, type QualificationScores, type StageId, STAGES, stateRequiresRegistration } from "@/data/pipelineData";
import { CandidateScheduleSection } from "@/components/candidate-pipeline/CandidateScheduleSection";
import { supabase } from "@/integrations/supabase/client";
import { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from "@/components/ui/accordion";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, ArrowRight, CalendarClock, CheckCircle2, Circle, ExternalLink, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { QualificationSection } from "../QualificationSection";
import { nextProcessStage } from "@/lib/candidateWorkflow";
import { toast } from "sonner";
import { ContactIntakeSection, LeadSourceCard } from "./step1/ContactIntakeSection";
import { ScheduleCallButton } from "./step1/ScheduleCallButton";
import { LeadSheetSection } from "./LeadSheetSection";
import { HomeworkUploadButton } from "../HomeworkUploadButton";
import { FddSentDateField } from "../FddSentDateField";
import { PortalInviteButton } from "../PortalInviteButton";
import { FranchiseAgreementCard } from "../FranchiseAgreementCard";
import { SubmittedReferences } from "../SubmittedReferences";
import { scheduleProcessCall } from "@/lib/scheduleProcessCall";
import { PROCESS_STEP_TITLES, EVENT_TYPE_OPTIONS } from "@/lib/candidateProcessSteps";

import { SIGNAL_QUESTIONS, SIGNAL_NOTES_KEY, countRedFlags } from "@/lib/candidateStepSignals";

interface TeamMember { email: string; firstName: string; }

interface Props {
  candidate: Candidate;
  teamMembers?: TeamMember[];
  onSaveProfile?: (patch: Record<string, any>, localPatch: Partial<Candidate>) => Promise<void> | void;
  onScoresReplace?: (scores: QualificationScores) => void;
  onStageMove?: (id: number, stage: StageId) => Promise<void>;
}

type ChecklistMap = Record<string, boolean>;

interface StepRow {
  id?: string;
  candidate_id: string;
  step_number: number;
  trial_close: ChecklistMap;
  post_call_actions: ChecklistMap;
  homework: ChecklistMap;
  data: Record<string, any>;
  notes: string | null;
  completed: boolean;
}

const TRIAL_CLOSE_ITEMS: { key: string; label: string }[] = [
  { key: "answered_questions", label: "Are there any other questions I can answer for you?" },
  { key: "prospect_summarized", label: "Will you please summarize your key takeaways from today's call?" },
  { key: "asked_move_forward", label: "Would you like to move forward with our process?" },
  { key: "scheduled_next_call", label: "Scheduled next call with clear agenda" },
  { key: "assigned_homework", label: "Assigned homework" },
];

/** Homework items that do not require the candidate to send a document back. */
const NO_UPLOAD_HOMEWORK = new Set(["review_websites", "references"]);

const TIMEZONES = [
  "ET (Eastern)",
  "CT (Central)",
  "MT (Mountain)",
  "PT (Pacific)",
  "AKT (Alaska)",
  "HT (Hawaii)",
];

interface StepDef {
  num: number;
  title: string;
  goal: string;
  trialClose: boolean;
  postCall: { key: string; label: string }[];
  homework: { key: string; label: string }[];
  fields?: { key: string; label: string; type: "text" | "number" | "date" | "textarea"; hint?: string }[];
}

export const QUALIFICATION_STEPS: StepDef[] = [
  {
    num: 1,
    title: "Initial Qualification",
    goal: "20–30 min phone call. Quickly determine if the prospect is a viable fit. This is more of a disqualification call. Assert process leadership -- our process has been designed very deliberately to maximize exposure to our business model so you and we can make an informed decision.",
    trialClose: true,
    postCall: [
      { key: "update_qualification_scores", label: "Update the qualification scores" },
    ],
    homework: [
      { key: "rfc_part1", label: "Complete Request for Consideration form due 1 day before next call." },
      { key: "review_websites", label: "Review neurongarage.com and review neurongaragefranchise.com" },
    ],
  },
  {
    num: 2,
    title: "Business Overview Call and FDD Review",
    goal: "Provide a deeper understanding of the business and camp. Review the FDD, and key Franchise Agreement terms.",
    trialClose: true,
    postCall: [
      { key: "sent_fdd", label: "Email FDD" },
      { key: "mvs_site_run", label: "Run Market Validation and Site Analysis on desired location — INTERNAL ONLY" },
      { key: "sent_bg_auth", label: "Run Background Check and Run Credit Check" },
    ],
    homework: [
      { key: "rfc_part2", label: "Complete and return Background Check and Credit Check Authorization Form" },
      { key: "signed_item23", label: "Sign and return Item 23 of the FDD" },
      { key: "personality_profile", label: "Complete personality profile assessment" },
    ],
    fields: [
      { key: "website_questions", label: "What questions came up as you explored neurongarage.com and neurongaragefranchise.com?", type: "textarea" },
      { key: "since_last_call", label: "What’s been on your mind since we talked? What are you excited about, and what are you unsure about?", type: "textarea" },
      { key: "credit_score", label: "Credit score", type: "number", hint: "Credit shows the ability to run a personal business; the national average is 683 and the target is 720+. Exceptions may include divorce or catastrophic health events." },
      { key: "background_result", label: "Background check summary", type: "textarea", hint: "Background results should be reviewed for recency, decency, frequency, and whether the candidate learned from the event." },
    ],
  },
  {
    num: 3,
    title: "Business Immersion & Evaluation",
    goal: "Show full Neuron Garage owner experience: day-in-the-life, support systems, meet a growth guide. Prep for Selection Committee.",
    trialClose: true,
    postCall: [
      { key: "shared_with_committee", label: "Shared prospect's file with the Selection Committee (vote in Committee Votes tab)" },
      { key: "reference_checks_done", label: "Completed candidate reference checks" },
    ],
    homework: [
      { key: "facility_form", label: "Facility prospect form — primary + backup locations (attach to contact card)" },
      { key: "references", label: "Complete the References form" },
    ],
  },
  {
    num: 4,
    title: "Confirmation Call",
    goal: "Final alignment + commitment. 'The selection committee approved your award of a franchise.' First half = franchisor commitments. Second half = prospect Q&A.",
    trialClose: true,
    postCall: [
      { key: "shared_personality_assessment_results", label: "Shared Results of Personality Assessment" },
      { key: "overnight_pen", label: "Overnighted a personalized Neuron Garage pen with their franchise number on it." },
    ],
    homework: [],
  },
  {
    num: 5,
    title: "Signing Call",
    goal: "Finalize agreement. Conducted 48 hours after Step 4. Prospect signs Franchise Agreement + all required exhibits.",
    trialClose: false,
    postCall: [
      { key: "begin_onboarding", label: "Began on-boarding process (email, phone #, file access, etc.)" },
      { key: "donuts_delivered", label: "Box of local donuts delivered with challenge donut description inside" },
    ],
    homework: [],
  },
];

const STEPS = QUALIFICATION_STEPS;

/** Steps with no homework should not show the "Assigned homework" trial-close item. */
const trialCloseItemsFor = (s: StepDef) =>
  s.homework.length > 0
    ? TRIAL_CLOSE_ITEMS
    : TRIAL_CLOSE_ITEMS.filter((i) => i.key !== "assigned_homework");

/**
 * Is one homework item done? When the prospect has a portal login, a portal form counts only once it is
 * submitted there, so staff never tick it by hand. Without a login, the staff tick is the fallback.
 */
export function homeworkItemDone(o: { linked: boolean; hasForm: boolean; formSubmitted: boolean; staffTick: boolean; portalTick: boolean }): boolean {
  if (o.linked && o.hasForm) return o.formSubmitted;
  return o.staffTick || o.portalTick;
}

const SECTION_HEADING = "flex flex-wrap items-center gap-2 border-t border-slate-200 pt-3 mb-2 text-sm font-bold";

const stepProgress = (s: StepDef, row: StepRow): { done: number; total: number } => {
  const checklists: [boolean, { key: string }[], ChecklistMap][] = [
    [s.trialClose, trialCloseItemsFor(s), row.trial_close],
    [true, s.postCall, row.post_call_actions],
    [true, s.homework, row.homework],
  ];
  let done = 0;
  let total = 0;
  for (const [enabled, items, map] of checklists) {
    if (!enabled) continue;
    for (const i of items) {
      total++;
      if (map?.[i.key]) done++;
    }
  }
  return { done, total };
};

const emptyRow = (candidateId: string, step: number): StepRow => ({
  candidate_id: candidateId,
  step_number: step,
  trial_close: {},
  post_call_actions: {},
  homework: {},
  data: {},
  notes: null,
  completed: false,
});

export function ProcessTab({ candidate, teamMembers = [], onSaveProfile, onScoresReplace, onStageMove }: Props) {
  const dbId = (candidate as any).dbId as string | undefined;
  const [rows, setRows] = useState<Record<number, StepRow>>({});
  const [loading, setLoading] = useState(true);
  const [fddDelivery, setFddDelivery] = useState<{ candidateId: string; sent: boolean } | null>(null);
  const saveTimers = useRef<Record<number, number>>({});
  const schedulingLocks = useRef(new Set<number>());
  const [schedulingSteps, setSchedulingSteps] = useState<Set<number>>(new Set());
  const needsReg = stateRequiresRegistration(candidate.state);
  const homeworkData = useQuery({
    queryKey: ["process-homework-status", dbId],
    enabled: !!dbId,
    refetchInterval: 60_000,
    queryFn: async () => {
      if (!dbId) return null;
      const [links, ticks, forms, calls] = await Promise.all([
        supabase.from("candidate_portal_users").select("candidate_id").eq("candidate_id", dbId),
        supabase.from("candidate_portal_checklist").select("step_num,item_key").eq("candidate_id", dbId),
        supabase.from("candidate_portal_forms").select("form_key,status").eq("candidate_id", dbId),
        supabase.from("candidate_events").select("starts_at,duration_minutes").eq("candidate_id", dbId).eq("status", "scheduled").eq("event_type", "call").order("starts_at"),
      ]);
      for (const result of [links, ticks, forms, calls]) if (result.error) throw result.error;
      return {
        linked: !!links.data?.length,
        ticks: ticks.data ?? [],
        forms: forms.data ?? [],
        nextCall: calls.data?.find((call) => new Date(call.starts_at).getTime() + call.duration_minutes * 60000 > Date.now())?.starts_at ?? null,
      };
    },
  });

  useEffect(() => {
    let cancelled = false;
    if (!dbId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    (async () => {
      const { data, error } = await supabase
        .from("candidate_process_steps")
        .select("*")
        .eq("candidate_id", dbId);
      if (cancelled) return;
      if (error) {
        console.error("Failed to load process steps", error);
        toast.error("Couldn't load process data", { description: error.message });
        setLoading(false);
        return;
      }
      const next: Record<number, StepRow> = {};
      for (const s of STEPS) next[s.num] = emptyRow(dbId, s.num);
      for (const r of data ?? []) {
        next[r.step_number] = {
          id: r.id,
          candidate_id: r.candidate_id,
          step_number: r.step_number,
          trial_close: (r.trial_close as ChecklistMap) ?? {},
          post_call_actions: (r.post_call_actions as ChecklistMap) ?? {},
          homework: (r.homework as ChecklistMap) ?? {},
          data: (r.data as Record<string, any>) ?? {},
          notes: r.notes,
          completed: r.completed,
        };
      }
      setRows(next);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [dbId]);

  const persist = (
    stepNum: number,
    row: StepRow,
    change?: { description: string; metadata: Record<string, any> },
  ) => {
    if (!dbId) return;
    if (saveTimers.current[stepNum]) window.clearTimeout(saveTimers.current[stepNum]);
    saveTimers.current[stepNum] = window.setTimeout(async () => {
      const payload = {
        candidate_id: dbId,
        step_number: stepNum,
        trial_close: row.trial_close,
        post_call_actions: row.post_call_actions,
        homework: row.homework,
        data: row.data,
        notes: row.notes,
        completed: row.completed,
        completed_at: row.completed ? new Date().toISOString() : null,
      };
      const { error } = await supabase
        .from("candidate_process_steps")
        .upsert(payload as any, { onConflict: "candidate_id,step_number" });
      if (error) {
        console.error("Failed to save process step", error);
        toast.error("Couldn't save step", { description: error.message });
      } else {
        const { logActivity } = await import("@/lib/candidateActivity");
        const stepDef = STEPS.find((s) => s.num === stepNum);
        const stepTitle = stepDef ? stepDef.title : `Step ${stepNum}`;
        const description =
          change?.description ?? `Step ${stepNum} (${stepTitle}) — updated`;
        logActivity(
          dbId,
          "process_step_updated",
          description,
          { step_number: stepNum, step_title: stepTitle, ...(change?.metadata ?? {}) },
        );
      }
    }, 450);
  };

  const scheduleNextCall = async (stepNum: number) => {
    if (!dbId || schedulingLocks.current.has(stepNum)) return;
    const row = rows[stepNum] ?? emptyRow(dbId, stepNum);
    schedulingLocks.current.add(stepNum);
    setSchedulingSteps(new Set(schedulingLocks.current));
    if (saveTimers.current[stepNum]) window.clearTimeout(saveTimers.current[stepNum]);
    try {
      const result = await scheduleProcessCall(dbId, stepNum, PROCESS_STEP_TITLES[stepNum]?.title ?? `Step ${stepNum + 1}`, {
        date: row.data.tc_next_call_date,
        time: row.data.tc_next_call_time,
        timeZone: row.data.tc_next_call_tz,
        typeOption: row.data.tc_next_call_type,
        durationMinutes: row.data.tc_next_call_duration,
        title: row.data.tc_next_call_title,
        notes: row.data.tc_next_call_notes,
      }, async () => {
        const { error } = await supabase.from("candidate_process_steps").upsert({
          candidate_id: dbId, step_number: stepNum, trial_close: row.trial_close,
          post_call_actions: row.post_call_actions, homework: row.homework, data: row.data,
          notes: row.notes, completed: row.completed,
          completed_at: row.completed ? new Date().toISOString() : null,
        } as any, { onConflict: "candidate_id,step_number" });
        if (error) throw error;
      });
      const { logActivity } = await import("@/lib/candidateActivity");
      await logActivity(dbId, result === "created" ? "event_scheduled" : "event_updated", `Step ${stepNum + 1} calendar call ${result}`, { source_step_number: stepNum, calendar_action: result });
      window.dispatchEvent(new Event("candidate-events-changed"));
      homeworkData.refetch();
      toast.success("Call scheduled with a Google Meet invite");
    } catch (error) {
      window.dispatchEvent(new Event("candidate-events-changed"));
      toast.error(error instanceof Error ? error.message : "Could not schedule the call");
    } finally {
      schedulingLocks.current.delete(stepNum);
      setSchedulingSteps(new Set(schedulingLocks.current));
    }
  };
  const updateStep = (
    stepNum: number,
    patch: Partial<StepRow>,
    change?: { description: string; metadata: Record<string, any> },
  ) => {
    setRows((prev) => {
      const cur = prev[stepNum] ?? emptyRow(dbId ?? "", stepNum);
      const next = { ...cur, ...patch };
      persist(stepNum, next, change);
      return { ...prev, [stepNum]: next };
    });
  };

  const groupLabel = (group: "trial_close" | "post_call_actions" | "homework") =>
    group === "trial_close" ? "Trial Close" : group === "post_call_actions" ? "Post-Call Action" : "Homework";

  const itemLabel = (
    stepNum: number,
    group: "trial_close" | "post_call_actions" | "homework",
    key: string,
  ): string => {
    const s = STEPS.find((x) => x.num === stepNum);
    if (!s) return key;
    const list =
      group === "trial_close" ? TRIAL_CLOSE_ITEMS : group === "post_call_actions" ? s.postCall : s.homework;
    return list.find((i) => i.key === key)?.label ?? key;
  };

  const toggleChecklist = (stepNum: number, group: "trial_close" | "post_call_actions" | "homework", key: string, value: boolean) => {
    const cur = rows[stepNum] ?? emptyRow(dbId ?? "", stepNum);
    const stepDef = STEPS.find((s) => s.num === stepNum);
    const stepTitle = stepDef?.title ?? `Step ${stepNum}`;
    const label = itemLabel(stepNum, group, key);
    const description = `Step ${stepNum} (${stepTitle}) — ${groupLabel(group)}: ${label} ${value ? "✓ checked" : "✗ unchecked"}`;
    updateStep(
      stepNum,
      { [group]: { ...cur[group], [key]: value } } as Partial<StepRow>,
      { description, metadata: { group, item_key: key, item_label: label, value } },
    );
    if (
      group === "trial_close" &&
      key === "scheduled_next_call" &&
      value &&
      (!cur.data.tc_next_call_date || !cur.data.tc_next_call_time || !cur.data.tc_next_call_tz)
    ) {
      toast.info("Choose the call details, then click Schedule.");
    }
  };

  const updateField = (stepNum: number, key: string, value: any) => {
    const cur = rows[stepNum] ?? emptyRow(dbId ?? "", stepNum);
    const stepDef = STEPS.find((s) => s.num === stepNum);
    const stepTitle = stepDef?.title ?? `Step ${stepNum}`;
    const fieldLabel = stepDef?.fields?.find((f) => f.key === key)?.label ?? key;
    const display = typeof value === "string" && value.length > 40 ? value.slice(0, 39) + "…" : String(value ?? "");
    const description = `Step ${stepNum} (${stepTitle}) — ${fieldLabel}: ${display || "(cleared)"}`;
    updateStep(
      stepNum,
      { data: { ...cur.data, [key]: value } },
      { description, metadata: { field_key: key, field_label: fieldLabel, value } },
    );
  };




  if (!dbId) {
    return (
      <div className="pt-4 text-sm" style={{ color: "#526078" }}>
        This candidate isn't yet linked to a database record, so the process workflow can't be saved.
      </div>
    );
  }

  if (loading) {
    return <div className="pt-4 text-sm" style={{ color: "#526078" }}>Loading process…</div>;
  }

  /** Move to the next stage with no prospect email; also marks this step complete. */
  const moveToNext = async (step: (typeof STEPS)[number], nextStage: StageId) => {
    if (!onStageMove || !dbId) return;
    const { error } = await supabase.rpc("suppress_portal_step_notice", { _candidate_id: dbId, _step: step.num + 1 });
    if (error) { toast.error("Couldn't move the prospect. Please try again."); return; }
    await onStageMove(candidate.id, nextStage);
    if (!rows[step.num]?.completed) {
      updateStep(step.num, { completed: true }, {
        description: `Step ${step.num} (${step.title}) — marked complete ✓ (moved to next stage)`,
        metadata: { field: "completed", value: true },
      });
    }
  };

  return (
    <div className="space-y-3 pt-4">
      <div className="rounded-lg p-3 text-xs" style={{ backgroundColor: "#eef4ff", border: "1px solid #c7d8ff", color: "#003c7e" }}>
        <div className="flex items-start gap-2">
          <Info size={14} className="mt-0.5 shrink-0" />
          <div>
            <strong>Franchisee Qualification Process.</strong> Fill these in during/after each call. Steps are freely navigable — nothing is locked. All candidate details are entered in Step 1 below; homework the prospect does in the portal shows here as Complete or Incomplete on its own.
          </div>
        </div>
      </div>

      {needsReg && (
        <div className="rounded-lg p-3 text-xs" style={{ backgroundColor: "#fff4e5", border: "1px solid #ffd591", color: "#7a4a00" }}>
          <div className="flex items-start gap-2">
            <AlertTriangle size={14} className="mt-0.5 shrink-0" />
            <div>
              <strong>{candidate.state} is a franchise registration state.</strong> Confirm registration status before continuing. Per the Step 1 script, you may need to politely end the call and reach back out once registered.
            </div>
          </div>
        </div>
      )}

      <CandidateScheduleSection candidate={candidate} />

      <LeadSourceCard candidate={candidate} onSave={onSaveProfile} />


      <Accordion type="multiple" defaultValue={STEPS.map((s) => `step-${s.num}`)} className="space-y-6">
        {STEPS.map((step) => {
          const row = rows[step.num] ?? emptyRow(dbId, step.num);
          const fddSent = fddDelivery?.candidateId === dbId && fddDelivery.sent;
          const postCallState = step.num === 2 ? { ...row.post_call_actions, sent_fdd: fddSent } : row.post_call_actions;
          const portalStep = PORTAL_STEPS.find((s) => s.num === step.num);
          const aliases: Record<string, string> = { rfc_part1: "rfc", review_websites: "explore_sites", rfc_part2: "bg_credit_funding", signed_item23: "item23", personality_profile: "personality" };
          const homeworkItems = step.homework.map((item) => ({ ...item, ...portalStep?.items.find((p) => p.key === (aliases[item.key] ?? item.key)), key: item.key }));
          const homeworkDone = homeworkItems.filter((item) => {
            const portalKey = aliases[item.key] ?? item.key;
            const form = formForItem(step.num, portalKey);
            return homeworkItemDone({
              linked: !!homeworkData.data?.linked,
              hasForm: !!form,
              formSubmitted: !!form && !!homeworkData.data?.forms.some((f) => f.form_key === form.key && f.status === "submitted"),
              staffTick: !!row.homework[item.key],
              portalTick: !!homeworkData.data?.ticks.some((tick) => tick.step_num === step.num && tick.item_key === portalKey),
            });
          }).map((item) => item.key);
          const { done, total } = stepProgress(step, { ...row, post_call_actions: postCallState, homework: Object.fromEntries(homeworkDone.map((key) => [key, true])) });
          const pct = total === 0 ? 0 : Math.round((done / total) * 100);
          const homework = homeworkSummary(homeworkItems, homeworkDone, homeworkData.data?.nextCall ?? null);
          const nextStage = nextProcessStage(step.num, candidate.stage);

          return (
            <AccordionItem
              key={step.num}
              value={`step-${step.num}`}
              data-testid={`process-step-${step.num}`}
              className="overflow-hidden rounded-xl border-b-0 bg-white shadow-md"
              style={{ border: "2px solid #0A2240" }}
            >
              <AccordionTrigger className="px-4 py-3 text-white hover:no-underline" style={{ backgroundColor: "#0A2240" }}>
                <div className="flex-1 flex items-center justify-between gap-3 pr-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="shrink-0 rounded-md px-2.5 py-1 text-xs font-bold uppercase tracking-wide" style={{ backgroundColor: "#ffffff", color: "#0A2240" }}>
                      Step {step.num}
                    </span>
                    <span className="truncate text-base font-bold text-white">{step.title}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {countRedFlags(row.data) > 0 && (
                      <span
                        className="text-[10px] font-semibold rounded px-1.5 py-0.5"
                        style={{ backgroundColor: "#fdeaea", color: "#c0392b" }}
                      >
                        {countRedFlags(row.data)} flag{countRedFlags(row.data) === 1 ? "" : "s"}
                      </span>
                    )}
                    {row.completed && <CheckCircle2 size={16} style={{ color: "#4ade80" }} />}
                    <span className="text-xs font-semibold text-white/90">{done} of {total} done · {pct}%</span>
                  </div>
                </div>
              </AccordionTrigger>
              <AccordionContent className="px-4 pb-4 pt-4">
                <p className="text-xs mb-3" style={{ color: "#526078" }}>{step.goal}</p>

                {step.num === 1 && (
                  <>
                    <ScheduleCallButton candidate={candidate} />
                    <ContactIntakeSection candidate={candidate} teamMembers={teamMembers} onSave={onSaveProfile} />
                    <div className="mb-4">
                      <LeadSheetSection candidate={candidate} />
                    </div>
                  </>
                )}

                {step.num === 2 && (
                  <StepFields
                    fields={step.fields?.filter((f) => f.key === "website_questions" || f.key === "since_last_call") ?? []}
                    data={row.data}
                    onField={(k, v) => updateField(step.num, k, v)}
                  />
                )}

                {step.num === 4 && (
                  <ChecklistBlock
                    title=""
                    items={step.postCall.filter((item) => item.key === "shared_personality_assessment_results")}
                    state={row.post_call_actions}
                    onToggle={(k, v) => toggleChecklist(step.num, "post_call_actions", k, v)}
                  />
                )}

                {[1, 3, 4].includes(step.num) && (
                  <div className="mt-4">
                    <Label className="text-xs" style={{ color: "#07142f" }}>Recruiter notes</Label>
                    <Textarea
                      value={row.notes ?? ""}
                      onChange={(e) => updateStep(
                        step.num,
                        { notes: e.target.value },
                        {
                          description: `Step ${step.num} (${step.title}) — recruiter notes edited`,
                          metadata: { field: "notes", length: e.target.value.length },
                        },
                      )}
                      className="mt-1 text-sm"
                      rows={2}
                      placeholder="Add any context, objections uncovered, follow-ups…"
                    />
                  </div>
                )}

                {step.trialClose && (
                  <TrialCloseBlock
                    nameKey={`step-${step.num}`}
                    items={trialCloseItemsFor(step).map((item) => step.num === 2 && item.key === "scheduled_next_call" ? { ...item, label: "Schedule the Business Immersion and Evaluation call" } : item)}
                    state={row.trial_close}
                    data={row.data ?? {}}
                    onToggle={(k, v) => toggleChecklist(step.num, "trial_close", k, v)}
                    onField={(k, v) => updateField(step.num, k, v)}
                    homeworkLabels={step.homework.map((h) => h.label)}
                    onSchedule={() => scheduleNextCall(step.num)}
                    scheduling={schedulingSteps.has(step.num)}
                  />
                )}

                {step.num === 5 && <FranchiseAgreementCard candidateDbId={dbId} />}

                {step.postCall.length > 0 && (
                  <ChecklistBlock
                    title="Post-Call Actions"
                    items={step.postCall.filter((item) => step.num !== 4 || item.key !== "shared_personality_assessment_results")}
                    state={postCallState}
                    onToggle={(k, v) => toggleChecklist(step.num, "post_call_actions", k, v)}
                    isReadOnly={(item) => step.num === 2 && item.key === "sent_fdd"}
                    leading={step.num === 1 ? <div className="pb-1"><PortalInviteButton candidateDbId={dbId} /></div> : undefined}
                    renderAction={
                      step.num === 2
                        ? (item) =>
                            item.key === "sent_fdd" ? (
                              <HomeworkUploadButton
                                candidateDbId={dbId}
                                itemKey="sent_fdd"
                                itemLabel="FDD sent — proof of date sent"
                                category="fdd_proof"
                              />
                            ) : item.key === "sent_bg_auth" ? (
                              <HomeworkUploadButton
                                candidateDbId={dbId}
                                itemKey="bgcf"
                                itemLabel="Signed Background, Credit, and Funding authorization"
                                category="background_check"
                              />
                            ) : null
                        : undefined
                    }
                    renderDetail={step.num === 1 ? (item) => item.key === "update_qualification_scores" ? (
                      <div className="mt-3"><QualificationSection candidate={candidate} onScoresReplace={onScoresReplace} /></div>
                    ) : null : step.num === 2 ? (item) => item.key === "sent_fdd" ? (
                      <FddSentDateField
                        key={dbId}
                        candidateDbId={dbId}
                        fallbackDate={(row.data?.fdd_sent_date as string) ?? ""}
                        onMirror={(v) => updateField(2, "fdd_sent_date", v)}
                        onCompletionChange={(sent) => setFddDelivery({ candidateId: dbId, sent })}
                      />
                    ) : item.key === "sent_bg_auth" ? (
                      <StepFields
                        fields={step.fields?.filter((f) => f.key === "background_result" || f.key === "credit_score") ?? []}
                        data={row.data}
                        onField={(k, v) => updateField(step.num, k, v)}
                      />
                    ) : null : undefined}
                  />
                )}

                {step.num !== 5 && (
                  <SignalsBlock
                    nameKey={`step-${step.num}`}
                    data={row.data ?? {}}
                    onField={(k, v) => updateField(step.num, k, v)}
                  />
                )}




                {step.num === 3 && (
                  <ReferencesBlock
                    candidateId={dbId}
                    data={row.data ?? {}}
                    onField={(k, v) => updateField(step.num, k, v)}
                  />
                )}




                {step.homework.length > 0 && (
                  <ChecklistBlock
                    title="Status of Homework"
                    items={step.homework}
                    state={row.homework}
                    onToggle={(k, v) => toggleChecklist(step.num, "homework", k, v)}
                    renderStatus={(item) => {
                      // Portal prospects: the system knows the status, so staff see it instead of a box to tick.
                      if (homeworkData.isLoading) return <span aria-hidden className="mt-0.5 h-4 w-4 shrink-0 rounded-full border border-dashed border-slate-300" />;
                      if (!homeworkData.data?.linked) return null;
                      return homeworkDone.includes(item.key)
                        ? <span className="inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold" style={{ backgroundColor: "#dcfce7", color: "#166534" }}><CheckCircle2 size={12} />Complete</span>
                        : <span className="inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold" style={{ backgroundColor: "#f1f5f9", color: "#475569" }}><Circle size={12} />Incomplete</span>;
                    }}
                    headingExtra={<>
                      {homeworkData.isError ? <span className="text-destructive">Couldn’t load homework status</span> : homeworkData.isLoading ? <span className="text-muted-foreground">Loading status…</span> : <>
                        <Badge variant="secondary">{homework.percent}% complete</Badge>
                        {homework.overdue && <Badge variant="destructive">Overdue</Badge>}
                      </>}
                      {!homeworkData.isLoading && !homeworkData.isError && <span className="font-normal text-xs text-muted-foreground">{homeworkData.data?.linked ? "Updates on its own from the prospect portal" : "No portal login yet, so tick each item by hand"}</span>}
                    </>}
                    renderDetail={(item) => {
                      const rule = homeworkItems.find((i) => i.key === item.key);
                      if (!rule) return null;
                      const due = itemDueDate(homeworkData.data?.nextCall, rule.dueDaysBefore);
                      const complete = homeworkDone.includes(item.key);
                      const late = !complete && !!due && due.getTime() < Date.now();
                      return <div className="ml-6 mt-1 text-xs text-muted-foreground">
                        {rule.url && <a href={rule.url} target="_blank" rel="noopener noreferrer" className="mb-1 inline-flex items-center gap-1 font-semibold text-primary underline underline-offset-2">
                          {rule.urlLabel ?? "Open in a new tab"}<ExternalLink className="h-3 w-3" />
                        </a>}
                        {!rule.noDue && <div>
                        {complete ? <span className="text-success">Done — submitted</span> : <>
                          {rule.dueDaysBefore ? `Due ${rule.dueDaysBefore} ${rule.dueDaysBefore === 1 ? "day" : "days"} before the next call` : "Due before the next call"}
                          {due && <> · {due.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}</>}
                          {late && <Badge variant="destructive" className="ml-2">Overdue</Badge>}
                        </>}
                        </div>}
                      </div>;
                    }}
                    renderAction={(item) =>
                      NO_UPLOAD_HOMEWORK.has(item.key) ? null : (
                        <HomeworkUploadButton
                          candidateDbId={dbId}
                          itemKey={item.key}
                          itemLabel={item.label}
                        />
                      )
                    }
                  />
                )}


                {step.num === 5 && (
                  <div className="rounded-md p-2 mt-3 text-xs" style={{ backgroundColor: "#fff4e5", border: "1px solid #ffd591", color: "#7a4a00" }}>
                    <strong>Note for recruiter:</strong> When signing is complete, manually move this candidate from the Pipeline into Onboarding. No auto-advance happens here.
                  </div>
                )}


                {[2, 5].includes(step.num) && (
                  <div className="mt-4">
                    <Label className="text-xs" style={{ color: "#07142f" }}>Recruiter notes</Label>
                    <Textarea
                      value={row.notes ?? ""}
                      onChange={(e) => updateStep(
                        step.num,
                        { notes: e.target.value },
                        {
                          description: `Step ${step.num} (${step.title}) — recruiter notes edited`,
                          metadata: { field: "notes", length: e.target.value.length },
                        },
                      )}
                      className="mt-1 text-sm"
                      rows={2}
                      placeholder="Add any context, objections uncovered, follow-ups…"
                    />
                  </div>
                )}


                {step.num < 5 && onStageMove ? (
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <Button disabled={!nextStage} className="h-auto min-h-10 max-w-full whitespace-normal text-left font-semibold"
                      onClick={() => { if (nextStage) void moveToNext(step, nextStage); }}>
                      <ArrowRight className="mr-2 h-4 w-4 shrink-0" />
                      Move prospect to next stage: {STAGES.find((stage) => stage.id === ({ 1: "business_overview", 2: "immersion", 3: "confirmation", 4: "signing" }[step.num]))?.label}
                    </Button>
                    {row.completed && <Badge variant="secondary" className="text-[10px]">Step done</Badge>}
                  </div>
                ) : (
                  <div className="mt-3 flex items-center gap-2">
                  <Checkbox
                    id={`step-${step.num}-done`}
                    checked={row.completed}
                    onCheckedChange={(v) => updateStep(
                      step.num,
                      { completed: !!v },
                      {
                        description: `Step ${step.num} (${step.title}) — ${v ? "marked complete ✓" : "marked incomplete"}`,
                        metadata: { field: "completed", value: !!v },
                      },
                    )}
                  />
                  <Label htmlFor={`step-${step.num}-done`} className="text-xs cursor-pointer" style={{ color: "#07142f" }}>
                    Mark Step {step.num} complete
                  </Label>
                  {row.completed && <Badge variant="secondary" className="text-[10px]">Done</Badge>}
                </div>
                )}

              </AccordionContent>
            </AccordionItem>
          );
        })}
      </Accordion>
    </div>
  );
}

function ChecklistBlock({
  title,
  items,
  state,
  onToggle,
  renderAction,
  renderDetail,
  headingExtra,
  leading,
  isReadOnly,
  renderStatus,
}: {
  title: string;
  items: { key: string; label: string }[];
  state: ChecklistMap;
  onToggle: (key: string, value: boolean) => void;
  /** Optional trailing control per item (used for homework uploads). */
  renderAction?: (item: { key: string; label: string }) => React.ReactNode;
  renderDetail?: (item: { key: string; label: string }) => React.ReactNode;
  headingExtra?: React.ReactNode;
  leading?: React.ReactNode;
  isReadOnly?: (item: { key: string; label: string }) => boolean;
  /** When this returns something, it is shown in place of the checkbox (status the system already knows). */
  renderStatus?: (item: { key: string; label: string }) => React.ReactNode;
}) {
  return (
    <div className="mt-5">
      {(title || headingExtra) && <div className={SECTION_HEADING} style={{ color: "#0A2240" }}>{title}{headingExtra}</div>}
      <div className="space-y-1.5">
        {leading}
        {items.map((i) => {
          const status = renderStatus?.(i);
          return (
          <div key={i.key} className="text-sm" style={{ color: "#07142f" }}>
            <div className="flex items-start gap-2">
              {status ? (
                <div className="flex flex-1 min-w-0 flex-wrap items-start gap-2" data-testid={`homework-status-${i.key}`}>
                  <span className="min-w-0 flex-1">{i.label}</span>
                  {status}
                </div>
              ) : <label className="flex items-start gap-2 cursor-pointer flex-1 min-w-0">
                <Checkbox
                  checked={!!state?.[i.key]}
                  disabled={isReadOnly?.(i)}
                  onCheckedChange={(v) => onToggle(i.key, !!v)}
                  className="mt-0.5"
                />
                <span>{i.label}</span>
              </label>}
              {renderAction?.(i)}
            </div>
            {renderDetail?.(i)}
          </div>
          );
        })}
      </div>
    </div>
  );
}

function StepFields({ fields, data, onField }: {
  fields: NonNullable<StepDef["fields"]>;
  data: Record<string, any>;
  onField: (key: string, value: string | number) => void;
}) {
  return (
    <div className="space-y-3 my-3">
      {fields.map((f) => (
        <div key={f.key}>
          <Label htmlFor={`process-${f.key}`} className="text-xs" style={{ color: "#07142f" }}>{f.label}</Label>
          {f.type === "textarea" ? (
            <Textarea
              id={`process-${f.key}`}
              value={(data?.[f.key] as string) ?? ""}
              onChange={(e) => onField(f.key, e.target.value)}
              className="mt-1 text-sm"
              rows={3}
            />
          ) : (
            <Input
              id={`process-${f.key}`}
              type={f.type}
              value={(data?.[f.key] as string | number) ?? ""}
              onChange={(e) => onField(f.key, f.type === "number" ? (e.target.value === "" ? "" : Number(e.target.value)) : e.target.value)}
              className="mt-1 text-sm"
            />
          )}
          {f.hint && <div className="text-[11px] mt-1" style={{ color: "#8893a7" }}>{f.hint}</div>}
        </div>
      ))}
    </div>
  );
}

function TrialCloseBlock({
  nameKey,
  items,
  state,
  data,
  onToggle,
  onField,
  homeworkLabels = [],
  onSchedule,
  scheduling,
}: {
  nameKey: string;
  homeworkLabels?: string[];
  onSchedule: () => void;
  scheduling: boolean;
  items: { key: string; label: string }[];
  state: ChecklistMap;
  data: Record<string, any>;
  onToggle: (key: string, value: boolean) => void;
  onField: (key: string, value: any) => void;
}) {
  const sub = "ml-6 mt-1.5 space-y-1.5";
  return (
    <div className="mt-3">
      <div className={SECTION_HEADING} style={{ color: "#0A2240" }}>Trial Close ({items.length} components)</div>
      <div className="space-y-2.5">
        {items.map((i) => (
          <div key={i.key} className="text-sm" style={{ color: "#07142f" }}>
            <label className="flex items-start gap-2 cursor-pointer">
              <Checkbox
                checked={!!state?.[i.key]}
                onCheckedChange={(v) => onToggle(i.key, !!v)}
                className="mt-0.5"
              />
              <span>{i.label}</span>
            </label>
            {i.key === "assigned_homework" && homeworkLabels.length > 0 && (
              <ul className="ml-6 mt-1 list-disc pl-4 text-xs text-muted-foreground space-y-0.5">
                {homeworkLabels.map((l) => <li key={l}>{l}</li>)}
              </ul>
            )}

            {i.key === "answered_questions" && (
              <div className={sub}>
                <Textarea
                  value={(data.tc_other_questions as string) ?? ""}
                  onChange={(e) => onField("tc_other_questions", e.target.value)}
                  rows={2}
                  className="text-sm"
                  placeholder="Record any other questions they asked…"
                />
              </div>
            )}

            {i.key === "prospect_summarized" && (
              <div className={sub}>
                <Textarea
                  value={(data.tc_key_takeaways as string) ?? ""}
                  onChange={(e) => onField("tc_key_takeaways", e.target.value)}
                  rows={2}
                  className="text-sm"
                  placeholder="Record their key takeaways…"
                />
              </div>
            )}

            {i.key === "asked_move_forward" && (
              <div className={sub}>
                <div className="flex items-center gap-4">
                  {["yes", "no"].map((opt) => (
                    <label key={opt} className="flex items-center gap-1.5 text-xs cursor-pointer" style={{ color: "#07142f" }}>
                      <input
                        type="radio"
                        name={`tc_move_forward_${nameKey}`}
                        checked={data.tc_move_forward === opt}
                        onChange={() => onField("tc_move_forward", opt)}
                      />
                      {opt === "yes" ? "Yes" : "No"}
                    </label>
                  ))}
                </div>
                {data.tc_move_forward === "no" && (
                  <Textarea
                    value={(data.tc_move_forward_reason as string) ?? ""}
                    onChange={(e) => onField("tc_move_forward_reason", e.target.value)}
                    rows={2}
                    className="text-sm"
                    placeholder="Why not? Capture the reason…"
                  />
                )}
              </div>
            )}

            {i.key === "scheduled_next_call" && (
              <div className={`${sub} grid grid-cols-1 sm:grid-cols-3 gap-2`}>
                <div>
                  <Label className="text-[11px]" style={{ color: "#526078" }}>Date</Label>
                  <Input
                    type="date"
                    value={(data.tc_next_call_date as string) ?? ""}
                    onChange={(e) => onField("tc_next_call_date", e.target.value)}
                    className="mt-1 text-sm"
                  />
                </div>
                <div>
                  <Label className="text-[11px]" style={{ color: "#526078" }}>Time</Label>
                  <Input
                    type="time"
                    value={(data.tc_next_call_time as string) ?? ""}
                    onChange={(e) => onField("tc_next_call_time", e.target.value)}
                    className="mt-1 text-sm"
                  />
                </div>
                <div>
                  <Label className="text-[11px]" style={{ color: "#526078" }}>Time zone</Label>
                  <select
                    value={(data.tc_next_call_tz as string) ?? ""}
                    onChange={(e) => onField("tc_next_call_tz", e.target.value)}
                    className="mt-1 w-full h-9 rounded-md border border-input bg-background px-2 text-sm"
                  >
                    <option value="">Select…</option>
                    {TIMEZONES.map((tz) => (
                      <option key={tz} value={tz}>{tz}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <Label className="text-[11px]" style={{ color: "#526078" }}>Type</Label>
                  <select
                    value={(data.tc_next_call_type as string) ?? ""}
                    onChange={(e) => onField("tc_next_call_type", e.target.value)}
                    className="mt-1 w-full h-9 rounded-md border border-input bg-background px-2 text-sm"
                  >
                    <option value="">Next step (default)</option>
                    {EVENT_TYPE_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <Label className="text-[11px]" style={{ color: "#526078" }}>Length (minutes)</Label>
                  <Input
                    type="number"
                    min={5}
                    max={480}
                    step={5}
                    value={(data.tc_next_call_duration as number) ?? 30}
                    onChange={(e) => onField("tc_next_call_duration", Number(e.target.value) || 30)}
                    className="mt-1 text-sm"
                  />
                </div>
                <div>
                  <Label className="text-[11px]" style={{ color: "#526078" }}>Title</Label>
                  <Input
                    value={(data.tc_next_call_title as string) ?? ""}
                    onChange={(e) => onField("tc_next_call_title", e.target.value)}
                    placeholder="Optional"
                    className="mt-1 text-sm"
                  />
                </div>
                <div className="sm:col-span-3">
                  <Label className="text-[11px]" style={{ color: "#526078" }}>Notes</Label>
                  <Textarea
                    rows={2}
                    value={(data.tc_next_call_notes as string) ?? ""}
                    onChange={(e) => onField("tc_next_call_notes", e.target.value)}
                    placeholder="Agenda or reminder details (optional)"
                    className="mt-1 text-sm"
                  />
                </div>
                <div className="sm:col-span-3 pt-1">
                  <Button type="button" onClick={onSchedule} disabled={scheduling}>
                    <CalendarClock className="h-4 w-4 mr-2" />{scheduling ? "Scheduling…" : "Schedule"}
                  </Button>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

const REFERENCE_FIELDS: { key: string; label: string; type: "text" | "email" | "tel" | "textarea" }[] = [
  { key: "first_name", label: "First name", type: "text" },
  { key: "last_name", label: "Last name", type: "text" },
  { key: "email", label: "Email address", type: "email" },
  { key: "phone", label: "Phone number", type: "tel" },
  { key: "relationship", label: "Relationship", type: "text" },
  { key: "notes", label: "Call notes", type: "textarea" },
];

function ReferencesBlock({
  candidateId,
  data,
  onField,
}: {
  candidateId: string;
  data: Record<string, any>;
  onField: (key: string, value: any) => void;
}) {
  return (
    <div className="mt-4 rounded-md p-3" style={{ backgroundColor: "#fafbfd", border: "1px solid #e3e8ef" }}>
      <div className={SECTION_HEADING} style={{ color: "#0A2240" }}>References</div>
      <SubmittedReferences key={candidateId} candidateId={candidateId} />
      <div className="space-y-4">
        {[1, 2, 3].map((n) => (
          <div key={n}>
            <div className="text-xs font-medium mb-1.5" style={{ color: "#07142f" }}>
              Reference Check #{n} (~20 min)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {REFERENCE_FIELDS.filter((f) => f.type !== "textarea").map((f) => (
                <div key={f.key}>
                  <Label className="text-[11px]" style={{ color: "#526078" }}>{f.label}</Label>
                  <Input
                    type={f.type}
                    value={(data[`reference_${n}_${f.key}`] as string) ?? ""}
                    onChange={(e) => onField(`reference_${n}_${f.key}`, e.target.value)}
                    className="mt-1 text-sm"
                  />
                </div>
              ))}
            </div>
            <div className="mt-2">
              <Label className="text-[11px]" style={{ color: "#526078" }}>Call notes</Label>
              <Textarea
                value={(data[`reference_${n}_notes`] as string) ?? (n === 1 ? ((data.reference_1 as string) ?? "") : (data[`reference_${n}`] as string) ?? "")}
                onChange={(e) => onField(`reference_${n}_notes`, e.target.value)}
                rows={3}
                className="mt-1 text-sm"
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}


function SignalsBlock({
  nameKey,
  data,
  onField,
}: {
  nameKey: string;
  data: Record<string, any>;
  onField: (key: string, value: any) => void;
}) {
  const flags = countRedFlags(data);
  return (
    <div className="mt-4 rounded-md p-3" style={{ backgroundColor: "#fafbfd", border: "1px solid #e3e8ef" }}>
      <div className="flex items-center justify-between mb-2">
        <div className="text-xs font-semibold" style={{ color: "#003c7e" }}>Signals & Red Flags</div>
        {flags > 0 && (
          <span className="text-[10px] font-semibold rounded px-1.5 py-0.5" style={{ backgroundColor: "#fdeaea", color: "#c0392b" }}>
            {flags} red flag{flags === 1 ? "" : "s"}
          </span>
        )}
      </div>

      <div className="space-y-2.5">
        {SIGNAL_QUESTIONS.map((q) => (
          <div key={q.key}>
            <div className="text-xs mb-1" style={{ color: "#07142f" }}>{q.label}</div>
            <div className="flex flex-wrap items-center gap-3">
              {q.options.map((o) => {
                const selected = data[q.key] === o.value;
                const red = selected && o.red;
                return (
                  <label
                    key={o.value}
                    className="flex items-center gap-1.5 text-xs cursor-pointer"
                    style={{ color: red ? "#c0392b" : "#526078", fontWeight: red ? 600 : 400 }}
                  >
                    <input
                      type="radio"
                      name={`${q.key}_${nameKey}`}
                      checked={selected}
                      onChange={() => onField(q.key, o.value)}
                    />
                    {o.label}
                  </label>
                );
              })}
              {data[q.key] != null && data[q.key] !== "" && (
                <button
                  type="button"
                  className="text-[11px] underline"
                  style={{ color: "#8893a7" }}
                  onClick={() => onField(q.key, "")}
                >
                  clear
                </button>
              )}
            </div>
          </div>
        ))}

        <div>
          <Label className="text-xs" style={{ color: "#07142f" }}>Other red flag / notes</Label>
          <Textarea
            value={(data[SIGNAL_NOTES_KEY] as string) ?? ""}
            onChange={(e) => onField(SIGNAL_NOTES_KEY, e.target.value)}
            rows={2}
            className="mt-1 text-sm"
            placeholder="Anything else worth flagging from this call…"
          />
        </div>
      </div>
    </div>
  );
}
