// Pure builder for the staff FDD audit trail report (read-only).

export interface AuditCandidate { id: string; first_name: string | null; last_name: string | null; email: string | null }
export interface AuditCompliance {
  candidate_id: string; fdd_sent_at: string | null; fdd_received_at: string | null;
  fa_signed_at: string | null; fdd_file_id: string | null;
  compliance_override?: boolean | null; override_reason?: string | null; override_by?: string | null; override_at?: string | null;
}
export interface AuditSend {
  id?: string;
  candidate_id: string; fdd_file_id: string | null; recipient_email: string | null; actor_email: string | null;
  file_name: string | null; issuance_date: string | null; file_sha256: string | null; status: string; sent_at: string | null;
}
export interface AuditEvent { candidate_id: string; fdd_file_id: string | null; event: string; at: string }
export interface AuditSignature {
  candidate_id: string; signer_name: string | null; signed_at: string; ip: string | null;
  pdf_sha256: string | null; fdd_file_id: string | null; correction_request_id: string | null;
}
export interface AuditFddFile { id: string; file_name: string | null; fdd_issuance_date: string | null; file_sha256: string | null }
export interface AuditProofFile { candidate_id: string; category: string; file_name: string }

export interface AuditAgreementPacket {
  id: string; candidate_id: string; template_id: string; delivery_id: string | null;
  status: string; countersigned_at: string | null; final_pdf_sha256: string | null; geographic_area: string;
}
export interface AuditAgreementDelivery {
  id: string; candidate_id: string; template_id: string; fdd_send_id: string | null; status: string;
  sent_at: string | null; recipient_email: string | null; prepared_by_email: string | null;
  file_sha256: string; geographic_area: string;
}
export interface AuditAgreementSignature {
  packet_id: string; signer_id: string; component: string; signed_at: string; signer_name: string; document_sha256: string;
  /** Saved signature details. The database stamps wait_override here when a signature is saved before the 7 days are over. */
  fields?: unknown;
}
/** A saved agreement audit event. Only "sent" (sent for signing) is read, for its wait_override record. */
export interface AuditAgreementEvent { packet_id: string | null; event: string; at: string; actor_email: string | null; meta?: unknown }
interface WaitOverride { reason?: string | null; set_by?: string | null; set_at?: string | null; earliest_signing_date?: string | null }

/** Fully signed in fewer days than this after the FDD was sent is shown in red on the screen and in the PDF. */
export const SHORT_INTERVAL_DAYS = 14;
export const isShortInterval = (days: number | null | undefined) => days != null && !Number.isNaN(days) && days < SHORT_INTERVAL_DAYS;

/** Reads every row in pages with a stable order, so a long table is never cut short. */
export async function readAllPages<T>(
  page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>, size = 1000,
): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += size) {
    const { data, error } = await page(from, from + size - 1);
    if (error) throw error;
    out.push(...(data ?? []));
    if ((data?.length ?? 0) < size) return out;
  }
}

function waitOverrideOf(saved: unknown): WaitOverride | null {
  const o = saved && typeof saved === "object" ? (saved as Record<string, unknown>).wait_override : null;
  return o && typeof o === "object" ? (o as WaitOverride) : null;
}
const overrideWho = (o: WaitOverride) =>
  `reason "${o.reason || "not recorded"}"; turned on by ${o.set_by || "unknown"}${o.set_at ? ` at ${o.set_at}` : ""}`;
export interface AuditAgreementSigner { id: string; packet_id: string; role: string }
export interface AuditAgreementTemplate { id: string; version_label: string }

export interface AuditRow {
  rowId: string;
  candidateId: string; name: string; email: string;
  fddVersion: string; fddFingerprint: string;
  fddMethod: string; fddSentDate: string; fddProof: string; resendCount: number; sends: AuditSend[];
  item23Date: string; item23Method: string; item23Proof: string; item23Signature: string;
  faSignedDate: string; daysSentToSigned: number | null;
  agreementPacketId: string; agreementSource: string; agreementVersion: string; geographicArea: string;
  agreementSentDate: string; agreementSendProof: string; agreementFingerprint: string; finalFingerprint: string;
  prospectSignedDate: string; prospectSignature: string; countersigner: string; agreementSignatureProof: string;
  daysAgreementSentToProspectSigned: number | null;
  /** Where the admin compliance override was used or is on. Empty when it was not. */
  complianceOverride: string;
}

