import { collectionProgress, materialSource } from '../game/rpg/collection';
import { CATALOG } from '../minigames/catalog';
import { CHAPTERS } from '../data/chapters';
import { ITEMS } from '../data/rpg/items';
import { MOBS } from '../data/rpg/mobs';
import { ROBI_PARTS } from '../data/rpg/robiParts';
import { app } from '../game/app';
import { clear, h, lines } from './dom';
import { icon, pxImg } from './icons';
import { robiLook } from './portraits';
import { INTENT_LABEL } from './labels';

const TABS = [
  { id: 'mobs', label: '몹' },
  { id: 'items', label: '아이템' },
  { id: 'badges', label: '배지·칭호' },
  { id: 'robi', label: '로비' },
  { id: 'games', label: '마을 놀이' },
] as const;
type Tab = (typeof TABS)[number]['id'];

/** 도감: 정화한 몹, 모은 아이템, 배지·칭호, 로비 부품 */
export function openDex(): void {
  let tab: Tab = 'mobs';
  const handle = app.ui.panel(() => undefined, { title: '도감', wide: true });

  const render = () => {
    const d = app.state.data;
    const body = handle.body;
    clear(body);
    body.append(
      h(
        'div',
        { class: 'tabs', role: 'tablist' },
        ...TABS.map((t) =>
          h(
            'button',
            {
              class: `tab ${t.id === tab ? 'on' : ''}`,
              role: 'tab',
              onclick: () => {
                tab = t.id;
                render();
              },
            },
            t.label,
          ),
        ),
      ),
    );
    const grid = h('div', { class: 'dex-grid' });
    if (tab === 'mobs') {
      for (const m of Object.values(MOBS)) {
        const known = d.dex.mobs.includes(m.id) || (!!m.dexMission && app.state.missionDone(m.dexMission));
        const observations = d.observations?.[m.id] ?? [];
        const observed = observations.length > 0;
        const table = observed ? h('table', { class: 'observation-table' },
          h('caption', {}, '살펴보기 기록'),
          h('thead', {}, h('tr', {}, h('th', {}, '물결'), h('th', {}, '관찰한 행동'))),
          h('tbody', {}, ...observations.map(row => h('tr', {}, h('td', {}, String(row.value)), h('td', {}, INTENT_LABEL[row.action]))))) : null;
        const size = m.size === 48 ? 72 : 48;
        grid.append(
          h(
            'div',
            { class: `dex-card ${known || observed ? '' : 'unknown'}` },
            pxImg(icon(m.sprite, known ? 3 : 0), size, '', known || observed ? '' : 'silhouette'),
            h('h3', {}, known || observed ? m.name : '???'),
            h('div', { class: 'muted' }, `권장 Lv ${m.recommendedLevel}${m.boss ? ' · 보스' : ''}`),
            known ? h('p', {}, ...lines(m.dex)) : h('p', { class: 'muted' }, '정화하면 정보가 기록돼요.'),
            table,
          ),
        );
      }
    } else if (tab === 'games') {
      for (const game of CATALOG) {
        const record = d.minigames?.[game.id] ?? {};
        const stars = game.rounds.map(round => record[round.id] ?? 0);
        const total = stars.reduce((sum, n) => sum + n, 0);
        grid.append(h('article', { class: 'dex-card' },
          pxImg(icon(game.icon), 40), h('h3', {}, game.name), h('div', {}, game.building),
          h('p', {}, '받은 별 ' + total + ' / ' + stars.length * 3),
          total ? h('div', { class: 'dex-rounds' }, ...stars.map((n, i) => {
            const time = d.minigameTimes?.[game.id]?.[game.rounds[i].id];
            return h('span', {}, (i + 1) + '판 · 별 ' + n + '개',
              time ? h('small', { style: 'display:block;overflow-wrap:anywhere' }, '내 기록 ' + time / 1000 + '초') : null);
          }))
            : h('p', { class: 'muted' }, '아직 해 보지 않았어요.'),
          d.titles.includes(game.title) ? h('p', {}, '칭호 · ' + game.title) : null));
      }
    } else if (tab === 'items') {
      body.append(h('div', { class: 'row', style: 'margin-bottom:10px' },
        ...collectionProgress(d).reverse().map(c => h('span', { class: 'chip' },
          c.label + ' ' + c.current + '/' + c.total + (c.current === c.total ? ' ★' : '')))));
      for (const it of Object.values(ITEMS)) {
        const known = d.dex.items.includes(it.id);
        grid.append(
          h(
            'div',
            { class: `dex-card ${known ? '' : 'unknown'}` },
            pxImg(icon(it.icon), 40, '', known ? '' : 'silhouette'),
            h('h3', {}, known ? it.name : '???'),
            it.kind === 'material' ? h('p', {}, materialSource(it.id)) : null,
            known ? h('p', {}, ...lines(it.desc)) : null,
          ),
        );
      }
    } else if (tab === 'badges') {
      CHAPTERS.filter((c) => c.badge).forEach((c, i) => {
        const owned = d.badges.includes(c.badge!);
        grid.append(
          h(
            'div',
            { class: `dex-card ${owned ? '' : 'unknown'}` },
            pxImg(icon(owned ? `icon-badge-${i + 1}` : 'icon-lock'), 40),
            h('h3', {}, `${c.index}장 열쇠`),
            h('div', { class: 'muted' }, c.title),
          ),
        );
      });
      body.append(grid);
      body.append(
        h('h3', { style: 'margin:14px 0 6px' }, '칭호'),
        d.titles.length ? h('div', { class: 'row' }, ...d.titles.map((t) => h('span', { class: 'chip' }, t))) : h('p', { class: 'muted' }, '장을 끝내면 칭호를 받아요.'),
      );
      return;
    } else {
      body.append(h('div', { class: 'row', style: 'margin-bottom:10px' }, pxImg(robiLook(d), 72), h('p', {}, '부품을 되찾을 때마다 로비가 새 능력을 얻어요.')));
      if (d.robiParts.includes('learningChip')) {
        const model = d.classificationModel;
        body.append(h('p', {}, '내 분류 AI: 예시 ' + (model?.samples.length ?? 0) + '개 · 가까운 ' + (model?.k ?? 3) + '개로 판단해요.'));
        body.append(h('p', { class: 'muted' }, '이름표가 한쪽으로 몰리면 틀릴 수 있어요.'));
      }
      for (const p of Object.values(ROBI_PARTS)) {
        const owned = d.robiParts.includes(p.id);
        const ch = CHAPTERS.find((c) => c.id === p.chapter);
        grid.append(
          h(
            'div',
            { class: `dex-card ${owned ? '' : 'unknown'}` },
            pxImg(icon(owned ? p.icon ?? 'icon-part-wheel' : 'icon-lock'), 40),
            h('h3', {}, owned ? p.name : '???'),
            h('p', { class: owned ? '' : 'muted' }, owned ? p.ability : `${ch?.index}장 ${ch?.title}에서 찾을 수 있어요.`),
          ),
        );
      }
    }
    body.append(grid);
  };
  render();
}
