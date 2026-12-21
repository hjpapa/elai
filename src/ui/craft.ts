import { ITEMS } from '../data/rpg/items';
import { GUARANTEED_AT, PRACTICE_MATERIALS, RARE_MATERIAL } from '../data/rpg/loot';
import { MOBS } from '../data/rpg/mobs';
import { CRAFT_DECOR, RECIPES, type Cost, type Recipe } from '../data/rpg/recipes';
import { playSfx } from '../fx/sfx';
import { app } from '../game/app';
import { costReason, craftReason, nextUpgrade, upgradeHp } from '../game/rpg/craft';
import { h, josa, lines } from './dom';
import { icon, pxImg } from './icons';
import './craft.css';

const MATERIAL_TIP = '재료를 누르면 얻는 곳을 알려 줘요.';

function source(id: string): string {
  if (id === RARE_MATERIAL) return '연습 전리품을 받을 때\n' + GUARANTEED_AT + '번 안에 꼭 나와요.';
  const mobs = Object.keys(PRACTICE_MATERIALS).filter(k => PRACTICE_MATERIALS[k] === id).map(k => MOBS[k]);
  if (!mobs.length) return '마을에서 하루의 가게를 찾아가요.';
  const chapter = mobs[0].chapter;
  const label = chapter.slice(2) + '장';
  return app.state.hasFlag(chapter + '-clear')
    ? label + ' 연습 대결에서 이겨요.\n' + mobs.map(m => m.name).join('·')
    : label + '을 마치고 정화한 몹과\n연습 대결을 해요.';
}

export function openCraft(): void {
  const s = app.state;
  const panel = app.ui.panel(() => undefined, { title: '공방 작업대', className: 'craft-window' });
  const coins = h('strong', {});
  const tabs = h('div', { class: 'craft-tabs' });
  const list = h('div', { class: 'craft-list' });
  const status = h('div', { class: 'craft-status', role: 'status' }, MATERIAL_TIP);
  let group: Recipe['group'] | 'upgrade' = 'tool';
  const groups = { tool: '도구', cosmetic: '꾸미기', decor: '장식', upgrade: '강화' } as const;

  function ingredient([id, need]: [string, number]) {
    const item = ITEMS[id], have = s.itemQty(id);
    return h('button', { class: 'craft-need' + (have < need ? ' short' : ''),
      onclick: () => { status.replaceChildren(h('span', {}, ...lines(source(id)))); } },
      pxImg(icon(item.icon), 22), item.name, h('b', {}, have + '/' + need));
  }

  function row(id: string, name: string, sprite: string, desc: string, cost: Cost | null, reason: string | null) {
    const upgrade = group === 'upgrade';
    const action = upgrade ? '강화' : '만들기';
    const button = h('button', { class: 'btn primary small', disabled: !!reason,
      'aria-label': name + ' ' + action, onclick: () => {
        if (!(upgrade ? s.upgrade(id) : s.craft(id))) return;
        playSfx('craft');
        const result = josa(name, '을', '를') + (upgrade ? ' 강화했어요!' : ' 만들었어요!');
        const next = group === 'cosmetic' ? '\n가방 → 꾸미기로 가요.' : '';
        status.replaceChildren(pxImg(icon(sprite), 30), h('span', {}, ...lines(result + next)));
        render();
        tabs.querySelector<HTMLButtonElement>('[aria-pressed=true]')?.focus({ preventScroll: true });
      } }, action);
    return h('article', {}, h('div', { class: 'craft-heading' }, pxImg(icon(sprite), 42),
      h('div', {}, h('strong', {}, name), h('p', {}, ...lines(desc)))),
      cost ? h('div', { class: 'craft-needs' }, ...Object.entries(cost.materials).map(ingredient)) : null,
      h('div', { class: 'craft-pay' }, h('div', {},
        cost ? h('b', { class: cost.coins > s.data.coins ? 'short' : '' }, '별가루 ' + cost.coins + '개') : null,
        reason ? h('p', {}, reason) : null), cost ? button : null));
  }

  function render() {
    coins.textContent = '내 별가루 ' + s.data.coins + '개';
    for (const t of tabs.querySelectorAll('button')) {
      t.classList.toggle('primary', t.textContent === groups[group]);
      t.setAttribute('aria-pressed', String(t.textContent === groups[group]));
    }
    if (group === 'upgrade') {
      const rows = s.data.inventory.filter(it => it.qty && ITEMS[it.id]?.kind === 'equip').map(({ id }) => {
        const item = ITEMS[id], next = nextUpgrade(s.data, id);
        const desc = '★' + (s.data.upgrades?.[id] ?? 0) + ' · 최대 체력 +' + upgradeHp(s.data, id)
          + (next ? ' → +' + next.hp : '');
        return row(id, item.name, item.icon, desc, next, next ? costReason(s.data, next) : '모두 강화했어요.');
      });
      list.replaceChildren(...(rows.length ? rows : [h('p', {}, '먼저 장비를 모아 봐요.')]));
    } else {
      list.replaceChildren(...RECIPES.filter(r => r.group === group).map(r => {
        const def = CRAFT_DECOR.find(d => d.id === r.id) ?? ITEMS[r.id];
        return row(r.id, def.name, def.icon, 'desc' in def ? def.desc : '마을에 장식을 놓아요.', r, craftReason(s.data, r));
      }));
    }
  }

  for (const key of Object.keys(groups) as (keyof typeof groups)[]) {
    tabs.append(h('button', { class: 'btn small', onclick: () => {
      group = key;
      status.textContent = MATERIAL_TIP;
      list.scrollTop = 0;
      render();
    } }, groups[key]));
  }
  panel.body.append(coins, tabs, status, list);
  render();
  tabs.querySelector('button')?.focus();
}
