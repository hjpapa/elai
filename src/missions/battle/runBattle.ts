import Phaser from 'phaser';
import { ITEMS } from '../../data/rpg/items';
import { MOBS } from '../../data/rpg/mobs';
import { ROBI_PARTS } from '../../data/rpg/robiParts';
import { MAPS } from '../../data/maps';
import type { BattleCmd, Block, Mission, MobAction, MobDef } from '../../data/schema';
import { battleMark } from '../../game/rpg/battleTally';
import { rateBattle } from '../../game/rpg/practice';
import { app } from '../../game/app';
import { Battle, CARD_COST, nextClueOnly, programCost, type Forecast, type TickEvent } from '../../game/battle/sim';
import type { BattleScene, BattleSceneData } from '../../game/scenes/BattleScene';
import { currentMusic, playMusic, playSfx } from '../../fx/sfx';
import { clear, h, lines, sleep } from '../../ui/dom';
import { icon, pxImg } from '../../ui/icons';
import { CMD_LABEL, INTENT_LABEL, cmdIcon, intentIcon } from '../../ui/labels';
import { battleConditions, battleGate, BATTLE_TEXT, conditionEditTip, defendedAndAdvanced, WAVE_TEXT, waveFeedback, wavesRecorded } from './guidance';
import { cmdKind, ProgramEditor } from '../../ui/programEditor';
import { playerLook } from '../../ui/portraits';
import type { MissionResult, Stars } from '../core/types';

export interface BattleOptions {
  intro?: string;
  hint?: string;
  /** 첫 라운드에 미리 들어 있는 카드(버그 벌레) */
  prefill?: Block[];
  canFlee?: boolean;
  practice?: boolean;
  floor?: BattleSceneData['floor'];
}

export interface BattleReport {
  outcome: 'win' | 'lose' | 'timeout' | 'flee';
  rounds: number;
  hints: number;
  /** 받은 피해 합계 */
  taken: number;
  maxHp: number;
  bestGuard: number;
  perfectRounds: number;
}

const CARDS: BattleCmd[] = ['attack', 'guard', 'heal', 'wait'];
const TICK_MS = 260;

function feedbackFor(mob: MobDef, ticks: TickEvent[], repeatUnlocked: boolean): { index: number; text: string } | null {
  for (const t of ticks) {
    if (t.balanceLocked && t.card === 'attack') return { index: t.tick, text: '자료의 치우침을 먼저 고쳐요.\n골렘의 보호막이 약해져요.' };
    // 놓은 카드가 에너지 때문에 쉬기로 바뀌었으면, 그 차례에 다쳤더라도 카드 탓이 아니라 에너지 탓이라고 알려 줘요.
    if (t.wanted) return { index: t.tick, text: '에너지가 모자라서 카드가 쉬기로 바뀌었어요.' + (repeatUnlocked ? '\n반복 안의 카드는 에너지를 한 번만 써요.' : '') };
    if (t.classification?.actual === 'friend' && t.card === 'attack') return { index: t.tick, text: '친구를 공격해서 정화가 되돌아갔어요.\n내 모델이 친구라면 기다려요.' };
    if (t.classification?.actual === 'playful' && t.card !== 'attack') return { index: t.tick, text: '장난꾸러기를 두면 장난기가 자라요.\n내 모델이 장난꾸러기라면 공격해요.' };
    if (t.taken > 0 && mob.hiddenPattern) return { index: t.tick, text: BATTLE_TEXT.sensorHint };
    if (t.taken > 0 && mob.forecastPattern) return { index: t.tick, text: BATTLE_TEXT.forecastMiss };
    if (t.taken > 0 && t.mobAction === 'smash') return { index: t.tick, text: '강타를 막지 못했어요!\n강타 예고 칸에는 막기를 놓아요.' };
    if (t.taken > 0) return { index: t.tick, text: '공격 예고 칸에 막기를 놓으면\n다치지 않아요.' };
  }
  const blocked = ticks.find(t => t.blocked);
  if (blocked) return { index: blocked.tick, text: '몹이 막을 때는 공격이 통하지 않아요.\n그때는 쉬거나 회복해요.' };
  return null;
}

