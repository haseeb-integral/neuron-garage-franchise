import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { FunctionsHttpError } from "@supabase/supabase-js";
import { Check, Download, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { AgreementViewer } from "@/components/portal/AgreementViewer";
import { ConsentCard } from "@/components/portal/AgreementConsentCard";
import { SignatureNote, SignedSummary, SigningHelpBox, SigningProgress, SigningWords } from "@/components/portal/AgreementSigningHelp";
import { ESIGN_CONSENT_FULL_TEXT, ESIGN_CONSENT_VERSION } from "@/lib/portalForms/esign";
import { signingProgress } from "@/lib/signingFlow";
import logo from "@/assets/neuron-garage-logo.png";
import { typedNameMatches, type FaComponent } from "../../supabase/functions/_shared/faSigning";

type Item = "exhibit_b" | "exhibit_d";
interface LinkView {
  state: "open" | "signed" | "expired" | "cancelled" | "invalid";
  signer?: { name: string; role?: "spouse" | "owner"; partnered?: boolean | null };
  franchisee?: string; franchisee_person?: string; llc_name?: string; llc_state?: string; spouse_of_name?: string;
  consented_at?: string | null;
  required?: Item[] | null;
  signed?: { component: Item; signed_at: string }[];
  expires_at?: string;
  /** Set once this signer has finished, while the agreement still waits on someone else. */
  in_progress_copy?: { file_name: string } | null;
  document?: { url?: string | null; file_name: string; sha256: string; page_count: number; pages: Record<FaComponent, number> | null } | null;
}

const CONTACT = "Kaylie Reed, kaylie.reed@neurongarage.com, (970) 239-1054";
const today = () => new Date().toLocaleDateString("en-US", { timeZone: "America/Denver", year: "numeric", month: "long", day: "numeric" });
const signedWhen = (iso: string) => new Date(iso).toLocaleString(undefined, { dateStyle: "long", timeStyle: "short" });
const day = (iso?: string) => (iso ? new Date(iso).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" }) : "");

async function call(body: Record<string, unknown>): Promise<LinkView> {
  const { data, error } = await supabase.functions.invoke("fa-sign-link", { body });
  if (error) {
    let message = "Please try again.";
    if (error instanceof FunctionsHttpError) {
      try { message = (await error.context.json())?.error ?? message; } catch { /* keep default */ }
    }
    throw new Error(message);
  }
  return data as LinkView;
}

/** The in-progress copy: the signatures saved so far on the sent agreement, marked "not final". Built fresh and logged on each download. */
async function downloadInProgress(token: string, fileName: string) {
  const { data, error } = await supabase.functions.invoke("fa-sign-link", { body: { action: "in_progress_copy", token } });
  if (error || !(data instanceof Blob)) throw new Error("Your signed copy could not be made. Please try again.");
  const url = URL.createObjectURL(new Blob([data], { type: "application/pdf" }));
  const a = document.createElement("a");
  a.href = url; a.download = fileName;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

/** Signing page for a spouse, partner or extra owner. They arrive from a private emailed link; no account. */
export default function SignAgreementLink() {
  // The secret is after "#", so it is never sent to a server as part of the page address.
  const [token] = useState(() => window.location.hash.replace(/^#/, "").trim());
  const valid = /^[0-9a-f]{64}$/.test(token);
  const qc = useQueryClient();
  const key = ["fa-sign-link", token];
  const q = useQuery({ queryKey: key, enabled: valid, staleTime: Infinity, refetchOnWindowFocus: false, retry: false, queryFn: () => call({ action: "status", token }) });
  const [busy, setBusy] = useState(false);
  const [viewerReady, setViewerReady] = useState(false);
  const [jump, setJump] = useState<{ page: number; n: number } | null>(null);
  useEffect(() => { document.title = "Sign the Franchise Agreement | Neuron Garage"; }, []);

  const act = async (body: Record<string, unknown>, done?: string) => {
    setBusy(true);
    try {
      const next = await call({ ...body, token });
      qc.setQueryData<LinkView>(key, (prev) => ({ ...next, document: next.document ? { ...next.document, url: prev?.document?.url ?? null } : next.document }));
      if (done) toast.success(done);
    } catch (e) {
      toast.error("That did not work", { description: e instanceof Error ? e.message : "Please try again." });
    } finally { setBusy(false); }
  };

  const d = q.data;
  const state = !valid ? "invalid" : d?.state;
  const owner = d?.signer?.role === "owner";
  const progress = d?.required ? signingProgress(d.required, d.signed ?? []) : null;
  const currentComponent = progress?.next ?? null;
  const signedItems = d?.required?.flatMap((component) => {
    const signature = d.signed?.find((item) => item.component === component);
    return signature ? [{ key: component, title: component === "exhibit_b" ? "Exhibit B: Spouse or Partner Consent" : "Exhibit D: Personal Guaranty", when: signedWhen(signature.signed_at) }] : [];
  }) ?? [];

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="bg-portal-navy text-portal-navy-foreground">
        <div className="mx-auto max-w-6xl px-5 py-4 flex items-center justify-between gap-3">
          <span className="font-bold">Neuron Garage Franchise Agreement</span>
          <img src={logo} alt="Neuron Garage" className="h-8 w-auto rounded bg-background p-0.5" />
        </div>
      </header>
      <main className={`mx-auto px-5 py-6 space-y-5 ${state === "open" && d?.consented_at && d.required ? "max-w-6xl" : "max-w-3xl"}`}>
        {valid && q.isLoading && <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</p>}
        {q.isError && <div role="alert" className="rounded-lg border border-destructive p-4 space-y-3">
          <p className="text-sm">This page could not be loaded.</p>
          <Button variant="outline" onClick={() => q.refetch()}>Try again</Button>
        </div>}

        {state === "invalid" && <Notice title="This link does not work" text={`Please open the newest link from your email. If it still does not work, ask for a new one. ${CONTACT}.`} />}
        {state === "expired" && <Notice title="This link has expired" text={`For your safety, signing links stop working after 14 days. Please ask for a new one. ${CONTACT}.`} />}
        {state === "cancelled" && <Notice title="This signing was cancelled" text={`There is nothing for you to sign right now. Questions? ${CONTACT}.`} />}
        {state === "signed" && (
          <div role="status" className="rounded-xl border-2 border-success bg-success/10 p-5 space-y-2" data-testid="link-signed">
            <p className="font-bold text-success flex items-center gap-2"><Check className="h-5 w-5" /> Thank you{d?.signer?.name ? `, ${d.signer.name}` : ""}. You have signed.</p>
            {(d?.signed ?? []).map((s) => <p key={s.component} className="text-sm">{s.component === "exhibit_b" ? "Exhibit B" : "Exhibit D"} · signed {signedWhen(s.signed_at)}</p>)}
            <p className="text-sm">When everyone has signed, we will email you a link to the fully signed agreement. You can close this page.</p>
            {d?.in_progress_copy && (
              <div className="pt-2 space-y-2">
                <Button className="bg-portal-navy text-portal-navy-foreground hover:bg-portal-navy/90" disabled={busy} data-testid="link-download-in-progress" onClick={async () => {
                  setBusy(true);
                  try { await downloadInProgress(token, d.in_progress_copy!.file_name); toast.success("Your download has started", { description: "Check your Downloads folder." }); }
                  catch (e) { toast.error("That did not work", { description: e instanceof Error ? e.message : "Please try again." }); }
                  finally { setBusy(false); }
                }}>
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} Download your signed copy
                </Button>
                <p className="text-sm text-muted-foreground">This copy shows the signatures saved so far on the agreement that was sent. It is marked "Not final" because Neuron Garage has not signed yet. The final copy comes after that.</p>
              </div>
            )}
          </div>
        )}

        {state === "open" && d && (
          <>
            <div className="space-y-2">
              <h1 className="text-2xl font-extrabold text-portal-navy">Hi {d.signer?.name}</h1>
              <p className="text-sm">
                {d.franchisee_person} is signing a Neuron Garage Franchise Agreement{d.llc_name ? ` for ${d.llc_name}` : ""}.{" "}
                {owner ? "As an owner, you are asked to sign the Personal Guaranty (Exhibit D)." : `As the spouse or domestic partner of ${d.spouse_of_name}, you are asked to sign the Spouse or Partner Consent (Exhibit B).`}
              </p>
              <p className="text-sm">We will take this one step at a time. You can read, zoom, and download the full agreement before you sign. If anything is unclear, please pause. Talk to us or your legal advisor. You do not have to sign until your questions are answered.</p>
              <p className="text-sm text-muted-foreground">This link is only for you{d.expires_at ? ` and stops working on ${day(d.expires_at)}` : ""}. If it stops working, we can send you a new one.</p>
            </div>
            <SigningHelpBox />

            {owner && d.signer?.partnered === null && <OwnerPartnerQuestion busy={busy} onAnswer={(a) => act({ action: "answer_partner", ...a })} />}

            {d.required && !d.consented_at && (
              <>
                <p className="text-sm font-semibold text-muted-foreground">Before you sign: Franchise Agreement</p>
                <ConsentCard busy={busy} onAgree={() => act({ action: "consent", consent_text: ESIGN_CONSENT_FULL_TEXT, consent_version: ESIGN_CONSENT_VERSION })} />
              </>
            )}

            {d.required && d.consented_at && (
              <div className="grid gap-6 lg:grid-cols-[1.25fr_1fr] items-start">
                <div className="lg:sticky lg:top-4">
                  {d.document
                    ? <AgreementViewer url={d.document.url ?? null} sha256={d.document.sha256} fileName={d.document.file_name}
                        jump={jump} onReady={setViewerReady} onRetry={() => q.refetch()} />
                    : <p role="alert" className="rounded-md border border-destructive p-4 text-sm">The agreement file is not ready. Please contact us.</p>}
                </div>
                <div className="space-y-3">
                  {progress && <SigningProgress completed={progress.completed} total={progress.total} current={progress.current} />}
                  {currentComponent && <SignatureNote name={d.signer?.name ?? ""} />}
                  {currentComponent && (
                    <LinkSignItem key={currentComponent} component={currentComponent} view={d} busy={busy} viewerReady={viewerReady}
                      onJump={() => { const page = d.document?.pages?.[currentComponent]; if (page) setJump({ page, n: Date.now() }); }}
                      onSign={(typed, printed) => act({ action: "sign", component: currentComponent, typed_name: typed, printed_name: printed }, "Thank you — that signature is saved.")} />
                  )}
                  <SignedSummary items={signedItems} />
                  <SigningWords />
                </div>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}

function Notice({ title, text }: { title: string; text: string }) {
  return <div role="alert" className="rounded-xl border p-5 space-y-2" data-testid="link-notice"><p className="font-bold text-portal-navy">{title}</p><p className="text-sm text-muted-foreground">{text}</p></div>;
}

function OwnerPartnerQuestion({ busy, onAnswer }: { busy: boolean; onAnswer: (a: { partnered: boolean; spouse_name?: string; spouse_email?: string }) => void }) {
  const [answer, setAnswer] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const ready = answer === "no" || (answer === "yes" && name.trim().length > 1 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim()));
  return (
    <section className="rounded-xl border p-6 space-y-3" data-testid="link-partner-question">
      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold">Are you married, or do you have a domestic partner?</legend>
        <p className="text-xs text-muted-foreground">The agreement asks the spouse or partner of each owner to sign a consent (Exhibit B). If you have one, we will email them their own private link.</p>
        <RadioGroup value={answer} onValueChange={setAnswer} className="space-y-1">
          <label className="flex items-center gap-2 text-sm"><RadioGroupItem value="yes" /> Yes</label>
          <label className="flex items-center gap-2 text-sm"><RadioGroupItem value="no" /> No</label>
        </RadioGroup>
      </fieldset>
      {answer === "yes" && (
        <div className="grid gap-3 sm:grid-cols-2">
          <div><Label htmlFor="osp-name">Their name</Label><Input id="osp-name" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} /></div>
          <div><Label htmlFor="osp-email">Their email</Label><Input id="osp-email" type="email" value={email} maxLength={200} onChange={(e) => setEmail(e.target.value)} /></div>
        </div>
      )}
      <p className="text-xs text-muted-foreground">You cannot change this answer after you save it.</p>
      <Button disabled={!ready || busy} className="bg-portal-navy text-portal-navy-foreground hover:bg-portal-navy/90"
        onClick={() => onAnswer(answer === "yes" ? { partnered: true, spouse_name: name.trim(), spouse_email: email.trim() } : { partnered: false })}>
        {busy && <Loader2 className="h-4 w-4 animate-spin" />} Save and continue
      </Button>
    </section>
  );
}

function LinkSignItem({ component, view, busy, viewerReady, onJump, onSign }: {
  component: Item; view: LinkView; busy: boolean; viewerReady: boolean; onJump: () => void; onSign: (typed: string, printed: string) => void;
}) {
  const name = view.signer?.name ?? "";
  const [typed, setTyped] = useState("");
  const [printed, setPrinted] = useState(name);
  const signature = view.signed?.find((s) => s.component === component);
  const nameOk = typedNameMatches(typed, name) && typedNameMatches(printed, name);
  const spouse = view.signer?.role === "spouse";
  const id = `link-sig-${component}`;
  return (
    <section data-testid={`link-item-${component}`} className={`rounded-xl border-2 p-4 space-y-3 ${signature ? "border-success bg-success/10" : "border-border bg-card"}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h2 className="font-bold text-portal-navy">{component === "exhibit_b" ? "Exhibit B: Spouse or Partner Consent" : "Exhibit D: Personal Guaranty"}</h2>
        <Button variant="outline" size="sm" disabled={!viewerReady} onClick={onJump}>Show me this page in the agreement</Button>
      </div>
      {component === "exhibit_d" && <>
        <div className="text-sm space-y-1">
          <p><span className="font-semibold">What this is: </span>This is a personal promise connected to the LLC's agreement. It is important.</p>
          <p><span className="font-semibold">What to check: </span>Please read Exhibit D carefully. Talk to us or your legal advisor about anything you do not understand. Sign as yourself. Do not add the LLC name or a title.</p>
        </div>
        <p className="text-sm rounded-md bg-muted px-3 py-2">You personally guarantee the agreement for <span className="font-semibold">{view.llc_name}, a(n) {view.llc_state} limited liability company</span>. Please read Exhibit D in full before you sign.</p>
      </>}
      {component === "exhibit_b" && spouse && (
        <div className="text-sm space-y-1">
          <p><span className="font-semibold">What this is: </span>This is your consent, as the spouse or domestic partner, to the Franchise Agreement being signed.</p>
          <p>By signing, you state that:</p>
          <ol className="list-decimal pl-5 space-y-1">
            <li>You have read and understand the Neuron Garage Franchise Agreement and the Franchise Disclosure Document.</li>
            <li>You consent to the terms and conditions of the Franchise Agreement, including those about transfer.</li>
            <li>You consent to the Franchise Agreement being signed by the franchisee.</li>
            <li>You consent to the signing of the Guaranty and Assumption of Franchisee's Obligations.</li>
          </ol>
        </div>
      )}
      {component === "exhibit_b" && !spouse && <p className="text-sm">You told us you are not married and do not have a domestic partner. By signing here, you state that you are not married and do not have a legal spouse or domestic partner.</p>}

      {signature ? (
        <p className="flex items-center gap-2 text-sm font-semibold text-success"><Check className="h-4 w-4" /> Done. This item is signed · {signedWhen(signature.signed_at)}</p>
      ) : (
        <div className="space-y-2">
          <div>
            <Label htmlFor={id}>Type your full legal name here to sign</Label>
            <Input id={id} className="h-12 text-lg font-serif italic" value={typed} disabled={!viewerReady} autoComplete="off" onChange={(e) => setTyped(e.target.value)} />
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <div><Label htmlFor={`${id}-print`}>Printed name</Label><Input id={`${id}-print`} value={printed} disabled={!viewerReady} onChange={(e) => setPrinted(e.target.value)} /></div>
            <div><Label htmlFor={`${id}-date`}>Date</Label><Input id={`${id}-date`} value={today()} readOnly /></div>
          </div>
          {typed && !nameOk && <p className="text-xs text-muted-foreground">Your typed name and printed name should match {name}. If your name is spelled wrong here, please contact us.</p>}
          <Button disabled={!viewerReady || !nameOk || busy} className="bg-portal-navy text-portal-navy-foreground hover:bg-portal-navy/90" onClick={() => onSign(typed.trim(), printed.trim())}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />} {component === "exhibit_b" ? "Sign Exhibit B" : "Sign Exhibit D"}
          </Button>
        </div>
      )}
    </section>
  );
}
