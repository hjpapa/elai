import { allMissions } from '../../data/chapters';
import { NPCS } from '../../data/npcs';
import { ROBI_PARTS } from '../../data/rpg/robiParts';
import type { Block, Cond, MobAction, MobDef, RobiPartDef, SaveData } from '../../data/schema';
import type { TickEvent } from '../../game/battle/sim';
import { josa } from '../../ui/dom';
import { INTENT_LABEL } from '../../ui/labels';
import { hasIf } from '../core/interpreter';

/** 센서는 이 몹이 실제로 하는 행동만 물어요. 강타만 있는 몹에게는 같은 뜻의 공격을 빼요. */
const sensorActions: [MobAction, Cond][] = [
  ['smash', 'enemySmash'], ['attack', 'enemyAttack'], ['guard', 'enemyGuard'],
  ['idle', 'enemyIdle'], ['charge', 'enemyCharge'],
];

export function battleConditions(mob: MobDef, owned: readonly string[]): Cond[] {
  if (missingPart(mob, owned)) return [];
  if (mob.dataPattern) return ['enemySmash', 'enemyGuard', 'enemyIdle'];
  if (mob.classifyPattern) return ['modelPlayful'];
  if (mob.forecastPattern) return ['forecastRisk'];
  if (!owned.includes('sensor')) return [];
  // 물음표는 홀수 인덱스에만 와요. 씨앗이나 다음 차례의 정답은 읽지 않아요.
  const actions = new Set(mob.hiddenPattern?.choices.length
    ? [...mob.pattern.filter((_, i) => mob.pattern.length % 2 === 1 || i % 2 === 0), ...mob.hiddenPattern.choices]
    : mob.pattern);
  return sensorActions.filter(([action]) => actions.has(action)).map(([, cond]) => cond);
}

export const BATTLE_TEXT = {
  sensorIntro: '물음표 속 행동은 센서가 읽어요.\n‘만약’에서 몹의 행동을 골라요.',
  sensorHint: '강타라면 막고 아니면 공격해요.\n‘만약’을 반복 안에 넣어요.',
  modelIntro: '내 모델로 친구를 구별해요.\n장난꾸러기만 정화해요.',
  modelHint: '모델이 장난꾸러기라면 공격해요.\n친구라면 쉬어요.',
  modelMissing: '연구원 여울에게 가서\n‘로비 학습 칩’ 미션을 해요.',
  forecastIntro: '막으면서 여우의 행동을 기록해요.\n기록이 쌓이면 강타를 예측해요.',
  forecastHint: '먼저 막기를 12번 반복해요.\n그다음 강타 위험을 조건으로 써요.',
  forecastNext: '강타 위험이 있다면 막아요.\n아니면 공격해요. 12번 반복해요.',
  forecastMiss: '예측은 틀릴 수 있어요.\n기록의 강타 위험을 보고 막아요.',
  goodRule: '공격을 모두 막았어요!\n내 공격도 통했어요.',
  emptyBranch: '빈칸에서는 차례가 멈춰요.\n두 갈래에 카드를 놓아요.',
} as const;

/**
 * 물결 몹(4장 해파리·장부 문어) 전투 안내.
 * 각 몹을 살펴보기로 관찰한 뒤에만 행동 조건을 쓸 수 있어요.
 */
export const WAVE_TEXT = {
  intro: '먼저 살펴보기를 실행해요.\n그다음 ‘만약’을 쓸 수 있어요.',
  introReady: '‘만약’에서 몹의 행동을 골라요.\n강타, 막기, 멍하니가 있어요.',
  hintCollect: '맨 앞에 살펴보기를 놓아요.\n그 뒤에 막기를 11번 반복해요.',
  hintUse: '몹이 강타한다면 막아요.\n아니면 공격해요. 12번 반복해요.',
  unknown: '기록이 없는 물결은 \'만약\'이 몰라요.\n먼저 살펴보기 카드로 기록해요.',
  firstSeen: '처음 본 물결은 \'만약\'이 몰랐어요.\n이제 기록했으니 다음엔 알아봐요.',
  goodCollect: '잘했어요! 살펴보기로\n남은 물결도 기록해요.',
  goodReady: '세 가지 행동을 다 살펴봤어요!\n반복 안에 ‘만약’을 넣어 봐요.',
  replaceScan: '살펴보기 옆 ×를 눌러 지워요.\n반복 안에 ‘만약’을 넣어 봐요.',
} as const;

