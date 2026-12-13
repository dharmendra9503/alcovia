import { useState } from 'react';

import type { ActionResult, StudentDetail } from '@alcovia/shared/api-types.ts';
import { ALLOWED_MOVES, STAGE_LABELS, STAGES, isStage } from '@alcovia/shared/stages.ts';

import { api } from '../../../api/client.ts';
import { useStaffList } from '../../../api/useStaffList.ts';
import { Alert, Button, Dialog, SelectField, TextField } from '../../../components/ui/index.ts';

type ActionKind = 'pause' | 'resume' | 'move-forward' | 'close' | 'reassign';

const DIALOGS: Record<ActionKind, { title: string; description: string; confirm: string; danger?: boolean }> = {
  pause: {
    title: 'Pause automation',
    description: 'No automatic messages go to this family until you resume. Nothing is cancelled.',
    confirm: 'Pause',
  },
  resume: {
    title: 'Resume automation',
    description: 'Waiting messages continue; anything that came due meanwhile goes out now (within allowed hours).',
    confirm: 'Resume',
  },
  'move-forward': {
    title: 'Move to the next stage',
    description:
      'For when you finished this step yourself, e.g. collected the form details on the phone. One stage only.',
    confirm: 'Move forward',
  },
  close: {
    title: 'Close this student',
    description:
      'Onboarding stops for good: nothing more is sent and open escalations are closed. This cannot be undone.',
    confirm: 'Close student',
    danger: true,
  },
  reassign: { title: 'Reassign CRO', description: 'Open escalations move to the new CRO too.', confirm: 'Reassign' },
};

/**
 * The "step in" buttons on a student's page. Every action asks for a reason
 * (or a choice) and is written to the staff audit log by the server.
 */
export function StudentActions({ student, onDone }: { student: StudentDetail; onDone: () => void }) {
  const staffList = useStaffList();
  const [open, setOpen] = useState<ActionKind | null>(null);
  const [reason, setReason] = useState('');
  const [croId, setCroId] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null);

  const stage = isStage(student.currentStage) ? student.currentStage : null;
  const next = stage ? ALLOWED_MOVES[stage].find(item => item !== STAGES.CLOSED) : undefined;
  const isClosed = stage === STAGES.CLOSED;
  const canResend =
    stage === STAGES.PARENT_FORM_PENDING || stage === STAGES.APP_INSTALL_PENDING || stage === STAGES.IN_APP_ONBOARDING;
  const cros = staffList.filter(person => person.role === 'CRO');

  async function run(kind: ActionKind | 'resend') {
    setBusy(true);
    setResult(null);
    try {
      const body = kind === 'reassign' ? { croId: Number(croId) } : kind === 'resend' ? {} : { reason };
      const response = await api.post<ActionResult>(`/admin/students/${student.id}/actions/${kind}`, body);
      setResult({ tone: 'success', text: response.message });
      setOpen(null);
      setReason('');
      onDone();
    } catch (err) {
      setResult({ tone: 'danger', text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  const openDialog = (kind: ActionKind) => {
    setResult(null);
    setReason('');
    setCroId(String(cros.find(cro => cro.id !== student.assignedCro?.id)?.id ?? ''));
    setOpen(kind);
  };
  const dialog = open ? DIALOGS[open] : null;

  if (isClosed) return null;
  return (
    <div className="mb-6 space-y-3">
      <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-white p-3 ring-1 ring-ink-200">
        <span className="eyebrow mr-1 px-1 text-[11px] text-ink-500">Step in</span>
        {student.isAutomationPaused ? (
          <Button size="sm" onClick={() => openDialog('resume')}>
            Resume automation
          </Button>
        ) : (
          <Button size="sm" variant="secondary" onClick={() => openDialog('pause')}>
            Pause automation
          </Button>
        )}
        {canResend && (
          <Button size="sm" variant="secondary" isLoading={busy && !open} onClick={() => void run('resend')}>
            Resend message
          </Button>
        )}
        {next && (
          <Button size="sm" variant="secondary" onClick={() => openDialog('move-forward')}>
            Move to {STAGE_LABELS[next]}
          </Button>
        )}
        <Button size="sm" variant="secondary" onClick={() => openDialog('reassign')}>
          Reassign CRO
        </Button>
        <Button
          size="sm"
          variant="ghost"
          className="ml-auto text-maroon-600 hover:bg-maroon-50"
          onClick={() => openDialog('close')}
        >
          Close student
        </Button>
      </div>
      {result && <Alert tone={result.tone}>{result.text}</Alert>}

      <Dialog
        isOpen={open !== null}
        title={dialog?.title}
        description={dialog?.description}
        onClose={() => setOpen(null)}
      >
        {open && (
          <form
            onSubmit={event => {
              event.preventDefault();
              void run(open);
            }}
            className="space-y-4"
          >
            {open === 'reassign' ? (
              <SelectField
                label="New CRO"
                value={croId}
                onChange={event => setCroId(event.target.value)}
                options={cros.map(cro => ({
                  value: String(cro.id),
                  label: `${cro.name}${cro.id === student.assignedCro?.id ? ' (current)' : ''}`,
                }))}
              />
            ) : (
              <TextField
                label="Reason"
                hint="Saved in the audit log with your name."
                value={reason}
                onChange={event => setReason(event.target.value)}
                autoFocus
              />
            )}
            {result?.tone === 'danger' && <Alert tone="danger">{result.text}</Alert>}
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setOpen(null)}>
                Cancel
              </Button>
              <Button type="submit" variant={dialog?.danger ? 'danger' : 'primary'} isLoading={busy}>
                {dialog?.confirm}
              </Button>
            </div>
          </form>
        )}
      </Dialog>
    </div>
  );
}
