import { describe, expect, it } from 'vitest';
import { allMissions, getMission } from '../src/data/chapters';
import type { ClassifyData } from '../src/data/schema';
import { basketCards, placeCard, trayCards } from '../src/missions/classify/baskets';
import { evaluateGroups, misplacedNote } from '../src/missions/classify/evaluate';
import { classifyHint } from '../src/missions/classify/hints';

const sorts = allMissions().flatMap(({ mission: m }) =>
  m.kind === 'classify' && m.data && (m.data.mode === 'sort' || m.data.mode === 'cluster') ? [{ id: m.id, data: m.data }] : []);

function sortData(id: string): ClassifyData {
  const m = getMission(id)!.mission;
  if (m.kind !== 'classify' || !m.data) throw Error(id);
  return m.data;
}
const hint = (d: ClassifyData, groups: Record<string, string>, attempts = 0) => classifyHint(d, groups, {}, [], 0, attempts);
/** 학생이 보는 한 줄은 24자, 말풍선은 두 줄까지예요. */
function expectShort(text: string) {
  const rows = text.split('\n');
  expect(rows.length, text).toBeLessThanOrEqual(2);
  for (const row of rows) expect([...row].length, row).toBeLessThanOrEqual(24);
}

describe('카드를 바구니에 담는 나누기·묶기', () => {
  it('카드는 담기 전 자리나 바구니 한 곳에만 있고, 처음 순서를 지켜요', () => {
    const d = sortData('ch4-p1-m2');
    const ids = d.cards.map(c => c.id);
    let groups: Record<string, string> = {};
    expect(trayCards(d, groups).map(c => c.id)).toEqual(ids);

    groups = placeCard(groups, 'wave', 'sound');
    groups = placeCard(groups, 'count', 'number');
    groups = placeCard(groups, 'temp', 'number');
    expect(basketCards(d, groups, 'number').map(c => c.id)).toEqual(['count', 'temp']);
    expect(basketCards(d, groups, 'sound').map(c => c.id)).toEqual(['wave']);
    const everywhere = [...trayCards(d, groups), ...d.groups.flatMap(g => basketCards(d, groups, g.id))].map(c => c.id);
    expect([...everywhere].sort()).toEqual([...ids].sort());
  });

  it('담은 카드는 다른 바구니로 옮기거나 다시 뺄 수 있고, 앞 기록은 그대로예요', () => {
    const d = sortData('ch4-p1-x1');
    const first = placeCard({}, 'letters', 'need');
    const moved = placeCard(first, 'letters', 'skip');
    expect(basketCards(d, moved, 'need')).toEqual([]);
    expect(basketCards(d, moved, 'skip').map(c => c.id)).toEqual(['letters']);
    const out = placeCard(moved, 'letters', null);
    expect(out).toEqual({});
    expect(trayCards(d, out)).toHaveLength(d.cards.length);
    expect(first).toEqual({ letters: 'need' });
  });

  it('담지 않은 카드가 있으면 몇 장인지와 담는 방법만 알려 줘요', () => {
    expect(sorts.length).toBeGreaterThanOrEqual(10);
    for (const { id, data } of sorts) {
      for (const attempts of [0, 3]) {
        const text = hint(data, {}, attempts);
        expect(text, id).toBe(`아직 담지 않은 카드가 ${data.cards.length}장이에요.\n카드를 누르고 바구니를 눌러요.`);
        expectShort(text);
      }
    }
  });

  it('틀린 결과는 장수만 알려 주고 어느 카드인지 말하지 않아요', () => {
    for (const { id, data } of sorts.filter(s => s.data.mode === 'sort')) {
      const answers = Object.fromEntries(data.cards.map(c => [c.id, c.group]));
      expect(evaluateGroups(data, answers), id).toBe(true);
      const wrong = Object.fromEntries(data.cards.map(c => [c.id, data.groups.find(g => g.id !== c.group)!.id]));
      expect(evaluateGroups(data, wrong), id).toBe(false);
      const note = misplacedNote(data, wrong)!;
      expect(note, id).toBe(`바구니가 맞지 않는 카드가 ${data.cards.length}장 있어요.`);
      expectShort(note);
      // 힌트는 '아날로그는 연속된 값'처럼 묶음의 뜻은 설명해도, 카드를 짚지는 않아요.
      for (const text of [note, hint(data, wrong, 1), hint(data, wrong, 5)]) {
        for (const card of data.cards) expect(text, id).not.toContain(card.label);
      }
      for (const group of data.groups) expect(note, id).not.toContain(group.label);
    }
  });

  it('묶기에서 한 바구니에 몰아 담으면 나눠 담으라고 알려 줘요', () => {
    const { data } = sorts.find(s => s.data.mode === 'cluster')!;
    const text = hint(data, Object.fromEntries(data.cards.map(c => [c.id, data.groups[0].id])));
    expect(text).toContain('한 바구니');
    expectShort(text);
  });
});

describe('필요한 데이터 고르기의 쉬운 설명', () => {
  const d = sortData('ch4-p1-x1');

  it('무엇을 알고 싶은지 물음 하나로 먼저 보여 주고, 두 바구니에 뜻을 적어요', () => {
    expect(d.goal).toMatch(/\?$/);
    expect(d.goal).not.toContain('\n');
    for (const group of d.groups) {
      expect(group.note?.trim(), group.id).toBeTruthy();
      expect(group.note).not.toContain('\n');
      expectShort(group.note!);
    }
  });

  it('설명과 바구니 뜻은 어느 카드가 정답인지 짚지 않아요', () => {
    const words = d.cards.flatMap(c => c.label.split(/\s+/)).filter(w => [...w].length >= 2 && w !== '내일');
    for (const text of [d.intro, d.goal!, ...d.groups.map(g => g.note!), d.hint]) {
      for (const word of words) expect(text, text).not.toContain(word);
    }
  });

  it('물음판과 바구니 뜻은 바구니를 쓰는 미션에만 있어요', () => {
    for (const { mission: m } of allMissions()) {
      if (m.kind !== 'classify' || !m.data) continue;
      if (m.data.goal || m.data.groups.some(g => g.note)) expect(['sort', 'cluster'], m.id).toContain(m.data.mode);
    }
  });
});
