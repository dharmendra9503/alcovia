import type { AuditLogResponse } from '@alcovia/shared/api-types.ts';

import { api } from '../../../api/client.ts';
import { usePolling } from '../../../api/usePolling.ts';
import { Card } from '../../../components/ui/index.ts';
import { AuditList } from '../settings/AuditLogPage.tsx';

/** What staff did to this student, newest first (from the audit log). */
export function StudentAuditCard({ studentId }: { studentId: number; refreshKey?: number }) {
  const { data } = usePolling(() => api.get<AuditLogResponse>(`/admin/audit-log?studentId=${studentId}`), 5000);
  if (!data || data.entries.length === 0) return null;
  return (
    <Card title="Staff actions" description="Who stepped in, and why.">
      <AuditList entries={data.entries} />
    </Card>
  );
}
