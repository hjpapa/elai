import { expect, it } from 'vitest';
import { readers } from '../src/data/chapters/ch7More';
import { caseData, evaluateCases, goodChoice } from '../src/missions/prompt/evaluate';

it('같은 칩을 복사하면 다른 독자에게 맞지 않고, 각각 맞추면 글투와 모양이 달라져요', () => {
  const d = readers.data!, [a, b] = d.cases!.list;
  const board = goodChoice(caseData(d, a)), meeting = goodChoice(caseData(d, b));
  expect(readers.id).toBe('ch7-p2-x1');
  expect(evaluateCases(d, { board, meeting: board }).results.meeting.success).toBe(false);
  const both = evaluateCases(d, { board, meeting });
  expect(both.stars).toBe(3);
  expect(both.results.board.lines).not.toEqual(both.results.meeting.lines);
  expect(both.results.meeting.render).toBe('table');
});
