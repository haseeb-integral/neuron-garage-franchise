import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Download, Mail, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { shortFingerprint } from "@/lib/franchiseAgreement";
import { earliestSigningDate, formatDay } from "@/lib/fddCompliance";
import { fddPortalUnlocked } from "@/lib/fddPortalAccess";
import { SentDocumentLinks } from "./SentDocumentLinks";

interface Props {
  candidateDbId: string;
  /** Legacy value stored on the process step row, used only as a fallback. */
  fallbackDate?: string;
  /** Mirror the value back into the process step row so old readers stay in sync. */
  onMirror?: (value: string) => void;
  /** Display-only completion from saved delivery evidence, never from a staff tick. */
  onCompletionChange?: (sent: boolean) => void;
}

function toDateInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const m = `${d.getMonth() + 1}`.padStart(2, "0");
  const day = `${d.getDate()}`.padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

interface FinishedCopy { id: string; status: string; geographic_area: string; file_name: string; file_sha256: string; bucket_path: string; recipient_email: string | null; sent_at: string | null; created_at: string; error_message: string | null }
const COPY_STATUS: Record<string, string> = { prepared: "Prepared, not sent", queued: "Waiting for send confirmation", sent: "Sent", failed: "Not sent" };
const AREA_MAX = 1200;

function fromDateInput(v: string): string | null {
  if (!v) return null;
  return new Date(v + "T12:00:00").toISOString();
}

/**
 * Step 4 "FDD sent date" — writes straight to `candidate_compliance.fdd_sent_at`,
 * which is the single source the 16-day signing lock reads from.
 */
