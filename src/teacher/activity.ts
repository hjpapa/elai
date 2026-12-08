/**
 * 교사 페이지 접속 현황: 학생 기기가 마지막으로 저장한 때(elai_saves.updated_at)로
 * 누가 지금 하고 있는지 어림해요. 시각은 학생 기기의 시계로 적혀요.
 */

/** "최근 저장"으로 세는 시간(분) */
export const RECENT_MINUTES = 10;

const at = (iso: string | null | undefined): number => (iso ? Date.parse(iso) : NaN);

/** 저장 시각을 "방금", "3분 전"처럼 말해요. 시각이 없거나 읽을 수 없으면 null이에요. 기기 시계가 앞서 있으면 "방금"이에요. */
export function agoText(iso: string | null | undefined, now: number): string | null {
  const t = at(iso);
  if (!Number.isFinite(t)) return null;
  const minutes = Math.floor(Math.max(0, now - t) / 60_000);
  if (minutes < 1) return '방금';
  if (minutes < 60) return `${minutes}분 전`;
  const hours = Math.floor(minutes / 60);
  return hours < 24 ? `${hours}시간 전` : `${Math.floor(hours / 24)}일 전`;
}

/** 최근(RECENT_MINUTES분 안)에 저장했는지 */
export function savedRecently(iso: string | null | undefined, now: number, minutes = RECENT_MINUTES): boolean {
  const t = at(iso);
  return Number.isFinite(t) && now - t < minutes * 60_000;
}

export interface ClassActivity {
  total: number;
  /** 최근에 저장한 학생 수 */
  recent: number;
  /** 학급에 들어왔지만 아직 저장이 없는 학생의 별명 */
  never: string[];
}

export function classActivity(
  students: readonly { id: string; nickname: string }[],
  savedAt: (id: string) => string | null | undefined,
  now: number,
): ClassActivity {
  return {
    total: students.length,
    recent: students.filter((st) => savedRecently(savedAt(st.id), now)).length,
    never: students.filter((st) => !Number.isFinite(at(savedAt(st.id)))).map((st) => st.nickname),
  };
}

/** 학생 표 위의 한 줄 요약. 저장이 없는 학생은 여섯 명까지 이름을 보여 줘요. */
export function activityLine(a: ClassActivity, maxNames = 6): string {
  const parts = [`최근 ${RECENT_MINUTES}분 안에 저장한 학생 ${a.recent}명 / ${a.total}명`];
  if (a.never.length) {
    const names = a.never.slice(0, maxNames).join(', ');
    const more = a.never.length > maxNames ? ` 외 ${a.never.length - maxNames}명` : '';
    parts.push(`아직 저장이 없는 학생 ${a.never.length}명(${names}${more})`);
  }
  return parts.join(' · ');
}
