import { useEffect, useState } from 'react';

import type { HealthResponse } from '@alcovia/shared/api-types.ts';

import { api } from './client.ts';

/** True when the server runs with TEST_MODE=true (demo tools available). */
export function useTestMode(): boolean {
  const [testMode, setTestMode] = useState(false);
  useEffect(() => {
    api
      .get<HealthResponse>('/health')
      .then(health => setTestMode(health.testMode))
      .catch(() => setTestMode(false));
  }, []);
  return testMode;
}
