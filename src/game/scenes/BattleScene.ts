import Phaser from 'phaser';
import type { BattleCmd, MobAction, MobDef, SaveData } from '../../data/schema';
import { visibleHat } from '../rpg/look';
import { ITEMS } from '../../data/rpg/items';
import { ROBI_PARTS } from '../../data/rpg/robiParts';
import { ASSET_BY_KEY, MOB_FRAMES, originOf } from '../assets';
import { playSfx } from '../../fx/sfx';
import type { TickEvent } from '../battle/sim';
import { fitArt } from '../density';
import { isoToScreen } from '../iso/iso';
import { BATTLE_ZOOM, canvasRatio, crispZoom } from '../screen';
import { addShadow } from '../shadow';

export interface BattleSceneData {
  mob: MobDef;
  save: SaveData;
  floor: 'tile-grass' | 'tile-stone' | 'tile-wood' | 'tile-cave' | 'tile-sand' | 'tile-dock' | 'tile-lab' | 'tile-observatory' | 'tile-castle' | 'tile-room';
}

const wait = (scene: Phaser.Scene, ms: number) => new Promise<void>((r) => scene.time.delayedCall(ms, r));

/** 전투 연출만 맡아요(계산은 battle/sim.ts). 아이소 경기장 위에 플레이어·로비와 몹이 마주 서요. */
export class BattleScene extends Phaser.Scene {
  private hero: Phaser.GameObjects.Image[] = [];
  private robi: Phaser.GameObjects.Image[] = [];
  private mob!: Phaser.GameObjects.Sprite;
  private mobDef!: MobDef;
  private guardChain = 0;
  private heroPos = { x: 0, y: 0 };
  private mobPos = { x: 0, y: 0 };
  /** 2배 그림의 발밑 그림자(달려들기·물러서기를 따라가요) */
  private shadows: { img: Phaser.GameObjects.Image; owner: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite }[] = [];

  constructor() {
    super('Battle');
  }

  create(data: BattleSceneData): void {
    this.mobDef = data.mob;
    this.guardChain = 0;
    this.events.on('round-complete', this.roundComplete, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.events.off('round-complete', this.roundComplete, this));
    this.shadows = [];
    const cam = this.cameras.main;
    cam.setBackgroundColor('#1b1f2a');
    // 위 막대(약 70px)와 아래 카드 패널(약 340px) 사이의 빈 곳에 경기장을 놓아요.
    // 막대·패널은 CSS 픽셀이고 캔버스는 기기 픽셀이라 화면 배율을 곱해요.
    const { width, height } = this.scale;
    const r = canvasRatio();
    const avail = Math.max(120 * r, height - 340 * r);
    const zoom = crispZoom(width, avail, r, BATTLE_ZOOM);
    cam.setZoom(zoom);
    const targetY = 70 * r + avail / 2;
    cam.centerOn(0, 36 + (height / 2 - targetY) / zoom);

    for (let y = -1; y <= 5; y++) {
      for (let x = -1; x <= 5; x++) {
        const p = isoToScreen(x, y);
        const edge = x < 0 || y < 0 || x > 4 || y > 4;
        fitArt(this.add.image(p.x, p.y, data.floor, 0)).setDepth(-1000 + p.y).setAlpha(edge ? 0.35 : 1);
      }
    }
    // 플레이어는 왼쪽 아래, 몹은 오른쪽 위에 서요.
    this.heroPos = isoToScreen(1, 3);
    this.mobPos = isoToScreen(3, 1);
    const robiPos = isoToScreen(0, 3);

    const stand = (key: string, pos: { x: number; y: number }, frame = 0, flip = false) => {
      const spec = ASSET_BY_KEY.get(key);
      const o = spec ? originOf(spec) : { x: 0.5, y: 0.9 };
      return fitArt(this.add.image(pos.x, pos.y, key, frame)).setOrigin(o.x, o.y).setFlipX(flip).setDepth(pos.y + 10);
    };
    this.hero = [stand('char-player', this.heroPos, 0)];
    for (const slot of ['hat', 'tool'] as const) {
      const id = data.save.equipment[slot];
      const overlay = slot === 'hat' ? visibleHat(data.save) : id ? ITEMS[id]?.overlay : undefined;
      if (overlay) this.hero.push(stand(overlay, this.heroPos, 0).setDepth(this.heroPos.y + 11));
    }
    this.robi = [stand('char-robi', robiPos, 0)];
    for (const id of data.save.robiParts) {
      const overlay = ROBI_PARTS[id]?.overlay;
      if (overlay && this.textures.exists(overlay)) this.robi.push(stand(overlay, robiPos, 0).setDepth(robiPos.y + 11));
    }
    const mobSpec = ASSET_BY_KEY.get(data.mob.sprite);
    const mo = mobSpec ? originOf(mobSpec) : { x: 0.5, y: 0.9 };
    this.mob = fitArt(this.add.sprite(this.mobPos.x, this.mobPos.y, data.mob.sprite, 0)).setOrigin(mo.x, mo.y).setDepth(this.mobPos.y + 10);
    const animKey = `${data.mob.sprite}-idle`;
    if (!this.anims.exists(animKey)) {
      this.anims.create({ key: animKey, frames: MOB_FRAMES.idle.map((f) => ({ key: data.mob.sprite, frame: f })), frameRate: 2, repeat: -1 });
    }
    this.mob.play(animKey);
    for (const [owner, key] of [
      [this.hero[0], 'char-player'],
      [this.robi[0], 'char-robi'],
      [this.mob, data.mob.sprite],
    ] as const) {
      const img = addShadow(this, key, owner.x, owner.y);
      if (img) this.shadows.push({ img, owner });
    }
  }

