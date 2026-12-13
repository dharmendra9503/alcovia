import type { QuestionDefinition, RuleCondition, RuleNode } from '@alcovia/shared/question-rules.ts';

const OPERATOR_WORDS: Record<RuleCondition['op'], string> = {
  equals: 'is',
  not_equals: 'is not',
  in: 'is one of',
};

/** A rule in plain words: "Which class are you in? is one of 11, 12". */
export function describeRule(
  rule: RuleNode | null,
  questions: Array<Pick<QuestionDefinition, 'question_key' | 'question_text'>>
): string {
  if (!rule) return 'Always shown';
  const textOf = (key: string) => questions.find(question => question.question_key === key)?.question_text ?? key;
  const describe = (node: RuleNode): string => {
    if ('all' in node) return node.all.map(describe).join(' AND ');
    if ('any' in node) return node.any.map(describe).join(' OR ');
    const value = Array.isArray(node.value) ? node.value.join(', ') : String(node.value);
    return `"${textOf(node.question)}" ${OPERATOR_WORDS[node.op]} ${value}`;
  };
  return `Shown when ${describe(rule)}`;
}
