# Architecture

The full design (with diagrams) is in the Eraser file
"Alcovia Onboarding Engine – System Design" (sections 01–08). This page is the
code-level map of that design.

## 1. The pieces

| Piece      | Where                  | Job                                                                                                                                                              |
| ---------- | ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| API server | `server/src/api.ts`    | Receives webhooks (Razorpay, provider status) and requests (admin panel, parent form, student app). Saves to MySQL and schedules jobs. **Never sends messages.** |
| Job worker | `server/src/worker.ts` | Every few seconds claims due jobs (`SELECT … FOR UPDATE SKIP LOCKED`) and runs them: sending messages, reminders, escalations, reconciliation.                   |
| MySQL      | `server/src/database/` | Single source of truth. Restart-safe: every pending thing is a row.                                                                                              |
| Web app    | `web/`                 | Admin panel, parent form (`/onboard/:token`), demo simulators.                                                                                                   |
| Shared     | `shared/src/`          | Stages, statuses, setting shapes, API types used by both sides.                                                                                                  |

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

| Module                 | Responsibility                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Phase |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- |
| `system`               | Health check                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | 1 ✅  |
| `settings`             | Read / validate / write `system_settings`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | 1 ✅  |
| `enrollment`           | Razorpay webhook (signature check), grant trial, `enroll()`; payment reconciliation in Phase 3                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | 2 ✅  |
| `students`             | `startOnboarding()`, `moveStudentToStage()`, stage entry jobs, CRO assignment, admin list/detail                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | 2 ✅  |
| `parent-form`          | Secure links (2 ✅); public view + submit: one transaction saves answers, closes the link, sets the student phone and moves the stage (4 ✅)                                                                                                                                                                                                                                                                                                                                                                                                                                       | 2 / 4 |
| `scheduler`            | Create jobs, claim with SKIP LOCKED (`claimDueJobs`), `runJob` safety checks and retries, handler registry (Phase 3 ✅); `getReminderPolicy()`                                                                                                                                                                                                                                                                                                                                                                                                                                     | 3     |
| `notifications`        | Send handler (save before send), retry and fallback jobs, delivery status, mock providers, stuck-send recovery, `getChannelOrder()`                                                                                                                                                                                                                                                                                                                                                                                                                                                | 3 ✅  |
| `templates`            | Fill `{{placeholders}}` (missing value = error), per-channel rendering, SMS parts, WhatsApp slots                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | 3 ✅  |
| `escalations`          | `openEscalation()`: one OPEN per student and reason, CRO alert job                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | 3 ✅  |
| `student-app`          | App link (signed, no table), download page tap → `app_downloaded_at`, student login (first login → stage 4), student bearer token                                                                                                                                                                                                                                                                                                                                                                                                                                                  | 4 ✅  |
| `onboarding-questions` | Student side: next question, answer (checked, pruned), finish → ACTIVE. Admin side: versions, one draft at a time, save, publish (blocked by `validateQuestionSet`), audit. Rule engine is pure in `shared/src/question-rules.ts`                                                                                                                                                                                                                                                                                                                                                  | 5 ✅  |
| `admin`                | Pipeline (count per stage, waiting over a day, escalated, paused) and Needs attention (open/overdue escalations, failed jobs, unconfirmed messages, failed enrollments), per CRO (6 ✅). Staff actions (`staff-actions.service.ts`): pause / resume, resend, move forward one stage, close, reassign CRO, resolve escalation, retry failed job, confirm an unconfirmed message — each change and its `staff_audit_log` row in one transaction (6 ✅). Settings page (`PUT /api/admin/settings/:key`: zod-checked, audited old → new, applies to the next job) and audit log (6 ✅) | 6     |
| `auth`                 | Staff login (httpOnly cookie), `requireStaff` middleware                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | 2 ✅  |
| `engagement`           | Study logs (app API), daily 7 PM check (`DAILY_ENGAGEMENT_CHECK`), Study habit on the student page; rule is pure in `shared/src/engagement-rules.ts` (7 ✅). Sessions: tables only                                                                                                                                                                                                                                                                                                                                                                                                 | 7     |
| `dev-tools`            | Razorpay payment simulator (2 ✅), fast-forward clock and provider failure switches and status simulation (3 ✅), student-app simulator later; test mode only                                                                                                                                                                                                                                                                                                                                                                                                                      | 2+    |

