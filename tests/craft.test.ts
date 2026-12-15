import { expect, it } from 'vitest';
import { visibleHat } from '../src/game/rpg/look';
import { MAPS } from '../src/data/maps';
import { buildCells, findPath, makePassable, makeStep, objectSolid } from '../src/game/iso/mapRuntime';
import { ITEMS } from '../src/data/rpg/items';
import { RECIPES, UPGRADE_MATERIAL } from '../src/data/rpg/recipes';
import { equippedHp, nextUpgrade } from '../src/game/rpg/craft';
import { rollPracticeLoot } from '../src/game/rpg/practice';
import { GameState, freshSave } from '../src/game/rpg/state';

function start() {
  const s = new GameState(freshSave('공방'));
  s.data.coins = 500;
  return s;
}

it('모든 조합을 정확한 수만큼 내고 만들며, 재료나 별가루가 모자라면 바뀌지 않아요', () => {
  for (const r of RECIPES) {
    const s = start();
    const before = structuredClone(s.data);
    expect(s.craft(r.id)).toBe(false);
    expect(s.data).toEqual(before);
    for (const [id, count] of Object.entries(r.materials)) s.addItem(id, count);
    s.data.coins = r.coins - 1;
    const short = structuredClone(s.data);
    expect(s.craft(r.id)).toBe(false);
    expect(s.data).toEqual(short);
    s.data.coins++;
    expect(s.craft(r.id)).toBe(true);
    expect(s.data.coins).toBe(0);
    for (const id of Object.keys(r.materials)) expect(s.itemQty(id)).toBe(before.inventory.find(it => it.id === id)?.qty ?? 0);
    if (r.group === 'decor') expect(s.hasFlag('decor:' + r.id)).toBe(true);
    else expect(s.itemQty(r.id)).toBe(1);
    if (r.limit > 1) s.addItem(r.id, r.limit - 1);
    for (const [id, count] of Object.entries(r.materials)) s.addItem(id, count);
    s.data.coins = 500;
    const full = structuredClone(s.data);
    expect(s.craft(r.id)).toBe(false);
    expect(s.data).toEqual(full);
  }
});

it('장비마다 세 번까지만 강화하고 착용한 장비만 체력에 더해요', () => {
  expect(Object.keys(UPGRADE_MATERIAL).sort()).toEqual(Object.keys(ITEMS).filter(k => ITEMS[k].kind === 'equip').sort());
  const s = start();
  expect(s.upgrade('brush')).toBe(false);
  s.addItem('brush');
  s.addItem('vine', 11);
  for (const hp of [2, 4, 6]) {
    if (hp === 6) {
      const before = structuredClone(s.data);
      expect(s.upgrade('brush')).toBe(false);
      expect(s.data).toEqual(before);
      s.addItem('rainbowShard');
    }
    expect(s.upgrade('brush')).toBe(true);
    expect(equippedHp(s.data)).toBe(0);
    s.equip('brush');
    expect(equippedHp(s.data)).toBe(hp);
    s.unequip('tool');
  }
  expect(s.data.coins).toBe(380);
  expect(s.itemQty('vine')).toBe(0);
  expect(nextUpgrade(s.data, 'brush')).toBeNull();
  expect(s.upgrade('brush')).toBe(false);
});

it('옛 저장에서 꾸미기는 모자와 능력을 바꾸지 않아요', () => {
  const s = start();
  expect([s.data.practice, s.data.look, s.data.upgrades]).toEqual([undefined, undefined, undefined]);
  s.addItem('cap');
  s.equip('cap');
  const stats = s.stats;
  expect(s.setLookHat('flowerCrown')).toBe(false);
  s.addItem('flowerCrown');
  expect(s.equip('flowerCrown')).toBe(false);
  expect(s.setLookHat('flowerCrown')).toBe(true);
  expect(s.stats).toEqual(stats);
  expect(s.data.equipment.hat).toBe('cap');
  expect(visibleHat(s.data)).toBe('equip-hat-flower');
  s.removeItem('flowerCrown');
  expect(visibleHat(s.data)).toBe('equip-hat-cap');
  expect(s.setLookHat(null)).toBe(true);
});

it('연습 전용 간식은 가방에서 못 쓰고 두 도구는 다음 지급 한 번에만 써요', () => {
  const s = start();
  s.setHp(1);
  for (const id of ['honeyApple', 'bigJelly', 'lootBasket', 'luckyClover']) {
    s.addItem(id, 2);
    expect(s.useItem(id)).toBe(!ITEMS[id].effect?.practiceOnly);
    expect(s.useItem(id)).toBe(false);
    expect(s.itemQty(id)).toBe(ITEMS[id].effect?.practiceOnly ? 2 : 1);
  }
  const result = rollPracticeLoot(s.data.practice!, 'vineSlime', 1, () => 0.15);
  expect(result.items).toEqual([{ id: 'vine', qty: 2 }, { id: 'rainbowShard', qty: 1 }]);
  expect(result.next.buffs).toBeUndefined();
});

it('공방 입구에서 작업대 옆까지 가고 작업대 위로는 못 가요', () => {
  const map = MAPS.workroom, s = start(), cells = buildCells(map);
  const bench = map.objects.find(o => o.id === 'workbench')!;
  expect(bench.type).toBe('craft');
  expect(objectSolid(map.id, bench, s)).toBe(true);
  const pass = makePassable(map, cells, s);
  expect(pass(8, 1)).toBe(false);
  expect(findPath(pass, map.spawn, (x, y) => x === 8 && y === 2, bench.at, 4000, makeStep(cells))).toBeTruthy();
});
