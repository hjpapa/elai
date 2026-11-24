import { expect, it } from 'vitest';
import { getMission } from '../src/data/chapters';
import type { PromptCase, PromptData } from '../src/data/schema';
import { caseData, evaluateCases, evaluatePrompt, goodChoice, promptProblems } from '../src/missions/prompt/evaluate';

function fixture(): PromptData {
  const m = getMission('ch7-p2-m1')!.mission;
  if (m.kind !== 'prompt' || !m.data) throw new Error('글 주문서');
  const { criteria: _criteria, ...base } = structuredClone(m.data);
  return base;
}
const first: PromptCase = { id: 'first', label: '첫째', client: '가람', request: '첫 의뢰예요.', patch: {} };
const second: PromptCase = { ...first, id: 'second', patch: {
  role: { dentist: { quality: 'bad' }, teacher: { quality: 'good' } },
  how: { easy: { quality: 'bad' }, short: { quality: 'good' } },
} };

it('글투와 의뢰별 품질을 적용해도 원본은 그대로예요', () => {
  const data = fixture(), base = goodChoice(data);
  data.slots.find(s => s.id === 'task')!.options[0].styles = { brief: ['간단히 읽어요.'] };
  data.slots.find(s => s.id === 'how')!.options[0].style = 'brief';
  expect(evaluatePrompt(data, base)).toMatchObject({ hard: false, lines: ['간단히 읽어요.'] });
  data.cases = { mode: 'each', list: [first, second], question: { q: '까닭은?', choices: ['가', '나'], answer: 1 } };
  const snapshot = structuredClone(data);
  const other = caseData(data, second);
  expect(other.cases).toBeUndefined();
  expect(goodChoice(other)).not.toEqual(base);
  expect(data).toEqual(snapshot);
  expect(promptProblems(data)).toEqual([]);
  expect(evaluateCases(data, { first: base, second: goodChoice(other) })).toMatchObject({ success: true, stars: 3 });
  expect(evaluateCases(data, { first: base, second: base })).toMatchObject({ success: false, stars: 0 });
  expect(evaluateCases(data, { first: { ...base, format: 'table' }, second: goodChoice(other) }).stars).toBe(2);
  data.cases.list[1] = { ...second, patch: { how: { absent: { quality: 'good' } } } };
  expect(promptProblems(data).length).toBeGreaterThan(0);
});

it('공통 주문서 하나와 각각의 전용 풀이를 검사해요', () => {
  const data = fixture(), common = goodChoice(data);
  const task = data.slots.find(s => s.id === 'task')!;
  const ids = ['one', 'two', 'three'];
  task.options.push(...ids.map(id => ({ id, text: id, quality: 'bad' as const })));
  data.cases = { mode: 'shared', list: ids.map(id => ({ ...first, id, patch: { task: { [id]: { quality: 'good' } } } })) };
  expect(promptProblems(data)).toEqual([]);
  expect(evaluateCases(data, common)).toMatchObject({ success: true, stars: 3 });
  const specific = evaluateCases(data, { ...common, task: 'one' });
  expect(specific.results.one.success).toBe(true);
  expect(specific.success).toBe(false);
  data.cases.list[0].patch = {};
  expect(promptProblems(data).length).toBeGreaterThan(0);
});
