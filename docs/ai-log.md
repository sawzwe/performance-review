# AI log

Every time AI-generated code was wrong or questionable: what happened, how it was caught, and the fix.
This feeds Part 2, question 3. **Add your own hands-on fixes here as you review and test.**

| # | What the AI produced | How it was caught | Fix |
|---|---|---|---|
| 1 | Seed SQL joined goals with `g.idx = substr(item, 2)::int`. For competency codes like `OWN` this tried to cast `"WN"` to a number, because Postgres doesn't short-circuit join conditions. | Loading the seed into a local Postgres failed: `invalid input syntax for type integer: "WN"`. | Compare as text: `g.idx::text = substr(item, 2)`. |
| 2 | A lateral join referenced `v.cs` instead of the lateral alias `x.cs`. | Same local load: `column v.cs does not exist`. | Use the alias. Kept the local DB load as a step before every Supabase change. |
| 3 | First fairness engine only shifted scores by the manager's bias. With a lenient manager who gives almost everyone 5/5, it could not tell who was actually better (ceiling effect), so a person with 1 of 3 goals done still ranked #1. | Running the engine on the demo data and reading the ranking, not just the unit tests. | Added an **evidence check** (rating vs goals actually done) that flags these people for HR, and kept "humans decide". Documented as a known limit. |
| 4 | Goal-health rule treated "past due, but with a reason" as fully OK. | A unit test written from the agreed rule ("late is fine with a reason, but visible") failed. | Explained lateness now shows as *At risk* (visible, not punished). |
| 5 | Pages imported repositories directly, breaking the agreed layering. | An ESLint `no-restricted-imports` rule added for the architecture flagged 20 imports. | Pages now go through each feature's `service.ts`. |
| 6 | `next/font/google` for Inter and Noto Sans Thai. | Production build failed in an offline sandbox (fonts.googleapis.com blocked). | Self-host fonts from npm (`@fontsource`), so builds never need the network. |
| 7 | `Date.now()` used inside a Server Component render for a default date. | React's `react-hooks/purity` lint rule. | Moved to a small `inDays()` helper. |
| 8 | Built every screen (onboarding, HR, manager, employee) in one pass before the flow was agreed. It compiled and passed tests, but the first-run experience was confusing: persona labels like "rates harshly", too many tables, no clear path. | Reviewing it as a user on localhost. | Threw away the UI (kept the tested backend) and rebuilt in reviewed phases, starting with the login screen. Lesson: passing tests ≠ a usable product. |

## How we make sure the submission works

- `npm run check`: TypeScript, ESLint (including the layer rule) and Vitest unit tests for the fairness engine, goal health and auto summary.
- `tests/rls-check.sql`: signs in as each demo role against a local Postgres and checks what they can see and do (employee can't read manager scores, manager can't edit a submitted review, HR can't close a cycle with missing reviews or skip a stage).
- `npm run build` must pass before every push.
- Manual click-through of the main flow as HR, manager and employee on the deployed link.
