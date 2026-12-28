import { describe, expect, it } from "vitest";
import { countersignedText, countersignerFor, progressFileName, setupFromPacket, signedFileName, type FaSetup } from "../../supabase/functions/_shared/faSigning";
import {
  FA_FINAL_LAYOUTS, NOT_SIGNED_YET, SEE_RECORD, candidateMailingAddress, finalDataFrom, notFinalNote, pdfSafe, signatureRecord, type Measure, type SignatureRow, type SignerRow,
} from "../../supabase/functions/_shared/faFinalLayout";

const SHA = "0374af33e861410839353e163077e1055039183f30767bc8034014c9f703dd0d";
const measure: Measure = (text, size) => text.length * size * 0.5;
const me = { name: "Susan Doe", address: "1 Main St, Austin, TX 78701", title: "Sole Member" };
const llc: FaSetup = {
  signing_as: "llc", llc_name: "XYZ LLC", llc_state: "TX", title: "Sole Member", partnered: false, spouse_name: "", spouse_email: "",
  owners: [{ ...me, percent: 100, email: "" }], officers: [me], records_address: "1 Main St, Austin, TX 78701", principals: [me],
};
const own: FaSetup = { ...llc, signing_as: "individual", llc_name: "", llc_state: "", title: "", owners: [], officers: [], records_address: "", principals: [] };

const signers: SignerRow[] = [
  { id: "f", role: "franchisee", name: "Susan Doe", email: "susan@x.com" },
  { id: "n", role: "franchisor", name: "Sam Reed", email: "sam.reed@neurongarage.com" },
];
let minute = 0;
const sig = (signer_id: string, component: string, name: string, at?: string): SignatureRow => ({
  signer_id, component, signer_name: name, signed_text: `${component} signed by ${name}`, fields: { typed_name: name },
  signed_at: at ?? new Date(Date.UTC(2026, 11, 14, 18, minute++)).toISOString(), email: "x@x.com", ip: "1.2.3.4", user_agent: "test",
  esign_consent_version: "v1", esign_consent_at: "2026-12-14T17:00:00Z", document_sha256: "ab".repeat(32),
});
const prospectSigs = ["signature_page", "exhibit_a", "exhibit_b", "exhibit_c", "exhibit_d"].map((c) => sig("f", c, "Susan Doe"));
// Countersigned at 11:30 pm Denver on December 15 (06:30 UTC on the 16th).
const counterSigs = [sig("n", "signature_page", "Sam Reed", "2026-12-16T06:30:00Z"), sig("n", "exhibit_a", "Sam Reed", "2026-12-16T06:30:00Z")];

describe("who may countersign", () => {
  it("only Sam Reed and Kaylie Reed, under their own names", () => {
    expect(countersignerFor("Sam.Reed@NeuronGarage.com")).toBe("Sam Reed");
    expect(countersignerFor("kaylie.reed@neurongarage.com")).toBe("Kaylie Reed");
    expect(countersignerFor("skyler.bossen@neurongarage.com")).toBeNull();
    expect(countersignerFor(null)).toBeNull();
  });
  it("the countersign block reads the franchisor name, Member, and the date", () => {
    const text = countersignedText("signature_page", { typedName: "Sam Reed", name: "Sam Reed", date: "December 15, 2026", geographicArea: "" });
    expect(text).toContain("NEURON GARAGE FRANCHISE SUPPORT, LLC");
    expect(text).toContain("By: Sam Reed");
    expect(text).toContain("Title: Member");
    expect(text).toContain("Date: December 15, 2026");
  });
});

