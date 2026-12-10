import type { Mission } from '../schema';

export const gimbap = {
  id: 'ch1-p2-x1', kind: 'sequence', title: '김밥 순서도', npc: 'chef',
  optional: true, reward: { coins: 8 },
  data: {
    intro: '보리와 김밥을 만들어요.\n김밥이 되는 차례로 놓아 봐요.',
    steps: ['김 한 장을 펼쳐요', '김 위에 밥을 얇게 펴요', '밥 위에 속재료를 올려요', '속재료를 넣은 김을 말아요', '김밥을 한 입 크기로 썰어요', '썬 김밥을 접시에 담아요'],
    display: 'flowchart',
    hint: '밥을 어디에 펼까요?\n속에 넣을 재료는 어디에 놓을까요?',
    explain: '앞에서 만든 걸 다음에 써요.\n그래서 차례를 지켜야 해요.',
  },
} satisfies Mission;

export const twoBugs = {
  id: 'ch1-p3-x1', kind: 'blockCode', title: '버그 두 개', npc: 'ranger',
  optional: true, reward: { coins: 8 },
  data: {
    intro: '다리를 건너는 로비의 블록에\n버그가 두 개 숨어 있어요.',
    grid: ['S..#', '##.#', '#..#', '#.##', '#..G'], startDir: 'right',
    palette: ['forward', 'turnLeft', 'turnRight'], optimal: 13,
    initialProgram: [
      { t: 'cmd', cmd: 'forward' },
      { t: 'cmd', cmd: 'forward' },
      { t: 'cmd', cmd: 'turnRight' },
      { t: 'cmd', cmd: 'forward' },
      { t: 'cmd', cmd: 'forward' },
      { t: 'cmd', cmd: 'turnRight' },
      { t: 'cmd', cmd: 'forward' },
      { t: 'cmd', cmd: 'turnRight' },
      { t: 'cmd', cmd: 'forward' },
      { t: 'cmd', cmd: 'forward' },
      { t: 'cmd', cmd: 'turnLeft' },
      { t: 'cmd', cmd: 'forward' },
    ],
    hint: '한 단계씩 실행해 봐요.\n한 곳을 고치면 다시 실행해요.',
    explain: '도는 방향과 걸음 수를 살펴요.\n다시 실행하면 남은 버그가 보여요.',
  },
} satisfies Mission;

export const gemTrail = {
  id: 'ch2-p1-x1', kind: 'blockCode', title: '세 걸음 보석 길', npc: 'explorer',
  optional: true, reward: { coins: 8 },
  data: {
    intro: '하루와 보석 길을 따라가요.\n보석을 모두 줍고 깃발로 가요.',
    grid: ['######G', '####.*.', '##.*.##', 'S*.####'],
    palette: ['up', 'down', 'left', 'right'], mustCollect: true, optimal: 9,
    hint: '오른쪽으로 몇 칸 가서 위로 오를까요?\n그 세 걸음이 되풀이돼요.',
    explain: '오른쪽 두 칸과 위 한 칸이\n한 묶음이에요. 세 번 되풀이해요.',
  },
} satisfies Mission;

export const brokenRepeat = {
  id: 'ch2-p2-x1', kind: 'blockCode', title: '고장 난 반복', npc: 'explorer',
  optional: true, reward: { coins: 8 },
  data: {
    intro: '반복 블록이 고장 났어요.\n안쪽 순서와 횟수가 틀렸어요.',
    grid: ['S######', '...####', '##...##', '####..G'],
    palette: ['up', 'down', 'left', 'right'], allowRepeat: true, optimal: 4, maxBlocks: 5,
    initialProgram: [{ t: 'repeat', times: 2, body: [
      { t: 'cmd', cmd: 'right' }, { t: 'cmd', cmd: 'down' }, { t: 'cmd', cmd: 'right' },
    ] }],
    hint: '한 단계씩 움직여 봐요.\n첫걸음과 끝에 멈춘 칸을 살펴요.',
    explain: '안쪽 순서가 맞아도 횟수가 적으면\n깃발까지 가지 못해요.',
  },
} satisfies Mission;

export const twoRepeats = {
  id: 'ch2-p3-x1', kind: 'blockCode', title: '두 반복 벽화', npc: 'explorer',
  optional: true, reward: { coins: 8 },
  data: {
    intro: '계단 끝에 곧은 길이 이어져요.\n점선 칸을 모두 칠해요.',
    grid: ['S.#####', '#..####', '##..###', '###....'],
    paint: ['xx.....', '.xx....', '..xx...', '...xxxx'],
    palette: ['up', 'down', 'left', 'right'], allowRepeat: true, optimal: 5, maxBlocks: 5,
    hint: '무늬를 두 부분으로 나눠 봐요.\n각 부분에서 어떤 걸음이 되풀이될까요?',
    explain: '계단과 곧은 길의 걸음이 달라요.\n각각 묶어 차례로 반복해요.',
  },
} satisfies Mission;

export const shortcut = {
  id: 'ch1-p1-x1', kind: 'blockCode', title: '지름길 찾기', npc: 'ranger',
  optional: true, reward: { coins: 8 },
  data: {
    intro: '깃발까지 두 길이 있어요.\n블록 여덟 개 안으로 가 봐요.',
    grid: ['S....', '.###.', '.#...', '.#G##', '...##'],
    palette: ['up', 'down', 'left', 'right'], optimal: 7, maxBlocks: 8,
    hint: '각 길을 손가락으로 따라가며\n몇 칸인지 세어 봐요.',
    explain: '같은 깃발에 닿아도\n가는 길에 따라 걸음 수가 달라요.',
  },
} satisfies Mission;
