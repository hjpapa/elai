import '../ui/styles.css';
import './teacher.css';
import { allMissions } from '../data/chapters';
import { CHAPTERS } from '../data/chapters';
import { MAPS } from '../data/maps';
import { classPath, currentChapter, startsDirectly } from '../game/rpg/unlock';
import { cleanProcess } from '../missions/core/process';
import { friendlyError, getSupabase } from '../services/supabase';
import { append, clear, h } from '../ui/dom';
import type { ProcessRecord } from '../data/schema';
import { RECENT_MINUTES, activityLine, agoText, classActivity, savedRecently } from './activity';
import { battleRows, battleTable, stuckLine } from './battles';
import { lessonCard } from './lessons';
import { MINIGAME_CSV_HEADER, minigameCsvCells, minigameTable } from './minigames';
import { processCsvCells, progressCell, recordsProcess, type ProgressCell } from './process';

interface ClassRow {
  id: string;
  name: string;
  code: string;
  unlocked_chapters: string[];
}

interface Student {
  id: string;
  nickname: string;
}

interface SaveRow {
  student_id: string;
  updated_at: string;
  level: number;
  location?: { map?: string } | null;
  minigames?: unknown;
  process?: unknown;
  battles?: unknown;
}

/** 학급 화면의 학생·진도·저장. 새로 고칠 때마다 통째로 다시 읽어요. */
interface Roster {
  students: Student[];
  progress: Map<string, ProgressCell>;
  saveOf: Map<string, SaveRow>;
  /** 학생 기기에서 올라온 생각 과정 기록(모양이 맞는 것만) */
  processOf: Map<string, Record<string, ProcessRecord>>;
  /** 읽은 때(최근 저장 "분 전"의 기준) */
  loadedAt: number;
}

/** 학급 화면을 열어 두면 이 간격으로 학생 기록을 다시 읽어요(탭이 보일 때만). */
const REFRESH_MS = 30_000;
let refreshTimer: ReturnType<typeof setInterval> | undefined;
/** 탭으로 돌아왔을 때 부를 새로 고침(학급 화면에서만 있어요) */
let refreshOnShow: (() => void) | null = null;
/** 화면이 바뀔 때마다 올려요. 늦게 도착한 읽기 결과가 다른 화면에 그려지지 않게 해요. */
let view = 0;

/** 지금 화면을 떠나요: 자동 새로 고침을 멈추고 새 화면 번호를 돌려줘요. */
function leaveView(): number {
  if (refreshTimer !== undefined) clearInterval(refreshTimer);
  refreshTimer = undefined;
  refreshOnShow = null;
  return ++view;
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') refreshOnShow?.();
});

/** 학급의 학생·진도·저장을 읽어요. 하나라도 읽지 못하면 error가 있어요. */
async function loadRoster(classId: string): Promise<{ roster: Roster; error: unknown }> {
  const { data: studs, error: studentError } = await sb!.from('elai_students').select('id,nickname').eq('class_id', classId).order('nickname');
  const students = (studs ?? []) as Student[];
  const ids = students.map((x) => x.id);
  const [{ data: prog, error: progressError }, { data: saves, error: saveError }] = ids.length
    ? await Promise.all([
        sb!.from('elai_progress').select('student_id,mission_id,stars,attempts,hints_used,completed_at').in('student_id', ids),
        sb!.from('elai_saves').select('student_id,updated_at,level:data->level,location:data->location,minigames:data->minigames,process:data->process,battles:data->battles').in('student_id', ids),
      ])
    : [{ data: [], error: null }, { data: [], error: null }];
  const progress = new Map<string, ProgressCell>();
  for (const p of (prog ?? []) as (ProgressCell & { student_id: string; mission_id: string })[]) {
    progress.set(`${p.student_id}/${p.mission_id}`, p);
  }
  const saveOf = new Map(((saves ?? []) as SaveRow[]).map((x) => [x.student_id, x]));
  const processOf = new Map(students.map((st) => [st.id, cleanProcess(saveOf.get(st.id)?.process)]));
  return { roster: { students, progress, saveOf, processOf, loadedAt: Date.now() }, error: studentError ?? progressError ?? saveError };
}

