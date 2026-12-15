import { expect, it } from 'vitest';
import { allMissions } from '../src/data/chapters';
import { MAPS } from '../src/data/maps';
import { ITEMS } from '../src/data/rpg/items';
import { levelForXp } from '../src/data/rpg/levels';
import { PRACTICE_MATERIALS } from '../src/data/rpg/loot';
import { MOBS } from '../src/data/rpg/mobs';
import { objFlag } from '../src/game/iso/mapRuntime';
import { breakStreak, practiceFor, practiceOpen, rateBattle, rollPracticeLoot, todayKey } from '../src/game/rpg/practice';
import { freshSave, GameState } from '../src/game/rpg/state';

const day = '2026-12-31';
const initial = practiceFor(freshSave('연습'), day);
const ordinary = () => 0.99;
const objects = Object.values(MAPS).flatMap(map => map.objects);
const mobs = objects.filter(o => o.type === 'mob');

it('기기 자정에는 하루 셈만 초기화해요', () => {
  expect(todayKey(new Date(2027, 0, 1, 0, 1))).toBe('2027-01-01');
  expect(initial).toEqual({ day, loot: 0, coins: 0, streak: 0, sinceRare: 0 });
  const save = freshSave('연습');
  const keep = { best: { echoBat: 3 as const }, buffs: { basket: true }, sinceRare: 5 };
  save.practice = { ...initial, ...keep, loot: 5, coins: 20, streak: 2 };
  expect(practiceFor(save, day)).toEqual(save.practice);
  expect(practiceFor(save, '2027-01-01')).toEqual({ ...initial, ...keep, day: '2027-01-01' });
  expect(breakStreak(save.practice)).toEqual({ ...save.practice, streak: 0 });
});

it('그 자리의 몹을 정화하고 그 장까지 마쳐야 다시 겨룰 수 있어요', () => {
  const save = freshSave('연습');
  const obj = { id: 'slime-a', type: 'mob', mob: 'vineSlime', at: { x: 10, y: 17 } } as const;
  save.flags['ch1-clear'] = true;
  expect(practiceOpen(save, 'forest', obj)).toBe(false);
  delete save.flags['ch1-clear'];
  save.flags[objFlag.mob('forest', obj.id)] = true;
  expect(practiceOpen(save, 'forest', obj)).toBe(false);
  save.flags['ch1-clear'] = true;
  expect(practiceOpen(save, 'forest', obj)).toBe(true);
  expect(practiceOpen(save, 'maze', obj)).toBe(false);
  expect(practiceOpen(save, 'forest', { ...obj, mob: 'forestGuardian' })).toBe(false);
  expect(new Set(Object.keys(PRACTICE_MATERIALS))).toEqual(new Set(mobs.map(o => o.mob)));
});

it('피해가 없으면 별 셋, 최대 체력의 30%까지 둘이에요', () => {
  expect([0, 1, 9, 10].map(taken => rateBattle({ taken, maxHp: 30 }))).toEqual([3, 2, 2, 1]);
});

it('모든 연습 상대가 재료 하나와 내림한 별가루를 주고 경험치는 없어요', () => {
  for (const [id, material] of Object.entries(PRACTICE_MATERIALS)) {
    expect(ITEMS[material].kind).toBe('material');
    const loot = rollPracticeLoot(initial, id, 1, ordinary);
    expect(loot.items).toEqual([{ id: material, qty: 1 }]);
    expect(loot.coins).toBe(Math.floor(MOBS[id].coins / 2));
    expect(loot).not.toHaveProperty('xp');
    expect(loot).toEqual(rollPracticeLoot(initial, id, 1, ordinary));
  }
});

it('별 셋·바구니·3연승 보너스를 합하고 도구는 한 번만 써요', () => {
  const state = { ...initial, streak: 2, buffs: { basket: true, clover: true } };
  const win = rollPracticeLoot(state, 'echoBat', 3, ordinary);
  expect(win.items).toEqual([{ id: 'echoCrystal', qty: 4 }]);
  expect(win.next.buffs).toBeUndefined();
  expect(state.buffs.basket).toBe(true);
  const again = rollPracticeLoot(win.next, 'echoBat', 1, ordinary);
  expect(again.items[0].qty).toBe(1);
  expect(again.next.best?.echoBat).toBe(3);
});

