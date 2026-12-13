import type { ReactNode, TdHTMLAttributes, ThHTMLAttributes } from 'react';

import { cn } from '../../lib/cn.ts';

/** Plain data table: <Table head={<tr><Th>…</Th></tr>}>{rows}</Table> */
export function Table({ head, children }: { head: ReactNode; children: ReactNode }) {
  return (
    <div className="-mx-5 -my-4 overflow-x-auto">
      <table className="min-w-full divide-y divide-ink-200 text-[13px]">
        <thead className="bg-ink-50">{head}</thead>
        <tbody className="divide-y divide-ink-100">{children}</tbody>
      </table>
    </div>
  );
}

export function Th({ className, ...rest }: ThHTMLAttributes<HTMLTableCellElement>) {
  return <th className={cn('px-5 py-3 text-left text-[12px] font-medium text-ink-500', className)} {...rest} />;
}

export function Td({ className, ...rest }: TdHTMLAttributes<HTMLTableCellElement>) {
  return <td className={cn('px-5 py-3 align-top text-ink-700', className)} {...rest} />;
}
