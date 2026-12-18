import { describe, expect, it, vi } from 'vitest';
import { MOBS } from '../src/data/rpg/mobs';
import { freshSave } from '../src/game/rpg/state';
import { BattleScene } from '../src/game/scenes/BattleScene';
import { TitleScene } from '../src/game/scenes/TitleScene';
import { TITLE_ZOOM, battleView, crispZoom } from '../src/game/screen';

// 테스트에는 화면이 없어서, 장면이 쓰는 Phaser의 이름만 흉내 내고 섬 옆면은 그리지 않아요.
vi.mock('phaser', () => ({
  default: { Scene: class {}, Scenes: { Events: { SHUTDOWN: 'shutdown' } }, Scale: { Events: { RESIZE: 'resize' } } },
}));
vi.mock('../src/game/iso/edgeArt', () => ({ drawEdges: () => undefined }));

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

/** 장면에 가짜 화면을 붙여요. 카메라는 Phaser처럼 왼쪽 위(scroll)를 기억해서, 너비만 바뀌면 보는 곳이 밀려나요. */
function attach(scene: object, width: number, height: number) {
  const scale = Object.assign(new FakeEvents(), { width, height });
  const events = new FakeEvents();
  const cam = { width, height, zoom: 1, scrollX: 0, scrollY: 0 };
  const camera = {
    setBackgroundColor: () => camera,
    setZoom: (zoom: number) => { cam.zoom = zoom; return camera; },
    centerOn: (x: number, y: number) => { cam.scrollX = x - cam.width / 2; cam.scrollY = y - cam.height / 2; return camera; },
  };
  Object.assign(scene, {
    scale, events, cameras: { main: camera }, add: { image, sprite: image },
    textures: { exists: () => true }, anims: { exists: () => true }, tweens: { add: () => undefined },
  });
  return {
    scale, events,
    /** 화면 한가운데에 보이는 곳과 배율 */
    view: () => ({ zoom: cam.zoom, x: cam.scrollX + cam.width / 2, y: cam.scrollY + cam.height / 2 }),
    resize: (w: number, h: number) => {
      Object.assign(scale, { width: w, height: h });
      Object.assign(cam, { width: w, height: h });
      scale.emit('resize');
    },
  };
}

const battle = (width: number, height: number) => {
  const scene = new BattleScene();
  const screen = attach(scene, width, height);
  scene.create({ mob: MOBS.fogJelly, save: freshSave('t'), floor: 'tile-dock' });
  return screen;
};
const title = (width: number, height: number) => {
  const scene = new TitleScene(() => undefined);
  const screen = attach(scene, width, height);
  scene.create();
  return screen;
};

const CHANGES = [
  [[820, 1180], [1180, 820]],
  [[1180, 820], [820, 1180]],
  [[1920, 1080], [1024, 768]],
  [[1024, 768], [390, 844]],
];

describe.each([['전투 경기장', battle], ['첫 화면 배경 섬', title]])('화면 크기가 바뀔 때: %s', (_name, open) => {
  it('태블릿을 돌리거나 창 크기를 바꿔도 새로 연 화면과 같은 자리에 와요', () => {
    for (const [from, to] of CHANGES) {
      const screen = open(from[0], from[1]);
      screen.resize(to[0], to[1]);
      expect(screen.view(), `${from.join('×')}에서 ${to.join('×')}`).toEqual(open(to[0], to[1]).view());
    }
  });

  it('장면이 끝나면 화면 크기 변경을 더 듣지 않아요', () => {
    const screen = open(1024, 768);
    expect(screen.scale.count('resize')).toBe(1);
    screen.events.emit('shutdown');
    expect(screen.scale.count('resize')).toBe(0);
  });
});

describe('새로 연 화면의 카메라', () => {
  it('전투는 경기장을, 첫 화면은 배경 섬을 가운데에 놓아요', () => {
    const { zoom, centerY } = battleView(820, 1180, 1);
    expect(battle(820, 1180).view()).toEqual({ zoom, x: 0, y: centerY });
    expect(title(820, 1180).view()).toEqual({ zoom: crispZoom(820, 1180, 1, TITLE_ZOOM), x: 0, y: 40 });
  });
});