it('클로버로 무지개 조각 확률이 10%에서 20%로 올라가요', () => {
  for (const clover of [false, true]) {
    const state = { ...initial, buffs: { clover } };
    const chance = clover ? 0.2 : 0.1;
    expect(rollPracticeLoot(state, 'echoBat', 1, () => chance).rare).toBe(false);
    expect(rollPracticeLoot(state, 'echoBat', 1, () => chance - 0.001).rare).toBe(true);
  }
});

it('3·6연승, 별가루 30개, 전리품 6번과 다음 날 7번째 조각을 따로 세요', () => {
  let state = initial;
  for (let i = 1; i <= 6; i++) {
    const win = rollPracticeLoot(state, 'shapeSlime', 2, ordinary);
    expect(win.coins).toBe([8, 8, 8, 6, 0, 0][i - 1]);
    expect(win.items[0].qty).toBe(i % 3 === 0 ? 2 : 1);
    state = win.next;
  }
  const capped = rollPracticeLoot({ ...state, buffs: { basket: true } }, 'echoBat', 3, () => 0);
  expect(capped).toMatchObject({ items: [], coins: 0, rare: false, next: {
    loot: 6, coins: 30, sinceRare: 6, buffs: { basket: true }, best: { echoBat: 3 },
  } });
  const tomorrow = practiceFor({ ...freshSave('연습'), practice: capped.next }, '2027-01-01');
  const win = rollPracticeLoot(tomorrow, 'echoBat', 1, ordinary);
  expect(win.rare).toBe(true);
  expect(win.items).toEqual([{ id: 'echoCrystal', qty: 2 }, { id: 'rainbowShard', qty: 1 }]);
  expect(win.next.sinceRare).toBe(0);
});

it('미션·첫 정화·상자 경험치를 모두 모으면 2,037점으로 18레벨이에요', () => {
  const missionXp = allMissions().reduce((sum, e) => sum + (e.mission.reward?.xp ?? 0), 0);
  const mobXp = mobs.reduce((sum, o) => sum + MOBS[o.mob].xp, 0);
  const chestXp = objects.reduce((sum, o) => sum + (o.type === 'chest' ? o.reward.xp ?? 0 : 0), 0);
  expect(mobs).toHaveLength(26);
  expect([missionXp, mobXp, chestXp]).toEqual([1342, 490, 205]);
  expect(levelForXp(missionXp + mobXp + chestXp)).toBe(18);
});

it('기존 저장에 연습 기록과 재료만 남고 체력과 학습 기록은 유지돼요', () => {
  const save = freshSave('연습');
  expect(save.practice).toBeUndefined();
  const state = new GameState(save);
  state.setHp(5);
  const { xp, flags, missions, process } = structuredClone(save);
  const { next, items, coins } = rollPracticeLoot(practiceFor(save, day), 'echoBat', 3, ordinary);
  state.setPractice(next);
  const reward = state.applyReward({ items, coins });
  const restored = new GameState(JSON.parse(JSON.stringify(save)));
  expect(reward.xp).toBe(0);
  expect(restored.data).toMatchObject({ version: 1, hp: 5, xp, flags, missions, practice: next });
  expect(restored.data.process).toEqual(process);
  expect(restored.data.dex.items).toContain('echoCrystal');
  expect(restored.itemQty('echoCrystal')).toBe(2);
});

it('같은 종류라도 정화한 자리에서만, 그 몹의 장을 끝낸 뒤에 열려요', () => {
  for (const map of Object.values(MAPS)) {
    for (const obj of map.objects) {
      if (obj.type !== 'mob') continue;
      const save = freshSave('연습');
      save.flags[objFlag.mob(map.id, obj.id)] = true;
      expect(practiceOpen(save, map.id, obj)).toBe(false);
      save.flags[MOBS[obj.mob].chapter + '-clear'] = true;
      expect(practiceOpen(save, map.id, obj)).toBe(true);
      for (const other of map.objects) {
        if (other.type === 'mob' && other.id !== obj.id) {
          expect(practiceOpen(save, map.id, other)).toBe(false);
        }
      }
    }
  }
});

it('물러나도 하루 지급 횟수는 이어지고 연승 보너스는 다시 세어요', () => {
  let current = initial;
  for (let win = 1; win <= 7; win++) {
    if (win === 3) current = breakStreak(current);
    const loot = rollPracticeLoot(current, 'vineSlime', 3, ordinary);
    expect(loot.items[0]?.qty).toBe([2, 2, 2, 2, 3, 2, undefined][win - 1]);
    current = loot.next;
  }
  expect(current).toMatchObject({ loot: 6, streak: 5, coins: 18, best: { vineSlime: 3 } });
});
