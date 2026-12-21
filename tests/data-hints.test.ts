import { describe, expect, it } from 'vitest';
import { allMissions } from '../src/data/chapters';
import type { ClassifyData, TrainData } from '../src/data/schema';
import { classifyHint } from '../src/missions/classify/hints';
import { sequenceHint } from '../src/missions/sequence/hints';
import { nextWordHint } from '../src/missions/nextWord/hints';
import { nextWordViews } from '../src/missions/nextWord/evaluate';
import { trainingHint } from '../src/missions/train/hints';
import { evaluateTraining, trainSelection } from '../src/missions/train/evaluate';

function training(id: string): TrainData {
  const item = allMissions().find(m => m.mission.id === id)?.mission;
  if (item?.kind !== 'train' || !item.data) throw Error(id);
  return item.data;
}
function classification(id: string): ClassifyData {
  const item = allMissions().find(m => m.mission.id === id)?.mission;
  if (item?.kind !== 'classify' || !item.data) throw Error(id);
  return item.data;
}

const start = { learned: false, report: null, trials: [], answer: null, attempts: 0 };
describe('7장 문장 이어 가기', () => {
  it('세 번째 시도에도 마친 탭 대신 아직 남은 탭과 질문을 안내해요', () => {
    const item = allMissions().find(m => m.mission.id === 'ch7-p1-m1')?.mission;
    if (item?.kind !== 'nextWord' || !item.data) throw Error('ch7-p1-m1');
    const d = item.data, [one, two] = nextWordViews(d);
    const sentence = [d.start, '동굴에서', '수정을', '찾아요.'];
    const stories = { [one.id]: sentence, [two.id]: sentence.slice(0, 2) };
    const state = { active: 0, stories, attempts: 3, answer: null, sampleAnswer: null };
    expect(nextWordHint(d, state)).toContain(two.label);
    expect(nextWordHint(d, { ...state, active: 1 })).toContain('낱말 2개');
    stories[two.id] = sentence;
    expect(nextWordHint(d, state)).toContain('문장 다시 잇기');
    const answered = { ...state, answer: d.question.answer };
    expect(nextWordHint(d, answered)).toContain('젠의 답');
    expect(nextWordHint(d, { ...answered, sampleAnswer: 1 }, true)).toContain('비율');
  });
  it('확인하기 전에는 무엇을 골라도 같은 말만 해서 힌트로 정답을 시험해 볼 수 없어요', () => {
    const item = allMissions().find(m => m.mission.id === 'ch7-p1-m1')?.mission;
    if (item?.kind !== 'nextWord' || !item.data) throw Error('ch7-p1-m1');
    const d = item.data;
    const stories = Object.fromEntries(nextWordViews(d).map(v => [v.id, [d.start, '동굴에서', '수정을', '찾아요.']]));
    const said = new Set(d.question.choices.flatMap((_, answer) => d.samples!.question.choices.map((__, sampleAnswer) =>
      nextWordHint(d, { active: 0, stories, attempts: 1, answer, sampleAnswer }))));
    expect([...said]).toEqual([d.hint]);
  });
});

describe('학습 미션의 다음 한 걸음', () => {
  it('선택된 예시에서만 빈 이름표를 찾아요', () => {
    const d = training('ch5-p3-m1');
    const trial = d.comparison!.trials[0];
    const choices = Object.fromEntries(trial.examples.map(id => [id, 'friend']));
    const state = { ...start, trialId: trial.id, choices };
    expect(trainingHint(d, state)).toContain('학습하기');
    expect(trainingHint(d, { ...state, learned: true })).toContain('새 예시로 시험');
    choices[trial.examples[2]] = '';
    expect(trainingHint(d, state)).toContain('예시 3의 이름표');
  });
  it('날씨 기록의 최소 수와 남은 수를 구분해요', () => {
    const d = training('ch6-p2-m1');
    const choices = Object.fromEntries(d.examples.slice(0, 4).map(e => [e.id, e.label]));
    expect(trainingHint(d, { ...start, choices })).toContain('2개 더');
  });
  it.each(['ch5-p3-m1', 'ch6-p3-m1'])('%s의 모든 시험이 끝나야 비교와 저장으로 안내해요', id => {
    const d = training(id), rule = d.comparison!;
    const trials = rule.trials.map(t => {
      const choices = Object.fromEntries(d.examples.filter(e => t.examples.includes(e.id)).map(e => [e.id, e.label]));
      const model = trainSelection(d, choices)!;
      return { id: t.id, model, report: evaluateTraining(d, model, choices) };
    });
    const state = { ...start, choices: {}, trialId: trials[0].id, trials };
    expect(trainingHint(d, { ...state, trials: trials.slice(0, 1) })).toMatch(new RegExp(`^‘${rule.trials[1].label}’(을|를) 눌러요`));
    expect(trainingHint(d, state)).toContain('답을 골라요');
    expect(trainingHint(d, { ...state, answer: (rule.answer + 1) % rule.choices.length })).not.toContain('저장');
    expect(trainingHint(d, { ...state, answer: rule.answer })).toContain('학습 결과 저장');
  });
});

