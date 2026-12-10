import { expect, it } from 'vitest';
import { allMissions, getMission } from '../src/data/chapters';
import { MAPS } from '../src/data/maps';
import type { Block, BlockCodeData, Cmd } from '../src/data/schema';
import { GridEnv } from '../src/missions/core/gridEnv';
import { countBlocks, run } from '../src/missions/core/interpreter';
import { searchGrid } from '../src/missions/classify/search';

const cases = [
  ['ch1-p1-x1', 'ranger', 'ranger-a'],
] as const;

function shortText(value: string | undefined) {
  expect(value?.trim()).toBeTruthy();
  const lines = value!.split('\n');
  expect(lines.length).toBeLessThanOrEqual(2);
  for (const line of lines) expect([...line].length).toBeLessThanOrEqual(24);
}

it.each(cases)('%s의 파트·NPC·보상과 학습 문구가 맞아요', (id, npc, objectId) => {
  const { part, mission } = getMission(id)!;
  expect(part.id).toBe(id.split('-x')[0]);
  expect(part.missions.at(-1)?.id).toBe(id);
  expect(mission.npc).toBe(npc);
  expect(mission.optional).toBe(true);
  expect(mission.reward).toEqual({ coins: 8 });
  const owners = Object.values(MAPS).flatMap(m => m.objects)
    .filter(o => o.type === 'npc' && o.missions?.includes(id));
  expect(owners.map(o => o.id)).toEqual([objectId]);
  expect(allMissions().filter(e => e.mission.title === mission.title)).toHaveLength(1);
  if (mission.kind !== 'blockCode' && mission.kind !== 'classify') throw Error(id);
  for (const key of ['intro', 'hint', 'explain'] as const) shortText(mission.data![key]);
});

function blockData(id: string) {
  const m = getMission(id)!.mission;
  if (m.kind !== 'blockCode') throw Error(id);
  return m.data!;
}
const cmd = (cmd: Cmd): Block => ({ t: 'cmd', cmd });
function execute(data: BlockCodeData, program: Block[]) {
  const env = new GridEnv(data);
  return { env, outcome: env.outcome(run(program, env).truncated) };
}

it('두 길 모두 깃발에 닿고 아래 지름길만 블록 제한 안에 들어요', () => {
  const d = blockData('ch1-p1-x1');
  const short = ['down', 'down', 'down', 'down', 'right', 'right', 'up'] as const;
  const long = ['right', 'right', 'right', 'right', 'down', 'down', 'left', 'left', 'down'] as const;
  for (const route of [short, long]) expect(execute(d, route.map(cmd)).outcome).toBe('success');
  expect(countBlocks(short.map(cmd))).toBe(d.optimal);
  expect(d.maxBlocks).toBe(d.optimal! + 1);
  expect(countBlocks(long.map(cmd))).toBeGreaterThan(d.maxBlocks!);
  const blocked = [...d.grid];
  blocked[4] = '.#' + blocked[4].slice(2);
  expect(searchGrid(blocked)!.path.length - 1).toBeGreaterThan(d.maxBlocks!);
});
