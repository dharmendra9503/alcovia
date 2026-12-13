import { useState } from 'react';

import type { ClockState } from '@alcovia/shared/api-types.ts';

import { api } from '../api/client.ts';
import { usePolling } from '../api/usePolling.ts';
import { cn } from '../lib/cn.ts';
import { formatIst } from '../lib/format.ts';

/**
 * Test mode: the app's clock and fast-forward buttons, on every admin page.
 * Moving the clock only changes an offset; the worker then runs whatever became
 * due, exactly as if the time had passed.
 */
export function ClockBar() {
  const { data: clockState, refresh } = usePolling(() => api.get<ClockState>('/dev/clock'), 3000);
  const [busy, setBusy] = useState(false);

  async function act(path: string, body?: unknown) {
    setBusy(true);
    try {
      await api.post(path, body);
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  if (!clockState) return null;
  const aheadHours = clockState.offsetSeconds / 3600;
  const button =
    'rounded-lg border border-white/15 px-2.5 py-1 text-[11px] font-semibold tracking-wide text-ink-50 uppercase transition-colors hover:border-gold-400 hover:text-gold-400 disabled:opacity-50';

  return (
    <div className="sticky top-0 z-10 flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-forest-950 bg-forest-800 px-10 py-2.5 text-ink-50">
      <div className="flex items-center gap-2.5">
        <span className="eyebrow text-[10px] text-gold-400">App time</span>
        <span className="text-[13px] font-semibold">{clockState.appTimeIst}</span>
        <span
          className={cn(
            'rounded-full px-2 py-0.5 text-[10px] font-medium',
            aheadHours > 0 ? 'bg-gold-400/20 text-gold-300' : 'bg-white/10 text-ink-50/60'
          )}
        >
          {aheadHours > 0 ? `fast-forwarded ${aheadHours.toFixed(1)} h` : 'real time'}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          disabled={busy}
          className={button}
          onClick={() => void act('/dev/clock/advance', { hours: 1 })}
        >
          +1 h
        </button>
        <button
          type="button"
          disabled={busy}
          className={button}
          onClick={() => void act('/dev/clock/advance', { hours: 4 })}
        >
          +4 h
        </button>
        <button
          type="button"
          disabled={busy}
          className={button}
          onClick={() => void act('/dev/clock/advance', { to: 'next-morning' })}
        >
          Next 8 AM
        </button>
        <button
          type="button"
          disabled={busy || !clockState.nextJob}
          title={clockState.nextJob ? `Jump to ${formatIst(clockState.nextJob.at)}` : 'Nothing waiting'}
          className={cn(button, 'border-gold-400/60 text-gold-400')}
          onClick={() => void act('/dev/clock/advance', { to: 'next-job' })}
        >
          Next job →
        </button>
        <button
          type="button"
          disabled={busy}
          className={cn(button, 'border-transparent text-ink-50/60')}
          onClick={() => void act('/dev/clock/reset')}
        >
          Reset
        </button>
      </div>
      {clockState.nextJob && (
        <span className="ml-auto text-right text-[11px] leading-tight text-cream/70">
          <span className="text-ink-50/45">next job (any student) · </span>
          <span className="font-semibold text-ink-50">{clockState.nextJob.studentName ?? 'system'}</span>
          {' · '}
          {clockState.nextJob.description}
          {' · '}
          <span className="text-gold-300">{formatIst(clockState.nextJob.at)}</span>
        </span>
      )}
    </div>
  );
}
