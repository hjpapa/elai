import type { SaveData } from '../../data/schema';
import { ITEMS } from '../../data/rpg/items';
import { UPGRADES, UPGRADE_MATERIAL, type Cost, type Recipe } from '../../data/rpg/recipes';

const qty = (s: SaveData, id: string) => s.inventory.find(it => it.id === id)?.qty ?? 0;

export function missing(s: SaveData, cost: Cost) {
  return Object.entries(cost.materials).filter(([id, need]) => qty(s, id) < need);
}

export function costReason(s: SaveData, cost: Cost) {
  if (missing(s, cost).length) return '재료가 모자라요.';
  return s.coins < cost.coins ? '별가루가 모자라요.' : null;
}

export function craftReason(s: SaveData, r: Recipe) {
  if (r.group === 'decor' ? s.flags['decor:' + r.id] : qty(s, r.id) >= r.limit) {
    return r.group === 'tool' ? '가방이 가득 찼어요.' : '이미 만들었어요.';
  }
  return costReason(s, r);
}

export function nextUpgrade(s: SaveData, id: string) {
  const material = UPGRADE_MATERIAL[id];
  const stars = s.upgrades?.[id] ?? 0;
  if (stars === 3) return null;
  const tier = UPGRADES[stars];
  if (!tier || !material || ITEMS[id]?.kind !== 'equip' || !qty(s, id)) return null;
  const materials: Cost['materials'] = { [material]: tier.qty };
  if (tier.stars === 3) materials.rainbowShard = 1;
  return { ...tier, materials };
}

export function upgradeHp(s: SaveData, id: string) {
  return UPGRADES[(s.upgrades?.[id] ?? 0) - 1]?.hp ?? 0;
}

export function equippedHp(s: SaveData) {
  return Object.values(s.equipment).reduce((sum, id) => sum + (id ? upgradeHp(s, id) : 0), 0);
}
