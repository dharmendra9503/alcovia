# Alcovia Onboarding Engine – Database Tables Explained

A simple guide to every table and every column: what it is for, and why it exists.
The diagrams are in the Eraser file "Alcovia Onboarding Engine – System Design" (02.1 – 02.5).

---

## Before you start: words used in this file

| Word                 | Simple meaning                                                                                                                                                                                                                                          |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Table**            | Like one sheet in Excel. Each **row** is one record (one student, one message…). Each **column** is one piece of information about it.                                                                                                                  |
| **Primary key (PK)** | The `id` column. A number that is different for every row, so we can point to one exact row.                                                                                                                                                            |
| **Foreign key (FK)** | A column that holds the `id` of a row in **another** table. Example: `students.parent_id = 7` means "this student's parent is row 7 in `parents`".                                                                                                      |
| **UNIQUE**           | The database refuses two rows with the same value. We use this to stop duplicates.                                                                                                                                                                      |
| **Index**            | Like the index at the back of a book: it makes searching by that column fast.                                                                                                                                                                           |
| **NULL / empty**     | The column has no value yet (for example `resolved_at` is empty until the problem is solved).                                                                                                                                                           |
| **JSON**             | A flexible box of data with its own small structure inside, used only when the shape can change.                                                                                                                                                        |
| **Enum**             | A column that can only hold one of a fixed list of values (e.g. `OPEN` or `RESOLVED`). In MySQL these are stored as VARCHAR and the allowed values are checked by the code (`shared/src/statuses.ts`), so adding a value never needs a database change. |
| **UTC**              | One world time used for storing. We store all times in UTC and convert to Indian time (IST) only when showing or checking quiet hours.                                                                                                                  |
| **IST**              | Indian Standard Time (UTC + 5:30).                                                                                                                                                                                                                      |

## Columns that every table has

To keep this file short, these three are explained once here. They mean the same thing in every table.

| Column       | Meaning                                                                                               |
| ------------ | ----------------------------------------------------------------------------------------------------- |
| `id`         | The row's unique number (primary key). Created automatically: 1, 2, 3…                                |
| `created_at` | When this row was created (UTC).                                                                      |
| `updated_at` | When this row was last changed (UTC). Not present in the 3 "log" tables whose rows are never changed. |

---

# 02.1 · People and Enrollment

## 1. `staff_users`

**What it is for:** Every Alcovia employee who uses the system: Admins, CROs (Customer Relations Officers) and Mentors.
**Example row:** Priya Sharma, priya@alcovia.com, role CRO.

| Column          | Type                            | Meaning                                                                                                                    |
| --------------- | ------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `name`          | varchar                         | The person's full name, shown in the admin panel.                                                                          |
| `email`         | varchar, UNIQUE                 | Used to log in. Two staff can't have the same email.                                                                       |
| `phone`         | varchar                         | Used to send this person alerts (e.g. "new student assigned to you").                                                      |
| `role`          | enum `ADMIN` / `CRO` / `MENTOR` | What this person is allowed to do. Admin = everything. CRO = looks after students. Mentor = runs classes and 1:1 sessions. |
| `password_hash` | varchar                         | The password in scrambled form. We never store the real password.                                                          |
| `is_active`     | boolean                         | `false` when someone leaves. They can't log in, but their history stays.                                                   |

## 2. `parents`

**What it is for:** The parent who pays and fills in the onboarding form. One parent can have more than one child in the program.
**Example row:** Mr. Sharma, +91 98xxxxxx10, sharma@gmail.com.

| Column         | Type                                 | Meaning                                                                                                                          |
| -------------- | ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| `name`         | varchar                              | Parent's name, used in messages ("Hi Mr. Sharma").                                                                               |
| `phone`        | varchar                              | Where SMS and WhatsApp messages go.                                                                                              |
| `email`        | varchar                              | Where emails go.                                                                                                                 |
| `phone_status` | enum `UNKNOWN` / `VALID` / `INVALID` | Becomes `INVALID` when the SMS provider says "this number doesn't exist". The parent then shows in the **Needs attention** list. |
| `email_status` | enum `UNKNOWN` / `VALID` / `BOUNCED` | Becomes `BOUNCED` when an email can't be delivered. Also shows in **Needs attention**.                                           |

## 3. `students`

**What it is for:** The student. **The centre of the whole system**; almost every other table points here.
**Example row:** Rahul, parent = Mr. Sharma, CRO = Priya, stage = `PARENT_FORM_PENDING`.

