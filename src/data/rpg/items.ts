import type { ItemDef } from '../schema';

const list: ItemDef[] = [
  // 모자
  { id: 'cap', name: '천 모자', icon: 'icon-item-cap', kind: 'equip', slot: 'hat', rarity: 'common', stats: { def: 1 }, overlay: 'equip-hat-cap', desc: '햇볕을 가리는 천 모자예요.\n쓰면 몸을 조금 더 지켜 줘요.', price: 20 },
  { id: 'leafhat', name: '나뭇잎 모자', icon: 'icon-item-leafhat', kind: 'equip', slot: 'hat', rarity: 'uncommon', stats: { def: 1, maxHp: 3 }, overlay: 'equip-hat-leaf', desc: '나뭇잎을 엮은 폭신한 모자예요.\n몸을 지키고 최대 체력을 늘려요.', price: 45 },
  { id: 'rangerhat', name: '숲지기 모자', icon: 'icon-item-rangerhat', kind: 'equip', slot: 'hat', rarity: 'rare', stats: { def: 2, maxHp: 5 }, overlay: 'equip-hat-ranger', desc: '숲길을 다닐 때 쓰는 모자예요.\n몸을 지키고 최대 체력을 늘려요.' },
  // 도구
  { id: 'stick', name: '나무 지팡이', icon: 'icon-item-stick', kind: 'equip', slot: 'tool', rarity: 'common', stats: { atk: 1 }, overlay: 'equip-tool-stick', desc: '고장 난 곳을 톡톡 두드려요.\n친구를 고치는 힘이 늘어요.', price: 20 },
  { id: 'hammer', name: '고침 망치', icon: 'icon-item-hammer', kind: 'equip', slot: 'tool', rarity: 'uncommon', stats: { atk: 2 }, overlay: 'equip-tool-hammer', desc: '삐걱대는 부품을 뚝딱 고쳐요.\n지팡이보다 고치는 힘이 세요.', price: 50 },
  { id: 'brush', name: '수호자의 붓', icon: 'icon-item-brush', kind: 'equip', slot: 'tool', rarity: 'rare', stats: { atk: 3, maxEn: 1 }, overlay: 'equip-tool-brush', desc: '수호자가 건넨 빛나는 붓이에요.\n고치는 힘과 최대 에너지가 늘어요.' },
  // 옷
  { id: 'vest', name: '견습 조끼', icon: 'icon-item-vest', kind: 'equip', slot: 'outfit', rarity: 'common', stats: { maxHp: 4 }, desc: '주머니가 많은 탐험 조끼예요.\n입으면 최대 체력이 늘어요.', price: 25 },
  { id: 'cloak', name: '이끼 망토', icon: 'icon-item-cloak', kind: 'equip', slot: 'outfit', rarity: 'uncommon', stats: { maxHp: 6, def: 1 }, desc: '폭신한 이끼를 두른 망토예요.\n몸을 지키고 최대 체력을 늘려요.' },
  // 신발
  { id: 'boots', name: '가죽 신발', icon: 'icon-item-boots', kind: 'equip', slot: 'shoes', rarity: 'common', stats: { maxHp: 2 }, desc: '발을 편하게 감싸는 신발이에요.\n신으면 최대 체력이 늘어요.', price: 15 },
  { id: 'windboots', name: '바람 신발', icon: 'icon-item-windboots', kind: 'equip', slot: 'shoes', rarity: 'rare', stats: { maxHp: 2, maxEn: 1 }, desc: '바람처럼 가벼운 신발이에요.\n최대 체력과 에너지가 늘어요.' },
  // 장신구·학습 도우미
  { id: 'glasses', name: '디버그 안경', icon: 'icon-item-glasses', kind: 'equip', slot: 'charm', rarity: 'uncommon', effect: { helper: 'debugGlasses' }, desc: '가방에서 안경을 착용해요.\n실행 뒤 잘못된 칸을 짚어 줘요.' },
  { id: 'flowmap', name: '순서도 지도', icon: 'icon-item-flowmap', kind: 'helper', rarity: 'uncommon', effect: { helper: 'flowMap' }, desc: '가방에 넣고 미로를 탐험해요.\n작은 지도에 지나온 길이 보여요.' },
  // 소모품
  { id: 'apple', name: '회복 사과', icon: 'icon-item-apple', kind: 'consumable', rarity: 'common', effect: { heal: 10 }, desc: '아삭! 먹으면 힘이 나요.\n체력을 10만큼 회복해요.', price: 10 },
  { id: 'jelly', name: '에너지 젤리', icon: 'icon-item-jelly', kind: 'consumable', rarity: 'common', effect: { energy: 2 }, desc: '전투 중에 먹는 말랑한 젤리예요.\n이번 차례 에너지가 2 늘어요.', price: 12 },
  // 퀘스트·재료
  { id: 'forestkey', name: '숲 열쇠', icon: 'icon-item-forestkey', kind: 'quest', rarity: 'uncommon', desc: '미로의 덩굴 문에 쓰는 열쇠예요.\n문 가까이 가서 열어 봐요.' },
  { id: 'vine', name: '덩굴 조각', icon: 'icon-item-vine', kind: 'material', rarity: 'common', desc: '숲에서 모은 덩굴 조각이에요.\n슬라임과 만난 날의 기념품이에요.' },
  { id: 'dataVest', name: '기록가 조끼', icon: 'icon-item-data-vest', kind: 'equip', slot: 'outfit', rarity: 'rare', stats: { maxHp: 8, def: 2 }, desc: '항구의 기록가가 준 조끼예요.\n체력과 몸을 지키는 힘이 늘어요.' },
  { id: 'researchBoots', name: '연구원 신발', icon: 'icon-item-research-boots', kind: 'equip', slot: 'shoes', rarity: 'rare', stats: { maxHp: 5, maxEn: 1 }, desc: '표본을 살피며 걸을 때 편해요.\n최대 체력과 에너지가 늘어요.' },
  { id: 'starCap', name: '별길 모자', icon: 'icon-item-star-cap', kind: 'equip', slot: 'hat', rarity: 'rare', stats: { maxHp: 7, def: 3 }, overlay: 'equip-hat-star', desc: '별지기가 건넨 따뜻한 모자예요.\n체력과 몸을 지키는 힘이 늘어요.' },
  { id: 'scribeBrush', name: '정직한 기록 붓', icon: 'icon-item-scribe-brush', kind: 'equip', slot: 'tool', rarity: 'rare', stats: { atk: 4, maxEn: 2 }, overlay: 'equip-tool-scribe', desc: '확인한 사실을 적는 기록 붓이에요.\n고치는 힘과 최대 에너지가 늘어요.' },
  { id: 'ethicsCloak', name: '함께 자라는 망토', icon: 'icon-item-ethics-cloak', kind: 'equip', slot: 'outfit', rarity: 'legend', stats: { maxHp: 10, def: 3 }, desc: '다른 친구를 존중하는 약속을 담아요.\n체력과 몸을 지키는 힘이 늘어요.' },
  { id: 'echoCrystal', name: '메아리 수정', icon: 'icon-item-echo-crystal', kind: 'material', rarity: 'common', desc: '메아리 박쥐 연습 대결에서 얻어요.\n공방에서 쓰는 재료예요.' },
  { id: 'mirageSand', name: '신기루 모래', icon: 'icon-item-mirage-sand', kind: 'material', rarity: 'common', desc: '신기루 도마뱀 연습 대결에서 얻어요.\n공방에서 쓰는 재료예요.' },
  { id: 'numberShell', name: '숫자 조개', icon: 'icon-item-number-shell', kind: 'material', rarity: 'common', desc: '안개 해파리 연습 대결에서 얻어요.\n공방에서 쓰는 재료예요.' },
  { id: 'lensShard', name: '렌즈 조각', icon: 'icon-item-lens-shard', kind: 'material', rarity: 'uncommon', desc: '변신 슬라임 연습 대결에서 얻어요.\n공방에서 쓰는 재료예요.' },
  { id: 'cometPiece', name: '꼬리별 조각', icon: 'icon-item-comet-piece', kind: 'material', rarity: 'uncommon', desc: '별똥 여우 연습 대결에서 얻어요.\n공방에서 쓰는 재료예요.' },
  { id: 'wordFeather', name: '말풍선 깃털', icon: 'icon-item-word-feather', kind: 'material', rarity: 'uncommon', desc: '수다 앵무새 연습 대결에서 얻어요.\n공방에서 쓰는 재료예요.' },
  { id: 'fairStone', name: '균형 돌', icon: 'icon-item-fair-stone', kind: 'material', rarity: 'rare', desc: '장난 그림자 연습 대결에서 얻어요.\n공방에서 쓰는 재료예요.' },
  { id: 'rainbowShard', name: '무지개 조각', icon: 'icon-item-rainbow-shard', kind: 'material', rarity: 'legend', desc: '연습 대결에서 가끔 나와요.\n공방에서 쓰는 재료예요.' },
  { id: 'honeyApple', name: '꿀 사과', icon: 'icon-item-honey-apple', kind: 'consumable', rarity: 'uncommon', effect: { heal: 20, practiceOnly: true }, desc: '체력을 20만큼 회복해요.\n연습 대결에서만 써요.' },
  { id: 'bigJelly', name: '큰 에너지 젤리', icon: 'icon-item-big-jelly', kind: 'consumable', rarity: 'uncommon', effect: { energy: 4, practiceOnly: true }, desc: '이번 차례 에너지가 4 늘어요.\n연습 대결에서만 써요.' },
  { id: 'lootBasket', name: '재료 바구니', icon: 'icon-item-basket', kind: 'consumable', rarity: 'uncommon', effect: { practiceBuff: 'basket' }, desc: '다음 연습 대결 전리품에\n장 재료가 하나 더 들어가요.' },
  { id: 'luckyClover', name: '행운 클로버', icon: 'icon-item-clover', kind: 'consumable', rarity: 'rare', effect: { practiceBuff: 'clover' }, desc: '다음 연습 대결 전리품에서\n무지개 조각을 얻을 확률이 두 배예요.' },
  { id: 'flowerCrown', name: '꽃 화관', icon: 'icon-item-flower-crown', kind: 'cosmetic', slot: 'hat', overlay: 'equip-hat-flower', rarity: 'uncommon', desc: '모자 모양만 바꿔요.\n장비의 능력은 그대로예요.' },
  { id: 'crystalBand', name: '수정 머리띠', icon: 'icon-item-crystal-band', kind: 'cosmetic', slot: 'hat', overlay: 'equip-hat-crystal', rarity: 'uncommon', desc: '모자 모양만 바꿔요.\n장비의 능력은 그대로예요.' },
  { id: 'sandHood', name: '사막 두건', icon: 'icon-item-sand-hood', kind: 'cosmetic', slot: 'hat', overlay: 'equip-hat-sand', rarity: 'uncommon', desc: '모자 모양만 바꿔요.\n장비의 능력은 그대로예요.' },
  { id: 'featherCap', name: '깃털 모자', icon: 'icon-item-feather-cap', kind: 'cosmetic', slot: 'hat', overlay: 'equip-hat-feather', rarity: 'rare', desc: '모자 모양만 바꿔요.\n장비의 능력은 그대로예요.' },
  { id: 'starBeanie', name: '별 털모자', icon: 'icon-item-star-beanie', kind: 'cosmetic', slot: 'hat', overlay: 'equip-hat-beanie', rarity: 'rare', desc: '모자 모양만 바꿔요.\n장비의 능력은 그대로예요.' },
  { id: 'rainbowCap', name: '무지개 모자', icon: 'icon-item-rainbow-cap', kind: 'cosmetic', slot: 'hat', overlay: 'equip-hat-rainbow', rarity: 'legend', desc: '모자 모양만 바꿔요.\n장비의 능력은 그대로예요.' },
  { id: 'bunnyBand', name: '토끼 머리띠', icon: 'icon-item-bunny-band', kind: 'cosmetic', slot: 'hat', overlay: 'equip-hat-bunny', rarity: 'common', desc: '두 귀가 쫑긋 솟았어요.\n가방에서 처음 쓰면 내 것이 돼요.' },
  { id: 'sunHood', name: '햇살 후드', icon: 'icon-item-outfit-sun', kind: 'cosmetic', slot: 'outfit', overlay: 'equip-outfit-sun', rarity: 'common', desc: '햇살처럼 밝은 옷이에요.\n가방에서 처음 입으면 내 것이 돼요.' },
  { id: 'sproutOveralls', name: '새싹 멜빵옷', icon: 'icon-item-outfit-sprout', kind: 'cosmetic', slot: 'outfit', overlay: 'equip-outfit-sprout', rarity: 'common', desc: '새싹을 닮은 멜빵옷이에요.\n가방에서 처음 입으면 내 것이 돼요.' },
  { id: 'berryCape', name: '딸기 망토', icon: 'icon-item-outfit-berry', kind: 'cosmetic', slot: 'outfit', overlay: 'equip-outfit-berry', rarity: 'uncommon', desc: '잘 익은 딸기 빛깔이에요.\n장비의 능력은 그대로예요.' },
  { id: 'seaStripes', name: '바다 줄무늬 옷', icon: 'icon-item-outfit-sea', kind: 'cosmetic', slot: 'outfit', overlay: 'equip-outfit-sea', rarity: 'uncommon', desc: '푸른 물결이 줄지어 있어요.\n장비의 능력은 그대로예요.' },
  { id: 'starCoat', name: '별빛 외투', icon: 'icon-item-outfit-star', kind: 'cosmetic', slot: 'outfit', overlay: 'equip-outfit-star', rarity: 'rare', desc: '밤하늘의 별빛을 담았어요.\n장비의 능력은 그대로예요.' },
  { id: 'rainbowJacket', name: '무지개 재킷', icon: 'icon-item-outfit-rainbow', kind: 'cosmetic', slot: 'outfit', overlay: 'equip-outfit-rainbow', rarity: 'legend', desc: '무지개 조각으로 물들였어요.\n장비의 능력은 그대로예요.' },
];

/** 새 저장과 옛 저장 모두 가방에서 처음 입을 때 받아요. */
export const WARDROBE_GIFTS: readonly string[] = ['bunnyBand', 'sunHood', 'sproutOveralls'];

export const ITEMS: Record<string, ItemDef> = Object.fromEntries(list.map((i) => [i.id, i]));

export const RARITY_LABEL: Record<ItemDef['rarity'], string> = {
  common: '보통',
  uncommon: '고급',
  rare: '희귀',
  legend: '전설',
};

export const SLOT_LABEL = { hat: '모자', outfit: '옷', tool: '도구', shoes: '신발', charm: '장신구' } as const;
