import { useEffect, useState } from 'react';

import type { HealthResponse } from '@alcovia/shared/api-types.ts';
import { STAGE_LABELS, STAGE_LIST } from '@alcovia/shared/stages.ts';

import { api } from '../../api/client.ts';
import { Alert, Badge, Card, DescriptionList, PageHeader, Spinner } from '../../components/ui/index.ts';

/** Shows that web → API → MySQL works and which time the app is using. */
export default function SystemStatusPage() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .get<HealthResponse>('/health')
      .then(setHealth)
      .catch((err: Error) => setError(err.message));
  }, []);

  return (
    <>
      <PageHeader
        eyebrow="System"
        title="System status"
        description="Is everything connected, and what time does the app think it is?"
      />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Health">
          {error && (
            <Alert tone="danger" title="API not reachable">
              {error}
            </Alert>
          )}
          {!health && !error && (
            <p className="flex items-center gap-2 text-[13px] text-ink-500">
              <Spinner className="size-4" /> Checking…
            </p>
          )}
          {health && (
            <DescriptionList
              items={[
                { label: 'API', value: <Badge tone="success">{health.status}</Badge> },
                { label: 'Database', value: <Badge tone="success">{health.database}</Badge> },
                { label: 'App time (IST)', value: health.appTimeIst },
                {
                  label: 'Test mode',
                  value: health.testMode ? <Badge tone="warning">on · demo tools enabled</Badge> : <Badge>off</Badge>,
                },
              ]}
            />
          )}
        </Card>
        <Card title="Stages" description="The path every student follows.">
          <ol className="space-y-2">
            {STAGE_LIST.map((stage, index) => (
              <li key={stage} className="flex items-center gap-3 text-[13px]">
                <span className="grid size-6 place-items-center rounded-full bg-forest-900 text-[11px] font-semibold text-gold-400">
                  {index + 1}
                </span>
                <span className="font-medium text-ink-900">{STAGE_LABELS[stage]}</span>
                <code>{stage}</code>
              </li>
            ))}
          </ol>
        </Card>
      </div>
    </>
  );
}
