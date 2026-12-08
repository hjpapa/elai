import { describe, expect, it } from 'vitest';
import { RECENT_MINUTES, activityLine, agoText, classActivity, savedRecently } from '../src/teacher/activity';

const now = Date.parse('2026-12-08T05:00:00Z');
const before = (ms: number) => new Date(now - ms).toISOString();
const MIN = 60_000;

describe('교사 페이지 접속 현황', () => {
  it('저장 시각을 방금·분·시간·일 전으로 말해요', () => {
    expect(agoText(before(30_000), now)).toBe('방금');
    // 학생 기기 시계가 앞서 있어도 "방금"이에요.
    expect(agoText(before(-2 * MIN), now)).toBe('방금');
    expect(agoText(before(3 * MIN), now)).toBe('3분 전');
    expect(agoText(before(59 * MIN + 59_000), now)).toBe('59분 전');
    expect(agoText(before(60 * MIN), now)).toBe('1시간 전');
    expect(agoText(before(23 * 60 * MIN), now)).toBe('23시간 전');
    expect(agoText(before(25 * 60 * MIN), now)).toBe('1일 전');
    expect(agoText(undefined, now)).toBeNull();
    expect(agoText('', now)).toBeNull();
    expect(agoText('어제쯤', now)).toBeNull();
  });

  it(`최근 ${RECENT_MINUTES}분 안에 저장한 학생과 아직 저장이 없는 학생을 세요`, () => {
    const students = [
      { id: 'a', nickname: '별빛' },
      { id: 'b', nickname: '바다' },
      { id: 'c', nickname: '구름' },
      { id: 'd', nickname: '나무' },
    ];
    const saved: Record<string, string> = { a: before(2 * MIN), b: before(RECENT_MINUTES * MIN), d: before(-MIN) };
    const a = classActivity(students, (id) => saved[id], now);
    expect(a).toEqual({ total: 4, recent: 2, never: ['구름'] });
    expect(activityLine(a)).toBe(`최근 ${RECENT_MINUTES}분 안에 저장한 학생 2명 / 4명 · 아직 저장이 없는 학생 1명(구름)`);
    expect(savedRecently(before(RECENT_MINUTES * MIN - 1000), now)).toBe(true);
    expect(savedRecently(before(RECENT_MINUTES * MIN), now)).toBe(false);
    expect(savedRecently(undefined, now)).toBe(false);
  });

  it('저장이 없는 학생이 많으면 여섯 명까지만 이름을 보여 줘요', () => {
    const never = Array.from({ length: 9 }, (_, i) => `학생${i + 1}`);
    expect(activityLine({ total: 9, recent: 0, never })).toBe(
      `최근 ${RECENT_MINUTES}분 안에 저장한 학생 0명 / 9명 · 아직 저장이 없는 학생 9명(학생1, 학생2, 학생3, 학생4, 학생5, 학생6 외 3명)`,
    );
    expect(activityLine({ total: 2, recent: 2, never: [] })).toBe(`최근 ${RECENT_MINUTES}분 안에 저장한 학생 2명 / 2명`);
  });
});
