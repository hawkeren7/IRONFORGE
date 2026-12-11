export type GameModeState = 'title' | 'playing' | 'paused' | 'relic' | 'victory' | 'gameover';

export type EnemyKind = 'mite' | 'acolyte' | 'brute' | 'spire' | 'warden';

export type ArmourSkinId = 'cobalt' | 'crimson' | 'gilded' | 'obsidian';

export type WeaponId = 'sun_blade' | 'cinder_daggers' | 'forge_hammer' | 'crescent_halberd';

export type DifficultyId = 'standard' | 'hardened' | 'inferno';

export type UpgradeId = 'vitality' | 'temper' | 'agility' | 'magnet' | 'revive';

export type WaveModifierId = 'none' | 'cinder_storm' | 'brazier_surge' | 'swarm_surge' | 'iron_bastion' | 'warden_boss';

export type RelicId =
  | 'twin_edge'
  | 'ash_step'
  | 'solar_wick'
  | 'heartstone'
  | 'parry_spark'
  | 'cinder_stride'
  | 'chain_lightning'
  | 'vampiric_ember'
  | 'frost_ward'
  | 'twin_flare';

export interface ArmourDef {
  id: ArmourSkinId;
  name: string;
  title: string;
  description: string;
  maxHpBonus: number;
  speedMult: number;
  dashCooldownMult: number;
  emberGainMult: number;
  scoreMult: number;
  primaryColor: string;
  scarfColors: [string, string];
}

export interface WeaponDef {
  id: WeaponId;
  name: string;
  style: string;
  description: string;
  damage: number;
  comboFinisherBonus: number;
  reach: number;
  halfArcRad: number;
  cooldown: number;
  knockback: number;
  arcColors: [string, string];
  flareMode: 'bolt' | 'twin' | 'mortar' | 'lance';
}

export interface DifficultyDef {
  id: DifficultyId;
  name: string;
  subtitle: string;
  enemyHpMult: number;
  enemySpeedMult: number;
  shardMult: number;
  scoreMult: number;
}

export interface UpgradeDef {
  id: UpgradeId;
  name: string;
  maxLevel: number;
  baseCost: number;
  costStep: number;
  description: string;
}

export interface MilestoneDef {
  id: string;
  name: string;
  description: string;
  metric: 'totalKills' | 'totalParries' | 'totalBraziers' | 'bestWave' | 'bestCombo' | 'wardensSlain';
  target: number;
  rewardShards: number;
}

export interface MetaProgress {
  shards: number;
  upgrades: Record<UpgradeId, number>;
  claimedMilestones: string[];
  totalRuns: number;
  totalKills: number;
  totalParries: number;
  totalBraziers: number;
  bestCombo: number;
  wardensSlain: number;
}

export interface RelicDef {
  id: RelicId;
  name: string;
  subtitle: string;
  description: string;
  accent: string;
}

