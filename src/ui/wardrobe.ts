import { ITEMS, SLOT_LABEL, WARDROBE_GIFTS } from '../data/rpg/items';
import { RECIPES } from '../data/rpg/recipes';
import { playSfx } from '../fx/sfx';
import { canWear, currentLook, LOOK_SLOTS, type Look } from '../game/rpg/look';
import type { GameState } from '../game/rpg/state';
import { h } from './dom';
import { icon, pxImg } from './icons';
import { playerLook } from './portraits';
import './wardrobe.css';

function recipeText(id: string): string {
  const recipe = RECIPES.find(r => r.id === id);
  if (!recipe) return '';
  return [ITEMS[id].name, ...Object.entries(recipe.materials).map(([key, qty]) => ITEMS[key].name + ' ' + qty),
    '별가루 ' + recipe.coins].join(' · ');
}

/** 선택한 조합은 입기 전까지 이 창에만 있어요. */
export function wardrobe(state: GameState): HTMLElement {
  const save = state.data;
  const wearing = currentLook(save);
  const draft = { ...wearing };
  let back = false;
  const figure = pxImg(playerLook(save), 128, '내 모습');
  const caption = h('strong');
  const message = h('div', { class: 'wardrobe-note', role: 'status' });
  const buttons: { button: HTMLButtonElement; slot: keyof Look; id?: string }[] = [];
  const turn = h('button', { class: 'btn small', onclick: () => {
    back = !back;
    update();
  } }, '뒤 보기');
  const reset = h('button', { class: 'btn small', onclick: () => {
    for (const slot of LOOK_SLOTS) draft[slot] = wearing[slot];
    update();
  } }, '되돌리기');
  const apply = h('button', { class: 'btn primary', onclick: () => {
    if (state.setLook(draft)) playSfx('item');
  } }, '이대로 입기');

  function update() {
    const locked = LOOK_SLOTS.flatMap(slot => {
      const id = draft[slot];
      return id && !canWear(save, slot, id) ? [id] : [];
    });
    const changed = LOOK_SLOTS.some(slot => draft[slot] !== wearing[slot]);
    figure.src = playerLook(save, back ? 5 : 0, draft);
    caption.textContent = changed ? '미리 보기' : '지금 내 모습';
    turn.textContent = back ? '앞 보기' : '뒤 보기';
    for (const { button, slot, id } of buttons) button.setAttribute('aria-pressed', String(draft[slot] === id));
    reset.disabled = !changed;
    apply.disabled = !changed || !!locked.length;
    apply.textContent = locked.length ? '먼저 만들어요' : changed ? '이대로 입기' : '입고 있어요';
    if (locked.length) {
      message.replaceChildren(h('b', {}, '마을 공방 → 꾸미기'), ...locked.map(id => h('div', {}, recipeText(id))));
    } else {
      message.textContent = changed ? '장비와 능력은 그대로예요.' : '모자와 옷을 하나씩 골라 봐요.';
    }
  }

  function option(slot: keyof Look, id?: string) {
    const item = id ? ITEMS[id] : undefined;
    const name = item?.name ?? (slot === 'hat' ? '장비 모습' : '기본 옷');
    const label = !id ? '기본' : state.itemQty(id) ? '내 것' : WARDROBE_GIFTS.includes(id) ? '선물' : '공방';
    const button = h('button', { class: 'wardrobe-option', 'aria-label': name, onclick: () => {
      draft[slot] = id;
      update();
    } },
    item ? pxImg(icon(item.icon), 42) : pxImg(playerLook(save, 0, {}), 42, '', 'wardrobe-base'),
    h('span', {}, name), h('small', {}, wearing[slot] === id ? '착용 중' : label));
    buttons.push({ button, slot, id });
    return button;
  }

  const rows = LOOK_SLOTS.map(slot => {
    const choices = Object.values(ITEMS).filter(item => item.kind === 'cosmetic' && item.slot === slot);
    const available = (id: string) => Number(canWear(save, slot, id));
    choices.sort((a, b) => available(b.id) - available(a.id));
    return h('section', {}, h('h3', {}, SLOT_LABEL[slot]),
      h('div', { class: 'wardrobe-grid' }, option(slot), ...choices.map(item => option(slot, item.id))));
  });
  update();
  return h('div', { class: 'wardrobe' },
    h('div', { class: 'wardrobe-preview' },
      h('div', { class: 'wardrobe-stage' }, caption, figure),
      h('div', { class: 'wardrobe-actions' }, turn, reset, apply), message),
    h('div', { class: 'wardrobe-choices' }, ...rows));
}
