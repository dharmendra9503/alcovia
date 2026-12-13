# Alcovia Onboarding Engine – Assumptions

Every assumption made where the brief is unclear, organised by phase.
The brief asks for these to be written down; the final list goes into the README.

**Status:** `Agreed` = decided together · `Proposed` = waiting for your OK

---

## Phase 0.01 · System Architecture

| # | Assumption | Status |
|---|---|---|
| A1 | Production providers are Razorpay (payments), MSG91 (SMS), WhatsApp Cloud API (WhatsApp) and Amazon SES (email, with delivery events via Amazon SNS). In the demo build they are replaced by mocks behind the same interface. | Agreed |
| A2 | The Alcovia Student App (Android) already exists. For the demo, its first login and onboarding answers are simulated through the same API it would call. | Agreed |
| A3 | All three messaging providers report delivery results back through status webhooks. | Agreed |
| A4 | A Razorpay webhook can be missed, so the Job Worker reconciles recent captured payments with Razorpay every few minutes. | Agreed |
| A5 | All times are stored in UTC; quiet hours are always evaluated in IST (`Asia/Kolkata`), wherever the server runs. | Agreed |

## Phase 0.02 · Database Schema

### People

| # | Assumption | Status |
|---|---|---|
| A6 | The Razorpay checkout collects parent name, parent phone, parent email and student name, and sends them in the webhook (payment "notes"). For a trial, the admin enters the same details. | Agreed |
| A7 | One parent can have more than one child in the program, so parents and students are separate tables. | Agreed |
| A8 | A new student is assigned automatically to the active CRO with the fewest open students; an admin can reassign. | Agreed |
| A9 | Only the student's mobile number is collected (optional); no student email. | Agreed |
| A10 | Admins and CROs are both staff users with a role; they log in to the same admin panel. | Agreed |

### General

| # | Assumption | Status |
|---|---|---|
| A18 | Data volume stays within INT range: all IDs are `INT UNSIGNED` (about 4.29 billion rows per table), enough even at 10x students. | Agreed |

### Enrollment and pipeline

| # | Assumption | Status |
|---|---|---|
| A11 | More payment gateways may be added later, so enrollment sources are rows in a table, not a fixed list in code. | Agreed |
| A12 | A trial request gets its ID when the admin opens the "Grant trial" form, so double-clicking Submit sends the same ID and starts onboarding only once. | Agreed |
| A13 | A payment from a student who is already enrolled (e.g. a renewal) is stored as `IGNORED` and shown in the admin panel; it does not restart onboarding. | Agreed |
| A14 | The parent form link expires after 7 days. | Agreed |
| A15 | Every reminder reuses the same link until it expires; after expiry the next reminder carries a fresh link. | Agreed |
| A16 | The link is single-use: after submission it shows "Already submitted"; later changes go through the CRO. | Agreed |
| A17 | The brief does not define the parent form's fields, so answers are stored as JSON (`parent_form_submissions.form_answers`) and the fields can change without a table change. The demo uses sample fields (student name, student phone, class/grade, school, city, consent). The student phone, if given, is copied to `students.phone` because notifications read it from there. | Agreed |
| A19 | If the form later collects important or large data that needs searching, reporting or validation (e.g. medical details, academic history), that data moves to its own table with proper columns instead of staying in the JSON. | Agreed |

### Scheduling and notifications

| # | Assumption | Status |
|---|---|---|
| A20 | Each channel has its own rules: Indian SMS needs a DLT-registered sender ID and template ID (TRAI), and WhatsApp business messages must use Meta-approved templates. So each channel stores its own details in its own table (`notification_<channel>_details`). | Agreed |
| A21 | Some jobs are not about one student (e.g. Razorpay reconciliation, the daily engagement check), so `scheduled_jobs.student_id` is nullable. | Agreed |
| A22 | A failed send is retried 3 times on the same channel, waiting 1 min, 5 min, then 15 min, before falling back to the next channel. | Agreed |
| A23 | A worker locks a job for 5 minutes while running it; if the worker crashes, the lock expires and another worker picks the job up. | Agreed |
| A24 | The exact content sent is stored in the channel detail table, because templates can be edited later but history must show what was really sent. | Agreed |
| A25 | Default fallback order is WhatsApp → SMS → email (most Indian parents read WhatsApp first). The order is configurable from the admin panel. | Agreed |

### Onboarding questions

