import { showMissionMessage } from '../core/feedback';
import { goalBoard } from '../core/goalBoard';
import type { ClassificationModel, TrainData, TrainTrial } from '../../data/schema';
import { app } from '../../game/app';
import { clear, h, lines } from '../../ui/dom';
import { pxImg } from '../../ui/icons';
import type { MissionContext, MissionEngine } from '../core/types';
import { evaluateTraining, evaluateComparison, firstMislabelled, firstUnlabelled, remainingTrials, trainSelection, trialsAfterLabelChange, type ComparisonResult, type TrainingReport } from './evaluate';
import { trainingHint } from './hints';
import { labelTag, meters, recordCard, sampleBoard, samplePic } from './pieces';
import { answerMap, firstToExplain, testReason, type TestReason } from './view';
import './train.css';

/**
 * 로비 가르치기: 이름표 붙이기 → 학습하기 → 새 예시로 시험 → (비교 미션) 결과 비교.
 * 지금 할 일 하나만 칸에 보여 주고, 예시는 그림판(특징 2가지)이나 막대 카드(3가지)로 보여 줘요.
 * 이름표가 맞는지는 시험하기 전에 말하지 않아요.
 */
export class TrainMission implements MissionEngine {
  private ctx!: MissionContext;
  private data!: TrainData;
  /** 예시마다 붙은 이름표 */
  private selected: Record<string, string> = {};
  /** 이번에 가르칠 예시 */
  private included = new Set<string>();
  private model: ClassificationModel | null = null;
  private report: TrainingReport | null = null;
  private trials: ComparisonResult[] = [];
  private trialId?: string;
  private comparisonAnswer: number | null = null;
  /** 이름표를 고르려고 누른 예시 */
  private picked: string | null = null;
  /** 까닭을 보고 있는 새 예시 */
  private viewing: string | null = null;
  /** 시험을 모두 마치고 결과를 비교하는 중 */
  private comparing = false;
  private labelledAt = -Infinity;
  private attempts = 0;
  private hints = 0;
  private message = '';

  mount(ctx: MissionContext): void {
    if (ctx.mission.kind !== 'train' || !ctx.mission.data) return;
    this.ctx = ctx; this.data = ctx.mission.data;
    this.trialId = this.data.comparison?.trials[0].id;
    this.included = new Set(this.trial?.examples ?? this.data.examples.map(e => e.id));
    if (this.data.presetLabels) this.selected = Object.fromEntries(this.data.examples.map(e => [e.id, e.label]));
    this.render();
  }

  private get trial(): TrainTrial | undefined {
    return this.data.comparison?.trials.find(t => t.id === this.trialId);
  }
  private get onBoard(): boolean { return this.data.features.length === 2; }
  /** 가까운 예시를 부르는 말: 그림판에서는 거리로, 막대 카드에서는 모양으로 봐요. */
  private get closeWord(): string { return this.onBoard ? '가까운' : '비슷한'; }
  /** 이번에 가르칠 예시와 이름표. 일부러 바꾼 이름표도 들어 있어요. */
  private choices(): Record<string, string> {
    const swapped = this.trial?.wrongLabels;
    return Object.fromEntries([...this.included].map(id => [id, swapped?.[id] ?? this.selected[id] ?? '']));
  }
  /** 이름표를 고를 예시. 직접 누른 예시가 먼저이고, 없으면 이름표가 없는 첫 예시예요. */
  private get target(): string | null {
    if (this.data.presetLabels) return null;
    const first = firstUnlabelled(this.data, this.choices());
    return this.picked ?? (first < 0 ? null : this.data.examples[first].id);
  }
  /** 마지막 시험까지 마쳤는데 이름표가 틀려서 끝나지 않을 때, 힌트가 말하는 다시 볼 예시 */
  private get suspect(): string | null {
    const d = this.data;
    if (!this.report || !remainingTrials(d, this.trials).some(t => t.id === this.trialId)) return null;
    return d.examples[firstMislabelled(d, this.choices())]?.id ?? null;
  }
  private nextStep(requested = false): string {
    return trainingHint(this.data, {
      choices: this.choices(), learned: !!this.model, report: this.report, trials: this.trials,
      trialId: this.trialId, answer: this.comparisonAnswer, attempts: this.attempts, requested,
    });
  }

