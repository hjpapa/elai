import type { BattleCmd, Block, ClassificationModel, Cmd, Cond, MobAction, MobDef, Stats, TrainingSample } from '../../data/schema';
import { run, type Env } from '../../missions/core/interpreter';
import { predictLabel } from '../../missions/train/evaluate';

/** 카드 에너지 비용 */
export const CARD_COST: Record<BattleCmd, number> = { attack: 1, guard: 1, heal: 2, wait: 0, scan: 0 };
/** 이만큼 지나도 끝나지 않으면 로비가 지쳐서 져요(막기만 반복하는 경우 방지) */
export const MAX_ROUNDS = 12;

/** 마지막 공격 예고만 남고 몹이 먼저 정화된 경우는 실제로 막은 것이 아니에요. */
export function perfectRound(ticks: readonly TickEvent[]): boolean {
  return ticks.some(t => t.guarded) && ticks.every(t => !t.taken);
}

export const ACTION_LABEL: Record<MobAction, string> = {
  attack: '공격',
  guard: '막기',
  charge: '힘 모으기',
  smash: '강타',
  heal: '회복',
  idle: '멍하니 있기',
};

export interface Observation { value: number; action: MobAction }

export interface Forecast {
  previous: MobAction | null;
  /** 바로 전 행동에서 이어진 실제 전이 횟수 */
  counts: Record<MobAction, number>;
  samples: number;
  smashRate: number;
  risk: boolean;
}

/** 실제로 본 기록만 받으며 몹·씨앗·미래 행동에는 접근하지 않아요. */
export function forecastFromHistory(history: readonly MobAction[]): Forecast {
  const counts: Record<MobAction, number> = { attack: 0, guard: 0, charge: 0, smash: 0, heal: 0, idle: 0 };
  const previous = history[history.length - 1] ?? null;
  for (let i = 1; i < history.length; i++) {
    if (history[i - 1] === previous) counts[history[i]]++;
  }
  const samples = Object.values(counts).reduce((total, count) => total + count, 0);
  const smashRate = samples ? counts.smash / samples : 0;
  return { previous, counts, samples, smashRate, risk: samples === 0 || smashRate > 0 };
}

/**
 * 화면에 보여 줄 단서(물결 높이, 슬라임 특징, 내 모델의 판단): 실행한 차례와 바로 다음 한 차례만 남기고 가려요.
 * 한 판이 다 보이면 카드를 손으로 하나씩 맞춰 놓아서 규칙·모델을 건너뛸 수 있어요(전투 블록 수에는 제한이 없어요).
 */
export function nextClueOnly<T>(clues: readonly (T | null)[], done: number): (T | null)[] {
  return clues.map((clue, i) => i <= done ? clue : null);
}

function seededHash(seed: number, index: number): number {
  let hash = (seed ^ Math.imul(index + 1, 0x9e3779b9)) >>> 0;
  hash = Math.imul(hash ^ (hash >>> 16), 0x85ebca6b);
  hash = Math.imul(hash ^ (hash >>> 13), 0xc2b2ae35);
  return (hash ^ (hash >>> 16)) >>> 0;
}

export interface TickEvent {
  /** 자료를 바로잡기 전 보호막이 정화를 막아요. */
  balanceLocked?: boolean;
  /** 이 틱이 시작되기 전 기록으로 계산한 값. 연출 중 미래 기록을 읽지 않아요. */
  forecast?: Forecast;
  /** 이 차례에 실제로 수집한 기록 */
  observation?: Observation;
  /** 물결 높이나 행동을 물었지만 관찰 기록이 없어 판단하지 못한 값 */
  unknownWave?: number;
  classification?: { features: number[]; prediction: string | null; actual: string };
  /** 라운드 안의 차례(0부터) */
  tick: number;
  /** 실행한 카드의 위치. 카드가 모자라 쉰 차례는 null */
  path: string | null;
  /** 실제로 한 행동 */
  card: BattleCmd;
  /** 에너지가 모자라 바뀌기 전 카드 */
  wanted?: BattleCmd;
  mobAction: MobAction;
  /** 플레이어가 준 피해 */
  dealt: number;
  /** 플레이어가 받은 피해 */
  taken: number;
  /** 플레이어 공격이 몹의 막기에 막힘 */
  blocked: boolean;
  /** 플레이어가 몹 공격을 막음 */
  guarded: boolean;
  healed: number;
  mobHealed: number;
  playerHp: number;
  mobHp: number;
  energy: number;
}

