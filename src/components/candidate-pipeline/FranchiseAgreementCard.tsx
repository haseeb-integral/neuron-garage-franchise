import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { FunctionsHttpError } from "@supabase/supabase-js";
import { FileSignature, Loader2, Upload, Send, XCircle, Download, Lock } from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { SpouseForAgreement } from "./SpouseForAgreement";
import { FaCountersignPanel } from "./FaCountersignPanel";
import { logActivity } from "@/lib/candidateActivity";
import {
  FA_SIGNER_ROLE_LABEL, FA_SIGNER_STATUS_LABEL, FA_STATUS_LABEL, canCancel, inviteNote, usesLink, finishedCopyBlocker, formatAgreementDay, isEditable, sendBlockers, shortFingerprint,
  type FaPacketStatus,
} from "@/lib/franchiseAgreement";

const BUCKET = "franchise-agreements";
const when = (iso?: string | null) => (iso ? format(new Date(iso), "MMM d, yyyy h:mm a") : "");

const callStaff = (body: Record<string, unknown>) => callFn("fa-staff", body);
async function callFn(fn: string, body: Record<string, unknown>) {
  const { data, error } = await supabase.functions.invoke(fn, { body });
  if (error) {
    let message = error.message;
    if (error instanceof FunctionsHttpError) {
      try { message = (await error.context.json())?.error ?? message; } catch { /* keep default */ }
    }
    throw new Error(typeof message === "string" ? message : "Please try again.");
  }
  return data;
}

