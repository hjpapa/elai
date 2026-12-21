import { describe, expect, it } from 'vitest';
import { getMission } from '../src/data/chapters';
import { clarifyPicture } from '../src/data/chapters/ch7More';
import type { FactCheckData } from '../src/data/schema';
import { factCheckHint } from '../src/missions/factCheck/hints';
import { evaluatePrompt } from '../src/missions/prompt/evaluate';
import { clarifyHint, markHint, promptRetryHint } from '../src/missions/prompt/hints';

function order() {
  const m = getMission('ch7-p2-m1')?.mission;
  if (m?.kind !== 'prompt' || !m.data) throw new Error('글 주문서');
  return m.data;
}

function facts(id: string): FactCheckData {
  const m = getMission(id)?.mission;
  if (m?.kind !== 'factCheck' || !m.data) throw new Error(id);
  return m.data;
}

const complete = (d: FactCheckData) => Object.fromEntries(d.claims.map(c => [c.id, { choice: c.answer, source: c.source }]));

describe('주문서에서 막힌 단계 안내', () => {
  it('×도 표시로 세고 예상과 확인이 각각 어느 줄에서 비었는지 짚어요', () => {
    const cards = order().criteria!.cards.filter(c => c.wanted);
    const marks = { reason: false, list: true };
    expect(markHint(cards, marks, 'predict')).toContain('예상 2번째');
    expect(markHint(cards, marks, 'check')).toContain('젠의 답');
    expect(markHint(cards, { ...marks, plain: false, safe: false }, 'check')).toBe('');
  });

  it('빈칸보다 개인정보를 먼저 짚고 칩의 내용이나 정답을 보여 주지 않아요', () => {
    const d = order();
    const hint = promptRetryHint(d, evaluatePrompt(d, { how: 'private' }));
    expect(hint).toContain('‘어떻게’');
    expect(hint).toContain('개인정보');
    for (const slot of d.slots) for (const option of slot.options) expect(hint).not.toContain(option.text);
    expect(promptRetryHint(d, evaluatePrompt(d, {}))).toContain('‘누구처럼’ 칸이 비었어요');
  });

  it('질문이 남았을 때와 기회를 다 쓴 뒤를 구별해요', () => {
    const d = clarifyPicture.data!;
    expect(clarifyHint(d, ['who', 'where', 'time'])).toContain('1개');
    expect(clarifyHint(d, ['who', 'where', 'time', 'fruit', 'copies'])).toContain('질문 다시 하기');
    expect(clarifyHint(d, ['who', 'where', 'time', 'edge'])).toBe('');
  });
});

describe('자료 확인에서 막힌 단계 안내', () => {
  it('고른 근거가 비어 있거나 아직 안 읽은 자료면 해당 문장을 짚어요', () => {
    const d = facts('ch8-p3-m1');
    const answers = complete(d);
    const read = [d.sources[0].id];
    expect(factCheckHint(d, answers, read, null, true)).toContain('문장 2에서 고른 자료');
    answers[d.claims[1].id].source = '';
    expect(factCheckHint(d, answers, read, null, true)).toContain('문장 2의 근거');
  });

  it('자료를 모두 읽어야 없는 말을 고를 수 있고, 비교 문제만 남으면 그곳으로 안내해요', () => {
    const d = facts('ch7-boss-m1');
    const read = d.sources.map(s => s.id);
    const answers = complete(d);
    expect(factCheckHint(d, answers, read.slice(1), null, false)).toContain('안 읽은 자료가 1개');
    expect(factCheckHint(d, answers, read, null, true)).toContain('비교 질문');
    expect(factCheckHint(d, answers, read, d.compare!.answer + 1, true)).toContain('마지막 비교');
  });

  it('제출 뒤에만 실제 화면 순서로 다시 볼 문장을 짚고 정답 자료는 숨겨요', () => {
    let d = facts('ch8-p3-x2');
    const read = d.sources.map(s => s.id);
    const answers = complete(d);
    d = { ...d, claims: [...d.claims.slice(4), ...d.claims.slice(0, 4)] };
    answers.paper.choice = 0;
    expect(factCheckHint(d, answers, read, d.compare!.answer, false)).toBe(d.hint);
    const hint = factCheckHint(d, answers, read, d.compare!.answer, true);
    expect(hint).toContain('문장 3');
    for (const s of d.sources) expect(hint).not.toContain(s.title);
  });
});
