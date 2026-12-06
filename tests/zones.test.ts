import { describe, expect, it } from "vitest";
import { bandsOf, boxFor, delivery } from "../src/features/dashboard/zones";

const g = (status: string, isStretch = false, crossTeam = false) => ({ status, isStretch, crossTeam });

describe("9-box: performance vs potential", () => {
  it("places by the rating bands across and the manager's potential up", () => {
    expect(boxFor(4.29, 3)).toBe("star");
    expect(boxFor(4.29, 2)).toBe("highPerformer");
    expect(boxFor(4.29, 1)).toBe("expert");
    expect(boxFor(3.0, 3)).toBe("rising");
    expect(boxFor(3.0, 2)).toBe("core");
    expect(boxFor(2.0, 3)).toBe("untapped");
    expect(boxFor(2.0, 1)).toBe("under");
  });

  it("uses the rating scale's cut-offs exactly", () => {
    expect(boxFor(3.5, 2)).toBe("highPerformer");
    expect(boxFor(3.49, 2)).toBe("core");
    expect(boxFor(2.5, 1)).toBe("steady");
    expect(boxFor(2.49, 1)).toBe("under");
  });

  it("knows where each box sits", () => {
    expect(bandsOf("untapped")).toEqual({ perf: 0, potential: 2 });
  });

  it("reads delivery, stretch and cross-team work from the goals", () => {
    const d = delivery([g("done", true), g("on_track", false, true), g("missed")]);
    expect(d).toMatchObject({ done: 1, total: 3, stretch: "done", crossTeam: true });
    expect(d.share).toBeCloseTo(1 / 3);
  });
});