## 4. Policy functions — one rule, one place

| Rule                                           | Function                                      | File                                         |
| ---------------------------------------------- | --------------------------------------------- | -------------------------------------------- |
| Interval, max reminders, recipients per stage  | `getReminderPolicy(stage)`                    | `modules/scheduler/reminder-policy.ts` ✅    |
| Which allowed-hours window applies to a person | `getQuietHoursFor(recipient)`                 | `core/quiet-hours.ts` ✅                     |
| Move a time into a window (pure)               | `nextAllowedTime(time, window)`               | `core/quiet-hours.ts` ✅                     |
| Channel order for a message                    | `getChannelOrder(recipientType, messageType)` | `modules/notifications/channel-policy.ts` ✅ |
| Stage list and allowed moves                   | `STAGES`, `ALLOWED_MOVES`, `canMove()`        | `shared/src/stages.ts` ✅                    |

Settings each function reads: `shared/src/settings.ts` (`SETTING_KEYS`, defaults);
validation: `server/src/modules/settings/settings.schemas.ts`.

## 5. Time

- `clock.now()` = real time + `test_clock_offset_seconds` (test mode only). The API
  refreshes the offset per request, the worker per tick. Fast-forward = change the offset.
- **Reset** (offset back to 0) also moves the recurring jobs back: waiting daily/stuck-send
  checks planned more than a day ahead are cancelled, finished ones set in the fast-forwarded
  future give their date keys back, and the next runs are planned from real time. Study nudges
  already sent for a fast-forwarded date are not sent again for that date (they keep their key).
- Everything is stored in UTC. Quiet hours are checked in the window's timezone
  (`Asia/Kolkata`). The window is `[start, end)`: 20:00 exactly is outside.

## 6. How a student moves (target flow)

1. Enrollment event saved (UNIQUE source + reference) → parent found by phone or created →
   student created in `PARENT_FORM_PENDING` with a CRO (fewest onboarding students) →
   form link row → jobs: `SEND_PARENT_FORM_LINK` (now) and `SEND_NOTIFICATION` /
   `CRO_NEW_STUDENT` (CRO's allowed hours). All one transaction (`enrollment.service.ts`).
   Reminder 1 is scheduled by the sender after the first message reaches the parent (A56).
2. Reminder job → one send job per recipient; each send applies its person's quiet hours when it runs.
3. Send job → notification row + detail row saved → provider called → status webhooks.
4. Form submitted → `APP_INSTALL_PENDING` (cancel form reminders, send app link).
5. First login seen by the server → `IN_APP_ONBOARDING`. Last question → `ACTIVE`.

Each move happens inside `moveStudentToStage()` in one transaction.

## 7. The worker (modules/scheduler)

Each tick (`runDueJobs`):

1. `is_automation_enabled` off → do nothing; jobs wait.
2. `claimDueJobs` — one short READ COMMITTED transaction:
   abandoned jobs (RUNNING, lock expired) first, then due jobs (PENDING, `run_at <= clock.now()`),
   `SELECT … FOR UPDATE OF job SKIP LOCKED`, then mark them RUNNING with a lock.
   Paused students' jobs are skipped with `NOT EXISTS` (a JOIN would lock every due row —
   see the comment in `scheduler.repository.ts`). Verified: 3 workers on 40 jobs → 15/15/10, no overlap.
3. `runJob` — generic checks before any handler: student exists, not closed, still in
   `expected_student_stage` (else CANCELLED). No handler for a type → put back for 5 minutes.
4. Handler returns `done` / `skipped` / `rescheduled` (quiet hours; no attempt used).
   A thrown error → retry after 1, 2, 4 min until `max_attempts`, then FAILED.

`run_at` is app time (moves with fast-forward); `locked_until` is real database time,
so fast-forwarding never makes a running job look abandoned.

## 8. Sending one message (modules/notifications)

`SEND_NOTIFICATION` job = one message to one person. Its payload
(`send-payload.ts`) says the template, recipient type and where it is in the chain.

