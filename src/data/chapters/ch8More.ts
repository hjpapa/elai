import type { Mission } from '../schema';

export const delegate = {
  id: 'ch8-p2-x1', kind: 'classify', title: 'AI에게 맡길까, 내가 할까', npc: 'keeper',
  optional: true, reward: { coins: 8 },
  data: {
    mode: 'sort', intro: '섬에 아홉 가지 일이 생겼어요.\n누가 어떻게 정하면 좋을까요?',
    groups: [
      { id: 'self', label: '내가 해요' },
      { id: 'assist', label: '도움받고 확인해요' },
      { id: 'adult', label: '어른과 함께 정해요' },
    ],
    cards: [
      { id: 'sorry', label: '친구에게 사과하는 말 쓰기', group: 'self', features: [], reason: '미안한 내 마음은 내 말로 전해요.' },
      { id: 'poster', label: '축제 포스터 문구 후보 모으기', group: 'assist', features: [], reason: '후보를 보고 행사에 맞는 말을 골라요.\n도움받은 곳도 밝혀요.' },
      { id: 'medicine', label: '아플 때 먹을 약 고르기', group: 'adult', features: [], reason: '몸에 맞는 약인지 어른과 함께\n의사나 약사에게 확인해요.' },
      { id: 'signup', label: '새 앱에 가입하며 정보 넣기', group: 'adult', features: [], reason: '어떤 정보가 어디에 쓰일지\n어른과 함께 살펴요.' },
      { id: 'book', label: '책을 읽고 든 내 생각 쓰기', group: 'self', features: [], reason: '같은 책을 읽어도 내 느낌은 달라요.' },
      { id: 'spell', label: '안내문의 맞춤법 살펴보기', group: 'assist', features: [], reason: '고친 말이 원래 뜻과 맞는지 읽고\n도움받았다고 밝혀요.' },
      { id: 'order', label: '발표 순서 아이디어 얻기', group: 'assist', features: [], reason: '제안받은 순서가 잘 이어지는지 보고\n어떤 도움을 받았는지 밝혀요.' },
      { id: 'observe', label: '실험에서 직접 본 변화 적기', group: 'self', features: [], reason: '내가 본 그대로 써야 관찰 기록이에요.' },
      { id: 'buy', label: '인터넷에서 물건 사기', group: 'adult', features: [], reason: '돈이 드는 일이니 가격과 조건을\n어른과 함께 확인해요.' },
    ],
    hint: '내 경험, 받아 볼 도움, 안전 중\n무엇이 중요한 일인지 살펴요.',
    explain: '내 생각은 내가 표현해요.\n도움받은 일도 사람이 확인해요.',
  },
} satisfies Mission;
