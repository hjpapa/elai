import { describe, expect, it } from 'vitest';
import { getMission } from '../src/data/chapters';
import { MAPS } from '../src/data/maps';
import { ITEMS } from '../src/data/rpg/items';
import { xpForLevel } from '../src/data/rpg/levels';
import { MOBS } from '../src/data/rpg/mobs';
import { ROBI_PARTS } from '../src/data/rpg/robiParts';
import type { BattleCmd, Block, Cond } from '../src/data/schema';
import { Battle, perfectRound } from '../src/game/battle/sim';
import { freshSave } from '../src/game/rpg/state';
import { derivedStats, programSlots } from '../src/game/rpg/stats';
import { buildDemoSave } from '../src/game/rpg/demo';
import {
  battleConditions, battleGate, battleHint, BATTLE_TEXT, conditionEditTip, defendedAndAdvanced,
  missedText, missingPart, partGateText, partGiver, roundFeedback, steady, WAVE_TEXT, waveFeedback, wavesRecorded,
} from '../src/missions/battle/guidance';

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

describe('장별 전투 조건', () => {
  const parts = Object.keys(ROBI_PARTS);
  it('0~2장에는 센서를 얻은 뒤에도 각 몹이 실제로 하는 행동만 나와요', () => {
    for (const id of ['dummy', 'vineSlime', 'bugWorm', 'forestGuardian', 'echoBat', 'batKing']) {
      expect(battleConditions(MOBS[id], ['wheel', 'memoryChip'])).toEqual([]);
    }
    for (const id of ['dummy', 'vineSlime', 'bugWorm']) {
      expect(battleConditions(MOBS[id], parts)).toEqual(['enemySmash', 'enemyAttack', 'enemyIdle', 'enemyCharge']);
    }
    expect(battleConditions(MOBS.echoBat, parts)).toEqual(['enemySmash', 'enemyCharge']);
    expect(battleConditions(MOBS.forestGuardian, parts)).toEqual(['enemySmash', 'enemyAttack', 'enemyGuard', 'enemyIdle', 'enemyCharge']);
  });

  it('3장 센서와 4장 데이터 렌즈로 각각 강타·막기·멍하니만 골라요', () => {
    const options = ['enemySmash', 'enemyGuard', 'enemyIdle'];
    for (const mob of [MOBS.mirageLizard, MOBS.lizardChief]) {
      expect(battleConditions(mob, ['wheel', 'memoryChip'])).toEqual([]);
      expect(battleConditions(mob, ['sensor'])).toEqual(options);
      expect(battleConditions(mob, parts)).toEqual(options);
    }
    for (const mob of [MOBS.fogJelly, MOBS.ledgerOcto]) {
      expect(battleConditions(mob, ['sensor'])).toEqual([]);
      expect(battleConditions(mob, ['sensor', 'dataLens'])).toEqual(options);
      expect(battleConditions(mob, Object.keys(ROBI_PARTS))).toEqual(options);
    }
  });

  it('5·6장은 모델과 예측만, 앵무새와 그림자·골렘은 일반 행동만 선택할 수 있어요', () => {
    for (const id of ['shapeSlime', 'shiftKing']) {
      expect(battleConditions(MOBS[id], ['sensor', 'dataLens'])).toEqual([]);
      expect(battleConditions(MOBS[id], parts)).toEqual(['modelPlayful']);
    }
    for (const id of ['cometFox', 'starFox']) {
      expect(battleConditions(MOBS[id], ['sensor', 'learningChip'])).toEqual([]);
      expect(battleConditions(MOBS[id], parts)).toEqual(['forecastRisk']);
    }
    for (const id of ['batKing', 'babbleParrot', 'fakeShadow', 'biasGolem']) {
      expect(battleConditions(MOBS[id], parts)).toEqual(['enemySmash', 'enemyGuard', 'enemyIdle', 'enemyCharge']);
    }
  });

  it('각 장에서 첫 조건으로 작성한 프로그램이 실제 전투에서 무피해로 정화해요', () => {
    const save = buildDemoSave(8);
    for (const id of ['mirageLizard', 'lizardChief', 'shapeSlime', 'shiftKing', 'cometFox', 'starFox', 'babbleParrot', 'fakeShadow', 'biasGolem']) {
      const mob = MOBS[id];
      save.level = mob.recommendedLevel;
      const stats = derivedStats(save);
      const b = new Battle({ mob, stats, hp: stats.maxHp, slots: programSlots(save), forecast: true,
        classificationModel: save.classificationModel, balanceReady: true });
      const [cond] = battleConditions(mob, save.robiParts);
      if (mob.forecastPattern) b.runRound(repeat(12, cards('guard')));
      const rule = repeat(b.ticksPerRound, [mob.classifyPattern
        ? when(cond, cards('attack'), cards('wait')) : when(cond, cards('guard'), cards('attack'))]);
      while (b.outcome === 'continue') {
        const { ticks, outcome } = b.runRound(rule);
        if (outcome === 'continue' && ticks.some(t => t.blocked) && ticks.some(t => t.guarded && !t.taken) && ticks.some(t => t.dealt)) {
          expect(defendedAndAdvanced(ticks), id).toBe(true);
        }
      }
      expect(b.outcome, id).toBe('win');
      expect(b.playerHp, id).toBe(stats.maxHp);
    }
  });

  it('학습 칩만 있고 모델이 비면 여울에게 안내해요', () => {
    const save = buildDemoSave(6);
    expect(battleGate(MOBS.shapeSlime, save)).toBeNull();
    save.classificationModel = { samples: [], k: 3 };
    expect(battleGate(MOBS.shapeSlime, save)).toBe(BATTLE_TEXT.modelMissing);
    expect(battleGate(MOBS.shiftKing, save)).toBe(BATTLE_TEXT.modelMissing);
    expect(battleGate(MOBS.cometFox, save)).not.toBe(BATTLE_TEXT.modelMissing);
  });
});

