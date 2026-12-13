import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';

import type { StudentDetail, StudentDetailResponse } from '@alcovia/shared/api-types.ts';
import { STAGE_LABELS, isStage } from '@alcovia/shared/stages.ts';

import { api } from '../../../api/client.ts';
import { StageBadge } from '../../../components/StageBadge.tsx';
import { StatusBadge } from '../../../components/StatusBadge.tsx';
import {
  Alert,
  Badge,
  Button,
  Card,
  DescriptionList,
  EmptyState,
  PageHeader,
  Spinner,
  Table,
  Td,
  Th,
} from '../../../components/ui/index.ts';
import { formatIst } from '../../../lib/format.ts';

const stageName = (stage: string | null) => (stage === null ? 'Start' : isStage(stage) ? STAGE_LABELS[stage] : stage);

/** Everything about one student: who, where in onboarding, what is scheduled, how they came in. */
export default function StudentDetailPage() {
  const { studentId } = useParams();
  const [student, setStudent] = useState<StudentDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    api
      .get<StudentDetailResponse>(`/admin/students/${studentId}`)
      .then(response => setStudent(response.student))
      .catch((err: Error) => setError(err.message));
  }, [studentId]);

  if (error)
    return (
      <Alert tone="danger" title="Could not load the student">
        {error}
      </Alert>
    );
  if (!student) {
    return (
      <p className="flex items-center gap-2 text-sm text-ink-500">
        <Spinner className="size-4" /> Loading…
      </p>
    );
  }

  async function copyLink(url: string) {
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <>
      <Link to="/admin/students" className="text-xs text-ink-500 transition-colors hover:text-forest-800">
        ← Students
      </Link>
      <div className="mt-2">
        <PageHeader
          title={
            <span className="flex items-center gap-3">
              {student.name} <StageBadge stage={student.currentStage} />
              {student.isAutomationPaused && <Badge tone="danger">Automation paused</Badge>}
            </span>
          }
          eyebrow={`Student #${student.id}`}
          description={`Enrolled ${formatIst(student.createdAt)}`}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Card title="Scheduled jobs" description="What the worker will do for this student, and when.">
            {student.scheduledJobs.length === 0 ? (
              <EmptyState title="Nothing scheduled" />
            ) : (
              <Table
                head={
                  <tr>
                    <Th>Job</Th>
                    <Th>Runs at</Th>
                    <Th>Status</Th>
                  </tr>
                }
              >
                {student.scheduledJobs.map(job => (
                  <tr key={job.id}>
                    <Td>
                      <p className="font-medium text-ink-900">{job.jobType}</p>
                      <p className="font-mono text-xs text-ink-400">{job.dedupeKey}</p>
                    </Td>
                    <Td className="whitespace-nowrap">{formatIst(job.runAt)}</Td>
                    <Td>
                      <StatusBadge status={job.status} />
                    </Td>
                  </tr>
                ))}
              </Table>
            )}
          </Card>

          <Card title="Stage history">
            <ol className="space-y-4">
              {student.stageHistory.map(entry => (
                <li key={entry.id} className="flex gap-3">
                  <span className="mt-1.5 size-2 shrink-0 rounded-full bg-gold-400 ring-4 ring-gold-100" />
                  <div className="text-sm">
                    <p className="font-medium text-ink-900">
                      {stageName(entry.fromStage)} → {stageName(entry.toStage)}
                    </p>
                    <p className="text-ink-500">{entry.reason}</p>
                    <p className="text-xs text-ink-400">
                      {formatIst(entry.createdAt)} · by {entry.changedBy ?? 'system'}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </Card>

          <Card title="Enrollment events" description="Every payment or trial request received for this student.">
            <Table
              head={
                <tr>
                  <Th>Source</Th>
                  <Th>Reference</Th>
                  <Th>Result</Th>
                </tr>
              }
            >
              {student.enrollmentEvents.map(event => (
                <tr key={event.id}>
                  <Td>
                    {event.source}
                    {event.grantedBy && <p className="text-xs text-ink-400">by {event.grantedBy}</p>}
                  </Td>
                  <Td>
                    <span className="font-mono text-xs">{event.sourceReferenceId}</span>
                    <p className="text-xs text-ink-400">{formatIst(event.createdAt)}</p>
                  </Td>
                  <Td>
                    <StatusBadge status={event.processingStatus} />
                    {event.processingError && <p className="mt-1 text-xs text-ink-500">{event.processingError}</p>}
                  </Td>
                </tr>
              ))}
            </Table>
          </Card>
        </div>

        <div className="space-y-6">
          <Card title="People">
            <DescriptionList
              items={[
                { label: 'Parent', value: student.parent.name },
                { label: 'Phone', value: student.parent.phone ?? '—' },
                { label: 'Email', value: student.parent.email ?? '—' },
                { label: 'CRO', value: student.assignedCro?.name ?? 'Unassigned' },
              ]}
            />
          </Card>

          <Card title="Parent form link">
            {!student.parentFormLink ? (
              <p className="text-sm text-ink-500">No link yet.</p>
            ) : (
              <div className="space-y-3 text-sm">
                <div className="flex items-center gap-2">
                  {student.parentFormLink.usedAt ? (
                    <Badge tone="success">Submitted {formatIst(student.parentFormLink.usedAt)}</Badge>
                  ) : student.parentFormLink.isActive ? (
                    <Badge tone="success">Active</Badge>
                  ) : (
                    <Badge tone="danger">Expired</Badge>
                  )}
                  <span className="text-ink-500">expires {formatIst(student.parentFormLink.expiresAt)}</span>
                </div>
                <p className="rounded-lg bg-ink-50 p-2 font-mono text-xs break-all text-ink-600">
                  {student.parentFormLink.url}
                </p>
                <Button variant="secondary" size="sm" onClick={() => void copyLink(student.parentFormLink!.url)}>
                  {copied ? 'Copied' : 'Copy link'}
                </Button>
              </div>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