| Column                       | Type                            | Meaning                                                                                                                                           |
| ---------------------------- | ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `parent_id`                  | FK → `parents`                  | Whose child this is.                                                                                                                              |
| `assigned_cro_id`            | FK → `staff_users`              | Which CRO looks after this student.                                                                                                               |
| `onboarding_question_set_id` | FK → `onboarding_question_sets` | Which version of the in-app questions this student answers. Fixed at first login, so admin edits don't break a student halfway.                   |
| `name`                       | varchar                         | Student's name.                                                                                                                                   |
| `phone`                      | varchar, optional               | Student's own mobile. Optional, because not every student has one.                                                                                |
| `current_stage`              | varchar                         | **Where the student is in the onboarding journey right now** (e.g. `PARENT_FORM_PENDING`). This is what the admin panel shows.                    |
| `current_stage_entered_at`   | datetime                        | When they entered the current stage. Used to show "stuck here for 2 days".                                                                        |
| `is_automation_paused`       | boolean                         | Admin's pause switch. When `true`, no automatic messages are sent to this student or parent.                                                      |
| `app_downloaded_at`          | datetime                        | When the APK was downloaded through our download link. Helps the CRO tell "never downloaded" apart from "downloaded but can't install or log in". |
| `first_login_at`             | datetime                        | When the student first logged in to the app. Proof that the app is installed and works. This is what moves the student to the next stage.         |
| `onboarding_completed_at`    | datetime                        | When the student finished all in-app onboarding questions.                                                                                        |
| `last_active_at`             | datetime                        | Last time the app talked to our server for this student. Used to spot inactive students.                                                          |

## 4. `enrollment_sources`

**What it is for:** The list of ways a student can join: Razorpay payment, admin trial, and later other payment gateways. Adding a new gateway = adding one row here.
**Example rows:** `RAZORPAY` (payment), `ADMIN_TRIAL` (trial).

| Column         | Type                     | Meaning                                                  |
| -------------- | ------------------------ | -------------------------------------------------------- |
| `code`         | varchar, UNIQUE          | Short fixed name the code uses, e.g. `RAZORPAY`.         |
| `display_name` | varchar                  | Friendly name shown in the admin panel, e.g. "Razorpay". |
| `source_type`  | enum `PAYMENT` / `TRIAL` | Is this a paid joining or a free trial?                  |
| `is_active`    | boolean                  | Turn a source off without deleting it.                   |

## 5. `enrollment_events`

**What it is for:** Every "a student should start onboarding" event: a payment from Razorpay or a trial granted by an admin. **This table stops the same event from starting onboarding twice.**
**Example row:** source Razorpay, reference `pay_ABC123`, status `PROCESSED`, student Rahul.

| Column                 | Type                                                 | Meaning                                                                                                                                                                                       |
| ---------------------- | ---------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `enrollment_source_id` | FK → `enrollment_sources`                            | Where the event came from (Razorpay, admin trial…).                                                                                                                                           |
| `source_reference_id`  | varchar                                              | The event's own ID: the payment ID from Razorpay, or the trial request ID. **UNIQUE together with the source**, so a repeated webhook or a double click is rejected by the database.          |
| `student_id`           | FK → `students`, empty at first                      | The student this event created. Filled once the event is processed.                                                                                                                           |
| `granted_by_staff_id`  | FK → `staff_users`, trials only                      | The admin who granted the trial. Empty for payments.                                                                                                                                          |
| `raw_payload`          | JSON                                                 | The exact data we received (the full webhook or form), kept for checking problems later.                                                                                                      |
| `processing_status`    | enum `RECEIVED` / `PROCESSED` / `IGNORED` / `FAILED` | RECEIVED = saved, not handled yet. PROCESSED = onboarding started. IGNORED = valid but no action (e.g. student already enrolled). FAILED = something was wrong; shows in **Needs attention**. |
| `processing_error`     | text                                                 | Why it failed, e.g. "parent phone missing".                                                                                                                                                   |
| `processed_at`         | datetime                                             | When we finished handling it (can be later than `created_at`).                                                                                                                                |

## 6. `student_stage_history`

**What it is for:** A timeline of every stage change for every student. Rows are never changed or deleted.
**Example row:** Rahul moved `PARENT_FORM_PENDING` → `APP_INSTALL_PENDING`, reason "parent submitted form", by system.

