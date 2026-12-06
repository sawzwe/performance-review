/** The five leadership questions a report answers about their manager (fixed, by code). */
export const UPWARD_ITEMS = ["goals", "support", "feedback", "fair", "open"] as const;
export type UpwardItem = (typeof UPWARD_ITEMS)[number];

/** Averages are only shown once this many reports have answered, so no one can be singled out. */
export const UPWARD_MIN_ANSWERS = 3;
