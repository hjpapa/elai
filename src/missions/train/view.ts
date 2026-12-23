import type { ClassificationModel, TrainData } from '../../data/schema';
import { nearestSamples, predictLabel, type TrainingReport } from './evaluate';

/** 특징 값은 1~9예요(그림판 한 변의 칸 수이고, 막대의 가장 긴 값이에요). */
export const SCALE = 9;

/** 그림판에서 예시가 놓이는 자리(%). 첫 특징은 위로, 둘째 특징은 오른쪽으로 갈수록 커요. */
export function boardSpot(features: number[]): { left: number; top: number } {
  const [rise, across] = features;
  const at = (value: number) => (value - 0.5) / SCALE * 100;
  return { left: at(across), top: 100 - at(rise) };
}

/** 그림판의 칸마다 배운 로비가 하는 대답(맨 위 줄부터) */
export function answerMap(model: ClassificationModel): (string | null)[][] {
  return Array.from({ length: SCALE }, (_, row) => Array.from({ length: SCALE }, (_, col) =>
    predictLabel(model.samples, [SCALE - row, col + 1], model.k)));
}

/** 새 예시 하나에 로비가 그렇게 답한 까닭 */
export interface TestReason {
  /** 배운 예시 가운데 답을 정한 예시의 번호(가까운 순서) */
  near: number[];
  /** 그 예시들의 이름표마다 몇 개였는지(많은 순서) */
  votes: { label: string; count: number }[];
  /** 개수가 같아서 더 가까운 쪽을 따랐는지 */
  tie: boolean;
}

export function testReason(data: TrainData, model: ClassificationModel, features: number[]): TestReason {
  const near = nearestSamples(model.samples, features, model.k);
  const votes = data.labels.map(l => ({ label: l.id, count: near.filter(n => n.label === l.id).length }))
    .filter(v => v.count > 0).sort((a, b) => b.count - a.count);
  return { near: near.map(n => n.index), votes, tie: votes.length > 1 && votes[0].count === votes[1].count };
}

/** 시험 뒤 먼저 보여 줄 새 예시: 틀린 것이 있으면 그것부터 봐요. */
export function firstToExplain(report: TrainingReport): string | null {
  return (report.rows.find(row => !row.correct) ?? report.rows[0])?.id ?? null;
}