interface HintContext {
  program: Block[];
  intents: (MobAction | null)[];
  round: number;
  recorded: ReadonlySet<number>;
  balanceLocked: boolean;
  repeat: boolean;
  conditions: readonly Cond[];
  fallback?: string;
}

/** ‘힌트’를 누른 순간의 카드와 화면에 공개된 예고만 사용해요. */
export function battleHint(mob: MobDef, ctx: HintContext): string {
  const { program, intents, recorded, round, fallback } = ctx;
  const turns = intents.length;
  const first = program[0];
  if (ctx.balanceLocked) return '‘성의 초상화’에서 자료를 고쳐요.\n골렘의 보호막이 약해져요.';
  if (!ctx.repeat && (mob.hiddenPattern || mob.dataPattern || mob.classifyPattern || mob.forecastPattern)) {
    return partGateText(ROBI_PARTS.memoryChip);
  }
  if (mob.dataPattern && !wavesRecorded(mob, recorded)) {
    if (first?.t !== 'cmd' || first.cmd !== 'scan') return WAVE_TEXT.hintCollect;
    const rest = program[1];
    if (rest?.t === 'repeat' && rest.times >= turns - 1 && rest.body.length === 1
      && rest.body[0].t === 'cmd' && rest.body[0].cmd === 'guard') {
      return '이제 실행을 눌러요.\n다음 판에 ‘만약’을 써 봐요.';
    }
    return `살펴보기 뒤에 반복을 놓아요.\n막기 한 장을 넣고 ${turns - 1}번으로 맞춰요.`;
  }
  if (mob.forecastPattern && !round) return BATTLE_TEXT.forecastHint;
  if (mob.dataPattern || mob.hiddenPattern || mob.forecastPattern || mob.classifyPattern) {
    const model = !!mob.classifyPattern;
    const condition = model ? '내 모델이 장난꾸러기라면' : mob.forecastPattern ? '기록에 강타 위험이 있다면' : '몹이 강타한다면';
    const yes = model ? '공격' : '막기', no = model ? '쉬기' : '공격';
    if (mob.dataPattern && first?.t === 'cmd' && first.cmd === 'scan') return WAVE_TEXT.replaceScan;
    if (first?.t !== 'repeat') {
      return `반복의 +를 눌러 ${turns}번으로 맞춰요.\n그 안에 ‘만약’을 넣어요.`;
    }
    if (first.body.length === 1 && first.body[0].t === 'cmd' && first.body[0].cmd === 'guard') {
      return '막기 옆 ×를 눌러 지워요.\n반복 안에 ‘만약’을 넣어요.';
    }
    if (!hasIf(first.body)) return `반복 안에 ‘만약’을 넣어요.\n‘${condition}’을 골라요.`;
    const branch = first.body.find(b => b.t === 'if');
    if (branch?.cond === 'enemyIdle') {
      if (!branch.yes.length) return '멍하니 있을 때는 빈틈이 생겨요.\n‘만약’ 아래에 공격을 놓아요.';
      if (!branch.no.length) return '다른 차례엔 강타가 올 수 있어요.\n‘아니면’ 아래에 막기를 놓아요.';
    }
    if (branch?.cond === 'enemyGuard' && (!branch.yes.length || !branch.no.length)) {
      return '몹의 막기와 강타는 달라요.\n목록에서 ‘몹이 강타한다면’을 골라요.';
    }
    if (branch && (branch.cond === 'enemySmash' || branch.cond === 'modelPlayful' || branch.cond === 'forecastRisk')) {
      if (!branch.yes.length) return `‘${condition}’ 아래 빈칸에\n${yes} 카드를 놓아요.`;
      if (!branch.no.length) return `‘아니면’ 아래 빈칸을 눌러요.\n거기에 ${no} 카드를 놓아요.`;
    }
    if (first.times < turns && first.body.length === 1 && branch && branch.yes.length === 1 && branch.no.length === 1) {
      return `한 판은 ${turns}차례예요.\n반복의 +를 눌러 ${turns}번으로 맞춰요.`;
    }
    if (model) return BATTLE_TEXT.modelHint;
    if (mob.forecastPattern) return BATTLE_TEXT.forecastNext;
    return mob.dataPattern ? WAVE_TEXT.hintUse : BATTLE_TEXT.sensorHint;
  }
  if (mob.chapter === 'ch2' && ctx.repeat) {
    if (mob.boss) return fallback ?? '예고 네 칸을 한 묶음으로 봐요.\n세 번째를 막고 세 번 반복해요.';
    return intents[0] === 'smash'
      ? '이번엔 강타부터 와요.\n반복 안에 막기, 공격을 놓아요.'
      : '힘 모으기 다음에 강타가 와요.\n반복 안에 공격, 막기를 놓아요.';
  }
  if (!ctx.repeat && !ctx.conditions.length) {
    const needGuard = intents.findIndex((action, i) => {
      const card = program[i];
      return (action === 'attack' || action === 'smash') && card?.t === 'cmd' && card.cmd !== 'guard';
    });
    if (needGuard >= 0 && program.every(b => b.t === 'cmd')) {
      return `${needGuard + 1}번째는 ${INTENT_LABEL[intents[needGuard]!]} 예고예요.\n그 아래 칸을 누르고 막기를 골라요.`;
    }
    const opening = intents.findIndex(a => a === 'charge' || a === 'idle');
    if (opening >= 0 && !program.some(b => b.t === 'cmd' && b.cmd === 'attack')) {
      return `${opening + 1}번째에 빈틈이 있어요.\n그 칸에 공격을 놓아 봐요.`;
    }
  }
  if ((mob.chapter === 'ch7' || mob.chapter === 'ch8') && ctx.repeat && ctx.conditions.includes('enemySmash')) {
    return `‘만약’을 ${turns}번 반복해요.\n강타라면 막고 아니면 공격해요.`;
  }
  return fallback ?? '공격과 강타가 오면 막아요.\n힘을 모을 때 공격해요.';
}

