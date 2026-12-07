# Roadmap: page split, feature ideas, and rules

Written 6 Dec 2026, before any of this was built. Deadline: 8 Dec 2026.

**Status (end of 6 Dec):** built. Page split, scores comparison, simple words, participation with reminders, heatmap, self-review rule (block until the self deadline), 9-box with manager-rated potential, peer reviews (teammates picked automatically, anonymous, context only), upward reviews (5 questions, averages only, 3+ answers, never in a score), creating a new cycle with its stage buttons, and Rank / Don't rank / Leave out per person. Still later: peers nominated by the person and approved by the manager, notifications outside the app.

---

## 1. What each page is for (stop repeating)

Today the People list and the Review cycle board both list everyone with a status and a score, so they look the same. Give each page one question to answer:

| Page | Answers | Unit | Time | Shows | Does NOT show |
|---|---|---|---|---|---|
| **Review cycle** (HR) | "Is this cycle on track, and is it fair?" | the cycle | this cycle only | who has/hasn't reviewed, participation, reminders, deadlines, exceptions, calibration, heatmap across people | growth over years, team tree |
| **People** (HR) | "Who is this person?" | one person | all years | profile: growth, strengths / to work on, competencies, team, goals, one-to-ones | review chasing, reminders, deadlines |
| **Dashboard** (HR) | "Where are the patterns?" | the company | this cycle + trend | 9-box, rating spread, mood, goal delivery, manager patterns | individual detail (links to People) |
| **My team** (manager) | "What do I need to do for my people?" | my team | this cycle | my queue, reminders, goals to agree, calibration sign-off | other teams |
| **My performance** (employee) | "Where am I, what's next?" | me | this cycle + my history | my steps, goals, one-to-ones, my result after publish | anyone else |

**Changes this implies**

- People list: keep it a directory (name, role, team, manager, tenure, last published result). Remove this cycle's review status from it: that lives on Review cycle.
- Review cycle board: keep status, reviewer, deadline, actions. A person's name links to their People profile instead of repeating their details.
- One "person in this cycle" report component (scores comparison + responses), used by the People profile, the HR cycle view and the manager's team view. One component, three entry points, no copies.

---

## 2. Feature ideas from the reference screenshots

