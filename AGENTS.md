# AGENTS.md — guide for AI coding agents (and humans)

Read this first. It tells you what this project is, how it is organised, and the
rules every change must follow. Details live in `docs/`.

## What this is

A zero-touch student onboarding and engagement engine (Alcovia take-home).
A student enters on a Razorpay payment or an admin trial, the parent gets a secure
form link, then the app link, then the student answers adaptive questions in the
app. Reminders respect IST quiet hours (08:00–20:00), failures fall back to other
channels, and staff use an admin panel to watch and step in.

- Design (diagrams + notes): Eraser file "Alcovia Onboarding Engine – System Design", sections 01–08
- Every table and column in plain language: `DATABASE_TABLES.md`
- Every assumption (A1, A2…): `ASSUMPTIONS.md`

## Repository map

```
shared/   Stages, statuses, setting shapes, API types — used by server AND web
server/   Node.js + TypeScript (no build step), Express API + job worker, Sequelize + MySQL
web/      React + Vite: admin panel, parent form, demo simulators
docs/     ARCHITECTURE.md, CONVENTIONS.md, HOW-TO.md
```

Two server processes from one codebase: `server/src/api.ts` (HTTP) and
`server/src/worker.ts` (runs due jobs). The API never sends messages; the worker does.

## Commands (run from the repo root)

| Command | Does |
|---|---|
| `npm install` | Install all workspaces |
| `npm run db:create` | Create the MySQL database from `server/.env` |
| `npm run db:migrate` / `db:rollback` / `db:reset` | Run / undo / redo migrations |
| `npm run db:seed` | Load demo data (idempotent) |
| `npm run dev:api` | API on http://localhost:4000 (health: `/api/health`) |
| `npm run dev:worker` | Job worker |
| `npm run dev:web` | Web app on http://localhost:5173 |
| `npm test` | Server unit tests (`node --test`) |
| `npm run test:e2e` | The whole student journey on a fresh `alcovia_e2e` database (real API + worker, fast-forwarded clock) |
| `npm run typecheck` | TypeScript check for shared, server and web — must pass |

## Golden rules (do not break these)

1. **One rule, one place.** Business rules are decided only by their policy function:
   `getReminderPolicy(stage)`, `getQuietHoursFor(recipient)` + pure `nextAllowedTime(time, window)`,
   `getChannelOrder(recipientType, messageType)`. Never read those settings anywhere else.
2. **Time comes from `clock.now()`** (`server/src/core/clock.ts`), never `new Date()` /
   `Date.now()` in business logic — the demo fast-forwards this clock.
3. **Store UTC.** Sequelize runs with `timezone: '+00:00'`. Convert to IST only for quiet
   hours and display. The one exception is `study_logs.log_date` (an IST calendar date).
4. **Transactions:** use `sequelize.transaction(async t => …)` and pass `{ transaction: t }`
   to EVERY query inside it.
5. **Stage changes only through `moveStudentToStage()`** (modules/students) — it locks the
   row, checks the expected current stage, writes history and swaps jobs in one transaction.
6. **Idempotency is enforced by the database:** UNIQUE keys on enrollment events,
   `scheduled_jobs.dedupe_key`, `notifications.idempotency_key`. Catch
   `UniqueConstraintError` as "already done", never delete the constraint.
7. **Save before sending.** A notification row (+ its detail row) is committed before
   the provider is called. A row stuck in `SENDING` is never resent blindly.
8. **Raw SQL only with replacements:** `sequelize.query(sql, { replacements })` —
   never put values into SQL with `${…}`. Pass every date as `sqlUtc(date)`
   (`server/src/database/sql.ts`): a raw `Date` replacement is written in local time.
9. **Schema changes = a new migration file** in `server/src/database/migrations/`.
   Never edit an applied migration, never use `sequelize.sync()`.
10. **Fixed value lists live in `shared/src/statuses.ts` / `stages.ts`** and are stored as
    VARCHAR. Adding a value is a code change there, not a migration.
11. **Names explain themselves.** Foreign keys say their role (`assigned_cro_id`,
    `granted_by_staff_id`). Every table has `id`, `created_at`, `updated_at`
    (append-only logs: no `updated_at`). See `docs/CONVENTIONS.md`.
12. **Keep docs in step.** If you add a table, column, setting, job type or rule, update
    `DATABASE_TABLES.md` / `docs/` / `ASSUMPTIONS.md` in the same change.

## Where to put new code

Server features live in `server/src/modules/<feature>/` with the same files every time:

```
<feature>.routes.ts      HTTP: URL → handler → response (no database access here)
<feature>.validator.ts   express-validator rules for the request
<feature>.service.ts     business rules
<feature>.repository.ts  database access: Sequelize models + raw SQL
```

Request → route → validator → service → repository → MySQL. Mount new routers in
`server/src/http/routes.ts`. Models are shared in `server/src/models/` (import from
`#models/index.ts` so associations are loaded).

Step-by-step recipes (new module, migration, setting, job type, channel, stage,
payment gateway, per-parent quiet hours…): `docs/HOW-TO.md`.

## Before you finish a change

- `npm run typecheck` passes
- `npm test` passes, and new rules have a unit test
- Docs updated (rule 12)
