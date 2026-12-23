import type { FactCheckData } from '../../data/schema';
import { ABSENT, answered, NO_SOURCE, orderedClaims, type FactCheckAnswer } from './evaluate';

export type Claim = FactCheckData['claims'][number];
export type Answers = Record<string, FactCheckAnswer>;

export interface FactState {
  answers: Answers;
  /** 자료를 모두 펼쳐 읽고 문장 확인을 시작했는지 */
  started: boolean;
  /** 직접 눌러 다시 보는 문장 */
  picked: string | null;
  /** 근거 자료를 다시 고르는 중인지 */
  finding: boolean;
  /** 문장을 모두 바르게 확인하고 두 답을 비교하는 중인지 */
  comparing: boolean;
}

/** 지금 할 일: 자료 읽기 → 문장마다 근거 찾기와 비교하기 → 확인하기 → (두 답이면) 달라진 점 고르기 */
export type FactStep =
  | { kind: 'read' | 'review' | 'compare' }
  | { kind: 'find' | 'judge'; claim: Claim; number: number };

export function currentStep(data: FactCheckData, state: FactState): FactStep {
  if (!state.started) return { kind: 'read' };
  if (state.comparing) return { kind: 'compare' };
  const claims = orderedClaims(data);
  const index = claims.findIndex(claim => state.picked ? claim.id === state.picked : !answered(state.answers[claim.id]));
  if (index < 0) return { kind: 'review' };
  const claim = claims[index], source = state.answers[claim.id]?.source;
  return { kind: state.finding || !source || source === NO_SOURCE ? 'find' : 'judge', claim, number: index + 1 };
}

/** 근거를 새로 고르면 판단도 다시 해요. '어느 자료에도 없어요'를 고르면 판단까지 함께 정해져요. */
export function withSource(claim: Claim, before: FactCheckAnswer | undefined, source: string): FactCheckAnswer {
  if (source === NO_SOURCE) return { choice: claim.choices.indexOf(ABSENT), source };
  return { choice: before?.source === source ? before.choice : -1, source };
}

/** 자료와 비교할 때 고르는 판단. 자료에 없는 말은 근거를 고를 때 정해요. */
export function judgeChoices(claim: Claim): { index: number; text: string }[] {
  return claim.choices.map((text, index) => ({ index, text })).filter(choice => choice.text !== ABSENT);
}

/** 판단마다 정한 색과 모양. 판단 단추와 문장 목록이 같은 모양을 써요. */
export type Tone = 'same' | 'diff' | 'other' | 'none';
export function toneOf(claim: Claim, choice: number): Tone {
  return claim.choices[choice] === ABSENT ? 'none' : choice === 0 ? 'same' : choice === 1 ? 'diff' : 'other';
}

/** 문장 목록에 붙는 표시. 학생이 고른 대로 보여 줄 뿐, 맞는지는 말하지 않아요. */
export interface Mark { tone: Tone; text: string }

export function markOf(data: FactCheckData, claim: Claim, answer: FactCheckAnswer | undefined): Mark | null {
  if (!answer || !answered(answer)) return null;
  const { choice } = answer;
  return {
    tone: toneOf(claim, choice),
    text: data.asks ? data.tags?.[choice] ?? claim.choices[choice] : choice === 0 ? '그대로' : '고쳤어요',
  };
}

/** 답 하나에 붙은 표시를 종류마다 세요(보기 차례대로). */
export function countMarks(data: FactCheckData, ask: string, answers: Answers): { mark: Mark; count: number }[] {
  const counts = new Map<number, { mark: Mark; count: number }>();
  for (const claim of data.claims.filter(c => c.ask === ask)) {
    const answer = answers[claim.id], mark = markOf(data, claim, answer);
    if (!mark) continue;
    const seen = counts.get(answer.choice);
    if (seen) seen.count++;
    else counts.set(answer.choice, { mark, count: 1 });
  }
  return [...counts].sort(([a], [b]) => a - b).map(([, value]) => value);
}
