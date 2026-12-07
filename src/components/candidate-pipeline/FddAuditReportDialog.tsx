import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { FileSearch, Download, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { supabase } from "@/integrations/supabase/client";
import { buildAuditRows, auditRowsToCsv, isShortInterval, readAllPages, SHORT_INTERVAL_DAYS, type AuditRow } from "@/lib/fddAuditReport";

// Every table is read in pages with a stable order, so a long list can never drop a prospect or a signature.
async function loadRows(): Promise<AuditRow[]> {
  const db = supabase;
  const [cand, comp, sends, events, sigs, files, proofs, packets, deliveries, agreementSigs, signers, templates, agreementEvents] = await Promise.all([
    readAllPages((a, b) => db.from("candidates").select("id, first_name, last_name, email").order("id").range(a, b)),
    readAllPages((a, b) => db.from("candidate_compliance").select("candidate_id, fdd_sent_at, fdd_received_at, fa_signed_at, fdd_file_id, compliance_override, override_reason, override_by, override_at").order("candidate_id").range(a, b)),
    readAllPages((a, b) => db.from("fdd_email_sends").select("id, candidate_id, fdd_file_id, recipient_email, actor_email, file_name, issuance_date, file_sha256, status, sent_at").order("id").range(a, b)),
    readAllPages((a, b) => db.from("fdd_delivery_events").select("candidate_id, fdd_file_id, event, at").order("id").range(a, b)),
    readAllPages((a, b) => db.from("candidate_portal_signatures").select("candidate_id, signer_name, signed_at, ip, pdf_sha256, fdd_file_id, correction_request_id").eq("form_key", "item23").order("id").range(a, b)),
    readAllPages((a, b) => db.from("portal_step_files").select("id, file_name, fdd_issuance_date, file_sha256").order("id").range(a, b)),
    readAllPages((a, b) => db.from("candidate_files").select("candidate_id, category, file_name").in("category", ["fdd_proof", "fa_proof"]).is("deleted_at", null).order("id").range(a, b)),
    readAllPages((a, b) => db.from("fa_packets").select("id,candidate_id,template_id,delivery_id,status,countersigned_at,final_pdf_sha256,geographic_area").eq("status", "completed").order("id").range(a, b)),
    readAllPages((a, b) => db.from("fa_deliveries").select("id,candidate_id,template_id,fdd_send_id,status,sent_at,recipient_email,prepared_by_email,file_sha256,geographic_area").order("id").range(a, b)),
    readAllPages((a, b) => db.from("fa_signatures").select("packet_id,signer_id,component,signed_at,signer_name,document_sha256,fields").order("id").range(a, b)),
    readAllPages((a, b) => db.from("fa_signers").select("id,packet_id,role").order("id").range(a, b)),
    readAllPages((a, b) => db.from("fa_templates").select("id,version_label").order("id").range(a, b)),
    readAllPages((a, b) => db.from("fa_events").select("packet_id,event,at,actor_email,meta").eq("event", "sent").order("id").range(a, b)),
  ]);
  return buildAuditRows({
    candidates: cand, compliance: comp, sends, events, signatures: sigs, fddFiles: files, proofFiles: proofs,
    agreementPackets: packets, agreementDeliveries: deliveries, agreementSignatures: agreementSigs,
    agreementSigners: signers, agreementTemplates: templates, agreementEvents,
  });
}

export function FddAuditReportDialog() {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [signedOnly, setSignedOnly] = useState(false);
  const q = useQuery({ queryKey: ["fdd-audit-report"], queryFn: loadRows, enabled: open, staleTime: 0 });

  const rows = useMemo(() => (q.data ?? []).filter((r) => {
    if (search && !`${r.name} ${r.email}`.toLowerCase().includes(search.toLowerCase())) return false;
    if (from && r.fddSentDate < from) return false;
    if (to && r.fddSentDate > to) return false;
    if (signedOnly && !r.faSignedDate) return false;
    return true;
  }), [q.data, search, from, to, signedOnly]);

  const download = () => {
    const blob = new Blob([auditRowsToCsv(rows)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `FDD-Audit-Report-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
  };

  const downloadPdf = async () => {
    const { auditRowsToPdf } = await import("@/lib/fddAuditReportPdf");
    const f = [search && `search "${search}"`, from && `from ${from}`, to && `to ${to}`, signedOnly && "signed agreements only"].filter(Boolean).join(", ");
    const url = URL.createObjectURL(auditRowsToPdf(rows, f));
    const a = document.createElement("a");
    a.href = url;
    a.download = `FDD-Audit-Report-${new Date().toISOString().slice(0, 10)}.pdf`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline" className="w-full sm:w-auto"><FileSearch size={14} /> FDD Audit Report</Button>
      </DialogTrigger>
      <DialogContent className="max-w-[95vw] w-[1300px] max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>FDD Audit Trail Report</DialogTitle>
          <DialogDescription>Every prospect sent an FDD, with Item 23 receipt and franchise agreement dates. Read-only.</DialogDescription>
        </DialogHeader>
        <div className="flex flex-wrap items-end gap-3">
          <Input placeholder="Search name or email" value={search} onChange={(e) => setSearch(e.target.value)} className="w-56" />
          <label className="text-xs text-muted-foreground">FDD sent from<Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="w-40" /></label>
          <label className="text-xs text-muted-foreground">to<Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="w-40" /></label>
          <label className="flex items-center gap-2 text-sm"><Checkbox checked={signedOnly} onCheckedChange={(v) => setSignedOnly(v === true)} /> Only signed agreements</label>
          <Button size="sm" onClick={download} disabled={!rows.length} className="ml-auto"><Download size={14} /> Download CSV</Button>
          <Button size="sm" variant="outline" onClick={downloadPdf} disabled={!rows.length}><Download size={14} /> Download PDF</Button>
        </div>
        <div className="overflow-auto border rounded-md flex-1">
          {q.isLoading ? (
            <div className="p-8 flex justify-center"><Loader2 className="animate-spin" /></div>
          ) : q.error ? (
            <div className="p-6 text-sm text-destructive">Could not load the report. Please try again.</div>
          ) : !rows.length ? (
            <div className="p-6 text-sm text-muted-foreground">No prospects match.</div>
          ) : (
            <table className="text-xs w-full">
              <thead className="bg-muted sticky top-0 z-10">
                <tr className="text-left">
                  {["Prospect", "FDD version", "How sent", "Date sent", "Proof of sending", "Item 23 received", "How received", "Proof of Item 23", "Item 23 signature", "Agreement signed", "Days FDD to signed", "Agreement details", "Finished agreement sent", "Prospect agreement signature", "Days agreement to prospect signature", "Agreement proof", "Compliance override"].map((h) => (
                    <th key={h} className="p-2 font-semibold whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.rowId} className="border-t align-top">
                    <td className="p-2"><div className="font-medium">{r.name}</div><div className="text-muted-foreground">{r.email}</div></td>
                    <td className="p-2">{r.fddVersion || "—"}{r.fddFingerprint && <div className="text-muted-foreground break-all">SHA-256 {r.fddFingerprint.slice(0, 12)}…</div>}</td>
                    <td className="p-2 whitespace-nowrap">{r.fddMethod}{r.resendCount > 0 && <div className="text-muted-foreground">+{r.resendCount} resend{r.resendCount > 1 ? "s" : ""}</div>}</td>
                    <td className="p-2 whitespace-nowrap">{r.fddSentDate}</td>
                    <td className="p-2 min-w-[220px]">{r.fddProof}</td>
                    <td className="p-2 whitespace-nowrap">{r.item23Date || "—"}</td>
                    <td className="p-2 whitespace-nowrap">{r.item23Method || "—"}</td>
                    <td className="p-2 min-w-[200px] break-all">{r.item23Proof || "—"}</td>
                    <td className="p-2 min-w-[160px] italic">{r.item23Signature || "—"}</td>
                    <td className="p-2 min-w-[150px]">{r.faSignedDate || "—"}<div className="text-muted-foreground">{r.agreementSource}</div>{r.countersigner && <div>{r.countersigner}</div>}</td>
                    <td className={`p-2 font-semibold ${isShortInterval(r.daysSentToSigned) ? "text-destructive" : ""}`}>{r.daysSentToSigned ?? "—"}</td>
                    <td className="p-2 min-w-[200px]"><div>{r.agreementVersion || "—"}</div><div>{r.geographicArea}</div>{r.agreementPacketId && <div className="text-muted-foreground break-all">Packet {r.agreementPacketId}</div>}</td>
                    <td className="p-2 min-w-[220px]"><div>{r.agreementSentDate || "—"}</div><div>{r.agreementSendProof}</div></td>
                    <td className="p-2 min-w-[180px]"><div>{r.prospectSignedDate || "—"}</div><div className="italic">{r.prospectSignature}</div></td>
                    <td className="p-2 font-semibold">{r.daysAgreementSentToProspectSigned ?? "—"}</td>
                    <td className="p-2 min-w-[260px] break-all">{r.agreementSignatureProof || "—"}{r.agreementFingerprint && <div>Sent SHA-256 {r.agreementFingerprint}</div>}{r.finalFingerprint && <div>Final SHA-256 {r.finalFingerprint}</div>}</td>
                    <td className="p-2 min-w-[240px]" data-testid="audit-override">{r.complianceOverride || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        <p className="text-xs text-muted-foreground">{new Set(rows.map((r) => r.candidateId)).size} prospects · {rows.length} records. Days in red are under {SHORT_INTERVAL_DAYS}. Agreement dates use Denver time.</p>
      </DialogContent>
    </Dialog>
  );
}