describe('전투 힌트는 지금 놓은 카드에서 다음 한 걸음을 짚어요', () => {
  function ask(id: string, program: Block[], round = 0, seen: number[] = [], slots = 5) {
    const mob = MOBS[id];
    const repeat = !['ch0', 'ch1'].includes(mob.chapter);
    const battle = new Battle({ stats: derivedStats(freshSave('힌트')), hp: 20, slots, mob });
    const text = battleHint(mob, {
      program, round, recorded: new Set(seen), repeat, intents: battle.displayIntents(),
      balanceLocked: battle.balanceLocked, conditions: battleConditions(mob, repeat ? Object.keys(ROBI_PARTS) : []),
      preview: battle.preview(program),
    });
    expectStudentText(text);
    return text;
  }

  it('카드 칸과 반복, 도마뱀 두 종류의 다른 차례 수를 구분해요', () => {
    expect(ask('dummy', cards('wait', 'wait'))).toContain('2번째');
    expect(ask('bugWorm', MOBS.bugWorm.prefill!)).toContain('2번째는 강타');
    expect(ask('echoBat', [])).toContain('반복 안에');
    expect(ask('batKing', [])).toContain('네 칸');
    expect(ask('mirageLizard', [])).toContain('8번');
    expect(ask('lizardChief', [])).toContain('12번');
  });

  it('관찰 전, 관찰이 끝난 직후, 빈 갈래와 짧은 반복을 따로 안내해요', () => {
    const scan = [...cards('scan'), ...repeat(11, cards('guard'))];
    for (const id of ['fogJelly', 'ledgerOcto']) {
      expect(ask(id, [])).toBe(WAVE_TEXT.hintCollect);
      expect(ask(id, scan)).toContain('실행');
      expect(ask(id, scan, 1, [1, 2, 3])).toBe(WAVE_TEXT.replaceScan);
      const hint = (body: Block[]) => ask(id, repeat(2, body), 1, [1, 2, 3]);
      expect(hint([])).toContain('몹이 강타한다면');
      expect(hint([when('enemySmash', [], [])])).toContain('막기');
      expect(hint([when('enemySmash', cards('guard'), [])])).toContain('아니면');
      expect(hint([when('enemyIdle', [], [])])).toContain('공격');
      expect(hint([when('enemyIdle', cards('attack'), [])])).toContain('막기');
      expect(hint([when('enemyGuard', [], [])])).toContain('몹이 강타한다면');
      expect(hint([when('enemySmash', cards('guard'), cards('attack'))])).toContain('12번');
    }
  });

  it('분류·예측·일반 조건과 보호막을 구분하고 숨은 행동을 미리 보여 주지 않아요', () => {
    expect(ask('shiftKing', repeat(12, []))).toContain('내 모델');
    expect(ask('shapeSlime', repeat(12, [when('modelPlayful', cards('attack'), [])]))).toContain('쉬기');
    expect(ask('cometFox', [])).toBe(BATTLE_TEXT.forecastHint);
    expect(ask('starFox', repeat(12, cards('guard')), 1)).toContain('지워요');
    expect(ask('cometFox', repeat(12, []), 1)).toContain('강타 위험');
    expect(ask('babbleParrot', [])).toContain('만약');
    expect(ask('biasGolem', [])).toContain('성의 초상화');
  });

  it('반복을 아직 안 놓았으면 놓으라고 하고, 반복 앞에 다른 카드가 있어도 반복을 봐요', () => {
    const rule = [when('enemySmash', cards('guard'), cards('attack'))];
    for (const program of [[], cards('guard'), rule]) {
      expect(ask('mirageLizard', program)).toContain('‘반복’을 놓고 +로 8번');
      expect(ask('cometFox', program, 1)).toContain('‘반복’을 놓고 +로 12번');
    }
    expect(ask('lizardChief', [...cards('guard'), ...repeat(11, [])])).toContain('몹이 강타한다면');
    expect(ask('lizardChief', [...cards('guard'), ...repeat(5, rule)])).toContain('한 판은 12차례');
    expect(ask('lizardChief', [...cards('guard'), ...repeat(11, rule)])).toBe(BATTLE_TEXT.ready);
    expect(ask('lizardChief', [...repeat(2, cards('guard')), ...repeat(10, rule)])).toBe(BATTLE_TEXT.ready);
  });

  it('안내한 카드를 다 놓았으면 같은 말 대신 실행하라고 해요', () => {
    const smash = repeat(12, [when('enemySmash', cards('guard'), cards('attack'))]);
    const idle = repeat(12, [when('enemyIdle', cards('attack'), cards('guard'))]);
    for (const id of ['mirageLizard', 'lizardChief', 'fogJelly', 'ledgerOcto']) {
      for (const program of [smash, idle]) expect(ask(id, program, 1, [1, 2, 3])).toBe(BATTLE_TEXT.ready);
      expect(ask(id, repeat(12, [when('enemySmash', cards('attack'), cards('guard'))]), 1, [1, 2, 3])).toContain('강타');
    }
    for (const id of ['shapeSlime', 'shiftKing']) {
      expect(ask(id, repeat(12, [when('modelPlayful', cards('attack'), cards('wait'))]))).toBe(BATTLE_TEXT.ready);
      expect(ask(id, repeat(12, [when('modelPlayful', cards('wait'), cards('attack'))]))).toBe(BATTLE_TEXT.modelHint);
    }
    for (const id of ['cometFox', 'starFox']) {
      expect(ask(id, repeat(12, cards('guard')))).toBe(BATTLE_TEXT.recordReady);
      expect(ask(id, repeat(5, cards('guard')))).toBe(BATTLE_TEXT.forecastHint);
      expect(ask(id, repeat(12, [when('forecastRisk', cards('guard'), cards('attack'))]), 1)).toBe(BATTLE_TEXT.ready);
    }
    // 예고가 다 보이는 몹은 미리 보기에서 다치지 않고 공격이 통하는지 봐요.
    expect(ask('echoBat', repeat(3, cards('attack', 'guard')))).toBe(BATTLE_TEXT.ready);
    expect(ask('echoBat', repeat(2, cards('attack', 'guard')), 0, [], 6)).toBe('한 판은 6차례예요.\n두 장을 몇 번 반복할까요?');
    expect(ask('babbleParrot', repeat(8, [when('enemySmash', cards('guard'), cards('attack'))]))).toBe(BATTLE_TEXT.ready);
  });

  it('카드 칸에서는 빈틈에 놓인 공격이 없을 때 그 칸을 짚고, 다 맞으면 실행하라고 해요', () => {
    // 덩굴 슬라임: 힘 모으기 · 강타 · 공격 · 멍하니
    expect(ask('vineSlime', cards('wait', 'guard', 'guard', 'wait'))).toContain('1번째에 빈틈');
    expect(ask('vineSlime', cards('attack', 'guard', 'guard', 'wait'))).toBe(BATTLE_TEXT.ready);
    expect(ask('vineSlime', cards('wait', 'guard', 'guard', 'attack'))).toBe(BATTLE_TEXT.ready);
    expect(ask('vineSlime', cards('attack', 'guard', 'attack', 'wait'))).toContain('3번째는 공격');
  });
});

