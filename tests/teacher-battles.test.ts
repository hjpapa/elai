import { describe, expect, it } from 'vitest';
import type { BattleTally } from '../src/data/schema';
import { battleRows, stuckLine } from '../src/teacher/battles';

const tally = (won: number, lost: number, fled: number, row: number): BattleTally => ({ won, lost, fled, row });
/** 별명 → [지금 하는 장, 저장의 전투 횟수] */
type Class = Record<string, [string, unknown]>;
const rowsOf = (cls: Class) => battleRows(Object.keys(cls).map((nickname) => ({ id: `id-${nickname}`, nickname })), (id) => cls[id.slice(3)][1], (id) => cls[id.slice(3)][0]);
const short = (names: { nickname: string; fails: number }[]) => names.map((n) => `${n.nickname} ${n.fails}`);

describe('교사 페이지 전투에서 막힌 곳', () => {
  it('몹마다 연달아 이기지 못한 학생과 여러 번 도전해 이긴 학생을 나눠요', () => {
    const [row, ...rest] = rowsOf({
      가온: ['ch4', { fogJelly: tally(0, 2, 1, 3) }],
      나래: ['ch4', { fogJelly: tally(1, 4, 0, 0) }],
      다온: ['ch4', { fogJelly: tally(0, 1, 0, 1) }],
      라온: ['ch4', { fogJelly: tally(2, 0, 0, 0) }],
      마루: ['ch4', {}],
    });
    expect(rest).toEqual([]);
    expect(row.mob.id).toBe('fogJelly');
    expect(short(row.stuck)).toEqual(['가온 3']);
    expect(short(row.kept)).toEqual(['나래 4']);
    expect(row).toMatchObject({ tried: 4, won: 2, lost: 7, fled: 1 });
    expect(row.stuck[0].detail).toBe('이김 0 · 짐 2 · 물러남 1 · 지금 4장');
  });

  it('한 번 이긴 몹이라도 그 뒤로 연달아 이기지 못하면 막힌 학생이에요', () => {
    const [row] = rowsOf({ 가온: ['ch4', { fogJelly: tally(1, 5, 0, 2) }] });
    expect(short(row.stuck)).toEqual(['가온 2']);
    expect(row.kept).toEqual([]);
  });

  it('지금 그 장을 하는 학생을 먼저, 그다음 많이 진 학생부터 보여 줘요', () => {
    const [row] = rowsOf({
      가온: ['ch5', { fogJelly: tally(0, 9, 0, 9) }],
      나래: ['ch4', { fogJelly: tally(0, 2, 0, 2) }],
      다온: ['ch4', { fogJelly: tally(0, 4, 0, 4) }],
    });
    expect(row.stuck.map((n) => [n.nickname, n.here])).toEqual([['다온', true], ['나래', true], ['가온', false]]);
  });

  it('지금 막힌 학생이 많은 몹이 먼저이고, 모두 한 번에 이긴 몹은 넣지 않아요', () => {
    const rows = rowsOf({
      가온: ['ch4', { echoBat: tally(0, 9, 0, 9), fogJelly: tally(0, 2, 0, 2), ledgerOcto: tally(0, 1, 0, 1) }],
      나래: ['ch4', { vineSlime: tally(1, 0, 0, 0), fogJelly: tally(1, 1, 0, 0) }],
    });
    expect(rows.map((r) => r.mob.id)).toEqual(['fogJelly', 'echoBat', 'ledgerOcto']);
  });

  it('학생 저장의 이상한 값은 세지 않아요', () => {
    expect(rowsOf({
      가온: ['ch4', { fogJelly: tally(0, -3, 0, 3), 없는몹: tally(0, 5, 0, 5) }],
      나래: ['ch4', '많이 졌어요'],
      다온: ['ch4', undefined],
    })).toEqual([]);
  });

  it('위쪽 한 줄에는 지금 하는 장에서 막힌 학생만 한 번씩, 많이 진 학생부터 여섯 명까지 적어요', () => {
    expect(stuckLine(rowsOf({ 가온: ['ch5', { fogJelly: tally(0, 4, 0, 4) }], 나래: ['ch4', { fogJelly: tally(0, 1, 0, 1) }] }))).toBeNull();
    expect(stuckLine(rowsOf({
      가온: ['ch4', { fogJelly: tally(0, 2, 0, 2), ledgerOcto: tally(0, 3, 0, 3) }],
      나래: ['ch3', { mirageLizard: tally(0, 5, 0, 5) }],
    }))).toBe('전투에서 막힌 학생 2명(나래, 가온)');
    const many = Object.fromEntries(['가', '나', '다', '라', '마', '바', '사', '아'].map((name) => [name, ['ch4', { fogJelly: tally(0, 2, 0, 2) }]])) as Class;
    expect(stuckLine(rowsOf(many))).toBe('전투에서 막힌 학생 8명(가, 나, 다, 라, 마, 바 외 2명)');
  });
});
