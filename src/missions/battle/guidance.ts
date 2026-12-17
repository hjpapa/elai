import { allMissions } from '../../data/chapters';
import { NPCS } from '../../data/npcs';
import { ROBI_PARTS } from '../../data/rpg/robiParts';
import type { MobDef, RobiPartDef } from '../../data/schema';
import type { TickEvent } from '../../game/battle/sim';
import { josa } from '../../ui/dom';
import { INTENT_LABEL } from '../../ui/labels';

/**
 * 물결 몹(4장 해파리·장부 문어) 전투 안내.
 * '관찰한 물결' 조건은 살펴보기 카드로 기록한 물결만 읽어요(학습 규칙이라 그대로 두고, 화면에서 알려 줘요).
 */
export const WAVE_TEXT = {
  intro: '물결 높이를 살펴보고 기록해요.\n기록한 물결만 \'만약\'이 알아봐요.',
  introReady: '기록한 물결은 \'만약\'이 알아봐요.\n물결 조건으로 막고 공격해요.',
  hintCollect: '먼저 살펴보고 남은 칸은 막아요.\n다음에는 물결 높이 조건을 써요.',
  hintUse: '기록표에서 강타가 온 물결을 찾아요.\n그 물결이면 막고, 아니면 공격해요.',
  unknown: '기록이 없는 물결은 \'만약\'이 몰라요.\n먼저 살펴보기 카드로 기록해요.',
  firstSeen: '처음 본 물결은 \'만약\'이 몰랐어요.\n이제 기록했으니 다음엔 알아봐요.',
  goodCollect: '잘했어요! 살펴보기로\n남은 물결도 기록해요.',
  goodReady: '기록이 다 모였어요!\n물결 조건으로 막고 공격해요.',
} as const;

/** 몹의 물결이 모두 기록됐는지 */
export function wavesRecorded(mob: MobDef, recorded: ReadonlySet<number>): boolean {
  return !!mob.dataPattern && mob.dataPattern.values.every(value => recorded.has(value));
}

/** 물결 몹 라운드 안내: 기록이 없어 '만약'이 몰랐던 차례를 먼저, 그다음 막지 못한 차례를 알려 줘요. */
export function waveFeedback(ticks: readonly TickEvent[], recorded: ReadonlySet<number>): { index: number; text: string } | null {
  for (const t of ticks) {
    if (t.unknownWave === undefined) continue;
    return { index: t.tick, text: recorded.has(t.unknownWave) ? WAVE_TEXT.firstSeen : WAVE_TEXT.unknown };
  }
  const hit = ticks.find(t => t.taken > 0);
  if (!hit) return null;
  return { index: hit.tick, text: missedText(INTENT_LABEL[hit.mobAction]) };
}

/** 막지 못한 행동(강타·공격) 안내: 예고 대신 기록을 보게 해요. */
export function missedText(label: string): string {
  return `${josa(label, '을', '를')} 막지 못했어요!\n기록에서 ${josa(label, '이', '가')} 온 물결을 찾아요.`;
}

/**
 * 몹의 규칙을 읽는 데 필요한 로비 부품. 이 부품이 없으면 이길 방법이 없어서(학습 우회 방지 테스트가 지켜요)
 * 맵에서는 전투를 열지 않고 어디서 부품을 받는지 알려 줘요.
 */
export function missingPart(mob: MobDef, owned: readonly string[]): RobiPartDef | null {
  const need = (gives: (part: RobiPartDef) => boolean): RobiPartDef | null => {
    if (owned.some(id => { const part = ROBI_PARTS[id]; return !!part && gives(part); })) return null;
    return Object.values(ROBI_PARTS).find(gives) ?? null;
  };
  if (mob.dataPattern) return need(part => !!part.unlocks.cards?.includes('scan'));
  if (mob.classifyPattern) return need(part => !!part.unlocks.conds?.includes('modelPlayful'));
  if (mob.forecastPattern) return need(part => !!part.unlocks.forecast);
  return null;
}

/** 부품을 상으로 주는 미션의 인물 이름(예: 항구지기 모아) */
export function partGiver(partId: string): string | undefined {
  const npc = allMissions().find(entry => entry.mission.reward?.robiPart === partId)?.mission.npc;
  return npc ? NPCS[npc]?.name : undefined;
}

export function partGateText(part: RobiPartDef): string {
  const giver = partGiver(part.id);
  return `${josa(part.name, '이', '가')} 있어야 정화할 수 있어요.\n${giver ? `${giver}의 미션을 먼저 해요.` : '로비 부품을 먼저 모아요.'}`;
}
