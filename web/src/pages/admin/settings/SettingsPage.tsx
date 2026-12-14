import { useEffect, useState, type ReactNode } from 'react';

import type { EditableSettingKey, SettingView, SettingsResponse } from '@alcovia/shared/api-types.ts';
import type {
  ChannelOrderSetting,
  QuietHoursWindow,
  ReminderPolicySetting,
  StageReminderPolicy,
  StudyNudgePolicy,
} from '@alcovia/shared/settings.ts';
import { STAGE_LABELS, WAITING_STAGES } from '@alcovia/shared/stages.ts';

import { api } from '../../../api/client.ts';
import {
  Alert,
  Button,
  Card,
  Highlight,
  PageHeader,
  SelectField,
  Spinner,
  TextField,
} from '../../../components/ui/index.ts';
import { cn } from '../../../lib/cn.ts';
import { formatIst } from '../../../lib/format.ts';
import { MESSAGE_TYPE_LABELS } from '../../../lib/labels.ts';
import { ChannelOrderEditor } from './ChannelOrderEditor.tsx';

const RECIPIENTS = [
  { value: 'PARENT', label: 'Parent' },
  { value: 'STUDENT', label: 'Student' },
  { value: 'CRO', label: 'CRO' },
];

/**
 * The rules, editable without a deploy. Each save is checked on the server
 * (an invalid value is refused with the reason), applies to the next job,
 * and is written to the audit log with the old and new value.
 */
export default function SettingsPage() {
  const [settings, setSettings] = useState<SettingView[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .get<SettingsResponse>('/admin/settings')
      .then(response => setSettings(response.settings))
      .catch((err: Error) => setError(err.message));
  }, []);

  if (error) return <Alert tone="danger">{error}</Alert>;
  if (!settings) {
    return (
      <p className="flex items-center gap-2 text-[13px] text-ink-500">
        <Spinner className="size-4" /> Loading…
      </p>
    );
  }
  const get = (key: EditableSettingKey) => settings.find(setting => setting.key === key)!;
  const replace = (updated: SettingView) =>
    setSettings(current => current!.map(item => (item.key === updated.key ? updated : item)));

  return (
    <>
      <PageHeader
        eyebrow="System"
        title={
          <>
            Live <Highlight>settings</Highlight>
          </>
        }
        description="Change how onboarding behaves — no deploy. Saved changes apply to the next message; each one is checked and recorded in the audit log."
      />
      <div className="space-y-6">
        <AutomationSwitch setting={get('is_automation_enabled')} onSaved={replace} />
        <ReminderPolicyEditor setting={get('reminder_policy')} onSaved={replace} />
        <StudyNudgeEditor setting={get('study_nudge_policy')} onSaved={replace} />
        <div className="grid gap-6 xl:grid-cols-2">
          <QuietHoursEditor setting={get('quiet_hours')} onSaved={replace} />
          <RetriesAndLinksEditor
            retries={get('retry_delays_minutes')}
            expiry={get('parent_form_link_expiry_days')}
            onSaved={replace}
          />
        </div>
        <ChannelOrderSettings setting={get('channel_order')} onSaved={replace} />
      </div>
    </>
  );
}

/** Save helper shared by the editors: PUT, then show the server's answer. */
function useSave(onSaved: (setting: SettingView) => void) {
  const [state, setState] = useState<{ busy: boolean; error: string | null; saved: boolean }>({
    busy: false,
    error: null,
    saved: false,
  });
  async function save(key: EditableSettingKey, value: unknown) {
    setState({ busy: true, error: null, saved: false });
    try {
      onSaved(await api.put<SettingView>(`/admin/settings/${key}`, { value }));
      setState({ busy: false, error: null, saved: true });
      setTimeout(() => setState(current => ({ ...current, saved: false })), 2000);
    } catch (err) {
      setState({ busy: false, error: (err as Error).message, saved: false });
    }
  }
  return { ...state, save };
}

