import type { FactCheckData } from '../../data/schema';
import { josa } from '../../ui/dom';
import { allowsNone, claimRight, orderedClaims, wrongPart } from './evaluate';
import type { Answers, Claim, FactStep } from './view';

export interface FactHintState {
  step: FactStep;
  answers: Answers;
  read: readonly string[];
  /** 확인한 뒤 아직 아무것도 바꾸지 않았는지. 이때만 틀린 곳을 짚어요. */
  submitted: boolean;
}

/** 문장의 낱말이 나오는 자료를 찾게 해요. */
function lookHint(claim: Claim): string {
  return claim.look ? `‘${claim.look}’${josa(claim.look, '이', '가').slice(claim.look.length)} 나오는 자료가 있나요?` : '문장과 같은 낱말을 찾아봐요.';
}
/** 자료와 비교할 때 무엇을 볼지 알려 줘요. */
function judgeHint(data: FactCheckData): string {
  return data.asks ? data.hint.split('\n')[0] : '자료에 적힌 대로인지 살펴봐요.';
}

/** 지금 할 일을 하나 알려 줘요. 판단이 맞는지는 확인한 뒤에만 말해요. */
export function factCheckHint(data: FactCheckData, { step, answers, read, submitted }: FactHintState): string {
  const unread = data.sources.filter(s => !read.includes(s.id)).length;
  if (unread === data.sources.length) return '먼저 자료를 눌러 펼쳐 봐요.\n무엇이 적혀 있는지 읽어 봐요.';
  if (unread) return `안 읽은 자료가 ${unread}장 있어요.\n${allowsNone(data) ? '다 읽어야 없는 말도 알 수 있어요.' : '모두 펼쳐서 읽어 봐요.'}`;
  if (submitted) {
    const claims = orderedClaims(data), index = claims.findIndex(c => !claimRight(data, c, answers[c.id], read));
    if (index >= 0) return wrongPart(data, claims[index], answers[claims[index].id], read) === 'source'
      ? `문장 ${index + 1}의 자료를 다시 골라요.\n${lookHint(claims[index])}`
      : `문장 ${index + 1}의 말을 다시 비교해 봐요.\n${judgeHint(data)}`;
    if (step.kind === 'compare') return '고른 말이 맞는지 다시 봐요.\n둘째 답의 문장을 하나씩 읽어요.';
  }
  switch (step.kind) {
    case 'read': return '자료를 모두 펼쳤어요.\n다 읽었으면 문장을 확인해요.';
    case 'find': return `${lookHint(step.claim)}\n자료마다 하나씩 찾아봐요.`;
    case 'judge': return `문장과 자료를 번갈아 읽어요.\n${judgeHint(data)}`;
    case 'review': return data.hint;
    case 'compare': return '두 답에 붙은 표시를 비교해 봐요.\n둘째 답의 문장도 다시 읽어요.';
  }
}
