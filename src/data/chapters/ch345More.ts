import type { Mission } from '../schema';

export const doubleTurn = {
  id: 'ch3-p2-x1', kind: 'blockCode', title: '양쪽으로 꺾인 길', npc: 'guide',
  optional: true, reward: { coins: 8 },
  data: {
    intro: '예전 규칙으로 먼저 길을 가 봐요.\n로비가 어디에서 길을 놓치나요?',
    grid: ['S..#G', '##...'], startDir: 'right',
    palette: ['forward', 'turnLeft', 'turnRight'], allowRepeat: true,
    allowIf: ['wallAhead', 'pathLeft', 'pathRight'], optimal: 6, maxBlocks: 6,
    initialProgram: [{ t: 'repeat', times: 9, body: [{
      t: 'if', cond: 'wallAhead', yes: [{ t: 'cmd', cmd: 'turnRight' }], no: [{ t: 'cmd', cmd: 'forward' }],
    }] }],
    hint: '오른쪽 돌기를 빼고 만약을 넣어요.\n왼쪽 길이 열렸는지 한 번 더 물어요.',
    explain: '앞이 막히면 옆길도 살펴요.\n두 번 물으면 돌 방향을 정할 수 있어요.',
  },
} satisfies Mission;

export const weatherData = {
  id: 'ch4-p1-x1', kind: 'classify', title: '필요한 데이터 고르기', npc: 'harborKeeper',
  optional: true, reward: { coins: 8 },
  data: {
    intro: '모아는 내일 배를 띄울지 정해야 해요.\n필요한 카드와 필요 없는 카드를 나눠요.',
    goal: '내일 배를 띄워도 될까요?',
    mode: 'sort',
    groups: [{ id: 'need', label: '필요해요', note: '질문에 답할 때 써요' }, { id: 'skip', label: '필요 없어요', note: '질문과 관계없어요' }],
    cards: [
      { id: 'wind', label: '내일 바람의 세기', group: 'need', features: [], reason: '센 바람은 배를 흔들 수 있어요.' },
      { id: 'letters', label: '배 이름의 글자 수', group: 'skip', features: [], reason: '이름 길이는 바다 날씨와 관계없어요.' },
      { id: 'waves', label: '내일 예상 파도 높이', group: 'need', features: [], reason: '높은 파도는 항해를 어렵게 해요.' },
      { id: 'crew', label: '선원들의 이름', group: 'skip', features: [], reason: '날씨와 관계없는 이름처럼\n필요 없는 개인 정보는 모으지 않아요.' },
      { id: 'storm', label: '바다의 천둥 예보', group: 'need', features: [], reason: '천둥 예보는 폭풍 위험을 알려 줘요.' },
      { id: 'price', label: '내일 시장의 생선값', group: 'skip', features: [], reason: '생선값은 바다의 위험을 알려 주지 않아요.' },
    ],
    hint: '바다에 나가면 무엇이 위험할까요?\n그것을 알려 주는 카드를 찾아요.',
    explain: '먼저 알고 싶은 질문을 정해요.\n그 질문에 필요한 데이터만 모아요.',
  },
} satisfies Mission;

