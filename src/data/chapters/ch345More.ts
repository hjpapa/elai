import type { Mission } from '../schema';

export const doubleTurn = {
  id: 'ch3-p2-x1', kind: 'blockCode', title: '양쪽으로 꺾인 길', npc: 'guide',
  optional: true, reward: { coins: 8 },
  data: {
    intro: '예전 규칙으로 먼저 길을 가 봐요.\n로비가 어디에서 길을 놓치나요?',
    grid: ['S..', '##.', '#..', '#G#'], startDir: 'right',
    palette: ['forward', 'turnLeft', 'turnRight'], allowRepeat: true,
    allowIf: ['wallAhead', 'pathLeft', 'pathRight'], optimal: 6, maxBlocks: 6,
    initialProgram: [{ t: 'repeat', times: 9, body: [{
      t: 'if', cond: 'wallAhead', yes: [{ t: 'cmd', cmd: 'turnRight' }], no: [{ t: 'cmd', cmd: 'forward' }],
    }] }],
    hint: '오른쪽 돌기를 빼고 만약을 넣어요.\n왼쪽 길이 열렸는지 한 번 더 물어요.',
    explain: '앞이 막히면 옆길도 살펴요.\n두 번 물으면 돌 방향을 정할 수 있어요.',
  },
} satisfies Mission;
