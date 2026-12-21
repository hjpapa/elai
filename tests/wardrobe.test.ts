import { expect, it } from 'vitest';
import { ITEMS, WARDROBE_GIFTS } from '../src/data/rpg/items';
import { RECIPES } from '../src/data/rpg/recipes';
import { ASSET_BY_KEY } from '../src/game/assets';
import { currentLook, playerOverlays } from '../src/game/rpg/look';
import { collectionProgress } from '../src/game/rpg/collection';
import { freshSave, GameState } from '../src/game/rpg/state';

it('새 모습은 입어 봐도 기록되지 않고, 저장하면 선물을 한 번만 받아요', () => {
  const s = new GameState(freshSave('옷장'));
  const before = structuredClone(s.data);
  expect(playerOverlays(s.data, { hat: 'bunnyBand', outfit: 'starCoat' })).toEqual(['equip-outfit-star', 'equip-hat-bunny']);
  expect(s.setLook({ hat: 'bunnyBand', outfit: 'starCoat' })).toBe(false);
  expect(s.data).toEqual(before);
  for (const outfit of ['sunHood', 'sproutOveralls', 'sunHood']) {
    expect(s.setLook({ hat: 'bunnyBand', outfit })).toBe(true);
    expect(s.stats).toEqual(new GameState(freshSave('옷장')).stats);
  }
  for (const id of WARDROBE_GIFTS) expect(s.itemQty(id)).toBe(1);
  expect(s.data.dex.items.sort()).toEqual([...WARDROBE_GIFTS].sort());
  expect([s.data.xp, s.data.coins, s.data.missions, s.data.daily]).toEqual([0, 0, {}, undefined]);
  const loaded = new GameState(structuredClone(s.data));
  expect(playerOverlays(loaded.data)).toEqual(['equip-outfit-sun', 'equip-hat-bunny']);
  expect(loaded.setLookHat(null)).toBe(true);
  expect(currentLook(loaded.data)).toEqual({ outfit: 'sunHood' });
});

it('예전 모자에 공방 옷을 더하고 벗어도 장비와 능력은 그대로예요', () => {
  const s = new GameState(freshSave('옷장'));
  for (const id of ['cap', 'vest', 'stick']) {
    s.addItem(id);
    expect(s.equip(id)).toBe(true);
  }
  s.addItem('flowerCrown');
  s.data.look = { hat: 'flowerCrown' };
  const stats = s.stats;
  expect(playerOverlays(s.data)).toEqual(['equip-hat-flower', 'equip-tool-stick']);
  s.data.coins = 10;
  s.addItem('vine', 2);
  expect(s.craft('berryCape')).toBe(true);
  expect(s.setLook({ ...currentLook(s.data), outfit: 'berryCape' })).toBe(true);
  expect(playerOverlays(s.data)).toEqual(['equip-outfit-berry', 'equip-hat-flower', 'equip-tool-stick']);
  expect(s.setLookHat('berryCape')).toBe(false);
  expect(s.setLook({ outfit: 'flowerCrown' })).toBe(false);
  expect(s.equip('berryCape')).toBe(false);
  expect(s.setLook({})).toBe(true);
  expect(playerOverlays(s.data)).toEqual(['equip-hat-cap', 'equip-tool-stick']);
  expect(s.stats).toEqual(stats);
  expect(s.data.equipment.outfit).toBe('vest');
  s.data.look = { hat: 'missing', outfit: 'starCoat' };
  expect(currentLook(s.data)).toEqual({});
});

it('모든 꾸미기에는 그림과 획득 경로가 있고, 기존 모자 6개로 칭호를 받아요', () => {
  const s = new GameState(freshSave('옷장'));
  const items = Object.values(ITEMS).filter(item => item.kind === 'cosmetic');
  expect(items.filter(item => item.slot === 'outfit')).toHaveLength(6);
  for (const item of items) {
    expect(ASSET_BY_KEY.get(item.icon)?.kind).toBe('icon');
    expect(ASSET_BY_KEY.get(item.overlay!)?.frames).toBe(10);
    const recipe = RECIPES.find(r => r.id === item.id);
    expect(!!recipe).toBe(!WARDROBE_GIFTS.includes(item.id));
    if (recipe && item.slot === 'hat') s.addItem(item.id);
  }
  expect(collectionProgress(s.data).find(c => c.title === '꾸미기 장인')).toMatchObject({ current: 6, total: 6 });
  expect(s.data.titles).toContain('꾸미기 장인');
});
