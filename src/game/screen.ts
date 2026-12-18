import type Phaser from 'phaser';

/**
 * 화면 배율(Windows 125%·150%, 레티나 화면)에 맞춰 캔버스를 기기 픽셀 크기로 만들어요.
 * CSS 픽셀 크기의 캔버스를 브라우저가 1.25배로 늘리면 그림 픽셀이 들쭉날쭉해지기 때문이에요.
 */
const MAX_RATIO = 3;
const MAX_CANVAS = 4096;

export interface Size {
  width: number;
  height: number;
}

/** 캔버스가 넘지 않을 크기. 기기(GPU)가 이보다 작은 그리기 버퍼만 만들어 주면 그 크기로 줄여요. */
let limit: Size = { width: MAX_CANVAS, height: MAX_CANVAS };

/**
 * 기기 픽셀 비율. 화면 배율은 1~3배로 쓰되 캔버스가 한계(보통 4096px)를 넘지 않게 줄여요.
 * 아주 큰 화면(초광폭 모니터, 크게 축소한 브라우저)은 1배보다 작게도 줄여요. 한계를 넘는 캔버스는 기기에 따라 일부만 그려져요.
 */
export function pixelRatio(cssW = window.innerWidth, cssH = window.innerHeight, dpr = window.devicePixelRatio || 1, max: Size = limit): number {
  const w = Math.max(320, cssW);
  const h = Math.max(240, cssH);
  return Math.min(Math.max(1, Math.min(MAX_RATIO, dpr)), max.width / w, max.height / h);
}

/**
 * GPU가 캔버스 크기만큼 그리기 버퍼를 만들지 못하면(아주 큰 화면, 메모리가 적은 기기) 브라우저가 말없이 작은 버퍼를 만들어요.
 * 그러면 장면의 한쪽만 크게 보이고, 누른 곳도 어긋나요. 실제 버퍼가 작으면 다음 캔버스가 넘지 않을 크기를 돌려줘요.
 */
export function bufferLimit(want: Size, got: Size | null): Size | null {
  if (!got || got.width <= 0 || got.height <= 0) return null;
  if (got.width >= want.width && got.height >= want.height) return null;
  return { width: Math.min(want.width, got.width), height: Math.min(want.height, got.height) };
}

/** 창 크기(CSS 픽셀) → 캔버스 크기(기기 픽셀). 창이 아주 작아도 WebGL이 만들어지게 최소 크기를 둬요. */
export function canvasSize(cssW: number, cssH: number, ratio: number): { width: number; height: number } {
  return { width: Math.round(Math.max(320, cssW) * ratio), height: Math.round(Math.max(240, cssH) * ratio) };
}

let ratio = typeof window === 'undefined' ? 1 : pixelRatio();

/** 지금 캔버스 픽셀 ÷ CSS 픽셀. DOM 위치(CSS 픽셀)와 캔버스 좌표를 바꿀 때 써요. */
export function canvasRatio(): number {
  return ratio;
}

/** 마지막으로 캔버스를 맞춘 창 크기와 화면 배율 */
let fitted = { w: -1, h: -1, dpr: -1 };

/** 창 크기나 화면 배율이 바뀌면 캔버스를 다시 맞춰요. 장면들은 RESIZE 이벤트로 배율을 다시 골라요. */
export function fitCanvas(game: Phaser.Game): void {
  const scale = game.scale;
  // 그리기 버퍼가 캔버스보다 작게 만들어졌으면, 그 크기에 맞춰 한 번 더 맞춰요.
  for (let pass = 0; pass < 2; pass++) {
    ratio = pixelRatio(window.innerWidth, window.innerHeight, window.devicePixelRatio || 1, limit);
    const { width, height } = canvasSize(window.innerWidth, window.innerHeight, ratio);
    scale.zoom = 1 / ratio;
    if (scale.width !== width || scale.height !== height) scale.resize(width, height);
    // Phaser는 크기가 같으면 CSS 크기를 다시 쓰지 않아요. 배율만 바뀐 경우(브라우저 확대)를 위해 직접 맞춰요.
    game.canvas.style.width = `${width / ratio}px`;
    game.canvas.style.height = `${height / ratio}px`;
    const smaller = bufferLimit({ width, height }, drawingBuffer(game));
    if (!smaller) break;
    limit = smaller;
  }
  scale.refresh();
  fitted = { w: window.innerWidth, h: window.innerHeight, dpr: window.devicePixelRatio || 1 };
}

/** WebGL이 실제로 만든 그리기 버퍼 크기(캔버스 그리기나 화면을 잃은 동안은 null) */
function drawingBuffer(game: Phaser.Game): Size | null {
  const renderer = game.renderer;
  if (!('gl' in renderer) || !renderer.gl || renderer.gl.isContextLost()) return null;
  return { width: renderer.gl.drawingBufferWidth, height: renderer.gl.drawingBufferHeight };
}

