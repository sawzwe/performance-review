import { describe, expect, it } from "vitest";
import { delivery, zoneFor } from "../src/features/dashboard/zones";

const g = (status: string, isStretch = false, crossTeam = false) => ({ status, isStretch, crossTeam });

describe("rating vs delivery zones", () => {
  it("calls someone an overachiever only when the goals back the rating", () => {
    expect(zoneFor(4.24, 1).zone).toBe("over");
    expect(zoneFor(4.24, 0.67).zone).toBe("well");
  });

  it("flags a high rating with little delivered for a check (the lenient-manager case)", () => {
    expect(zoneFor(4.28, 1 / 3)).toEqual({ zone: "check", check: "high" });
  });

  it("flags a low rating despite delivery for a check (the harsh-manager case)", () => {
    expect(zoneFor(2.3, 0.8)).toEqual({ zone: "check", check: "low" });
  });

  it("treats a low score, or a middling score with under half the goals done, as underachieving", () => {
    expect(zoneFor(2.41, 0).zone).toBe("under");
    expect(zoneFor(3.1, 0.4).zone).toBe("under");
    expect(zoneFor(3.1, 0.5).zone).toBe("well");
  });

  it("uses the rating scale's cut-offs exactly", () => {
    expect(zoneFor(3.5, 0.75).zone).toBe("over");
    expect(zoneFor(3.49, 0.75).zone).toBe("well");
    expect(zoneFor(2.5, 0).zone).toBe("under");
  });

  it("does not contradict a rating when there are no goals", () => {
    expect(zoneFor(4.6, null).zone).toBe("well");
  });

  it("reads delivery, stretch and cross-team work from the goals", () => {
    const d = delivery([g("done", true), g("on_track", false, true), g("missed")]);
    expect(d).toMatchObject({ done: 1, total: 3, stretch: "done", crossTeam: true });
    expect(d.share).toBeCloseTo(1 / 3);
  });
});
