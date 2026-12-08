import { expect, it } from 'vitest';
import { allMissions, getMission } from '../src/data/chapters';
import type { Block, BlockCodeData, Cmd } from '../src/data/schema';
import { GridEnv } from '../src/missions/core/gridEnv';
import { countBlocks, run } from '../src/missions/core/interpreter';
import { MAPS } from '../src/data/maps';
import { gimbap } from '../src/data/chapters/ch12More';

const cases = [
  ['ch2-p3-x1', 'explorer', 'explorer'],
  ['ch2-p2-x1', 'explorer', 'explorer'],
  ['ch2-p1-x1', 'explorer', 'explorer'],
  ['ch1-p3-x1', 'ranger', 'ranger-b'],
  ['ch1-p2-x1', 'chef', 'chef'],
] as const;

it.each(cases)('%s는 해당 파트와 NPC의 짧은 선택 활동이에요', (id, npc, objectId) => {
  const { mission, part } = getMission(id)!;
  expect(part.id).toBe(id.split('-x')[0]);
  expect(mission.npc).toBe(npc);
  expect(mission.optional).toBe(true);
  expect(mission.reward).toEqual({ coins: 8 });
  const owner = Object.values(MAPS).flatMap(map => map.objects)
    .find(o => o.type === 'npc' && o.missions?.includes(id));
  expect(owner?.id).toBe(objectId);
  if (mission.kind !== 'sequence' && mission.kind !== 'blockCode') throw new Error(id);
  for (const text of [mission.data!.intro, mission.data!.hint, mission.data!.explain]) {
    const lines = text!.split('\n');
    expect(lines.length).toBeLessThanOrEqual(2);
    for (const line of lines) expect([...line].length).toBeLessThanOrEqual(24);
  }
});

it('김밥 순서도의 짧은 카드는 서로 다르고 다른 미션과도 겹치지 않아요', () => {
  const { steps, display } = gimbap.data;
  expect(display).toBe('flowchart');
  expect(steps.length).toBeGreaterThanOrEqual(5);
  expect(steps.length).toBeLessThanOrEqual(6);
  expect(new Set(steps).size).toBe(steps.length);
  const others = allMissions().flatMap(({ mission }) =>
    mission.kind === 'sequence' && mission.id !== gimbap.id ? mission.data!.steps : []);
  for (const step of steps) {
    expect([...step].length).toBeLessThanOrEqual(20);
    expect(others).not.toContain(step);
  }
});

function blockData(id: string): BlockCodeData {
  const entry = getMission(id);
  if (entry?.mission.kind !== 'blockCode' || !entry.mission.data) throw new Error(id);
  return entry.mission.data;
}

const cmd = (cmd: Cmd): Block => ({ t: 'cmd', cmd });

function outcome(data: BlockCodeData, program: Block[]) {
  const env = new GridEnv(data);
  return env.outcome(run(program, env).truncated);
}

it('다리에서는 잘못 돈 곳과 빠진 걸음을 모두 고쳐야 해요', () => {
  const d = blockData('ch1-p3-x1');
  const initial = d.initialProgram!;
  expect(outcome(d, initial)).toBe('bump');
  const turnFixed = initial.map((block, i) => i === 7 ? cmd('turnLeft') : block);
  expect(outcome(d, turnFixed)).toBe('notReached');
  expect(outcome(d, [...initial, cmd('forward')])).toBe('bump');
  const fixed = [...turnFixed, cmd('forward')];
  expect(outcome(d, fixed)).toBe('success');
  expect(countBlocks(fixed)).toBe(d.optimal);
  expect(d.maxBlocks).toBeUndefined();
});

it('세 걸음 보석 길은 같은 세 움직임을 세 번 이어서 풀어요', () => {
  const d = blockData('ch2-p1-x1');
  const solution = [
    cmd('right'), cmd('right'), cmd('up'),
    cmd('right'), cmd('right'), cmd('up'),
    cmd('right'), cmd('right'), cmd('up'),
  ];
  const unit = solution.slice(0, 3);
  expect(solution).toEqual([...unit, ...unit, ...unit]);
  expect(d.mustCollect).toBe(true);
  expect(d.allowRepeat).toBeFalsy();
  expect(countBlocks(solution)).toBe(d.optimal);
  expect(outcome(d, solution)).toBe('success');
});

const repeat = (times: number, body: Block[]): Block => ({ t: 'repeat', times, body });

it('반복 안쪽 순서와 횟수 중 하나만 고치면 깃발에 닿지 않아요', () => {
  const d = blockData('ch2-p2-x1');
  const initial = d.initialProgram!;
  const wrong = initial[0];
  if (wrong.t !== 'repeat') throw new Error('처음 프로그램에 반복이 필요해요.');
  const unit = [cmd('down'), cmd('right'), cmd('right')];
  expect(outcome(d, initial)).toBe('bump');
  expect(outcome(d, [repeat(wrong.times, unit)])).toBe('notReached');
  expect(outcome(d, [repeat(3, wrong.body)])).toBe('bump');
  const fixed = [repeat(3, unit)];
  expect(outcome(d, fixed)).toBe('success');
  expect(countBlocks(fixed)).toBe(d.optimal);
  expect(d.maxBlocks).toBe(d.optimal! + 1);
  const flat = [...unit, ...unit, ...unit];
  expect(outcome(d, flat)).toBe('success');
  expect(countBlocks(flat)).toBeGreaterThan(d.maxBlocks!);
});

it('벽화는 두 반복을 이어야 다섯 블록 안에 그릴 수 있어요', () => {
  const d = blockData('ch2-p3-x1');
  const stair = [cmd('right'), cmd('down')];
  const straight = [cmd('right'), cmd('right'), cmd('right')];
  const solution = [repeat(3, stair), repeat(3, [cmd('right')])];
  expect(outcome(d, solution)).toBe('success');
  expect(countBlocks(solution)).toBe(d.optimal);
  expect(d.optimal).toBeLessThanOrEqual(d.maxBlocks!);
  for (const longer of [[repeat(3, stair), ...straight], [...stair, ...stair, ...stair, ...straight]]) {
    expect(outcome(d, longer)).toBe('success');
    expect(countBlocks(longer)).toBeGreaterThan(d.maxBlocks!);
  }
});
