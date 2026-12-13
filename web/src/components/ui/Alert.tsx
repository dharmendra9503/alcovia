import type { ReactNode } from 'react';

import { cn } from '../../lib/cn.ts';

type Tone = 'info' | 'success' | 'warning' | 'danger';

const tones: Record<Tone, string> = {
  info: 'bg-forest-50 text-forest-800 ring-forest-200',
  success: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
  warning: 'bg-gold-50 text-gold-900 ring-gold-200',
  danger: 'bg-maroon-50 text-maroon-700 ring-maroon-100',
};

export function Alert({ tone = 'info', title, children }: { tone?: Tone; title?: ReactNode; children?: ReactNode }) {
  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      className={cn('rounded-xl px-4 py-3 text-xs leading-relaxed ring-1', tones[tone])}
    >
      {title && <p className="font-semibold">{title}</p>}
      {children && <div className={title ? 'mt-1' : undefined}>{children}</div>}
    </div>
  );
}
