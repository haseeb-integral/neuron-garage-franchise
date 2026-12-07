import { describe, expect, it } from "vitest";
import {
  agreementWaitGate, fddEarliestSigningDay, fddWaitOver, franchiseeComponents, otherSigners, setupProblems, signedText, typedNameMatches, type FaSetup,
} from "../../supabase/functions/_shared/faSigning";

const me = { name: "Susan Doe", address: "1 Main St, Austin, TX 78701", title: "Sole Member" };
const llc: FaSetup = {
  signing_as: "llc", llc_name: "XYZ LLC", llc_state: "TX", title: "Sole Member", partnered: false, spouse_name: "", spouse_email: "",
  owners: [{ ...me, percent: 100, email: "" }], officers: [me], records_address: "1 Main St, Austin, TX 78701", principals: [me],
};
const own: FaSetup = { ...llc, signing_as: "individual", llc_name: "", llc_state: "", title: "", owners: [], officers: [], records_address: "", principals: [] };

describe("which agreement items the prospect signs", () => {
  it("signing in their own name skips Exhibits C and D", () => {
    expect(franchiseeComponents(own)).toEqual(["signature_page", "exhibit_a", "exhibit_b"]);
  });
  it("signing as an LLC includes Exhibits C and D", () => {
    expect(franchiseeComponents(llc)).toEqual(["signature_page", "exhibit_a", "exhibit_b", "exhibit_c", "exhibit_d"]);
  });
  it("a spouse or partner signs Exhibit B, not the prospect", () => {
    expect(franchiseeComponents({ ...llc, partnered: true })).not.toContain("exhibit_b");
    expect(otherSigners({ ...own, partnered: true, spouse_name: "Pat Doe", spouse_email: "Pat@X.com" }))
      .toEqual([{ role: "spouse", name: "Pat Doe", email: "pat@x.com" }]);
  });
  it("each extra LLC owner is another signer", () => {
    const two = { ...llc, owners: [{ ...me, percent: 60, email: "" }, { name: "Bo Lee", address: "2 Elm", title: "Member", percent: 40, email: "bo@x.com" }] };
    expect(otherSigners(two)).toEqual([{ role: "owner", name: "Bo Lee", email: "bo@x.com" }]);
  });
});

describe("setup questions", () => {
  it("accepts a complete LLC and a complete own-name setup", () => {
    expect(setupProblems(llc, "susan@x.com")).toEqual([]);
    expect(setupProblems(own, "susan@x.com")).toEqual([]);
  });
  it("needs a spouse or partner email that is not the prospect's own", () => {
    expect(setupProblems({ ...own, partnered: true, spouse_name: "Pat Doe", spouse_email: "" }, "susan@x.com")).toHaveLength(1);
    expect(setupProblems({ ...own, partnered: true, spouse_name: "Pat Doe", spouse_email: "SUSAN@x.com" }, "susan@x.com")).toHaveLength(1);
    expect(setupProblems({ ...own, partnered: true, spouse_name: "Pat Doe", spouse_email: "pat@x.com" }, "susan@x.com")).toEqual([]);
  });
  it("needs owner percents that add up to 100 and an email for each other owner", () => {
    const two = { ...llc, owners: [{ ...me, percent: 60, email: "" }, { name: "Bo Lee", address: "2 Elm", title: "Member", percent: 30, email: "bo@x.com" }] };
    expect(setupProblems(two, "susan@x.com")).toEqual(["The owner percents must add up to 100."]);
    two.owners[1].percent = 40; two.owners[1].email = "";
    expect(setupProblems(two, "susan@x.com")).toEqual(["Type a valid email for each other owner."]);
  });
  it("needs the LLC name, state and title", () => {
    expect(setupProblems({ ...llc, llc_name: "", llc_state: "", title: "" }, "susan@x.com")).toHaveLength(3);
  });
});

describe("signatures", () => {
  it("the typed name must be the signer's own name", () => {
    expect(typedNameMatches("Susan Doe", "Susan Doe")).toBe(true);
    expect(typedNameMatches("susan q. doe", "Susan Doe")).toBe(true);
    expect(typedNameMatches("Susan", "Susan Doe")).toBe(false);
    expect(typedNameMatches("Pat Doe", "Susan Doe")).toBe(false);
  });
  it("the signature page shows the LLC name and title, Exhibit D shows only the person", () => {
    const input = { setup: llc, typedName: "Susan Doe", printedName: "Susan Doe", date: "December 14, 2026", geographicArea: "Travis County, Texas" };
    expect(signedText("signature_page", input)).toContain("Franchisee: XYZ LLC");
    expect(signedText("signature_page", input)).toContain("Susan Doe, Sole Member");
    expect(signedText("exhibit_a", input)).toContain("Description: Travis County, Texas");
    const d = signedText("exhibit_d", input);
    expect(d).toContain("XYZ LLC, a(n) TX limited liability company");
    expect(d).toContain("Print Name: Susan Doe");
    expect(d).not.toContain("Sole Member");
  });
  it("signing in their own name prints no LLC or title", () => {
    const text = signedText("signature_page", { setup: own, typedName: "Susan Doe", printedName: "Susan Doe", date: "December 14, 2026", geographicArea: "x" });
    expect(text).toContain("Franchisee: Susan Doe");
    expect(text).not.toContain("Susan Doe,");
  });
});

