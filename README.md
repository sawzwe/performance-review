# Ridge: performance reviews that are fair across teams

A working prototype of a Performance Management feature, built for the Gofive **empeo Product Engineer** exam.

**The question it answers:** how do we make annual reviews fair across a whole organisation, and see who the real high and low performers are?

- **All year:** goals agreed with the manager, monthly one-to-ones with mood and blockers.
- **Review time:** self, peer, upward (reports review their manager) and manager reviews.
- **Fairness:** the app spots managers who rate higher or lower than the company, checks that against facts the manager didn't score (goals done, peers' view), and HR decides once per manager, with a reason.
- **Calibration:** every manager signs off on the ratings across teams; nobody sees a result until HR locks and publishes.

> Sample data is fictional ("Ridge Co."). Not affiliated with anyone.

## Where to start

Sign in with **Use demo account**. You are **Hannah, HR**. Password for every account: `Demo@2026`.

The app then walks you through the story itself, in three layers:

- **Scene cards.** When it's a new person's turn, or a big stage starts (fairness, calibration, publishing), a card says who you are now (for example "Daniel Moore, Engineering Manager"), what has happened so far, and what to do. Press *Show me*.
- **A pointer.** A blue speech bubble with an arrow sits next to the exact button to press, and the button blinks.
- **The guide pill**, top right on every page: the step you're on and the one thing to do next (*Switch to Daniel* signs you in as him and opens his page, *Take me there*, or *Your turn*). Hover it for details, *Replay the story* or *Hide guide*.
- **Hand-over cards.** When your part is done, a card says whose turn it is ("Daniel's turn") with one button: *Switch to Daniel*. At the end, a last card lets you see the year as each person.
- **Skip ahead.** When the next thing is other people's work (the other 7 people's goals, their reviews, Sarah's sign-off), the pill offers *Skip ahead* instead of making you play them. It does their part and hands you back to Hannah.
- **Reset demo**, in the left menu above *View as*: clears everything and starts the story again from step 1, from any page and as anyone.

You only play three people: **Hannah** (HR), **Daniel** (manager) and **Tom** (employee). *Skip ahead* does everyone else's part, so one person can run the whole year in about 15 minutes. The guide counts 15 small steps, one person at a time; the chapters below group them. Two of them are messy cases HR has to deal with (see *Messy cases in the story* below).

The big steps (open goal setting, start reviews, start calibration, sign off, lock, publish) ask you to confirm and say what will change, because each one moves the whole company on.

## What's in the app

**HR (Hannah)**
- Review cycles: create one with dates and scoring rules, then move it through goal setting, reviews, calibration and publishing.
- Collect reviews: who is waiting and why; remind, extend a deadline, assign a reviewer, close without a review, and choose who is ranked. Participation and heatmap views.
- Fairness check, per manager: how far they rate from the company, the facts they didn't score (goals done, peers, their own reports' view), and one decision for the team with a reason.
- Calibrate and publish: manager sign-offs, lock, publish; reopen or unlock if something is wrong.
- Dashboard: 9-box (performance × potential), rating spread, check-in mood, everyone with their reason.
- People: directory and profiles with growth across years, scores compared (manager, self, peers), what stands out and what to learn, and how a manager's team sees them.

**Managers (Daniel)**
- Agree goals or send them back with a note; log one-to-ones; remind people about their self review.
- Write reviews next to the evidence (goals, the person's self review, peers' average) and rate potential.
- Calibrate: compare ratings across teams and sign off. After results: how their team sees them (upward averages).

**Employees (Tom)**
- One next step at a time; goals; one-to-ones with mood and blockers.
- Self review, peer reviews and an anonymous review of their manager.
- Their result with reasons and learning suggestions, and a way to ask HR to explain. Never a ranking against colleagues.

**Everywhere**: English and Thai, works on a phone, an (i) next to every number, and row-level security in the database so each person only sees what they're allowed to.

**Demo only**: story mode with *Skip ahead*, *View as*, the *Demo:* shortcuts on HR pages and *Reset demo*.

## The big picture

One review cycle from start to finish. Orange is HR, blue is the manager, green is the employee.

