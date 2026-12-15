import type { SaveData } from '../../data/schema';
import { CHALLENGES, CHALLENGE_COINS, DAILY_LIMIT, STAMP_TITLES } from '../../data/rpg/challenges';
import { PRACTICE_MATERIALS } from '../../data/rpg/loot';
import { MOBS } from '../../data/rpg/mobs';
import { RECIPES } from '../../data/rpg/recipes';
import { CATALOG } from '../../minigames/catalog';
import { craftReason } from './craft';

type Daily = NonNullable<SaveData['daily']>;
export type DailyEvent =
  | { kind: 'battle'; guards: number; perfect: number; practiceWin?: string; threeStars: boolean }
  | { kind: 'game'; improved: boolean }
  | { kind: 'craft' }
  | { kind: 'materials'; count: number };

function hash(text: string): number {
  let value = 2166136261;
  for (const c of text) value = Math.imul(value ^ c.charCodeAt(0), 16777619);
  return value >>> 0;
}

export function challenge(id: string) {
  return CHALLENGES.find(c => c.id === id)!;
}

function cleared(s: SaveData) {
  return CHALLENGES.filter(c => c.id.startsWith('ch') && s.flags[c.id + '-clear']);
}

export function dailyFor(s: SaveData, day: string): Daily | undefined {
  if (!s.flags['ch1-clear']) return;
  if (s.daily?.day === day) return s.daily;
  const chapters = cleared(s);
  const chapter = chapters[hash(day + 'chapter') % chapters.length];
  const open = CATALOG.flatMap(g => g.rounds.filter(r => !r.unlock || s.missions[r.unlock.mission]?.done ||
    (r.unlock.part && s.robiParts.includes(r.unlock.part))).map(r => ({ game: g.id, round: r.id })));
  const picks = CHALLENGES.filter(c => {
    if (c.id.startsWith('ch')) return c === chapter;
    if (c.id === 'game') return open.length > 0;
    if (c.id === 'record') return open.some(r => !!s.minigameTimes?.[r.game]?.[r.round]);
    if (c.id === 'craft') return RECIPES.some(r => !craftReason(s, r));
    return true;
  }).map(c => c.id);
  for (let i = 0; i < 3; i++) {
    const j = i + hash(day + '/' + i) % (picks.length - i);
    [picks[i], picks[j]] = [picks[j], picks[i]];
  }
  return { day, picks: picks.slice(0, 3), progress: {}, done: [], coins: 0, stamps: s.daily?.stamps ?? 0 };
}

function score(event: DailyEvent, id: string) {
  if (event.kind === 'battle') {
    if (id === 'guards') return event.guards;
    if (id === 'perfect') return event.perfect;
    if (event.practiceWin && (id === 'wins' || id === event.practiceWin || (id === 'stars' && event.threeStars))) return 1;
  } else if (event.kind === 'game') {
    if (id === 'game' || (id === 'record' && event.improved)) return 1;
  } else if (event.kind === id) return event.kind === 'materials' ? event.count : 1;
  return 0;
}

export function advanceDaily(s: SaveData, day: string, event: DailyEvent) {
  const prev = dailyFor(s, day);
  if (!prev) return;
  const next = { ...prev, progress: { ...prev.progress }, done: [...prev.done] };
  const completed: string[] = [];
  for (const id of prev.picks) {
    const n = score(event, id);
    if (prev.done.includes(id) || n <= 0) continue;
    const old = prev.progress[id] ?? 0, goal = challenge(id).goal;
    next.progress[id] = Math.min(goal, id === 'guards' ? Math.max(old, n) : old + n);
    if (next.progress[id] === goal) {
      next.done.push(id);
      completed.push(id);
    }
  }
  const stamped = completed.length > 0 && next.done.length === 3;
  if (stamped) next.stamps++;
  const title = stamped ? STAMP_TITLES.find(t => t.count === next.stamps)?.title : undefined;
  const coins = Math.min(DAILY_LIMIT - prev.coins, completed.length * CHALLENGE_COINS);
  next.coins += coins;
  const materials = [...new Set(Object.entries(PRACTICE_MATERIALS)
    .filter(([id]) => s.flags[MOBS[id].chapter + '-clear']).map(([, material]) => material))];
  const material = materials[hash(day + 'reward') % materials.length];
  return { next, completed, coins, material, stamped, title };
}
