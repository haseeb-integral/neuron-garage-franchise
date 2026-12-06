import { describe, expect, it } from "vitest";
import { canCancel, isEditable, sendBlockers } from "./franchiseAgreement";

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
});