function SaveRow({
  busy,
  error,
  saved,
  onSave,
  setting,
}: {
  busy: boolean;
  error: string | null;
  saved: boolean;
  onSave: () => void;
  setting?: SettingView;
}) {
  return (
    <div className="mt-5 space-y-3">
      {error && <Alert tone="danger">{error}</Alert>}
      <div className="flex items-center gap-3">
        <Button size="sm" isLoading={busy} onClick={onSave}>
          Save
        </Button>
        {saved && <span className="text-xs text-forest-700">Saved — applies to the next message.</span>}
        {setting?.updatedAt && !saved && (
          <span className="text-[11px] text-ink-400">
            Last changed {formatIst(setting.updatedAt)}
            {setting.updatedBy ? ` by ${setting.updatedBy}` : ''}
          </span>
        )}
      </div>
    </div>
  );
}

function AutomationSwitch({ setting, onSaved }: { setting: SettingView; onSaved: (setting: SettingView) => void }) {
  const { busy, error, save } = useSave(onSaved);
  const isOn = setting.value === true;
  return (
    <Card tone={isOn ? 'light' : 'dark'}>
      <div className="flex flex-wrap items-center gap-4">
        <div className="flex-1">
          <p className={cn('eyebrow text-[11px]', isOn ? 'text-ink-500' : 'text-gold-400')}>Master switch</p>
          <p className={cn('mt-1 text-lg font-semibold', isOn ? 'text-ink-900' : 'text-ink-50')}>
            Automation is {isOn ? 'ON' : 'OFF'}
          </p>
          <p className={cn('mt-0.5 text-xs', isOn ? 'text-ink-500' : 'text-cream/80')}>
            {isOn
              ? 'Messages, reminders and escalations run automatically.'
              : 'Nothing automatic is sent. Jobs wait and continue when you switch back on.'}
          </p>
        </div>
        <Button
          variant={isOn ? 'danger' : 'primary'}
          isLoading={busy}
          onClick={() => void save('is_automation_enabled', !isOn)}
        >
          {isOn ? 'Stop all automation' : 'Switch automation back on'}
        </Button>
      </div>
      {error && (
        <div className="mt-3">
          <Alert tone="danger">{error}</Alert>
        </div>
      )}
    </Card>
  );
}

