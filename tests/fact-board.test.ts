import { describe, expect, it } from 'vitest';
import { allMissions, getMission } from '../src/data/chapters';
import type { FactCheckData } from '../src/data/schema';
import { ABSENT, allowsNone, answered, claimRight, evaluateFactCheck, factCheckProblems, NO_SOURCE, orderedClaims, wrongPart, type FactCheckAnswer } from '../src/missions/factCheck/evaluate';
import { factCheckHint } from '../src/missions/factCheck/hints';
import { countMarks, currentStep, judgeChoices, markOf, toneOf, withSource, type Answers, type FactState } from '../src/missions/factCheck/view';

const missions = allMissions().flatMap(({ mission }) => mission.kind === 'factCheck' && mission.data ? [{ id: mission.id, data: mission.data }] : []);
function facts(id: string): FactCheckData {
  const mission = getMission(id)?.mission;
  if (mission?.kind !== 'factCheck' || !mission.data) throw new Error(id);
  return mission.data;
}
const parrot = facts('ch7-boss-m1'), mirror = facts('ch8-p3-m1');
const readAll = (d: FactCheckData) => d.sources.map(s => s.id);
const complete = (d: FactCheckData): Answers => Object.fromEntries(d.claims.map(c => [c.id, { choice: c.answer, source: c.source }]));
const state = (answers: Answers, more: Partial<FactState> = {}): FactState => ({ answers, started: true, picked: null, finding: false, comparing: false, ...more });
/** 문장 하나에서 고를 수 있는 모든 답 */
const everyAnswer = (d: FactCheckData, claim: FactCheckData['claims'][number]): FactCheckAnswer[] => [
  ...d.sources.flatMap(s => judgeChoices(claim).map(({ index }) => ({ choice: index, source: s.id }))),
  ...(allowsNone(d) ? [withSource(claim, undefined, NO_SOURCE)] : []),
];

describe('문장 하나씩 확인하는 차례', () => {
  it('자료 읽기, 근거 찾기, 비교하기를 거쳐 모두 고르면 확인하기가 나와요', () => {
    expect(currentStep(parrot, state({}, { started: false }))).toEqual({ kind: 'read' });
    const answers: Answers = {}, seen: string[] = [];
    for (const [i, claim] of orderedClaims(parrot).entries()) {
      expect(currentStep(parrot, state(answers))).toMatchObject({ kind: 'find', number: i + 1, claim: { id: claim.id } });
      answers[claim.id] = withSource(claim, answers[claim.id], claim.source);
      if (claim.source !== NO_SOURCE) {
        expect(currentStep(parrot, state(answers))).toMatchObject({ kind: 'judge', number: i + 1 });
        answers[claim.id] = { ...answers[claim.id], choice: claim.answer };
      }
      seen.push(claim.id);
    }
    expect(seen).toHaveLength(parrot.claims.length);
    expect(currentStep(parrot, state(answers))).toEqual({ kind: 'review' });
    expect(currentStep(parrot, state(answers, { comparing: true }))).toEqual({ kind: 'compare' });
  });

  it('이미 고른 문장을 누르면 그 문장으로 돌아가고, 자료를 다시 고를 수 있어요', () => {
    const answers = complete(parrot), [table, paint] = parrot.claims;
    expect(currentStep(parrot, state(answers, { picked: table.id }))).toMatchObject({ kind: 'judge', number: 1 });
    expect(currentStep(parrot, state(answers, { picked: table.id, finding: true }))).toMatchObject({ kind: 'find', number: 1 });
    expect(currentStep(parrot, state(answers, { picked: paint.id }))).toMatchObject({ kind: 'find', number: 2 });
  });

  it('자료를 바꾸면 판단을 지우고, 어느 자료에도 없다고 하면 판단까지 함께 정해져요', () => {
    const [table] = parrot.claims, picked = { choice: 0, source: 'map' };
    expect(withSource(table, picked, 'map')).toEqual(picked);
    expect(withSource(table, picked, 'note')).toEqual({ choice: -1, source: 'note' });
    const none = withSource(table, picked, NO_SOURCE);
    expect(none.source).toBe(NO_SOURCE);
    expect(table.choices[none.choice]).toBe(ABSENT);
    expect(withSource(table, none, 'map')).toEqual({ choice: -1, source: 'map' });
    expect(answered({ choice: -1, source: 'map' })).toBe(false);
    expect(answered({ choice: 0, source: '' })).toBe(false);
  });

  it('자료와 비교할 때는 없는 말 보기를 빼고, 단추 번호는 원래 보기와 같아요', () => {
    for (const { id, data } of missions) for (const claim of data.claims) {
      const choices = judgeChoices(claim);
      expect(choices.length, `${id} ${claim.id}`).toBeGreaterThanOrEqual(2);
      for (const { index, text } of choices) {
        expect(text).not.toBe(ABSENT);
        expect(claim.choices[index]).toBe(text);
      }
    }
  });

  it('화면에 나오는 단추만 눌러서 모든 사실 확인 미션을 풀 수 있어요', () => {
    expect(missions).toHaveLength(4);
    for (const { id, data } of missions) {
      const answers: Answers = {};
      for (const claim of orderedClaims(data)) {
        const right = everyAnswer(data, claim).filter(answer => claimRight(data, claim, answer, readAll(data)));
        expect(right, `${id} ${claim.id}`).toHaveLength(1);
        answers[claim.id] = right[0];
      }
      expect(evaluateFactCheck(data, answers, readAll(data), data.compare?.answer ?? null), id).toBe(true);
    }
  });
});

