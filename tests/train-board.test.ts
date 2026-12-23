import { describe, expect, it } from 'vitest';
import { allMissions } from '../src/data/chapters';
import type { TrainData } from '../src/data/schema';
import { ASSET_BY_KEY } from '../src/game/assets';
import { evaluateTraining, firstMislabelled, firstUnlabelled, nearestSamples, predictLabel, remainingTrials, trainSelection, type ComparisonResult } from '../src/missions/train/evaluate';
import { trainingHint } from '../src/missions/train/hints';
import { answerMap, boardSpot, firstToExplain, SCALE, testReason } from '../src/missions/train/view';

const missions = allMissions().flatMap(({ mission: m }) => m.kind === 'train' && m.data ? [{ id: m.id, data: m.data }] : []);

function training(id: string): TrainData {
  const found = missions.find(m => m.id === id);
  if (!found) throw Error(id);
  return found.data;
}
/** 학생이 가르칠 수 있는 묶음마다 바른 이름표(일부러 바꾼 이름표는 바꾼 대로)를 붙인 모습 */
function selections(d: TrainData): { id: string; choices: Record<string, string> }[] {
  const trials = d.comparison?.trials ?? [{ id: 'all', label: '', examples: d.examples.map(e => e.id) }];
  return trials.map(t => ({ id: t.id, choices: Object.fromEntries(d.examples.filter(e => t.examples.includes(e.id))
    .map(e => [e.id, ('wrongLabels' in t ? t.wrongLabels?.[e.id] : undefined) ?? e.label])) }));
}
function learned(d: TrainData, choices: Record<string, string>) {
  const model = trainSelection(d, choices);
  if (!model) throw Error('학습할 수 없어요');
  return { model, report: evaluateTraining(d, model, choices) };
}

describe('로비가 그렇게 답한 까닭', () => {
  it('학습 미션 다섯 개를 모두 살펴봐요', () => {
    expect(missions.map(m => m.id)).toEqual(['ch5-p3-m1', 'ch5-p3-x1', 'ch6-p2-m1', 'ch6-p2-x1', 'ch6-p3-m1']);
  });
  it.each(missions)('$id: 줄로 이은 예시들의 이름표를 세면 로비의 답이 나와요', ({ data: d }) => {
    for (const { choices } of selections(d)) {
      const { model, report } = learned(d, choices);
      d.tests.forEach((test, i) => {
        const why = testReason(d, model, test.features);
        expect(why.near).toHaveLength(Math.min(d.k, model.samples.length));
        expect(why.votes.reduce((n, v) => n + v.count, 0)).toBe(why.near.length);
        // 개수가 같을 때는 더 가까운 쪽(첫 번째로 가까운 예시의 이름표)이 답이에요.
        const winner = why.tie ? model.samples[why.near[0]].label : why.votes[0].label;
        expect(winner).toBe(report.rows[i].predicted);
      });
    }
  });
  it('가까운 순서대로 고르고, 거리가 같으면 늘 같은 차례예요', () => {
    const samples = [{ features: [9], label: 'b' }, { features: [3], label: 'b' }, { features: [1], label: 'a' }, { features: [4], label: 'a' }];
    expect(nearestSamples(samples, [2], 3).map(s => s.index)).toEqual([2, 1, 3]);
    expect(nearestSamples(samples, [2], 9)).toHaveLength(4);
    expect(predictLabel(samples, [2], 3)).toBe('a');
  });
  it('시험 뒤에는 틀린 새 예시부터, 모두 맞혔으면 첫 예시부터 보여 줘요', () => {
    const d = training('ch5-p3-m1'), [few, all] = selections(d);
    expect(firstToExplain(learned(d, few.choices).report)).toBe(d.tests[2].id);
    expect(firstToExplain(learned(d, all.choices).report)).toBe(d.tests[0].id);
    expect(firstToExplain({ accuracy: 0, rows: [], success: false })).toBeNull();
  });
});

