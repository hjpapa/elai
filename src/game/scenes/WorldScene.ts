import { showEnding } from '../../ui/ending';
import { visibleHat } from '../rpg/look';
import { openDaily, notifyDaily } from '../../ui/daily';
import { openCraft } from '../../ui/craft';
import { openShop } from '../../ui/shop';
import { storyForVisit } from '../rpg/story';
import { shouldShowEnding } from '../rpg/ending';
import Phaser from 'phaser';
import { MAPS } from '../../data/maps';
import { NPCS } from '../../data/npcs';
import { ITEMS } from '../../data/rpg/items';
import { MOBS } from '../../data/rpg/mobs';
import { ROBI_PARTS } from '../../data/rpg/robiParts';
import type { Chapter, MapDef, MapObject, Point } from '../../data/schema';
import { playMusic, playSfx, type MusicTheme } from '../../fx/sfx';
import type { BattleSceneData } from './BattleScene';
import { BONUS_STREAKS, DAILY_LOOT } from '../../data/rpg/loot';
import { breakStreak, practiceFor, practiceOpen, rateBattle, rollPracticeLoot, todayKey } from '../rpg/practice';
import { runBattle } from '../../missions/battle/runBattle';
import { battleGate } from '../../missions/battle/guidance';
import { refreshUnlocked } from '../../services/remote';
import { flushSave, requestSave } from '../../services/save';
import { icon } from '../../ui/icons';
import { showResult } from '../../ui/rewards';
import { app, classUnlock } from '../app';
import { ASSET_BY_KEY, originOf } from '../assets';
import { fitArt } from '../density';
import { Actor } from '../iso/actor';
import { drawCliffs, drawEdges, drawRims } from '../iso/edgeArt';
import { cliffFaces, edgeFaces, rimEdges } from '../iso/edges';
import { isoToScreen, liftPx, screenToIso } from '../iso/iso';
import {
  BLOCK_TEXTURE,
  TILE_TEXTURE,
  baseWalkable,
  buildCells,
  findPath,
  heightAt,
  makeStep,
  objFlag,
  objectSolid,
  objectVisible,
  type Cell,
  type StepFn,
} from '../iso/mapRuntime';
import { getMission } from '../../data/chapters';
import { GUIDE_EVENT, guideTarget, extraMissionFor, hasExtraMission, hasNewMission, type GuideTarget } from '../rpg/guide';
import { canStart, entryChapter, portalGate } from '../rpg/progress';
import { applySkipKit } from '../rpg/skip';
import { DAYLIGHT_DEPTH, NO_DAYLIGHT, daylightNow, hasDayCycle } from '../daylight';
import { addLight } from '../light';
import { WORLD_ZOOM, canvasRatio, crispZoom } from '../screen';
import { addShadow } from '../shadow';
import { clear, h } from '../../ui/dom';
import { isTouchFirst, touchControls, type TouchControls } from '../../ui/touchControls';

export interface WorldData {
  /** 코드 입장 RPC가 방금 열린 장을 반환한 첫 장면이에요. */
  hasFreshUnlocks?: boolean;
  map?: string;
  at?: Point;
}

/** 칸에 그려진 그림(바닥·블록·소품은 그림, 높은 칸의 옆면은 그래픽) */
type Art = Phaser.GameObjects.Image | Phaser.GameObjects.Graphics;

interface View {
  obj: MapObject;
  actor?: Actor;
  image?: Phaser.GameObjects.Image;
  home: Point;
  talkIndex: number;
}

/** 화면을 누른 곳: 걸어갈 칸과(NPC·상자를 눌렀다면) 대상 */
interface TapGoal {
  goal: Point;
  target?: View;
  /** 누른 바닥 칸(고리 표시) */
  tile: Point;
}

const WALK_TYPES = new Set(['portal', 'pickup', 'sign']);
/**
 * 방향키 → 칸 방향. 키가 가리키는 화면 방향 그대로 움직여요(아이소라서 화면 위쪽 = 칸의 (-1, -1)).
 * 두 키를 함께 누르면 대각선(↗↘↙↖)으로 가요. 좁은 길에서 막히면 keyStep이 길을 따라 옆으로 미끄러져요.
 */
const KEY_DIRS: { keys: string[]; d: [number, number] }[] = [
  { keys: ['ArrowUp', 'Up', 'KeyW', 'w'], d: [-1, -1] },
  { keys: ['ArrowRight', 'Right', 'KeyD', 'd'], d: [1, -1] },
  { keys: ['ArrowDown', 'Down', 'KeyS', 's'], d: [1, 1] },
  { keys: ['ArrowLeft', 'Left', 'KeyA', 'a'], d: [-1, 1] },
];
/** 두 키를 "함께" 누를 때 손가락이 조금 어긋나도 한 번에 대각선으로 가도록 첫 걸음을 이만큼 기다려요(ms). */
const CHORD_MS = 60;
const ACTION_KEYS = new Set(['Space', ' ', 'Enter', 'KeyE', 'e']);
/** 가까이 있는 것에 따라 행동 단추·안내에 보여 줄 말 */
const ACTION_LABEL: Partial<Record<MapObject['type'], string>> = {
  npc: '말하기',
  chest: '열기',
  door: '열기',
  sign: '읽기',
  portal: '들어가기',
  pickup: '줍기',
  mob: '정화하기',
  game: '놀이하기',
  craft: '만들기',
  board: '보기',
};

/** 맵 분위기별 배경색·배경 음악·전투 바닥 */
const THEME: Record<MapDef['theme'], { bg: string; music: MusicTheme; floor: BattleSceneData['floor'] }> = {
  village: { bg: '#1b1f2a', music: 'village', floor: 'tile-grass' },
  forest: { bg: '#1b1f2a', music: 'forest', floor: 'tile-grass' },
  dungeon: { bg: '#10161a', music: 'dungeon', floor: 'tile-stone' },
  workshop: { bg: '#1b1f2a', music: 'village', floor: 'tile-wood' },
  cave: { bg: '#0d101c', music: 'dungeon', floor: 'tile-cave' },
  desert: { bg: '#684b3f', music: 'forest', floor: 'tile-sand' },
  harbor: { bg: '#344d78', music: 'village', floor: 'tile-dock' },
  lab: { bg: '#344d78', music: 'village', floor: 'tile-lab' },
  observatory: { bg: '#293044', music: 'village', floor: 'tile-observatory' },
  castle: { bg: '#4c3848', music: 'village', floor: 'tile-castle' },
  room: { bg: '#2b2433', music: 'village', floor: 'tile-room' },
};

/** 0·1 프레임이 번갈아 켜지는 장식 소품(맵 데이터가 프레임을 정하지 않는 것만 넣어요) */
const BLINK_PROPS: ReadonlySet<string> = new Set(['prop-lamp-shelf']);

/** 아이소 월드: 맵 그리기, 걷기·길찾기, 오브젝트와 상호작용, 안개, 몹 돌아다니기 */
export class WorldScene extends Phaser.Scene {
  private def!: MapDef;
  private cells!: Cell[][];
  private player!: Actor;
  private robi: Actor | null = null;
  private views: View[] = [];
  /** 칸마다 그 칸에 그려진 바닥·블록·소품 그림(안개용) */
  private artAt = new Map<string, Art[]>();
  /** 높은 칸의 땅(타일·옆면). 플레이어보다 높을 때만 앞에서 반투명해져요. */
  private raised = new Set<Art>();
  /** 높이 규칙(반 단까지만 오르내려요) */
  private step!: StepFn;
  /** 맵에서 가장 높은 칸(누른 곳 찾기) */
  private maxHeight = 0;
  private water: Phaser.GameObjects.Image[] = [];
  /** 소품에 딸린 그림자·불빛(소품이 숨으면 같이 숨어요. 불빛은 켜지는 프레임일 때만 보여요) */
  private grounded: { owner: Phaser.GameObjects.Image; deco: Phaser.GameObjects.Image; frames?: readonly number[] }[] = [];
  /** 밤 불빛(시간대 빛 판 위) */
  private nightGlows: Phaser.GameObjects.Image[] = [];
  /** 시간대 빛: 바깥 맵을 은은하게 물들이는 곱하기 색 판(시간이 흐르지 않는 맵은 null) */
  private daylight: Phaser.GameObjects.Rectangle | null = null;
  private lastNight = -1;
  private visited!: Uint8Array;
  private walking = false;
  /** 누른 곳으로 길을 따라 걷는 중 */
  private pathing = false;
  /** 길을 따라 걷는 중에 새로 누른 곳(이번 걸음을 마치면 그쪽으로 가요) */
  private nextTap: TapGoal | null = null;
  private lastStep = 0;
  private graceUntil = 0;
  private dirty = true;
  private offState: (() => void) | null = null;
  /** 눌려 있는 키(event.code와 event.key를 함께 기록) */
  private pressed = new Set<string>();
  /** 첫 걸음을 기다리는 동안 눌린 키(그사이 손을 떼도 한 칸은 가요) */
  private tapKeys = new Set<string>();
  private tapPending = false;
  /** 앞서 미끄러져 간 쪽(같은 길을 계속 따라가게) */
  private lastSlide: [number, number] | null = null;

