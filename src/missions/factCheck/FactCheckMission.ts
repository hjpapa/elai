import { showMissionMessage } from '../core/feedback';
import { missionTop } from '../core/goalBoard';
import { addTally, emptyTally } from '../core/process';
import { keepFocus, stepCard, type StepParts } from '../core/stepCard';
import type { FactCheckData } from '../../data/schema';
import { clear, h, lines } from '../../ui/dom';
import type { MissionContext, MissionEngine } from '../core/types';
import { allowsNone, claimRight, evaluateFactCheck, newlyAnswered, NO_SOURCE, orderedClaims, wrongPart, type FactCheckAnswer } from './evaluate';
import { factCheckHint } from './hints';
import { countMarks, currentStep, judgeChoices, markOf, toneOf, withSource, type Claim, type FactStep, type Mark } from './view';
import './facts.css';

/**
 * 사실 확인: 자료를 읽고, 문장마다 근거가 되는 자료를 찾아 비교해요.
 * 지금 할 일 하나만 칸에 보여 주고, 문장 목록에는 고른 판단이 표시로 붙어요.
 * 두 답 비교(asks)가 있으면 문장을 모두 바르게 확인한 뒤, 두 답에서 달라진 점을 골라요.
 */
export class FactCheckMission implements MissionEngine {
  private ctx!: MissionContext;
  private data!: FactCheckData;
  private answers: Record<string, FactCheckAnswer> = {};
  private readSources = new Set<string>();
  private started = false;
  /** 목록에서 직접 눌러 다시 보는 문장 */
  private picked: string | null = null;
  private finding = false;
  private comparing = false;
  private compareAnswer: number | null = null;
  /** 방금 표시가 붙은 문장 */
  private stamped: string | null = null;
  private tappedAt = -Infinity;
  private attempts = 0;
  private hints = 0;
  private message = '';
  /** 확인한 뒤 아직 아무것도 바꾸지 않았는지. 이때만 틀린 곳을 짚어요. */
  private checked = false;
  /* 과정 기록(교사 페이지): 문장마다 처음 확인할 때 맞았는지 */
  private counted = new Set<string>();
  private first = emptyTally();
  private unsupported = emptyTally();

  mount(ctx: MissionContext): void {
    if (ctx.mission.kind !== 'factCheck' || !ctx.mission.data) return;
    this.ctx = ctx; this.data = ctx.mission.data; this.render();
  }

  private get step(): FactStep {
    const { answers, started, picked, finding, comparing } = this;
    return currentStep(this.data, { answers, started, picked, finding, comparing });
  }
  private hintText(): string {
    return factCheckHint(this.data, { step: this.step, answers: this.answers, read: [...this.readSources], submitted: this.checked });
  }

  // ── 학생의 동작 ──
  /** 두 번 톡톡 눌러도 같은 자리에 새로 나온 단추가 눌리지 않게 해요. */
  private tooSoon(): boolean {
    const now = performance.now(), soon = now - this.tappedAt < 250;
    if (!soon) this.tappedAt = now;
    return soon;
  }
  private openSource(id: string): void {
    this.tappedAt = performance.now();
    this.readSources.add(id); this.message = '';
    this.ctx.sfx('click'); this.render();
  }
  private start(): void {
    if (this.tooSoon()) return;
    this.started = true; this.message = '';
    this.ctx.sfx('click'); this.render(true);
  }
  private openClaim(id: string): void {
    this.picked = id; this.finding = false;
    if (!this.checked) this.message = '';
    this.ctx.sfx('click'); this.render(true);
  }
  private answer(claim: Claim, next: FactCheckAnswer): void {
    const before = this.answers[claim.id];
    if (before?.choice !== next.choice || before.source !== next.source) { this.checked = false; this.message = ''; }
    this.answers[claim.id] = next;
    this.finding = false;
    // 판단까지 정했으면 목록에 표시를 붙이고 다음 문장으로 가요.
    const done = next.choice >= 0;
    this.picked = done ? null : claim.id;
    this.stamped = done ? claim.id : null;
    this.ctx.sfx('click'); this.render(true);
  }
  private pickSource(claim: Claim, source: string): void {
    if (this.tooSoon()) return;
    const before = this.answers[claim.id], next = withSource(claim, before, source);
    if (source !== NO_SOURCE && before?.source === source) {
      // 같은 자료를 다시 골랐으면 전에 한 판단을 보며 비교해요.
      this.picked = claim.id; this.finding = false;
      this.ctx.sfx('click'); this.render(true);
    } else this.answer(claim, next);
  }
  private findAgain(claim: Claim): void {
    if (this.tooSoon()) return;
    this.finding = true; this.picked = claim.id;
    this.ctx.sfx('click'); this.render(true);
  }
  private judge(claim: Claim, choice: number): void {
    if (this.tooSoon()) return;
    this.answer(claim, { source: this.answers[claim.id].source, choice });
  }

