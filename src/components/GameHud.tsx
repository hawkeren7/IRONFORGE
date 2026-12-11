import React from 'react';
import { formatHudInt, getDifficultyDef, getWeaponDef } from '../game/rules';
import { HudSnapshot, NOVA_THRESHOLD, RELIC_CATALOG } from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  onToggleMute: () => void;
  onPause: () => void;
  onRestart: () => void;
  onTouchMove: (dx: number, dy: number) => void;
  onTouchSlash: () => void;
  onTouchDash: () => void;
  onTouchFlare: () => void;
}

const HeartSocket: React.FC<{ state: 'full' | 'cracked' | 'empty' }> = ({ state }) => {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4 sm:w-6 sm:h-6 shrink-0" aria-hidden="true">
      <path
        d="M12 21.2 L4.2 13.7 C2.1 11.6 2.1 8.1 4.2 6 C6.1 4.1 9.1 4.3 11 6.3 L12 7.4 L13 6.3 C14.9 4.3 17.9 4.1 19.8 6 C21.9 8.1 21.9 11.6 19.8 13.7 Z"
        fill="#120c14"
        stroke="#120c14"
        strokeWidth="2.4"
      />
      {state === 'empty' && (
        <path
          d="M12 19.3 L5.6 13.1 C4.2 11.7 4.2 9.2 5.6 7.8 C6.8 6.6 8.7 6.7 10 8 L12 10 L14 8 C15.3 6.7 17.2 6.6 18.4 7.8 C19.8 9.2 19.8 11.7 18.4 13.1 Z"
          fill="#261d2e"
          stroke="#4c3b4d"
          strokeWidth="1"
        />
      )}
      {state === 'cracked' && (
        <>
          <path
            d="M12 19.3 L5.6 13.1 C4.2 11.7 4.2 9.2 5.6 7.8 C6.8 6.6 8.7 6.7 10 8 L12 10 L14 8 C15.3 6.7 17.2 6.6 18.4 7.8 C19.8 9.2 19.8 11.7 18.4 13.1 Z"
            fill="#2b1e29"
          />
          <path
            d="M12 19.3 L5.6 13.1 C4.2 11.7 4.2 9.2 5.6 7.8 C6.8 6.6 8.7 6.7 10 8 L12 10 Z"
            fill="#e63946"
          />
          <path d="M6.4 8.8 L8.2 7.9" stroke="#ffb3c1" strokeWidth="1.4" strokeLinecap="round" />
          <path d="M12 10 L11 14 L13 16.5 L12 19.3" stroke="#120c14" strokeWidth="1.4" fill="none" />
        </>
      )}
      {state === 'full' && (
        <>
          <path
            d="M12 19.3 L5.6 13.1 C4.2 11.7 4.2 9.2 5.6 7.8 C6.8 6.6 8.7 6.7 10 8 L12 10 L14 8 C15.3 6.7 17.2 6.6 18.4 7.8 C19.8 9.2 19.8 11.7 18.4 13.1 Z"
            fill="#e63946"
          />
          <path d="M6.5 8.8 L8.5 7.9" stroke="#ffccd5" strokeWidth="1.6" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
};

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  onToggleMute,
  onPause,
  onRestart,
  onTouchMove,
  onTouchSlash,
  onTouchDash,
  onTouchFlare,
}) => {
  const socketCount = Math.ceil(hud.maxHp / 2);
  const sockets: Array<'full' | 'cracked' | 'empty'> = [];
  for (let i = 0; i < socketCount; i++) {
    const rem = hud.hp - i * 2;
    if (rem >= 2) sockets.push('full');
    else if (rem === 1) sockets.push('cracked');
    else sockets.push('empty');
  }

  const emberPct = Math.min(100, Math.round((hud.ember / hud.maxEmber) * 100));
  const isNovaReady = hud.ember >= NOVA_THRESHOLD;
  const isFlareReady = hud.ember >= hud.flareCost;
  const diff = getDifficultyDef(hud.difficultyId);

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-3 md:p-5">
      {/* Top Perimeter Clusters */}
      <div className="flex items-start justify-between gap-2 sm:gap-4">
        {/* Top-Left: Vitality Sockets, Ember Bar, Wave & Combo */}
        <div className="flex flex-col gap-1.5 sm:gap-2 min-w-0">
          <div className="flex items-center gap-0.5 sm:gap-1" aria-label={`Health ${hud.hp} of ${hud.maxHp}`}>
            {sockets.map((st, idx) => (
              <HeartSocket key={idx} state={st} />
            ))}
            <span className="ml-1 font-mono-num text-[11px] sm:text-xs font-bold text-[#dcd0be] hud-text-stroke">
              {hud.hp}/{hud.maxHp}
            </span>
            {hud.revivesLeft > 0 && (
              <span className="ml-1.5 font-pixel text-[11px] text-[#ffd166] hud-text-stroke">
                +{hud.revivesLeft} Wick
              </span>
            )}
          </div>

          {/* Ember Gauge */}
          <div className="w-32 sm:w-48 md:w-52">
            <div className="flex items-center justify-between text-[10px] sm:text-[11px] font-bold tracking-wider text-[#f4a241] hud-text-stroke mb-0.5">
              <span>{isNovaReady ? 'NOVA READY' : 'EMBER'}</span>
              <span className="font-mono-num">
                {hud.ember}/{hud.maxEmber}
              </span>
            </div>
            <div className="h-2 sm:h-2.5 bg-[#120c14] border border-[#4c3b4d] p-0.5">
              <div
                className="h-full transition-all duration-100"
                style={{
                  width: `${emberPct}%`,
                  backgroundColor: isNovaReady ? '#ffd166' : isFlareReady ? '#f77f00' : '#7a3e26',
                }}
              />
            </div>
          </div>

          {/* Wave, Modifier, Enemies & Fever Combo readout */}
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-xs sm:text-sm font-pixel text-[#f6eedb] hud-text-stroke whitespace-nowrap">
            <span>
              WAVE {hud.wave}
              {hud.isEndless ? ' (ENDLESS)' : ''}
            </span>
            {hud.waveModifierLabel && (
              <>
                <span aria-hidden="true" className="text-[#7c697e]">·</span>
                <span className="text-[11px] sm:text-xs text-[#f4a241]">
                  {hud.waveModifierLabel}
                </span>
              </>
            )}
            <span aria-hidden="true" className="text-[#7c697e]">·</span>
            <span className="font-mono-num text-[11px] sm:text-xs text-[#cbbba0]">
              {hud.enemiesRemaining} FOES
            </span>
            {hud.combo >= 2 && (
              <>
                <span aria-hidden="true" className="text-[#7c697e]">·</span>
                <span
                  className={`font-pixel text-xs sm:text-sm font-bold ${
                    hud.feverActive ? 'text-[#ffd166]' : 'text-[#f4a241]'
                  }`}
                >
                  {hud.combo}x {hud.feverActive ? 'FEVER!' : 'COMBO'}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Top-Center: Boss Bar (only when Warden is alive) */}
        {hud.bossHpRatio !== null && hud.bossName && (
          <div className="hidden sm:flex flex-col items-center w-64 md:w-80 pt-1">
            <span className="font-pixel text-xs tracking-widest uppercase text-[#ff8c42] hud-text-stroke mb-1">
              {hud.bossName}
            </span>
            <div className="w-full h-3 bg-[#120c14] border-2 border-[#59475c] p-0.5">
              <div
                className="h-full bg-[#e63946] transition-all duration-100"
                style={{ width: `${Math.round(hud.bossHpRatio * 100)}%` }}
              />
            </div>
          </div>
        )}

        {/* Top-Right: Score + Shards + Square Utility Buttons */}
        <div className="flex items-start gap-2.5 sm:gap-3">
          <div className="text-right">
            <div className="text-[10px] font-bold tracking-widest uppercase text-[#b8a99a] hud-text-stroke leading-none">
              <span className="hidden sm:inline">
                {diff.id !== 'standard' ? `${diff.name} · ` : ''}
              </span>
              Score
            </div>
            <div
              data-testid="hud-score"
              className="font-mono-num text-xl sm:text-2xl md:text-3xl font-bold text-[#fff6e5] hud-text-stroke leading-tight"
            >
              {formatHudInt(hud.score)}
            </div>
            <div className="font-mono-num text-[11px] text-[#38bdf8] hud-text-stroke">
              +{formatHudInt(hud.runShards)} Shards
            </div>
          </div>

          <div className="flex items-center gap-1 sm:gap-1.5 pointer-events-auto pt-0.5">
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="pixel-btn-secondary w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center cursor-pointer"
              aria-label={hud.muted ? 'Unmute audio (M)' : 'Mute audio (M)'}
              title={hud.muted ? 'Unmute (M)' : 'Mute (M)'}
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
                {hud.muted ? (
                  <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3l3.5 3.5-1.4 1.4L15.1 13.4l-3.5 3.5-1.4-1.4L13.7 12l-3.5-3.5 1.4-1.4 3.5 3.5 3.5-3.5 1.4 1.4L16.5 12z" />
                ) : (
                  <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z" />
                )}
              </svg>
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              className="pixel-btn-secondary w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center cursor-pointer"
              aria-label="Pause game (P)"
              title="Pause (P)"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
                <path d="M6 5h4v14H6V5zm8 0h4v14h-4V5z" />
              </svg>
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onRestart();
              }}
              className="pixel-btn-secondary w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center cursor-pointer"
              aria-label="Restart run (R)"
              title="Restart (R)"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
                <path d="M17.65 6.35A7.958 7.958 0 0012 4c-4.42 0-7.99 3.58-7.99 8s3.57 8 7.99 8c3.73 0 6.84-2.55 7.73-6h-2.08A5.99 5.99 0 0112 18c-3.31 0-6-2.69-6-6s2.69-6 6-6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z" />
              </svg>
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Perimeter: Ability Status & Mobile Touch Controls */}
      <div className="flex items-end justify-between gap-4">
        {/* Desktop Ability Strip & Relics */}
        <div className="hidden md:flex items-center gap-3.5 text-xs text-[#dcd0be] hud-text-stroke">
          <div className="flex items-center gap-1.5">
            <span className="font-mono-num font-bold text-[#ffd166]">[J / L-CLICK]</span>
            <span>{getWeaponDef(hud.weaponId).name}</span>
          </div>
          <span aria-hidden="true" className="text-[#6b586e]">·</span>
          <div className="flex items-center gap-2">
            <span className="font-mono-num font-bold text-[#ffd166]">[SPACE]</span>
            <span>Dash / Parry</span>
            <div className="w-12 h-1.5 bg-[#120c14] border border-[#4c3b4d]">
              <div
                className="h-full bg-[#38bdf8]"
                style={{ width: `${Math.round(hud.dashReadyRatio * 100)}%` }}
              />
            </div>
          </div>
          <span aria-hidden="true" className="text-[#6b586e]">·</span>
          <div className="flex items-center gap-1.5">
            <span className="font-mono-num font-bold text-[#ffd166]">[K / R-CLICK]</span>
            <span>{isNovaReady ? 'Solar Nova' : `Flare (${hud.flareCost})`}</span>
          </div>
          {hud.litBraziers > 0 && (
            <>
              <span aria-hidden="true" className="text-[#6b586e]">·</span>
              <span className="text-[#f4a241]">
                Braziers {hud.litBraziers}/{hud.totalBraziers}
              </span>
            </>
          )}
          {hud.relics.length > 0 && (
            <>
              <span aria-hidden="true" className="text-[#6b586e]">·</span>
              <span className="text-[#cbbba0]">
                Relics: {hud.relics.map((id) => RELIC_CATALOG.find((r) => r.id === id)?.name.split(' ')[0]).join(', ')}
              </span>
            </>
          )}
        </div>

        {/* Mobile Touch Controls (only visible on < md viewports) */}
        <div className="flex md:hidden items-end justify-between w-full pointer-events-auto pb-1">
          <div className="grid grid-cols-3 gap-1 w-32 h-32">
            <div />
            <button
              type="button"
              onTouchStart={() => onTouchMove(0, -1)}
              onTouchEnd={() => onTouchMove(0, 0)}
              onMouseDown={() => onTouchMove(0, -1)}
              onMouseUp={() => onTouchMove(0, 0)}
              className="pixel-btn-secondary flex items-center justify-center text-sm font-bold"
              aria-label="Move Up"
            >
              ▲
            </button>
            <div />
            <button
              type="button"
              onTouchStart={() => onTouchMove(-1, 0)}
              onTouchEnd={() => onTouchMove(0, 0)}
              onMouseDown={() => onTouchMove(-1, 0)}
              onMouseUp={() => onTouchMove(0, 0)}
              className="pixel-btn-secondary flex items-center justify-center text-sm font-bold"
              aria-label="Move Left"
            >
              ◀
            </button>
            <div />
            <button
              type="button"
              onTouchStart={() => onTouchMove(1, 0)}
              onTouchEnd={() => onTouchMove(0, 0)}
              onMouseDown={() => onTouchMove(1, 0)}
              onMouseUp={() => onTouchMove(0, 0)}
              className="pixel-btn-secondary flex items-center justify-center text-sm font-bold"
              aria-label="Move Right"
            >
              ▶
            </button>
            <div />
            <button
              type="button"
              onTouchStart={() => onTouchMove(0, 1)}
              onTouchEnd={() => onTouchMove(0, 0)}
              onMouseDown={() => onTouchMove(0, 1)}
              onMouseUp={() => onTouchMove(0, 0)}
              className="pixel-btn-secondary flex items-center justify-center text-sm font-bold"
              aria-label="Move Down"
            >
              ▼
            </button>
            <div />
          </div>

          <div className="flex flex-col items-end gap-2">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={onTouchDash}
                className="pixel-btn-secondary font-pixel text-xs font-bold px-3.5 py-3 min-w-[54px] min-h-[44px]"
              >
                Dash
              </button>
              <button
                type="button"
                onClick={onTouchFlare}
                className="pixel-btn-secondary font-pixel text-xs font-bold px-3.5 py-3 min-w-[54px] min-h-[44px]"
              >
                Flare
              </button>
            </div>
            <button
              type="button"
              onClick={onTouchSlash}
              className="pixel-btn font-pixel text-sm font-bold px-6 py-3.5 min-w-[116px] min-h-[48px]"
            >
              Slash
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
