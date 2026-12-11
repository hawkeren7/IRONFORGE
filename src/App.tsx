/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { ArmoryModal } from './components/ArmoryModal';
import { GameHud } from './components/GameHud';
import { GameModals } from './components/GameModals';
import { TitleOverlay } from './components/TitleOverlay';
import { IronwickEngine } from './game/engine';
import { createDefaultMetaProgress } from './game/rules';
import {
  ArmourSkinId,
  DifficultyId,
  FLARE_COST,
  HudSnapshot,
  RelicId,
  UpgradeId,
  WeaponId,
} from './game/types';

const INITIAL_HUD: HudSnapshot = {
  mode: 'title',
  armourId: 'cobalt',
  weaponId: 'sun_blade',
  difficultyId: 'standard',
  hp: 10,
  maxHp: 10,
  ember: 50,
  maxEmber: 100,
  score: 0,
  bestScore: 0,
  bestWave: 1,
  wave: 1,
  waveModifier: 'none',
  waveModifierLabel: '',
  combo: 0,
  comboTimer: 0,
  feverActive: false,
  enemiesRemaining: 0,
  dashReadyRatio: 1,
  flareCost: FLARE_COST,
  litBraziers: 4,
  totalBraziers: 4,
  relics: [],
  relicChoices: [],
  clearTimeSec: 0,
  damageTaken: 0,
  parriesCount: 0,
  enemiesDefeated: 0,
  runShards: 0,
  totalShards: 0,
  revivesLeft: 0,
  bossHpRatio: null,
  bossName: null,
  muted: false,
  isEndless: false,
  meta: createDefaultMetaProgress(),
  newlyUnlockedMilestones: [],
};

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<IronwickEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [armoryOpen, setArmoryOpen] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new IronwickEngine(canvas, (snapshot) => {
      setHud(snapshot);
    });
    engineRef.current = engine;

    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      engine.startNewRun();
    }

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  const handleStart = useCallback(() => {
    setArmoryOpen(false);
    engineRef.current?.startNewRun();
  }, []);

  const handleToggleMute = useCallback(() => {
    engineRef.current?.toggleMute();
  }, []);

  const handlePause = useCallback(() => {
    engineRef.current?.pauseGame();
  }, []);

  const handleResume = useCallback(() => {
    engineRef.current?.resumeGame();
  }, []);

  const handleReturnTitle = useCallback(() => {
    setArmoryOpen(false);
    engineRef.current?.returnToTitle();
  }, []);

  const handleOpenWorkshopFromEnd = useCallback(() => {
    engineRef.current?.returnToTitle();
    setArmoryOpen(true);
  }, []);

  const handleSelectRelic = useCallback((id: RelicId) => {
    engineRef.current?.selectRelic(id);
  }, []);

  const handleContinueEndless = useCallback(() => {
    engineRef.current?.continueEndless();
  }, []);

  const handleSelectArmour = useCallback((id: ArmourSkinId) => {
    engineRef.current?.setArmour(id);
  }, []);

  const handleSelectWeapon = useCallback((id: WeaponId) => {
    engineRef.current?.setWeapon(id);
  }, []);

  const handleSelectDifficulty = useCallback((id: DifficultyId) => {
    engineRef.current?.setDifficulty(id);
  }, []);

  const handleBuyUpgrade = useCallback((id: UpgradeId) => {
    engineRef.current?.buyUpgrade(id);
  }, []);

  const handleTouchMove = useCallback((dx: number, dy: number) => {
    engineRef.current?.setTouchMove(dx, dy);
  }, []);

  const handleTouchSlash = useCallback(() => {
    engineRef.current?.triggerTouchSlash();
  }, []);

  const handleTouchDash = useCallback(() => {
    engineRef.current?.triggerTouchDash();
  }, []);

  const handleTouchFlare = useCallback(() => {
    engineRef.current?.triggerTouchFlare();
  }, []);

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#0e0a12]">
      {/* Isolated Pixel Canvas2D Viewport */}
      <canvas
        ref={canvasRef}
        data-testid="game-canvas"
        aria-label="Ironwick game arena"
        className="pixel-canvas block w-full h-full cursor-crosshair"
      />

      {hud.mode === 'title' && !armoryOpen && (
        <TitleOverlay
          armourId={hud.armourId}
          weaponId={hud.weaponId}
          difficultyId={hud.difficultyId}
          totalShards={hud.totalShards}
          bestScore={hud.bestScore}
          bestWave={hud.bestWave}
          muted={hud.muted}
          onStart={handleStart}
          onOpenArmory={() => setArmoryOpen(true)}
          onToggleMute={handleToggleMute}
        />
      )}

      {hud.mode === 'title' && armoryOpen && (
        <ArmoryModal
          armourId={hud.armourId}
          weaponId={hud.weaponId}
          difficultyId={hud.difficultyId}
          bestWave={hud.bestWave}
          meta={hud.meta}
          onSelectArmour={handleSelectArmour}
          onSelectWeapon={handleSelectWeapon}
          onSelectDifficulty={handleSelectDifficulty}
          onBuyUpgrade={handleBuyUpgrade}
          onClose={() => setArmoryOpen(false)}
          onStartRun={handleStart}
        />
      )}

      {hud.mode !== 'title' && (
        <GameHud
          hud={hud}
          onToggleMute={handleToggleMute}
          onPause={handlePause}
          onRestart={handleStart}
          onTouchMove={handleTouchMove}
          onTouchSlash={handleTouchSlash}
          onTouchDash={handleTouchDash}
          onTouchFlare={handleTouchFlare}
        />
      )}

      <GameModals
        hud={hud}
        onResume={handleResume}
        onRestart={handleStart}
        onReturnTitle={handleReturnTitle}
        onOpenWorkshop={handleOpenWorkshopFromEnd}
        onSelectRelic={handleSelectRelic}
        onContinueEndless={handleContinueEndless}
      />
    </main>
  );
}