  private help(): void {
    this.hints++;
    // 다른 문장을 보고 있었더라도 힌트가 말하는 문장을 보여 줘요.
    if (this.checked) this.showWrong();
    this.message = this.hintText();
    this.render(true);
  }
  /** 확인한 뒤 다시 볼 첫 문장을 열어요. */
  private showWrong(): void {
    const d = this.data, read = [...this.readSources];
    const claim = orderedClaims(d).find(c => !claimRight(d, c, this.answers[c.id], read));
    if (!claim) return;
    this.picked = claim.id;
    this.finding = wrongPart(d, claim, this.answers[claim.id], read) === 'source';
  }
  private verify(): void {
    if (this.tooSoon()) return;
    const d = this.data, read = [...this.readSources];
    this.attempts++;
    for (const claim of newlyAnswered(d, this.answers, read, this.counted)) {
      this.counted.add(claim.id);
      addTally(this.first, claim.right ? 1 : 0, 1);
      if (claim.unsupported) addTally(this.unsupported, claim.right ? 1 : 0, 1);
    }
    if (!d.claims.every(claim => claimRight(d, claim, this.answers[claim.id], read))) this.failed();
    else if (d.compare) {
      this.comparing = true; this.message = '';
      this.ctx.sfx('success'); this.render(true);
    } else this.finish();
  }
  private compare(choice: number): void {
    if (this.tooSoon()) return;
    this.compareAnswer = choice;
    if (choice === this.data.compare?.answer) this.finish();
    else { this.attempts++; this.failed(); }
  }
  private failed(): void {
    this.checked = true;
    if (this.attempts >= 2) this.hints++;
    this.showWrong();
    this.message = this.hintText();
    this.ctx.sfx('fail'); this.render(true);
  }
  private finish(): void {
    if (!evaluateFactCheck(this.data, this.answers, [...this.readSources], this.compareAnswer)) return;
    this.ctx.sfx('success');
    this.ctx.finish({ success: true, stars: this.attempts === 1 ? 3 : this.attempts <= 3 ? 2 : 1, attempts: this.attempts, hints: this.hints,
      process: { kind: 'factCheck', checks: this.attempts, first: { ...this.first }, unsupported: { ...this.unsupported } } });
  }

  // ── 화면 ──
  /** show: 휴대폰처럼 긴 화면에서도 할 일 칸이 보이게 옮겨요. */
  private render(show = false): void {
    const root = this.ctx.root, d = this.data, step = this.step, refocus = keepFocus(root), scrolled = root.scrollTop;
    clear(root);
    root.append(missionTop(this.ctx, d.intro, d.goal, this.started),
      h('div', { class: 'facts' }, stepCard(this.parts(step), () => this.help()), this.answerList(step)));
    this.stamped = null;
    showMissionMessage(root, this.message);
    root.scrollTop = scrolled;
    refocus();
    if (show) root.querySelector('.step-card')?.scrollIntoView({ block: 'nearest' });
  }