/** 표 위에 적는 "오후 3:05 기준" */
const clockText = (t: number) => new Date(t).toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit' });

/** 최근 저장 칸: "3분 전"(최근이면 강조), 마우스를 올리면 저장한 시각 */
function savedCell(iso: string | undefined, now: number): HTMLTableCellElement {
  const ago = agoText(iso, now);
  if (!ago || !iso) return h('td', { class: 't-ago never', title: '아직 이 기기에서 저장한 기록이 없어요' }, '없음');
  const when = new Date(iso).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  return h('td', { class: `t-ago${savedRecently(iso, now) ? ' fresh' : ''}`, title: `마지막 저장 ${when}(학생 기기 시계)` }, ago);
}

const root = document.getElementById('teacher')!;
const sb = getSupabase('teacher');
const wrap = h('div', { class: 't-wrap' });
root.append(wrap);

/** 표에 보여 줄 미션(지금 플레이할 수 있는 것) */
const MISSIONS = allMissions().filter((e) => e.mission.data !== undefined);
/** 별 합계에 넣는 필수 미션(더 해 보기 미션은 표에만 보여요) */
const REQUIRED_MISSIONS = MISSIONS.filter((e) => !e.mission.optional);
/** 생각 과정 기록이 생기는 미션(CSV 열) */
const PROCESS_MISSIONS = MISSIONS.filter((e) => recordsProcess(e.mission));

/** 선생님 사용 안내(공개 저장소의 docs/teacher-guide.md, 새 탭으로 열어요) */
const GUIDE_URL = 'https://github.com/hjpapa/elai/blob/main/docs/teacher-guide.md';

function head(email?: string): HTMLElement {
  return h(
    'div',
    { class: 't-head' },
    h('h1', {}, '엘라이 섬 · 선생님'),
    h('a', { class: 'btn small', href: GUIDE_URL, target: '_blank', rel: 'noopener', title: '수업 준비, 학생 입장, 기록 보기, 자주 생기는 일' }, '사용 안내'),
    email ? h('span', { class: 'muted' }, email) : null,
    email ? h('button', { class: 'btn small', onclick: async () => (await sb!.auth.signOut(), void render()) }, '로그아웃') : null,
  );
}

async function render(): Promise<void> {
  leaveView();
  clear(wrap);
  if (!sb) {
    wrap.append(head(), h('div', { class: 't-card' }, h('h2', {}, '학급 저장이 설정되지 않았어요'), h('p', {}, 'VITE_SUPABASE_URL과 VITE_SUPABASE_ANON_KEY를 설정해 주세요. README를 참고하세요.')));
    return;
  }
  const { data } = await sb.auth.getSession();
  const user = data.session?.user;
  if (!user || user.is_anonymous) return renderLogin();
  wrap.append(head(user.email));
  await renderClasses();
}

function renderLogin(): void {
  const email = h('input', { type: 'email', placeholder: '이메일', autocomplete: 'email' }) as HTMLInputElement;
  const pw = h('input', { type: 'password', placeholder: '비밀번호(6자 이상)', autocomplete: 'current-password' }) as HTMLInputElement;
  const msg = h('div', { class: 't-msg' });
  const act = async (kind: 'in' | 'up') => {
    msg.textContent = '';
    const { error, data } =
      kind === 'in'
        ? await sb!.auth.signInWithPassword({ email: email.value, password: pw.value })
        : await sb!.auth.signUp({ email: email.value, password: pw.value, options: { emailRedirectTo: `${location.origin}/teacher.html` } });
    if (error) return void (msg.textContent = friendlyError(error));
    if (kind === 'up' && !data.session) {
      msg.className = 't-msg t-ok';
      msg.textContent = '가입 확인 메일을 보냈어요. 메일의 링크를 누른 뒤 로그인해 주세요.';
      return;
    }
    void render();
  };
  wrap.append(
    head(),
    h(
      'div',
      { class: 't-card' },
      h('h2', {}, '선생님 로그인'),
      h('div', { class: 'row' }, email, pw),
      h('div', { class: 'row', style: 'margin-top:10px' }, h('button', { class: 'btn primary', onclick: () => void act('in') }, '로그인'), h('button', { class: 'btn', onclick: () => void act('up') }, '처음이면 가입하기')),
      msg,
    ),
  );
}

