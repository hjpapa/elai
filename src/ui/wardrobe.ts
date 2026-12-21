import { ITEMS, SLOT_LABEL, WARDROBE_GIFTS } from '../data/rpg/items';
import { RECIPES } from '../data/rpg/recipes';
import { playSfx } from '../fx/sfx';
import { app } from '../game/app';
import { canWear, currentLook, LOOK_SLOTS, type Look } from '../game/rpg/look';
import type { GameState } from '../game/rpg/state';
import { saveNow } from '../services/save';
import { h } from './dom';
import { icon, pxImg } from './icons';
import { playerLook } from './portraits';
import './wardrobe.css';

// 선물을 받을 때 가방이 다시 그려져도 같은 학생의 저장 상태와 재시도 단추를 유지해요.
const notices = new WeakMap<GameState, HTMLElement>();

function saveLook(notice: HTMLElement): void {
  const sent = saveNow();
  if (!sent) return;
  const status = h('span', {}, '학급에 저장하고 있어요.');
  notice.replaceChildren(status);
  notice.scrollIntoView({ block: 'nearest' });
  void sent.then(() => {
    if (status.parentNode !== notice) return;
    status.textContent = '학급에 저장했어요.';
    window.setTimeout(() => status.remove(), 3500);
  }, (error: unknown) => {
    // 그사이 다른 옷을 골랐다면 가장 최근 저장에만 응답해요.
    if (status.parentNode !== notice) return;
    const denied = error && typeof error === 'object' && 'code' in error && error.code === '42501';
    status.textContent = denied ? '학급에 다시 입장해 주세요.' : '학급에 저장하지 못했어요.';
    if (!denied) notice.append(h('button', { class: 'btn small', onclick: () => saveLook(notice) }, '다시 저장'));
    if (notice.isConnected) notice.scrollIntoView({ block: 'nearest' });
    else app.ui.toast(status.textContent);
  });
}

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
  const notice = notices.get(state) ?? h('div', { class: 'wardrobe-note wardrobe-save', role: 'status' });
  notices.set(state, notice);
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
    if (!state.setLook(draft)) return;
    saveLook(notice);
    playSfx('item');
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
      notice,
      h('div', { class: 'wardrobe-stage' }, caption, figure),
      h('div', { class: 'wardrobe-actions' }, turn, reset, apply), message),
    h('div', { class: 'wardrobe-choices' }, ...rows));
}