  private parts(step: FactStep): StepParts {
    switch (step.kind) {
      case 'read': return this.readStep();
      case 'find': return this.findStep(step.claim, step.number);
      case 'judge': return this.judgeStep(step.claim, step.number);
      case 'review': return this.reviewStep();
      case 'compare': return this.compareStep();
    }
  }
  private action(text: string, run: () => void, disabled = false): HTMLElement {
    return h('button', { class: 'btn primary', disabled, onclick: run }, text);
  }
  private readStep(): StepParts {
    const d = this.data, left = d.sources.filter(s => !this.readSources.has(s.id)).length;
    return [`자료 ${d.sources.length}장을 펼쳐 읽어요`,
      h('div', { class: 'fact-sources' }, ...d.sources.map((s, i) => this.readSources.has(s.id) ? this.source(i)
        : h('button', { class: 'fact-source folded', 'aria-label': `자료 ${i + 1} ${s.title}, 눌러서 펼치기`, onclick: () => this.openSource(s.id) },
          this.sourceName(i), h('small', {}, '눌러서 펼치기')))),
      this.action(left ? `안 읽은 자료 ${left}장` : '문장 확인하기', () => this.start(), left > 0)];
  }
  private findStep(claim: Claim, number: number): StepParts {
    const d = this.data, now = this.answers[claim.id]?.source;
    return ['어느 자료에서 확인할까요?', this.sentence(claim, number),
      h('div', { class: 'fact-sources' }, ...d.sources.map((s, i) => this.source(i, () => this.pickSource(claim, s.id), now === s.id)),
        allowsNone(d) ? h('button', { class: 'fact-source nowhere', 'aria-label': '어느 자료에도 없어요', 'aria-pressed': String(now === NO_SOURCE),
          onclick: () => this.pickSource(claim, NO_SOURCE) }, h('b', {}, '어느 자료에도 없어요')) : null)];
  }
  private judgeStep(claim: Claim, number: number): StepParts {
    const d = this.data, now = this.answers[claim.id];
    return [d.asks ? '자료와 비교해 봐요' : '이 문장을 어떻게 할까요?', this.sentence(claim, number),
      this.source(d.sources.findIndex(s => s.id === now.source)),
      h('div', { class: 'choices fact-choices' + (d.asks ? ' pair' : '') }, ...judgeChoices(claim).map(({ index, text }) => h('button', {
        class: 'choice ' + toneOf(claim, index), 'aria-label': text, 'aria-pressed': String(now.choice === index), onclick: () => this.judge(claim, index),
      }, h('span', {}, d.asks || !index ? null : h('small', {}, '이렇게 고쳐요'), text))),
      // 다른 말과 아예 없는 말을 가리게 해요. 누르면 자료를 다시 골라요.
      h('button', { class: 'fact-source nowhere', 'aria-label': '이 자료에는 안 나와요', onclick: () => this.findAgain(claim) }, h('b', {}, '이 자료에는 안 나와요')))];
  }
  private reviewStep(): StepParts {
    // 확인한 뒤 아무것도 바꾸지 않았으면 다시 확인하지 않아요(별만 줄어요).
    return [`문장 ${this.data.claims.length}개를 모두 살펴봤어요`,
      h('p', {}, ...lines(this.checked ? '아직 바꾼 답이 없어요.\n문장을 눌러 다시 살펴봐요.' : '바꿀 문장이 있으면 눌러서 고쳐요.\n다 됐으면 확인해요.')),
      this.action('확인하기', () => this.verify(), this.checked)];
  }
  private compareStep(): StepParts {
    const rule = this.data.compare;
    if (!rule) return [''];
    return [rule.q, h('div', { class: 'choices' }, ...rule.choices.map((text, i) => h('button', {
      class: 'choice' + (this.checked && this.compareAnswer === i ? ' no' : ''), 'aria-label': text, 'aria-pressed': String(this.compareAnswer === i), onclick: () => this.compare(i),
    }, text)))];
  }

