/**
 * The adaptive question engine's rules (Eraser section 06) — pure functions,
 * shared by the server (decides the next question) and the admin editor
 * (checks a draft before publishing). No database, no clock: easy to test.
 *
 * A question shows when its `show_if_rule` is true for the answers so far
 * (null = always). The next question is the FIRST question, in display order,
 * that is visible and not answered yet (A26).
 *
 * Rule format (A26):
 *   { "all": [ { "question": "grade", "op": "in", "value": ["11", "12"] },
 *              { "question": "preparing_for_exam", "op": "equals", "value": "Yes" } ] }
 *   "any" instead of "all" = at least one must be true; groups can nest.
 */

export const RULE_OPERATORS = ['equals', 'not_equals', 'in'] as const;
export type RuleOperator = (typeof RULE_OPERATORS)[number];

export interface RuleCondition {
  question: string;
  op: RuleOperator;
  value: string | number | Array<string | number>;
}
export type RuleGroup = { all: RuleNode[] } | { any: RuleNode[] };
export type RuleNode = RuleCondition | RuleGroup;

export type AnswerValue = string | number | string[];
export type AnswerMap = Record<string, AnswerValue>;

export interface QuestionDefinition {
  question_key: string;
  question_text: string;
  answer_type: 'SINGLE_CHOICE' | 'MULTI_CHOICE' | 'TEXT' | 'NUMBER';
  answer_options: string[] | null;
  show_if_rule: RuleGroup | null;
  display_order: number;
}

const isGroup = (node: RuleNode): node is RuleGroup => 'all' in node || 'any' in node;
const asList = (value: AnswerValue): string[] => (Array.isArray(value) ? value.map(String) : [String(value)]);

/** True when the condition holds. An unanswered question makes a condition false (we don't know yet). */
function evaluateCondition(condition: RuleCondition, answers: AnswerMap): boolean {
  const answer = answers[condition.question];
  if (answer === undefined) return false;
  const given = asList(answer); // a multi-choice answer matches if ANY chosen option matches
  const expected = Array.isArray(condition.value) ? condition.value.map(String) : [String(condition.value)];
  switch (condition.op) {
    case 'equals':
      return given.includes(expected[0]);
    case 'not_equals':
      return !given.includes(expected[0]);
    case 'in':
      return given.some(item => expected.includes(item));
  }
}

export function evaluateRule(rule: RuleNode | null, answers: AnswerMap): boolean {
  if (rule === null) return true;
  if (!isGroup(rule)) return evaluateCondition(rule, answers);
  return 'all' in rule
    ? rule.all.every(node => evaluateRule(node, answers))
    : rule.any.some(node => evaluateRule(node, answers));
}

const byOrder = <T extends { display_order: number }>(questions: T[]) =>
  [...questions].sort((a, b) => a.display_order - b.display_order);

/** Questions shown for these answers, in order. */
export function visibleQuestions<T extends QuestionDefinition>(questions: T[], answers: AnswerMap): T[] {
  return byOrder(questions).filter(question => evaluateRule(question.show_if_rule, answers));
}

/** The next question to ask, or null when onboarding is complete. */
export function nextQuestion<T extends QuestionDefinition>(questions: T[], answers: AnswerMap): T | null {
  return visibleQuestions(questions, answers).find(question => answers[question.question_key] === undefined) ?? null;
}

/**
 * After an answer changes, answers to questions that are no longer shown are
 * dropped (A29) — repeated until nothing changes, because dropping one answer
 * can hide another question. Returns the kept answers and the dropped keys.
 */
export function pruneHiddenAnswers<T extends QuestionDefinition>(
  questions: T[],
  answers: AnswerMap
): { answers: AnswerMap; droppedKeys: string[] } {
  let current = { ...answers };
  const dropped: string[] = [];
  for (;;) {
    const visible = new Set(visibleQuestions(questions, current).map(question => question.question_key));
    const toDrop = Object.keys(current).filter(key => !visible.has(key));
    if (toDrop.length === 0) return { answers: current, droppedKeys: dropped };
    for (const key of toDrop) {
      delete current[key];
      dropped.push(key);
    }
    current = { ...current };
  }
}