async function renderClasses(): Promise<void> {
  const { data, error } = await sb!.from('elai_classes').select('id,name,code,unlocked_chapters').order('created_at');
  const card = h('div', { class: 't-card' }, h('h2', {}, '내 학급'));
  if (error) return void wrap.append(h('div', { class: 't-card' }, h('p', { class: 't-msg' }, friendlyError(error))));
  const grid = h('div', { class: 't-grid' });
  for (const c of (data ?? []) as ClassRow[]) {
    grid.append(h('button', { class: 't-class', onclick: () => void renderClass(c) }, h('b', {}, c.name), `학급 코드 ${c.code}`));
  }
  const name = h('input', { placeholder: '새 학급 이름(예: 5학년 2반)', maxlength: 40 }) as HTMLInputElement;
  const msg = h('div', { class: 't-msg' });
  const create = async () => {
    if (!name.value.trim()) return;
    const { error: e } = await sb!.rpc('elai_create_class', { p_name: name.value.trim() });
    if (e) return void (msg.textContent = friendlyError(e));
    void render();
  };
  append(card, [
    (data ?? []).length ? grid : h('p', { class: 'muted' }, '아직 학급이 없어요. 아래에서 만들어 보세요.'),
    h('div', { class: 'row', style: 'margin-top:12px' }, name, h('button', { class: 'btn primary', onclick: () => void create() }, '학급 만들기')),
    msg,
  ]);
  wrap.append(card, lessonCard());
}

