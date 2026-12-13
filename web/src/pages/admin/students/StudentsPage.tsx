import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import type { StudentListItem, StudentListResponse } from '@alcovia/shared/api-types.ts';
import { STAGE_LABELS, STAGE_LIST } from '@alcovia/shared/stages.ts';

import { api } from '../../../api/client.ts';
import { useStaffList } from '../../../api/useStaffList.ts';
import { useUrlFilters } from '../../../api/useUrlFilters.ts';
import { useAuth } from '../../../auth/AuthProvider.tsx';
import { StageBadge } from '../../../components/StageBadge.tsx';
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  FilterBar,
  FilterSearch,
  FilterSelect,
  FilterToggle,
  Highlight,
  PageHeader,
  Spinner,
  Table,
  Td,
  Th,
} from '../../../components/ui/index.ts';
import { cn } from '../../../lib/cn.ts';
import { formatIst } from '../../../lib/format.ts';

const FILTER_KEYS = ['q', 'stage', 'croId', 'source', 'flag'] as const;

/** Every student, newest first — filter by stage, CRO, source, search, or "needs a human". */
export default function StudentsPage() {
  const { staff: me } = useAuth();
  const staffList = useStaffList();
  const { filters, setFilter, clearFilters, queryString, activeCount } = useUrlFilters(FILTER_KEYS);
  const [students, setStudents] = useState<StudentListItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setError(null);
    api
      .get<StudentListResponse>(`/admin/students${queryString}`)
      .then(response => setStudents(response.students))
      .catch((err: Error) => setError(err.message));
  }, [queryString]);

  const cros = staffList.filter(person => person.role === 'CRO');
  const croOptions = [
    { value: '', label: 'Everyone' },
    ...(me?.role === 'CRO' ? [{ value: String(me.id), label: 'Assigned to me' }] : []),
    ...cros.filter(cro => cro.id !== me?.id).map(cro => ({ value: String(cro.id), label: cro.name })),
    { value: 'none', label: 'Unassigned' },
  ];
  const stageFilters = [
    { value: '', label: 'All' },
    ...STAGE_LIST.map(value => ({ value, label: STAGE_LABELS[value] })),
  ];

  return (
    <>
      <PageHeader
        eyebrow="Onboarding"
        title={
          <>
            Students <Highlight>in motion</Highlight>
          </>
        }
        description="Everyone who paid or got a trial, and where they are in onboarding."
        actions={
          <Link to="/admin/trials/new">
            <Button>Grant trial</Button>
          </Link>
        }
      />

      <div className="mb-3 flex flex-wrap gap-1.5">
        {stageFilters.map(filter => (
          <button
            key={filter.value}
            type="button"
            onClick={() => setFilter('stage', filter.value)}
            className={cn(
              'rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors duration-200',
              filters.stage === filter.value
                ? 'bg-forest-900 text-gold-400'
                : 'bg-white text-ink-600 ring-1 ring-ink-200 hover:bg-ink-50'
            )}
          >
            {filter.label}
          </button>
        ))}
      </div>

      <FilterBar onClear={clearFilters} activeCount={activeCount}>
        <FilterSearch
          value={filters.q}
          onChange={value => setFilter('q', value)}
          placeholder="Search student, parent or phone"
        />
        <FilterSelect
          label="CRO"
          value={filters.croId}
          onChange={value => setFilter('croId', value)}
          options={croOptions}
        />
        <FilterSelect
          label="Source"
          value={filters.source}
          onChange={value => setFilter('source', value)}
          options={[
            { value: '', label: 'All' },
            { value: 'RAZORPAY', label: 'Razorpay' },
            { value: 'ADMIN_TRIAL', label: 'Admin trial' },
          ]}
        />
        <FilterToggle
          label="Needs a human"
          isOn={filters.flag === 'escalated'}
          onToggle={() => setFilter('flag', filters.flag === 'escalated' ? '' : 'escalated')}
        />
        <FilterToggle
          label="Paused"
          isOn={filters.flag === 'paused'}
          onToggle={() => setFilter('flag', filters.flag === 'paused' ? '' : 'paused')}
        />
      </FilterBar>

      <Card>
        {error && <Alert tone="danger">{error}</Alert>}
        {!students && !error && (
          <p className="flex items-center gap-2 py-6 text-[13px] text-ink-500">
            <Spinner className="size-4" /> Loading students…
          </p>
        )}
        {students && students.length === 0 && (
          <EmptyState title={activeCount > 0 ? 'No students match these filters' : 'No students yet'}>
            {activeCount > 0
              ? 'Try clearing a filter.'
              : 'Grant a trial, or use the payment simulator to send a Razorpay payment.'}
          </EmptyState>
        )}
        {students && students.length > 0 && (
          <>
            <p className="mb-3 text-[11px] text-ink-500">
              {students.length} student{students.length === 1 ? '' : 's'}
              {activeCount > 0 ? ' match' : ''}
            </p>
            <Table
              head={
                <tr>
                  <Th>Student</Th>
                  <Th>Stage</Th>
                  <Th>Parent</Th>
                  <Th>CRO</Th>
                  <Th>Enrolled</Th>
                </tr>
              }
            >
              {students.map(student => (
                <tr key={student.id} className="transition-colors hover:bg-gold-50/50">
                  <Td>
                    <Link
                      to={`/admin/students/${student.id}`}
                      className="font-semibold text-forest-800 decoration-gold-400 decoration-2 underline-offset-4 hover:underline"
                    >
                      {student.name}
                    </Link>
                    <p className="text-xs text-ink-400">#{student.id}</p>
                  </Td>
                  <Td>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <StageBadge stage={student.currentStage} />
                      {student.hasOpenEscalation && <Badge tone="maroon">Needs a human</Badge>}
                      {student.isAutomationPaused && <Badge tone="neutral">Paused</Badge>}
                    </div>
                    <p className="mt-1 text-xs text-ink-400">since {formatIst(student.currentStageEnteredAt)}</p>
                  </Td>
                  <Td>
                    {student.parentName}
                    <p className="text-xs text-ink-400">{student.parentPhone}</p>
                  </Td>
                  <Td>{student.assignedCroName ?? <span className="text-ink-400">Unassigned</span>}</Td>
                  <Td>
                    {student.enrolledVia ?? '—'}
                    <p className="text-xs text-ink-400">{formatIst(student.createdAt)}</p>
                  </Td>
                </tr>
              ))}
            </Table>
          </>
        )}
      </Card>
    </>
  );
}
