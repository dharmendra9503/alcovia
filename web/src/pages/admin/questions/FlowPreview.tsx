import { useState } from 'react';

import { nextQuestion, type AnswerMap, type QuestionDefinition } from '@alcovia/shared/question-rules.ts';

import { Button } from '../../../components/ui/index.ts';
import { cn } from '../../../lib/cn.ts';

/**
 * "Try the flow": walks through the questions with the SAME nextQuestion()
 * the server uses, so an admin sees which questions a student would get
 * before publishing.
 */
export function FlowPreview({ questions }: { questions: QuestionDefinition[] }) {
  const [answers, setAnswers] = useState<AnswerMap>({});
  const [text, setText] = useState('');
  let next: QuestionDefinition | null = null;
  try {
    next = nextQuestion(questions, answers);
  } catch {
    next = null;
  }

  const answer = (value: string | number) => {
    if (!next) return;
    setAnswers(current => ({ ...current, [next!.question_key]: value }));
    setText('');
  };

  return (
    <div className="space-y-3">
      <ol className="space-y-1.5">
        {Object.entries(answers).map(([key, value]) => (
          <li key={key} className="text-[11px] text-cream/80">
            <span className="text-cream/50">{key}:</span> {String(value)}
          </li>
        ))}
      </ol>
      {next ? (
        <div className="rounded-lg border border-white/10 bg-white/5 p-3">
          <p className="text-[12px] font-medium">{next.question_text}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {next.answer_type === 'SINGLE_CHOICE' || next.answer_type === 'MULTI_CHOICE' ? (
              (next.answer_options ?? []).map(option => (
                <button
                  key={option}
                  type="button"
                  onClick={() => answer(option)}
                  className={cn(
                    'rounded-md border border-white/15 px-2 py-1 text-[11px] hover:border-gold-400 hover:text-gold-400'
                  )}
                >
                  {option}
                </button>
              ))
            ) : (
              <form
                className="flex w-full gap-1.5"
                onSubmit={event => {
                  event.preventDefault();
                  if (text.trim()) answer(next!.answer_type === 'NUMBER' ? Number(text) : text);
                }}
              >
                <input
                  value={text}
                  onChange={event => setText(event.target.value)}
                  className="h-7 flex-1 rounded-md border border-white/15 bg-transparent px-2 text-[11px] focus:border-gold-400 focus:outline-none"
                  placeholder={next.answer_type === 'NUMBER' ? 'a number' : 'an answer'}
                />
                <button
                  type="submit"
                  className="rounded-md border border-white/15 px-2 text-[11px] hover:border-gold-400"
                >
                  OK
                </button>
              </form>
            )}
          </div>
        </div>
      ) : (
        <p className="text-[12px] text-gold-300">✓ Done — the student would be Active now.</p>
      )}
      <Button
        variant="ghost"
        size="sm"
        className="text-cream/70 hover:bg-white/5 hover:text-ink-50"
        onClick={() => setAnswers({})}
      >
        Start again
      </Button>
    </div>
  );
}
