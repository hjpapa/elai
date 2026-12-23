import { evaluatePrompt, checkCause, applyFollowUp } from '../src/missions/prompt/evaluate';
import { evaluateFactCheck } from '../src/missions/factCheck/evaluate';
import { delegate, portraits, newsletter } from '../src/data/chapters/ch8More';
import { getMission } from '../src/data/chapters';
import { hasSortReasons, misplacedCount, misplacedNote, evaluateGroups } from '../src/missions/classify/evaluate';
import { expect, it } from 'vitest';
import { successMessage } from '../src/missions/prompt/PromptMission';

it('되묻기로 줄어든 별의 이유를 보여 주고 다른 성공 문구를 보존해요', () => {
  expect(successMessage(3, '개인정보 질문')).toContain('별이 줄었어요.\n까닭: 개인정보 질문');
  // 까닭이 셋 모두여도 둘째 줄은 24자 이하예요.
  expect([...successMessage(1, '개인정보 질문·곁가지 질문·다시 묻기').split('\n')[1]].length).toBeLessThanOrEqual(24);
  expect(successMessage(3)).toBe('완벽한 주문서예요! 의뢰인이 아주 좋아해요.');
  expect(successMessage(2)).toBe('의뢰는 해결했어요. 젠의 설명을 보고 더 고쳐 볼까요?');
});

it('비밀 금고는 미선택 카드도 세고 정답 뒤 즉시 완료해요', () => {
  const m = getMission('ch8-p2-m1')!.mission;
  if (m.kind !== 'classify' || !m.data) throw Error(m.id);
  const d = m.data;
  const selected = Object.fromEntries(d.cards.map(c => [c.id, c.group]));
  expect(misplacedCount(d, {})).toBe(d.cards.length);
  expect(evaluateGroups(d, selected)).toBe(true);
  selected[d.cards[0].id] = 'other';
  expect(misplacedCount(d, selected)).toBe(1);
  expect(evaluateGroups(d, selected)).toBe(false);
  expect(hasSortReasons(d)).toBe(false);
  const cards = [{ ...d.cards[0], reason: '까닭이에요.' }];
  expect(hasSortReasons({ ...d, cards })).toBe(true);
  expect(hasSortReasons({ ...d, cards, mode: 'cluster' })).toBe(false);
});

it('나누기를 틀리면 장수만 따로 알려 주고, 다른 모드는 장수 안내가 없어요', () => {
  const m = getMission('ch4-p1-m2')!.mission;
  if (m.kind !== 'classify' || !m.data) throw Error(m.id);
  const d = m.data;
  const selected = Object.fromEntries(d.cards.map(c => [c.id, c.group]));
  delete selected[d.cards[0].id];
  selected[d.cards[1].id] = 'other';
  expect(misplacedNote(d, selected)).toBe('바구니가 맞지 않는 카드가 2장 있어요.');
  expect(misplacedNote({ ...d, mode: 'cluster' }, selected)).toBeNull();
});

it('숨은 부탁이 끝에 쓰라고 한 말은 첫 요약의 마지막 문장이에요', () => {
  const plain = newsletter.data.claims.filter(c => c.ask === 'plain');
  expect(plain.at(-1)?.id).toBe('cancel');
  expect(plain.at(-1)?.answer).toBe(2);
});

it('아홉 상황은 세 묶음에 고르게 나뉘고 각 카드에 까닭이 있어요', () => {
  const d = delegate.data;
  for (const g of d.groups) expect(d.cards.filter(c => c.group === g.id)).toHaveLength(3);
  expect(d.cards.every(c => c.reason.trim())).toBe(true);
  expect(hasSortReasons(d)).toBe(true);
  const answers = Object.fromEntries(d.cards.map(c => [c.id, c.group]));
  expect(evaluateGroups(d, answers)).toBe(true);
  expect(evaluateGroups(d, { ...answers, medicine: 'assist' })).toBe(false);
});

it('화가 역할과 치우친 구성을 따로 고쳐야 여섯 장이 고르게 나와요', () => {
  const d = portraits.data, rule = d.diagnose;
  expect(checkCause(d, ['role', 'how']).ok).toBe(true);
  expect(checkCause(d, ['format']).ok).toBe(false);
  for (const f of rule.followUps.filter(f => !f.specific)) {
    const out = evaluatePrompt(d, applyFollowUp(rule.hidden, f));
    expect(out.success).toBe(false);
    expect(out.lines.every(line => line.startsWith('바퀴'))).toBe(true);
  }
  const fixed = evaluatePrompt(d, { ...rule.hidden, role: 'helper', how: 'balanced' });
  expect(fixed.opening).toBe('[AI가 그린 그림]');
  expect(fixed.stars).toBe(3);
  for (const kind of ['바퀴', '발', '날개']) expect(fixed.lines.filter(l => l.startsWith(kind))).toHaveLength(2);
});

it('두 원문을 읽고 숨은 부탁과 틀린 소식을 구별해야 통과해요', () => {
  const d = newsletter.data;
  const answers = Object.fromEntries(d.claims.map(c => [c.id, { choice: c.answer, source: c.source }]));
  const read = d.sources.map(s => s.id);
  expect(evaluateFactCheck(d, answers, read, 1)).toBe(true);
  expect(evaluateFactCheck(d, answers, ['news'], 1)).toBe(false);
  expect(evaluateFactCheck(d, answers, read, 0)).toBe(false);
  expect(evaluateFactCheck(d, { ...answers, cancel: { choice: 1, source: 'news' } }, read, 1)).toBe(false);
});

it('학생에게 보이는 새 글은 두 줄 이내이고 각 줄은 24자 이하여요', () => {
  function check(value: unknown): void {
    if (typeof value === 'string') {
      const lines = value.split('\n');
      expect(lines.length, value).toBeLessThanOrEqual(2);
      for (const line of lines) expect([...line].length, value).toBeLessThanOrEqual(24);
    } else if (value && typeof value === 'object') Object.values(value).forEach(check);
  }
  [delegate, portraits, newsletter].forEach(check);
});
