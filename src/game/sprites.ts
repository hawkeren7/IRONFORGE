// Crisp pixel-matrix sprite compiler with pre-baked white hit-flash variants

import { ArmourSkinId } from './types';

export interface SpritePair {
  normal: HTMLCanvasElement;
  flash: HTMLCanvasElement;
  w: number;
  h: number;
}

export interface KnightSkinSprites {
  idle: SpritePair[];
  walk: SpritePair[];
  dash: SpritePair;
}

export interface SpriteSheet {
  knightSkins: Record<ArmourSkinId, KnightSkinSprites>;
  mite: SpritePair[];
  acolyte: SpritePair[];
  brute: SpritePair[];
  spire: SpritePair[];
  warden: SpritePair[];
  brazierUnlit: HTMLCanvasElement;
  brazierLit: HTMLCanvasElement[];
  pillar: HTMLCanvasElement;
  anvil: HTMLCanvasElement;
  floorTiles: HTMLCanvasElement[];
}

const PALETTE: Record<string, string> = {
  '.': '',
  k: '#120c14', // Deep outline
  // Knight
  c: '#2d3e5e', // Cloak dark
  C: '#49658e', // Cloak highlight
  b: '#202b40', // Boots/shadow
  f: '#f4e6c8', // Cowl/visor cream
  e: '#19141d', // Eyes dark
  l: '#ffb703', // Lantern gold
  L: '#fff3b0', // Lantern bright
  s: '#e85d04', // Belt/trim
  // Mite
  m: '#4a1c24', // Chitin dark
  M: '#8f2d3b', // Chitin mid
  o: '#ff6b35', // Ember glow
  O: '#ffd166', // Bright amber
  // Acolyte
  v: '#361f47', // Robe dark
  V: '#633c80', // Robe highlight
  p: '#ff5c8a', // Orb pink
  P: '#ffe5ec', // Orb core
  g: '#c89b6e', // Brass trim
  // Brute
  i: '#404752', // Iron dark
  I: '#6e7785', // Iron mid
  S: '#aeb7c4', // Steel highlight
  r: '#e04f16', // Furnace core
  R: '#ffba08', // Furnace bright
  // Spire
  a: '#7f5539', // Bronze dark
  A: '#dda15e', // Brass light
  z: '#38bdf8', // Arcane cyan
  Z: '#e0f2fe', // Cyan core
  // Stone/Props
  d: '#27202e',
  D: '#3c3145',
  h: '#574861',
  w: '#f48c06',
  W: '#ffdd6e',
};

function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function compileSprite(rows: string[], overrides?: Record<string, string>): SpritePair {
  const h = rows.length;
  const w = rows[0]?.length ?? 1;
  const normal = makeCanvas(w, h);
  const flash = makeCanvas(w, h);
  const nCtx = normal.getContext('2d')!;
  const fCtx = flash.getContext('2d')!;

  for (let y = 0; y < h; y++) {
    const row = rows[y];
    for (let x = 0; x < w; x++) {
      const ch = row[x];
      const color = (overrides && overrides[ch]) ?? PALETTE[ch];
      if (!color) continue;
      nCtx.fillStyle = color;
      nCtx.fillRect(x, y, 1, 1);

      fCtx.fillStyle = '#fff8eb';
      fCtx.fillRect(x, y, 1, 1);
    }
  }
  return { normal, flash, w, h };
}

function compileStatic(rows: string[]): HTMLCanvasElement {
  return compileSprite(rows).normal;
}

// 14x16 Lantern Knight
const KNIGHT_IDLE_0 = [
  '....kkkkkk....',
  '...kCCCCCCk...',
  '..kCCffffCCk..',
  '..kCfeeeeefk..',
  '..kCfeLLeefk..',
  '...kcccccck...',
  '..kcCCCCCCck..',
  '.kcCCssssCCck.',
  '.kcCckllkcCck.',
  '..kcckLLkcck..',
  '..kcccccccck..',
  '...kccbbcck...',
  '...kbb..bbk...',
  '...kbb..bbk...',
  '...kkk..kkk...',
  '..............',
];

