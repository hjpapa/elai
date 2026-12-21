import type { PromptCriterion, PromptData } from '../../data/schema';
import { clarifyState, type PromptOutcome } from './evaluate';

/** 예상은 주문서를 보고, 확인은 나온 답을 보고 해요. ×도 표시를 마친 것으로 세요. */
export function markHint(
  cards: readonly PromptCriterion[], marks: Readonly<Record<string, boolean | undefined>>, stage: 'predict' | 'check',
): string {
  const index = cards.findIndex(c => marks[c.id] === undefined);
  if (index < 0) return '';
  return stage === 'predict'
    ? `예상 ${index + 1}번째가 비었어요.\n주문서를 보고 ○나 ×를 골라요.`
    : `확인 ${index + 1}번째가 비었어요.\n젠의 답을 보고 ○나 ×를 골라요.`;
}

export function clarifyHint(data: PromptData, picked: readonly string[]): string {
  const { missing, full } = clarifyState(data, picked);
  if (!missing.length) return '';
  if (full) return '질문 기회를 다 썼어요.\n‘질문 다시 하기’를 눌러요.';
  return `그림에 필요한 답이 ${missing.length}개 더 있어요.\n그림 속 모습이 바뀔 질문을 골라요.`;
}

/** 고른 내용 대신 칸 이름만 짚어 줘요. */
export function promptRetryHint(data: PromptData, outcome: PromptOutcome): string {
  const issue = outcome.issues.find(i => i.kind === 'privacy')
    ?? outcome.issues.find(i => i.kind === 'missing')
    ?? outcome.issues.find(i => i.kind === 'bad') ?? outcome.issues[0];
  const label = issue?.slot === 'example' ? data.examples?.label : data.slots.find(s => s.id === issue?.slot)?.label;
  if (!issue || !label) return '의뢰의 조건과 달라요.\n주문서를 고쳐 다시 부탁해요.';
  if (issue.kind === 'privacy') return `‘${label}’ 칸을 살펴봐요.\n개인정보가 없는 칩으로 바꿔요.`;
  if (issue.kind === 'missing') return `‘${label}’ 칸이 비었어요.\n의뢰문과 어울리는 칩을 골라요.`;
  return `‘${label}’ 칸을 먼저 봐요.\n고른 칩이 의뢰와 어울리나요?`;
}
