import type { SaveData } from '../../data/schema';
import { ITEMS } from '../../data/rpg/items';

export function visibleHat(save: SaveData): string | undefined {
  const hat = save.look?.hat;
  if (hat && ITEMS[hat]?.kind === 'cosmetic' && save.inventory.some(i => i.id === hat && i.qty > 0)) {
    return ITEMS[hat].overlay;
  }
  return save.equipment.hat ? ITEMS[save.equipment.hat]?.overlay : undefined;
}
