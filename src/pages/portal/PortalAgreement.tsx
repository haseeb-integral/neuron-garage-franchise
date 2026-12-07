import { useState } from "react";
import { addressNote, changeMyAddress, recordsAddressNote } from "@/lib/faAddressCopy";
import { Link, Navigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { FunctionsHttpError } from "@supabase/supabase-js";
import { ArrowLeft, Check, Download, Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AgreementViewer } from "@/components/portal/AgreementViewer";
import { ConsentCard } from "@/components/portal/AgreementConsentCard";
import { SignatureNote, SignedSummary, SigningHelpBox, SigningProgress, SigningWords } from "@/components/portal/AgreementSigningHelp";
import { US_STATE_NAME_TO_ABBR } from "@/lib/usStates";
import { ESIGN_CONSENT_FULL_TEXT, ESIGN_CONSENT_VERSION } from "@/lib/portalForms/esign";
import { signingClosedNote } from "@/lib/franchiseAgreement";
import { signingProgress } from "@/lib/signingFlow";
import logo from "@/assets/neuron-garage-logo.png";
import {
  setupProblems, typedNameMatches, type FaComponent, type FaOwner, type FaPerson, type FaSetup, progressFileName,
} from "../../../supabase/functions/_shared/faSigning";

const STATE_ABBRS = [...new Set(Object.values(US_STATE_NAME_TO_ABBR))].sort();

interface SigningView {
  state: "none" | "open";
  packet_status: string;
  countersigned_at?: string | null;
  geographic_area: string;
  signer: { name: string; email: string };
  setup: FaSetup | null;
  setup_locked: boolean;
  prefill: { address: string; partnered: boolean | null; spouse_name: string; spouse_email: string };
  consented_at: string | null;
  required: FaComponent[];
  signed: { component: FaComponent; signed_at: string; signer_name: string }[];
  others: { role: "spouse" | "owner"; name: string; email: string }[];
  gates: { fdd: { ok: boolean; earliest: string | null }; agreement: { ok: boolean; earliest: string } };
  document: { url?: string | null; file_name: string; sha256: string; page_count: number; pages: Record<FaComponent, number> | null } | null;
}

async function call(body: Record<string, unknown>): Promise<SigningView> {
  const { data, error } = await supabase.functions.invoke("fa-sign", { body });
  if (error) {
    let message = "Please try again.";
    if (error instanceof FunctionsHttpError) {
      try { message = (await error.context.json())?.error ?? message; } catch { /* keep default */ }
    }
    throw new Error(message);
  }
  return data as SigningView;
}

/** The fully signed agreement. Each download is logged for the audit trail. */
async function downloadSigned() {
  const { data, error } = await supabase.functions.invoke("portal-fa-download", { body: { which: "signed" } });
  const res = data as { url?: string; file_name?: string } | null;
  if (error || !res?.url) throw new Error("Your signed agreement could not be opened. Please try again.");
  const file = await fetch(res.url);
  if (!file.ok) throw new Error("Your signed agreement could not be opened. Please try again.");
  const url = URL.createObjectURL(await file.blob());
  const a = document.createElement("a");
  a.href = url; a.download = res.file_name ?? "Neuron-Garage-Franchise-Agreement-Signed.pdf"; a.click();
  URL.revokeObjectURL(url);
}

/** The in-progress copy: the prospect's own signatures on the sent agreement, marked "not final". Built fresh and logged on each download. */
async function downloadInProgress(signerName: string) {
  const { data, error } = await supabase.functions.invoke("portal-fa-download", { body: { which: "in_progress" } });
  if (error || !(data instanceof Blob)) throw new Error("Your signed copy could not be made. Please try again.");
  const url = URL.createObjectURL(new Blob([data], { type: "application/pdf" }));
  const a = document.createElement("a");
  a.href = url; a.download = progressFileName(signerName);
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

// Plain-word wording approved by Sam Reed on Dec 7, 2026 (friendlier signing for first-time signers).
const ITEMS: Record<FaComponent, { title: string; what: string; check: string; button: string }> = {
  signature_page: { title: "Main signature page (page 40)", what: "This is your signature on the main Franchise Agreement.", check: "Check that the name shown below is correct.", button: "Sign the main agreement" },
  exhibit_a: { title: "Exhibit A: Geographic Area", what: "This confirms the area where you will run your Neuron Garage camps.", check: "Read the area shown below. Make sure it matches what you discussed with us.", button: "Sign Exhibit A" },
  exhibit_b: { title: "Exhibit B: Spouse or Partner Consent", what: "This page is about a spouse or domestic partner.", check: "", button: "Sign Exhibit B" },
  exhibit_c: { title: "Exhibit C: LLC Information", what: "This records your LLC's owners, managers and addresses.", check: "Check the details below before you sign.", button: "Sign Exhibit C" },
  exhibit_d: { title: "Exhibit D: Personal Guaranty", what: "This is a personal promise connected to your LLC's agreement. It is important.", check: "Please read Exhibit D carefully. Talk to us or your legal advisor about anything you do not understand. Sign as yourself. Do not add the LLC name or a title.", button: "Sign Exhibit D" },
};

const ROAD_MAP = [
  { title: "Tell us who is signing", text: "A few short questions about you and, if you have one, your LLC." },
  { title: "Read your agreement", text: "It is the same agreement we emailed you. You can zoom in and download it." },
  { title: "Sign the marked places", text: "We show you each place and explain it in plain words." },
  { title: "Neuron Garage adds the final signature", text: "Then we email you the fully signed copy." },
];

const today = () => new Date().toLocaleDateString("en-US", { timeZone: "America/Denver", year: "numeric", month: "long", day: "numeric" });
const signedWhen = (iso: string) => new Date(iso).toLocaleString(undefined, { dateStyle: "long", timeStyle: "short" });

type Stage = "guide" | "setup" | "consent" | "sign";

export default function PortalAgreement() {
  const { session, loading, accessChecked, role, portalCandidateId } = useAuth();
  const qc = useQueryClient();
  const key = ["portal-agreement-sign", portalCandidateId];
  const q = useQuery({
    queryKey: key, enabled: !!portalCandidateId, staleTime: Infinity, refetchOnWindowFocus: false,
    queryFn: () => call({ action: "status" }),
  });
  const [stage, setStage] = useState<Stage | null>(null);
  const [busy, setBusy] = useState(false);
  const [viewerReady, setViewerReady] = useState(false);
  const [jump, setJump] = useState<{ page: number; n: number } | null>(null);

  if (loading || (session && !accessChecked)) return <div className="min-h-screen flex items-center justify-center text-sm text-muted-foreground">Loading…</div>;
  if (!session) return <Navigate to="/portal/sign-in" replace state={{ from: "/portal/agreement" }} />;
  if (!portalCandidateId) return <Navigate to={role ? "/" : "/portal/sign-in"} replace />;

  const d = q.data;
  /** Server replies after a change carry no fresh file link, so keep the one already loaded. */
  const act = async (body: Record<string, unknown>, after?: (v: SigningView) => void) => {
    setBusy(true);
    try {
      const next = await call(body);
      qc.setQueryData<SigningView>(key, (prev) => ({ ...next, document: next.document ? { ...next.document, url: prev?.document?.url ?? null } : null }));
      qc.invalidateQueries({ queryKey: ["portal-agreement-signing-status", portalCandidateId] });
      after?.(next);
    } catch (e) {
      toast.error("That did not work", { description: e instanceof Error ? e.message : "Please try again." });
    } finally { setBusy(false); }
  };

  const current: Stage = stage ?? (d?.setup && d.consented_at ? "sign" : "guide");
  const afterGuide = () => setStage(!d?.setup ? "setup" : !d.consented_at ? "consent" : "sign");
  const closedNote = d?.state === "open" ? signingClosedNote(d.gates) : null;
  const progress = d ? signingProgress(d.required, d.signed) : null;
  const currentComponent = progress?.next ?? null;
  const allSigned = !!d?.setup && !!progress && progress.total > 0 && progress.next === null;
  const signedItems = d?.required.flatMap((component) => {
    const signature = d.signed.find((item) => item.component === component);
    return signature ? [{ key: component, title: ITEMS[component].title, when: signedWhen(signature.signed_at) }] : [];
  }) ?? [];

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="bg-portal-navy text-portal-navy-foreground">
        <div className="mx-auto max-w-6xl px-5 py-4 flex items-center justify-between gap-3">
          <Link to="/portal" className="inline-flex items-center gap-2 rounded-md bg-portal-red px-3 py-1.5 text-sm font-semibold text-portal-red-foreground hover:bg-portal-red/90"><ArrowLeft className="h-4 w-4" /> Back to your path</Link>
          <img src={logo} alt="Neuron Garage" className="h-8 w-auto rounded bg-background p-0.5" />
        </div>
      </header>
      <main className={`mx-auto px-5 py-6 space-y-5 ${current === "sign" ? "max-w-6xl" : "max-w-3xl"}`}>
        <h1 className="text-2xl font-extrabold text-portal-navy">Signing your Franchise Agreement</h1>

        {q.isLoading && <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</p>}
        {q.isError && <div role="alert" className="rounded-lg border border-destructive p-4 space-y-3">
          <p className="text-sm">Your agreement could not be loaded.</p>
          <Button variant="outline" onClick={() => q.refetch()}>Try again</Button>
        </div>}

        {d?.state === "none" && <div className="rounded-xl border p-5 text-sm space-y-2">
          <p className="font-semibold">Your agreement is not ready to sign yet.</p>
          <p className="text-muted-foreground">There is nothing you need to do right now. The Neuron Garage team will tell you when it is ready.</p>
        </div>}
        {d?.state === "none" && <SigningHelpBox />}

        {d?.state === "open" && d.packet_status === "completed" && (
          <section role="status" className="rounded-xl border-2 border-success bg-success/10 p-5 space-y-2" data-testid="fa-fully-signed">
            <p className="text-lg font-bold text-success flex items-center gap-2"><Check className="h-5 w-5" /> Your Franchise Agreement is fully signed.</p>
            <p className="text-sm">Everyone has signed, and Neuron Garage has countersigned{d.countersigned_at ? ` on ${new Date(d.countersigned_at).toLocaleDateString("en-US", { timeZone: "America/Denver", year: "numeric", month: "long", day: "numeric" })}` : ""}. That day is the date of your agreement. Welcome to Neuron Garage!</p>
            <p className="text-sm">The file has the full agreement with every signature, and a signature record at the end. Please save it for your records.</p>
            <Button className="bg-portal-navy text-portal-navy-foreground hover:bg-portal-navy/90" disabled={busy} onClick={async () => {
              setBusy(true);
              try { await downloadSigned(); toast.success("Your download has started", { description: "Check your Downloads folder." }); }
              catch (e) { toast.error("That did not work", { description: e instanceof Error ? e.message : "Please try again." }); }
              finally { setBusy(false); }
            }}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} Download the signed agreement
            </Button>
          </section>
        )}

        {d?.state === "open" && current === "guide" && (
          <>
            <section className="rounded-xl border p-6 space-y-4" data-testid="fa-guide">
              <p className="text-xl font-bold text-portal-navy">Welcome, {d.signer.name.split(" ")[0]}. We will take this one step at a time.</p>
              <p className="text-sm">This is the same Franchise Agreement we emailed you. You can read, zoom, and download it at any time before you sign.</p>
              <p className="text-sm">It is 1 agreement with up to 5 places to sign. We will show you each place and explain what it is.</p>
              <p className="text-sm">If anything is unclear, please pause. Talk to us or your legal advisor. You do not have to sign until your questions are answered.</p>
              <ol className="space-y-2" aria-label="The steps">
                {ROAD_MAP.map((step, i) => (
                  <li key={step.title} className="flex items-start gap-3 rounded-lg bg-muted/60 px-3 py-2 text-sm">
                    <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-portal-navy text-xs font-bold text-portal-navy-foreground">{i + 1}</span>
                    <span><span className="font-semibold">{step.title}.</span> {step.text}</span>
                  </li>
                ))}
              </ol>
              <p className="text-sm"><span className="font-semibold">Not signed today:</span> the Item 23 Receipt (already done), the Facility Use Agreement Addendum, and the General Release.</p>
              <Button className="bg-portal-navy text-portal-navy-foreground hover:bg-portal-navy/90" onClick={afterGuide}>
                {d.setup && d.consented_at ? "Go to my agreement" : "Get started"}
              </Button>
            </section>
            <SigningHelpBox />
            <SigningWords />
          </>
        )}

        {d?.state === "open" && current === "setup" && (
          <>
            <SetupForm view={d} busy={busy} onSave={(setup) => act({ action: "save_setup", setup }, (v) => setStage(v.consented_at ? "sign" : "consent"))} />
            <SigningHelpBox />
            <SigningWords />
          </>
        )}

        {d?.state === "open" && current === "consent" && (
          <>
            <p className="text-sm font-semibold text-muted-foreground">Before you sign: Franchise Agreement</p>
            <ConsentCard busy={busy} onAgree={() => act({ action: "consent", consent_text: ESIGN_CONSENT_FULL_TEXT, consent_version: ESIGN_CONSENT_VERSION }, () => setStage("sign"))} />
            <SigningHelpBox />
          </>
        )}

        {d?.state === "open" && current === "sign" && d.setup && (
          <>
            {allSigned && d.packet_status !== "completed" && <div role="status" className="rounded-xl border-2 border-success bg-success/10 p-4 text-sm space-y-1" data-testid="fa-all-signed">
              <p className="font-bold text-success flex items-center gap-2"><Check className="h-4 w-4" /> Thank you. Your part is complete.</p>
              <p>Here is what happens next. {d.others.length
                ? `${d.others.map((o) => o.name).join(" and ")} will sign through a private emailed link. Then Neuron Garage adds the final company signature.`
                : "Neuron Garage adds the final company signature."} We will email you when the fully signed copy is ready. You do not need to do anything else right now.</p>
              <div className="pt-2 space-y-2">
                <Button className="bg-portal-navy text-portal-navy-foreground hover:bg-portal-navy/90" disabled={busy} data-testid="fa-download-in-progress" onClick={async () => {
                  setBusy(true);
                  try { await downloadInProgress(d.signer.name); toast.success("Your download has started", { description: "Check your Downloads folder." }); }
                  catch (e) { toast.error("That did not work", { description: e instanceof Error ? e.message : "Please try again." }); }
                  finally { setBusy(false); }
                }}>
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} Download your signed copy
                </Button>
                <p className="text-muted-foreground">This copy shows your signatures and details on the agreement we sent you. It is marked "Not final" because Neuron Garage has not signed yet. The final copy comes after that.</p>
              </div>
            </div>}
            {!allSigned && closedNote && <GateNote text={closedNote} />}

            {progress && <SigningProgress completed={progress.completed} total={progress.total} current={progress.current} />}

            <div className="grid gap-6 lg:grid-cols-[1.25fr_1fr] items-start">
              <div className="lg:sticky lg:top-4">
                {d.document
                  ? <AgreementViewer url={d.document.url ?? null} sha256={d.document.sha256} fileName={d.document.file_name}
                      jump={jump} onReady={setViewerReady} onRetry={() => q.refetch()} />
                  : <p role="alert" className="rounded-md border border-destructive p-4 text-sm">Your agreement file is not ready. Please contact us.</p>}
              </div>
              <div className="space-y-3">
                <SigningHelpBox />
                {currentComponent && <SignatureNote name={d.signer.name} />}
                {currentComponent && (
                  <SignItem key={currentComponent} component={currentComponent} view={d} busy={busy} canSign={viewerReady && d.gates.fdd.ok && d.gates.agreement.ok && d.packet_status === "sent"}
                    viewerReady={viewerReady}
                    onJump={() => { const page = d.document?.pages?.[currentComponent]; if (page) setJump({ page, n: Date.now() }); }}
                    onSign={(typed, printed) => act({ action: "sign", component: currentComponent, typed_name: typed, printed_name: printed }, () => toast.success("Thank you — that signature is saved.", { description: ITEMS[currentComponent].title }))} />
                )}
                <SignedSummary items={signedItems} />
                {!d.setup_locked && <div className="space-y-1">
                  <Button variant="outline" size="sm" onClick={() => setStage("setup")}>Change my setup answers</Button>
                  <p className="text-xs text-muted-foreground">See something wrong, like a name or an LLC detail? You can change your answers until you sign your first item.</p>
                </div>}
                <SigningWords />
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}

function GateNote({ text }: { text: string }) {
  return <p role="status" data-testid="fa-gate" className="rounded-xl border-2 border-portal-yellow bg-portal-yellow/15 p-4 text-sm font-medium">{text}</p>;
}

const blankPerson = (name = "", address = ""): FaPerson => ({ name, address, title: "" });

function SetupForm({ view, busy, onSave }: { view: SigningView; busy: boolean; onSave: (s: FaSetup) => void }) {
  const me = view.signer.name, addr = view.prefill.address;
  const [s, setS] = useState<FaSetup>(() => view.setup ?? {
    signing_as: "llc", llc_name: "", llc_state: "", title: "",
    partnered: view.prefill.partnered ?? false, spouse_name: view.prefill.spouse_name, spouse_email: view.prefill.spouse_email,
    owners: [{ ...blankPerson(me, addr), percent: 100, email: "" }], officers: [blankPerson(me, addr)], records_address: addr, principals: [blankPerson(me, addr)],
  });
  const [answeredPartner, setAnsweredPartner] = useState(!!view.setup || view.prefill.partnered !== null);
  const [tried, setTried] = useState(false);
  const set = (patch: Partial<FaSetup>) => setS((p) => ({ ...p, ...patch }));
  const llc = s.signing_as === "llc";
  // The prospect's own title is the same on the signature page and in the owner list.
  const full: FaSetup = llc ? { ...s, owners: s.owners.map((o, i) => (i === 0 ? { ...o, name: me, title: s.title } : o)) } : s;
  const problems = [...(answeredPartner ? [] : ["Tell us if you are married or have a domestic partner."]), ...setupProblems(full, view.signer.email)];
  const knewPartner = !view.setup && view.prefill.partnered === true && !!view.prefill.spouse_email;

  return (
    <section className="rounded-xl border p-6 space-y-6" data-testid="fa-setup">
      <div className="space-y-1">
        <h2 className="text-xl font-bold text-portal-navy">A few questions first</h2>
        <p className="text-sm">Your answers are printed on your agreement, so please take your time. You can come back and change them until you sign your first item.</p>
      </div>

      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold">Are you signing as an LLC or in your own name?</legend>
        <RadioGroup value={s.signing_as} onValueChange={(v) => set({ signing_as: v as FaSetup["signing_as"] })} className="space-y-1">
          <label className="flex items-center gap-2 text-sm"><RadioGroupItem value="llc" /> As an LLC</label>
          <label className="flex items-center gap-2 text-sm"><RadioGroupItem value="individual" /> In my own name</label>
        </RadioGroup>
        <p className="text-xs text-muted-foreground">An LLC is a business you set up with your state. Not sure which one to pick? Talk to us or your legal advisor before you go on.</p>
        {!llc && <p className="text-xs text-muted-foreground">Signing in your own name skips Exhibit C and Exhibit D.</p>}
      </fieldset>

      {llc && (
        <div className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-[2fr_1fr]">
            <div><Label htmlFor="llc-name">LLC legal name</Label><Input id="llc-name" value={s.llc_name} maxLength={200} onChange={(e) => set({ llc_name: e.target.value })} placeholder="XYZ LLC" /></div>
            <div>
              <Label htmlFor="llc-state">State where the LLC was formed</Label>
              <Select value={s.llc_state} onValueChange={(v) => set({ llc_state: v })}>
                <SelectTrigger id="llc-state"><SelectValue placeholder="State" /></SelectTrigger>
                <SelectContent>{STATE_ABBRS.map((a) => <SelectItem key={a} value={a}>{a}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>
          <div><Label htmlFor="llc-title">Your title</Label><Input id="llc-title" aria-describedby="llc-title-help" value={s.title} maxLength={120} onChange={(e) => set({ title: e.target.value })} placeholder="Sole Member" />
            <p id="llc-title-help" className="mt-1 text-xs text-muted-foreground">Your title is your role in the LLC. Common LLC titles are Member, Managing Member or Manager. If you are the only owner, "Sole Member" is common. Not sure? Check your LLC papers, or talk to us or your legal advisor.</p></div>

          <PeopleRows title="Owners of the LLC" help="List every owner. The percents must add up to 100. Each other owner gets their own private signing link by email."
            rows={s.owners} lockFirst me={me} myTitle={s.title} owner addLabel="Add another owner" setup={s} onMyAddress={(v) => setS((p) => changeMyAddress(p, me, v))}
            onChange={(rows) => set({ owners: rows as FaOwner[] })} blank={() => ({ ...blankPerson(), percent: 0, email: "" })} />
          <PeopleRows title="Officers, directors or managers" help="List each one, with their home address and title. Common titles are Member, Managing Member or Manager."
            rows={s.officers} me={me} setup={s} addLabel="Add another person" onChange={(rows) => set({ officers: rows })} blank={() => blankPerson()} />
          <div><Label htmlFor="llc-records">Address where the LLC keeps its records</Label><Input id="llc-records" value={s.records_address} maxLength={300} aria-describedby="llc-records-help" onChange={(e) => set({ records_address: e.target.value })} />
            <p id="llc-records-help" className="mt-1 text-xs text-muted-foreground">{recordsAddressNote(s)}</p></div>
          <PeopleRows title="People who will work full time on the camp" help="List each principal officer or partner who will give their full-time effort to the camp."
            rows={s.principals} me={me} setup={s} addLabel="Add another person" onChange={(rows) => set({ principals: rows })} blank={() => blankPerson()} />
        </div>
      )}

      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold">Are you married, or do you have a domestic partner?</legend>
        <p className="text-xs text-muted-foreground">We ask because the agreement has a page (Exhibit B) for a spouse or partner to sign. If you have one, we email them their own private link.</p>
        {knewPartner && <p className="text-xs rounded-md bg-portal-yellow/15 border border-portal-yellow px-3 py-2">We have this from your earlier answers. Is this still right? Please change it if not.</p>}
        <RadioGroup value={answeredPartner ? (s.partnered ? "yes" : "no") : ""} onValueChange={(v) => { setAnsweredPartner(true); set({ partnered: v === "yes" }); }} className="space-y-1">
          <label className="flex items-center gap-2 text-sm"><RadioGroupItem value="yes" /> Yes</label>
          <label className="flex items-center gap-2 text-sm"><RadioGroupItem value="no" /> No</label>
        </RadioGroup>
        {answeredPartner && s.partnered && (
          <div className="grid gap-3 sm:grid-cols-2 pt-1">
            <div><Label htmlFor="sp-name">Their name</Label><Input id="sp-name" value={s.spouse_name} maxLength={120} onChange={(e) => set({ spouse_name: e.target.value })} /></div>
            <div><Label htmlFor="sp-email">Their email</Label><Input id="sp-email" type="email" value={s.spouse_email} maxLength={200} onChange={(e) => set({ spouse_email: e.target.value })} /></div>
          </div>
        )}
      </fieldset>

      {tried && problems.length > 0 && <ul role="alert" className="list-disc pl-5 text-sm text-destructive">{problems.map((p) => <li key={p}>{p}</li>)}</ul>}
      <Button disabled={busy} className="bg-portal-navy text-portal-navy-foreground hover:bg-portal-navy/90"
        onClick={() => { setTried(true); if (!problems.length) onSave(full); }}>
        {busy && <Loader2 className="h-4 w-4 animate-spin" />} Save and continue
      </Button>
    </section>
  );
}

function PeopleRows({ title, help, rows, onChange, blank, addLabel, owner = false, lockFirst = false, me = "", myTitle = "", setup, onMyAddress }: {
  title: string; help: string; rows: (FaPerson | FaOwner)[]; onChange: (rows: (FaPerson | FaOwner)[]) => void; blank: () => FaPerson | FaOwner;
  addLabel: string; owner?: boolean; lockFirst?: boolean; me?: string; myTitle?: string;
  setup: FaSetup; onMyAddress?: (address: string) => void;
}) {
  const edit = (i: number, patch: Partial<FaOwner>) => onChange(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-semibold">{title}</legend>
      <p className="text-xs text-muted-foreground">{help}</p>
      {rows.map((r, i) => {
        const mine = lockFirst && i === 0;
        return (
          <div key={i} className="rounded-lg border p-3 grid gap-2 sm:grid-cols-2">
            <div><Label className="text-xs">Name</Label><Input aria-label={`${title} ${i + 1} name`} value={mine ? me : r.name} readOnly={mine} maxLength={120} onChange={(e) => edit(i, { name: e.target.value })} /></div>
            <div><Label className="text-xs">Title</Label><Input aria-label={`${title} ${i + 1} title`} value={mine ? myTitle : r.title} readOnly={mine} maxLength={120} onChange={(e) => edit(i, { title: e.target.value })} /></div>
            <div className="sm:col-span-2"><Label className="text-xs">Address</Label><Input aria-label={`${title} ${i + 1} address`} value={r.address} maxLength={300} onChange={(e) => (mine && onMyAddress ? onMyAddress(e.target.value) : edit(i, { address: e.target.value }))} />
              <p className="mt-1 text-xs text-muted-foreground">{addressNote(setup, me, r, mine)}</p></div>
            {owner && <div><Label className="text-xs">Percent owned</Label><Input aria-label={`${title} ${i + 1} percent`} type="number" min={0} max={100} step="0.01" value={(r as FaOwner).percent || ""} onChange={(e) => edit(i, { percent: Number(e.target.value) })} /></div>}
            {owner && !mine && <div><Label className="text-xs">Email</Label><Input aria-label={`${title} ${i + 1} email`} type="email" value={(r as FaOwner).email} maxLength={200} onChange={(e) => edit(i, { email: e.target.value })} /></div>}
            {!mine && rows.length > 1 && <div className="sm:col-span-2"><Button type="button" variant="ghost" size="sm" onClick={() => onChange(rows.filter((_, j) => j !== i))}><Trash2 className="h-3.5 w-3.5" /> Remove</Button></div>}
          </div>
        );
      })}
      {rows.length < 10 && <Button type="button" variant="outline" size="sm" onClick={() => onChange([...rows, blank()])}><Plus className="h-3.5 w-3.5" /> {addLabel}</Button>}
    </fieldset>
  );
}

function SignItem({ component, view, busy, canSign, viewerReady, onJump, onSign }: {
  component: FaComponent; view: SigningView; busy: boolean; canSign: boolean; viewerReady: boolean; onJump: () => void; onSign: (typed: string, printed: string) => void;
}) {
  const setup = view.setup!;
  const llc = setup.signing_as === "llc";
  const [typed, setTyped] = useState("");
  const [printed, setPrinted] = useState(view.signer.name);
  const signature = view.signed.find((x) => x.component === component);
  const mine = view.required.includes(component);
  const skipped = !llc && (component === "exhibit_c" || component === "exhibit_d");
  const spouseSigns = component === "exhibit_b" && setup.partnered;
  const nameOk = typedNameMatches(typed, view.signer.name) && typedNameMatches(printed, view.signer.name);
  const id = `sig-${component}`;

  return (
    <section data-testid={`fa-item-${component}`} className={`rounded-xl border-2 p-4 space-y-3 ${signature ? "border-success bg-success/10" : skipped ? "border-border opacity-70" : "border-border bg-card"}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="font-bold text-portal-navy">{ITEMS[component].title}</h3>
        <Button variant="outline" size="sm" disabled={!viewerReady} onClick={onJump}>Show me this page in the agreement</Button>
      </div>

      {skipped ? <p className="text-sm text-muted-foreground">Nothing to do here. This item is only for people signing as an LLC, and you are signing in your own name.</p>
        : spouseSigns
          ? <p className="text-sm">Your spouse or domestic partner signs this page, not you. We will email them their own private link after you finish your items.</p>
          : component === "exhibit_b"
            ? <p className="text-sm">{ITEMS.exhibit_b.what} You told us you are not married and do not have a domestic partner. By signing here, you state that you are not married and do not have a legal spouse or domestic partner.</p>
            : <div className="text-sm space-y-1">
                <p><span className="font-semibold">What this is: </span>{ITEMS[component].what}</p>
                <p><span className="font-semibold">What to check: </span>{component === "signature_page" && llc ? "Check that your name, your LLC name and your title shown below are correct." : ITEMS[component].check}</p>
              </div>}

      {spouseSigns && <p className="text-sm rounded-md bg-muted px-3 py-2">{setup.spouse_name} signs this at {setup.spouse_email}. You do not sign this item.</p>}
      {component === "exhibit_a" && <p className="text-sm rounded-md bg-muted px-3 py-2 whitespace-pre-wrap"><span className="font-semibold">Your Geographic Area: </span>{view.geographic_area}</p>}
      {component === "signature_page" && mine && <p className="text-sm rounded-md bg-muted px-3 py-2">You are signing as: <span className="font-semibold">{llc ? `${setup.llc_name}, ${view.signer.name}, ${setup.title}` : view.signer.name}</span></p>}
      {component === "exhibit_c" && mine && (
        <div className="text-xs rounded-md bg-muted px-3 py-2 space-y-1">
          <p><span className="font-semibold">LLC:</span> {setup.llc_name}</p>
          <p><span className="font-semibold">Owners:</span> {setup.owners.map((o) => `${o.name} (${o.title}, ${o.percent}%)`).join("; ")}</p>
          <p><span className="font-semibold">Officers, directors or managers:</span> {setup.officers.map((o) => `${o.name} (${o.title})`).join("; ")}</p>
          <p><span className="font-semibold">Records kept at:</span> {setup.records_address}</p>
          <p><span className="font-semibold">Working full time on the camp:</span> {setup.principals.map((o) => `${o.name} (${o.title})`).join("; ")}</p>
        </div>
      )}
      {component === "exhibit_d" && mine && <p className="text-sm rounded-md bg-muted px-3 py-2">You personally guarantee the agreement for <span className="font-semibold">{setup.llc_name}, a(n) {setup.llc_state} limited liability company</span>.</p>}

      {signature ? (
        <p className="flex items-center gap-2 text-sm font-semibold text-success"><Check className="h-4 w-4" /> Done. This item is signed · {signedWhen(signature.signed_at)}</p>
      ) : mine ? (
        <div className="space-y-2">
          <div>
            <Label htmlFor={id}>Type your full legal name here to sign</Label>
            <Input id={id} className="h-12 text-lg font-serif italic" value={typed} disabled={!canSign} autoComplete="off" onChange={(e) => setTyped(e.target.value)} />
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <div><Label htmlFor={`${id}-print`}>Printed name</Label><Input id={`${id}-print`} value={printed} disabled={!canSign} onChange={(e) => setPrinted(e.target.value)} /></div>
            <div><Label htmlFor={`${id}-date`}>Date</Label><Input id={`${id}-date`} value={today()} readOnly /></div>
          </div>
          {typed && !nameOk && <p className="text-xs text-muted-foreground">Your typed name and printed name should match {view.signer.name}. If your name is spelled wrong here, please contact us and we will fix it.</p>}
          {!canSign && <p className="text-xs text-muted-foreground">{!(view.gates.fdd.ok && view.gates.agreement.ok) ? "You can sign this item when signing opens. You can read it now." : "The signature box opens when your agreement has finished loading."}</p>}
          <Button disabled={!canSign || !nameOk || busy} className="bg-portal-navy text-portal-navy-foreground hover:bg-portal-navy/90" onClick={() => onSign(typed.trim(), printed.trim())}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />} {ITEMS[component].button}
          </Button>
        </div>
      ) : null}
    </section>
  );
}
