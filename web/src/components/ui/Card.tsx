import type { ReactNode } from 'react';

import { cn } from '../../lib/cn.ts';

interface CardProps {
  title?: ReactNode;
  description?: ReactNode;
  /** Buttons or links shown on the right of the title. */
  actions?: ReactNode;
  /** 'dark' = forest green panel, for the one thing on a page that needs attention. */
  tone?: 'light' | 'dark';
  className?: string;
  children: ReactNode;
}

export function Card({ title, description, actions, tone = 'light', className, children }: CardProps) {
  const isDark = tone === 'dark';
  return (
    <section
      className={cn(
        'rounded-2xl',
        isDark ? 'bg-forest-900 text-ink-50 ring-1 ring-white/10' : 'bg-white ring-1 ring-ink-200',
        className
      )}
    >
      {(title || actions) && (
        <header
          className={cn(
            'flex items-start justify-between gap-4 border-b px-5 py-4',
            isDark ? 'border-white/10' : 'border-ink-100'
          )}
        >
          <div>
            {title && (
              <h2 className={cn('text-[14px] font-semibold', isDark ? 'text-gold-400' : 'text-ink-900')}>{title}</h2>
            )}
            {description && (
              <p className={cn('mt-1 text-xs', isDark ? 'text-cream/70' : 'text-ink-500')}>{description}</p>
            )}
          </div>
          {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
        </header>
      )}
      <div className="px-5 py-4">{children}</div>
    </section>
  );
}
