import type { ClassifyData, Point } from '../../data/schema';
import { evaluateTree } from './evaluate';
import { searchGrid } from './search';
import { trayCards } from './baskets';

/** 이미 고른 길이 어느 최단 경로로도 이어지지 않을 때만 다시 시작해요. */
function pathHint(grid: string[], path: Point[], wave: number, attempts: number): string | null {
  const result = searchGrid(grid);
  const last = path.at(-1);
  if (!result?.path.length || !last) return null;
  const distance = result.path.length - 1;
  if (wave < distance) return '‘물결 한 칸 퍼뜨리기’를 눌러요.\n목표가 보일 때까지 반복해요.';
  const reverse = searchGrid(grid.map(row => row.replace(/[SG]/g, c => c === 'S' ? 'G' : 'S')));
  const left = reverse?.distances[last.y][last.x];
  if (left === undefined) return null;
  const [start, first] = result.path;
  const side = !first ? '' : first.x > start.x ? '오른쪽' : first.x < start.x ? '왼쪽' : first.y > start.y ? '아래쪽' : '위쪽';
  if (path.length - 1 + left > distance) {
    return attempts >= 3 && side
      ? `‘길 다시 고르기’를 눌러요.\n출발에서 ${side} 칸부터 가요.`
      : '이 길로 가면 더 멀리 돌아가요.\n‘길 다시 고르기’를 눌러요.';
  }
  if (!left) return '목표에 닿았어요.\n‘고른 길 확인’을 눌러요.';
  if (left === 1) return '마지막 칸 옆에 목표가 있어요.\n‘목표’ 칸도 눌러요.';
  if (attempts >= 3 && side && path.length === 1) return `출발에서 ${side} 칸부터 가요.\n숫자가 하나씩 커지게 이어요.`;
  return `목표부터 거꾸로 짚어 봐요.\n고른 길 옆에서 ‘${path.length}’ 칸을 찾아요.`;
}

function treeHint(data: ClassifyData, questions: string[], attempts: number): string {
  const result = evaluateTree(data, questions);
  if (result.success) return '끝마다 한 종류만 남았어요.\n‘나눈 결과 확인’을 눌러요.';
  if (!questions.length && attempts < 3) return '질문을 하나 눌러 봐요.\n‘예’와 ‘아니요’로 나뉘어요.';
  if (questions.length >= (data.maxQuestions ?? 20)) {
    return '질문을 모두 썼어요.\n고른 질문을 다시 눌러 바꿔요.';
  }
  const mixed = result.leaves.find(leaf => leaf.cards.some(c => c.group !== leaf.cards[0].group));
  const cards = mixed?.cards ?? data.cards;
  const a = cards[0], b = cards.find(card => card.group !== a.group);
  if (!a || !b) return data.hint;
  const question = data.questions?.find(q => !questions.includes(q.id)
    && a.features.includes(q.feature) !== b.features.includes(q.feature));
  return `${a.label}·${b.label}, 아직 한 묶음이에요.\n` + (attempts >= 3 && question
    ? `‘${question.label}’를 골라 봐요.` : '둘의 답이 다른 질문을 골라요.');
}

export function classifyHint(data: ClassifyData, groups: Record<string, string>, counts: Record<string, number>,
  path: Point[], wave: number, attempts: number, questions: string[] = []): string {
  if (data.mode === 'tree') return treeHint(data, questions, attempts);
  if (data.mode === 'search') return pathHint(data.cards[0]?.features ?? [], path, wave, attempts) ?? data.hint;
  if (data.mode === 'binary') {
    for (const card of data.cards) {
      const actual = Number(groups[card.id] ?? 0), target = Number(card.group);
      if (actual === target) continue;
      const head = `${card.label} · 현재 값 ${actual}\n`;
      const bit = [8, 4, 2, 1].find(weight => (actual ^ target) & weight);
      if (attempts >= 3 && bit) return head + `${bit}의 자리를 ${actual & bit ? '꺼' : '켜'} 봐요.`;
      return head + (actual > target ? '켜진 자리를 눌러 값을 줄여요.' : '목표까지 얼마나 더 필요할까요?');
    }
  }
  if (data.mode === 'pixels') {
    for (const card of data.cards) {
      const target = card.features.join('');
      const actual = groups[card.id] ?? '0'.repeat(target.length);
      const index = [...target].findIndex((digit, i) => digit !== actual[i]);
      if (index < 0) continue;
      const row = Math.floor(index / card.features[0].length);
      return `${card.label} ${row + 1}번째 줄을 봐요.\n` + (attempts >= 3
        ? card.features[row].split('').join(' ') : '1은 켜고 0은 꺼요.');
    }
  }
  if (data.mode === 'table' || data.mode === 'balance') {
    for (const group of data.groups) {
      const actual = counts[group.id] ?? 0;
      const target = data.cards.filter(card => card.group === group.id).length;
      if (actual === target) continue;
      if (data.mode === 'balance') {
        return `${group.label} 기록은 지금 ${actual}대예요.\n실제보다 ${actual > target ? '많으니 −를' : '적으니 +를'} 눌러요.`;
      }
      return `‘${group.label}’ 기록만 다시 세어 봐요.\n` + (attempts >= 3 && group === data.groups[0]
        ? `표에 ${target}개로 맞춰요.` : `지금 ${actual}개예요. ${actual > target ? '−로 줄여요.' : '+로 늘려요.'}`);
    }
    if (data.mode === 'balance') return '실제 기록과 같아졌어요.\n‘고친 자료 확인’을 눌러요.';
  }
  if (data.mode === 'sort' || data.mode === 'cluster') {
    const left = trayCards(data, groups).length;
    if (left) return `아직 담지 않은 카드가 ${left}장이에요.\n카드를 누르고 바구니를 눌러요.`;
    if (data.mode === 'cluster' && new Set(Object.values(groups)).size === 1) {
      return '모든 표본이 한 바구니에 있어요.\n높이와 점 수가 비슷한 것끼리 묶어요.';
    }
    return data.hint;
  }
  return '‘나눈 결과 확인’을 눌러 봐요.';
}
