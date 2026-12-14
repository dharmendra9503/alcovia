import { useEffect, useState } from 'react';

import type { StudyLogState } from '@alcovia/shared/api-types.ts';

import { api } from '../../api/client.ts';
import { cn } from '../../lib/cn.ts';
import { GoldButton } from '../onboard/GoldButton.tsx';

interface Row {
  subjectId: number;
  topic: string;
  minutes: string;
}

/**
 * "Log today's study" inside the simulated app (stage 6). Calls the same API
 * the Alcovia app would; the daily study check reads these logs.
 */
export function StudyLogScreen({ token }: { token: string }) {
  const [state, setState] = useState<StudyLogState | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [reflection, setReflection] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = (data: StudyLogState) => {
    setState(data);
    setRows(
      data.todayLog?.entries.map(entry => ({
        subjectId: entry.subjectId,
        topic: entry.topic,
        minutes: String(entry.minutes),
      })) ?? []
    );
    setReflection(data.todayLog?.reflection ?? '');
  };

  useEffect(() => {
    api
      .get<StudyLogState>('/student-app/study-logs', { bearerToken: token })
      .then(load)
      .catch((err: Error) => setError(err.message));
  }, [token]);

  async function save() {
    setBusy(true);
    setError(null);
    setSaved(false);
    try {
      load(
        await api.post<StudyLogState>(
          '/student-app/study-logs/today',
          {
            entries: rows.map(row => ({ subjectId: row.subjectId, topic: row.topic, minutes: Number(row.minutes) })),
            reflection: reflection || null,
          },
          { bearerToken: token }
        )
      );
      setSaved(true);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (!state) return <p className="mt-6 text-[12px] text-ink-50/50">{error ?? 'Loading…'}</p>;
  const used = new Set(rows.map(row => row.subjectId));
  const input =
    'h-9 rounded-lg border border-white/10 bg-white/5 px-2.5 text-[12px] text-ink-50 focus:border-gold-400 focus:outline-none';

  return (
    <div className="mt-6 flex flex-1 flex-col gap-4 text-ink-50">
      <div>
        <p className="eyebrow text-[11px] text-gold-400">Today · {state.today}</p>
        <h2 className="mt-1 text-xl font-semibold">What did you study?</h2>
      </div>

      <div className="flex items-end gap-1" aria-label="Last 7 days">
        {state.recentDays.map(day => (
          <div key={day.date} className="flex flex-1 flex-col items-center gap-1">
            <div
              className={cn('w-full rounded', day.minutes > 0 ? 'bg-gold-400' : 'bg-white/10')}
              style={{ height: `${Math.max(6, Math.min(48, day.minutes / 3))}px` }}
              title={`${day.date}: ${day.minutes} min`}
            />
            <span className="text-[9px] text-ink-50/40">{day.date.slice(8)}</span>
          </div>
        ))}
      </div>

      <div className="space-y-2">
        {rows.map((row, index) => (
          <div key={index} className="space-y-1.5 rounded-xl border border-white/10 bg-white/5 p-2.5">
            <div className="flex gap-1.5">
              <select
                value={row.subjectId}
                onChange={event =>
                  setRows(current =>
                    current.map((item, i) => (i === index ? { ...item, subjectId: Number(event.target.value) } : item))
                  )
                }
                className={cn(input, 'min-w-0 flex-1')}
              >
                {state.subjects
                  .filter(subject => subject.id === row.subjectId || !used.has(subject.id))
                  .map(subject => (
                    <option key={subject.id} value={subject.id} className="text-ink-900">
                      {subject.name}
                    </option>
                  ))}
              </select>
              <input
                type="number"
                min={5}
                value={row.minutes}
                onChange={event =>
                  setRows(current =>
                    current.map((item, i) => (i === index ? { ...item, minutes: event.target.value } : item))
                  )
                }
                className={cn(input, 'w-20 shrink-0')}
                aria-label="Minutes"
              />
              <button
                type="button"
                onClick={() => setRows(current => current.filter((_, i) => i !== index))}
                className="px-1 text-ink-50/40 hover:text-maroon-100"
                aria-label="Remove"
              >
                ✕
              </button>
            </div>
            <input
              value={row.topic}
              placeholder="Topic, e.g. Quadratic equations"
              onChange={event =>
                setRows(current =>
                  current.map((item, i) => (i === index ? { ...item, topic: event.target.value } : item))
                )
              }
              className={cn(input, 'w-full')}
            />
          </div>
        ))}
        {state.subjects.some(subject => !used.has(subject.id)) && (
          <button
            type="button"
            onClick={() =>
              setRows(current => [
                ...current,
                { subjectId: state.subjects.find(subject => !used.has(subject.id))!.id, topic: '', minutes: '30' },
              ])
            }
            className="w-full rounded-xl border border-dashed border-white/20 py-2 text-[12px] text-ink-50/60 hover:border-gold-400 hover:text-gold-400"
          >
            + Add a subject
          </button>
        )}
      </div>

      <textarea
        rows={2}
        value={reflection}
        onChange={event => setReflection(event.target.value)}
        placeholder="One line about today (optional)"
        className="w-full rounded-xl border border-white/10 bg-white/5 p-2.5 text-[12px] text-ink-50 focus:border-gold-400 focus:outline-none"
      />
      {error && <p className="rounded-lg bg-maroon-600/30 px-3 py-2 text-[12px] text-maroon-100">{error}</p>}
      {saved && <p className="text-[12px] text-gold-300">Saved — keep the streak going!</p>}
      <GoldButton className="mt-auto" isLoading={busy} disabled={rows.length === 0} onClick={() => void save()}>
        {state.todayLog ? 'Update today' : "Log today's study"}
      </GoldButton>
    </div>
  );
}