/** Checks one answer against its question. Returns the clean value, or an error message. */
export function checkAnswer(
  question: QuestionDefinition,
  value: unknown
): { ok: true; value: AnswerValue } | { ok: false; error: string } {
  const options = question.answer_options ?? [];
  switch (question.answer_type) {
    case 'SINGLE_CHOICE':
      return typeof value === 'string' && options.includes(value)
        ? { ok: true, value }
        : { ok: false, error: 'Choose one of the options' };
    case 'MULTI_CHOICE': {
      if (!Array.isArray(value) || value.length === 0) return { ok: false, error: 'Choose at least one option' };
      const unique = [...new Set(value)];
      return unique.every(item => typeof item === 'string' && options.includes(item))
        ? { ok: true, value: unique as string[] }
        : { ok: false, error: 'Choose from the options' };
    }
    case 'NUMBER': {
      const number = typeof value === 'number' ? value : typeof value === 'string' ? Number(value.trim()) : NaN;
      return Number.isFinite(number) && String(value).trim() !== ''
        ? { ok: true, value: number }
        : { ok: false, error: 'Enter a number' };
    }
    case 'TEXT': {
      const text = typeof value === 'string' ? value.trim() : '';
      if (text.length === 0) return { ok: false, error: 'Write an answer' };
      if (text.length > 1000) return { ok: false, error: 'Keep it under 1000 characters' };
      return { ok: true, value: text };
    }
  }
}

/**
 * Checks a whole question set before it is published (A26). Returns a list of
 * problems in plain words; empty = OK to publish.
 */
export function validateQuestionSet(questions: QuestionDefinition[]): string[] {
  const problems: string[] = [];
  const ordered = byOrder(questions);
  const position = new Map<string, number>();

  if (ordered.length === 0) problems.push('Add at least one question.');

  ordered.forEach((question, index) => {
    const label = `Question ${index + 1} (${question.question_key || 'no key'})`;
    if (!/^[a-z][a-z0-9_]{1,59}$/.test(question.question_key)) {
      problems.push(`${label}: the key must be lower_snake_case, 2–60 characters.`);
    }
    if (position.has(question.question_key))
      problems.push(`${label}: the key "${question.question_key}" is used twice.`);
    position.set(question.question_key, index);
    if (question.question_text.trim().length < 3) problems.push(`${label}: write the question.`);
    const isChoice = question.answer_type === 'SINGLE_CHOICE' || question.answer_type === 'MULTI_CHOICE';
    const options = question.answer_options ?? [];
    if (isChoice && options.length < 2) problems.push(`${label}: a choice question needs at least 2 options.`);
    if (isChoice && new Set(options).size !== options.length) problems.push(`${label}: options must be different.`);
  });

  ordered.forEach((question, index) => {
    if (!question.show_if_rule) return;
    const label = `Question ${index + 1} (${question.question_key})`;
    const visit = (node: unknown): void => {
      if (typeof node !== 'object' || node === null) return void problems.push(`${label}: the rule is not valid.`);
      if ('all' in node || 'any' in node) {
        const list = (node as { all?: unknown; any?: unknown }).all ?? (node as { any?: unknown }).any;
        if (!Array.isArray(list) || list.length === 0)
          return void problems.push(`${label}: "all" / "any" needs a list of conditions.`);
        return list.forEach(visit);
      }
      const condition = node as Partial<RuleCondition>;
      if (
        !condition.question ||
        !RULE_OPERATORS.includes(condition.op as RuleOperator) ||
        condition.value === undefined
      ) {
        return void problems.push(
          `${label}: each condition needs "question", "op" (${RULE_OPERATORS.join(', ')}) and "value".`
        );
      }
      const target = position.get(condition.question);
      if (target === undefined)
        return void problems.push(`${label}: the rule uses "${condition.question}", which is not a question.`);
      if (target >= index) {
        problems.push(
          `${label}: the rule uses "${condition.question}", which comes later — a rule can only use earlier answers.`
        );
      }
      const targetQuestion = ordered[target];
      const isChoice = targetQuestion.answer_type === 'SINGLE_CHOICE' || targetQuestion.answer_type === 'MULTI_CHOICE';
      if (isChoice) {
        const values = Array.isArray(condition.value) ? condition.value : [condition.value];
        for (const value of values) {
          if (!(targetQuestion.answer_options ?? []).includes(String(value))) {
            problems.push(`${label}: "${value}" is not an option of "${condition.question}".`);
          }
        }
      }
    };
    visit(question.show_if_rule);
  });
  return problems;
}
