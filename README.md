# Alcovia — Zero-Touch Student Onboarding & Engagement Engine

Takes a student from payment (or admin trial) to actively using the app with no manual
chasing: secure parent form link → reminders that respect IST quiet hours → app link →
adaptive in-app questions, with an admin panel to watch and step in.
Stack: TypeScript · Node.js (Express, Sequelize) · MySQL · React (Vite).

## Run it

Requires Node ≥ 22.6 and MySQL 8+.

```bash
npm install
cp server/.env.example server/.env   # set DB_USER / DB_PASSWORD
cp web/.env.example web/.env
npm run db:create && npm run db:migrate && npm run db:seed
npm run dev:api      # http://localhost:4000/api/health
npm run dev:worker
npm run dev:web      # http://localhost:5173
```

Demo staff login: `admin@alcovia.test` / `Alcovia@123`. Messaging and payments are mocked
(`NOTIFICATION_PROVIDER_MODE=mock`); test mode adds a fast-forward clock.

## Try it

Sign in at http://localhost:5173, then:

- **Demo tools → Razorpay payment**: sends a signed `payment.captured` webhook through the real
  handler. Deliver it 2–3 times: one student, the rest "already received".
- **Grant trial**: the same onboarding, started by staff.
- **Students / Message outbox filters**: search, stage, CRO ("Assigned to me" for a CRO),
  source, "Needs a human"; channel, "Problems only", who it went to, message type, today / 7 days.
  Filters live in the URL, so a filtered view can be bookmarked or shared.
- **Students → a student**: CRO assigned, form link, every message sent (each retry and
  fallback), stage history, open escalations and the jobs the worker will run.
- **Clock bar** (top, test mode): `+1 h`, `+4 h`, `Next 8 AM`, `Next job →` fast-forward the
  app's time; the worker then runs whatever became due — reminders every 4 h, held at night,
  an escalation after the 3rd. Keep `npm run dev:worker` running.
- **Parent form**: open the form link from a student page (or the outbox) — submitting it moves
  the student on and sends the app link.
- **Demo tools → Student app**: log in with the student's number (demo code `123456`); the
  first login moves the student to in-app onboarding, then the server asks the adaptive
  questions one by one — the last answer makes the student Active.
- **Onboarding questions**: make a draft, add a question with a rule (e.g. show only for class
  11–12), check it in "Try the flow", publish — new students get the new version.
- **Pipeline / Needs attention**: where everyone is, and the list a CRO works through
  (resolve escalations, retry failed jobs, confirm unconfirmed messages).
- **A student → Step in**: pause / resume, resend, move forward, reassign, close — each asks for a
  reason and lands in the **Audit log**.
- **Settings**: reminders per stage, allowed hours, channel order ("WhatsApp first, then email"),
  retries, link expiry, and the master switch — live, no deploy.
- **Stage 6 (study logs)**: in the student app simulator an Active student logs today's study;
  at 7 PM IST (fast-forward with the clock bar) students who didn't log get a nudge, the parent
  after 2 days, the CRO after 3 days with no app activity.
- **Demo tools → Provider failures**: make WhatsApp / SMS / email fail to watch retries,
  fallback and escalation in the **Message outbox**.

## Assumptions

All assumptions are listed in [ASSUMPTIONS.md](ASSUMPTIONS.md). Architecture and
conventions: [docs/](docs/). Tables: [DATABASE_TABLES.md](DATABASE_TABLES.md).
