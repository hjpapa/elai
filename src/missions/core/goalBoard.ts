import { NPCS } from '../../data/npcs';
import { h, lines } from '../../ui/dom';
import { pxImg } from '../../ui/icons';
import type { MissionContext } from './types';
import './goal.css';

/** 미션 소개와 '알고 싶은 것'. 넓은 화면에서는 나란히 놓고, slim이면 '알고 싶은 것'만 한 줄로 남겨서 자리를 아껴요. */
export function missionTop(ctx: MissionContext, intro: string, goal: string | undefined, slim = false): HTMLElement {
  const board = goalBoard(ctx, goal), short = slim && !!board;
  return h('div', { class: 'mission-top' + (short ? ' slim' : '') }, short ? null : h('div', { class: 'mission-intro' }, ...lines(intro)), board);
}

/** 무엇을 알려는 미션인지 미션 NPC와 함께 물음 한 줄로 보여 줘요. */
export function goalBoard(ctx: MissionContext, goal: string | undefined): HTMLElement | null {
  if (!goal) return null;
  const npc = ctx.mission.npc ? NPCS[ctx.mission.npc] : undefined;
  const face = npc ? ctx.icon(npc.sprite) : '';
  return h('div', { class: 'goal-board' }, face ? pxImg(face, 48, npc?.name ?? '') : null,
    h('div', {}, h('small', {}, '알고 싶은 것'), h('b', {}, goal)));
}