describe("FDD waiting period for signing", () => {
  it("opens 16 days after the later of sent and received", () => {
    expect(fddEarliestSigningDay("2026-12-01T15:00:00Z", "2026-12-03T15:00:00Z")).toBe("2026-12-19");
    expect(fddEarliestSigningDay("2026-12-01T15:00:00Z", null)).toBe("2026-12-17");
    expect(fddEarliestSigningDay(null, null)).toBeNull();
  });
  it("stays locked until that day", () => {
    expect(fddWaitOver("2026-12-17", new Date("2026-12-16T23:00:00Z"))).toBe(false);
    expect(fddWaitOver("2026-12-17", new Date("2026-12-17T00:30:00Z"))).toBe(true);
    expect(fddWaitOver(null)).toBe(false);
  });
  it("keeps the FDD and finished-agreement waits separate", () => {
    const fddEarliest = fddEarliestSigningDay("2026-12-01T15:00:00Z", null);
    expect(fddEarliest).toBe("2026-12-17");
    expect(fddWaitOver(fddEarliest, new Date("2026-12-17T12:00:00Z"))).toBe(true);
    expect(agreementWaitGate("2026-12-18", "2026-12-17", false)).toEqual({ ok: false, earliest: "2026-12-18", overridden: false });
    expect(agreementWaitGate("2026-12-18", "2026-12-18", false).ok).toBe(true);
  });
  it("lets the override skip only an existing agreement wait", () => {
    expect(agreementWaitGate("2026-12-18", "2026-12-17", true)).toEqual({ ok: true, earliest: "2026-12-18", overridden: true });
    expect(agreementWaitGate(null, "2026-12-17", true).ok).toBe(false);
  });
});

import { linkExpired, linkProgressCopyOpen, linkSignedText, linkSignerComponents, linkSignerDone } from "../../supabase/functions/_shared/faSigning";

describe("signers who use a private link", () => {
  it("a spouse or partner signs only Exhibit B", () => {
    expect(linkSignerComponents("spouse", null)).toEqual(["exhibit_b"]);
  });
  it("an extra owner must first say if they have a spouse or partner", () => {
    expect(linkSignerComponents("owner", null)).toBeNull();
    expect(linkSignerDone("owner", null, ["exhibit_d"])).toBe(false);
  });
  it("an extra owner with a partner signs Exhibit D only; without one, also the not-married line on Exhibit B", () => {
    expect(linkSignerComponents("owner", true)).toEqual(["exhibit_d"]);
    expect(linkSignerComponents("owner", false)).toEqual(["exhibit_b", "exhibit_d"]);
    expect(linkSignerDone("owner", false, ["exhibit_d"])).toBe(false);
    expect(linkSignerDone("owner", false, ["exhibit_d", "exhibit_b"])).toBe(true);
  });
  it("a link signer gets the in-progress copy only after signing their own items, while the agreement is still open and the link works", () => {
    const now = new Date("2026-12-20T12:00:00Z"), live = "2026-12-25T12:00:00Z";
    expect(linkProgressCopyOpen(true, "awaiting_others", live, now)).toBe(true);
    expect(linkProgressCopyOpen(true, "awaiting_countersign", live, now)).toBe(true);
    expect(linkProgressCopyOpen(false, "awaiting_others", live, now)).toBe(false);
    expect(linkProgressCopyOpen(true, "completed", live, now)).toBe(false);
    expect(linkProgressCopyOpen(true, "cancelled", live, now)).toBe(false);
    expect(linkProgressCopyOpen(true, "awaiting_others", "2026-12-20T11:00:00Z", now)).toBe(false);
  });
  it("links stop working after they expire", () => {
    const now = new Date("2026-12-20T12:00:00Z");
    expect(linkExpired("2026-12-20T11:59:00Z", now)).toBe(true);
    expect(linkExpired("2026-12-20T12:01:00Z", now)).toBe(false);
    expect(linkExpired(null, now)).toBe(true);
  });
  it("a spouse's signature saves the four consent statements, an owner's guaranty has no title", () => {
    const base = { typedName: "Pat Doe", printedName: "Pat Doe", date: "December 14, 2026", franchisee: "XYZ LLC", llcName: "XYZ LLC", llcState: "TX", spouseOfName: "Susan Doe" };
    const b = linkSignedText("exhibit_b", { ...base, role: "spouse" });
    expect(b).toContain("spouse or domestic partner of Susan Doe");
    expect(b).toContain("4) That he or she consents to execution of the Guaranty");
    expect(linkSignedText("exhibit_b", { ...base, role: "owner" })).toContain("is not married");
    expect(linkSignedText("exhibit_d", { ...base, role: "owner" })).toContain("XYZ LLC, a(n) TX limited liability company");
  });
});
