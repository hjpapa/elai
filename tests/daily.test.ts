import { expect, it } from 'vitest';
import { ITEMS } from '../src/data/rpg/items';
import { CRAFT_DECOR } from '../src/data/rpg/recipes';
import { collectionProgress, newCollectionTitles } from '../src/game/rpg/collection';
import { advanceDaily, dailyFor } from '../src/game/rpg/daily';
import { freshSave, GameState } from '../src/game/rpg/state';
import { todayKey } from '../src/game/rpg/practice';

const day = '2026-12-15';
function start() {
  const s = freshSave('도전');
  s.flags['ch1-clear'] = true;
  return s;
}

it('옛 저장도 1장 뒤부터 같은 날에 열린 도전 세 개만 골라요', () => {
  expect(dailyFor(freshSave('처음'), day)).toBeUndefined();
  const s = start();
  for (let i = 1; i <= 28; i++) {
    const date = '2026-12-' + String(i).padStart(2, '0');
    const d = dailyFor(s, date)!;
    expect(d).toEqual(dailyFor(s, date));
    expect(new Set(d.picks).size).toBe(3);
    expect(d.picks.every(id => ['wins','stars','ch1','guards','perfect','materials','game'].includes(id))).toBe(true);
  }
  s.daily = dailyFor(s, day);
  s.flags['ch2-clear'] = true;
  expect(dailyFor(s, day)).toBe(s.daily);
});

it.each([[4,'도전 새싹'],[14,'꾸준한 도전자'],[29,'도전 달인']] as const)('도장 %i개 다음 칭호와 보상은 한 번만 받아요', (stamps, title) => {
  const s = start();
  s.daily = { ...dailyFor(s, day)!, stamps, picks: ['wins','stars','ch1'] };
  const win = { kind: 'battle', guards: 0, perfect: 0, threeStars: true, practiceWin: 'ch1' } as const;
  const first = advanceDaily(s, day, win)!;
  expect(first.coins).toBe(20);
  expect(s.daily.done).toEqual([]);
  s.daily = first.next;
  const last = advanceDaily(s, day, win)!;
  expect(last).toMatchObject({ material: 'vine', coins: 10, stamped: true, title });
  s.daily = last.next;
  expect(advanceDaily(s, day, win)).toMatchObject({ completed: [], coins: 0, stamped: false, next: { coins: 30, stamps: stamps + 1 } });
  expect(dailyFor(s, '2026-12-16')).toMatchObject({ done: [], progress: {}, coins: 0, stamps: stamps + 1 });
});

it('막기는 최고 연속 횟수로, 완벽은 실행마다 세어요', () => {
  const s = start();
  s.daily = { ...dailyFor(s, day)!, picks: ['guards','perfect','stars'] };
  const round = { kind: 'battle', guards: 2, perfect: 1, threeStars: true } as const;
  s.daily = advanceDaily(s, day, round)!.next;
  expect(advanceDaily(s, day, round)!.next).toMatchObject({ done: ['perfect'], progress: { guards: 2, perfect: 2 } });
});

it('만들기와 보상 재료까지 세어도 중복 지급이나 경험치 변화는 없어요', () => {
  const s = new GameState(start());
  s.data.daily = { ...dailyFor(s.data, todayKey(new Date()))!, picks: ['craft','materials','game'] };
  s.addCoins(5);
  const { coins, xp } = s.data;
  s.addItem('vine', 4);
  s.addItem('apple');
  expect(s.craft('honeyApple')).toBe(true);
  expect(s.data.daily.done).toEqual(['craft','materials']);
  expect(s.data.coins).toBe(coins + 15);
  expect(s.data.xp).toBe(xp);
});

it('같은 놀이의 같은 판에서 시간을 줄여야 새 기록이에요', () => {
  const s = new GameState(start());
  const day = todayKey(new Date());
  s.data.daily = { ...dailyFor(s.data, day)!, picks: ['game','record','wins'] };
  expect(s.recordTime('fruit','r1',32000)).toBeUndefined();
  s.progressDaily({ kind: 'game', improved: false });
  expect(s.data.daily.done).toEqual(['game']);
  expect(s.recordTime('fruit','r1',32000)).toBeUndefined();
  expect(s.recordTime('fruit','r1',34000)).toBeUndefined();
  expect(s.recordTime('fruit','r1',28000)).toBe(32000);
  s.progressDaily({ kind: 'game', improved: true });
  expect(s.data.daily.done).toEqual(['game','record']);
  expect(s.recordTime('fruit','r2',10000)).toBeUndefined();
  expect(s.recordTime('claw','r1',12000)).toBeUndefined();
  expect(s.data.minigameTimes?.fruit.r1).toBe(28000);
});

it('재료를 써도 도감에 남고 수집 칭호 네 가지는 한 번씩만 받아요', () => {
  const s = new GameState(freshSave('도감'));
  const notices: string[] = [];
  s.on(e => { if (e.type === 'collection') notices.push(...e.titles); });
  for (const id of Object.keys(ITEMS)) s.addItem(id);
  s.removeItem('vine');
  for (const d of CRAFT_DECOR) s.setFlag(d.flag);
  s.checkCollections();
  s.checkCollections();
  expect(collectionProgress(s.data).map(c => c.current)).toEqual([9, 6, 3, Object.keys(ITEMS).length]);
  expect(notices.sort()).toEqual(['재료 수집가','꾸미기 장인','마을 꾸밈이','아이템 도감 완성'].sort());
  expect(newCollectionTitles(s.data)).toEqual([]);
  expect(s.data.titles).toHaveLength(4);
});

it('여덟 장을 끝낸 저장은 날짜에 따라 모든 종류가 나오며 하루에 특정 장은 하나만 나와요', () => {
  const s = start();
  for (let i = 2; i <= 8; i++) s.flags['ch' + i + '-clear'] = true;
  s.inventory = [{ id: 'apple', qty: 1 }, { id: 'vine', qty: 2 }];
  s.coins = 5;
  s.minigameTimes = { fruit: { r1: 30000 } };
  const seen = new Set<string>();
  for (let i = 0; i < 365; i++) {
    const picks = dailyFor(s, todayKey(new Date(2027, 0, 1 + i)))!.picks;
    expect(picks.filter(id => id.startsWith('ch')).length).toBeLessThanOrEqual(1);
    for (const id of picks) seen.add(id);
  }
  expect(seen).toEqual(new Set(['wins','stars','guards','perfect','game','record','craft','materials',
    'ch1','ch2','ch3','ch4','ch5','ch6','ch7','ch8']));
});