it('강타가 오지 않은 판에서 맞는 규칙을 잘못이라고 하지 않아요', () => {
  const save = freshSave('안내');
  save.level = 8;
  save.xp = xpForLevel(8);
  const stats = derivedStats(save);
  const fight = () => new Battle({ stats, hp: stats.maxHp, slots: 5, mob: MOBS.mirageLizard });
  const rule = fight().runRound(repeat(8, [when('enemySmash', cards('guard'), cards('attack'))])).ticks;
  // 신기루 도마뱀의 첫 판에는 강타가 없고, 막는 차례에 한 공격만 막혀요.
  expect(rule.some(t => t.mobAction === 'smash')).toBe(false);
  expect(rule.some(t => t.blocked)).toBe(true);
  expect(defendedAndAdvanced(rule)).toBe(false);
  expect(steady(rule)).toBe(true);
  expect(roundFeedback(MOBS.mirageLizard, rule, true)).toBeNull();
  expectStudentText(BATTLE_TEXT.noAttack);
  // 공격이 모두 막혔거나 다쳤으면 그대로 고칠 곳을 짚어요.
  const guardian = MOBS.forestGuardian;
  const b = new Battle({ stats, hp: stats.maxHp, slots: 5, mob: guardian });
  expect(guardian.pattern.slice(0, 2)).toEqual(['charge', 'smash']);
  expect(roundFeedback(guardian, b.clone().runRound(cards('attack', 'wait')).ticks, false)?.text).toContain('강타를 막지');
  const shield = { ...guardian, pattern: ['guard', 'charge'] as typeof guardian.pattern };
  const wasted = new Battle({ stats, hp: stats.maxHp, slots: 2, mob: shield }).runRound(cards('attack', 'wait')).ticks;
  expect(roundFeedback(shield, wasted, false)?.text).toContain('몹이 막을 때는');
});