```mermaid
flowchart TB
  classDef hr fill:#FFE8D9,stroke:#C2410C,color:#1F1A17
  classDef mgr fill:#DCEBFF,stroke:#1D4ED8,color:#0F172A
  classDef emp fill:#DDF5E6,stroke:#15803D,color:#052E16
  classDef gate fill:#1F1A17,stroke:#1F1A17,color:#FFFFFF

  subgraph S1["1. Set up the year"]
    direction LR
    H1["HR: create the cycle<br/>dates + scoring rules"]:::hr --> H2["HR: open goal setting"]:::hr
  end
  subgraph S2["2. During the year"]
    direction LR
    E1["Employee: propose goals"]:::emp --> M1["Manager: agree, or<br/>ask for a change"]:::mgr --> E2["Both: monthly one-to-ones<br/>mood, blockers"]:::emp
  end
  subgraph S3["3. Reviews open"]
    direction LR
    H3["HR: start reviews<br/>peers picked automatically"]:::hr --> E3["Employee: self review,<br/>peer reviews, review of manager"]:::emp --> M2["Manager: review each person<br/>goals, competencies, potential"]:::mgr
  end
  subgraph S4["4. Make it fair"]
    direction LR
    H4["HR collects: remind, extend,<br/>assign reviewer, close,<br/>rank or leave out"]:::hr --> H5["HR fairness check:<br/>per manager, correct or<br/>keep scores, with a reason"]:::hr
  end
  subgraph S5["5. Calibrate and publish"]
    direction LR
    H6["HR: start calibration"]:::hr --> M3["Every manager: compare<br/>across teams, sign off"]:::mgr --> G1{{"HR: lock"}}:::gate --> H7["HR: publish"]:::hr
  end
  subgraph S6["6. Results, then next year's cycle"]
    direction LR
    E4["Employee: own rating<br/>and reasons, no ranking"]:::emp
    M4["Manager: how the team<br/>sees them, averages only"]:::mgr
    H8["HR: 9-box, high and low<br/>performers, growth by year"]:::hr
  end
  S1 --> S2 --> S3 --> S4 --> S5 --> S6
  style S1 fill:#FAFAF8,stroke:#D6D3D1
  style S2 fill:#FAFAF8,stroke:#D6D3D1
  style S3 fill:#FAFAF8,stroke:#D6D3D1
  style S4 fill:#FAFAF8,stroke:#D6D3D1
  style S5 fill:#FAFAF8,stroke:#D6D3D1
  style S6 fill:#FAFAF8,stroke:#D6D3D1
```

Where each role works:

```mermaid
flowchart LR
  classDef hr fill:#FFE8D9,stroke:#C2410C,color:#1F1A17
  classDef mgr fill:#DCEBFF,stroke:#1D4ED8,color:#0F172A
  classDef emp fill:#DDF5E6,stroke:#15803D,color:#052E16
  classDef start fill:#1F1A17,stroke:#1F1A17,color:#FFFFFF

  L["Sign in<br/>(demo: pick a person)"]:::start --> R{"Role"}

  R -->|HR| D["Dashboard<br/>9-box, rating spread,<br/>check-in mood"]:::hr
  D --- RC["Review cycle<br/>1 Collect reviews<br/>2 Fairness check<br/>3 Calibrate and publish"]:::hr
  D --- P["People<br/>directory → profile:<br/>growth, scores compared,<br/>what stands out, team's view"]:::hr
  RC --- NC["New cycle form"]:::hr

  R -->|Manager| T["My team<br/>goals to agree, reviews to write,<br/>remind, one-to-ones"]:::mgr
  T --- TR["Review a person<br/>scores, comments, potential"]:::mgr
  T --- TC["Calibrate<br/>compare teams, sign off"]:::mgr

  R -->|Employee| ME["My performance<br/>one next step, goals,<br/>one-to-ones, results"]:::emp
  ME --- SR["Self review"]:::emp
  ME --- PR["Peer reviews"]:::emp
  ME --- UR["Review my manager"]:::emp
```

## Guide: one review cycle, step by step

### 0. Meet the sample company

The data starts with people only: no review has happened yet. Hannah runs HR, and there are two teams of four under Daniel and Sarah. Two teams is the smallest setup where the app can compare managers (a manager is only judged with 4 or more reviews).

### Messy cases in the story

The sample company also has people who don't fit the clean path. The app's own rules handle them when the cycle is created; two need HR to act, and the guide walks you through both.

| Person | What's messy | What happens |
|---|---|---|
| Sam Rivera (Engineering) | Left in June | Left out of the cycle automatically, shown as *Excluded* |
| Mia Wong (Sales) | Joined in October | Reviewed but not ranked (under 90 days) |
| Nora Hayes (Sales) | Her manager, Paul, left in September | No reviewer. **Reviews can't start** until HR assigns one (guide step 5) |
| Mia Wong | Sarah misses the deadline for her review | HR **closes it without a review**, with a reason: no rating, never a zero (guide step 9) |

