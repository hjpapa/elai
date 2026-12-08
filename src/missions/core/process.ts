/**
 * 생각 과정 기록: 엔진이 세는 도구와, 저장에서 읽을 때 모양을 확인하는 도구예요.
 * 기록은 학생 기기에서 올라오니 교사 페이지와 게임 모두 cleanProcess를 거쳐서 써요.
 */
import type { CodeOutcome, ProcessRecord, Tally } from '../../data/schema';

/** 블록 퍼즐 결과로 받는 값(저장에서 읽을 때 확인해요) */
export const CODE_OUTCOMES: readonly CodeOutcome[] = ['success', 'wrongPaint', 'bump', 'notReached', 'missingGems', 'tooLong'];

export const emptyTally = (): Tally => ({ right: 0, total: 0 });

/** 센 결과를 더해요(right ≤ total). */
export function addTally(t: Tally, right: number, total: number): void {
  t.right += right;
  t.total += total;
}

/** 미션 id 모양(소문자·숫자·붙임표). __proto__ 같은 이름은 받지 않아요. */
const MISSION_ID = /^[a-z0-9-]{1,40}$/;
const MAX = 999;

const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= MAX;

function cleanTally(raw: unknown): Tally | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const { right, total } = raw as Record<string, unknown>;
  return isCount(right) && isCount(total) && right <= total ? { right, total } : null;
}

function cleanRecord(raw: unknown): ProcessRecord | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.at !== 'string' || !r.at || r.at.length > 40) return null;
  const base = r.replay === true ? { at: r.at, replay: true as const } : { at: r.at };
  const { pickTries, asks, causeTries, fixes, vague, checks } = r;
  if (r.kind === 'criteria') {
    const predicted = cleanTally(r.predicted);
    const checked = cleanTally(r.checked);
    if (!isCount(pickTries) || !isCount(asks) || !predicted || !checked) return null;
    return { kind: 'criteria', pickTries, asks, predicted, checked, ...base };
  }
  if (r.kind === 'diagnose') {
    if (!isCount(causeTries) || !isCount(fixes) || !isCount(vague) || vague > fixes) return null;
    return { kind: 'diagnose', causeTries, fixes, vague, ...base };
  }
  if (r.kind === 'factCheck') {
    const first = cleanTally(r.first);
    const unsupported = cleanTally(r.unsupported);
    if (!isCount(checks) || !first || !unsupported || unsupported.total > first.total) return null;
    return { kind: 'factCheck', checks, first, unsupported, ...base };
  }
  if (r.kind === 'code') {
    const { runs, stepRuns, first, blocks, optimal, ranFirst } = r;
    if (!isCount(runs) || !isCount(stepRuns) || runs + stepRuns < 1 || !CODE_OUTCOMES.includes(first as CodeOutcome)) return null;
    if (!isCount(blocks) || blocks < 1 || !isCount(optimal) || optimal < 1 || (ranFirst !== undefined && typeof ranFirst !== 'boolean')) return null;
    const code = { kind: 'code' as const, runs, stepRuns, first: first as CodeOutcome, blocks, optimal };
    return typeof ranFirst === 'boolean' ? { ...code, ranFirst, ...base } : { ...code, ...base };
  }
  if (r.kind === 'clarify') {
    const { questions, extra, privacy, reset } = r;
    if (!isCount(questions) || !isCount(extra) || extra > questions || !isCount(privacy) || typeof reset !== 'boolean') return null;
    return { kind: 'clarify', questions, extra, privacy, reset, ...base };
  }
  return null;
}

/** 저장의 과정 기록에서 모양이 맞는 것만 남겨요(다른 기기·옛 저장·교사 페이지). 모르는 칸은 버려요. */
export function cleanProcess(raw: unknown): Record<string, ProcessRecord> {
  const out: Record<string, ProcessRecord> = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [id, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!MISSION_ID.test(id)) continue;
    const rec = cleanRecord(value);
    if (rec) out[id] = rec;
  }
  return out;
}