| # | Assumption | Status |
|---|---|---|
| A26 | Question rules (`show_if_rule`) use a simple JSON format: `equals`, `not_equals`, `in`, combined with `all` / `any`. Admins build them from dropdowns; no free-form code. (v1: rules are entered as JSON in the admin panel and validated before publishing; the dropdown builder is v2, see A79.) | Agreed |
| A27 | A published question set is never edited. "Edit" creates a new draft copy; publishing it archives the old one. Only one set is published at a time. | Agreed |
| A28 | A student gets the currently published question set at first login and keeps it until onboarding is finished. | Agreed |
| A29 | A student can go back and change an answer. Answers to questions whose rule is no longer true are deleted, so nothing contradicts the new answer. | Agreed |
| A30 | Publishing is blocked if a rule refers to a question key that doesn't exist or to a question that comes later in the order. | Agreed |

### Configuration

| # | Assumption | Status |
|---|---|---|
| A31 | Message templates differ per channel (SMS needs a DLT template ID, WhatsApp an approved template name, email a subject and HTML body), so templates use the same pattern as notifications: a common table plus one detail table per channel. | Agreed |
| A32 | SMS and WhatsApp template text must also be approved outside our system (DLT portal, Meta) before a change works; email text can change freely. | Agreed |
| A33 | Every setting has a validation schema in code; the admin panel cannot save an invalid value (e.g. a negative interval). | Agreed |
| A34 | A setting change applies to newly scheduled jobs; reminders already scheduled keep their time. The worker re-checks quiet hours when a job runs, so a job that now falls in quiet hours is moved to the next allowed time instead of being sent. | Agreed |
| A35 | Every setting and template change is recorded in `staff_audit_log` with the old and new value. | Agreed |
| A36 | Every table has its own `INT` `id` primary key, with no exceptions. Readable keys (`enrollment_sources.code`, `system_settings.setting_key`) are UNIQUE columns, and one-to-one detail tables link to their parent with a UNIQUE foreign key. | Agreed |
| A37 | The database cannot check that a channel detail row matches its parent's channel (e.g. a WhatsApp detail on an SMS notification). The code enforces this: each channel's sender writes only its own detail table. | Agreed |

### Operations

| # | Assumption | Status |
|---|---|---|
| A38 | Resolving an escalation records who resolved it (`resolved_by_staff_id`), how (`resolution_note`) and when (`resolved_at`). | Agreed |
| A39 | An escalation stores the stage the student was in when it was created (`stage_at_escalation`), which may differ from their current stage later. | Agreed |
| A40 | A student can have only one OPEN escalation per reason. This is checked in the same transaction that creates it, and the escalation job's `dedupe_key` blocks repeats. | Agreed |
| A41 | Escalation reasons, job types and audit action types are fixed codes in code, not lookup tables, because each new one needs new code to detect or handle it. | Agreed |
| A42 | Indexes support the main admin views: `cro_escalations (assigned_cro_id, status)` for each CRO's open list, and `staff_audit_log (student_id, created_at)` for a student's history. | Agreed |

### Engagement (Stage 6)

| # | Assumption | Status |
|---|---|---|
| A43 | The brief mentions both classes and mentor sessions, so both live in one table (`student_sessions`) with a `session_type` (`CLASS` / `MENTOR_SESSION`) and share the same reminder and missed rules. | Agreed |
| A44 | Mentors (and class teachers) are staff users with role `MENTOR`; each session records who runs it (`conducted_by_staff_id`). | Agreed |
| A45 | Sessions can be cancelled; a `CANCELLED` session never triggers a missed alert. `ends_at` and `attendance_marked_at` are stored. | Agreed |
| A46 | "Repeated inactivity" means no app activity (`students.last_active_at`) and no study logs for N days (N set in section 07). The app updates `last_active_at` whenever it calls our API. | Agreed |
| A47 | `study_logs.log_date` is the student's IST calendar date, the one date column that is not UTC, because a study day is a local day, not a moment. | Agreed |
| A48 | The student app submits daily study logs to our API, and we store the content: one `study_logs` row per IST day with one `study_log_entries` row per subject (topic, minutes spent), plus an optional reflection note. Subjects come from the `study_subjects` lookup table. Daily total time is calculated from the entries, not stored. | Agreed |
| A49 | For the demo, study logs and sessions are created through the simulator / admin panel, using the same API the app would call. | Agreed |

## Phase 0.03 · Student Stage Flow

| # | Assumption | Status |
|---|---|---|
| A50 | Stages are `PARENT_FORM_PENDING` → `APP_INSTALL_PENDING` → `IN_APP_ONBOARDING` → `ACTIVE`, plus `CLOSED` (admin only, from any stage). There is no separate `ENROLLED` stage: the enrollment is already recorded in `enrollment_events`, so the student starts in `PARENT_FORM_PENDING`. | Agreed |
| A51 | "Paused" and "open CRO escalation" are flags on top of a stage, not stages. After resume or resolve, the student continues from the same stage. | Agreed |
| A52 | The student's app account is created from the parent form data, so a first login can only happen in `APP_INSTALL_PENDING`. | Agreed |
| A53 | An admin can move a student forward by one stage only, with a written reason (e.g. the CRO collected the form details by phone). No backward moves in v1. Every manual move is recorded in `student_stage_history` and `staff_audit_log`. | Agreed |
| A54 | A student who stops halfway through the in-app questions gets the same reminder rules as stages 1–2, sent to the student only (the brief does not say). | Agreed |
| A55 | Trial expiry is out of v1: a trial goes through the same onboarding, and ending a trial is a billing concern, not onboarding. | Agreed |