export type BattleOutcome = 'continue' | 'win' | 'lose' | 'timeout';

export interface RoundResult {
  ticks: TickEvent[];
  outcome: BattleOutcome;
}

export interface BattleSetup {
  balanceReady?: boolean;
  forecast?: boolean;
  observations?: Observation[];
  classificationModel?: ClassificationModel;
  stats: Stats;
  hp: number;
  slots: number;
  mob: MobDef;
}

const BATTLE_CMDS: ReadonlySet<Cmd> = new Set<Cmd>(['attack', 'guard', 'heal', 'wait', 'scan']);

/** 전투 계산(화면과 따로). 한 라운드 = 몹 행동 예고 칸 수만큼의 차례. */
export class Battle {
  readonly mob: MobDef;
  readonly stats: Stats;
  readonly slots: number;
  readonly observations: Observation[];
  readonly classificationModel: ClassificationModel;
  readonly forecastEnabled: boolean;
  readonly balanceReady: boolean;
  readonly actionHistory: MobAction[] = [];
  playerHp: number;
  mobHp: number;
  round = 0;
  outcome: BattleOutcome = 'continue';
  private patternIndex = 0;
  private energyBonus = 0;
  /** 이번 차례에 기록이 없어 읽지 못한 물결(다음 doTick의 unknownWave로 옮겨요) */
  private missedWave: number | null = null;

  constructor(setup: BattleSetup) {
    this.balanceReady = setup.balanceReady ?? false;
    const rule = setup.mob.balanceRule;
    this.mob = { ...setup.mob, ...(rule && this.balanceReady ? { hp: rule.hp, atk: rule.atk, def: rule.def } : {}) };
    this.forecastEnabled = setup.forecast ?? false;
    this.classificationModel = { k: setup.classificationModel?.k ?? 3, samples: (setup.classificationModel?.samples ?? []).map(sample => ({ features: [...sample.features], label: sample.label })) };
    this.observations = (setup.observations ?? []).map(row => ({ ...row }));
    this.stats = setup.stats;
    this.slots = setup.slots;
    this.playerHp = Math.min(setup.hp, setup.stats.maxHp);
    this.mobHp = this.mob.hp;
  }

  /** 미리 보기는 실제 전투 상태를 바꾸지 않아요. */
  clone(): Battle {
    const copy = new Battle({ stats: { ...this.stats }, hp: this.playerHp, slots: this.slots, mob: this.mob, observations: this.observations, classificationModel: this.classificationModel, forecast: this.forecastEnabled, balanceReady: this.balanceReady });
    copy.actionHistory.push(...this.actionHistory);
    copy.mobHp = this.mobHp;
    copy.round = this.round;
    copy.outcome = this.outcome;
    copy.patternIndex = this.patternIndex;
    copy.energyBonus = this.energyBonus;
    return copy;
  }

  get ticksPerRound(): number {
    return this.mob.roundTicks ?? this.slots;
  }

  private sampleAt(index: number): TrainingSample | undefined {
    const pattern = this.mob.classifyPattern;
    if (!pattern?.samples.length) return undefined;
    let hash = (pattern.seed ^ Math.imul(index + 1, 0x9e3779b9)) >>> 0;
    hash = Math.imul(hash ^ (hash >>> 16), 0x85ebca6b);
    hash = Math.imul(hash ^ (hash >>> 13), 0xc2b2ae35);
    hash = (hash ^ (hash >>> 16)) >>> 0;
    return pattern.samples[hash % pattern.samples.length];
  }

  /** 정답 이름표는 화면에 보내지 않고 숫자 특징만 알려줘요. */
  features(n = this.ticksPerRound): (number[] | null)[] {
    return Array.from({ length: n }, (_, i) => {
      const sample = this.sampleAt(this.patternIndex + i);
      return sample ? [...sample.features] : null;
    });
  }

