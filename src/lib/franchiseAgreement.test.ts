import { describe, expect, it } from "vitest";
import { signingClosedNote, agreementEarliestSigningDay, agreementWaitOver, canCancel, finishedCopyBlocker, inviteNote, isEditable, sendBlockers, spouseContact } from "./franchiseAgreement";

describe("franchise agreement staff rules", () => {
  it("cannot be sent without a version, a Geographic Area, and a candidate email", () => {
    expect(sendBlockers({ hasActiveVersion: false, geographicArea: "  ", candidateEmail: "" })).toHaveLength(3);
    expect(sendBlockers({ hasActiveVersion: true, geographicArea: "Travis County, TX", candidateEmail: "a@b.com" })).toEqual([]);
  });
  it("only a draft can be edited", () => {
    expect(isEditable(null)).toBe(true);
    expect(isEditable("draft")).toBe(true);
    expect(isEditable("sent")).toBe(false);
    expect(isEditable("completed")).toBe(false);
  });
  it("a fully signed or already cancelled agreement cannot be cancelled", () => {
    expect(canCancel("sent")).toBe(true);
    expect(canCancel("awaiting_countersign")).toBe(true);
    expect(canCancel("completed")).toBe(false);
    expect(canCancel("cancelled")).toBe(false);
    expect(canCancel(null)).toBe(false);
  });
  it("a married or partnered prospect with no spouse email is flagged", () => {
    expect(spouseContact({ rfcAnswers: { marital: "Married", partner_name: "Pat Doe" } })).toMatchObject({ status: "partnered", name: "Pat Doe", missingEmail: true });
    expect(spouseContact({ rfcAnswers: { marital: "Domestic partnership", partner_email: "not-an-email" } }).missingEmail).toBe(true);
  });
  it("the prospect's form answer fills the spouse email when staff typed none", () => {
    expect(spouseContact({ rfcAnswers: { marital: "Married", partner_email: "pat@example.com" } })).toMatchObject({ email: "pat@example.com", emailSource: "form", missingEmail: false });
  });
  it("a staff-typed spouse email is never overwritten by the form", () => {
    expect(spouseContact({ rfcAnswers: { marital: "Married", partner_email: "pat@example.com" }, staffEmail: "staff@example.com" })).toMatchObject({ email: "staff@example.com", emailSource: "staff" });
  });
  it("no spouse email is needed when the prospect said neither, or we do not know yet", () => {
    expect(spouseContact({ rfcAnswers: { marital: "Neither", partner_email: "old@example.com" } })).toMatchObject({ status: "none", email: "", missingEmail: false });
    expect(spouseContact({})).toMatchObject({ status: "unknown", missingEmail: false });
  });
});

