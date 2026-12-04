// Demo access for the prototype (fictional company). Only used when NEXT_PUBLIC_DEMO_MODE=true.
export const DEMO_PASSWORD = "Demo@2026";
export const DEMO_ACCOUNT = { email: "hr@example.com", password: DEMO_PASSWORD } as const;

/**
 * People from the demo story that a reviewer can switch to. Fixed list: the switcher
 * can never be used to sign in as an arbitrary account.
 */
export const PERSONAS = [
  { code: "E002", name: "Nattaya Srisuk", email: "hr@example.com", role: "hr" },
  { code: "E010", name: "Krit Wongsakul", email: "krit@lotusridge.test", role: "manager" },
  { code: "E030", name: "Anan Rattanakul", email: "anan@lotusridge.test", role: "manager" },
  { code: "E040", name: "Siriporn Thongdee", email: "siriporn@lotusridge.test", role: "manager" },
  { code: "E020", name: "Ploy Chaiyaporn", email: "ploy@lotusridge.test", role: "manager" },
  { code: "E011", name: "Thanakorn Jaidee", email: "thanakorn@lotusridge.test", role: "employee" },
  { code: "E021", name: "Pimchanok Saelim", email: "pimchanok@lotusridge.test", role: "employee" },
  { code: "E018", name: "Nuttapong Inthara", email: "nuttapong@lotusridge.test", role: "employee" },
  { code: "E053", name: "Lalita Chantra", email: "lalita@lotusridge.test", role: "employee" },
] as const;

export type Persona = (typeof PERSONAS)[number];
