/**
 * Generates supabase/migrations/0002_demo_data.sql: a fictional company ("Lotus Ridge Co., Ltd.") with
 * realistic, deliberately messy performance data.
 *
 * Deterministic (seeded random), so every run produces the same demo.
 *   npx tsx scripts/generate-seed.ts
 *
 * Messy cases baked in:
 *  - Harsh manager (Engineering) and lenient manager (Sales, rates nearly everyone 5)
 *  - Late manager (Customer Success) past the review deadline, one HR extension
 *  - Manager who resigned mid-review (Marketing): their team has no active reviewer
 *  - Mid-cycle transfer (Engineering -> Product) reviewed by both managers
 *  - New joiner (< 90 days) reviewed but not ranked
 *  - Employee who resigned before period end: excluded
 *  - Goals finished late with a reason, blocked goals, stretch goals, cross-team work
 *  - Self-reviews: submitted, draft, and never started
 */
import { writeFileSync } from "node:fs";
import { join } from "node:path";

// ---------- deterministic random ----------
let seed = 20261202;
function rand() {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
function normal(mean = 0, sd = 1) {
  const u = Math.max(rand(), 1e-9);
  const v = rand();
  return mean + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}
function pick<T>(arr: T[]): T {
  return arr[Math.floor(rand() * arr.length)];
}
function uuid() {
  const h = () => Math.floor(rand() * 16).toString(16);
  const s = Array.from({ length: 32 }, h).join("");
  return `${s.slice(0, 8)}-${s.slice(8, 12)}-4${s.slice(13, 16)}-a${s.slice(17, 20)}-${s.slice(20, 32)}`;
}
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const q = (v: unknown): string => {
  if (v === null || v === undefined) return "null";
  if (typeof v === "number") return String(v);
  if (typeof v === "boolean") return v ? "true" : "false";
  return `'${String(v).replace(/'/g, "''")}'`;
};

// ---------- organisation ----------
type Dept = { key: string; name: string; id: string };
const depts: Dept[] = [
  { key: "exec", name: "Executive" },
  { key: "people", name: "People" },
  { key: "eng", name: "Engineering" },
  { key: "product", name: "Product & Design" },
  { key: "sales", name: "Sales" },
  { key: "cs", name: "Customer Success" },
  { key: "mkt", name: "Marketing" },
].map((d) => ({ ...d, id: uuid() }));

type Emp = {
  code: string;
  name: string;
  title: string;
  dept: string;
  manager?: string; // code
  hire: string;
  end?: string;
  role: "hr" | "manager" | "employee";
  perf: number; // latent "true" performance, used only to generate believable ratings
  emailOverride?: string; // the single demo login uses a reserved example.com address
  id: string;
  userId: string;
  email: string;
};
const raw: (Omit<Emp, "id" | "userId" | "email">)[] = [
  { code: "E001", name: "Somchai Prasert", title: "Chief Executive Officer", dept: "exec", hire: "2018-03-01", role: "manager", perf: 4.0 },
  { code: "E002", name: "Nattaya Srisuk", title: "Head of People", dept: "people", manager: "E001", hire: "2019-06-03", role: "hr", perf: 3.9, emailOverride: "hr@example.com" },
  { code: "E003", name: "Kanya Thepsiri", title: "HR Officer", dept: "people", manager: "E002", hire: "2022-01-10", role: "employee", perf: 3.4 },

  { code: "E010", name: "Krit Wongsakul", title: "Engineering Manager", dept: "eng", manager: "E001", hire: "2019-02-11", role: "manager", perf: 3.8 },
  { code: "E011", name: "Thanakorn Jaidee", title: "Senior Frontend Engineer", dept: "eng", manager: "E010", hire: "2021-04-19", role: "employee", perf: 4.5 },
  { code: "E012", name: "Supansa Kittisak", title: "Senior Backend Engineer", dept: "eng", manager: "E010", hire: "2020-09-01", role: "employee", perf: 4.6 },
  { code: "E013", name: "Pongsakorn Mahamad", title: "Backend Engineer", dept: "eng", manager: "E010", hire: "2022-07-04", role: "employee", perf: 3.4 },
  { code: "E014", name: "Waritsara Boonyarat", title: "QA Engineer", dept: "eng", manager: "E010", hire: "2023-02-13", role: "employee", perf: 3.7 },
  { code: "E015", name: "Chanin Siriwat", title: "Frontend Engineer", dept: "eng", manager: "E010", hire: "2023-08-21", role: "employee", perf: 3.2 },
  { code: "E016", name: "Arthit Phromma", title: "DevOps Engineer", dept: "eng", manager: "E010", hire: "2021-11-08", role: "employee", perf: 3.6 },
  { code: "E017", name: "Ratchanee Suksawat", title: "Mobile Engineer", dept: "eng", manager: "E010", hire: "2023-05-02", role: "employee", perf: 2.3 },
  { code: "E018", name: "Nuttapong Inthara", title: "Junior Backend Engineer", dept: "eng", manager: "E010", hire: "2026-10-20", role: "employee", perf: 3.3 },

  { code: "E020", name: "Ploy Chaiyaporn", title: "Head of Product", dept: "product", manager: "E001", hire: "2020-01-06", role: "manager", perf: 3.9 },
  { code: "E021", name: "Pimchanok Saelim", title: "Product Designer", dept: "product", manager: "E020", hire: "2022-03-14", role: "employee", perf: 3.9 },
  { code: "E022", name: "Jirayu Tangsiri", title: "Product Manager", dept: "product", manager: "E020", hire: "2021-06-21", role: "employee", perf: 4.1 },
  { code: "E023", name: "Sasithorn Noppakun", title: "UX Researcher", dept: "product", manager: "E020", hire: "2023-01-09", role: "employee", perf: 3.3 },
  { code: "E024", name: "Teerapat Khamdee", title: "Product Analyst", dept: "product", manager: "E020", hire: "2024-04-01", role: "employee", perf: 2.9 },

  { code: "E030", name: "Anan Rattanakul", title: "Sales Manager", dept: "sales", manager: "E001", hire: "2019-09-16", role: "manager", perf: 3.5 },
  { code: "E031", name: "Wanida Somboon", title: "Account Executive", dept: "sales", manager: "E030", hire: "2022-05-23", role: "employee", perf: 2.6 },
  { code: "E032", name: "Korn Chaisiri", title: "Senior Account Executive", dept: "sales", manager: "E030", hire: "2020-11-02", role: "employee", perf: 4.3 },
  { code: "E033", name: "Benjamas Pongpan", title: "Sales Development Rep", dept: "sales", manager: "E030", hire: "2024-01-15", role: "employee", perf: 3.2 },
  { code: "E034", name: "Kittipat Wattana", title: "Sales Development Rep", dept: "sales", manager: "E030", hire: "2024-06-03", role: "employee", perf: 3.0 },
  { code: "E035", name: "Orawan Sangthong", title: "Account Executive", dept: "sales", manager: "E030", hire: "2023-03-20", role: "employee", perf: 3.5 },
  { code: "E036", name: "Phakphum Rojana", title: "Sales Operations Analyst", dept: "sales", manager: "E030", hire: "2022-10-10", role: "employee", perf: 3.4 },

  { code: "E040", name: "Siriporn Thongdee", title: "Customer Success Manager", dept: "cs", manager: "E001", hire: "2020-05-18", role: "manager", perf: 3.4 },
  { code: "E041", name: "Chalermchai Nimit", title: "Customer Success Specialist", dept: "cs", manager: "E040", hire: "2022-02-07", role: "employee", perf: 3.1 },
  { code: "E042", name: "Duangjai Kaewmanee", title: "Customer Success Specialist", dept: "cs", manager: "E040", hire: "2021-08-30", role: "employee", perf: 3.8 },
  { code: "E043", name: "Yossawat Charoen", title: "Implementation Specialist", dept: "cs", manager: "E040", hire: "2023-06-12", role: "employee", perf: 3.5 },
  { code: "E044", name: "Malee Inprasit", title: "Support Lead", dept: "cs", manager: "E040", hire: "2020-12-01", role: "employee", perf: 4.0 },
  { code: "E045", name: "Sakda Panyawong", title: "Customer Success Specialist", dept: "cs", manager: "E040", hire: "2023-09-04", end: "2026-09-30", role: "employee", perf: 3.0 },
  { code: "E046", name: "Rungnapa Wisetsak", title: "Onboarding Specialist", dept: "cs", manager: "E040", hire: "2024-02-19", role: "employee", perf: 3.3 },

  { code: "E050", name: "Thanawat Boonmee", title: "Marketing Manager", dept: "mkt", manager: "E001", hire: "2021-01-11", end: "2026-11-10", role: "manager", perf: 3.4 },
  { code: "E051", name: "Natcha Ruangrit", title: "Content Marketer", dept: "mkt", manager: "E050", hire: "2022-08-08", role: "employee", perf: 3.6 },
  { code: "E052", name: "Apichart Somsri", title: "Performance Marketer", dept: "mkt", manager: "E050", hire: "2023-04-17", role: "employee", perf: 3.2 },
  { code: "E053", name: "Lalita Chantra", title: "Brand Designer", dept: "mkt", manager: "E050", hire: "2024-03-04", role: "employee", perf: 3.7 },
];
const emps: Emp[] = raw.map((e) => ({
  ...e,
  id: uuid(),
  userId: uuid(),
  email: e.emailOverride ?? `${e.name.split(" ")[0].toLowerCase()}@lotusridge.test`,
}));
const E = (code: string) => emps.find((e) => e.code === code)!;

// How each manager tends to rate relative to the truth. This is what the fairness engine must detect.
const bias: Record<string, { shift: number; noise: number }> = {
  E010: { shift: -0.9, noise: 0.45 }, // harsh
  E030: { shift: +1.1, noise: 0.3 }, // lenient, nearly everyone 5
  E020: { shift: +0.1, noise: 0.45 },
  E002: { shift: 0.0, noise: 0.4 },
  E001: { shift: 0.0, noise: 0.4 },
  E040: { shift: +0.2, noise: 0.45 },
};

// ---------- competencies + learning ----------
const competencies = [
  { code: "OWN", name: "Ownership", description: "Takes responsibility for outcomes end to end, follows through without being chased." },
  { code: "COL", name: "Collaboration", description: "Works well across teams, shares context, helps others succeed." },
  { code: "COM", name: "Communication", description: "Clear, timely updates; raises blockers early; asks the right questions up front." },
  { code: "PRB", name: "Problem Solving", description: "Breaks problems down, weighs trade-offs, finds practical solutions." },
  { code: "LRN", name: "Learning & Growth", description: "Picks up new skills and tools, shares what they learn with the team." },
].map((c, i) => ({ ...c, id: uuid(), sort: i + 1 }));
const learning: Record<string, [string, string, number][]> = {
  OWN: [["Driving work end to end", "course", 45], ["Writing a one-page plan", "guide", 20]],
  COL: [["Working across teams", "course", 60], ["Running a good handover", "guide", 15]],
  COM: [["Clear written updates", "course", 40], ["Raising blockers early", "workshop", 90]],
  PRB: [["Structured problem solving", "course", 75], ["Making trade-offs explicit", "guide", 20]],
  LRN: [["AI tools for everyday work", "course", 60], ["Teaching what you learn", "workshop", 60]],
};

// ---------- goals ----------
type GoalTpl = { title: string; metric: string; estimate: number };
const goalTpl: Record<string, GoalTpl[]> = {
  eng: [
    { title: "Ship the new review workflow UI", metric: "Released to all customers", estimate: 30 },
    { title: "Cut API p95 latency", metric: "p95 under 300 ms", estimate: 20 },
    { title: "Raise automated test coverage", metric: "Coverage from 55% to 75%", estimate: 25 },
    { title: "Reduce production incidents", metric: "Fewer than 2 Sev-2 incidents per quarter", estimate: 40 },
    { title: "Migrate background jobs to queues", metric: "All jobs on the new queue", estimate: 15 },
  ],
  product: [
    { title: "Launch payroll onboarding redesign", metric: "Setup time down 30%", estimate: 35 },
    { title: "Run 20 customer interviews", metric: "20 interviews with written synthesis", estimate: 25 },
    { title: "Define the 2027 roadmap", metric: "Roadmap approved by leadership", estimate: 20 },
    { title: "Improve activation funnel", metric: "Week-1 activation from 40% to 50%", estimate: 40 },
  ],
  sales: [
    { title: "Hit annual new-revenue quota", metric: "THB 12M new ARR", estimate: 60 },
    { title: "Book qualified meetings", metric: "240 qualified meetings", estimate: 50 },
    { title: "Expand mid-market pipeline", metric: "Pipeline coverage 3x", estimate: 40 },
    { title: "Keep CRM data clean", metric: "95% of deals with next step and close date", estimate: 15 },
  ],
  cs: [
    { title: "Keep gross retention above target", metric: "GRR 92% or higher", estimate: 60 },
    { title: "Cut first-response time", metric: "Median under 2 hours", estimate: 30 },
    { title: "Onboard new customers on time", metric: "90% live within 30 days", estimate: 45 },
    { title: "Publish help-centre articles", metric: "25 new articles", estimate: 20 },
  ],
  mkt: [
    { title: "Grow inbound leads", metric: "+35% marketing-qualified leads", estimate: 50 },
    { title: "Launch the HR Insights blog series", metric: "12 articles published", estimate: 30 },
    { title: "Refresh brand guidelines", metric: "New guidelines adopted by all teams", estimate: 20 },
  ],
  people: [
    { title: "Roll out the annual review process", metric: "100% of managers trained", estimate: 30 },
    { title: "Reduce time-to-hire", metric: "Median under 35 days", estimate: 40 },
    { title: "Launch onboarding buddy program", metric: "Every new joiner has a buddy", estimate: 15 },
  ],
  exec: [
    { title: "Grow ARR", metric: "+40% year on year", estimate: 90 },
    { title: "Build the leadership team", metric: "All department heads in place", estimate: 60 },
  ],
};
const lateReasons = [
  "Payment provider API was down for four days in August; work resumed once it was back.",
  "Scope grew after customer feedback: two extra integrations were added mid-way.",
  "Waited on the data team for the new event schema (dependency).",
  "Covered for a teammate on leave for three weeks, so this slipped.",
];
const blockers = [
  "Waiting on legal sign-off for the new contract template.",
  "Staging environment unstable, deploys failing intermittently.",
  "Unclear ownership between Product and Engineering for this metric.",
  "Need access to the analytics warehouse.",
];
const highlights = [
  "Closed out the sprint goals and helped review two PRs from the team.",
  "Customer call went well; they asked for a follow-up demo.",
  "Paired with a new joiner on the onboarding tasks.",
  "Wrote up the incident review and shared learnings with the team.",
  "Tried a new AI-assisted workflow and cut the weekly report time in half.",
  "Presented progress at the all-hands.",
];
const nextSteps = [
  "Agree the scope for the next milestone by Friday.",
  "Share a written plan before starting the next goal.",
  "Book a session with the design team to align on the flow.",
  "Pick one course from the learning list on communication.",
];

// ---------- cycles ----------
const midYear = { id: uuid(), name: "Mid-Year Review 2026", start: "2026-01-01", end: "2026-06-30", deadline: "2026-07-10", status: "published", published: "2026-07-15 09:00:00+07" };
const annual = { id: uuid(), name: "Annual Review 2026", start: "2026-01-01", end: "2026-12-31", deadline: "2026-11-28", status: "reviewing", published: null as string | null };


// =====================================================================
// Build structured rows, then emit them compactly as a SQL function.
// Codes (E011, goal #2, OWN...) are used instead of UUIDs so the file stays small;
// the SQL resolves them to real ids. Repeated text is stored once in arrays.
// =====================================================================


// Text dictionaries (indexed from 1 in SQL)
const txt: string[] = [];
const T = (s: string | null): number | null => {
  if (s === null) return null;
  let i = txt.indexOf(s);
  if (i === -1) { txt.push(s); i = txt.length - 1; }
  return i + 1;
};

// ---------- participants ----------
type Part = { emp: Emp; reviewer: Emp | null; secondary?: Emp; secondaryMonths?: number; excluded: boolean; rankable: boolean; reason: string | null; note?: string; override?: string };
const parts: Part[] = [];
for (const e of emps) {
  if (!e.manager) continue; // CEO not reviewed
  const mgr = E(e.manager);
  let excluded = false, rankable = true, reason: string | null = null;
  if (e.end && e.end < annual.end) {
    excluded = true; rankable = false; reason = "resigned";
  } else if (e.hire > "2026-10-02") {
    rankable = false; reason = "new_joiner";
  } else if (mgr.end) {
    reason = "reviewer_left";
  }
  const p: Part = { emp: e, reviewer: mgr, excluded, rankable, reason };
  if (e.code === "E021") {
    p.secondary = E("E010");
    p.secondaryMonths = 7;
    p.reason = "transfer";
    p.note = "Moved from Engineering to Product on 1 Aug 2026.";
  }
  if (e.code === "E046") p.note = "Deadline extended: manager on leave 24-27 Nov.";
  if (e.code === "E046") p.override = "2026-12-05";
  parts.push(p);
}

// ---------- goals ----------
type GoalRow = { code: string; idx: number; title: number; metric: number; weight: number; priority: string; start: string; due: string; est: number; completed: string | null; progress: number; status: string; stretch: boolean; cross: boolean; crossNote: number | null; late: number | null };
const goalRows: GoalRow[] = [];
const goalCount = new Map<string, number>();
const presets: Record<number, number[]> = { 2: [60, 40], 3: [40, 35, 25], 4: [30, 30, 20, 20] };
for (const p of parts.filter((x) => !x.excluded)) {
  const e = p.emp;
  const tpls = [...goalTpl[e.dept]].sort(() => rand() - 0.5);
  const n = e.code === "E018" ? 2 : e.dept === "exec" ? 2 : Math.min(tpls.length, rand() < 0.5 ? 3 : 4);
  const weights = presets[n];
  goalCount.set(e.code, n);
  for (let i = 0; i < n; i++) {
    const t = tpls[i];
    const start = e.code === "E018" ? "2026-10-27" : pick(["2026-01-15", "2026-02-01", "2026-03-01", "2026-04-01"]);
    const due = new Date(new Date(start).getTime() + ((t.estimate * 7) / 5) * 1.4 * 86400000);
    const roll = e.perf + normal(0, 0.6);
    let status = "on_track", progress = Math.round(clamp(roll / 5, 0.2, 0.95) * 100), completed: string | null = null, late: string | null = null;
    if (roll > 3.4) {
      status = "done"; progress = 100;
      const lateDays = rand() < 0.3 ? Math.round(rand() * 20 + 5) : 0;
      completed = new Date(due.getTime() + lateDays * 86400000 - (lateDays ? 0 : rand() * 10 * 86400000)).toISOString().slice(0, 10);
      if (lateDays > 0) late = pick(lateReasons);
    } else if (roll < 2.4) {
      status = rand() < 0.5 ? "blocked" : "missed";
      late = status === "blocked" ? pick(blockers) : pick(lateReasons);
      progress = Math.round(rand() * 40 + 15);
    } else if (roll < 2.9) status = "at_risk";
    if (e.code === "E018") { status = "on_track"; progress = 35; completed = null; late = null; }
    let title = t.title, metric = t.metric, cross = false, crossNote: string | null = null;
    if (e.code === "E012" && i === 0) {
      title = "Build an internal data assistant for the Sales team";
      metric = "Sales can pull customer usage stats without asking Engineering";
      cross = true; crossNote = "Used daily by Sales and Customer Success to prepare renewal calls.";
      status = "done"; progress = 100; completed = "2026-09-12"; late = null;
    }
    if (e.code === "E011" && i === 1) {
      cross = true; crossNote = "Ran AI-tooling sessions for Product and Marketing; 9 people now use the workflow.";
    }
    goalRows.push({
      code: e.code, idx: i + 1, title: T(title)!, metric: T(metric)!, weight: weights[i],
      priority: i === 0 ? "high" : i === 1 ? "medium" : pick(["medium", "low"]),
      start, due: due.toISOString().slice(0, 10), est: t.estimate, completed, progress, status,
      stretch: i === 0 && e.perf >= 4.3, cross, crossNote: T(crossNote), late: T(late),
    });
  }
}

// ---------- check-ins ----------
type CheckRow = { code: string; author: string; date: string; mood: number; hi: number; bl: number | null; ns: number };
const checkRows: CheckRow[] = [];
for (const p of parts.filter((x) => !x.excluded)) {
  const e = p.emp;
  const author = p.reviewer ?? E(e.manager!);
  const dates = e.code === "E018" ? ["2026-11-14"] : ["2026-03-20", "2026-05-22", "2026-08-21", "2026-10-23"];
  for (const d of dates) {
    const writer = e.code === "E021" && d < "2026-08-01" ? E("E010") : author;
    const mood = clamp(Math.round(3 + (e.perf - 3.3) * 0.8 + normal(0, 0.7)), 1, 5);
    const hasBlocker = e.perf < 3 ? rand() < 0.6 : rand() < 0.2;
    checkRows.push({ code: e.code, author: writer.code, date: d, mood, hi: T(pick(highlights))!, bl: hasBlocker ? T(pick(blockers)) : null, ns: T(pick(nextSteps))! });
  }
}

// ---------- reviews ----------
const goalComments: Record<number, string[]> = {
  1: ["Did not deliver; we discussed blockers but follow-through was missing."],
  2: ["Partly delivered, with gaps in quality and timing.", "Fell short of the target; needs a clearer plan next time."],
  3: ["Delivered what was agreed.", "Met the target with normal support."],
  4: ["Delivered ahead of plan with good quality.", "Beat the target and kept others informed."],
  5: ["Exceptional: exceeded the target and lifted the team around them.", "Outstanding delivery; set the bar for others."],
};
const compComments: Record<string, Record<number, string>> = {
  OWN: { 1: "Needs reminders to finish work.", 2: "Sometimes waits to be chased.", 3: "Owns their tasks reliably.", 4: "Takes ownership beyond their own tasks.", 5: "Drives outcomes end to end without being asked." },
  COL: { 1: "Rarely works with other teams.", 2: "Collaboration is uneven.", 3: "Works well with the team.", 4: "Actively helps other teams.", 5: "Makes everyone around them better." },
  COM: { 1: "Updates are missing or late.", 2: "Could raise blockers earlier.", 3: "Clear and timely updates.", 4: "Very clear; asks the right questions up front.", 5: "Exceptional communicator; others copy their updates." },
  PRB: { 1: "Struggles to break problems down.", 2: "Needs help to find a way forward.", 3: "Solves problems well.", 4: "Finds smart, practical solutions.", 5: "Solves the hardest problems and explains the trade-offs." },
  LRN: { 1: "Not picking up new skills.", 2: "Slow to adopt new tools.", 3: "Keeps learning steadily.", 4: "Learns fast and shares it.", 5: "Leads learning for the team (e.g. AI tools)." },
};
type ReviewRow = { code: string; reviewer: string; kind: "self" | "manager"; status: "draft" | "submitted"; overall: number; at: string | null };
type ScoreRow = { code: string; reviewer: string; kind: "self" | "manager"; item: string; score: number; comment: number | null };
const reviewRows: ReviewRow[] = [];
const scoreRows: ScoreRow[] = [];
function rate(perf: number, reviewer: Emp, extra = 0) {
  const b = bias[reviewer.code] ?? { shift: 0, noise: 0.45 };
  return clamp(Math.round(perf + b.shift + extra + normal(0, b.noise)), 1, 5);
}
function addReview(emp: Emp, reviewer: Emp, kind: "self" | "manager", status: "draft" | "submitted", at: string | null, complete = true) {
  const isSelf = kind === "self";
  const overall = isSelf
    ? pick(["I focused on delivering my main goals and learning new tools this year.", "Proud of what I shipped; I want to improve how early I raise blockers.", "A solid year. I would like more ownership of larger projects next year."])
    : emp.perf >= 4.2 ? "One of the strongest contributors this year." : emp.perf < 2.8 ? "A difficult year; we agreed a clear development plan." : "A steady year with good progress.";
  reviewRows.push({ code: emp.code, reviewer: reviewer.code, kind, status, overall: T(overall)!, at });
  const n = goalCount.get(emp.code) ?? 0;
  const gIdx = Array.from({ length: complete ? n : Math.min(1, n) }, (_, i) => i + 1);
  for (const g of gIdx) {
    const s = isSelf ? clamp(Math.round(emp.perf + 0.4 + normal(0, 0.5)), 1, 5) : rate(emp.perf, reviewer);
    scoreRows.push({ code: emp.code, reviewer: reviewer.code, kind, item: `g${g}`, score: s, comment: isSelf ? null : T(pick(goalComments[s])) });
  }
  for (const c of complete ? competencies : competencies.slice(0, 2)) {
    const s = isSelf ? clamp(Math.round(emp.perf + 0.4 + normal(0, 0.5)), 1, 5) : rate(emp.perf, reviewer, c.code === "LRN" && emp.code === "E011" ? 1 : 0);
    scoreRows.push({ code: emp.code, reviewer: reviewer.code, kind, item: c.code, score: s, comment: isSelf ? null : T(compComments[c.code][s]) });
  }
}
for (const p of parts.filter((x) => !x.excluded)) {
  const e = p.emp;
  const r = rand();
  if (r < 0.72) addReview(e, e, "self", "submitted", `2026-11-${String(Math.floor(rand() * 20) + 5).padStart(2, "0")} 10:00+07`);
  else if (r < 0.86) addReview(e, e, "self", "draft", null, false);
  const reviewer = p.reviewer;
  if (!reviewer || reviewer.end) continue; // Marketing: reviewer left, nothing submitted
  if (reviewer.code === "E040") {
    // Late manager: a couple of drafts, nothing submitted, deadline passed.
    if (["E041", "E042"].includes(e.code)) addReview(e, reviewer, "manager", "draft", null, false);
    continue;
  }
  addReview(e, reviewer, "manager", "submitted", `2026-11-${String(Math.floor(rand() * 18) + 8).padStart(2, "0")} 16:00+07`);
  if (p.secondary) addReview(e, p.secondary, "manager", "submitted", "2026-11-20 11:00+07");
}

// ---------- mid-year results (already published) ----------
type ResultRow = { code: string; score: number; rating: number; g: number; c: number; summary: number; comps: number[] };
const resultRows: ResultRow[] = [];
for (const e of emps) {
  if (!e.manager || e.hire > midYear.end || (e.end && e.end < midYear.end)) continue;
  const score = Math.round(clamp(e.perf + normal(0, 0.25), 1, 5) * 100) / 100;
  resultRows.push({
    code: e.code, score, rating: clamp(Math.round(score), 1, 5),
    g: Math.round(clamp(score + normal(0, 0.2), 1, 5) * 100) / 100,
    c: Math.round(clamp(score + normal(0, 0.2), 1, 5) * 100) / 100,
    summary: T(e.perf >= 4.2 ? "Strong first half; consistently delivered high-priority goals." : e.perf < 2.8 ? "Behind on key goals; agreed a support plan with their manager." : "Steady first half with goals on track.")!,
    comps: competencies.map(() => clamp(Math.round(e.perf + normal(0, 0.5)), 1, 5)),
  });
}

// Pack scores per review to keep the SQL small.
type Packed = { code: string; reviewer: string; kind: string; items: string[]; scores: number[]; comments: (number | null)[] };
const packedScores: Packed[] = [];
for (const s of scoreRows) {
  let p = packedScores.find((x) => x.code === s.code && x.reviewer === s.reviewer && x.kind === s.kind);
  if (!p) { p = { code: s.code, reviewer: s.reviewer, kind: s.kind, items: [], scores: [], comments: [] }; packedScores.push(p); }
  p.items.push(s.item); p.scores.push(s.score); p.comments.push(s.comment);
}

// =====================================================================
// Emit
// =====================================================================
const vals = (rows: unknown[][]) => rows.map((r) => `(${r.map(q).join(",")})`).join(",\n");
const o: string[] = [];
o.push(`-- Generated by scripts/generate-seed.ts. Do not edit by hand.
-- Demo data for a fictional company, Lotus Ridge Co., Ltd. All people and data are made up.
-- private.load_demo() wipes and reloads all app data; public.reset_demo() lets HR run it from the app.
-- Demo password for every account: Demo@2026

create or replace function private.load_demo() returns void
language plpgsql security definer
set search_path = public, extensions, auth
as $fn$
declare
  t text[] := array[${txt.map(q).join(",")}];
  v_mid uuid;
  v_annual uuid;
begin
  -- Wipe app data (logins are kept and re-linked).
  delete from public.audit_log; delete from public.explanation_requests; delete from public.reminders;
  delete from public.results; delete from public.adjustments; delete from public.review_scores;
  delete from public.reviews; delete from public.check_ins; delete from public.goals;
  delete from public.participants; delete from public.cycles; delete from public.learning_items;
  delete from public.competencies; delete from public.profiles;
  update public.employees set manager_id = null;
  delete from public.employees; delete from public.departments;

  insert into public.departments (name) values
${vals(depts.map((d) => [d.name]))};

  insert into public.employees (code, full_name, email, title, department_id, hire_date, end_date)
  select v.code, v.name, v.email, v.title, d.id, v.hire::date, v.endd::date
  from (values
${vals(emps.map((e) => [e.code, e.name, e.email, e.title, depts.find((d) => d.key === e.dept)!.name, e.hire, e.end ?? null]))}
  ) v(code, name, email, title, dept, hire, endd)
  join public.departments d on d.name = v.dept;

  update public.employees e set manager_id = m.id
  from (values ${emps.filter((e) => e.manager).map((e) => `(${q(e.code)},${q(e.manager)})`).join(",")}) v(code, mgr)
  join public.employees m on m.code = v.mgr
  where e.code = v.code;

  -- Logins for active employees (created once, kept across resets).
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, email_change, email_change_token_new, recovery_token)
  select '00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated', e.email,
    crypt('Demo@2026', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}'::jsonb,
    jsonb_build_object('full_name', e.full_name), now(), now(), '', '', '', ''
  from public.employees e
  where e.end_date is null and not exists (select 1 from auth.users u where u.email = e.email);

  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  select gen_random_uuid(), u.id, u.id::text,
    jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true), 'email', now(), now(), now()
  from auth.users u
  where (u.email like '%@lotusridge.test' or u.email = 'hr@example.com')
    and not exists (select 1 from auth.identities i where i.user_id = u.id);

  insert into public.profiles (user_id, employee_id, role)
  select u.id, e.id, coalesce(r.role, 'employee')::public.app_role
  from public.employees e
  join auth.users u on u.email = e.email
  left join (values ${emps.filter((e) => e.role !== "employee").map((e) => `(${q(e.code)},${q(e.role)})`).join(",")}) r(code, role) on r.code = e.code
  where e.end_date is null;

  insert into public.competencies (code, name, description, sort_order) values
${vals(competencies.map((c) => [c.code, c.name, c.description, c.sort]))};

  insert into public.learning_items (competency_id, title, format, minutes)
  select c.id, v.title, v.format, v.minutes
  from (values
${vals(competencies.flatMap((c) => learning[c.code].map(([title, f, m]) => [c.code, title, f, m])))}
  ) v(code, title, format, minutes)
  join public.competencies c on c.code = v.code;

  insert into public.cycles (name, period_start, period_end, review_deadline, status, goal_weight, published_at)
  values (${q(midYear.name)}, ${q(midYear.start)}, ${q(midYear.end)}, ${q(midYear.deadline)}, 'published', 0.70, ${q(midYear.published)})
  returning id into v_mid;
  insert into public.cycles (name, period_start, period_end, review_deadline, status, goal_weight)
  values (${q(annual.name)}, ${q(annual.start)}, ${q(annual.end)}, ${q(annual.deadline)}, 'reviewing', 0.70)
  returning id into v_annual;

  insert into public.participants (cycle_id, employee_id, reviewer_id, secondary_reviewer_id, secondary_months, deadline_override, excluded, rankable, reason_code, note)
  select v_annual, e.id, r.id, s.id, v.sm, v.ov::date, v.ex, v.rk, v.reason::public.participant_reason, v.note
  from (values
${vals(parts.map((p) => [p.emp.code, p.reviewer?.code ?? null, p.secondary?.code ?? null, p.secondaryMonths ?? 0, p.override ?? null, p.excluded, p.rankable, p.reason, p.note ?? null]))}
  ) v(code, rev, sec, sm, ov, ex, rk, reason, note)
  join public.employees e on e.code = v.code
  left join public.employees r on r.code = v.rev
  left join public.employees s on s.code = v.sec;

  create temp table tmp_goals on commit drop as
  select gen_random_uuid() as id, v.*
  from (values
${vals(goalRows.map((g) => [g.code, g.idx, g.title, g.metric, g.weight, g.priority, g.start, g.due, g.est, g.completed, g.progress, g.status, g.stretch, g.cross, g.crossNote, g.late]))}
  ) v(code, idx, ti, me, weight, priority, st, du, est, comp, progress, status, stretch, cross_team, cn, lr);

  insert into public.goals (id, cycle_id, employee_id, title, metric, weight, priority, start_date, due_date, estimate_days,
    completed_at, progress, status, is_stretch, cross_team, cross_team_note, late_reason)
  select g.id, v_annual, e.id, t[g.ti], t[g.me], g.weight, g.priority, g.st::date, g.du::date, g.est,
    g.comp::date, g.progress, g.status::public.goal_status, g.stretch, g.cross_team, t[g.cn], t[g.lr]
  from tmp_goals g join public.employees e on e.code = g.code;

  insert into public.check_ins (cycle_id, employee_id, author_id, held_on, mood, highlights, blockers, next_steps)
  select v_annual, e.id, a.id, v.d::date, v.mood, t[v.hi], t[v.bl], t[v.ns]
  from (values
${vals(checkRows.map((c) => [c.code, c.author, c.date, c.mood, c.hi, c.bl, c.ns]))}
  ) v(code, au, d, mood, hi, bl, ns)
  join public.employees e on e.code = v.code
  join public.employees a on a.code = v.au;

  insert into public.reviews (cycle_id, employee_id, reviewer_id, kind, status, overall_comment, submitted_at)
  select v_annual, e.id, r.id, v.kind::public.review_kind, v.st::public.review_status, t[v.ov], v.at::timestamptz
  from (values
${vals(reviewRows.map((r) => [r.code, r.reviewer, r.kind, r.status, r.overall, r.at]))}
  ) v(code, rev, kind, st, ov, at)
  join public.employees e on e.code = v.code
  join public.employees r on r.code = v.rev;

  -- One row per review: scores and comment ids packed as arrays, in order g1..gN then competencies.
  insert into public.review_scores (review_id, goal_id, competency_id, score, comment)
  select rv.id, g.id, c.id, it.score, t[it.cm]
  from (values
${vals(packedScores.map((p) => [p.code, p.reviewer, p.kind, `{${p.items.join(",")}}`, `{${p.scores.join(",")}}`, `{${p.comments.map((c) => c ?? "NULL").join(",")}}`]))}
  ) v(code, rev, kind, items, scores, cms)
  cross join lateral unnest(v.items::text[], v.scores::int[], v.cms::int[]) as it(item, score, cm)
  join public.employees e on e.code = v.code
  join public.employees r on r.code = v.rev
  join public.reviews rv on rv.cycle_id = v_annual and rv.employee_id = e.id and rv.reviewer_id = r.id and rv.kind = v.kind::public.review_kind
  left join tmp_goals g on it.item like 'g%' and g.code = v.code and g.idx::text = substr(it.item, 2)
  left join public.competencies c on c.code = it.item;

  insert into public.results (cycle_id, employee_id, final_score, rating, rankable, details, published_at)
  select v_mid, e.id, v.score, v.rating, true,
    jsonb_build_object(
      'goal_score', v.g, 'competency_score', v.c, 'adjusted', false,
      'label', (array['Unsatisfactory','Needs improvement','Meets expectations','Exceeds expectations','Outstanding'])[v.rating],
      'summary', t[v.sm],
      'competencies', (select jsonb_agg(jsonb_build_object('name', c.name, 'score', x.cs[c.sort_order]) order by c.sort_order) from public.competencies c)
    ),
    ${q(midYear.published)}
  from (values
${vals(resultRows.map((r) => [r.code, r.score, r.rating, r.g, r.c, r.summary, `{${r.comps.join(",")}}`]))}
  ) v(code, score, rating, g, c, sm, cs_txt)
  cross join lateral (select v.cs_txt::int[] as cs) x
  join public.employees e on e.code = v.code;

  insert into public.reminders (cycle_id, to_employee_id, message, sent_by, sent_at)
  select v_annual, (select id from public.employees where code = 'E040'),
    'Reminder: 6 manager reviews for Customer Success were due on 28 Nov 2026.',
    (select id from public.employees where code = 'E002'), '2026-11-29 09:15+07';

  insert into public.audit_log (actor_employee_id, action, entity, entity_id, details, at)
  select hr.id, v.action, v.entity,
    case when v.entity = 'cycle' then v_annual else (select id from public.employees where code = v.target) end,
    v.details::jsonb, v.at::timestamptz
  from (values
    ('cycle.status', 'cycle', null, '{"from":"active","to":"reviewing"}', '2026-11-01 09:00+07'),
    ('participant.extended', 'employee', 'E046', '{"deadline":"2026-12-05","reason":"Manager on leave 24-27 Nov"}', '2026-11-24 14:30+07'),
    ('reminder.sent', 'employee', 'E040', '{"count":6}', '2026-11-29 09:15+07')
  ) v(action, entity, target, details, at)
  cross join (select id from public.employees where code = 'E002') hr;
end
$fn$;

-- HR can reset the demo from the app so every reviewer starts from the same state.
create or replace function public.reset_demo() returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not private.is_hr() then
    raise exception 'Only HR can reset the demo' using errcode = '42501';
  end if;
  perform private.load_demo();
end $$;

revoke execute on function private.load_demo() from public;
grant execute on function public.reset_demo() to authenticated;

select private.load_demo();
`);

const file = join(__dirname, "..", "supabase", "migrations", "0002_demo_data.sql");
writeFileSync(file, o.join("\n"));
console.log("Wrote", file, `(${o.join("\n").length} bytes, ${txt.length} text entries)`);
console.log("Demo accounts (password Demo@2026):");
console.log(" ", E("E002").email, "-", E("E002").title);