| Column                | Type                               | Meaning                                                                                          |
| --------------------- | ---------------------------------- | ------------------------------------------------------------------------------------------------ |
| `student_id`          | FK → `students`                    | Whose stage changed.                                                                             |
| `from_stage`          | varchar, empty for the first row   | The stage before. Empty when the student is first created.                                       |
| `to_stage`            | varchar                            | The stage after.                                                                                 |
| `change_reason`       | varchar                            | Why it changed, in words.                                                                        |
| `changed_by_staff_id` | FK → `staff_users`, empty = system | Empty when the system moved the student automatically; filled when an admin moved them manually. |
| _(no `updated_at`)_   |                                    | Rows are never edited.                                                                           |

## 7. `parent_form_links`

**What it is for:** The secure link sent to the parent to open the onboarding form.
**Example row:** for Rahul, expires 19 Dec, not used yet.

| Column       | Type             | Meaning                                                                                                                                |
| ------------ | ---------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `student_id` | FK → `students`  | The one student whose form this link opens. It can't open anyone else's.                                                               |
| `token_hash` | char(64), UNIQUE | A scrambled copy of the secret code in the link. We never store the real code, so even if the database leaks, the links can't be used. |
| `expires_at` | datetime         | After this time the link stops working (7 days).                                                                                       |
| `used_at`    | datetime         | When the form was submitted with this link. After that, the link only shows "Already submitted".                                       |
| `revoked_at` | datetime         | When an admin sent a new link; this old one stops working.                                                                             |

## 8. `parent_form_submissions`

**What it is for:** What the parent filled in on the onboarding form. One per student.
**Example row:** Rahul's form: class 10, school DPS, city Pune.

| Column                | Type                             | Meaning                                                                                                                                         |
| --------------------- | -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `student_id`          | FK → `students`, UNIQUE          | Whose form. UNIQUE, so a form can't be submitted twice.                                                                                         |
| `parent_form_link_id` | FK → `parent_form_links`, UNIQUE | Which link was used. UNIQUE, so one link = one submission.                                                                                      |
| `form_answers`        | JSON                             | All answers from the form. JSON because the form's fields aren't fixed yet. If important data needs searching later, it moves to its own table. |

---

# 02.2 · Scheduling and Notifications

## 9. `scheduled_jobs`

**What it is for:** The system's to-do list of future work: "send the form link now", "send reminder #2 at 2 PM", "escalate to the CRO". The worker checks this table every few seconds and runs jobs that are due. Because jobs are saved in the database, nothing is lost if the server restarts.
**Example row:** `STAGE_REMINDER` (reminder 2) for Rahul, run at 08:30 UTC, status `PENDING`.

| Column                   | Type                                                         | Meaning                                                                                                                                                               |
| ------------------------ | ------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `student_id`             | FK → `students`, empty for system jobs                       | Which student the job is for. Empty for jobs about everyone (e.g. "check Razorpay for missed payments").                                                              |
| `job_type`               | varchar                                                      | What to do, e.g. `SEND_PARENT_FORM_LINK`, `STAGE_REMINDER`, `ESCALATE_TO_CRO` (full list: `JOB_TYPES` in `shared/src/statuses.ts`).                                   |
| `expected_student_stage` | varchar                                                      | Safety check: the stage the student should still be in. If they've moved on (e.g. the form is already submitted), the job is skipped.                                 |
| `dedupe_key`             | varchar, UNIQUE                                              | A unique name like `SEND_PARENT_FORM_LINK:student:15` ("the form link for student 15"). Stops the same job being created twice.                                       |
| `run_at`                 | datetime                                                     | When the job should run. Quiet hours are already applied, so it's never at night.                                                                                     |
| `status`                 | enum `PENDING` / `RUNNING` / `DONE` / `CANCELLED` / `FAILED` | PENDING = waiting. RUNNING = a worker is doing it. DONE = finished. CANCELLED = no longer needed. FAILED = gave up after all attempts (shows in **Needs attention**). |
| `attempt_count`          | int                                                          | How many times a worker has tried this job.                                                                                                                           |
| `max_attempts`           | int                                                          | Tries allowed before giving up (3).                                                                                                                                   |
| `locked_until`           | datetime                                                     | While a worker runs the job, it's locked until this time. If the worker crashes, the lock ends and another worker takes over.                                         |
| `locked_by_worker_id`    | varchar                                                      | Which worker holds the job (for debugging).                                                                                                                           |
| `job_payload`            | JSON                                                         | Extra details the job needs, e.g. `{"reminder_number": 2}`.                                                                                                           |
| `last_error`             | text                                                         | Why the last try failed.                                                                                                                                              |
| `completed_at`           | datetime                                                     | When the job actually finished.                                                                                                                                       |