export interface Vec2 {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface PlayerStats {
  hp: number;
  maxHp: number;
  ember: number;
  maxEmber: number;
  damageBonus: number;
  moveSpeedMult: number;
  dashCooldownMult: number;
  slashRangeMult: number;
  emberGainMult: number;
  scoreMult: number;
  shardMult: number;
  magnetRadius: number;
  revivesLeft: number;
  dashDropsCinders: boolean;
  parryNova: boolean;
  chainSpark: boolean;
  bloodforge: boolean;
  frostWard: boolean;
  twinFlare: boolean;
}

export interface HudSnapshot {
  mode: GameModeState;
  armourId: ArmourSkinId;
  weaponId: WeaponId;
  difficultyId: DifficultyId;
  hp: number;
  maxHp: number;
  ember: number;
  maxEmber: number;
  score: number;
  bestScore: number;
  bestWave: number;
  wave: number;
  waveModifier: WaveModifierId;
  waveModifierLabel: string;
  combo: number;
  comboTimer: number;
  feverActive: boolean;
  enemiesRemaining: number;
  dashReadyRatio: number;
  flareCost: number;
  litBraziers: number;
  totalBraziers: number;
  relics: RelicId[];
  relicChoices: RelicDef[];
  clearTimeSec: number;
  damageTaken: number;
  parriesCount: number;
  enemiesDefeated: number;
  runShards: number;
  totalShards: number;
  revivesLeft: number;
  bossHpRatio: number | null;
  bossName: string | null;
  muted: boolean;
  isEndless: boolean;
  meta: MetaProgress;
  newlyUnlockedMilestones: string[];
}

export const ARENA_WIDTH = 576;
export const ARENA_HEIGHT = 416;
export const WALL_THICKNESS = 24;
export const TILE_SIZE = 16;

export const VICTORY_TARGET_WAVE = 5;
export const FLARE_COST = 25;
export const NOVA_THRESHOLD = 100;
export const FEVER_COMBO_THRESHOLD = 10;

export const PILLARS: Rect[] = [
  { x: 164, y: 132, w: 28, h: 28 },
  { x: 384, y: 132, w: 28, h: 28 },
  { x: 164, y: 256, w: 28, h: 28 },
  { x: 384, y: 256, w: 28, h: 28 },
];

export const BRAZIER_POSITIONS: Vec2[] = [
  { x: 108, y: 96 },
  { x: 468, y: 96 },
  { x: 108, y: 320 },
  { x: 468, y: 320 },
];

export const ARMOUR_CATALOG: ArmourDef[] = [
  {
    id: 'cobalt',
    name: 'Lantern Cobalt',
    title: 'Balanced Cloak',
    description: 'Standard forge-warden mantle with balanced vitality and agility.',
    maxHpBonus: 0,
    speedMult: 1,
    dashCooldownMult: 1,
    emberGainMult: 1,
    scoreMult: 1,
    primaryColor: '#49658e',
    scarfColors: ['#e85d04', '#f48c06'],
  },
  {
    id: 'crimson',
    name: 'Crimson Plate',
    title: 'Heavy Vanguard',
    description: '+2 Max HP (1 extra Heart Socket) with reinforced forge-iron plates.',
    maxHpBonus: 2,
    speedMult: 0.94,
    dashCooldownMult: 1.05,
    emberGainMult: 1,
    scoreMult: 1,
    primaryColor: '#b91c1c',
    scarfColors: ['#ffd166', '#f4a241'],
  },
  {
    id: 'gilded',
    name: 'Gilded Brass',
    title: 'Solar Artificer',
    description: '+25% Ember generation and +15% bonus score from every kill.',
    maxHpBonus: 0,
    speedMult: 1.02,
    dashCooldownMult: 0.95,
    emberGainMult: 1.25,
    scoreMult: 1.15,
    primaryColor: '#d4a373',
    scarfColors: ['#38bdf8', '#7dd3fc'],
  },
  {
    id: 'obsidian',
    name: 'Obsidian Shade',
    title: 'Swift Stalker',
    description: '+16% Move speed and 22% faster Dash recharge, at -2 Max HP.',
    maxHpBonus: -2,
    speedMult: 1.16,
    dashCooldownMult: 0.78,
    emberGainMult: 1.05,
    scoreMult: 1.05,
    primaryColor: '#6d28d9',
    scarfColors: ['#c084fc', '#e879f9'],
  },
];

export const WEAPON_CATALOG: WeaponDef[] = [
  {
    id: 'sun_blade',
    name: 'Sun-Blade',
    style: 'Balanced Sword',
    description: 'Crisp 3-hit combo arc and piercing Lantern Bolt flare.',
    damage: 1,
    comboFinisherBonus: 1,
    reach: 34,
    halfArcRad: Math.PI / 3,
    cooldown: 0.22,
    knockback: 130,
    arcColors: ['#f48c06', '#ffd166'],
    flareMode: 'bolt',
  },
  {
    id: 'cinder_daggers',
    name: 'Cinder Daggers',
    style: 'Rapid Dual Blades',
    description: 'Blistering fast swings and Twin Split Spark flare bolts.',
    damage: 1,
    comboFinisherBonus: 0,
    reach: 28,
    halfArcRad: Math.PI / 4,
    cooldown: 0.13,
    knockback: 85,
    arcColors: ['#38bdf8', '#e0f2fe'],
    flareMode: 'twin',
  },
  {
    id: 'forge_hammer',
    name: 'Forge Greathammer',
    style: 'Heavy Crusher',
    description: 'Wide 150-degree slam with +1 base damage and explosive Magma Mortar.',
    damage: 2,
    comboFinisherBonus: 1,
    reach: 40,
    halfArcRad: (Math.PI * 5) / 12,
    cooldown: 0.36,
    knockback: 205,
    arcColors: ['#dc2626', '#ffba08'],
    flareMode: 'mortar',
  },
  {
    id: 'crescent_halberd',
    name: 'Crescent Halberd',
    style: 'Long-Reach Polearm',
    description: 'Extended sweep reach for safe spacing and Piercing Lance flare.',
    damage: 1,
    comboFinisherBonus: 1,
    reach: 48,
    halfArcRad: Math.PI / 3.6,
    cooldown: 0.27,
    knockback: 155,
    arcColors: ['#a78bfa', '#f5f3ff'],
    flareMode: 'lance',
  },
];

export const DIFFICULTY_CATALOG: DifficultyDef[] = [
  {
    id: 'standard',
    name: 'Standard',
    subtitle: '1.0x Shards',
    enemyHpMult: 1,
    enemySpeedMult: 1,
    shardMult: 1,
    scoreMult: 1,
  },
  {
    id: 'hardened',
    name: 'Hardened',
    subtitle: '1.5x Shards · Tougher Foes',
    enemyHpMult: 1.25,
    enemySpeedMult: 1.12,
    shardMult: 1.5,
    scoreMult: 1.35,
  },
  {
    id: 'inferno',
    name: 'Inferno',
    subtitle: '2.0x Shards · High Speed',
    enemyHpMult: 1.5,
    enemySpeedMult: 1.22,
    shardMult: 2,
    scoreMult: 1.75,
  },
];

export const UPGRADE_CATALOG: UpgradeDef[] = [
  {
    id: 'vitality',
    name: 'Kindled Heart',
    maxLevel: 3,
    baseCost: 35,
    costStep: 35,
    description: '+1 Starting Max HP per rank (extra Heart Socket at rank 2).',
  },
  {
    id: 'temper',
    name: 'Anvil Temper',
    maxLevel: 3,
    baseCost: 45,
    costStep: 45,
    description: '+15% Cinder Shards per rank; Rank 3 grants +1 starting weapon damage.',
  },
  {
    id: 'agility',
    name: 'Quicksilver Stride',
    maxLevel: 3,
    baseCost: 40,
    costStep: 40,
    description: '+6% Move speed and 8% faster Dash recharge per rank.',
  },
  {
    id: 'magnet',
    name: 'Lodestone Lantern',
    maxLevel: 3,
    baseCost: 30,
    costStep: 30,
    description: 'Wider shard pickup magnet and +10% Ember generation per rank.',
  },
  {
    id: 'revive',
    name: 'Phoenix Wick',
    maxLevel: 1,
    baseCost: 140,
    costStep: 0,
    description: 'Revive once per run at 0 HP with 4 HP and a Solar Nova blast.',
  },
];

export const MILESTONE_CATALOG: MilestoneDef[] = [
  {
    id: 'slayer_25',
    name: 'First Ember',
    description: 'Defeat 25 clockwork foes across any runs.',
    metric: 'totalKills',
    target: 25,
    rewardShards: 40,
  },
  {
    id: 'parry_10',
    name: 'Mirror Reflex',
    description: 'Trigger 10 Ember Parries or projectile deflections.',
    metric: 'totalParries',
    target: 10,
    rewardShards: 60,
  },
  {
    id: 'torch_12',
    name: 'Crypt Torchbearer',
    description: 'Ignite 12 arena braziers.',
    metric: 'totalBraziers',
    target: 12,
    rewardShards: 50,
  },
  {
    id: 'combo_12',
    name: 'Forge Fever',
    description: 'Reach a 12x combat combo in a single run.',
    metric: 'bestCombo',
    target: 12,
    rewardShards: 75,
  },
  {
    id: 'warden_1',
    name: 'Warden Breaker',
    description: 'Defeat the Furnace Warden on Wave 5.',
    metric: 'wardensSlain',
    target: 1,
    rewardShards: 120,
  },
  {
    id: 'endless_8',
    name: 'Ash Eternal',
    description: 'Reach Wave 8 in Endless mode.',
    metric: 'bestWave',
    target: 8,
    rewardShards: 160,
  },
];

export const RELIC_CATALOG: RelicDef[] = [
  {
    id: 'twin_edge',
    name: 'Sun-Tempered Edge',
    subtitle: 'Blade Upgrade',
    description: '+1 Weapon damage and 22% wider slash reach.',
    accent: '#f59e0b',
  },
  {
    id: 'ash_step',
    name: 'Ash-Step Boots',
    subtitle: 'Mobility',
    description: '+15% Move speed and 25% faster Dash recharge.',
    accent: '#38bdf8',
  },
  {
    id: 'solar_wick',
    name: 'Eternal Wick',
    subtitle: 'Lantern Fuel',
    description: '+45% Ember gain and restores 25 Ember immediately.',
    accent: '#fb7185',
  },
  {
    id: 'heartstone',
    name: 'Heartstone Vessel',
    subtitle: 'Vitality',
    description: '+2 Max HP (1 Heart Socket) and heals 4 HP.',
    accent: '#4ade80',
  },
  {
    id: 'parry_spark',
    name: 'Mirror Guard',
    subtitle: 'Counter Mastery',
    description: 'Ember Parries unleash a shockwave that damages nearby foes.',
    accent: '#e879f9',
  },
  {
    id: 'cinder_stride',
    name: 'Cinder Wake',
    subtitle: 'Dash Trail',
    description: 'Dashing leaves scorching ember mines that burn enemies.',
    accent: '#f97316',
  },
  {
    id: 'chain_lightning',
    name: 'Storm Coil',
    subtitle: 'Arc Synergy',
    description: 'Melee strikes arc a spark bolt to 1 nearby enemy for 1 damage.',
    accent: '#38bdf8',
  },
  {
    id: 'vampiric_ember',
    name: 'Bloodforge Ruby',
    subtitle: 'Sustain',
    description: 'Every 8 foes defeated restores 1 HP.',
    accent: '#ef4444',
  },
  {
    id: 'frost_ward',
    name: 'Frost-Iron Rune',
    subtitle: 'Defense',
    description: 'Taking damage unleashes a shockwave that stuns nearby enemies.',
    accent: '#67e8f9',
  },
  {
    id: 'twin_flare',
    name: 'Split Prism',
    subtitle: 'Lantern Upgrade',
    description: 'Lantern Flares fire an extra angled spark bolt.',
    accent: '#fbbf24',
  },
];
