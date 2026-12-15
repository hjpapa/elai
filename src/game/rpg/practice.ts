import type { ItemStack, MapObject, PracticeState, SaveData } from '../../data/schema';
import {
  BONUS_STREAKS, CLOVER_CHANCE, DAILY_COINS, DAILY_LOOT, GUARANTEED_AT,
  PRACTICE_MATERIALS, RARE_CHANCE, RARE_MATERIAL, TWO_STAR_DAMAGE,
} from '../../data/rpg/loot';
import { MOBS } from '../../data/rpg/mobs';
import { objFlag } from '../iso/mapRuntime';

type Rating = 1 | 2 | 3;

export function todayKey(now: Date): string {
  const two = (n: number) => String(n).padStart(2, '0');
  return [now.getFullYear(), two(now.getMonth() + 1), two(now.getDate())].join('-');
}

export function practiceFor(save: SaveData, day: string): PracticeState {
  const prev = save.practice;
  if (prev?.day === day) return prev;
  return { sinceRare: 0, ...prev, day, loot: 0, coins: 0, streak: 0 };
}

export function practiceOpen(save: SaveData, mapId: string, obj: MapObject): boolean {
  if (obj.type !== 'mob' || !PRACTICE_MATERIALS[obj.mob]) return false;
  const mob = MOBS[obj.mob];
  return !!mob && !mob.boss && !!save.flags[objFlag.mob(mapId, obj.id)] && !!save.flags[mob.chapter + '-clear'];
}

export function rateBattle(report: { taken: number; maxHp: number }): Rating {
  if (report.taken === 0) return 3;
  return report.taken <= report.maxHp * TWO_STAR_DAMAGE ? 2 : 1;
}

export function breakStreak(state: PracticeState): PracticeState {
  return { ...state, streak: 0 };
}

export function rollPracticeLoot(state: PracticeState, mobId: string, stars: Rating, rng: () => number) {
  const material = PRACTICE_MATERIALS[mobId];
  const items: ItemStack[] = [];
  if (!material || !MOBS[mobId]) return { items, coins: 0, rare: false, next: state };

  const previousBest = state.best?.[mobId] ?? 0;
  const next: PracticeState = { ...state, streak: state.streak + 1 };
  if (stars > previousBest) next.best = { ...state.best, [mobId]: stars };
  // 한도 뒤에도 최고 별과 연승은 기록하고, 다음 전리품용 도구와 천장 셈은 남겨요.
  if (state.loot >= DAILY_LOOT) return { items, coins: 0, rare: false, next };

  let qty = 1;
  if (stars === 3) qty++;
  if (state.buffs?.basket) qty++;
  if (BONUS_STREAKS.includes(next.streak)) qty++;
  items.push({ id: material, qty });

  const chance = state.buffs?.clover ? CLOVER_CHANCE : RARE_CHANCE;
  const rare = state.sinceRare + 1 >= GUARANTEED_AT || rng() < chance;
  if (rare) items.push({ id: RARE_MATERIAL, qty: 1 });
  const coins = Math.min(Math.floor(MOBS[mobId].coins / 2), Math.max(0, DAILY_COINS - state.coins));
  next.coins += coins;
  next.loot++;
  next.sinceRare = rare ? 0 : state.sinceRare + 1;
  delete next.buffs;
  return { items, coins, rare, next };
}
