import { describe, it, expect } from "vitest";
import { buildAuditRows, daysBetween, auditRowsToCsv, agreementAuditDay, isShortInterval, readAllPages, type AuditAgreementPacket, type AuditAgreementDelivery } from "./fddAuditReport";
import { auditRowsToPdf } from "./fddAuditReportPdf";

const base = { events: [], signatures: [], fddFiles: [], proofFiles: [] };

describe("fdd audit report", () => {
  it("counts calendar days from FDD sent to agreement signed", () => {
    expect(daysBetween("2026-03-01", "2026-03-17")).toBe(16);
    expect(daysBetween("2026-03-01", null)).toBeNull();
  });

  it("uses the first provider-accepted send and counts resends", () => {
    const rows = buildAuditRows({
      ...base,
      candidates: [{ id: "c1", first_name: "A", last_name: "B", email: "a@x.com" }, { id: "c2", first_name: "No", last_name: "Fdd", email: null }],
      compliance: [],
      sends: [
        { candidate_id: "c1", fdd_file_id: null, recipient_email: "a@x.com", actor_email: null, file_name: "FDD.pdf", issuance_date: "2026-03-01", file_sha256: "h", status: "sent", sent_at: "2026-04-10T12:00:00Z" },
        { candidate_id: "c1", fdd_file_id: null, recipient_email: "a@x.com", actor_email: null, file_name: "FDD.pdf", issuance_date: "2026-03-01", file_sha256: "h", status: "sent", sent_at: "2026-04-02T12:00:00Z" },
        { candidate_id: "c1", fdd_file_id: null, recipient_email: "a@x.com", actor_email: null, file_name: "FDD.pdf", issuance_date: null, file_sha256: null, status: "failed", sent_at: null },
      ],
    });
    expect(rows).toHaveLength(1);
    expect(rows[0].fddSentDate).toBe("2026-04-02");
    expect(rows[0].resendCount).toBe(1);
    expect(rows[0].fddVersion).toBe("FDD.pdf — issued 2026-03-01");
  });
});

const candidate = { id: "c1", first_name: "Test", last_name: "Prospect", email: "test@example.com" };
const compliance = { candidate_id: "c1", fdd_sent_at: "2026-11-01", fdd_received_at: "2026-11-02", fa_signed_at: "2026-11-10", fdd_file_id: null };
const packet: AuditAgreementPacket = { id: "p1", candidate_id: "c1", template_id: "v1", delivery_id: "d1", status: "completed", countersigned_at: "2026-12-07T01:00:00Z", final_pdf_sha256: "final-hash", geographic_area: "Saved area" };
const delivery: AuditAgreementDelivery = { id: "d1", candidate_id: "c1", template_id: "v1", fdd_send_id: "send1", status: "sent", sent_at: "2026-11-20T01:00:00Z", recipient_email: "test@example.com", prepared_by_email: "staff@example.com", file_sha256: "sent-hash", geographic_area: "Pinned area" };
const electronic = {
  ...base, candidates: [candidate], compliance: [compliance], sends: [],
  agreementPackets: [packet], agreementDeliveries: [delivery],
  agreementTemplates: [{ id: "v1", version_label: "Version 1" }],
  agreementSigners: [{ id: "s1", packet_id: "p1", role: "franchisee" }, { id: "s2", packet_id: "p1", role: "franchisor" }],
  agreementSignatures: [
    { packet_id: "p1", signer_id: "s1", component: "signature_page", signed_at: "2026-11-28T01:00:00Z", signer_name: "Test Prospect", document_sha256: "sent-hash" },
    { packet_id: "p1", signer_id: "s2", component: "signature_page", signed_at: "2026-12-07T01:00:00Z", signer_name: "Sam Reed", document_sha256: "sent-hash" },
  ],
};