  // ── 길 안내 ──
  /** NPC 머리 위 느낌표(지금 시작할 수 있는 미션이 있을 때) */
  private questMarks = new Map<View, Phaser.GameObjects.Image>();
  /** 느낌표를 띄울 NPC(바로 옆에 서면 말하기 표시로 바뀌어요) */
  private questNeed = new Set<View>();
  /** 목표 쪽으로 가는 문 위에 뜨는 화살표 */
  private targetMark: Phaser.GameObjects.Image | null = null;
  /** 다음 할 일을 하러 이 맵에서 가야 할 곳(미로처럼 안개가 있는 맵에서는 안내하지 않아요) */
  private target: GuideTarget | null = null;
  /** 길 안내를 누르면 바닥에 놓이는 발자국 */
  private steps: Phaser.GameObjects.Image[] = [];
  /** 목표가 화면 밖일 때 화면 가장자리에 뜨는 화살표 */
  private edgeArrow: HTMLImageElement | null = null;
  private calm = false;

  // ── 조작 ──
  /** 터치 조이스틱이 가리키는 칸 방향(손을 떼면 null) */
  private stickDir: [number, number] | null = null;
  private touch: TouchControls | null = null;
  /** 바로 옆에서 말하거나 열 수 있는 것 */
  private near: View | undefined;
  /** 가까이 있는 것 위의 말풍선 표시 */
  private talkMark: Phaser.GameObjects.Image | null = null;
  /** 키보드 안내(“Space 말하기”) */
  private keyHint: HTMLElement | null = null;

  constructor() {
    super('World');
  }

