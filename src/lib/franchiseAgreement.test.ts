import { describe, expect, it } from "vitest";
import { canCancel, isEditable, sendBlockers, spouseContact } from "./franchiseAgreement";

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
