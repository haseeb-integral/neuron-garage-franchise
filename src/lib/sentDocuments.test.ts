import { describe, expect, it } from "vitest";
import { pickAgreementSent, pickFddSent } from "./sentDocuments";

const send = (id: string, sent_at: string | null) => ({ fdd_file_id: id, file_name: `${id}.pdf`, issuance_date: "2026-04-01", file_sha256: `hash-${id}`, sent_at });
const recorded = { id: "staff", file_name: "staff.pdf", fdd_issuance_date: "2026-03-01", file_sha256: "hash-staff", bucket_path: "fdd/staff.pdf" };
const copy = (id: string, status: string, sent_at: string | null) => ({ id, status, file_name: `${id}.pdf`, file_sha256: `hash-${id}`, bucket_path: `c/${id}.pdf`, geographic_area: "Travis County, Texas", sent_at });

describe("which FDD was sent", () => {
  it("uses the version saved with the newest confirmed email, not the staff pick or a newer upload", () => {
    const got = pickFddSent([send("old", "2026-11-01T10:00:00Z"), send("new", "2026-12-01T10:00:00Z")], recorded);
    expect(got).toMatchObject({ fileId: "new", sha256: "hash-new", source: "emailed", sentAt: "2026-12-01T10:00:00Z" });
  });
  it("uses the staff-recorded version when the app never emailed one", () => {
    expect(pickFddSent([], recorded, "2026-11-16T18:00:00Z")).toMatchObject({ fileId: "staff", source: "recorded", sentAt: "2026-11-16T18:00:00Z" });
  });
  it("offers nothing when no version is on record", () => {
    expect(pickFddSent([send("unconfirmed", null)], null)).toBeNull();
  });
});

describe("which franchise agreement was sent", () => {
  it("uses the newest confirmed copy and ignores prepared or failed ones", () => {
    const got = pickAgreementSent([copy("failed", "failed", null), copy("first", "sent", "2026-11-01T10:00:00Z"), copy("second", "sent", "2026-12-01T10:00:00Z"), copy("draft", "prepared", null)]);
    expect(got?.id).toBe("second");
  });
  it("offers nothing before any copy is sent", () => {
    expect(pickAgreementSent([copy("draft", "prepared", null)])).toBeNull();
  });
});