  private sourceName(index: number): HTMLElement {
    return h('b', {}, h('i', {}, `자료 ${index + 1}`), this.data.sources[index].title);
  }
  /** 펼친 자료. 근거를 고를 때는 누를 수 있어요. */
  private source(index: number, onTap?: () => void, pressed = false): HTMLElement {
    const s = this.data.sources[index];
    const inside = [this.sourceName(index), h('span', {}, ...lines(s.text))];
    return onTap ? h('button', { class: 'fact-source', 'aria-label': `자료 ${index + 1} ${s.title}. ${s.text}`, 'aria-pressed': String(pressed), onclick: onTap }, ...inside)
      : h('div', { class: 'fact-source' }, ...inside);
  }
  private picture(claim: Claim): HTMLElement | null {
    const pic = claim.visual;
    return pic ? h('img', { class: 'px', src: this.ctx.icon(pic.key, pic.frame ?? 0), alt: pic.caption, draggable: 'false' }) : null;
  }
  /** 지금 확인하는 문장 */
  private sentence(claim: Claim, number: number): HTMLElement {
    const d = this.data, ask = d.asks?.find(a => a.id === claim.ask);
    const score = this.checked ? d.claims.filter(c => claimRight(d, c, this.answers[c.id], [...this.readSources])).length : null;
    return h('div', { class: 'fact-sentence' }, this.picture(claim),
      h('div', {}, h('small', {}, `문장 ${number}/${d.claims.length}`, ask ? ` · ${ask.label}` : claim.visual ? ` · ${claim.visual.caption}` : ''),
        h('b', {}, ...lines(claim.text)), score === null ? null : h('small', { class: 'fact-score' }, `문장 ${d.claims.length}개 중 ${score}개가 맞았어요.`)));
  }

  /** 확인할 문장 목록. 누르면 그 문장을 다시 볼 수 있어요. */
  private answerList(step: FactStep): HTMLElement {
    const d = this.data, claims = orderedClaims(d);
    const list = (ask?: string) => claims.flatMap((claim, i) => claim.ask === ask ? [this.line(claim, i + 1, step)] : []);
    return h('div', { class: 'fact-answers' }, ...(d.asks?.map(ask => h('section', { class: 'fact-answer', 'aria-label': ask.label },
      h('h4', {}, ask.label, step.kind === 'compare' ? h('span', {}, ...countMarks(d, ask.id, this.answers).map(({ mark, count }) => this.tag(mark, `${mark.text} ${count}`))) : null),
      h('p', {}, '부탁: ', ...lines(ask.prompt)), ...list(ask.id)))
      ?? [h('section', { class: 'fact-answer' }, h('h4', {}, '확인할 문장'), ...list())]));
  }
  private line(claim: Claim, number: number, step: FactStep): HTMLElement {
    const d = this.data, answer = this.answers[claim.id], mark = markOf(d, claim, answer);
    const now = 'claim' in step && step.claim.id === claim.id;
    // 두 답 비교가 아니면 고친 문장을 바로 보여 줘요.
    const fixed = !d.asks && mark && answer.choice > 0 ? claim.choices[answer.choice] : null;
    const from = mark && mark.tone !== 'none' ? `자료 ${d.sources.findIndex(s => s.id === answer.source) + 1} · ` : '';
    const cls = 'fact-line' + (now ? ' now' : '') + (this.stamped === claim.id ? ' stamped' : '');
    const inside = [h('i', {}, number), this.picture(claim),
      h('span', {}, fixed ? h('s', {}, ...lines(claim.text)) : h('span', {}, ...lines(claim.text)), fixed ? h('b', {}, fixed) : null),
      mark ? this.tag(mark, from + mark.text) : null];
    return step.kind === 'read' || step.kind === 'compare' ? h('div', { class: cls }, ...inside)
      : h('button', { class: cls, 'aria-label': `문장 ${number}. ${fixed ?? claim.text}${mark ? `. ${from}${mark.text}` : ''}`, 'aria-current': now ? 'step' : undefined,
        onclick: () => this.openClaim(claim.id) }, ...inside);
  }
  private tag(mark: Mark, text: string): HTMLElement {
    return h('em', { class: 'fact-tag ' + mark.tone }, text);
  }
}