const KNIGHT_IDLE_1 = [
  '..............',
  '....kkkkkk....',
  '...kCCCCCCk...',
  '..kCCffffCCk..',
  '..kCfeeeeefk..',
  '..kCfeLLeefk..',
  '...kcccccck...',
  '..kcCCCCCCck..',
  '.kcCCssssCCck.',
  '.kcCckllkcCck.',
  '..kcckLLkcck..',
  '..kcccccccck..',
  '...kccbbcck...',
  '...kbb..bbk...',
  '...kkk..kkk...',
  '..............',
];

const KNIGHT_WALK_0 = [
  '....kkkkkk....',
  '...kCCCCCCk...',
  '..kCCffffCCk..',
  '..kCfeeeeefk..',
  '..kCfeLLeefk..',
  '...kcccccck...',
  '..kcCCCCCCck..',
  '.kcCCssssCCck.',
  '.kcCckllkcCck.',
  '..kcckLLkcck..',
  '..kcccccccck..',
  '...kccbbcck...',
  '..kbbk..kbbk..',
  '..kkk....kkk..',
  '..............',
  '..............',
];

const KNIGHT_WALK_1 = [
  '..............',
  '....kkkkkk....',
  '...kCCCCCCk...',
  '..kCCffffCCk..',
  '..kCfeeeeefk..',
  '..kCfeLLeefk..',
  '...kcccccck...',
  '..kcCCCCCCck..',
  '.kcCCssssCCck.',
  '.kcCckllkcCck.',
  '..kcckLLkcck..',
  '...kccbbcck...',
  '...kbb..kbbk..',
  '...kkk...kkk..',
  '..............',
  '..............',
];

const KNIGHT_DASH = [
  '..............',
  '.....kkkkkk...',
  '....kCCCCCCk..',
  '...kCCffffCCk.',
  '...kCfeLLeefk.',
  '....kcccccck..',
  '..kkcCCCCCCck.',
  '.kssCCssssCCk.',
  '..kkcckLLkcck.',
  '...kcccccccck.',
  '..kbbk..kbbk..',
  '..kkk....kkk..',
  '..............',
  '..............',
  '..............',
  '..............',
];

// 14x12 Cinder Mite
const MITE_0 = [
  '..kk......kk..',
  '.kOOk....kOOk.',
  '..kmmkkkkmmk..',
  '.kmMMMMMMMmMk.',
  'kmMMooMMooMMmk',
  'kmMMOOMMOOMMmk',
  'kmmmmmmmmmmmmk',
  '.kmmkmmmmkmmk.',
  'kmmk..kk..kmmk',
  'kkk........kkk',
  '..............',
  '..............',
];

const MITE_1 = [
  '..............',
  '..kk......kk..',
  '.kOOk....kOOk.',
  '..kmmkkkkmmk..',
  '.kmMMMMMMMmMk.',
  'kmMMooMMooMMmk',
  'kmMMOOMMOOMMmk',
  'kmmmmmmmmmmmmk',
  '.kmmkmmmmkmmk.',
  '..kmmk..kmmk..',
  '..kkk....kkk..',
  '..............',
];

// 14x16 Bellows Acolyte
const ACOLYTE_0 = [
  '.....kkkk.....',
  '....kVVVVk....',
  '...kVVvvVVk...',
  '..kVVvPPvVVk..',
  '..kVVvpPvVVk..',
  '...kvvvvvvk...',
  '..kvVVggVVvk..',
  '.kvVvvvvvvVvk.',
  '.kvVvkPPkvVvk.',
  '..kvvkppkvvk..',
  '..kvvvvvvvvk..',
  '..kvvvvvvvvk..',
  '..kvvv..vvvk..',
  '...kkk..kkk...',
  '..............',
  '..............',
];

const ACOLYTE_1 = [
  '..............',
  '.....kkkk.....',
  '....kVVVVk....',
  '...kVVvvVVk...',
  '..kVVvPPvVVk..',
  '..kVVvpPvVVk..',
  '...kvvvvvvk...',
  '..kvVVggVVvk..',
  '.kvVvvvvvvVvk.',
  '.kvVvkPPkvVvk.',
  '..kvvkppkvvk..',
  '..kvvvvvvvvk..',
  '..kvvv..vvvk..',
  '...kkk..kkk...',
  '..............',
  '..............',
];

