/**
 * End-to-end: the whole student journey on a FRESH database, through the real
 * HTTP API and the real worker code (runDueJobs), with time moved by the same
 * clock offset the demo's fast-forward uses.
 *
 *   npm run test:e2e        (uses DB_NAME=alcovia_e2e — never your demo database)
 */
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';
import path from 'path';
import { readdir } from 'fs/promises';
import { fileURLToPath, pathToFileURL } from 'url';

import { fromZonedTime, formatInTimeZone } from 'date-fns-tz';
import mysql from 'mysql2/promise';
import { QueryTypes, type Transaction } from 'sequelize';

import { SETTING_KEYS } from '@alcovia/shared/settings.ts';

import { config } from '#config/env.config.ts';
import { clock } from '#core/clock.ts';
import { refreshClock } from '#core/refresh-clock.ts';
import { deriveLinkToken } from '#core/token.ts';
import sequelize from '#database/index.ts';
import { migrator } from '#database/migrator.ts';
import { createApp } from '#http/app.ts';
import { ensureDailyEngagementCheckScheduled } from '#modules/engagement/handlers/daily-engagement-check.handler.ts';
import { runDueJobs } from '#modules/scheduler/job-runner.ts';
import { setSetting } from '#modules/settings/settings.service.ts';

const DB_NAME = config.get('DB_NAME');
if (!DB_NAME.endsWith('_e2e')) throw new Error(`Refusing to run: DB_NAME "${DB_NAME}" must end with _e2e`);

const IST = 'Asia/Kolkata';
let baseUrl = '';
let server: ReturnType<ReturnType<typeof createApp>['listen']>;
let staffCookie = '';

// ── helpers ─────────────────────────────────────────────────────────────────

