import Phaser from 'phaser';
import { app } from './game/app';
import { BattleScene } from './game/scenes/BattleScene';
import { BootScene } from './game/scenes/BootScene';
import { GalleryScene } from './game/scenes/GalleryScene';
import { canvasRatio, canvasSize, fitCanvas, watchCanvas } from './game/screen';
import { releaseStaleTouches, TOUCH_SLOTS } from './game/touchGuard';
import { TitleScene } from './game/scenes/TitleScene';
import { WorldScene } from './game/scenes/WorldScene';
import { MinigameHost } from './minigames/host';
import { MINIGAMES } from './minigames/registry';
import { MissionHost } from './missions/core/MissionHost';
import { CUSTOM, ENGINES } from './missions/registry';
import { portraitFor } from './ui/portraits';

app.ui.portrait = (who) => (app.state ? portraitFor(app.state.data, who) : '');
app.missions = new MissionHost(ENGINES, CUSTOM);
app.minigames = new MinigameHost(MINIGAMES);

// 개발 서버에서만: 브라우저 콘솔에서 게임 상태를 볼 수 있게 해요.
if (import.meta.env.DEV) Object.assign(window, { __app: app });

// 캔버스는 기기 픽셀 크기로 만들고 CSS로 창 크기에 맞춰요(화면 배율 125%·150%에서도 그림이 또렷해요).
// 창 크기가 잠깐 0이면 WebGL 프레임버퍼를 만들지 못해요(canvasSize가 최소 크기를 보장해요).
const ratio = canvasRatio();
const size = canvasSize(window.innerWidth, window.innerHeight, ratio);
export const titleReady = new Promise<TitleScene>((resolve) => {
  app.game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    // 이 게임은 오브젝트별 Pre FX를 쓰지 않아요. 부팅할 때 전용 렌더 타깃을 미리 만들지 않아요.
    disablePreFX: true,
    pixelArt: true,
    roundPixels: true,
    backgroundColor: '#1b1f2a',
    scale: { mode: Phaser.Scale.NONE, width: size.width, height: size.height, zoom: 1 / ratio },
    input: { activePointers: TOUCH_SLOTS },
    scene: [BootScene, new TitleScene(resolve), WorldScene, BattleScene, GalleryScene],
  });
  app.game.events.once(Phaser.Core.Events.READY, () => {
    fitCanvas(app.game);
    watchCanvas(app.game);
    // 뗀 신호를 놓친 터치 자리를 새 터치 전에 비워요(창의 capture 단계라 엔진보다 먼저 들어요).
    window.addEventListener(
      'touchstart',
      (e) => releaseStaleTouches(app.game.input.pointers, Array.from(e.touches, (t) => t.identifier)),
      { capture: true, passive: true },
    );
  });
});
