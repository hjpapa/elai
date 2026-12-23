import type { TrainData } from '../../data/schema';
import { h } from '../../ui/dom';
import { pxImg } from '../../ui/icons';
import { boardSpot, SCALE } from './view';

type Icon = (key: string, frame?: number) => string;

const SVG = 'http://www.w3.org/2000/svg';
function svg(tag: string, attrs: Record<string, string | number>, ...children: SVGElement[]): SVGElement {
  const el = document.createElementNS(SVG, tag);
  for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, String(value));
  el.append(...children);
  return el;
}

/** 이름표마다 색과 모양이 달라요(색만 보고 구별하지 않아도 돼요). 이름표가 없으면 blank예요. */
function tone(data: TrainData, id: string | null | undefined): string {
  const index = data.labels.findIndex(l => l.id === id);
  return index < 0 ? 'blank' : 'l' + (index % 2);
}

/** 모양 표시와 이름이 함께 있는 이름표 */
export function labelTag(data: TrainData, id: string | null | undefined): HTMLElement {
  return h('span', { class: 'learn-tag' }, h('i', { class: 'learn-mark ' + tone(data, id) }), data.labels.find(l => l.id === id)?.label ?? '?');
}

/** 예시 그림. 이름표가 없으면 회색으로 보여 줘서 종류를 드러내지 않아요. */
export function samplePic(data: TrainData, icon: Icon, label: string | null | undefined, size: number): HTMLElement | null {
  const pic = data.labels.find(l => l.id === label)?.pic ?? data.blank;
  return pic ? pxImg(icon(pic.key, pic.frame ?? 0), size, '', 'learn-pic ' + tone(data, label)) : null;
}

function describe(data: TrainData, title: string, features: number[], label?: string | null): string {
  const values = data.features.map((name, i) => `${name} ${features[i]}`);
  return [title, ...values, ...(label === undefined ? [] : [data.labels.find(l => l.id === label)?.label ?? '이름표 없음'])].join(', ');
}

/** 특징마다 이름과 수, 아홉 칸 막대를 보여 줘요. */
export function meters(data: TrainData, features: number[]): HTMLElement {
  return h('div', { class: 'learn-meters' }, ...data.features.map((name, i) =>
    h('div', { style: `--v:${features[i]}` }, h('span', {}, name), h('b', {}, features[i]), h('i', { 'aria-hidden': 'true' }))));
}

interface Example {
  number: number;
  features: number[];
  label: string | null;
  /** 이번에 가르치지 않는 예시 */
  off?: boolean;
  /** 보고 있는 새 예시의 답을 정한 예시 */
  near?: boolean;
  /** 이름표를 고르는 중인 예시 */
  picked?: boolean;
  /** 누르면 넣고 빼는 예시일 때 지금 들어 있는지 */
  pressed?: boolean;
  onTap?: () => void;
}

export interface BoardView {
  examples: Example[];
  /** 칸마다 배운 로비가 하는 대답 */
  map?: (string | null)[][];
  /** 보고 있는 새 예시와, 답을 정한 예시들의 특징 */
  fresh?: { number: number; features: number[]; near: number[][] };
  /** 두 결과를 나란히 보는 작은 그림판 */
  small?: boolean;
}

