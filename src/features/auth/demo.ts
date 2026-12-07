// Demo access for the prototype (fictional company). Only used when NEXT_PUBLIC_DEMO_MODE=true.
export const DEMO_PASSWORD = "Demo@2026";
export const DEMO_ACCOUNT = { email: "hr@example.com", password: DEMO_PASSWORD } as const;

/**
 * People from the demo story that a reviewer can switch to: one HR, one manager and two
 * people on his team (one has done their self review, one hasn't, so reminders can be
 * tried end to end). Fixed list: the switcher can never sign in as an arbitrary account.
 */
export const PERSONAS = [
  { code: "E002", name: "Hannah Reed", email: "hr@example.com", role: "hr" },
  { code: "E010", name: "Daniel Moore", email: "daniel@ridgeco.test", role: "manager" },
  { code: "E011", name: "Tom Baker", email: "tom@ridgeco.test", role: "employee" },
  { code: "E015", name: "Ben Carter", email: "ben@ridgeco.test", role: "employee" },
] as const;

export type Persona = (typeof PERSONAS)[number];