/** Agreement evidence uses the same Denver calendar as agreement signing. */
export function agreementAuditDay(value: string | null | undefined): string {
  if (!value) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Denver", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(date);
}

/** YYYY-MM-DD in the viewer's local time (date-only strings pass through). */
export function dayOf(v: string | null | undefined): string {
  if (!v) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
  const d = new Date(v);
  if (isNaN(d.getTime())) return "";
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Whole calendar days from the FDD sent day to the agreement signed day. */
export function daysBetween(from: string | null | undefined, to: string | null | undefined): number | null {
  const a = dayOf(from), b = dayOf(to);
  if (!a || !b) return null;
  const [y1, m1, d1] = a.split("-").map(Number);
  const [y2, m2, d2] = b.split("-").map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);
}

export function versionLabel(fileName: string | null | undefined, issuance: string | null | undefined): string {
  if (!fileName && !issuance) return "";
  return [fileName || "FDD", issuance ? `issued ${issuance}` : ""].filter(Boolean).join(" — ");
}

export function buildAuditRows(input: {
  candidates: AuditCandidate[]; compliance: AuditCompliance[]; sends: AuditSend[]; events: AuditEvent[];
  signatures: AuditSignature[]; fddFiles: AuditFddFile[]; proofFiles: AuditProofFile[];
  agreementPackets?: AuditAgreementPacket[]; agreementDeliveries?: AuditAgreementDelivery[];
  agreementSignatures?: AuditAgreementSignature[]; agreementSigners?: AuditAgreementSigner[];
  agreementTemplates?: AuditAgreementTemplate[]; agreementEvents?: AuditAgreementEvent[];
}): AuditRow[] {
  const files = new Map(input.fddFiles.map((f) => [f.id, f]));
  const comp = new Map(input.compliance.map((c) => [c.candidate_id, c]));
  const rows: AuditRow[] = [];

  for (const c of input.candidates) {
    const cc = comp.get(c.id);
    const sends = input.sends
      .filter((s) => s.candidate_id === c.id && s.status === "sent" && s.sent_at)
      .sort((a, b) => (a.sent_at ?? "").localeCompare(b.sent_at ?? ""));
    if (!cc?.fdd_sent_at && sends.length === 0) continue;

    const first = sends[0];
    const events = input.events.filter((e) => e.candidate_id === c.id);
    const proofs = input.proofFiles.filter((p) => p.candidate_id === c.id);
    const fddProofFiles = proofs.filter((p) => p.category === "fdd_proof").map((p) => p.file_name);
    const downloads = events.filter((e) => e.event === "downloaded").length;

    const fileId = cc?.fdd_file_id ?? first?.fdd_file_id ?? events.find((e) => e.fdd_file_id)?.fdd_file_id ?? null;
    const f = fileId ? files.get(fileId) : undefined;
    const fddVersion = versionLabel(f?.file_name ?? first?.file_name, f?.fdd_issuance_date ?? first?.issuance_date);
    const fddFingerprint = f?.file_sha256 ?? first?.file_sha256 ?? "";

    const fddSentDate = dayOf(cc?.fdd_sent_at ?? first?.sent_at);
    const fddMethod = first ? "Email link (app)" : "Recorded by staff";
    const proofParts: string[] = [];
    if (first) proofParts.push(`Email accepted by provider ${first.sent_at} to ${first.recipient_email ?? "?"}${first.actor_email ? ` (sent by ${first.actor_email})` : ""}`);
    if (fddProofFiles.length) proofParts.push(`Staff proof file: ${fddProofFiles.join(", ")}`);
    if (downloads) proofParts.push(`${downloads} portal download${downloads === 1 ? "" : "s"} logged`);
    if (!proofParts.length) proofParts.push("Date entered by staff, no proof file");

    const sigs = input.signatures.filter((s) => s.candidate_id === c.id).sort((a, b) => a.signed_at.localeCompare(b.signed_at));
    const sig = sigs[0];
    const item23Method = sig ? "E-signed in portal" : cc?.fdd_received_at ? "Recorded by staff" : "";
    let item23Proof = "";
    if (sig) {
      item23Proof = `Signed ${sig.signed_at}${sig.ip ? `, IP ${sig.ip}` : ""}${sig.pdf_sha256 ? `, signed PDF SHA-256 ${sig.pdf_sha256}` : ""}`;
      if (sigs.length > 1) item23Proof += ` (+${sigs.length - 1} correction${sigs.length === 2 ? "" : "s"})`;
    } else if (cc?.fdd_received_at) {
      item23Proof = "Date entered by staff";
    }
    const item23Signature = sig ? `/s/ ${sig.signer_name ?? ""} — ${sig.signed_at}` : "";

    rows.push({
      rowId: c.id,
      candidateId: c.id,
      name: [c.first_name, c.last_name].filter(Boolean).join(" "),
      email: c.email ?? "",
      fddVersion, fddFingerprint, fddMethod, fddSentDate,
      fddProof: proofParts.join("; "),
      resendCount: Math.max(0, sends.length - 1), sends,
      item23Date: dayOf(cc?.fdd_received_at),
      item23Method, item23Proof, item23Signature,
      faSignedDate: dayOf(cc?.fa_signed_at),
      daysSentToSigned: daysBetween(cc?.fdd_sent_at ?? first?.sent_at, cc?.fa_signed_at),
      agreementPacketId: "", agreementSource: cc?.fa_signed_at ? "Recorded by staff" : "Not fully signed",
      agreementVersion: "", geographicArea: "", agreementSentDate: "", agreementSendProof: "",
      agreementFingerprint: "", finalFingerprint: "", prospectSignedDate: "", prospectSignature: "",
      countersigner: "", agreementSignatureProof: proofs.filter((p) => p.category === "fa_proof").map((p) => `Staff proof file: ${p.file_name}`).join("; "),
      daysAgreementSentToProspectSigned: null,
      complianceOverride: cc?.compliance_override
        ? `Override is on now: ${overrideWho({ reason: cc.override_reason, set_by: cc.override_by, set_at: cc.override_at })}` : "",
    });
    const baseRow = rows.pop();
    if (!baseRow) continue;
    const packets = (input.agreementPackets ?? []).filter((p) => p.candidate_id === c.id && p.status === "completed")
      .sort((a, b) => (a.countersigned_at ?? "").localeCompare(b.countersigned_at ?? "") || a.id.localeCompare(b.id));
    if (!packets.length) { rows.push(baseRow); continue; }
    for (const packet of packets) {
      const delivery = (input.agreementDeliveries ?? []).find((d) => d.id === packet.delivery_id && d.candidate_id === c.id);
      const accepted = delivery?.status === "sent" && !!delivery.sent_at;
      const fingerprint = delivery?.file_sha256 ?? "";
      const signers = new Map((input.agreementSigners ?? []).filter((s) => s.packet_id === packet.id).map((s) => [s.id, s.role]));
      const signatures = (input.agreementSignatures ?? []).filter((s) => s.packet_id === packet.id)
        .sort((a, b) => a.signed_at.localeCompare(b.signed_at));
      const prospect = signatures.find((s) => signers.get(s.signer_id) === "franchisee");
      const counter = signatures.find((s) => signers.get(s.signer_id) === "franchisor" && s.component === "signature_page");
      const prospectDay = agreementAuditDay(prospect?.signed_at);
      const sentDay = accepted ? agreementAuditDay(delivery?.sent_at) : "";
      const signedDay = agreementAuditDay(packet.countersigned_at);
      // Where the override let this agreement move before the 7 days were over, from the saved records only.
      const earlySend = (input.agreementEvents ?? []).find((e) => e.packet_id === packet.id && e.event === "sent" && waitOverrideOf(e.meta));
      const earlySigs = signatures.filter((s) => waitOverrideOf(s.fields));
      const overrideParts: string[] = [];
      if (earlySend) {
        const o = waitOverrideOf(earlySend.meta)!;
        overrideParts.push(`Sent for signing before the 7 days were over, at ${earlySend.at}${earlySend.actor_email ? ` by ${earlySend.actor_email}` : ""}${o.earliest_signing_date ? ` (signing would have opened ${o.earliest_signing_date})` : ""}; ${overrideWho(o)}`);
      }
      if (earlySigs.length) {
        const o = waitOverrideOf(earlySigs[0].fields)!;
        overrideParts.push(`${earlySigs.length} of ${signatures.length} signatures saved before the 7 days were over${o.earliest_signing_date ? ` (signing would have opened ${o.earliest_signing_date})` : ""}: ${earlySigs.map((s) => `${s.signer_name} ${s.signed_at}`).join(", ")}; ${overrideWho(o)}`);
      }
      if (!overrideParts.length) overrideParts.push("Not used for this agreement's 7-day wait");
      if (baseRow.complianceOverride) overrideParts.push(baseRow.complianceOverride);
      const proof = [
        `Completed packet ${packet.id}`,
        counter ? `Countersigned /s/ ${counter.signer_name} at ${counter.signed_at}` : "Countersignature record missing",
        !signatures.length ? "Signature records missing" : signatures.some((s) => !fingerprint || s.document_sha256 !== fingerprint) ? "Signature/file fingerprint mismatch or missing proof" : `${signatures.length} saved signatures match the sent copy`,
        packet.final_pdf_sha256 ? `Final PDF SHA-256 ${packet.final_pdf_sha256}` : "Final PDF fingerprint missing",
      ].join("; ");
      rows.push({ ...baseRow, rowId: `${c.id}:${packet.id}`, agreementPacketId: packet.id,
        agreementSource: "Fully signed electronically", faSignedDate: signedDay,
        daysSentToSigned: daysBetween(baseRow.fddSentDate, signedDay),
        agreementVersion: (input.agreementTemplates ?? []).find((t) => t.id === packet.template_id)?.version_label ?? "Version record missing",
        geographicArea: delivery?.geographic_area ?? packet.geographic_area,
        agreementSentDate: sentDay,
        agreementSendProof: accepted ? `Email accepted by provider ${delivery.sent_at} to ${delivery.recipient_email ?? "recipient missing"}; delivery ${delivery.id}${delivery.fdd_send_id ? `; FDD send ${delivery.fdd_send_id}` : ""}${delivery.prepared_by_email ? `; prepared by ${delivery.prepared_by_email}` : ""}` : "Confirmed delivery proof missing",
        agreementFingerprint: fingerprint, finalFingerprint: packet.final_pdf_sha256 ?? "",
        prospectSignedDate: prospectDay, prospectSignature: prospect ? `/s/ ${prospect.signer_name} — ${prospect.signed_at}` : "",
        countersigner: counter?.signer_name ?? "", agreementSignatureProof: proof,
        daysAgreementSentToProspectSigned: daysBetween(sentDay, prospectDay),
        complianceOverride: overrideParts.join("; "),
      });
    }
  }
  return rows.sort((a, b) => b.fddSentDate.localeCompare(a.fddSentDate));
}

