import { h, lines } from '../../ui/dom';

/** 표와 긴 자료가 있는 미션은 스크롤 영역 바로 아래에 안내를 한 번만 표시해요. */
export function showMissionMessage(root: HTMLElement, message: string): void {
  let bar = root.nextElementSibling;
  if (!(bar instanceof HTMLElement) || !bar.classList.contains('mission-message')) {
    if (!message) return;
    bar = h('div', { class: 'robi-say hint mission-message', role: 'status' });
    root.after(bar);
  }
  bar.replaceChildren(h('div', {}, ...lines(message)));
  bar.toggleAttribute('hidden', !message);
}
