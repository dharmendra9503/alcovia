import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import type { AuditEntry, AuditLogResponse } from '@alcovia/shared/api-types.ts';

import { api } from '../../../api/client.ts';
import { useStaffList } from '../../../api/useStaffList.ts';
import { useUrlFilters } from '../../../api/useUrlFilters.ts';
import {
  Alert,
  Card,
  EmptyState,
  FilterBar,
  FilterSelect,
  Highlight,
  PageHeader,
  Spinner,
} from '../../../components/ui/index.ts';
import { describeAuditEntry, AUDIT_ACTION_LABELS } from '../../../lib/audit.ts';
import { formatIst } from '../../../lib/format.ts';

const FILTER_KEYS = ['staffId', 'actionType'] as const;

/** Who did what, and when — every staff action and setting change. */
export default function AuditLogPage() {
  const staffList = useStaffList();
  const { filters, setFilter, clearFilters, queryString, activeCount } = useUrlFilters(FILTER_KEYS);
  const [entries, setEntries] = useState<AuditEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .get<AuditLogResponse>(`/admin/audit-log${queryString}`)
      .then(response => setEntries(response.entries))
      .catch((err: Error) => setError(err.message));
  }, [queryString]);

  return (
    <>
      <PageHeader
        eyebrow="System"
        title={
          <>
            Audit <Highlight>log</Highlight>
          </>
        }
        description="Every staff action and settings change, with who made it and why. It can't be edited."
      />
      <FilterBar onClear={clearFilters} activeCount={activeCount}>
        <FilterSelect
          label="Staff"
          value={filters.staffId}
          onChange={value => setFilter('staffId', value)}
          options={[
            { value: '', label: 'Everyone' },
            ...staffList.map(person => ({ value: String(person.id), label: person.name })),
          ]}
        />
        <FilterSelect
          label="Action"
          value={filters.actionType}
          onChange={value => setFilter('actionType', value)}
          options={[
            { value: '', label: 'All' },
            ...Object.entries(AUDIT_ACTION_LABELS).map(([value, label]) => ({ value, label })),
          ]}
        />
      </FilterBar>
      <Card>
        {error && <Alert tone="danger">{error}</Alert>}
        {!entries && !error && (
          <p className="flex items-center gap-2 text-[13px] text-ink-500">
            <Spinner className="size-4" /> Loading…
          </p>
        )}
        {entries && entries.length === 0 && <EmptyState title="Nothing recorded yet" />}
        {entries && entries.length > 0 && <AuditList entries={entries} showStudent />}
      </Card>
    </>
  );
}

/** Shared with the student page ("Staff actions"). */
export function AuditList({ entries, showStudent = false }: { entries: AuditEntry[]; showStudent?: boolean }) {
  return (
    <ol className="-mx-5 -my-4 divide-y divide-ink-100">
      {entries.map(entry => (
        <li key={entry.id} className="flex items-start gap-3 px-5 py-3">
          <span className="mt-1.5 size-2 shrink-0 rounded-full bg-gold-400" />
          <div className="min-w-0 flex-1 text-[13px]">
            <p className="text-ink-900">
              <span className="font-semibold">{entry.staffName ?? 'System'}</span> ·{' '}
              {AUDIT_ACTION_LABELS[entry.actionType] ?? entry.actionType}
              {showStudent && entry.studentId && (
                <>
                  {' · '}
                  <Link to={`/admin/students/${entry.studentId}`} className="text-forest-700 hover:underline">
                    {entry.studentName}
                  </Link>
                </>
              )}
            </p>
            <p className="mt-0.5 text-[12px] text-ink-500">{describeAuditEntry(entry)}</p>
          </div>
          <span className="shrink-0 text-[11px] whitespace-nowrap text-ink-400">{formatIst(entry.at)}</span>
        </li>
      ))}
    </ol>
  );
}
