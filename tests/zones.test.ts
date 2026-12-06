import { describe, expect, it } from "vitest";
import { boxFor, delivery } from "../src/features/dashboard/zones";

const g = (status: string, isStretch = false, crossTeam = false) => ({ status, isStretch, crossTeam });

describe("9-box: performance vs goals done", () => {
  it("a star needs both a Great score and two thirds of goals done", () => {
    expect(boxFor(4.24, 1)).toBe("star");
    expect(boxFor(4.24, 0.5)).toBe("strong");
  });

  it("flags a high rating with little delivered for a check (the lenient-manager case)", () => {
    expect(boxFor(4.28, 0.2)).toBe("checkHigh");
  });

  it("flags a low rating despite delivery for a check (the harsh-manager case)", () => {
    expect(boxFor(2.3, 0.8)).toBe("checkLow");
  });

  it("uses the rating scale's cut-offs exactly", () => {
    expect(boxFor(3.5, 0.7)).toBe("star");
    expect(boxFor(3.49, 0.7)).toBe("delivering");
    expect(boxFor(2.5, 0)).toBe("behind");
    expect(boxFor(2.49, 0)).toBe("under");
  });

  it("does not contradict a rating when there are no goals", () => {
    expect(boxFor(4.6, null)).toBe("strong");
  });

  it("reads delivery, stretch and cross-team work from the goals", () => {
    const d = delivery([g("done", true), g("on_track", false, true), g("missed")]);
    expect(d).toMatchObject({ done: 1, total: 3, stretch: "done", crossTeam: true });
    expect(d.share).toBeCloseTo(1 / 3);
  });
});