describe('예시 그림판', () => {
  it('첫 특징은 위로, 둘째 특징은 오른쪽으로 갈수록 커요', () => {
    const low = boardSpot([1, 1]), high = boardSpot([SCALE, SCALE]);
    expect(low.left).toBeLessThan(high.left);
    expect(low.top).toBeGreaterThan(high.top);
    expect(boardSpot([5, 5])).toEqual({ left: 50, top: 50 });
    expect(boardSpot([9, 1])).toMatchObject({ left: low.left, top: high.top });
  });
  it('색칠한 칸은 그 자리의 새 예시에 하는 대답과 같아요', () => {
    const d = training('ch5-p3-m1');
    const [few, all] = selections(d).map(s => learned(d, s.choices).model);
    // 친구만 배우면 어디에 놓아도 친구라고 답해요. 두 종류를 배우면 칸이 나뉘어요.
    expect(new Set(answerMap(few).flat())).toEqual(new Set(['friend']));
    expect(new Set(answerMap(all).flat())).toEqual(new Set(['friend', 'playful']));
    for (const model of [few, all]) {
      const map = answerMap(model);
      expect(map).toHaveLength(SCALE);
      for (const { features } of [...d.examples, ...d.tests]) {
        expect(map[SCALE - features[0]][features[1] - 1]).toBe(predictLabel(model.samples, features, model.k));
      }
    }
  });
  it.each(missions)('$id: 값이 1~9라서 그림판과 막대에 모두 들어가요', ({ data: d }) => {
    for (const { features } of [...d.examples, ...d.tests]) {
      expect(features).toHaveLength(d.features.length);
      for (const value of features) expect(Number.isInteger(value) && value >= 1 && value <= SCALE, String(value)).toBe(true);
    }
    // 그림판에서는 예시와 새 예시가 한 자리에 겹치지 않아야 해요.
    if (d.features.length === 2) {
      const spots = [...d.examples, ...d.tests].map(s => s.features.join());
      expect(new Set(spots).size).toBe(spots.length);
    }
    // 막대 카드는 특징의 첫 낱말만 적어요.
    const names = d.features.map(name => name.split(' ')[0]);
    expect(new Set(names).size).toBe(names.length);
  });
});

describe('다음에 할 일', () => {
  it('이름표가 없는 예시와 틀린 예시를 차례대로 찾아요', () => {
    const d = training('ch5-p3-m1'), [{ choices }] = selections(d);
    expect(firstUnlabelled(d, choices)).toBe(-1);
    expect(firstMislabelled(d, choices)).toBe(-1);
    expect(firstUnlabelled(d, { ...choices, sample3: '' })).toBe(2);
    expect(firstMislabelled(d, { ...choices, sample2: 'playful', sample4: 'playful' })).toBe(1);
    // 이번에 가르치지 않는 예시는 묻지 않아요.
    expect(firstUnlabelled(d, { sample1: 'friend' })).toBe(-1);
  });
  it('시험하지 않은 묶음과 합격하지 못한 마지막 묶음이 남아요', () => {
    const d = training('ch5-p3-m1'), [few, all] = selections(d);
    const result = (id: string, choices: Record<string, string>): ComparisonResult => ({ id, ...learned(d, choices) });
    const left = (results: ComparisonResult[]) => remainingTrials(d, results).map(t => t.id);
    expect(left([])).toEqual(['friendOnly', 'both']);
    expect(left([result('friendOnly', few.choices)])).toEqual(['both']);
    const wrong = { ...all.choices, sample3: 'playful' };
    expect(left([result('friendOnly', few.choices), result('both', wrong)])).toEqual(['both']);
    expect(left([result('friendOnly', few.choices), result('both', all.choices)])).toEqual([]);
    expect(remainingTrials(training('ch6-p2-m1'), [])).toEqual([]);
  });
  it('시험하기 전의 안내는 이름표가 맞든 틀리든 같아요', () => {
    const d = training('ch5-p3-m1'), [{ choices }] = selections(d);
    const wrong = { ...choices, sample3: 'playful' };
    const start = { learned: false, report: null, trials: [], trialId: 'friendOnly', answer: null, attempts: 0 };
    for (const learnedNow of [false, true]) for (const requested of [false, true]) {
      const say = (now: Record<string, string>) => trainingHint(d, { ...start, choices: now, learned: learnedNow, requested });
      expect(say(wrong)).toBe(say(choices));
    }
  });
});

describe('학습 미션의 글과 그림', () => {
  it.each(missions)('$id: 알고 싶은 것이 한 줄 물음이에요', ({ data: d }) => {
    expect(d.goal).toMatch(/요\?$/);
    expect(d.goal).not.toContain('\n');
    expect([...d.goal!].length).toBeLessThanOrEqual(24);
  });
  it.each(missions)('$id: 그림은 목록에 있고, 이름표 없는 예시도 그림이 있어요', ({ data: d }) => {
    const pics = d.labels.flatMap(l => l.pic ? [l.pic] : []);
    // 그림은 모든 이름표에 있거나 하나도 없어요. 한쪽만 있으면 종류가 드러나요.
    expect([0, d.labels.length]).toContain(pics.length);
    expect(!!d.blank).toBe(pics.length > 0);
    expect(new Set(pics.map(p => `${p.key}:${p.frame ?? 0}`)).size).toBe(pics.length);
    for (const pic of [...pics, ...(d.blank ? [d.blank] : [])]) {
      const spec = ASSET_BY_KEY.get(pic.key);
      expect(spec, pic.key).toBeDefined();
      expect(pic.frame ?? 0).toBeLessThan(spec!.frames);
    }
  });
  it('이름표의 뜻은 학생이 이름표를 붙이는 미션에만 모두 적어요', () => {
    for (const { id, data: d } of missions) {
      expect(d.labels.every(l => l.note), id).toBe(!d.presetLabels);
      expect(d.labels.some(l => l.note), id).toBe(!d.presetLabels);
    }
  });
});