  // ── 학생의 동작 ──
  private pick(id: string): void {
    this.picked = this.picked === id ? null : id;
    this.message = '';
    this.render(true);
  }
  private setLabel(id: string, label: string): void {
    // 두 번 톡톡 눌러도 다음 예시에 같은 이름표가 붙지 않게 해요.
    const now = performance.now();
    if (now - this.labelledAt < 250) return;
    this.labelledAt = now;
    this.ctx.sfx('click');
    this.picked = null; this.message = '';
    if (this.selected[id] !== label) {
      const kept = trialsAfterLabelChange(this.data, this.trials, id);
      if (kept.length !== this.trials.length) this.comparisonAnswer = null;
      this.trials = kept; this.selected[id] = label;
      this.forget();
    }
    this.render();
  }
  private toggle(id: string): void {
    if (!this.included.delete(id)) this.included.add(id);
    this.message = '';
    this.forget(); this.render();
  }
  private hint(): void {
    // 다른 예시를 보고 있었더라도 힌트가 말하는 예시나 단계를 보여 줘요.
    this.hints++; this.picked = this.suspect; this.message = this.nextStep(true);
    this.render(true);
  }
  /** 가르칠 예시나 이름표가 바뀌면 다시 학습하고 시험해야 해요. */
  private forget(): void {
    this.model = null; this.report = null; this.viewing = null; this.comparing = false;
  }
  private openTrial(id: string): void {
    this.trialId = id; this.picked = null; this.comparing = false; this.message = '';
    this.included = new Set(this.trial?.examples);
    // 이미 시험한 묶음은 그 결과를 그대로 다시 보여 줘요.
    const tested = this.trials.find(t => t.id === id);
    this.model = tested?.model ?? null; this.report = tested?.report ?? null;
    this.viewing = tested ? firstToExplain(tested.report) : null;
    if (tested && remainingTrials(this.data, this.trials).some(t => t.id === id)) this.message = this.nextStep();
    this.render(true);
  }
  private learn(): void {
    this.model = trainSelection(this.data, this.choices()); this.report = null;
    this.message = this.model ? '' : this.nextStep();
    this.ctx.sfx('click'); this.render(true);
  }
  private test(): void {
    if (!this.model) return;
    const d = this.data;
    this.attempts++; this.report = evaluateTraining(d, this.model, this.choices());
    this.viewing = firstToExplain(this.report);
    if (this.trialId) this.trials = [...this.trials.filter(t => t.id !== this.trialId), { id: this.trialId, model: this.model, report: this.report }];
    const baseline = !!d.comparison && this.trialId !== d.comparison.finalTrial;
    if (!this.report.success && !baseline && this.attempts >= 2) this.hints++;
    // 다음에 할 일 단추가 칸에 있으면 말풍선은 띄우지 않아요.
    this.message = baseline || this.report.success ? '' : this.nextStep();
    this.ctx.sfx(baseline ? 'click' : this.report.success ? 'success' : 'fail');
    this.render(true);
  }

  // ── 화면 ──
  /** show: 휴대폰처럼 긴 화면에서도 할 일 칸이 보이게 옮겨요. */
  private render(show = false): void {
    const root = this.ctx.root, d = this.data;
    const active = document.activeElement instanceof HTMLElement && root.contains(document.activeElement) ? document.activeElement : null;
    const focus = active?.getAttribute('aria-label'), inStep = !!active?.closest('.learn-step');
    const scrolled = root.scrollTop;
    clear(root);
    const test = this.report && !this.target && !this.comparing ? d.tests.find(t => t.id === this.viewing) : undefined;
    const why = test && this.model ? testReason(d, this.model, test.features) : null;
    const goal = goalBoard(this.ctx, d.goal);
    root.append(h('div', { class: 'learn-top' }, h('div', { class: 'mission-intro' }, ...lines(d.intro)), goal),
      h('div', { class: 'learn' + (this.onBoard ? ' on-board' : '') + (d.comparison ? ' compare' : '') },
        this.trialBars(), this.step(why),
        h('div', { class: 'learn-examples' }, ...(this.onBoard ? this.board(why) : this.records(why)))));
    showMissionMessage(root, this.message);
    root.scrollTop = scrolled;
    const again = focus ? [...root.querySelectorAll<HTMLElement>('button[aria-label]')].find(el => el.getAttribute('aria-label') === focus) : undefined;
    // 누른 단추가 사라졌으면 다음 할 일 단추로 가요(힌트 단추에 초점이 가면 Enter 한 번에 힌트가 쓰여요).
    const next = inStep ? root.querySelector<HTMLElement>('.learn-step > .btn') ?? root.querySelector<HTMLElement>('.learn-step > :not(.learn-head) button') : null;
    (again ?? next)?.focus({ preventScroll: true });
    if (show) root.querySelector('.learn-step')?.scrollIntoView({ block: 'nearest' });
  }

