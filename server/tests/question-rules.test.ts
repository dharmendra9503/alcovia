import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  checkAnswer,
  evaluateRule,
  nextQuestion,
  pruneHiddenAnswers,
  validateQuestionSet,
  visibleQuestions,
  type QuestionDefinition,
} from '@alcovia/shared/question-rules.ts';

/** The v1 tree from the seed (Eraser section 06). */
const exam = { all: [{ question: 'preparing_for_exam', op: 'equals' as const, value: 'Yes' }] };
const tree: QuestionDefinition[] = [
  {
    question_key: 'grade',
    question_text: 'Which class are you in?',
    answer_type: 'SINGLE_CHOICE',
    answer_options: ['8', '9', '10', '11', '12'],
    show_if_rule: null,
    display_order: 1,
  },
  {
    question_key: 'preparing_for_exam',
    question_text: 'Competitive exam?',
    answer_type: 'SINGLE_CHOICE',
    answer_options: ['Yes', 'No'],
    show_if_rule: null,
    display_order: 2,
  },
  {
    question_key: 'which_exam',
    question_text: 'Which exam?',
    answer_type: 'SINGLE_CHOICE',
    answer_options: ['JEE', 'NEET', 'Olympiad', 'Other'],
    show_if_rule: exam,
    display_order: 3,
  },
  {
    question_key: 'exam_target_year',
    question_text: 'Which year?',
    answer_type: 'NUMBER',
    answer_options: null,
    show_if_rule: exam,
    display_order: 4,
  },
  {
    question_key: 'main_interest',
    question_text: 'What do you enjoy most?',
    answer_type: 'SINGLE_CHOICE',
    answer_options: ['Science', 'Coding', 'Business', 'Arts', 'Sports'],
    show_if_rule: null,
    display_order: 5,
  },
  {
    question_key: 'business_idea',
    question_text: 'Your business idea?',
    answer_type: 'TEXT',
    answer_options: null,
    show_if_rule: { all: [{ question: 'main_interest', op: 'equals', value: 'Business' }] },
    display_order: 6,
  },
];
const keys = (questions: QuestionDefinition[]) => questions.map(question => question.question_key);

describe('evaluateRule', () => {
  it('handles all / any / in / not_equals and nesting', () => {
    const answers = { grade: '11', preparing_for_exam: 'Yes' };
    assert.ok(evaluateRule({ all: [{ question: 'grade', op: 'in', value: ['11', '12'] }] }, answers));
    assert.ok(
      evaluateRule(
        {
          any: [
            { question: 'grade', op: 'equals', value: '8' },
            { question: 'preparing_for_exam', op: 'equals', value: 'Yes' },
          ],
        },
        answers
      )
    );
    assert.equal(evaluateRule({ all: [{ question: 'grade', op: 'not_equals', value: '11' }] }, answers), false);
    assert.ok(
      evaluateRule(
        {
          all: [
            {
              any: [
                { question: 'grade', op: 'equals', value: '12' },
                { question: 'grade', op: 'equals', value: '11' },
              ],
            },
          ],
        },
        answers
      )
    );
  });

  it('an unanswered question makes a condition false', () => {
    assert.equal(evaluateRule({ all: [{ question: 'grade', op: 'not_equals', value: '8' }] }, {}), false);
  });

  it('a multi-choice answer matches if any chosen option matches', () => {
    assert.ok(
      evaluateRule({ all: [{ question: 'subjects', op: 'in', value: ['Maths'] }] }, { subjects: ['Physics', 'Maths'] })
    );
  });
});

