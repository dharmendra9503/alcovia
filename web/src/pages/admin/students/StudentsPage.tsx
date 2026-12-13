import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';

import type { StudentListItem, StudentListResponse } from '@alcovia/shared/api-types.ts';
import { STAGE_LABELS, STAGE_LIST } from '@alcovia/shared/stages.ts';

import { api } from '../../../api/client.ts';
import { StageBadge } from '../../../components/StageBadge.tsx';
import {
  Alert,
  Button,
  Card,
  EmptyState,
  Highlight,
  PageHeader,
  Spinner,
  Table,
  Td,
  Th,
} from '../../../components/ui/index.ts';
import { cn } from '../../../lib/cn.ts';
import { formatIst } from '../../../lib/format.ts';

/** Every student, newest first, filterable by stage. */
export default function StudentsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const stage = searchParams.get('stage') ?? '';
  const [students, setStudents] = useState<StudentListItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setStudents(null);
    setError(null);
    api
      .get<StudentListResponse>(`/admin/students${stage ? `?stage=${stage}` : ''}`)
      .then(response => setStudents(response.students))
      .catch((err: Error) => setError(err.message));
  }, [stage]);

  const filters = [{ value: '', label: 'All' }, ...STAGE_LIST.map(value => ({ value, label: STAGE_LABELS[value] }))];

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
      <div className="mb-4 flex flex-wrap gap-1.5">
        {filters.map(filter => (
          <button
            key={filter.value}
            type="button"
            onClick={() => setSearchParams(filter.value ? { stage: filter.value } : {})}
            className={cn(
              'rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors duration-200',
              stage === filter.value
                ? 'bg-forest-900 text-gold-400'
                : 'bg-white text-ink-600 ring-1 ring-ink-200 hover:bg-ink-50'
            )}
          >
            {filter.label}
          </button>
        ))}
      </div>
      <Card>
        {error && <Alert tone="danger">{error}</Alert>}
        {!students && !error && (
          <p className="flex items-center gap-2 py-6 text-[13px] text-ink-500">
            <Spinner className="size-4" /> Loading students…
          </p>
        )}
        {students && students.length === 0 && (
          <EmptyState title="No students yet">
            Grant a trial, or use the payment simulator to send a Razorpay payment.
          </EmptyState>
        )}
        {students && students.length > 0 && (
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
                  <StageBadge stage={student.currentStage} />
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
        )}
      </Card>
    </>
  );
}
