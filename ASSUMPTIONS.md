# Alcovia Onboarding Engine – Assumptions

Only the decisions we made where the brief is unclear (product and business rules),
organised by phase. Technical design choices are not assumptions — they are explained in
[docs/](docs/) and [DATABASE_TABLES.md](DATABASE_TABLES.md).

Numbers never change, so references in code and in the design stay valid; a missing number
is an item that was removed.

**Status:** `Agreed` = decided together · `Proposed` = waiting for your OK

---

## Phase 0.01 · System Architecture

| # | Assumption | Status |
|---|---|---|
| A1 | Production providers are Razorpay (payments), MSG91 (SMS), WhatsApp Cloud API (WhatsApp) and Amazon SES (email, with delivery events via Amazon SNS). In the demo build they are replaced by mocks behind the same interface. | Agreed |
| A2 | The Alcovia Student App (Android) already exists. For the demo, its first login and onboarding answers are simulated through the same API it would call. | Agreed |
| A4 | A Razorpay webhook can be missed, so the Job Worker reconciles recent captured payments with Razorpay every few minutes. | Agreed |

## Phase 0.02 · Database Schema

### People

| # | Assumption | Status |
|---|---|---|
| A6 | The Razorpay checkout collects parent name, parent phone, parent email and student name, and sends them in the webhook (payment "notes"). For a trial, the admin enters the same details. | Agreed |
| A8 | A new student is assigned automatically to the active CRO with the fewest open students; an admin can reassign. | Agreed |
| A9 | Only the student's mobile number is collected (optional); no student email. | Agreed |

### Enrollment and pipeline

| # | Assumption | Status |
|---|---|---|
| A12 | A trial request gets its ID when the admin opens the "Grant trial" form, so double-clicking Submit sends the same ID and starts onboarding only once. | Agreed |
| A13 | A payment for a child who is already enrolled or onboarding (same parent, same student name, any letter case — e.g. a renewal or a double payment) is stored as `IGNORED`, linked to that student and shown in the admin panel; it does not restart onboarding. | Agreed |
| A14 | The parent form link expires after 7 days. | Agreed |
| A15 | Every reminder reuses the same link until it expires; after expiry the next reminder carries a fresh link. | Agreed |
| A16 | The link is single-use: after submission it shows "Already submitted"; later changes go through the CRO. | Agreed |
| A17 | The brief does not define the parent form's fields, so answers are stored as JSON (`parent_form_submissions.form_answers`) and the fields can change without a table change. The demo uses sample fields (student name, student phone, class/grade, school, city, consent). The student phone, if given, is copied to `students.phone` because notifications read it from there. If the form later collects important data that must be searched or reported on, that part moves to its own table. | Agreed |

### Scheduling and notifications

| # | Assumption | Status |
|---|---|---|
| A22 | A failed send is retried 3 times on the same channel, waiting 1 min, 5 min, then 15 min, before falling back to the next channel. | Agreed |
| A25 | Default fallback order is WhatsApp → SMS → email (most Indian parents read WhatsApp first). The order is configurable from the admin panel. | Agreed |

### Onboarding questions

| # | Assumption | Status |
|---|---|---|
| A26 | Question rules (`show_if_rule`) use a simple JSON format: `equals`, `not_equals`, `in`, combined with `all` / `any`. Admins build them from dropdowns (earlier question · is / is not / is one of · answer); nobody writes JSON or code. The rule is checked before publishing. | Agreed |
| A27 | A published question set is never edited. "Edit" creates a new draft copy; publishing it archives the old one. Only one set is published at a time. | Agreed |
| A28 | A student gets the currently published question set at first login and keeps it until onboarding is finished. | Agreed |
| A29 | A student can go back and change an answer. Answers to questions whose rule is no longer true are deleted, so nothing contradicts the new answer. | Agreed |
| A30 | Publishing is blocked if a rule refers to a question key that doesn't exist or to a question that comes later in the order. | Agreed |

### Configuration

| # | Assumption | Status |
|---|---|---|
| A34 | A setting change applies to newly scheduled jobs; reminders already scheduled keep their time. The worker re-checks quiet hours when a job runs, so a job that now falls in quiet hours is moved to the next allowed time instead of being sent. | Agreed |

### Engagement (Stage 6)