async function renderClass(c: ClassRow): Promise<void> {
  const myView = leaveView();
  clear(wrap);
  const { data: s } = await sb!.auth.getSession();
  if (myView !== view) return;
  wrap.append(head(s.session?.user.email));
  const back = h('button', { class: 'btn small', onclick: () => void render() }, '← 학급 목록');
  const first = await loadRoster(c.id);
  if (myView !== view) return;
  let roster = first.roster;
  /** 학생이 저장한 위치의 장(게임 목표 안내와 같은 규칙으로 "지금" 장을 정해요) */
  const hereOf = (sid: string) => MAPS[roster.saveOf.get(sid)?.location?.map ?? '']?.chapter;

  // 학생 입장 안내 + 장 열기
  const unlocked = new Set(c.unlocked_chapters);
  const sorted = () => CHAPTERS.filter((ch) => unlocked.has(ch.id)).map((ch) => ch.id);
  const pathLine = h('p', { class: 'muted', style: 'margin:8px 0 0' });
  const saveMsg = h('div', { class: 't-msg' });
  const drawPath = () => {
    clear(pathLine);
    const list = sorted();
    const path = classPath(list);
    pathLine.append(h('b', {}, '학생이 가는 길: '), path.map((ch) => `${ch.index}장${startsDirectly(list, ch) ? '(바로 시작)' : ''}`).join(' → '));
    if (path.some((ch) => startsDirectly(list, ch))) {
      pathLine.append(h('br'), '바로 시작하는 장은 마을 연습(0장) 뒤 들어가고, 앞 장의 로비 부품·장비·레벨을 채워 줘요.');
    }
  };
  const chapterBoxes = CHAPTERS.filter((ch) => ch.index >= 2).map((ch) => {
    const box = h('input', { type: 'checkbox', checked: unlocked.has(ch.id) }) as HTMLInputElement;
    box.addEventListener('change', async () => {
      if (box.checked) unlocked.add(ch.id);
      else unlocked.delete(ch.id);
      saveMsg.textContent = '';
      drawPath();
      const { error } = await sb!.from('elai_classes').update({ unlocked_chapters: sorted() }).eq('id', c.id);
      if (error) {
        // 저장하지 못했으면 체크를 되돌려요.
        box.checked = !box.checked;
        if (box.checked) unlocked.add(ch.id);
        else unlocked.delete(ch.id);
        drawPath();
        saveMsg.textContent = friendlyError(error);
        return;
      }
      c.unlocked_chapters = sorted();
      drawStudents();
    });
    return h('label', { class: 'chip' }, box, ` ${ch.index}장 ${ch.title}${ch.status === 'planned' ? '(준비 중)' : ''}`);
  });
  drawPath();
  wrap.append(
    h(
      'div',
      { class: 't-card' },
      h('div', { class: 'row' }, back, h('h2', { style: 'margin:0;flex:1' }, c.name), h('button', { class: 'btn small', onclick: () => window.print() }, '입장 안내 인쇄')),
      h('p', {}, '학생 입장 코드'),
      h('div', { class: 't-code' }, c.code),
      h('p', { class: 'muted' }, `학생은 ${location.origin} 에서 "학급으로 시작"을 누르고 코드·별명·비밀 숫자 4자리를 써요.`),
      h('p', { style: 'margin-top:12px' }, '장 열기: 체크한 장까지만 들어갈 수 있어요(0·1장과 7장 체험은 늘 열려 있어요).'),
      h('div', { class: 'row' }, ...chapterBoxes),
      pathLine,
      saveMsg,
    ),
    h('div', { class: 't-print' }, h('h1', {}, `${c.name} · 엘라이 섬`), h('p', {}, location.origin), h('div', { class: 't-code' }, c.code), h('p', {}, '"학급으로 시작" → 코드, 별명, 비밀 숫자 4자리')),
  );

  // 진도 표(과정 기록: 별, 시도, 힌트): 한 번에 한 장만 보여 줘요. CSV는 모든 미션이에요.
  const doneBy = (sid: string) => (mid: string) => !!roster.progress.get(`${sid}/${mid}`)?.completed_at;
  /** 학생이 지금 하고 있는 장(게임의 목표 안내와 같은 규칙) */
  const nowOf = (sid: string) => currentChapter(sorted(), doneBy(sid), hereOf(sid));
  const resetButton = (st: { id: string; nickname: string }) =>
    h('button', {
      class: 'btn small',
      onclick: async () => {
        const pin = prompt(`${st.nickname}의 새 비밀 숫자 4자리`);
        if (!pin) return;
        const { error } = await sb!.rpc('elai_reset_pin', { p_student: st.id, p_pin: pin });
        alert(error ? friendlyError(error) : '비밀 숫자를 바꿨어요.');
      },
    }, '비밀 숫자');
  const totalOf = (sid: string) => REQUIRED_MISSIONS.reduce((n, m) => n + (roster.progress.get(`${sid}/${m.mission.id}`)?.stars ?? 0), 0);
  const tabs = h('div', { class: 'tabs', style: 'margin:10px 0 0' });
  const tableWrap = h('div', { class: 't-table-wrap', style: 'margin-top:10px' });
  let shown: string | null = null;
  let guideChapter = CHAPTERS[0].id;
  function drawTable(): void {
    const { students, saveOf, processOf, progress, loadedAt } = roster;
    if (!students.length) return;
    const nowBy = new Map(students.map((st) => [st.id, nowOf(st.id)]));
    const count = new Map<string, number>();
    for (const ch of nowBy.values()) count.set(ch.id, (count.get(ch.id) ?? 0) + 1);
    // 처음에는 가장 많은 학생이 하고 있는 장(같으면 앞 장)
    const busiest = CHAPTERS.reduce((best, ch) => ((count.get(ch.id) ?? 0) > (count.get(best.id) ?? 0) ? ch : best), CHAPTERS[0]);
    const selected = CHAPTERS.find((ch) => ch.id === shown) ?? busiest;
    guideChapter = selected.id;
    clear(tabs);
    for (const ch of CHAPTERS) {
      const n = count.get(ch.id) ?? 0;
      tabs.append(
        h(
          'button',
          { class: `tab ${ch.id === selected.id ? 'on' : ''}`, title: ch.title, 'aria-label': `${ch.index}장 ${ch.title}${n ? `, ${n}명` : ''}`, 'aria-pressed': String(ch.id === selected.id), onclick: () => ((shown = ch.id), drawTable()) },
          `${ch.index}장${n ? ` · ${n}명` : ''}`,
        ),
      );
    }
    const cols = MISSIONS.filter((m) => m.chapter.id === selected.id);
    const thead = h(
      'thead',
      {},
      h('tr', {}, h('th', {}, '별명'), h('th', {}, 'Lv'), h('th', { title: '지금 하고 있는 장' }, '지금'), h('th', { title: '학생 기기가 마지막으로 저장한 때' }, '최근 저장'), h('th', { title: '모든 장 필수 미션의 별 합계' }, '별'), ...cols.map((m) => h('th', { title: m.mission.optional ? `${m.part.title} · 더 해 보기` : m.part.title }, m.mission.optional ? `${m.mission.title}(선택)` : m.mission.title)), h('th', {}, '')),
    );
    const tbody = h('tbody');
    for (const st of students) {
      const cells = cols.map((m) => progressCell(progress.get(`${st.id}/${m.mission.id}`), processOf.get(st.id)?.[m.mission.id]));
      const now = nowBy.get(st.id)!;
      tbody.append(
        h('tr', {}, h('td', {}, st.nickname), h('td', {}, String(saveOf.get(st.id)?.level ?? 1)), h('td', { title: now.title }, `${now.index}장`), savedCell(saveOf.get(st.id)?.updated_at, loadedAt), h('td', {}, String(totalOf(st.id))), ...cells, h('td', {}, resetButton(st))),
      );
    }
    // 자동 새로 고침으로 다시 그려도 보던 자리를 지켜요. 다른 장 단추를 누르면 왼쪽부터 보여 줘요.
    const { scrollLeft, scrollTop } = tableWrap;
    tableWrap.replaceChildren(h('table', { class: 't-table' }, thead, tbody));
    tableWrap.scrollTop = scrollTop;
    tableWrap.scrollLeft = drawnChapter === selected.id ? scrollLeft : 0;
    drawnChapter = selected.id;
  }
  let drawnChapter: string | null = null;

  /** CSV는 누를 때의 기록으로 만들어요(자동 새로 고침 뒤에도 그때 표와 같아요). */
  function csvRows(): string[][] {
    const { students, saveOf, processOf, progress } = roster;
    const rows: string[][] = [['별명', 'Lv', '별 합계', ...MISSIONS.map((m) => m.mission.id), ...MINIGAME_CSV_HEADER, ...PROCESS_MISSIONS.map((m) => `${m.mission.id} 과정`)]];
    for (const st of students) {
      rows.push([
        st.nickname,
        String(saveOf.get(st.id)?.level ?? 1),
        String(totalOf(st.id)),
        ...MISSIONS.map((m) => String(progress.get(`${st.id}/${m.mission.id}`)?.stars ?? '')),
        ...minigameCsvCells(saveOf.get(st.id)?.minigames),
        ...processCsvCells(PROCESS_MISSIONS.map((m) => m.mission), processOf.get(st.id) ?? {}),
      ]);
    }
    return rows;
  }
  const download = h('button', {
    class: 'btn small',
    onclick: () => {
      const text = '﻿' + csvRows().map((r) => r.map((v) => `"${v.replace(/"/g, '""')}"`).join(',')).join('\n');
      const a = h('a', { href: URL.createObjectURL(new Blob([text], { type: 'text/csv' })), download: `${c.name}-진도.csv` });
      a.click();
    },
  }, 'CSV 내려받기');

  // 학생 수·접속 현황·진도 표와 전투·놀이 표는 새로 고칠 때마다 제자리에서 다시 그려요.
  const countTitle = h('h2', { style: 'margin:0;flex:1' });
  const activity = h('p', { class: 't-activity', role: 'status' });
  const loadNote = h('div', { class: 't-msg' });
  const empty = h('p', { class: 'muted' }, '아직 들어온 학생이 없어요.');
  const autoBox = h('input', { type: 'checkbox', checked: true }) as HTMLInputElement;
  const battleWrap = h('div', { class: 't-table-wrap' });
  const battleCard = h(
    'div',
    { class: 't-card' },
    h('h2', {}, '전투에서 막힌 곳'),
    battleWrap,
    h('p', { class: 't-legend' }, '연달아 이기지 못한 학생 = 이기지 못하고 두 번 이상 연달아 지거나 물러난 학생이에요. 주황색은 지금 그 장을 하고 있어서 먼저 살펴볼 학생이고, 흐린 글씨는 다른 장을 하고 있는 학생이에요. 이름에 마우스를 올리면 이긴 횟수와 진 횟수가 보여요.'),
    h('p', { class: 't-legend' }, '여러 번 도전해 이긴 학생의 숫자는 이기지 못했던 횟수예요. 연습 대결과 한 판도 실행하지 않고 물러난 것은 세지 않아요. 도와주는 방법은 맨 위 사용 안내의 ‘자주 생기는 일’에 있어요.'),
  );
  const gameWrap = h('div', { class: 't-table-wrap' });
  const gameCard = h(
    'div',
    { class: 't-card' },
    h('h2', {}, '마을 놀이 기록'),
    gameWrap,
    h('p', { class: 't-legend' }, '건물 안 놀이의 판마다 가장 좋은 별을 더했어요. 칸에 마우스를 올리면 판별 별이 보여요. 위 표의 미션 별 합계와는 따로 세요.'),
  );
  function drawStudents(): void {
    const { students, saveOf, loadedAt } = roster;
    const has = students.length > 0;
    const battles = battleRows(students, (id) => saveOf.get(id)?.battles, (id) => nowOf(id).id);
    countTitle.textContent = `학생 ${students.length}명`;
    activity.textContent = has ? [activityLine(classActivity(students, (id) => saveOf.get(id)?.updated_at, loadedAt)), stuckLine(battles), `${clockText(loadedAt)} 기준`].filter(Boolean).join(' · ') : '';
    activity.hidden = tabs.hidden = tableWrap.hidden = battleCard.hidden = gameCard.hidden = !has;
    empty.hidden = has;
    drawTable();
    if (!has) return;
    const battleLeft = battleWrap.scrollLeft;
    battleWrap.replaceChildren(battles.length ? battleTable(battles) : h('p', { class: 't-none' }, '아직 이기지 못한 기록이 없어요. 이 표가 생긴 뒤의 전투부터 세요.'));
    battleWrap.scrollLeft = battleLeft;
    const { scrollLeft, scrollTop } = gameWrap;
    gameWrap.replaceChildren(minigameTable(students, (id) => saveOf.get(id)?.minigames));
    gameWrap.scrollLeft = scrollLeft;
    gameWrap.scrollTop = scrollTop;
  }

  let busy = false;
  async function refresh(): Promise<void> {
    if (busy || myView !== view) return;
    busy = true;
    try {
      const next = await loadRoster(c.id);
      if (myView !== view) return;
      if (next.error) {
        loadNote.textContent = '학생 기록을 새로 읽지 못했어요. 인터넷 연결을 확인해 주세요.';
        return;
      }
      loadNote.textContent = '';
      roster = next.roster;
      drawStudents();
    } catch {
      if (myView === view) loadNote.textContent = '학생 기록을 새로 읽지 못했어요. 인터넷 연결을 확인해 주세요.';
    } finally {
      busy = false;
    }
  }

  drawStudents();
  wrap.append(
    h(
      'div',
      { class: 't-card' },
      h(
        'div',
        { class: 'row' },
        countTitle,
        h('label', { class: 'chip', title: '이 탭을 보고 있을 때만 다시 읽어요' }, autoBox, ` ${REFRESH_MS / 1000}초마다 새로 고침`),
        h('button', { class: 'btn small', onclick: () => void refresh() }, '새로고침'),
        download,
      ),
      activity,
      loadNote,
      tabs,
      tableWrap,
      empty,
      h('p', { class: 't-legend' }, '장 단추의 숫자는 그 장을 하고 있는 학생 수예요. 지금 = 학생이 하고 있는 장 · 별 = 모든 장 필수 미션의 별 합계 · (선택) = 먼저 끝낸 학생이 하는 더 해 보기 미션.'),
      h('p', { class: 't-legend' }, `최근 저장 = 학생 기기가 마지막으로 기록을 올린 때(학생 기기 시계 기준)예요. 맵에 들어가거나 장소를 옮기거나 미션·놀이로 기록이 바뀌면 올라가요. 미션 하나를 오래 풀면 시간이 커질 수 있어요. 초록 글씨는 최근 ${RECENT_MINUTES}분 안이에요. 없음 = 학급에 들어왔지만 아직 기록을 올리지 못했어요(게임을 불러오는 중이거나 인터넷이 끊겼을 수 있어요).`),
      h('p', { class: 't-legend' }, '★ 별점(가장 좋은 기록) · 시도 = 실행·제출 횟수 · 힌트 = 힌트를 본 횟수. 결과보다 시도와 힌트의 변화를 보면 과정을 알 수 있어요.'),
      h('p', { class: 't-legend' }, '생각 과정은 처음 끝낸 판의 기록이에요. 칸에 마우스를 올리면 자세히 보여요(▶ 실행 횟수, 성공한 프로그램의 블록 수 등). (다시) = 기록을 모으기 전에 끝내고 다시 한 판이에요.'),
      h('p', { class: 't-legend' }, '1~3장 코딩 미션: 첫 실행 = 처음 실행한 프로그램의 결과 · 먼저 실행 / 실행 전 고침 = 고장 난 프로그램을 고치기 전에 실행해 봤는지(디버깅 미션) · 한 단계씩 = 그 단추로 실행한 횟수.'),
      h('p', { class: 't-legend' }, '7·8장 일부 미션: 예상·판단 = 부탁 전 예상과 답을 보고 한 판단이 젠의 판정과 같은 조건 수(부탁마다 더해요) · 원인 N번 만에 = 문제 칸을 찾기까지 시도 · 첫 확인 = 문장마다 처음 낸 판단과 근거가 맞은 수 · 질문·곁가지·개인정보 = 되묻기에서 물은 질문 수, 그중 곁가지 질문, 고른 개인정보 질문(의뢰인이 답하지 않아요).'),
    ),
    battleCard,
    gameCard,
    lessonCard(guideChapter),
  );
  if (first.error) loadNote.textContent = '학생 기록을 읽지 못했어요. 새로고침을 눌러 주세요.';

  // 자동 새로 고침: 이 탭을 보고 있을 때만 읽고, 다른 화면으로 가면 leaveView가 멈춰요.
  refreshTimer = setInterval(() => {
    if (autoBox.checked && document.visibilityState === 'visible') void refresh();
  }, REFRESH_MS);
  refreshOnShow = () => {
    if (autoBox.checked && Date.now() - roster.loadedAt > REFRESH_MS / 2) void refresh();
  };
}

void render();
