/**
 * 몹별 전투 횟수: 맵에서 만난 몹과 대장 미션에서 몇 번 이기고 졌는지 세요.
 * 교사 페이지가 '전투에서 막힌 곳'을 찾을 때 읽어요. 학생 기기에서 올라오는 값이라
 * 게임과 교사 페이지 모두 cleanBattles를 거쳐서 써요.
 */
import { MOBS } from '../../data/rpg/mobs';
import type { BattleTally } from '../../data/schema';

/** 전투 한 번을 더할 칸 */
export type BattleMark = 'won' | 'lost' | 'fled';

const MAX = 999;

/** 전투 결과를 어느 칸에 더할지 정해요. 한 판도 실행하지 않고 물러났으면 세지 않아요(null). */
export function battleMark(outcome: 'win' | 'lose' | 'timeout' | 'flee', rounds: number): BattleMark | null {
  if (outcome === 'win') return 'won';
  if (outcome === 'flee') return rounds > 0 ? 'fled' : null;
  return 'lost';
}

export function addBattle(prev: BattleTally | undefined, mark: BattleMark): BattleTally {
  const next = { ...(prev ?? { won: 0, lost: 0, fled: 0, row: 0 }) };
  next[mark] = Math.min(MAX, next[mark] + 1);
  next.row = mark === 'won' ? 0 : Math.min(MAX, next.row + 1);
  return next;
}

const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= MAX;

/** 저장의 전투 횟수에서 모양이 맞는 것만 남겨요(다른 기기·옛 저장·교사 페이지). 모르는 몹과 칸은 버려요. */
export function cleanBattles(raw: unknown): Record<string, BattleTally> {
  const out: Record<string, BattleTally> = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const id of Object.keys(MOBS)) {
    const value = (raw as Record<string, unknown>)[id];
    if (!value || typeof value !== 'object') continue;
    const { won, lost, fled, row } = value as Record<string, unknown>;
    if (!isCount(won) || !isCount(lost) || !isCount(fled) || !isCount(row) || row > lost + fled) continue;
    out[id] = { won, lost, fled, row };
  }
  return out;
}
