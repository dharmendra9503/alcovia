import { useEffect, useState } from 'react';

import type { HealthResponse } from '@alcovia/shared/api-types.ts';
import { STAGE_LABELS, STAGE_LIST } from '@alcovia/shared/stages.ts';

import { api } from '../../api/client.ts';

/** Phase 1 check page: shows that web → API → MySQL works and which time the app uses. */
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
    <section className="card">
      <h1>System status</h1>
      {error && <p className="error">API not reachable: {error}</p>}
      {!health && !error && <p>Checking…</p>}
      {health && (
        <dl className="facts">
          <dt>API</dt>
          <dd>{health.status}</dd>
          <dt>Database</dt>
          <dd>{health.database}</dd>
          <dt>App time (IST)</dt>
          <dd>{health.appTimeIst}</dd>
          <dt>Test mode</dt>
          <dd>{health.testMode ? 'on (fast-forward available)' : 'off'}</dd>
        </dl>
      )}
      <h2>Stages</h2>
      <ol className="stages">
        {STAGE_LIST.map(stage => (
          <li key={stage}>
            {STAGE_LABELS[stage]} <code>{stage}</code>
          </li>
        ))}
      </ol>
    </section>
  );
}
