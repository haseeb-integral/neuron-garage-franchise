import { describe, expect, it } from "vitest";
import { agreementWaitGate, waitOverrideRecord } from "../../supabase/functions/_shared/faSigning";

// Sam's rule (Dec 6 2026): the admin compliance override also skips the 7-day agreement wait.
describe("7-day agreement wait with the compliance override", () => {
  const earliest = "2026-12-14";

  it("blocks signing before day 8 when the override is off", () => {
    expect(agreementWaitGate(earliest, "2026-12-07", false)).toEqual({ ok: false, earliest, overridden: false });
  });

  it("allows signing before day 8 when the override is on, and marks it as overridden", () => {
    expect(agreementWaitGate(earliest, "2026-12-07", true)).toEqual({ ok: true, earliest, overridden: true });
  });

  it("does not mark the override as used once the 7 days are over", () => {
    expect(agreementWaitGate(earliest, "2026-12-14", true)).toEqual({ ok: true, earliest, overridden: false });
    expect(agreementWaitGate(earliest, "2026-12-14", false).ok).toBe(true);
  });

  it("never lets the override stand in for a finished agreement that was not sent", () => {
    expect(agreementWaitGate("", "2026-12-07", true).ok).toBe(false);
    expect(agreementWaitGate(null, "2026-12-07", true).ok).toBe(false);
  });

  it("saves who, when and why only when the override is on", () => {
    const row = { compliance_override: true, override_reason: "Test Signing", override_by: "sam.reed@neurongarage.com", override_at: "2026-12-07T05:03:34Z" };
    expect(waitOverrideRecord(row, earliest)).toEqual({
      reason: "Test Signing", set_by: "sam.reed@neurongarage.com", set_at: "2026-12-07T05:03:34Z", earliest_signing_date: earliest,
    });
    expect(waitOverrideRecord({ ...row, compliance_override: false }, earliest)).toBeNull();
    expect(waitOverrideRecord(null, earliest)).toBeNull();
  });
});
