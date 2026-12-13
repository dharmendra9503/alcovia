import type { ReactNode } from 'react';

/** Label / value rows, e.g. the facts about one student. */
export function DescriptionList({ items }: { items: Array<{ label: ReactNode; value: ReactNode }> }) {
  return (
    <dl className="divide-y divide-slate-100">
      {items.map((item, index) => (
        <div key={index} className="grid grid-cols-3 gap-4 py-2.5 text-sm">
          <dt className="text-slate-500">{item.label}</dt>
          <dd className="col-span-2 min-w-0 break-words text-slate-900">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}
