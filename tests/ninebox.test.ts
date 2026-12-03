import { describe, expect, it } from "vitest";
import { boxFor, growthSignals, performanceBand } from "../src/features/dashboard/ninebox";

const g = (status: string, isStretch = false, crossTeam = false) => ({ status, isStretch, crossTeam });

describe("9-box", () => {
  it("uses the rating scale's cut-offs for performance", () => {
    expect([2.49, 2.5, 3.49, 3.5].map(performanceBand)).toEqual([0, 1, 1, 2]);
  });

  it("counts a finished stretch goal fully and an unfinished one as half", () => {
    expect(growthSignals({ goals: [g("done", true)] }).stretch).toBe(1);
    expect(growthSignals({ goals: [g("on_track", true)] }).stretch).toBe(0.5);
    expect(growthSignals({ goals: [g("missed", true)] }).stretch).toBe(0);
  });

  it("scores delivery by the share of goals actually done", () => {
    expect(growthSignals({ goals: [g("done"), g("done"), g("done"), g("at_risk")] }).delivery).toBe(1);
    expect(growthSignals({ goals: [g("done"), g("blocked")] }).delivery).toBe(0.5);
    expect(growthSignals({ goals: [g("done"), g("missed"), g("missed")] }).delivery).toBe(0);
  });

  it("places a strong performer who stretches and works across teams as a star", () => {
    const s = growthSignals({ goals: [g("done", true), g("done", false, true), g("done"), g("done")] });
    expect(s.points).toBe(3);
    expect(boxFor(4.24, s.points)).toBe("star");
  });

  it("does not reward a high rating that the goals don't back up with growth", () => {
    // rated 4.28 but only 1 of 3 goals done, no stretch or cross-team work
    const s = growthSignals({ goals: [g("done"), g("missed"), g("blocked")] });
    expect(boxFor(4.28, s.points)).toBe("expert");
  });

  it("flags low performance with no growth signals for a conversation", () => {
    expect(boxFor(2.41, growthSignals({ goals: [g("missed"), g("blocked"), g("at_risk")] }).points)).toBe("review");
  });
});