  /** 예측은 정답과 다를 수 있어요. 학생이 만든 모델만 사용해요. */
  predictions(n = this.ticksPerRound): (string | null)[] {
    return this.features(n).map(features => features ? predictLabel(this.classificationModel.samples, features, this.classificationModel.k) : null);
  }

  /** 현재까지 실제 관찰한 전이로만 다음 한 차례를 예측해요. */
  forecast(): Forecast { return forecastFromHistory(this.actionHistory); }

  private forecastActionAt(index: number): MobAction {
    const seed = this.mob.forecastPattern!.seed;
    let remaining = index;
    for (let segment = 0; ; segment++) {
      const hash = seededHash(seed, segment);
      const charge = segment % 2 === 0;
      const length = charge ? 1 + hash % 3 : 1 + hash % 2;
      if (remaining < length) return charge ? 'charge' : 'guard';
      // 첫 안전 관찰 라운드에는 강타 전이를 꼭 경험해요. 이후에는 예외도 생겨요.
      if (remaining === length) return charge && (segment === 0 || (hash >>> 8) % 5 !== 0) ? 'smash' : 'idle';
      remaining -= length + 1;
    }
  }

  /** 씨앗과 절대 차례를 섞어요. 복제·재실행에서도 같은 행동이에요. */
  private actionAt(index: number): MobAction {
    if (this.mob.forecastPattern) return this.forecastActionAt(index);
    // 변신 슬라임은 친구 모습도 장난꾸러기 모습도 로비를 다치게 하지 않아요. 차이는 정화(공격)에 대한 반응이에요.
    if (this.sampleAt(index)) return 'idle';
    const data = this.mob.dataPattern;
    if (data?.values.length) return data.actions[data.values[index % data.values.length] - 1] ?? 'idle';
    const hidden = this.mob.hiddenPattern;
    if (hidden?.choices.length && index % 2 === 1) {
      let hash = (hidden.seed ^ Math.imul(index + 1, 0x9e3779b9)) >>> 0;
      hash = Math.imul(hash ^ (hash >>> 16), 0x85ebca6b);
      hash = Math.imul(hash ^ (hash >>> 13), 0xc2b2ae35);
      hash = (hash ^ (hash >>> 16)) >>> 0;
      return hidden.choices[hash % hidden.choices.length];
    }
    return this.mob.pattern[index % this.mob.pattern.length];
  }

  /** 조건 인터프리터는 현재 차례의 진짜 행동을 읽어요. */
  intents(n = this.ticksPerRound): MobAction[] {
    return Array.from({ length: n }, (_, i) => this.actionAt(this.patternIndex + i));
  }

  /** 물결은 행동과 별개로 눈에 보이는 입력값이에요. */
  values(n = this.ticksPerRound): (number | null)[] {
    const values = this.mob.dataPattern?.values;
    return Array.from({ length: n }, (_, i) => values?.length ? values[(this.patternIndex + i) % values.length] : null);
  }

  /** 화면에는 가려진 차례를 null로 돌려줘요. */
  displayIntents(n = this.ticksPerRound): (MobAction | null)[] {
    if (this.mob.dataPattern || this.mob.classifyPattern || this.mob.forecastPattern) return Array(n).fill(null);
    return this.intents(n).map((action, i) => this.mob.hiddenPattern?.choices.length && (this.patternIndex + i) % 2 === 1 ? null : action);
  }

  /** 숨은 행동의 조건 결과·생존 여부도 미리 보기로 새지 않게 해요. */
  preview(program: Block[]): (TickEvent | null)[] {
    if (this.mob.hiddenPattern?.choices.length || this.mob.dataPattern || this.mob.classifyPattern || this.mob.forecastPattern) return Array(this.ticksPerRound).fill(null);
    return this.clone().runRound(program).ticks;
  }

  get energy(): number {
    return this.stats.maxEn + this.energyBonus;
  }

  /** 에너지 젤리: 다음 라운드 에너지 추가 */
  addEnergy(n: number): void {
    this.energyBonus += n;
  }

  /** 회복 사과: 바로 회복 */
  healPlayer(n: number): number {
    const before = this.playerHp;
    this.playerHp = Math.min(this.stats.maxHp, this.playerHp + n);
    return this.playerHp - before;
  }

