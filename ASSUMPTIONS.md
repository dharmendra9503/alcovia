# Assumptions

The decisions we made where the brief is unclear. Each one is a product or business rule; how
it is built is in [docs/](docs/) and [DATABASE_TABLES.md](DATABASE_TABLES.md). Numbers are stable
because the code refers to them.

## What is real and what is simulated

| #   | Assumption                                                                                                                                                                                                                                                                                                               |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| A1  | Production providers are Razorpay (payments), MSG91 (SMS), WhatsApp Cloud API and Amazon SES (email). The Alcovia Android app already exists. In this build all of them are **simulated behind the same interfaces** (mock providers, a student-app simulator), so swapping in the real ones does not change the engine. |
| A88 | SMS sender IDs / DLT template IDs and WhatsApp template names are placeholders; in production every SMS and WhatsApp template must be registered (DLT) / approved (Meta) before use.                                                                                                                                     |

## Enrollment (Stage 1)

| #   | Assumption                                                                                                                                                          |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A6  | The checkout sends parent name, parent phone, parent email and student name in the payment notes. For a trial, staff type the same details.                         |
| A90 | Parent phones must be Indian mobiles and are stored as `+91XXXXXXXXXX`. Email is optional. The same phone number means the same parent (siblings share one parent). |
| A93 | Only a captured payment starts onboarding. A payment with unusable details (e.g. a wrong phone number) is saved and shown to staff, but starts nothing.             |
| A13 | A second payment for a child who is already enrolled (a double payment or a renewal) does not start onboarding again; it is linked to that student.                 |
| A8  | A new student goes to the active CRO with the fewest students still onboarding; staff can reassign.                                                                 |

## Parent form (Stage 2)

| #   | Assumption                                                                                                                                                                                                          |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A14 | The form link works for 7 days and once only. Every reminder carries the same link; after expiry the next reminder carries a new one. After submitting, changes go through the CRO.                                 |
| A17 | The brief doesn't define the form's fields, so the demo asks for the student's name and mobile (no student email), class, school, city and consent, stored flexibly so fields can change without a database change. |

## Messages, reminders and quiet hours

| #   | Assumption                                                                                                                                                                                                                                                           |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A62 | The **first** form link goes to the parent's phone (WhatsApp, else SMS) **and** email, as the brief asks. Reminders and CRO alerts go on **one** channel, so parents aren't messaged three times every 4 hours. The CRO is alerted only if a message reached nobody. |
| A22 | Channel order is WhatsApp → SMS → email (changeable in Settings). A temporary failure is retried on the same channel after 1, 5 and 15 minutes; a permanent one (wrong number, bounced email) moves to the next channel at once, and that address isn't used again.  |
| A56 | "Every 4 hours" is counted from when the last message was actually sent, so a reminder held until 8 AM moves the next ones too.                                                                                                                                      |
| A57 | "Between 8 AM and 8 PM IST" means 08:00 is allowed and 20:00 is not. This applies to every message, CRO alerts included. Messages held overnight go out between 08:00 and 08:30, not all at once.                                                                    |
| A73 | Waiting for the form or the app: the first message plus 3 reminders (about a day), then — one interval after the last reminder — the CRO gets a task. In the app's questions: 2 nudges to the student, then the CRO. A person converts better than a 4th message.    |
| A74 | Once the CRO has a task, automatic reminders for that stage stop (the CRO can still resend). A task open for more than 24 hours is marked overdue. If the student moves on by themselves, the task closes automatically.                                             |
| A66 | If the system stops in the middle of sending, that message is never sent again blindly — staff see it as "unconfirmed" and decide.                                                                                                                                   |

## App install (Stages 3–4)

| #    | Assumption                                                                                                                                                                                                                                                |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A75  | The APK is installed outside the Play Store, so an install can't be seen. The student's **first login** is the proof the app is installed; it moves them to in-app onboarding. The app link goes to the parent and to the student's mobile from the form. |
| A76  | The app link opens our download page; only a tap on "Download" counts as downloaded (messaging apps open links on their own for previews). Staff can then tell "never downloaded" from "downloaded but never logged in".                                  |
| A103 | Students log in with their mobile number and a one-time SMS code (the demo accepts a fixed code).                                                                                                                                                         |

## Adaptive questions (Stage 5)

| #   | Assumption                                                                                                                                                                                                                                                                                           |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A26 | The next question is the first one, in order, whose "show only when…" rule fits the answers so far. Rules compare earlier answers (is / is not / is one of, all or any) and are built from dropdowns. The server decides; the app only shows the question. A rule that can't work blocks publishing. |
| A27 | Questions are edited as a new version; a student keeps the version they started with.                                                                                                                                                                                                                |
| A29 | A student can go back and change an answer, but not skip ahead. Answers that no longer apply are removed. The last answer makes the student Active, and the answers are then read-only.                                                                                                              |

## Staff and settings

| #   | Assumption                                                                                                                                                                                |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A53 | Staff can pause / resume, resend, move a student one stage forward, reassign or close — each with a written reason, recorded with their name. No backward moves.                          |
| A34 | Settings changes (reminders, quiet hours, channel order, the master switch) apply to the next message without a deploy, and are recorded with who changed them and the old and new value. |

## Ongoing nudges (Stage 6)

| #   | Assumption                                                                                                                                                                                                                                                                                                                                                                             |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A77 | Every day at 7 PM IST: 1 day without a study log → nudge the student; 2 days → nudge the parent; 3 days with no log **and** no app use for 3 days → the CRO gets a task. A student who still opens the app is around and only forgetting to log, so they get another nudge instead of a CRO call. All of these numbers and the check time are editable in **Settings → Study nudges**. |

## Not in this version

| #   | Assumption                                                                                                                                                                                                                                                                                        |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A79 | Designed but not built: real provider connections, checking Razorpay for missed payments, class / mentor-session reminders, an AI profile summary for the CRO, staff roles (everyone can do everything), per-parent quiet hours, trial expiry, other languages, and more than one worker machine. |

## How success is measured

| #   | Assumption                                                                                                                                                                                                                            |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A80 | Time from payment to active; drop-off per stage; which reminder converts; delivery, failure and fallback rates per channel; CRO tasks and time to resolve; duplicate sends and overdue jobs (both must stay 0); daily study-log rate. |
