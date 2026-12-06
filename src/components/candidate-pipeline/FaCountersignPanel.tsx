import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, Download, Loader2, PenLine, Send } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FA_SIGNER_ROLE_LABEL, copyNote, shortFingerprint } from "@/lib/franchiseAgreement";
import {
  FA_COUNTERSIGN_STATEMENT, FA_COUNTERSIGN_TITLE, FA_COUNTERSIGN_VERSION, FA_FRANCHISOR, countersignerFor, signedFileName, typedNameMatches,
} from "../../../supabase/functions/_shared/faSigning";

const BUCKET = "franchise-agreements";
const when = (iso?: string | null) => (iso ? format(new Date(iso), "MMM d, yyyy h:mm a") : "");
const ITEM: Record<string, string> = { signature_page: "Signature page", exhibit_a: "Exhibit A", exhibit_b: "Exhibit B", exhibit_c: "Exhibit C", exhibit_d: "Exhibit D" };

export interface CountersignPacket {
  id: string; status: string; delivery_id: string | null; countersigned_at: string | null;
  final_pdf_path: string | null; final_pdf_sha256: string | null;
}
export interface CountersignSigner {
  id: string; role: string; name: string; email: string; copy_status?: string | null; copy_sent_at?: string | null;
}

async function saveFile(path: string, fileName: string) {
  const { data, error } = await supabase.storage.from(BUCKET).download(path);
  if (error || !data) throw new Error("The file could not be downloaded.");
  const url = URL.createObjectURL(data);
  const a = document.createElement("a");
  a.href = url; a.download = fileName; a.click();
  URL.revokeObjectURL(url);
}

