import { expect, it } from 'vitest';
import { riddles } from '../src/data/chapters/ch7More';
import { evaluatePrompt, goodChoice, promptProblems } from '../src/missions/prompt/evaluate';

it('네 예시의 사실·형식·구성이 젠의 답에 반영돼요', () => {
  const d = riddles.data!, order = goodChoice(d), cards = d.examples!.cards;
  expect(evaluatePrompt(d, order).issues).toContainEqual({ slot: 'example', kind: 'missing', text: d.examples!.missing });
  expect(cards.map(c => c.id)).toEqual(['gills', 'balanced', 'noAnswer', 'sea']);
  for (const card of cards) {
    const o = evaluatePrompt(d, { ...order, example: card.id });
    expect(o.lines).toEqual(card.lines);
    expect(o.success).toBe(card.id === 'balanced');
    expect(o.score).toBe(8);
    if (!o.success) expect(o.issues.map(i => i.text)).toContain(card.feedback);
  }
  expect(cards[0].feedback).toContain('폐로');
  expect(cards[2].lines.some(line => line.startsWith('정답'))).toBe(false);
  expect(cards[3].lines.filter(line => line.startsWith('바다 문제'))).toHaveLength(3);
  expect(promptProblems(d)).toEqual([]);
  expect(promptProblems({ ...d, examples: { ...d.examples!, cards: [cards[1]] } }).length).toBeGreaterThan(0);
});