1. **Quiet hours, checked when it runs:** outside the window → `rescheduled` to the next
   allowed time + 0–30 min spread (`morningSpreadMinutes`).
2. **Channel:** `getChannelOrder()` from `channelIndex` on, skipping channels the person
   can't get (no email, invalid number, bounced email, no template for that channel).
3. **Save before send:** notification row + detail row committed as `SENDING`, with
   `idempotency_key = <rootKey>|<channel>|try<N>`. A re-run hits the UNIQUE key and reads
   the saved row instead of sending (verified: re-running sent jobs creates nothing).
4. **Provider call.** Exception / timeout → `UNCONFIRMED`, never resent.
5. **Outcome:** accepted → done (mocks also report DELIVERED). Failed →
   `scheduleNextTryAfterFailure`: temporary + retries left → `RETRY_NOTIFICATION` job
   after 1, 5, 15 min; permanent or retries used up → `SEND_NOTIFICATION` on the next
   channel now. A permanent SMS failure marks the parent's phone INVALID, a bounce marks the
   email BOUNCED (a WhatsApp "not on WhatsApp" does not block the number).
6. **No channel left** (after a failure, or the person's contacts are blocked) →
   `openEscalation(ALL_CHANNELS_FAILED)`. Never for CRO alerts (no alert about the alert).
   The first form link is split into a phone part and an email part (`groupKey`): a part
   escalates only if it is the last one still trying and no part reached the parent.

Delivery updates (`applyDeliveryStatus`): idempotent by `provider_event_id`, forward only
(`DELIVERY_STATUS_RANK`), and a late FAILED / BOUNCED falls back like a send-time failure.

`RECOVER_STUCK_SENDS` runs every 5 minutes: SENDING for 5+ real minutes → ask the
provider → otherwise `UNCONFIRMED` (Needs attention). Each run schedules the next with the
key `after:<its job id>`; the worker adds one if none is waiting — at start-up and again every
~2 minutes, so a recurring job removed by a database reset comes back without a restart.

## 9. Stage reminders (modules/scheduler)

- `reminder-plan.ts` (pure, tested): the stage's main recipient (parent in stages 1–2,
  student in stage 3), the message per stage and person, the escalation reason per stage.
- The chain: the first message's send to the main recipient schedules `STAGE_REMINDER` #1
  one interval after its **real send time** (`runAfterSend`). Each reminder fans out to the
  policy's recipients; its send to the main recipient schedules the next. Stage 3 has no
  first message, so #1 is scheduled on entry (`buildStageEntryJobs`).
- Reminder N > `max_reminders` → `openEscalation(<stage reason>)` — one interval after the
  last reminder (A73) — which cancels the student's waiting `STAGE_REMINDER` jobs (A74).
  A reminder that finds an open escalation for its stage is skipped.
- Leaving the stage cancels everything that expected it (`moveStudentToStage`).

Verified live: link → reminders 1, 2, 3 (parent + CRO each, same form link) → one
`PARENT_FORM_NOT_SUBMITTED` escalation and CRO alert.

## 10. Stages 2 → 3 → 4 (parent form, app link, first login)

1. **Form submit** (`POST /api/onboard/:token`, public): link row locked; answers saved
   (UNIQUE student_id); link closed; student phone and name set;
   `moveStudentToStage(PARENT_FORM_PENDING → APP_INSTALL_PENDING)` — one transaction. Leaving a
   stage also closes that stage's open escalation (`resolveEscalationsForLeftStage`).
2. **App link** (`SEND_APP_LINK` → `fanOutFirstMessage`): parent phone + parent email +
   student phone, one group; parent is the main recipient for reminders. The link opens our
   download page `/app/:studentId/:token` (signed with the student id, no table). Opening it
   records nothing — WhatsApp / email scanners open links for previews — the **tap** on
   Download records `app_downloaded_at`, then the browser goes to `APK_DOWNLOAD_URL`.
3. **First login** (`POST /api/student-app/login`, what the app calls): phone + one-time code
   (test mode: `DEMO_STUDENT_OTP`). First login → `first_login_at` and
   `moveStudentToStage(APP_INSTALL_PENDING → IN_APP_ONBOARDING)` in one transaction; the
   install itself is invisible (APK outside the Play Store), so the first login is the proof.
   Returns a student bearer token (audience `student-app`, refused by admin routes).

