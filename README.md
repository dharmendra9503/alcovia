# Alcovia · Zero-Touch Onboarding Engine

Takes a student from **payment to actively using the app — without anyone chasing.**

```
 Payment / trial ──▶ Parent form link ──▶ App link ──▶ First login ──▶ Adaptive questions ──▶ Active ──▶ Daily nudges
                     reminders every 4 h, only 8 AM–8 PM IST · WhatsApp → SMS → email · a CRO steps in when automation runs out
```

An **API** takes payments, form submits and app calls; a separate **worker** sends every message and
reminder; **MySQL** holds every pending action, so nothing is lost on a restart. Staff watch and step in
from an **admin panel**. Payments, WhatsApp/SMS/email and the Android app are **simulated** behind the
real interfaces, and a **fast-forward clock** lets you see a day of reminders in a minute.

**Live demo:** **https://alcovia.online** — sign in with `admin@alcovia.test` / `Alcovia@123` and follow
[the steps below](#2--test-the-whole-product-step-by-step). Messages are simulated; nothing reaches a real phone.

**Stack:** TypeScript · Node.js 22 (Express, Sequelize) · MySQL 8 · React + Tailwind

---

## 1 · Start it

Needs **Node 22.6+** and **MySQL 8+**.

```bash
npm install
cp server/.env.example server/.env      # set DB_USER and DB_PASSWORD
cp web/.env.example web/.env
npm run db:create
npm run db:reset                        # tables + demo data (run again any time for a clean start)
```

Then three terminals:

| Terminal | Command              | What it is                                                      |
| -------- | -------------------- | --------------------------------------------------------------- |
| 1        | `npm run dev:api`    | API on http://localhost:4000                                    |
| 2        | `npm run dev:worker` | Sends messages, reminders and escalations — **keep it running** |
| 3        | `npm run dev:web`    | Admin panel on **http://localhost:5173**                        |

**Sign in:** `admin@alcovia.test` / `Alcovia@123` · **Student app code:** `123456`

> **The clock bar** at the top of every page moves the app's time: **+1 h**, **+4 h**, **Next 8 AM**,
> **Next job →**, **Reset**. Nothing is faked — the worker simply runs whatever became due.

---

## 2 · Test the whole product, step by step

Follow the steps in order; each one builds on the one before. If it is after 8 PM IST, messages wait
for the morning — press **Next 8 AM** first.

### Stage 1 — Payment or trial starts onboarding

| #   | Do                                                                                                                                  | You should see                                                                                               |
| --- | ----------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| 1   | **Demo tools → Razorpay payment.** Keep the sample details, set _Deliver the webhook_ to **Twice**, press **Send payment webhook**. | Delivery 1: _Onboarding started_. Delivery 2: _Already received — nothing done again_. One student, not two. |
| 2   | **Grant trial** → fill the form → press **Grant trial** twice quickly.                                                              | One new student; the second press says it was already received.                                              |

### Stage 2 — Parent form link and reminders

| #   | Do                                                  | You should see                                                                                                                                                                  |
| --- | --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 3   | **Students** → open the student from step 1.        | Stage _Parent form pending_, a CRO assigned. **Messages:** the form link on **WhatsApp** and **email**, and a _new student_ alert to the CRO.                                   |
| 4   | Press **Next job →** on the clock bar, a few times. | **Reminder 1, 2, 3** — each **4 hours** after the last; any due after 8 PM is held to 8 AM. After the 3rd, a red **Needs a human** task, also listed under **Needs attention**. |

### Stage 3 — Form submitted, app link sent

| #   | Do                                                                                                                           | You should see                                                                                                                                              |
| --- | ---------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 5   | On the student page, **Parent form link → Copy link**, open it (a phone-sized window looks best), fill it in and **Submit**. | _All done_. The student moves to **App install pending**; the CRO task closes by itself; **Messages** shows the app link to the parent **and** the student. |
| 6   | Open the form link again.                                                                                                    | _Already submitted_ — a link works once.                                                                                                                    |

### Stage 4 — App installed (first login)

| #   | Do                                                                                                     | You should see                                               |
| --- | ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------ |
| 7   | **Message outbox** → copy the app link from the parent's message, open it, press **Download the app**. | _Download recorded_; the student page shows **Link tapped**. |
| 8   | **Demo tools → Student app** → **Use** next to the student → **Log in** (code `123456`).               | _First login_ — the student moves to **In-app onboarding**.  |

### Stage 5 — Adaptive questions

| #   | Do                                                                                                                                                                                               | You should see                                                                                                    |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------- |
| 9   | In the simulated phone, answer the questions: say **Yes** to a competitive exam, and pick **Business** as what you enjoy.                                                                        | Questions appear only when they fit: _which exam_ and _exam year_ after Yes, _your business idea_ after Business. |
| 10  | Press **← Back**, change _Yes_ to **No**, and continue.                                                                                                                                          | The exam questions disappear; their answers are removed. The last answer: **Active**.                             |
| 11  | **Onboarding questions → Edit as new draft** → **+ Add question** → under _When is this question shown?_ choose **Show only when…** and pick an earlier answer → **Try the flow** → **Publish**. | The new question appears only for matching answers. Students who already started keep their version.              |

### Stage 6 — Daily nudges

| #   | Do                                                                                                            | You should see                                                                                                        |
| --- | ------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| 12  | **Student app** (logged in as the Active student) → add a subject, minutes and topic → **Log today's study**. | The day fills in on the 7-day strip and on the student page (**Study habit**).                                        |
| 13  | Press **Next job →** until it is 7 PM the **next** day, then again a day later.                               | No log for a day → the **student** is nudged; two days → the **parent**; three days with no app use → a **CRO task**. |

### When things go wrong, and when staff step in

| #   | Do                                                                                                                                                                                     | You should see                                                                                                                        |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| 14  | **Demo tools → Provider failures** → WhatsApp: **Permanent failure** → **Save**. Then **Razorpay payment** → **New payment id**, change the student's name → **Send payment webhook**. | In the **Message outbox**: WhatsApp _failed_, then the same message by **SMS** — fallback. Afterwards set WhatsApp back to **Works**. |
| 15  | **Needs attention** → **Resolve** a task with a note. Open a student → **Step in → Pause automation** with a reason.                                                                   | The task closes; the student shows _Automation paused_; **Audit log** shows who did it and why.                                       |
| 16  | **Settings → Channel order** → remove **SMS** (✕) → **Save**.                                                                                                                          | The next message uses WhatsApp, then email — no deploy. **Audit log** shows the old and new value.                                    |

### Automated checks

```bash
npm test             # 72 tests of the rules (quiet hours, retries, questions, nudges…)
npm run test:e2e     # the whole journey above on a fresh database, in ~3 seconds
```

---

## 3 · Read more

|                                              |                                                                    |
| -------------------------------------------- | ------------------------------------------------------------------ |
| [ASSUMPTIONS.md](ASSUMPTIONS.md)             | Every decision made where the brief is unclear                     |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | How it works inside: worker, sending, reminders, questions, nudges |
| [DATABASE_TABLES.md](DATABASE_TABLES.md)     | Every table in plain words                                         |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)     | Putting the demo online (Railway: MySQL, App, Worker)              |
| [AGENTS.md](AGENTS.md)                       | Rules for anyone (or any AI agent) changing the code               |
