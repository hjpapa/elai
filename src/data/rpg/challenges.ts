export const CHALLENGES = [
  { id: 'wins', text: '연습 대결 두 번 이기기', goal: 2 },
  { id: 'stars', text: '연습에서 다치지 않고 이기기', goal: 1 },
  { id: 'guards', text: '연속 막기 ×3 만들기', goal: 3 },
  { id: 'perfect', text: '완벽! 두 번 보기', goal: 2 },
  { id: 'game', text: '마을 놀이 한 판 깨기', goal: 1 },
  { id: 'record', text: '놀이 기록 하나 줄이기', goal: 1 },
  { id: 'craft', text: '공방에서 하나 만들기', goal: 1 },
  { id: 'materials', text: '재료 다섯 개 모으기', goal: 5 },
  ...Array.from({ length: 8 }, (_, i) => ({
    id: 'ch' + (i + 1), text: (i + 1) + '장 몹과 연습에서 이기기', goal: 1,
  })),
];

export const STAMP_TITLES = [
  { count: 5, title: '도전 새싹' },
  { count: 15, title: '꾸준한 도전자' },
  { count: 30, title: '도전 달인' },
];

export const CHALLENGE_COINS = 10;
export const DAILY_LIMIT = 30;
