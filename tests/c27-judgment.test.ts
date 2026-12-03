import { expect, it } from 'vitest';
import { successMessage } from '../src/missions/prompt/PromptMission';

it('되묻기로 줄어든 별의 이유를 보여 주고 다른 성공 문구를 보존해요', () => {
  expect(successMessage(3, '개인정보 질문')).toContain('별이 줄었어요.\n개인정보 질문');
  expect(successMessage(3)).toBe('완벽한 주문서예요! 의뢰인이 아주 좋아해요.');
  expect(successMessage(2)).toBe('의뢰는 해결했어요. 젠의 설명을 보고 더 고쳐 볼까요?');
});
