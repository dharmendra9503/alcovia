import { useEffect, useState } from 'react';

import type { OnboardingState } from '@alcovia/shared/api-types.ts';

import { cn } from '../../lib/cn.ts';
import { GoldButton } from '../onboard/GoldButton.tsx';

type Answer = string | number | string[];

/**
 * One onboarding question inside the simulated app. Shows exactly what the
 * server sent (the server decides the order — A68) and posts the answer back.
 */
export function OnboardingQuestionScreen({
  state,
  onAnswer,
  onBack,
  isSaving,
  error,
}: {
  state: OnboardingState;
  onAnswer: (questionKey: string, value: Answer) => void;
  onBack: (questionKey: string) => void;
  isSaving: boolean;
  error: string | null;
}) {
  const question = state.question!;
  const [value, setValue] = useState<Answer>(
    question.currentAnswer ?? (question.answerType === 'MULTI_CHOICE' ? [] : '')
  );

  useEffect(() => {
    setValue(question.currentAnswer ?? (question.answerType === 'MULTI_CHOICE' ? [] : ''));
  }, [question.key, question.currentAnswer, question.answerType]);

  // "Back" goes to the answered question just before this one.
  const position = state.answered.findIndex(item => item.key === question.key);
  const previous = position === -1 ? state.answered.at(-1) : state.answered[position - 1];
  const percent = state.progress.total === 0 ? 0 : Math.round((state.progress.answered / state.progress.total) * 100);

  const chip = (isChosen: boolean) =>
    cn(
      'w-full rounded-xl border px-4 py-3 text-left text-[13px] transition-colors',
      isChosen
        ? 'border-2 border-gold-400 bg-gold-400/10 font-semibold text-gold-300'
        : 'border-white/10 bg-white/5 text-ink-50/85 hover:border-white/25'
    );

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex items-center gap-3">
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-gold-400 transition-all duration-500 ease-out-expo"
            style={{ width: `${percent}%` }}
          />
        </div>
        <span className="text-[10px] text-ink-50/50">
          {state.progress.answered}/{state.progress.total}
        </span>
      </div>

      <h2 className="mt-6 text-[19px] leading-snug font-semibold text-ink-50">{question.text}</h2>

      <div className="mt-5 space-y-2">
        {question.answerType === 'SINGLE_CHOICE' &&
          question.options?.map(option => (
            <button key={option} type="button" className={chip(value === option)} onClick={() => setValue(option)}>
              {option}
            </button>
          ))}
        {question.answerType === 'MULTI_CHOICE' &&
          question.options?.map(option => {
            const chosen = Array.isArray(value) && value.includes(option);
            return (
              <button
                key={option}
                type="button"
                className={chip(chosen)}
                onClick={() =>
                  setValue(current => {
                    const list = Array.isArray(current) ? current : [];
                    return chosen ? list.filter(item => item !== option) : [...list, option];
                  })
                }
              >
                {chosen ? '✓ ' : ''}
                {option}
              </button>
            );
          })}
        {question.answerType === 'NUMBER' && (
          <input
            type="number"
            inputMode="numeric"
            value={String(value)}
            onChange={event => setValue(event.target.value)}
            className="h-12 w-full rounded-xl border border-white/10 bg-white/5 px-4 text-[15px] text-ink-50 focus:border-gold-400 focus:outline-none"
          />
        )}
        {question.answerType === 'TEXT' && (
          <textarea
            rows={4}
            value={String(value)}
            onChange={event => setValue(event.target.value)}
            className="w-full rounded-xl border border-white/10 bg-white/5 p-4 text-[13px] text-ink-50 focus:border-gold-400 focus:outline-none"
          />
        )}
      </div>

      {error && <p className="mt-3 rounded-lg bg-maroon-600/30 px-3 py-2 text-[12px] text-maroon-100">{error}</p>}

      <div className="mt-auto flex items-center gap-3 pt-6">
        {previous && (
          <button
            type="button"
            onClick={() => onBack(previous.key)}
            className="px-2 text-[12px] text-ink-50/55 hover:text-gold-400"
          >
            ← Back
          </button>
        )}
        <GoldButton isLoading={isSaving} onClick={() => onAnswer(question.key, value)}>
          {question.currentAnswer !== null ? 'Save' : 'Next'}
        </GoldButton>
      </div>
    </div>
  );
}