## 10. `notifications`

**What it is for:** **One row for every message sent to one person on one channel.** This is the notification history the admin panel shows. Holds only what every channel has in common; channel-specific details are in the 3 tables after this one.
**Example row:** reminder to Rahul's parent on WhatsApp, status `DELIVERED`.

| Column                         | Type                                                                                                  | Meaning                                                                                                                                                                                                                                                                                                |
| ------------------------------ | ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `student_id`                   | FK → `students`                                                                                       | Which student the message is about.                                                                                                                                                                                                                                                                    |
| `scheduled_job_id`             | FK → `scheduled_jobs`, empty for manual resend                                                        | Which job created it. Empty when an admin resent it by hand.                                                                                                                                                                                                                                           |
| `notification_template_id`     | FK → `notification_templates`                                                                         | Which template (message text) was used.                                                                                                                                                                                                                                                                |
| `fallback_for_notification_id` | FK → `notifications`, empty if not a fallback                                                         | If this message was sent because another one failed (e.g. SMS after WhatsApp failed), this points to the failed one.                                                                                                                                                                                   |
| `recipient_type`               | enum `PARENT` / `STUDENT` / `CRO`                                                                     | Who received it.                                                                                                                                                                                                                                                                                       |
| `recipient_address`            | varchar                                                                                               | The exact phone number or email used at that moment (it may change later).                                                                                                                                                                                                                             |
| `channel`                      | enum `SMS` / `WHATSAPP` / `EMAIL`                                                                     | How it was sent. Also tells you which detail table to look in.                                                                                                                                                                                                                                         |
| `provider_name`                | varchar                                                                                               | Which outside service sent it: `MSG91`, `WHATSAPP_CLOUD` or `SES`.                                                                                                                                                                                                                                     |
| `idempotency_key`              | varchar, UNIQUE                                                                                       | A unique name for "this message to this person on this channel for this job". Created **before** sending, so a crash can never cause the same message to go twice.                                                                                                                                     |
| `delivery_status`              | enum `PENDING` / `SENDING` / `ACCEPTED` / `DELIVERED` / `READ` / `FAILED` / `BOUNCED` / `UNCONFIRMED` | Where the message is now: waiting → being sent → accepted by provider → delivered → read (WhatsApp only), or failed / bounced. `UNCONFIRMED` = the worker crashed while sending and the provider couldn't tell us if it went out; it is **not** resent automatically and shows in **Needs attention**. |
| `provider_message_id`          | varchar, UNIQUE                                                                                       | The provider's own ID for this message. Used to match their status updates to the right row.                                                                                                                                                                                                           |
| `attempt_number`               | int                                                                                                   | Retry count on the same channel (1, 2, 3).                                                                                                                                                                                                                                                             |
| `failure_reason`               | text                                                                                                  | Why it failed, e.g. "invalid number". Shows in **Needs attention**.                                                                                                                                                                                                                                    |
| `sent_at`                      | datetime                                                                                              | When the provider accepted the message.                                                                                                                                                                                                                                                                |

## 11. `notification_sms_details`

**What it is for:** Extra details that only SMS messages have. Exactly one row per SMS notification.

| Column            | Type                         | Meaning                                                                                                              |
| ----------------- | ---------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `notification_id` | FK → `notifications`, UNIQUE | Which notification this belongs to. UNIQUE = only one detail row per notification.                                   |
| `sender_id`       | varchar                      | The 6-letter sender name shown on the phone, e.g. `ALCOVA`.                                                          |
| `dlt_template_id` | varchar                      | Registration number of the SMS template. Required by Indian telecom rules (TRAI DLT); without it the SMS is blocked. |
| `message_text`    | text                         | The exact SMS text that was sent.                                                                                    |
| `sms_part_count`  | int                          | Long SMS are split into parts; each part costs money.                                                                |

## 12. `notification_whatsapp_details`

**What it is for:** Extra details that only WhatsApp messages have. Exactly one row per WhatsApp notification.

