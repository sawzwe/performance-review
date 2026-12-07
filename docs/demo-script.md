# Demo script: every scenario, where it is, and what to say

Use this to walk through the app and to answer "where is X / why does it do Y".
Written 6 Dec 2026, updated after the Next bar, statuses and potential changes.

---

## 0. Before you start

- **Reset the demo first.** Review cycle → Calibrate and publish → *Reset demo data* (bottom of the page). It puts the company back to its starting story, including past results, peer reviews and potential ratings.
- **Sign in:** `hr@example.com` / `Demo@2026` (Nattaya Srisuk, Head of People, HR).
- **Switch person:** *View as* (bottom left) signs you in as one of four people:

| Person | Role | Why they're in the demo |
|---|---|---|
| Nattaya Srisuk | HR | Runs the review cycle |
| Krit Wongsakul | Manager (Engineering) | Rates harshly (−0.72 vs company); reviews Thanakorn and Chanin |
| Thanakorn Jaidee | Employee (Krit's team) | Self review done; has peer reviews to write |
| Chanin Siriwat | Employee (Krit's team) | Self review not done yet; 5 peer reviews to write |

- **The cycle:** *Annual Review 2026* is in the **Reviews** stage. Past results exist for 2023, 2024, 2025 and Mid-Year 2026.

### The messy cases already in the data

| Case | Who | Where to see it |
|---|---|---|
| Lenient manager | Anan Rattanakul rates 0.95 above the company | Fairness board → Managers |
| Harsh manager | Krit Wongsakul rates 0.72 below the company | Fairness board → Managers |
| Manager left mid-cycle | Thanawat Boonmee left; Natcha, Apichart, Lalita have no reviewer | Review cycle → Reviews ("No reviewer") |
| Resigned | Thanawat, Sakda: excluded from the cycle | Review cycle → Reviews ("Excluded") |
| New joiner | Nuttapong (joined Oct 2026): reviewed but not ranked | Dashboard list ("Not ranked"); his first goal is waiting for Krit |
| Transfer | Pimchanok moved from Krit to Ploy: both managers count, weighted by months | Fairness board → Everyone |
| Deadline extended | Rungnapa: extended to 5 Dec with a reason | Review cycle → Reviews ("Extended") |
| Missing reviews | 5 manager reviews still missing | Review cycle header ("8 reviews missing" incl. no-reviewer cases) |

---

## 1. HR scenarios (signed in as Nattaya)

### H1. Add a new employee
- **Where:** People → *Add person* (top right).
- **Do:** name, work email, job title, department, reports to, level (leave "From job title"), start date → *Add person*.
- **Say:**
  - They get an employee record now; a login is set up later (no passwords handled here).
  - Same email twice is refused.
  - Level is worked out from the job title unless you pick one.
  - They join reviews from the **next** cycle. Someone under 90 days in a cycle is reviewed but **not ranked** (see Nuttapong).

### H2. Find a person and understand them in 30 seconds
- **Where:** People → click a row (try **Anan Rattanakul**).
- **Top to bottom:**
  - **Header:** level, joined (tenure), reports to (click to open the manager), email.
  - **Annual Review 2026:** score out of 5 and its word (Poor / Fair / Good / Great / Excellent); goals done (on track / at risk); one-to-ones (months met of months so far); manager review done or not, and the **potential** the manager gave.
  - **Growth over the years:** line of past results vs the company average, plus the table. Hover a point.
  - **What stands out:** strengths (manager scored 4 or 5) and things to work on (below the cycle's line, default 3.5). *Change* sets the line for the whole cycle (H6).
  - **Scores comparison:** reviewee / manager / peers / average per competency, then each answer in plain words with who gave it. *Hide reviewer names* for screen sharing. One line says if they rate themself higher or lower than others do (gap of 0.5 or more).
  - **Side:** team tree (manager → them → their team; click anyone), competency radar (reviewee, manager, peers).
  - **Bottom:** goals and one-to-ones as supporting detail (read-only for HR).
- **Say:** "Only the manager's review counts in the score. Self and peer reviews are there to compare."

### H3. Check the cycle is on track (step 1: Collect reviews)
- **Where:** Review cycle → **Reviews** tab. The dark **Next** bar under the steps always says what to do next and links there.
- **Statuses** (the (i) on the Status header explains them):
  - **Waiting for manager**: no manager review yet. Only these block calibration.
  - **Ready**: manager review is in (a missing self review doesn't matter).
  - **Closed without review**: HR stopped waiting; no rating this cycle. *Undo* while reviews are open.
  - **Excluded**: not in this cycle (resigned). **Published**: results are out.
- **Actions** (the (i) on the Actions header explains them):
  - **No reviewer** (Natcha, Apichart, Lalita: their manager left) → *Assign reviewer* (pick Nattaya to write it yourself in My team).
  - **Late** → *Remind*, or *Extend* with a reason (saved; see Rungnapa).
  - **Stop waiting** → *Close* (one) or *Close N without a review* (everyone waiting), with a reason.
- **Say:** "A missing review is never counted as zero. HR can close people without a review after reminders; they get no rating and see why."

### H4. Chase everyone who still owes a review
- **Where:** Review cycle → **Participation** tab.
- **Show:**
  - One row per reviewer: self review, manager reviews and peer reviews owed, sent of total, %.
  - Tick people (or *Select everyone not done*) → *Remind N people*. The row then shows "Reminded 6 Dec".
- **Say:** "This is per reviewer, the person who has to act; the Reviews tab is per reviewee."

### H5. Spot perception gaps
- **Where:** Review cycle → **Heatmap** tab.
- **Show:** average competency score each person got from themself, their manager and peers, plus the total; red below Good, green above. Filter by department.
- **Say:** "A 5 from themself next to a 2.4 from the manager is a conversation to have before results go out."

### H6. Set the "to work on" line
- **Where:** any profile → What stands out → *Change*.
- **Say:** "It's a per-cycle setting HR owns, so every team is held to the same line. Default 3.5: Good is fine, but not a strength."

### H7. Make ratings fair across managers (step 2: Fairness check)
- **Where:** Review cycle → Fairness check.
- **Show:**
  - **Managers** list on the left: rating gap vs the company (Anan +0.95, Krit −0.72), with how many decisions are waiting. Small teams say "Too few"; the rest "In line".
  - Click a manager: three facts the manager didn't score themself: **goals done** (team vs company), **peers' average**, and **how their own reports rate them** (upward reviews). One line reads them: Anan's team finished fewer goals but got high scores, so they look generous.
  - Decide once: *Correct the scores* or *Keep Anan's scores*, with one reason. Any one person can still be changed ("1 person decided separately").
  - People table: score before → after, and the **rating word** (Great → Good when it changes). The (i) on Rating lists what each word means.
  - **Moved teams** (Pimchanok: Krit, then Ploy) are decided one by one under Krit.
  - **Everyone** tab: every person's score and rating; **Bell curve** tab: the spread.
- **How the suggestion is worked out (Thanakorn example):**
  - Krit's score: goals 3.56 × 70% + competencies 4.00 × 30% = 3.69 (manager review only).
  - Krit's average 2.75 vs company 3.48 = −0.72 (flagged: gap over 0.5, 4+ reviews).
  - Correction shrunk by team size: 0.72 × 9 ÷ (9 + 2) = +0.59 → suggested 4.28.
- **Say:**
  - "Rater bias correction with credibility shrinkage. The system suggests, HR decides, with a reason."
  - "It assumes teams are roughly equal. That's why the card shows goals done: when a team really is weaker, HR keeps the manager's score."
  - "HR decides per manager, because the reason is the same for the whole team. Deciding person by person invites inconsistent calls."

### H8. Calibrate, lock, publish (step 3; the Part 2 requirement)
- **Where:** Review cycle → Calibrate and publish.
- **Steps:**
  1. *Start calibration* is blocked while reviews are missing. Demo shortcut (grey box at the bottom): *Complete missing reviews*.
  2. Every manager sees the calibrated ratings across teams and **signs off**. Show it as Krit: My team → Calibrate. Demo shortcut (grey box at the bottom): *Sign off for every manager*. *Lock calibration* stays greyed out until everyone has signed.
  3. *Lock calibration*: only when every manager signed off and no HR decision is pending. Locked ratings can't change.
  4. *Publish results*: each person sees only their own rating and reasons. Can't be undone.
- **Say:** "No one sees their own result until calibration is locked and HR publishes, and that's enforced in the database, not just hidden in the screen."

### H9. See patterns across the company
- **Where:** Dashboard.
- **Show:**
  - **Next** bar at the top: the review cycle's next step, from HR's home.
  - **9-box:** performance (final score) across, **potential** (the manager's Low / Medium / High) up. Click a box → "Showing: Core (5)" and the list shows only those people, each with the reason. *Show everyone* or click the box (✕) again to go back. Search the list by name or department.
  - **Boxes:** Stars, High performers, Trusted experts, Rising, Core, Steady, Held back, Needs support, Underperforming.
  - People not on the grid yet are counted in the note (review missing, no reviewer, potential not rated).
  - **Check-in mood** per quarter (from the mood picked when a one-to-one is logged) and **Rating spread** as a bell against the guide curve 10/20/40/20/10 (shown, never enforced). Explanations sit behind each (i).
- **Say:** "Goals done isn't an axis because goals already make up 70% of the score. It stays on each person as evidence."

### H10. Start the next cycle
- **Where:** after publishing, the Next bar says *Start the next cycle* (or go to `/hr/cycles/new`).
- **Do:** check the dates (they follow last year's), open *Rules* if you want to change the 70/30 split, the "to work on" line, the 90-day rule or the fairness thresholds → *Create cycle*.
- **Then:** Review cycle shows the stage panel: *Open goal setting* (people add goals) → *Start reviews* (self, manager, peer and upward reviews open; peers are picked automatically).
- **Say:** "Only one open cycle at a time, so there's never a question of which cycle a goal belongs to."

### H11. Rank or leave someone out
- **Where:** Review cycle → Reviews → *Ranking* on a row (before calibration).
- **Do:** pick *Review and rank*, *Review, but don't rank* (new joiner, long leave) or *Leave out of this cycle* (resigned), with a reason.
- **Show:** the row gets a *Not ranked* badge or moves to *Excluded*; the change is in the audit log.
- **Say:** "Nobody is silently counted as zero: they're either rated, or out with a reason."

### H12. How a manager's team sees them
- **Where:** People → Krit (anyone with reports) → *How their team sees them* on the right.
- **Show:** the average for each of the 5 questions and "N of M reports answered". Fewer than 3 answers: no averages.
- **Say:** "HR sees it during the cycle; the manager only after results are out, never who said what."

### H13. Reset the demo
- **Where:** Review cycle → Calibrate and publish → *Reset demo data*.

---

## 2. Manager scenarios (View as → Krit Wongsakul)

### M1. See what I owe
- **Where:** My team.
- **Show:** the list of people with filters (Everyone / Needs your review / Self review missing / You've reviewed), the badge in the menu, and goals waiting for approval.

### M2. Agree a goal
- **Where:** My team → goals to agree (Nuttapong proposed one).
- **Do:** *Agree* or *Ask for a change* with a note.
- **Say:** "A goal only counts once the manager agrees it. If the employee edits it, it comes back for approval."

### M3. Remind someone to do their self review
- **Where:** My team → *Remind* next to Chanin (or remind everyone missing).
- **Say:** "Chanin sees it on their home page: 'Krit reminded you on (date)'."

### M4. Write a review
- **Where:** My team → a person (try Thanakorn).
- **Show:**
  - Each goal and competency: 1–5 plus a comment. The reviewee's own score and the peers' anonymous average are shown on each item.
  - A 1 or a 5 needs a comment.
  - **Potential** (Low / Medium / High) next to the evidence: past results trend, goals this year, learning, peers' view. Required to submit.
  - **Self-review rule:** you can't submit until their self review is in, or the self-review deadline (7 days before the review deadline) has passed. Save a draft meanwhile.

### M5. Calibrate
- **Where:** My team → Calibrate (once HR starts calibration).
- **Do:** compare ratings across teams → *Sign off*.

---

## 3. Employee scenarios

### E1. Where am I and what's next (View as → Chanin)
- **Where:** My performance.
- **Show:**
  - The step tracker (goals → meet → review → wait → result) and the one next thing to do.
  - The reminder from Krit.
  - Goals by status.
  - One-to-ones by month (log one).
  - Who you work with.

### E2. Self review
- **Where:** My performance → the next-step card.
- **Show:** one question per screen, plain words (Poor … Excellent), save and finish later, send to my manager.

### E3. Peer reviews
- **Where:** My performance → *Peer reviews to do*.
- **Show:** teammates picked automatically (up to 3 people review each person); competencies only.
- **Say:** "It's anonymous: they and their manager only see the average, and only once 2 or more peers answered. It doesn't change their score."

### E4. Review my manager (View as → Chanin)
- **Where:** My performance → *Review your manager*.
- **Show:** 5 questions (clear goals, support, feedback, fairness, openness), 1–5 with an optional example; a 1 or a 5 needs one. Save a draft or send.
- **Say:** "Anonymous and averages only, with at least 3 answers. It doesn't change anyone's score."

### E5. See my result (after H8 publish; View as → Thanakorn)
- **Where:** My performance → result card.
- **Show:** my rating and reasons; no ranking against colleagues.

---

## 4. Questions you'll likely get

| Question | Answer |
|---|---|
| What counts in the score? | Goals 70% (rated 1–5, weighted by priority) + competencies 30%, from the **manager's** review only. Then fairness adjustments, then calibration. |
| Why show self and peer scores at all? | To compare: a big gap is a conversation, not a score change. |
| How do you stop a harsh or lenient manager? | The fairness board compares each manager's average with the company's and suggests a shrunk correction; HR decides, with a reason. Then managers calibrate together. |
| Is potential a prediction? | No. The manager rates it next to the facts (results trend, goals, learning, peers) and explains it in calibration. It never changes the score. |
| What if a manager leaves? | Their people show "No reviewer"; HR assigns the manager's manager. Calibration can't start until it's fixed. |
| What about someone who just joined? | Under 90 days: reviewed, not ranked, so they're not compared with a full year. |
| Can an employee see someone else's result? | No. Enforced in the database (row-level security), not just hidden in the screen. |
| Can a manager find out who rated them low? | No. Upward answers are only shown as averages, only with 3 or more answers, and only after results are out. HR can't open individual upward reviews either. |
| Is anything decided by AI? | No. Summaries and suggestions come from fixed rules, and every number shows how it was worked out. |

---

## 5. Not in the app yet (be ready to say so)

- **Peers chosen by hand:** peers are teammates, picked automatically. Choosing or approving peers is in `docs/roadmap.md`.
- **Email or chat notifications:** reminders show inside the app only.
- **Real AI summaries:** summaries come from fixed rules, behind one function so a model could replace it later.

Rules reference: `docs/roadmap.md`, section 3.
