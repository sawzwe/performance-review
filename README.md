# Performance Review

A working prototype of a performance management + review feature, built for the Gofive **empeo Product Engineer** take-home exam.

**The question it answers:** how do we make annual reviews fair across a whole organisation, and see who the real high and low performers are?

- **Performance management (all year):** goals with weights, priorities and estimates; 1:1 check-ins with mood and blockers.
- **Performance review (once per cycle):** self-review, manager review, then a **fairness engine** that detects managers who rate too high or too low, suggests an adjusted score, and lets HR decide with a reason.
- **Messy reality handled:** late managers (remind / extend), a manager who left mid-review (reassign), mid-cycle transfers (both managers, weighted by months), new joiners (reviewed, not ranked), people who left (excluded), late goals (allowed with a reason), and nobody ever counted as zero.

> Demo data is fictional ("Lotus Ridge Co."). Not affiliated with or endorsed by Gofive.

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

Run `supabase/setup.sql` once in the Supabase **SQL Editor** (it is `migrations/0001_schema.sql` + `migrations/0002_demo_data.sql`).
HR can reset the demo data from the app (Overview > Reset demo data).

Demo accounts (password `Demo@2026`): `nattaya@lotusridge.test` (HR), `krit@lotusridge.test` (harsh manager), `anan@lotusridge.test` (lenient manager), `siriporn@lotusridge.test` (late manager), `thanakorn@lotusridge.test` and `pimchanok@lotusridge.test` (employees).

## Checks

```bash
npm run check      # typecheck + lint + unit tests
```

`tests/rls-check.sql` and `tests/local-db.sh` test the security rules against a local Postgres.

## Architecture

Feature folders, each with the same layers: `actions.ts` (validate, auth, call service) → `service.ts` (business logic) → `repo.ts` (the only code that talks to Supabase), plus pure, unit-tested `engine.ts` / `health.ts` / `summary.ts`. An ESLint rule stops pages from importing repositories. Access is enforced three times: `src/proxy.ts`, `requireRole()` in layouts/pages, and Postgres row-level security.

```
src/
  app/            routes only (thin)
  features/       cycles · reviews · fairness · goals · check-ins · results · people · auth
  shared/         supabase clients · auth (DAL) · env · i18n · ui
supabase/         migrations + setup.sql
scripts/          generate-seed.ts (deterministic demo data)
docs/             ai-log.md, part2-answers.md
```

See `docs/` for the design notes and the AI log.
