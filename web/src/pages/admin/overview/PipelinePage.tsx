import { Link } from 'react-router-dom';

import type { PipelineResponse } from '@alcovia/shared/api-types.ts';

import { api } from '../../../api/client.ts';
import { usePolling } from '../../../api/usePolling.ts';
import { useStaffList } from '../../../api/useStaffList.ts';
import { useUrlFilters } from '../../../api/useUrlFilters.ts';
import { useAuth } from '../../../auth/AuthProvider.tsx';
import { Alert, FilterBar, FilterSelect, Highlight, PageHeader, Spinner } from '../../../components/ui/index.ts';
import { cn } from '../../../lib/cn.ts';
import { formatIst } from '../../../lib/format.ts';

const FILTER_KEYS = ['croId'] as const;

/** The onboarding funnel: how many students are in each stage, and where people are stuck. */
export default function PipelinePage() {
  const { staff: me } = useAuth();
  const staffList = useStaffList();
  const { filters, setFilter, clearFilters, queryString, activeCount } = useUrlFilters(FILTER_KEYS);
  const { data, error } = usePolling(() => api.get<PipelineResponse>(`/admin/pipeline${queryString}`), 5000);
  const cros = staffList.filter(person => person.role === 'CRO');

  return (
    <>
      <PageHeader
        eyebrow="Overview"
        title={
          <>
            The <Highlight>pipeline</Highlight>
          </>
        }
        description="Where every student is right now. Click a stage to see its students."
      />
      <FilterBar onClear={clearFilters} activeCount={activeCount}>
        <FilterSelect
          label="CRO"
          value={filters.croId}
          onChange={value => setFilter('croId', value)}
          options={[
            { value: '', label: 'Everyone' },
            ...(me?.role === 'CRO' ? [{ value: String(me.id), label: 'My students' }] : []),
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
      {data && (
        <>
          <div className="mb-6 grid gap-3 sm:grid-cols-3">
            {[
              { label: 'Students', value: data.totals.students },
              { label: 'Enrolled today', value: data.totals.enrolledToday },
              { label: 'Became active today', value: data.totals.activeToday },
            ].map(item => (
              <div key={item.label} className="rounded-2xl bg-white p-4 ring-1 ring-ink-200">
                <p className="eyebrow text-[11px] text-ink-500">{item.label}</p>
                <p className="mt-1 text-3xl font-semibold text-ink-900">{item.value}</p>
              </div>
            ))}
          </div>

          <div className="grid gap-3 lg:grid-cols-5">
            {data.stages.map((stage, index) => {
              const isActive = stage.stage === 'ACTIVE';
              const params = new URLSearchParams({
                stage: stage.stage,
                ...(filters.croId ? { croId: filters.croId } : {}),
              });
              return (
                <Link
                  key={stage.stage}
                  to={`/admin/students?${params.toString()}`}
                  className={cn(
                    'group relative flex flex-col rounded-2xl p-4 ring-1 transition-all duration-200 hover:-translate-y-0.5',
                    isActive ? 'bg-forest-900 text-ink-50 ring-forest-900' : 'bg-white ring-ink-200 hover:ring-gold-400'
                  )}
                >
                  <p className={cn('eyebrow text-[11px]', isActive ? 'text-gold-400' : 'text-ink-500')}>
                    {index + 1} · {stage.label}
                  </p>
                  <p className={cn('mt-2 text-4xl font-semibold', isActive ? 'text-gold-400' : 'text-ink-900')}>
                    {stage.count}
                  </p>
                  <div className="mt-3 space-y-1 text-[11px]">
                    {stage.waitingOverADay > 0 && (
                      <p className="text-gold-700">{stage.waitingOverADay} waiting over a day</p>
                    )}
                    {stage.withOpenEscalation > 0 && (
                      <p className="text-maroon-600">{stage.withOpenEscalation} need a human</p>
                    )}
                    {stage.paused > 0 && (
                      <p className={isActive ? 'text-ink-50/60' : 'text-ink-500'}>{stage.paused} paused</p>
                    )}
                    {stage.oldestEnteredAt && !isActive && stage.stage !== 'CLOSED' && (
                      <p className="text-ink-400">oldest since {formatIst(stage.oldestEnteredAt)}</p>
                    )}
                  </div>
                  <span
                    className={cn(
                      'mt-auto pt-3 text-[11px] font-semibold',
                      isActive ? 'text-gold-400' : 'text-forest-700'
                    )}
                  >
                    See students →
                  </span>
                </Link>
              );
            })}
          </div>
        </>
      )}
    </>
  );
}