// 18x18 Anvil Brute
const BRUTE_0 = [
  '..kk..........kk..',
  '.kSSk.kkkkkk.kSSk.',
  '.kIIkkSSSSSSkkIIk.',
  '..kIIIIIIIIIIIIk..',
  '..kIIkRRRRRRkIIk..',
  '..kIIkrrrrrrkIIk..',
  '.kSSIIIIIIIIISSIIk',
  'kSIIIIrrrrrrIIIISk',
  'kSIIIrRRRRRRrIIISk',
  'kSIIIIrrrrrrIIIISk',
  'kIIIIIIIIIIIIIIIIk',
  '.kiiiiiiiiiiiiiiik',
  '..kiiiiikkkiiiiik.',
  '..kiiiik...kiiiik.',
  '..kiiiik...kiiiik.',
  '..kkkkkk...kkkkkk.',
  '..................',
  '..................',
];

const BRUTE_1 = [
  '..................',
  '..kk..........kk..',
  '.kSSk.kkkkkk.kSSk.',
  '.kIIkkSSSSSSkkIIk.',
  '..kIIIIIIIIIIIIk..',
  '..kIIkRRRRRRkIIk..',
  '..kIIkrrrrrrkIIk..',
  '.kSSIIIIIIIIISSIIk',
  'kSIIIIrrrrrrIIIISk',
  'kSIIIrRRRRRRrIIISk',
  'kSIIIIrrrrrrIIIISk',
  'kIIIIIIIIIIIIIIIIk',
  '.kiiiiiiiiiiiiiiik',
  '.kiiiik.....kiiiik',
  '.kkkkkk.....kkkkkk',
  '..................',
  '..................',
  '..................',
];

// 16x16 Clockwork Spire
const SPIRE_0 = [
  '......kkkk......',
  '.....kZZZZk.....',
  '....kZZzzZZk....',
  '....kZzzzzZk....',
  '.....kzzzzk.....',
  '...kkkAAAAkkk...',
  '..kAAaaaaaaAAk..',
  '.kAaAAkkkkAAaAk.',
  '.kAakAAAAAAkaAk.',
  '.kAakAzzzzAkaAk.',
  '..kAAaaaaaaAAk..',
  '..kaaaaaaaaaak..',
  '...kaaaakkaaak..',
  '..kAAAAkkAAAAk..',
  '..kkkkkkkkkkkk..',
  '................',
];

const SPIRE_1 = [
  '......kkkk......',
  '.....kzzzzk.....',
  '....kZzzzzZk....',
  '....kZZzzZZk....',
  '.....kZZZZk.....',
  '...kkkAAAAkkk...',
  '..kAAaaaaaaAAk..',
  '.kAakAAAAAAkaAk.',
  '.kAaAAkkkkAAaAk.',
  '.kAakAzzzzAkaAk.',
  '..kAAaaaaaaAAk..',
  '..kaaaaaaaaaak..',
  '...kaaaakkaaak..',
  '..kAAAAkkAAAAk..',
  '..kkkkkkkkkkkk..',
  '................',
];

// 24x24 Furnace Warden Boss
const WARDEN_0 = [
  '...kkk............kkk...',
  '..kSSSk..kkkkkk..kSSSk..',
  '..kIIIkkkSSSSSSkkkIIIk..',
  '...kIIIIIIIIIIIIIIIIk...',
  '...kIIISSSSSSSSSSIIIk...',
  '...kIIIkkRRRRRRkkIIIk...',
  '...kIIIkkrrrrrrkkIIIk...',
  '..kSSIIIIIIIIIIIIIIISSk.',
  '.kSSIIIIIrrrrrrIIIIISSk.',
  'kSSIIIIrrRRRRRRrrIIIISSk',
  'kSIIIIrrRRWWWWWRRrrIIISk',
  'kSIIIIrrRRRRRRRRRrrIIISk',
  'kSIIIIIrrrrrrrrrrIIIIISk',
  'kSIIIIIIIIIIIIIIIIIIIISk',
  '.kSiiiiiiiiiiiiiiiiiiSk.',
  '.kSiiiiiiikkkkiiiiiiiSk.',
  '..kiiiiiiik..kiiiiiiik..',
  '..kiiiiiiik..kiiiiiiik..',
  '..kSSiiiSSk..kSSiiiSSk..',
  '..kiiiiiiik..kiiiiiiik..',
  '..kkkkkkkk....kkkkkkkk..',
  '........................',
  '........................',
  '........................',
];