describe("the fully signed agreement", () => {
  it("cannot be built without a countersignature", () => {
    expect(finalDataFrom(llc, signers, prospectSigs)).toBeNull();
  });
  it("the agreement date is the Denver day Neuron Garage countersigned", () => {
    const data = finalDataFrom(llc, signers, [...prospectSigs, ...counterSigs])!;
    expect(data.agreementDate).toBe("December 15, 2026");
    const stamps = FA_FINAL_LAYOUTS[SHA](data, measure);
    expect(stamps.find((s) => s.page === 4 && s.text === "December 15, 2026")).toBeTruthy();
    expect(stamps.find((s) => s.page === 39 && s.text === "December 15, 2026")).toBeTruthy();
  });
  it("prints the LLC name and records address in the notices block", () => {
    const stamps = FA_FINAL_LAYOUTS[SHA](finalDataFrom(llc, signers, [...prospectSigs, ...counterSigs])!, measure);
    expect(stamps.some((s) => s.page === 34 && s.text === "XYZ LLC")).toBe(true);
    expect(stamps.some((s) => s.page === 34 && s.text === "1 Main St, Austin, TX 78701")).toBe(true);
  });
  it("uses the candidate mailing address for notices when signing in your own name", () => {
    const mailing = candidateMailingAddress({ mailing_street: "9 Prospect Rd", mailing_city: "Austin", mailing_state: "TX", mailing_zip: "78701" });
    const sigs = [...prospectSigs.filter((s) => !["exhibit_c", "exhibit_d"].includes(s.component)), ...counterSigs];
    const data = finalDataFrom(own, signers, sigs, false, mailing)!;
    expect(data.noticeAddress).toBe("9 Prospect Rd, Austin, TX 78701");
    const stamps = FA_FINAL_LAYOUTS[SHA](data, measure);
    expect(stamps.some((s) => s.page === 34 && s.text === "Susan Doe")).toBe(true);
    expect(stamps.some((s) => s.page === 34 && s.text === mailing)).toBe(true);
  });
  it("keeps long notice details available in the signature record", () => {
    const long = { ...llc, llc_name: `Long ${"Company ".repeat(30)}LLC`, records_address: `Suite 200, ${"Long Street ".repeat(30)}Austin, TX 78701` };
    const data = finalDataFrom(long, signers, [...prospectSigs, ...counterSigs])!;
    const stamps = FA_FINAL_LAYOUTS[SHA](data, measure);
    expect(stamps.some((s) => s.page === 34 && s.text === SEE_RECORD)).toBe(true);
    const record = signatureRecord({ versionLabel: "2026", documentSha256: "ab".repeat(32), pageCount: 49, geographicArea: "South Austin",
      agreementSentAt: null, agreementDate: data.agreementDate, signers, signatures: [...prospectSigs, ...counterSigs],
      notice: { name: long.llc_name, address: long.records_address },
    }).map((l) => l.text).join("\n");
    expect(record).toContain(long.llc_name);
    expect(record).toContain(long.records_address);
  });
  it("prints the countersignature on the signature page and on Exhibit A", () => {
    const stamps = FA_FINAL_LAYOUTS[SHA](finalDataFrom(llc, signers, [...prospectSigs, ...counterSigs])!, measure);
    for (const page of [43, 44]) {
      expect(stamps.some((s) => s.page === page && s.text === "/s/ Sam Reed")).toBe(true);
      expect(stamps.some((s) => s.page === page && s.text === "/s/ Susan Doe")).toBe(true);
    }
    expect(stamps.some((s) => s.page === 43 && s.text === "Member")).toBe(true);
    expect(stamps.some((s) => s.page === 44 && s.text === "Sam Reed, Member")).toBe(true);
  });
  it("signing in your own name leaves Exhibits C and D untouched", () => {
    const sigs = [...prospectSigs.filter((s) => !["exhibit_c", "exhibit_d"].includes(s.component)), ...counterSigs];
    const stamps = FA_FINAL_LAYOUTS[SHA](finalDataFrom(own, signers, sigs)!, measure);
    expect(stamps.some((s) => s.page >= 46)).toBe(false);
    expect(stamps.some((s) => s.page === 45 && s.text === "/s/ Susan Doe")).toBe(true);
  });
  it("a table with too many rows points to the Signature Record instead of running off the page", () => {
    const owners = [25, 25, 25, 25].map((percent, i) => ({ ...me, name: `Owner ${i}`, percent, email: `o${i}@x.com` }));
    const stamps = FA_FINAL_LAYOUTS[SHA](finalDataFrom({ ...llc, owners }, signers, [...prospectSigs, ...counterSigs])!, measure);
    expect(stamps.some((s) => s.page === 46 && s.text === SEE_RECORD)).toBe(true);
    expect(stamps.some((s) => s.text === "Owner 3")).toBe(false);
  });
  it("extra owners and their spouses are printed on Exhibits B and D", () => {
    const people: SignerRow[] = [...signers, { id: "o", role: "owner", name: "Jordan Lee", email: "j@x.com" }, { id: "s", role: "spouse", name: "Casey Lee", email: "c@x.com", spouse_of: "o" }];
    const sigs = [...prospectSigs, sig("o", "exhibit_d", "Jordan Lee"), sig("s", "exhibit_b", "Casey Lee"), ...counterSigs];
    const data = finalDataFrom(llc, people, sigs)!;
    expect(data.spouses).toEqual([expect.objectContaining({ printed: "Casey Lee", of: "Jordan Lee" })]);
    expect(data.guarantors.map((g) => g.printed)).toEqual(["Susan Doe", "Jordan Lee"]);
    const stamps = FA_FINAL_LAYOUTS[SHA](data, measure);
    expect(stamps.some((s) => s.page === 48 && s.text === "/s/ Jordan Lee")).toBe(true);
    expect(stamps.some((s) => s.page === 45 && s.text === "/s/ Casey Lee")).toBe(true);
  });
  it("the Signature Record lists every signature with its words", () => {
    const all = [...prospectSigs, ...counterSigs];
    const text = signatureRecord({
      versionLabel: "2026 Franchise Agreement", documentSha256: "ab".repeat(32), pageCount: 49, geographicArea: "Travis County",
      agreementSentAt: "2026-12-01T18:00:00Z", agreementDate: "December 15, 2026", signers, signatures: all,
    }).map((l) => l.text).join("\n");
    for (const s of all) expect(text).toContain(s.signed_text);
    expect(text).toContain("ab".repeat(32));
    expect(text).toContain("Franchisor");
  });
});

