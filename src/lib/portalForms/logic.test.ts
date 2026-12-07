import { describe, it, expect } from "vitest";
import { RFC_FORM } from "./rfc";
import { REFERENCES_FORM } from "./references";
import { missingRequired, formProgress, signatureMatches, submissionForm, formForItem, savedDraftReady } from "./logic";

describe("portal form rules", () => {
  it("optional boxes like Preferred Name are not required", () => {
    expect(missingRequired(RFC_FORM, {}).some((m) => m.label === "Preferred Name")).toBe(false);
  });
  it("the 'please explain' box becomes required only after a yes", () => {
    const has = (a: Record<string, unknown>) => missingRequired(RFC_FORM, a).some((m) => m.label.startsWith("If you answered yes"));
    expect(has({ felony: "No" })).toBe(false);
    expect(has({ felony: "Yes" })).toBe(true);
  });
  it("all three references are required", () => {
    const refs = missingRequired(REFERENCES_FORM, {}).filter((m) => m.label.startsWith("Reference"));
    expect(refs.some((m) => m.label.startsWith("Reference 3"))).toBe(true);
  });
  it("references are separate Step 3 homework, not required in the new RFC", () => {
    expect(missingRequired(RFC_FORM, {}).some((m) => m.label.startsWith("Reference"))).toBe(false);
    expect(formForItem(3, "references")?.key).toBe("references");
    expect(REFERENCES_FORM.noSignature).toBe(true);
  });
  it("new RFC needs market ZIP instead of county", () => {
    const fields = RFC_FORM.sections.flatMap((s) => s.fields ?? []);
    expect(fields.some((f) => f.key === "camp_county")).toBe(false);
    expect(missingRequired(RFC_FORM, {}).filter((m) => m.label === "ZIP Code")).toHaveLength(2);
  });
  it("old signed RFC retains county and all three references", () => {
    const old = submissionForm(RFC_FORM, "2");
    expect(old.sections.flatMap((s) => s.fields ?? []).some((f) => f.key === "camp_county")).toBe(true);
    expect(old.sections.find((s) => s.id === "references")?.repeater?.requiredCount).toBe(3);
    expect(submissionForm(RFC_FORM, RFC_FORM.version)).toBe(RFC_FORM);
  });
  it("an empty form is 0% done", () => {
    expect(formProgress(RFC_FORM, {})).toBe(0);
  });
  it("signature must match first and last name", () => {
    expect(signatureMatches("Sam  Reed", "Sam", "Reed")).toBe(true);
    expect(signatureMatches("Samuel J. Reed", "Samuel", "Reed")).toBe(true);
    expect(signatureMatches("Sam", "Sam", "Reed")).toBe(false);
    expect(signatureMatches("John Smith", "Sam", "Reed")).toBe(false);
  });
  it("a married or partnered prospect must give the spouse/partner name and a different, valid email", () => {
    const labels = (a: Record<string, unknown>) => missingRequired(RFC_FORM, a).map((m) => m.label).filter((l) => l.startsWith("Spouse/Partner"));
    expect(labels({ marital: "Neither" })).toEqual([]);
    expect(labels({ marital: "Married" })).toEqual(["Spouse/Partner Name (if applicable)", "Spouse/Partner Email"]);
    expect(labels({ marital: "Domestic partnership", partner_name: "Pat Doe", partner_email: "pat" })).toEqual(["Spouse/Partner Email (enter a valid email address)"]);
    expect(labels({ marital: "Married", email: "Me@x.com", partner_name: "Pat Doe", partner_email: "me@x.com" })).toEqual(["Spouse/Partner Email (must be different from your own email)"]);
    expect(labels({ marital: "Married", email: "me@x.com", partner_name: "Pat Doe", partner_email: "pat@x.com" })).toEqual([]);
  });
  it("version 3 submissions keep the questions they answered, with no spouse email row", () => {
    const v3 = submissionForm(RFC_FORM, "3");
    expect(v3.sections.flatMap((s) => s.fields ?? []).some((f) => f.key === "partner_email")).toBe(false);
    expect(missingRequired(v3, { marital: "Married" }).some((m) => m.label.startsWith("Spouse/Partner"))).toBe(false);
  });
  it("a returning prospect sees the latest saved answers, not an older remembered copy", () => {
    // Coming back to a form: an older copy is on hand while the fresh read is still running.
    expect(savedDraftReady({ isLoading: false, isFetched: true, isFetching: true })).toBe(false);
    expect(savedDraftReady({ isLoading: false, isFetched: true, isFetching: false })).toBe(true);
    expect(savedDraftReady({ isLoading: true, isFetched: false, isFetching: true })).toBe(false);
  });
});