const WARDEN_1 = [
  '........................',
  '...kkk............kkk...',
  '..kSSSk..kkkkkk..kSSSk..',
  '..kIIIkkkSSSSSSkkkIIIk..',
  '...kIIIIIIIIIIIIIIIIk...',
  '...kIIISSSSSSSSSSIIIk...',
  '...kIIIkkRRRRRRkkIIIk...',
  '...kIIIkkrrrrrrkkIIIk...',
  '..kSSIIIIIIIIIIIIIIISSk.',
  '.kSSIIIIIrrrrrrIIIIISSk.',
  'kSSIIIIrrRRRRRRrrIIIISSk',
  'kSIIIIrrRRWWWWWRRrrIIISk',
  'kSIIIIrrRRRRRRRRRrrIIISk',
  'kSIIIIIrrrrrrrrrrIIIIISk',
  'kSIIIIIIIIIIIIIIIIIIIISk',
  '.kSiiiiiiiiiiiiiiiiiiSk.',
  '..kiiiiiiikkkkiiiiiiik..',
  '..kiiiiiiik..kiiiiiiik..',
  '..kSSiiiSSk..kSSiiiSSk..',
  '..kiiiiiiik..kiiiiiiik..',
  '..kkkkkkkk....kkkkkkkk..',
  '........................',
  '........................',
  '........................',
];

// 14x16 Brazier Unlit & Lit
const BRAZIER_UNLIT = [
  '..............',
  '..............',
  '..............',
  '..............',
  '..............',
  '..kkkkkkkkkk..',
  '.khhhhhhhhhhk.',
  '.kDDDDDDDDDDk.',
  '..kddddddddk..',
  '...kddddddk...',
  '....kddddk....',
  '...kDDkkDDk...',
  '..kddk..kddk..',
  '..kkk....kkk..',
  '..............',
  '..............',
];

const BRAZIER_LIT_0 = [
  '......kk......',
  '.....kWWk.....',
  '....kWwwWk....',
  '...kwWWWWwk...',
  '...kwwOOwwk...',
  '..kkkoOOokkk..',
  '.khhhhhhhhhhk.',
  '.kDDDDDDDDDDk.',
  '..kddddddddk..',
  '...kddddddk...',
  '....kddddk....',
  '...kDDkkDDk...',
  '..kddk..kddk..',
  '..kkk....kkk..',
  '..............',
  '..............',
];

const BRAZIER_LIT_1 = [
  '.....kk.......',
  '....kWWk..kk..',
  '...kwWWwkWwk..',
  '....kWWWWwk...',
  '...kwOOOOwk...',
  '..kkkoOOokkk..',
  '.khhhhhhhhhhk.',
  '.kDDDDDDDDDDk.',
  '..kddddddddk..',
  '...kddddddk...',
  '....kddddk....',
  '...kDDkkDDk...',
  '..kddk..kddk..',
  '..kkk....kkk..',
  '..............',
  '..............',
];

let cachedSheet: SpriteSheet | null = null;

function buildStonePillar(): HTMLCanvasElement {
  const c = makeCanvas(28, 34);
  const ctx = c.getContext('2d')!;
  // Base shadow
  ctx.fillStyle = '#0e0a12';
  ctx.fillRect(0, 6, 28, 28);
  // Top cap
  ctx.fillStyle = '#5c4d68';
  ctx.fillRect(1, 1, 26, 12);
  ctx.fillStyle = '#756283';
  ctx.fillRect(2, 2, 24, 3);
  ctx.fillStyle = '#403449';
  ctx.fillRect(2, 10, 24, 3);
  // Column body
  ctx.fillStyle = '#362c3e';
  ctx.fillRect(2, 13, 24, 18);
  ctx.fillStyle = '#483a52';
  ctx.fillRect(4, 14, 6, 16);
  ctx.fillRect(14, 14, 8, 16);
  // Brass trim band
  ctx.fillStyle = '#9c6644';
  ctx.fillRect(2, 27, 24, 3);
  ctx.fillStyle = '#d4a373';
  ctx.fillRect(4, 27, 20, 1);
  // Outline
  ctx.strokeStyle = '#120c14';
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, 27, 31);
  return c;
}

