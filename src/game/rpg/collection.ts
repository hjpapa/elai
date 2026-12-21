import { ITEMS } from '../../data/rpg/items';
import { PRACTICE_MATERIALS, RARE_MATERIAL } from '../../data/rpg/loot';
import { MOBS } from '../../data/rpg/mobs';
import { CRAFT_DECOR, RECIPES } from '../../data/rpg/recipes';
import type { SaveData } from '../../data/schema';

const materials = [...new Set([...Object.values(PRACTICE_MATERIALS), RARE_MATERIAL])];
const hats = RECIPES.filter(r => r.group === 'cosmetic' && ITEMS[r.id].slot === 'hat').map(r => r.id);
const allItems = Object.keys(ITEMS);

export function collectionProgress(s: SaveData) {
  const seen = new Set(s.dex.items);
  const count = (keys: string[]) => keys.filter(key => seen.has(key)).length;
  return [
    { label: '재료', title: '재료 수집가', current: count(materials), total: materials.length },
    { label: '공방 모자', title: '꾸미기 장인', current: count(hats), total: hats.length },
    { label: '공방 장식', title: '마을 꾸밈이', current: CRAFT_DECOR.filter(d => s.flags[d.flag]).length, total: CRAFT_DECOR.length },
    { label: '아이템', title: '아이템 도감 완성', current: count(allItems), total: allItems.length },
  ];
}

export function newCollectionTitles(s: SaveData) {
  return collectionProgress(s).filter(c => c.current === c.total && !s.titles.includes(c.title)).map(c => c.title);
}

export function materialSource(id: string): string {
  if (id === RARE_MATERIAL) return '모든 연습 대결에서 가끔 나와요.';
  const mobs = Object.keys(PRACTICE_MATERIALS).filter(key => PRACTICE_MATERIALS[key] === id).map(key => MOBS[key]);
  return mobs.length ? mobs[0].chapter.slice(2) + '장 연습 · ' + mobs.map(m => m.name).join('·') : '';
}
