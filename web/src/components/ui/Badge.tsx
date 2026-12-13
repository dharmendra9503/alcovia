import type { ReactNode } from 'react';

import { cn } from '../../lib/cn.ts';

export type BadgeTone = 'neutral' | 'forest' | 'gold' | 'maroon' | 'success' | 'warning' | 'danger' | 'info';

const tones: Record<BadgeTone, string> = {
  neutral: 'bg-ink-100 text-ink-700 ring-ink-300/60',
  forest: 'bg-forest-50 text-forest-700 ring-forest-300/50',
  gold: 'bg-gold-50 text-gold-800 ring-gold-400/50',
  maroon: 'bg-maroon-50 text-maroon-700 ring-maroon-400/40',
  success: 'bg-emerald-50 text-emerald-800 ring-emerald-600/25',
  warning: 'bg-gold-50 text-gold-800 ring-gold-400/50',
  danger: 'bg-maroon-50 text-maroon-700 ring-maroon-400/40',
  info: 'bg-sky-50 text-sky-800 ring-sky-600/20',
};

/** Pill-shaped status label. */
export function Badge({ tone = 'neutral', children }: { tone?: BadgeTone; children: ReactNode }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap ring-1 ring-inset',
        tones[tone]
      )}
    >
      {children}
    </span>
  );
}
