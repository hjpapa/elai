import Phaser from 'phaser';
import type { SaveData } from '../../data/schema';
import { DEFAULT_VOLUME, playMusic, setSoundEnabled, setVolume } from '../../fx/sfx';
import { startRemoteSync, type ClassLink } from '../../services/remote';
import { initAutosave } from '../../services/save';
import { Hud } from '../../ui/hud';
import { app } from '../app';
import { ASSET_BY_KEY, originOf } from '../assets';
import { fitArt } from '../density';
import { drawEdges } from '../iso/edgeArt';
import { edgeFaces } from '../iso/edges';
import { isoToScreen } from '../iso/iso';
import type { Cell } from '../iso/mapRuntime';
import { GameState } from '../rpg/state';
import { TITLE_ZOOM, canvasRatio, crispZoom } from '../screen';
import { addShadow } from '../shadow';

/** 제목 배경을 그린 뒤 준비된 게임으로 학생을 데려가요. */
export class TitleScene extends Phaser.Scene {
  constructor(private readonly ready: (scene: TitleScene) => void) {
    super('Title');
  }

  create(): void {
    playMusic('title');
    this.drawIsland();
    // 화면을 돌리거나 창 크기를 바꿔도 섬이 로그인 상자 뒤에 있게 카메라를 다시 맞춰요.
    this.scale.on(Phaser.Scale.Events.RESIZE, this.fitCamera, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.scale.off(Phaser.Scale.Events.RESIZE, this.fitCamera, this));
    this.ready(this);
  }

  private fitCamera(): void {
    this.cameras.main.setZoom(crispZoom(this.scale.width, this.scale.height, canvasRatio(), TITLE_ZOOM)).centerOn(0, 40);
  }

  private drawIsland(): void {
    this.cameras.main.setBackgroundColor('#1b1f2a');
    this.fitCamera();
    const R = 3;
    const cells: Cell[][] = [];
    for (let y = -R; y <= R; y++) {
      const row: Cell[] = [];
      for (let x = -R; x <= R; x++) {
        if (Math.abs(x) + Math.abs(y) > R + 1) {
          row.push({ kind: 'void' });
          continue;
        }
        const p = isoToScreen(x + R, y + R);
        const kind = x === 0 ? 'path' : (x * 7 + y * 3) % 5 === 0 ? 'flower' : 'grass';
        row.push({ kind });
        fitArt(this.add.image(p.x, p.y, `tile-${kind}`, 0)).setDepth(-1000 + p.y);
      }
      cells.push(row);
    }
    drawEdges(this, edgeFaces(cells), { x: 0, y: 0 }, -1001);
    const stand = (key: string, tx: number, ty: number, frame = 0) => {
      const spec = ASSET_BY_KEY.get(key);
      const o = spec ? originOf(spec) : { x: 0.5, y: 0.9 };
      const p = isoToScreen(tx + R, ty + R);
      addShadow(this, key, p.x, p.y);
      return fitArt(this.add.image(p.x, p.y, key, frame)).setOrigin(o.x, o.y).setDepth((tx + ty) * 10 + 50);
    };
    stand('prop-tree', -2, -1);
    stand('prop-pine', 2, -2);
    stand('prop-house', -1, -3, 1);
    stand('char-player', 0, 1);
    stand('char-robi', 1, 1);
    const slime = stand('mob-vine-slime', 2, 2);
    this.tweens.add({ targets: slime, y: slime.y - 3, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  begin(save: SaveData, link: ClassLink | null, hasFreshUnlocks = false): void {
    app.classLink = link;
    app.state = new GameState(save);
    setSoundEnabled(save.settings.sound);
    setVolume(save.settings.volume ?? DEFAULT_VOLUME);
    initAutosave(app.state, link ? startRemoteSync(app.state, link) : undefined);
    app.hud = new Hud();
    const { map, x, y } = save.location;
    this.scene.start('World', { map, at: { x, y }, hasFreshUnlocks });
  }
}
