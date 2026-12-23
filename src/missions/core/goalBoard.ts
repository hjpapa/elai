import { NPCS } from '../../data/npcs';
import { h } from '../../ui/dom';
import { pxImg } from '../../ui/icons';
import type { MissionContext } from './types';
import './goal.css';

/** 무엇을 알려는 미션인지 미션 NPC와 함께 물음 한 줄로 보여 줘요. */
export function goalBoard(ctx: MissionContext, goal: string | undefined): HTMLElement | null {
  if (!goal) return null;
  const npc = ctx.mission.npc ? NPCS[ctx.mission.npc] : undefined;
  const face = npc ? ctx.icon(npc.sprite) : '';
  return h('div', { class: 'goal-board' }, face ? pxImg(face, 48, npc?.name ?? '') : null,
    h('div', {}, h('small', {}, '알고 싶은 것'), h('b', {}, goal)));
}
