import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';

import type { StudentDetail, StudentDetailResponse } from '@alcovia/shared/api-types.ts';
import { STAGE_LABELS, isStage } from '@alcovia/shared/stages.ts';

import { api } from '../../../api/client.ts';
import { usePolling } from '../../../api/usePolling.ts';
import { useTestMode } from '../../../api/useTestMode.ts';
import { NotificationList } from '../../../components/NotificationList.tsx';
import { ResolveEscalationButton } from '../../../components/ResolveEscalationButton.tsx';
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
import { StudentActions } from './StudentActions.tsx';
import { StudentAuditCard } from './StudentAuditCard.tsx';

const stageName = (stage: string | null) => (stage === null ? 'Start' : isStage(stage) ? STAGE_LABELS[stage] : stage);

/** Everything about one student: who, where in onboarding, what is scheduled, how they came in. */
export default function StudentDetailPage() {
  const { studentId } = useParams();
  const testMode = useTestMode();
  const { data, error, refresh } = usePolling(() => api.get<StudentDetailResponse>(`/admin/students/${studentId}`));
  const student: StudentDetail | null = data?.student ?? null;
  const [copied, setCopied] = useState(false);

  if (error)
    return (
      <Alert tone="danger" title="Could not load the student">
        {error}
      </Alert>
    );
  if (!student) {
    return (
      <p className="flex items-center gap-2 text-[13px] text-ink-500">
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

      <StudentActions student={student} onDone={() => void refresh()} />

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Card title="Messages" description="Every try on every channel, newest first. Updates live.">
            <NotificationList
              notifications={student.notifications}
              canSimulateStatus={testMode}
              onChanged={() => void refresh()}
            />
          </Card>

          <Card
            title="Scheduled jobs"
            description="Everything the system did or will do for this student. Newest first."
          >
            {student.scheduledJobs.length === 0 ? (
              <EmptyState title="Nothing scheduled" />
            ) : (
              <Table
                head={
                  <tr>
                    <Th>What happens</Th>
                    <Th>When</Th>
                    <Th>Status</Th>
                  </tr>
                }
              >
                {student.scheduledJobs.map(job => (
                  <tr key={job.id}>
                    <Td>
                      <p className="font-medium text-ink-900">{job.description}</p>
                      {job.lastNote && <p className="mt-0.5 text-[12px] text-ink-500">{job.lastNote}</p>}
                    </Td>
                    <Td className="whitespace-nowrap">{formatIst(job.runAt)}</Td>
                    <Td>
                      <StatusBadge status={job.status} kind="job" />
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
                  <div className="text-[13px]">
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

          <StudentAuditCard studentId={student.id} refreshKey={student.isAutomationPaused ? 1 : 0} />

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
                    <StatusBadge status={event.processingStatus} kind="enrollment" />
                    {event.processingError && <p className="mt-1 text-xs text-ink-500">{event.processingError}</p>}
                  </Td>
                </tr>
              ))}
            </Table>
          </Card>
        </div>

        <div className="space-y-6">
          {student.escalations.length > 0 && (
            <Card
              title="Needs a human"
              tone={student.escalations.some(item => item.status === 'OPEN') ? 'dark' : 'light'}
            >
              <ul className="space-y-3">
                {student.escalations.map(item => (
                  <li key={item.id} className="text-xs leading-relaxed">
                    <div className="flex items-center gap-2">
                      <StatusBadge status={item.status} />
                      <span className="text-[11px] opacity-70">{formatIst(item.createdAt)}</span>
                    </div>
                    <p className="mt-1 font-medium first-letter:uppercase">{item.reasonLabel}</p>
                    <p className="opacity-70">CRO: {item.assignedCroName ?? 'unassigned'}</p>
                    {item.status === 'OPEN' && (
                      <div className="mt-2">
                        <ResolveEscalationButton escalationId={item.id} tone="dark" onDone={() => void refresh()} />
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {student.engagement && (
            <Card
              title="Study habit"
              tone={student.engagement.missedDaysInARow >= 3 ? 'dark' : 'light'}
              description={
                student.engagement.missedDaysInARow === 0
                  ? 'Logged today.'
                  : `${student.engagement.missedDaysInARow} day(s) in a row without a log. Checked once a day (Settings → Study nudges).`
              }
            >
              <div className="flex items-end gap-1" aria-label="Last 14 days">
                {student.engagement.recentDays.map(day => (
                  <div key={day.date} className="flex flex-1 flex-col items-center gap-1">
                    <div
                      className={day.minutes > 0 ? 'w-full rounded bg-gold-400' : 'w-full rounded bg-ink-200'}
                      style={{ height: `${Math.max(5, Math.min(48, day.minutes / 3))}px` }}
                      title={`${day.date}: ${day.minutes} min${day.subjects.length ? ` · ${day.subjects.join(', ')}` : ''}`}
                    />
                    <span className="text-[9px] text-ink-400">{day.date.slice(8)}</span>
                  </div>
                ))}
              </div>
              <p className="mt-3 text-[11px] opacity-70">Last log: {student.engagement.lastLogDate ?? 'never'}</p>
            </Card>
          )}

          <Card title="App">
            <DescriptionList
              items={[
                {
                  label: 'Link tapped',
                  value: student.app.downloadedAt ? (
                    formatIst(student.app.downloadedAt)
                  ) : (
                    <span className="text-ink-400">not yet</span>
                  ),
                },
                {
                  label: 'First login',
                  value: student.app.firstLoginAt ? (
                    formatIst(student.app.firstLoginAt)
                  ) : (
                    <span className="text-ink-400">not yet</span>
                  ),
                },
                {
                  label: 'Last active',
                  value: student.app.lastActiveAt ? (
                    formatIst(student.app.lastActiveAt)
                  ) : (
                    <span className="text-ink-400">—</span>
                  ),
                },
              ]}
            />
          </Card>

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

          {student.onboarding.answers.length > 0 && (
            <Card
              title="App onboarding answers"
              description={`Question set v${student.onboarding.questionSetVersion ?? '?'}`}
            >
              <ul className="space-y-2.5">
                {student.onboarding.answers.map(item => (
                  <li key={item.key}>
                    <p className="text-[11px] text-ink-500">{item.text}</p>
                    <p className="text-[13px] font-medium text-ink-900">
                      {Array.isArray(item.answer) ? item.answer.join(', ') : String(item.answer)}
                    </p>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {student.parentForm && (
            <Card title="Parent form" description={`Submitted ${formatIst(student.parentForm.submittedAt)}`}>
              <DescriptionList
                items={[
                  { label: 'Student', value: String(student.parentForm.answers.studentName ?? '—') },
                  { label: 'Mobile', value: String(student.parentForm.answers.studentPhone ?? '—') },
                  { label: 'Class', value: String(student.parentForm.answers.classGrade ?? '—') },
                  { label: 'School', value: String(student.parentForm.answers.schoolName ?? '—') },
                  { label: 'City', value: String(student.parentForm.answers.city ?? '—') },
                  { label: 'Consent', value: student.parentForm.answers.consent ? 'Yes' : 'No' },
                ]}
              />
            </Card>
          )}

          <Card title="Parent form link">
            {!student.parentFormLink ? (
              <p className="text-[13px] text-ink-500">No link yet.</p>
            ) : (
              <div className="space-y-3 text-[13px]">
                {/* Stacked, so it fits a narrow column. Once submitted, the expiry no longer matters. */}
                <div className="space-y-1.5">
                  {student.parentFormLink.usedAt ? (
                    <Badge tone="success">Submitted</Badge>
                  ) : student.parentFormLink.isActive ? (
                    <Badge tone="success">Open</Badge>
                  ) : (
                    <Badge tone="danger">Expired</Badge>
                  )}
                  <p className="text-[12px] text-ink-500">
                    {student.parentFormLink.usedAt
                      ? `Submitted ${formatIst(student.parentFormLink.usedAt)}`
                      : `${student.parentFormLink.isActive ? 'Expires' : 'Expired'} ${formatIst(student.parentFormLink.expiresAt)}`}
                  </p>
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