## Phase 0.04 · Reminder and Quiet-Hours Logic

| # | Assumption | Status |
|---|---|---|
| A56 | The reminder interval is measured from the actual send time of the last message, so a reminder moved to 8 AM moves the following ones too. | Agreed |
| A57 | "Between 8 AM and 8 PM IST" means 08:00 is allowed and 20:00 is not: a message due at exactly 20:00 goes at 08:00 the next day. | Agreed |
| A58 | Reminders are created one at a time (reminder N + 1 is scheduled when N is sent), not all in advance. | Agreed |
| A59 | Messages moved to 8 AM get a random delay of 0–30 minutes, so they don't all reach the providers in the same minute. | Agreed |
| A60 | After the last allowed reminder, the escalation is scheduled one interval later, giving the parent a final chance to respond. | Agreed |
| A61 | Quiet hours apply to every outgoing message, including CRO alerts. The escalation record itself appears in the admin panel immediately. | Agreed |

## Phase 0.05 · Message Sending, Retry and Fallback

| # | Assumption | Status |
|---|---|---|
| A62 | The first parent form link goes to the parent's phone (WhatsApp, falling back to SMS) and to email, as the brief asks. | Agreed |
| A63 | Reminders and CRO alerts go on one channel only (the first usable one in the fallback order), with fallback if it fails, so parents are not messaged on three channels every 4 hours. | Agreed |
| A64 | Only temporary errors (timeout, server error, rate limit) are retried on the same channel. Permanent errors (invalid number, bad email) fall back to the next channel immediately. | Agreed |
| A65 | A permanent failure updates the contact (`phone_status = INVALID`, `email_status = BOUNCED`), so later messages skip that channel. | Agreed |
| A66 | A notification stuck in `SENDING` after a crash is never resent blindly. The provider is asked for the status using our reference; if it cannot tell us, the notification becomes `UNCONFIRMED` and appears in **Needs attention**. | Agreed |
| A67 | Retries follow quiet hours like every other message. | Agreed |

## Phase 0.06 · Adaptive Onboarding Question Tree

| # | Assumption | Status |
|---|---|---|
| A68 | The server, not the app, decides the next question. The app only shows what the server returns and the server rejects answers to questions that are not currently visible. | Agreed |
| A69 | The decision model is rule-based: the next question is the first unanswered question (in display order) whose rule is true for the answers so far. Rule operators are `equals`, `not_equals` and `in`, combined with `all` / `any`. | Agreed |
| A70 | "What to show" in v1 = the next question, plus a summary screen of the answers at the end. Rule-based content cards are left for v2. | Agreed |
| A71 | One small LLM feature is built in v1 if time allows: a short student profile summary for the CRO and mentor, made from the onboarding answers (Claude API). If time runs short, it is explained in the Loom instead. | Agreed |
| A72 | An LLM never chooses questions, moves stages or sends messages; those stay rule-based for predictability and safety. | Agreed |

## Phase 0.07 · Product Decisions

| # | Assumption | Status |
|---|---|---|
| A73 | Stages 1 and 2 send the link plus 3 reminders (about one day), then escalate (`PARENT_FORM_NOT_SUBMITTED` / `APP_NOT_INSTALLED`). Stage 3 sends 2 nudges to the student, then escalates `ONBOARDING_INCOMPLETE`. A person converts better than a 4th message, and more messages hurt trust. | Agreed |
| A74 | After an escalation, automatic reminders for that stage stop; the CRO has taken over and can still resend manually. An escalation still OPEN after 24 hours is flagged "overdue" for the admin. | Agreed |
| A75 | The APK is installed outside the Play Store, so an install on its own is not reported to our server. The first successful login, seen by our server, is the proof that the app is installed and works; this moves the student to stage 3. | Agreed |
| A76 | The APK link goes through our server and records `students.app_downloaded_at`, so the CRO can tell "never downloaded" apart from "downloaded but not logged in" (install help needed). | Agreed |
| A77 | Stage 6: the daily study log check runs at 7 PM IST. 1 missed day → nudge the student; 2 days in a row → nudge the parent; 3 days with no log and no app activity → escalate `REPEATED_INACTIVITY`. Session reminder 1 hour before; a missed session notifies student, parent and CRO. | Agreed |
| A78 | v1 builds Stages 1–4 end to end, the Stage 5 rule engine with a simulated app, the admin panel, mock providers that can fail on purpose, the fast-forward clock and one Stage 6 example (study-log nudge). | Agreed |
| A79 | Cut from v1: real providers and Android app (mocked / simulated behind the same interfaces), dropdown rule builder (v1 uses a validated JSON box), enforced staff roles (v1 uses a simple login with seeded users), CRO digest, trial expiry, content cards, per-parent quiet hours, multiple languages, LLM admin assistant, Redis and multiple workers. | Agreed |
| A80 | Success is measured by: median time from payment to active; funnel conversion and drop-off per stage; conversions per reminder number; delivery, failure, bounce, fallback and unconfirmed rates per channel; escalations per CRO and time to resolve; overdue jobs and duplicate sends (both must be 0); daily log and session attendance rates. | Agreed |