export function FranchiseAgreementCard({ candidateDbId }: { candidateDbId?: string }) {
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [area, setArea] = useState<string | null>(null);
  const [unlocked, setUnlocked] = useState(false);
  const [versionLabel, setVersionLabel] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmSend, setConfirmSend] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [newLink, setNewLink] = useState<{ url: string; email_status: string; name: string; email: string; expires_at: string } | null>(null);

  const key = ["franchise-agreement", candidateDbId];
  const q = useQuery({
    queryKey: key,
    enabled: !!candidateDbId,
    refetchOnMount: "always", // the compliance override is changed on another tab
    queryFn: async () => {
      const [templates, packets, cand] = await Promise.all([
        supabase.from("fa_templates").select("id, version_label, file_name, bucket_path, file_sha256, page_count, is_active, created_at").order("created_at", { ascending: false }),
        supabase.from("fa_packets").select("*").eq("candidate_id", candidateDbId!).order("created_at", { ascending: false }),
        supabase.from("candidates").select("email").eq("id", candidateDbId!).maybeSingle(),
      ]);
      const copy = await supabase.rpc("fa_finished_copy_status", { _candidate_id: candidateDbId! });
      const overridden = await supabase.rpc("fa_wait_overridden", { _candidate_id: candidateDbId! });
      const err = templates.error ?? packets.error ?? cand.error ?? copy.error ?? overridden.error;
      if (err) throw err;
      const open = (packets.data ?? []).find((p) => p.status !== "cancelled") ?? null;
      const signers = open
        ? (await supabase.from("fa_signers").select("id, role, name, email, status, signed_at, invite_status, invite_sent_at, token_expires_at, copy_status, copy_sent_at").eq("packet_id", open.id).order("created_at")).data ?? []
        : [];
      return {
        templates: templates.data ?? [], open, signers,
        cancelled: (packets.data ?? []).filter((p) => p.status === "cancelled"),
        email: cand.data?.email ?? null,
        finishedCopy: copy.data?.[0] ?? null,
        waitOverridden: overridden.data === true,
      };
    },
  });

  if (!candidateDbId) return null;
  const d = q.data;
  const active = d?.templates.find((t) => t.is_active) ?? null;
  const open = d?.open ?? null;
  const status = (open?.status ?? null) as FaPacketStatus | null;
  const editable = isEditable(status);
  // Once a finished agreement has been emailed, its Exhibit A is shown and locked until staff choose to change it.
  const sentCopy = d?.finishedCopy ?? null;
  const areaLocked = editable && !!sentCopy && !unlocked;
  const areaValue = areaLocked ? sentCopy!.geographic_area : area ?? open?.geographic_area ?? "";
  const usedTemplate = d?.templates.find((t) => t.id === open?.template_id) ?? active;
  const copyBlocker = finishedCopyBlocker(d?.finishedCopy, { geographicArea: areaValue, templateSha256: active?.file_sha256 }, d?.waitOverridden);
  // The admin compliance override is being used to open signing before the 7 days are over.
  const overrideInUse = !!sentCopy && !sentCopy.wait_over && !!d?.waitOverridden;
  const blockers = [...sendBlockers({ hasActiveVersion: !!active, geographicArea: areaValue, candidateEmail: d?.email }), ...(copyBlocker ? [copyBlocker] : [])];

  const run = async (name: string, fn: () => Promise<void>) => {
    setBusy(name);
    try { await fn(); await qc.invalidateQueries({ queryKey: key }); }
    catch (e) { toast.error("That did not work", { description: e instanceof Error ? e.message : "Please try again." }); }
    finally { setBusy(null); }
  };

  const uploadVersion = (file: File) => run("upload", async () => {
    if (file.type !== "application/pdf") throw new Error("Please choose a PDF file.");
    const safe = file.name.replace(/[^A-Za-z0-9._-]+/g, "_").replace(/\.pdf$/i, "");
    const path = `templates/${crypto.randomUUID()}-${safe}.pdf`;
    const up = await supabase.storage.from(BUCKET).upload(path, file, { contentType: "application/pdf" });
    if (up.error) throw new Error(up.error.message);
    await callStaff({ action: "register_template", bucket_path: path, file_name: file.name, version_label: versionLabel.trim() });
    setVersionLabel("");
    toast.success("Agreement version saved", { description: "New signings will use this version." });
  });

  const saveDraft = () => run("save", async () => {
    await callStaff({ action: "save_draft", candidate_id: candidateDbId, template_id: active!.id, geographic_area: areaValue });
    setArea(null);
    toast.success("Draft saved");
  });

  const send = () => run("send", async () => {
    const saved = await callStaff({ action: "save_draft", candidate_id: candidateDbId, template_id: active!.id, geographic_area: areaValue });
    await callStaff({ action: "send", packet_id: saved.packet.id });
    setArea(null);
    await logActivity(candidateDbId, "note", `Franchise agreement sent for signing (${active!.version_label})`, { source: "franchise_agreement" });
    toast.success("Agreement sent for signing");
  });

  const resend = (signerId: string) => run(`resend-${signerId}`, async () => {
    const res = await callStaff({ action: "resend_link", signer_id: signerId });
    setNewLink(res.link);
  });

  const cancel = () => run("cancel", async () => {
    await callStaff({ action: "cancel", packet_id: open!.id, reason: cancelReason.trim() });
    await logActivity(candidateDbId, "note", `Franchise agreement signing cancelled: ${cancelReason.trim()}`, { source: "franchise_agreement" });
    setCancelReason(""); setCancelOpen(false);
    toast.success("Agreement cancelled", { description: "It is kept in the history below." });
  });

  const download = (t: { bucket_path: string; file_name: string }) => run("download", async () => {
    const { data, error } = await supabase.storage.from(BUCKET).download(t.bucket_path);
    if (error || !data) throw new Error("The file could not be downloaded.");
    const url = URL.createObjectURL(data);
    const a = document.createElement("a");
    a.href = url; a.download = t.file_name; a.click();
    URL.revokeObjectURL(url);
  });

  return (
    <section className="mt-4 rounded-lg border bg-card p-4 space-y-3" data-testid="franchise-agreement-card">
      <div className="flex flex-wrap items-center gap-2">
        <FileSignature className="h-4 w-4 text-primary" />
        <h4 className="text-sm font-semibold text-primary">Franchise Agreement</h4>
        {status && <Badge variant={status === "completed" ? "default" : "outline"}>{FA_STATUS_LABEL[status]}</Badge>}
      </div>

      {q.isLoading ? (
        <p className="text-sm text-muted-foreground flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</p>
      ) : q.isError ? (
        <p className="text-sm text-destructive">The agreement details could not be loaded. <button className="underline" onClick={() => q.refetch()}>Try again</button></p>
      ) : (
        <>
          <div className="text-sm">
            <span className="text-muted-foreground">Agreement version: </span>
            {usedTemplate ? (
              <>
                <span className="font-medium">{usedTemplate.version_label}</span>
                <span className="text-muted-foreground"> · {usedTemplate.page_count} pages · fingerprint {shortFingerprint(usedTemplate.file_sha256)}</span>
                <Button variant="link" size="sm" className="h-auto px-2 py-0" disabled={busy === "download"} onClick={() => download(usedTemplate)}>
                  <Download className="h-3 w-3" /> Download
                </Button>
              </>
            ) : <span className="italic text-muted-foreground">none uploaded yet</span>}
          </div>

          <div>
            <Label htmlFor="fa-area" className="text-xs">Geographic Area (Exhibit A)</Label>
            <Textarea
              id="fa-area" rows={3} className="mt-1 text-sm" maxLength={4000}
              value={areaValue} readOnly={!editable || areaLocked} onChange={(e) => setArea(e.target.value)}
              placeholder="Describe the franchisee's geographic area, exactly as it should appear on Exhibit A."
            />
            {areaLocked && (
              <p className="mt-1 text-xs text-muted-foreground" data-testid="fa-area-locked">
                <Lock className="inline h-3 w-3 mr-1" />
                Locked. This is the Exhibit A that was emailed with the FDD on {when(sentCopy!.sent_at)}. You do not need to save or send it again.{" "}
                <button type="button" className="underline" onClick={() => { setArea(sentCopy!.geographic_area); setUnlocked(true); }}>Change it</button>
              </p>
            )}
            {editable && sentCopy && unlocked && (
              <p className="mt-1 text-xs text-destructive">
                If you change this, you must email a new finished agreement from Step 2, and the 7 days start again.{" "}
                <button type="button" className="underline" onClick={() => { setArea(null); setUnlocked(false); }}>Keep the emailed version</button>
              </p>
            )}
          </div>

          <p className="text-xs rounded-md border bg-muted/40 px-3 py-2" data-testid="fa-finished-copy-status">
            <span className="font-semibold">Finished agreement (7-day wait): </span>
            {d!.finishedCopy
              ? <>emailed {when(d!.finishedCopy.sent_at)} · fingerprint {shortFingerprint(d!.finishedCopy.file_sha256)} · {d!.finishedCopy.wait_over
                  ? <>the 7 days are over (signing could open from {formatAgreementDay(d!.finishedCopy.earliest_signing_date)})</>
                  : overrideInUse
                    ? <span data-testid="fa-wait-override">the compliance override is on, so signing can open now. Without it, signing would open on {formatAgreementDay(d!.finishedCopy.earliest_signing_date)}. The override is saved in the audit trail.</span>
                    : <>signing can open on {formatAgreementDay(d!.finishedCopy.earliest_signing_date)}</>}</>
              : <>not emailed yet. Send it with the FDD from Step 2 to start the 7 days.</>}
          </p>

          <SpouseForAgreement candidateDbId={candidateDbId} editable />

          {editable ? (
            <>
              {blockers.length > 0 && (
                <ul className="text-xs text-muted-foreground list-disc pl-5">{blockers.map((b) => <li key={b}>{b}</li>)}</ul>
              )}
              <div className="flex flex-wrap gap-2">
                {!areaLocked && (
                  <Button size="sm" variant="outline" disabled={!active || !!busy} onClick={saveDraft}>
                    {busy === "save" && <Loader2 className="h-4 w-4 animate-spin" />} Save draft
                  </Button>
                )}
                <Button size="sm" disabled={blockers.length > 0 || !!busy} onClick={() => setConfirmSend(true)}>
                  {busy === "send" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Send for signing
                </Button>
              </div>
            </>
          ) : (
            <>
              <p className="text-xs text-muted-foreground">
                Sent {when(open?.sent_at)}{open?.sent_by_email ? ` by ${open.sent_by_email}` : ""}. The prospect signs in their portal, under Step 5.
              </p>
              <div>
                <div className="text-xs font-semibold mb-1">Signers</div>
                <ul className="space-y-1">
                  {d!.signers.map((s) => (
                    <li key={s.id} className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="font-medium">{s.name}</span>
                      <span className="text-muted-foreground">{FA_SIGNER_ROLE_LABEL[s.role] ?? s.role} · {s.email}</span>
                      <Badge variant="outline">{FA_SIGNER_STATUS_LABEL[s.status] ?? s.status}</Badge>
                      {usesLink(s.role) && s.status !== "signed" && (
                        <>
                          <span className={`text-xs ${s.invite_status === "sent" ? "text-muted-foreground" : "text-destructive font-medium"}`}>{inviteNote(s)}</span>
                          {status === "awaiting_others" && (
                            <Button size="sm" variant="outline" className="h-7" disabled={!!busy} onClick={() => resend(s.id)}>
                              {busy === `resend-${s.id}` ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />} Send a new link
                            </Button>
                          )}
                        </>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
              {open && <FaCountersignPanel packet={open} signers={d!.signers} busy={busy} run={run} callFn={callFn} />}
              {canCancel(status) && (
                <Button size="sm" variant="outline" disabled={!!busy} onClick={() => setCancelOpen(true)}>
                  <XCircle className="h-4 w-4" /> Cancel and start again
                </Button>
              )}
            </>
          )}

          <details className="rounded-md border p-3">
            <summary className="cursor-pointer text-xs font-semibold">Agreement versions ({d!.templates.length})</summary>
            <div className="mt-2 space-y-2">
              {d!.templates.map((t) => (
                <div key={t.id} className="text-xs flex flex-wrap items-center gap-2">
                  <span className="font-medium">{t.version_label}</span>
                  <span className="text-muted-foreground">{t.file_name} · {t.page_count} pages · uploaded {when(t.created_at)}</span>
                  <Badge variant="outline">{t.is_active ? "Current" : "Older"}</Badge>
                </div>
              ))}
              <div className="flex flex-wrap items-end gap-2 pt-1">
                <div>
                  <Label htmlFor="fa-version" className="text-xs">New version name</Label>
                  <Input id="fa-version" className="h-8 w-56 text-sm" value={versionLabel} onChange={(e) => setVersionLabel(e.target.value)} placeholder="e.g. 2026 Franchise Agreement" maxLength={80} />
                </div>
                <input ref={fileRef} type="file" accept="application/pdf" className="hidden"
                  onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) uploadVersion(f); }} />
                <Button size="sm" variant="outline" disabled={!versionLabel.trim() || !!busy} onClick={() => fileRef.current?.click()}>
                  {busy === "upload" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />} Upload agreement PDF
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">Upload the standalone franchise agreement, not the copy inside the FDD. Signings already sent keep the version they started with.</p>
            </div>
          </details>

          {d!.cancelled.length > 0 && (
            <details className="rounded-md border p-3">
              <summary className="cursor-pointer text-xs font-semibold">Cancelled signings ({d!.cancelled.length})</summary>
              <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
                {d!.cancelled.map((p) => (
                  <li key={p.id}>Cancelled {when(p.cancelled_at)}{p.cancelled_by_email ? ` by ${p.cancelled_by_email}` : ""} — {p.cancel_reason}</li>
                ))}
              </ul>
            </details>
          )}
        </>
      )}

      <AlertDialog open={confirmSend} onOpenChange={setConfirmSend}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Send this agreement for signing?</AlertDialogTitle>
            <AlertDialogDescription>
              After sending, the Geographic Area and version are locked. To change them you must cancel and start again.
              {overrideInUse && <> The 7-day wait is not over yet. You are sending early because the compliance override is on. This is saved in the audit trail.</>}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Go back</AlertDialogCancel>
            <AlertDialogAction onClick={send}>Send for signing</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!newLink} onOpenChange={(o) => { if (!o) setNewLink(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>New signing link for {newLink?.name}</AlertDialogTitle>
            <AlertDialogDescription>
              {newLink?.email_status === "sent"
                ? `We emailed the new link to ${newLink.email}. The old link no longer works.`
                : newLink?.email_status === "blocked"
                  ? `${newLink.email} has unsubscribed from our emails, so the email was not sent. Copy the link below and send it to them another way.`
                  : `The email to ${newLink?.email} could not be sent. Copy the link below and send it to them another way.`}
              {" "}This link works until {newLink ? format(new Date(newLink.expires_at), "MMM d, yyyy") : ""}. It is shown only once.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <Input readOnly value={newLink?.url ?? ""} aria-label="Private signing link" onFocus={(e) => e.currentTarget.select()} />
          <AlertDialogFooter>
            <AlertDialogCancel>Close</AlertDialogCancel>
            <AlertDialogAction onClick={(e) => { e.preventDefault(); void navigator.clipboard.writeText(newLink?.url ?? "").then(() => toast.success("Link copied")); }}>Copy link</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={cancelOpen} onOpenChange={setCancelOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel this signing?</AlertDialogTitle>
            <AlertDialogDescription>It stays in the history. You can then prepare a new one.</AlertDialogDescription>
          </AlertDialogHeader>
          <div>
            <Label htmlFor="fa-cancel-reason" className="text-xs">Reason (required)</Label>
            <Textarea id="fa-cancel-reason" rows={2} className="mt-1 text-sm" maxLength={500} value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction disabled={cancelReason.trim().length < 3} onClick={(e) => { e.preventDefault(); cancel(); }}>Cancel signing</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