it('4장 물결도 ‘멍하니 있다면 공격, 아니면 막기’로 다치지 않고 이겨요', () => {
  for (const id of ['fogJelly', 'ledgerOcto']) {
    const battle = new Battle({ stats: jelly().stats, hp: 60, slots: 5, mob: MOBS[id] });
    let outcome = battle.runRound([...cards('scan'), ...repeat(11, cards('guard'))]).outcome;
    while (outcome === 'continue' && battle.round < 13) {
      outcome = battle.runRound(repeat(12, [when('enemyIdle', cards('attack'), cards('guard'))])).outcome;
    }
    expect(outcome, id).toBe('win');
    expect(battle.playerHp, id).toBe(60);
  }
});

it('완벽은 실제 공격을 막아야 해요. 반격 전에 정화한 예고는 세지 않아요', () => {
  const fight = () => new Battle({ stats: derivedStats(freshSave('연습')), hp: 20, slots: 2, mob: MOBS.dummy });
  const b = fight();
  b.mobHp = 1;
  const last = b.runRound(cards('wait', 'attack'));
  expect(last.outcome).toBe('win');
  expect(last.ticks.at(-1)?.mobAction).toBe('attack');
  expect(perfectRound(last.ticks)).toBe(false);
  expect(perfectRound(fight().runRound(cards('wait', 'guard')).ticks)).toBe(true);
  expect(perfectRound(fight().runRound(cards('wait', 'wait')).ticks)).toBe(false);
});

