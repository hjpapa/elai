import { describe, expect, it } from 'vitest';
import { getMission } from '../src/data/chapters';
import { MAPS } from '../src/data/maps';
import { ITEMS } from '../src/data/rpg/items';
import { xpForLevel } from '../src/data/rpg/levels';
import { MOBS } from '../src/data/rpg/mobs';
import { ROBI_PARTS } from '../src/data/rpg/robiParts';
import type { BattleCmd, Block, Cond } from '../src/data/schema';
import { Battle } from '../src/game/battle/sim';
import { freshSave } from '../src/game/rpg/state';
import { derivedStats, programSlots } from '../src/game/rpg/stats';
import { missedText, missingPart, partGateText, partGiver, WAVE_TEXT, waveFeedback, wavesRecorded } from '../src/missions/battle/guidance';

const cards = (...cs: BattleCmd[]): Block[] => cs.map((c) => ({ t: 'cmd', cmd: c }));
const repeat = (times: number, body: Block[]): Block[] => [{ t: 'repeat', times, body }];
const when = (cond: Cond, yes: Block[], no: Block[]): Block => ({ t: 'if', cond, yes, no });
const waveProgram = repeat(12, [when('waveHigh', cards('guard'), [when('waveMiddle', cards('wait'), cards('attack'))])]);
const values = MOBS.fogJelly.dataPattern!.values;

/** 데이터 렌즈를 받은 4장 플레이어와 안개 해파리 */
function jelly(level = 10): Battle {
  const save = freshSave('test');
  save.level = level;
  save.xp = xpForLevel(level);
  for (const id of ['rangerhat', 'brush', 'cloak', 'windboots']) {
    save.inventory.push({ id, qty: 1 });
    const slot = ITEMS[id].slot;
    if (slot) save.equipment[slot] = id;
  }
  save.robiParts = ['wheel', 'memoryChip', 'sensor', 'dataLens'];
  const stats = derivedStats(save);
  return new Battle({ stats, hp: stats.maxHp, slots: programSlots(save), mob: MOBS.fogJelly });
}

/** tests/student-text.test.ts와 같은 학생 글 규칙 */
function expectStudentText(text: string): void {
  const lines = text.split('\n');
  expect(lines.length, text).toBeLessThanOrEqual(2);
  for (const line of lines) expect([...line].length, line).toBeLessThanOrEqual(24);
  expect(text).not.toMatch(/습니다|[^요]다[.!?](\s|$)/);
  expect(text).not.toMatch(/죽이|죽었|죽는|처치|피를 흘|피가 나/);
}