/** Step 5: Sam or Kaylie countersign last. After that, the fully signed copy and its emails live here. */
export function FaCountersignPanel({ packet, signers, busy, run, callFn }: {
  packet: CountersignPacket; signers: CountersignSigner[]; busy: string | null;
  run: (name: string, fn: () => Promise<void>) => Promise<void>;
  callFn: (fn: string, body: Record<string, unknown>) => Promise<any>;
}) {
  const { user } = useAuth();
  const myName = countersignerFor(user?.email);
  const [typed, setTyped] = useState("");
  const [checked, setChecked] = useState(false);
  const franchisee = signers.find((s) => s.role === "franchisee")?.name ?? "";
  const counter = signers.find((s) => s.role === "franchisor");

  const q = useQuery({
    queryKey: ["fa-countersign-review", packet.id, packet.status],
    queryFn: async () => {
      const [sigs, copy] = await Promise.all([
        supabase.from("fa_signatures").select("signer_id, component, signer_name, signed_at").eq("packet_id", packet.id).order("signed_at"),
        packet.delivery_id
          ? supabase.from("fa_deliveries").select("bucket_path, file_name, file_sha256").eq("id", packet.delivery_id).maybeSingle()
          : Promise.resolve({ data: null, error: null }),
      ]);
      if (sigs.error) throw sigs.error;
      return { signatures: sigs.data ?? [], copy: copy.data };
    },
  });

  if (packet.status === "completed") {
    return (
      <div className="rounded-md border-2 border-success bg-success/10 p-3 space-y-2" data-testid="fa-completed">
        <p className="text-sm font-semibold text-success flex items-center gap-2"><CheckCircle2 className="h-4 w-4" /> Fully signed</p>
        <p className="text-xs">
          Countersigned{counter ? ` by ${counter.name}, ${FA_COUNTERSIGN_TITLE}` : ""} on {when(packet.countersigned_at)}. That day is the date of the agreement.
          {packet.final_pdf_sha256 ? ` Signed copy fingerprint ${shortFingerprint(packet.final_pdf_sha256)}.` : ""}
        </p>
        <ul className="space-y-0.5">
          {signers.filter((s) => s.role !== "franchisor").map((s) => (
            <li key={s.id} className={`text-xs ${s.copy_status === "sent" ? "text-muted-foreground" : "text-destructive font-medium"}`}>
              {s.name} ({s.email}): {copyNote(s)}
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" disabled={!!busy || !packet.final_pdf_path} onClick={() => run("download-signed", () => saveFile(packet.final_pdf_path!, signedFileName(franchisee)))}>
            {busy === "download-signed" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} Download signed agreement
          </Button>
          <Button size="sm" variant="outline" disabled={!!busy} onClick={() => run("resend-copies", async () => {
            const res = await callFn("fa-countersign", { action: "resend_copies", packet_id: packet.id });
            const failed = (res.copies ?? []).filter((c: { email_status: string }) => c.email_status !== "sent");
            if (failed.length) toast.warning("Some emails did not go out", { description: `${failed.map((c: { name: string }) => c.name).join(", ")}. Download the signed agreement and send it to them another way.` });
            else toast.success("Signed copy emailed again", { description: "Each signer got a new private download link. Older links no longer work." });
          })}>
            {busy === "resend-copies" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Email the signed copy again
          </Button>
        </div>
      </div>
    );
  }

  if (packet.status !== "awaiting_countersign") return null;
  const nameOk = !!myName && typedNameMatches(typed, myName);

  return (
    <div className="rounded-md border-2 border-primary/40 bg-primary/5 p-3 space-y-3" data-testid="fa-countersign">
      <p className="text-sm font-semibold flex items-center gap-2"><PenLine className="h-4 w-4" /> Everyone has signed. Neuron Garage signs last.</p>

      {q.isLoading ? <p className="text-xs text-muted-foreground flex items-center gap-2"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading signatures…</p>
        : q.isError ? <p className="text-xs text-destructive">The signatures could not be loaded. <button className="underline" onClick={() => q.refetch()}>Try again</button></p>
        : (
          <>
            <div>
              <div className="text-xs font-semibold mb-1">Signatures so far</div>
              <ul className="space-y-0.5">
                {q.data!.signatures.map((s) => {
                  const signer = signers.find((x) => x.id === s.signer_id);
                  return (
                    <li key={`${s.signer_id}-${s.component}`} className="text-xs">
                      <span className="font-medium">{ITEM[s.component] ?? s.component}</span>
                      <span className="text-muted-foreground"> · {s.signer_name} ({FA_SIGNER_ROLE_LABEL[signer?.role ?? ""] ?? "Signer"}) · {when(s.signed_at)}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
            {q.data!.copy && (
              <Button size="sm" variant="outline" disabled={!!busy} onClick={() => run("download-copy", () => saveFile(q.data!.copy!.bucket_path, q.data!.copy!.file_name))}>
                {busy === "download-copy" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} Read the agreement they signed
              </Button>
            )}
          </>
        )}

      {!myName ? (
        <p className="text-xs text-muted-foreground" data-testid="fa-countersign-not-allowed">Only Sam Reed or Kaylie Reed can countersign. They have been notified.</p>
      ) : (
        <div className="space-y-2 border-t pt-3">
          <p className="text-xs">
            You are signing as <span className="font-semibold">{myName}, {FA_COUNTERSIGN_TITLE}</span>, for {FA_FRANCHISOR}. Your name goes on the signature page and on Exhibit A.
            Today becomes the date on the first page of the agreement. This cannot be undone.
          </p>
          <label className="flex items-start gap-2 text-xs">
            <Checkbox className="mt-0.5" checked={checked} onCheckedChange={(v) => setChecked(v === true)} aria-label="I agree to the countersigning statement" />
            <span>{FA_COUNTERSIGN_STATEMENT}</span>
          </label>
          <div>
            <Label htmlFor="fa-countersign-name" className="text-xs">Type your full name to sign</Label>
            <Input id="fa-countersign-name" className="h-9 w-64 text-sm italic" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={myName} autoComplete="off" maxLength={160} />
          </div>
          <Button size="sm" disabled={!checked || !nameOk || !!busy || q.isLoading || q.isError} onClick={() => run("countersign", async () => {
            const res = await callFn("fa-countersign", { action: "countersign", packet_id: packet.id, typed_name: typed.trim(), statement_version: FA_COUNTERSIGN_VERSION });
            setTyped(""); setChecked(false);
            const failed = (res.copies ?? []).filter((c: { email_status: string }) => c.email_status !== "sent");
            if (res.copies_error || failed.length) toast.warning("Agreement fully signed, but some emails did not go out", { description: "Use “Email the signed copy again”, or download it and send it another way." });
            else toast.success("Agreement fully signed", { description: "Every signer was emailed a private link to the signed copy." });
          })}>
            {busy === "countersign" ? <Loader2 className="h-4 w-4 animate-spin" /> : <PenLine className="h-4 w-4" />} Countersign and finish
          </Button>
        </div>
      )}
    </div>
  );
}
