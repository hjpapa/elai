import type { NextWordData } from '../../data/schema';
import { contextWords, nextWords, nextWordViews } from './evaluate';

interface WordState {
  active: number;
  stories: Record<string, string[]>;
  answer: number | null;
  sampleAnswer: number | null;
  attempts: number;
}

/** 확인 전에는 남은 일만 알려 줘요. 고른 답이 맞는지는 제출했을 때만 짚어요. */
export function nextWordHint(data: NextWordData, state: WordState, submitted = false): string {
  const views = nextWordViews(data);
  const { active, stories, answer, sampleAnswer, attempts } = state;
  const unfinished = views.filter(v => (stories[v.id]?.length ?? 0) <= data.steps);
  const view = unfinished.find(v => v.id === views[active]?.id) ?? unfinished[0];
  if (view) {
    const words = stories[view.id] ?? [data.start];
    const remaining = data.steps + 1 - words.length;
    if (view !== views[active]) return `‘${view.label}’ 탭을 눌러요.\n낱말 ${remaining}개를 더 이어 봐요.`;
    const candidates = nextWords(view.corpus.sentences, contextWords(words, view.window));
    if (!candidates.length) return '여기서 더 이을 말이 없어요.\n‘문장 다시 잇기’를 눌러요.';
    if (attempts >= 3 && words.length === 1) {
      return `이 탭에서는 ‘${candidates[0].word}’부터\n골라서 문장을 이어 봐요.`;
    }
    return `이 탭은 낱말 ${remaining}개가 남았어요.\n막대 위의 낱말을 골라요.`;
  }
  if (answer === null) return '두 탭의 문장을 다 이었어요.\n‘문장 다시 잇기’ 아래 답을 골라요.';
  if (data.samples && sampleAnswer === null) return '젠의 답에서 밑줄을 찾아요.\n그 아래 질문에도 답해요.';
  if (submitted && answer === data.question.answer && data.samples && sampleAnswer !== data.samples.question.answer) {
    return '젠의 답에서 밑줄 친 낱말과\n다른 낱말의 비율을 비교해요.';
  }
  return data.hint;
}
