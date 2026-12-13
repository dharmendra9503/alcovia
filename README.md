# Alcovia — Zero-Touch Onboarding & Engagement Engine

Takes a student from **payment (or admin trial) to actively using the app** with no manual chasing:
parent form link → reminders every 4 h, only 08:00–20:00 IST → app link → first login →
adaptive in-app questions → daily study-log nudges. When automation runs out, a CRO gets a task.
Staff watch and step in from an admin panel. TypeScript · Node.js (Express, Sequelize) · MySQL · React.

## Run it (Node ≥ 22.6, MySQL 8+)

```bash
npm install
cp server/.env.example server/.env && cp web/.env.example web/.env   # set DB_USER / DB_PASSWORD
npm run db:create && npm run db:migrate && npm run db:seed
npm run dev:api & npm run dev:worker & npm run dev:web               # open http://localhost:5173
```

Login `admin@alcovia.test` / `Alcovia@123` · student app demo code `123456` ·
tests: `npm test` (unit), `npm run test:e2e` (whole journey on a fresh DB). Click-by-click: [docs/DEMO.md](docs/DEMO.md).

## How it holds up

- **MySQL is the source of truth;** an API and a separate worker. Every future action is a row in
  `scheduled_jobs`, claimed with `FOR UPDATE SKIP LOCKED` — restart-safe, several workers never collide.
- **No duplicates by construction:** UNIQUE keys on payment events, job keys and message keys;
  each message is saved _before_ it is sent, and an interrupted send is never resent blindly.
- **Failures degrade, not stop:** retry after 1 / 5 / 15 min, then WhatsApp → SMS → email;
  nothing left → CRO escalation.
- **Live changes without a deploy:** reminder policy, quiet hours, channel order and the master
  switch are settings, each read by one function; questions are versioned and edited in the panel.

## Key assumptions ([all 60+ in ASSUMPTIONS.md](ASSUMPTIONS.md))

Providers (Razorpay, MSG91, WhatsApp Cloud, SES) and the Android app are mocked behind real
interfaces · the APK is outside the Play Store, so **first login = installed** · the form link goes
by phone **and** email, reminders by one channel with fallback · 3 reminders, then the CRO
(reminders stop) · a student keeps the question version they started with · Stage 6 is built as the
daily study-log example (7 PM: student → parent → CRO). Design and diagrams: [docs/](docs/),
tables: [DATABASE_TABLES.md](DATABASE_TABLES.md).