| # | Assumption | Status |
|---|---|---|
| A43 | The brief mentions both classes and mentor sessions, so both live in one table (`student_sessions`) with a `session_type` (`CLASS` / `MENTOR_SESSION`) and share the same reminder and missed rules. | Agreed |
| A46 | "Repeated inactivity" means no app activity (`students.last_active_at`) and no study logs for N days (N set in section 07). The app updates `last_active_at` whenever it calls our API. | Agreed |

## Phase 0.03 · Student Stage Flow

| # | Assumption | Status |
|---|---|---|
| A50 | Stages are `PARENT_FORM_PENDING` → `APP_INSTALL_PENDING` → `IN_APP_ONBOARDING` → `ACTIVE`, plus `CLOSED` (admin only, from any stage). There is no separate `ENROLLED` stage: the enrollment is already recorded in `enrollment_events`, so the student starts in `PARENT_FORM_PENDING`. | Agreed |
| A52 | The student's app account is created from the parent form data, so a first login can only happen in `APP_INSTALL_PENDING`. | Agreed |
| A53 | An admin can move a student forward by one stage only, with a written reason (e.g. the CRO collected the form details by phone). No backward moves in v1. Every manual move is recorded in `student_stage_history` and `staff_audit_log`. | Agreed |
| A54 | A student who stops halfway through the in-app questions gets the same reminder rules as stages 1–2, sent to the student only (the brief does not say). | Agreed |
| A55 | Trial expiry is out of v1: a trial goes through the same onboarding, and ending a trial is a billing concern, not onboarding. | Agreed |

## Phase 0.04 · Reminder and Quiet-Hours Logic

| # | Assumption | Status |
|---|---|---|
| A56 | The reminder interval is measured from the actual send time of the last message, so a reminder moved to 8 AM moves the following ones too. | Agreed |
| A57 | "Between 8 AM and 8 PM IST" means 08:00 is allowed and 20:00 is not: a message due at exactly 20:00 goes at 08:00 the next day. | Agreed |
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

## Phase 0.06 · Adaptive Onboarding Question Tree

| # | Assumption | Status |
|---|---|---|
| A69 | The decision model is rule-based: the next question is the first unanswered question (in display order) whose rule is true for the answers so far. Rule operators are `equals`, `not_equals` and `in`, combined with `all` / `any`. | Agreed |
| A70 | "What to show" in v1 = the next question, plus a summary screen of the answers at the end. Rule-based content cards are left for v2. | Agreed |
| A71 | One small LLM feature is built in v1 if time allows: a short student profile summary for the CRO and mentor, made from the onboarding answers (Claude API). If time runs short, it is explained in the Loom instead. | Agreed |

## Phase 0.07 · Product Decisions

| # | Assumption | Status |
|---|---|---|
| A73 | Stages 1 and 2 send the link plus 3 reminders (about one day), then escalate (`PARENT_FORM_NOT_SUBMITTED` / `APP_NOT_INSTALLED`). Stage 3 sends 2 nudges to the student, then escalates `ONBOARDING_INCOMPLETE`. A person converts better than a 4th message, and more messages hurt trust. | Agreed |
| A74 | After an escalation, automatic reminders for that stage stop; the CRO has taken over and can still resend manually. An escalation still OPEN after 24 hours is flagged "overdue" for the admin. | Agreed |
| A75 | The APK is installed outside the Play Store, so an install on its own is not reported to our server. The first successful login, seen by our server, is the proof that the app is installed and works; this moves the student to stage 3. | Agreed |
| A76 | The APK link goes through our server and records `students.app_downloaded_at`, so the CRO can tell "never downloaded" apart from "downloaded but not logged in" (install help needed). | Agreed |
| A77 | Stage 6: the daily study log check runs at 7 PM IST. 1 missed day → nudge the student; 2 days in a row → nudge the parent; 3 days with no log and no app activity → escalate `REPEATED_INACTIVITY`. Session reminder 1 hour before; a missed session notifies student, parent and CRO. | Agreed |
| A78 | v1 builds Stages 1–4 end to end, the Stage 5 rule engine with a simulated app, the admin panel, mock providers that can fail on purpose, the fast-forward clock and one Stage 6 example (study-log nudge). | Agreed |
| A79 | Cut from v1: real providers and Android app (mocked / simulated behind the same interfaces), nested rule groups in the builder (one level of all / any is supported), enforced staff roles (v1 uses a simple login with seeded users), CRO digest, trial expiry, content cards, per-parent quiet hours, multiple languages, LLM admin assistant, Redis and multiple workers. | Agreed |
| A80 | Success is measured by: median time from payment to active; funnel conversion and drop-off per stage; conversions per reminder number; delivery, failure, bounce, fallback and unconfirmed rates per channel; escalations per CRO and time to resolve; overdue jobs and duplicate sends (both must be 0); daily log and session attendance rates. | Agreed |

