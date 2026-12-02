import { describe, expect, it } from "vitest";
import { goalHealth } from "../src/features/goals/health";
import { summarize } from "../src/features/people/summary";

const base = { status: "on_track", startDate: "2026-01-01", dueDate: "2026-03-01", completedAt: null, estimateDays: 30, lateReason: null };

describe("goalHealth", () => {
  it("is fine when within the estimate", () => {
    expect(goalHealth(base, new Date("2026-01-20")).state).toBe("ok");
  });
  it("asks for a reason once past the due date", () => {
    expect(goalHealth(base, new Date("2026-03-10")).state).toBe("needs_reason");
  });
  it("accepts lateness that has a reason, then escalates on a big overrun", () => {
    const g = { ...base, lateReason: "Payment API down" };
    expect(goalHealth(g, new Date("2026-03-10")).state).toBe("at_risk"); // ~1.6x..2x
    expect(goalHealth(g, new Date("2026-06-20")).state).toBe("needs_conversation"); // > 4x
  });
  it("treats a done goal finished late without a reason as needing one", () => {
    const g = { ...base, status: "done", completedAt: "2026-03-05" };
    expect(goalHealth(g).state).toBe("needs_reason");
    expect(goalHealth({ ...g, lateReason: "Scope grew" }).state).toBe("done_late_explained");
    expect(goalHealth({ ...g, completedAt: "2026-02-20" }).state).toBe("done_on_time");
  });
});

describe("summarize", () => {
  it("builds translatable lines from goals and check-ins", () => {
    const lines = summarize({
      goals: [
        { title: "Ship UI", status: "done", progress: 100, priority: "high", crossTeam: true, crossTeamNote: "Used by Sales", isStretch: true, lateReason: null },
        { title: "Cut latency", status: "blocked", progress: 30, priority: "medium", crossTeam: false, crossTeamNote: null, isStretch: false, lateReason: "Waiting on infra" },
      ],
      checkIns: [
        { heldOn: "2026-03-01", mood: 4, blockers: null, highlights: null },
        { heldOn: "2026-05-01", mood: 4, blockers: "Staging down", highlights: null },
        { heldOn: "2026-08-01", mood: 2, blockers: "Staging down", highlights: null },
        { heldOn: "2026-10-01", mood: 2, blockers: null, highlights: null },
      ],
      competencyScores: [{ code: "COM", score: 2 }, { code: "OWN", score: 4 }],
    });
    const keys = lines.map((l) => l.key);
    expect(keys).toEqual(["focus", "delivery", "blocked", "crossTeam", "stretch", "mood_down", "recurringBlockers", "growthArea"]);
    expect(lines.find((l) => l.key === "growthArea")?.values?.code).toBe("COM");
  });
});
