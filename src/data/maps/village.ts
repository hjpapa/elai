import type { MapDef } from '../schema';
import { BASE_GLYPHS, BASE_LEGEND, Painter } from './paint';

const p = new Painter(26, 22, '.');
p.scatter(',', 26, 11);
p.border('P');
p.rect(22, 0, 23, 21, '~'); // 동쪽 강
p.vline(12, 4, 20, '='); // 큰길
p.hline(5, 21, 10, '='); // 가로길
p.vline(5, 1, 10, '='); // 숲 입구 길
p.hline(12, 17, 4, '='); // 공방 체험 천막 길
p.rect(10, 8, 14, 12, 's'); // 광장
p.dots([{ x: 22, y: 10 }, { x: 23, y: 10 }], 'B').set(24, 10, '=');
// 연습장
p.hline(2, 8, 15, 'f').vline(2, 16, 19, 'f').rect(3, 16, 7, 19, '=').hline(8, 11, 17, '=');
p.dots(
  [
    { x: 3, y: 3 },
    { x: 9, y: 3 },
    { x: 3, y: 8 },
    { x: 20, y: 2 },
    { x: 16, y: 17 },
    { x: 20, y: 18 },
    { x: 3, y: 12 },
    { x: 9, y: 19 },
    { x: 21, y: 12 },
  ],
  'T',
);
p.dots(
  [
    { x: 7, y: 8 },
    { x: 17, y: 9 },
    { x: 15, y: 15 },
    { x: 21, y: 6 },
    { x: 2, y: 5 },
  ],
  'b',
);

/**
 * 전망 언덕(2.5D 높낮이): 숲 입구 오른쪽의 낮은 언덕. 둘레에서 반 단씩 걸어 올라가요(숫자 하나 = 반 단, 4px).
 * 앞쪽 가운데는 가팔라서 옆으로 돌아 올라가요. 꼭대기에 표지판이 있어요.
 */
const hp = new Painter(26, 22, '0');
hp.rect(8, 1, 13, 3, '1');
hp.rect(9, 1, 12, 2, '2').rect(10, 3, 11, 3, '2');
hp.rect(10, 1, 11, 2, '3');

const restored = { flag: 'village-restore-1' };
const broken = { notFlag: 'village-restore-1' };