describe('지금 고른 자료에 맞는 안내', () => {
  it('순서 카드에서 확인한 칸만 짚고 첫 빈칸부터 안내해요', () => {
    const open = [false, false, false];
    expect(sequenceHint([0, null, 2], open)).toBe(sequenceHint([1, null, 0], open));
    const fixed = sequenceHint([0, null, 2], [true, false, true]);
    expect(fixed).toContain('1·3번은 맞았어요');
    expect(fixed).toContain('2번 칸');
    expect(sequenceHint([1, 0, 2], open)).toBe('');
  });
  it('질문 나무에서 아직 섞인 동물과 물건에 맞춰 질문을 바꿔요', () => {
    const animals = classification('ch3-p3-m1');
    const next = classifyHint(animals, {}, {}, [], 0, 3, ['wings']);
    expect(next).toContain('참새·벌');
    expect(next).toContain('깃털');
    expect(classifyHint(animals, {}, {}, [], 0, 3, ['wings', 'feathers'])).toContain('‘새끼에게 젖을 먹이나요?’를 골라 봐요.');
    expect(classifyHint(animals, {}, {}, [], 0, 3, ['wings', 'feathers', 'milk'])).toContain('나눈 결과 확인');
    const things = classification('ch3-p3-x1');
    expect(classifyHint(things, {}, {}, [], 0, 3, ['scale', 'blades'])).toContain('풀로 붙이나요?');
  });
  it('성의 초상화는 실제보다 많거나 적은 기록을 고친 뒤 맞는 버튼으로 안내해요', () => {
    const portrait = classification('ch8-p1-m1');
    expect(classifyHint(portrait, {}, portrait.initialCounts!, [], 0, 1)).toContain('많으니 −');
    const next = classifyHint(portrait, {}, { wheel: 4, leg: 4, wing: 3 }, [], 0, 2);
    expect(next).toContain('날개 로봇');
    expect(next).toContain('적으니 +');
    expect(classifyHint(portrait, {}, { wheel: 4, leg: 4, wing: 4 }, [], 0, 3)).toContain('고친 자료 확인');
  });
  it('나누기에서는 빈 장수만 짚고 어느 카드의 정답인지 드러내지 않아요', () => {
    const d = classification('ch8-p2-m1');
    const groups = Object.fromEntries(d.cards.slice(1).map(c => [c.id, c.group]));
    const hint = classifyHint(d, groups, {}, [], 0, 3);
    expect(hint).toContain('1장');
    expect(hint).not.toContain(d.cards[0].label);
  });
  it('맞춘 첫 문은 건너뛰고 켰다가 꺼야 하는 등불도 짚어요', () => {
    const d = classification('ch4-p3-m1');
    const groups = { gate3: '3', gate5: '9' };
    expect(classifyHint(d, groups, {}, [], 0, 1)).toContain('둘째 문');
    expect(classifyHint(d, groups, {}, [], 0, 3)).toContain('8의 자리를 꺼');
  });
  it('맞춘 픽셀 줄과 표의 종류를 다시 안내하지 않아요', () => {
    const pixels = classification('ch5-p1-m1');
    expect(classifyHint(pixels, { robi: '0110' + '0'.repeat(12) }, {}, [], 0, 3)).toContain('2번째 줄');
    const table = classification('ch4-p2-m1');
    const counts = { [table.groups[0].id]: 3 };
    expect(classifyHint(table, {}, counts, [], 0, 3)).toContain(table.groups[1].label);
  });
  it('목표를 밝히기, 돌아가는 길, 길이가 같은 두 갈래를 구분해요', () => {
    const d = classification('ch6-p1-m1');
    const start = { x: 1, y: 1 }, down = { x: 1, y: 2 };
    expect(classifyHint(d, {}, {}, [start], 0, 3)).toContain('퍼뜨리기');
    expect(classifyHint(d, {}, {}, [start, down], 8, 1)).toContain('다시 고르기');
    // 줄·칸 번호는 화면에 없어서 방향으로 말해요.
    expect(classifyHint(d, {}, {}, [start], 8, 3)).toMatch(/출발에서 (오른쪽|왼쪽|위쪽|아래쪽) 칸부터/);
    const equal = { ...d, cards: [{ ...d.cards[0], features: ['####', '#S.#', '#.G#', '####'] }] };
    expect(classifyHint(equal, {}, {}, [start, down], 2, 3)).toContain('‘목표’ 칸');
  });
});
