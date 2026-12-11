import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  ARMOUR_CATALOG,
  ArmourDef,
  ArmourSkinId,
  DIFFICULTY_CATALOG,
  DifficultyDef,
  DifficultyId,
  EnemyKind,
  MILESTONE_CATALOG,
  MetaProgress,
  PlayerStats,
  RELIC_CATALOG,
  Rect,
  RelicDef,
  RelicId,
  UPGRADE_CATALOG,
  UpgradeId,
  Vec2,
  WALL_THICKNESS,
  WEAPON_CATALOG,
  WaveModifierId,
  WeaponDef,
  WeaponId,
} from './types';

export interface WaveSpawnPlan {
  wave: number;
  enemies: EnemyKind[];
  speedScale: number;
  hpScale: number;
  maxAttackTokens: number;
  modifier: WaveModifierId;
  modifierLabel: string;
}

export function createDefaultMetaProgress(): MetaProgress {
  return {
    shards: 0,
    upgrades: {
      vitality: 0,
      temper: 0,
      agility: 0,
      magnet: 0,
      revive: 0,
    },
    claimedMilestones: [],
    totalRuns: 0,
    totalKills: 0,
    totalParries: 0,
    totalBraziers: 0,
    bestCombo: 0,
    wardensSlain: 0,
  };
}

export function getArmourDef(id: ArmourSkinId): ArmourDef {
  return ARMOUR_CATALOG.find((a) => a.id === id) ?? ARMOUR_CATALOG[0];
}

export function getWeaponDef(id: WeaponId): WeaponDef {
  return WEAPON_CATALOG.find((w) => w.id === id) ?? WEAPON_CATALOG[0];
}

export function getDifficultyDef(id: DifficultyId): DifficultyDef {
  return DIFFICULTY_CATALOG.find((d) => d.id === id) ?? DIFFICULTY_CATALOG[0];
}

export function getUpgradeCost(id: UpgradeId, currentLevel: number): number | null {
  const def = UPGRADE_CATALOG.find((u) => u.id === id);
  if (!def || currentLevel >= def.maxLevel) return null;
  return def.baseCost + currentLevel * def.costStep;
}

export function createLoadoutStats(
  armourId: ArmourSkinId,
  meta?: MetaProgress,
  difficultyId: DifficultyId = 'standard'
): PlayerStats {
  const armour = getArmourDef(armourId);
  const diff = getDifficultyDef(difficultyId);
  const upg = meta?.upgrades ?? createDefaultMetaProgress().upgrades;

  const maxHp = Math.max(4, 10 + armour.maxHpBonus + (upg.vitality || 0));
  const temperLvl = upg.temper || 0;
  const agilityLvl = upg.agility || 0;
  const magnetLvl = upg.magnet || 0;

  return {
    hp: maxHp,
    maxHp,
    ember: 50,
    maxEmber: 100,
    damageBonus: temperLvl >= 3 ? 1 : 0,
    moveSpeedMult: armour.speedMult * (1 + agilityLvl * 0.06),
    dashCooldownMult: armour.dashCooldownMult * (1 - agilityLvl * 0.08),
    slashRangeMult: 1,
    emberGainMult: armour.emberGainMult * (1 + magnetLvl * 0.1),
    scoreMult: armour.scoreMult * diff.scoreMult,
    shardMult: diff.shardMult * (1 + temperLvl * 0.15),
    magnetRadius: 42 + magnetLvl * 26,
    revivesLeft: upg.revive || 0,
    dashDropsCinders: false,
    parryNova: false,
    chainSpark: false,
    bloodforge: false,
    frostWard: false,
    twinFlare: false,
  };
}

/**
 * Evaluates all un-claimed milestones and returns newly unlocked milestone IDs + total reward shards.
 */
