import { describe, expect, it } from "vitest";
import type { FaSetup } from "../../supabase/functions/_shared/faSigning";
import { addressNote, changeMyAddress, recordsAddressNote } from "./faAddressCopy";

const me = "Susan Doe";
const row = (name: string, address: string) => ({ name, address, title: "" });
const setup = (over: Partial<FaSetup> = {}): FaSetup => ({
  signing_as: "llc", llc_name: "XYZ LLC", llc_state: "TX", title: "Sole Member", partnered: false, spouse_name: "", spouse_email: "",
  owners: [{ ...row(me, "1 Old St"), percent: 100, email: "" }], officers: [row(me, "1 Old St")], records_address: "1 Old St", principals: [row(me, "1 Old St")],
  ...over,
});

describe("copying the prospect's address to the other spots", () => {
  it("spots that still hold the old copy follow the new address", () => {
    const out = changeMyAddress(setup(), me, "9 New Rd");
    expect(out.owners[0].address).toBe("9 New Rd");
    expect(out.officers[0].address).toBe("9 New Rd");
    expect(out.principals[0].address).toBe("9 New Rd");
    expect(out.records_address).toBe("9 New Rd");
  });
  it("fills empty spots when the prospect starts with no address on file", () => {
    const empty = setup({ owners: [{ ...row(me, ""), percent: 100, email: "" }], officers: [row(me, "")], records_address: "", principals: [row(me, "")] });
    const out = changeMyAddress(empty, me, "9 New Rd");
    expect([out.officers[0].address, out.principals[0].address, out.records_address]).toEqual(["9 New Rd", "9 New Rd", "9 New Rd"]);
  });
  it("never overwrites an address the prospect typed differently", () => {
    const out = changeMyAddress(setup({ records_address: "500 Office Blvd", officers: [row(me, "2 Other Ave")] }), me, "9 New Rd");
    expect(out.records_address).toBe("500 Office Blvd");
    expect(out.officers[0].address).toBe("2 Other Ave");
  });
  it("never puts the prospect's address on another person's row", () => {
    const base = setup({
      owners: [{ ...row(me, "1 Old St"), percent: 50, email: "" }, { ...row("Bob Roe", "1 Old St"), percent: 50, email: "bob@example.com" }],
      officers: [row("Bob Roe", "1 Old St"), row("", "")],
    });
    const out = changeMyAddress(base, me, "9 New Rd");
    expect(out.owners[1].address).toBe("1 Old St");
    expect(out.officers.map((o) => o.address)).toEqual(["1 Old St", ""]);
  });
});

describe("address notes", () => {
  it("says the address was copied only while it still matches", () => {
    const s = setup();
    expect(addressNote(s, me, s.officers[0], false)).toContain("Copied from your address above");
    expect(recordsAddressNote(s)).toContain("Copied from your address above");
    const edited = setup({ records_address: "500 Office Blvd", officers: [row(me, "2 Other Ave")] });
    expect(addressNote(edited, me, edited.officers[0], false)).not.toContain("Copied");
    expect(recordsAddressNote(edited)).not.toContain("Copied");
  });
  it("asks for the other person's home address on their row", () => {
    const s = setup();
    expect(addressNote(s, me, row("Bob Roe", ""), false)).toBe("Use this person's home address, not a business address.");
  });
});