export const waveRecords = {
  id: 'ch4-p2-x1', kind: 'classify', title: '기록으로 알 수 있는 것', npc: 'harborKeeper',
  optional: true, reward: { coins: 8 },
  data: {
    intro: '낮음 3번, 중간 2번, 높음 1번이에요.\n이 물결 기록으로 무엇을 알 수 있나요?',
    mode: 'sort',
    groups: [{ id: 'can', label: '알 수 있어요' }, { id: 'cannot', label: '알 수 없어요' }],
    // 카드 말투로 답이 드러나지 않게, 두 묶음 모두 '~는지' 두 장과 이름 꼴 한 장으로 맞춰요.
    cards: [
      { id: 'most', label: '가장 많이 기록된 물결 높이', group: 'can', features: [], reason: '낮음이 3번으로 가장 많아요.' },
      { id: 'cause', label: '물결이 낮았던 까닭', group: 'cannot', features: [], reason: '물결이 낮아진 까닭은 적혀 있지 않아요.' },
      { id: 'total', label: '물결을 모두 몇 번 기록했는지', group: 'can', features: [], reason: '3과 2와 1을 더하면 6번이에요.' },
      { id: 'metres', label: '가장 높은 물결이 몇 미터였는지', group: 'cannot', features: [], reason: '높고 낮은 정도만 적고 미터는 안 쟀어요.' },
      { id: 'difference', label: '중간이 높음보다 몇 번 많은지', group: 'can', features: [], reason: '2번에서 1번을 빼면 1번이에요.' },
      { id: 'elsewhere', label: '옆 항구의 물결은 어땠는지', group: 'cannot', features: [], reason: '이 기록에는 옆 항구의 물결이 없어요.' },
    ],
    hint: '횟수는 더하거나 견줄 수 있어요.\n까닭이나 다른 곳의 기록도 있나요?',
    explain: '기록한 횟수는 표에서 알 수 있어요.\n까닭과 다른 항구는 더 조사해야 해요.',
  },
} satisfies Mission;

export const fruitPixels = {
  id: 'ch5-p1-x1', kind: 'classify', title: '사과와 토마토 픽셀', npc: 'researcher',
  optional: true, reward: { coins: 8 },
  data: {
    intro: '두 그림 모두 숫자 1인 칸을 켜요.\n사과와 토마토가 어디서 달라질까요?',
    mode: 'pixels', groups: [],
    cards: [
      { id: 'apple', label: '사과', group: '', features: ['00100', '01110', '11111', '11111', '01110'] },
      { id: 'tomato', label: '토마토', group: '', features: ['01010', '01110', '11111', '11111', '01110'] },
    ],
    hint: '아래 네 줄을 먼저 맞춰 봐요.\n맨 윗줄에서 켤 칸을 다시 살펴요.',
    explain: '두 그림은 맨 윗줄만 달라요.\n그 줄이 두 그림을 구별하는 특징이에요.',
  },
} satisfies Mission;

export const recheckLabels = {
  id: 'ch5-p2-x1', kind: 'classify', title: '이름표 다시 보기', npc: 'researcher',
  optional: true, reward: { coins: 8 },
  data: {
    intro: '높이와 점이 1~3이면 친구예요.\n둘 다 7~9이면 장난꾸러기예요.',
    mode: 'sort',
    groups: [{ id: 'right', label: '맞게 붙었어요' }, { id: 'wrong', label: '잘못 붙었어요' }],
    cards: [
      { id: 'smallA', label: '높이 2, 점 1 → 친구', group: 'right', features: [], reason: '두 값이 모두 작아 친구가 맞아요.' },
      { id: 'largeA', label: '높이 8, 점 9 → 친구', group: 'wrong', features: [], reason: '두 값이 모두 커서 장난꾸러기예요.' },
      { id: 'largeB', label: '높이 7, 점 8 → 장난꾸러기', group: 'right', features: [], reason: '둘 다 7~9라서 이름표와 맞아요.' },
      { id: 'smallB', label: '높이 1, 점 3 → 장난꾸러기', group: 'wrong', features: [], reason: '높이와 점이 1~3이라서 친구예요.' },
      { id: 'smallC', label: '높이 3, 점 2 → 친구', group: 'right', features: [], reason: '높이도 점도 친구 범위에 들어요.' },
      { id: 'largeC', label: '높이 9, 점 7 → 친구', group: 'wrong', features: [], reason: '높이와 점을 보면 장난꾸러기여야 해요.' },
    ],
    hint: '두 숫자로 먼저 이름을 정해요.\n화살표 뒤 이름과 같은지 봐요.',
    explain: '틀린 이름표로 배우면 AI도 헷갈려요.\n학습 전에 이름표를 다시 확인해요.',
  },
} satisfies Mission;
