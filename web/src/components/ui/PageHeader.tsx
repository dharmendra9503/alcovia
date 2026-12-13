import type { ReactNode } from 'react';

/**
 * Page title block: a small wide-spaced eyebrow, then the title.
 * Wrap one word of the title in <Highlight> for the gold accent.
 */
export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
      <div>
        {eyebrow && <p className="eyebrow mb-2 text-ink-500">{eyebrow}</p>}
        <h1 className="text-[26px] leading-tight font-semibold tracking-tight text-ink-900">{title}</h1>
        {description && <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-ink-500">{description}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}

/** The gold italic word in a title, like "Ambition Building" on alcovia.life. */
export function Highlight({ children }: { children: ReactNode }) {
  return <span className="text-gold-600 italic">{children}</span>;
}