  create(data: WorldData): void {
    const s = app.state;
    const mapId = data.map && MAPS[data.map] ? data.map : MAPS[s.data.location.map] ? s.data.location.map : 'village';
    this.def = MAPS[mapId];
    this.cells = buildCells(this.def);
    this.step = makeStep(this.cells);
    this.maxHeight = Math.max(0, ...this.cells.flat().map((c) => c.h ?? 0));
    this.raised = new Set();
    this.views = [];
    this.artAt = new Map();
    this.water = [];
    this.grounded = [];
    this.nightGlows = [];
    this.lastNight = -1;
    this.robi = null;
    this.walking = false;
    this.pathing = false;
    this.nextTap = null;
    this.questMarks = new Map();
    this.questNeed = new Set();
    this.targetMark = null;
    this.target = null;
    this.steps = [];
    this.calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.stickDir = null;
    this.near = undefined;
    this.talkMark = null;

    const w = this.def.rows[0].length;
    const hgt = this.def.rows.length;
    const saved = s.data.visited[mapId];
    this.visited = new Uint8Array(w * hgt);
    if (saved) for (let i = 0; i < saved.length && i < this.visited.length; i++) this.visited[i] = saved[i] === '1' ? 1 : 0;

    this.drawTiles();
    // 미로(안개)는 가 본 곳만 보여서 섬 가장자리 두께를 그리지 않아요.
    if (!this.def.fog) drawEdges(this, edgeFaces(this.cells));
    for (const obj of this.def.objects) this.views.push(this.makeView(obj));
    // 시간대 빛: 화면에 붙은 큰 판(카메라 배율이 바뀌어도 화면을 덮어요). 바깥 맵에만 둬요.
    this.daylight = hasDayCycle(this.def.theme)
      ? this.add
          .rectangle(-5000, -5000, 10000, 10000, 0xffffff, 0)
          .setOrigin(0)
          .setScrollFactor(0)
          .setDepth(DAYLIGHT_DEPTH)
          .setBlendMode(Phaser.BlendModes.MULTIPLY)
          .setVisible(false)
      : null;

    let at = data.at ?? (s.data.location.map === mapId ? { x: s.data.location.x, y: s.data.location.y } : this.def.spawn);
    if (!this.passable(at.x, at.y)) at = this.def.spawn;
    this.player = new Actor(this, 'char-player', at.x, at.y, this.playerOverlays(), 'char', this.h(at.x, at.y));
    s.setLocation(mapId, at.x, at.y);

    const cam = this.cameras.main;
    cam.setBackgroundColor(THEME[this.def.theme].bg);
    cam.setRoundPixels(true);
    this.fitZoom();
    cam.startFollow(this.player.sprite, true, 0.2, 0.2);
    cam.fadeIn(250);
    this.scale.on(Phaser.Scale.Events.RESIZE, this.fitZoom, this);

    this.pressed.clear();
    this.tapKeys.clear();
    this.tapPending = false;
    this.lastSlide = null;
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    window.addEventListener(GUIDE_EVENT, this.onGuide);
    this.input.on(Phaser.Input.Events.POINTER_DOWN, (p: Phaser.Input.Pointer) => void this.onPointer(p));
    this.edgeArrow = h('img', {
      class: 'guide-edge px',
      src: icon('icon-guide-arrow'),
      alt: '목표 쪽 화살표',
      title: '목표가 이쪽에 있어요. 누르면 길을 보여 줘요.',
      hidden: true,
      draggable: 'false',
      onclick: () => this.showPath(),
    }) as HTMLImageElement;
    app.ui.hud.append(this.edgeArrow);
    if (isTouchFirst()) {
      this.touch = touchControls(
        (d) => {
          this.stickDir = d;
        },
        () => void this.interactNearby(),
      );
      app.ui.hud.append(this.touch.el);
    } else {
      this.keyHint = h('div', { class: 'key-hint', hidden: true, 'aria-live': 'polite' });
      app.ui.hud.append(this.keyHint);
    }

    this.time.addEvent({ delay: 700, loop: true, callback: () => this.animateTiles() });
    this.time.addEvent({ delay: 1300, loop: true, callback: () => this.wanderMobs() });
    this.offState = s.on((e) => {
      if (e.type === 'change') this.dirty = true;
      if (e.type === 'challenge') notifyDaily(e);
      if (e.type === 'collection') app.ui.toast('새 칭호!\n' + e.titles.join(' · '), icon('icon-star'), 3500);
    });
    // 업데이트 전부터 수집 조건을 채운 저장도 확인해요.
    s.checkCollections();
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.offState?.();
      this.scale.off(Phaser.Scale.Events.RESIZE, this.fitZoom, this);
      window.removeEventListener('keydown', this.onKeyDown);
      window.removeEventListener('keyup', this.onKeyUp);
      window.removeEventListener('blur', this.onBlur);
      window.removeEventListener(GUIDE_EVENT, this.onGuide);
      this.edgeArrow?.remove();
      this.edgeArrow = null;
      this.touch?.destroy();
      this.touch = null;
      this.keyHint?.remove();
      this.keyHint = null;
      this.stickDir = null;
    });

    playMusic(THEME[this.def.theme].music);
    this.faded = [];
    this.reveal(at.x, at.y);
    this.updateOcclusion();
    this.refresh();
    app.hud.refresh();
    app.ui.toast(this.def.name, icon('icon-book'), 1600);
    if (this.def.id === 'village') this.time.delayedCall(400, () => {
      if (shouldShowEnding(s.data)) void showEnding().then(() => {
        if (this.scene.isActive() && this.def.id === 'village') void this.showVisitStory();
      });
    });
    // 마을에 올 때마다 선생님이 연 장을 다시 받아요(문 그림과 목표 안내가 바로 바뀌어요).
    const link = app.classLink;
    if (link && this.def.id === 'village' && !data.hasFreshUnlocks) {
      void refreshUnlocked(link)
        .catch(() => false)
        .then((changed) => {
          if (!changed || !this.scene.isActive()) return;
          this.dirty = true;
          app.hud.refresh();
        });
    }
    void this.showVisitStory();
  }

  private async showVisitStory(): Promise<void> {
    const state = app.state;
    const visit = storyForVisit(state.data, this.def.id, app.demo, app.ui.isBusy() || app.missions.busy || app.minigames.busy);
    if (visit.lines.length) await app.ui.dialogue(visit.lines);
    for (const flag of visit.flags) state.setFlag(flag);
  }

  // ── 그리기 ──
  private fitZoom(): void {
    this.cameras.main.setZoom(crispZoom(this.scale.width, this.scale.height, canvasRatio(), WORLD_ZOOM));
  }

  private originFor(key: string): { x: number; y: number } {
    const spec = ASSET_BY_KEY.get(key);
    return spec ? originOf(spec) : { x: 0.5, y: 0.9 };
  }

  /** 칸의 땅 높이(반 단) */
  private h(x: number, y: number): number {
    return heightAt(this.cells, x, y);
  }

  /** 칸 위에 서는 것(소품·캐릭터 발)의 화면 위치. 높은 칸은 그만큼 위로 올라가요. */
  private spot(x: number, y: number): { x: number; y: number } {
    const p = isoToScreen(x, y);
    return { x: p.x, y: p.y - liftPx(this.h(x, y)) };
  }

  /** 칸 위에 깔리는 것(그림자·발자국·누른 곳 표시)의 깊이. 평지는 바닥층, 높은 칸은 그 칸 땅 바로 위예요. */
  private groundDepth(x: number, y: number): number | undefined {
    return this.h(x, y) > 0 ? (x + y) * 10 + 2 : undefined;
  }

  private drawTiles(): void {
    const byCell = <T extends { x: number; y: number }>(list: T[]): Map<string, T[]> => {
      const m = new Map<string, T[]>();
      for (const f of list) m.set(`${f.x},${f.y}`, [...(m.get(`${f.x},${f.y}`) ?? []), f]);
      return m;
    };
    const cliffs = byCell(cliffFaces(this.cells));
    const rims = byCell(rimEdges(this.cells));
    this.cells.forEach((row, y) =>
      row.forEach((cell, x) => {
        const art: Art[] = [];
        const k = `${x},${y}`;
        const p = this.spot(x, y);
        const raised = (cell.h ?? 0) > 0;
        const tex = TILE_TEXTURE[cell.kind];
        if (raised) {
          // 높은 칸: 옆면과 윗면을 그 칸의 깊이로 그려서 뒤의 캐릭터는 가리고 앞의 캐릭터는 위에 그려져요.
          const faces = cliffs.get(k);
          if (faces) {
            const g = drawCliffs(this, faces, (x + y) * 10 + 1);
            art.push(g);
            this.raised.add(g);
          }
          if (tex) {
            const img = fitArt(this.add.image(p.x, p.y, tex, 0)).setDepth((x + y) * 10 + 1.5);
            art.push(img);
            this.raised.add(img);
            if (cell.kind === 'water') this.water.push(img);
          }
          // 뒤쪽 테두리: 뒤가 낮으면 윗면 가장자리에 줄을 그어 언덕 뒤에 선 캐릭터와 나눠요.
          const rim = rims.get(k);
          if (rim) {
            const g = drawRims(this, rim, (x + y) * 10 + 1.6);
            art.push(g);
            this.raised.add(g);
          }
        } else if (tex) {
          const img = fitArt(this.add.image(p.x, p.y, tex, 0)).setDepth(-100000 + p.y);
          art.push(img);
          if (cell.kind === 'water') this.water.push(img);
        }
        const block = BLOCK_TEXTURE[cell.kind];
        if (block) {
          const o = this.originFor(block);
          art.push(fitArt(this.add.image(p.x, p.y, block, 0)).setOrigin(o.x, o.y).setDepth((x + y) * 10 + 5));
        }
        if (cell.glyph) {
          const o = this.originFor(cell.glyph.sprite);
          const depth = (x + y) * 10 + 5;
          const img = fitArt(this.add.image(p.x, p.y, cell.glyph.sprite, 0)).setOrigin(o.x, o.y).setDepth(depth);
          art.push(img, ...this.decorate(cell.glyph.sprite, p.x, p.y, img, depth, this.groundDepth(x, y)));
        }
        this.artAt.set(k, art);
      }),
    );
  }

  /** 2배 그림 소품의 발밑 그림자와 불빛을 더해요. owner가 숨으면 같이 숨고, 불빛은 켜지는 프레임에서만 보여요(update). */
  private decorate(key: string, x: number, y: number, owner: Phaser.GameObjects.Image, depth: number, groundDepth?: number): Phaser.GameObjects.Image[] {
    const shadow = addShadow(this, key, x, y, groundDepth);
    const light = addLight(this, key, x, y, depth, groundDepth);
    const extra: Phaser.GameObjects.Image[] = [];
    if (shadow) {
      this.grounded.push({ owner, deco: shadow });
      extra.push(shadow);
    }
    if (light) {
      for (const deco of [...light.glow, light.night]) this.grounded.push({ owner, deco, frames: light.frames });
      this.nightGlows.push(light.night);
      extra.push(...light.glow, light.night);
    }
    return extra;
  }

  /** 시간대 빛: 바깥 맵의 색 판과 밤 불빛 세기를 맞춰요(메뉴에서 끄면 낮 그대로). */
  private applyDaylight(): void {
    const d = this.daylight && app.state.data.settings.timeLight !== false ? daylightNow() : NO_DAYLIGHT;
    if (this.daylight) {
      const show = d.alpha > 0.002;
      this.daylight.setVisible(show);
      if (show) this.daylight.setFillStyle(d.tint, d.alpha);
    }
    const glow = Math.round(d.night * 0.85 * 100) / 100;
    if (glow !== this.lastNight) {
      this.lastNight = glow;
      for (const img of this.nightGlows) img.setAlpha(glow);
    }
  }

  private makeView(obj: MapObject): View {
    const v: View = { obj, home: { ...obj.at }, talkIndex: 0 };
    const p = this.spot(obj.at.x, obj.at.y);
    const z = this.h(obj.at.x, obj.at.y);
    const image = (key: string, frame = 0) => {
      const o = this.originFor(key);
      const depth = (obj.at.x + obj.at.y) * 10 + 5;
      const img = fitArt(this.add.image(p.x, p.y, key, frame)).setOrigin(o.x, o.y).setDepth(depth);
      this.decorate(key, p.x, p.y, img, depth, this.groundDepth(obj.at.x, obj.at.y));
      return img;
    };
    switch (obj.type) {
      case 'npc': {
        const sprite = obj.sprite ?? NPCS[obj.npc]?.sprite ?? 'char-elder';
        v.actor = new Actor(this, sprite, obj.at.x, obj.at.y, [], sprite.startsWith('char-') ? 'char' : 'mob', z);
        if (obj.frame !== undefined) v.actor.frameOverride = obj.frame;
        break;
      }
      case 'mob':
        v.actor = new Actor(this, MOBS[obj.mob].sprite, obj.at.x, obj.at.y, [], 'mob', z);
        break;
      case 'chest':
        v.image = image('prop-chest');
        break;
      case 'door':
        v.image = image('prop-door');
        break;
      case 'pickup':
        v.image = image(ITEMS[obj.item]?.kind === 'quest' ? 'prop-key' : (ITEMS[obj.item]?.icon ?? 'prop-key'));
        break;
      case 'sign':
        v.image = image('prop-sign');
        break;
      case 'portal': {
        // 2프레임 문 그림은 처음부터 열림(1)·닫힘(0) 프레임으로 그려요(공방 문 불빛이 열린 프레임을 따라요).
        const frame = obj.sprite && portalGate(app.state, classUnlock(), this.def.id, obj).open ? 1 : 0;
        v.image = image(obj.sprite ?? 'prop-portal', frame);
        break;
      }
      case 'board':
      case 'craft':
      case 'prop':
        v.image = image(obj.sprite, obj.frame ?? 0);
        break;
      case 'game':
        v.image = image(obj.sprite, obj.frame ?? 0);
        break;
    }
    return v;
  }

  private playerOverlays(): string[] {
    const d = app.state.data;
    return (['hat', 'tool'] as const).flatMap((slot) => {
      const id = d.equipment[slot];
      const o = slot === 'hat' ? visibleHat(d) : id ? ITEMS[id]?.overlay : undefined;
      return o ? [o] : [];
    });
  }

  private robiOverlays(): string[] {
    return app.state.data.robiParts.flatMap((id) => {
      const o = ROBI_PARTS[id]?.overlay;
      return o && this.textures.exists(o) ? [o] : [];
    });
  }

  private revealed(x: number, y: number): boolean {
    return !this.def.fog || this.visited[y * this.def.rows[0].length + x] === 1;
  }

  /** 상태가 바뀐 뒤 그림 맞추기(문 열림, 상자, 조건부 오브젝트, 장비, 로비) */
  private refresh(): void {
    const s = app.state;
    const q = { check: (c: Parameters<typeof s.check>[0]) => s.check(c), hasFlag: (n: string) => s.hasFlag(n) };
    for (const v of this.views) {
      const o = v.obj;
      const pos = v.actor ? v.actor.tile : o.at;
      const show = objectVisible(this.def.id, o, q) && this.revealed(pos.x, pos.y);
      v.actor?.setVisible(show);
      v.image?.setVisible(show);
      if (o.type === 'chest') v.image?.setFrame(s.hasFlag(objFlag.chest(this.def.id, o.id)) ? 1 : 0);
      if (o.type === 'door') v.image?.setFrame(s.hasFlag(objFlag.door(this.def.id, o.id)) ? 1 : 0);
      if (o.type === 'portal' && o.sprite) v.image?.setFrame(portalGate(s, classUnlock(), this.def.id, o).open ? 1 : 0);
      if (o.type === 'mob' && v.actor) {
        v.actor.frameOverride = s.hasFlag(objFlag.mob(this.def.id, o.id)) ? 3 : null;
        v.actor.sync();
      }
    }
    this.player.setOverlays(this.playerOverlays());
    const joined = s.missionDone('ch0-m3');
    if (joined && !this.robi) {
      const t = this.player.tile;
      const spot = [
        [1, 0],
        [0, 1],
        [-1, 0],
        [0, -1],
      ].find(([dx, dy]) => baseWalkable(this.cells, t.x + dx, t.y + dy) && this.step(t.x, t.y, t.x + dx, t.y + dy)) ?? [0, 0];
      const rx = t.x + spot[0];
      const ry = t.y + spot[1];
      this.robi = new Actor(this, 'char-robi', rx, ry, this.robiOverlays(), 'char', this.h(rx, ry));
    }
    this.robi?.setOverlays(this.robiOverlays());
    const map = this.def.fog && s.helpers.flowMap ? this.def : null;
    app.hud.drawMinimap(map, Array.from(this.visited).join(''), this.player.tile);
    this.refreshGuide();
    this.dirty = false;
  }

  // ── 길 안내 ──
  /** 다음 할 일 위치, NPC 느낌표, 문 위 화살표를 맞춰요(상태가 바뀔 때마다). */
  private refreshGuide(): void {
    const s = app.state;
    this.target = this.def.fog ? null : guideTarget(s, classUnlock(), this.def.id);
    this.questNeed.clear();
    for (const v of this.views) {
      if (v.obj.type !== 'npc' || !v.actor) continue;
      const required = hasNewMission(s, v.obj);
      const need = v.actor.sprite.visible && (required || hasExtraMission(s, v.obj));
      if (need) this.questNeed.add(v);
      if (need && !this.questMarks.has(v)) {
        this.questMarks.set(v, fitArt(this.add.image(0, 0, 'icon-quest-new')).setOrigin(0.5, 1).setDepth(900000));
      }
      this.questMarks.get(v)?.setTint(required ? 0xffffff : 0x82cce0);
    }
    if (this.target?.kind === 'portal') {
      this.targetMark ??= fitArt(this.add.image(0, 0, 'icon-guide-arrow')).setAngle(90).setDepth(900000);
      this.targetMark.setVisible(true);
    } else {
      this.targetMark?.setVisible(false);
    }
  }

  /** 느낌표·화살표가 살짝 오르내리며 따라가고, 목표가 화면 밖이면 가장자리 화살표를 띄워요. */
  private updateGuide(): void {
    const bob = this.calm ? 0 : Math.sin(this.time.now / 260) * 1.5;
    for (const [v, mark] of this.questMarks) {
      const show = this.questNeed.has(v) && v !== this.near && !!v.actor?.sprite.visible;
      mark.setVisible(show);
      if (!show || !v.actor) continue;
      const sp = v.actor.sprite;
      mark.setPosition(sp.x, sp.y - sp.displayHeight * sp.originY - 1 + bob);
    }
    const target = this.target;
    if (target && this.targetMark?.visible) {
      const p = this.spot(target.at.x, target.at.y);
      // 문 그림 머리 위에 띄워요(바닥에 납작한 문 매트는 낮게).
      const img = this.viewAt(target.at.x, target.at.y)?.image;
      const lift = img ? img.displayHeight * img.originY + 8 : 38;
      this.targetMark.setPosition(p.x, (img ? img.y : p.y) - lift + bob);
    }
    this.placeEdgeArrow();
  }

  private placeEdgeArrow(): void {
    const el = this.edgeArrow;
    if (!el) return;
    const target = this.target;
    if (!target || app.ui.isBusy() || app.missions.busy || app.minigames.busy || !this.scene.isActive()) {
      el.hidden = true;
      return;
    }
    const cam = this.cameras.main;
    const rect = this.game.canvas.getBoundingClientRect();
    // 캔버스는 기기 픽셀이라 CSS 픽셀로 바꿔요.
    const toCss = rect.width / this.scale.width;
    const p = this.spot(target.at.x, target.at.y);
    const sx = (p.x - cam.worldView.x) * cam.zoom * toCss;
    const sy = (p.y - 10 - cam.worldView.y) * cam.zoom * toCss;
    // 위 상태 카드와 아래 목표 안내를 피해서 띄워요.
    const m = { l: 30, r: 30, t: 100, b: 100 };
    const W = rect.width;
    const H = rect.height;
    if (sx >= m.l && sx <= W - m.r && sy >= m.t && sy <= H - m.b) {
      el.hidden = true;
      return;
    }
    const cx = W / 2;
    const cy = H / 2;
    const dx = sx - cx;
    const dy = sy - cy;
    const kx = dx > 0 ? (W - m.r - cx) / dx : dx < 0 ? (m.l - cx) / dx : Infinity;
    const ky = dy > 0 ? (H - m.b - cy) / dy : dy < 0 ? (m.t - cy) / dy : Infinity;
    const k = Math.min(kx, ky);
    el.hidden = false;
    el.style.left = `${rect.left + cx + dx * k}px`;
    el.style.top = `${rect.top + cy + dy * k}px`;
    el.style.transform = `translate(-50%, -50%) rotate(${Math.atan2(dy, dx)}rad)`;
  }

  private readonly onGuide = (): void => this.showPath();

  /** 길 안내: 목표까지 바닥에 발자국을 놓아요(6초 뒤 사라져요). */
  private showPath(): void {
    if (this.blocked()) return;
    for (const step of this.steps) step.destroy();
    this.steps = [];
    const target = this.target;
    if (!target) {
      app.ui.toast(this.def.fog ? '미로에서는 길을 직접 찾아봐요.' : '지금은 안내할 곳이 없어요.', icon('icon-guide-arrow'), 2200);
      return;
    }
    const goal = target.at;
    const onGoal = (x: number, y: number) => x === goal.x && y === goal.y;
    const near = (x: number, y: number) => Math.max(Math.abs(x - goal.x), Math.abs(y - goal.y)) <= 1 && !onGoal(x, y);
    const walkOn = target.kind === 'portal';
    const pass = (x: number, y: number) => (this.passable(x, y) && (onGoal(x, y) || !this.portalAt(x, y))) || (walkOn && onGoal(x, y));
    const path = findPath(pass, this.player.tile, walkOn ? onGoal : near, goal, 4000, this.step);
    if (!path) {
      app.ui.toast('길을 찾지 못했어요.\n다른 길로 돌아가 봐요.', icon('icon-guide-arrow'), 2200);
      return;
    }
    const shown = path.slice(1).map((pt, i) => {
      const p = this.spot(pt.x, pt.y);
      const img = fitArt(this.add.image(p.x, p.y, 'icon-path-step'))
        .setDepth(this.groundDepth(pt.x, pt.y) ?? -50000 + p.y)
        .setAlpha(this.calm ? 0.95 : 0);
      if (!this.calm) this.tweens.add({ targets: img, alpha: 0.95, delay: i * 35, duration: 160 });
      return img;
    });
    this.steps = shown;
    this.time.delayedCall(6000, () => {
      this.tweens.add({ targets: shown, alpha: 0, duration: 400, onComplete: () => shown.forEach((img) => img.destroy()) });
      if (this.steps === shown) this.steps = [];
    });
  }

  /** 물결과 이동 문 반짝임. 스프라이트 시트 프레임 이름은 숫자(0, 1)라서 글자 '0'과 비교하면 늘 0에 머물러요. */
  private animateTiles(): void {
    const next = (img: Phaser.GameObjects.Image) => img.setFrame(Number(img.frame.name) === 0 ? 1 : 0);
    for (const img of this.water) next(img);
    for (const v of this.views) {
      if (v.obj.type === 'portal' && !v.obj.sprite && v.image) next(v.image);
      // 놀이 기계의 불빛(2프레임)도 번갈아 깜빡여요. frameTotal에는 __BASE 프레임이 함께 들어 있어요.
      if (v.obj.type === 'game' && v.image && v.image.texture.frameTotal > 2) next(v.image);
      // 불빛이 번갈아 켜지는 장식 소품(불빛 가게 전등 진열대)도 같이 깜빡여요.
      if (v.obj.type === 'prop' && v.image && BLINK_PROPS.has(v.obj.sprite)) next(v.image);
    }
  }

  // ── 가림 ──
  private faded: Art[] = [];

  /**
   * 플레이어 바로 앞(화면 아래쪽)의 키 큰 나무·벽은 반투명하게 해서 플레이어가 가려지지 않게 해요.
   * 높은 칸의 땅(언덕 윗면·옆면)은 그대로 둬요. 밑이 비어 있어서 반투명하면 구멍처럼 보이거든요.
   * 언덕 뒤에 서면 발만 조금 가려져요(높이는 4까지라 몸은 거의 다 보여요).
   */
  private updateOcclusion(): void {
    for (const img of this.faded) img.setAlpha(1);
    this.faded = [];
    const { x: px, y: py } = this.player.tile;
    for (let ty = py - 1; ty <= py + 3; ty++) {
      for (let tx = px - 1; tx <= px + 3; tx++) {
        if (tx + ty <= px + py) continue;
        for (const img of this.artAt.get(`${tx},${ty}`) ?? []) {
          if (img.depth < 0 || this.raised.has(img)) continue; // 바닥 타일·높은 칸의 땅은 그대로
          img.setAlpha(0.45);
          this.faded.push(img);
        }
      }
    }
  }

  // ── 안개 ──
  private reveal(cx: number, cy: number): void {
    if (!this.def.fog) return;
    const w = this.def.rows[0].length;
    let changed = false;
    for (let y = cy - 2; y <= cy + 2; y++) {
      for (let x = cx - 2; x <= cx + 2; x++) {
        if (x < 0 || y < 0 || x >= w || y >= this.def.rows.length) continue;
        const i = y * w + x;
        if (this.visited[i]) continue;
        this.visited[i] = 1;
        changed = true;
      }
    }
    for (const [k, art] of this.artAt) {
      const [x, y] = k.split(',').map(Number);
      const on = this.visited[y * w + x] === 1;
      for (const a of art) a.setVisible(on);
    }
    if (changed) {
      app.state.data.visited[this.def.id] = Array.from(this.visited).join('');
      requestSave();
      this.dirty = true;
    }
  }

  // ── 통행 ──
  private solidAt(x: number, y: number): View | undefined {
    const s = app.state;
    const q = { check: (c: Parameters<typeof s.check>[0]) => s.check(c), hasFlag: (n: string) => s.hasFlag(n) };
    return this.views.find((v) => {
      const t = v.actor ? v.actor.tile : v.obj.at;
      return t.x === x && t.y === y && objectSolid(this.def.id, v.obj, q);
    });
  }

  private passable(x: number, y: number): boolean {
    return baseWalkable(this.cells, x, y) && !this.solidAt(x, y);
  }

  /** 그 칸에 보이는 문(포털)이 있는지. 길찾기는 목표가 아닌 문 칸을 피해요(지나가다 들어가지 않게). */
  private portalAt(x: number, y: number): boolean {
    return this.viewAt(x, y)?.obj.type === 'portal';
  }

  private viewAt(x: number, y: number): View | undefined {
    const s = app.state;
    const q = { check: (c: Parameters<typeof s.check>[0]) => s.check(c), hasFlag: (n: string) => s.hasFlag(n) };
    return this.views.find((v) => {
      const t = v.actor ? v.actor.tile : v.obj.at;
      return t.x === x && t.y === y && objectVisible(this.def.id, v.obj, q) && v.obj.type !== 'prop';
    });
  }

  // ── 입력 ──
  private readonly onKeyDown = (e: KeyboardEvent): void => {
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
    const busy = this.blocked();
    const isMove = KEY_DIRS.some((k) => k.keys.includes(e.code) || k.keys.includes(e.key));
    if (isMove && !app.ui.isBusy()) e.preventDefault();
    this.pressed.add(e.code);
    this.pressed.add(e.key);
    if (isMove && !e.repeat && !busy) {
      // 짧게 한 번 눌러도 한 칸은 움직여요(계속 누르고 있으면 update가 이어서 걸어요).
      // 바로 걷지 않고 CHORD_MS만큼 기다려서, 거의 함께 누른 두 키를 합쳐 대각선으로 가요.
      this.tapKeys.add(e.code);
      this.tapKeys.add(e.key);
      if (!this.tapPending) {
        this.tapPending = true;
        this.time.delayedCall(CHORD_MS, () => {
          this.tapPending = false;
          const [dx, dy] = this.keyDir(this.tapKeys);
          this.tapKeys.clear();
          if ((dx || dy) && !this.blocked()) void this.keyStep(dx, dy);
        });
      }
      return;
    }
    if (!e.repeat && !busy && (ACTION_KEYS.has(e.code) || ACTION_KEYS.has(e.key))) {
      e.preventDefault();
      void this.interactNearby();
      return;
    }
    if (!e.repeat && !busy && (e.code === 'KeyG' || e.key === 'g')) {
      e.preventDefault();
      this.showPath();
    }
  };

  private readonly onKeyUp = (e: KeyboardEvent): void => {
    this.pressed.delete(e.code);
    this.pressed.delete(e.key);
  };

  private readonly onBlur = (): void => {
    this.pressed.clear();
    this.tapKeys.clear();
  };

  /** 눌린 키(와 extra)를 합친 칸 방향. 위+오른쪽이면 (0, -1)처럼 대각선이 돼요. */
  private keyDir(extra?: Set<string>): [number, number] {
    let dx = 0;
    let dy = 0;
    for (const k of KEY_DIRS) {
      if (k.keys.some((name) => this.pressed.has(name) || extra?.has(name))) {
        dx += k.d[0];
        dy += k.d[1];
      }
    }
    return [Math.sign(dx), Math.sign(dy)];
  }

  update(_time: number, delta: number): void {
    this.player.update(delta);
    this.robi?.update(delta);
    for (const v of this.views) v.actor?.update(delta);
    for (const g of this.grounded) {
      const show = g.owner.visible && (!g.frames || g.frames.includes(Number(g.owner.frame.name)));
      if (g.deco.visible !== show) g.deco.setVisible(show);
    }
    this.applyDaylight();
    if (this.dirty) this.refresh();
    this.updatePrompt();
    this.updateGuide();
    if (this.blocked() || this.tapPending) return;
    const [dx, dy] = this.stickDir ?? this.keyDir();
    if ((dx || dy) && this.time.now - this.lastStep > 60) void this.keyStep(dx, dy);
  }

  private promptAt = '';
  private promptTime = 0;

  /** 바로 옆에서 할 수 있는 일을 알려 줘요(말풍선 표시, 터치 행동 단추, 키 안내). */
  private updatePrompt(): void {
    const busy = app.ui.isBusy() || app.missions.busy || app.minigames.busy;
    this.touch?.setHidden(busy);
    const t = this.player.tile;
    const key = busy || this.walking ? 'busy' : `${t.x},${t.y},${this.player.facing.back},${this.player.facing.flip}`;
    // 칸이 바뀌면 바로, 아니면 0.4초마다(돌아다니는 NPC·열린 상자를 따라가요) 다시 살펴요.
    if (key !== this.promptAt || this.time.now - this.promptTime > 400) {
      this.promptAt = key;
      this.promptTime = this.time.now;
      const near = key === 'busy' ? undefined : this.nearbyView();
      if (near !== this.near) {
        this.near = near;
        const label = near ? this.actionLabel(near.obj) : null;
        this.touch?.setAction(label);
        if (this.keyHint) {
          this.keyHint.hidden = !label;
          clear(this.keyHint);
          if (label) this.keyHint.append(h('kbd', {}, 'Space'), label);
        }
      }
    }
    const near = this.near;
    const canTalk = near && near.obj.type !== 'portal' &&
      (near.obj.type !== 'mob' || app.state.hasFlag(objFlag.mob(this.def.id, near.obj.id)));
    const sp = canTalk ? (near.actor?.sprite ?? near.image) : undefined;
    if (sp?.visible) {
      this.talkMark ??= fitArt(this.add.image(0, 0, 'icon-talk')).setOrigin(0.5, 1).setDepth(900001);
      this.talkMark.setVisible(true).setPosition(sp.x, sp.y - sp.displayHeight * sp.originY - 1);
    } else {
      this.talkMark?.setVisible(false);
    }
  }

  /** 행동 단추·키 안내의 말. 건물 안의 문은 '나가기'예요. */
  private actionLabel(o: MapObject): string | null {
    if (o.type === 'portal' && this.def.theme === 'room') return '나가기';
    if (o.type === 'mob' && app.state.hasFlag(objFlag.mob(this.def.id, o.id))) {
      return practiceOpen(app.state.data, this.def.id, o) ? '연습 대결' : '말하기';
    }
    return ACTION_LABEL[o.type] ?? null;
  }

  /**
   * 방향키 한 걸음. 화면 위·아래·왼쪽·오른쪽은 칸으로는 대각선이라,
   * 막히면 그 방향에 가까운 두 칸 방향 중 갈 수 있는 쪽으로 미끄러져 가요(벽을 따라 걷기).
   */
  private async keyStep(dx: number, dy: number): Promise<void> {
    const t = this.player.tile;
    const can = (ax: number, ay: number) =>
      this.passable(t.x + ax, t.y + ay) &&
      this.step(t.x, t.y, t.x + ax, t.y + ay) &&
      (ax === 0 || ay === 0 || (this.passable(t.x + ax, t.y) && this.passable(t.x, t.y + ay)));
    if (can(dx, dy)) {
      await this.stepTo(t.x + dx, t.y + dy);
      return;
    }
    // 바로 그 칸에 NPC·상자·문·몹이 있으면 그쪽과 상호작용해요.
    const target = this.viewAt(t.x + dx, t.y + dy);
    if (target && !WALK_TYPES.has(target.obj.type)) {
      await this.stepTo(t.x + dx, t.y + dy);
      return;
    }
    if (dx !== 0 && dy !== 0) {
      const options: [number, number][] = [
        [dx, 0],
        [0, dy],
      ];
      if (this.lastSlide && this.lastSlide[0] === options[1][0] && this.lastSlide[1] === options[1][1]) options.reverse();
      for (const [ax, ay] of options) {
        if (!this.passable(t.x + ax, t.y + ay) || !this.step(t.x, t.y, t.x + ax, t.y + ay)) continue;
        this.lastSlide = [ax, ay];
        await this.stepTo(t.x + ax, t.y + ay);
        return;
      }
    }
    this.player.face(dx, dy);
  }

  private blocked(): boolean {
    return this.walking || app.ui.isBusy() || app.missions.busy || app.minigames.busy || !this.scene.isActive();
  }

  private async onPointer(p: Phaser.Input.Pointer): Promise<void> {
    // 방향키·조이스틱으로 움직이는 동안에는 누른 곳으로 가지 않아요.
    if (this.anyMoveKey()) return;
    if (app.ui.isBusy() || app.missions.busy || app.minigames.busy || !this.scene.isActive()) return;
    const tap = this.tapGoal(p.worldX, p.worldY);
    if (this.walking || this.pathing) {
      // 누른 곳으로 걷는 중에 또 누르면(두 번 누르기, 다른 곳 누르기) 멈추지 않고 이번 걸음을 마친 뒤 새로 누른 곳으로 가요.
      // 예전에는 멈추기만 해서, 두 번 누르거나 큰 터치 화면에 손이 두 번 닿으면 한 칸만 가고 섰어요.
      // 키로 한 칸 가는 중이거나 문을 지나는 중이면 무시해요.
      if (!this.pathing) return;
      this.nextTap = tap;
      this.markTap(tap);
      return;
    }
    this.markTap(tap);
    await this.walkToward(tap.goal, tap.target);
  }

  /** 누른 곳(월드 좌표)에서 걸어갈 칸과 대상을 골라요. 키가 큰 그림(NPC, 상자)을 눌렀는지 먼저 봐요. */
  private tapGoal(wx: number, wy: number): TapGoal {
    let target: View | undefined;
    let bestDepth = -Infinity;
    for (const v of this.views) {
      if (v.obj.type === 'prop') continue;
      const img = v.actor?.sprite ?? v.image;
      if (!img?.visible) continue;
      if (img.getBounds().contains(wx, wy) && img.depth > bestDepth) {
        target = v;
        bestDepth = img.depth;
      }
    }
    const tile = this.pickTile(wx, wy);
    target ??= this.viewAt(tile.x, tile.y);
    return { goal: target ? (target.actor ? target.actor.tile : target.obj.at) : tile, target, tile };
  }

  private markTap(tap: TapGoal): void {
    if (!tap.target && baseWalkable(this.cells, tap.tile.x, tap.tile.y)) this.showTapMark(tap.tile);
  }

  /** 누른 곳의 칸: 높은 칸부터 살펴서, 들어 올린 마름모 안을 누른 칸을 골라요(평지 맵은 예전 그대로). */
  private pickTile(wx: number, wy: number): Point {
    for (let h = this.maxHeight; h > 0; h--) {
      const t = screenToIso(wx, wy + liftPx(h));
      if (this.h(t.x, t.y) === h) return t;
    }
    return screenToIso(wx, wy);
  }

  private async walkToward(goal: Point, target?: View): Promise<void> {
    const walker = this.player;
    this.nextTap = null;
    this.pathing = true;
    try {
      let next: TapGoal | null = { goal, target, tile: goal };
      while (next) next = await this.followPath(next.goal, next.target, walker);
    } finally {
      // 기다리는 사이 씬이 다시 시작됐다면 새 장면의 걷기 상태와 새 플레이어는 건드리지 않아요.
      if (this.player === walker) {
        this.pathing = false;
        this.nextTap = null;
        // 클릭 길찾기는 도착·막힘 뒤 멈춰요. 키 이동과 문 이동은 이어 가요.
        if (this.scene.isActive() && !this.walking && !this.anyMoveKey()) walker.stopWalking();
      }
    }
  }

  /** 한 목표까지 걸어요. 걷는 동안 새로 누른 곳이 있으면 이번 걸음 뒤 그 목표를 돌려줘요(이어서 그쪽으로 걸어요). */
  private async followPath(goal: Point, target: View | undefined, walker: Actor): Promise<TapGoal | null> {
    // 씬이 바뀌었으면(문, 전투) 새로 누른 곳은 버려요.
    const takeTap = (): TapGoal | null => {
      const tap = this.player === walker && this.scene.isActive() ? this.nextTap : null;
      this.nextTap = null;
      return tap;
    };
    const from = this.player.tile;
    const walkOn = !target || WALK_TYPES.has(target.obj.type);
    const isGoal = (x: number, y: number) => x === goal.x && y === goal.y;
    const near = (x: number, y: number) => Math.max(Math.abs(x - goal.x), Math.abs(y - goal.y)) <= 1 && !isGoal(x, y);
    if (!walkOn && near(from.x, from.y)) {
      await this.interact(target!);
      return takeTap();
    }
    // 목표가 아닌 문 칸은 피해서 걸어요(마을 공방 같은 건물 칸을 지나가다 들어가지 않게).
    const pass = (x: number, y: number) => (this.passable(x, y) && (isGoal(x, y) || !this.portalAt(x, y))) || (walkOn && isGoal(x, y) && baseWalkable(this.cells, x, y));
    const path = findPath(pass, from, walkOn ? isGoal : near, goal, 4000, this.step);
    if (!path) {
      if (target) this.player.face(goal.x - from.x, goal.y - from.y);
      return null;
    }
    for (const step of path.slice(1)) {
      const ok = await this.stepTo(step.x, step.y, true);
      // 막히거나 문·전투로 멈추면 거기서 서요.
      if (!ok || this.player !== walker || !this.scene.isActive()) return null;
      if (this.nextTap) return takeTap();
    }
    if (target && !walkOn) {
      await this.interact(target);
      return takeTap();
    }
    return null;
  }

  /** 한 칸 걷기. 걸은 뒤 밟은 것·옆의 몹을 처리해요. 계속 걸어도 되면 true */
  private async stepTo(x: number, y: number, fromPath = false): Promise<boolean> {
    const from = this.player.tile;
    const dx = x - from.x;
    const dy = y - from.y;
    if (!this.passable(x, y) || !this.step(from.x, from.y, x, y)) {
      // 막힌 칸(또는 절벽): NPC·상자·문·몹이면 그쪽을 보고 상호작용해요.
      this.player.face(dx, dy);
      const v = this.viewAt(x, y);
      if (v && !fromPath) await this.interact(v);
      return false;
    }
    if (dx !== 0 && dy !== 0 && !(this.passable(from.x + dx, from.y) && this.passable(from.x, from.y + dy))) return false;
    this.walking = true;
    this.lastStep = this.time.now;
    const robiTarget = { ...from };
    if (this.robi) void this.robi.moveTo(robiTarget.x, robiTarget.y, 170, this.h(robiTarget.x, robiTarget.y)).then(() => this.robi?.stopWalking());
    await this.player.moveTo(x, y, dx !== 0 && dy !== 0 ? 190 : 150, this.h(x, y));
    this.walking = false;
    const keepMoving = this.anyMoveKey() || fromPath;
    if (!keepMoving) this.player.stopWalking();
    app.state.data.location = { map: this.def.id, x, y };
    requestSave();
    this.reveal(x, y);
    this.updateOcclusion();
    return this.afterStep(x, y);
  }

  private anyMoveKey(): boolean {
    if (this.stickDir) return true;
    const [dx, dy] = this.keyDir();
    return dx !== 0 || dy !== 0;
  }

  private async afterStep(x: number, y: number): Promise<boolean> {
    const here = this.viewAt(x, y);
    if (here && WALK_TYPES.has(here.obj.type)) {
      this.player.stopWalking();
      await this.interact(here);
      if (here.obj.type === 'portal') return false;
    }
    if (this.time.now < this.graceUntil) return true;
    const mob = this.views.find((v) => {
      if (v.obj.type !== 'mob' || !v.actor?.sprite.visible) return false;
      if (app.state.hasFlag(objFlag.mob(this.def.id, v.obj.id))) return false;
      const t = v.actor.tile;
      return Math.max(Math.abs(t.x - x), Math.abs(t.y - y)) <= 1;
    });
    if (mob) {
      this.player.stopWalking();
      await this.fightMob(mob);
      return false;
    }
    return true;
  }

  /** 바로 옆에서 상호작용할 것: 바라보는 쪽 칸을 먼저, 그다음 둘레 8칸 */
  private nearbyView(): View | undefined {
    const t = this.player.tile;
    const f = this.player.facing;
    const ahead = { x: t.x + (f.back ? (f.flip ? -1 : 0) : f.flip ? 0 : 1), y: t.y + (f.back ? (f.flip ? 0 : -1) : f.flip ? 1 : 0) };
    const cands = [ahead];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (dx || dy) cands.push({ x: t.x + dx, y: t.y + dy });
    for (const c of cands) {
      const v = this.viewAt(c.x, c.y);
      if (v) return v;
    }
    return undefined;
  }

  private async interactNearby(): Promise<void> {
    if (this.blocked()) return;
    const v = this.nearbyView();
    if (v) return this.interact(v);
  }

  /** 누른 곳 바닥에 작은 고리를 보여 줘요(어디로 가는지 알 수 있게). */
  private showTapMark(t: Point): void {
    if (!this.textures.exists('fx-target')) return;
    const p = this.spot(t.x, t.y);
    const img = fitArt(this.add.image(p.x, p.y, 'fx-target', 0)).setDepth(this.groundDepth(t.x, t.y) ?? -50000 + p.y);
    let f = 0;
    this.time.addEvent({
      delay: 90,
      repeat: 3,
      callback: () => {
        f++;
        if (f > 3) img.destroy();
        else img.setFrame(f);
      },
    });
  }

  // ── 상호작용 ──
  private async interact(v: View): Promise<void> {
    const t = this.player.tile;
    const at = v.actor ? v.actor.tile : v.obj.at;
    this.player.face(at.x - t.x, at.y - t.y);
    this.player.stopWalking();
    const o = v.obj;
    switch (o.type) {
      case 'npc':
        if (o.shop) return openShop();
        return this.talk(v);
      case 'chest':
        return this.openChest(v);
      case 'door':
        return this.openDoor(v);
      case 'sign':
        return app.ui.dialogue([{ who: 'sign', text: o.text }]);
      case 'mob':
        return this.fightMob(v);
      case 'portal':
        return this.usePortal(v);
      case 'pickup':
        return this.pickUp(v);
      case 'board':
        return openDaily();
      case 'craft':
        return openCraft();
      case 'game':
        return this.playGame(v);
      default:
        return;
    }
  }

  /** 놀이 기계: 미니게임 창을 열어요. 닫으면 뽑은 인형 같은 보상이 맵에 바로 보여요. */
  private async playGame(v: View): Promise<void> {
    if (v.obj.type !== 'game') return;
    await app.minigames.open(v.obj.game);
    this.dirty = true;
    app.hud.refresh();
  }

  private async talk(v: View): Promise<void> {
    if (v.obj.type !== 'npc') return;
    const s = app.state;
    const o = v.obj;
    const ids = o.missions ?? [];
    // 예전 저장에서 칩은 남고 모델만 비었다면 여울에게 다시 학습할 수 있어요.
    const next = ids.find((id) => !getMission(id)?.mission.optional &&
      (!s.missionDone(id) || (id === 'ch5-p3-m1' && !s.data.classificationModel?.samples.length)));
    if (next) {
      if (canStart(s, next)) {
        const result = await app.missions.run(next);
        if (result?.success) {
          const extra = extraMissionFor(s, ids, next);
          if (extra && getMission(extra)?.part === getMission(next)?.part) await this.offerExtra(extra);
        }
        this.dirty = true;
        app.hud.refresh();
      } else {
        await app.ui.dialogue([{ who: o.npc, text: '지금은 다른 일을 먼저 끝내고 와요.\n화면 아래 목표를 확인해 봐요!' }]);
      }
      return;
    }
    const lines = o.talk?.length ? o.talk : ['고마워요, 탐험가!'];
    await app.ui.dialogue([{ who: o.npc, text: lines[v.talkIndex % lines.length] }]);
    v.talkIndex++;
    const extra = extraMissionFor(s, ids);
    if (extra) return this.offerExtra(extra);
    const replay = ids.find((id) => (s.data.missions[id]?.stars ?? 0) < 3 && canStart(s, id));
    if (replay && (await app.ui.confirm('별을 더 받으러 미션을 다시 해 볼까요?', '다시 하기', '괜찮아요'))) {
      await app.missions.run(replay);
      this.dirty = true;
    }
  }

  private async offerExtra(id: string): Promise<void> {
    if (await app.ui.confirm('더 해 볼 미션이 있어요.\n지금 해 볼까요?', '해 볼게요', '다음에요')) {
      await app.missions.run(id);
      this.dirty = true;
    }
  }

  private async openChest(v: View): Promise<void> {
    if (v.obj.type !== 'chest') return;
    const s = app.state;
    const flag = objFlag.chest(this.def.id, v.obj.id);
    if (s.hasFlag(flag)) {
      app.ui.toast('빈 상자예요.');
      return;
    }
    s.setFlag(flag);
    v.image?.setFrame(1);
    playSfx('open');
    const reward = s.applyReward(v.obj.reward);
    await showResult({ title: '보물상자!', success: true, reward });
  }

  private async openDoor(v: View): Promise<void> {
    if (v.obj.type !== 'door') return;
    const s = app.state;
    const flag = objFlag.door(this.def.id, v.obj.id);
    if (s.hasFlag(flag)) return;
    if (s.itemQty(v.obj.key) > 0) {
      s.setFlag(flag);
      v.image?.setFrame(1);
      playSfx('open');
      app.ui.toast(`${ITEMS[v.obj.key]?.name ?? '열쇠'}로 문을 열었어요!`, icon(ITEMS[v.obj.key]?.icon ?? 'icon-lock'));
    } else {
      await app.ui.dialogue([{ who: 'sign', text: `잠겨 있어요.\n${ITEMS[v.obj.key]?.name ?? '열쇠'}가 필요해요.` }]);
    }
  }

  private async pickUp(v: View): Promise<void> {
    if (v.obj.type !== 'pickup') return;
    const s = app.state;
    s.setFlag(objFlag.pickup(this.def.id, v.obj.id));
    s.addItem(v.obj.item);
    v.image?.setVisible(false);
    playSfx('item');
    app.ui.toast(`${ITEMS[v.obj.item]?.name}을(를) 주웠어요!`, icon(ITEMS[v.obj.item]?.icon ?? ''));
  }

  private async usePortal(v: View): Promise<void> {
    const o = v.obj;
    if (o.type !== 'portal') return;
    let gate = portalGate(app.state, classUnlock(), this.def.id, o);
    if (!gate.open && app.classLink && entryChapter(this.def.id, o)) {
      // 선생님이 방금 장을 열었을 수도 있어요: 장 입구 문이면 서버에서 다시 받아 확인해요.
      if (await refreshUnlocked(app.classLink).catch(() => false)) {
        this.dirty = true;
        app.hud.refresh();
        gate = portalGate(app.state, classUnlock(), this.def.id, o);
      }
    }
    if (!gate.open) {
      app.ui.toast(gate.text ?? '아직 갈 수 없어요.', icon('icon-lock'), 3200);
      return;
    }
    if (gate.skip) await this.skipInto(gate.skip);
    this.goTo(o.to.map, o.to.at);
  }

  /** 앞 장을 건너뛰고 들어갈 때: 로비가 앞 장의 준비물(부품·장비·레벨)을 채워 줘요. */
  private async skipInto(chapter: Chapter): Promise<void> {
    const got = applySkipKit(app.state, chapter);
    if (!got) return;
    this.dirty = true;
    await app.ui.dialogue([{ who: 'robi', text: `선생님이 ${chapter.index}장부터 열어 주셨어요.\n앞 장 준비물을 챙겨 왔어요!` }]);
    await showResult({
      title: '앞 장 준비물',
      success: true,
      message: got.equipped.length ? '앞 장에서 얻는 부품과 장비예요.\n더 좋은 장비는 바로 꼈어요.' : '앞 장에서 얻는 부품과 장비예요.',
      reward: { xp: got.xp, coins: 0, items: got.items.map((id) => ({ id, qty: 1 })), levelUps: got.levelUps },
      parts: got.parts,
    });
  }

  private goTo(map: string, at: Point): void {
    app.state.setLocation(map, at.x, at.y);
    flushSave();
    this.walking = true;
    this.cameras.main.fadeOut(220);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.restart({ map, at }));
  }

  private async fightMob(v: View): Promise<void> {
    if (v.obj.type !== 'mob') return;
    const s = app.state;
    const mob = MOBS[v.obj.mob];
    const purified = s.hasFlag(objFlag.mob(this.def.id, v.obj.id));
    if (purified) {
      await app.ui.dialogue([{ who: 'robi', text: `${mob.name}: "${mob.purified}"` }]);
      if (!practiceOpen(s.data, this.def.id, v.obj)) return;
    }
    const gate = battleGate(mob, s.data);
    if (gate) {
      this.graceUntil = this.time.now + 4000;
      app.ui.toast(gate, icon('char-robi', 0), 3200);
      return;
    }
    if (purified) {
      if (!await app.ui.confirm('연습 대결을 해 볼까요?', '겨뤄 볼게요', '다음에요')) return;
      const report = await runBattle(v.obj.mob, {
        practice: true, canFlee: true, floor: THEME[this.def.theme].floor,
        prefill: mob.prefill, intro: '연습 대결이에요.\n져도 괜찮아요!',
      });
      const current = practiceFor(s.data, todayKey(new Date()));
      if (report.outcome !== 'win') {
        s.setPractice(breakStreak(current));
        app.ui.toast('연습이 끝났어요. 다시 해 봐요!');
        return;
      }
      const stars = rateBattle(report);
      const { items, coins, next } = rollPracticeLoot(current, v.obj.mob, stars, Math.random);
      const knownItems = new Set(s.data.dex.items);
      s.setPractice(next);
      const reward = s.applyReward({ items, coins });
      const result = {
        title: '연습 대결 성공!', success: true, stars, reward, knownItems,
        bonus: items.length && BONUS_STREAKS.includes(next.streak) ? `${next.streak}연승! 재료를 하나 더 얻었어요.` : undefined,
        message: [
          items.length && current.buffs?.basket && '재료 바구니를 썼어요.',
          items.length && current.buffs?.clover && '행운 클로버를 썼어요.',
          next.loot >= DAILY_LOOT && '오늘 전리품은 다 모았어요.\n내일 또 겨뤄요!',
        ].filter(Boolean).join('\n'),
      };
      await showResult(result);
      return;
    }
    const report = await runBattle(v.obj.mob, {
      canFlee: true,
      floor: THEME[this.def.theme].floor,
      prefill: mob.prefill,
      intro: mob.prefill ? `${mob.name}가 카드 순서를 뒤섞어 놓았어요!\n틀린 카드를 찾아 고쳐요.` : undefined,
    });
    if (report.outcome === 'win') {
      s.setFlag(objFlag.mob(this.def.id, v.obj.id));
      const drops = (mob.drops ?? []).filter((d) => Math.random() < d.chance).map((d) => ({ id: d.item, qty: 1 }));
      const knownItems = new Set(s.data.dex.items);
      const reward = s.applyReward({ xp: mob.xp, coins: mob.coins, items: drops });
      this.dirty = true;
      const result = { title: '정화 성공!', success: true, message: `${mob.name}: "${mob.purified}"`, reward, stars: rateBattle(report), knownItems };
      await showResult(result);
    } else if (report.outcome === 'flee') {
      this.graceUntil = this.time.now + 4000;
      app.ui.toast('살짝 물러났어요. 준비되면 다시 다가가요.');
    } else {
      app.ui.toast('쓰러졌어요! 로비가 입구로 데려가 치료해 줬어요.', icon('char-robi', 0), 3200);
      const cp = this.def.checkpoint ?? { map: this.def.id, at: this.def.spawn };
      this.goTo(cp.map, cp.at);
    }
  }

  /** 몹은 집 둘레를 천천히 돌아다녀요. 플레이어 바로 옆으로는 오지 않아요(싸움은 플레이어가 골라요). */
  private wanderMobs(): void {
    if (this.blocked()) return;
    const p = this.player.tile;
    for (const v of this.views) {
      if (v.obj.type !== 'mob' || !v.actor || Math.random() > 0.4) continue;
      if (app.state.hasFlag(objFlag.mob(this.def.id, v.obj.id))) continue;
      const radius = v.obj.wander ?? 1;
      const t = v.actor.tile;
      const dirs: [number, number][] = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ];
      const [dx, dy] = dirs[Math.floor(Math.random() * dirs.length)];
      const nx = t.x + dx;
      const ny = t.y + dy;
      if (Math.abs(nx - v.home.x) > radius || Math.abs(ny - v.home.y) > radius) continue;
      if (Math.max(Math.abs(nx - p.x), Math.abs(ny - p.y)) <= 1) continue;
      if (!this.passable(nx, ny) || this.viewAt(nx, ny) || !this.step(t.x, t.y, nx, ny)) continue;
      void v.actor.moveTo(nx, ny, 320, this.h(nx, ny)).then(() => {
        v.actor?.setVisible(this.revealed(nx, ny));
      });
    }
  }
}
