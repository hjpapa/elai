export interface Cost {
  coins: number;
  materials: Record<string, number>;
}
export interface Recipe extends Cost {
  id: string;
  group: 'tool' | 'cosmetic' | 'decor';
  limit: number;
}

export const CRAFT_DECOR = [
  { id: 'flowerArch', name: '꽃 아치', icon: 'prop-flower-arch', flag: 'decor:flowerArch' },
  { id: 'rainbowPond', name: '무지개 연못', icon: 'prop-rainbow-pond', flag: 'decor:rainbowPond' },
  { id: 'robiStatue', name: '로비 동상', icon: 'prop-robi-statue', flag: 'decor:robiStatue' },
];

const make = (group: Recipe['group'], id: string, coins: number, materials: Cost['materials'], limit = 1): Recipe =>
  ({ group, id, coins, materials, limit });

export const RECIPES = [
  make('tool', 'honeyApple', 5, { apple: 1, vine: 2 }, 5),
  make('tool', 'bigJelly', 5, { jelly: 1, echoCrystal: 2 }, 3),
  make('tool', 'lootBasket', 10, { vine: 3, mirageSand: 2 }, 3),
  make('tool', 'luckyClover', 15, { numberShell: 2, lensShard: 2 }, 3),
  make('cosmetic', 'flowerCrown', 30, { vine: 5, echoCrystal: 3 }),
  make('cosmetic', 'crystalBand', 40, { echoCrystal: 5, lensShard: 3 }),
  make('cosmetic', 'sandHood', 40, { mirageSand: 5, numberShell: 3 }),
  make('cosmetic', 'featherCap', 60, { wordFeather: 5, cometPiece: 3 }),
  make('cosmetic', 'starBeanie', 60, { cometPiece: 5, fairStone: 3 }),
  make('cosmetic', 'rainbowCap', 100, { rainbowShard: 3, fairStone: 3, wordFeather: 3 }),
  make('cosmetic', 'berryCape', 10, { vine: 2 }),
  make('cosmetic', 'seaStripes', 25, { numberShell: 3, echoCrystal: 2 }),
  make('cosmetic', 'starCoat', 40, { cometPiece: 3, lensShard: 2 }),
  make('cosmetic', 'rainbowJacket', 60, { rainbowShard: 1, fairStone: 2, wordFeather: 2 }),
  make('decor', 'flowerArch', 60, { vine: 6, numberShell: 4 }),
  make('decor', 'rainbowPond', 80, { rainbowShard: 2, lensShard: 4 }),
  make('decor', 'robiStatue', 120, { fairStone: 4, cometPiece: 4, wordFeather: 4 }),
];

export const UPGRADE_MATERIAL: Record<string, string> = {
  cap: 'vine', leafhat: 'vine', stick: 'vine', hammer: 'vine', brush: 'vine',
  vest: 'vine', boots: 'vine', glasses: 'vine', cloak: 'echoCrystal', windboots: 'echoCrystal',
  rangerhat: 'mirageSand', dataVest: 'numberShell', researchBoots: 'lensShard',
  starCap: 'cometPiece', scribeBrush: 'wordFeather', ethicsCloak: 'fairStone',
};

export const UPGRADES = [
  { stars: 1, qty: 3, coins: 20, hp: 2 },
  { stars: 2, qty: 5, coins: 40, hp: 4 },
  { stars: 3, qty: 3, coins: 60, hp: 6 },
] as const;