/** 전투 한 판: Battle 장면(연출) + DOM 전투 화면(카드 놓기). 끝나면 결과를 돌려줘요. */
export async function runBattle(mobId: string, opts: BattleOptions = {}): Promise<BattleReport> {
  const originalMob = MOBS[mobId];
  const s = app.state;
  const stats = s.stats;
  const forecastUnlocked = s.data.robiParts.some(id => ROBI_PARTS[id]?.unlocks.forecast);
  const battle = new Battle({ stats, hp: opts.practice ? stats.maxHp : s.data.hp, slots: s.slots, mob: originalMob, balanceReady: !!originalMob.balanceRule && s.hasFlag(originalMob.balanceRule.flag), observations: s.data.observations?.[mobId], classificationModel: s.data.classificationModel, forecast: forecastUnlocked });
  const mob = battle.mob;
  const battleCards: BattleCmd[] = mob.dataPattern && s.data.robiParts.some(id => ROBI_PARTS[id]?.unlocks.cards?.includes('scan')) ? [...CARDS, 'scan'] : CARDS;
  const repeatUnlocked = s.data.robiParts.some(id => ROBI_PARTS[id]?.unlocks.repeat);
  const conditions = battleConditions(mob, s.data.robiParts);
  const programMode = repeatUnlocked || conditions.length > 0;
  const hasObserved = () => !!s.data.observations?.[mobId]?.length;
  const editor = programMode ? new ProgramEditor({
    palette: battleCards, allowRepeat: repeatUnlocked, allowIf: conditions,
    ifLockReason: mob.dataPattern ? () => hasObserved() ? null : WAVE_TEXT.intro : undefined,
    // 블록 수는 막지 않아요(2026-12-18). 길게 짜도 맞으면 이기고, 반복은 에너지를 아껴서 더 빨리 이겨요.
    maxRepeat: battle.ticksPerRound, costs: CARD_COST,
  }, opts.prefill) : null;
  editor?.el.classList.add('inline');
  const sm = app.game.scene;
  const worldOn = sm.isActive('World');
  if (worldOn) sm.pause('World');
  app.ui.hud.hidden = true;
  const prevMusic = currentMusic();
  playMusic('battle');

  const scene = sm.getScene('Battle') as BattleScene;
  const ready = new Promise<void>((r) => scene.events.once(Phaser.Scenes.Events.CREATE, () => r()));
  sm.run('Battle', { mob, save: s.data, floor: opts.floor ?? (MAPS[s.data.location.map]?.theme === 'workshop' ? 'tile-wood' : MAPS[s.data.location.map]?.theme === 'cave' ? 'tile-cave' : MAPS[s.data.location.map]?.theme === 'desert' ? 'tile-sand' : MAPS[s.data.location.map]?.theme === 'harbor' ? 'tile-dock' : MAPS[s.data.location.map]?.theme === 'lab' ? 'tile-lab' : MAPS[s.data.location.map]?.theme === 'observatory' ? 'tile-observatory' : MAPS[s.data.location.map]?.theme === 'castle' ? 'tile-castle' : 'tile-grass') } satisfies BattleSceneData);
  await ready;

  // ── DOM ──
  const mobHp = h('div', { class: 'bar hp' }, h('i'), h('span'));
  const top = h(
    'div',
    { class: 'battle-top' },
    h('div', { class: 'row' }, pxImg(icon(mob.sprite, 0), mob.size === 48 ? 56 : 40), h('div', { class: 'grow' }, h('h3', {}, mob.name, mob.boss ? ' · 보스' : ''), mobHp)),
  );
  const myHp = h('div', { class: 'bar hp' }, h('i'), h('span'));
  const myEn = h('div', { class: 'bar en' }, h('i'), h('span'));
  const grid = h('div', { class: 'ticks' });
  const palette = h('div', { class: 'palette' });
  const recordTable = h('table', { class: 'observation-table' });
  const records = h('details', { class: 'battle-records', hidden: !mob.dataPattern }, h('summary', {}, '관찰 기록 보기'), recordTable);
  const forecastBox = h('section', { class: 'battle-forecast', hidden: !mob.forecastPattern, 'aria-label': '다음 행동 예측' });
  const say = h('div', { class: 'robi-say' });
  const runBtn = h('button', { class: 'btn primary' }, '▶ 실행');
  const hintBtn = h('button', { class: 'btn accent' }, pxImg(icon('icon-hint'), 22), '힌트');
  const snacks = ['apple', 'jelly', 'honeyApple', 'bigJelly']
    .map(id => ITEMS[id])
    .filter(item => opts.practice || !item.effect?.practiceOnly)
    .map(item => ({ item, button: h('button', { class: 'btn small' }) }));
  const fleeBtn = h('button', { class: 'btn small ghost', hidden: !opts.canFlee }, opts.practice ? '그만하기' : '도망가기');
  const bottom = h(
    'div',
    { class: 'battle-bottom' + (programMode ? ' program-mode' : '') },
    h('div', { class: 'fighters' }, pxImg(playerLook(s.data), 40), h('div', { class: 'grow' }, myHp, myEn)),
    grid,
    !programMode && h('div', { style: 'height:8px' }),
    editor?.el ?? palette,
    records,
    forecastBox,
    !programMode && h('div', { style: 'height:8px' }),
    say,
    h('div', { class: 'row end', style: 'margin-top:8px' }, fleeBtn, ...snacks.map(s => s.button), hintBtn, runBtn),
  );
  app.ui.dock.append(top, bottom);

  const talk = (text: string, mood = '') => {
    say.className = `robi-say ${mood}`;
    clear(say);
    say.append(pxImg(icon('char-robi', 0), 36), h('div', {}, ...lines(text)));
  };
  const setBar = (bar: HTMLElement, v: number, max: number, label: string) => {
    (bar.firstChild as HTMLElement).style.width = `${Math.max(0, v / max) * 100}%`;
    (bar.lastChild as HTMLElement).textContent = label;
  };

  /** 저장된 관찰 기록의 물결 값(전투 중에는 차례마다 늘어나요) */
  const recordedWaves = () => new Set((s.data.observations?.[mobId] ?? []).map(row => row.value));
  const battleIntro = () => {
    if (mob.dataPattern) return hasObserved() ? WAVE_TEXT.introReady : WAVE_TEXT.intro;
    if (mob.hiddenPattern) return BATTLE_TEXT.sensorIntro;
    if (mob.classifyPattern) return BATTLE_TEXT.modelIntro;
    if (mob.forecastPattern) return battle.round ? BATTLE_TEXT.forecastNext : BATTLE_TEXT.forecastIntro;
    return opts.intro ?? `${mob.name}의 예고를 보고 카드를 놓아요.\n준비되면 ▶ 실행!`;
  };
  const refreshRecords = () => {
    clear(recordTable);
    recordTable.append(h('thead', {}, h('tr', {}, h('th', {}, '물결'), h('th', {}, '관찰한 행동'))));
    const rows = s.data.observations?.[mobId] ?? [];
    const body = h('tbody');
    if (!rows.length) body.append(h('tr', {}, h('td', { colspan: 2 }, '살펴보기로 기록을 모아요.')));
    for (const row of rows) body.append(h('tr', {}, h('td', {}, String(row.value)), h('td', {}, INTENT_LABEL[row.action])));
    recordTable.append(body);
  };
  refreshRecords();

  let slots: (BattleCmd | null)[] = [];
  let cursor = 0;
  let hints = 0;
  let taken = 0;
  let busy = false;
  let firstRound = true;

  const program = (): Block[] => editor?.value ?? slots.map(c => ({ t: 'cmd', cmd: c ?? 'wait' }));
  /**
   * 이번 판에 쓸 에너지. 예고가 보이는 몹은 미리 보기로 정확히 세요(만약은 실행할 갈래만, 한 판이 끝난 뒤 블록은 빼요).
   * 숨은 행동 몹은 어느 갈래로 갈지 몰라 모든 카드 칸을 더해요(블록 수 제한이 없어서 실제보다 클 수 있어요).
   */
  const energyUse = (): { need: number; exact: boolean } => {
    const ticks = battle.preview(program());
    if (ticks.some(t => !t)) return { need: programCost(program()), exact: false };
    const seen = new Set<string>();
    let need = 0;
    for (const t of ticks) {
      if (!t || t.path === null || seen.has(t.path)) continue;
      seen.add(t.path);
      need += CARD_COST[t.wanted ?? t.card];
    }
    return { need, exact: true };
  };
  const refreshBars = () => {
    setBar(mobHp, battle.mobHp, mob.hp, `${battle.mobHp} / ${mob.hp}`);
    setBar(myHp, battle.playerHp, stats.maxHp, `체력 ${battle.playerHp} / ${stats.maxHp}`);
    const { need, exact } = energyUse();
    // 초등학생은 음수를 아직 배우지 않아서 0에서 멈추고, 모자라면 글로 알려 줘요.
    const left = Math.max(0, battle.energy - need);
    const short = need > battle.energy ? (exact ? ' · 모자라요' : ' · 모자랄 수 있어요') : '';
    setBar(myEn, left, battle.energy, `에너지 ${left} / ${battle.energy}${short}`);
    myEn.classList.toggle('over', need > battle.energy);
    for (const { item, button } of snacks) {
      const label = item.id === 'apple' ? '사과' : item.id === 'jelly' ? '젤리' : item.name;
      button.replaceChildren(pxImg(icon(item.icon), 20), label + ' ' + s.itemQty(item.id));
      button.disabled = busy || !s.itemQty(item.id) || (!!item.effect?.heal && battle.playerHp >= stats.maxHp);
    }
    runBtn.disabled = busy;
    editor?.setLocked(busy);
    hintBtn.disabled = busy;
  };

  /** 실행 중에는 이번 라운드에 몹이 실제로 한 행동을 보여 줘요(계산이 이미 다음 라운드로 넘어가 있어서). */
  let shownIntents: (MobAction | null)[] | null = null;
  let revealedTicks = 0;
  let shownValues: (number | null)[] | null = null;
  let shownFeatures: (number[] | null)[] | null = null;
  let shownPredictions: (string | null)[] | null = null;
  let shownTicks: TickEvent[] | null = null;
  let shownForecast: Forecast | null = null;
  const renderForecast = () => {
    clear(forecastBox);
    if (!mob.forecastPattern) return;
    if (!forecastUnlocked) {
      forecastBox.append(h('p', {}, '예측 모듈을 찾으면 기록으로 다음 행동을 짐작할 수 있어요.'));
      return;
    }
    const prediction = shownForecast ?? battle.forecast();
    forecastBox.append(h('p', {}, `직전: ${prediction.previous ? INTENT_LABEL[prediction.previous] : '관찰 전'} · 전이 기록 ${prediction.samples}개`));
    forecastBox.append(h('strong', {}, prediction.samples
      ? `다음 강타 비율 ${Math.round(prediction.smashRate * 100)}% · ${prediction.risk ? '조심해서 막아요' : '관찰된 강타가 없어요'}`
      : '자료가 부족해요. 먼저 막기로 관찰해요.'));
    const body = h('tbody');
    for (const [action, count] of Object.entries(prediction.counts) as [MobAction, number][]) {
      if (count) body.append(h('tr', {}, h('td', {}, INTENT_LABEL[action]), h('td', {}, String(count)), h('td', {}, Math.round(count / prediction.samples * 100) + '%')));
    }
    const details = h('details', {}, h('summary', {}, '전이 횟수·비율 보기'),
      h('table', { class: 'observation-table' }, h('thead', {}, h('tr', {}, h('th', {}, '다음 행동'), h('th', {}, '횟수'), h('th', {}, '비율'))), body));
    forecastBox.append(details, h('p', { class: 'muted' }, '기록이 많아도 예측은 틀릴 수 있어요.'));
  };
  const renderGrid = (marks: Map<number, 'run' | 'err'> = new Map()) => {
    renderForecast();
    const n = battle.ticksPerRound;
    const intents = shownIntents ?? battle.displayIntents(n);
    grid.style.gridTemplateColumns = `56px repeat(${n}, minmax(40px, 1fr))`;
    clear(grid);
    grid.append(h('div', { class: 'muted', style: 'align-self:center' }, mob.name.length > 4 ? '몹' : mob.name));
    // 물결과 슬라임은 다음 한 차례만 미리 보여요. 나머지는 규칙·모델이 실행하면서 읽어요.
    const values = nextClueOnly(shownValues ?? battle.values(n), revealedTicks);
    const features = nextClueOnly(shownFeatures ?? battle.features(n), revealedTicks);
    const predictions = nextClueOnly(shownPredictions ?? battle.predictions(n), revealedTicks);
    /** 물결 높이만 보여 주고, 실제 행동은 그 차례를 실행할 때 공개해요. */
    const waveCell = (value: number | null) => value === null
      ? h('div', { class: 'intent unknown', 'aria-label': '실행할 때 알 수 있어요' }, '?', mob.hiddenPattern ? null : h('small', { class: 'later' }, '실행하면 보여요'))
      : h('div', { class: 'intent unknown wave' }, '물결 ' + value);
    const labelName = (id: string | null | undefined) => id === 'playful' ? '장난' : id === 'friend' ? '친구' : '미학습';
    /** 분류 칸: 실행 전에는 특징과 내 모델의 판단만, 실행한 차례에만 실제 이름표를 보여 줘요. */
    const sampleCell = (i: number) => {
      const f = features[i] ?? [];
      const actual = i < revealedTicks ? shownTicks?.[i]?.classification?.actual : undefined;
      const mark = actual === undefined ? '' : actual === predictions[i] ? ' ✓' : ' ✗';
      return h('div', { class: 'intent unknown', 'aria-label': `뛰는 높이 ${f[0]}, 점무늬 수 ${f[1]}` + (actual ? `, 실제 ${labelName(actual)}, 내 모델이 ${actual === predictions[i] ? '맞혔어요' : '틀렸어요'}` : `, 내 모델 ${labelName(predictions[i])}`) },
        h('span', {}, '높이 ' + f[0]), h('span', {}, '점 ' + f[1]),
        h('small', {}, actual ? '실제 ' + labelName(actual) + mark : '내 모델: ' + labelName(predictions[i])));
    };
    intents.forEach((a, i) => grid.append(a === null
      ? mob.forecastPattern
        ? h('div', { class: 'intent unknown', 'aria-label': i === 0 && !shownIntents ? '이번 차례 예측' : '진행하며 예측' },
          i === 0 && !shownIntents && forecastUnlocked ? h('small', {}, battle.forecast().samples ? '강타 ' + Math.round(battle.forecast().smashRate * 100) + '%' : '자료 부족') : h('small', {}, '진행하며 예측'))
        : features[i]
        ? sampleCell(i)
        : waveCell(values[i])
      // 물결 몹은 실행한 칸에 물결과 행동을 함께 남겨서, 어떤 물결에 무엇을 했는지 볼 수 있어요.
      : h('div', { class: 'intent ' + a + (values[i] === null ? '' : ' wave') }, pxImg(icon(intentIcon(a)), 32), INTENT_LABEL[a], values[i] === null ? null : h('small', {}, '물결 ' + values[i]))));
    grid.append(h('div', { class: 'muted', style: 'align-self:center' }, editor ? '내 카드' : '나'));
    if (editor) {
      const preview = shownTicks
        ? Array.from({ length: n }, (_, i) => (mob.hiddenPattern || mob.dataPattern || mob.classifyPattern || mob.forecastPattern) && i >= revealedTicks ? null : shownTicks?.[i] ?? null)
        : battle.preview(editor.value);
      for (let i = 0; i < n; i++) {
        const t = preview[i];
        if (!t && (mob.hiddenPattern || mob.dataPattern || mob.classifyPattern || mob.forecastPattern)) {
          grid.append(h('div', { class: 'tick' }, h('div', { class: 'bslot unknown', 'aria-label': (i + 1) + '번째: 실행하며 결정' }, '?', h('small', {}, '실행하며 결정'))));
          continue;
        }
        const card = t?.card ?? 'wait';
        const cell = h('div', { class: ['bslot filled', cmdKind(card), t?.path == null ? 'empty' : '', t?.wanted ? 'err' : '', marks.get(i) ?? ''].join(' '),
          'aria-label': (i + 1) + '번째 미리 보기: ' + CMD_LABEL[card], title: t?.wanted ? '에너지가 모자라 쉬어요' : CMD_LABEL[card] },
          pxImg(icon(cmdIcon(card)), 30), CMD_LABEL[card]);
        grid.append(h('div', { class: 'tick' }, cell));
        if (marks.get(i) === 'run') cell.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      }
      return;
    }
    for (let i = 0; i < n; i++) {
      const c = slots[i];
      const mark = marks.get(i);
      const slot = h(
        'button',
        {
          class: `bslot ${c ? `filled ${cmdKind(c)}` : ''} ${i === cursor && !busy ? 'cur' : ''} ${mark ?? ''}`,
          'aria-label': `${i + 1}번째 칸`,
          onclick: () => {
            if (busy) return;
            cursor = i;
            renderGrid();
          },
        },
        c ? pxImg(icon(cmdIcon(c)), 30) : null,
        c ? CMD_LABEL[c] : `${i + 1}`,
      );
      if (c && !busy) {
        slot.append(
          h(
            'button',
            {
              class: 'x',
              'aria-label': '카드 빼기',
              onclick: (e: Event) => {
                e.stopPropagation();
                slots[i] = null;
                cursor = i;
                renderGrid();
                refreshBars();
              },
            },
            '✕',
          ),
        );
      }
      grid.append(h('div', { class: 'tick' }, slot));
    }
  };

  const renderPalette = () => {
    clear(palette);
    for (const c of battleCards) {
      palette.append(
        h(
          'button',
          {
            class: `pblock ${cmdKind(c)}`,
            onclick: () => {
              if (busy) return;
              slots[cursor] = c;
              playSfx('click');
              const next = slots.findIndex((x, i) => i > cursor && !x);
              cursor = next >= 0 ? next : Math.min(cursor + 1, battle.ticksPerRound - 1);
              renderGrid();
              refreshBars();
            },
          },
          pxImg(icon(cmdIcon(c)), 28),
          CMD_LABEL[c],
          h('span', { class: 'cost' }, `에너지 ${CARD_COST[c]}`),
        ),
      );
    }
  };

  const newRound = () => {
    slots = Array(battle.ticksPerRound).fill(null);
    if (firstRound && opts.prefill) {
      opts.prefill.forEach((b, i) => {
        if (b.t === 'cmd' && i < slots.length) slots[i] = b.cmd as BattleCmd;
      });
    }
    firstRound = false;
    cursor = Math.max(0, slots.indexOf(null));
    renderGrid();
    refreshBars();
  };

  let showingTip = false;
  editor?.onChange(() => {
    renderGrid();
    refreshBars();
    const tip = conditionEditTip(editor.value, mob.dataPattern ? recordedWaves() : undefined);
    if (tip) talk(tip, 'hint');
    else if (showingTip) talk(battleIntro());
    showingTip = !!tip;
  });

  for (const { item, button } of snacks) {
    button.addEventListener('click', () => {
      if (busy || button.disabled || !s.removeItem(item.id)) return;
      if (item.effect?.heal) {
        battle.healPlayer(item.effect.heal);
        playSfx('heal');
      } else if (item.effect?.energy) {
        battle.addEnergy(item.effect.energy);
        playSfx('item');
        talk('에너지가 늘었어요!\n이번 차례에 더 쓸 수 있어요.', 'good');
      }
      renderGrid();
      refreshBars();
    });
  }
  hintBtn.addEventListener('click', () => {
    hints++;
    let hint = opts.hint ?? '공격과 강타가 오면 막아요.\n빈틈을 찾아 공격해요.';
    if (mob.hiddenPattern) hint = BATTLE_TEXT.sensorHint;
    if (mob.dataPattern) hint = wavesRecorded(mob, recordedWaves()) ? WAVE_TEXT.hintUse : WAVE_TEXT.hintCollect;
    if (mob.classifyPattern) hint = BATTLE_TEXT.modelHint;
    if (mob.forecastPattern) hint = battle.round ? BATTLE_TEXT.forecastNext : BATTLE_TEXT.forecastHint;
    talk(`힌트: ${hint}`, 'hint');
  });

  renderPalette();
  newRound();
  if (opts.practice && opts.intro) talk(opts.intro);
  else if (mob.balanceRule) talk(battle.balanceLocked ? '자료가 치우쳐 보호막이 단단해요.\n먼저 자료 고치기 미션을 해요.' : `자료를 고쳐 보호막이 약해졌어요.\n체력 ${mob.hp} · 공격 ${mob.atk} · 방어 ${mob.def}`);
  else talk(battleIntro());

  let chain = 0, bestGuard = 0, perfectRounds = 0;
  const outcome = await new Promise<BattleReport['outcome']>((resolve) => {
    fleeBtn.addEventListener('click', () => !busy && resolve('flee'));
    runBtn.addEventListener('click', async () => {
      if (busy) return;
      busy = true;
      refreshBars();
      renderGrid();
      shownIntents = battle.displayIntents();
      shownValues = battle.values();
      shownFeatures = battle.features();
      shownPredictions = battle.predictions();
      revealedTicks = 0;
      shownForecast = mob.forecastPattern ? battle.forecast() : null;
      const result = battle.runRound(program());
      const attacks = result.ticks.filter(t => t.mobAction === 'attack' || t.mobAction === 'smash');
      if (attacks.length && result.ticks.every(t => !t.taken)) perfectRounds++;
      for (const tick of attacks) {
        if (tick.guarded) bestGuard = Math.max(bestGuard, ++chain);
        else if (tick.taken) chain = 0;
      }
      shownTicks = result.ticks;

      let shownMobHp = battle.mobHp + result.ticks.reduce((n, t) => n + t.dealt - t.mobHealed, 0);
      let shownHp = battle.playerHp + result.ticks.reduce((n, t) => n + t.taken - t.healed, 0);
      for (const t of result.ticks) {
        shownForecast = t.forecast ?? null;
        revealedTicks = t.tick + 1;
        // 분류 몹은 행동 대신 실제 이름표를 그 차례에만 보여 줘요(sampleCell).
        if (!mob.classifyPattern) shownIntents[t.tick] = t.mobAction;
        renderGrid(new Map([[t.tick, 'run']]));
        editor?.highlight(t.path);
        await scene.playerAct(t.card, t.dealt, t.blocked, t.healed);
        playSfx(t.card === 'attack' ? (t.blocked ? 'guard' : 'hit') : t.card === 'heal' ? 'heal' : t.card === 'guard' ? 'guard' : 'click');
        shownMobHp -= t.dealt;
        shownHp += t.healed;
        setBar(mobHp, shownMobHp, mob.hp, `${shownMobHp} / ${mob.hp}`);
        if (t.mobHp > 0 || t.dealt === 0) {
          await scene.mobAct(t.mobAction, t.taken, t.guarded, t.mobHealed);
          if (t.taken) playSfx('hit');
          shownHp -= t.taken;
          shownMobHp += t.mobHealed;
        }
        if (t.observation) { s.recordObservations(mobId, [t.observation]); refreshRecords(); }
        taken += t.taken;
        setBar(myHp, shownHp, stats.maxHp, `체력 ${shownHp} / ${stats.maxHp}`);
        setBar(mobHp, shownMobHp, mob.hp, `${shownMobHp} / ${mob.hp}`);
        const last = t === result.ticks[result.ticks.length - 1];
        if (last) scene.events.emit('round-complete', result.ticks);
        // 연습 승리에는 정화 연출이 없어 마지막 차례의 글을 읽을 시간을 남겨요.
        await sleep(last && opts.practice && result.outcome === 'win' ? 750 : TICK_MS);
      }
      if (result.outcome === 'win') {
        if (!opts.practice) {
          await scene.purify();
          playSfx('purify');
        }
        resolve('win');
        return;
      }
      if (result.outcome !== 'continue') {
        // 물결 몹에서 쓰러질 때는 왜 못 막았는지 먼저 알려 줘요(기록이 없으면 '만약'이 물결을 몰라요).
        const why = result.outcome === 'lose' && mob.dataPattern ? waveFeedback(result.ticks, recordedWaves()) : null;
        if (why) {
          talk(why.text, 'bad');
          await sleep(2400);
        }
        await scene.faint();
        resolve(result.outcome);
        return;
      }
      const success = defendedAndAdvanced(result.ticks);
      const fb = success ? null : (mob.dataPattern ? waveFeedback(result.ticks, recordedWaves()) : null) ?? feedbackFor(mob, result.ticks, repeatUnlocked);
      if (fb) {
        const glasses = s.helpers.debugGlasses;
        if (glasses && editor) editor.highlight(result.ticks[fb.index]?.path ?? null, 'err');
        renderGrid(glasses ? new Map([[fb.index, 'err']]) : new Map());
        talk(fb.text, 'bad');
        await sleep(1400);
      } else if (success) talk(BATTLE_TEXT.goodRule, 'good');
      else if (mob.dataPattern) talk(wavesRecorded(mob, recordedWaves()) ? WAVE_TEXT.goodReady : WAVE_TEXT.goodCollect, 'good');
      else if (mob.hiddenPattern || mob.classifyPattern || mob.forecastPattern) talk(battleIntro(), 'good');
      else talk('잘했어요! 다음 예고를 보고 또 카드를 놓아요.', 'good');
      busy = false;
      shownIntents = null;
      shownValues = null;
      shownFeatures = null;
      shownPredictions = null;
      shownTicks = null;
      shownForecast = null;
      revealedTicks = 0;
      editor?.highlight(null);
      newRound();
    });
  });

  // ── 정리 ──
  top.remove();
  bottom.remove();
  sm.stop('Battle');
  if (worldOn) sm.resume('World');
  app.ui.hud.hidden = false;
  playMusic(prevMusic);

  if (!opts.practice) {
    if (outcome === 'win' || outcome === 'flee') s.setHp(battle.playerHp);
    else s.fullHeal();
    if (outcome === 'win') s.addDexMob(mobId);
    const mark = battleMark(outcome, battle.round);
    if (mark) s.recordBattle(mobId, mark);
  }
  s.progressDaily({
    kind: 'battle', guards: bestGuard, perfect: perfectRounds,
    practiceWin: opts.practice && outcome === 'win' ? mob.chapter : undefined,
    threeStars: taken === 0,
  });
  return { outcome, rounds: battle.round, hints, taken, maxHp: stats.maxHp, bestGuard, perfectRounds };
}

export function battleStars(r: BattleReport): Stars {
  return rateBattle(r);
}

/** 전투 미션(연습 전투, 보스) */
export async function battleMission(mission: Mission): Promise<MissionResult | null> {
  if (mission.kind !== 'battle' || !mission.data) return null;
  const d = mission.data;
  const gate = battleGate(MOBS[d.mob], app.state.data);
  if (gate) {
    app.ui.toast(gate, icon('char-robi', 0), 3200);
    return null;
  }
  const r = await runBattle(d.mob, { intro: d.intro, hint: d.hint, prefill: d.prefill ?? MOBS[d.mob]?.prefill });
  if (r.outcome === 'flee') return null;
  if (r.outcome !== 'win') {
    app.ui.toast(r.outcome === 'timeout' ? '로비가 지쳤어요. 쉬고 다시 해 봐요!' : '쓰러졌어요! 로비가 치료해 줬어요.', icon('char-robi', 0));
  }
  return { success: r.outcome === 'win', stars: r.outcome === 'win' ? battleStars(r) : 0, attempts: Math.max(1, r.rounds), hints: r.hints };
}