  get balanceLocked(): boolean { return !!this.mob.balanceRule && !this.balanceReady; }

  playerAttackDamage(): number {
    if (this.balanceLocked) return 0;
    return Math.max(1, Math.round(this.stats.atk - this.mob.def * 0.5));
  }

  mobDamage(action: 'attack' | 'smash'): number {
    const base = Math.max(1, Math.round(this.mob.atk - this.stats.def * 0.5));
    if (action === 'attack') return base;
    const smash = Math.max(1, Math.round(this.mob.atk * 3 - this.stats.def * 0.5));
    const floor = this.mob.smashRatio ? Math.ceil(this.stats.maxHp * this.mob.smashRatio) : 0;
    return Math.max(smash, floor);
  }

  healAmount(): number {
    return Math.max(4, Math.round(this.stats.maxHp * 0.25));
  }

  /** 한 라운드 실행. 프로그램이 짧으면 남은 차례는 쉬어요(몹은 계속 움직여요). */
  runRound(program: Block[]): RoundResult {
    if (this.outcome !== 'continue') return { ticks: [], outcome: this.outcome };
    const ticks: TickEvent[] = [];
    const total = this.ticksPerRound;
    const paid = new Set<string>();
    let scanning = false;
    let energy = this.energy;
    this.energyBonus = 0;
    this.missedWave = null;

    const doTick = (wanted: BattleCmd, path: string | null): void => {
      let card = wanted;
      const cost = path !== null && paid.has(path) ? 0 : CARD_COST[card];
      if (cost > energy) card = 'wait';
      else {
        energy -= cost;
        if (path !== null) paid.add(path);
      }
      const mobAction = this.intents(1)[0];
      const sample = this.sampleAt(this.patternIndex);
      if (card === 'scan') scanning = true;
      const ev: TickEvent = {
        balanceLocked: this.balanceLocked || undefined,
        forecast: this.mob.forecastPattern ? this.forecast() : undefined,
        classification: sample ? { features: [...sample.features], prediction: this.predictions(1)[0], actual: sample.label } : undefined,
        tick: ticks.length,
        path,
        card,
        wanted: card !== wanted ? wanted : undefined,
        mobAction,
        dealt: 0,
        taken: 0,
        blocked: false,
        guarded: false,
        healed: 0,
        mobHealed: 0,
        playerHp: 0,
        mobHp: 0,
        energy,
      };
      // 조건이 이 차례의 물결을 물었는데 기록이 없었으면 알려 줘요(규칙은 그대로, 안내만 해요).
      if (this.missedWave !== null) {
        ev.unknownWave = this.missedWave;
        this.missedWave = null;
      }
      // 1) 플레이어 행동
      if (card === 'attack') {
        if (this.balanceLocked || mobAction === 'guard' || sample?.label === 'friend') ev.blocked = true;
        else {
          ev.dealt = Math.min(this.mobHp, this.playerAttackDamage());
          this.mobHp -= ev.dealt;
        }
      } else if (card === 'heal') {
        ev.healed = this.healPlayer(this.healAmount());
      }
      // 2) 몹 행동(몹이 정화되면 행동하지 않아요)
      if (this.mobHp > 0) {
        if (card === 'attack' && sample?.label === 'friend') {
          // 친구 모습에 정화 빛을 쏘면 슬라임이 깜짝 놀라 장난기가 처음처럼 돌아와요.
          ev.mobAction = 'heal';
          ev.mobHealed = this.mob.hp - this.mobHp;
          this.mobHp = this.mob.hp;
        } else if (card !== 'attack' && sample?.label === 'playful') {
          // 장난꾸러기를 정화하지 않고 두면 공격 한 번만큼 장난기가 다시 자라요.
          const before = this.mobHp;
          this.mobHp = Math.min(this.mob.hp, this.mobHp + this.playerAttackDamage());
          ev.mobHealed = this.mobHp - before;
          if (ev.mobHealed > 0) ev.mobAction = 'heal';
        } else if (mobAction === 'attack' || mobAction === 'smash') {
          if (card === 'guard') ev.guarded = true;
          else {
            ev.taken = Math.min(this.playerHp, this.mobDamage(mobAction));
            this.playerHp -= ev.taken;
          }
        } else if (mobAction === 'heal') {
          const before = this.mobHp;
          this.mobHp = Math.min(this.mob.hp, this.mobHp + (this.mob.heal ?? 0));
          ev.mobHealed = this.mobHp - before;
        }
      }
      const value = this.values(1)[0];
      if (scanning && value !== null && this.mobHp > 0) {
        ev.observation = { value, action: mobAction };
        if (!this.observations.some(row => row.value === value && row.action === mobAction)) {
          this.observations.push({ ...ev.observation });
          if (this.observations.length > 24) this.observations.shift();
        }
      }
      if (this.mob.forecastPattern && this.mobHp > 0) this.actionHistory.push(mobAction);
      this.patternIndex++;
      ev.playerHp = this.playerHp;
      ev.mobHp = this.mobHp;
      ticks.push(ev);
      if (this.mobHp <= 0) this.outcome = 'win';
      else if (this.playerHp <= 0) this.outcome = 'lose';
    };

    const env: Env = {
      exec: (cmd, path) => doTick(BATTLE_CMDS.has(cmd) ? (cmd as BattleCmd) : 'wait', path),
      test: (cond: Cond) => this.test(cond),
      halted: () => this.outcome !== 'continue' || ticks.length >= total,
    };
    run(program, env, total);
    while (this.outcome === 'continue' && ticks.length < total) doTick('wait', null);

    this.round++;
    if (this.outcome === 'continue' && this.round >= MAX_ROUNDS) this.outcome = 'timeout';
    return { ticks, outcome: this.outcome };
  }

