import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';

import type { QuestionSetDetailResponse } from '@alcovia/shared/api-types.ts';
import { validateQuestionSet, type QuestionDefinition, type RuleGroup } from '@alcovia/shared/question-rules.ts';

import { ApiRequestError, api } from '../../../api/client.ts';
import { StatusBadge } from '../../../components/StatusBadge.tsx';
import {
  Alert,
  Badge,
  Button,
  Card,
  PageHeader,
  SelectField,
  Spinner,
  TextField,
} from '../../../components/ui/index.ts';
import { FlowPreview } from './FlowPreview.tsx';

const ANSWER_TYPES = [
  { value: 'SINGLE_CHOICE', label: 'One choice' },
  { value: 'MULTI_CHOICE', label: 'Several choices' },
  { value: 'TEXT', label: 'Text' },
  { value: 'NUMBER', label: 'Number' },
];

/** What the form edits: options as lines, the rule as JSON text (v1: a checked JSON box — A26/A79). */
interface EditableQuestion {
  question_key: string;
  question_text: string;
  answer_type: QuestionDefinition['answer_type'];
  optionsText: string;
  ruleText: string;
}

const toEditable = (question: QuestionDefinition): EditableQuestion => ({
  question_key: question.question_key,
  question_text: question.question_text,
  answer_type: question.answer_type,
  optionsText: (question.answer_options ?? []).join('\n'),
  ruleText: question.show_if_rule ? JSON.stringify(question.show_if_rule) : '',
});

/** Back to the shape the server and the rules use. A rule that isn't JSON is reported, not sent. */
function toDefinitions(questions: EditableQuestion[]): { definitions: QuestionDefinition[]; jsonProblems: string[] } {
  const jsonProblems: string[] = [];
  const definitions = questions.map((question, index) => {
    let rule: RuleGroup | null = null;
    if (question.ruleText.trim()) {
      try {
        rule = JSON.parse(question.ruleText) as RuleGroup;
      } catch {
        jsonProblems.push(`Question ${index + 1} (${question.question_key}): the rule is not valid JSON.`);
      }
    }
    const isChoice = question.answer_type === 'SINGLE_CHOICE' || question.answer_type === 'MULTI_CHOICE';
    return {
      question_key: question.question_key.trim(),
      question_text: question.question_text.trim(),
      answer_type: question.answer_type,
      answer_options: isChoice
        ? question.optionsText
            .split('\n')
            .map(line => line.trim())
            .filter(Boolean)
        : null,
      show_if_rule: rule,
      display_order: index + 1,
    };
  });
  return { definitions, jsonProblems };
}

const EMPTY_QUESTION: EditableQuestion = {
  question_key: '',
  question_text: '',
  answer_type: 'SINGLE_CHOICE',
  optionsText: '',
  ruleText: '',
};

