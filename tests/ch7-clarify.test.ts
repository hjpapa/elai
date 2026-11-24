import { expect, it } from 'vitest';
import { clarifyPicture } from '../src/data/chapters/ch7More';
import { clarifyState, clarifyStars, evaluatePrompt, goodChoice, promptProblems } from '../src/missions/prompt/evaluate';

const d = clarifyPicture.data!;
it('대답만 의뢰에 붙고 곁가지가 두 자리를 쓰면 중요한 질문이 남아요', () => {
  const ids = ['name', 'who', 'fruit', 'where', 'copies', 'time', 'time', 'edge'];
  const state = clarifyState(d, ids);
  expect(state.asked.map(q => q.id)).toEqual(['who', 'fruit', 'where', 'copies', 'time']);
  expect(state.missing.map(q => q.id)).toEqual(['edge']);
  expect(state).toMatchObject({ extra: 2, privacy: true, full: true });
  expect(state.request).toBe([d.request, ...state.asked.map(q => q.answer)].join('\n'));
  expect(state.request).not.toContain('이름');
  expect(clarifyState(d, ['who', 'where', 'edge', 'time']).missing).toEqual([]);
  expect(evaluatePrompt(d, goodChoice(d)).stars).toBe(3);
  expect(promptProblems(d)).toEqual([]);
  expect(promptProblems({ ...d, clarify: { ...d.clarify!, limit: 6 } }).length).toBeGreaterThan(0);
  const questions = d.clarify!.questions.map(q => q.kind === 'privacy' ? { ...q, answer: '응답' } : q);
  expect(promptProblems({ ...d, clarify: { ...d.clarify!, questions } }).length).toBeGreaterThan(0);
});

it('곁가지·개인정보·다시 하기와 주문서 별을 함께 반영해요', () => {
  expect(clarifyStars(3, false, false, false)).toBe(3);
  expect(clarifyStars(3, true, false, false)).toBe(2);
  expect(clarifyStars(3, false, true, false)).toBe(2);
  expect(clarifyStars(3, false, false, true)).toBe(2);
  expect(clarifyStars(3, true, true, true)).toBe(1);
  expect(clarifyStars(1, false, false, false)).toBe(1);
  expect(clarifyStars(0, true, true, true)).toBe(0);
});
