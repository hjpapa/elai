import type { SaveData } from '../../data/schema';
import { ITEMS, WARDROBE_GIFTS } from '../../data/rpg/items';

export type Look = NonNullable<SaveData['look']>;
export const LOOK_SLOTS = ['outfit', 'hat'] as const;

export function canWear(save: SaveData, slot: keyof Look, id: string): boolean {
  const item = ITEMS[id];
  return item?.kind === 'cosmetic' && item.slot === slot
    && (WARDROBE_GIFTS.includes(id) || save.inventory.some(i => i.id === id && i.qty > 0));
}

/** 모자만 저장된 예전 기록이나 사라진 아이템도 안전하게 읽어요. */
export function currentLook(save: SaveData): Look {
  const look: Look = {};
  for (const slot of LOOK_SLOTS) {
    const id = save.look?.[slot];
    if (id && canWear(save, slot, id)) look[slot] = id;
  }
  return look;
}

export function visibleHat(save: SaveData, look = currentLook(save)): string | undefined {
  const hat = look.hat ?? save.equipment.hat;
  return hat ? ITEMS[hat]?.overlay : undefined;
}

/** 가방에서 고르는 동안만 아직 못 만든 옷도 겹쳐 봐요. 도구는 옷 위에 보여요. */
export function playerOverlays(save: SaveData, look = currentLook(save)): string[] {
  const tool = save.equipment.tool;
  return [
    look.outfit && ITEMS[look.outfit]?.overlay,
    visibleHat(save, look),
    tool && ITEMS[tool]?.overlay,
  ].filter((key): key is string => !!key);
}
