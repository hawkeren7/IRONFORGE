import React, { useEffect, useRef, useState } from 'react';
import { formatHudInt, getUpgradeCost } from '../game/rules';
import { getSpriteSheet } from '../game/sprites';
import {
  ARMOUR_CATALOG,
  ArmourSkinId,
  DIFFICULTY_CATALOG,
  DifficultyId,
  MILESTONE_CATALOG,
  MetaProgress,
  UPGRADE_CATALOG,
  UpgradeId,
  WEAPON_CATALOG,
  WeaponId,
} from '../game/types';

type WorkshopTab = 'loadout' | 'upgrades' | 'deeds';

interface ArmoryModalProps {
  armourId: ArmourSkinId;
  weaponId: WeaponId;
  difficultyId: DifficultyId;
  bestWave: number;
  meta: MetaProgress;
  onSelectArmour: (id: ArmourSkinId) => void;
  onSelectWeapon: (id: WeaponId) => void;
  onSelectDifficulty: (id: DifficultyId) => void;
  onBuyUpgrade: (id: UpgradeId) => void;
  onClose: () => void;
  onStartRun: () => void;
}

const ArmourSpritePreview: React.FC<{ skinId: ArmourSkinId; scarfColor: string }> = ({
  skinId,
  scarfColor,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const sheet = getSpriteSheet();
    const sprite = sheet.knightSkins[skinId].idle[0].normal;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = scarfColor;
    ctx.fillRect(6, 22, 8, 5);
    ctx.fillRect(4, 24, 5, 4);

    ctx.drawImage(sprite, 4, 2, 14 * 3, 16 * 3);
  }, [skinId, scarfColor]);

  return (
    <canvas
      ref={canvasRef}
      width={50}
      height={52}
      className="pixel-canvas w-12 h-12 shrink-0 bg-[#130e18] border border-[#3d2f42]"
      aria-hidden="true"
    />
  );
};

const WeaponPixelIcon: React.FC<{ id: WeaponId }> = ({ id }) => {
  return (
    <svg
      viewBox="0 0 24 24"
      className="w-12 h-12 shrink-0 bg-[#130e18] border border-[#3d2f42] p-1"
      aria-hidden="true"
    >
      {id === 'sun_blade' && (
        <>
          <path d="M5 19 L9 15 L18 6 L19 5 L15 6 L6 15 Z" fill="#ced4da" stroke="#120c14" strokeWidth="1" />
          <path d="M9 15 L17 7" stroke="#ffd166" strokeWidth="1.5" />
          <path d="M6 14 L10 18" stroke="#9c6644" strokeWidth="2.2" />
        </>
      )}
      {id === 'cinder_daggers' && (
        <>
          <path d="M4 17 L11 10 L13 8 L9 9 L3 15 Z" fill="#38bdf8" stroke="#120c14" strokeWidth="1" />
          <path d="M11 19 L18 12 L20 10 L16 11 L10 17 Z" fill="#e0f2fe" stroke="#120c14" strokeWidth="1" />
        </>
      )}
      {id === 'forge_hammer' && (
        <>
          <line x1="6" y1="19" x2="15" y2="10" stroke="#9c6644" strokeWidth="2.5" />
          <rect x="11" y="4" width="9" height="7" transform="rotate(45 15.5 7.5)" fill="#6e7785" stroke="#120c14" strokeWidth="1.2" />
          <rect x="14" y="6" width="3" height="3" fill="#ff6b35" />
        </>
      )}
      {id === 'crescent_halberd' && (
        <>
          <line x1="5" y1="20" x2="18" y2="7" stroke="#9c6644" strokeWidth="2.2" />
          <path d="M13 6 C17 4 20 7 18 11 L15 9 Z" fill="#c084fc" stroke="#120c14" strokeWidth="1" />
          <path d="M16 5 L20 4 L19 8 Z" fill="#f5f3ff" />
        </>
      )}
    </svg>
  );
};