  /** 무엇을 가르칠지 고르는 단추. 시험하면 단추가 그대로 정확도 막대가 돼요. */
  private trialBars(): HTMLElement | null {
    const rule = this.data.comparison;
    if (!rule) return null;
    return h('section', { class: 'learn-trials' }, h('h3', {}, '무엇을 가르칠까요?'),
      h('p', { class: 'muted' }, `모두 같은 새 예시 ${this.data.tests.length}개로 시험해요.`),
      h('div', { class: 'learn-chart' }, ...rule.trials.map(trial => {
        const result = this.trials.find(t => t.id === trial.id);
        const percent = result ? Math.round(result.report.accuracy * 100) + '%' : null;
        return h('button', { class: 'learn-trial', style: percent ? `--p:${percent}` : undefined,
          'aria-pressed': String(trial.id === this.trialId), 'aria-label': trial.label + (percent ? `, 정확도 ${percent}` : ', 시험 전'),
          onclick: () => this.openTrial(trial.id) }, h('b', {}, percent ?? '시험 전'), h('span', {}, trial.label));
      })));
  }

  /** 지금 할 일 한 가지. 힌트와 저장 단추도 여기에 있어서 화면을 오르내리지 않아요. */
  private step(why: TestReason | null): HTMLElement {
    const target = this.target;
    const [title, ...body] = target ? this.labelStep(target) : !this.model ? this.learnStep() : !this.report ? this.testStep(this.model)
      : this.comparing ? this.compareStep() : this.resultStep(this.model, this.report, why);
    return h('section', { class: 'learn-step' },
      h('div', { class: 'learn-head' }, h('h3', { role: 'status' }, title),
        h('button', { class: 'btn', 'aria-label': '힌트', onclick: () => this.hint() }, '힌트')),
      ...body);
  }
  private action(text: string, run: () => void, disabled = false): HTMLElement {
    return h('button', { class: 'btn primary', disabled, onclick: run }, text);
  }
  private save(model: ClassificationModel): HTMLElement {
    const expected = this.data.comparison?.trials.length ?? 1;
    return this.action('학습 결과 저장', () => {
      if (this.data.saveModel) app.state.setClassificationModel(model);
      this.ctx.finish({ success: true, stars: this.attempts <= expected ? 3 : this.attempts <= expected + 2 ? 2 : 1, attempts: this.attempts, hints: this.hints });
    });
  }
  private labelStep(id: string): (string | HTMLElement)[] {
    const d = this.data, index = d.examples.findIndex(e => e.id === id), sample = d.examples[index];
    const now = this.selected[id];
    const left = Object.values(this.choices()).filter(label => !label).length;
    return [`예시 ${index + 1}에 이름표 붙이기`,
      h('div', { class: 'learn-subject' }, samplePic(d, this.ctx.icon, now, 72), meters(d, sample.features)),
      h('div', { class: 'learn-labels' }, ...d.labels.map(l => h('button', {
        class: 'learn-label', 'aria-label': `‘${l.label}’ 이름표 붙이기`, 'aria-pressed': String(now === l.id), onclick: () => this.setLabel(id, l.id),
      }, samplePic(d, this.ctx.icon, l.id, 48), h('b', {}, l.label), l.note ? h('small', {}, l.note) : null))),
      h('p', { class: 'muted' }, left ? `이름표가 없는 예시가 ${left}개 있어요.` : '다른 이름표를 누르면 바뀌어요.')];
  }
  private learnStep(): (string | HTMLElement)[] {
    const count = this.included.size, swapped = Object.keys(this.trial?.wrongLabels ?? {}).length;
    const text = swapped ? `이름표 ${swapped}개를 일부러 바꿔 붙였어요.\n그래도 잘 배울까요?`
      : this.data.comparison ? `이름표가 있는 예시 ${count}개를\n로비에게 보여 줘요.`
        : count ? `예시 ${count}개를 가르쳐요.\n예시를 누르면 빼거나 다시 넣어요.` : '가르칠 예시를 눌러 골라요.';
    return ['로비에게 가르치기', h('p', {}, ...lines(text)), ...(this.data.presetLabels ? [] : [h('p', { class: 'muted' }, '예시를 누르면 이름표를 고칠 수 있어요.')]),
      this.action('학습하기', () => this.learn(), !count)];
  }
  private testStep(model: ClassificationModel): (string | HTMLElement)[] {
    const near = Math.min(model.k, model.samples.length);
    return [`로비가 예시 ${model.samples.length}개를 배웠어요`,
      h('p', {}, ...lines(`새 예시와 ${this.closeWord} 예시 ${near}개를 찾아\n많은 쪽 이름표로 답해요.`)), this.testChips(null),
      this.action('새 예시로 시험', () => this.test())];
  }
  private resultStep(model: ClassificationModel, report: TrainingReport, why: TestReason | null): (string | HTMLElement)[] {
    const d = this.data, right = report.rows.filter(row => row.correct).length;
    const out: (string | HTMLElement)[] = [`새 예시 ${report.rows.length}개 중 ${right}개를 맞혔어요`,
      h('p', { class: 'learn-score' }, h('span', {}, `정확도(맞힌 비율) ${Math.round(report.accuracy * 100)}%`), h('small', {}, '새 예시를 누르면 까닭이 보여요.')), this.testChips(report)];
    if (why) out.push(this.reason(report, why));
    if (!d.comparison) {
      out.push(...(report.success ? [h('p', { class: 'muted' }, ...lines('이번 시험을 잘해도 늘 맞지는 않아요.\n다양한 새 자료로 다시 확인해요.')), this.save(model)]
        : [h('p', { class: 'muted' }, '예시를 누르면 빼거나 다시 넣어요.')]));
      return out;
    }
    const again = this.suspect, next = remainingTrials(d, this.trials).find(t => t.id !== this.trialId);
    out.push(again ? this.action(`예시 ${d.examples.findIndex(e => e.id === again) + 1} 이름표 다시 보기`, () => this.pick(again))
      : next ? this.action(`‘${next.label}’ 가르치기`, () => this.openTrial(next.id))
        : this.action('막대 비교하기', () => { this.comparing = true; this.message = ''; this.render(true); }));
    return out;
  }
  private compareStep(): (string | HTMLElement)[] {
    const rule = this.data.comparison;
    if (!rule) return [''];
    const final = this.trials.find(t => t.id === rule.finalTrial), answer = this.comparisonAnswer;
    const done = evaluateComparison(this.data, this.trials, answer);
    return [rule.question, h('div', { class: 'choices' }, ...rule.choices.map((choice, i) => h('button', {
      class: 'choice' + (answer !== i ? '' : done ? ' ok' : ' no'), 'aria-label': choice, 'aria-pressed': String(answer === i),
      onclick: () => this.compare(i),
    }, choice))), ...(done && final ? [h('p', {}, ...lines('맞아요! 기록이 많아도\n잘못되거나 치우치면 틀려요.')), this.save(final.model)] : [])];
  }
  private compare(answer: number): void {
    this.comparisonAnswer = answer;
    const done = evaluateComparison(this.data, this.trials, answer);
    this.message = done ? '' : this.nextStep();
    this.ctx.sfx(done ? 'success' : 'fail');
    this.render(true);
  }

