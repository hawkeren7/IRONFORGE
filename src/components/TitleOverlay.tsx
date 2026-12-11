import React from 'react';
import { formatHudInt, getArmourDef, getDifficultyDef, getWeaponDef } from '../game/rules';
import { ArmourSkinId, DifficultyId, WeaponId } from '../game/types';

interface TitleOverlayProps {
  armourId: ArmourSkinId;
  weaponId: WeaponId;
  difficultyId: DifficultyId;
  totalShards: number;
  bestScore: number;
  bestWave: number;
  muted: boolean;
  onStart: () => void;
  onOpenArmory: () => void;
  onToggleMute: () => void;
}

export const TitleOverlay: React.FC<TitleOverlayProps> = ({
  armourId,
  weaponId,
  difficultyId,
  totalShards,
  bestScore,
  bestWave,
  muted,
  onStart,
  onOpenArmory,
  onToggleMute,
}) => {
  const armour = getArmourDef(armourId);
  const weapon = getWeaponDef(weaponId);
  const diff = getDifficultyDef(difficultyId);

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-6 md:p-12">
      {/* Subtle directional vignette scrim on left/bottom for high text legibility without blurring live canvas */}
      <div
        aria-hidden="true"
        className="fixed inset-0 -z-10"
        style={{
          background:
            'radial-gradient(circle at 65% 50%, rgba(14,10,18,0.12) 0%, rgba(14,10,18,0.68) 68%, rgba(10,7,14,0.88) 100%)',
        }}
      />

      {/* Top row empty / clean negative space */}
      <div className="h-4" />

      {/* Left-third hero title lockup */}
      <div className="max-w-md pointer-events-auto my-auto mx-auto md:mx-0 md:ml-4 text-center md:text-left">
        {/* Custom Inline Pixel Crest + Display Lockup SVG */}
        <div className="inline-flex items-center justify-center md:justify-start gap-4 mb-3">
          <svg
            viewBox="0 0 40 40"
            className="w-14 h-14 shrink-0"
            aria-hidden="true"
          >
            <rect x="4" y="4" width="32" height="32" fill="#1a1320" stroke="#59475c" strokeWidth="2" />
            <path d="M9 31 L14 26 L28 12 L31 9 L28 12 L25 9 L11 23 Z" fill="#ced4da" stroke="#120c14" strokeWidth="1.5" />
            <rect x="8" y="27" width="5" height="5" fill="#9c6644" />
            <rect x="16" y="10" width="8" height="3" fill="#6e7785" />
            <rect x="14" y="13" width="12" height="14" fill="#120c14" />
            <rect x="16" y="15" width="8" height="10" fill="#ffb703" />
            <rect x="18" y="17" width="4" height="6" fill="#fff3b0" />
            <rect x="15" y="27" width="10" height="3" fill="#6e7785" />
          </svg>

          <div>
            <h1 className="font-pixel text-5xl md:text-6xl font-bold tracking-wider text-[#fff6e5] hud-text-stroke leading-none">
              IRONWICK
            </h1>
            <p className="font-pixel text-lg md:text-xl tracking-widest text-[#f4a241] hud-text-stroke mt-1">
              Lantern &amp; Blade
            </p>
          </div>
        </div>

        <p className="text-sm md:text-base text-[#dcd0be] max-w-sm mx-auto md:mx-0 mb-6 leading-relaxed">
          Deflect clockwork bolts, trigger Ember Parries, gather Cinder Shards, and forge permanent upgrades across endless waves.
        </p>

        {/* Primary CTA + Workshop + Sound (3 menu actions total) */}
        <div className="flex flex-wrap items-center justify-center md:justify-start gap-2.5">
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onStart();
            }}
            className="pixel-btn font-pixel text-xl font-bold px-7 py-3 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffd166]"
          >
            Enter the Forge
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenArmory();
            }}
            className="pixel-btn-secondary font-pixel text-base font-medium px-4 py-3 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffd166]"
          >
            Workshop
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            className="pixel-btn-secondary font-pixel text-base font-medium px-4 py-3 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffd166]"
            aria-label={muted ? 'Unmute sound' : 'Mute sound'}
          >
            {muted ? 'Sound: Off' : 'Sound: On'}
          </button>
        </div>

        {/* Active Loadout + Shards + Best Record quiet unboxed metadata */}
        <div className="mt-4 flex flex-wrap items-center justify-center md:justify-start gap-2 text-xs text-[#cbbba0]">
          <span>{armour.name}</span>
          <span aria-hidden="true">·</span>
          <span>{weapon.name}</span>
          <span aria-hidden="true">·</span>
          <span className="text-[#f4a241]">{diff.name}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-num text-[#38bdf8]">
            {formatHudInt(totalShards)} Shards
          </span>
          {bestScore > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num">
                Best {formatHudInt(bestScore)} (W{bestWave})
              </span>
            </>
          )}
        </div>
      </div>

      {/* Bottom safe-margin single flat control hint */}
      <div className="text-center text-xs md:text-sm text-[#b9aa9c] tracking-wide font-medium hud-text-stroke">
        <span>WASD / Arrows Move</span>
        <span aria-hidden="true" className="mx-2 text-[#6b586e]">·</span>
        <span>Click / J Slash</span>
        <span aria-hidden="true" className="mx-2 text-[#6b586e]">·</span>
        <span>Space Dash</span>
        <span aria-hidden="true" className="mx-2 text-[#6b586e]">·</span>
        <span>Right-Click / K Flare</span>
        <span aria-hidden="true" className="mx-2 text-[#6b586e]">·</span>
        <span>Esc Pause</span>
      </div>
    </div>
  );
};
