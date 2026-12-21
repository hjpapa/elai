import { describe, expect, it } from 'vitest';
import { getMission } from '../src/data/chapters';
import type { Block, BlockCodeData, Cmd } from '../src/data/schema';
import { blockFailureHint } from '../src/missions/blockCode/hints';
import { GridEnv } from '../src/missions/core/gridEnv';
import { run } from '../src/missions/core/interpreter';

const cmd = (cmd: Cmd): Block => ({ t: 'cmd', cmd });
const repeat = (times: number, ...body: Block[]): Block => ({ t: 'repeat', times, body });

function puzzle(id: string): BlockCodeData {
  const m = getMission(id)?.mission;
  if (m?.kind !== 'blockCode' || !m.data) throw new Error(id);
  return m.data;
}

function hint(data: BlockCodeData, program = data.initialProgram ?? []): string {
  const env = new GridEnv(data);
  const { truncated } = run(program, env);
  const outcome = env.outcome(truncated);
  if (outcome === 'success') throw new Error('실패하는 프로그램이 필요해요.');
  const text = blockFailureHint(data, program, env, outcome);
  expect(text.split('\n')).toHaveLength(2);
  for (const line of text.split('\n')) expect(line.length).toBeLessThanOrEqual(22);
  return text;
}

describe('블록 미션의 실행 결과에 맞는 안내', () => {
  it('버그 두 개에서 처음 부딪히기 바로 전의 돌기만 짚어요', () => {
    const text = hint(puzzle('ch1-p3-x1'));
    expect(text).toContain('9번째');
    expect(text).toContain('돌기 방향');
    expect(text).not.toContain('왼쪽');
  });

  it('빈 반복과 블록 수 제한, 짧은 반복을 구별해요', () => {
    const data = puzzle('ch2-p2-m1');
    expect(hint(data, [repeat(2)])).toContain('빈칸');
    expect(hint(data, [cmd('right'), cmd('right')])).toContain('반복으로 묶어');
    expect(hint(data, [repeat(2, cmd('right'))])).toContain('한 묶음');
    expect(hint(puzzle('ch2-p2-x1'))).toContain('반복 안의 이동 순서');
  });

  it('벽화는 시작 칸과 이미 칠한 칸을 빼고 남은 수를 알려 줘요', () => {
    const data = puzzle('ch2-p3-m1');
    expect(hint(data, [cmd('right'), cmd('left')])).toContain('7칸');
    expect(hint({ ...data, grid: ['S..'], paint: ['x.x'] }, [cmd('right')])).toContain('1번째에 점선 밖');
  });

  it('깃발에 먼저 도착하면 남은 보석 수를 짚어요', () => {
    expect(hint({ ...puzzle('ch2-p1-m1'), grid: ['SG*'] }, [cmd('right')])).toContain('보석 1개');
  });

  it('실제 신호와 벽, 아무 동작도 하지 않은 조건을 구별해요', () => {
    const signal = puzzle('ch3-p1-m1');
    expect(hint(signal, [cmd('forward')])).toContain('쉬기');
    expect(hint(signal, [{ t: 'if', cond: 'signalRed', yes: [], no: [cmd('forward')] }])).toContain('‘만약’ 안');
    const wall = hint(puzzle('ch3-p2-m1'), [repeat(4, cmd('forward'))]);
    expect(wall).toContain('3번째');
    expect(wall).toContain('막혔을 때');
  });

  it('돌기도 반복 횟수 한 번을 쓴다고 알려 줘요', () => {
    const text = hint(puzzle('ch3-p2-m1'), [repeat(4, { t: 'if', cond: 'wallAhead', yes: [cmd('turnRight')], no: [cmd('forward')] })]);
    expect(text).toContain('돌기도 한 번으로');
  });
});