function buildAnvilProp(): HTMLCanvasElement {
  const c = makeCanvas(20, 16);
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#120c14';
  ctx.fillRect(1, 4, 18, 11);
  ctx.fillStyle = '#6e7785';
  ctx.fillRect(2, 4, 16, 4);
  ctx.fillStyle = '#aeb7c4';
  ctx.fillRect(3, 4, 13, 2);
  ctx.fillStyle = '#404752';
  ctx.fillRect(6, 8, 8, 4);
  ctx.fillRect(4, 12, 12, 3);
  // Glowing ember on top
  ctx.fillStyle = '#ff6b35';
  ctx.fillRect(8, 3, 4, 2);
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(9, 3, 2, 1);
  return c;
}

function buildFloorTiles(): HTMLCanvasElement[] {
  const variants: HTMLCanvasElement[] = [];
  for (let v = 0; v < 4; v++) {
    const c = makeCanvas(16, 16);
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = v === 3 ? '#1b1523' : '#18121f';
    ctx.fillRect(0, 0, 16, 16);
    // Subtle tile mortar
    ctx.fillStyle = '#120d17';
    ctx.fillRect(0, 15, 16, 1);
    ctx.fillRect(15, 0, 1, 16);
    // Subtle highlight bevel
    ctx.fillStyle = '#221a2b';
    ctx.fillRect(1, 1, 13, 1);
    ctx.fillRect(1, 1, 1, 13);

    if (v === 1) {
      // Hairline crack
      ctx.fillStyle = '#110c16';
      ctx.fillRect(4, 5, 3, 1);
      ctx.fillRect(7, 6, 2, 1);
      ctx.fillRect(9, 7, 1, 3);
    } else if (v === 2) {
      // Forged brass rivet corner
      ctx.fillStyle = '#33283d';
      ctx.fillRect(3, 3, 2, 2);
      ctx.fillRect(11, 11, 2, 2);
    } else if (v === 3) {
      // Subtle ash speckle
      ctx.fillStyle = '#292033';
      ctx.fillRect(5, 8, 2, 1);
      ctx.fillRect(10, 4, 1, 2);
    }
    variants.push(c);
  }
  return variants;
}

// Crimson Vanguard (horned plate helm + heavy pauldrons)
const CRIMSON_IDLE_0 = [
  '.kk........kk.',
  '.kCk.kkkk.kCk.',
  '..kCCffffCCk..',
  '..kCfeeeeefk..',
  '..kCfeLLeefk..',
  '...kcccccck...',
  '.kCCcCCCCcCCk.',
  'kCCCssssssCCCk',
  'kCcCckllkcCcCk',
  '..kcckLLkcck..',
  '..kcccccccck..',
  '...kccbbcck...',
  '...kbb..bbk...',
  '...kbb..bbk...',
  '...kkk..kkk...',
  '..............',
];

const CRIMSON_IDLE_1 = [
  '..............',
  '.kk........kk.',
  '.kCk.kkkk.kCk.',
  '..kCCffffCCk..',
  '..kCfeeeeefk..',
  '..kCfeLLeefk..',
  '...kcccccck...',
  '.kCCcCCCCcCCk.',
  'kCCCssssssCCCk',
  'kCcCckllkcCcCk',
  '..kcckLLkcck..',
  '..kcccccccck..',
  '...kccbbcck...',
  '...kbb..bbk...',
  '...kkk..kkk...',
  '..............',
];

// Gilded Artificer (sun crest helm)
const GILDED_IDLE_0 = [
  '.....kLLk.....',
  '...kkCCCCkk...',
  '..kCCffffCCk..',
  '..kCfeeeeefk..',
  '..kCfeLLeefk..',
  '...kcccccck...',
  '..kcCCCCCCck..',
  '.kcCCssssCCck.',
  '.kcCckllkcCck.',
  '..kcckLLkcck..',
  '..kcccccccck..',
  '...kccbbcck...',
  '...kbb..bbk...',
  '...kbb..bbk...',
  '...kkk..kkk...',
  '..............',
];

