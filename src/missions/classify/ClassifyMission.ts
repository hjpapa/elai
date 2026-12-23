import { showMissionMessage } from '../core/feedback';
import { evaluateSearch, searchGrid } from './search';
import { classifyHint } from './hints';
import { basketCards, placeCard, trayCards } from './baskets';
import './baskets.css';
import type { Point, ClassifyData } from '../../data/schema';
import { NPCS } from '../../data/npcs';
import { clear, h, lines } from '../../ui/dom';
import { pxImg } from '../../ui/icons';
import type { MissionContext, MissionEngine } from '../core/types';
import { hasSortReasons, misplacedNote, evaluateBinary, evaluatePixels, evaluateGroups, evaluateTable, evaluateTree } from './evaluate';

export class ClassifyMission implements MissionEngine {
  private ctx!: MissionContext;
  private data!: ClassifyData;
  private questions: string[] = [];
  private groups: Record<string, string> = {};
  private counts: Record<string, number> = {};
  private wave = 0;
  private path: Point[] = [];
  private attempts = 0;
  private hints = 0;
  private message = '';
  /** 나누기에서 마지막으로 확인한 결과의 장수 안내 */
  private note: string | null = null;
  /** 나누기·묶기에서 지금 고른 카드 */
  private picked: string | null = null;
  /** 카드를 고르지 않고 바구니를 눌렀어요(다음 동작까지 안내를 바꿔요) */
  private nudge = false;
  mount(ctx: MissionContext): void {
    if (ctx.mission.kind !== 'classify' || !ctx.mission.data) return;
    this.ctx = ctx; this.data = ctx.mission.data; this.counts = { ...this.data.initialCounts }; this.render();
  }
  private render(): void {
    const d = this.data, root = this.ctx.root;
    const focusedLabel = document.activeElement?.getAttribute('aria-label');
    // 카드를 하나 옮길 때마다 다시 그려요. 읽던 자리가 맨 위로 튀지 않게 해요.
    const scrolled = root.scrollTop;
    clear(root);
    root.append(h('div', { class: 'mission-intro' }, ...lines(d.intro)));
    if (d.mode === 'search') {
      const grid = d.cards[0]?.features ?? [], result = searchGrid(grid);
      if (!result) { root.append(h('p', {}, '길 자료를 다시 확인해요.')); return; }
      if (!this.path.length) this.path = [{ ...result.start }];
      root.append(h('p', {}, '물결을 한 칸씩 퍼뜨린 뒤,\n출발부터 가장 짧은 길을 눌러요.'),
        h('div', { class: 'row' }, h('button', { class: 'btn', 'aria-label': '물결 한 칸 퍼뜨리기', onclick: () => { this.wave = Math.min(this.wave + 1, Math.max(...result.distances.flat())); this.message = ''; this.render(); } }, '물결 한 칸 퍼뜨리기'),
        h('button', { class: 'btn', 'aria-label': '길 다시 고르기', onclick: () => { this.path = [{ ...result.start }]; this.message = ''; this.render(); } }, '길 다시 고르기')),
        h('p', {}, '지금 물결: ' + this.wave + '칸 · 고른 길: ' + (this.path.length - 1) + '칸'));
      const board = h('div', { role: 'group', 'aria-label': '물결 탐색 지도', style: 'display:grid;grid-template-columns:repeat(' + grid[0].length + ',minmax(0,32px));gap:2px;max-width:100%' });
      grid.forEach((row, y) => [...row].forEach((cell, x) => {
        const distance = result.distances[y][x], visible = distance >= 0 && distance <= this.wave;
        const chosen = this.path.some(p => p.x === x && p.y === y);
        board.append(h('button', { class: 'wave-cell', disabled: cell === '#' || !visible,
          style: 'padding:0;min-width:0;width:100%;height:auto;aspect-ratio:1;background:' + (chosen ? '#388e9e' : cell === '#' ? '#0e1420' : '#273d52'),
          'aria-label': (y + 1) + '행 ' + (x + 1) + '열 ' + (cell === '#' ? '벽' : cell === 'S' ? '출발' : cell === 'G' ? '목표' : visible ? distance + '칸' : '아직 안 본 길'),
          onclick: () => {
            const last = this.path.at(-1)!;
            if (Math.abs(last.x - x) + Math.abs(last.y - y) === 1) { this.path.push({ x, y }); this.message = ''; }
            else this.message = '마지막 칸 옆의 길을 골라요.\n다시 고르기로 처음부터 시작해요.';
            this.render();
          }
        }, cell === '#' ? '■' : !visible ? '·' : cell === 'S' ? '출발' : cell === 'G' ? '목표' : String(distance)));
      })); root.append(board);
    } else if (d.mode === 'pixels') {
      root.append(h('p', {}, '숫자 1은 켜고, 0은 꺼요.'));
      for (const card of d.cards) {
        const target = card.features.join(''), current = this.groups[card.id] ?? '0'.repeat(target.length);
        root.append(h('h3', {}, card.label), h('pre', { style: 'font-size:18px;letter-spacing:8px' }, card.features.join('\n')));
        const grid = h('div', { role: 'group', 'aria-label': card.label + ' 픽셀', style: 'display:grid;grid-template-columns:repeat(' + card.features[0].length + ',32px);gap:2px;max-width:100%' });
        for (let i = 0; i < target.length; i++) grid.append(h('button', {
          class: 'btn small', style: 'padding:0;width:32px;height:32px;background:' + (current[i] === '1' ? '#388e9e' : '#172131'),
          'aria-label': card.label + ' ' + (Math.floor(i / card.features[0].length) + 1) + '행 ' + (i % card.features[0].length + 1) + '열', 'aria-pressed': current[i] === '1' ? 'true' : 'false',
          onclick: () => { this.groups[card.id] = current.slice(0, i) + (current[i] === '1' ? '0' : '1') + current.slice(i + 1); this.message = ''; this.render(); }
        }, current[i]));
        root.append(grid, h('p', {}, '켜진 칸: ' + [...current].filter(v => v === '1').length + '개'));
      }
    } else if (d.mode === 'table' || d.mode === 'balance') {
      root.append(h('p', {}, (d.mode === 'balance' ? '섬의 실제 기록: ' : '기록: ') + d.cards.map(c => c.label).join(' · ')));
      if (d.mode === 'balance') root.append(h('p', {}, '모은 자료를 실제 구성에 맞춰 고쳐요.'));
      root.append(h('h3', {}, '종류별 개수와 막대그래프'));
      for (const group of d.groups) {
        const count = this.counts[group.id] ?? 0;
        const adjust = (delta: number) => { this.counts[group.id] = Math.max(0, Math.min(d.cards.length, count + delta)); this.message = ''; this.render(); };
        root.append(h('div', { class: 'card', style: 'cursor:default' },
          h('div', { class: 'row' }, h('b', {}, group.label),
            h('button', { class: 'btn small', 'aria-label': group.label + ' 줄이기', onclick: () => adjust(-1) }, '−'),
            h('span', {}, count + '개'), h('button', { class: 'btn small', 'aria-label': group.label + ' 늘리기', onclick: () => adjust(1) }, '+')),
          h('div', { role: 'img', 'aria-label': group.label + ' ' + count + '개 막대', style: 'height:22px;background:#388e9e;max-width:100%;width:' + (count / Math.max(1, d.cards.length) * 100) + '%' })));
      }
    } else if (d.mode === 'binary') {
      root.append(h('p', {}, '불이 켜지면 1, 꺼지면 0이에요.'));
      for (const card of d.cards) {
        const value = Number(this.groups[card.id] ?? 0);
        const row = h('div', { class: 'card', style: 'cursor:default' }, h('b', {}, card.label));
        const bits = h('div', { class: 'row', style: 'gap:6px;flex-wrap:wrap' });
        for (const weight of [8, 4, 2, 1]) bits.append(h('button', {
          class: 'btn small ' + (value & weight ? 'primary' : ''),
          'aria-label': card.label + ' ' + weight + '의 자리', 'aria-pressed': value & weight ? 'true' : 'false',
          onclick: () => { this.groups[card.id] = String(value ^ weight); this.message = ''; this.render(); }
        }, weight + ': ' + (value & weight ? '1' : '0')));
        row.append(bits, h('p', {}, '현재 값: ' + value + ' (' + value.toString(2).padStart(4, '0') + ')')); root.append(row);
      }
    } else if (d.mode === 'tree') {
      root.append(h('p', {}, '질문을 골라 규칙 나무를 만들어요.'));
      const questions = h('div', { class: 'choices' });
      for (const q of d.questions ?? []) questions.append(h('button', { class: 'choice', 'data-question': q.id, 'aria-pressed': this.questions.includes(q.id) ? 'true' : 'false', onclick: () => {
        this.message = '';
        if (this.questions.includes(q.id)) this.questions = this.questions.filter(id => id !== q.id);
        else if (this.questions.length < (d.maxQuestions ?? 20)) this.questions.push(q.id);
        else this.message = `질문은 ${d.maxQuestions}개까지 골라요.\n고른 질문을 다시 누르면 빠져요.`;
        this.render();
        [...root.querySelectorAll<HTMLButtonElement>('[data-question]')].find(b => b.dataset.question === q.id)?.focus();
      } }, (this.questions.includes(q.id) ? '☑ ' : '☐ ') + q.label));
      root.append(questions);
      const tree = evaluateTree(d, this.questions);
      const trail = this.questions.map(id => d.questions?.find(q => q.id === id)?.label).join(' → ');
      root.append(h('p', { class: 'muted' }, trail || '질문을 아직 고르지 않았어요.'));
      const leaves = tree.leaves.length ? tree.leaves : [{ path: ['시작'], cards: d.cards }];
      for (const leaf of leaves) root.append(h('div', { class: 'card', style: 'cursor:default;overflow-wrap:anywhere' },
        h('b', {}, leaf.path.join(' → ')), h('div', {}, leaf.cards.map(c => c.label).join(' · '))));
    } else this.renderBaskets(root);
    if (this.note) root.append(h('p', { class: 'muted', role: 'status' }, this.note));
    showMissionMessage(root, this.message);
    root.append(h('div', { class: 'row end' },
      h('button', { class: 'btn', onclick: () => { this.hints++; this.message = this.nextStep(); this.render(); } }, '힌트'),
      h('button', { class: 'btn primary', 'aria-label': d.mode === 'search' ? '고른 길 확인' : d.mode === 'balance' ? '고친 자료 확인' : '나눈 결과 확인', onclick: () => this.verify() }, d.mode === 'search' ? '고른 길 확인' : d.mode === 'balance' ? '고친 자료 확인' : '나눈 결과 확인')));
    root.scrollTop = scrolled;
    if (focusedLabel) [...root.querySelectorAll<HTMLElement>('[aria-label]')].find(el => el.getAttribute('aria-label') === focusedLabel)?.focus({ preventScroll: true });
  }
  /** 나누기·묶기: 카드를 누른 뒤 바구니를 눌러 담아요. 확인하기 전에는 맞고 틀림을 보여 주지 않아요. */
  private renderBaskets(root: HTMLElement): void {
    const d = this.data, picked = d.cards.find(c => c.id === this.picked);
    const goal = this.goalBoard();
    if (goal) root.append(goal);
    const how = picked ? `고른 카드: ${picked.label}\n담을 바구니를 눌러요.`
      : this.nudge ? '먼저 담을 카드를 눌러요.\n그다음 바구니를 눌러요.'
      : d.mode === 'cluster' ? '비슷한 카드끼리 같은 바구니에 담아요.\n카드를 누르고 바구니를 눌러요.'
      : '카드를 누르고, 담을 바구니를 눌러요.';
    root.append(h('p', { class: 'sort-how' + (picked ? ' picked' : this.nudge ? ' nudge' : ''), role: 'status' }, ...lines(how)));
    const tray = trayCards(d, this.groups), takeOut = !!picked && !!this.groups[picked.id];
    root.append(h('section', { class: 'sort-tray' + (takeOut ? ' ready' : ''), 'aria-label': '아직 담지 않은 카드' },
      h('div', { class: 'sort-tray-head' },
        h('b', {}, tray.length ? `아직 담지 않은 카드 ${tray.length}장` : '카드를 모두 담았어요.'),
        takeOut ? h('button', { class: 'btn small', 'aria-label': '바구니에서 빼기', onclick: () => this.place(null) }, '바구니에서 빼기') : null),
      tray.length ? h('div', { class: 'sort-cards' }, ...tray.map(c => this.cardTile(c))) : null));
    const baskets = h('div', { class: 'sort-baskets' });
    for (const g of d.groups) {
      const inside = basketCards(d, this.groups, g.id);
      baskets.append(h('section', { class: 'sort-basket' + (picked && this.groups[picked.id] !== g.id ? ' ready' : '') },
        h('button', { class: 'sort-head sort-drop', 'aria-label': `‘${g.label}’ 바구니에 담기`, onclick: () => this.place(g.id) },
          ...this.basketHead(g, inside.length)),
        inside.length ? h('div', { class: 'sort-cards' }, ...inside.map(c => this.cardTile(c)))
          : h('p', { class: 'sort-empty' }, '비어 있어요')));
    }
    root.append(baskets);
  }
  /** 무엇을 알려고 나누는지 미션 NPC와 함께 보여 줘요. */
  private goalBoard(): HTMLElement | null {
    if (!this.data.goal) return null;
    const npc = this.ctx.mission.npc ? NPCS[this.ctx.mission.npc] : undefined;
    const face = npc ? this.ctx.icon(npc.sprite) : '';
    return h('div', { class: 'sort-goal' }, face ? pxImg(face, 48, npc?.name ?? '') : null,
      h('div', {}, h('small', {}, '알고 싶은 것'), h('b', {}, this.data.goal)));
  }
  private basketHead(group: ClassifyData['groups'][number], count: number): HTMLElement[] {
    return [pxImg(this.ctx.icon('prop-sort-basket', count ? 1 : 0), 44),
      h('span', { class: 'sort-name' }, h('b', {}, group.label), group.note ? h('small', {}, group.note) : null),
      h('span', { class: 'sort-count' }, count + '장')];
  }
  private cardTile(card: ClassifyData['cards'][number]): HTMLButtonElement {
    const on = this.picked === card.id;
    return h('button', { class: 'sort-card', 'aria-label': card.label, 'aria-pressed': on ? 'true' : 'false', onclick: () => {
      this.picked = on ? null : card.id; this.nudge = false; this.render();
    } }, card.label);
  }
  /** 고른 카드를 바구니에 담아요. group이 null이면 바구니에서 빼요. */
  private place(group: string | null): void {
    if (!this.picked) { this.nudge = true; this.render(); return; }
    this.groups = placeCard(this.groups, this.picked, group);
    this.picked = null; this.nudge = false; this.message = ''; this.note = null;
    this.render();
  }
  private nextStep(): string {
    return classifyHint(this.data, this.groups, this.counts, this.path, this.wave, this.attempts, this.questions);
  }
  private verify(): void {
    this.attempts++;
    const success = this.data.mode === 'search' ? evaluateSearch(this.data.cards[0]?.features ?? [], this.path) : this.data.mode === 'pixels' ? evaluatePixels(this.data, this.groups) : this.data.mode === 'tree' ? evaluateTree(this.data, this.questions).success
      : (this.data.mode === 'table' || this.data.mode === 'balance') ? evaluateTable(this.data, this.counts)
      : this.data.mode === 'binary' ? evaluateBinary(this.data, this.groups) : evaluateGroups(this.data, this.groups);
    if (success) {
      this.ctx.sfx('success');
      const finish = () => this.ctx.finish({
        success: true, stars: this.attempts === 1 ? 3 : this.attempts <= 3 ? 2 : 1,
        attempts: this.attempts, hints: this.hints,
      });
      if (!hasSortReasons(this.data)) { finish(); return; }

      const root = this.ctx.root;
      clear(root);
      showMissionMessage(root, '');
      const title = h('h3', { tabindex: '-1' }, '이렇게 나눈 까닭이에요');
      root.append(title);
      const goal = this.goalBoard();
      if (goal) root.append(goal);
      const baskets = h('div', { class: 'sort-baskets' });
      for (const group of this.data.groups) {
        const cards = this.data.cards.filter(card => card.group === group.id);
        baskets.append(h('section', { class: 'sort-basket' }, h('div', { class: 'sort-head' }, ...this.basketHead(group, cards.length)),
          h('ul', { class: 'sort-reasons' }, ...cards.map(card =>
            h('li', {}, h('b', {}, card.label), card.reason ? h('div', {}, ...lines(card.reason)) : null)))));
      }
      root.append(baskets, h('button', { class: 'btn primary', onclick: finish }, '완료하기'));
      root.scrollTop = 0;
      title.focus();
      return;
    }
    this.ctx.sfx('fail');
    // 나누기는 어느 카드가 틀렸는지 밝히지 않고 장수만 알려 줘요.
    this.note = misplacedNote(this.data, this.groups);
    if (this.attempts >= 2) this.hints++;
    this.message = this.attempts === 1 && ['sort', 'cluster'].includes(this.data.mode) && this.data.cards.every(c => this.groups[c.id])
      ? '서로 다른 종류가 섞여 있어요.\n나누는 규칙을 다시 살펴봐요.'
      : this.nextStep();
    this.render();
  }
}