describe('확인하기 전에는 맞고 틀림을 알려 주지 않아요', () => {
  it('목록의 표시는 학생이 고른 것만 나타내고 정답이 달라도 같아요', () => {
    for (const { data } of missions) for (const claim of data.claims) for (const answer of everyAnswer(data, claim)) {
      const mark = markOf(data, claim, answer);
      expect(mark).not.toBeNull();
      for (const other of claim.choices.keys()) expect(markOf(data, { ...claim, answer: other, source: 'other' }, answer)).toEqual(mark);
    }
    expect(markOf(parrot, parrot.claims[0], undefined)).toBeNull();
    expect(markOf(parrot, parrot.claims[0], { choice: -1, source: 'map' })).toBeNull();
  });

  it('판단마다 색과 모양의 종류가 다르고 글도 달라요', () => {
    for (const { data } of missions) for (const claim of data.claims) {
      const tones = claim.choices.map((_, i) => toneOf(claim, i));
      expect(new Set(tones).size).toBe(tones.length);
      const texts = everyAnswer(data, claim).map(answer => markOf(data, claim, answer)?.text);
      expect(new Set(texts).size).toBe(claim.choices.length);
    }
  });

  it('확인 전 힌트는 고른 판단과 상관없이 같고, 정답 자료나 보기를 말하지 않아요', () => {
    for (const { id, data } of missions) {
      const read = readAll(data), right = complete(data);
      for (const claim of data.claims) for (const answer of everyAnswer(data, claim)) {
        const answers = { ...right, [claim.id]: answer };
        for (const more of [{}, { picked: claim.id }, { picked: claim.id, finding: true }]) {
          const step = currentStep(data, state(answers, more));
          const hint = factCheckHint(data, { step, answers, read, submitted: false });
          const same = step.kind === 'review' ? data.hint : factCheckHint(data, { step, answers: {}, read, submitted: false });
          expect(hint, `${id} ${claim.id}`).toBe(same);
          for (const s of data.sources) expect(hint).not.toContain(s.title);
          for (const text of claim.choices) expect(hint).not.toContain(text);
        }
      }
    }
  });
});

describe('확인한 뒤에는 처음 틀린 문장 하나만 짚어요', () => {
  it('근거가 틀리면 자료를, 판단만 틀리면 비교를 다시 하게 해요', () => {
    const read = readAll(parrot), answers = complete(parrot);
    const hint = () => factCheckHint(parrot, { step: currentStep(parrot, state(answers)), answers, read, submitted: true });
    const [, paint, brushes] = parrot.claims;
    // '붓은 여섯 자루': 자료는 맞게 찾고 판단만 틀렸어요.
    answers[brushes.id] = { choice: 0, source: brushes.source };
    expect(wrongPart(parrot, brushes, answers[brushes.id], read)).toBe('choice');
    expect(hint()).toContain('문장 3의 말을 다시 비교해');
    // '물감은 다섯 통': 없는 말인데 다른 말이라고 했어요.
    answers[paint.id] = { choice: 1, source: 'ledger' };
    expect(wrongPart(parrot, paint, answers[paint.id], read)).toBe('source');
    expect(hint()).toContain('문장 2의 자료를 다시 골라요');
    expect(hint()).toContain('물감');
    expect(hint()).not.toContain('문장 3');
    expect(wrongPart(parrot, parrot.claims[0], answers[parrot.claims[0].id], read)).toBeNull();
  });

  it('어떤 답을 내도 힌트는 두 줄이고 한 줄에 24자를 넘지 않아요', () => {
    for (const { data } of missions) {
      const right = complete(data);
      const check = (hint: string) => {
        expect(hint.split('\n').length, hint).toBeLessThanOrEqual(2);
        for (const line of hint.split('\n')) expect([...line].length, hint).toBeLessThanOrEqual(24);
      };
      for (let n = 0; n <= data.sources.length; n++) for (const started of [false, true]) for (const comparing of [false, !!data.compare]) for (const submitted of [false, true]) {
        const read = readAll(data).slice(0, n);
        check(factCheckHint(data, { step: currentStep(data, state(right, { started, comparing })), answers: right, read, submitted }));
        for (const claim of data.claims) for (const answer of everyAnswer(data, claim)) for (const finding of [false, true]) {
          const answers = { ...right, [claim.id]: answer };
          check(factCheckHint(data, { step: currentStep(data, state(answers, { started, comparing, finding, picked: claim.id })), answers, read, submitted }));
        }
      }
    }
  });
});