describe("electronic agreement audit evidence", () => {
  it("uses completed countersign records instead of the staff date", () => {
    const [row] = buildAuditRows(electronic);
    expect(row.faSignedDate).toBe("2026-12-06");
    expect(row.daysSentToSigned).toBe(35);
    expect(row.countersigner).toBe("Sam Reed");
    expect(row.agreementSource).toBe("Fully signed electronically");
  });
  it("uses the pinned delivery, not a newer version or resend", () => {
    const [row] = buildAuditRows({ ...electronic, agreementDeliveries: [
      { ...delivery, id: "new", sent_at: "2026-12-05T12:00:00Z", file_sha256: "new-hash", geographic_area: "New area" }, delivery,
    ] });
    expect(row.agreementSentDate).toBe("2026-11-19");
    expect(row.agreementFingerprint).toBe("sent-hash");
    expect(row.geographicArea).toBe("Pinned area");
    expect(row.agreementSendProof).toContain("FDD send send1");
    expect(row.daysAgreementSentToProspectSigned).toBe(8);
  });
  it("keeps unfinished and cancelled packets out of fully signed evidence", () => {
    for (const status of ["sent", "awaiting_others", "awaiting_countersign", "cancelled"]) {
      const [row] = buildAuditRows({ ...electronic, compliance: [{ ...compliance, fa_signed_at: null }], agreementPackets: [{ ...packet, status }] });
      expect(row.faSignedDate).toBe("");
      expect(row.agreementPacketId).toBe("");
      expect(row.daysSentToSigned).toBeNull();
    }
  });
  it("labels older staff-only dates and staff proof files", () => {
    const [row] = buildAuditRows({ ...electronic, agreementPackets: [], proofFiles: [{ candidate_id: "c1", category: "fa_proof", file_name: "Signed-paper.pdf" }] });
    expect(row.faSignedDate).toBe("2026-11-10");
    expect(row.agreementSource).toBe("Recorded by staff");
    expect(row.agreementSignatureProof).toBe("Staff proof file: Signed-paper.pdf");
  });
  it("retains every completed packet without merging the signatures", () => {
    const rows = buildAuditRows({ ...electronic, agreementPackets: [packet, { ...packet, id: "p2", countersigned_at: "2026-12-08T12:00:00Z" }] });
    expect(rows).toHaveLength(2);
    expect(rows.map((r) => r.rowId)).toEqual(["c1:p1", "c1:p2"]);
    expect(rows[1].prospectSignature).toBe("");
    expect(rows[1].agreementSignatureProof).toContain("Countersignature record missing");
  });
  it("does not invent delivery proof when the saved delivery is missing or failed", () => {
    for (const agreementDeliveries of [[], [{ ...delivery, status: "failed" }]]) {
      const [row] = buildAuditRows({ ...electronic, agreementDeliveries });
      expect(row.agreementSentDate).toBe("");
      expect(row.daysAgreementSentToProspectSigned).toBeNull();
      expect(row.agreementSendProof).toBe("Confirmed delivery proof missing");
    }
  });
  it("flags signatures tied to a different document", () => {
    const [row] = buildAuditRows({ ...electronic, agreementSignatures: [{ ...electronic.agreementSignatures[0], document_sha256: "different" }] });
    expect(row.agreementSignatureProof).toContain("fingerprint mismatch");
  });
  it("counts agreement days in Denver at the UTC date boundary", () => {
    expect(agreementAuditDay("2026-12-07T01:00:00Z")).toBe("2026-12-06");
    expect(agreementAuditDay("invalid")).toBe("");
    expect(agreementAuditDay(null)).toBe("");
  });
  it("exports the exact same saved dates, fingerprints and signatures to CSV", () => {
    const csv = auditRowsToCsv(buildAuditRows(electronic));
    expect(csv).toContain("2026-12-06,35,Fully signed electronically,p1,Version 1,Pinned area,2026-11-19");
    expect(csv).toContain("sent-hash,final-hash,2026-11-27,/s/ Test Prospect");
    expect(csv).toContain("Sam Reed");
  });
  it("generates a PDF with the agreement evidence section", async () => {
    const pdf = auditRowsToPdf(buildAuditRows(electronic), "test");
    expect(pdf.type).toBe("application/pdf");
    const text = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsText(pdf);
    });
    expect(text).toContain("Franchise Agreement");
    expect(text).toContain("sent-hash");
    expect(text).toContain("final-hash");
    expect(text).toContain("2026-12-06");
  });
});

