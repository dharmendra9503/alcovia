import { useEffect, useState } from 'react';

import type { MockFailureModeValue, MockFailuresResponse } from '@alcovia/shared/api-types.ts';

import { api } from '../../../api/client.ts';
import { Alert, Badge, Button, Card, Highlight, PageHeader, SelectField } from '../../../components/ui/index.ts';

const CHANNELS = [
  { key: 'WHATSAPP', label: 'WhatsApp', provider: 'WhatsApp Cloud API' },
  { key: 'SMS', label: 'SMS', provider: 'MSG91' },
  { key: 'EMAIL', label: 'Email', provider: 'Amazon SES' },
] as const;

const MODES = [
  { value: 'none', label: 'Works' },
  { value: 'temporary', label: 'Temporary failure — retried after 1, 5, 15 min' },
  { value: 'permanent', label: 'Permanent failure — next channel at once' },
];

/** Test mode: make a mock provider fail, to show retries, fallback and escalation. */
export default function ProviderFailuresPage() {
  const [failures, setFailures] = useState<MockFailuresResponse['failures'] | null>(null);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .get<MockFailuresResponse>('/dev/mock-failures')
      .then(response => setFailures(response.failures))
      .catch((err: Error) => setError(err.message));
  }, []);

  async function save() {
    if (!failures) return;
    setError(null);
    try {
      const response = await api.put<MockFailuresResponse>('/dev/mock-failures', failures);
      setFailures(response.failures);
      setSaved(true);
      setTimeout(() => setSaved(false), 1500);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="Demo tools · test mode"
        title={
          <span className="flex items-center gap-3">
            <span>
              Provider <Highlight>failures</Highlight>
            </span>
            <Badge tone="gold">Test mode</Badge>
          </span>
        }
        description="The mock providers behave like the real ones. Make a channel fail and watch the next messages retry, fall back, or escalate to the CRO."
      />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2" title="Channels">
          {error && <Alert tone="danger">{error}</Alert>}
          {failures && (
            <div className="space-y-5">
              {CHANNELS.map(channel => (
                <SelectField
                  key={channel.key}
                  label={`${channel.label} · ${channel.provider}`}
                  value={failures[channel.key]}
                  onChange={event =>
                    setFailures({ ...failures, [channel.key]: event.target.value as MockFailureModeValue })
                  }
                  options={MODES}
                />
              ))}
              <div className="flex items-center gap-3">
                <Button onClick={() => void save()}>Save</Button>
                {saved && <span className="text-xs text-forest-700">Saved — applies to the next send.</span>}
              </div>
            </div>
          )}
        </Card>
        <Card title="What to expect" tone="dark">
          <ul className="space-y-2 text-xs leading-relaxed text-cream/85">
            <li>WhatsApp permanent → the same message goes by SMS straight away.</li>
            <li>SMS temporary → tries again after 1, 5 and 15 minutes (use “Next job →”), then email.</li>
            <li>Email permanent → the parent’s email is marked bounced and not used again.</li>
            <li>Nothing left → one CRO escalation, never a loop.</li>
          </ul>
        </Card>
      </div>
    </>
  );
}