export default function QuestionSetPage() {
  const { setId = '' } = useParams();
  const navigate = useNavigate();
  const [detail, setDetail] = useState<QuestionSetDetailResponse | null>(null);
  const [name, setName] = useState('');
  const [questions, setQuestions] = useState<EditableQuestion[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<'save' | 'publish' | 'delete' | null>(null);

  const load = (data: QuestionSetDetailResponse) => {
    setDetail(data);
    setName(data.set.name);
    setQuestions(data.questions.map(toEditable));
  };

  useEffect(() => {
    api
      .get<QuestionSetDetailResponse>(`/admin/question-sets/${setId}`)
      .then(load)
      .catch((err: Error) => setError(err.message));
  }, [setId]);

  const { definitions, jsonProblems } = useMemo(() => toDefinitions(questions), [questions]);
  const problems = useMemo(() => [...jsonProblems, ...validateQuestionSet(definitions)], [definitions, jsonProblems]);

  if (error && !detail) return <Alert tone="danger">{error}</Alert>;
  if (!detail) {
    return (
      <p className="flex items-center gap-2 text-[13px] text-ink-500">
        <Spinner className="size-4" /> Loading…
      </p>
    );
  }
  const isDraft = detail.set.status === 'DRAFT';

  const update = (index: number, change: Partial<EditableQuestion>) =>
    setQuestions(current => current.map((question, i) => (i === index ? { ...question, ...change } : question)));
  const move = (index: number, by: number) =>
    setQuestions(current => {
      const next = [...current];
      const [item] = next.splice(index, 1);
      next.splice(Math.max(0, Math.min(next.length, index + by)), 0, item);
      return next;
    });

  async function run(kind: 'save' | 'publish' | 'delete') {
    setBusy(kind);
    setError(null);
    setNotice(null);
    try {
      if (kind === 'delete') {
        await api.delete(`/admin/question-sets/${setId}`);
        return navigate('/admin/questions');
      }
      if (jsonProblems.length > 0) throw new Error(jsonProblems.join(' '));
      const saved = await api.put<QuestionSetDetailResponse>(`/admin/question-sets/${setId}`, {
        name,
        questions: definitions,
      });
      if (kind === 'save') {
        load(saved);
        setNotice('Draft saved.');
      } else {
        load(await api.post<QuestionSetDetailResponse>(`/admin/question-sets/${setId}/publish`));
        setNotice('Published. New students get this version at their first login.');
      }
    } catch (err) {
      const details =
        err instanceof ApiRequestError && Array.isArray(err.details) ? ` ${(err.details as string[]).join(' ')}` : '';
      setError(`${(err as Error).message}.${details}`);
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <Link to="/admin/questions" className="text-xs text-ink-500 transition-colors hover:text-forest-800">
        ← Question sets
      </Link>
      <div className="mt-2">
        <PageHeader
          eyebrow={`Version ${detail.set.versionNumber}`}
          title={
            <span className="flex items-center gap-3">
              {detail.set.name} <StatusBadge status={detail.set.status} />
            </span>
          }
          description={
            isDraft
              ? 'Edit, check, then publish. Rules can only use answers to EARLIER questions.'
              : `Read-only. ${detail.set.studentCount} student(s) use this version.`
          }
          actions={
            isDraft && (
              <>
                <Button variant="ghost" isLoading={busy === 'delete'} onClick={() => void run('delete')}>
                  Delete draft
                </Button>
                <Button variant="secondary" isLoading={busy === 'save'} onClick={() => void run('save')}>
                  Save draft
                </Button>
                <Button
                  isLoading={busy === 'publish'}
                  disabled={problems.length > 0}
                  onClick={() => void run('publish')}
                >
                  Publish
                </Button>
              </>
            )
          }
        />
      </div>

      {error && (
        <div className="mb-4">
          <Alert tone="danger">{error}</Alert>
        </div>
      )}
      {notice && (
        <div className="mb-4">
          <Alert tone="success">{notice}</Alert>
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-4 xl:col-span-2">
          {isDraft && <TextField label="Set name" value={name} onChange={event => setName(event.target.value)} />}
          {questions.map((question, index) => (
            <Card
              key={index}
              title={`${index + 1}. ${question.question_key || 'new question'}`}
              actions={
                isDraft && (
                  <>
                    <Button variant="ghost" size="sm" onClick={() => move(index, -1)} disabled={index === 0}>
                      ↑
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => move(index, 1)}
                      disabled={index === questions.length - 1}
                    >
                      ↓
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setQuestions(current => current.filter((_, i) => i !== index))}
                    >
                      Remove
                    </Button>
                  </>
                )
              }
            >
              {isDraft ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextField
                    label="Key"
                    hint="lower_snake_case; rules use it"
                    value={question.question_key}
                    onChange={event => update(index, { question_key: event.target.value })}
                  />
                  <SelectField
                    label="Answer type"
                    value={question.answer_type}
                    onChange={event =>
                      update(index, { answer_type: event.target.value as EditableQuestion['answer_type'] })
                    }
                    options={ANSWER_TYPES}
                  />
                  <TextField
                    className="sm:col-span-2"
                    label="Question"
                    value={question.question_text}
                    onChange={event => update(index, { question_text: event.target.value })}
                  />
                  {(question.answer_type === 'SINGLE_CHOICE' || question.answer_type === 'MULTI_CHOICE') && (
                    <label className="block text-xs font-medium text-ink-600">
                      Options (one per line)
                      <textarea
                        rows={4}
                        value={question.optionsText}
                        onChange={event => update(index, { optionsText: event.target.value })}
                        className="mt-1.5 block w-full rounded-lg border-0 p-2 font-mono text-[12px] text-ink-900 ring-1 ring-ink-300 ring-inset focus:ring-2 focus:ring-gold-400 focus:outline-none"
                      />
                    </label>
                  )}
                  <label className="block text-xs font-medium text-ink-600">
                    Show only if (rule, JSON — empty = always)
                    <textarea
                      rows={4}
                      value={question.ruleText}
                      placeholder='{"all":[{"question":"grade","op":"in","value":["11","12"]}]}'
                      onChange={event => update(index, { ruleText: event.target.value })}
                      className="mt-1.5 block w-full rounded-lg border-0 p-2 font-mono text-[11px] text-ink-900 ring-1 ring-ink-300 ring-inset placeholder:text-ink-300 focus:ring-2 focus:ring-gold-400 focus:outline-none"
                    />
                  </label>
                </div>
              ) : (
                <div className="space-y-2 text-[13px]">
                  <p className="font-medium text-ink-900">{question.question_text}</p>
                  <div className="flex flex-wrap gap-1.5">
                    <Badge tone="forest">{ANSWER_TYPES.find(type => type.value === question.answer_type)?.label}</Badge>
                    {question.optionsText
                      .split('\n')
                      .filter(Boolean)
                      .map(option => (
                        <Badge key={option}>{option}</Badge>
                      ))}
                  </div>
                  <p className="font-mono text-[11px] text-ink-500">
                    {question.ruleText ? `show if ${question.ruleText}` : 'always shown'}
                  </p>
                </div>
              )}
            </Card>
          ))}
          {isDraft && (
            <Button variant="secondary" onClick={() => setQuestions(current => [...current, { ...EMPTY_QUESTION }])}>
              + Add question
            </Button>
          )}
        </div>

        <div className="space-y-6">
          <Card
            title={problems.length === 0 ? 'Ready to publish' : `${problems.length} problem(s)`}
            tone={problems.length === 0 ? 'light' : 'dark'}
          >
            {problems.length === 0 ? (
              <p className="text-xs text-ink-600">Every rule uses an earlier question and a real option.</p>
            ) : (
              <ul className="space-y-2 text-xs leading-relaxed text-cream/85">
                {problems.map(problem => (
                  <li key={problem}>• {problem}</li>
                ))}
              </ul>
            )}
          </Card>
          <Card title="Try the flow" tone="dark" description="Answer like a student — same rules as the server.">
            <FlowPreview questions={definitions} />
          </Card>
        </div>
      </div>
    </>
  );
}
