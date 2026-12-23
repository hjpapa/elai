import { h } from '../../ui/dom';
import './step.css';

/** 할 일 칸에 넣을 것: 할 일을 말하는 제목과 그 아래 내용 */
export type StepParts = [title: string, ...body: (HTMLElement | null)[]];

/** 지금 할 일 한 가지를 보여 주는 칸. 힌트 단추도 여기에 있어서 화면을 오르내리지 않아요. */
export function stepCard([title, ...body]: StepParts, onHint: () => void): HTMLElement {
  return h('section', { class: 'step-card' },
    h('div', { class: 'step-head' }, h('h3', { role: 'status' }, title),
      h('button', { class: 'btn', 'aria-label': '힌트', onclick: () => onHint() }, '힌트')),
    ...body);
}

/**
 * 화면을 다시 그려도 키보드 초점을 잃지 않게 해요. 다시 그리기 전에 부르고, 다 그린 뒤 돌려받은 함수를 불러요.
 * 누른 단추가 사라졌으면 다음 할 일 단추로 가요(힌트 단추에 초점이 가면 Enter 한 번에 힌트가 쓰여요).
 */
export function keepFocus(root: HTMLElement): () => void {
  const active = document.activeElement instanceof HTMLElement && root.contains(document.activeElement) ? document.activeElement : null;
  const label = active?.getAttribute('aria-label'), inStep = !!active?.closest('.step-card');
  return () => {
    const again = label ? [...root.querySelectorAll<HTMLElement>('button[aria-label]')].find(el => el.getAttribute('aria-label') === label) : undefined;
    const next = inStep ? root.querySelector<HTMLElement>('.step-card > .btn:enabled') ?? root.querySelector<HTMLElement>('.step-card > :not(.step-head) button:enabled') : null;
    (again ?? next)?.focus({ preventScroll: true });
  };
}
