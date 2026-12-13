import type { QuestionDefinition, RuleCondition, RuleGroup, RuleNode } from '@alcovia/shared/question-rules.ts';

import { Button } from '../../../components/ui/index.ts';
import { cn } from '../../../lib/cn.ts';
import { describeRule } from './rule-text.ts';

type Operator = RuleCondition['op'];

const OPERATORS: Array<{ value: Operator; label: string }> = [
  { value: 'equals', label: 'is' },
  { value: 'not_equals', label: 'is not' },
  { value: 'in', label: 'is one of' },
];

const selectClass =
  'h-9 w-full rounded-lg border-0 bg-white px-2 text-[12px] text-ink-900 ring-1 ring-ink-300 ring-inset focus:ring-2 focus:ring-gold-400 focus:outline-none';

const isChoice = (question: QuestionDefinition | undefined) =>
  question?.answer_type === 'SINGLE_CHOICE' || question?.answer_type === 'MULTI_CHOICE';

/** The builder handles one level: "all of" or "any of" a list of conditions. Anything deeper is shown, not edited. */
function readRule(rule: RuleGroup | null): { match: 'all' | 'any'; conditions: RuleCondition[] } | null {
  if (!rule) return { match: 'all', conditions: [] };
  const list: RuleNode[] = 'all' in rule ? rule.all : rule.any;
  if (list.some(node => 'all' in node || 'any' in node)) return null;
  return { match: 'all' in rule ? 'all' : 'any', conditions: list as RuleCondition[] };
}

const build = (match: 'all' | 'any', conditions: RuleCondition[]): RuleGroup =>
  match === 'all' ? { all: conditions } : { any: conditions };

/**
 * "When should this question be shown?" — pick an earlier question, how it
 * must be answered, and the answer, from dropdowns. Produces the same rule the
 * engine reads (shared/src/question-rules.ts); nobody has to write JSON.
 */