**Words used in the screenshots** (so we don't mix them up):

- **Reviewee** = the person themself (self review).
- **Manager** = their manager's review.
- **Reports** = their *direct reports* reviewing them upward (upward review). Not HR.
- **Peers** = colleagues at the same level (peer review).

We have **self + manager** today. Upward and peer reviews don't exist yet (see 2.7).

### 2.1 Scores comparison table (per person) — Priority: must

- **What:** a table, one row per competency: Average, Self, Manager (later Reports, Peers), each cell coloured by score.
- **Why:** the radar is good to look at but you can't read exact numbers or compare quickly; the table is the analytic view.
- **Where:** the person-in-cycle report (People profile, Team member page). Sits next to the radar.
- **Who sees self column:** HR and manager. Employee sees their own only after publish.
- **Data:** exists (`review_scores`). No migration.
- **Note:** the self score is shown for comparison only. It still does **not** count in the final score.
- **Effort:** small.

### 2.2 Responses comparison (per person) — Priority: should

- **What:** per competency, each answer as a simple word with who gave it (avatar + name), e.g. "Great: Daniel, Somchai".
- **Words (Decide):** one 5-step scale used everywhere: **1 Poor, 2 Fair, 3 Good, 4 Great, 5 Excellent**. Replaces "Below what was expected / Outstanding" style labels in the form and the results.
- **Where:** under the scores table. Option "Hide reviewer names" for when peers/upward exist (anonymous).
- **Data:** exists. Label change = messages only, plus the rating names on results.
- **Effect:** forms and results read in plain words; fewer HR-speak terms.
- **Effort:** small.

### 2.3 Participation table (cycle) — Priority: must

- **What:** one row per reviewer: Self review x of y, Manager reviews x of y (later Upward, Peer), Total % with a small ring. Footer totals. "Send reminders" button for everyone not done.
- **Where:** Review cycle page (HR). A manager sees the same table filtered to their team on My team.
- **Data:** exists (`participants`, `reviews`, reminders). No migration.
- **Effect:** replaces part of today's board; HR sees completion per reviewer, not just per reviewee.
- **Effort:** small–medium.

### 2.4 Performance heatmap (cycle) — Priority: should

- **What:** one row per person, columns Self, Manager (later Upward, Peer), Total; cells coloured by score (red → green).
- **Where:** Review cycle page, HR only (managers see their team's rows in calibration).
- **Why:** spot perception gaps fast (self 5 vs manager 2.4 = a conversation to have).
- **Data:** exists.
- **Colour rule:** one diverging scale around 3 (Good): below 3 warm, above 3 green; empty cell = not given (grey), never 0.
- **Effort:** small.

### 2.5 9-box (dashboard) — Priority: polish

- **What we have:** a scatter of score vs goal delivery with zones.
- **Change:** avatars (initials circles, same as the team tree) instead of dots; hover shows name, score, delivery.
- **Potential axis (Decide):** real 9-box is performance vs *potential*. Potential would be a new manager input (Low / Medium / High) in the review form. Without it, keep our axes (result vs goal delivery) and don't call it "potential".
- **Effort:** small for avatars; medium if we add potential.

### 2.6 Radar per person — Priority: done (extend later)

- **Have:** manager vs department average (HR), self vs manager vs team (manager/employee).
- **Later:** add Reports and Peers series once 2.7 exists. Max 4 series, fixed colours.

### 2.7 Upward and peer reviews — Built 6 Dec (peers automatic, no nominations yet)

- **What:** two new review kinds. Peers: 2–3 colleagues nominated by the person, approved by the manager. Upward: direct reports review their manager.
- **Rules it needs:** anonymous to the reviewee (shown only as averages, and only when 3+ answers so no one can be identified); never counts in the final score at first (context only, like self); deadline same as manager review.
- **Data:** new `review_kind` values (`peer`, `upward`), a `nominations` table, RLS for anonymity.
- **Effect:** feeds 2.1–2.4 with more columns. Big change: schema, forms, RLS, calibration.
- **Effort:** large. Not before 8 Dec.

---

## 3. Rules

### 3.1 Hard rules we have today (enforced in the database)

**Cycle**

- Stages: draft → active (goals, one-to-ones) → reviewing → calibrating → locked → published. Only the listed moves are allowed.
- Only HR moves a cycle, creates one, or publishes.
- Start reviews: blocked while anyone has no reviewer.
- Start calibration: blocked while anyone has no submitted manager review (HR must extend, reassign or exclude first).
- Lock: blocked until every manager has signed off on calibration.
- Publish: only from locked.
- No employee sees their result until published (RLS, not just UI).

**Goals**

- A goal counts only once the manager has agreed it. Editing title, metric, priority or due date sends it back for approval.
- Priority (High 3, Medium 2, Low 1) sets the goal's weight; no manual weights.

**Reviews**

- Submit only your own review, only while reviews are open, once.
- Every goal and every competency must be rated before submitting.
- A 1 or a 5 needs a comment.
- Managers see a person's self review only after it's submitted.

**Score**

- Final = goals 70% + competencies 30% (per-cycle setting), manager review only. Self review never counts.
- Rating: ≥4.5 → 5, ≥3.5 → 4, ≥2.5 → 3, ≥1.5 → 2, else 1.
- New joiners (under 90 days) are not ranked. Resigned people are removed. "Not rated" is never counted as 0.
- Fairness flag: manager average differs from company by 0.5+ with 4+ reviews; suggested adjustment shrinks for small teams. HR/managers confirm; the system never decides.

**Profile (HR)**

- Strength = manager scored 4 or 5. To work on = scored below the cycle's threshold (default 3.5, HR sets it).

### 3.2 Soft today (optional, nudged)

- Self review: optional. Employees are reminded; managers can remind; nothing blocks without it.
- One-to-ones: target one a month; shown as "4 of 11 months", never blocks anything.
- Goal status updates: optional, shown as overdue when past due.

### 3.3 Proposed rule changes

| Rule | Today | Proposal | Effect | Decide |
|---|---|---|---|---|
| Self review | optional | **Required**: the manager can't submit until the self review is in, *or* the self-review deadline has passed | Everyone gets a voice; a missing self review can't stall the cycle forever | Hard block vs block-until-deadline (recommend the second) |
| Participation | per reviewee | Tracked per reviewer with %; reminders to everyone below 100% | Clear chasing list | — |
| Answer words | "Above what was expected…" | Poor / Fair / Good / Great / Excellent everywhere | Plain language | Final rating names too? (recommend yes, one scale) |
| Peer / upward | none | Context only, anonymous, 3+ answers to show | More signal without unfairness | After deadline |
| "To work on" threshold | per cycle, HR | Keep per cycle; also settable on the Review cycle settings panel | Same standard across teams | — |
| Potential (9-box) | none | Manager picks Low/Med/High in the review | Real 9-box | Only if time |

---

## 4. Suggested order (2 days left)

1. Page split (section 1): trim the People list, link names from the board. *Small, removes duplicate code.*
2. Scores comparison table (2.1) + simple words (2.2 labels). *Small, high value.*
3. Participation table + send reminders (2.3) on Review cycle. *Small–medium.*
4. Heatmap (2.4) on Review cycle. *Small.*
5. Self review rule (3.3), if we pick "block until deadline". *Small: one DB check + one message.*
6. 9-box avatars (2.5) when we reach the dashboard.
7. Later: responses list with names (2.2), potential axis, peer and upward reviews (2.7).

Then: demo readiness, README, deploy, Part 2 answers.