## Build phases (1–8)

### Phase 1 · Project setup

| # | Assumption | Status |
|---|---|---|
| A88 | Seeded SMS DLT template IDs and WhatsApp template names are placeholders. In production each SMS and WhatsApp template (and every later text change) must be registered on the DLT portal / approved by Meta before it can be sent; email text can change freely. | Agreed |

### Phase 2 · Trigger and first message

| # | Assumption | Status |
|---|---|---|
| A90 | Parent phones are stored in one format, `+91XXXXXXXXXX`; only Indian mobile numbers (10 digits starting 6–9) are accepted. The parent email is optional (a parent without email still gets WhatsApp/SMS). | Proposed |
| A91 | The same phone number means the same parent (siblings share one parent row). On a later enrollment we keep the first name and only add an email if we had none. | Proposed |
| A93 | Only a captured payment (`payment.captured`) starts onboarding. A payment whose details are unusable (e.g. invalid phone) is saved as `FAILED` with the reason for staff to fix; onboarding does not start. | Proposed |

### Phase 3 · Reminder engine

| # | Assumption | Status |
|---|---|---|
| A97 | "Not on WhatsApp" does not mean the phone number is wrong: SMS to the same number is still tried, and only an SMS "invalid number" marks the phone invalid. | Proposed |
| A98 | The first form link goes out as two parts (phone and email). The CRO is alerted only if neither part reaches the parent. | Proposed |

### Phase 4 · Parent form and app install

| # | Assumption | Status |
|---|---|---|
| A99 | When a student leaves a stage (e.g. the parent finally submits the form after the CRO was alerted), that stage's open escalation is closed automatically with a note; the CRO does not have to close it by hand. | Proposed |
| A100 | The parent can correct the student's name in the form; the corrected name replaces the one from the payment. | Proposed |
| A101 | The app link goes to the parent (WhatsApp/SMS and email) and to the student's mobile from the form. The parent is the main recipient: "app not installed" reminders count from the parent's message. | Proposed |
| A102 | Opening the app link only shows a download page; the tap on "Download" is what counts as downloaded, because messaging apps open links on their own to build previews. | Proposed |
| A103 | The student logs in to the app with their mobile number and a one-time SMS code. If two students share a number (a parent gave their own for two children), the newest student is used. | Proposed |

### Phase 5 · Adaptive questions

| # | Assumption | Status |
|---|---|---|
| A104 | The student answers in order: they can go back and change any earlier answer, but not skip ahead. Once the last question is answered the student is Active and the answers are read-only (changes go through the mentor). | Proposed |

### Phase 6 · Admin panel

| # | Assumption | Status |
|---|---|---|
| A105 | A manual resend follows the same rules as automatic messages: quiet hours, channel order, retries and fallback. A CRO who wants to talk at 10 PM calls instead. | Proposed |
| A106 | Resolving an escalation does not restart the automatic reminders: the CRO has taken over, and can still resend or move the student on by hand. Closing a student cancels everything still waiting, including CRO alerts. | Proposed |
| A107 | Every staff action needs a written reason (or a choice, for reassigning) and is recorded with the staff member's name in the audit log. | Proposed |

### Phase 7 · Ongoing nudges (Stage 6 example)

| # | Assumption | Status |
|---|---|---|
| A108 | The CRO is alerted after 3 missed days only if the student has also not opened the app for 3 days; a student who still uses the app daily gets another student nudge instead. Days before the student became Active don't count. | Proposed |
| A109 | v1 builds the study-log example of Stage 6 end to end. Class / mentor session reminders and missed-session alerts are designed (tables `student_sessions`, A43–A45) but not built. | Proposed |
