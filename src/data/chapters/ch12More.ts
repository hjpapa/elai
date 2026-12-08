import type { Mission } from '../schema';

export const gimbap = {
  id: 'ch1-p2-x1', kind: 'sequence', title: '김밥 순서도', npc: 'chef',
  optional: true, reward: { coins: 8 },
  data: {
    intro: '보리와 김밥을 만들어요.\n김밥이 되는 차례로 놓아 봐요.',
    steps: ['김 한 장을 펼쳐요', '김 위에 밥을 얇게 펴요', '밥 위에 속재료를 올려요', '속재료를 넣은 김을 말아요', '만 김밥을 한 입 크기로 썰어요', '썬 김밥을 접시에 담아요'],
    display: 'flowchart',
    hint: '밥을 어디에 펼까요?\n속에 넣을 재료는 어디에 놓을까요?',
    explain: '앞에서 만든 걸 다음에 써요.\n그래서 차례를 지켜야 해요.',
  },
} satisfies Mission;