export function FddSentDateField({ candidateDbId, fallbackDate, onMirror, onCompletionChange }: Props) {
  const [value, setValue] = useState("");
  const [received, setReceived] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [emailBusy, setEmailBusy] = useState(false);
  const [sendStatus, setSendStatus] = useState<string | null>(null);
  const [versionId, setVersionId] = useState<string>("");
  const [versions, setVersions] = useState<{ id: string; file_name: string; fdd_issuance_date: string | null; created_at: string; deleted_at: string | null }[]>([]);
  const [log, setLog] = useState<{ event: string; at: string; actor_email: string | null; fdd_file_id: string | null }[]>([]);

  const [area, setArea] = useState("");
  const [copies, setCopies] = useState<FinishedCopy[]>([]);
  const [copyError, setCopyError] = useState(false);
  const lastSentCopy = copies.find((c) => c.status === "sent");
  // Once a finished agreement has been emailed, its Exhibit A is locked. A new copy (and a new 7 days) is made only when staff choose to change it.
  const [areaUnlocked, setAreaUnlocked] = useState(false);
  const areaLocked = !!lastSentCopy && !areaUnlocked;
  const withAgreement = area.trim().length > 0 && !areaLocked;

  const downloadCopy = async (copy: FinishedCopy) => {
    try {
      const { data, error } = await supabase.storage.from("franchise-agreements").download(copy.bucket_path);
      if (error || !data) throw error ?? new Error("missing");
      const url = URL.createObjectURL(data);
      const a = document.createElement("a");
      a.href = url; a.download = copy.file_name;
      document.body.appendChild(a); a.click(); a.remove();
      URL.revokeObjectURL(url);
    } catch {
      toast.error("Could not download that agreement copy. Please try again.");
    }
  };

  const [packetBusy, setPacketBusy] = useState(false);
  const downloadPacket = async () => {
    setPacketBusy(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/portal-fdd-proof-packet`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${session?.access_token ?? ""}` },
        body: JSON.stringify({ candidate_id: candidateDbId }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => null);
        throw new Error((j as { error?: string })?.error ?? "Download failed");
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "FDD-proof-packet.pdf";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success("Proof packet downloaded");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not download the proof packet");
    } finally {
      setPacketBusy(false);
    }
  };

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("candidate_compliance")
      .select("fdd_sent_at, fdd_received_at, fdd_file_id")
      .eq("candidate_id", candidateDbId)
      .maybeSingle();
    const [{ data: v, error: versionError }, { data: ev, error: eventError }, { data: sentEvents, error: sentError }] = await Promise.all([
      supabase.from("portal_step_files").select("id, file_name, fdd_issuance_date, created_at, deleted_at").eq("is_fdd", true).order("created_at", { ascending: false }),
      supabase.from("fdd_delivery_events").select("event, at, actor_email, fdd_file_id").eq("candidate_id", candidateDbId).order("at", { ascending: false }).limit(50),
      supabase.from("fdd_delivery_events").select("event").eq("candidate_id", candidateDbId).eq("event", "emailed").limit(1),
    ]);
    if (error || versionError || eventError || sentError) {
      onCompletionChange?.(false);
      setLoading(false);
      toast.error("Couldn’t load the FDD delivery record. Reopen this card to try again.");
      return;
    }
    setVersions(v ?? []);
    setLog(ev ?? []);
    setVersionId(data?.fdd_file_id ?? "");
    setReceived(data?.fdd_received_at ?? null);
    setValue(toDateInput(data?.fdd_sent_at ?? null) || (fallbackDate ?? ""));
    onCompletionChange?.(fddPortalUnlocked(2, data?.fdd_sent_at ?? null, (sentEvents ?? []).map((event) => event.event)));
    setLoading(false);
    // Finished agreement copies load on their own, so a problem here never hides the FDD record.
    const [{ data: sentCopies, error: copiesError }, { data: draft }] = await Promise.all([
      supabase.from("fa_deliveries").select("id,status,geographic_area,file_name,file_sha256,bucket_path,recipient_email,sent_at,created_at,error_message").eq("candidate_id", candidateDbId).order("created_at", { ascending: false }).limit(20),
      supabase.from("fa_packets").select("geographic_area").eq("candidate_id", candidateDbId).neq("status", "cancelled").maybeSingle(),
    ]);
    setCopyError(!!copiesError);
    setCopies((sentCopies ?? []) as FinishedCopy[]);
    setArea((current) => current || sentCopies?.find((c) => c.status === "sent")?.geographic_area || sentCopies?.[0]?.geographic_area || draft?.geographic_area || "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [candidateDbId]);

  useEffect(() => { void load(); }, [load]);

  const emailFdd = async () => {
    setEmailBusy(true);
    try {
      const sendId = crypto.randomUUID();
      let faDeliveryId: string | undefined;
      if (withAgreement) {
        // Build the finished agreement first. If this fails, nothing is emailed.
        const { data: prepared, error: prepareError } = await supabase.functions.invoke("fa-staff", {
          body: { action: "prepare_finished_copy", candidate_id: candidateDbId, geographic_area: area.trim() },
        });
        if (prepareError) {
          const details = await prepareError.context?.json?.().catch(() => null);
          throw new Error(details?.error ?? "The finished agreement could not be prepared. Nothing was sent.");
        }
        faDeliveryId = prepared?.delivery?.id;
        if (!faDeliveryId) throw new Error("The finished agreement could not be prepared. Nothing was sent.");
      }
      const { data, error } = await supabase.functions.invoke("send-transactional-email", {
        body: { templateName: "fdd-delivery", fddRequest: { candidateId: candidateDbId, sendId, ...(faDeliveryId ? { faDeliveryId } : {}) } },
      });
      if (error) {
        const details = await error.context?.json?.().catch(() => null);
        throw new Error(details?.error ?? error.message);
      }
      if (!data?.success) throw new Error(data?.reason === "email_suppressed" ? "This prospect has stopped app emails. The FDD was not sent." : data?.error ?? "The FDD was not sent.");
      setSendStatus("Queued — waiting for send confirmation");
      toast.success("FDD email queued. The sent date will fill in after it is sent.");
      for (let attempt = 0; attempt < 15; attempt++) {
        await new Promise((resolve) => window.setTimeout(resolve, 2000));
        const { data: send, error: statusError } = await supabase.from("fdd_email_sends").select("status,error_message").eq("id", sendId).maybeSingle();
        if (statusError) throw statusError;
        if (send?.status === "sent") {
          setSendStatus(faDeliveryId ? "FDD and finished agreement sent" : "FDD email sent");
          setAreaUnlocked(false);
          await load();
          toast.success(faDeliveryId ? "FDD and finished agreement sent. The dates and versions are saved." : "FDD email sent. The date and version are saved.");
          return;
        }
        if (send?.status === "failed" || send?.status === "suppressed") throw new Error(send.error_message ?? "The FDD email could not be sent. No sent date was added.");
      }
      setSendStatus("Still queued. Reopen this card to check the sent date.");
    } catch (e) {
      setSendStatus("FDD email was not confirmed sent");
      void load();
      toast.error(e instanceof Error ? e.message : "Could not send the FDD.");
    } finally { setEmailBusy(false); }
  };

  const save = async (next: string, ver = versionId) => {
    setValue(next);
    setVersionId(ver);
    setSaving(true);
    const sentAt = fromDateInput(next);
    // With a version picked, log it in the permanent FDD delivery log; otherwise just save the date.
    const { error } = next && ver
      ? await supabase.rpc("log_fdd_emailed", { _candidate_id: candidateDbId, _fdd_file_id: ver, _sent_at: sentAt ?? new Date().toISOString() })
      : await supabase
          .from("candidate_compliance")
          .upsert({ candidate_id: candidateDbId, fdd_sent_at: fromDateInput(next) }, { onConflict: "candidate_id" });
    setSaving(false);
    if (error) {
      toast.error("Couldn't save the FDD sent date", { description: error.message });
      return;
    }
    onMirror?.(next);
    toast.success(next ? (ver ? "FDD sent date and version logged" : "FDD sent date saved") : "FDD sent date cleared");
    void load();
  };

  const earliest = earliestSigningDate(fromDateInput(value), received);

  return (
    <div className="mt-3 rounded-md p-3" style={{ backgroundColor: "#f7faff", border: "1px solid #dee2e6" }}>
      <div className="mb-3">
        <Label htmlFor={`fa-area-${candidateDbId}`} className="text-xs" style={{ color: "#07142f" }}>Franchise Agreement: Exhibit A Geographic Area</Label>
        <Textarea
          id={`fa-area-${candidateDbId}`}
          rows={3}
          maxLength={AREA_MAX}
          value={areaLocked ? lastSentCopy!.geographic_area : area}
          readOnly={areaLocked}
          disabled={emailBusy}
          onChange={(e) => setArea(e.target.value)}
          placeholder="Example: The area of Austin, Texas generally known as South Austin"
          className="mt-1 text-sm"
        />
        <div className="text-[11px] mt-1" style={{ color: "#8893a7" }}>
          This text is printed on Exhibit A. The prospect gets the finished agreement in the same email as the FDD.
          They must have it for at least 7 days before signing.
        </div>
        {areaLocked && (
          <div className="text-[11px] mt-1 font-semibold" style={{ color: "#526078" }} data-testid="fdd-area-locked">
            Locked. This Exhibit A was already emailed in the finished agreement. Emailing the FDD again does not send a new agreement, and the 7 days keep counting.{" "}
            <button type="button" className="underline" onClick={() => { setArea(lastSentCopy!.geographic_area); setAreaUnlocked(true); }}>Change it</button>
          </div>
        )}
        {!withAgreement && !areaLocked && (
          <div className="text-[11px] mt-1 font-semibold" style={{ color: "#b45309" }}>No Geographic Area typed. Only the FDD will be emailed, and the 7-day agreement clock will not start.</div>
        )}
        {withAgreement && lastSentCopy && (
          <div className="text-[11px] mt-1 font-semibold" style={{ color: "#b45309" }}>
            A finished agreement was already sent. Sending now gives the prospect a new finished agreement, and the 7 days start over.{" "}
            <button type="button" className="underline" onClick={() => setAreaUnlocked(false)}>Keep the sent version</button>
          </div>
        )}
        {copyError && <div className="text-[11px] mt-1 font-semibold" style={{ color: "#b45309" }}>Couldn’t load the finished agreement records. Reopen this card to try again.</div>}
        {lastSentCopy && (
          <div className="text-[11px] mt-1" style={{ color: "#526078" }}>
            Finished agreement sent {new Date(lastSentCopy.sent_at ?? lastSentCopy.created_at).toLocaleString("en-US")}{lastSentCopy.recipient_email ? ` to ${lastSentCopy.recipient_email}` : ""} · fingerprint {shortFingerprint(lastSentCopy.file_sha256)}
          </div>
        )}
        {copies.length > 0 && (
          <details className="mt-1 text-[11px]" style={{ color: "#526078" }}>
            <summary className="cursor-pointer font-semibold">Finished agreement copies ({copies.length})</summary>
            <ul className="mt-1 space-y-1 pl-4 list-disc">
              {copies.map((c) => (
                <li key={c.id}>
                  {COPY_STATUS[c.status] ?? c.status} · {new Date(c.sent_at ?? c.created_at).toLocaleString("en-US")} · fingerprint {shortFingerprint(c.file_sha256)} · Area: {c.geographic_area}{c.status === "failed" && c.error_message ? ` · ${c.error_message}` : ""}{" "}
                  <button type="button" className="underline" onClick={() => void downloadCopy(c)}>Download</button>
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>
      <div className="mb-3">
        <SentDocumentLinks candidateDbId={candidateDbId} refreshKey={`${copies.map((c) => c.id + c.status).join()}|${log.length}|${versionId}`} />
      </div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Button size="sm" disabled={loading || saving || emailBusy} onClick={() => void emailFdd()} className="bg-portal-red text-portal-red-foreground hover:bg-portal-red/90">
          {emailBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />} {emailBusy ? "Sending…" : withAgreement ? "Email FDD and finished agreement" : "Email FDD"}
        </Button>
        {sendStatus && <span role="status" className="text-xs text-muted-foreground">{sendStatus}</span>}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Label className="text-xs" style={{ color: "#07142f" }}>First FDD sent date</Label>
        <Button size="sm" variant="outline" className="h-7 text-xs" disabled={packetBusy} onClick={() => void downloadPacket()}>
          <Download className="h-3.5 w-3.5" /> {packetBusy ? "Building…" : "Download proof packet (PDF)"}
        </Button>
      </div>
      <Input
        type="date"
        value={value}
        disabled={loading || saving}
        onChange={(e) => void save(e.target.value)}
        className="mt-1 text-sm max-w-[220px]"
      />
      <Label className="text-xs mt-3 block" style={{ color: "#07142f" }}>FDD version sent</Label>
      <select
        className="mt-1 h-9 w-full max-w-md rounded-md border border-input bg-background px-2 text-sm"
        value={versionId}
        disabled={loading || saving}
        onChange={(e) => void save(value, e.target.value)}
      >
        <option value="">{versions.length ? "Pick the FDD version you emailed" : "No FDD uploaded in Portal files yet"}</option>
        {versions.filter((v) => !v.deleted_at || v.id === versionId).map((v) => (
          <option key={v.id} value={v.id} disabled={!!v.deleted_at}>
            Issued {v.fdd_issuance_date ? new Date(v.fdd_issuance_date + "T12:00:00").toLocaleDateString("en-US") : "(date not recorded)"} · {v.file_name}{v.deleted_at ? " · Retired — saved audit record" : ""}
          </option>
        ))}
      </select>
      {value && !versionId && (
        <div className="text-[11px] mt-1 font-semibold" style={{ color: "#b45309" }}>Version not recorded — pick the FDD version so the audit trail is complete.</div>
      )}
      <div className="text-[11px] mt-1" style={{ color: "#8893a7" }}>
        The first confirmed FDD email saves this date and version. Resends and newer versions stay in the log
        but do not restart the 16-day clock. If the first FDD was sent outside the app, record its date and version here.
      </div>
      {log.length > 0 && (
        <details className="mt-2 text-[11px]" style={{ color: "#526078" }}>
          <summary className="cursor-pointer font-semibold">FDD delivery log ({log.length})</summary>
          <ul className="mt-1 space-y-0.5 pl-4 list-disc">
            {log.map((e, i) => {
              const v = versions.find((x) => x.id === e.fdd_file_id);
              const label = { made_available: "Made available in portal", downloaded: "Downloaded by prospect", emailed: "Emailed by staff", receipt_signed: "Item 23 receipt signed" }[e.event] ?? e.event;
              return <li key={i}>{new Date(e.at).toLocaleString()} — {label}{v?.fdd_issuance_date ? ` · FDD issued ${new Date(v.fdd_issuance_date + "T12:00:00").toLocaleDateString("en-US")}` : ""}{e.actor_email ? ` · ${e.actor_email}` : ""}</li>;
            })}
          </ul>
        </details>
      )}
      {earliest && (
        <div className="rounded-md p-2 mt-2 text-xs" style={{ backgroundColor: "#f0fdf4", border: "1px solid #bbf7d0", color: "#166534" }}>
          Earliest signing date: <strong>{formatDay(earliest)}</strong> (16 days after the later of first send or receipt)
        </div>
      )}
    </div>
  );
}
