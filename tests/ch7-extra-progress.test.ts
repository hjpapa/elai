import { expect, it } from 'vitest';
import { CHAPTERS, requiredMissions } from '../src/data/chapters';
import { MAPS } from '../src/data/maps';
import { extraMissionFor, guideTarget } from '../src/game/rpg/guide';
import { nextGoal, portalGate } from '../src/game/rpg/progress';
import { GameState, freshSave } from '../src/game/rpg/state';
import { chapterDone } from '../src/game/rpg/unlock';

it('선택 기록 없이 8장으로 가고 젠은 남은 여섯 의뢰를 파트 순서대로 권해요', () => {
  const state = new GameState(freshSave('별빛'));
  const result = { success: true, stars: 3 as const, attempts: 1, hints: 0 };
  for (const chapter of CHAPTERS.slice(0, 8)) {
    for (const part of chapter.parts) for (const m of requiredMissions(part)) state.completeMission(m.id, result);
  }
  state.setLocation('workshop', 8, 9);
  const zen = MAPS.workshop.objects.find(o => o.id === 'zen');
  const door = MAPS.workshop.objects.find(o => o.id === 'to-bookmaze');
  if (zen?.type !== 'npc' || door?.type !== 'portal') throw new Error('공방의 젠과 자료실 문');
  expect(chapterDone(CHAPTERS[7], id => state.missionDone(id))).toBe(true);
  expect(portalGate(state, null, 'workshop', door).open).toBe(true);
  expect(nextGoal(state)).toMatchObject({ mission: { id: 'ch8-p1-m1' } });
  expect(guideTarget(state, null, 'workshop')).toMatchObject({ goalMap: 'castle' });
  const order = ['ch7-p1-x1', 'ch7-p2-x1', 'ch7-p2-x2', 'ch7-p2-x3', 'ch7-p3-x1', 'ch7-p3-x2'];
  for (const id of order) {
    expect(extraMissionFor(state, zen.missions!)).toBe(id);
    state.completeMission(id, result);
  }
  expect(extraMissionFor(state, zen.missions!)).toBeUndefined();
});