  test(cond: Cond): boolean {
    if (cond === 'forecastRisk') return !!this.mob.forecastPattern && this.forecastEnabled && this.forecast().risk;
    if (this.mob.forecastPattern && (cond.startsWith('enemy') || cond === 'modelPlayful' || cond === 'waveHigh' || cond === 'waveMiddle')) return false;
    if (this.mob.classifyPattern && cond.startsWith('enemy')) return false;
    if (cond === 'modelPlayful') return !!this.mob.classifyPattern && this.predictions(1)[0] === 'playful';
    if (this.mob.classifyPattern && (cond === 'waveHigh' || cond === 'waveMiddle')) return false;
    if (cond === 'waveHigh' || cond === 'waveMiddle') {
      const value = this.values(1)[0];
      if (value === null || value !== (cond === 'waveHigh' ? 3 : 2)) return false;
      // 관찰로 기록한 물결만 읽어요. 기록이 없어 거짓이 된 차례는 화면이 이유를 알려 줘요.
      if (this.observations.some(row => row.value === value)) return true;
      this.missedWave = value;
      return false;
    }
    // 안개 속에서는 정답을 미리 읽지 않고, 같은 물결을 살펴봤을 때의 행동만 사용해요.
    let now: MobAction;
    if (this.mob.dataPattern && cond.startsWith('enemy')) {
      const value = this.values(1)[0];
      if (value === null) return false;
      const row = this.observations.find(entry => entry.value === value);
      if (!row) {
        this.missedWave = value;
        return false;
      }
      now = row.action;
    } else {
      now = this.intents(1)[0];
    }
    switch (cond) {
      case 'enemyAttack':
        return now === 'attack' || now === 'smash';
      case 'enemyGuard':
        return now === 'guard';
      case 'enemyIdle':
        return now === 'idle';
      case 'enemyCharge':
        return now === 'charge';
      case 'enemySmash':
        return now === 'smash';
      case 'lowHp':
        return this.playerHp < this.stats.maxHp * 0.4;
      default:
        return false;
    }
  }
}

/** 프로그램의 각 카드 위치에 드는 에너지. 반복 몸체는 한 번만 세요. */
export function programCost(program: Block[]): number {
  let cost = 0;
  for (const b of program) {
    if (b.t === 'cmd' && BATTLE_CMDS.has(b.cmd)) cost += CARD_COST[b.cmd as BattleCmd];
    else if (b.t === 'repeat') cost += programCost(b.body);
    else if (b.t === 'if') cost += programCost(b.yes) + programCost(b.no);
  }
  return cost;
}
