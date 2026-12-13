# Architecture

The full design (with diagrams) is in the Eraser file
"Alcovia Onboarding Engine – System Design" (sections 01–08). This page is the
code-level map of that design.

## 1. The pieces

| Piece | Where | Job |
|---|---|---|
| API server | `server/src/api.ts` | Receives webhooks (Razorpay, provider status) and requests (admin panel, parent form, student app). Saves to MySQL and schedules jobs. **Never sends messages.** |
| Job worker | `server/src/worker.ts` | Every few seconds claims due jobs (`SELECT … FOR UPDATE SKIP LOCKED`) and runs them: sending messages, reminders, escalations, reconciliation. |
| MySQL | `server/src/database/` | Single source of truth. Restart-safe: every pending thing is a row. |
| Web app | `web/` | Admin panel, parent form (`/onboard/:token`), demo simulators. |
| Shared | `shared/src/` | Stages, statuses, setting shapes, API types used by both sides. |

```
Razorpay ──webhook──▶ API ──▶ MySQL ◀── Worker ──▶ SMS / WhatsApp / Email providers
Web app  ──REST────▶ API          ▲                        │
Student app ──REST─▶ API          └──── status webhooks ◀──┘ (via API)
```

## 2. Server folders

```
server/src/
├── api.ts, worker.ts      the two processes
├── config/                env.config.ts (server/.env → config.get), db.config.ts (Sequelize, UTC)
├── database/              Sequelize instance, Umzug migrator, migrations/, seeders/
├── models/                28 models + all associations (index.ts)
├── core/                  clock, quiet-hours, token, password, errors, logger
├── modules/<feature>/     routes → validator → service → repository
└── http/                  Express app, route registry, middlewares
```

Import aliases (`server/package.json` → `imports`): `#config/*`, `#core/*`,
`#database/*`, `#models/*`, `#modules/*`, `#http/*`. Shared code:
`@alcovia/shared/<file>.ts`. TypeScript runs directly with
`node --experimental-strip-types`, so only type-erasable syntax is allowed
(no `enum`, no `namespace`, no constructor parameter properties).

## 3. Modules (built phase by phase)

| Module | Responsibility | Phase |
|---|---|---|
| `system` | Health check | 1 ✅ |
| `settings` | Read / validate / write `system_settings` | 1 ✅ |
| `enrollment` | Razorpay webhook, grant trial, payment reconciliation | 2 |
| `students` | `moveStudentToStage()`, stage history, CRO assignment | 2 |
| `parent-form` | Secure links, form page data, submit | 2 / 4 |
| `scheduler` | Create jobs, claim with SKIP LOCKED, job handlers, `getReminderPolicy()` | 3 |
| `notifications` | Send, retry, fallback, status webhooks, providers, `getChannelOrder()` | 3 |
| `templates` | Fill `{{placeholders}}`, template selection | 3 |
| `escalations` | CRO tasks | 3 |
| `onboarding-questions` | Rule engine, next question, answers | 5 |
| `admin` | Pipeline, needs attention, admin actions, audit log | 6 |
| `auth` | Staff login (httpOnly cookie), `requireStaff` middleware | 2 |
| `engagement` | Study logs, sessions, daily checks | 7 |
| `dev-tools` | Fast-forward clock, simulators (test mode only) | 2+ |

## 4. Policy functions — one rule, one place

| Rule | Function | File |
|---|---|---|
| Interval, max reminders, recipients per stage | `getReminderPolicy(stage)` | `modules/scheduler/reminder-policy.ts` (Phase 3) |
| Which allowed-hours window applies to a person | `getQuietHoursFor(recipient)` | `core/quiet-hours.ts` ✅ |
| Move a time into a window (pure) | `nextAllowedTime(time, window)` | `core/quiet-hours.ts` ✅ |
| Channel order for a message | `getChannelOrder(recipientType, messageType)` | `modules/notifications/channel-policy.ts` (Phase 3) |
| Stage list and allowed moves | `STAGES`, `ALLOWED_MOVES`, `canMove()` | `shared/src/stages.ts` ✅ |

Settings each function reads: `shared/src/settings.ts` (`SETTING_KEYS`, defaults);
validation: `server/src/modules/settings/settings.schemas.ts`.

## 5. Time

- `clock.now()` = real time + `test_clock_offset_seconds` (test mode only). The API
  refreshes the offset per request, the worker per tick. Fast-forward = change the offset.
- Everything is stored in UTC. Quiet hours are checked in the window's timezone
  (`Asia/Kolkata`). The window is `[start, end)`: 20:00 exactly is outside.

## 6. How a student moves (target flow)

1. Enrollment event saved (UNIQUE source + reference) → student created in
   `PARENT_FORM_PENDING` → jobs: send form link, notify CRO, reminder 1.
2. Reminder job → one send job per recipient, each `run_at = nextAllowedTime(now, getQuietHoursFor(recipient))`.
3. Send job → notification row + detail row saved → provider called → status webhooks.
4. Form submitted → `APP_INSTALL_PENDING` (cancel form reminders, send app link).
5. First login seen by the server → `IN_APP_ONBOARDING`. Last question → `ACTIVE`.

Each move happens inside `moveStudentToStage()` in one transaction.