describe("small helpers", () => {
  it("swaps characters the PDF cannot print", () => {
    expect(pdfSafe("O\u2019Brien \u2013 caf\u00e9 \u4e2d")).toBe("O'Brien - caf\u00e9 ?");
  });
  it("names the signed file after the franchisee", () => {
    expect(signedFileName("Susan O'Doe")).toBe("Neuron-Garage-Franchise-Agreement-Signed-Susan-O-Doe.pdf");
  });
  it("setup answers are only read once the prospect has finished them", () => {
    expect(setupFromPacket({ signing_as: "llc" }, {})).toBeNull();
    expect(setupFromPacket({ signing_as: "llc", llc_name: "XYZ LLC", setup_done_at: "x" }, { owners: [me] })?.llc_name).toBe("XYZ LLC");
  });
});

describe("the in-progress signed copy", () => {
  const onlyProspect = [signers[0]];
  it("prints the prospect's signatures but no Neuron Garage signature and no agreement date", () => {
    const data = finalDataFrom(llc, onlyProspect, prospectSigs, true)!;
    expect(data.countersign).toBeNull();
    expect(data.agreementDate).toBe("");
    const stamps = FA_FINAL_LAYOUTS[SHA](data, measure);
    for (const page of [43, 44]) {
      expect(stamps.some((s) => s.page === page && s.text === "/s/ Susan Doe")).toBe(true);
      expect(stamps.some((s) => s.page === page && s.text === NOT_SIGNED_YET)).toBe(true);
    }
    expect(stamps.some((s) => s.text.includes("Sam Reed"))).toBe(false);
    expect(stamps.some((s) => s.text === "Member")).toBe(false);
    expect(stamps.some((s) => s.page === 34 && s.text === "XYZ LLC")).toBe(true);
    expect(stamps.some((s) => s.page === 34 && s.text === llc.records_address)).toBe(true);
    expect(stamps.some((s) => s.page === 39 && /December/.test(s.text))).toBe(false);
  });
  it("is marked not final on the record, with who is still to sign", () => {
    const lines = signatureRecord({
      versionLabel: "2026", documentSha256: "ab".repeat(32), pageCount: 49, geographicArea: "South Austin", agreementSentAt: null,
      agreementDate: "", signers: onlyProspect, signatures: prospectSigs,
      inProgress: { madeAt: "2026-12-14T19:00:00Z", waitingOn: ["Neuron Garage Franchise Support, LLC (countersignature, signs last)"] },
    }).map((l) => l.text);
    expect(lines[0]).toBe("Electronic Signature Record - NOT FINAL");
    expect(lines.some((t) => t.startsWith("Still waiting for: Neuron Garage Franchise Support, LLC"))).toBe(true);
    expect(lines.some((t) => t.startsWith("Date of the Agreement: Not set yet"))).toBe(true);
  });
  it("the final record and file name never carry the not-final mark", () => {
    const lines = signatureRecord({
      versionLabel: "2026", documentSha256: "ab".repeat(32), pageCount: 49, geographicArea: "South Austin", agreementSentAt: null,
      agreementDate: "December 15, 2026", signers, signatures: [...prospectSigs, ...counterSigs],
    }).map((l) => l.text);
    expect(lines.some((t) => /not final/i.test(t))).toBe(false);
    expect(signedFileName("Susan Doe")).not.toMatch(/NOT-FINAL/);
    expect(progressFileName("Susan Doe")).toBe("Neuron-Garage-Franchise-Agreement-NOT-FINAL-Susan-Doe.pdf");
    expect(notFinalNote("December 14, 2026")).toMatch(/^NOT FINAL\./);
  });
});
