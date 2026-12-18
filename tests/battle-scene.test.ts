import { describe, expect, it, vi } from 'vitest';
import { MOBS } from '../src/data/rpg/mobs';
import { freshSave } from '../src/game/rpg/state';
import { BattleScene } from '../src/game/scenes/BattleScene';
import { battleView } from '../src/game/screen';

// 테스트에는 화면이 없어서, 전투 장면이 쓰는 Phaser의 이름만 흉내 내요.
vi.mock('phaser', () => ({
  default: { Scene: class {}, Scenes: { Events: { SHUTDOWN: 'shutdown' } }, Scale: { Events: { RESIZE: 'resize' } } },
}));

type Listener = (...args: unknown[]) => void;

/** 듣기·그만 듣기·알리기만 있는 작은 이벤트 창구 */
class FakeEvents {
  private list: { name: string; fn: Listener; self: unknown }[] = [];
  on(name: string, fn: Listener, self?: unknown): this {
    this.list.push({ name, fn, self });
    return this;
  }
  once(name: string, fn: Listener, self?: unknown): this {
    return this.on(name, fn, self);
  }
  off(name: string, fn: Listener): this {
    this.list = this.list.filter((l) => l.name !== name || l.fn !== fn);
    return this;
  }
  emit(name: string): void {
    for (const l of [...this.list]) if (l.name === name) l.fn.call(l.self);
  }
  count(name: string): number {
    return this.list.filter((l) => l.name === name).length;
  }
}

/** 무엇을 불러도 자기 자신을 돌려주는 그림 */
const image = (x: number, y: number, key: string) => {
  const img = { x, y, visible: true, texture: { key } };
  const self = () => img;
  return Object.assign(img, {
    setScale: self, setDepth: self, setAlpha: self, setOrigin: self, setFlipX: self, setPosition: self, setVisible: self, play: self,
  });
};

function startBattle(width: number, height: number) {
  const scene = new BattleScene();
  const scale = Object.assign(new FakeEvents(), { width, height });
  const events = new FakeEvents();
  const view = { zoom: 0, x: NaN, centerY: NaN };
  const camera = {
    setBackgroundColor: () => camera,
    setZoom: (zoom: number) => { view.zoom = zoom; return camera; },
    centerOn: (x: number, y: number) => { view.x = x; view.centerY = y; return camera; },
  };
  Object.assign(scene, {
    scale, events, cameras: { main: camera }, add: { image, sprite: image }, textures: { exists: () => true }, anims: { exists: () => true },
  });
  scene.create({ mob: MOBS.fogJelly, save: freshSave('t'), floor: 'tile-dock' });
  return { scale, events, view };
}

describe('전투 화면: 화면 크기가 바뀔 때', () => {
  it('전투 중에 태블릿을 돌려도 새로 시작한 전투와 같은 자리에 경기장이 와요', () => {
    for (const [from, to] of [[[820, 1180], [1180, 820]], [[1180, 820], [820, 1180]], [[1920, 1080], [1024, 768]], [[1024, 768], [390, 844]]]) {
      const b = startBattle(from[0], from[1]);
      expect(b.view).toEqual({ x: 0, ...battleView(from[0], from[1], 1) });
      [b.scale.width, b.scale.height] = to;
      b.scale.emit('resize');
      expect(b.view).toEqual(startBattle(to[0], to[1]).view);
      expect(b.view).not.toEqual({ x: 0, ...battleView(from[0], from[1], 1) });
    }
  });

  it('전투가 끝나면 화면 크기 변경을 더 듣지 않아요', () => {
    const b = startBattle(1024, 768);
    expect(b.scale.count('resize')).toBe(1);
    b.events.emit('shutdown');
    expect(b.scale.count('resize')).toBe(0);
    expect(b.events.count('round-complete')).toBe(0);
  });
});
