import type { Mission, ProcessRecord, Tally } from '../data/schema';
import { h } from '../ui/dom';

/** 진도 표(elai_progress)의 한 칸 */
export interface ProgressCell {
  stars: number;
  attempts: number;
  hints_used: number;
  completed_at: string | null;
}

const ratio = (t: Tally) => `${t.right}/${t.total}`;

/** 표 칸에 넣는 짧은 과정 줄 */
export function processLine(rec: ProcessRecord): string {
  const again = rec.replay ? ' (다시)' : '';
  switch (rec.kind) {
    case 'criteria':
      return `예상 ${ratio(rec.predicted)}·판단 ${ratio(rec.checked)}${again}`;
    case 'diagnose':
      return `원인 ${rec.causeTries}번 만에${again}`;
    case 'factCheck':
      return `첫 확인 ${ratio(rec.first)}${again}`;
  }
}

/** 자세한 과정(칸에 마우스를 올릴 때, CSV) */
export function processDetail(rec: ProcessRecord): string {
  const parts: string[] = [];
  if (rec.kind === 'criteria') {
    parts.push(`조건 고르기 ${rec.pickTries}번 만에`, `부탁 ${rec.asks}번`, `예상이 판정과 같은 조건 ${ratio(rec.predicted)}`, `내 판단이 판정과 같은 조건 ${ratio(rec.checked)}`);
  } else if (rec.kind === 'diagnose') {
    parts.push(`문제 칸을 ${rec.causeTries}번 만에 찾음`, `고쳐 묻기 ${rec.fixes}번(막연한 말 ${rec.vague}번)`);
  } else {
    parts.push(`확인 ${rec.checks}번`, `처음 낸 판단·근거가 맞은 문장 ${ratio(rec.first)}`);
    if (rec.unsupported.total) parts.push(`그중 자료에 없는 말 ${ratio(rec.unsupported)}`);
  }
  if (rec.replay) parts.push('기록을 모으기 전에 끝내고 다시 한 판');
  return parts.join(' · ');
}

/** CSV의 과정 칸(머리글의 미션 순서, 기록이 없으면 빈칸) */
export function processCsvCells(missions: readonly Mission[], records: Readonly<Record<string, ProcessRecord>>): string[] {
  return missions.map((m) => {
    const rec = records[m.id];
    return rec ? processDetail(rec) : '';
  });
}

/** 과정 기록이 생기는 미션인지(엔진이 기록을 남기는 화면과 같은 조건) */
export function recordsProcess(mission: Mission): boolean {
  if (mission.kind === 'factCheck') return !!mission.data;
  if (mission.kind !== 'prompt' || !mission.data || mission.data.cases) return false;
  return !!mission.data.diagnose || !!mission.data.criteria?.cards.length;
}

/** 진도 표의 미션 칸: 별(또는 도전 중), 시도·힌트, 과정 줄 */
export function progressCell(p: ProgressCell | undefined, rec: ProcessRecord | undefined): HTMLTableCellElement {
  if (!p) return h('td', {}, '·');
  const stars = '★'.repeat(p.stars) + '☆'.repeat(3 - p.stars);
  const title = [`시도 ${p.attempts}번 · 힌트 ${p.hints_used}번`, rec ? `과정: ${processDetail(rec)}` : ''].filter(Boolean).join('\n');
  return h(
    'td',
    { title },
    p.completed_at ? h('span', { class: 'stars' }, stars) : h('span', { class: 'trying' }, '도전 중'),
    h('small', {}, `시도 ${p.attempts}·힌트 ${p.hints_used}`),
    rec ? h('small', { class: 't-process' }, processLine(rec)) : null,
  );
}
