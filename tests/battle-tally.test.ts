import { describe, expect, it } from 'vitest';
import type { BattleTally, SaveData } from '../src/data/schema';
import { addBattle, battleMark, cleanBattles, type BattleMark } from '../src/game/rpg/battleTally';
import { freshSave, GameState } from '../src/game/rpg/state';

const play = (...marks: BattleMark[]) => marks.reduce<BattleTally | undefined>((tally, mark) => addBattle(tally, mark), undefined);

describe('몹별 전투 횟수 세기', () => {
  it('쓰러지거나 판이 다 끝나면 진 것이고, 한 판도 실행하지 않고 물러나면 세지 않아요', () => {
    expect(battleMark('win', 3)).toBe('won');
    expect(battleMark('lose', 1)).toBe('lost');
    expect(battleMark('timeout', 12)).toBe('lost');
    expect(battleMark('flee', 1)).toBe('fled');
    expect(battleMark('flee', 0)).toBeNull();
  });

  it('지거나 물러난 횟수를 연달아 세다가, 이기면 연달아 세던 것만 0이 돼요', () => {
    expect(play('lost', 'fled', 'lost')).toEqual({ won: 0, lost: 2, fled: 1, row: 3 });
    expect(play('lost', 'fled', 'lost', 'won')).toEqual({ won: 1, lost: 2, fled: 1, row: 0 });
    expect(play('lost', 'won', 'lost')).toEqual({ won: 1, lost: 2, fled: 0, row: 1 });
  });

  it('앞의 횟수를 직접 바꾸지 않고, 999번에서 멈춰요', () => {
    const before = { won: 0, lost: 999, fled: 0, row: 999 };
    expect(addBattle(before, 'lost')).toEqual(before);
    addBattle(before, 'won');
    expect(before).toEqual({ won: 0, lost: 999, fled: 0, row: 999 });
  });
});

describe('저장의 전투 횟수 읽기', () => {
  it('모양이 맞는 횟수만 남기고 모르는 몹과 칸은 버려요', () => {
    const good = { won: 1, lost: 4, fled: 1, row: 2 };
    expect(cleanBattles({
      fogJelly: { ...good, memo: '비밀' },
      echoBat: { ...good, row: 6 },
      batKing: { ...good, lost: -1 },
      vineSlime: { ...good, lost: 1.5 },
      bugWorm: { ...good, won: '1' },
      dummy: { ...good, lost: 1000 },
      starFox: null,
      cometFox: [1, 2, 3],
      constructor: good,
      없는몹: good,
    })).toEqual({ fogJelly: good });
  });

  it.each([[undefined], [null], [[]], ['글자'], [3]])('기록이 없거나 모양이 다르면(%s) 비어 있어요', (raw) => {
    expect(cleanBattles(raw)).toEqual({});
  });
});

describe('게임 저장에 남는 전투 횟수', () => {
  it('횟수만 바뀌고, 저장했다 불러와도 이어서 세요', () => {
    const s = new GameState(freshSave('t'));
    const before = structuredClone(s.data);
    let changes = 0;
    s.on((e) => { if (e.type === 'change') changes++; });
    s.recordBattle('fogJelly', 'lost');
    s.recordBattle('없는몹', 'lost');
    expect(changes).toBe(1);
    expect({ ...s.data, updatedAt: before.updatedAt }).toEqual({ ...before, battles: { fogJelly: { won: 0, lost: 1, fled: 0, row: 1 } } });

    const loaded = new GameState(JSON.parse(JSON.stringify(s.data)) as SaveData);
    loaded.recordBattle('fogJelly', 'lost');
    expect(loaded.data.battles).toEqual({ fogJelly: { won: 0, lost: 2, fled: 0, row: 2 } });
  });

  it('전투 횟수가 없던 옛 저장도 그대로 불러와요', () => {
    const old = freshSave('t');
    old.xp = 500;
    delete old.battles;
    const s = new GameState(old);
    expect(s.data.xp).toBe(500);
    expect(s.data.battles).toEqual({});
  });
});