## Phase 0.08 · Designed for Change

| # | Assumption | Status |
|---|---|---|
| A81 | Each business rule lives in one function that nothing else bypasses: `getChannelOrder(recipientType, messageType)`, `getQuietHoursFor(recipient)` with the pure `nextAllowedTime(time, window)`, and `getReminderPolicy(stage)`. A live change touches one function plus its test. | Agreed |
| A82 | Settings are shaped for overrides from the start: `channel_order` has a default plus per-message-type entries, and `reminder_policy` has interval, max reminders and recipients per stage. | Agreed |
| A83 | A reminder job does not send messages itself: it creates one send job per recipient, each with its own quiet-hours-adjusted `run_at`. The reminder interval is measured from the last send to the stage's main recipient (the parent in stages 1–2, the student in stage 3). | Agreed |
| A84 | A global `is_automation_enabled` setting lets an admin stop all automatic messages at once; the worker checks it before every job. | Agreed |

## Build phases (1–8)

### Phase 1 · Project setup

| # | Assumption | Status |
|---|---|---|
| A85 | Fixed value lists (stages, statuses, channels, roles…) are stored as VARCHAR, not SQL ENUM, and validated in code against `shared/src/statuses.ts` / `stages.ts`. Adding a value (e.g. a new channel during a live change) then needs no migration. | Agreed |
| A86 | WhatsApp template details also store `preview_text` (the approved text with numbered slots), so the exact message can be shown in the outbox and history. | Agreed |
| A87 | Demo staff (1 admin, 2 CROs, 1 mentor) share one demo password, documented in the README; real deployments must change it. | Agreed |
| A88 | Seeded SMS DLT template IDs and WhatsApp template names are placeholders; in production each must be registered on the DLT portal / approved by Meta. | Agreed |

### Phase 2 · Trigger and first message

| # | Assumption | Status |
|---|---|---|
| A89 | Staff log in with email + password and get a signed session token (JWT, HS256, 12 h) in an **httpOnly** cookie, so page scripts cannot read it. The token holds only the staff id; every request re-loads the staff row, so deactivating a user locks them out at once. Wrong email and wrong password give the same message and take the same time. No login rate limiting in v1. | Proposed |
| A90 | Parent phones are stored in one format, `+91XXXXXXXXXX`; only Indian mobile numbers (10 digits starting 6–9) are accepted. The parent email is optional (a parent without email still gets WhatsApp/SMS). | Proposed |
| A91 | The same phone number means the same parent (siblings share one parent row). On a later enrollment we keep the first name and only add an email if we had none. | Proposed |
| A92 | A second payment for a child who is already onboarding (same parent + same student name, ignoring case) does not start a second onboarding: the event is saved as `IGNORED` and linked to the existing student. | Proposed |
| A93 | A Razorpay webhook with unusable details (e.g. invalid phone) is saved as `FAILED` with the reason, and Razorpay gets 200 so it does not keep retrying; staff see and fix it. Only a bad signature gets 401. Only `payment.captured` starts onboarding; other events are acknowledged and ignored. | Proposed |
| A94 | Form link tokens are derived, not random: `HMAC(LINK_TOKEN_SECRET, "parent-form-link:<row id>")`. Only the hash is stored, yet the sender can rebuild the same link for every reminder (A15). Changing the secret invalidates all links. | Proposed |
| A95 | The form link is created when the student enters stage 1 (expiry counts from enrollment). Reminder 1 is scheduled after the first message reaches the parent, not at enrollment, so a late-night payment does not bunch the link and reminder 1 at 8 AM. | Proposed |
| A96 | The payment simulator (test mode only) builds a real-shaped `payment.captured` body, signs it with the webhook secret and passes it to the same handler as the real webhook. | Proposed |