  /** 새 예시마다 맞혔는지 보여 주는 단추. 누르면 로비가 그렇게 답한 까닭을 볼 수 있어요. */
  private testChips(report: TrainingReport | null): HTMLElement {
    return h('div', { class: 'learn-chips', style: `--n:${this.data.tests.length}` }, ...this.data.tests.map((test, i) => {
      const row = report?.rows[i];
      if (!row) return h('span', { class: 'learn-chip', role: 'img', 'aria-label': `새 예시 ${i + 1}, 아직 시험 전` }, `새 ${i + 1}`, h('b', {}, '?'));
      return h('button', { class: 'learn-chip ' + (row.correct ? 'ok' : 'no'), 'aria-label': `새 예시 ${i + 1}, ${row.correct ? '맞혔어요' : '틀렸어요'}`,
        'aria-pressed': String(this.viewing === test.id), onclick: () => { this.viewing = test.id; this.ctx.sfx('click'); this.render(); },
      }, `새 ${i + 1}`, row.correct ? pxImg(this.ctx.icon('icon-check'), 18, '') : h('b', {}, 'X'));
    }));
  }
  private reason(report: TrainingReport, why: TestReason): HTMLElement {
    const d = this.data, index = d.tests.findIndex(t => t.id === this.viewing), row = report.rows[index];
    const taught = this.taught();
    return h('div', { class: 'learn-reason ' + (row.correct ? 'ok' : 'no') },
      this.onBoard ? null : h('div', { class: 'learn-strip' }, recordCard(d, { title: `새 ${index + 1}`, features: d.tests[index].features, label: null, fresh: true }),
        ...why.near.map(i => recordCard(d, { title: `예시 ${taught[i].number}`, features: taught[i].features, label: taught[i].label, near: true,
          swapped: !!this.trial?.wrongLabels?.[taught[i].id] }))),
      h('p', {}, `${this.closeWord} 예시 ${why.near.length}개: `, ...why.votes.flatMap(v => [labelTag(d, v.label), ` ${v.count}개 `])),
      why.tie ? h('p', { class: 'muted' }, `개수가 같아서 더 ${this.closeWord} 쪽을 따라요.`) : null,
      h('div', { class: 'learn-verdict' }, this.answer('로비의 답', row.predicted), this.answer('정답', row.expected), h('b', {}, row.correct ? '맞혔어요' : '틀렸어요')));
  }