```mermaid
flowchart TB
  classDef hr fill:#FFE8D9,stroke:#C2410C,color:#1F1A17
  classDef mgr fill:#DCEBFF,stroke:#1D4ED8,color:#0F172A
  classDef emp fill:#DDF5E6,stroke:#15803D,color:#052E16
  N["Hannah Reed<br/>Head of People (HR)"]:::hr
  K["Daniel Moore<br/>Engineering Manager"]:::mgr
  A["Sarah Mitchell<br/>Sales Manager"]:::mgr
  K --> T["Tom"]:::emp
  K --> C["Ben"]:::emp
  K --> S["Lucy"]:::emp
  K --> P["Ryan"]:::emp
  A --> W["Emma"]:::emp
  A --> KO["Jack"]:::emp
  A --> B["Olivia"]:::emp
  A --> O["Chloe"]:::emp
  A -.-> MI["Mia<br/>joined in Oct"]:::emp
  K -.-> SA["Sam<br/>left in June"]:::emp
  PA["Paul<br/>left in Sept"] -.-> NO["Nora<br/>no reviewer"]:::emp
```

### 1. Start a review cycle

- **Who:** Hannah (HR)
- **Where:** Dashboard → *Start a review cycle*
- **Do:** check the dates and rules on the form → *Create cycle* → *Open goal setting* → confirm.
- **Notice:** everyone with a manager is added automatically. Under *Rules* you can change the 70 / 30 split between goals and competencies, and the other fairness settings.

```mermaid
flowchart LR
  classDef hr fill:#FFE8D9,stroke:#C2410C,color:#1F1A17
  classDef ok fill:#1F1A17,stroke:#1F1A17,color:#FFFFFF
  D["Dashboard:<br/>No review cycle yet"]:::hr --> F["New cycle form<br/>dates + scoring rules"]:::hr
  F --> DR(["Draft<br/>8 people added"]) --> G["Open goal setting"]:::hr --> GS(["Goal setting"]):::ok
```

### 2. Set and agree goals