export const village: MapDef = {
  id: 'village',
  name: '코딩 마을',
  theme: 'village',
  chapter: 'ch0',
  rows: p.rows(),
  heights: hp.rows(),
  legend: { ...BASE_LEGEND },
  glyphs: { ...BASE_GLYPHS },
  spawn: { x: 12, y: 16 },
  checkpoint: { map: 'village', at: { x: 12, y: 16 } },
  objects: [
    { id: 'restore-crystal-a', type: 'prop', at: { x: 10, y: 8 }, sprite: 'prop-crystal', when: { flag: 'village-restore-2' } },
    { id: 'restore-crystal-b', type: 'prop', at: { x: 14, y: 12 }, sprite: 'prop-crystal', frame: 1, when: { flag: 'village-restore-2' } },
    { id: 'to-ch3', type: 'portal', at: { x: 19, y: 19 }, to: { map: 'desert', at: { x: 2, y: 13 } }, label: '갈림길 사막', open: { flag: 'ch2-clear' }, lockedText: '2장을 끝내면\n사막으로 갈 수 있어요.', sprite: 'prop-gate' },
    { id: 'restore-signal', type: 'prop', at: { x: 14, y: 8 }, sprite: 'prop-signal', frame: 1, when: { flag: 'village-restore-3' } },
    { id: 'to-ch4', type: 'portal', at: { x: 17, y: 19 }, to: { map: 'harbor', at: { x: 2, y: 13 } }, label: '데이터 항구', open: { flag: 'ch3-clear' }, lockedText: '3장을 마치면\n항구로 갈 수 있어요.', sprite: 'prop-gate' },
    { id: 'restore-buoy', type: 'prop', at: { x: 14, y: 9 }, sprite: 'prop-buoy', frame: 1, when: { flag: 'village-restore-4' } },
    { id: 'to-ch5', type: 'portal', at: { x: 15, y: 19 }, to: { map: 'lab', at: { x: 2, y: 11 } }, label: '인식의 연구소', open: { flag: 'ch4-clear' }, lockedText: '4장을 마치면\n연구소로 갈 수 있어요.', sprite: 'prop-gate' },
    { id: 'restore-scope', type: 'prop', at: { x: 10, y: 12 }, sprite: 'prop-microscope', when: { flag: 'village-restore-5' } },
    { id: 'to-ch6', type: 'portal', at: { x: 13, y: 19 }, to: { map: 'observatory', at: { x: 2, y: 13 } }, label: '길잡이 천문대', open: { flag: 'ch5-clear' }, lockedText: '5장을 마치면\n천문대로 갈 수 있어요.', sprite: 'prop-gate' },
    { id: 'restore-star', type: 'prop', at: { x: 10, y: 9 }, sprite: 'prop-starlamp', frame: 1, when: { flag: 'village-restore-6' } },
    { id: 'to-ch7', type: 'portal', at: { x: 11, y: 19 }, to: { map: 'workshop', at: { x: 2, y: 13 } }, label: '프롬프트 공방', open: { flag: 'ch6-clear' }, lockedText: '6장을 마치면\n공방 전체를 탐험할 수 있어요.', sprite: 'prop-gate' },
    { id: 'restore-easel', type: 'prop', at: { x: 14, y: 11 }, sprite: 'prop-easel', when: { flag: 'village-restore-7' } },
    { id: 'to-ch8', type: 'portal', at: { x: 9, y: 20 }, to: { map: 'castle', at: { x: 2, y: 13 } }, label: '윤리의 성', open: { flag: 'ch7-clear' }, lockedText: '7장을 마치면\n윤리의 성으로 갈 수 있어요.', sprite: 'prop-gate' },
    { id: 'restore-banner', type: 'prop', at: { x: 10, y: 10 }, sprite: 'prop-banner', when: { flag: 'village-restore-8' } },
    // 마을 불빛 가게: 처음부터 열려 있어요(1장을 건너뛴 5~6학년도 들어가요). 놀이 판은 장마다 열려요.
    { id: 'to-lightshop', type: 'portal', at: { x: 8, y: 6 }, to: { map: 'lightshop', at: { x: 6, y: 6 } }, label: '마을 불빛 가게', sprite: 'prop-light-shop' },
    // 마을 택배소: 1장을 끝내 마을이 고쳐지면(village-restore-1) 문이 열려요. 그 전에는 낡은 모습이에요.
    {
      id: 'to-parcel',
      type: 'portal',
      at: { x: 16, y: 7 },
      to: { map: 'parcel', at: { x: 6, y: 6 } },
      label: '마을 택배소',
      open: { flag: 'village-restore-1' },
      lockedText: '택배소는 아직 고치는 중이에요.\n1장을 끝내면 마을이 고쳐져요.',
      sprite: 'prop-parcel-office',
    },
    // 마을 지도방: 처음부터 열려 있어요(1~2판은 화살표만 써요). 물결 판은 6장 '물결 탐색' 뒤에 열려요.
    { id: 'to-maproom', type: 'portal', at: { x: 8, y: 13 }, to: { map: 'maproom', at: { x: 6, y: 6 } }, label: '마을 지도방', sprite: 'prop-route-house' },
    // 마을 빵집: 처음부터 열려 있어요(1~2판은 두세 칸 주문서). 7장 주문서 판은 7장 미션 뒤에 열려요.
    { id: 'to-bakery', type: 'portal', at: { x: 16, y: 13 }, to: { map: 'bakery', at: { x: 6, y: 6 } }, label: '마을 빵집', sprite: 'prop-bakery' },
    // 마을 과일 가게: 처음부터 열려 있어요(1~2판은 예시 고르기·이름표 고치기). 나머지 판은 5·6·8장 뒤에 열려요.
    { id: 'to-fruitshop', type: 'portal', at: { x: 19, y: 13 }, to: { map: 'fruitshop', at: { x: 6, y: 6 } }, label: '마을 과일 가게', sprite: 'prop-fruit-shop' },
    { id: 'to-mazeroom', type: 'portal', at: { x: 21, y: 16 }, to: { map: 'mazeroom', at: { x: 6, y: 6 } }, label: '마을 미로 공작소', sprite: 'prop-maze-house' },
    // 마을 공방: 집 칸으로 걸어 들어가면 공방 안(실내 맵)으로 가요.
    { id: 'to-workroom', type: 'portal', at: { x: 19, y: 7 }, to: { map: 'workroom', at: { x: 6, y: 6 } }, label: '마을 공방', sprite: 'prop-workshop' },
    { id: 'fountain-dry', type: 'prop', at: { x: 12, y: 10 }, sprite: 'prop-fountain', frame: 0, solid: true, when: broken },
    { id: 'fountain-on', type: 'prop', at: { x: 12, y: 10 }, sprite: 'prop-fountain', frame: 1, solid: true, when: restored },
    { id: 'lamp-1', type: 'prop', at: { x: 11, y: 7 }, sprite: 'prop-lamp', solid: true },
    { id: 'lamp-2', type: 'prop', at: { x: 13, y: 7 }, sprite: 'prop-lamp', solid: true },
    { id: 'lamp-3', type: 'prop', at: { x: 11, y: 13 }, sprite: 'prop-lamp', solid: true },
    { id: 'lamp-4', type: 'prop', at: { x: 13, y: 13 }, sprite: 'prop-lamp', solid: true },
    { id: 'booth', type: 'prop', at: { x: 18, y: 3 }, sprite: 'prop-booth', solid: true },
    { id: 'bridge-broken-1', type: 'prop', at: { x: 22, y: 10 }, sprite: 'prop-bridge-broken', solid: true, when: broken },
    { id: 'bridge-broken-2', type: 'prop', at: { x: 23, y: 10 }, sprite: 'prop-bridge-broken', solid: true, when: broken },

    {
      id: 'elder',
      type: 'npc',
      at: { x: 10, y: 11 },
      npc: 'elder',
      missions: ['ch0-m1', 'ch0-m4'],
      talk: ['작은 기계도 저마다 할 일이 있어요.\n함께 고치면 마을이 환해질 거예요.', '할 일을 하나씩 정해 봐요.\n순서가 보이면 시작하기 쉬워요.', '막히면 잠깐 쉬어도 괜찮아요.\n다시 살피면 새 길이 보여요.'],
    },
    { id: 'robi-npc', type: 'npc', at: { x: 19, y: 9 }, npc: 'robi', missions: ['ch0-m2', 'ch0-m3'], when: { notMission: 'ch0-m3' } },
    { id: 'dummy', type: 'npc', at: { x: 5, y: 18 }, npc: 'dummy', missions: ['ch0-m5'], talk: ['삐빅! 연습은 언제든 환영해요.\n먼저 다음 행동 그림을 살펴봐요.', '번개는 힘을 모으는 표시예요.\n다음 칸에 막기를 놓아 봐요.', '틀려도 괜찮아요.\n카드 순서를 고쳐 다시 해 봐요.'] },
    {
      id: 'zen',
      type: 'npc',
      at: { x: 18, y: 4 },
      npc: 'zen',
      missions: ['ch7-p2-m1', 'ch7-p2-m2'],
      talk: ['저는 주문서를 읽는 젠이에요.\n부탁할 일을 또렷하게 알려 줘요.', '좋은 답인지 함께 살펴봐요.\n제 답에도 틀린 곳이 있을 수 있어요.', '순서를 적으면 부탁도 쉬워져요.\n무엇을 먼저 할지 알려 줘요.'],
      when: { mission: 'ch0-m1' },
    },
    { id: 'chest-village', type: 'chest', at: { x: 3, y: 4 }, reward: { xp: 3, coins: 5, items: [{ id: 'apple', qty: 1 }] } },
    { id: 'haru-shop', type: 'npc', at: { x: 3, y: 10 }, npc: 'explorer', shop: true, when: { mission: 'ch0-m5' }, talk: ['필요한 걸 함께 골라 봐요.'] },
    { id: 'haru-stand', type: 'prop', at: { x: 2, y: 10 }, sprite: 'prop-fruit-stand', solid: true, when: { mission: 'ch0-m5' } },
    // 마을 꾸미기: 길 위를 피해 놓고, 건물과 나무에 가려지지 않는 칸을 써요.
    { id: 'challenge-board', type: 'board', at: { x: 9, y: 11 }, sprite: 'prop-challenge-board' },
    { id: 'decor-flower-arch', type: 'prop', at: { x: 9, y: 16 }, sprite: 'prop-flower-arch', solid: true, when: { flag: 'decor:flowerArch' } },
    { id: 'decor-rainbow-pond', type: 'prop', at: { x: 15, y: 17 }, sprite: 'prop-rainbow-pond', solid: true, when: { flag: 'decor:rainbowPond' } },
    { id: 'decor-robi-statue', type: 'prop', at: { x: 14, y: 13 }, sprite: 'prop-robi-statue', solid: true, when: { flag: 'decor:robiStatue' } },
    { id: 'decor-pots-1', type: 'prop', at: { x: 9, y: 9 }, sprite: 'prop-plant', solid: true, when: { flag: 'decor:pots' } },
    { id: 'decor-pots-2', type: 'prop', at: { x: 15, y: 11 }, sprite: 'prop-plant', solid: true, when: { flag: 'decor:pots' } },
    { id: 'decor-lanterns-1', type: 'prop', at: { x: 6, y: 5 }, sprite: 'prop-lamp', solid: true, when: { flag: 'decor:lanterns' } },
    { id: 'decor-lanterns-2', type: 'prop', at: { x: 6, y: 9 }, sprite: 'prop-lamp', solid: true, when: { flag: 'decor:lanterns' } },
    { id: 'decor-stars-1', type: 'prop', at: { x: 10, y: 15 }, sprite: 'prop-starlamp', frame: 1, solid: true, when: { flag: 'decor:stars' } },
    { id: 'decor-stars-2', type: 'prop', at: { x: 14, y: 15 }, sprite: 'prop-starlamp', frame: 1, solid: true, when: { flag: 'decor:stars' } },
    { id: 'decor-garden-1', type: 'prop', at: { x: 18, y: 15 }, sprite: 'prop-bush', solid: true, when: { flag: 'decor:garden' } },
    { id: 'decor-garden-2', type: 'prop', at: { x: 17, y: 16 }, sprite: 'prop-mushroom', when: { flag: 'decor:garden' } },
    { id: 'decor-crystal-1', type: 'prop', at: { x: 7, y: 2 }, sprite: 'prop-crystal', frame: 1, solid: true, when: { flag: 'decor:crystal' } },
    { id: 'decor-crystal-2', type: 'prop', at: { x: 13, y: 2 }, sprite: 'prop-crystal', frame: 1, solid: true, when: { flag: 'decor:crystal' } },
    { id: 'decor-festival-1', type: 'prop', at: { x: 10, y: 6 }, sprite: 'prop-banner', solid: true, when: { flag: 'decor:festival' } },
    { id: 'decor-festival-2', type: 'prop', at: { x: 14, y: 6 }, sprite: 'prop-banner', solid: true, when: { flag: 'decor:festival' } },

    { id: 'sign-street', type: 'sign', at: { x: 13, y: 17 }, text: '위쪽 길은 광장과 숲으로 이어져요.\n오른쪽 길에는 공방이 있어요.' },
    { id: 'sign-forest', type: 'sign', at: { x: 6, y: 2 }, text: '순서의 숲으로 가는 입구예요.\n연습 전투를 마치면 열려요.' },
    { id: 'sign-booth', type: 'sign', at: { x: 14, y: 5 }, text: 'AI에게 부탁하는 주문서 체험이에요.\n5~6학년에게 추천해요.' },
    { id: 'sign-bridge', type: 'sign', at: { x: 21, y: 9 }, text: '반복의 동굴로 이어지는 다리예요.\n1장을 마치고 건너가 봐요.' },
    { id: 'sign-hill', type: 'sign', at: { x: 10, y: 2 }, text: '언덕 꼭대기예요!\n마을이 한눈에 보여요.' },

    {
      id: 'to-forest',
      type: 'portal',
      at: { x: 5, y: 1 },
      to: { map: 'forest', at: { x: 13, y: 21 } },
      label: '순서의 숲',
      open: { flag: 'forest-open' },
      lockedText: '연습장의 허수아비 봇과 연습 전투를 끝내면\n숲으로 갈 수 있어요.',
      sprite: 'prop-gate',
    },
    {
      id: 'to-ch2',
      type: 'portal',
      at: { x: 24, y: 10 },
      to: { map: 'cave', at: { x: 2, y: 13 } },
      label: '반복의 동굴',
      open: { flag: 'ch1-clear' },
      lockedText: '1장을 끝내면\n다리를 건널 수 있어요.',
    },
  ],
};
