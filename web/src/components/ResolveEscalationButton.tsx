import { useState } from 'react';

import type { ActionResult } from '@alcovia/shared/api-types.ts';

import { api } from '../api/client.ts';
import { Alert, Button, Dialog, TextField } from './ui/index.ts';

/** "Resolve" with a note on how it was handled (A53) — saved on the escalation and in the audit log. */
export function ResolveEscalationButton({
  escalationId,
  onDone,
  tone = 'light',
}: {
  escalationId: number;
  onDone: () => void;
  tone?: 'light' | 'dark';
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function resolve() {
    setBusy(true);
    setError(null);
    try {
      await api.post<ActionResult>(`/admin/escalations/${escalationId}/resolve`, { note });
      setIsOpen(false);
      setNote('');
      onDone();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button
        size="sm"
        variant={tone === 'dark' ? 'primary' : 'secondary'}
        onClick={() => {
          setError(null);
          setIsOpen(true);
        }}
      >
        Resolve
      </Button>
      <Dialog
        isOpen={isOpen}
        title="Resolve escalation"
        description="How was it handled? e.g. “Called the parent, form filled on the phone.”"
        onClose={() => setIsOpen(false)}
      >
        <form
          onSubmit={event => {
            event.preventDefault();
            void resolve();
          }}
          className="space-y-4"
        >
          <TextField label="What did you do?" value={note} onChange={event => setNote(event.target.value)} autoFocus />
          {error && <Alert tone="danger">{error}</Alert>}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setIsOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={busy}>
              Resolve
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
