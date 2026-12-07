import { describe, expect, it } from "vitest";
import { signingProgress } from "./signingFlow";

describe("guided agreement signing", () => {
  it("shows only the first required item that is not signed", () => {
    const result = signingProgress(
      ["signature_page", "exhibit_a", "exhibit_b"],
      [{ component: "signature_page" }],
    );
    expect(result).toEqual({ completed: 1, total: 3, current: 2, next: "exhibit_a" });
  });

  it("does not count items signed by somebody else", () => {
    const result = signingProgress(
      ["signature_page", "exhibit_a"],
      [{ component: "exhibit_b" }],
    );
    expect(result).toEqual({ completed: 0, total: 2, current: 1, next: "signature_page" });
  });

  it("finishes only when every required item is signed", () => {
    const result = signingProgress(
      ["signature_page", "exhibit_a"],
      [{ component: "exhibit_a" }, { component: "signature_page" }],
    );
    expect(result).toEqual({ completed: 2, total: 2, current: null, next: null });
  });
});