describe('4장 물결 조건 안내', () => {
  it('같은 라운드에서도 처음 보는 행동은 모르고, 살펴본 물결이 다시 오면 막아요', () => {
    const b = jelly();
    const r = b.runRound([...cards('scan'), ...repeat(11, [when('enemySmash', cards('guard'), cards('attack'))])]);
    expect(r.ticks.filter(t => t.unknownWave !== undefined).map(t => t.unknownWave)).toEqual([3, 2]);
    expect(r.ticks[1].taken).toBeGreaterThan(0);
    expect(r.ticks[5].guarded).toBe(true);
    expect(r.ticks.slice(2).every(t => !t.taken)).toBe(true);
  });

  it('한 높이만 기록하면 다른 높이의 행동은 알 수 없어요', () => {
    const b = jelly();
    b.observations.push({ value: 1, action: 'idle' });
    const rule = repeat(12, [when('enemyIdle', cards('attack'), cards('guard'))]);
    const ticks = b.runRound(rule).ticks;
    for (const t of ticks) {
      expect(t.card).toBe(values[t.tick] === 1 ? 'attack' : 'guard');
      expect(t.unknownWave).toBe(values[t.tick] === 1 ? undefined : values[t.tick]);
    }
    expect(b.observations).toHaveLength(1);
  });

  it('관찰 뒤 첫 조건으로 강타를 막고 공격하면 일부 공격이 막혀도 무피해로 정화해요', () => {
    const b = jelly();
    const [first] = battleConditions(b.mob, ['sensor', 'dataLens']);
    const rule = repeat(12, [when(first, cards('guard'), cards('attack'))]);
    const scan = [...cards('scan'), ...repeat(11, cards('guard'))];
    expect(conditionEditTip(scan, new Set())).toBeNull();
    expect(conditionEditTip(rule, new Set())).toBe(WAVE_TEXT.unknown);
    expect(defendedAndAdvanced(b.clone().runRound(rule).ticks)).toBe(false);
    expect(defendedAndAdvanced(b.runRound(scan).ticks)).toBe(false);
    const seen = new Set(b.observations.map(row => row.value));
    expect(conditionEditTip(rule, seen)).toBeNull();
    expect(conditionEditTip(repeat(12, [when(first, cards('guard'), [])]), seen)).toBe(BATTLE_TEXT.emptyBranch);
    const { ticks } = b.runRound(rule);
    expect(ticks.some(t => t.blocked)).toBe(true);
    expect(ticks.filter(t => t.mobAction === 'smash').every(t => t.guarded)).toBe(true);
    expect(defendedAndAdvanced(ticks)).toBe(true);
    while (b.outcome === 'continue') b.runRound(rule);
    expect(b.outcome).toBe('win');
    expect(b.playerHp).toBe(b.stats.maxHp);
  });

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
    for (const text of [...Object.values(WAVE_TEXT), ...Object.values(BATTLE_TEXT)]) expectStudentText(text);
    for (const label of ['강타', '공격']) expectStudentText(missedText(label));
    for (const id of ['sensor', 'dataLens', 'learningChip', 'predictModule']) expectStudentText(partGateText(ROBI_PARTS[id]));
  });
});

describe('부품이 있어야 읽는 몹', () => {
  it('부품이 없으면 맵 전투를 열지 않고, 부품을 주는 사람을 알려 줘요', () => {
    const early = ['wheel', 'memoryChip', 'sensor'];
    expect(missingPart(MOBS.mirageLizard, ['wheel', 'memoryChip'])?.id).toBe('sensor');
    expect(missingPart(MOBS.mirageLizard, early)).toBeNull();
    expect(partGiver('sensor')).toBe('길잡이 나루');
    expect(missingPart(MOBS.fogJelly, early)?.id).toBe('dataLens');
    expect(missingPart(MOBS.fogJelly, [...early, 'dataLens'])).toBeNull();
    expect(missingPart(MOBS.shapeSlime, [...early, 'dataLens'])?.id).toBe('learningChip');
    expect(missingPart(MOBS.shapeSlime, [...early, 'dataLens', 'learningChip'])).toBeNull();
    expect(missingPart(MOBS.cometFox, [...early, 'dataLens', 'learningChip'])?.id).toBe('predictModule');
    expect(missingPart(MOBS.cometFox, [...early, 'dataLens', 'learningChip', 'predictModule'])).toBeNull();
    // 예고를 보여 주는 보통 몹은 부품과 상관없이 겨뤄요.
    for (const mob of Object.values(MOBS)) {
      if (!mob.hiddenPattern && !mob.dataPattern && !mob.classifyPattern && !mob.forecastPattern) expect(missingPart(mob, []), mob.id).toBeNull();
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