// Sam's rule (Dec 6 2026): the report must record when the compliance override was used.
describe("compliance override in the audit report", () => {
  const wait_override = { reason: "Test Signing", set_by: "sam.reed@neurongarage.com", set_at: "2026-12-07T05:03:34Z", earliest_signing_date: "2026-12-14" };

  it("says the override was not used when no saved record shows it", () => {
    const [row] = buildAuditRows(electronic);
    expect(row.complianceOverride).toBe("Not used for this agreement's 7-day wait");
  });

  it("names every early signature with who turned the override on, when and why", () => {
    const [row] = buildAuditRows({ ...electronic, agreementSignatures: [
      { ...electronic.agreementSignatures[0], fields: { typed_name: "Test Prospect", wait_override } }, electronic.agreementSignatures[1],
    ] });
    expect(row.complianceOverride).toContain("1 of 2 signatures saved before the 7 days were over (signing would have opened 2026-12-14)");
    expect(row.complianceOverride).toContain("Test Prospect 2026-11-28T01:00:00Z");
    expect(row.complianceOverride).toContain('reason "Test Signing"; turned on by sam.reed@neurongarage.com at 2026-12-07T05:03:34Z');
  });

  it("records an early send for signing, only for its own packet", () => {
    const sent = { packet_id: "p1", event: "sent", at: "2026-12-07T06:00:00Z", actor_email: "sam.reed@neurongarage.com", meta: { wait_override } };
    const [row] = buildAuditRows({ ...electronic, agreementEvents: [sent] });
    expect(row.complianceOverride).toContain("Sent for signing before the 7 days were over, at 2026-12-07T06:00:00Z by sam.reed@neurongarage.com");
    const [other] = buildAuditRows({ ...electronic, agreementEvents: [{ ...sent, packet_id: "another" }, { ...sent, meta: {} }] });
    expect(other.complianceOverride).toBe("Not used for this agreement's 7-day wait");
  });

  it("shows an override that is on now, even with no signed agreement", () => {
    const [row] = buildAuditRows({ ...electronic, agreementPackets: [], compliance: [{ ...compliance, compliance_override: true, override_reason: "Counsel approved", override_by: "sam.reed@neurongarage.com", override_at: "2026-12-07T05:03:34Z" }] });
    expect(row.complianceOverride).toBe('Override is on now: reason "Counsel approved"; turned on by sam.reed@neurongarage.com at 2026-12-07T05:03:34Z');
    const [off] = buildAuditRows({ ...electronic, agreementPackets: [] });
    expect(off.complianceOverride).toBe("");
  });

  it("puts the override in the CSV and the PDF", async () => {
    const rows = buildAuditRows({ ...electronic, agreementSignatures: [{ ...electronic.agreementSignatures[0], fields: { wait_override } }, electronic.agreementSignatures[1]] });
    const csv = auditRowsToCsv(rows);
    expect(csv.split("\n")[0].endsWith("Compliance override")).toBe(true);
    expect(csv).toContain("signatures saved before the 7 days were over");
    const pdf = auditRowsToPdf(rows, "test");
    const text = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsText(pdf);
    });
    expect(text).toContain("Compliance override");
  });

  it("marks only intervals under 14 days as short", () => {
    expect(isShortInterval(13)).toBe(true);
    expect(isShortInterval(14)).toBe(false);
    expect(isShortInterval(null)).toBe(false);
    expect(isShortInterval(NaN)).toBe(false);
  });

  it("reads every page of a long table and stops on the last short page", async () => {
    const all = Array.from({ length: 2500 }, (_, i) => i);
    const calls: number[] = [];
    const rows = await readAllPages(async (from, to) => { calls.push(from); return { data: all.slice(from, to + 1), error: null }; });
    expect(rows).toHaveLength(2500);
    expect(calls).toEqual([0, 1000, 2000]);
    await expect(readAllPages(async () => ({ data: null, error: new Error("denied") }))).rejects.toThrow("denied");
  });
});