| Column                   | Type                         | Meaning                                                                                       |
| ------------------------ | ---------------------------- | --------------------------------------------------------------------------------------------- |
| `notification_id`        | FK → `notifications`, UNIQUE | Which notification this belongs to.                                                           |
| `whatsapp_template_name` | varchar                      | Name of the template Meta (WhatsApp) approved. Business messages must use approved templates. |
| `template_language`      | varchar                      | Language of the template, e.g. `en`.                                                          |
| `template_variables`     | JSON                         | The real values put into the template, e.g. parent name and link.                             |
| `rendered_text`          | text                         | The final text the parent saw.                                                                |

## 13. `notification_email_details`

**What it is for:** Extra details that only emails have. Exactly one row per email notification.

| Column            | Type                                                 | Meaning                                                                                |
| ----------------- | ---------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `notification_id` | FK → `notifications`, UNIQUE                         | Which notification this belongs to.                                                    |
| `from_address`    | varchar                                              | Sender address, e.g. onboarding@alcovia.com.                                           |
| `subject`         | varchar                                              | Email subject line.                                                                    |
| `html_body`       | text                                                 | The styled email content.                                                              |
| `text_body`       | text                                                 | Plain-text version, for email apps that don't show styling.                            |
| `bounce_type`     | enum `PERMANENT` / `TRANSIENT`, empty if not bounced | PERMANENT = address is wrong forever. TRANSIENT = temporary problem (e.g. inbox full). |

## 14. `notification_status_events`

**What it is for:** Every status update the providers send back to us ("delivered", "read", "failed"). Keeps the full timeline of each message. Rows are never changed.
**Example rows:** accepted 14:00:02 → delivered 14:00:05 → read 14:20.

| Column              | Type                 | Meaning                                                                                                  |
| ------------------- | -------------------- | -------------------------------------------------------------------------------------------------------- |
| `notification_id`   | FK → `notifications` | Which message this update is about.                                                                      |
| `provider_event_id` | varchar, UNIQUE      | The provider's ID for this update. UNIQUE, so if they send the same update twice, we apply it only once. |
| `delivery_status`   | varchar              | The status they reported.                                                                                |
| `raw_payload`       | JSON                 | The exact data they sent, for checking problems later.                                                   |
| _(no `updated_at`)_ |                      | Rows are never edited.                                                                                   |

---

# 02.3 · Onboarding Questions

## 15. `onboarding_question_sets`

**What it is for:** One **version** of the full in-app question list. Admins edit a draft; students only see the published one. Old versions are kept so students halfway through aren't affected.
**Example row:** "Student onboarding – Dec 2026", version 2, `PUBLISHED`.

| Column           | Type                                    | Meaning                                                                                               |
| ---------------- | --------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `name`           | varchar                                 | A name so admins can tell versions apart.                                                             |
| `version_number` | int                                     | 1, 2, 3… goes up with each published version.                                                         |
| `status`         | enum `DRAFT` / `PUBLISHED` / `ARCHIVED` | DRAFT = being edited. PUBLISHED = what new students get (only one at a time). ARCHIVED = old version. |
| `published_at`   | datetime                                | When it went live.                                                                                    |

## 16. `onboarding_questions`

**What it is for:** Each question in a version, plus the **rule for when to show it**. This is how the app never shows a question that contradicts an earlier answer.
**Example row:** key `which_exam`, "Which exam are you preparing for?", shown only if `preparing_for_exam` = Yes.

| Column                       | Type                                                      | Meaning                                                                                                                                          |
| ---------------------------- | --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `onboarding_question_set_id` | FK → `onboarding_question_sets`                           | Which version this question belongs to.                                                                                                          |
| `question_key`               | varchar                                                   | A short readable name, e.g. `preparing_for_exam`. Rules refer to questions by this name. Unique inside a version.                                |
| `question_text`              | varchar                                                   | The question the student sees.                                                                                                                   |
| `answer_type`                | enum `SINGLE_CHOICE` / `MULTI_CHOICE` / `TEXT` / `NUMBER` | What kind of answer: pick one, pick many, type text, or type a number.                                                                           |
| `answer_options`             | JSON                                                      | The choices, e.g. `["Yes", "No"]`. Empty for text and number questions.                                                                          |
| `show_if_rule`               | JSON, empty = always show                                 | When to show this question, e.g. "only if `preparing_for_exam` = Yes". JSON because admins build these rules in the panel without a code change. |
| `display_order`              | int                                                       | The order questions are asked in.                                                                                                                |

