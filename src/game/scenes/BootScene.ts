import Phaser from 'phaser';
import { initIcons } from '../../ui/icons';
import { applySkin } from '../../ui/skin';
import { ASSETS, ASSET_BY_KEY, type Manifest } from '../assets';
import { setDensity } from '../density';
import { canvasRatio } from '../screen';
import { makePlaceholders } from '../textures/placeholders';

const ATLAS_KEY = 'elai-atlas';

/** 프레임 좌표만 소유하고 픽셀과 GPU 텍스처는 원본 아틀라스와 공유해요. */
class AtlasSheet extends Phaser.Textures.Texture {
  constructor(manager: Phaser.Textures.TextureManager, key: string, strip: Phaser.Textures.Frame,
    width: number, height: number, count: number) {
    super(manager, key, []);
    this.source.push(strip.source);
    this.add('__BASE', 0, strip.cutX, strip.cutY, strip.cutWidth, strip.cutHeight);
    for (let i = 0; i < count; i++) this.add(i, 0, strip.cutX + i * width, strip.cutY, width, height);
  }

  override destroy(): void {
    // 공유한 소스는 원본 아틀라스가 해제해요.
    this.source.length = 0;
    super.destroy();
  }
}

/** 매니페스트의 그림을 읽고, 없는 그림은 임시 그림으로 채운 뒤 다음 장면으로 가요. */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create(): void {
    const label = this.add
      .text(this.scale.width / 2, this.scale.height / 2, '섬으로 가는 중… 0%', { fontFamily: 'Jua, sans-serif', fontSize: `${Math.round(22 * canvasRatio())}px`, color: '#f6f2e7' })
      .setOrigin(0.5);
    this.load.on(Phaser.Loader.Events.PROGRESS, (p: number) => label.setText(`섬으로 가는 중… ${Math.round(p * 100)}%`));

    void this.loadManifest().then((manifest) => {
      // 고해상도 그림(density 2)은 프레임을 2배 크기로 잘라요. 그릴 때는 density.ts가 반으로 줄여요.
      const density = new Map((manifest?.assets ?? []).map((e) => [e.key, e.density === 2 ? 2 : 1]));
      if (manifest?.atlas) {
        // 한 장으로 묶은 그림: 키마다 가로 띠를 잘라 스프라이트 시트로 만들어요.
        this.load.atlas(ATLAS_KEY, `assets/${manifest.atlas.image}`, `assets/${manifest.atlas.data}`);
        this.load.once(Phaser.Loader.Events.COMPLETE, () => {
          const atlas = this.textures.exists(ATLAS_KEY) ? this.textures.get(ATLAS_KEY) : null;
          for (const spec of ASSETS) {
            if (!atlas?.has(spec.key) || this.textures.exists(spec.key)) continue;
            const d = density.get(spec.key) ?? 1;
            const sheet = new AtlasSheet(this.textures, spec.key, atlas.get(spec.key), spec.w * d, spec.h * d, spec.frames);
            Object.assign(this.textures.list, { [spec.key]: sheet });
            this.textures.emit(Phaser.Textures.Events.ADD, spec.key, sheet);
            this.textures.emit(Phaser.Textures.Events.ADD_KEY + spec.key, sheet);
            setDensity(spec.key, d);
          }
          this.finish();
        });
        this.load.start();
        return;
      }
      const entries = manifest?.assets.filter((e) => ASSET_BY_KEY.has(e.key)) ?? [];
      if (entries.length === 0) {
        this.finish();
        return;
      }
      for (const e of entries) {
        const spec = ASSET_BY_KEY.get(e.key)!;
        const d = density.get(e.key) ?? 1;
        // 프레임이 하나여도 spritesheet로 읽어서 어디서나 프레임 0을 쓸 수 있게 해요.
        this.load.spritesheet(e.key, `assets/${e.file}`, { frameWidth: spec.w * d, frameHeight: spec.h * d });
        setDensity(e.key, d);
      }
      this.load.once(Phaser.Loader.Events.COMPLETE, () => this.finish());
      this.load.start();
    });
  }

  private async loadManifest(): Promise<Manifest | null> {
    try {
      const res = await fetch('assets/manifest.json', { cache: 'no-cache' });
      if (!res.ok) return null;
      const data = (await res.json()) as Manifest;
      return Array.isArray(data.assets) ? data : null;
    } catch {
      // 아직 그림이 없으면(개발 서버가 index.html을 돌려주는 경우 포함) 임시 그림만 써요.
      return null;
    }
  }

  private finish(): void {
    makePlaceholders(this);
    initIcons(this.textures);
    applySkin(this.textures);
    const next = new URLSearchParams(location.search).has('gallery') ? 'Gallery' : 'Title';
    this.scene.start(next);
  }
}
