import type { PromptCase, PromptData } from '../../data/schema';
import type { MissionContext, MissionEngine, Stars } from '../core/types';
import { h, lines } from '../../ui/dom';
import { caseData, evaluateCases, evaluatePrompt, type PromptChoice, type PromptOutcome } from './evaluate';
import { renderOutput } from './render';
import './prompt-more.css';

export class PromptCases implements MissionEngine {
  private ctx!: MissionContext;
  private data!: PromptData;
  private rule!: NonNullable<PromptData['cases']>;
  private tab = 0;
  private orders: Record<string, PromptChoice> = {};
  private shared: PromptChoice = {};
  private results: Record<string, PromptOutcome> = {};
  private answer: number | undefined;
  private attempts = 0;
  private best: Stars = 0;

  mount(ctx: MissionContext): void {
    if (ctx.mission.kind !== 'prompt' || !ctx.mission.data?.cases) return;
    this.ctx = ctx;
    this.data = ctx.mission.data;
    this.rule = this.data.cases!;
    this.orders = Object.fromEntries(this.rule.list.map(c => [c.id, {}]));
    this.draw();
  }

  private result(c: PromptCase): HTMLElement {
    const outcome = this.results[c.id];
    const box = h('section', { class: 'zen-out' }, h('b', {}, c.label + ' · 젠의 답'));
    if (!outcome) return box;
    box.append(renderOutput(outcome), h('p', { role: 'status' }, outcome.success ? '○ 의뢰에 맞아요.' : '× 의뢰문과 고른 말을 견주어요.'));
    // 다른 주문서 화면처럼 어느 칸의 설명인지 칸 이름을 붙여요.
    if (outcome.issues.length) box.append(h('ul', { class: 'issues' }, ...outcome.issues.map(issue => h('li', {},
      h('b', {}, this.data.slots.find(slot => slot.id === issue.slot)?.label ?? ''), ...lines(issue.text)))));
    return box;
  }

  private compare(): HTMLElement {
    const table = h('table', { class: 'prompt-compare' }, h('caption', {}, '두 주문서 나란히 보기'),
      h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, '칸'), ...this.rule.list.map(c => h('th', { scope: 'col' }, c.label)))));
    const body = h('tbody');
    for (const slot of this.data.slots) {
      body.append(h('tr', {}, h('th', { scope: 'row' }, slot.label), ...this.rule.list.map(c =>
        h('td', {}, slot.options.find(o => o.id === this.orders[c.id][slot.id])?.text ?? '아직 비었어요'))));
    }
    table.append(body);
    return table;
  }

  private draw(): void {
    const { root } = this.ctx;
    const focus = document.activeElement?.getAttribute('aria-label');
    const each = this.rule.mode === 'each';
    const c = this.rule.list[this.tab];
    const order = each ? this.orders[c.id] : this.shared;
    root.replaceChildren();
    if (each) root.append(h('div', { class: 'row' }, ...this.rule.list.map((item, i) =>
      h('button', { class: i === this.tab ? 'btn primary' : 'btn', 'aria-label': item.label, 'aria-pressed': String(i === this.tab),
        onclick: () => { this.tab = i; this.draw(); } }, item.label))));
    for (const item of each ? [c] : this.rule.list) {
      root.append(h('div', { class: 'request' }, h('b', {}, item.client), h('p', {}, ...lines(item.request))));
    }
    for (const slot of this.data.slots) {
      root.append(h('div', { class: 'order-slot' }, h('b', {}, slot.label), h('div', {}, slot.question),
        h('div', { class: 'row' }, ...slot.options.map(o => {
          const selected = order[slot.id] === o.id;
          return h('button', { class: selected ? 'chip on' : 'chip', 'aria-label': slot.label + ': ' + o.text,
            'aria-pressed': String(selected), onclick: () => {
              order[slot.id] = selected ? undefined : o.id;
              if (each) delete this.results[c.id]; else this.results = {};
              this.draw();
            } }, o.text);
        }))));
    }
    const ask = each ? '젠에게 부탁하기' : '세 의뢰에 써 보기';
    root.append(h('button', { class: 'btn primary', 'aria-label': ask, onclick: () => {
      this.attempts++;
      if (each) this.results[c.id] = evaluatePrompt(caseData(this.data, c), order);
      else this.results = evaluateCases(this.data, order).results;
      const shown = each ? [this.results[c.id]] : Object.values(this.results);
      this.ctx.sfx(shown.every(o => o?.success) ? 'success' : 'fail');
      this.draw();
    } }, ask));
    for (const item of each ? [c] : this.rule.list) if (this.results[item.id]) root.append(this.result(item));
    if (each) {
      const q = this.rule.question!;
      root.append(this.compare(), h('p', {}, q.q));
      q.choices.forEach((text, i) => root.append(h('button', { class: 'choice', 'aria-label': text,
        'aria-pressed': String(this.answer === i), onclick: () => { this.answer = i; this.draw(); } }, text)));
      if (this.answer !== undefined && this.answer !== q.answer) root.append(h('p', { role: 'status' }, '누가 어디에서 읽을지 비교해요.'));
    }
    if (this.rule.list.every(item => this.results[item.id]?.success)) {
      const stars = Math.min(...Object.values(this.results).map(o => o.stars));
      this.best = Math.max(stars, this.best) as Stars;
      if (!each || this.answer === this.rule.question?.answer) {
        if (this.data.explain) root.append(h('p', {}, ...lines(this.data.explain)));
        root.append(h('button', { class: 'btn accent', onclick: () => this.ctx.finish({
          success: true, stars: this.best, attempts: this.attempts, hints: 0,
        }) }, '완료하기'));
      }
    }
    if (focus) Array.from(root.querySelectorAll<HTMLElement>('[aria-label]')).find(el => el.getAttribute('aria-label') === focus)?.focus();
  }
}
