/** 확인 뒤 고정된 칸만 짚어요. 아직 확인하지 않은 카드의 정답 여부는 알려 주지 않아요. */
export function sequenceHint(placed: (number | null)[], locked: boolean[]): string {
  const next = placed.indexOf(null);
  if (next < 0) return '';
  const fixed = locked.flatMap((done, i) => done ? [i + 1] : []);
  if (!fixed.length) {
    if (placed.every(card => card === null)) return '';
    return `다음 카드는 ${next + 1}번에 들어가요.`;
  }
  return `${fixed.join('·')}번은 맞았어요.\n${next + 1}번 칸에 놓을 카드를 골라요.`;
}