export function RuleBuilder({
  rule,
  earlierQuestions,
  onChange,
}: {
  rule: RuleGroup | null;
  /** Only earlier questions can be used — a rule can't depend on something not asked yet. */
  earlierQuestions: QuestionDefinition[];
  onChange: (rule: RuleGroup | null) => void;
}) {
  const parsed = readRule(rule);
  const usable = earlierQuestions.filter(question => question.question_key);

  if (!parsed) {
    return (
      <div className="rounded-lg bg-ink-50 p-3 text-[12px] text-ink-600">
        <p>{describeRule(rule, earlierQuestions)}</p>
        <p className="mt-1 text-[11px] text-ink-400">This rule has nested groups, which the builder can't edit.</p>
        <Button variant="ghost" size="sm" className="mt-2" onClick={() => onChange(null)}>
          Start over
        </Button>
      </div>
    );
  }

  const isConditional = rule !== null;
  const { match, conditions } = parsed;

  const newCondition = (): RuleCondition => {
    const first = usable[0];
    return {
      question: first?.question_key ?? '',
      op: 'equals',
      value: isChoice(first) ? (first.answer_options?.[0] ?? '') : '',
    };
  };
  const setConditions = (next: RuleCondition[]) => onChange(next.length === 0 ? null : build(match, next));
  const updateCondition = (index: number, change: Partial<RuleCondition>) =>
    setConditions(conditions.map((condition, i) => (i === index ? { ...condition, ...change } : condition)));

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {[
          { conditional: false, label: 'Always show this question' },
          { conditional: true, label: 'Show only when…' },
        ].map(choice => (
          <button
            key={choice.label}
            type="button"
            disabled={choice.conditional && usable.length === 0}
            onClick={() => onChange(choice.conditional ? build('all', [newCondition()]) : null)}
            className={cn(
              'rounded-full border px-3 py-1.5 text-[12px] transition-colors disabled:cursor-not-allowed disabled:opacity-40',
              isConditional === choice.conditional
                ? 'border-forest-900 bg-forest-900 text-gold-400'
                : 'border-ink-300 bg-white text-ink-600 hover:border-ink-500'
            )}
          >
            {choice.label}
          </button>
        ))}
      </div>
      {usable.length === 0 && (
        <p className="text-[11px] text-ink-400">
          This is the first question, so it is always shown (rules can only use earlier answers).
        </p>
      )}

      {isConditional && (
        <div className="space-y-2.5 rounded-xl bg-ink-50 p-3">
          {conditions.length > 1 && (
            <label className="flex items-center gap-2 text-[12px] text-ink-600">
              Show when
              <select
                value={match}
                onChange={event => onChange(build(event.target.value as 'all' | 'any', conditions))}
                className={cn(selectClass, 'w-auto')}
              >
                <option value="all">ALL of these are true</option>
                <option value="any">ANY one of these is true</option>
              </select>
            </label>
          )}

          {conditions.map((condition, index) => {
            const target = usable.find(question => question.question_key === condition.question);
            const options = target?.answer_options ?? [];
            const listValue = Array.isArray(condition.value) ? condition.value.map(String) : [String(condition.value)];
            return (
              <div key={index} className="grid items-start gap-2 sm:grid-cols-[1.4fr_0.8fr_1.4fr_auto]">
                <select
                  aria-label="Earlier question"
                  value={condition.question}
                  onChange={event => {
                    const picked = usable.find(question => question.question_key === event.target.value);
                    updateCondition(index, {
                      question: event.target.value,
                      value: isChoice(picked) ? (condition.op === 'in' ? [] : (picked?.answer_options?.[0] ?? '')) : '',
                    });
                  }}
                  className={selectClass}
                >
                  {!target && <option value={condition.question}>{condition.question || 'Choose a question'}</option>}
                  {usable.map(question => (
                    <option key={question.question_key} value={question.question_key}>
                      {question.question_text || question.question_key}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="How"
                  value={condition.op}
                  onChange={event => {
                    const op = event.target.value as Operator;
                    updateCondition(index, {
                      op,
                      value: op === 'in' ? listValue.filter(Boolean) : (listValue[0] ?? ''),
                    });
                  }}
                  className={selectClass}
                >
                  {OPERATORS.map(operator => (
                    <option key={operator.value} value={operator.value}>
                      {operator.label}
                    </option>
                  ))}
                </select>

                {isChoice(target) && condition.op === 'in' ? (
                  <div className="flex flex-wrap gap-1.5" role="group" aria-label="Answers">
                    {options.map(option => {
                      const chosen = listValue.includes(option);
                      return (
                        <button
                          key={option}
                          type="button"
                          onClick={() =>
                            updateCondition(index, {
                              value: chosen
                                ? listValue.filter(item => item !== option)
                                : [...listValue.filter(Boolean), option],
                            })
                          }
                          className={cn(
                            'rounded-md border px-2 py-1 text-[11px]',
                            chosen
                              ? 'border-gold-500 bg-gold-100 font-semibold text-gold-900'
                              : 'border-ink-300 bg-white text-ink-600'
                          )}
                        >
                          {option}
                        </button>
                      );
                    })}
                  </div>
                ) : isChoice(target) ? (
                  <select
                    aria-label="Answer"
                    value={String(condition.value)}
                    onChange={event => updateCondition(index, { value: event.target.value })}
                    className={selectClass}
                  >
                    {options.map(option => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    aria-label="Answer"
                    value={listValue.join(', ')}
                    placeholder={condition.op === 'in' ? 'answers, separated by commas' : 'answer'}
                    onChange={event =>
                      updateCondition(index, {
                        value:
                          condition.op === 'in'
                            ? event.target.value.split(',').map(item => item.trim())
                            : event.target.value,
                      })
                    }
                    className={selectClass}
                  />
                )}

                <Button
                  variant="ghost"
                  size="sm"
                  aria-label="Remove condition"
                  onClick={() => setConditions(conditions.filter((_, i) => i !== index))}
                >
                  ✕
                </Button>
              </div>
            );
          })}

          <div className="flex items-center justify-between gap-3">
            <Button variant="ghost" size="sm" onClick={() => setConditions([...conditions, newCondition()])}>
              + Add condition
            </Button>
          </div>
          <p className="text-[11px] leading-relaxed text-forest-700">{describeRule(rule, usable)}</p>
        </div>
      )}
    </div>
  );
}
