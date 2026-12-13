import type { OutboxResponse } from '@alcovia/shared/api-types.ts';

import { api } from '../../api/client.ts';
import { usePolling } from '../../api/usePolling.ts';
import { useTestMode } from '../../api/useTestMode.ts';
import { NotificationList } from '../../components/NotificationList.tsx';
import { Alert, Card, Highlight, PageHeader, Spinner } from '../../components/ui/index.ts';

/**
 * Every message the system sent (or tried to), newest first. With mock
 * providers this is where the demo "receives" its WhatsApp, SMS and email.
 */
export default function OutboxPage() {
  const testMode = useTestMode();
  const { data, error, refresh } = usePolling(() => api.get<OutboxResponse>('/admin/notifications'));

  return (
    <>
      <PageHeader
        eyebrow="Onboarding"
        title={
          <>
            Message <Highlight>outbox</Highlight>
          </>
        }
        description="Every message to parents, students and CROs — each retry and fallback is its own row. Updates live."
      />
      <Card>
        {error && <Alert tone="danger">{error}</Alert>}
        {!data && !error && (
          <p className="flex items-center gap-2 text-[13px] text-ink-500">
            <Spinner className="size-4" /> Loading…
          </p>
        )}
        {data && (
          <NotificationList
            notifications={data.notifications}
            showStudent
            canSimulateStatus={testMode}
            onChanged={refresh}
          />
        )}
      </Card>
    </>
  );
}
