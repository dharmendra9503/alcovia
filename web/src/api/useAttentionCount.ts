import type { AttentionResponse } from '@alcovia/shared/api-types.ts';

import { api } from './client.ts';
import { usePolling } from './usePolling.ts';

/** How many things need a person (sidebar badge). */
export function useAttentionCount(): number {
  const { data } = usePolling(() => api.get<AttentionResponse>('/admin/attention'), 10_000);
  return data?.total ?? 0;
}
