import { CHALLENGE_COINS, DAILY_LIMIT, STAMP_TITLES } from '../data/rpg/challenges';
import { ITEMS } from '../data/rpg/items';
import { playSfx } from '../fx/sfx';
import { app } from '../game/app';
import { challenge } from '../game/rpg/daily';
import type { StateEvent } from '../game/rpg/state';
import { h, lines } from './dom';
import { icon } from './icons';
import './daily.css';

const BATTLE_TIPS: Partial<Record<string, string>> = {
  guards: '한 대결에서 공격과 강타를\n놓치지 않고 세 번 막아요.',
  perfect: '한 번 실행할 때 날아오는\n공격과 강타를 다 막아요.',
};

export function notifyDaily(e: Extract<StateEvent, { type: 'challenge' }>): void {
  const summary = e.ids.length === 1 ? challenge(e.ids[0]).text : e.ids.length + '개를 마쳤어요.';
  const reward = '별가루 +' + e.coins + ' · ' + ITEMS[e.material].name + ' +' + e.ids.length;
  app.ui.toast('도전 완료! ' + summary + '\n' + reward, icon('icon-star'), 3200);
  app.ui.root.querySelector('.toast:last-child')?.classList.add('daily-notice');
  if (e.stamped) {
    app.ui.toast('오늘 도장을 받았어요!' + (e.title ? '\n새 칭호 · ' + e.title : ''), icon('icon-stamp'), 3600);
    app.ui.root.querySelector('.toast:last-child')?.classList.add('daily-notice', 'daily-stamp');
  }
  playSfx('success');
}

export function openDaily(): void {
  const d = app.state.prepareDaily();
  const { body } = app.ui.panel(() => undefined, { title: '오늘의 도전', className: 'daily-window' });
  if (!d) {
    body.append(h('p', {}, '1장을 마치면 도전이 열려요.'));
    return;
  }
  const next = STAMP_TITLES.find(t => t.count > d.stamps);
  body.append(
    h('div', { class: 'daily-totals' },
      h('b', {}, '별가루 ' + d.coins + '/' + DAILY_LIMIT),
      h('b', {}, '모은 도장 ' + d.stamps + '개')),
    ...d.picks.map(id => {
      const { text, goal } = challenge(id);
      const done = d.done.includes(id), n = d.progress[id] ?? 0;
      const tip = BATTLE_TIPS[id];
      return h('article', { class: done ? 'done' : '' },
        h('strong', {}, text), h('span', {}, done ? '★ 완료' : n + '/' + goal),
        !done && tip ? h('small', { style: { gridColumn: '1 / -1' } }, ...lines(tip)) : null,
        h('progress', { max: goal, value: n, 'aria-label': text }));
    }),
    h('p', {}, '보상 · 별가루 ' + CHALLENGE_COINS + '개와 재료 1개'),
    h('p', {}, d.done.length === 3 ? '오늘 도장을 받았어요!' : '세 가지를 마치면 도장을 받아요.'),
    h('p', { class: 'daily-next' }, next ? next.title + '까지 도장 ' + (next.count - d.stamps) + '개 남았어요.' : '도전 달인이 됐어요!'),
  );
}
