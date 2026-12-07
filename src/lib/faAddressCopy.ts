import type { FaPerson, FaSetup } from "../../supabase/functions/_shared/faSigning";

const sameName = (a: string, b: string) => !!a.trim() && a.trim().toLowerCase() === b.trim().toLowerCase();

/** True when this spot still holds the prospect's own address (so it keeps following it). */
export function followsMyAddress(setup: FaSetup, address: string): boolean {
  const mine = setup.owners[0]?.address ?? "";
  return !!mine.trim() && address === mine;
}

/**
 * The prospect changed their own address (first owner row). Spots that still hold
 * the old copy follow it: the prospect's own rows and the LLC records address.
 * Anything typed differently, and every other person's row, is left alone.
 */
export function changeMyAddress(setup: FaSetup, me: string, next: string): FaSetup {
  const old = setup.owners[0]?.address ?? "";
  const follow = <P extends FaPerson>(r: P): P => (sameName(r.name, me) && r.address === old ? { ...r, address: next } : r);
  return {
    ...setup,
    owners: setup.owners.map((o, i) => (i === 0 ? { ...o, address: next } : o)),
    officers: setup.officers.map(follow),
    principals: setup.principals.map(follow),
    records_address: setup.records_address === old ? next : setup.records_address,
  };
}

/** The small note under an address box in a person's row. */
export function addressNote(setup: FaSetup, me: string, row: FaPerson, isMyOwnerRow: boolean): string {
  if (isMyOwnerRow) return "Use your home address, not a business address. We copy it to the other spots below for you.";
  if (sameName(row.name, me)) {
    return followsMyAddress(setup, row.address) ? "Copied from your address above. Edit it if it is different." : "Use your home address, not a business address.";
  }
  return "Use this person's home address, not a business address.";
}

/** The note under the LLC records address. */
export function recordsAddressNote(setup: FaSetup): string {
  const base = "This is where the LLC keeps its papers. If the LLC has no office, this is often your home address.";
  return followsMyAddress(setup, setup.records_address) ? `Copied from your address above. Edit it if it is different. ${base}` : base;
}
