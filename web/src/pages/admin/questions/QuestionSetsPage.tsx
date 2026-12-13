import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import type {
  QuestionSetDetailResponse,
  QuestionSetListResponse,
  QuestionSetSummary,
} from '@alcovia/shared/api-types.ts';

import { api } from '../../../api/client.ts';
import { StatusBadge } from '../../../components/StatusBadge.tsx';
import { Alert, Button, Card, Highlight, PageHeader, Spinner, Table, Td, Th } from '../../../components/ui/index.ts';
import { formatIst } from '../../../lib/format.ts';

/** The onboarding question sets: the live one, drafts, and archived versions. */
export default function QuestionSetsPage() {
  const navigate = useNavigate();
  const [sets, setSets] = useState<QuestionSetSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  useEffect(() => {
    api
      .get<QuestionSetListResponse>('/admin/question-sets')
      .then(response => setSets(response.sets))
      .catch((err: Error) => setError(err.message));
  }, []);

  async function openDraft() {
    setIsCreating(true);
    try {
      const draft = await api.post<QuestionSetDetailResponse>('/admin/question-sets/drafts');
      navigate(`/admin/questions/${draft.set.id}`);
    } catch (err) {
      setError((err as Error).message);
      setIsCreating(false);
    }
  }

  const draft = sets?.find(set => set.status === 'DRAFT');
  return (
    <>
      <PageHeader
        eyebrow="Onboarding"
        title={
          <>
            Onboarding <Highlight>questions</Highlight>
          </>
        }
        description="What students are asked in the app. Published versions are never edited: change a draft, check it, publish. Students keep the version they started with."
        actions={
          <Button onClick={() => void openDraft()} isLoading={isCreating}>
            {draft ? `Continue draft v${draft.versionNumber}` : 'Edit as new draft'}
          </Button>
        }
      />
      <Card>
        {error && <Alert tone="danger">{error}</Alert>}
        {!sets && !error && (
          <p className="flex items-center gap-2 text-[13px] text-ink-500">
            <Spinner className="size-4" /> Loading…
          </p>
        )}
        {sets && (
          <Table
            head={
              <tr>
                <Th>Version</Th>
                <Th>Status</Th>
                <Th>Questions</Th>
                <Th>Students on it</Th>
                <Th>Published</Th>
              </tr>
            }
          >
            {sets.map(set => (
              <tr key={set.id} className="transition-colors hover:bg-gold-50/50">
                <Td>
                  <Link to={`/admin/questions/${set.id}`} className="font-semibold text-forest-800 hover:underline">
                    v{set.versionNumber}
                  </Link>
                  <p className="text-[11px] text-ink-400">{set.name}</p>
                </Td>
                <Td>
                  <StatusBadge status={set.status} />
                </Td>
                <Td>{set.questionCount}</Td>
                <Td>{set.studentCount}</Td>
                <Td>{set.publishedAt ? formatIst(set.publishedAt) : '—'}</Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
    </>
  );
}
