import { describe, expect, it, vi } from "vitest";
import { STAGES } from "@/data/pipelineData";
import { ComplianceSection } from "./ComplianceSection";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/lib/featureFlags", () => ({ isEnabled: () => true }));

describe("compliance access before signing", () => {
  it.each(STAGES)("allows access in $id without moving the prospect", ({ id }) => {
    expect(ComplianceSection({ candidateDbId: "saved-prospect", stage: id })).not.toBeNull();
  });
});