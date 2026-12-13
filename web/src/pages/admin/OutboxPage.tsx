import { useEffect } from 'react';

import type { OutboxResponse } from '@alcovia/shared/api-types.ts';

import { api } from '../../api/client.ts';
import { usePolling } from '../../api/usePolling.ts';
import { useStaffList } from '../../api/useStaffList.ts';
import { useTestMode } from '../../api/useTestMode.ts';
import { useUrlFilters } from '../../api/useUrlFilters.ts';
import { useAuth } from '../../auth/AuthProvider.tsx';
import { NotificationList } from '../../components/NotificationList.tsx';
import {
  Alert,
  Card,
  FilterBar,
  FilterSearch,
  FilterSelect,
  FilterToggle,
  Highlight,
  PageHeader,
  Spinner,
} from '../../components/ui/index.ts';
import { MESSAGE_TYPE_LABELS } from '../../lib/labels.ts';

const FILTER_KEYS = ['q', 'croId', 'channel', 'status', 'recipientType', 'templateKey', 'period'] as const;

/**
 * Every message the system sent (or tried to), newest first, with filters so
 * a CRO can see e.g. "my students' failed messages today". With mock providers
 * this is where the demo "receives" its WhatsApp, SMS and email.
 */
export default function OutboxPage() {
  const testMode = useTestMode();
  const { staff: me } = useAuth();
  const staffList = useStaffList();
  const { filters, setFilter, clearFilters, queryString, activeCount } = useUrlFilters(FILTER_KEYS);
  const { data, error, refresh } = usePolling(() => api.get<OutboxResponse>(`/admin/notifications${queryString}`));
  // A changed filter loads at once instead of waiting for the next poll.
  useEffect(() => {
    void refresh();
  }, [queryString, refresh]);

  const cros = staffList.filter(person => person.role === 'CRO');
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

      <FilterBar onClear={clearFilters} activeCount={activeCount}>
        <FilterSearch
          value={filters.q}
          onChange={value => setFilter('q', value)}
          placeholder="Search student, phone or email"
        />
        <FilterToggle
          label="Problems only"
          isOn={filters.status === 'problems'}
          onToggle={() => setFilter('status', filters.status === 'problems' ? '' : 'problems')}
        />
        <FilterSelect
          label="CRO"
          value={filters.croId}
          onChange={value => setFilter('croId', value)}
          options={[
            { value: '', label: 'Everyone' },
            ...(me?.role === 'CRO' ? [{ value: String(me.id), label: 'My students' }] : []),
            ...cros.filter(cro => cro.id !== me?.id).map(cro => ({ value: String(cro.id), label: cro.name })),
          ]}
        />
        <FilterSelect
          label="Channel"
          value={filters.channel}
          onChange={value => setFilter('channel', value)}
          options={[
            { value: '', label: 'All' },
            { value: 'WHATSAPP', label: 'WhatsApp' },
            { value: 'SMS', label: 'SMS' },
            { value: 'EMAIL', label: 'Email' },
          ]}
        />
        <FilterSelect
          label="Status"
          value={filters.status}
          onChange={value => setFilter('status', value)}
          options={[
            { value: '', label: 'All' },
            { value: 'problems', label: 'Problems' },
            { value: 'DELIVERED', label: 'Delivered' },
            { value: 'READ', label: 'Read' },
            { value: 'ACCEPTED', label: 'Accepted' },
            { value: 'SENDING', label: 'Sending' },
            { value: 'FAILED', label: 'Failed' },
            { value: 'BOUNCED', label: 'Bounced' },
            { value: 'UNCONFIRMED', label: 'Unconfirmed' },
          ]}
        />
        <FilterSelect
          label="To"
          value={filters.recipientType}
          onChange={value => setFilter('recipientType', value)}
          options={[
            { value: '', label: 'Anyone' },
            { value: 'PARENT', label: 'Parents' },
            { value: 'STUDENT', label: 'Students' },
            { value: 'CRO', label: 'CROs' },
          ]}
        />
        <FilterSelect
          label="Message"
          value={filters.templateKey}
          onChange={value => setFilter('templateKey', value)}
          options={[
            { value: '', label: 'All types' },
            ...Object.entries(MESSAGE_TYPE_LABELS).map(([value, label]) => ({ value, label })),
          ]}
        />
        <FilterSelect
          label="When"
          value={filters.period}
          onChange={value => setFilter('period', value)}
          options={[
            { value: '', label: 'Any time' },
            { value: 'today', label: 'Today' },
            { value: '7d', label: 'Last 7 days' },
          ]}
        />
      </FilterBar>

      <Card>
        {error && <Alert tone="danger">{error}</Alert>}
        {!data && !error && (
          <p className="flex items-center gap-2 text-[13px] text-ink-500">
            <Spinner className="size-4" /> Loading…
          </p>
        )}
        {data && (
          <>
            <p className="mb-4 text-[11px] text-ink-500">
              {data.notifications.length}
              {data.notifications.length === 200 ? '+' : ''} message{data.notifications.length === 1 ? '' : 's'}
              {activeCount > 0 ? ' match' : ''}
            </p>
            <NotificationList
              notifications={data.notifications}
              showStudent
              canSimulateStatus={testMode}
              onChanged={refresh}
            />
          </>
        )}
      </Card>
    </>
  );
}