## 11. Adaptive onboarding questions (stage 4)

- **Rules are pure and shared** (`shared/src/question-rules.ts`): `evaluateRule`,
  `visibleQuestions`, `nextQuestion`, `pruneHiddenAnswers`, `checkAnswer`,
  `validateQuestionSet`. The server uses them to decide; the admin editor uses the same
  `validateQuestionSet` to check a draft. Unit-tested with the v1 tree.
- **Next question** = first question in display order whose `show_if_rule` is true and that
  has no answer (A26). The server decides; the app only shows it.
- **Answer** (`POST /api/student-app/onboarding/answers`, student row locked): only the next
  question or one already answered (going back); the value is checked; answers that a change
  hides are deleted, repeatedly, because one drop can hide another question (A29).
- **Finish:** no next question → `onboarding_completed_at` and
  `moveStudentToStage(IN_APP_ONBOARDING → ACTIVE)` (cancels the nudges, closes an
  `ONBOARDING_INCOMPLETE` escalation). After that the answers are read-only.
- **Versions:** the published set is fixed on the student at first login (A27).
- **Editing (admin):** `POST /api/admin/question-sets/drafts` copies the live set into a draft
  (one draft at a time); `PUT …/:id` replaces a draft's questions (saving with problems is
  allowed); `POST …/:id/publish` is refused while `validateQuestionSet` finds problems, then
  archives the old set and logs `PUBLISH_QUESTION_SET`. Published sets are never edited (A27):
  students' answers point at their questions. The editor runs the same validation live and has
  a "try the flow" preview built on `nextQuestion`.
- **Rules without JSON:** `RuleBuilder.tsx` — "Always show" or "Show only when…", then rows of
  _earlier question · is / is not / is one of · answer_ (dropdowns and tick-boxes from that
  question's options), matched by ALL or ANY. It writes the same rule shape the engine reads;
  `describeRule()` shows it in plain English everywhere.

## 12. Stage 6 — ongoing nudges (study logs)

- **Logging** (`POST /api/student-app/study-logs/today`, ACTIVE students): one `study_logs` row per
  IST day (UNIQUE student + date), entries per subject; saving again the same day replaces them.
  Counts as app activity (`last_active_at`).
- **Daily check** (`DAILY_ENGAGEMENT_CHECK`, 19:00 IST, one job for everyone): for each ACTIVE,
  not paused student, `missedDaysInARow` (days before they became active don't count) →
  `decideEngagementAction` (numbers and check time from `getStudyNudgePolicy()`, editable in
  Settings → Study nudges; defaults): 1 → nudge student, 2 → nudge parent, 3+ and no app activity for 3
  days → `openEscalation(REPEATED_INACTIVITY)`, 3+ but using the app → nudge student. Nudges are
  normal send jobs keyed `STUDY_LOG_NUDGE:student:<id>:<date>` (one per student per day). Each
  run schedules the next day's (key by IST date); the worker adds one if none is waiting (at start-up
  and every ~2 minutes). A check that runs late (worker down, clock jumped past 7 PM) judges the
  day it was scheduled for (`job.run_at`), so it never counts the next day as missed too.
- Verified with fast-forward: 14 Dec parent / student nudges, 15 Dec, 16 Dec → CRO escalation
  for the student with no logs and no app activity.

## 13. End-to-end test

`npm run test:e2e` (`server/e2e/full-journey.e2e.ts`) creates a fresh `alcovia_e2e` database,
migrates, seeds, starts the real Express app on a random port and drives the real worker code
(`runDueJobs`) while moving time with the same clock offset as the demo. It refuses to run against
a database whose name does not end in `_e2e`. Covered: duplicate payment; form link on WhatsApp +
email and CRO alert; reminder 1 four hours after the real send; form submit (and double submit);
app link to parent and student; download tap; first login; adaptive questions to ACTIVE; study log;
7 PM nudge; three reminders held out of quiet hours then a CRO escalation; WhatsApp → SMS fallback;
pipeline, needs attention and an audited staff action.
