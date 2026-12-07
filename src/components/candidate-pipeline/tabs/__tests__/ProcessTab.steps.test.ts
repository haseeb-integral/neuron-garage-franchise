import { describe, expect, it } from "vitest";
import { QUALIFICATION_STEPS, homeworkItemDone } from "../ProcessTab";
import { PROCESS_STEP_TITLES } from "@/lib/candidateProcessSteps";

describe("Qualification Process step 2 consolidation", () => {
  it("uses the same five step names in the process and calendar", () => {
    expect(QUALIFICATION_STEPS.map(({ num, title }) => ({ num, title }))).toEqual(PROCESS_STEP_TITLES);
    expect(PROCESS_STEP_TITLES).toHaveLength(5);
    expect(PROCESS_STEP_TITLES[1]?.title).toBe("Business Overview Call and FDD Review");
  });

  it("puts the required actions, homework, and result fields in step 2", () => {
    const step = QUALIFICATION_STEPS.find(({ num }) => num === 2);
    expect(step?.postCall.map(({ key }) => key)).toEqual([
      "sent_fdd",
      "mvs_site_run",
      "sent_bg_auth",
    ]);
    expect(step?.postCall.some(({ key }) => key === "sent_rfc_part2")).toBe(false);
    expect(step?.postCall.find(({ key }) => key === "mvs_site_run")?.label).toContain("INTERNAL ONLY");
    expect(step?.postCall.find(({ key }) => key === "sent_bg_auth")?.label).toBe("Run Background Check and Run Credit Check");
    expect(step?.homework.map(({ key }) => key)).toEqual([
      "rfc_part2",
      "signed_item23",
      "personality_profile",
    ]);
    expect(step?.homework[0]?.label).toBe("Complete and return Background Check and Credit Check Authorization Form");
    expect(step?.fields?.map(({ key }) => key)).toEqual(["website_questions", "since_last_call", "credit_score", "background_result"]);
    expect(step?.fields?.[0]?.label).toBe("What questions came up as you explored neurongarage.com and neurongaragefranchise.com?");
    expect(step?.fields?.[1]?.label).toBe("What’s been on your mind since we talked? What are you excited about, and what are you unsure about?");
    expect(step?.goal).toBe(
      "Provide a deeper understanding of the business and camp. Review the FDD, and key Franchise Agreement terms.",
    );
    expect(step?.fields?.find(({ key }) => key === "background_result")?.hint).toBe(
      "Background results should be reviewed for recency, decency, frequency, and whether the candidate learned from the event.",
    );
    expect(step?.fields?.find(({ key }) => key === "credit_score")?.hint).toBe(
      "Credit shows the ability to run a personal business; the national average is 683 and the target is 720+. Exceptions may include divorce or catastrophic health events.",
    );
  });

  it("updates the first homework deadline without changing its saved key", () => {
    const step = QUALIFICATION_STEPS.find(({ num }) => num === 1);
    expect(step?.homework.find(({ key }) => key === "rfc_part1")?.label).toBe("Complete Request for Consideration form due 1 day before next call.");
  });

  it("removes the old actions and homework", () => {
    const step = QUALIFICATION_STEPS.find(({ num }) => num === 2);
    const keys = [
      ...(step?.postCall.map(({ key }) => key) ?? []),
      ...(step?.homework.map(({ key }) => key) ?? []),
    ];
    expect(keys).not.toContain("sent_mindset");
    expect(keys).not.toContain("mvs_site_share");
    expect(keys).not.toContain("read_mindset");
    expect(keys).not.toContain("provide_bg_auth");
  });

  it("removes the local marketing plan from step 3 homework", () => {
    const step = QUALIFICATION_STEPS.find(({ num }) => num === 3);
    expect(step?.homework.map(({ key }) => key)).toEqual(["facility_form", "references"]);
    expect(step?.homework.map(({ key }) => key)).not.toContain("marketing_plan");
  });
});
describe("Homework status comes from the portal, not a staff tick", () => {
  const base = { linked: true, hasForm: true, formSubmitted: false, staffTick: false, portalTick: false };
  it("keeps a portal form incomplete until the prospect submits it, even if staff ticked it", () => {
    expect(homeworkItemDone({ ...base, staffTick: true })).toBe(false);
    expect(homeworkItemDone({ ...base, formSubmitted: true })).toBe(true);
  });
  it("counts a prospect's own portal tick for items with no form", () => {
    expect(homeworkItemDone({ ...base, hasForm: false, portalTick: true })).toBe(true);
    expect(homeworkItemDone({ ...base, hasForm: false })).toBe(false);
  });
  it("falls back to the staff tick when the prospect has no portal login", () => {
    expect(homeworkItemDone({ ...base, linked: false, staffTick: true })).toBe(true);
  });
});
