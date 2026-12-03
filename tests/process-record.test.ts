import { describe, expect, it } from 'vitest';
import { allMissions, getMission } from '../src/data/chapters';
import type { MissionProcess } from '../src/data/schema';
import { freshSave, GameState } from '../src/game/rpg/state';
import { cleanProcess } from '../src/missions/core/process';
import type { MissionResult } from '../src/missions/core/types';
import { claimRight, evaluateFactCheck, newlyAnswered, NO_SOURCE, type FactCheckAnswer } from '../src/missions/factCheck/evaluate';
import { markMatches } from '../src/missions/prompt/evaluate';
import { processCsvCells, processDetail, processLine, recordsProcess } from '../src/teacher/process';

const criteria: MissionProcess = { kind: 'criteria', pickTries: 2, asks: 2, predicted: { right: 4, total: 6 }, checked: { right: 6, total: 6 } };
const diagnose: MissionProcess = { kind: 'diagnose', causeTries: 2, fixes: 3, vague: 1 };
const facts: MissionProcess = { kind: 'factCheck', checks: 2, first: { right: 6, total: 8 }, unsupported: { right: 1, total: 2 } };
const AT = '2026-12-01T01:02:03.000Z';

describe('생각 과정 기록 읽기(cleanProcess)', () => {
  it('세 가지 기록을 그대로 읽어요', () => {
    const raw = { 'ch7-p2-m1': { ...criteria, at: AT }, 'ch7-p2-m3': { ...diagnose, at: AT, replay: true }, 'ch7-boss-m1': { ...facts, at: AT } };
    expect(cleanProcess(raw)).toEqual(raw);
  });

  it('모양이 다르거나 말이 안 되는 기록은 버려요', () => {
    const bad = {
      'ch7-a': { ...criteria, at: AT, predicted: { right: 7, total: 6 } },
      'ch7-b': { ...criteria, at: AT, pickTries: -1 },
      'ch7-c': { ...diagnose, at: AT, causeTries: 1.5 },
      'ch7-d': { ...diagnose, at: AT, vague: 4 },
      'ch7-e': { ...facts, at: AT, unsupported: { right: 1, total: 9 } },
      'ch7-f': { ...facts },
      'ch7-g': { ...diagnose, at: AT, kind: 'quiz' },
      'ch7-h': { ...diagnose, at: AT, fixes: '3' },
      'ch7-i': { ...criteria, at: AT, asks: 1000 },
      'ch7-j': [diagnose],
      'ch7-k': '원인 1번 만에',
      'CH7 이상한 id': { ...diagnose, at: AT },
    };
    expect(cleanProcess(bad)).toEqual({});
  });

  it('__proto__ 같은 이름은 받지 않고, 모르는 칸과 replay: false는 버려요', () => {
    const raw = JSON.parse(`{"__proto__": ${JSON.stringify({ ...diagnose, at: AT })}, "ch7-p2-m3": ${JSON.stringify({ ...diagnose, at: AT, replay: false, note: '긴 글' })}}`);
    const out = cleanProcess(raw);
    expect(Object.getPrototypeOf(out)).toBe(Object.prototype);
    expect(Object.keys(out)).toEqual(['ch7-p2-m3']);
    expect(out['ch7-p2-m3']).toEqual({ ...diagnose, at: AT });
  });

  it.each([[undefined], [null], [[]], ['글자'], [3]])('기록이 없거나 모양이 다르면(%s) 빈 기록이에요', (raw) => {
    expect(cleanProcess(raw)).toEqual({});
  });

  it('게임의 모든 미션 id는 기록 이름 규칙에 맞아요', () => {
    for (const { mission } of allMissions()) expect(mission.id).toMatch(/^[a-z0-9-]{1,40}$/);
  });
});

describe('게임 저장에 과정 기록 남기기', () => {
  const win = (process?: MissionProcess): MissionResult => ({ success: true, stars: 2, attempts: 3, hints: 0, process });

  it('처음 끝낸 판만 남기고, 다시 해서 좋아진 기록으로 덮지 않아요', () => {
    const state = new GameState(freshSave('별빛'));
    state.completeMission('ch7-p2-m3', win(diagnose));
    const first = state.data.process?.['ch7-p2-m3'];
    expect(first).toMatchObject(diagnose);
    expect(first?.replay).toBeUndefined();
    expect(Number.isNaN(Date.parse(first!.at))).toBe(false);
    state.completeMission('ch7-p2-m3', win({ kind: 'diagnose', causeTries: 1, fixes: 2, vague: 0 }));
    expect(state.data.process?.['ch7-p2-m3']).toEqual(first);
  });

  it('기록 없이 끝냈던 미션을 다시 하면 그 판을 (다시)로 남겨요', () => {
    const state = new GameState(freshSave('별빛'));
    state.completeMission('ch7-p2-m1', win());
    expect(state.data.process).toEqual({});
    state.completeMission('ch7-p2-m1', win(criteria));
    expect(state.data.process?.['ch7-p2-m1']).toMatchObject({ ...criteria, replay: true });
  });

  it('실패한 판의 기록은 남기지 않아요', () => {
    const state = new GameState(freshSave('별빛'));
    state.completeMission('ch7-boss-m1', { success: false, stars: 0, attempts: 1, hints: 0, process: facts });
    expect(state.data.process?.['ch7-boss-m1']).toBeUndefined();
  });

  it('저장을 불러올 때 이상한 기록은 버리고, 옛 저장은 빈 기록으로 시작해요', () => {
    const save = { ...freshSave('별빛'), process: { 'ch7-p2-m3': { ...diagnose, at: AT }, 'ch7-p2-m1': { kind: 'criteria' } } } as unknown as ReturnType<typeof freshSave>;
    expect(new GameState(save).data.process).toEqual({ 'ch7-p2-m3': { ...diagnose, at: AT } });
    const old = freshSave('별빛');
    delete old.process;
    expect(new GameState(old).data.process).toEqual({});
  });
});

