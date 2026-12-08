import { expect, it } from 'vitest';
import { allMissions, getMission } from '../src/data/chapters';
import { MAPS } from '../src/data/maps';
import { gimbap } from '../src/data/chapters/ch12More';

const cases = [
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