/** 특징이 두 가지인 예시를 그림판에 놓아요. 위로 갈수록 첫 특징이, 오른쪽으로 갈수록 둘째 특징이 커요. */
export function sampleBoard(data: TrainData, icon: Icon, view: BoardView): HTMLElement {
  const [rise, across] = data.features;
  const at = (features: number[]) => ({ x: features[1] - 0.5, y: SCALE + 0.5 - features[0] });
  const drawing = svg('svg', { viewBox: `0 0 ${SCALE} ${SCALE}`, 'aria-hidden': 'true' });
  view.map?.forEach((row, y) => row.forEach((label, x) => {
    const cls = tone(data, label);
    drawing.append(svg('rect', { x, y, width: 1, height: 1, class: cls }));
    if (cls === 'l1') drawing.append(svg('path', { d: `M${x} ${y + 0.5}l.5 -.5M${x} ${y + 1}l1 -1M${x + 0.5} ${y + 1}l.5 -.5`, class: 'learn-stripe' }));
  }));
  drawing.append(svg('path', { class: 'learn-lines', d: Array.from({ length: SCALE - 1 }, (_, i) => `M0 ${i + 1}H${SCALE}M${i + 1} 0V${SCALE}`).join('') }));
  if (view.fresh) {
    const from = at(view.fresh.features);
    for (const features of view.fresh.near) {
      const to = at(features);
      drawing.append(svg('line', { x1: from.x, y1: from.y, x2: to.x, y2: to.y, class: 'learn-link' }));
    }
  }
  const plot = h('div', { class: 'learn-plot', role: 'group', 'aria-label': `예시 그림판. 위로 갈수록 ${rise}, 오른쪽으로 갈수록 ${across}의 값이 커요.` });
  plot.append(drawing);
  const size = view.small ? 24 : 48;
  for (const item of view.examples) {
    const { left, top } = boardSpot(item.features);
    const cls = ['learn-spot', item.off && 'off', item.near && 'near', item.picked && 'picked'].filter(Boolean).join(' ');
    const props = { class: cls, style: `left:${left}%;top:${top}%`, 'aria-label': describe(data, `예시 ${item.number}`, item.features, item.label) };
    const inside = [samplePic(data, icon, item.label, size),
      view.small ? null : h('b', {}, item.number),
      view.small || !item.label ? null : h('i', { class: 'learn-mark ' + tone(data, item.label) })];
    plot.append(item.onTap
      ? h('button', { ...props, 'aria-pressed': String(item.pressed ?? !!item.picked), onclick: item.onTap }, ...inside)
      : h('div', { ...props, role: 'img' }, ...inside));
  }
  if (view.fresh) {
    const { left, top } = boardSpot(view.fresh.features);
    plot.append(h('div', { class: 'learn-spot fresh', role: 'img', style: `left:${left}%;top:${top}%`, 'aria-label': describe(data, `새 예시 ${view.fresh.number}`, view.fresh.features) },
      samplePic(data, icon, null, size), h('b', {}, `새 ${view.fresh.number}`)));
  }
  if (view.small) return plot;
  const ticks = Array.from({ length: SCALE }, (_, i) => i + 1);
  return h('div', { class: 'learn-board' },
    h('div', { class: 'learn-axis' }, `↑ ${rise}`),
    h('div', { class: 'learn-ticks rise', 'aria-hidden': 'true' }, ...[...ticks].reverse().map(n => h('span', {}, n))),
    plot,
    h('div', { class: 'learn-ticks across', 'aria-hidden': 'true' }, ...ticks.map(n => h('span', {}, n))),
    h('div', { class: 'learn-axis across' }, `${across} →`));
}

/** 특징이 세 가지 이상인 기록은 막대 카드로 보여 줘요. */
export function recordCard(data: TrainData, card: {
  title: string;
  features: number[];
  /** undefined면 이름표 칸이 없고, null이면 아직 모르는 이름표예요. */
  label?: string | null;
  /** 일부러 바꿔 붙인 이름표 */
  swapped?: boolean;
  off?: boolean;
  near?: boolean;
  fresh?: boolean;
  onTap?: () => void;
}): HTMLElement {
  const cls = ['learn-record', card.off && 'off', card.near && 'near', card.fresh && 'fresh', card.swapped && 'swapped'].filter(Boolean).join(' ');
  const props = { class: cls, 'aria-label': describe(data, card.title, card.features, card.label) + (card.swapped ? ', 바꿔 붙인 이름표' : '') };
  const inside = [h('b', { class: 'learn-record-title' }, card.title),
    h('span', { class: 'learn-bars' }, ...data.features.map((name, i) =>
      h('span', { style: `--v:${card.features[i]}` }, h('b', {}, card.features[i]), h('i'), h('small', {}, name.split(' ')[0])))),
    card.label === undefined ? null : labelTag(data, card.label)];
  return card.onTap
    ? h('button', { ...props, 'aria-pressed': card.off ? 'false' : 'true', onclick: card.onTap }, ...inside)
    : h('div', { ...props, role: 'img' }, ...inside);
}