## 17. `onboarding_answers`

**What it is for:** Each answer a student gives. One answer per question per student.
**Example row:** Rahul answered `preparing_for_exam` = "No".

| Column                   | Type                        | Meaning                                                                                                         |
| ------------------------ | --------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `student_id`             | FK → `students`             | Who answered.                                                                                                   |
| `onboarding_question_id` | FK → `onboarding_questions` | Which question. UNIQUE together with `student_id`.                                                              |
| `answer_value`           | JSON                        | The answer. JSON because it can be one choice (`"No"`), many choices (`["Coding","Music"]`) or a number (`16`). |

---

# 02.4 · Configuration and Operations

## 18. `system_settings`

**What it is for:** Every setting an admin can change without a code change. One row per setting.
**Main rows:**

| `setting_key`                  | Example `setting_value`                                                                                                                     | Meaning                                                                                                                                                          |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `reminder_policy`              | `{"PARENT_FORM_PENDING": {"interval_hours": 4, "max_reminders": 3, "recipients": ["PARENT", "CRO"]}, …}`                                    | Reminder rules **per stage**                                                                                                                                     |
| `quiet_hours`                  | `{"start": "08:00", "end": "20:00", "timezone": "Asia/Kolkata"}`                                                                            | Allowed sending window (the default for everyone)                                                                                                                |
| `channel_order`                | `{"default": ["WHATSAPP", "SMS", "EMAIL"], "PARENT_FORM_REMINDER": ["WHATSAPP", "EMAIL"]}`                                                  | Channel order, with optional per-message overrides                                                                                                               |
| `retry_delays_minutes`         | `[1, 5, 15]`                                                                                                                                | Waits between retries on the same channel                                                                                                                        |
| `parent_form_link_expiry_days` | `7`                                                                                                                                         | How long a form link works                                                                                                                                       |
| `study_nudge_policy`           | `{"check_time": "19:00", "nudge_student_after_days": 1, "nudge_parent_after_days": 2, "escalate_after_days": 3, "inactive_in_app_days": 3}` | Stage 6 daily study check: when it runs, and after how many days without a log the student / parent / CRO hear about it (CRO only if the app also wasn't opened) |
| `is_automation_enabled`        | `true`                                                                                                                                      | Master switch: `false` stops every automatic message                                                                                                             |
| `test_clock_offset_seconds`    | `0`                                                                                                                                         | Fast-forward for the demo (test mode only)                                                                                                                       |
| `mock_channel_failures`        | `{"WHATSAPP": "none", "SMS": "none", "EMAIL": "none"}`                                                                                      | Demo only: make a mock provider fail on purpose (`temporary` or `permanent`) to show retries and fallback                                                        |

| Column                | Type               | Meaning                                                                                                                                                                                                       |
| --------------------- | ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `setting_key`         | varchar, UNIQUE    | The setting's name, e.g. `quiet_hours`.                                                                                                                                                                       |
| `setting_value`       | JSON               | The value. JSON because settings have different shapes: a number (`4`), a time range (`{"start":"20:00","end":"08:00"}`) or a list (`["WHATSAPP","SMS","EMAIL"]`). The code checks every value before saving. |
| `updated_by_staff_id` | FK → `staff_users` | Which admin last changed it.                                                                                                                                                                                  |

## 19. `notification_templates`

**What it is for:** The list of message templates: one row per **message type per channel**. The actual text is in the 3 detail tables after this one.
**Example rows:** `parent_form_reminder` for SMS, for WhatsApp and for email (3 rows).

| Column                | Type                              | Meaning                                                                             |
| --------------------- | --------------------------------- | ----------------------------------------------------------------------------------- |
| `template_key`        | varchar                           | Which message this is, e.g. `parent_form_reminder`. UNIQUE together with `channel`. |
| `channel`             | enum `SMS` / `WHATSAPP` / `EMAIL` | Which channel this template is for. Tells you which detail table holds the text.    |
| `is_active`           | boolean                           | Turn a template off without deleting it.                                            |
| `updated_by_staff_id` | FK → `staff_users`                | Who last edited it.                                                                 |

## 20. `notification_template_sms_details`

**What it is for:** The SMS version of a template. One row per SMS template.

| Column                     | Type                                  | Meaning                                                                                                      |
| -------------------------- | ------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `notification_template_id` | FK → `notification_templates`, UNIQUE | Which template this belongs to.                                                                              |
| `sender_id`                | varchar                               | The 6-letter sender name, e.g. `ALCOVA`.                                                                     |
| `dlt_template_id`          | varchar                               | The template's registration number under Indian SMS rules (DLT).                                             |
| `message_text`             | text                                  | The text with blanks to fill, e.g. "Hi {{parent_name}}, please fill {{student_name}}'s form: {{form_link}}". |

## 21. `notification_template_whatsapp_details`

**What it is for:** The WhatsApp version of a template. One row per WhatsApp template.

| Column                     | Type                                  | Meaning                                                                                                                                                                               |
| -------------------------- | ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `notification_template_id` | FK → `notification_templates`, UNIQUE | Which template this belongs to.                                                                                                                                                       |
| `whatsapp_template_name`   | varchar                               | The name Meta approved for this template.                                                                                                                                             |
| `template_language`        | varchar                               | Language, e.g. `en`.                                                                                                                                                                  |
| `variable_mapping`         | JSON                                  | WhatsApp templates use numbered blanks ({{1}}, {{2}}). This says what goes in each, e.g. `{"1": "parent_name", "2": "form_link"}`.                                                    |
| `preview_text`             | text                                  | The approved template text with its numbered blanks, e.g. "Hi {{1}}, please complete {{2}}'s form: {{3}}". Used to build the exact text shown in the outbox and notification history. |

## 22. `notification_template_email_details`

**What it is for:** The email version of a template. One row per email template.

| Column                     | Type                                  | Meaning                                                                  |
| -------------------------- | ------------------------------------- | ------------------------------------------------------------------------ |
| `notification_template_id` | FK → `notification_templates`, UNIQUE | Which template this belongs to.                                          |
| `from_address`             | varchar                               | Sender address.                                                          |
| `subject`                  | varchar                               | Subject line with blanks, e.g. "Complete {{student_name}}'s onboarding". |
| `html_body`                | text                                  | Styled email text with blanks.                                           |
| `text_body`                | text                                  | Plain-text version with blanks.                                          |

## 23. `cro_escalations`

**What it is for:** The CRO's task list. Created when automation can't fix something by itself (the parent ignored every reminder, all channels failed, the student stopped using the app). Comes with context so the CRO knows what to do.
**Example row:** Rahul, reason `PARENT_FORM_NOT_SUBMITTED`, status `OPEN`, assigned to Priya.

| Column                 | Type                                 | Meaning                                                                                                                                              |
| ---------------------- | ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `student_id`           | FK → `students`                      | Which student needs help.                                                                                                                            |
| `assigned_cro_id`      | FK → `staff_users`                   | Which CRO must act.                                                                                                                                  |
| `resolved_by_staff_id` | FK → `staff_users`, empty while open | Who solved it.                                                                                                                                       |
| `stage_at_escalation`  | varchar                              | The stage the student was stuck in when this was created.                                                                                            |
| `escalation_reason`    | varchar                              | Why, e.g. `PARENT_FORM_NOT_SUBMITTED`, `APP_NOT_INSTALLED`, `ONBOARDING_INCOMPLETE`, `ALL_CHANNELS_FAILED`, `REPEATED_INACTIVITY`, `SESSION_MISSED`. |
| `escalation_context`   | JSON                                 | Helpful details for the CRO: reminders sent, last message status, a suggested action. JSON because the useful details differ by reason.              |
| `status`               | enum `OPEN` / `RESOLVED`             | Still to do, or done. Only one OPEN escalation per student per reason.                                                                               |
| `resolution_note`      | text                                 | What the CRO did, e.g. "Called parent, form filled".                                                                                                 |
| `resolved_at`          | datetime                             | When it was solved.                                                                                                                                  |

## 24. `staff_audit_log`

**What it is for:** A permanent record of everything a staff member did: granted a trial, paused a student, resent a message, changed a setting… Rows are never changed or deleted.
**Example row:** Priya paused Rahul's automation, reason "parent asked to wait until after exams".

| Column                  | Type                                                | Meaning                                                                                                      |
| ----------------------- | --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `performed_by_staff_id` | FK → `staff_users`                                  | Who did it.                                                                                                  |
| `student_id`            | FK → `students`, empty for setting/template changes | Which student it affected.                                                                                   |
| `action_type`           | varchar                                             | What was done, e.g. `GRANT_TRIAL`, `PAUSE_AUTOMATION`, `MANUAL_RESEND`, `UPDATE_SETTING`.                    |
| `action_details`        | JSON                                                | The details, including old and new values, e.g. `{"setting_key":"reminder_interval_hours","old":4,"new":6}`. |
| _(no `updated_at`)_     |                                                     | Rows are never edited.                                                                                       |

---

# 02.5 · Engagement (Stage 6)

## 25. `study_subjects`

**What it is for:** The list of subjects students can log study time for. A separate list keeps names consistent ("Maths" is never also "maths" or "Math").
**Example rows:** Maths, Physics, Chemistry, English.

| Column      | Type            | Meaning                                                            |
| ----------- | --------------- | ------------------------------------------------------------------ |
| `name`      | varchar, UNIQUE | Subject name.                                                      |
| `is_active` | boolean         | Hide a subject from the app without deleting old logs that use it. |

## 26. `study_logs`

**What it is for:** One row per student per day they submit a study log. The daily check uses this to see who **didn't** log today.
**Example row:** Rahul, 13 Dec 2026, note "Finished chapter 4".

| Column            | Type            | Meaning                                                                                                                                                                                |
| ----------------- | --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `student_id`      | FK → `students` | Whose log.                                                                                                                                                                             |
| `log_date`        | date            | **The day the log is for, in Indian date (IST).** The one date in the database not in UTC, because a study day is the student's local day. UNIQUE with `student_id` = one log per day. |
| `reflection_note` | text, optional  | The student's short note about the day.                                                                                                                                                |

## 27. `study_log_entries`

**What it is for:** The lines inside a day's log: one per subject studied. Total time for the day is calculated by adding these up.
**Example rows:** Maths, "Quadratic equations", 60 min · Physics, "Laws of motion", 45 min.

| Column             | Type                  | Meaning                                                                   |
| ------------------ | --------------------- | ------------------------------------------------------------------------- |
| `study_log_id`     | FK → `study_logs`     | Which day's log this line belongs to.                                     |
| `study_subject_id` | FK → `study_subjects` | Which subject. UNIQUE with `study_log_id` = one line per subject per day. |
| `topic`            | varchar               | What exactly was studied.                                                 |
| `minutes_spent`    | int                   | How long, in minutes.                                                     |

## 28. `student_sessions`

**What it is for:** Every class and 1:1 mentor session a student is booked into, and whether they attended. Used to send reminders before and alerts after a missed session.
**Example row:** Rahul, mentor session with Anil, 14 Dec 5:00 PM IST, `MISSED`.

| Column                  | Type                                                   | Meaning                                                                                                    |
| ----------------------- | ------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------- |
| `student_id`            | FK → `students`                                        | Whose session.                                                                                             |
| `conducted_by_staff_id` | FK → `staff_users` (role MENTOR)                       | Who runs the session.                                                                                      |
| `session_type`          | enum `CLASS` / `MENTOR_SESSION`                        | A group class or a 1:1 mentor session.                                                                     |
| `scheduled_at`          | datetime                                               | When it starts.                                                                                            |
| `ends_at`               | datetime                                               | When it ends.                                                                                              |
| `attendance_status`     | enum `SCHEDULED` / `ATTENDED` / `MISSED` / `CANCELLED` | SCHEDULED = upcoming. ATTENDED / MISSED = result. CANCELLED = called off; never triggers a "missed" alert. |
| `attendance_marked_at`  | datetime                                               | When attendance was recorded.                                                                              |

---

## Quick map: which table answers which question?

| Question                                            | Table                                          |
| --------------------------------------------------- | ---------------------------------------------- |
| Where is this student in onboarding?                | `students.current_stage`                       |
| How long have they been stuck?                      | `students.current_stage_entered_at`            |
| What happened to them, step by step?                | `student_stage_history`                        |
| Did this payment already start onboarding?          | `enrollment_events`                            |
| What's going to happen next, and when?              | `scheduled_jobs`                               |
| What messages were sent, and did they arrive?       | `notifications` + `notification_status_events` |
| What exactly did the message say?                   | `notification_<channel>_details`               |
| What does the parent's form say?                    | `parent_form_submissions`                      |
| What did the student answer in the app?             | `onboarding_answers`                           |
| What's the current reminder interval / quiet hours? | `system_settings`                              |
| What does the CRO need to do?                       | `cro_escalations`                              |
| Who changed what?                                   | `staff_audit_log`                              |
| Did the student log today / attend their session?   | `study_logs` / `student_sessions`              |