function ReminderPolicyEditor({ setting, onSaved }: { setting: SettingView; onSaved: (setting: SettingView) => void }) {
  const [policy, setPolicy] = useState(setting.value as ReminderPolicySetting);
  const state = useSave(onSaved);
  const update = (stage: string, change: Partial<StageReminderPolicy>) =>
    setPolicy(current => ({
      ...current,
      [stage]: { ...(current as Record<string, StageReminderPolicy>)[stage], ...change },
    }));

  return (
    <Card
      title="Reminders"
      description="How often each waiting stage reminds people, how many times, and who. After the last reminder the CRO is alerted."
    >
      <div className="-mx-5 -my-4 divide-y divide-ink-100">
        {WAITING_STAGES.map(stage => {
          const row = (policy as Record<string, StageReminderPolicy | undefined>)[stage];
          if (!row) return null;
          return (
            <div key={stage} className="grid items-end gap-4 px-5 py-4 md:grid-cols-[1.2fr_0.8fr_0.8fr_1.4fr]">
              <p className="pb-2 text-[13px] font-semibold text-ink-900">{STAGE_LABELS[stage]}</p>
              <TextField
                label="Every (hours)"
                type="number"
                min={0.5}
                step={0.5}
                value={String(row.interval_hours)}
                onChange={event => update(stage, { interval_hours: Number(event.target.value) })}
              />
              <TextField
                label="Reminders"
                type="number"
                min={0}
                value={String(row.max_reminders)}
                onChange={event => update(stage, { max_reminders: Number(event.target.value) })}
              />
              <fieldset>
                <legend className="text-xs font-medium text-ink-600">Who gets them</legend>
                <div className="mt-1.5 flex gap-1.5">
                  {RECIPIENTS.map(recipient => {
                    const chosen = row.recipients.includes(
                      recipient.value as StageReminderPolicy['recipients'][number]
                    );
                    return (
                      <button
                        key={recipient.value}
                        type="button"
                        onClick={() =>
                          update(stage, {
                            recipients: (chosen
                              ? row.recipients.filter(item => item !== recipient.value)
                              : [...row.recipients, recipient.value]) as StageReminderPolicy['recipients'],
                          })
                        }
                        className={cn(
                          'h-10 flex-1 rounded-lg text-[12px] ring-1 ring-inset',
                          chosen
                            ? 'bg-gold-100 font-semibold text-gold-900 ring-gold-400'
                            : 'bg-white text-ink-500 ring-ink-300'
                        )}
                      >
                        {recipient.label}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            </div>
          );
        })}
      </div>
      <SaveRow {...state} setting={setting} onSave={() => void state.save('reminder_policy', policy)} />
    </Card>
  );
}

/** Stage 6: the daily study-log check — when it runs and who hears after how many days. */
function StudyNudgeEditor({ setting, onSaved }: { setting: SettingView; onSaved: (setting: SettingView) => void }) {
  const [policy, setPolicy] = useState(setting.value as StudyNudgePolicy);
  const state = useSave(onSaved);
  const days = (key: keyof Omit<StudyNudgePolicy, 'check_time'>) => ({
    type: 'number' as const,
    min: 1,
    value: String(policy[key]),
    onChange: (event: { target: { value: string } }) => setPolicy({ ...policy, [key]: Number(event.target.value) }),
  });
  const plural = (n: number) => `${n} day${n === 1 ? '' : 's'}`;

  return (
    <Card
      title="Study nudges"
      description="After onboarding, the system checks every day whether each active student logged their study, and acts on its own."
    >
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <TextField
          label="Check every day at"
          type="time"
          value={policy.check_time}
          onChange={event => setPolicy({ ...policy, check_time: event.target.value })}
        />
        <TextField label="Remind the student after (days)" {...days('nudge_student_after_days')} />
        <TextField label="Tell the parent after (days)" {...days('nudge_parent_after_days')} />
        <TextField label="Alert the CRO after (days)" {...days('escalate_after_days')} />
        <TextField label="No app use for (days)" {...days('inactive_in_app_days')} />
      </div>
      <p className="mt-3 rounded-lg bg-ink-50 p-3 text-[12px] leading-relaxed text-ink-600">
        Every day at <b>{policy.check_time}</b>: after <b>{plural(policy.nudge_student_after_days)}</b> without a study
        log the student gets a reminder; on day <b>{policy.nudge_parent_after_days}</b> the parent is told; from day{' '}
        <b>{policy.escalate_after_days}</b> the CRO gets a task — but only if the student also hasn’t opened the app for{' '}
        <b>{plural(policy.inactive_in_app_days)}</b>. A student who still opens the app gets another reminder instead. A
        new check time applies from the next run.
      </p>
      <SaveRow {...state} setting={setting} onSave={() => void state.save('study_nudge_policy', policy)} />
    </Card>
  );
}

function QuietHoursEditor({ setting, onSaved }: { setting: SettingView; onSaved: (setting: SettingView) => void }) {
  const [window, setWindow] = useState(setting.value as QuietHoursWindow);
  const state = useSave(onSaved);
  return (
    <Card
      title="Allowed hours"
      description="Messages only go out in this window (India time). Anything due outside it waits for the next start."
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="From"
          type="time"
          value={window.start}
          onChange={event => setWindow({ ...window, start: event.target.value })}
        />
        <TextField
          label="Until (not included)"
          type="time"
          value={window.end}
          onChange={event => setWindow({ ...window, end: event.target.value })}
        />
      </div>
      <p className="mt-2 text-[11px] text-ink-400">
        Time zone: {window.timezone === 'Asia/Kolkata' ? 'India time (IST)' : window.timezone}
      </p>
      <SaveRow {...state} setting={setting} onSave={() => void state.save('quiet_hours', window)} />
    </Card>
  );
}

function RetriesAndLinksEditor({
  retries,
  expiry,
  onSaved,
}: {
  retries: SettingView;
  expiry: SettingView;
  onSaved: (setting: SettingView) => void;
}) {
  const [retryText, setRetryText] = useState((retries.value as number[]).join(', '));
  const [days, setDays] = useState(String(expiry.value));
  const retryState = useSave(onSaved);
  const expiryState = useSave(onSaved);
  return (
    <Card
      title="Retries and links"
      description="When a channel fails for a temporary reason, try it again after these waits, then move to the next channel."
    >
      <TextField
        label="Retry after (minutes, comma-separated)"
        value={retryText}
        onChange={event => setRetryText(event.target.value)}
      />
      <SaveRow
        {...retryState}
        setting={retries}
        onSave={() =>
          void retryState.save(
            'retry_delays_minutes',
            retryText
              .split(',')
              .map(item => Number(item.trim()))
              .filter(item => !Number.isNaN(item) && item !== 0)
          )
        }
      />
      <div className="mt-6 border-t border-ink-100 pt-5">
        <TextField
          label="Parent form link works for (days)"
          type="number"
          min={1}
          value={days}
          onChange={event => setDays(event.target.value)}
        />
        <SaveRow
          {...expiryState}
          setting={expiry}
          onSave={() => void expiryState.save('parent_form_link_expiry_days', Number(days))}
        />
      </div>
    </Card>
  );
}

function ChannelOrderSettings({ setting, onSaved }: { setting: SettingView; onSaved: (setting: SettingView) => void }) {
  const initial = setting.value as ChannelOrderSetting;
  const [defaultOrder, setDefaultOrder] = useState<string[]>(initial.default);
  const [overrides, setOverrides] = useState<Array<{ key: string; order: string[] }>>(
    Object.entries(initial)
      .filter(([key]) => key !== 'default')
      .map(([key, order]) => ({ key, order: order as string[] }))
  );
  const state = useSave(onSaved);
  const usedKeys = new Set(overrides.map(item => item.key));
  const freeKeys = Object.keys(MESSAGE_TYPE_LABELS).filter(key => !usedKeys.has(key));

  return (
    <Card
      title="Channel order"
      description="Which channel is tried first, then the fallbacks. e.g. “WhatsApp first, then email” = WhatsApp, Email. A message type can have its own order."
    >
      <Row label="All messages">
        <ChannelOrderEditor value={defaultOrder} onChange={setDefaultOrder} />
      </Row>
      {overrides.map((item, index) => (
        <Row
          key={item.key}
          label={
            <SelectField
              label="Message type"
              value={item.key}
              onChange={event =>
                setOverrides(current =>
                  current.map((row, i) => (i === index ? { ...row, key: event.target.value } : row))
                )
              }
              options={[item.key, ...freeKeys].map(key => ({ value: key, label: MESSAGE_TYPE_LABELS[key] ?? key }))}
            />
          }
        >
          <div className="flex flex-wrap items-center gap-3">
            <ChannelOrderEditor
              value={item.order}
              onChange={order =>
                setOverrides(current => current.map((row, i) => (i === index ? { ...row, order } : row)))
              }
            />
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setOverrides(current => current.filter((_, i) => i !== index))}
            >
              Remove
            </Button>
          </div>
        </Row>
      ))}
      {freeKeys.length > 0 && (
        <Button
          variant="secondary"
          size="sm"
          className="mt-3"
          onClick={() => setOverrides(current => [...current, { key: freeKeys[0], order: [...defaultOrder] }])}
        >
          + Different order for one message type
        </Button>
      )}
      <SaveRow
        {...state}
        setting={setting}
        onSave={() =>
          void state.save('channel_order', {
            default: defaultOrder,
            ...Object.fromEntries(overrides.map(item => [item.key, item.order])),
          })
        }
      />
    </Card>
  );
}

function Row({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div className="grid items-center gap-3 border-b border-ink-100 py-3 last:border-0 md:grid-cols-[220px_1fr]">
      <div className="text-[13px] font-semibold text-ink-900">{label}</div>
      <div>{children}</div>
    </div>
  );
}