describe("7-day agreement wait", () => {
  // Sent Sunday Dec 6, 2026 at 3:14 PM Denver time.
  const sent = "2026-12-06T22:14:00Z";

  it("opens signing on the 8th day after the send day", () => {
    expect(agreementEarliestSigningDay(sent)).toBe("2026-12-14");
  });

  it("counts the send day in Denver time, not UTC", () => {
    // 11:30 PM Dec 6 in Denver is already Dec 7 in UTC.
    expect(agreementEarliestSigningDay("2026-12-07T06:30:00Z")).toBe("2026-12-14");
  });

  it("stays locked through the 7th day and opens on the 8th", () => {
    expect(agreementWaitOver(sent, new Date("2026-12-14T06:59:00Z"))).toBe(false); // 11:59 PM Dec 13 Denver
    expect(agreementWaitOver(sent, new Date("2026-12-14T07:01:00Z"))).toBe(true); // 12:01 AM Dec 14 Denver
  });

  it("has no signing day when nothing was sent", () => {
    expect(agreementEarliestSigningDay(null)).toBeNull();
    expect(agreementWaitOver(null)).toBe(false);
  });

  const copy = { geographic_area: "Travis County, Texas", template_sha256: "abc", sent_at: sent, earliest_signing_date: "2026-12-14", wait_over: true };

  it("blocks signing when no finished agreement was emailed", () => {
    expect(finishedCopyBlocker(null, { geographicArea: "Travis County, Texas" })).toMatch(/Email the finished agreement/);
  });

  it("blocks signing until the 7 days are over and names the day", () => {
    expect(finishedCopyBlocker({ ...copy, wait_over: false }, { geographicArea: "Travis County, Texas", templateSha256: "abc" })).toMatch(/December 14, 2026/);
  });

  it("blocks signing when the area or version differs from the copy that was emailed", () => {
    expect(finishedCopyBlocker(copy, { geographicArea: "Williamson County, Texas", templateSha256: "abc" })).toMatch(/Geographic Area is different/);
    expect(finishedCopyBlocker(copy, { geographicArea: "Travis County, Texas", templateSha256: "new" })).toMatch(/version changed/);
  });

  it("lets the compliance override skip only the 7-day count", () => {
    const early = { ...copy, wait_over: false };
    expect(finishedCopyBlocker(early, { geographicArea: "Travis County, Texas", templateSha256: "abc" }, true)).toBeNull();
    // The override never skips the exact-copy checks or a missing finished agreement.
    expect(finishedCopyBlocker(early, { geographicArea: "Williamson County, Texas", templateSha256: "abc" }, true)).toMatch(/Geographic Area is different/);
    expect(finishedCopyBlocker(early, { geographicArea: "Travis County, Texas", templateSha256: "new" }, true)).toMatch(/version changed/);
    expect(finishedCopyBlocker(null, { geographicArea: "Travis County, Texas" }, true)).toMatch(/Email the finished agreement/);
  });

  it("allows signing when the same copy was held 7 days", () => {
    expect(finishedCopyBlocker(copy, { geographicArea: "Travis  County,\nTexas", templateSha256: "abc" })).toBeNull();
  });
});

describe("staff note about a signing link", () => {
  const now = new Date("2026-12-20T12:00:00Z");
  it("tells staff when a link expired or its email was blocked", () => {
    expect(inviteNote({}, now)).toBe("Link not sent yet");
    expect(inviteNote({ invite_status: "blocked", invite_sent_at: "2026-12-10T12:00:00Z", token_expires_at: "2026-12-24T12:00:00Z" }, now)).toMatch(/blocked/);
    expect(inviteNote({ invite_status: "sent", invite_sent_at: "2026-12-01T12:00:00Z", token_expires_at: "2026-12-15T12:00:00Z" }, now)).toMatch(/expired/);
    expect(inviteNote({ invite_status: "sent", invite_sent_at: "2026-12-10T12:00:00Z", token_expires_at: "2026-12-24T12:00:00Z" }, now)).toMatch(/^Link emailed/);
  });
});

describe("prospect signing-closed message", () => {
  it("says nothing when both waits are over", () => {
    expect(signingClosedNote({ fdd: { ok: true, earliest: "2026-12-01" }, agreement: { ok: true, earliest: "2026-12-05" } })).toBeNull();
  });
  it("shows the later of the two days, never the 7-day wording", () => {
    const fddLater = signingClosedNote({ fdd: { ok: false, earliest: "2026-12-20" }, agreement: { ok: false, earliest: "2026-12-14" } });
    expect(fddLater).toContain("December 20, 2026");
    expect(fddLater).not.toContain("December 14, 2026");
    const agreementLater = signingClosedNote({ fdd: { ok: true, earliest: "2026-12-01" }, agreement: { ok: false, earliest: "2026-12-14" } });
    expect(agreementLater).toContain("December 14, 2026");
    expect(agreementLater).not.toMatch(/7 days/);
  });
  it("asks the prospect to contact us when a date is missing", () => {
    expect(signingClosedNote({ fdd: { ok: false, earliest: null }, agreement: { ok: false, earliest: "2026-12-14" } })).toContain("when you received the FDD");
    expect(signingClosedNote({ fdd: { ok: true, earliest: "2026-12-01" }, agreement: { ok: false, earliest: "" } })).toContain("has not been emailed");
  });
});
