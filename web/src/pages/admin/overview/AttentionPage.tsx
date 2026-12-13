import { Link } from 'react-router-dom';

import type { AttentionItem, AttentionResponse } from '@alcovia/shared/api-types.ts';

import { api } from '../../../api/client.ts';
import { usePolling } from '../../../api/usePolling.ts';
import { useStaffList } from '../../../api/useStaffList.ts';
import { useUrlFilters } from '../../../api/useUrlFilters.ts';
import { useAuth } from '../../../auth/AuthProvider.tsx';
import {
  Alert,
  Badge,
  Card,
  EmptyState,
  FilterBar,
  FilterSelect,
  Highlight,
  PageHeader,
  Spinner,
} from '../../../components/ui/index.ts';
import { formatIst } from '../../../lib/format.ts';

const FILTER_KEYS = ['croId'] as const;

/** Everything waiting for a person, in one place. */
export default function AttentionPage() {
  const { staff: me } = useAuth();
  const staffList = useStaffList();
  const { filters, setFilter, clearFilters, queryString, activeCount } = useUrlFilters(FILTER_KEYS);
  const { data, error } = usePolling(() => api.get<AttentionResponse>(`/admin/attention${queryString}`), 5000);
  const cros = staffList.filter(person => person.role === 'CRO');

  const sections: Array<{ key: keyof AttentionResponse; title: string; description: string }> = [
    {
      key: 'escalations',
      title: 'Open escalations',
      description: 'Reminders ran out or every channel failed. Red = open for over 24 hours.',
    },
    {
      key: 'unconfirmedMessages',
      title: 'Unconfirmed messages',
      description:
        'A send was interrupted and the provider could not confirm it. Check before resending — never sent twice automatically.',
    },
    { key: 'failedJobs', title: 'Failed jobs', description: 'Work that failed after all its retries.' },
    {
      key: 'failedEnrollments',
      title: 'Payments that could not start onboarding',
      description: 'Usually a wrong phone number in the payment. Fix the details and grant a trial.',
    },
  ];

  return (
    <>
      <PageHeader
        eyebrow="Overview"
        title={
          <>
            Needs <Highlight>attention</Highlight>
          </>
        }
        description="The list a CRO works through. When it's empty, nobody is stuck."
      />
      <FilterBar onClear={clearFilters} activeCount={activeCount}>
        <FilterSelect
          label="CRO"
          value={filters.croId}
          onChange={value => setFilter('croId', value)}
          options={[
            { value: '', label: 'Everyone' },
            ...(me?.role === 'CRO' ? [{ value: String(me.id), label: 'Mine' }] : []),
            ...cros.filter(cro => cro.id !== me?.id).map(cro => ({ value: String(cro.id), label: cro.name })),
          ]}
        />
      </FilterBar>

      {error && <Alert tone="danger">{error}</Alert>}
      {!data && !error && (
        <p className="flex items-center gap-2 text-[13px] text-ink-500">
          <Spinner className="size-4" /> Loading…
        </p>
      )}
      {data && !data.automationEnabled && (
        <div className="mb-6">
          <Alert tone="danger" title="Automation is switched OFF">
            No reminders or messages are being sent. Turn it back on in Settings.
          </Alert>
        </div>
      )}
      {data && data.total === 0 && (
        <EmptyState title="Nothing needs attention">Every student is moving on their own.</EmptyState>
      )}
      {data && data.total > 0 && (
        <div className="space-y-6">
          {sections.map(section => {
            const items = data[section.key] as AttentionItem[];
            if (items.length === 0) return null;
            return (
              <Card key={section.key} title={`${section.title} · ${items.length}`} description={section.description}>
                <ul className="-mx-5 -my-4 divide-y divide-ink-100">
                  {items.map(item => (
                    <li key={item.id} className="flex items-start gap-4 px-5 py-3.5">
                      <span
                        className={
                          item.isOverdue
                            ? 'mt-1.5 size-2 shrink-0 rounded-full bg-maroon-500'
                            : 'mt-1.5 size-2 shrink-0 rounded-full bg-gold-400'
                        }
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          {item.studentId ? (
                            <Link
                              to={`/admin/students/${item.studentId}`}
                              className="text-[13px] font-semibold text-forest-800 hover:underline"
                            >
                              {item.studentName}
                            </Link>
                          ) : null}
                          {item.isOverdue && <Badge tone="maroon">Overdue</Badge>}
                          {item.croName && <span className="text-[11px] text-ink-400">CRO: {item.croName}</span>}
                        </div>
                        <p className="mt-0.5 text-[13px] text-ink-800 first-letter:uppercase">{item.title}</p>
                        {item.detail && <p className="mt-0.5 text-[11px] text-ink-500">{item.detail}</p>}
                      </div>
                      <span className="shrink-0 text-[11px] whitespace-nowrap text-ink-400">{formatIst(item.at)}</span>
                    </li>
                  ))}
                </ul>
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}