/** 빈 갈래를 반복하면 같은 차례만 계속 검사해요. 실행을 막지 않고 편집할 때 알려 줘요. */
export function conditionEditTip(program: Block[], recorded?: ReadonlySet<number>): string | null {
  if (!hasIf(program)) return null;
  if (recorded && !recorded.size) return WAVE_TEXT.unknown;
  const hasGap = (blocks: Block[]): boolean => blocks.some(b =>
    b.t === 'repeat' ? hasGap(b.body) : b.t === 'if' && (!b.yes.length || !b.no.length || hasGap(b.yes) || hasGap(b.no)));
  return hasGap(program) ? BATTLE_TEXT.emptyBranch : null;
}

/** 몹의 물결이 모두 기록됐는지 */
export function wavesRecorded(mob: MobDef, recorded: ReadonlySet<number>): boolean {
  return !!mob.dataPattern && mob.dataPattern.values.every(value => recorded.has(value));
}

/** 일부 공격이 막혀도 상대의 공격을 다 막고 정화를 진행했다면 잘한 풀이예요. */
export function defendedAndAdvanced(ticks: readonly TickEvent[]): boolean {
  return ticks.some(t => t.guarded) && ticks.some(t => t.dealt > 0)
    && ticks.every(t => !t.taken && !t.wanted && t.unknownWave === undefined);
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
  if (mob.hiddenPattern) return need(part => !!part.unlocks.conds?.includes('enemySmash'));
  if (mob.dataPattern) return need(part => !!part.unlocks.cards?.includes('scan'));
  if (mob.classifyPattern) return need(part => !!part.unlocks.conds?.includes('modelPlayful'));
  if (mob.forecastPattern) return need(part => !!part.unlocks.forecast);
  return null;
}

/** 장을 건너뛰면 학습 칩은 있어도 직접 학습한 모델은 없을 수 있어요. */
export function battleGate(mob: MobDef, data: Pick<SaveData, 'robiParts' | 'classificationModel'>): string | null {
  const part = missingPart(mob, data.robiParts);
  if (part) return partGateText(part);
  if (mob.classifyPattern && !data.classificationModel?.samples.length) return BATTLE_TEXT.modelMissing;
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