async function call<T = Record<string, unknown>>(
  method: string,
  urlPath: string,
  body?: unknown,
  options: { bearer?: string; cookie?: string } = {}
): Promise<{ status: number; body: T; headers: Headers }> {
  const response = await fetch(`${baseUrl}/api${urlPath}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...((options.cookie ?? staffCookie) ? { Cookie: options.cookie ?? staffCookie } : {}),
      ...(options.bearer ? { Authorization: `Bearer ${options.bearer}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  return { status: response.status, body: (text ? JSON.parse(text) : null) as T, headers: response.headers };
}

const rows = <T extends object>(sql: string, replacements: Record<string, unknown> = {}) =>
  sequelize.query<T>(sql, { replacements, type: QueryTypes.SELECT });

/** Run the worker until nothing is due (what the real worker loop does every 2 seconds). */
async function runWorker(): Promise<void> {
  for (let tick = 0; tick < 50; tick += 1) {
    await refreshClock();
    if ((await runDueJobs('e2e-worker')) === 0) return;
  }
  throw new Error('Worker did not settle');
}

/** Move app time to `target` (forward only), exactly like the demo's fast-forward. */
async function setAppTime(target: Date): Promise<void> {
  const offset = Math.ceil((target.getTime() - Date.now()) / 1000);
  assert.ok(offset >= clock.offsetSeconds(), 'time only moves forward');
  await setSetting(SETTING_KEYS.TEST_CLOCK_OFFSET_SECONDS, offset, null);
  await refreshClock();
}

const istAt = (dayOffset: number, hourMinute: string) => {
  const base = formatInTimeZone(new Date(Date.now() + dayOffset * 86_400_000), IST, 'yyyy-MM-dd');
  return fromZonedTime(`${base}T${hourMinute}:00`, IST);
};

async function pay(name: string, phone: string, email: string | null, deliveries = 1) {
  const { body } = await call<{ deliveries: Array<{ result: { outcome: string; studentId: number } }> }>(
    'POST',
    '/dev/razorpay/payments',
    { parentName: `Parent of ${name}`, parentPhone: phone, parentEmail: email, studentName: name, deliveries }
  );
  return body.deliveries;
}

async function messagesOf(studentId: number) {
  return rows<{
    recipient_type: string;
    channel: string;
    delivery_status: string;
    template_key: string;
    fallback: number | null;
  }>(
    `SELECT n.recipient_type, n.channel, n.delivery_status, t.template_key, n.fallback_for_notification_id AS fallback
       FROM notifications n JOIN notification_templates t ON t.id = n.notification_template_id
      WHERE n.student_id = :studentId ORDER BY n.id`,
    { studentId }
  );
}

const stageOf = async (studentId: number) =>
  (await rows<{ current_stage: string }>('SELECT current_stage FROM students WHERE id = :studentId', { studentId }))[0]!
    .current_stage;

// ── fresh database ──────────────────────────────────────────────────────────

before(async () => {
  const connection = await mysql.createConnection({
    host: config.get('DB_HOST'),
    port: config.get('DB_PORT'),
    user: config.get('DB_USER'),
    password: config.get('DB_PASSWORD'),
  });
  await connection.query(
    `CREATE DATABASE IF NOT EXISTS \`${DB_NAME}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
  );
  await connection.end();

  await migrator.down({ to: 0 });
  await migrator.up();
  const seedersDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '../src/database/seeders');
  for (const file of (await readdir(seedersDir)).filter(name => name.endsWith('.ts')).sort()) {
    const mod = (await import(pathToFileURL(path.join(seedersDir, file)).href)) as {
      seed: (t: Transaction) => Promise<string>;
    };
    await sequelize.transaction(t => mod.seed(t));
  }

  // Start the day at 10:00 IST tomorrow, inside the allowed hours.
  await setAppTime(istAt(1, '10:00'));
  await ensureDailyEngagementCheckScheduled(clock.now());

  server = createApp().listen(0);
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

after(async () => {
  server?.close();
  await sequelize.close();
});

// ── the journey ─────────────────────────────────────────────────────────────

describe('full student journey (fresh database, real API + worker)', () => {
  const ids: Record<'A' | 'B' | 'C', number> = { A: 0, B: 0, C: 0 };

  it('staff log in', async () => {
    const login = await call('POST', '/auth/login', { email: 'admin@alcovia.test', password: 'Alcovia@123' });
    assert.equal(login.status, 200);
    staffCookie = (login.headers.get('set-cookie') ?? '').split(';')[0];
    assert.match(staffCookie, /^alcovia_staff_session=/);
  });

  it('a payment delivered twice starts onboarding once', async () => {
    const deliveries = await pay('Asha A', '9800000101', 'a.parent@example.com', 2);
    assert.deepEqual(
      deliveries.map(item => item.result.outcome),
      ['CREATED', 'DUPLICATE_EVENT']
    );
    ids.A = deliveries[0].result.studentId;
    assert.equal(await stageOf(ids.A), 'PARENT_FORM_PENDING');
  });

  it('the worker sends the form link (WhatsApp + email) and alerts the CRO', async () => {
    await runWorker();
    const sent = await messagesOf(ids.A);
    assert.ok(
      sent.some(
        m => m.template_key === 'PARENT_FORM_LINK' && m.channel === 'WHATSAPP' && m.delivery_status === 'DELIVERED'
      )
    );
    assert.ok(sent.some(m => m.template_key === 'PARENT_FORM_LINK' && m.channel === 'EMAIL'));
    assert.ok(sent.some(m => m.template_key === 'CRO_NEW_STUDENT' && m.recipient_type === 'CRO'));
    const [reminder] = await rows<{ hours: number }>(
      `SELECT TIMESTAMPDIFF(MINUTE, (SELECT MIN(sent_at) FROM notifications WHERE student_id = :id AND recipient_type = 'PARENT'), run_at) / 60 AS hours
         FROM scheduled_jobs WHERE student_id = :id AND job_type = 'STAGE_REMINDER'`,
      { id: ids.A }
    );
    assert.equal(Math.round(Number(reminder.hours)), 4, 'reminder 1 is 4 h after the real send');
  });

  it('the parent submits the form → app install pending, app link to parent and student', async () => {
    const [link] = await rows<{ id: number }>('SELECT id FROM parent_form_links WHERE student_id = :id', { id: ids.A });
    const token = deriveLinkToken('parent-form-link', link.id);
    assert.equal((await call<{ state: string }>('GET', `/onboard/${token}`)).body.state, 'OPEN');
    const form = {
      studentName: 'Asha A',
      studentPhone: '9800000201',
      classGrade: '9',
      schoolName: 'KV',
      city: 'Pune',
      consent: true,
    };
    assert.equal((await call('POST', `/onboard/${token}`, form)).status, 201);
    assert.equal((await call<{ state: string }>('POST', `/onboard/${token}`, form)).body.state, 'ALREADY_SUBMITTED');
    assert.equal(await stageOf(ids.A), 'APP_INSTALL_PENDING');

    await runWorker();
    const sent = await messagesOf(ids.A);
    assert.ok(sent.some(m => m.template_key === 'APP_LINK' && m.recipient_type === 'PARENT'));
    assert.ok(sent.some(m => m.template_key === 'APP_LINK_STUDENT' && m.recipient_type === 'STUDENT'));
  });

  it('download tap, then the first login moves the student to in-app onboarding', async () => {
    const token = deriveLinkToken('app-download-link', ids.A);
    assert.equal((await call('POST', `/app-download/${ids.A}/${token}`)).status, 200);
    const login = await call<{ token: string; isFirstLogin: boolean }>('POST', '/student-app/login', {
      phone: '9800000201',
      otp: config.get('DEMO_STUDENT_OTP'),
    });
    assert.equal(login.body.isFirstLogin, true);
    assert.equal(await stageOf(ids.A), 'IN_APP_ONBOARDING');

    // Adaptive questions: "No" skips the exam branch; the last answer makes the student Active.
    const bearer = login.body.token;
    const answer = (questionKey: string, value: unknown) =>
      call<{ status: string; question: { key: string } | null }>(
        'POST',
        '/student-app/onboarding/answers',
        { questionKey, value },
        { bearer }
      );
    assert.equal((await answer('grade', '9')).body.question?.key, 'preparing_for_exam');
    assert.equal((await answer('preparing_for_exam', 'No')).body.question?.key, 'main_interest');
    assert.equal((await answer('which_exam', 'JEE')).status, 409, 'a hidden question is refused');
    assert.equal((await answer('main_interest', 'Arts')).body.status, 'COMPLETED');
    assert.equal(await stageOf(ids.A), 'ACTIVE');

    // Stage 6: log today's study.
    const log = await call(
      'POST',
      '/student-app/study-logs/today',
      { entries: [{ subjectId: 1, topic: 'Fractions', minutes: 40 }] },
      { bearer }
    );
    assert.equal(log.status, 200);
  });

  it('stage 6: logged → no nudge; 1 missed day → student (even if the check runs late); 2 → parent', async () => {
    const nextCheck = async () =>
      (
        await rows<{ run_at: Date }>(
          `SELECT run_at FROM scheduled_jobs WHERE job_type = 'DAILY_ENGAGEMENT_CHECK' AND status = 'PENDING' ORDER BY run_at LIMIT 1`
        )
      )[0]!;
    const nudges = async () =>
      (await messagesOf(ids.A)).filter(m => m.template_key.startsWith('STUDY_LOG_NUDGE')).length;

    await setAppTime(new Date(new Date((await nextCheck()).run_at).getTime() + 1000));
    await runWorker();
    assert.equal(await nudges(), 0, 'logged today: nothing sent');

    // This check runs 13 h LATE (next morning, as after "Next 8 AM"): it must still judge
    // its own day — one missed day → the student, not the parent.
    await setAppTime(new Date(new Date((await nextCheck()).run_at).getTime() + 13 * 3_600_000));
    await runWorker();
    const afterDay1 = await messagesOf(ids.A);
    assert.ok(
      afterDay1.some(m => m.template_key === 'STUDY_LOG_NUDGE_STUDENT'),
      'one missed day: student nudged'
    );
    assert.ok(!afterDay1.some(m => m.template_key === 'STUDY_LOG_NUDGE_PARENT'), 'a late check does not skip a day');

    await setAppTime(new Date(new Date((await nextCheck()).run_at).getTime() + 1000));
    await runWorker();
    assert.ok(
      (await messagesOf(ids.A)).some(m => m.template_key === 'STUDY_LOG_NUDGE_PARENT'),
      'two missed days: parent nudged'
    );
  });

  it('no response: three reminders 4 h apart (held at night), then a CRO escalation', async () => {
    ids.B = (await pay('Bilal B', '9800000102', null))[0].result.studentId;
    await runWorker();
    for (let reminder = 1; reminder <= 4; reminder += 1) {
      const [next] = await rows<{ run_at: Date }>(
        `SELECT run_at FROM scheduled_jobs WHERE student_id = :id AND job_type = 'STAGE_REMINDER' AND status = 'PENDING'`,
        { id: ids.B }
      );
      assert.ok(next, `reminder job ${reminder} is waiting`);
      await setAppTime(new Date(new Date(next.run_at).getTime() + 1000));
      await runWorker();
      // A reminder due after 20:00 IST is held until the next morning — let the morning come.
      const [held] = await rows<{ run_at: Date }>(
        `SELECT MAX(run_at) AS run_at FROM scheduled_jobs WHERE student_id = :id AND status = 'PENDING' AND job_type = 'SEND_NOTIFICATION'`,
        { id: ids.B }
      );
      if (held?.run_at) {
        const heldAt = new Date(held.run_at);
        const hour = Number(formatInTimeZone(heldAt, IST, 'H'));
        assert.ok(hour >= 8 && hour < 20, 'nothing is ever scheduled in quiet hours');
        await setAppTime(new Date(heldAt.getTime() + 1000));
        await runWorker();
      }
    }
    const reminders = (await messagesOf(ids.B)).filter(m => m.template_key === 'PARENT_FORM_REMINDER');
    assert.equal(reminders.length, 3);
    const [escalation] = await rows<{ escalation_reason: string; status: string }>(
      'SELECT escalation_reason, status FROM cro_escalations WHERE student_id = :id',
      { id: ids.B }
    );
    assert.deepEqual(escalation, { escalation_reason: 'PARENT_FORM_NOT_SUBMITTED', status: 'OPEN' });
    assert.ok((await messagesOf(ids.B)).some(m => m.template_key === 'CRO_ESCALATION'));
  });

  it('a failing channel falls back: WhatsApp down → SMS', async () => {
    await call('PUT', '/dev/mock-failures', { WHATSAPP: 'permanent', SMS: 'none', EMAIL: 'none' });
    const morning = istAt(10, '10:00');
    if (morning > clock.now()) await setAppTime(morning);
    ids.C = (await pay('Chirag C', '9800000103', null))[0].result.studentId;
    await runWorker();
    await call('PUT', '/dev/mock-failures', { WHATSAPP: 'none', SMS: 'none', EMAIL: 'none' });
    const parentLink = (await messagesOf(ids.C)).filter(m => m.template_key === 'PARENT_FORM_LINK');
    assert.deepEqual(
      parentLink.map(m => [m.channel, m.delivery_status, m.fallback !== null]),
      [
        ['WHATSAPP', 'FAILED', false],
        ['SMS', 'DELIVERED', true],
      ]
    );
  });

  it('admin views and actions: pipeline, needs attention, pause (audited)', async () => {
    const pipeline = await call<{ stages: Array<{ stage: string; count: number }> }>('GET', '/admin/pipeline');
    const countOf = (stage: string) => pipeline.body.stages.find(item => item.stage === stage)!.count;
    assert.equal(countOf('ACTIVE'), 1);
    assert.equal(countOf('PARENT_FORM_PENDING'), 2);

    const attention = await call<{ escalations: Array<{ studentId: number }> }>('GET', '/admin/attention');
    assert.ok(attention.body.escalations.some(item => item.studentId === ids.B));

    assert.equal(
      (await call('POST', `/admin/students/${ids.C}/actions/pause`, { reason: 'Parent asked for a week' })).status,
      200
    );
    const [audit] = await rows<{ action_type: string }>(
      'SELECT action_type FROM staff_audit_log WHERE student_id = :id ORDER BY id DESC LIMIT 1',
      { id: ids.C }
    );
    assert.equal(audit.action_type, 'PAUSE_AUTOMATION');
  });

  it('clock Reset brings the daily study check back from the fast-forwarded future', async () => {
    const pendingChecks = () =>
      rows<{ run_at: Date }>(
        `SELECT run_at FROM scheduled_jobs WHERE job_type = 'DAILY_ENGAGEMENT_CHECK' AND status = 'PENDING'`
      );
    // Fast-forward 10 days: the chain moves on and plans its next run ~10 days from real time.
    await setAppTime(new Date(clock.now().getTime() + 10 * 86_400_000));
    await runWorker();
    const [ahead] = await pendingChecks();
    assert.ok(new Date(ahead.run_at).getTime() > Date.now() + 5 * 86_400_000, 'planned in the fast-forwarded future');

    assert.equal((await call('POST', '/dev/clock/reset')).status, 200);
    const after = await pendingChecks();
    assert.equal(after.length, 1, 'exactly one daily check waiting');
    const runAt = new Date(after[0].run_at).getTime();
    // Today's 7 PM if that check has not run yet, otherwise tomorrow's (today's key may be taken).
    assert.ok(runAt > Date.now() && runAt <= Date.now() + 2 * 86_400_000, 'back within the next two days');

    // Say that check ran while fast-forwarded, then the clock is reset again: its date key is
    // given back, so the same slot is planned again (it hasn't really happened yet).
    await sequelize.query(
      `UPDATE scheduled_jobs SET status = 'DONE' WHERE job_type = 'DAILY_ENGAGEMENT_CHECK' AND status = 'PENDING'`
    );
    assert.equal((await call('POST', '/dev/clock/reset')).status, 200);
    const next = await pendingChecks();
    assert.equal(next.length, 1, 'a daily check is waiting again');
    assert.equal(new Date(next[0].run_at).getTime(), runAt, 'the same slot again');

    // And the chain keeps going over dates that already ran while fast-forwarded (15–24 Dec…):
    await setAppTime(new Date(runAt + 1000));
    await runWorker();
    const [following] = await pendingChecks();
    assert.equal(new Date(following.run_at).getTime() - runAt, 86_400_000, 'the next day is planned too');
  });
});
