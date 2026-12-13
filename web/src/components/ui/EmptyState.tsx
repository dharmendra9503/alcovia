import type { ReactNode } from 'react';

export function EmptyState({ title, children }: { title: ReactNode; children?: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-ink-300 bg-ink-50/50 px-6 py-10 text-center">
      <p className="text-[13px] font-medium text-ink-900">{title}</p>
      {children && <div className="mt-1 text-[13px] text-ink-500">{children}</div>}
    </div>
  );
}
