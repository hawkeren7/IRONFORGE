import { retroAudio } from './audio';
import {
  angleBetween,
  buildWavePlan,
  calculateKillScore,
  clamp,
  computePixelScale,
  constrainToArena,
  createDefaultMetaProgress,
  createLoadoutStats,
  evaluateMilestones,
  getArmourDef,
  getDifficultyDef,
  getUpgradeCost,
  getWeaponDef,
  isWithinSlashArc,
  normalizeVec,
  pickRelicDraft,
} from './rules';
import { getSpriteSheet, SpritePair, SpriteSheet } from './sprites';
import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  ArmourSkinId,
  BRAZIER_POSITIONS,
  DifficultyId,
  EnemyKind,
  FEVER_COMBO_THRESHOLD,
  FLARE_COST,
  GameModeState,
  HudSnapshot,
  MetaProgress,
  NOVA_THRESHOLD,
  PILLARS,
  PlayerStats,
  RelicDef,
  RelicId,
  TILE_SIZE,
  UpgradeId,
  VICTORY_TARGET_WAVE,
  WALL_THICKNESS,
  WaveModifierId,
  WeaponId,
} from './types';

interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  drag: number;
  gravity: number;
}

interface FloatingText {
  active: boolean;
  x: number;
  y: number;
  vy: number;
  life: number;
  maxLife: number;
  text: string;
  color: string;
}

interface Afterimage {
  active: boolean;
  x: number;
  y: number;
  facingX: number;
  life: number;
  maxLife: number;
}

interface CinderMine {
  active: boolean;
  x: number;
  y: number;
  life: number;
  tickTimer: number;
}

interface SlashArc {
  active: boolean;
  x: number;
  y: number;
  angle: number;
  reach: number;
  halfArc: number;
  life: number;
  maxLife: number;
  comboStep: number;
}

interface Projectile {
  active: boolean;
  fromPlayer: boolean;
  deflected: boolean;
  isNova: boolean;
  isExplosive: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  life: number;
  color: string;
  pierce: number;
}

interface EnemyEntity {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  speed: number;
  facingX: number;
  walkDist: number;
  hitFlash: number;
  state: 'spawn' | 'move' | 'windup' | 'attack' | 'recover' | 'stunned' | 'dying';
  stateTimer: number;
  attackAngle: number;
  hasToken: boolean;
  strafeSign: number;
  dyingTimer: number;
  knockAngle: number;
  burstStep: number;
}

interface BrazierState {
  x: number;
  y: number;
  litTimer: number;
  maxLit: number;
  flickerOffset: number;
}

interface ScarfNode {
  x: number;
  y: number;
}

interface Pickup {
  active: boolean;
  kind: 'shard' | 'heart';
  x: number;
  y: number;
  vx: number;
  vy: number;
  value: number;
  life: number;
}

interface HazardStrike {
  active: boolean;
  x: number;
  y: number;
  timer: number;
  maxTimer: number;
  radius: number;
  parried: boolean;
}

interface LightningArc {
  active: boolean;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  life: number;
}

const PARTICLE_POOL_SIZE = 260;
const TEXT_POOL_SIZE = 40;
const AFTERIMAGE_POOL_SIZE = 18;
const CINDER_MINE_POOL_SIZE = 20;
const PROJECTILE_POOL_SIZE = 96;
const PICKUP_POOL_SIZE = 48;
const HAZARD_POOL_SIZE = 16;
const LIGHTNING_POOL_SIZE = 12;
const STORAGE_BEST_SCORE = 'ironwick_best_score_v1';
const STORAGE_BEST_WAVE = 'ironwick_best_wave_v1';
const STORAGE_ARMOUR = 'ironwick_armour_v1';
const STORAGE_WEAPON = 'ironwick_weapon_v1';
const STORAGE_META = 'ironwick_meta_v1';
const STORAGE_DIFF = 'ironwick_diff_v1';

