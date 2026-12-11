import { expect, it } from 'vitest';
import { allMissions, getMission } from '../src/data/chapters';
import { MAPS } from '../src/data/maps';
import type { Block, BlockCodeData, Cmd, Dir } from '../src/data/schema';
import { GridEnv } from '../src/missions/core/gridEnv';
import { countBlocks, run } from '../src/missions/core/interpreter';
import { evaluateGroups, evaluatePixels, hasSortReasons } from '../src/missions/classify/evaluate';
import { searchGrid } from '../src/missions/classify/search';

const cases = [
  ['ch5-p2-x1', 'researcher', 'researcher'],
  ['ch5-p1-x1', 'researcher', 'researcher'],
  ['ch4-p2-x1', 'harborKeeper', 'keeper'],
  ['ch4-p1-x1', 'harborKeeper', 'keeper'],
  ['ch3-p2-x1', 'guide', 'guide'],
  ['ch1-p1-x1', 'ranger', 'ranger-a'],
] as const;

function shortText(value: string | undefined) {
  expect(value?.trim()).toBeTruthy();
  const lines = value!.split('\n');
  expect(lines.length).toBeLessThanOrEqual(2);
  for (const line of lines) expect([...line].length).toBeLessThanOrEqual(24);
}

it.each(cases)('%s의 파트·NPC·보상과 학습 문구가 맞아요', (id, npc, objectId) => {
  const { part, mission } = getMission(id)!;
  expect(part.id).toBe(id.split('-x')[0]);
  expect(part.missions.at(-1)?.id).toBe(id);
  expect(mission.npc).toBe(npc);
  expect(mission.optional).toBe(true);
  expect(mission.reward).toEqual({ coins: 8 });
  const owners = Object.values(MAPS).flatMap(m => m.objects)
    .filter(o => o.type === 'npc' && o.missions?.includes(id));
  expect(owners.map(o => o.id)).toEqual([objectId]);
  expect(allMissions().filter(e => e.mission.title === mission.title)).toHaveLength(1);
  if (mission.kind !== 'blockCode' && mission.kind !== 'classify') throw Error(id);
  for (const key of ['intro', 'hint', 'explain'] as const) {
    const text = mission.data![key];
    shortText(text);
    for (const { mission: other } of allMissions()) {
      if (other.id !== id && other.data && key in other.data) {
        expect(Reflect.get(other.data, key)).not.toBe(text);
      }
    }
  }
});

function blockData(id: string) {
  const m = getMission(id)!.mission;
  if (m.kind !== 'blockCode') throw Error(id);
  return m.data!;
}
const cmd = (cmd: Cmd): Block => ({ t: 'cmd', cmd });
function execute(data: BlockCodeData, program: Block[]) {
  const env = new GridEnv(data);
  return { env, outcome: env.outcome(run(program, env).truncated) };
}

it('두 길 모두 깃발에 닿고 아래 지름길만 블록 제한 안에 들어요', () => {
  const d = blockData('ch1-p1-x1');
  const short = ['down', 'down', 'down', 'down', 'right', 'right', 'up'] as const;
  const long = ['right', 'right', 'right', 'right', 'down', 'down', 'left', 'left', 'down'] as const;
  for (const route of [short, long]) expect(execute(d, route.map(cmd)).outcome).toBe('success');
  expect(countBlocks(short.map(cmd))).toBe(d.optimal);
  expect(d.maxBlocks).toBe(d.optimal! + 1);
  expect(countBlocks(long.map(cmd))).toBeGreaterThan(d.maxBlocks!);
  const blocked = [...d.grid];
  blocked[4] = '.#' + blocked[4].slice(2);
  expect(searchGrid(blocked)!.path.length - 1).toBeGreaterThan(d.maxBlocks!);
});

const forward = cmd('forward'), left = cmd('turnLeft'), right = cmd('turnRight');
function sensorRule(turn: Block): Block[] {
  return [{ t: 'repeat', times: 9, body: [{ t: 'if', cond: 'wallAhead', yes: [turn], no: [forward] }] }];
}

const DIRS: Dir[] = ['up', 'right', 'down', 'left'];
type Step = { x: number; y: number; dir: Dir; event: string };
/** i번째 걸음이 돌기라면 어느 쪽으로 돌았는지 */
function turnAt(frames: Step[], i: number, start: Dir): 'left' | 'right' | null {
  if (frames[i].event !== 'turn') return null;
  const before = i === 0 ? start : frames[i - 1].dir;
  return DIRS.indexOf(frames[i].dir) === (DIRS.indexOf(before) + 1) % 4 ? 'right' : 'left';
}
const place = (f: Step) => `${f.x},${f.y},${f.dir}`;

