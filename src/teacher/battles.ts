import { CHAPTERS } from '../data/chapters';
import { MOBS } from '../data/rpg/mobs';
import type { MobDef } from '../data/schema';
import { cleanBattles } from '../game/rpg/battleTally';
import { h } from '../ui/dom';

/** 이만큼 이기지 못하면 "여러 번"이에요. */
const MANY_FAILS = 2;

/** 표의 이름 칸에 들어가는 학생 */
export interface BattleName {
  id: string;
  nickname: string;
  /** 이기지 못한 횟수(졌거나 물러남) */
  fails: number;
  /** 지금 이 몹이 있는 장을 하고 있어요 */
  here: boolean;
  /** 마우스를 올리면 보이는 자세한 횟수 */
  detail: string;
}

export interface BattleRow {
  mob: MobDef;
  /** 여러 번 연달아 이기지 못한 학생(지금 그 장을 하는 학생 먼저) */
  stuck: BattleName[];
  /** 여러 번 이기지 못했지만 지금은 이긴 학생 */
  kept: BattleName[];
  tried: number;
  won: number;
  lost: number;
  fled: number;
}

type Student = { id: string; nickname: string };

const chapterIndex = (id: string) => CHAPTERS.find((ch) => ch.id === id)?.index ?? 0;
const mostFirst = (a: BattleName, b: BattleName) => Number(b.here) - Number(a.here) || b.fails - a.fails;

/** 이기지 못한 기록이 있는 몹만 모아요. 지금 막힌 학생이 많은 몹이 먼저예요. */
export function battleRows(students: readonly Student[], rawOf: (id: string) => unknown, chapterOf: (id: string) => string): BattleRow[] {
  const records = students.map((student) => ({ student, chapter: chapterOf(student.id), saved: cleanBattles(rawOf(student.id)) }));
  const rows = Object.values(MOBS).map((mob) => {
    const row: BattleRow = { mob, stuck: [], kept: [], tried: 0, won: 0, lost: 0, fled: 0 };
    for (const { student, chapter, saved } of records) {
      const tally = saved[mob.id];
      if (!tally) continue;
      row.tried++;
      if (tally.won) row.won++;
      row.lost += tally.lost;
      row.fled += tally.fled;
      const name = (fails: number): BattleName => ({
        ...student,
        fails,
        here: chapter === mob.chapter,
        detail: `이김 ${tally.won} · 짐 ${tally.lost} · 물러남 ${tally.fled} · 지금 ${chapterIndex(chapter)}장`,
      });
      if (tally.row >= MANY_FAILS) row.stuck.push(name(tally.row));
      else if (tally.won && tally.lost + tally.fled >= MANY_FAILS) row.kept.push(name(tally.lost + tally.fled));
    }
    row.stuck.sort(mostFirst);
    row.kept.sort((a, b) => b.fails - a.fails);
    return row;
  });
  const now = (row: BattleRow) => row.stuck.filter((name) => name.here).length;
  return rows
    .filter((row) => row.lost + row.fled > 0)
    .sort((a, b) => now(b) - now(a) || b.stuck.length - a.stuck.length || b.lost + b.fled - (a.lost + a.fled));
}

/** 학생 표 위에 붙는 한마디: 지금 하는 장의 전투에서 막힌 학생(없으면 null). 많이 진 학생부터 여섯 명까지 이름을 보여 줘요. */
export function stuckLine(rows: readonly BattleRow[], maxNames = 6): string | null {
  const names = new Map(rows.flatMap((row) => row.stuck.filter((name) => name.here)).sort((a, b) => b.fails - a.fails).map((name) => [name.id, name.nickname]));
  if (!names.size) return null;
  const more = names.size > maxNames ? ` 외 ${names.size - maxNames}명` : '';
  return `전투에서 막힌 학생 ${names.size}명(${[...names.values()].slice(0, maxNames).join(', ')}${more})`;
}

function namesCell(list: readonly BattleName[], classOf: (name: BattleName) => string): HTMLTableCellElement {
  if (!list.length) return h('td', {}, '·');
  return h('td', { class: 't-names' }, ...list.map((name) => h('span', { class: classOf(name), title: name.detail }, `${name.nickname} ${name.fails}번`)));
}

/** 몹별 표: 연달아 이기지 못한 학생과 여러 번 도전해 이긴 학생의 별명을 보여 줘요. */
export function battleTable(rows: readonly BattleRow[]): HTMLTableElement {
  const thead = h(
    'thead',
    {},
    h('tr', {}, h('th', {}, '몹'), h('th', {}, '연달아 이기지 못한 학생'), h('th', {}, '여러 번 도전해 이긴 학생'), h('th', { title: '한 번이라도 이긴 학생 / 겨뤄 본 학생' }, '이긴 학생'), h('th', { title: '학급의 모든 학생이 지거나 물러난 횟수' }, '못 이긴 횟수')),
  );
  const tbody = h('tbody');
  for (const row of rows) {
    tbody.append(
      h(
        'tr',
        {},
        h('td', {}, `${chapterIndex(row.mob.chapter)}장 ${row.mob.name}`),
        namesCell(row.stuck, (name) => (name.here ? 'now' : 'past')),
        namesCell(row.kept, () => ''),
        h('td', {}, `${row.won}/${row.tried}명`),
        h('td', { title: `짐 ${row.lost} · 물러남 ${row.fled}` }, `${row.lost + row.fled}번`),
      ),
    );
  }
  return h('table', { class: 't-table' }, thead, tbody);
}