- **Who:** Tom, then Daniel (View as)
- **Where:** Tom: *My performance*. Daniel: *My team*.
- **Do:** as Tom, add a goal (what, how it's measured, due date, priority). As Daniel, agree it or ask for a change, and log a one-to-one.
- **Notice:** a goal only counts once the manager agrees it. If the employee changes it later, it goes back for approval.

```mermaid
flowchart LR
  classDef mgr fill:#DCEBFF,stroke:#1D4ED8,color:#0F172A
  classDef emp fill:#DDF5E6,stroke:#15803D,color:#052E16
  classDef ok fill:#1F1A17,stroke:#1F1A17,color:#FFFFFF
  A["Employee adds a goal<br/>what, measure, due date, priority"]:::emp --> P(["Proposed"])
  P --> M{"Manager"}:::mgr
  M -->|Agree| G(["Agreed: counts in the review"]):::ok
  M -->|Ask for a change, with a note| C(["Changes requested"])
  C --> E["Employee edits"]:::emp --> P
  G -->|Employee changes what was agreed| P
  G --> U["Progress and status through the year<br/>late or blocked needs a reason"]:::emp
```

### 3. Fast-forward the year and open reviews

- **Who:** Hannah
- **Where:** Review cycle
- **Do:** *Skip ahead* in the guide (goals and one-to-ones for the 7 people you're not playing; same as *Demo: add goals for everyone else*) → *Start reviews* → confirm.
- **Notice:** each person gets up to 3 teammates as peer reviewers, picked automatically.

```mermaid
flowchart LR
  classDef hr fill:#FFE8D9,stroke:#C2410C,color:#1F1A17
  classDef ok fill:#1F1A17,stroke:#1F1A17,color:#FFFFFF
  A["Demo: add goals<br/>for everyone else"]:::hr --> B["Start reviews"]:::hr --> C["Peers picked<br/>automatically"]:::hr --> D(["Reviews open"]):::ok
```

### 4. Write reviews

- **Who:** Tom, then Daniel
- **Where:** Tom: *My performance*. Daniel: *My team* → Tom.
- **Do:** as Tom: self review (the peer reviews and *Review your manager* are optional). Then as Daniel: *Start review* next to Tom, score each goal and competency 1 to 5, pick his potential, *Submit review*. Only Tom: the next step fills in everyone else.
- **Notice:** only the manager's review makes the score; self and peer scores are shown next to it for comparison. A 1 or a 5 needs a comment. Daniel can't send his review until Tom's self review is in, or the self-review deadline has passed.

```mermaid
flowchart TB
  classDef hr fill:#FFE8D9,stroke:#C2410C,color:#1F1A17
  classDef mgr fill:#DCEBFF,stroke:#1D4ED8,color:#0F172A
  classDef emp fill:#DDF5E6,stroke:#15803D,color:#052E16
  S["HR: Start reviews"]:::hr --> A["Peers picked automatically<br/>up to 3 teammates each"]:::hr
  A --> SR["Self review<br/>one question per screen"]:::emp
  A --> PR["Peer reviews<br/>competencies only, anonymous"]:::emp
  A --> UR["Review your manager<br/>5 questions, anonymous"]:::emp
  SR --> MR["Manager review<br/>each goal and competency 1-5,<br/>potential Low / Medium / High"]:::mgr
  PR -. "average, once 2+ answered" .-> MR
  MR --> SC["Score = goals 70% + competencies 30%<br/>(manager review only)"]:::hr
  UR -. "averages, once 3+ answered,<br/>after results are out" .-> MV["Manager sees how the team sees them"]:::mgr
```

### 5. Collect reviews

- **Who:** Hannah
- **Where:** Review cycle → step 1, *Collect reviews*
- **Do:** look at who is still waiting, then *Skip ahead* in the guide (same as *Demo: fill in everyone else's reviews*).
- **Notice:** for anyone still waiting, HR can remind, extend the deadline, assign a reviewer, or close without a review. *Ranking* lets HR review someone without ranking them, or leave them out, always with a reason.

```mermaid
flowchart LR
  classDef hr fill:#FFE8D9,stroke:#C2410C,color:#1F1A17
  classDef ok fill:#1F1A17,stroke:#1F1A17,color:#FFFFFF
  W(["Waiting for manager"]) -->|Manager left, or no manager| AS["HR: assign a reviewer"]:::hr
  W -->|Late| RE["HR: remind, or extend<br/>the deadline with a reason"]:::hr
  W -->|Won't come in| CL["HR: close without a review<br/>no rating this cycle, can undo"]:::hr
  W -->|Manager submits| R(["Ready"]):::ok
```

### 6. Make it fair

- **Who:** Hannah
- **Where:** Review cycle → step 2, *Fairness check*
- **Do:** open Daniel, then Sarah. For each, decide once for the whole team: *Correct the scores* or *Keep the scores*, with a reason.
- **Notice:** Daniel rates below the company and Sarah above. Next to that, the card shows facts the manager didn't score: the team's goals done, the peers' average, and how the manager's own reports rate them. Each person shows whether their rating word changes (Great → Good).

```mermaid
flowchart TB
  classDef hr fill:#FFE8D9,stroke:#C2410C,color:#1F1A17
  classDef ok fill:#1F1A17,stroke:#1F1A17,color:#FFFFFF
  A["Each manager's average score<br/>vs the company average"] --> B{"Gap over 0.5<br/>and 4+ people?"}
  B -->|No| C(["In line: nothing to do"])
  B -->|Yes| D["Flagged: rates high or low<br/>suggested score = score − gap × n / (n + 2)"]
  D --> E["HR checks facts the manager didn't score:<br/>team's goals done, peers' average,<br/>how the manager's reports rate them"]:::hr
  E --> F{"Strict / generous manager,<br/>or a really stronger / weaker team?"}:::hr
  F -->|Manager| G["Correct the scores<br/>for the whole team, with a reason"]:::hr
  F -->|Team| H["Keep the manager's scores,<br/>with a reason"]:::hr
  G --> I["Exceptions one by one<br/>(moved teams, special cases)"]:::hr
  H --> I
  I --> J(["Every change decided:<br/>ready for calibration"]):::ok
```

### 7. Calibrate, lock and publish

- **Who:** Hannah, and the managers
- **Where:** Review cycle → step 3, *Calibrate and publish*. Daniel: *My team* → *Calibrate*.
- **Do:** *Start calibration* → as Daniel, *Sign off* → *Skip ahead* (Sarah signs off) → *Lock calibration* → *Publish results*. Each of these asks you to confirm first.
- **Notice:** nobody sees their own result until calibration is locked and HR publishes. This is checked in the database, not just hidden on screen.

```mermaid
flowchart LR
  classDef hr fill:#FFE8D9,stroke:#C2410C,color:#1F1A17
  classDef mgr fill:#DCEBFF,stroke:#1D4ED8,color:#0F172A
  classDef ok fill:#1F1A17,stroke:#1F1A17,color:#FFFFFF
  S["HR: Start calibration<br/>(all reviews in)"]:::hr --> M["Each manager compares<br/>ratings across teams<br/>and signs off"]:::mgr
  M --> L{{"HR: Lock<br/>(all signed, nothing<br/>left to decide)"}}:::ok --> P["HR: Publish results"]:::hr
  M -. "a mistake found" .-> R["Reopen reviews"]:::hr
```

### 8. See the results

- **Who:** everyone
- **Where:** their own home page
- **Do:** as Tom, open his result. As Daniel, see how his team rates him. As Hannah, open the Dashboard and a person's profile.
- **Notice:** employees see their own rating and the reasons, never a ranking against colleagues. HR sees the 9-box (performance × potential), the rating spread and the high and low performers.

```mermaid
flowchart LR
  classDef hr fill:#FFE8D9,stroke:#C2410C,color:#1F1A17
  classDef mgr fill:#DCEBFF,stroke:#1D4ED8,color:#0F172A
  classDef emp fill:#DDF5E6,stroke:#15803D,color:#052E16
  P["HR publishes"]:::hr --> E["Employee: own rating word and reasons,<br/>per competency, learning suggestions,<br/>ask HR to explain; no ranking vs colleagues"]:::emp
  P --> M["Manager: team's view of them<br/>(upward averages)"]:::mgr
  P --> H["HR dashboard: 9-box (performance × potential),<br/>high and low performers, rating spread,<br/>profiles with growth across years"]:::hr
```

To start over: *Reset demo* in the left menu.

## Edge cases: how the app handles them

These cases are built in. The ones marked with a guide step are in the demo story itself.

| Case | How the app handles it | Try it |
|---|---|---|
| A manager is late | Remind, or extend the deadline with a reason. If it still won't come in: close without a review (no rating, never a zero). Can be undone. | Guide step 9 (Mia) |
| A manager leaves, or someone has no manager | Shown as "No reviewer". HR assigns one (usually the skip-level manager); reviews can't start until everyone has one. | Guide step 5 (Nora) |
| New joiner | Reviewed but not ranked when they joined less than 90 days before the cycle ends (a cycle setting). | Mia, automatic |
| Someone resigned | Left out of the cycle automatically if they left before it ends. | Sam, automatic |
| Moved teams mid-year | Both managers' reviews count, weighted by months; in the fairness check they are decided one by one. | Not in the sample data |
| A strict or generous manager | Flagged with a suggested correction that shrinks for small teams; HR decides per manager, with a reason. | Step 6 |
| Missing self review | The manager waits until the self-review deadline, then can send. | Step 4 |
| A score with no reason | A manager's review can't be sent until every score has a comment, potential is picked and there's a summary; what's missing is marked in red. In self and peer reviews only a 1 or a 5 needs a comment. | Any review |
| A mistake found during calibration | Reopen reviews; sign-offs start over. | Step 7 |

## How a cycle moves

```mermaid
stateDiagram-v2
  direction LR
  [*] --> Draft: HR creates the cycle
  Draft --> GoalSetting: Open goal setting
  GoalSetting --> Reviewing: Start reviews
  Reviewing --> Calibrating: Start calibration (all reviews in)
  Calibrating --> Reviewing: Reopen reviews
  Calibrating --> Locked: Lock (every manager signed off, no HR decision left)
  Locked --> Calibrating: Unlock
  Locked --> Published: Publish results
  Published --> [*]
  GoalSetting: Goal setting
```

## Stack

Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · Supabase (Postgres, Auth, row-level security) · next-intl (English / Thai) · Vitest.

## Run it locally

Requires Node 20+.

```bash
npm install
cp .env.example .env.local   # then fill in the two Supabase values (Project Settings > API)
npm run dev                  # http://localhost:3000
```

### Database

Run the files in `supabase/migrations/` in order (0001 to 0028) in the Supabase **SQL Editor**, or with `supabase db push`. Then sign in as HR and press *Reset demo* (left menu) to load the sample company.

## Checks

```bash
npm run check      # typecheck + lint + unit tests
```

## Architecture

Feature folders, each with the same layers: `actions.ts` (validate, auth, call service) → `service.ts` (business logic) → `repo.ts` (the only code that talks to Supabase), plus pure, unit-tested logic (`fairness/engine.ts`, `fairness/team.ts`, `cycles/next.ts`, `cycles/insights.ts`, `goals/journey.ts` and others). An ESLint rule stops pages from importing repositories. Access is enforced three times: `src/proxy.ts`, `requireRole()` in pages, and Postgres row-level security.

```
src/
  app/            routes only (thin)
  features/       cycles · reviews · fairness · goals · check-ins · results · people · dashboard · auth
  shared/         supabase clients · auth (DAL) · env · i18n · ui
supabase/         migrations
docs/             user-flow.md · demo-script.md · roadmap.md · ai-log.md
```
