/** 게임 엔진(Phaser)의 포인터에서 터치 자리 정리에 필요한 것만 */
export interface TouchSlot {
  /** 0은 마우스, 1부터는 터치 자리 */
  readonly id: number;
  readonly active: boolean;
  /** 이 자리를 쓰는 손가락(Touch.identifier) */
  readonly identifier: number;
  reset(): void;
}

/** 엔진이 동시에 받는 터치 수. 큰 터치 화면에 손바닥이 닿아 있어도 다른 손가락으로 누를 수 있게 넉넉히 둬요. */
export const TOUCH_SLOTS = 4;

/**
 * 손가락을 뗀 신호(touchend)를 엔진이 받지 못하면 그 터치 자리가 눌린 채로 남아요.
 * 예: 조이스틱을 누른 채 문을 지나면 조이스틱이 화면에서 빠져서, 손을 뗀 신호가 창까지 오지 않아요.
 * 엔진은 빈 자리가 없으면 새 터치를 모두 무시해서, 그 뒤로는 화면을 눌러도 걷지 않았어요.
 * 새 터치가 시작될 때 지금 화면에 닿아 있지 않은 손가락의 자리를 비워요. 비운 자리 수를 돌려줘요.
 */
export function releaseStaleTouches(slots: readonly TouchSlot[], touching: Iterable<number>): number {
  const live = new Set(touching);
  let freed = 0;
  for (const slot of slots) {
    if (slot.id === 0 || !slot.active || live.has(slot.identifier)) continue;
    slot.reset();
    freed++;
  }
  return freed;
}
