import { expect, it } from 'vitest';
import { CHAPTERS } from '../src/data/chapters';
import { MAPS } from '../src/data/maps';
import { NPCS } from '../src/data/npcs';
import * as items from '../src/data/rpg/items';
import { STORIES } from '../src/data/story';

// curriculum.test.ts가 해시로 지키는 두 미션에는 일부러 딱딱하게 쓴 AI 예시도 있어요.
const protectedMissions = new Set(['ch7-p2-m1', 'ch7-p2-m2']);

it('장·맵·이야기·인물·아이템의 학생 글은 짧고 안전한 해요체예요', () => {
  const issues: string[] = [];
  let count = 0;

  function inspect(path: string, value: unknown) {
    if (value && typeof value === 'object') {
      for (const [key, child] of Object.entries(value)) inspect(path + '.' + key, child);
      return;
    }
    if (typeof value !== 'string' || !/[가-힣]/.test(value)) return;
    count++;
    const reasons: string[] = [];
    const lines = value.split('\n');
    if (lines.length > 2) reasons.push('두 줄 초과');
    // 주문서 결과 표는 탭으로 나눈 칸마다 따로 표시해요.
    if (lines.some(line => line.split('\t').some(cell => [...cell].length > 24))) reasons.push('24자 초과');
    if (/죽이|죽었|죽는|처치|피를 흘|피가 나/.test(value)) reasons.push('거친 표현');
    if (/\d{2,}-\d{3,}|[가-힣]+(초등)?학교|[가-힣]+동 \d/.test(value)) reasons.push('개인정보 형식');
    if (/습니다|[^요]다[.!?](\s|$)/.test(value)) reasons.push('해요체 확인');
    if (reasons.length) issues.push(path + ' (' + reasons.join(', ') + ') ' + JSON.stringify(value));
  }

  // 교사용 장 summary·concepts·goals·standards·dungeon·grades와 파트 activity,
  // 현재 학생 화면에 나오지 않는 Part.summary는 빼요. 마을 놀이는 판별 테스트가 맡아요.
  for (const chapter of CHAPTERS) {
    inspect(chapter.id + '.title', chapter.title);
    for (const part of chapter.parts) {
      inspect(part.id + '.title', part.title);
      for (const mission of part.missions) {
        if (!protectedMissions.has(mission.id)) inspect(mission.id, mission);
      }
    }
  }
  inspect('MAPS', MAPS);
  inspect('STORIES', STORIES);
  inspect('NPCS', NPCS);
  inspect('items', items);
  expect(count).toBeGreaterThan(1500);
  expect(issues, count + '개 검사\n' + issues.join('\n')).toEqual([]);
});