export const ArmoryModal: React.FC<ArmoryModalProps> = ({
  armourId,
  weaponId,
  difficultyId,
  bestWave,
  meta,
  onSelectArmour,
  onSelectWeapon,
  onSelectDifficulty,
  onBuyUpgrade,
  onClose,
  onStartRun,
}) => {
  const [tab, setTab] = useState<WorkshopTab>('loadout');

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#0a070d]/85 overflow-y-auto">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="armory-title"
        className="pixel-panel w-full max-w-4xl p-5 md:p-6 my-auto"
      >
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 mb-4 border-b border-[#3d2f42]">
          <div>
            <h2 id="armory-title" className="font-pixel text-2xl md:text-3xl font-bold text-[#fff6e5]">
              Forge Workshop
            </h2>
            <p className="text-xs md:text-sm text-[#b8a99a]">
              Equip gear, temper permanent upgrades, and track forge deeds
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="px-3 py-1.5 bg-[#150f1b] border border-[#3d2f42] text-right">
              <div className="text-[10px] uppercase tracking-wider text-[#9e8e82] leading-none">
                Cinder Shards
              </div>
              <div
                data-testid="workshop-shards"
                className="font-mono-num text-base font-bold text-[#38bdf8]"
              >
                {formatHudInt(meta.shards)}
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="pixel-btn-secondary font-pixel text-sm px-3.5 py-2 cursor-pointer whitespace-nowrap shrink-0"
              aria-label="Close Workshop"
            >
              Close
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2 mb-5" role="tablist" aria-label="Workshop sections">
          {(
            [
              { id: 'loadout', label: 'Loadout & Tier' },
              { id: 'upgrades', label: 'Forge Upgrades' },
              { id: 'deeds', label: 'Deeds & Records' },
            ] as const
          ).map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(item.id)}
                className={`font-pixel text-sm md:text-base px-4 py-2 border-2 cursor-pointer whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-[#2f2338] border-[#f4a241] text-[#ffd166]'
                    : 'bg-[#1a1320] border-[#43344a] text-[#cbbba0] hover:border-[#7c697e]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {tab === 'loadout' && (
          <div className="space-y-5">
            {/* Difficulty Selector */}
            <div>
              <h3 className="font-pixel text-sm uppercase tracking-wider text-[#f4a241] mb-2">
                Crypt Difficulty
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {DIFFICULTY_CATALOG.map((diff) => {
                  const selected = diff.id === difficultyId;
                  return (
                    <button
                      key={diff.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => onSelectDifficulty(diff.id)}
                      className={`p-2.5 text-left border-2 cursor-pointer transition-colors ${
                        selected
                          ? 'bg-[#2f2338] border-[#f4a241]'
                          : 'bg-[#1c1523] border-[#43344a] hover:border-[#7c697e]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-pixel text-base font-bold text-[#fff6e5]">
                          {diff.name}
                        </span>
                        {selected && (
                          <span className="font-pixel text-xs text-[#ffd166]">Active</span>
                        )}
                      </div>
                      <div className="text-xs text-[#cfc2b0] mt-0.5">{diff.subtitle}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Armour Skins Column */}
              <div>
                <h3 className="font-pixel text-lg font-bold text-[#f4a241] mb-3">
                  Armour Skins
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5">
                  {ARMOUR_CATALOG.map((armour) => {
                    const selected = armour.id === armourId;
                    return (
                      <button
                        key={armour.id}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => onSelectArmour(armour.id)}
                        className={`p-3 text-left flex items-start gap-3 cursor-pointer border-2 transition-colors ${
                          selected
                            ? 'bg-[#2f2338] border-[#f4a241]'
                            : 'bg-[#1c1523] border-[#43344a] hover:border-[#7c697e]'
                        }`}
                      >
                        <ArmourSpritePreview
                          skinId={armour.id}
                          scarfColor={armour.scarfColors[0]}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-pixel text-base font-bold text-[#fff6e5]">
                              {armour.name}
                            </span>
                            {selected && (
                              <span className="font-pixel text-xs text-[#ffd166]">
                                Equipped
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-[#f4a241] mb-1">
                            {armour.title}
                          </div>
                          <p className="text-xs text-[#cfc2b0] leading-snug">
                            {armour.description}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Weapons Column */}
              <div>
                <h3 className="font-pixel text-lg font-bold text-[#f4a241] mb-3">
                  Weapons
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5">
                  {WEAPON_CATALOG.map((weapon) => {
                    const selected = weapon.id === weaponId;
                    return (
                      <button
                        key={weapon.id}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => onSelectWeapon(weapon.id)}
                        className={`p-3 text-left flex items-start gap-3 cursor-pointer border-2 transition-colors ${
                          selected
                            ? 'bg-[#2f2338] border-[#f4a241]'
                            : 'bg-[#1c1523] border-[#43344a] hover:border-[#7c697e]'
                        }`}
                      >
                        <WeaponPixelIcon id={weapon.id} />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-pixel text-base font-bold text-[#fff6e5]">
                              {weapon.name}
                            </span>
                            {selected && (
                              <span className="font-pixel text-xs text-[#ffd166]">
                                Equipped
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-[#f4a241] mb-1">
                            {weapon.style} · {weapon.damage} DMG · {weapon.reach}px Reach
                          </div>
                          <p className="text-xs text-[#cfc2b0] leading-snug">
                            {weapon.description}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {tab === 'upgrades' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {UPGRADE_CATALOG.map((upg) => {
              const level = meta.upgrades[upg.id] || 0;
              const cost = getUpgradeCost(upg.id, level);
              const isMax = cost === null;
              const canAfford = cost !== null && meta.shards >= cost;

              return (
                <div
                  key={upg.id}
                  className="p-3.5 bg-[#1c1523] border-2 border-[#43344a] flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="font-pixel text-base font-bold text-[#fff6e5]">
                        {upg.name}
                      </span>
                      <span className="font-mono-num text-xs font-bold text-[#f4a241]">
                        Rank {level}/{upg.maxLevel}
                      </span>
                    </div>
                    <p className="text-xs text-[#cfc2b0] leading-snug mb-2">
                      {upg.description}
                    </p>
                    <div className="flex gap-1">
                      {Array.from({ length: upg.maxLevel }).map((_, i) => (
                        <div
                          key={i}
                          className={`h-1.5 flex-1 border border-[#43344a] ${
                            i < level ? 'bg-[#f4a241]' : 'bg-[#120c14]'
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="font-mono-num text-xs text-[#38bdf8]">
                      {isMax ? 'Mastered' : `Cost: ${cost} Shards`}
                    </span>
                    <button
                      type="button"
                      disabled={isMax || !canAfford}
                      onClick={() => onBuyUpgrade(upg.id)}
                      className={`font-pixel text-sm px-3.5 py-1.5 border-2 whitespace-nowrap ${
                        isMax
                          ? 'bg-[#140f1a] border-[#33273d] text-[#7c697e] cursor-default'
                          : canAfford
                            ? 'pixel-btn cursor-pointer'
                            : 'bg-[#1a1320] border-[#3d2f42] text-[#7c697e] cursor-not-allowed'
                      }`}
                    >
                      {isMax ? 'Maxed' : 'Forge Rank'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'deeds' && (
          <div className="space-y-5">
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5 p-3 bg-[#150f1b] border border-[#3d2f42] text-center">
              <div>
                <div className="text-[10px] uppercase text-[#9e8e82]">Runs</div>
                <div className="font-mono-num text-base font-bold text-[#fff6e5]">
                  {meta.totalRuns}
                </div>
              </div>
              <div>
                <div className="text-[10px] uppercase text-[#9e8e82]">Slain</div>
                <div className="font-mono-num text-base font-bold text-[#fff6e5]">
                  {formatHudInt(meta.totalKills)}
                </div>
              </div>
              <div>
                <div className="text-[10px] uppercase text-[#9e8e82]">Parries</div>
                <div className="font-mono-num text-base font-bold text-[#4ade80]">
                  {formatHudInt(meta.totalParries)}
                </div>
              </div>
              <div>
                <div className="text-[10px] uppercase text-[#9e8e82]">Braziers</div>
                <div className="font-mono-num text-base font-bold text-[#f4a241]">
                  {formatHudInt(meta.totalBraziers)}
                </div>
              </div>
              <div>
                <div className="text-[10px] uppercase text-[#9e8e82]">Max Combo</div>
                <div className="font-mono-num text-base font-bold text-[#ffd166]">
                  {meta.bestCombo}x
                </div>
              </div>
              <div>
                <div className="text-[10px] uppercase text-[#9e8e82]">Wardens</div>
                <div className="font-mono-num text-base font-bold text-[#ff6b35]">
                  {meta.wardensSlain}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {MILESTONE_CATALOG.map((m) => {
                const claimed = meta.claimedMilestones.includes(m.id);
                const rawVal = m.metric === 'bestWave' ? bestWave : meta[m.metric];
                const curVal = Math.min(m.target, rawVal);
                const pct = Math.min(100, Math.round((curVal / m.target) * 100));

                return (
                  <div
                    key={m.id}
                    className={`p-3.5 border-2 ${
                      claimed
                        ? 'bg-[#251f2d] border-[#4ade80]'
                        : 'bg-[#1c1523] border-[#43344a]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="font-pixel text-base font-bold text-[#fff6e5]">
                        {m.name}
                      </span>
                      <span
                        className={`font-mono-num text-xs font-bold ${
                          claimed ? 'text-[#4ade80]' : 'text-[#38bdf8]'
                        }`}
                      >
                        {claimed ? 'Claimed' : `+${m.rewardShards} Shards`}
                      </span>
                    </div>
                    <p className="text-xs text-[#cfc2b0] mb-2">{m.description}</p>
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-2 bg-[#120c14] border border-[#3d2f42]">
                        <div
                          className="h-full transition-all"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: claimed ? '#4ade80' : '#f4a241',
                          }}
                        />
                      </div>
                      <span className="font-mono-num text-[11px] text-[#cbbba0]">
                        {curVal}/{m.target}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div className="mt-6 pt-4 border-t border-[#3d2f42] flex flex-wrap items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="pixel-btn-secondary font-pixel text-base px-5 py-2.5 cursor-pointer whitespace-nowrap"
          >
            Back to Title
          </button>
          <button
            type="button"
            onClick={onStartRun}
            className="pixel-btn font-pixel text-lg font-bold px-6 py-2.5 cursor-pointer whitespace-nowrap"
          >
            Enter the Forge
          </button>
        </div>
      </div>
    </div>
  );
};
