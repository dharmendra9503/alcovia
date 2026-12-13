# Conventions

## Database

| Rule | Example |
|---|---|
| Every table has `id INT UNSIGNED AUTO_INCREMENT` | No natural primary keys, no shared-PK detail tables |
| Readable business keys are UNIQUE columns | `enrollment_sources.code`, `system_settings.setting_key` |
| Foreign keys say their role, end in `_id` | `assigned_cro_id`, `granted_by_staff_id`, `fallback_for_notification_id` |
| One-to-one = FK with UNIQUE | `notification_sms_details.notification_id` |
| Booleans start with `is_` | `is_active`, `is_automation_paused` |
| Times end with `_at`, stored in UTC | `expires_at`, `first_login_at` |
| `created_at` + `updated_at` everywhere | Append-only logs (`student_stage_history`, `notification_status_events`, `staff_audit_log`): `created_at` only |
| Fixed value lists are VARCHAR, validated in code | Values in `shared/src/statuses.ts`; the Eraser diagrams show the allowed values as "enum" |
| JSON only when the shape varies or is someone else's data | `raw_payload`, `show_if_rule`, `setting_value`, `form_answers` (fields not fixed yet, A17/A19) |
| Indexes for every hot query | `scheduled_jobs (status, run_at)` etc. |

Migrations: one file per change, `NNN-short-name.ts`, written as SQL inside
`up()` / `down()` (see existing files). Never edit a migration that has run.

## Server code

- **Layers:** routes (HTTP only) → validator (express-validator) → service (rules) →
  repository (Sequelize / raw SQL). Routes never touch models.
- **Errors:** throw `AppError` helpers from `#core/errors.ts`
  (`badRequest`, `notFound`, `conflict`, `gone`). Unknown errors become 500s.
- **Transactions:** `await sequelize.transaction(async t => { …, { transaction: t } })`.
  Pass `t` to every query inside, including raw `sequelize.query`.
- **Raw SQL:** only for job claiming, guarded stage moves, reports and migrations —
  always with `replacements`.
- **Time:** `clock.now()` for business time; `clock.realNow()` only for logs.
- **Logging:** `logger.info('area.event', { ids… })` — one JSON line per event. No PII
  beyond ids in logs.
- **Imports:** aliases with the `.ts` extension (`#core/clock.ts`); shared via
  `@alcovia/shared/stages.ts`.
- **TypeScript:** strict, type-erasable syntax only (no `enum` — use `as const` objects).
- **Tests:** `server/tests/*.test.ts` with `node:test` + `node:assert/strict`.
  Every policy function and every tricky rule gets a test.

## Web code

- Styling: **Tailwind CSS** with our own components in `web/src/components/` (no UI kit).
  To be set up when the real screens are built; `web/src/styles.css` is temporary.
- All server calls go through `web/src/api/client.ts`.
- Pages in `web/src/pages/<area>/`, shared components in `web/src/components/`.
- Use labels from `shared` (e.g. `STAGE_LABELS`) instead of repeating text.

## Settings

- A new admin-editable value = key + type + default in `shared/src/settings.ts`,
  schema in `server/src/modules/settings/settings.schemas.ts`, read by exactly one
  policy function. Seeds pick up the default automatically.
- Infrastructure values (ports, secrets, URLs) go in `server/.env`, not in settings.

## Docs

Any new table, column, setting, job type, status or rule updates
`DATABASE_TABLES.md`, `docs/`, and `ASSUMPTIONS.md` (if it is an assumption) in the
same change.
