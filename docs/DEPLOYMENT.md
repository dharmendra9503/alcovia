# Deploying the demo on Railway

Three services in one Railway project:

| Service    | What it runs                                                                                                             | Config file                  |
| ---------- | ------------------------------------------------------------------------------------------------------------------------ | ---------------------------- |
| **MySQL**  | The database (Railway's MySQL)                                                                                           | —                            |
| **App**    | The API **and** the built web app on one address (`/` = panel, `/api` = API). Runs migrations + seed before each deploy. | `deploy/railway.app.json`    |
| **Worker** | Sends every message, reminder and escalation                                                                             | `deploy/railway.worker.json` |

It runs as a **public demo**: production settings, but the demo tools (simulators, fast-forward
clock) stay on (`DEMO_DEPLOYMENT=true`). Messages are mocked — nothing reaches real phones.

## 1 · Create the services

1. Railway project → **+ New** → **Database** → **MySQL**. Rename it `MySQL` (the variables below refer to that name).
2. **+ New** → **GitHub Repo** → this repo. Rename the service `App`.
   - Nothing else to set for the build: Railway runs `npm run build` (the web app) and `npm start`
     (migrations + seed, then the API that also serves the web app).
   - **Settings → Networking → Generate Domain** (port: the one Railway suggests — the app listens on `PORT`).
   - Optional: **Settings → Config-as-code** → `deploy/railway.app.json` adds a health check.
3. **+ New** → **GitHub Repo** → this repo again. Rename it `Worker`.
   - **Settings → Deploy → Custom Start Command:** `npm run start:worker`
     (or **Config-as-code** → `deploy/railway.worker.json`, which sets the same).
   - No domain (it has no web page).

## 2 · Variables

Make two secrets on your computer (each run gives a new value):

```bash
openssl rand -hex 32
```

**Project → Settings → Shared Variables** (used by both App and Worker):

| Variable                     | Value                                                                           |
| ---------------------------- | ------------------------------------------------------------------------------- |
| `NODE_ENV`                   | `production`                                                                    |
| `TEST_MODE`                  | `true`                                                                          |
| `DEMO_DEPLOYMENT`            | `true`                                                                          |
| `NOTIFICATION_PROVIDER_MODE` | `mock`                                                                          |
| `DB_HOST`                    | `${{MySQL.MYSQLHOST}}`                                                          |
| `DB_PORT`                    | `${{MySQL.MYSQLPORT}}`                                                          |
| `DB_USER`                    | `${{MySQL.MYSQLUSER}}`                                                          |
| `DB_PASSWORD`                | `${{MySQL.MYSQLPASSWORD}}`                                                      |
| `DB_NAME`                    | `${{MySQL.MYSQLDATABASE}}`                                                      |
| `ACCESS_TOKEN_SECRET`        | first `openssl` value                                                           |
| `LINK_TOKEN_SECRET`          | second `openssl` value (App builds links, Worker sends them — must be the same) |
| `RAZORPAY_WEBHOOK_SECRET`    | any long random text                                                            |
| `WEB_BASE_URL`               | `https://${{App.RAILWAY_PUBLIC_DOMAIN}}`                                        |
| `API_BASE_URL`               | `https://${{App.RAILWAY_PUBLIC_DOMAIN}}`                                        |

Then share them with both services (Shared Variables → **Share** → App, Worker).

**App only** (App → Variables):

| Variable               | Value                                                          |
| ---------------------- | -------------------------------------------------------------- |
| `SERVE_WEB_APP`        | `true`                                                         |
| `CORS_ALLOWED_ORIGINS` | `https://${{App.RAILWAY_PUBLIC_DOMAIN}}`                       |
| `APK_DOWNLOAD_URL`     | `https://${{App.RAILWAY_PUBLIC_DOMAIN}}/app-download/demo-apk` |

## 3 · Deploy and check

Deploy App first (its start creates the tables and the demo data — safe to repeat), then Worker.

- `https://<your-app-domain>/api/health` → `"status":"ok","database":"connected"`
- `https://<your-app-domain>` → sign in with `admin@alcovia.test` / `Alcovia@123`
- Follow "Test the whole product" in the README. Worker logs show `worker.started` and a heartbeat.

## Notes

- **Every App start** runs migrations (only new ones apply) and the seed (it skips what exists) — data stays.
- **Start clean** on Railway: `railway ssh` into App, then `export PATH="/mise/shims:$PATH"` and
  `npm run db:reset -w server`. The Worker re-creates its recurring jobs (7 PM study check,
  stuck-send check) by itself within ~2 minutes — no restart needed.
- The demo staff password is public (README). For anything beyond a demo: change it, set
  `TEST_MODE=false`, remove `DEMO_DEPLOYMENT`, and connect real providers.