const HEADERS = [
  "Prospect", "Email", "FDD version", "FDD SHA-256", "How FDD was sent", "Date FDD sent", "Resends",
  "Proof of sending", "Item 23 received date", "How Item 23 was received", "Proof of Item 23",
  "Item 23 signature", "Franchise agreement signed", "Days FDD sent to agreement signed",
  "Agreement source", "Agreement packet ID", "Agreement version", "Exhibit A Geographic Area",
  "Finished agreement sent (Denver)", "Proof of finished agreement sending", "Sent agreement SHA-256", "Final signed PDF SHA-256",
  "Prospect first agreement signature (Denver)", "Prospect agreement signature", "Countersigner", "Agreement signature proof",
  "Days finished agreement sent to prospect signature", "Compliance override",
];

function cell(v: string | number | null): string {
  const s = v == null ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function auditRowsToCsv(rows: AuditRow[]): string {
  const lines = [HEADERS.join(",")];
  for (const r of rows) {
    lines.push([
      r.name, r.email, r.fddVersion, r.fddFingerprint, r.fddMethod, r.fddSentDate, r.resendCount,
      r.fddProof, r.item23Date, r.item23Method, r.item23Proof, r.item23Signature, r.faSignedDate, r.daysSentToSigned,
      r.agreementSource, r.agreementPacketId, r.agreementVersion, r.geographicArea, r.agreementSentDate,
      r.agreementSendProof, r.agreementFingerprint, r.finalFingerprint, r.prospectSignedDate, r.prospectSignature,
      r.countersigner, r.agreementSignatureProof, r.daysAgreementSentToProspectSigned, r.complianceOverride,
    ].map(cell).join(","));
  }
  return "\uFEFF" + lines.join("\n");
}