  private answer(name: string, label: string | null): HTMLElement {
    return h('span', {}, h('small', {}, name), samplePic(this.data, this.ctx.icon, label, 32), labelTag(this.data, label));
  }

  /** 이번에 가르친 예시(모델에 들어간 차례 그대로) */
  private taught(): { id: string; number: number; features: number[]; label: string }[] {
    const choices = this.choices();
    return this.data.examples.map((e, i) => ({ id: e.id, number: i + 1, features: e.features, label: choices[e.id] })).filter(e => Object.hasOwn(choices, e.id));
  }

  private board(why: TestReason | null): HTMLElement[] {
    const d = this.data, icon = this.ctx.icon, target = this.target;
    if (this.comparing && d.comparison) {
      // 두 모델이 칸마다 어떻게 답하는지 나란히 놓고 비교해요.
      return [h('div', { class: 'learn-maps' }, ...d.comparison.trials.map(trial => {
        const model = this.trials.find(t => t.id === trial.id)?.model;
        const examples = d.examples.flatMap((e, i) => trial.examples.includes(e.id) ? [{ number: i + 1, features: e.features, label: this.selected[e.id] ?? null }] : []);
        return h('figure', {}, h('figcaption', {}, trial.label), sampleBoard(d, icon, { examples, map: model && answerMap(model), small: true }));
      })), this.legend(null)];
    }
    const taught = this.taught(), near = new Set(why?.near.map(i => taught[i].id));
    const map = this.model && !target ? answerMap(this.model) : undefined;
    const index = d.tests.findIndex(t => t.id === this.viewing);
    return [sampleBoard(d, icon, {
      map,
      fresh: why ? { number: index + 1, features: d.tests[index].features, near: why.near.map(i => taught[i].features) } : undefined,
      examples: d.examples.map((e, i) => {
        const used = this.included.has(e.id);
        const onTap = !d.presetLabels ? (used ? () => this.pick(e.id) : undefined) : d.comparison ? undefined : () => this.toggle(e.id);
        return { number: i + 1, features: e.features, label: (used ? this.choices()[e.id] : this.selected[e.id]) || null,
          off: !used, near: near.has(e.id), picked: target === e.id, pressed: d.presetLabels ? used : undefined, onTap };
      }),
    }), this.legend(map ?? null)];
  }
  private legend(map: (string | null)[][] | null): HTMLElement {
    const d = this.data;
    if (map || this.comparing) {
      const shown = map ? d.labels.filter(l => map.some(row => row.includes(l.id))) : d.labels;
      return h('p', { class: 'learn-legend' }, '색칠한 칸은 로비가 할 대답이에요. ', ...shown.map(l => labelTag(d, l.id)));
    }
    return h('p', { class: 'learn-legend' }, d.comparison && this.included.size < d.examples.length ? '흐린 예시는 이번에 가르치지 않아요. ' : null,
      ...d.labels.map(l => labelTag(d, l.id)));
  }

  private records(why: TestReason | null): HTMLElement[] {
    const d = this.data, choices = this.choices(), swapped = this.trial?.wrongLabels ?? {};
    const taught = this.taught(), near = new Set(why?.near.map(i => taught[i].id));
    const note = Object.keys(swapped).length ? '점선 이름표는 일부러 바꿔 붙였어요.'
      : d.comparison && taught.length < d.examples.length ? '흐린 예시는 이번에 가르치지 않아요.' : '';
    return [...d.labels.map(label => {
      const mine = d.examples.map((e, i) => ({ ...e, number: i + 1 })).filter(e => e.label === label.id);
      return h('section', { class: 'learn-group' },
        h('h4', {}, labelTag(d, label.id), ` 예시 ${mine.filter(e => this.included.has(e.id)).length}개`),
        h('div', { class: 'learn-records' }, ...mine.map(e => recordCard(d, {
          title: `예시 ${e.number}`, features: e.features, label: choices[e.id] || e.label, swapped: !!swapped[e.id],
          off: !this.included.has(e.id), near: near.has(e.id), onTap: d.comparison ? undefined : () => this.toggle(e.id),
        }))));
    }), ...(note ? [h('p', { class: 'learn-legend' }, note)] : [])];
  }
}