export function evaluateMilestones(
  meta: MetaProgress,
  bestWave: number
): { unlockedIds: string[]; rewardShards: number } {
  const claimed = new Set(meta.claimedMilestones);
  const unlockedIds: string[] = [];
  let rewardShards = 0;

  for (const m of MILESTONE_CATALOG) {
    if (claimed.has(m.id)) continue;
    const value = m.metric === 'bestWave' ? bestWave : meta[m.metric];
    if (value >= m.target) {
      unlockedIds.push(m.id);
      rewardShards += m.rewardShards;
    }
  }

  return { unlockedIds, rewardShards };
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function normalizeVec(x: number, y: number): Vec2 {
  const len = Math.hypot(x, y);
  if (len <= 1e-6) {
    return { x: 0, y: 0 };
  }
  return { x: x / len, y: y / len };
}

export function angleBetween(ax: number, ay: number, bx: number, by: number): number {
  return Math.atan2(by - ay, bx - ax);
}

export function angleDiff(a: number, b: number): number {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/**
 * Resolves circle vs AABB overlap and returns pushed-out position + whether a collision occurred.
 */
export function resolveCircleRect(
  cx: number,
  cy: number,
  radius: number,
  rect: Rect
): { x: number; y: number; hit: boolean } {
  const closestX = clamp(cx, rect.x, rect.x + rect.w);
  const closestY = clamp(cy, rect.y, rect.y + rect.h);
  const dx = cx - closestX;
  const dy = cy - closestY;
  const distSq = dx * dx + dy * dy;

  if (distSq >= radius * radius) {
    return { x: cx, y: cy, hit: false };
  }

  const dist = Math.sqrt(distSq);
  if (dist > 1e-5) {
    const overlap = radius - dist;
    return {
      x: cx + (dx / dist) * overlap,
      y: cy + (dy / dist) * overlap,
      hit: true,
    };
  }

  const leftPen = cx - rect.x;
  const rightPen = rect.x + rect.w - cx;
  const topPen = cy - rect.y;
  const bottomPen = rect.y + rect.h - cy;
  const minPen = Math.min(leftPen, rightPen, topPen, bottomPen);

  if (minPen === leftPen) return { x: rect.x - radius, y: cy, hit: true };
  if (minPen === rightPen) return { x: rect.x + rect.w + radius, y: cy, hit: true };
  if (minPen === topPen) return { x: cx, y: rect.y - radius, hit: true };
  return { x: cx, y: rect.y + rect.h + radius, hit: true };
}

/**
 * Clamps a circle entity inside the playable arena walls and resolves pillar obstacles.
 */
export function constrainToArena(
  x: number,
  y: number,
  radius: number,
  pillars: Rect[]
): { x: number; y: number; hitWall: boolean; hitPillar: boolean } {
  let nx = x;
  let ny = y;
  let hitWall = false;
  let hitPillar = false;

  const minX = WALL_THICKNESS + radius;
  const maxX = ARENA_WIDTH - WALL_THICKNESS - radius;
  const minY = WALL_THICKNESS + radius;
  const maxY = ARENA_HEIGHT - WALL_THICKNESS - radius;

  if (nx < minX) {
    nx = minX;
    hitWall = true;
  } else if (nx > maxX) {
    nx = maxX;
    hitWall = true;
  }

  if (ny < minY) {
    ny = minY;
    hitWall = true;
  } else if (ny > maxY) {
    ny = maxY;
    hitWall = true;
  }

  for (const pillar of pillars) {
    const res = resolveCircleRect(nx, ny, radius, pillar);
    if (res.hit) {
      nx = res.x;
      ny = res.y;
      hitPillar = true;
    }
  }

  return { x: nx, y: ny, hitWall, hitPillar };
}

/**
 * Checks if a target circle lies within a melee slash sector.
 */
export function isWithinSlashArc(
  originX: number,
  originY: number,
  slashAngle: number,
  reach: number,
  halfArcRad: number,
  targetX: number,
  targetY: number,
  targetRadius: number
): boolean {
  const dx = targetX - originX;
  const dy = targetY - originY;
  const dist = Math.hypot(dx, dy);
  if (dist > reach + targetRadius) {
    return false;
  }
  if (dist <= targetRadius + 4) {
    return true;
  }
  const dir = Math.atan2(dy, dx);
  return Math.abs(angleDiff(slashAngle, dir)) <= halfArcRad;
}

/**
 * Computes score award scaled by active combo and lit brazier bonus.
 */
export function calculateKillScore(
  basePoints: number,
  combo: number,
  litBraziers: number,
  wasParryOrDeflect = false
): number {
  const comboMult = 1 + Math.min(combo, 20) * 0.15;
  const brazierMult = 1 + litBraziers * 0.1;
  const styleMult = wasParryOrDeflect ? 1.5 : 1;
  return Math.round(basePoints * comboMult * brazierMult * styleMult);
}

/**
 * Multi-knob difficulty ramp, wave modifier events, and enemy roster builder per wave.
 */
export function buildWavePlan(wave: number): WaveSpawnPlan {
  const w = Math.max(1, Math.floor(wave));
  const enemies: EnemyKind[] = [];
  let modifier: WaveModifierId = 'none';
  let modifierLabel = '';

  if (w === 1) {
    enemies.push('mite', 'mite', 'mite', 'acolyte');
  } else if (w === 2) {
    modifier = 'brazier_surge';
    modifierLabel = 'Brazier Surge';
    enemies.push('mite', 'mite', 'mite', 'acolyte', 'acolyte', 'brute');
  } else if (w === 3) {
    modifier = 'cinder_storm';
    modifierLabel = 'Cinder Storm';
    enemies.push('mite', 'mite', 'acolyte', 'acolyte', 'brute', 'spire');
  } else if (w === 4) {
    modifier = 'iron_bastion';
    modifierLabel = 'Iron Bastion';
    enemies.push('mite', 'mite', 'acolyte', 'acolyte', 'brute', 'brute', 'spire');
  } else if (w % 5 === 0) {
    modifier = 'warden_boss';
    modifierLabel = w >= 10 ? 'Abyssal Warden' : 'Furnace Warden';
    enemies.push('warden', 'mite', 'mite', 'acolyte');
    if (w >= 10) {
      enemies.push('brute', 'spire');
    }
  } else {
    const cycle: WaveModifierId[] = ['swarm_surge', 'cinder_storm', 'brazier_surge', 'iron_bastion'];
    modifier = cycle[w % cycle.length];
    modifierLabel =
      modifier === 'swarm_surge'
        ? 'Swarm Surge'
        : modifier === 'cinder_storm'
          ? 'Cinder Storm'
          : modifier === 'brazier_surge'
            ? 'Brazier Surge'
            : 'Iron Bastion';

    const budget = 6 + Math.min(14, Math.floor((w - 2) * 1.7));
    const pool: EnemyKind[] =
      modifier === 'swarm_surge'
        ? ['mite', 'mite', 'acolyte', 'mite']
        : modifier === 'iron_bastion'
          ? ['brute', 'spire', 'acolyte', 'brute']
          : ['mite', 'acolyte', 'brute', 'spire'];
    for (let i = 0; i < budget; i++) {
      enemies.push(pool[(i * 3 + w) % pool.length]);
    }
  }

  return {
    wave: w,
    enemies,
    speedScale: 1 + Math.min(0.65, (w - 1) * 0.055),
    hpScale: 1 + Math.floor((w - 1) / 3) * 0.25,
    maxAttackTokens: Math.min(5, 2 + Math.floor(w / 2)),
    modifier,
    modifierLabel,
  };
}

/**
 * Picks up to 3 distinct relics to offer between waves (falling back cleanly if all collected).
 */
export function pickRelicDraft(
  ownedRelics: RelicId[],
  seed: number
): RelicDef[] {
  const ownedSet = new Set(ownedRelics);
  const unowned = RELIC_CATALOG.filter((r) => !ownedSet.has(r.id));
  const source = unowned.length >= 3 ? [...unowned] : [...RELIC_CATALOG];

  let s = Math.abs(Math.floor(seed)) || 1;
  for (let i = source.length - 1; i > 0; i--) {
    s = (s * 1664525 + 1013904223) >>> 0;
    const j = s % (i + 1);
    const tmp = source[i];
    source[i] = source[j];
    source[j] = tmp;
  }

  return source.slice(0, 3);
}

/**
 * Computes responsive integer pixel scale so the canvas always fills the viewport with crisp pixels.
 */
export function computePixelScale(viewportWidth: number, viewportHeight: number): number {
  const shortSide = Math.min(viewportWidth, viewportHeight);
  if (shortSide <= 460) {
    return 2;
  }
  return clamp(Math.round(shortSide / 280), 2, 5);
}

/**
 * Formats integer score/HUD figures cleanly.
 */
export function formatHudInt(n: number): string {
  return Math.round(n).toLocaleString('en-US');
}