const GILDED_IDLE_1 = [
  '..............',
  '.....kLLk.....',
  '...kkCCCCkk...',
  '..kCCffffCCk..',
  '..kCfeeeeefk..',
  '..kCfeLLeefk..',
  '...kcccccck...',
  '..kcCCCCCCck..',
  '.kcCCssssCCck.',
  '.kcCckllkcCck.',
  '..kcckLLkcck..',
  '..kcccccccck..',
  '...kccbbcck...',
  '...kbb..bbk...',
  '...kkk..kkk...',
  '..............',
];

// Obsidian Shade (pointed assassin hood)
const OBSIDIAN_IDLE_0 = [
  '.....kkkk.....',
  '....kCCCCk....',
  '...kCCffCCk...',
  '..kCCfeeefCk..',
  '..kCfeLLeefk..',
  '...kcccccck...',
  '..kcCCCCCCck..',
  '.kcCCssssCCck.',
  '.kcCckllkcCck.',
  '..kcckLLkcck..',
  '..kcccccccck..',
  '...kccbbcck...',
  '...kbb..bbk...',
  '...kbb..bbk...',
  '...kkk..kkk...',
  '..............',
];

const OBSIDIAN_IDLE_1 = [
  '..............',
  '.....kkkk.....',
  '....kCCCCk....',
  '...kCCffCCk...',
  '..kCCfeeefCk..',
  '..kCfeLLeefk..',
  '...kcccccck...',
  '..kcCCCCCCck..',
  '.kcCCssssCCck.',
  '.kcCckllkcCck.',
  '..kcckLLkcck..',
  '..kcccccccck..',
  '...kccbbcck...',
  '...kbb..bbk...',
  '...kkk..kkk...',
  '..............',
];

function buildKnightSkin(
  idleRows: [string[], string[]],
  overrides?: Record<string, string>
): KnightSkinSprites {
  return {
    idle: [compileSprite(idleRows[0], overrides), compileSprite(idleRows[1], overrides)],
    walk: [compileSprite(KNIGHT_WALK_0, overrides), compileSprite(KNIGHT_WALK_1, overrides)],
    dash: compileSprite(KNIGHT_DASH, overrides),
  };
}

export function getSpriteSheet(): SpriteSheet {
  if (cachedSheet) return cachedSheet;
  cachedSheet = {
    knightSkins: {
      cobalt: buildKnightSkin([KNIGHT_IDLE_0, KNIGHT_IDLE_1]),
      crimson: buildKnightSkin([CRIMSON_IDLE_0, CRIMSON_IDLE_1], {
        c: '#7f1d1d',
        C: '#dc2626',
        b: '#3b1518',
        f: '#fde68a',
        s: '#f59e0b',
        l: '#fbbf24',
        L: '#fef3c7',
      }),
      gilded: buildKnightSkin([GILDED_IDLE_0, GILDED_IDLE_1], {
        c: '#854d0e',
        C: '#eab308',
        b: '#422006',
        f: '#fef9c3',
        s: '#0284c7',
        l: '#38bdf8',
        L: '#e0f2fe',
      }),
      obsidian: buildKnightSkin([OBSIDIAN_IDLE_0, OBSIDIAN_IDLE_1], {
        c: '#2e1065',
        C: '#5b21b6',
        b: '#170a2e',
        f: '#e9d5ff',
        s: '#c026d3',
        l: '#e879f9',
        L: '#fae8ff',
      }),
    },
    mite: [compileSprite(MITE_0), compileSprite(MITE_1)],
    acolyte: [compileSprite(ACOLYTE_0), compileSprite(ACOLYTE_1)],
    brute: [compileSprite(BRUTE_0), compileSprite(BRUTE_1)],
    spire: [compileSprite(SPIRE_0), compileSprite(SPIRE_1)],
    warden: [compileSprite(WARDEN_0), compileSprite(WARDEN_1)],
    brazierUnlit: compileStatic(BRAZIER_UNLIT),
    brazierLit: [compileStatic(BRAZIER_LIT_0), compileStatic(BRAZIER_LIT_1)],
    pillar: buildStonePillar(),
    anvil: buildAnvilProp(),
    floorTiles: buildFloorTiles(),
  };
  return cachedSheet;
}
