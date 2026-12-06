/**
 * Series colours for reviewee (self), manager and peers, checked for colour-blind
 * separation with the dataviz validator (worst adjacent pair ΔE 9.4, all >= 3:1 on white).
 * The team/department average is neutral and dashed: context, not a person.
 */
export const SERIES_COLORS = { self: "#3b6fd8", manager: "#e8681f", peer: "#12876f", team: "var(--color-ink-3)" } as const;
