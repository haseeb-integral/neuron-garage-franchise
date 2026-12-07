import { useEffect, useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { shortFingerprint } from "@/lib/franchiseAgreement";
import { pickAgreementSent, pickFddSent, sha256Hex, type AgreementCopyRow, type FddFileRow, type FddSendRow, type SentFdd } from "@/lib/sentDocuments";

const list = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString("en-US") : "date not recorded");
const day = (d: string | null) => (d ? new Date(d + "T12:00:00").toLocaleDateString("en-US") : "date not recorded");

function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  URL.revokeObjectURL(url);
}

/**
 * Staff-only, read-only links to the exact files a prospect was sent: the FDD version saved with the send
 * and the finished franchise agreement (with its own Exhibit A). Each file is checked against its saved
 * fingerprint before it is handed over, so a different file can never be downloaded under these labels.
 */
export function SentDocumentLinks({ candidateDbId, refreshKey }: { candidateDbId: string; refreshKey?: string | number }) {
  const [fdd, setFdd] = useState<(SentFdd & { bucketPath: string | null }) | null>(null);
  const [agreement, setAgreement] = useState<AgreementCopyRow | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [busy, setBusy] = useState<"fdd" | "agreement" | null>(null);

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const [sends, compliance, copies] = await Promise.all([
          supabase.from("fdd_email_sends").select("fdd_file_id,file_name,issuance_date,file_sha256,sent_at,recipient_email").eq("candidate_id", candidateDbId).eq("status", "sent").order("sent_at", { ascending: false }).limit(20),
          supabase.from("candidate_compliance").select("fdd_file_id,fdd_sent_at").eq("candidate_id", candidateDbId).maybeSingle(),
          supabase.from("fa_deliveries").select("id,status,file_name,file_sha256,bucket_path,geographic_area,sent_at,recipient_email").eq("candidate_id", candidateDbId).eq("status", "sent").order("sent_at", { ascending: false }).limit(20),
        ]);
        if (sends.error || compliance.error || copies.error) throw new Error("load");
        const sendRows = list<FddSendRow>(sends.data);
        const emailedId = sendRows[0]?.fdd_file_id;
        const wantedId = emailedId ?? compliance.data?.fdd_file_id ?? null;
        let file: FddFileRow | null = null;
        if (wantedId) {
          const res = await supabase.from("portal_step_files").select("id,file_name,fdd_issuance_date,file_sha256,bucket_path").eq("id", wantedId).maybeSingle();
          if (res.error) throw new Error("load");
          file = (res.data as FddFileRow | null) ?? null;
        }
        const picked = pickFddSent(sendRows, emailedId ? null : file, compliance.data?.fdd_sent_at ?? null);
        if (!live) return;
        setFdd(picked ? { ...picked, bucketPath: file?.id === picked.fileId ? file.bucket_path : null } : null);
        setAgreement(pickAgreementSent(list<AgreementCopyRow>(copies.data)));
        setState("ready");
      } catch {
        if (live) setState("error");
      }
    })();
    return () => { live = false; };
  }, [candidateDbId, refreshKey]);

  const download = async (which: "fdd" | "agreement", bucket: string, path: string | null, name: string, sha: string | null) => {
    setBusy(which);
    try {
      if (!path) throw new Error("The saved file could not be found.");
      const { data, error } = await supabase.storage.from(bucket).download(path);
      if (error || !data) throw new Error("The file could not be downloaded. Please try again.");
      if (sha && (await sha256Hex(data)) !== sha) throw new Error("This file does not match the fingerprint saved when it was sent, so it was not downloaded.");
      saveBlob(data, name);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "The file could not be downloaded.");
    } finally { setBusy(null); }
  };

  if (state === "loading") return null;
  const link = "inline-flex items-center gap-1 underline font-semibold disabled:opacity-60";
  return (
    <div className="rounded-md p-2 text-[11px] space-y-1.5" style={{ backgroundColor: "#ffffff", border: "1px solid #dee2e6", color: "#526078" }} data-testid="sent-document-links">
      <div className="font-semibold" style={{ color: "#07142f" }}>Files sent to this prospect</div>
      {state === "error" && <div className="font-semibold" style={{ color: "#b45309" }}>Couldn’t load the sent files. Reopen this card to try again.</div>}
      {state === "ready" && (
        <div className="grid gap-2 sm:grid-cols-2">
          <div>
            {fdd ? (
              <>
                <button type="button" className={link} style={{ color: "#003c7e" }} disabled={busy !== null} onClick={() => void download("fdd", "portal_files", fdd.bucketPath, fdd.fileName, fdd.sha256)}>
                  {busy === "fdd" ? <Loader2 className="h-3 w-3 animate-spin" /> : <Download className="h-3 w-3" />} Download FDD sent
                </button>
                <div>
                  Issued {day(fdd.issuanceDate)} · {fdd.fileName}
                  <br />
                  {fdd.source === "emailed" ? `Emailed ${when(fdd.sentAt)}${fdd.recipient ? ` to ${fdd.recipient}` : ""}` : `Version recorded by staff${fdd.sentAt ? ` · sent ${new Date(fdd.sentAt).toLocaleDateString("en-US")}` : ""}`}
                  {fdd.sha256 ? ` · fingerprint ${shortFingerprint(fdd.sha256)}` : ""}
                </div>
              </>
            ) : <div>No FDD version is on record as sent yet.</div>}
          </div>
          <div>
            {agreement ? (
              <>
                <button type="button" className={link} style={{ color: "#003c7e" }} disabled={busy !== null} onClick={() => void download("agreement", "franchise-agreements", agreement.bucket_path, agreement.file_name, agreement.file_sha256)}>
                  {busy === "agreement" ? <Loader2 className="h-3 w-3 animate-spin" /> : <Download className="h-3 w-3" />} Download franchise agreement sent
                </button>
                <div>
                  Exhibit A: {agreement.geographic_area}
                  <br />
                  Emailed {when(agreement.sent_at)}{agreement.recipient_email ? ` to ${agreement.recipient_email}` : ""} · fingerprint {shortFingerprint(agreement.file_sha256)}
                </div>
              </>
            ) : <div>No finished franchise agreement has been sent yet.</div>}
          </div>
        </div>
      )}
    </div>
  );
}
