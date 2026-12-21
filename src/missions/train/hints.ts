import type { TrainData } from '../../data/schema';
import { josa } from '../../ui/dom';
import type { ComparisonResult, TrainingReport } from './evaluate';

interface TrainingState {
  choices: Record<string, string>;
  learned: boolean;
  report: TrainingReport | null;
  trials: ComparisonResult[];
  trialId?: string;
  answer: number | null;
  attempts: number;
  requested?: boolean;
}

/** 작은 묶음의 낮은 정확도도 비교에 쓸 수 있어요. 마지막 묶음만 합격이 필요해요. */
export function trainingHint(data: TrainData, state: TrainingState): string {
  const { choices, learned, report, trials, trialId, answer, attempts } = state;
  const rule = data.comparison;
  if (rule) {
    const remaining = rule.trials.filter(trial => !trials.some(result =>
      result.id === trial.id && (trial.id !== rule.finalTrial || result.report.success)));
    if (!remaining.length) {
      if (answer === rule.answer) return '비교를 마쳤어요!\n‘학습 결과 저장’을 눌러요.';
      return answer === null ? '모든 시험을 마쳤어요.\n막대를 비교하고 답을 골라요.'
        : '긴 막대일수록 더 잘 맞혔어요.\n무엇을 바꿨는지 다시 살펴봐요.';
    }
    if (!remaining.some(trial => trial.id === trialId)) {
      const { label } = remaining[0];
      return `‘${label}’${josa(label, '을', '를').slice(label.length)} 눌러요.\n다시 학습하고 시험해요.`;
    }
  } else if (report?.success) {
    return '새 예시를 잘 구별했어요!\n‘학습 결과 저장’을 눌러요.';
  }
  const count = Object.keys(choices).length;
  if (!rule && count < data.minExamples) {
    return `예시를 ${count}개 골랐어요.\n${data.minExamples - count}개 더 골라서 학습해요.`;
  }
  const missing = data.examples.findIndex(e => Object.hasOwn(choices, e.id) && !choices[e.id]);
  const clue = state.requested || attempts >= 2 ? data.hint.split('\n')[0] : '위의 두 숫자를 비교해 봐요.';
  if (missing !== -1) {
    return `예시 ${missing + 1}의 이름표를 골라요.\n${clue}`;
  }
  if (!learned) return '‘학습하기’를 먼저 눌러요.\n그다음 ‘새 예시로 시험’을 눌러요.';
  if (!report) return '학습을 마쳤어요.\n‘새 예시로 시험’을 눌러요.';
  if (!data.presetLabels) {
    const wrong = data.examples.findIndex(e => Object.hasOwn(choices, e.id) && choices[e.id] !== e.label);
    if (wrong === 0 && attempts >= 3) {
      const first = data.labels.find(l => l.id === data.examples[0].label);
      if (first) return `첫 이름표는 ‘${first.label}’예요.\n고친 뒤 다시 학습해요.`;
    }
    if (wrong !== -1) return `예시 ${wrong + 1}의 이름표를 살펴봐요.\n${clue}`;
  }
  return data.hint;
}