it('예전 규칙은 왼쪽 모퉁이에서 길을 놓치고 두 번째 센서가 방향을 골라요', () => {
  const d = blockData('ch3-p2-x1');
  const start = d.startDir ?? 'right';
  const solved = execute(d, sensorRule({ t: 'if', cond: 'pathLeft', yes: [left], no: [right] }));
  expect(solved.outcome).toBe('success');
  const frames = solved.env.frames;
  const turns = frames.map((_, i) => turnAt(frames, i, start));
  // 풀이는 오른쪽으로 먼저 돈 뒤에 왼쪽으로 돌아요.
  const firstLeft = turns.indexOf('left');
  expect(turns.slice(0, firstLeft)).toContain('right');
  // 예전 규칙도 그 모퉁이까지는 같은 길을 가다가, 거기서 오른쪽으로 돌아 길을 놓쳐요.
  const initial = execute(d, d.initialProgram!);
  expect(initial.outcome).toBe('notReached');
  expect(initial.env.frames.slice(0, firstLeft).map(place)).toEqual(frames.slice(0, firstLeft).map(place));
  expect(initial.env.frames[firstLeft]).toMatchObject({ x: frames[firstLeft].x, y: frames[firstLeft].y });
  expect(turnAt(initial.env.frames, firstLeft, start)).toBe('right');
  for (const cond of ['pathLeft', 'pathRight'] as const) {
    const pick = cond === 'pathLeft' ? [left, right] : [right, left];
    const program = sensorRule({ t: 'if', cond, yes: [pick[0]], no: [pick[1]] });
    expect(execute(d, program).outcome).toBe('success');
    expect(countBlocks(program)).toBe(d.optimal);
  }
  expect(d.maxBlocks).toBe(d.optimal);
  expect(execute(d, sensorRule(left)).outcome).not.toBe('success');
  // 걸음을 하나씩 늘어놓으면 도착하지만 블록 제한을 넘어요.
  const route = turns.map(t => t === 'left' ? left : t === 'right' ? right : forward);
  expect(execute(d, route).outcome).toBe('success');
  expect(countBlocks(route)).toBeGreaterThan(d.maxBlocks!);
});

it('여섯 블록 안에서 명령 사이에 반복 하나만 넣어서는 도착할 수 없어요', () => {
  const d = blockData('ch3-p2-x1');
  function check(commands: Block[]) {
    for (let start = 0; start < commands.length; start++) {
      for (let end = start + 1; end <= commands.length; end++) {
        for (let times = 2; times <= 9; times++) {
          const loop: Block = { t: 'repeat', times, body: commands.slice(start, end) };
          const program = [...commands.slice(0, start), loop, ...commands.slice(end)];
          if (execute(d, program).outcome === 'success') throw Error(JSON.stringify(program));
        }
      }
    }
    if (commands.length + 1 < d.maxBlocks!) {
      for (const step of [forward, left, right]) check([...commands, step]);
    }
  }
  check([]);
});

it('막혔을 때만 도는 반복에 블록을 더 붙여서는 도착할 수 없어요', () => {
  // 검토에서 찾은 우회: 예전 규칙을 몇 번 돌린 뒤 "돌기, 앞으로"를 붙이면 두 번째 센서 없이 도착했어요.
  // 앞이 막혔을 때('예' 쪽)만 돌고 나머지는 앞으로만 가는 반복에
  // 블록을 앞뒤나 안에 더 붙여도 깃발에 닿지 않아야 해요.
  const d = blockData('ch3-p2-x1');
  const singles = [forward, left, right];
  const cmds = (n: number): Block[][] => n === 0 ? [[]] : cmds(n - 1).flatMap(rest => singles.map(s => [s, ...rest]));
  const ahead = (n: number): Block[] => Array.from({ length: n }, () => forward);
  const outside = (n: number): Block[][] => n === 0 ? [[]] : [
    ...singles.flatMap(s => outside(n - 1).map(rest => [s, ...rest])),
    ...(n >= 2 ? singles.flatMap(s => [2, 3, 4, 5, 6, 7, 8, 9].flatMap(times =>
      outside(n - 2).map(rest => [{ t: 'repeat', times, body: [s] } as Block, ...rest]))) : []),
  ];
  const spare = d.maxBlocks! - 2;
  let tried = 0;
  for (let extra = 0; extra <= spare; extra++)
    for (let a = 0; a <= extra; a++) for (let b = 0; a + b <= extra; b++) for (let p = 0; a + b + p <= extra; p++)
      for (let q = 0; a + b + p + q <= extra; q++) for (let y = 0; a + b + p + q + y <= extra; y++) {
        const no = ahead(extra - a - b - p - q - y);
        for (const before of outside(a)) for (const after of outside(b)) for (const yes of cmds(y))
          for (let times = 2; times <= 9; times++) {
            const loop: Block = { t: 'repeat', times, body: [...ahead(p), { t: 'if', cond: 'wallAhead', yes, no }, ...ahead(q)] };
            const program = [...before, loop, ...after];
            tried++;
            if (execute(d, program).outcome === 'success') throw Error(JSON.stringify(program));
          }
      }
  expect(tried).toBeGreaterThan(5_000);
});