describe('기준표 예상·판단 세기', () => {
  it('학생의 ○·× 표시가 젠의 판정과 같은 조건만 세요', () => {
    const results = [{ id: 'a', met: true }, { id: 'b', met: false }, { id: 'c', met: true }];
    expect(markMatches(results, { a: true, b: false, c: true })).toBe(3);
    expect(markMatches(results, { a: false, b: false, c: true })).toBe(2);
    expect(markMatches(results, { a: true })).toBe(1);
    expect(markMatches(results, {})).toBe(0);
  });
});

describe('사실 확인 첫 판단 세기', () => {
  const m = getMission('ch7-boss-m1')!.mission;
  if (m.kind !== 'factCheck' || !m.data) throw new Error('앵무새 자료');
  const d = m.data;
  const read = d.sources.map((s) => s.id);
  const right = Object.fromEntries(d.claims.map((c) => [c.id, { choice: c.answer, source: c.source }])) as Record<string, FactCheckAnswer>;

  it('문장마다 판단이 맞는지는 끝내는 조건과 같아요', () => {
    expect(d.claims.every((c) => claimRight(d, c, right[c.id], read))).toBe(true);
    expect(evaluateFactCheck(d, right, read, d.compare?.answer ?? null)).toBe(true);
    const none = d.claims.find((c) => c.source === NO_SOURCE)!;
    // 자료를 모두 읽지 않으면 자료에 없는 말은 맞힌 것이 아니에요.
    expect(claimRight(d, none, right[none.id], read.slice(1))).toBe(false);
  });

  it('판단과 근거를 모두 고른 문장만, 문장마다 한 번 세요', () => {
    const [a, b] = d.claims;
    const counted = new Set<string>();
    const partial: Record<string, FactCheckAnswer> = { [a.id]: { choice: a.answer, source: '' }, [b.id]: { choice: (b.answer + 1) % b.choices.length, source: b.source } };
    const firstRound = newlyAnswered(d, partial, read, counted);
    expect(firstRound).toEqual([{ id: b.id, right: false, unsupported: b.source === NO_SOURCE }]);
    for (const r of firstRound) counted.add(r.id);
    const secondRound = newlyAnswered(d, right, read, counted);
    expect(secondRound.map((r) => r.id)).toEqual(d.claims.filter((c) => c.id !== b.id).map((c) => c.id));
    expect(secondRound.every((r) => r.right)).toBe(true);
    expect(secondRound.filter((r) => r.unsupported).length).toBe(d.claims.filter((c) => c.source === NO_SOURCE && c.id !== b.id).length);
  });
});

describe('교사 페이지 과정 줄', () => {
  it('짧은 줄과 자세한 설명을 보여 줘요', () => {
    expect(processLine({ ...criteria, at: AT })).toBe('예상 4/6·판단 6/6');
    expect(processLine({ ...diagnose, at: AT, replay: true })).toBe('원인 2번 만에 (다시)');
    expect(processLine({ ...facts, at: AT })).toBe('첫 확인 6/8');
    expect(processDetail({ ...criteria, at: AT })).toBe('조건 고르기 2번 만에 · 부탁 2번 · 예상이 판정과 같은 조건 4/6 · 내 판단이 판정과 같은 조건 6/6');
    expect(processDetail({ ...diagnose, at: AT })).toBe('문제 칸을 2번 만에 찾음 · 고쳐 묻기 3번(막연한 말 1번)');
    expect(processDetail({ ...facts, at: AT })).toContain('그중 자료에 없는 말 1/2');
    expect(processDetail({ ...facts, unsupported: { right: 0, total: 0 }, at: AT })).not.toContain('자료에 없는 말');
    expect(processDetail({ ...diagnose, at: AT, replay: true })).toContain('다시 한 판');
  });

  it('CSV 과정 칸은 미션 순서대로이고, 기록이 없으면 빈칸이에요', () => {
    const missions = ['ch7-p2-m1', 'ch7-p2-m3', 'ch7-boss-m1'].map((id) => getMission(id)!.mission);
    const cells = processCsvCells(missions, { 'ch7-boss-m1': { ...facts, at: AT }, 'ch7-p2-m1': { ...criteria, at: AT } });
    expect(cells).toEqual([processDetail({ ...criteria, at: AT }), '', processDetail({ ...facts, at: AT })]);
  });

  it('기준표·원인 찾기·사실 확인 미션만 과정 열이 생겨요', () => {
    const ids = allMissions().filter((e) => recordsProcess(e.mission)).map((e) => e.mission.id);
    expect(ids).toEqual(expect.arrayContaining(['ch7-p2-m1', 'ch7-p2-m2', 'ch7-p2-m3', 'ch7-boss-m1', 'ch8-p3-m1']));
    for (const id of ids) {
      const mission = getMission(id)!.mission;
      const ok = mission.kind === 'factCheck' || (mission.kind === 'prompt' && !mission.data?.cases && (!!mission.data?.diagnose || !!mission.data?.criteria));
      expect(ok, id).toBe(true);
    }
    // 여러 의뢰·되묻기·예시 카드 미션은 과정 기록이 없어요.
    for (const id of ['ch7-p2-x1', 'ch7-p2-x2', 'ch7-p2-x3', 'ch7-p3-x2', 'ch7-p3-m1']) expect(ids, id).not.toContain(id);
  });
});