describe('두 답 비교', () => {
  it('답마다 표시를 세어, 자료를 준 답에는 다른 말과 없는 말이 없다는 것을 보여 줘요', () => {
    const answers = complete(parrot), counts = (ask: string) => countMarks(parrot, ask, answers).map(({ mark, count }) => [mark.tone, count]);
    expect(counts('plain')).toEqual([['same', 2], ['diff', 1], ['none', 2]]);
    expect(counts('grounded')).toEqual([['same', 3]]);
    expect(countMarks(parrot, 'plain', {})).toEqual([]);
  });

  it('문장 번호는 답마다 묶은 차례예요', () => {
    const mixed = { ...parrot, claims: [...parrot.claims].reverse() };
    expect(orderedClaims(mixed).map(c => c.ask)).toEqual([...Array(5).fill('plain'), ...Array(3).fill('grounded')]);
    expect(orderedClaims(mirror)).toEqual(mirror.claims);
  });
});

describe('사실 확인 자료 점검', () => {
  it('네 미션 모두 알고 싶은 것과 찾아볼 낱말이 있어요', () => {
    for (const { id, data } of missions) {
      expect(factCheckProblems(data), id).toEqual([]);
      expect(data.goal, id).toBeTruthy();
      for (const claim of data.claims) expect(claim.look, `${id} ${claim.id}`).toBeTruthy();
      expect(!!data.tags, id).toBe(!!data.asks);
    }
  });

  it('없는 말의 근거와 판단이 어긋나거나, 찾아볼 낱말·짧은 이름이 맞지 않으면 알려 줘요', () => {
    const patch = (id: string, change: Partial<FactCheckData['claims'][number]>) => ({ ...parrot, claims: parrot.claims.map(c => c.id === id ? { ...c, ...change } : c) });
    expect(factCheckProblems(patch('paint', { answer: 1 }))).toContain('paint: 자료에 없는 말은 근거와 판단이 함께 없는 말이어야 해요.');
    expect(factCheckProblems(patch('table', { answer: 2 }))).toContain('table: 자료에 없는 말은 근거와 판단이 함께 없는 말이어야 해요.');
    expect(factCheckProblems(patch('table', { choices: ['자료와 같아요', '자료와 달라요', '몰라요'] }))).toContain(`table: 보기에 '${ABSENT}'가 있어야 해요.`);
    expect(factCheckProblems(patch('table', { look: '지붕' }))).toContain('table: 찾아볼 낱말이 문장에 없어요.');
    expect(factCheckProblems(patch('table', { look: '도구는', source: 'note' }))).toContain('table: 찾아볼 낱말이 근거 자료와 맞지 않아요.');
    expect(factCheckProblems(patch('handle', { look: '붓' }))).toContain('handle: 찾아볼 낱말이 근거 자료와 맞지 않아요.');
    expect(factCheckProblems({ ...parrot, tags: ['같아요', '달라요'] })).toContain('판단의 짧은 이름 수가 보기 수와 달라요.');
    const keep = { ...mirror, claims: mirror.claims.map((c, i) => i ? c : { ...c, choices: ['그냥 써요', c.choices[1]] }) };
    expect(factCheckProblems(keep)).toContain('첫 보기는 모든 문장에서 같은 글(그대로 두기)이어야 해요.');
  });
});
