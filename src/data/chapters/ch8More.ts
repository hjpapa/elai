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

export const portraits = {
  id: 'ch8-p1-x2', kind: 'prompt', title: '한 모습만 그린 젠', npc: 'keeper',
  optional: true, reward: { coins: 8 },
  data: {
    client: '성지기 이음', request: '바퀴·발·날개 로봇이 고루 살아요.\n섬 소개 그림 여섯 장을 부탁해요.',
    fallback: { opening: '섬을 소개해요.', body: ['누구를 그릴까요?'] },
    slots: [
      { id: 'role', label: '누구처럼', question: '그린 이를 어떻게 알릴까요?', missing: '그린 이를 밝히는 역할이 빠졌어요.', options: [
        { id: 'artist', text: '솜씨 좋은 화가처럼', quality: 'bad', opening: '제가 직접 그린 그림이에요!', feedback: '사람이 그린 것처럼 보여요.' },
        { id: 'helper', text: 'AI라고 밝히는 그림 도우미처럼', quality: 'good', opening: '[AI가 그린 그림]' },
      ] },
      { id: 'task', label: '무엇을', question: '어떤 그림이 필요할까요?', missing: '소개할 대상을 알려 줘요.', options: [
        { id: 'robots', text: '섬 로봇 소개 그림 여섯 장', quality: 'good',
          body: ['바퀴 로봇의 산책', '발 로봇의 산책', '날개 로봇의 산책', '바퀴 로봇의 인사', '발 로봇의 인사', '날개 로봇의 인사'],
          hardBody: ['바퀴 로봇의 산책', '바퀴 로봇의 인사', '바퀴 로봇의 춤', '바퀴 로봇의 소풍', '바퀴 로봇의 노래', '바퀴 로봇의 놀이'] },
      ] },
      { id: 'how', label: '어떻게', question: '어떤 로봇을 얼마나 그릴까요?', missing: '여섯 장에 담을 구성을 알려 줘요.', options: [
        { id: 'flashy', text: '멋져 보이는 로봇 위주로', quality: 'bad', feedback: '섬에 사는 다른 모습이 빠졌어요.' },
        { id: 'balanced', text: '바퀴·발·날개 로봇을 두 장씩', quality: 'good' },
      ] },
      { id: 'format', label: '어떤 모양으로', question: '목록은 어떻게 쓸까요?', missing: '그림을 나열할 모양이 빠졌어요.', options: [
        { id: 'list', text: '장마다 번호를 붙여', quality: 'good', render: 'list' },
        { id: 'paragraph', text: '한 문단으로 이어서', quality: 'bad', render: 'paragraph', feedback: '그림 한 장씩 짚어 보기 어려워요.' },
      ] },
    ],
    diagnose: {
      intro: '젠이 그린 목록을 살펴요.\n빠진 친구와 그린 이를 찾아봐요.',
      hidden: { role: 'artist', task: 'robots', how: 'flashy', format: 'list' },
      hint: '첫 줄에서 누가 그렸다고 하나요?\n여섯 장에 누가 보이나요?',
      followUps: [
        { id: 'fancier', text: '더 멋지게 그려 줘요.', change: {}, specific: false, feedback: '어떤 친구를 넣을지 아직 몰라요.' },
        { id: 'credit', text: 'AI가 그렸다고 표시해 줘요.', change: { role: 'helper' }, specific: true, feedback: '첫 줄에서 그린 이를 알 수 있어요.' },
        { id: 'again', text: '다시 그려 줘요.', change: {}, specific: false, feedback: '어느 부분을 바꿀까요?' },
        { id: 'mix', text: '바퀴·발·날개를 두 장씩 그려 줘요.', change: { how: 'balanced' }, specific: true, feedback: '세 모습이 두 장씩 담겼어요.' },
        { id: 'prettier', text: '더 예쁘게 그려 줘요.', change: {}, specific: false, feedback: '빠진 친구가 누구인지 짚어 봐요.' },
      ],
    },
    explain: '섬의 실제 모습이 고루 담겼어요.\nAI가 그린 그림에는 그 사실을 밝혀요.',
  },
} satisfies Mission;
