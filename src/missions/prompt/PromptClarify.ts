import type { MissionProcess, PromptClarifyQuestion, PromptData } from '../../data/schema';
import type { Stars } from '../core/types';
import { h, lines } from '../../ui/dom';
import { clarifyProcess, clarifyState, clarifyStars } from './evaluate';
import { clarifyHint } from './hints';

export class PromptClarify {
  readonly el = h('section', { class: 'order-slot' });
  private picked: string[] = [];
  private reset = false;
  private usedExtra = false;
  private message = '';
  /** 고른 질문의 종류(질문 다시 하기로 지워도 남아요, 교사 페이지 과정 기록) */
  private history: PromptClarifyQuestion['kind'][] = [];

  constructor(private readonly data: PromptData, private readonly request: HTMLElement) {
    this.draw();
  }

  ready(): boolean {
    const hint = clarifyHint(this.data, this.picked);
    if (!hint) return true;
    this.message = hint;
    this.draw();
    this.el.querySelector('[role="status"]')?.scrollIntoView({ block: 'nearest' });
    return false;
  }

  stars(order: Stars): Stars {
    const state = clarifyState(this.data, this.picked);
    return clarifyStars(order, this.usedExtra, state.privacy, this.reset);
  }

  /** 교사 페이지 과정 기록 */
  process(): MissionProcess {
    return clarifyProcess(this.history, this.reset);
  }

  reductionReason(order: Stars): string | undefined {
    if (this.stars(order) >= order) return undefined;
    const reasons: string[] = [];
    if (clarifyState(this.data, this.picked).privacy) reasons.push('개인정보 질문');
    if (this.usedExtra) reasons.push('곁가지 질문');
    if (this.reset) reasons.push('다시 묻기');
    return reasons.join('·');
  }

  private draw(): void {
    const rule = this.data.clarify!;
    const state = clarifyState(this.data, this.picked);
    this.request.replaceChildren(...lines(state.request));
    this.el.replaceChildren(h('b', {}, '1. 의뢰인에게 묻기'), h('p', {}, ...lines(rule.intro)),
      h('p', {}, '물은 질문 ' + state.asked.length + '/' + rule.limit));
    const row = h('div', { class: 'row' });
    for (const q of rule.questions) {
      // 이미 물은 질문은 켜진 칩으로 보여 줘요(개인정보 질문은 물어지지 않아서 켜지지 않아요).
      const asked = state.asked.includes(q);
      row.append(h('button', { class: asked ? 'chip on' : 'chip', 'aria-label': q.text, 'aria-pressed': String(asked),
        disabled: this.picked.includes(q.id) || (q.kind !== 'privacy' && state.full),
        onclick: () => {
          this.picked.push(q.id);
          this.history.push(q.kind);
          if (q.kind === 'extra') this.usedExtra = true;
          this.message = q.feedback;
          this.draw();
          this.el.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus();
        } }, q.text));
    }
    this.el.append(row);
    if (state.asked.length) this.el.append(h('ol', {}, ...state.asked.map(q => h('li', {},
      h('b', {}, q.text), h('div', {}, ...lines(q.answer!))))));
    if (this.message) this.el.append(h('p', { role: 'status' }, ...lines(this.message)));
    if (state.full && state.missing.length) this.el.append(h('button', { class: 'btn', onclick: () => {
      this.picked = this.picked.filter(id => rule.questions.some(q => q.id === id && q.kind === 'privacy'));
      this.reset = true;
      this.message = '그림에 필요한 질문부터 골라요.';
      this.draw();
      this.el.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus();
    } }, '질문 다시 하기'));
  }
}