describe('next question (the adaptive flow)', () => {
  it('asks the exam questions only to students preparing for one', () => {
    assert.deepEqual(keys(visibleQuestions(tree, { grade: '11', preparing_for_exam: 'No' })), [
      'grade',
      'preparing_for_exam',
      'main_interest',
    ]);
    assert.equal(nextQuestion(tree, { grade: '11', preparing_for_exam: 'Yes' })?.question_key, 'which_exam');
    assert.equal(nextQuestion(tree, { grade: '11', preparing_for_exam: 'No' })?.question_key, 'main_interest');
  });

  it('follows the business branch and then finishes', () => {
    const answers = { grade: '9', preparing_for_exam: 'No', main_interest: 'Business' };
    assert.equal(nextQuestion(tree, answers)?.question_key, 'business_idea');
    assert.equal(nextQuestion(tree, { ...answers, business_idea: 'Tiffin service' }), null);
    assert.equal(nextQuestion(tree, { grade: '9', preparing_for_exam: 'No', main_interest: 'Arts' }), null);
  });
});

describe('pruneHiddenAnswers (changing an earlier answer — A29)', () => {
  it('drops answers to questions that are no longer shown', () => {
    const before = {
      grade: '12',
      preparing_for_exam: 'Yes',
      which_exam: 'JEE',
      exam_target_year: 2027,
      main_interest: 'Coding',
    };
    const { answers, droppedKeys } = pruneHiddenAnswers(tree, { ...before, preparing_for_exam: 'No' });
    assert.deepEqual(droppedKeys.sort(), ['exam_target_year', 'which_exam']);
    assert.deepEqual(answers, { grade: '12', preparing_for_exam: 'No', main_interest: 'Coding' });
  });

  it('cascades: a dropped answer can hide a further question', () => {
    const chain: QuestionDefinition[] = [
      { ...tree[1], display_order: 1 },
      {
        question_key: 'b',
        question_text: 'B?',
        answer_type: 'SINGLE_CHOICE',
        answer_options: ['x', 'y'],
        show_if_rule: exam,
        display_order: 2,
      },
      {
        question_key: 'c',
        question_text: 'C?',
        answer_type: 'TEXT',
        answer_options: null,
        show_if_rule: { all: [{ question: 'b', op: 'equals', value: 'x' }] },
        display_order: 3,
      },
    ];
    const { droppedKeys } = pruneHiddenAnswers(chain, { preparing_for_exam: 'No', b: 'x', c: 'hello' });
    assert.deepEqual(droppedKeys.sort(), ['b', 'c']);
  });
});

describe('checkAnswer', () => {
  it('accepts only real options and sensible values', () => {
    assert.deepEqual(checkAnswer(tree[0], '11'), { ok: true, value: '11' });
    assert.equal(checkAnswer(tree[0], '13').ok, false);
    assert.deepEqual(checkAnswer(tree[3], '2027'), { ok: true, value: 2027 });
    assert.equal(checkAnswer(tree[3], 'soon').ok, false);
    assert.deepEqual(checkAnswer(tree[5], '  Tiffin service '), { ok: true, value: 'Tiffin service' });
    assert.equal(checkAnswer(tree[5], '   ').ok, false);
  });
});

describe('validateQuestionSet (before publishing — A30)', () => {
  it('passes the seeded tree', () => {
    assert.deepEqual(validateQuestionSet(tree), []);
  });

  it('blocks a rule that uses a later question, an unknown question, or a wrong option', () => {
    const broken: QuestionDefinition[] = [
      { ...tree[0], show_if_rule: { all: [{ question: 'preparing_for_exam', op: 'equals', value: 'Yes' }] } },
      { ...tree[1] },
      { ...tree[2], show_if_rule: { all: [{ question: 'nope', op: 'equals', value: 'Yes' }] } },
      { ...tree[3], show_if_rule: { all: [{ question: 'preparing_for_exam', op: 'equals', value: 'Maybe' }] } },
    ];
    const problems = validateQuestionSet(broken);
    assert.equal(problems.length, 3);
    assert.match(problems[0], /comes later/);
    assert.match(problems[1], /not a question/);
    assert.match(problems[2], /"Maybe" is not an option/);
  });

  it('blocks duplicate keys and choice questions without options', () => {
    const problems = validateQuestionSet([
      { ...tree[0], answer_options: ['only one'] },
      { ...tree[1], question_key: 'grade' },
    ]);
    assert.ok(problems.some(problem => problem.includes('used twice')));
    assert.ok(problems.some(problem => problem.includes('at least 2 options')));
  });
});