  update(): void {
    for (const s of this.shadows) s.img.setPosition(s.owner.x, s.owner.y).setVisible(s.owner.visible);
  }

  private get reducedMotion(): boolean {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  private roundComplete(ticks: readonly TickEvent[]): void {
    // 몹이 한 번이라도 덤벼든 실행에서 하나도 다치지 않았을 때만이에요(쉬기·힘 모으기만 한 실행은 빼요).
    const attacked = ticks.some(t => t.mobAction === 'attack' || t.mobAction === 'smash');
    if (attacked && ticks.every(t => t.taken === 0)) {
      this.floatText('완벽!', 0, this.heroPos.y + 20, '#ffdc69', 13);
    }
  }

  private celebrate(x: number, y: number, large = false): void {
    if (this.reducedMotion) return;
    const count = large ? 10 : 7;
    for (let i = 0; i < count; i++) {
      const angle = i * Math.PI * 2 / count;
      const star = fitArt(this.add.image(x + Math.cos(angle) * 9, y + Math.sin(angle) * 7, 'fx-sparkle', i % 4)).setDepth(5001);
      if (large) star.setScale(star.scale * 1.5);
      this.tweens.add({ targets: star, x: x + Math.cos(angle) * (large ? 30 : 23),
        y: y + Math.sin(angle) * (large ? 23 : 18), alpha: 0, duration: 320,
        ease: 'Quad.easeOut', onComplete: () => star.destroy() });
    }
  }

  private fx(key: string, x: number, y: number, frames: number): Promise<void> {
    if (this.reducedMotion) return wait(this, frames * 60);
    if (!this.textures.exists(key)) return Promise.resolve();
    const img = fitArt(this.add.image(x, y, key, 0)).setDepth(5000);
    if (key === 'fx-heal') this.tweens.add({ targets: img, y: y - 8, duration: frames * 60 });
    if (key === 'fx-guard') this.tweens.add({ targets: img, scale: img.scale * 1.12, duration: 90, yoyo: true });
    return new Promise((resolve) => {
      let f = 0;
      const timer = this.time.addEvent({
        delay: 60,
        repeat: frames - 1,
        callback: () => {
          f++;
          if (f >= frames) {
            timer.remove();
            img.destroy();
            resolve();
          } else img.setFrame(f);
        },
      });
    });
  }

  private recoil(targets: Phaser.GameObjects.GameObject[]): Promise<void> {
    if (this.reducedMotion) return Promise.resolve();
    return new Promise(resolve => this.tweens.add({ targets, x: '+=2', duration: 40,
      yoyo: true, repeat: 1, onComplete: () => resolve() }));
  }

  private lunge(targets: Phaser.GameObjects.GameObject[], dx: number, dy: number): Promise<void> {
    if (this.reducedMotion) return Promise.resolve();
    return new Promise((resolve) =>
      this.tweens.add({ targets, x: `+=${dx}`, y: `+=${dy}`, duration: 110, yoyo: true, ease: 'Quad.easeOut', onComplete: () => resolve() }),
    );
  }

  private floatText(text: string, x: number, y: number, color: string, size = 10): void {
    const t = this.add
      .text(x, y, text, { fontFamily: 'Jua, sans-serif', fontSize: `${size}px`, color, stroke: '#000000', strokeThickness: 2 })
      .setOrigin(0.5, 1)
      .setDepth(6000)
      .setResolution(4);
    if (this.reducedMotion) {
      this.time.delayedCall(650, () => t.destroy());
      return;
    }
    this.tweens.add({ targets: t, y: y - 14, alpha: 0, duration: 900, ease: 'Quad.easeOut', onComplete: () => t.destroy() });
  }

  async playerAct(card: BattleCmd, dealt: number, blocked: boolean, healed: number): Promise<void> {
    const top = this.heroPos.y - 22;
    if (card === 'attack') {
      await this.lunge(this.hero, 10, 0);
      if (blocked) {
        await this.fx('fx-guard', this.mobPos.x, this.mobPos.y - 14, 3);
        this.floatText('막혔어요', this.mobPos.x, this.mobPos.y - 26, '#a8dcff');
      } else {
        this.mob.stop().setFrame(MOB_FRAMES.hit);
        await Promise.all([this.fx('fx-hit', this.mobPos.x, this.mobPos.y - 12, 3), this.recoil([this.mob])]);
        this.floatText(`-${dealt}`, this.mobPos.x, this.mobPos.y - 26, '#ff9a8f');
        this.mob.play(`${this.mobDef.sprite}-idle`);
      }
    } else if (card === 'guard') {
      await this.fx('fx-guard', this.heroPos.x, this.heroPos.y - 12, 3);
    } else if (card === 'heal') {
      await this.fx('fx-heal', this.heroPos.x, top, 4);
      this.floatText(`+${healed}`, this.heroPos.x, top - 6, '#9be79b');
    } else {
      await wait(this, 200);
    }
  }

  async mobAct(action: MobAction, taken: number, guarded: boolean, mobHealed: number): Promise<void> {
    if (action === 'attack' || action === 'smash') {
      await this.lunge([this.mob], -10, 0);
      if (guarded) {
        await this.fx('fx-guard', this.heroPos.x, this.heroPos.y - 12, 3);
        this.guardChain++;
        if (action === 'smash') this.celebrate(this.heroPos.x, this.heroPos.y - 12, true);
        if (this.guardChain >= 2) {
          this.floatText(`연속 막기 ×${this.guardChain}`, -18, this.heroPos.y - 26, '#8ff3ff', 12);
          playSfx('combo');
        } else {
          this.floatText('막았어요!', this.heroPos.x, this.heroPos.y - 26, '#a8dcff');
        }
      } else {
        this.guardChain = 0;
        if (!this.reducedMotion) this.cameras.main.shake(action === 'smash' ? 150 : 90, action === 'smash' ? 0.004 : 0.002);
        await Promise.all([this.fx('fx-hit', this.heroPos.x, this.heroPos.y - 12, 3), this.recoil(this.hero)]);
        this.floatText(`-${taken}`, this.heroPos.x, this.heroPos.y - 26, '#ff9a8f');
      }
    } else if (action === 'charge') {
      this.mob.setTint(0xfff1a8);
      await wait(this, 320);
      this.mob.clearTint();
    } else if (action === 'heal') {
      await this.fx('fx-heal', this.mobPos.x, this.mobPos.y - 16, 4);
      if (mobHealed) this.floatText(`+${mobHealed}`, this.mobPos.x, this.mobPos.y - 28, '#9be79b');
    } else if (action === 'guard') {
      await this.fx('fx-guard', this.mobPos.x, this.mobPos.y - 14, 3);
    } else {
      await wait(this, 250);
    }
  }

  async purify(): Promise<void> {
    this.mob.stop().clearTint().setFrame(MOB_FRAMES.purified);
    this.celebrate(this.mobPos.x, this.mobPos.y - 20);
    this.floatText('친구가 됐어요!', this.mobPos.x, this.mobPos.y - 32, '#d6e69a');
    await this.fx('fx-purify', this.mobPos.x, this.mobPos.y - 14, 6);
  }

  async faint(): Promise<void> {
    this.floatText('잠깐 쉬어요', this.heroPos.x, this.heroPos.y - 24, '#c7d6dc');
    await new Promise<void>((r) => this.tweens.add({ targets: this.hero, alpha: 0.65,
      y: this.reducedMotion ? this.heroPos.y : this.heroPos.y + 3, duration: 400, onComplete: () => r() }));
  }
}
