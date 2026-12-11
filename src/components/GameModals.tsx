import React from 'react';
import { formatHudInt } from '../game/rules';
import { HudSnapshot, MILESTONE_CATALOG, RelicId } from '../game/types';

interface GameModalsProps {
  hud: HudSnapshot;
  onResume: () => void;
  onRestart: () => void;
  onReturnTitle: () => void;
  onOpenWorkshop: () => void;
  onSelectRelic: (id: RelicId) => void;
  onContinueEndless: () => void;
}

const RelicIcon: React.FC<{ id: RelicId; accent: string }> = ({ id, accent }) => {
  return (
    <svg viewBox="0 0 24 24" className="w-8 h-8 shrink-0" aria-hidden="true">
      <rect x="2" y="2" width="20" height="20" fill="#18121f" stroke={accent} strokeWidth="1.5" />
      {id === 'twin_edge' && (
        <path d="M6 18 L17 7 L18 6 L15 9 L12 12 Z" stroke={accent} strokeWidth="2.4" fill="#fff3b0" />
      )}
      {id === 'ash_step' && (
        <path d="M7 7 v8 h10 v3 H7 Z" fill={accent} stroke="#120c14" strokeWidth="1" />
      )}
      {id === 'solar_wick' && (
        <circle cx="12" cy="12" r="5" fill={accent} stroke="#fff3b0" strokeWidth="1.5" />
      )}
      {id === 'heartstone' && (
        <path d="M12 18 L6.5 12.5 C5 11 5 8.5 6.8 7.5 C8.3 6.7 10.3 7.3 12 9 C13.7 7.3 15.7 6.7 17.2 7.5 C19 8.5 19 11 17.5 12.5 Z" fill={accent} />
      )}
      {id === 'parry_spark' && (
        <polygon points="12,5 18,12 12,19 6,12" fill={accent} stroke="#fff3b0" strokeWidth="1.2" />
      )}
      {id === 'cinder_stride' && (
        <path d="M12 5 L16 12 L13 12 L15 19 L8 11 L11 11 Z" fill={accent} />
      )}
      {id === 'chain_lightning' && (
        <path d="M13 4 L7 13 H12 L10 20 L17 11 H12 Z" fill={accent} stroke="#fff3b0" strokeWidth="0.8" />
      )}
      {id === 'vampiric_ember' && (
        <polygon points="12,5 17,11 12,19 7,11" fill={accent} stroke="#fecaca" strokeWidth="1" />
      )}
      {id === 'frost_ward' && (
        <path d="M12 5 V19 M5 12 H19 M7 7 L17 17 M17 7 L7 17" stroke={accent} strokeWidth="1.8" />
      )}
      {id === 'twin_flare' && (
        <>
          <circle cx="9" cy="10" r="3" fill={accent} />
          <circle cx="15" cy="14" r="3" fill="#fff3b0" />
        </>
      )}
    </svg>
  );
};

const UnlockedMilestonesBanner: React.FC<{ ids: string[] }> = ({ ids }) => {
  if (ids.length === 0) return null;
  const defs = ids
    .map((id) => MILESTONE_CATALOG.find((m) => m.id === id))
    .filter((m): m is NonNullable<typeof m> => Boolean(m));
  if (defs.length === 0) return null;

  return (
    <div className="mb-5 p-3 bg-[#1c241d] border border-[#4ade80] text-left">
      <div className="font-pixel text-xs uppercase tracking-wider text-[#4ade80] mb-1">
        Forge Deeds Completed
      </div>
      <div className="space-y-1">
        {defs.map((d) => (
          <div key={d.id} className="flex items-center justify-between text-xs text-[#fff6e5]">
            <span>{d.name}</span>
            <span className="font-mono-num text-[#38bdf8]">+{d.rewardShards} Shards</span>
          </div>
        ))}
      </div>
    </div>
  );
};

