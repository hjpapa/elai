import type { ClassifyData } from '../../data/schema';

type Card = ClassifyData['cards'][number];

/** 아직 어느 바구니에도 담지 않은 카드(처음 순서 그대로) */
export function trayCards(data: ClassifyData, groups: Record<string, string>): Card[] {
  const valid = new Set(data.groups.map(g => g.id));
  return data.cards.filter(card => !valid.has(groups[card.id]));
}

/** 한 바구니에 담긴 카드(처음 순서 그대로) */
export function basketCards(data: ClassifyData, groups: Record<string, string>, group: string): Card[] {
  return data.cards.filter(card => groups[card.id] === group);
}

/** 카드를 바구니에 담은 새 기록을 돌려줘요. group이 null이면 바구니에서 빼요. */
export function placeCard(groups: Record<string, string>, card: string, group: string | null): Record<string, string> {
  const next = { ...groups };
  if (group) next[card] = group;
  else delete next[card];
  return next;
}
