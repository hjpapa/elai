import type { ClassificationModel, TrainData, TrainTrial, TrainingSample } from '../../data/schema';

function validVector(values: number[]): boolean {
  return values.length > 0 && values.every(Number.isFinite);
}
/** 새 특징과 가까운 순서로 고른 예시 k개. 거리가 같으면 이름표, 처음 순서로 정해요. */
export function nearestSamples(samples: TrainingSample[], features: number[], k: number): { index: number; label: string; distance: number }[] {
  return samples.map((s, index) => ({ index, label: s.label, distance: s.features.reduce((n, v, i) => n + (v - features[i]) ** 2, 0) }))
    .sort((a, b) => a.distance - b.distance || a.label.localeCompare(b.label)).slice(0, k);
}
/** 작은 수치 격자의 가까운 이웃 투표. 동률은 총거리, 이름표 순서로 정해요. */
export function predictLabel(samples: TrainingSample[], features: number[], k = 3): string | null {
  if (!validVector(features) || !samples.length || !Number.isInteger(k) || k < 1 || samples.some(s => !s.label || !validVector(s.features) || s.features.length !== features.length)) return null;
  const votes = new Map<string, { count: number; distance: number }>();
  for (const row of nearestSamples(samples, features, k)) { const vote = votes.get(row.label) ?? { count: 0, distance: 0 }; vote.count++; vote.distance += row.distance; votes.set(row.label, vote); }
  return [...votes].sort((a, b) => b[1].count - a[1].count || a[1].distance - b[1].distance || a[0].localeCompare(b[0]))[0]?.[0] ?? null;
}
export interface TrainingReport {
  accuracy: number;
  rows: { id: string; expected: string; predicted: string | null; correct: boolean }[];
  success: boolean;
}
/** 학습할 때의 입력을 복사해요. 이름표/선택을 바꾸면 다시 학습해야 해요. */
export function trainSelection(data: TrainData, selected: Record<string, string>): ClassificationModel | null {
  const ids = Object.keys(selected), labels = new Set(data.labels.map(l => l.id));
  if (!ids.length || !Number.isInteger(data.k) || data.k < 1 || ids.some(id => !data.examples.some(s => s.id === id) || !labels.has(selected[id]))) return null;
  const samples = data.examples.filter(s => idIn(selected, s.id)).map(s => ({ features: [...s.features], label: selected[s.id] }));
  if (samples.some(s => !validVector(s.features) || s.features.length !== data.features.length)) return null;
  return { samples, k: data.k };
}
function idIn(selected: Record<string, string>, id: string): boolean { return Object.hasOwn(selected, id); }
/** 이번에 가르칠 예시 가운데 아직 이름표가 없는 첫 번째 자리(없으면 -1) */
export function firstUnlabelled(data: TrainData, selected: Record<string, string>): number {
  return data.examples.findIndex(s => idIn(selected, s.id) && !selected[s.id]);
}
/** 이번에 가르칠 예시 가운데 이름표가 틀린 첫 번째 자리(없으면 -1). 시험한 뒤에만 알려 줘요. */
export function firstMislabelled(data: TrainData, selected: Record<string, string>): number {
  return data.examples.findIndex(s => idIn(selected, s.id) && selected[s.id] !== s.label);
}
export function evaluateTraining(data: TrainData, model: ClassificationModel | null, selected: Record<string, string>): TrainingReport {
  const rows = data.tests.map(test => { const predicted = model ? predictLabel(model.samples, test.features, model.k) : null; return { id: test.id, expected: test.label, predicted, correct: predicted === test.label }; });
  const accuracy = rows.length ? rows.filter(row => row.correct).length / rows.length : 0;
  const snapshot = trainSelection(data, selected);
  const matchingSnapshot = snapshot && model && JSON.stringify(snapshot) === JSON.stringify(model);
  const correctLabels = data.examples.filter(s => idIn(selected, s.id)).every(s => selected[s.id] === s.label);
  return { rows, accuracy, success: !!matchingSnapshot && correctLabels && rows.length > 0 && (model?.samples.length ?? 0) >= data.minExamples && accuracy >= data.threshold };
}

export interface ComparisonResult {
  id: string;
  model: ClassificationModel;
  report: TrainingReport;
}

/** 이름표가 바뀐 예시로 학습한 시험 결과만 지워요. 그 예시를 쓰지 않은 시험은 그대로 남아요. */
export function trialsAfterLabelChange(data: TrainData, results: ComparisonResult[], exampleId: string): ComparisonResult[] {
  const trials = data.comparison?.trials ?? [];
  return results.filter(result => !trials.find(trial => trial.id === result.id)?.examples.includes(exampleId));
}

/** 아직 시험하지 않은 묶음. 마지막 묶음은 합격해야 마친 것으로 봐요. */
export function remainingTrials(data: TrainData, results: ComparisonResult[]): TrainTrial[] {
  const rule = data.comparison;
  return rule ? rule.trials.filter(trial => !results.some(result =>
    result.id === trial.id && (trial.id !== rule.finalTrial || result.report.success))) : [];
}

export function evaluateComparison(data: TrainData, results: ComparisonResult[], answer: number | null): boolean {
  const rule = data.comparison;
  if (!rule) return true;
  if (answer !== rule.answer) return false;
  return rule.trials.every(trial => {
    const result = results.find(r => r.id === trial.id);
    if (!result || !Number.isFinite(result.report.accuracy)) return false;
    if (result.model.samples.length !== trial.examples.length) return false;
    const correct = data.tests.filter(sample => predictLabel(result.model.samples, sample.features, data.k) === sample.label);
    if (result.report.accuracy !== correct.length / data.tests.length) return false;
    return trial.id !== rule.finalTrial || result.report.success && result.report.accuracy >= data.threshold;
  });
}