export class IronwickEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private arenaBg: HTMLCanvasElement;
  private sheet: SpriteSheet;

  private onHudChange: (snapshot: HudSnapshot) => void;
  private rafId: number | null = null;
  private lastTimestamp = 0;
  private resizeObserver: ResizeObserver | null = null;

  private viewW = 480;
  private viewH = 300;
  private pixelScale = 3;

  // Game mode & meta
  private mode: GameModeState = 'title';
  private isEndless = false;
  private armourId: ArmourSkinId = 'cobalt';
  private weaponId: WeaponId = 'sun_blade';
  private difficultyId: DifficultyId = 'standard';
  private meta: MetaProgress = createDefaultMetaProgress();
  private newlyUnlockedMilestones: string[] = [];
  private elapsedRunTime = 0;
  private titleTime = 0;
  private wave = 1;
  private waveModifier: WaveModifierId = 'none';
  private waveModifierLabel = '';
  private stormHazardTimer = 0;
  private anvilShrineActive = false;
  private score = 0;
  private bestScore = 0;
  private bestWave = 1;
  private combo = 0;
  private comboTimer = 0;
  private runMaxCombo = 0;
  private damageTaken = 0;
  private parriesCount = 0;
  private enemiesDefeated = 0;
  private runShards = 0;
  private runBraziersLit = 0;
  private runWardensSlain = 0;
  private bankedRunRecorded = false;
  private bankedShards = 0;
  private bankedKills = 0;
  private bankedParries = 0;
  private bankedBraziers = 0;
  private bankedWardens = 0;
  private bloodforgeKillCounter = 0;
  private hitstopTimer = 0;
  private trauma = 0;
  private waveBannerTimer = 0;
  private deathBeatTimer = 0;
  private pendingDefeat = false;

  // Relics
  private relics: RelicId[] = [];
  private relicChoices: RelicDef[] = [];

  // Camera
  private camX = ARENA_WIDTH / 2;
  private camY = ARENA_HEIGHT / 2;

  // Player
  private playerX = ARENA_WIDTH / 2;
  private playerY = ARENA_HEIGHT / 2 + 26;
  private playerVx = 0;
  private playerVy = 0;
  private playerFacingX = 1;
  private aimAngle = 0;
  private playerWalkDist = 0;
  private scaleX = 1;
  private scaleY = 1;
  private invulnTimer = 0;
  private hurtBlinkTimer = 0;
  private hitFlashTimer = 0;
  private dashTimer = 0;
  private dashCooldown = 0;
  private dashDirX = 1;
  private dashDirY = 0;
  private dashTrailTick = 0;
  private slashCooldown = 0;
  private slashComboStep = 0;
  private slashComboResetTimer = 0;
  private flareCooldown = 0;
  private emberRegenAccum = 0;

  private stats: PlayerStats = this.createDefaultStats();
  private scarf: ScarfNode[] = [];

  // Input
  private heldKeys = new Set<string>();
  private dashBuffer = 0;
  private slashBuffer = 0;
  private flareBuffer = 0;
  private pointerScreenX = 0;
  private pointerScreenY = 0;
  private hasPointerMoved = false;
  private touchMoveX = 0;
  private touchMoveY = 0;

  // Entities & Pools
  private enemies: EnemyEntity[] = [];
  private nextEnemyId = 1;
  private pendingSpawns: EnemyKind[] = [];
  private spawnTimer = 0;
  private waveSpeedScale = 1;
  private waveHpScale = 1;
  private maxAttackTokens = 2;

  private braziers: BrazierState[] = [];
  private particles: Particle[] = [];
  private particleCursor = 0;
  private floatingTexts: FloatingText[] = [];
  private textCursor = 0;
  private afterimages: Afterimage[] = [];
  private afterimageCursor = 0;
  private cinderMines: CinderMine[] = [];
  private mineCursor = 0;
  private projectiles: Projectile[] = [];
  private projectileCursor = 0;
  private pickups: Pickup[] = [];
  private pickupCursor = 0;
  private hazardStrikes: HazardStrike[] = [];
  private hazardCursor = 0;
  private lightningArcs: LightningArc[] = [];
  private lightningCursor = 0;
  private slashArc: SlashArc = {
    active: false,
    x: 0,
    y: 0,
    angle: 0,
    reach: 34,
    halfArc: Math.PI / 3,
    life: 0,
    maxLife: 0.14,
    comboStep: 0,
  };

  private lastHudEmitTime = 0;
  private hudDirty = true;

  constructor(canvas: HTMLCanvasElement, onHudChange: (snapshot: HudSnapshot) => void) {
    this.canvas = canvas;
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) {
      throw new Error('Could not acquire 2D canvas context');
    }
    this.ctx = context;
    this.ctx.imageSmoothingEnabled = false;
    this.onHudChange = onHudChange;
    this.sheet = getSpriteSheet();
    this.arenaBg = this.bakeArenaBackground();

    this.loadPersistentBest();
    this.initPools();
    this.initBraziers();
    this.resetScarf();

    this.handleResize();
    this.bindEvents();
    this.syncBodyState();
    this.emitHud(true);

    this.lastTimestamp = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  private createDefaultStats(): PlayerStats {
    return createLoadoutStats(this.armourId, this.meta, this.difficultyId);
  }

  private loadPersistentBest(): void {
    try {
      const s = Number(localStorage.getItem(STORAGE_BEST_SCORE) || '0');
      const w = Number(localStorage.getItem(STORAGE_BEST_WAVE) || '1');
      if (Number.isFinite(s) && s > 0) this.bestScore = s;
      if (Number.isFinite(w) && w > 1) this.bestWave = w;

      const savedArmour = localStorage.getItem(STORAGE_ARMOUR) as ArmourSkinId | null;
      if (savedArmour && ['cobalt', 'crimson', 'gilded', 'obsidian'].includes(savedArmour)) {
        this.armourId = savedArmour;
      }
      const savedWeapon = localStorage.getItem(STORAGE_WEAPON) as WeaponId | null;
      if (savedWeapon && ['sun_blade', 'cinder_daggers', 'forge_hammer', 'crescent_halberd'].includes(savedWeapon)) {
        this.weaponId = savedWeapon;
      }
      const savedDiff = localStorage.getItem(STORAGE_DIFF) as DifficultyId | null;
      if (savedDiff && ['standard', 'hardened', 'inferno'].includes(savedDiff)) {
        this.difficultyId = savedDiff;
      }
      const savedMetaRaw = localStorage.getItem(STORAGE_META);
      if (savedMetaRaw) {
        const parsed = JSON.parse(savedMetaRaw) as Partial<MetaProgress>;
        const def = createDefaultMetaProgress();
        this.meta = {
          ...def,
          ...parsed,
          upgrades: {
            ...def.upgrades,
            ...(parsed.upgrades ?? {}),
          },
          claimedMilestones: Array.isArray(parsed.claimedMilestones) ? parsed.claimedMilestones : [],
        };
      }
      this.stats = this.createDefaultStats();
    } catch {
      // Ignore storage errors
    }
  }

  private saveMeta(): void {
    try {
      localStorage.setItem(STORAGE_META, JSON.stringify(this.meta));
    } catch {
      // Ignore storage errors
    }
  }

  private savePersistentBest(): void {
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
    }
    if (this.wave > this.bestWave) {
      this.bestWave = this.wave;
    }
    try {
      localStorage.setItem(STORAGE_BEST_SCORE, String(Math.round(this.bestScore)));
      localStorage.setItem(STORAGE_BEST_WAVE, String(this.bestWave));
    } catch {
      // Ignore storage errors
    }
  }

  private bankRunProgress(): void {
    this.savePersistentBest();

    if (!this.bankedRunRecorded) {
      this.meta.totalRuns += 1;
      this.bankedRunRecorded = true;
    }

    const deltaShards = Math.max(0, this.runShards - this.bankedShards);
    const deltaKills = Math.max(0, this.enemiesDefeated - this.bankedKills);
    const deltaParries = Math.max(0, this.parriesCount - this.bankedParries);
    const deltaBraziers = Math.max(0, this.runBraziersLit - this.bankedBraziers);
    const deltaWardens = Math.max(0, this.runWardensSlain - this.bankedWardens);

    this.meta.shards += deltaShards;
    this.meta.totalKills += deltaKills;
    this.meta.totalParries += deltaParries;
    this.meta.totalBraziers += deltaBraziers;
    this.meta.wardensSlain += deltaWardens;
    this.meta.bestCombo = Math.max(this.meta.bestCombo, this.runMaxCombo);

    this.bankedShards = this.runShards;
    this.bankedKills = this.enemiesDefeated;
    this.bankedParries = this.parriesCount;
    this.bankedBraziers = this.runBraziersLit;
    this.bankedWardens = this.runWardensSlain;

    const evalRes = evaluateMilestones(this.meta, this.bestWave);
    if (evalRes.unlockedIds.length > 0) {
      this.meta.claimedMilestones = [...this.meta.claimedMilestones, ...evalRes.unlockedIds];
      this.meta.shards += evalRes.rewardShards;
      this.newlyUnlockedMilestones = [...this.newlyUnlockedMilestones, ...evalRes.unlockedIds];
    }

    this.saveMeta();
  }

  private initPools(): void {
    this.particles = Array.from({ length: PARTICLE_POOL_SIZE }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      life: 0,
      maxLife: 1,
      size: 2,
      color: '#ffb703',
      drag: 0.92,
      gravity: 0,
    }));

    this.floatingTexts = Array.from({ length: TEXT_POOL_SIZE }, () => ({
      active: false,
      x: 0,
      y: 0,
      vy: -24,
      life: 0,
      maxLife: 0.65,
      text: '',
      color: '#fff3b0',
    }));

    this.afterimages = Array.from({ length: AFTERIMAGE_POOL_SIZE }, () => ({
      active: false,
      x: 0,
      y: 0,
      facingX: 1,
      life: 0,
      maxLife: 0.22,
    }));

    this.cinderMines = Array.from({ length: CINDER_MINE_POOL_SIZE }, () => ({
      active: false,
      x: 0,
      y: 0,
      life: 0,
      tickTimer: 0,
    }));

    this.projectiles = Array.from({ length: PROJECTILE_POOL_SIZE }, () => ({
      active: false,
      fromPlayer: true,
      deflected: false,
      isNova: false,
      isExplosive: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      radius: 3,
      damage: 1,
      life: 0,
      color: '#ffb703',
      pierce: 0,
    }));

    this.pickups = Array.from({ length: PICKUP_POOL_SIZE }, () => ({
      active: false,
      kind: 'shard',
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      value: 1,
      life: 0,
    }));

    this.hazardStrikes = Array.from({ length: HAZARD_POOL_SIZE }, () => ({
      active: false,
      x: 0,
      y: 0,
      timer: 0,
      maxTimer: 1.1,
      radius: 18,
      parried: false,
    }));

    this.lightningArcs = Array.from({ length: LIGHTNING_POOL_SIZE }, () => ({
      active: false,
      x1: 0,
      y1: 0,
      x2: 0,
      y2: 0,
      life: 0,
    }));
  }

  private initBraziers(): void {
    this.braziers = BRAZIER_POSITIONS.map((pos, idx) => ({
      x: pos.x,
      y: pos.y,
      litTimer: this.mode === 'title' ? 12 : 0,
      maxLit: 14,
      flickerOffset: idx * 1.7,
    }));
  }

  private resetScarf(): void {
    this.scarf = Array.from({ length: 6 }, (_, i) => ({
      x: this.playerX - i * 2,
      y: this.playerY - 2,
    }));
  }

  private bakeArenaBackground(): HTMLCanvasElement {
    const bg = document.createElement('canvas');
    bg.width = ARENA_WIDTH;
    bg.height = ARENA_HEIGHT;
    const ctx = bg.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;

    // Outer dark basalt walls
    ctx.fillStyle = '#0e0a12';
    ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

    // Tile floor
    const cols = Math.ceil((ARENA_WIDTH - WALL_THICKNESS * 2) / TILE_SIZE);
    const rows = Math.ceil((ARENA_HEIGHT - WALL_THICKNESS * 2) / TILE_SIZE);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const hash = ((c * 73856093) ^ (r * 19349663)) >>> 0;
        const variant = hash % 9 === 0 ? 1 : hash % 11 === 0 ? 2 : hash % 7 === 0 ? 3 : 0;
        const tile = this.sheet.floorTiles[variant];
        ctx.drawImage(tile, WALL_THICKNESS + c * TILE_SIZE, WALL_THICKNESS + r * TILE_SIZE);
      }
    }

    // Center forge rune circle inlay
    const cx = ARENA_WIDTH / 2;
    const cy = ARENA_HEIGHT / 2;
    ctx.strokeStyle = '#2d2238';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 48, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#3f2f4d';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, 34, 0, Math.PI * 2);
    ctx.stroke();

    // Beveled stone perimeter walls
    ctx.fillStyle = '#261e2f';
    ctx.fillRect(0, 0, ARENA_WIDTH, WALL_THICKNESS);
    ctx.fillRect(0, ARENA_HEIGHT - WALL_THICKNESS, ARENA_WIDTH, WALL_THICKNESS);
    ctx.fillRect(0, 0, WALL_THICKNESS, ARENA_HEIGHT);
    ctx.fillRect(ARENA_WIDTH - WALL_THICKNESS, 0, WALL_THICKNESS, ARENA_HEIGHT);

    // Wall brick trim & forge grates
    ctx.fillStyle = '#3a2e47';
    ctx.fillRect(WALL_THICKNESS - 2, WALL_THICKNESS - 3, ARENA_WIDTH - (WALL_THICKNESS - 2) * 2, 3);
    ctx.fillStyle = '#140f1a';
    ctx.fillRect(WALL_THICKNESS, WALL_THICKNESS, ARENA_WIDTH - WALL_THICKNESS * 2, 2);

    // Decorative wall masonry blocks
    ctx.fillStyle = '#1a1421';
    for (let x = 8; x < ARENA_WIDTH - 16; x += 24) {
      ctx.fillRect(x, 6, 18, 10);
      ctx.fillRect(x, ARENA_HEIGHT - 16, 18, 10);
    }
    for (let y = 24; y < ARENA_HEIGHT - 24; y += 24) {
      ctx.fillRect(6, y, 10, 18);
      ctx.fillRect(ARENA_WIDTH - 16, y, 10, 18);
    }

    // Brazier floor rune rings
    for (const pos of BRAZIER_POSITIONS) {
      ctx.strokeStyle = '#33273d';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, 18, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Center forge anvil prop
    ctx.drawImage(this.sheet.anvil, Math.round(cx - 10), Math.round(cy - 12));

    // Pillars (static pre-baked base)
    for (const p of PILLARS) {
      ctx.drawImage(this.sheet.pillar, p.x, p.y - 4);
    }

    return bg;
  }

  private handleResize = (): void => {
    const rect = this.canvas.getBoundingClientRect();
    const cssW = Math.max(320, Math.round(rect.width || window.innerWidth));
    const cssH = Math.max(240, Math.round(rect.height || window.innerHeight));
    this.pixelScale = computePixelScale(cssW, cssH);
    this.viewW = Math.max(160, Math.ceil(cssW / this.pixelScale));
    this.viewH = Math.max(160, Math.ceil(cssH / this.pixelScale));
    if (this.canvas.width !== this.viewW || this.canvas.height !== this.viewH) {
      this.canvas.width = this.viewW;
      this.canvas.height = this.viewH;
      this.ctx.imageSmoothingEnabled = false;
    }
  };

  private screenToWorld(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    const normX = rect.width > 0 ? (clientX - rect.left) / rect.width : 0.5;
    const normY = rect.height > 0 ? (clientY - rect.top) / rect.height : 0.5;
    const canvasPxX = normX * this.viewW;
    const canvasPxY = normY * this.viewH;
    return {
      x: this.camX - this.viewW / 2 + canvasPxX,
      y: this.camY - this.viewH / 2 + canvasPxY,
    };
  }

  private clearInputs(): void {
    this.heldKeys.clear();
    this.touchMoveX = 0;
    this.touchMoveY = 0;
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;

    if (this.mode === 'title') {
      if (code === 'Enter' || code === 'Space') {
        e.preventDefault();
        this.startNewRun();
      }
      return;
    }

    if (this.mode === 'relic') {
      if (code === 'Digit1' && this.relicChoices[0]) {
        this.selectRelic(this.relicChoices[0].id);
      } else if (code === 'Digit2' && this.relicChoices[1]) {
        this.selectRelic(this.relicChoices[1].id);
      } else if (code === 'Digit3' && this.relicChoices[2]) {
        this.selectRelic(this.relicChoices[2].id);
      }
      return;
    }

    if (code === 'KeyM') {
      this.toggleMute();
      return;
    }

    if (code === 'Escape' || code === 'KeyP') {
      if (this.mode === 'playing') {
        e.preventDefault();
        this.pauseGame();
      } else if (this.mode === 'paused') {
        e.preventDefault();
        this.resumeGame();
      }
      return;
    }

    if (code === 'KeyR' && (this.mode === 'playing' || this.mode === 'paused' || this.mode === 'gameover' || this.mode === 'victory')) {
      e.preventDefault();
      this.startNewRun();
      return;
    }

    if (this.mode !== 'playing') return;

    if (
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Space'
    ) {
      e.preventDefault();
    }

    const wasHeld = this.heldKeys.has(code);
    this.heldKeys.add(code);

    if (!wasHeld) {
      if (code === 'Space' || code === 'ShiftLeft' || code === 'ShiftRight') {
        this.dashBuffer = 0.13;
      } else if (code === 'KeyJ') {
        this.slashBuffer = 0.13;
      } else if (code === 'KeyK' || code === 'KeyE') {
        this.flareBuffer = 0.13;
      }
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.heldKeys.delete(e.code);
  };

  private onMouseMove = (e: MouseEvent): void => {
    this.pointerScreenX = e.clientX;
    this.pointerScreenY = e.clientY;
    this.hasPointerMoved = true;
  };

  private onMouseDown = (e: MouseEvent): void => {
    if (this.mode !== 'playing') return;
    if (e.target !== this.canvas) return;
    this.pointerScreenX = e.clientX;
    this.pointerScreenY = e.clientY;
    this.hasPointerMoved = true;

    if (e.button === 0) {
      this.slashBuffer = 0.13;
    } else if (e.button === 2) {
      this.flareBuffer = 0.13;
    }
  };

  private onContextMenu = (e: MouseEvent): void => {
    if (e.target === this.canvas) {
      e.preventDefault();
    }
  };

  private onBlur = (): void => {
    this.clearInputs();
  };

  private onVisibilityChange = (): void => {
    if (document.hidden) {
      this.clearInputs();
    }
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('contextmenu', this.onContextMenu);
    window.addEventListener('blur', this.onBlur);
    document.addEventListener('visibilitychange', this.onVisibilityChange);

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.canvas);
    } else {
      window.addEventListener('resize', this.handleResize);
    }
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('contextmenu', this.onContextMenu);
    window.removeEventListener('blur', this.onBlur);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
    } else {
      window.removeEventListener('resize', this.handleResize);
    }
  }

  private syncBodyState(): void {
    const mapped =
      this.mode === 'victory' || this.mode === 'gameover'
        ? 'gameover'
        : this.mode === 'relic'
          ? 'playing'
          : this.mode;
    document.body.dataset.state = mapped;
    document.body.dataset.mode = this.mode;
  }

  public startNewRun(): void {
    this.clearInputs();
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    this.mode = 'playing';
    this.isEndless = false;
    this.elapsedRunTime = 0;
    this.wave = 1;
    this.score = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.runMaxCombo = 0;
    this.damageTaken = 0;
    this.parriesCount = 0;
    this.enemiesDefeated = 0;
    this.runShards = 0;
    this.runBraziersLit = 0;
    this.runWardensSlain = 0;
    this.bankedRunRecorded = false;
    this.bankedShards = 0;
    this.bankedKills = 0;
    this.bankedParries = 0;
    this.bankedBraziers = 0;
    this.bankedWardens = 0;
    this.newlyUnlockedMilestones = [];
    this.bloodforgeKillCounter = 0;
    this.anvilShrineActive = false;
    this.hitstopTimer = 0;
    this.trauma = 0;
    this.deathBeatTimer = 0;
    this.pendingDefeat = false;

    this.relics = [];
    this.relicChoices = [];
    this.stats = this.createDefaultStats();

    this.playerX = ARENA_WIDTH / 2;
    this.playerY = ARENA_HEIGHT / 2 + 28;
    this.playerVx = 0;
    this.playerVy = 0;
    this.playerFacingX = 1;
    this.aimAngle = 0;
    this.playerWalkDist = 0;
    this.scaleX = 1;
    this.scaleY = 1;
    this.invulnTimer = 1.4;
    this.hurtBlinkTimer = 0;
    this.hitFlashTimer = 0;
    this.dashTimer = 0;
    this.dashCooldown = 0;
    this.slashCooldown = 0;
    this.flareCooldown = 0;
    this.resetScarf();

    this.camX = this.playerX;
    this.camY = this.playerY;

    this.enemies = [];
    this.clearAllPoolActives();
    this.initBraziers();
    this.startWave(1);
    this.syncBodyState();
    this.emitHud(true);
  }

  public continueEndless(): void {
    if (this.mode !== 'victory') return;
    this.isEndless = true;
    this.mode = 'playing';
    this.clearInputs();
    this.startWave(this.wave + 1);
    this.syncBodyState();
    this.emitHud(true);
  }

  public pauseGame(): void {
    if (this.mode !== 'playing') return;
    this.mode = 'paused';
    this.clearInputs();
    this.syncBodyState();
    this.emitHud(true);
  }

  public resumeGame(): void {
    if (this.mode !== 'paused') return;
    this.mode = 'playing';
    this.clearInputs();
    this.lastTimestamp = performance.now();
    this.syncBodyState();
    this.emitHud(true);
  }

  public returnToTitle(): void {
    this.clearInputs();
    this.mode = 'title';
    this.enemies = [];
    this.clearAllPoolActives();
    this.playerX = ARENA_WIDTH / 2;
    this.playerY = ARENA_HEIGHT / 2 + 26;
    this.playerVx = 0;
    this.playerVy = 0;
    this.resetScarf();
    this.initBraziers();
    this.syncBodyState();
    this.emitHud(true);
  }

  public toggleMute(): boolean {
    const m = retroAudio.toggleMute();
    this.emitHud(true);
    return m;
  }

  public setArmour(id: ArmourSkinId): void {
    this.armourId = id;
    try {
      localStorage.setItem(STORAGE_ARMOUR, id);
    } catch {
      // Ignore storage errors
    }
    if (this.mode === 'title') {
      this.stats = this.createDefaultStats();
    }
    this.hudDirty = true;
    this.emitHud(true);
  }

  public setWeapon(id: WeaponId): void {
    this.weaponId = id;
    try {
      localStorage.setItem(STORAGE_WEAPON, id);
    } catch {
      // Ignore storage errors
    }
    this.hudDirty = true;
    this.emitHud(true);
  }

  public setDifficulty(id: DifficultyId): void {
    this.difficultyId = id;
    try {
      localStorage.setItem(STORAGE_DIFF, id);
    } catch {
      // Ignore storage errors
    }
    if (this.mode === 'title') {
      this.stats = this.createDefaultStats();
    }
    this.hudDirty = true;
    this.emitHud(true);
  }

  public buyUpgrade(id: UpgradeId): boolean {
    const curLevel = this.meta.upgrades[id] || 0;
    const cost = getUpgradeCost(id, curLevel);
    if (cost === null || this.meta.shards < cost) {
      return false;
    }
    this.meta = {
      ...this.meta,
      shards: this.meta.shards - cost,
      upgrades: {
        ...this.meta.upgrades,
        [id]: curLevel + 1,
      },
    };
    this.saveMeta();
    if (this.mode === 'title') {
      this.stats = this.createDefaultStats();
    }
    retroAudio.relicPick();
    this.hudDirty = true;
    this.emitHud(true);
    return true;
  }

  public selectRelic(id: RelicId): void {
    if (this.mode !== 'relic') return;
    this.relics.push(id);
    if (id === 'twin_edge') {
      this.stats.damageBonus += 1;
      this.stats.slashRangeMult *= 1.22;
    } else if (id === 'ash_step') {
      this.stats.moveSpeedMult *= 1.15;
      this.stats.dashCooldownMult *= 0.75;
    } else if (id === 'solar_wick') {
      this.stats.emberGainMult *= 1.45;
      this.stats.ember = Math.min(this.stats.maxEmber, this.stats.ember + 25);
    } else if (id === 'heartstone') {
      this.stats.maxHp += 2;
      this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + 4);
    } else if (id === 'parry_spark') {
      this.stats.parryNova = true;
    } else if (id === 'cinder_stride') {
      this.stats.dashDropsCinders = true;
    } else if (id === 'chain_lightning') {
      this.stats.chainSpark = true;
    } else if (id === 'vampiric_ember') {
      this.stats.bloodforge = true;
    } else if (id === 'frost_ward') {
      this.stats.frostWard = true;
    } else if (id === 'twin_flare') {
      this.stats.twinFlare = true;
    }

    retroAudio.relicPick();
    this.spawnBurst(this.playerX, this.playerY, '#ffd166', 18, 95);
    this.spawnText(this.playerX, this.playerY - 14, 'RELIC EQUIPPED', '#ffd166');

    this.mode = 'playing';
    this.relicChoices = [];
    this.clearInputs();
    this.startWave(this.wave + 1);
    this.syncBodyState();
    this.emitHud(true);
  }

  // Touch control hooks
  public setTouchMove(dx: number, dy: number): void {
    this.touchMoveX = clamp(dx, -1, 1);
    this.touchMoveY = clamp(dy, -1, 1);
  }

  public triggerTouchSlash(): void {
    if (this.mode === 'playing') this.slashBuffer = 0.14;
  }

  public triggerTouchDash(): void {
    if (this.mode === 'playing') this.dashBuffer = 0.14;
  }

  public triggerTouchFlare(): void {
    if (this.mode === 'playing') this.flareBuffer = 0.14;
  }

  private clearAllPoolActives(): void {
    for (const p of this.particles) p.active = false;
    for (const t of this.floatingTexts) t.active = false;
    for (const a of this.afterimages) a.active = false;
    for (const m of this.cinderMines) m.active = false;
    for (const pr of this.projectiles) pr.active = false;
    for (const pk of this.pickups) pk.active = false;
    for (const h of this.hazardStrikes) h.active = false;
    for (const l of this.lightningArcs) l.active = false;
    this.slashArc.active = false;
  }

  private startWave(waveNum: number): void {
    this.wave = waveNum;
    const plan = buildWavePlan(waveNum);
    const diff = getDifficultyDef(this.difficultyId);
    this.pendingSpawns = [...plan.enemies];
    this.waveModifier = plan.modifier;
    this.waveModifierLabel = plan.modifierLabel;
    this.waveSpeedScale =
      plan.speedScale * diff.enemySpeedMult * (plan.modifier === 'swarm_surge' ? 1.1 : 1);
    this.waveHpScale =
      plan.hpScale * diff.enemyHpMult * (plan.modifier === 'iron_bastion' ? 1.2 : 1);
    this.maxAttackTokens = plan.maxAttackTokens;
    this.spawnTimer = waveNum === 1 ? 1.15 : 0.6;
    this.waveBannerTimer = 2.4;
    this.stormHazardTimer = plan.modifier === 'cinder_storm' ? 1.8 : 0;

    // Brazier Surge: ignite 2 opposite braziers and extend max lit duration for this wave
    const litMax = plan.modifier === 'brazier_surge' ? 22 : 14;
    for (const b of this.braziers) {
      b.maxLit = litMax;
    }
    if (plan.modifier === 'brazier_surge') {
      this.igniteBrazier(this.braziers[0]);
      this.igniteBrazier(this.braziers[3]);
    }

    // Anvil Shrine blessing becomes available every 3rd wave
    this.anvilShrineActive = waveNum >= 3 && waveNum % 3 === 0;
    if (this.anvilShrineActive) {
      this.spawnText(ARENA_WIDTH / 2, ARENA_HEIGHT / 2 - 22, 'ANVIL BLESSING READY!', '#67e8f9');
    }

    this.hudDirty = true;
  }

  private spawnEnemy(kind: EnemyKind): void {
    // Pick perimeter spawn position well away from player
    let sx = WALL_THICKNESS + 32;
    let sy = WALL_THICKNESS + 32;
    let bestDist = -1;
    for (let attempt = 0; attempt < 16; attempt++) {
      const side = Math.floor(Math.random() * 4);
      let cx = sx;
      let cy = sy;
      if (side === 0) {
        cx = WALL_THICKNESS + 32 + Math.random() * (ARENA_WIDTH - WALL_THICKNESS * 2 - 64);
        cy = WALL_THICKNESS + 24;
      } else if (side === 1) {
        cx = WALL_THICKNESS + 32 + Math.random() * (ARENA_WIDTH - WALL_THICKNESS * 2 - 64);
        cy = ARENA_HEIGHT - WALL_THICKNESS - 24;
      } else if (side === 2) {
        cx = WALL_THICKNESS + 24;
        cy = WALL_THICKNESS + 32 + Math.random() * (ARENA_HEIGHT - WALL_THICKNESS * 2 - 64);
      } else {
        cx = ARENA_WIDTH - WALL_THICKNESS - 24;
        cy = WALL_THICKNESS + 32 + Math.random() * (ARENA_HEIGHT - WALL_THICKNESS * 2 - 64);
      }
      const d = Math.hypot(cx - this.playerX, cy - this.playerY);
      if (d > bestDist) {
        bestDist = d;
        sx = cx;
        cy = cy;
      }
      if (d >= 165) break;
    }

    if (kind === 'warden') {
      sx = ARENA_WIDTH / 2;
      sy = WALL_THICKNESS + 44;
      if (Math.hypot(sx - this.playerX, sy - this.playerY) < 90) {
        sy = ARENA_HEIGHT - WALL_THICKNESS - 44;
      }
    }

    const baseHp =
      kind === 'mite'
        ? 2
        : kind === 'acolyte'
          ? 3
          : kind === 'brute'
            ? 6
            : kind === 'spire'
              ? 4
              : 24;
    const baseSpeed =
      kind === 'mite'
        ? (this.wave === 1 ? 56 : 68)
        : kind === 'acolyte'
          ? 40
          : kind === 'brute'
            ? 38
            : kind === 'spire'
              ? 0
              : 34;
    const radius = kind === 'warden' ? 11 : kind === 'brute' ? 8 : 6;

    const diffHp = getDifficultyDef(this.difficultyId).enemyHpMult;
    const hp = Math.max(
      1,
      Math.round(
        baseHp *
          (kind === 'warden' ? (1 + Math.floor(this.wave / 10) * 0.4) * diffHp : this.waveHpScale)
      )
    );

    this.enemies.push({
      id: this.nextEnemyId++,
      kind,
      x: sx,
      y: sy,
      vx: 0,
      vy: 0,
      radius,
      hp,
      maxHp: hp,
      speed: baseSpeed * this.waveSpeedScale,
      facingX: sx > this.playerX ? -1 : 1,
      walkDist: 0,
      hitFlash: 0,
      state: 'spawn',
      stateTimer: 0.7,
      attackAngle: 0,
      hasToken: false,
      strafeSign: Math.random() < 0.5 ? -1 : 1,
      dyingTimer: 0,
      knockAngle: 0,
      burstStep: 0,
    });

    this.spawnBurst(sx, sy, '#ff8c42', 8, 55);
  }

  private loop = (now: number): void => {
    const rawDt = (now - this.lastTimestamp) / 1000;
    this.lastTimestamp = now;
    const dt = Math.min(Math.max(rawDt, 0), 0.05);

    if (this.mode === 'title') {
      this.updateTitle(dt);
    } else if (this.mode === 'playing') {
      this.updatePlaying(dt);
    }

    this.render();

    if (this.hudDirty || now - this.lastHudEmitTime > 90) {
      this.emitHud(false);
      this.lastHudEmitTime = now;
      this.hudDirty = false;
    }

    this.rafId = requestAnimationFrame(this.loop);
  };

  private updateTitle(dt: number): void {
    this.titleTime += dt;
    // Offset camera slightly left so knight + anvil + braziers sit cleanly in the right 55% of desktop viewport
    this.camX = ARENA_WIDTH / 2 - 52 + Math.sin(this.titleTime * 0.45) * 18;
    this.camY = ARENA_HEIGHT / 2 + Math.cos(this.titleTime * 0.35) * 14;

    // Knight breathes calmly near anvil with gently swaying pixel scarf
    this.playerX = ARENA_WIDTH / 2 - 18;
    this.playerY = ARENA_HEIGHT / 2 + 12;
    this.playerFacingX = 1;
    this.updateScarf(dt, 14);

    // Ambient floating forge embers
    if (Math.random() < dt * 14) {
      const b = this.braziers[Math.floor(Math.random() * this.braziers.length)];
      this.spawnParticle(
        b.x + (Math.random() - 0.5) * 8,
        b.y - 6,
        (Math.random() - 0.5) * 14,
        -18 - Math.random() * 20,
        0.7 + Math.random() * 0.6,
        1.5,
        Math.random() < 0.5 ? '#ffb703' : '#fb5607',
        0.98,
        -6
      );
    }
    this.updateParticles(dt);
  }

  private updatePlaying(dt: number): void {
    // Visual timers always tick in real dt
    this.trauma = Math.max(0, this.trauma - dt * 2.4);
    this.hitFlashTimer = Math.max(0, this.hitFlashTimer - dt);
    this.waveBannerTimer = Math.max(0, this.waveBannerTimer - dt);
    this.updateParticles(dt);
    this.updateFloatingTexts(dt);

    if (this.pendingDefeat) {
      this.deathBeatTimer -= dt;
      if (this.deathBeatTimer <= 0) {
        this.pendingDefeat = false;
        this.mode = 'gameover';
        this.bankRunProgress();
        retroAudio.gameOver();
        this.syncBodyState();
        this.emitHud(true);
      }
      return;
    }

    // Hitstop freezes simulation physics briefly on heavy impacts
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      return;
    }

    const simDt = dt;
    this.elapsedRunTime += simDt;

    // Combo decay
    if (this.combo > 0) {
      this.comboTimer -= simDt;
      if (this.comboTimer <= 0) {
        this.combo = 0;
        this.hudDirty = true;
      }
    }

    // Fever Overdrive golden ember aura
    if (this.isFeverActive() && Math.random() < simDt * 18) {
      this.spawnParticle(
        this.playerX + (Math.random() - 0.5) * 12,
        this.playerY + (Math.random() - 0.5) * 10,
        (Math.random() - 0.5) * 20,
        -22 - Math.random() * 14,
        0.35,
        2,
        '#ffd166',
        0.94,
        0
      );
    }

    // Passive ember trickle
    this.emberRegenAccum += simDt * 3.2 * this.stats.emberGainMult;
    if (this.emberRegenAccum >= 1) {
      const add = Math.floor(this.emberRegenAccum);
      this.emberRegenAccum -= add;
      if (this.stats.ember < this.stats.maxEmber) {
        this.stats.ember = Math.min(this.stats.maxEmber, this.stats.ember + add);
      }
    }

    // Cinder Storm wave hazard spawner
    if (this.waveModifier === 'cinder_storm') {
      this.stormHazardTimer -= simDt;
      if (this.stormHazardTimer <= 0) {
        this.stormHazardTimer = 2.1;
        this.spawnStormHazard();
      }
    }

    this.updatePlayer(simDt);
    this.updateAnvilShrine();
    this.updateBraziers(simDt);
    this.updateCinderMines(simDt);
    this.updatePickups(simDt);
    this.updateHazardStrikes(simDt);
    this.updateProjectiles(simDt);
    this.updateWaveSpawns(simDt);
    this.updateEnemies(simDt);

    // Smoothly damp squash & stretch back to 1
    const dampRate = 1 - Math.exp(-16 * simDt);
    this.scaleX += (1 - this.scaleX) * dampRate;
    this.scaleY += (1 - this.scaleY) * dampRate;

    // Update camera smoothly toward player + slight aim lookahead
    const lookAheadX = Math.cos(this.aimAngle) * 14;
    const lookAheadY = Math.sin(this.aimAngle) * 10;
    const targetCamX = this.playerX + lookAheadX;
    const targetCamY = this.playerY + lookAheadY;
    const camDamp = 1 - Math.exp(-10 * simDt);
    this.camX += (targetCamX - this.camX) * camDamp;
    this.camY += (targetCamY - this.camY) * camDamp;

    // Clamp camera softly so we don't show huge empty void outside the crypt
    if (this.viewW < ARENA_WIDTH) {
      this.camX = clamp(this.camX, this.viewW / 2 - 12, ARENA_WIDTH - this.viewW / 2 + 12);
    } else {
      this.camX = ARENA_WIDTH / 2;
    }
    if (this.viewH < ARENA_HEIGHT) {
      this.camY = clamp(this.camY, this.viewH / 2 - 12, ARENA_HEIGHT - this.viewH / 2 + 12);
    } else {
      this.camY = ARENA_HEIGHT / 2;
    }

    // Check wave completion
    const aliveCount = this.enemies.filter((e) => e.state !== 'dying').length;
    if (this.pendingSpawns.length === 0 && aliveCount === 0 && !this.pendingDefeat) {
      this.handleWaveCleared();
    }
  }

  private updatePlayer(dt: number): void {
    this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    this.hurtBlinkTimer = Math.max(0, this.hurtBlinkTimer - dt);
    this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    this.slashCooldown = Math.max(0, this.slashCooldown - dt);
    this.flareCooldown = Math.max(0, this.flareCooldown - dt);
    this.slashComboResetTimer = Math.max(0, this.slashComboResetTimer - dt);

    this.dashBuffer = Math.max(0, this.dashBuffer - dt);
    this.slashBuffer = Math.max(0, this.slashBuffer - dt);
    this.flareBuffer = Math.max(0, this.flareBuffer - dt);

    if (this.slashComboResetTimer <= 0) {
      this.slashComboStep = 0;
    }

    // Input direction
    let ix = this.touchMoveX;
    let iy = this.touchMoveY;
    if (this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft')) ix -= 1;
    if (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight')) ix += 1;
    if (this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp')) iy -= 1;
    if (this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown')) iy += 1;

    const moveDir = normalizeVec(ix, iy);

    // Update aim angle (pointer if moved recently, otherwise movement direction)
    if (this.hasPointerMoved) {
      const worldPtr = this.screenToWorld(this.pointerScreenX, this.pointerScreenY);
      this.aimAngle = angleBetween(this.playerX, this.playerY, worldPtr.x, worldPtr.y);
      this.playerFacingX = Math.cos(this.aimAngle) >= 0 ? 1 : -1;
    } else if (moveDir.x !== 0 || moveDir.y !== 0) {
      this.aimAngle = Math.atan2(moveDir.y, moveDir.x);
      if (Math.abs(moveDir.x) > 0.1) {
        this.playerFacingX = moveDir.x >= 0 ? 1 : -1;
      }
    }

    // Buffered Dash
    if (this.dashBuffer > 0 && this.dashCooldown <= 0 && this.dashTimer <= 0) {
      this.dashBuffer = 0;
      const dir =
        moveDir.x !== 0 || moveDir.y !== 0
          ? moveDir
          : { x: Math.cos(this.aimAngle), y: Math.sin(this.aimAngle) };
      this.dashDirX = dir.x;
      this.dashDirY = dir.y;
      this.dashTimer = 0.17;
      this.dashCooldown = 0.56 * this.stats.dashCooldownMult;
      this.invulnTimer = Math.max(this.invulnTimer, 0.22);
      this.dashTrailTick = 0;
      this.scaleX = 1.28;
      this.scaleY = 0.76;
      retroAudio.dash();
      this.spawnBurst(this.playerX, this.playerY + 4, '#ffd166', 7, 65);
    }

    if (this.dashTimer > 0) {
      this.dashTimer -= dt;
      const dashSpeed = 290 * this.stats.moveSpeedMult * (this.isFeverActive() ? 1.08 : 1);
      this.playerVx = this.dashDirX * dashSpeed;
      this.playerVy = this.dashDirY * dashSpeed;

      this.dashTrailTick -= dt;
      if (this.dashTrailTick <= 0) {
        this.dashTrailTick = 0.038;
        this.spawnAfterimage(this.playerX, this.playerY, this.playerFacingX);
        if (this.stats.dashDropsCinders) {
          this.spawnCinderMine(this.playerX, this.playerY);
        }
      }

      // Check for Ember Parry: dashing through windup enemy, projectile, or storm hazard!
      this.checkDashParry();
    } else {
      const targetSpeed = 102 * this.stats.moveSpeedMult * (this.isFeverActive() ? 1.1 : 1);
      const targetVx = moveDir.x * targetSpeed;
      const targetVy = moveDir.y * targetSpeed;
      const accel = moveDir.x !== 0 || moveDir.y !== 0 ? 960 : 820;

      const dvx = targetVx - this.playerVx;
      const dvy = targetVy - this.playerVy;
      const dLen = Math.hypot(dvx, dvy);
      if (dLen > accel * dt) {
        this.playerVx += (dvx / dLen) * accel * dt;
        this.playerVy += (dvy / dLen) * accel * dt;
      } else {
        this.playerVx = targetVx;
        this.playerVy = targetVy;
      }
    }

    const prevX = this.playerX;
    const prevY = this.playerY;
    this.playerX += this.playerVx * dt;
    this.playerY += this.playerVy * dt;

    const clamped = constrainToArena(this.playerX, this.playerY, 7, PILLARS);
    this.playerX = clamped.x;
    this.playerY = clamped.y;

    const movedDist = Math.hypot(this.playerX - prevX, this.playerY - prevY);
    const prevStep = Math.floor(this.playerWalkDist / 16);
    this.playerWalkDist += movedDist;
    const nextStep = Math.floor(this.playerWalkDist / 16);
    if (nextStep > prevStep && this.dashTimer <= 0) {
      // Distance-synced footstep dust puff
      this.spawnParticle(
        this.playerX + (Math.random() - 0.5) * 6,
        this.playerY + 6,
        -this.playerVx * 0.15 + (Math.random() - 0.5) * 12,
        -8 - Math.random() * 10,
        0.28,
        2,
        '#6b586e',
        0.9,
        0
      );
    }

    // Buffered Slash
    if (this.slashBuffer > 0 && this.slashCooldown <= 0) {
      this.slashBuffer = 0;
      this.executeSlash();
    }

    // Buffered Flare / Solar Nova
    if (this.flareBuffer > 0 && this.flareCooldown <= 0 && this.stats.ember >= FLARE_COST) {
      this.flareBuffer = 0;
      this.executeFlare();
    }

    if (this.slashArc.active) {
      this.slashArc.life -= dt;
      this.slashArc.x = this.playerX;
      this.slashArc.y = this.playerY;
      if (this.slashArc.life <= 0) {
        this.slashArc.active = false;
      }
    }

    this.updateScarf(dt, 0);
  }

  private updateScarf(dt: number, idleWind: number): void {
    const anchorX = this.playerX - this.playerFacingX * 3;
    const anchorY = this.playerY - 1;
    this.scarf[0].x = anchorX;
    this.scarf[0].y = anchorY;

    const segDist = 2.6;
    for (let i = 1; i < this.scarf.length; i++) {
      const prev = this.scarf[i - 1];
      const cur = this.scarf[i];
      // Subtle flutter wave
      cur.y += (12 + Math.sin(this.elapsedRunTime * 8 + this.titleTime * 4 + i * 0.9) * 10) * dt;
      cur.x += (-this.playerFacingX * (16 + idleWind) - this.playerVx * 0.12) * dt;

      const dx = cur.x - prev.x;
      const dy = cur.y - prev.y;
      const d = Math.hypot(dx, dy);
      if (d > segDist) {
        cur.x = prev.x + (dx / d) * segDist;
        cur.y = prev.y + (dy / d) * segDist;
      }
    }
  }

  private executeSlash(): void {
    const weapon = getWeaponDef(this.weaponId);
    const reach = weapon.reach * this.stats.slashRangeMult;
    const isFinisher = this.slashComboStep === 2;
    const halfArc = weapon.halfArcRad * (isFinisher ? 1.15 : 1);
    const dmg = weapon.damage + (isFinisher ? weapon.comboFinisherBonus : 0) + this.stats.damageBonus;

    this.slashCooldown = weapon.cooldown * (this.isFeverActive() ? 0.78 : 1);
    this.slashComboResetTimer = 0.65;
    this.slashArc = {
      active: true,
      x: this.playerX,
      y: this.playerY,
      angle: this.aimAngle,
      reach,
      halfArc,
      life: this.weaponId === 'forge_hammer' ? 0.18 : 0.14,
      maxLife: this.weaponId === 'forge_hammer' ? 0.18 : 0.14,
      comboStep: this.slashComboStep,
    };

    // Slight forward lunge & weapon-weighted squash
    const lunge = this.weaponId === 'cinder_daggers' ? 62 : this.weaponId === 'forge_hammer' ? 32 : 48;
    this.playerVx += Math.cos(this.aimAngle) * lunge;
    this.playerVy += Math.sin(this.aimAngle) * lunge;
    this.scaleX = this.weaponId === 'forge_hammer' ? 1.24 : 1.18;
    this.scaleY = this.weaponId === 'forge_hammer' ? 0.78 : 0.85;
    if (this.weaponId === 'forge_hammer') {
      this.trauma = Math.min(1, this.trauma + 0.16);
    }

    retroAudio.slash(this.slashComboStep);
    this.slashComboStep = (this.slashComboStep + 1) % 3;

    let hitAny = false;
    let heavyHit = this.weaponId === 'forge_hammer';
    let firstStruckEnemy: EnemyEntity | null = null;

    // Hit enemies inside arc
    for (const enemy of this.enemies) {
      if (enemy.state === 'dying') continue;
      if (
        isWithinSlashArc(
          this.playerX,
          this.playerY,
          this.aimAngle,
          reach,
          halfArc,
          enemy.x,
          enemy.y,
          enemy.radius
        )
      ) {
        hitAny = true;
        if (!firstStruckEnemy) firstStruckEnemy = enemy;
        const knockDir = angleBetween(this.playerX, this.playerY, enemy.x, enemy.y);
        const killed = this.damageEnemy(enemy, dmg, knockDir, weapon.knockback, false);
        if (killed || dmg >= 2) heavyHit = true;
        this.gainEmber(Math.round(11 * this.stats.emberGainMult));
      }
    }

    // Storm Coil Relic: chain lightning arc to a nearby foe
    if (this.stats.chainSpark && firstStruckEnemy) {
      let bestTarget: EnemyEntity | null = null;
      let bestDist = 82;
      for (const other of this.enemies) {
        if (other === firstStruckEnemy || other.state === 'dying') continue;
        const d = Math.hypot(other.x - firstStruckEnemy.x, other.y - firstStruckEnemy.y);
        if (d < bestDist) {
          bestDist = d;
          bestTarget = other;
        }
      }
      if (bestTarget) {
        this.spawnLightningArc(firstStruckEnemy.x, firstStruckEnemy.y, bestTarget.x, bestTarget.y);
        this.damageEnemy(
          bestTarget,
          1,
          angleBetween(firstStruckEnemy.x, firstStruckEnemy.y, bestTarget.x, bestTarget.y),
          45,
          false
        );
      }
    }

    // Deflect enemy projectiles inside arc!
    for (const pr of this.projectiles) {
      if (!pr.active || pr.fromPlayer) continue;
      if (
        isWithinSlashArc(
          this.playerX,
          this.playerY,
          this.aimAngle,
          reach + 4,
          halfArc + 0.15,
          pr.x,
          pr.y,
          pr.radius + 3
        )
      ) {
        pr.fromPlayer = true;
        pr.deflected = true;
        pr.color = '#ffd166';
        const speed = Math.hypot(pr.vx, pr.vy) * 1.85;
        pr.vx = Math.cos(this.aimAngle) * speed;
        pr.vy = Math.sin(this.aimAngle) * speed;
        pr.damage = Math.max(3, pr.damage * 2 + this.stats.damageBonus);
        pr.life = 2.0;
        hitAny = true;
        heavyHit = true;
        this.parriesCount++;
        this.gainEmber(Math.round(22 * this.stats.emberGainMult));
        this.addCombo(1);
        retroAudio.parry();
        this.spawnBurst(pr.x, pr.y, '#ffd166', 10, 90);
        this.spawnText(pr.x, pr.y - 10, 'DEFLECT!', '#ffd166');
      }
    }

    // Ignite braziers within slash
    for (const b of this.braziers) {
      if (isWithinSlashArc(this.playerX, this.playerY, this.aimAngle, reach, halfArc, b.x, b.y, 9)) {
        this.igniteBrazier(b);
      }
    }

    // Activate Anvil Shrine if slashed
    if (
      this.anvilShrineActive &&
      isWithinSlashArc(this.playerX, this.playerY, this.aimAngle, reach, halfArc, ARENA_WIDTH / 2, ARENA_HEIGHT / 2, 16)
    ) {
      this.activateAnvilShrine();
    }

    if (hitAny) {
      retroAudio.hit(heavyHit);
      this.hitstopTimer = Math.max(this.hitstopTimer, heavyHit ? 0.048 : 0.025);
      this.trauma = Math.min(1, this.trauma + (heavyHit ? 0.3 : 0.14));
    }
  }

  private executeFlare(): void {
    const weapon = getWeaponDef(this.weaponId);
    const isNova = this.stats.ember >= NOVA_THRESHOLD;
    const cost = isNova ? this.stats.ember : FLARE_COST;
    this.stats.ember = Math.max(0, this.stats.ember - cost);
    this.flareCooldown = 0.26;
    this.hudDirty = true;

    retroAudio.flare(isNova);
    this.scaleX = 0.86;
    this.scaleY = 1.2;

    if (isNova) {
      // Solar Nova: 10 piercing flare bolts radially + shockwave
      this.trauma = Math.min(1, this.trauma + 0.42);
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.045);
      this.spawnBurst(this.playerX, this.playerY, weapon.arcColors[1], 24, 130);
      this.spawnText(this.playerX, this.playerY - 14, 'SOLAR NOVA!', '#ffd166');
      const count = 10;
      for (let i = 0; i < count; i++) {
        const ang = this.aimAngle + (i * Math.PI * 2) / count;
        this.spawnProjectile(
          true,
          false,
          true,
          false,
          this.playerX + Math.cos(ang) * 8,
          this.playerY + Math.sin(ang) * 8,
          Math.cos(ang) * 210,
          Math.sin(ang) * 210,
          4.5,
          3 + this.stats.damageBonus,
          1.4,
          weapon.arcColors[1],
          2
        );
      }
    } else if (weapon.flareMode === 'twin') {
      // Twin Split Sparks
      this.trauma = Math.min(1, this.trauma + 0.1);
      for (const offset of [-0.15, 0.15]) {
        const ang = this.aimAngle + offset;
        this.spawnProjectile(
          true,
          false,
          false,
          false,
          this.playerX + Math.cos(ang) * 8,
          this.playerY + Math.sin(ang) * 8,
          Math.cos(ang) * 245,
          Math.sin(ang) * 245,
          3,
          1 + this.stats.damageBonus,
          1.2,
          '#38bdf8',
          0
        );
      }
    } else if (weapon.flareMode === 'mortar') {
      // Explosive Magma Mortar
      this.trauma = Math.min(1, this.trauma + 0.22);
      this.spawnProjectile(
        true,
        false,
        false,
        true,
        this.playerX + Math.cos(this.aimAngle) * 10,
        this.playerY + Math.sin(this.aimAngle) * 10,
        Math.cos(this.aimAngle) * 165,
        Math.sin(this.aimAngle) * 165,
        5.5,
        2 + this.stats.damageBonus,
        1.1,
        '#ff6b35',
        0
      );
    } else if (weapon.flareMode === 'lance') {
      // High-velocity Piercing Lance
      this.trauma = Math.min(1, this.trauma + 0.14);
      this.spawnProjectile(
        true,
        false,
        false,
        false,
        this.playerX + Math.cos(this.aimAngle) * 10,
        this.playerY + Math.sin(this.aimAngle) * 10,
        Math.cos(this.aimAngle) * 295,
        Math.sin(this.aimAngle) * 295,
        3.5,
        2 + this.stats.damageBonus,
        1.3,
        '#c084fc',
        3
      );
    } else {
      // Sun-Blade Piercing Lantern Bolt
      this.trauma = Math.min(1, this.trauma + 0.12);
      this.spawnBurst(
        this.playerX + Math.cos(this.aimAngle) * 10,
        this.playerY + Math.sin(this.aimAngle) * 10,
        '#ff9f1c',
        6,
        75
      );
      this.spawnProjectile(
        true,
        false,
        false,
        false,
        this.playerX + Math.cos(this.aimAngle) * 9,
        this.playerY + Math.sin(this.aimAngle) * 9,
        Math.cos(this.aimAngle) * 230,
        Math.sin(this.aimAngle) * 230,
        3.5,
        2 + this.stats.damageBonus,
        1.5,
        '#ff9f1c',
        1
      );
    }

    // Split Prism Relic: fire an additional angled spark bolt on non-nova flares
    if (this.stats.twinFlare && !isNova) {
      const ang = this.aimAngle + 0.19;
      this.spawnProjectile(
        true,
        false,
        false,
        false,
        this.playerX + Math.cos(ang) * 9,
        this.playerY + Math.sin(ang) * 9,
        Math.cos(ang) * 235,
        Math.sin(ang) * 235,
        3,
        1 + this.stats.damageBonus,
        1.25,
        '#fbbf24',
        0
      );
    }
  }

  private checkDashParry(): void {
    let parried = false;

    for (const pr of this.projectiles) {
      if (!pr.active || pr.fromPlayer) continue;
      if (Math.hypot(pr.x - this.playerX, pr.y - this.playerY) <= pr.radius + 12) {
        pr.active = false;
        parried = true;
        this.spawnBurst(pr.x, pr.y, '#ffd166', 10, 95);
      }
    }

    for (const h of this.hazardStrikes) {
      if (!h.active || h.parried) continue;
      if (Math.hypot(h.x - this.playerX, h.y - this.playerY) <= h.radius + 6) {
        h.active = false;
        h.parried = true;
        parried = true;
        this.spawnBurst(h.x, h.y, '#ffd166', 12, 95);
      }
    }

    for (const e of this.enemies) {
      if (e.state === 'windup' || e.state === 'attack') {
        if (Math.hypot(e.x - this.playerX, e.y - this.playerY) <= e.radius + 14) {
          e.state = 'stunned';
          e.stateTimer = 1.25;
          e.hasToken = false;
          e.hitFlash = 0.08;
          e.vx = (e.x - this.playerX) * 4;
          e.vy = (e.y - this.playerY) * 4;
          parried = true;
        }
      }
    }

    if (parried) {
      this.parriesCount++;
      this.dashCooldown = 0; // Refund dash!
      this.gainEmber(Math.round(30 * this.stats.emberGainMult));
      this.addCombo(2);
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.055);
      this.trauma = Math.min(1, this.trauma + 0.32);
      retroAudio.parry();
      this.spawnBurst(this.playerX, this.playerY, '#fff3b0', 16, 115);
      this.spawnText(this.playerX, this.playerY - 14, 'EMBER PARRY!', '#fff3b0');

      if (this.stats.parryNova) {
        for (const e of this.enemies) {
          if (e.state !== 'dying' && Math.hypot(e.x - this.playerX, e.y - this.playerY) <= 72) {
            this.damageEnemy(e, 2 + this.stats.damageBonus, angleBetween(this.playerX, this.playerY, e.x, e.y), 140, true);
          }
        }
      }
    }
  }

  private gainEmber(amount: number): void {
    this.stats.ember = clamp(this.stats.ember + amount, 0, this.stats.maxEmber);
    this.hudDirty = true;
  }

  private isFeverActive(): boolean {
    return this.combo >= FEVER_COMBO_THRESHOLD;
  }

  private addCombo(delta: number): void {
    const prev = this.combo;
    this.combo += delta;
    this.comboTimer = 4.5;
    if (this.combo > this.runMaxCombo) {
      this.runMaxCombo = this.combo;
    }
    if (prev < FEVER_COMBO_THRESHOLD && this.combo >= FEVER_COMBO_THRESHOLD) {
      retroAudio.parry();
      this.spawnBurst(this.playerX, this.playerY, '#ffd166', 18, 105);
      this.spawnText(this.playerX, this.playerY - 18, 'FEVER OVERDRIVE!', '#ffd166');
    }
    this.hudDirty = true;
  }

  private updateAnvilShrine(): void {
    if (!this.anvilShrineActive) return;
    if (Math.hypot(this.playerX - ARENA_WIDTH / 2, this.playerY - ARENA_HEIGHT / 2) <= 20) {
      this.activateAnvilShrine();
    }
  }

  private activateAnvilShrine(): void {
    if (!this.anvilShrineActive) return;
    this.anvilShrineActive = false;
    const prevHp = this.stats.hp;
    this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + 2);
    const healed = this.stats.hp - prevHp;
    this.gainEmber(35);
    for (const b of this.braziers) {
      this.igniteBrazier(b);
    }
    retroAudio.victory();
    this.spawnBurst(ARENA_WIDTH / 2, ARENA_HEIGHT / 2, '#67e8f9', 24, 120);
    this.spawnText(
      ARENA_WIDTH / 2,
      ARENA_HEIGHT / 2 - 16,
      healed > 0 ? `ANVIL BLESSING! +${healed} HP` : 'ANVIL BLESSING!',
      '#67e8f9'
    );
    this.hudDirty = true;
  }

  private updateBraziers(dt: number): void {
    for (const b of this.braziers) {
      if (b.litTimer > 0) {
        b.litTimer = Math.max(0, b.litTimer - dt);
        if (Math.random() < dt * 10) {
          this.spawnParticle(
            b.x + (Math.random() - 0.5) * 6,
            b.y - 6,
            (Math.random() - 0.5) * 14,
            -18 - Math.random() * 18,
            0.55,
            1.5,
            Math.random() < 0.5 ? '#ffd166' : '#f77f00',
            0.97,
            -4
          );
        }
      } else if (this.dashTimer > 0 && Math.hypot(this.playerX - b.x, this.playerY - b.y) < 18) {
        this.igniteBrazier(b);
      }
    }
  }

  private igniteBrazier(b: BrazierState): void {
    const wasLit = b.litTimer > 0;
    b.litTimer = b.maxLit;
    if (!wasLit) {
      this.runBraziersLit++;
      retroAudio.brazierIgnite();
      this.gainEmber(Math.round(10 * this.stats.emberGainMult));
      this.addCombo(1);
      this.spawnBurst(b.x, b.y - 4, '#ffd166', 12, 75);
      this.spawnText(b.x, b.y - 12, 'BRAZIER LIT', '#ffd166');
      this.hudDirty = true;
    }
  }

  private updateCinderMines(dt: number): void {
    for (const m of this.cinderMines) {
      if (!m.active) continue;
      m.life -= dt;
      m.tickTimer -= dt;
      if (m.life <= 0) {
        m.active = false;
        continue;
      }
      if (m.tickTimer <= 0) {
        m.tickTimer = 0.25;
        this.spawnParticle(m.x + (Math.random() - 0.5) * 6, m.y, 0, -14, 0.3, 1.5, '#f97316', 0.95, 0);
        for (const e of this.enemies) {
          if (e.state !== 'dying' && Math.hypot(e.x - m.x, e.y - m.y) <= e.radius + 9) {
            this.damageEnemy(e, 1, angleBetween(m.x, m.y, e.x, e.y), 35, false);
          }
        }
      }
    }
  }

  private updateProjectiles(dt: number): void {
    for (const pr of this.projectiles) {
      if (!pr.active) continue;
      pr.life -= dt;
      if (pr.life <= 0) {
        pr.active = false;
        continue;
      }

      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;

      // Trail particle
      if (Math.random() < dt * 28) {
        this.spawnParticle(pr.x, pr.y, 0, 0, 0.22, 1.5, pr.color, 0.92, 0);
      }

      // Check walls & pillars
      const c = constrainToArena(pr.x, pr.y, pr.radius, PILLARS);
      if (c.hitWall || c.hitPillar) {
        pr.active = false;
        if (pr.isExplosive) {
          this.triggerMortarExplosion(pr.x, pr.y, pr.damage);
        } else {
          this.spawnBurst(pr.x, pr.y, pr.color, 5, 50);
        }
        continue;
      }

      if (pr.fromPlayer) {
        for (const e of this.enemies) {
          if (e.state === 'dying') continue;
          if (Math.hypot(e.x - pr.x, e.y - pr.y) <= e.radius + pr.radius + 2) {
            const kAngle = Math.atan2(pr.vy, pr.vx);
            if (pr.isExplosive) {
              this.triggerMortarExplosion(pr.x, pr.y, pr.damage);
              pr.active = false;
              break;
            }
            this.damageEnemy(e, pr.damage, kAngle, 95, pr.deflected);
            if (pr.pierce > 0) {
              pr.pierce -= 1;
            } else {
              pr.active = false;
              break;
            }
          }
        }
      } else {
        if (
          this.invulnTimer <= 0 &&
          Math.hypot(this.playerX - pr.x, this.playerY - pr.y) <= pr.radius + 6
        ) {
          pr.active = false;
          this.damagePlayer(pr.damage, Math.atan2(pr.vy, pr.vx));
        }
      }
    }
  }

  private triggerMortarExplosion(x: number, y: number, damage: number): void {
    retroAudio.hit(true);
    this.trauma = Math.min(1, this.trauma + 0.34);
    this.spawnBurst(x, y, '#ff6b35', 22, 125);
    this.spawnText(x, y - 10, 'BOOM!', '#ffba08');
    for (const e of this.enemies) {
      if (e.state === 'dying') continue;
      if (Math.hypot(e.x - x, e.y - y) <= e.radius + 46) {
        this.damageEnemy(e, damage, angleBetween(x, y, e.x, e.y), 140, false);
      }
    }
  }

  private updateWaveSpawns(dt: number): void {
    if (this.pendingSpawns.length === 0) return;
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      const next = this.pendingSpawns.shift()!;
      this.spawnEnemy(next);
      this.spawnTimer = this.wave === 1 ? 1.1 : 0.6;
      this.hudDirty = true;
    }
  }

  private countActiveTokens(): number {
    let count = 0;
    for (const e of this.enemies) {
      if (e.hasToken && e.state !== 'dying') count++;
    }
    return count;
  }

  private updateEnemies(dt: number): void {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      e.hitFlash = Math.max(0, e.hitFlash - dt);

      if (e.state === 'dying') {
        e.dyingTimer -= dt;
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        e.vx *= 0.88;
        e.vy *= 0.88;
        if (Math.random() < dt * 24) {
          this.spawnParticle(e.x, e.y, (Math.random() - 0.5) * 35, -20 - Math.random() * 25, 0.35, 2, '#ff6b35', 0.92, 0);
        }
        if (e.dyingTimer <= 0) {
          this.enemies.splice(i, 1);
          this.hudDirty = true;
        }
        continue;
      }

      if (e.state === 'spawn') {
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) {
          e.state = 'move';
          e.stateTimer = 0.6 + Math.random() * 0.6;
        }
        continue;
      }

      const toPlayerX = this.playerX - e.x;
      const toPlayerY = this.playerY - e.y;
      const distToPlayer = Math.hypot(toPlayerX, toPlayerY);
      const dirToPlayer = normalizeVec(toPlayerX, toPlayerY);
      if (Math.abs(toPlayerX) > 3) {
        e.facingX = toPlayerX >= 0 ? 1 : -1;
      }

      if (e.state === 'stunned') {
        e.stateTimer -= dt;
        e.vx *= 0.86;
        e.vy *= 0.86;
        if (e.stateTimer <= 0) {
          e.state = 'move';
          e.stateTimer = 0.5;
        }
      } else if (e.kind === 'mite') {
        this.updateMite(e, dt, distToPlayer, dirToPlayer);
      } else if (e.kind === 'acolyte') {
        this.updateAcolyte(e, dt, distToPlayer, dirToPlayer);
      } else if (e.kind === 'brute') {
        this.updateBrute(e, dt, distToPlayer, dirToPlayer);
      } else if (e.kind === 'spire') {
        this.updateSpire(e, dt);
      } else if (e.kind === 'warden') {
        this.updateWarden(e, dt, distToPlayer, dirToPlayer);
      }

      // Soft separation between living enemies
      for (let j = 0; j < this.enemies.length; j++) {
        if (i === j) continue;
        const other = this.enemies[j];
        if (other.state === 'dying') continue;
        const dx = e.x - other.x;
        const dy = e.y - other.y;
        const d = Math.hypot(dx, dy);
        const minSep = e.radius + other.radius + 2;
        if (d > 0.01 && d < minSep) {
          const push = ((minSep - d) / minSep) * 45 * dt;
          e.x += (dx / d) * push;
          e.y += (dy / d) * push;
        }
      }

      const prevX = e.x;
      const prevY = e.y;
      e.x += e.vx * dt;
      e.y += e.vy * dt;

      const c = constrainToArena(e.x, e.y, e.radius, PILLARS);
      e.x = c.x;
      e.y = c.y;
      e.walkDist += Math.hypot(e.x - prevX, e.y - prevY);

      // Anvil Brute or Warden crashes into wall/pillar during bull charge -> self-stun!
      if ((e.kind === 'brute' || e.kind === 'warden') && e.state === 'attack' && (c.hitWall || c.hitPillar)) {
        e.state = 'stunned';
        e.stateTimer = 1.15;
        e.hasToken = false;
        e.vx = -Math.cos(e.attackAngle) * 35;
        e.vy = -Math.sin(e.attackAngle) * 35;
        this.trauma = Math.min(1, this.trauma + 0.22);
        retroAudio.hit(true);
        this.spawnBurst(e.x, e.y, '#ffba08', 12, 85);
        this.spawnText(e.x, e.y - 14, 'CRASHED!', '#ffba08');
      }

      // Contact damage check (not when player is invulnerable or enemy stunned/recovering)
      if (
        this.invulnTimer <= 0 &&
        e.state !== 'stunned' &&
        distToPlayer <= e.radius + 6.5
      ) {
        const contactDmg = e.kind === 'brute' || e.kind === 'warden' ? 2 : 1;
        this.damagePlayer(contactDmg, Math.atan2(toPlayerY, toPlayerX));
      }
    }
  }

  private updateMite(
    e: EnemyEntity,
    dt: number,
    dist: number,
    dir: { x: number; y: number }
  ): void {
    if (e.state === 'move') {
      e.stateTimer -= dt;
      // Darty zig-zag swarm motion
      const perpX = -dir.y * e.strafeSign * 0.45;
      const perpY = dir.x * e.strafeSign * 0.45;
      e.vx = (dir.x + perpX) * e.speed;
      e.vy = (dir.y + perpY) * e.speed;
      if (e.stateTimer <= 0) {
        e.strafeSign *= -1;
        e.stateTimer = 0.55 + Math.random() * 0.35;
      }
      if (dist < 56 && this.countActiveTokens() < this.maxAttackTokens) {
        e.state = 'windup';
        e.stateTimer = 0.32;
        e.hasToken = true;
        e.attackAngle = Math.atan2(dir.y, dir.x);
        e.vx = 0;
        e.vy = 0;
        retroAudio.telegraph();
      }
    } else if (e.state === 'windup') {
      e.stateTimer -= dt;
      e.vx *= 0.8;
      e.vy *= 0.8;
      if (e.stateTimer <= 0) {
        e.state = 'attack';
        e.stateTimer = 0.24;
        e.vx = Math.cos(e.attackAngle) * e.speed * 2.4;
        e.vy = Math.sin(e.attackAngle) * e.speed * 2.4;
      }
    } else if (e.state === 'attack') {
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) {
        e.state = 'recover';
        e.stateTimer = 0.42;
        e.hasToken = false;
      }
    } else if (e.state === 'recover') {
      e.stateTimer -= dt;
      e.vx *= 0.85;
      e.vy *= 0.85;
      if (e.stateTimer <= 0) {
        e.state = 'move';
        e.stateTimer = 0.6;
      }
    }
  }

  private updateAcolyte(
    e: EnemyEntity,
    dt: number,
    dist: number,
    dir: { x: number; y: number }
  ): void {
    if (e.state === 'move') {
      e.stateTimer -= dt;
      // Kiter policy: back off if too close, approach if far, strafe in sweet spot
      let radial = 0;
      if (dist < 90) radial = -1;
      else if (dist > 145) radial = 0.9;
      const tangX = -dir.y * e.strafeSign * 0.85;
      const tangY = dir.x * e.strafeSign * 0.85;
      const desired = normalizeVec(dir.x * radial + tangX, dir.y * radial + tangY);
      e.vx = desired.x * e.speed;
      e.vy = desired.y * e.speed;

      if (e.stateTimer <= 0 && this.countActiveTokens() < this.maxAttackTokens) {
        e.state = 'windup';
        e.stateTimer = 0.56;
        e.hasToken = true;
        e.attackAngle = Math.atan2(dir.y, dir.x);
        e.vx = 0;
        e.vy = 0;
        retroAudio.telegraph();
      }
    } else if (e.state === 'windup') {
      e.stateTimer -= dt;
      e.attackAngle = Math.atan2(this.playerY - e.y, this.playerX - e.x);
      if (e.stateTimer <= 0) {
        this.spawnProjectile(
          false,
          false,
          false,
          false,
          e.x + Math.cos(e.attackAngle) * 8,
          e.y + Math.sin(e.attackAngle) * 8,
          Math.cos(e.attackAngle) * 112,
          Math.sin(e.attackAngle) * 112,
          3.5,
          1,
          3.2,
          '#ff5c8a',
          0
        );
        e.state = 'recover';
        e.stateTimer = 0.85;
        e.hasToken = false;
        e.strafeSign *= -1;
      }
    } else if (e.state === 'recover') {
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) {
        e.state = 'move';
        e.stateTimer = 1.1 + Math.random() * 0.7;
      }
    }
  }

  private updateBrute(
    e: EnemyEntity,
    dt: number,
    dist: number,
    dir: { x: number; y: number }
  ): void {
    if (e.state === 'move') {
      e.stateTimer -= dt;
      e.vx = dir.x * e.speed;
      e.vy = dir.y * e.speed;
      if (dist < 155 && e.stateTimer <= 0 && this.countActiveTokens() < this.maxAttackTokens) {
        e.state = 'windup';
        e.stateTimer = 0.65;
        e.hasToken = true;
        e.attackAngle = Math.atan2(dir.y, dir.x);
        e.vx = 0;
        e.vy = 0;
        retroAudio.telegraph();
      }
    } else if (e.state === 'windup') {
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) {
        e.state = 'attack';
        e.stateTimer = 0.58;
        e.vx = Math.cos(e.attackAngle) * 205 * this.waveSpeedScale;
        e.vy = Math.sin(e.attackAngle) * 205 * this.waveSpeedScale;
      }
    } else if (e.state === 'attack') {
      e.stateTimer -= dt;
      if (Math.random() < dt * 25) {
        this.spawnParticle(e.x, e.y + 5, 0, -10, 0.25, 2, '#9e867c', 0.9, 0);
      }
      if (e.stateTimer <= 0) {
        e.state = 'recover';
        e.stateTimer = 0.7;
        e.hasToken = false;
      }
    } else if (e.state === 'recover') {
      e.stateTimer -= dt;
      e.vx *= 0.82;
      e.vy *= 0.82;
      if (e.stateTimer <= 0) {
        e.state = 'move';
        e.stateTimer = 0.9;
      }
    }
  }

  private updateSpire(e: EnemyEntity, dt: number): void {
    e.vx = 0;
    e.vy = 0;
    if (e.state === 'move') {
      e.stateTimer -= dt;
      if (e.stateTimer <= 0 && this.countActiveTokens() < this.maxAttackTokens) {
        e.state = 'windup';
        e.stateTimer = 0.68;
        e.hasToken = true;
        retroAudio.telegraph();
      }
    } else if (e.state === 'windup') {
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) {
        const base = e.burstStep % 2 === 0 ? 0 : Math.PI / 4;
        e.burstStep++;
        for (let k = 0; k < 4; k++) {
          const ang = base + (k * Math.PI) / 2;
          this.spawnProjectile(
            false,
            false,
            false,
            false,
            e.x + Math.cos(ang) * 8,
            e.y + Math.sin(ang) * 8,
            Math.cos(ang) * 88,
            Math.sin(ang) * 88,
            3.5,
            1,
            4.2,
            '#38bdf8',
            0
          );
        }
        e.state = 'recover';
        e.stateTimer = 1.4;
        e.hasToken = false;
      }
    } else if (e.state === 'recover') {
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) {
        e.state = 'move';
        e.stateTimer = 0.8;
      }
    }
  }

  private updateWarden(
    e: EnemyEntity,
    dt: number,
    dist: number,
    dir: { x: number; y: number }
  ): void {
    if (e.state === 'move') {
      e.stateTimer -= dt;
      e.vx = dir.x * e.speed;
      e.vy = dir.y * e.speed;
      if (e.stateTimer <= 0) {
        e.state = 'windup';
        e.hasToken = true;
        e.burstStep++;
        e.attackAngle = Math.atan2(dir.y, dir.x);
        e.stateTimer = e.burstStep % 2 === 0 ? 0.72 : 0.65;
        e.vx = 0;
        e.vy = 0;
        retroAudio.telegraph();
      }
    } else if (e.state === 'windup') {
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) {
        if (e.burstStep % 2 === 0) {
          // Radial 8-way ember ring slam
          this.trauma = Math.min(1, this.trauma + 0.35);
          retroAudio.hit(true);
          this.spawnBurst(e.x, e.y, '#ff6b35', 20, 110);
          for (let k = 0; k < 8; k++) {
            const ang = (k * Math.PI) / 4 + e.burstStep * 0.2;
            this.spawnProjectile(
              false,
              false,
              false,
              false,
              e.x + Math.cos(ang) * 12,
              e.y + Math.sin(ang) * 12,
              Math.cos(ang) * 102,
              Math.sin(ang) * 102,
              4,
              1,
              3.5,
              '#ff6b35',
              0
            );
          }
          if (dist < 42 && this.invulnTimer <= 0) {
            this.damagePlayer(2, Math.atan2(this.playerY - e.y, this.playerX - e.x));
          }
          e.state = 'recover';
          e.stateTimer = 0.9;
          e.hasToken = false;
        } else {
          // Bull charge
          e.state = 'attack';
          e.stateTimer = 0.62;
          e.vx = Math.cos(e.attackAngle) * 190 * this.waveSpeedScale;
          e.vy = Math.sin(e.attackAngle) * 190 * this.waveSpeedScale;
        }
      }
    } else if (e.state === 'attack') {
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) {
        e.state = 'recover';
        e.stateTimer = 0.75;
        e.hasToken = false;
      }
    } else if (e.state === 'recover') {
      e.stateTimer -= dt;
      e.vx *= 0.85;
      e.vy *= 0.85;
      if (e.stateTimer <= 0) {
        e.state = 'move';
        e.stateTimer = 1.05;
      }
    }
  }

  private damageEnemy(
    e: EnemyEntity,
    amount: number,
    knockAngle: number,
    knockForce: number,
    wasParryOrDeflect: boolean
  ): boolean {
    e.hp -= amount;
    e.hitFlash = 0.065;
    e.knockAngle = knockAngle;

    const resist = e.kind === 'warden' ? 0.35 : e.kind === 'brute' ? 0.55 : e.kind === 'spire' ? 0 : 1;
    e.vx += Math.cos(knockAngle) * knockForce * resist;
    e.vy += Math.sin(knockAngle) * knockForce * resist;

    this.spawnBurst(e.x, e.y, '#ffb703', 6, 75);
    this.spawnText(e.x, e.y - 10, `-${amount}`, '#fff3b0');

    if (e.hp <= 0) {
      e.state = 'dying';
      e.dyingTimer = 0.3;
      e.hasToken = false;
      e.vx = Math.cos(knockAngle) * 110 * Math.max(0.3, resist);
      e.vy = Math.sin(knockAngle) * 110 * Math.max(0.3, resist);

      this.enemiesDefeated++;
      if (e.kind === 'warden') {
        this.runWardensSlain++;
      }
      this.addCombo(1);

      if (this.stats.bloodforge) {
        this.bloodforgeKillCounter++;
        if (this.bloodforgeKillCounter >= 8) {
          this.bloodforgeKillCounter = 0;
          if (this.stats.hp < this.stats.maxHp) {
            this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + 1);
            this.spawnText(this.playerX, this.playerY - 14, 'BLOODFORGE +1 HP', '#4ade80');
          }
        }
      }

      // Drop Cinder Shards & rare Heart Embers
      const baseShards = e.kind === 'warden' ? 18 : e.kind === 'brute' ? 4 : e.kind === 'spire' ? 3 : 2;
      const totalShards = Math.max(
        1,
        Math.round(baseShards * this.stats.shardMult * (this.isFeverActive() ? 2 : 1))
      );
      const orbCount = e.kind === 'warden' ? 5 : totalShards >= 4 ? 2 : 1;
      const perOrb = Math.max(1, Math.floor(totalShards / orbCount));
      const remOrb = totalShards - perOrb * orbCount;
      for (let i = 0; i < orbCount; i++) {
        this.spawnPickup('shard', e.x, e.y, perOrb + (i === 0 ? remOrb : 0));
      }
      if (e.kind === 'warden') {
        this.spawnPickup('heart', e.x - 6, e.y, 1);
        this.spawnPickup('heart', e.x + 6, e.y, 1);
      } else if (Math.random() < 0.08) {
        this.spawnPickup('heart', e.x, e.y, 1);
      }

      const basePoints =
        e.kind === 'warden'
          ? 800
          : e.kind === 'brute'
            ? 180
            : e.kind === 'spire'
              ? 150
              : e.kind === 'acolyte'
                ? 120
                : 80;
      const litCount = this.braziers.filter((b) => b.litTimer > 0).length;
      const pts = Math.round(
        calculateKillScore(basePoints, this.combo, litCount, wasParryOrDeflect) *
          this.stats.scoreMult
      );
      this.score += pts;
      if (this.score > this.bestScore) {
        this.bestScore = this.score;
      }

      retroAudio.kill();
      this.hitstopTimer = Math.max(this.hitstopTimer, e.kind === 'warden' ? 0.08 : 0.04);
      this.trauma = Math.min(1, this.trauma + (e.kind === 'warden' ? 0.55 : 0.24));
      this.spawnBurst(e.x, e.y, '#ff6b35', e.kind === 'warden' ? 28 : 14, 115);
      this.spawnText(e.x, e.y - 16, `+${pts}`, '#ffd166');
      this.hudDirty = true;
      return true;
    }

    this.hudDirty = true;
    return false;
  }

  private damagePlayer(amount: number, knockAngle: number): void {
    this.stats.hp = Math.max(0, this.stats.hp - amount);
    this.damageTaken += amount;
    this.combo = 0;
    this.comboTimer = 0;
    this.invulnTimer = 1.35;
    this.hurtBlinkTimer = 1.1;
    this.hitFlashTimer = 0.14;
    this.scaleX = 0.76;
    this.scaleY = 1.24;
    this.playerVx += Math.cos(knockAngle) * 165;
    this.playerVy += Math.sin(knockAngle) * 165;
    // Push nearby enemies gently back to avoid immediate chain contact
    for (const e of this.enemies) {
      if (e.state !== 'dying' && Math.hypot(e.x - this.playerX, e.y - this.playerY) < 42) {
        const pushAng = angleBetween(this.playerX, this.playerY, e.x, e.y);
        e.vx += Math.cos(pushAng) * 90;
        e.vy += Math.sin(pushAng) * 90;
      }
    }

    // Frost-Iron Rune relic: stun nearby foes on damage
    if (this.stats.frostWard) {
      for (const e of this.enemies) {
        if (e.state !== 'dying' && Math.hypot(e.x - this.playerX, e.y - this.playerY) <= 78) {
          e.state = 'stunned';
          e.stateTimer = 1.8;
          e.hasToken = false;
        }
      }
      this.spawnBurst(this.playerX, this.playerY, '#67e8f9', 16, 105);
      this.spawnText(this.playerX, this.playerY - 22, 'FROST WARD!', '#67e8f9');
    }

    this.trauma = Math.min(1, this.trauma + 0.48);
    this.hitstopTimer = Math.max(this.hitstopTimer, 0.055);
    retroAudio.playerHurt();
    this.spawnBurst(this.playerX, this.playerY, '#ff4d6d', 14, 95);
    this.spawnText(this.playerX, this.playerY - 12, `-${amount} HP`, '#ff4d6d');
    this.hudDirty = true;

    if (this.stats.hp <= 0) {
      if (this.stats.revivesLeft > 0) {
        this.stats.revivesLeft -= 1;
        this.stats.hp = Math.min(this.stats.maxHp, 4);
        this.invulnTimer = 2.0;
        this.hurtBlinkTimer = 1.5;
        retroAudio.flare(true);
        this.spawnBurst(this.playerX, this.playerY, '#ffd166', 26, 130);
        this.spawnText(this.playerX, this.playerY - 18, 'PHOENIX REVIVE!', '#ffd166');
        for (let i = 0; i < 8; i++) {
          const ang = (i * Math.PI * 2) / 8;
          this.spawnProjectile(
            true,
            false,
            true,
            false,
            this.playerX + Math.cos(ang) * 8,
            this.playerY + Math.sin(ang) * 8,
            Math.cos(ang) * 195,
            Math.sin(ang) * 195,
            4,
            2 + this.stats.damageBonus,
            1.2,
            '#ffd166',
            1
          );
        }
        this.hudDirty = true;
        return;
      }
      this.pendingDefeat = true;
      this.deathBeatTimer = 0.55;
      this.clearInputs();
    }
  }

  private handleWaveCleared(): void {
    this.savePersistentBest();
    if (!this.isEndless && this.wave >= VICTORY_TARGET_WAVE) {
      this.mode = 'victory';
      this.bankRunProgress();
      this.clearInputs();
      retroAudio.victory();
      this.syncBodyState();
      this.emitHud(true);
      return;
    }

    // Heal 1 HP between waves & offer Relic Choice Draft
    if (this.stats.hp < this.stats.maxHp) {
      this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + 1);
    }
    this.relicChoices = pickRelicDraft(this.relics, this.wave * 131 + this.score);
    this.mode = 'relic';
    this.clearInputs();
    retroAudio.victory();
    this.syncBodyState();
    this.emitHud(true);
  }

  private spawnPickup(kind: 'shard' | 'heart', x: number, y: number, value: number): void {
    const pk = this.pickups[this.pickupCursor];
    this.pickupCursor = (this.pickupCursor + 1) % PICKUP_POOL_SIZE;
    const ang = Math.random() * Math.PI * 2;
    const spd = 45 + Math.random() * 45;
    pk.active = true;
    pk.kind = kind;
    pk.x = x;
    pk.y = y;
    pk.vx = Math.cos(ang) * spd;
    pk.vy = Math.sin(ang) * spd;
    pk.value = value;
    pk.life = 16;
  }

  private spawnStormHazard(): void {
    const h = this.hazardStrikes[this.hazardCursor];
    this.hazardCursor = (this.hazardCursor + 1) % HAZARD_POOL_SIZE;
    const offsetAng = Math.random() * Math.PI * 2;
    const dist = 18 + Math.random() * 68;
    const hx = clamp(
      this.playerX + Math.cos(offsetAng) * dist,
      WALL_THICKNESS + 24,
      ARENA_WIDTH - WALL_THICKNESS - 24
    );
    const hy = clamp(
      this.playerY + Math.sin(offsetAng) * dist,
      WALL_THICKNESS + 24,
      ARENA_HEIGHT - WALL_THICKNESS - 24
    );
    h.active = true;
    h.x = hx;
    h.y = hy;
    h.timer = 1.15;
    h.maxTimer = 1.15;
    h.radius = 18;
    h.parried = false;
  }

  private spawnLightningArc(x1: number, y1: number, x2: number, y2: number): void {
    const l = this.lightningArcs[this.lightningCursor];
    this.lightningCursor = (this.lightningCursor + 1) % LIGHTNING_POOL_SIZE;
    l.active = true;
    l.x1 = x1;
    l.y1 = y1;
    l.x2 = x2;
    l.y2 = y2;
    l.life = 0.16;
  }

  private updatePickups(dt: number): void {
    for (const pk of this.pickups) {
      if (!pk.active) continue;
      pk.life -= dt;
      if (pk.life <= 0) {
        pk.active = false;
        continue;
      }
      const dx = this.playerX - pk.x;
      const dy = this.playerY - pk.y;
      const d = Math.hypot(dx, dy);

      if (d <= this.stats.magnetRadius && d > 0.1) {
        const pull = 240;
        pk.vx += (dx / d) * pull * dt * 4;
        pk.vy += (dy / d) * pull * dt * 4;
      } else {
        const damp = Math.pow(0.88, dt * 60);
        pk.vx *= damp;
        pk.vy *= damp;
      }

      pk.x += pk.vx * dt;
      pk.y += pk.vy * dt;
      const clamped = constrainToArena(pk.x, pk.y, 4, PILLARS);
      pk.x = clamped.x;
      pk.y = clamped.y;

      if (Math.hypot(this.playerX - pk.x, this.playerY - pk.y) <= 11) {
        pk.active = false;
        if (pk.kind === 'shard') {
          this.runShards += pk.value;
          this.score += pk.value * 10;
          this.spawnBurst(pk.x, pk.y, '#38bdf8', 5, 55);
        } else {
          if (this.stats.hp < this.stats.maxHp) {
            this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + 1);
            this.spawnText(pk.x, pk.y - 8, '+1 HP', '#4ade80');
          } else {
            this.gainEmber(15);
            this.spawnText(pk.x, pk.y - 8, '+15 EMBER', '#ffd166');
          }
          retroAudio.relicPick();
          this.spawnBurst(pk.x, pk.y, '#4ade80', 8, 70);
        }
        this.hudDirty = true;
      }
    }
  }

  private updateHazardStrikes(dt: number): void {
    for (const h of this.hazardStrikes) {
      if (!h.active) continue;
      h.timer -= dt;
      if (h.timer <= 0) {
        h.active = false;
        this.spawnBurst(h.x, h.y, '#ff6b35', 14, 95);
        retroAudio.hit(false);
        this.trauma = Math.min(1, this.trauma + 0.16);
        if (
          this.invulnTimer <= 0 &&
          Math.hypot(this.playerX - h.x, this.playerY - h.y) <= h.radius - 2
        ) {
          this.damagePlayer(1, angleBetween(h.x, h.y, this.playerX, this.playerY));
        }
      }
    }
  }

  private spawnParticle(
    x: number,
    y: number,
    vx: number,
    vy: number,
    maxLife: number,
    size: number,
    color: string,
    drag: number,
    gravity: number
  ): void {
    const p = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % PARTICLE_POOL_SIZE;
    p.active = true;
    p.x = x;
    p.y = y;
    p.vx = vx;
    p.vy = vy;
    p.life = maxLife;
    p.maxLife = maxLife;
    p.size = size;
    p.color = color;
    p.drag = drag;
    p.gravity = gravity;
  }

  private spawnBurst(x: number, y: number, color: string, count: number, speed: number): void {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const sp = speed * (0.4 + Math.random() * 0.75);
      this.spawnParticle(
        x,
        y,
        Math.cos(ang) * sp,
        Math.sin(ang) * sp,
        0.26 + Math.random() * 0.25,
        Math.random() < 0.4 ? 2.5 : 1.5,
        i % 3 === 0 ? '#fff3b0' : color,
        0.9,
        18
      );
    }
  }

  private spawnText(x: number, y: number, text: string, color: string): void {
    const t = this.floatingTexts[this.textCursor];
    this.textCursor = (this.textCursor + 1) % TEXT_POOL_SIZE;
    t.active = true;
    t.x = x;
    t.y = y;
    t.vy = -24;
    t.life = 0.65;
    t.maxLife = 0.65;
    t.text = text;
    t.color = color;
  }

  private spawnAfterimage(x: number, y: number, facingX: number): void {
    const a = this.afterimages[this.afterimageCursor];
    this.afterimageCursor = (this.afterimageCursor + 1) % AFTERIMAGE_POOL_SIZE;
    a.active = true;
    a.x = x;
    a.y = y;
    a.facingX = facingX;
    a.life = 0.2;
    a.maxLife = 0.2;
  }

  private spawnCinderMine(x: number, y: number): void {
    const m = this.cinderMines[this.mineCursor];
    this.mineCursor = (this.mineCursor + 1) % CINDER_MINE_POOL_SIZE;
    m.active = true;
    m.x = x;
    m.y = y;
    m.life = 2.6;
    m.tickTimer = 0.1;
  }

  private spawnProjectile(
    fromPlayer: boolean,
    deflected: boolean,
    isNova: boolean,
    isExplosive: boolean,
    x: number,
    y: number,
    vx: number,
    vy: number,
    radius: number,
    damage: number,
    life: number,
    color: string,
    pierce: number
  ): void {
    const pr = this.projectiles[this.projectileCursor];
    this.projectileCursor = (this.projectileCursor + 1) % PROJECTILE_POOL_SIZE;
    pr.active = true;
    pr.fromPlayer = fromPlayer;
    pr.deflected = deflected;
    pr.isNova = isNova;
    pr.isExplosive = isExplosive;
    pr.x = x;
    pr.y = y;
    pr.vx = vx;
    pr.vy = vy;
    pr.radius = radius;
    pr.damage = damage;
    pr.life = life;
    pr.color = color;
    pr.pierce = pierce;
  }

  private updateParticles(dt: number): void {
    for (const p of this.particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.vy += p.gravity * dt;
      const damp = Math.pow(p.drag, dt * 60);
      p.vx *= damp;
      p.vy *= damp;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    for (const a of this.afterimages) {
      if (!a.active) continue;
      a.life -= dt;
      if (a.life <= 0) a.active = false;
    }

    for (const l of this.lightningArcs) {
      if (!l.active) continue;
      l.life -= dt;
      if (l.life <= 0) l.active = false;
    }
  }

  private updateFloatingTexts(dt: number): void {
    for (const t of this.floatingTexts) {
      if (!t.active) continue;
      t.life -= dt;
      if (t.life <= 0) {
        t.active = false;
        continue;
      }
      t.y += t.vy * dt;
      t.vy *= 0.94;
    }
  }

  private render(): void {
    const ctx = this.ctx;
    ctx.fillStyle = '#0e0a12';
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    // Trauma-squared shake
    const shakeMag = this.trauma * this.trauma * 7;
    const shakeX = shakeMag > 0.1 ? (Math.random() * 2 - 1) * shakeMag : 0;
    const shakeY = shakeMag > 0.1 ? (Math.random() * 2 - 1) * shakeMag : 0;

    const offsetX = Math.round(this.viewW / 2 - this.camX + shakeX);
    const offsetY = Math.round(this.viewH / 2 - this.camY + shakeY);

    ctx.save();
    ctx.translate(offsetX, offsetY);

    // 1. Pre-baked Dungeon Floor, Walls, Pillars & Anvil
    ctx.drawImage(this.arenaBg, 0, 0);

    // Wall Torch Sconces along north wall for living pixel atmosphere
    const torchTick = Math.floor((this.elapsedRunTime + this.titleTime) * 8);
    for (let tx = 88; tx <= ARENA_WIDTH - 88; tx += 100) {
      ctx.fillStyle = '#4a3b52';
      ctx.fillRect(tx - 2, WALL_THICKNESS - 9, 4, 6);
      const flameH = 4 + ((torchTick + tx) % 2);
      ctx.fillStyle = '#f77f00';
      ctx.fillRect(tx - 2, WALL_THICKNESS - 9 - flameH, 4, flameH);
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(tx - 1, WALL_THICKNESS - 9 - Math.max(2, flameH - 1), 2, 2);
    }

    // 2. Cinder mines on floor
    for (const m of this.cinderMines) {
      if (!m.active) continue;
      const pulse = 0.5 + 0.5 * Math.sin(this.elapsedRunTime * 14);
      ctx.fillStyle = `rgba(249, 115, 22, ${0.35 + pulse * 0.35})`;
      ctx.fillRect(Math.round(m.x - 5), Math.round(m.y - 3), 10, 6);
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(Math.round(m.x - 2), Math.round(m.y - 1), 4, 2);
    }

    // 2.5 Anvil Shrine Blessing Ring (every 3rd wave)
    if (this.anvilShrineActive) {
      const pulse = 18 + Math.sin(this.elapsedRunTime * 8) * 3;
      ctx.strokeStyle = 'rgba(103, 232, 249, 0.85)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(ARENA_WIDTH / 2, ARENA_HEIGHT / 2, pulse, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 2.8 Cinder Storm Hazards
    for (const h of this.hazardStrikes) {
      if (!h.active) continue;
      const pct = 1 - clamp(h.timer / h.maxTimer, 0, 1);
      ctx.strokeStyle = 'rgba(255, 107, 53, 0.9)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(Math.round(h.x), Math.round(h.y), h.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 107, 53, 0.25)';
      ctx.beginPath();
      ctx.arc(Math.round(h.x), Math.round(h.y), h.radius * pct, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Enemy Ground Telegraphs (drawn cleanly underneath actors)
    this.renderTelegraphs(ctx);

    // 4. Braziers
    for (const b of this.braziers) {
      if (b.litTimer > 0) {
        const frame = Math.floor((this.elapsedRunTime + this.titleTime + b.flickerOffset) * 7) % 2;
        ctx.drawImage(this.sheet.brazierLit[frame], Math.round(b.x - 7), Math.round(b.y - 10));
      } else {
        ctx.drawImage(this.sheet.brazierUnlit, Math.round(b.x - 7), Math.round(b.y - 10));
      }
    }

    // 4.5 Pickups (Cinder Shards & Heart Embers)
    for (const pk of this.pickups) {
      if (!pk.active) continue;
      const bob = Math.round(Math.sin(this.elapsedRunTime * 7 + pk.x) * 1.5);
      const px = Math.round(pk.x);
      const py = Math.round(pk.y + bob);
      if (pk.kind === 'shard') {
        ctx.fillStyle = '#0ea5e9';
        ctx.fillRect(px - 2, py - 3, 4, 6);
        ctx.fillStyle = '#bae6fd';
        ctx.fillRect(px - 1, py - 2, 2, 3);
      } else {
        ctx.fillStyle = '#120c14';
        ctx.fillRect(px - 4, py - 3, 8, 7);
        ctx.fillStyle = '#4ade80';
        ctx.fillRect(px - 3, py - 2, 6, 5);
        ctx.fillStyle = '#dcfce7';
        ctx.fillRect(px - 2, py - 1, 2, 2);
      }
    }

    // 5. Dash Afterimages
    const activeSkin = this.sheet.knightSkins[this.armourId];
    for (const a of this.afterimages) {
      if (!a.active) continue;
      ctx.save();
      ctx.globalAlpha = (a.life / a.maxLife) * 0.45;
      ctx.translate(Math.round(a.x), Math.round(a.y));
      ctx.scale(a.facingX, 1);
      ctx.drawImage(activeSkin.dash.flash, -7, -9);
      ctx.restore();
    }

    // 6. Enemies (sorted by Y for clean overlap)
    const sortedEnemies = [...this.enemies].sort((a, b) => a.y - b.y);
    for (const e of sortedEnemies) {
      this.renderEnemy(ctx, e);
    }

    // 7. Player + Pixel Scarf
    if (!this.pendingDefeat || Math.floor(this.deathBeatTimer * 20) % 2 === 0) {
      this.renderPlayer(ctx);
    }

    // 8. Slash Crescent Arc
    if (this.slashArc.active) {
      this.renderSlashArc(ctx);
    }

    // 8.5 Chain Lightning Arcs
    for (const l of this.lightningArcs) {
      if (!l.active) continue;
      ctx.save();
      ctx.globalAlpha = clamp(l.life / 0.16, 0, 1);
      ctx.strokeStyle = '#7dd3fc';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(l.x1, l.y1);
      ctx.lineTo((l.x1 + l.x2) / 2 + (Math.random() - 0.5) * 10, (l.y1 + l.y2) / 2 + (Math.random() - 0.5) * 10);
      ctx.lineTo(l.x2, l.y2);
      ctx.stroke();
      ctx.restore();
    }

    // 9. Projectiles
    for (const pr of this.projectiles) {
      if (!pr.active) continue;
      ctx.fillStyle = pr.fromPlayer ? '#fff3b0' : '#120c14';
      ctx.beginPath();
      ctx.arc(Math.round(pr.x), Math.round(pr.y), pr.radius + 1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pr.color;
      ctx.beginPath();
      ctx.arc(Math.round(pr.x), Math.round(pr.y), pr.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    // 10. Particles
    for (const p of this.particles) {
      if (!p.active) continue;
      const alpha = clamp(p.life / p.maxLife, 0, 1);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      const s = Math.max(1, Math.round(p.size));
      ctx.fillRect(Math.round(p.x - s / 2), Math.round(p.y - s / 2), s, s);
    }
    ctx.globalAlpha = 1;

    // 11. Warm Additive Lantern & Brazier Glows
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    this.drawRadialGlow(ctx, this.playerX, this.playerY - 2, 46, 'rgba(255, 175, 55, 0.14)');
    for (const b of this.braziers) {
      if (b.litTimer > 0) {
        const flicker = 44 + Math.sin((this.elapsedRunTime + this.titleTime) * 11 + b.flickerOffset) * 4;
        this.drawRadialGlow(ctx, b.x, b.y - 4, flicker, 'rgba(255, 140, 35, 0.17)');
      }
    }
    ctx.restore();

    // 12. Floating Combat Numbers
    ctx.font = 'bold 8px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    for (const t of this.floatingTexts) {
      if (!t.active) continue;
      const alpha = clamp(t.life / t.maxLife, 0, 1);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#120c14';
      ctx.fillText(t.text, Math.round(t.x) + 1, Math.round(t.y) + 1);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, Math.round(t.x), Math.round(t.y));
    }
    ctx.globalAlpha = 1;

    // 13. Subtle Aim Reticle in world (playing mode with pointer)
    if (this.mode === 'playing' && this.hasPointerMoved) {
      const rx = Math.round(this.playerX + Math.cos(this.aimAngle) * 24);
      const ry = Math.round(this.playerY + Math.sin(this.aimAngle) * 24);
      ctx.fillStyle = 'rgba(255, 224, 130, 0.75)';
      ctx.fillRect(rx - 1, ry - 1, 2, 2);
    }

    ctx.restore();

    // Screen-edge low-HP critical vignette
    if (this.mode === 'playing' && this.stats.hp <= 2) {
      const pulse = 0.18 + 0.12 * Math.sin(this.elapsedRunTime * 8);
      const grad = ctx.createRadialGradient(
        this.viewW / 2,
        this.viewH / 2,
        this.viewH * 0.3,
        this.viewW / 2,
        this.viewH / 2,
        this.viewW * 0.65
      );
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(1, `rgba(220, 38, 38, ${pulse})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, this.viewW, this.viewH);
    }

    // Subtle Wave Banner directly on canvas below top HUD safe area
    if (this.mode === 'playing' && this.waveBannerTimer > 0) {
      const alpha = clamp(this.waveBannerTimer / 0.5, 0, 1);
      const bannerY = Math.max(66, Math.round(this.viewH * 0.2));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = 'bold 12px "Pixelify Sans", monospace';
      ctx.textAlign = 'center';
      const label = this.waveModifierLabel
        ? `WAVE ${this.wave} · ${this.waveModifierLabel.toUpperCase()}`
        : `WAVE ${this.wave}`;
      ctx.fillStyle = '#120c14';
      ctx.fillText(label, Math.round(this.viewW / 2) + 1, bannerY + 1);
      ctx.fillStyle = '#ffd166';
      ctx.fillText(label, Math.round(this.viewW / 2), bannerY);
      ctx.restore();
    }
  }

  private drawRadialGlow(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    radius: number,
    color: string
  ): void {
    const grad = ctx.createRadialGradient(x, y, 2, x, y, radius);
    grad.addColorStop(0, color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  private renderTelegraphs(ctx: CanvasRenderingContext2D): void {
    for (const e of this.enemies) {
      if (e.state === 'spawn') {
        const r = Math.max(2, e.radius * (1 - e.stateTimer / 0.7) + 4);
        ctx.strokeStyle = 'rgba(255, 140, 66, 0.7)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(Math.round(e.x), Math.round(e.y), r, 0, Math.PI * 2);
        ctx.stroke();
        continue;
      }

      if (e.state !== 'windup') continue;

      if (e.kind === 'brute' || (e.kind === 'warden' && e.burstStep % 2 === 1)) {
        // Lane charge sight line
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 92, 92, 0.8)';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(e.x, e.y);
        ctx.lineTo(e.x + Math.cos(e.attackAngle) * 130, e.y + Math.sin(e.attackAngle) * 130);
        ctx.stroke();
        ctx.restore();
      } else if (e.kind === 'warden' && e.burstStep % 2 === 0) {
        // Boss slam ring telegraph
        const progress = 1 - e.stateTimer / 0.72;
        ctx.strokeStyle = 'rgba(255, 107, 53, 0.85)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(Math.round(e.x), Math.round(e.y), 42 * progress, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        // Pulsing aim ring for mite / acolyte / spire
        const pulse = 8 + Math.sin(this.elapsedRunTime * 28) * 2;
        ctx.strokeStyle = e.kind === 'spire' ? 'rgba(56, 189, 248, 0.8)' : 'rgba(255, 92, 138, 0.85)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(Math.round(e.x), Math.round(e.y), pulse, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  private renderPlayer(ctx: CanvasRenderingContext2D): void {
    const armour = getArmourDef(this.armourId);
    const skin = this.sheet.knightSkins[this.armourId];

    // Shadow
    ctx.fillStyle = 'rgba(10, 7, 12, 0.6)';
    ctx.fillRect(Math.round(this.playerX - 5), Math.round(this.playerY + 5), 10, 3);

    // Pixel Scarf behind knight (tinted to active armour skin)
    for (let i = this.scarf.length - 1; i >= 1; i--) {
      const node = this.scarf[i];
      ctx.fillStyle = i % 2 === 0 ? armour.scarfColors[0] : armour.scarfColors[1];
      const size = i > 3 ? 2 : 3;
      ctx.fillRect(Math.round(node.x - 1), Math.round(node.y - 1), size, size);
    }

    // Subtle translucent pulse only on post-hit hurt frames (knight always stays visible)
    const hurtAlpha =
      this.hurtBlinkTimer > 0 && Math.floor(this.hurtBlinkTimer * 18) % 2 === 1 ? 0.45 : 1;

    let pair: SpritePair;
    if (this.dashTimer > 0) {
      pair = skin.dash;
    } else if (Math.hypot(this.playerVx, this.playerVy) > 12) {
      const walkFrame = Math.floor(this.playerWalkDist / 8) % 2;
      pair = skin.walk[walkFrame];
    } else {
      const idleFrame = Math.floor((this.elapsedRunTime + this.titleTime) * 2.5) % 2;
      pair = skin.idle[idleFrame];
    }

    const img = this.hitFlashTimer > 0 ? pair.flash : pair.normal;

    ctx.save();
    ctx.globalAlpha = hurtAlpha;
    ctx.translate(Math.round(this.playerX), Math.round(this.playerY + 7));
    ctx.scale(this.playerFacingX * this.scaleX, this.scaleY);
    ctx.drawImage(img, -Math.round(pair.w / 2), -pair.h + 1);
    ctx.restore();

    // Render crisp held pixel weapon silhouette beside player
    this.renderHeldWeapon(ctx, hurtAlpha);
  }

  private renderHeldWeapon(ctx: CanvasRenderingContext2D, alpha: number): void {
    const handX = Math.round(this.playerX + this.playerFacingX * 6);
    const handY = Math.round(this.playerY + 1);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(handX, handY);
    ctx.scale(this.playerFacingX, 1);

    if (this.weaponId === 'sun_blade') {
      ctx.fillStyle = '#120c14';
      ctx.fillRect(0, -8, 4, 10);
      ctx.fillStyle = '#ced4da';
      ctx.fillRect(1, -7, 2, 7);
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(1, -7, 1, 5);
      ctx.fillStyle = '#9c6644';
      ctx.fillRect(-1, 0, 5, 2);
    } else if (this.weaponId === 'cinder_daggers') {
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(1, -5, 2, 5);
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(1, -5, 1, 3);
      // Off-hand dagger
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(-13, -3, 2, 5);
    } else if (this.weaponId === 'forge_hammer') {
      ctx.fillStyle = '#7f5539';
      ctx.fillRect(0, -8, 2, 10);
      ctx.fillStyle = '#404752';
      ctx.fillRect(-2, -12, 7, 5);
      ctx.fillStyle = '#ff6b35';
      ctx.fillRect(0, -11, 3, 3);
    } else if (this.weaponId === 'crescent_halberd') {
      ctx.fillStyle = '#7f5539';
      ctx.fillRect(0, -11, 2, 13);
      ctx.fillStyle = '#c084fc';
      ctx.fillRect(1, -13, 4, 4);
      ctx.fillStyle = '#f5f3ff';
      ctx.fillRect(2, -12, 2, 2);
    }
    ctx.restore();
  }

  private renderEnemy(ctx: CanvasRenderingContext2D, e: EnemyEntity): void {
    const frames =
      e.kind === 'mite'
        ? this.sheet.mite
        : e.kind === 'acolyte'
          ? this.sheet.acolyte
          : e.kind === 'brute'
            ? this.sheet.brute
            : e.kind === 'spire'
              ? this.sheet.spire
              : this.sheet.warden;

    const frameIdx =
      e.kind === 'spire'
        ? Math.floor(this.elapsedRunTime * 4) % 2
        : Math.floor((e.walkDist / 7 + this.elapsedRunTime * 2)) % 2;
    const pair = frames[frameIdx];
    const img = e.hitFlash > 0 || (e.state === 'windup' && Math.floor(e.stateTimer * 16) % 2 === 0) ? pair.flash : pair.normal;

    // Shadow
    ctx.fillStyle = 'rgba(10, 7, 12, 0.55)';
    ctx.fillRect(Math.round(e.x - e.radius + 1), Math.round(e.y + e.radius - 1), e.radius * 2 - 2, 3);

    ctx.save();
    ctx.translate(Math.round(e.x), Math.round(e.y + e.radius));

    if (e.state === 'dying') {
      const t = clamp(e.dyingTimer / 0.3, 0, 1);
      ctx.globalAlpha = t;
      ctx.rotate((1 - t) * 1.4 * e.facingX);
      ctx.scale(t, t);
    } else if (e.state === 'spawn') {
      const t = clamp(1 - e.stateTimer / 0.7, 0.2, 1);
      ctx.globalAlpha = t;
      ctx.scale(t, t);
    } else {
      ctx.scale(e.facingX, 1);
    }

    ctx.drawImage(img, -Math.round(pair.w / 2), -pair.h + 2);
    ctx.restore();

    // Compact enemy HP bar when damaged (non-boss)
    if (e.hp < e.maxHp && e.state !== 'dying' && e.kind !== 'warden') {
      const bw = 14;
      const bx = Math.round(e.x - bw / 2);
      const by = Math.round(e.y - e.radius - 6);
      ctx.fillStyle = '#120c14';
      ctx.fillRect(bx - 1, by - 1, bw + 2, 4);
      ctx.fillStyle = '#e63946';
      ctx.fillRect(bx, by, Math.round((e.hp / e.maxHp) * bw), 2);
    }
  }

  private renderSlashArc(ctx: CanvasRenderingContext2D): void {
    const s = this.slashArc;
    const weapon = getWeaponDef(this.weaponId);
    const progress = 1 - s.life / s.maxLife;
    const alpha = clamp(1 - progress * 0.7, 0, 1);
    const startAngle = s.angle - s.halfArc;
    const endAngle = s.angle + s.halfArc;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = s.comboStep === 2 ? weapon.arcColors[1] : weapon.arcColors[0];
    ctx.lineWidth = this.weaponId === 'forge_hammer' ? 8 : this.weaponId === 'cinder_daggers' ? 4 : 6;
    ctx.beginPath();
    ctx.arc(Math.round(s.x), Math.round(s.y), s.reach - 4, startAngle, endAngle);
    ctx.stroke();

    ctx.strokeStyle = '#fff8eb';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(Math.round(s.x), Math.round(s.y), s.reach - 2, startAngle + 0.1, endAngle - 0.1);
    ctx.stroke();
    ctx.restore();
  }

  private emitHud(force: boolean): void {
    if (!force && !this.hudDirty && this.mode === 'title') return;
    const aliveEnemies = this.enemies.filter((e) => e.state !== 'dying');
    const boss = aliveEnemies.find((e) => e.kind === 'warden') ?? null;

    this.onHudChange({
      mode: this.mode,
      armourId: this.armourId,
      weaponId: this.weaponId,
      difficultyId: this.difficultyId,
      hp: this.stats.hp,
      maxHp: this.stats.maxHp,
      ember: Math.round(this.stats.ember),
      maxEmber: this.stats.maxEmber,
      score: Math.round(this.score),
      bestScore: Math.round(this.bestScore),
      bestWave: this.bestWave,
      wave: this.wave,
      waveModifier: this.waveModifier,
      waveModifierLabel: this.waveModifierLabel,
      combo: this.combo,
      comboTimer: this.comboTimer,
      feverActive: this.isFeverActive(),
      enemiesRemaining: aliveEnemies.length + this.pendingSpawns.length,
      dashReadyRatio:
        this.dashCooldown <= 0
          ? 1
          : clamp(1 - this.dashCooldown / (0.56 * this.stats.dashCooldownMult), 0, 1),
      flareCost: FLARE_COST,
      litBraziers: this.braziers.filter((b) => b.litTimer > 0).length,
      totalBraziers: this.braziers.length,
      relics: [...this.relics],
      relicChoices: [...this.relicChoices],
      clearTimeSec: Math.round(this.elapsedRunTime),
      damageTaken: this.damageTaken,
      parriesCount: this.parriesCount,
      enemiesDefeated: this.enemiesDefeated,
      runShards: this.runShards,
      totalShards: this.meta.shards,
      revivesLeft: this.stats.revivesLeft,
      bossHpRatio: boss ? clamp(boss.hp / boss.maxHp, 0, 1) : null,
      bossName: boss ? 'Furnace Warden' : null,
      muted: retroAudio.isMuted(),
      isEndless: this.isEndless,
      meta: {
        ...this.meta,
        upgrades: { ...this.meta.upgrades },
        claimedMilestones: [...this.meta.claimedMilestones],
      },
      newlyUnlockedMilestones: [...this.newlyUnlockedMilestones],
    });
  }
}