export const GameModals: React.FC<GameModalsProps> = ({
  hud,
  onResume,
  onRestart,
  onReturnTitle,
  onOpenWorkshop,
  onSelectRelic,
  onContinueEndless,
}) => {
  if (hud.mode === 'paused') {
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#0a070d]/70">
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pause-title"
          className="pixel-panel w-full max-w-sm p-6 text-center"
        >
          <h2 id="pause-title" className="font-pixel text-3xl font-bold text-[#fff6e5] mb-1">
            Paused
          </h2>
          <p className="text-xs text-[#b8a99a] mb-5">Forge chamber suspended</p>

          <div className="grid grid-cols-3 gap-2 mb-6 py-3 border-y border-[#3d2f42]">
            <div>
              <div className="text-[11px] uppercase text-[#9e8e82]">Wave</div>
              <div className="font-mono-num text-lg font-bold text-[#ffd166]">{hud.wave}</div>
            </div>
            <div>
              <div className="text-[11px] uppercase text-[#9e8e82]">Score</div>
              <div className="font-mono-num text-lg font-bold text-[#fff6e5]">
                {formatHudInt(hud.score)}
              </div>
            </div>
            <div>
              <div className="text-[11px] uppercase text-[#9e8e82]">Defeated</div>
              <div className="font-mono-num text-lg font-bold text-[#fff6e5]">
                {hud.enemiesDefeated}
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={onResume}
              className="pixel-btn font-pixel text-lg font-bold py-2.5 px-4 cursor-pointer"
            >
              Resume
            </button>
            <button
              type="button"
              onClick={onRestart}
              className="pixel-btn-secondary font-pixel text-base font-medium py-2.5 px-4 cursor-pointer"
            >
              Restart Run
            </button>
            <button
              type="button"
              onClick={onReturnTitle}
              className="pixel-btn-secondary font-pixel text-base font-medium py-2.5 px-4 cursor-pointer"
            >
              Title Screen
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (hud.mode === 'relic') {
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#0a070d]/75">
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="relic-title"
          className="pixel-panel w-full max-w-2xl p-6"
        >
          <div className="text-center mb-5">
            <p className="font-pixel text-sm tracking-widest uppercase text-[#f4a241]">
              Wave {hud.wave} Cleared
            </p>
            <h2 id="relic-title" className="font-pixel text-3xl font-bold text-[#fff6e5]">
              Choose a Forge Relic
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {hud.relicChoices.map((relic, idx) => (
              <button
                key={relic.id}
                type="button"
                onClick={() => onSelectRelic(relic.id)}
                className="pixel-btn-secondary p-4 text-left flex flex-col justify-between gap-3 cursor-pointer h-full"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <RelicIcon id={relic.id} accent={relic.accent} />
                    <span className="font-mono-num text-xs text-[#9e8e82]">[{idx + 1}]</span>
                  </div>
                  <div className="font-pixel text-lg font-bold text-[#fff6e5] leading-snug">
                    {relic.name}
                  </div>
                  <div className="text-xs text-[#f4a241] mb-2">{relic.subtitle}</div>
                  <p className="text-xs text-[#dcd0be] leading-relaxed">{relic.description}</p>
                </div>
                <span className="font-pixel text-xs text-[#ffd166]">Equip Relic →</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (hud.mode === 'victory') {
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#0a070d]/75">
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="victory-title"
          className="pixel-panel w-full max-w-md p-6 text-center"
        >
          <p className="font-pixel text-sm uppercase tracking-widest text-[#ffd166] mb-1">
            Furnace Warden Defeated
          </p>
          <h2 id="victory-title" className="font-pixel text-4xl font-bold text-[#fff6e5] mb-5">
            Forge Cleared
          </h2>

          <div className="grid grid-cols-4 gap-2 mb-5 py-3 border-y border-[#3d2f42]">
            <div>
              <div className="text-[10px] uppercase text-[#9e8e82]">Time</div>
              <div className="font-mono-num text-base font-bold text-[#fff6e5]">
                {hud.clearTimeSec}s
              </div>
            </div>
            <div>
              <div className="text-[10px] uppercase text-[#9e8e82]">Score</div>
              <div className="font-mono-num text-base font-bold text-[#ffd166]">
                {formatHudInt(hud.score)}
              </div>
            </div>
            <div>
              <div className="text-[10px] uppercase text-[#9e8e82]">Parries</div>
              <div className="font-mono-num text-base font-bold text-[#4ade80]">
                {hud.parriesCount}
              </div>
            </div>
            <div>
              <div className="text-[10px] uppercase text-[#9e8e82]">Shards</div>
              <div className="font-mono-num text-base font-bold text-[#38bdf8]">
                +{hud.runShards}
              </div>
            </div>
          </div>

          <UnlockedMilestonesBanner ids={hud.newlyUnlockedMilestones} />

          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={onContinueEndless}
              className="pixel-btn font-pixel text-lg font-bold py-2.5 px-4 cursor-pointer"
            >
              Continue Endless Waves
            </button>
            <button
              type="button"
              onClick={onOpenWorkshop}
              className="pixel-btn-secondary font-pixel text-base font-medium py-2.5 px-4 cursor-pointer"
            >
              Workshop ({formatHudInt(hud.totalShards)} Shards)
            </button>
            <button
              type="button"
              data-start="true"
              onClick={onRestart}
              className="pixel-btn-secondary font-pixel text-base font-medium py-2.5 px-4 cursor-pointer"
            >
              Play Again
            </button>
            <button
              type="button"
              onClick={onReturnTitle}
              className="pixel-btn-secondary font-pixel text-base font-medium py-2.5 px-4 cursor-pointer"
            >
              Title Screen
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (hud.mode === 'gameover') {
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#0a070d]/78">
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="gameover-title"
          className="pixel-panel w-full max-w-md p-6 text-center"
        >
          <p className="font-pixel text-sm uppercase tracking-widest text-[#ff5c8a] mb-1">
            Lantern Extinguished
          </p>
          <h2 id="gameover-title" className="font-pixel text-4xl font-bold text-[#fff6e5] mb-5">
            Game Over
          </h2>

          <div className="grid grid-cols-4 gap-2 mb-5 py-3 border-y border-[#3d2f42]">
            <div>
              <div className="text-[10px] uppercase text-[#9e8e82]">Wave</div>
              <div className="font-mono-num text-base font-bold text-[#f4a241]">{hud.wave}</div>
            </div>
            <div>
              <div className="text-[10px] uppercase text-[#9e8e82]">Score</div>
              <div className="font-mono-num text-base font-bold text-[#fff6e5]">
                {formatHudInt(hud.score)}
              </div>
            </div>
            <div>
              <div className="text-[10px] uppercase text-[#9e8e82]">Best</div>
              <div className="font-mono-num text-base font-bold text-[#ffd166]">
                {formatHudInt(hud.bestScore)}
              </div>
            </div>
            <div>
              <div className="text-[10px] uppercase text-[#9e8e82]">Shards</div>
              <div className="font-mono-num text-base font-bold text-[#38bdf8]">
                +{hud.runShards}
              </div>
            </div>
          </div>

          <UnlockedMilestonesBanner ids={hud.newlyUnlockedMilestones} />

          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              data-start="true"
              onClick={onRestart}
              className="pixel-btn font-pixel text-lg font-bold py-2.5 px-4 cursor-pointer"
            >
              Try Again
            </button>
            <button
              type="button"
              onClick={onOpenWorkshop}
              className="pixel-btn-secondary font-pixel text-base font-medium py-2.5 px-4 cursor-pointer"
            >
              Workshop &amp; Upgrades ({formatHudInt(hud.totalShards)} Shards)
            </button>
            <button
              type="button"
              onClick={onReturnTitle}
              className="pixel-btn-secondary font-pixel text-base font-medium py-2.5 px-4 cursor-pointer"
            >
              Title Screen
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
};
