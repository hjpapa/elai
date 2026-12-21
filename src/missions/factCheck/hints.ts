import type { FactCheckData } from '../../data/schema';
import { claimRight, NO_SOURCE, type FactCheckAnswer } from './evaluate';

/** 확인 전에는 빈칸과 읽은 자료만 살펴요. 판단이 맞는지는 제출했을 때만 짚어요. */
export function factCheckHint(
  data: FactCheckData, answers: Record<string, FactCheckAnswer>, read: readonly string[],
  comparison: number | null, submitted: boolean,
): string {
  const unread = data.sources.filter(s => !read.includes(s.id)).length;
  if (unread === data.sources.length) return '먼저 자료 카드를 열어 봐요.\n문장과 같은 낱말을 찾아봐요.';
  if (unread && data.claims.some(c => c.source === NO_SOURCE)) {
    return `안 읽은 자료가 ${unread}개 있어요.\n다 읽어야 없는 말도 고를 수 있어요.`;
  }

  // 화면처럼 부탁별로 묶어서 번호를 매겨요.
  const claims = data.asks?.flatMap(ask => data.claims.filter(c => c.ask === ask.id)) ?? data.claims;
  for (const [i, claim] of claims.entries()) {
    const answer = answers[claim.id];
    const label = `문장 ${i + 1}`;
    if (!answer || answer.choice < 0) return `${label}의 판단이 비었어요.\n자료와 견주어 먼저 골라요.`;
    if (!answer.source) return `${label}의 근거가 비었어요.\n어떤 자료를 보고 판단했나요?`;
    if (answer.source !== NO_SOURCE && !read.includes(answer.source)) {
      return `${label}에서 고른 자료를\n위에서 열어 직접 읽어 봐요.`;
    }
  }
  if (data.compare && comparison === null) return '마지막 비교 질문이 남았어요.\n두 부탁에서 달라진 말을 찾아요.';
  if (!submitted) return data.hint;

  const index = claims.findIndex(c => !claimRight(data, c, answers[c.id], read));
  if (index < 0) return data.compare
    ? '마지막 비교를 다시 살펴봐요.\n두 답에서 빠지거나 바뀐 말은요?'
    : data.hint;
  const label = `문장 ${index + 1}`;
  if (claims[index].visual) return `${label}의 그림 설명을 봐요.\n고른 자료가 그 그림의 기록인가요?`;
  if (data.asks) return `${label}의 뜻을 다시 살펴봐요.\n다른 말과 아예 없는 말을 가려요.`;
  return `${label}의 근거를 다시 읽어요.\n고른 판단과 같은 뜻인가요?`;
}
