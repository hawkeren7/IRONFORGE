import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWavePlan,
  calculateKillScore,
  computePixelScale,
  constrainToArena,
  createDefaultMetaProgress,
  createLoadoutStats,
  evaluateMilestones,
  getArmourDef,
  getUpgradeCost,
  getWeaponDef,
  isWithinSlashArc,
  normalizeVec,
  pickRelicDraft,
  resolveCircleRect,
} from './rules';
import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  ARMOUR_CATALOG,
  PILLARS,
  RELIC_CATALOG,
  WALL_THICKNESS,
  WEAPON_CATALOG,
} from './types';

test('normalizeVec returns unit vector or zero vector', () => {
  const unit = normalizeVec(3, 4);
  assert.ok(Math.abs(unit.x - 0.6) < 1e-6);
  assert.ok(Math.abs(unit.y - 0.8) < 1e-6);

  const zero = normalizeVec(0, 0);
  assert.deepEqual(zero, { x: 0, y: 0 });
});

test('constrainToArena keeps player inside walls and outside pillars', () => {
  const clamped = constrainToArena(4, 4, 7, PILLARS);
  assert.equal(clamped.hitWall, true);
  assert.equal(clamped.x, WALL_THICKNESS + 7);
  assert.equal(clamped.y, WALL_THICKNESS + 7);

  const insideBottomRight = constrainToArena(ARENA_WIDTH + 50, ARENA_HEIGHT + 50, 7, PILLARS);
  assert.equal(insideBottomRight.hitWall, true);
  assert.equal(insideBottomRight.x, ARENA_WIDTH - WALL_THICKNESS - 7);
  assert.equal(insideBottomRight.y, ARENA_HEIGHT - WALL_THICKNESS - 7);

  const firstPillar = PILLARS[0];
  const pillarPush = resolveCircleRect(firstPillar.x - 2, firstPillar.y + 10, 7, firstPillar);
  assert.equal(pillarPush.hit, true);
  assert.ok(pillarPush.x <= firstPillar.x - 7 + 1e-5);
});

test('isWithinSlashArc detects enemies in front sector and ignores behind', () => {
  assert.equal(isWithinSlashArc(100, 100, 0, 34, Math.PI / 3, 126, 104, 6), true);
  assert.equal(isWithinSlashArc(100, 100, 0, 34, Math.PI / 3, 60, 100, 6), false);
  assert.equal(isWithinSlashArc(100, 100, 0, 34, Math.PI / 3, 150, 100, 6), false);
});

test('calculateKillScore scales cleanly with combo, braziers, and deflect bonus', () => {
  assert.equal(calculateKillScore(100, 0, 0, false), 100);
  assert.equal(calculateKillScore(100, 4, 2, false), 192);
  assert.equal(calculateKillScore(100, 0, 0, true), 150);
});

test('buildWavePlan introduces enemy diversity, wave modifiers, and boss on wave 5', () => {
  const w1 = buildWavePlan(1);
  assert.ok(w1.enemies.includes('mite'));
  assert.ok(w1.enemies.includes('acolyte'));
  assert.equal(w1.maxAttackTokens, 2);

  const w3 = buildWavePlan(3);
  assert.ok(w3.enemies.includes('brute'));
  assert.ok(w3.enemies.includes('spire'));
  assert.equal(w3.modifier, 'cinder_storm');

  const w5 = buildWavePlan(5);
  assert.ok(w5.enemies.includes('warden'));
  assert.equal(w5.modifier, 'warden_boss');
  assert.ok(w5.speedScale > w1.speedScale);
});

test('pickRelicDraft offers 3 unique relics from expanded catalog preferring unowned ones', () => {
  assert.equal(RELIC_CATALOG.length, 10);
  const draft1 = pickRelicDraft([], 42);
  assert.equal(draft1.length, 3);
  assert.equal(new Set(draft1.map((r) => r.id)).size, 3);

  const draft2 = pickRelicDraft(['twin_edge', 'ash_step', 'solar_wick'], 99);
  assert.equal(draft2.length, 3);
  assert.ok(!draft2.some((r) => r.id === 'twin_edge'));
});

test('computePixelScale picks crisp integer scale across desktop and mobile', () => {
  assert.equal(computePixelScale(1440, 900), 3);
  assert.equal(computePixelScale(390, 844), 2);
});

test('armour skins, weapons, meta upgrades, and milestones compute cleanly', () => {
  assert.equal(ARMOUR_CATALOG.length, 4);
  assert.equal(WEAPON_CATALOG.length, 4);

  const meta = createDefaultMetaProgress();
  meta.upgrades.vitality = 2;
  meta.upgrades.temper = 3;
  meta.upgrades.agility = 2;
  meta.upgrades.revive = 1;

  const stats = createLoadoutStats('crimson', meta, 'hardened');
  assert.equal(stats.maxHp, 14);
  assert.equal(stats.damageBonus, 1);
  assert.equal(stats.revivesLeft, 1);
  assert.ok(stats.shardMult > 2);

  assert.equal(getUpgradeCost('vitality', 0), 35);
  assert.equal(getUpgradeCost('vitality', 3), null);

  const gilded = getArmourDef('gilded');
  assert.ok(gilded.scoreMult > 1);
  const hammer = getWeaponDef('forge_hammer');
  assert.equal(hammer.damage, 2);

  meta.totalKills = 30;
  meta.totalParries = 12;
  const evalRes = evaluateMilestones(meta, 5);
  assert.ok(evalRes.unlockedIds.includes('slayer_25'));
  assert.ok(evalRes.unlockedIds.includes('parry_10'));
  assert.equal(evalRes.rewardShards, 100);
});