/**
 * 창 크기와 화면 배율을 지켜보며 캔버스를 맞춰요.
 * 배율이 다른 화면(큰 TV·모니터)으로 창을 옮기면 resize 없이 배율만 바뀌기도 하고,
 * 화면을 돌리거나 전체 화면을 켤 때 창 크기를 늦게 알려 주는 브라우저도 있어요.
 * 그래서 0.5초마다 살펴서 놓친 변화가 있으면 resize를 다시 알려요(화면 테두리 배율도 함께 맞춰져요).
 */
export function watchCanvas(game: Phaser.Game): void {
  window.addEventListener('resize', () => fitCanvas(game));
  window.setInterval(() => {
    if (window.innerWidth !== fitted.w || window.innerHeight !== fitted.h || (window.devicePixelRatio || 1) !== fitted.dpr) {
      window.dispatchEvent(new Event('resize'));
    }
  }, 500);
}

export interface ZoomRule {
  /** 화면에 이만큼(논리 픽셀)은 보여야 해요. */
  viewW: number;
  viewH: number;
  /** 예전 규칙의 CSS 픽셀 기준 배율 범위 */
  minCss: number;
  maxCss: number;
  /** 보이는 넓이가 이 비율만큼 모자라도 큰 배율을 골라요(전투처럼 작은 무대). */
  slack?: number;
}

/**
 * 카메라 배율(캔버스 픽셀 기준)을 골라요. 2배 그림 한 픽셀이 캔버스 픽셀 정수 개가 되도록 짝수만 써요.
 * 예전 규칙(CSS 픽셀 기준 정수 배율)에 화면 배율을 곱한 값에 가장 가까운 짝수를 고르되,
 * 더 큰 짝수는 보여야 하는 넓이가 들어갈 때만 써요.
 */
export function crispZoom(width: number, height: number, ratioNow: number, rule: ZoomRule): number {
  const slack = rule.slack ?? 0;
  const fit = Math.min(width / rule.viewW, height / rule.viewH);
  const css = Math.min(rule.maxCss, Math.max(rule.minCss, Math.floor(fit / ratioNow + 1e-6)));
  const raw = css * ratioNow;
  const lo = Math.max(2, 2 * Math.floor(raw / 2 + 1e-6));
  const hi = Math.max(lo, 2 * Math.ceil(raw / 2 - 1e-6));
  if (hi === lo) return lo;
  const nearer = hi / raw < raw / lo ? hi : lo;
  // 작은 짝수가 예전 최소 크기(CSS minCss배)보다 작아지면, 넓이와 상관없이 가까운 쪽을 골라요(좁은 창·150% 화면).
  if (lo < rule.minCss * ratioNow - 1e-6) return nearer;
  const fits = width / hi >= rule.viewW * (1 - slack) && height / hi >= rule.viewH * (1 - slack);
  return fits ? nearer : lo;
}

/** 마을·숲 같은 탐험 맵 */
export const WORLD_ZOOM: ZoomRule = { viewW: 400, viewH: 240, minCss: 2, maxCss: 6 };
/** 전투 무대(위 막대와 아래 카드 패널 사이) */
export const BATTLE_ZOOM: ZoomRule = { viewW: 230, viewH: 110, minCss: 2, maxCss: 5, slack: 0.1 };
/** 경기장 가운데의 세로 위치(논리 픽셀) */
export const ARENA_Y = 36;
/** 전투 화면의 위 막대와 아래 카드 패널 높이(CSS 픽셀, 어림값) */
export const BATTLE_TOP = 70;
export const BATTLE_PANEL = 270;

/**
 * 전투 카메라의 배율과 세로 가운데(논리 픽셀). 위 막대와 카드 패널 사이의 빈 곳 가운데에 경기장이 와요.
 * 막대·패널은 CSS 픽셀이고 캔버스는 기기 픽셀이라 화면 배율을 곱해요.
 */
export function battleView(width: number, height: number, ratioNow: number): { zoom: number; centerY: number } {
  const avail = Math.max(120 * ratioNow, height - (BATTLE_TOP + BATTLE_PANEL) * ratioNow);
  const zoom = crispZoom(width, avail, ratioNow, BATTLE_ZOOM);
  const targetY = BATTLE_TOP * ratioNow + avail / 2;
  return { zoom, centerY: ARENA_Y + (height / 2 - targetY) / zoom };
}
/** 첫 화면의 작은 섬 */
export const TITLE_ZOOM: ZoomRule = { viewW: 260, viewH: 200, minCss: 2, maxCss: 6, slack: 0.1 };