describe('4장 물결 조건 안내', () => {
  it('기록 없이 물결 조건을 쓰면 그 차례에 이유를 남기고, 규칙은 그대로예요', () => {
    const b = jelly();
    const r = b.runRound(waveProgram);
    expect(r.outcome).toBe('lose');
    // 기록이 있었다면 참이었을 물결(3·2)만 적고, 어느 조건에도 맞지 않는 1은 적지 않아요.
    for (const t of r.ticks) expect(t.unknownWave, 'tick ' + t.tick).toBe(values[t.tick] === 1 ? undefined : values[t.tick]);
    expect(r.ticks.find(t => t.unknownWave === 3)?.taken).toBeGreaterThan(0);
    expect(b.observations).toEqual([]);
    expect(waveFeedback(r.ticks, new Set())).toEqual({ index: 1, text: WAVE_TEXT.unknown });
  });

  it('살펴보기 뒤에는 처음 본 물결만 적고, 기록한 물결부터 조건이 열려요', () => {
    const b = jelly();
    const r = b.runRound([...cards('scan'), ...repeat(11, [when('waveHigh', cards('guard'), cards('attack'))])]);
    expect(r.outcome).toBe('continue');
    expect(r.ticks.filter(t => t.unknownWave !== undefined).map(t => [t.tick, t.unknownWave])).toEqual([[1, 3]]);
    const later = r.ticks.filter(t => t.tick > 1 && values[t.tick] === 3);
    expect(later.length).toBeGreaterThan(0);
    expect(later.every(t => t.card === 'guard' && t.taken === 0)).toBe(true);
    const known = new Set(b.observations.map(row => row.value));
    expect(waveFeedback(r.ticks, known)).toEqual({ index: 1, text: WAVE_TEXT.firstSeen });
    expect(wavesRecorded(MOBS.fogJelly, known)).toBe(true);
    expect(wavesRecorded(MOBS.fogJelly, new Set([1, 3]))).toBe(false);
  });

  it('조건을 따로 물어본 표시는 다음 라운드로 새지 않아요', () => {
    const b = jelly();
    b.runRound(repeat(12, cards('guard')));
    b.observations.length = 0;
    expect(b.values(1)[0]).toBe(2);
    expect(b.test('waveMiddle')).toBe(false);
    const r = b.runRound(repeat(12, cards('guard')));
    expect(r.ticks.every(t => t.unknownWave === undefined)).toBe(true);
  });

  it('기록이 있는데 못 막으면 예고 대신 기록을 보라고 해요', () => {
    const b = jelly();
    b.runRound([...cards('scan'), ...repeat(11, cards('guard'))]);
    // 물결 2를 강타로 잘못 읽은 규칙: 3에서 강타를 맞아요.
    const r = b.runRound(repeat(12, [when('waveMiddle', cards('guard'), cards('attack'))]));
    const hit = r.ticks.find(t => t.taken > 0)!;
    expect(r.ticks.some(t => t.unknownWave !== undefined)).toBe(false);
    expect(waveFeedback(r.ticks, new Set(values))).toEqual({ index: hit.tick, text: '강타를 막지 못했어요!\n기록에서 강타가 온 물결을 찾아요.' });
    expect(missedText('공격')).toBe('공격을 막지 못했어요!\n기록에서 공격이 온 물결을 찾아요.');
  });

  it('안내 글은 학생 글 규칙을 지켜요', () => {
    for (const text of Object.values(WAVE_TEXT)) expectStudentText(text);
    for (const label of ['강타', '공격']) expectStudentText(missedText(label));
    for (const id of ['dataLens', 'learningChip', 'predictModule']) expectStudentText(partGateText(ROBI_PARTS[id]));
  });
});

describe('부품이 있어야 읽는 몹', () => {
  it('부품이 없으면 맵 전투를 열지 않고, 부품을 주는 사람을 알려 줘요', () => {
    const early = ['wheel', 'memoryChip', 'sensor'];
    expect(missingPart(MOBS.fogJelly, early)?.id).toBe('dataLens');
    expect(missingPart(MOBS.fogJelly, [...early, 'dataLens'])).toBeNull();
    expect(missingPart(MOBS.shapeSlime, [...early, 'dataLens'])?.id).toBe('learningChip');
    expect(missingPart(MOBS.shapeSlime, [...early, 'dataLens', 'learningChip'])).toBeNull();
    expect(missingPart(MOBS.cometFox, [...early, 'dataLens', 'learningChip'])?.id).toBe('predictModule');
    expect(missingPart(MOBS.cometFox, [...early, 'dataLens', 'learningChip', 'predictModule'])).toBeNull();
    // 예고를 보여 주는 보통 몹은 부품과 상관없이 겨뤄요.
    for (const mob of Object.values(MOBS)) {
      if (!mob.dataPattern && !mob.classifyPattern && !mob.forecastPattern) expect(missingPart(mob, []), mob.id).toBeNull();
    }
    expect(partGiver('dataLens')).toBe('항구지기 모아');
    expect(partGateText(ROBI_PARTS.dataLens)).toBe('데이터 렌즈가 있어야 정화할 수 있어요.\n항구지기 모아의 미션을 먼저 해요.');
    for (const id of ['learningChip', 'predictModule']) expect(partGiver(id), id).toBeTruthy();
  });

  it('등대 통로의 해파리는 렌즈를 주는 미션 뒤에만 만나요', () => {
    const door = MAPS.harbor.objects.find(o => o.id === 'to-lighthouse');
    const mission = door?.type === 'portal' ? door.open?.mission : undefined;
    expect(mission).toBeDefined();
    expect(getMission(mission!)?.mission.reward?.robiPart).toBe('dataLens');
    expect(MAPS.lighthouse.objects.some(o => o.type === 'mob' && o.mob === 'fogJelly')).toBe(true);
  });
});