function classifyData(id: string) {
  const m = getMission(id)!.mission;
  if (m.kind !== 'classify') throw Error(id);
  return m.data!;
}

function checkSort(id: string) {
  const d = classifyData(id);
  expect(d.mode).toBe('sort');
  expect(d.groups).toHaveLength(2);
  expect(d.cards).toHaveLength(6);
  expect(hasSortReasons(d)).toBe(true);
  const labels = allMissions().flatMap(({ mission: m }) =>
    m.kind === 'classify' && m.data?.mode === 'sort' && m.id !== id ? m.data.cards.map(c => c.label) : []);
  const answers = Object.fromEntries(d.cards.map(c => [c.id, c.group]));
  expect(Object.keys(answers)).toHaveLength(6);
  expect(new Set(d.cards.map(c => c.label)).size).toBe(6);
  expect(evaluateGroups(d, answers)).toBe(true);
  for (const g of d.groups) expect(d.cards.filter(c => c.group === g.id)).toHaveLength(3);
  for (const c of d.cards) {
    shortText(c.reason);
    expect(c.label).not.toContain('\n');
    expect([...c.label].length).toBeLessThanOrEqual(20);
    expect(labels).not.toContain(c.label);
    const other = d.groups.find(g => g.id !== c.group)!;
    expect(evaluateGroups(d, { ...answers, [c.id]: other.id })).toBe(false);
  }
}

it('항해 질문에 필요한 예보 세 장을 골라요', () => {
  checkSort('ch4-p1-x1');
  const d = classifyData('ch4-p1-x1');
  expect(d.cards.filter(c => c.group === 'need').map(c => c.id)).toEqual(['wind', 'waves', 'storm']);
});

it('기록에서 횟수·합계·차이는 읽을 수 있어요', () => {
  checkSort('ch4-p2-x1');
  const d = classifyData('ch4-p2-x1');
  expect(d.cards.filter(c => c.group === 'can').map(c => c.id)).toEqual(['most', 'total', 'difference']);
});

it('카드의 낱말이나 말끝만 보고는 묶음을 알 수 없어요', () => {
  const words = (label: string) => new Set(label.split(/\s+/));
  for (const id of ['ch4-p1-x1', 'ch4-p2-x1', 'ch5-p2-x1']) {
    const d = classifyData(id);
    for (const g of d.groups) {
      const mine = d.cards.filter(c => c.group === g.id), others = d.cards.filter(c => c.group !== g.id);
      // 한 묶음의 카드에 모두 든 낱말(예: '내일')은 다른 묶음 카드에도 있어야 해요.
      const shared = [...words(mine[0].label)].filter(w => mine.every(c => words(c.label).has(w)));
      for (const w of shared) expect(others.some(c => words(c.label).has(w)), `${id}: ${w}`).toBe(true);
      // 문장(~요)과 물음 꼴(~지)은 두 묶음에 같은 수로 나와요.
      for (const end of ['요', '지']) {
        expect(mine.filter(c => c.label.endsWith(end)).length, `${id}: ${g.id} ${end}`)
          .toBe(others.filter(c => c.label.endsWith(end)).length);
      }
    }
  }
});

it('몸통이 같은 두 그림은 맨 윗줄까지 각각 맞춰야 해요', () => {
  const d = classifyData('ch5-p1-x1');
  expect(d.mode).toBe('pixels');
  expect(d.groups).toEqual([]);
  expect(d.cards).toHaveLength(2);
  const [a, b] = d.cards;
  for (const c of d.cards) {
    expect(c.features).toHaveLength(5);
    for (const row of c.features) expect(row).toMatch(/^[01]{5}$/);
  }
  expect(a.features[0]).not.toBe(b.features[0]);
  expect(a.features.slice(1)).toEqual(b.features.slice(1));
  const apple = a.features.join(''), tomato = b.features.join('');
  expect(evaluatePixels(d, { [a.id]: apple, [b.id]: tomato })).toBe(true);
  for (const wrong of [{ [a.id]: apple }, { [b.id]: tomato }, { [a.id]: tomato, [b.id]: apple }])
    expect(evaluatePixels(d, wrong)).toBe(false);
});

it('여섯 이름표를 규칙으로 다시 읽으면 양방향 실수가 나와요', () => {
  checkSort('ch5-p2-x1');
  const errors = new Set<string>();
  for (const c of classifyData('ch5-p2-x1').cards) {
    const match = /^높이 ([1-37-9]), 점 ([1-37-9]) → (친구|장난꾸러기)$/.exec(c.label);
    expect(match).not.toBeNull();
    const [, h, spots, label] = match!;
    expect(Number(h) <= 3).toBe(Number(spots) <= 3);
    const expected = Number(h) <= 3 ? '친구' : '장난꾸러기';
    expect(c.group).toBe(expected === label ? 'right' : 'wrong');
    if (label !== expected) errors.add(expected);
  }
  expect(errors).toEqual(new Set(['친구', '장난꾸러기']));
});
