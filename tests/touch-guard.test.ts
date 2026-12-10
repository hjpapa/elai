import { describe, expect, it } from 'vitest';
import { releaseStaleTouches, type TouchSlot } from '../src/game/touchGuard';

/** 엔진 포인터 흉내: reset()이 불리면 자리가 비어요. */
const slot = (id: number, active: boolean, identifier: number) => {
  const s = { id, active, identifier, resets: 0, reset() { this.active = id === 0; this.identifier = 0; this.resets++; } };
  return s satisfies TouchSlot;
};

describe('터치 자리 정리', () => {
  it('뗀 신호를 놓친 손가락의 자리만 비워요', () => {
    const mouse = slot(0, true, 0);
    const stuck = slot(1, true, 7); // 조이스틱을 누른 채 문을 지나서 남은 자리
    const holding = slot(2, true, 9); // 지금도 화면에 닿아 있는 손가락
    const empty = slot(3, false, 0);
    // 새 손가락(12)이 닿는 순간 화면의 손가락은 9와 12
    expect(releaseStaleTouches([mouse, stuck, holding, empty], [9, 12])).toBe(1);
    expect(stuck.active).toBe(false);
    expect(holding.active).toBe(true);
    expect(mouse.resets + holding.resets + empty.resets).toBe(0);
  });

  it('남은 자리가 없으면 아무것도 바꾸지 않아요', () => {
    const a = slot(1, true, 3);
    expect(releaseStaleTouches([slot(0, true, 0), a], [3, 4])).toBe(0);
    expect(a.active).toBe(true);
  });
});
