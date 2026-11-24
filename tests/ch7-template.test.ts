import { expect, it } from 'vitest';
import { moreMissions, template } from '../src/data/chapters/ch7More';
import { caseData, evaluateCases, goodChoice, promptProblems } from '../src/missions/prompt/evaluate';

it('한 반을 콕 집으면 그 반만, 빈칸 틀을 쓰면 세 반의 서로 다른 알림이 나와요', () => {
  const d = template.data!, cases = d.cases!.list, shared = goodChoice(d);
  expect(template.reward).toEqual({ coins: 10 });
  expect(promptProblems(d)).toEqual([]);
  for (const c of cases) {
    const one = evaluateCases(d, { ...shared, task: c.id });
    expect(one.success).toBe(false);
    expect(Object.keys(one.results).filter(id => one.results[id].success)).toEqual([c.id]);
  }
  const all = evaluateCases(d, shared);
  expect(all.stars).toBe(3);
  expect(new Set(Object.values(all.results).map(o => o.lines.join(' '))).size).toBe(3);
});

it('새 미션 네 개의 의뢰·대화·예시와 본문을 짧게 읽을 수 있어요', () => {
  expect(moreMissions.map(m => m.id).sort()).toEqual(['ch7-p2-x1', 'ch7-p2-x2', 'ch7-p2-x3', 'ch7-p3-x2']);
  for (const m of moreMissions) {
    const d = m.data!;
    const texts: (string | undefined)[] = [d.request, d.explain, d.clarify?.intro, d.examples?.missing];
    for (const c of d.examples?.cards ?? []) texts.push(c.text, c.feedback, ...c.lines);
    for (const q of d.clarify?.questions ?? []) texts.push(q.text, q.answer, q.feedback);
    for (const variant of [d, ...(d.cases?.list ?? []).map(c => caseData(d, c))]) {
      texts.push(variant.request, variant.fallback.opening, ...variant.fallback.body);
      for (const s of variant.slots) for (const o of s.options) {
        texts.push(o.text, o.feedback, o.opening, ...o.body ?? [], ...o.hardBody ?? []);
        for (const rows of Object.values(o.styles ?? {})) for (const row of rows) texts.push(...row.split('\t'));
      }
    }
    for (const text of texts) if (text) {
      const lines = text.split('\n');
      expect(lines.length, text).toBeLessThanOrEqual(2);
      expect(lines.every(l => l.length <= 24), text).toBe(true);
    }
  }
});
