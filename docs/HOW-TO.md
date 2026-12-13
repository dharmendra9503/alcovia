# How to … (recipes)

Short, exact steps for the changes this system is designed for. Each one should
touch as few files as listed. Run `npm run typecheck && npm test` at the end.

## Add a server module

1. Create `server/src/modules/<name>/` with `<name>.routes.ts`, `<name>.validator.ts`,
   `<name>.service.ts`, `<name>.repository.ts`.
2. Export a `Router` from the routes file and mount it in `server/src/http/routes.ts`.
3. Add request/response types to `shared/src/api-types.ts`.

## Change the database schema

1. Add `server/src/database/migrations/NNN-what-it-does.ts` with `up` and `down` (SQL).
2. Update the model in `server/src/models/` (and associations in `models/index.ts`).
3. Run `npm run db:migrate`. Update `DATABASE_TABLES.md`.

## Add an admin-editable setting

1. `shared/src/settings.ts`: add the key to `SETTING_KEYS`, its type to `SettingValues`,
   its value to `DEFAULT_SETTINGS`.
2. `server/src/modules/settings/settings.schemas.ts`: add its zod schema.
3. Read it in ONE policy function. Run `npm run db:seed` (adds missing defaults only).

## Change the channel order ("WhatsApp-first with email fallback")

No code: set the `channel_order` setting, e.g.
`{"default": ["WHATSAPP","SMS","EMAIL"], "PARENT_FORM_REMINDER": ["WHATSAPP","EMAIL"]}`.
Keys other than `default` are template keys (`shared/src/statuses.ts` → `TEMPLATE_KEYS`).

## Quiet hours per parent

1. Migration: `ALTER TABLE parents ADD quiet_hours_start CHAR(5) NULL, ADD quiet_hours_end CHAR(5) NULL`.
2. Add both fields to `models/Parent.ts`.
3. Change only `getQuietHoursFor()` in `server/src/core/quiet-hours.ts`: if the recipient is a
   parent with both values set, return `{ start, end, timezone }` from the parent, else the
   global `quiet_hours` setting.
4. Add a test in `server/tests/quiet-hours.test.ts`. Add the fields to the admin parent form.
Scheduler, worker and retries need no change (one send job per recipient).

## Change reminder interval / count for one stage

No code: edit `reminder_policy` for that stage (`interval_hours`, `max_reminders`, `recipients`).

## Add a job type

1. Add it to `JOB_TYPES` in `shared/src/statuses.ts`.
2. Add a handler file in `server/src/modules/scheduler/handlers/` and register it in the
   handler map (Phase 3). Give jobs a `dedupe_key` that names the work uniquely.

## Add a notification channel (e.g. app push)

1. Add it to `CHANNELS` in `shared/src/statuses.ts`.
2. Migration: `notification_push_details` and `notification_template_push_details`
   (own `id`, UNIQUE FK to the parent table) + models.
3. Add a provider in `modules/notifications/providers/push/` implementing the provider
   interface (+ a mock). Add it to the channel order setting where wanted.

## Add a payment gateway (e.g. Stripe)

1. Insert an `enrollment_sources` row (`code = STRIPE`, `source_type = PAYMENT`) — add it
   to the seeder too.
2. Add `stripe.ts` next to `modules/enrollment/razorpay.ts`: verify the signature, parse the
   event into `{ referenceId, details }`.
3. Add a route `POST /api/webhooks/stripe` that calls `enroll({ sourceCode: 'STRIPE', … })`
   — the same function Razorpay and trials use. Duplicates are already blocked by the
   UNIQUE key; student creation, CRO assignment and first jobs come for free.

## Add a stage

1. `shared/src/stages.ts`: add to `STAGES`, `STAGE_LABELS`, `ALLOWED_MOVES` (and
   `WAITING_STAGES` if reminders apply). No migration (`current_stage` is VARCHAR).
2. Add its entry jobs in `server/src/modules/students/stage-entry-jobs.ts`
   (`buildStageEntryJobs`) — leaving a stage cancels its waiting jobs automatically. Add its
   `reminder_policy` entry if it waits on someone.

## Stop all automation now

Set `is_automation_enabled` to `false` (the worker checks it before every job).
