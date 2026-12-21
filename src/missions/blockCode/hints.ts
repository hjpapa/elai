import type { Block, BlockCodeData } from '../../data/schema';
import type { GridEnv, GridOutcome } from '../core/gridEnv';
import { countBlocks, hasIf } from '../core/interpreter';

/** 방금 끝난 실행만 보고 다음에 살펴볼 곳을 짚어요. 반복 안에서는 블록 번호와 걸음 수가 달라요. */
export function blockFailureHint(
  data: BlockCodeData, program: Block[], env: GridEnv, outcome: Exclude<GridOutcome, 'success'>,
): string {
  const steps = env.frames.length;
  const last = env.frames[steps - 1];
  if (outcome === 'tooLong') return '너무 오래 반복했어요.\n반복 안에 또 반복이 있나요?';
  if (outcome === 'bump') {
    // 막힌 지형 외에 이동이 멈추는 곳은 빨간 신호뿐이에요.
    if (data.allowIf?.includes('signalRed') && !env.test('wallAhead')) return `${steps}번째에 빨간불을 만났어요.\n빨강일 때 ‘쉬기’가 있나요?`;
    const where = `${steps}번째 걸음에서 막혔어요.`;
    if (data.allowIf?.includes('wallAhead')) return `${where}\n막혔을 때도 ‘앞으로’ 가나요?`;
    if (env.frames[steps - 2]?.event === 'turn') return `${where}\n바로 전 돌기 방향을 살펴봐요.`;
    if (program[Number(last.path.split('.')[0])]?.t === 'repeat') return `${where}\n반복 안의 이동 순서를 살펴봐요.`;
    return `${where}\n‘한 단계씩’ 눌러 앞길을 봐요.`;
  }
  if (!steps) {
    if (hasIf(program)) {
      if (env.test('signalRed')) return '출발할 때 앞 신호는 빨강이에요.\n‘만약’ 안에 동작이 있나요?';
      return '실행된 동작이 없어요.\n‘만약’과 ‘아니면’ 안을 봐요.';
    }
    return '반복 안에 동작이 없어요.\n안쪽 빈칸을 눌러 블록을 넣어요.';
  }
  if (outcome === 'wrongPaint') {
    const extra = env.frames.findIndex(f => !env.paintTarget.has(`${f.x},${f.y}`));
    if (extra >= 0) return `${extra + 1}번째에 점선 밖을 칠했어요.\n그때 어느 쪽으로 갔나요?`;
    return `점선 ${env.paintTarget.size - env.painted.size}칸이 남았어요.\n남은 무늬가 몇 번 되풀이되나요?`;
  }
  if (outcome === 'missingGems') return `보석 ${env.gems.size - env.collected.size}개가 남았어요.\n깃발보다 먼저 보석을 지나가요.`;
  if (last.event === 'turn') return '돌기는 방향만 바꿔요.\n화살표 앞에 길이 있나요?';
  if (data.allowIf?.includes('signalRed') && last.event === 'none') {
    return '마지막에 쉬었어요.\n초록불일 때 갈 블록이 있나요?';
  }
  if (program.some(b => b.t === 'repeat')) {
    if (data.palette.includes('wait')) return '깃발에 닿기 전에 멈췄어요.\n쉰 횟수도 함께 세었나요?';
    if (data.palette.includes('turnRight')) return '깃발에 닿기 전에 멈췄어요.\n돌기도 한 걸음으로 세었나요?';
    return '깃발까지 몇 칸 남았나요?\n한 묶음의 걸음 수를 세어 봐요.';
  }
  if (data.maxBlocks && countBlocks(program) >= data.maxBlocks) {
    return data.allowRepeat
      ? '블록을 다 썼어요.\n같은 움직임을 반복으로 묶어 봐요.'
      : '블록을 다 썼어요.\n더 짧은 길이 있는지 찾아봐요.';
  }
  return '아직 깃발에 닿지 않았어요.\n로비 옆에서 이어진 길을 찾아봐요.';
}
