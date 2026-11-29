import { HudState } from '../game/types';
import { ArrowRightIcon, MuteIcon, PauseIcon, RestartIcon, StrikePipIcon } from './Icons';

interface GameHudProps {
  hud: HudState;
  onJumpNext: () => void;
  onToggleMute: () => void;
  onTogglePause: () => void;
  onRestart: () => void;
}

export function GameHud({
  hud,
  onJumpNext,
  onToggleMute,
  onTogglePause,
  onRestart,
}: GameHudProps) {
  const strikes = Array.from({ length: hud.maxWrongBeforeTeleport }, (_, idx) => {
    if (idx < hud.wrongCount) {
      return hud.wrongCount >= hud.maxWrongBeforeTeleport ? ('danger' as const) : ('wrong' as const);
    }
    return 'safe' as const;
  });

  const progressRatio =
    hud.totalNodes > 1 ? Math.min(1, hud.currentIslandIndex / (hud.totalNodes - 1)) : 0;
  const currentLocationLabel =
    hud.currentIslandIndex === 0
      ? 'Đảo Chính'
      : hud.currentIslandIndex >= hud.totalNodes - 1
        ? 'Bờ Đích'
        : `Đảo ${hud.currentIslandIndex}/${hud.steppingIslandCount}`;

  const nodeIndices = Array.from({ length: hud.totalNodes }, (_, i) => i);

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-3 sm:p-5">
      {/* Top perimeter nautical instrument row */}
      <div className="flex items-start justify-between gap-3">
        {/* Top-Left Cluster: Wrong Answer Strikes */}
        <div
          className={`nautical-panel px-4 py-2.5 rounded-xl transition-colors ${
            hud.wrongCount >= hud.maxWrongBeforeTeleport ? '!border-[#f2785c]' : ''
          }`}
        >
          <div className="flex items-center justify-between gap-3 mb-1.5">
            <span className="text-[11px] font-bold tracking-wide text-[#c3deec]">
              Số lần sai
            </span>
            <span
              data-testid="wrong-count-readout"
              className={`font-mono-num text-xs font-bold ${
                hud.wrongCount >= hud.maxWrongBeforeTeleport ? 'text-[#ff9b7d]' : 'text-[#faf3e3]'
              }`}
            >
              {hud.wrongCount}/{hud.maxWrongBeforeTeleport}
            </span>
          </div>
          <div
            className="flex items-center gap-1.5"
            aria-label={`Số lần trả lời sai ${hud.wrongCount} trên ${hud.maxWrongBeforeTeleport}`}
          >
            {strikes.map((state, idx) => (
              <StrikePipIcon key={idx} state={state} />
            ))}
          </div>
          <div className="mt-1.5 text-[11px] text-[#9ec0d4]">
            {hud.wrongCount >= hud.maxWrongBeforeTeleport
              ? 'Sai thêm 1 lần → Về Đảo Chính!'
              : 'Sai lùi 2 đảo · Quá 5 → Về Đảo Chính'}
          </div>
        </div>

        {/* Top-Center Cluster: Archipelago Node Track, Math Level & Score */}
        <div className="nautical-panel hidden sm:flex flex-col items-center px-5 py-2.5 rounded-xl min-w-[330px] md:min-w-[420px]">
          <div className="w-full flex items-baseline justify-between gap-4 mb-2">
            <span className="text-xs font-semibold text-[#c5dfec] whitespace-nowrap">
              <span data-testid="hud-level-label" className="text-[#f6d27a] font-bold">
                Toán {hud.educationLevelLabel}
              </span>{' '}
              · {hud.stageName}/3
            </span>
            <span
              data-testid="island-progress-readout"
              className="font-mono-num text-sm font-bold text-[#fae29c] whitespace-nowrap"
            >
              {currentLocationLabel}
            </span>
          </div>

          {/* Stepping-island visual progress bar with individual island milestones */}
          <div className="w-full flex items-center gap-2.5">
            <span className="text-[11px] font-semibold text-[#b8d4e3] whitespace-nowrap">
              Đảo Chính
            </span>
            <div className="relative flex-1 h-4 flex items-center">
              <div className="w-full h-1.5 rounded-full bg-[#061825] border border-[#2d5870] overflow-hidden">
                <div
                  className="h-full w-full origin-left bg-gradient-to-r from-[#4fd4a0] to-[#fae087] transition-transform duration-200"
                  style={{ transform: `scaleX(${progressRatio.toFixed(3)})` }}
                />
              </div>
              {/* Milestone nodes along the archipelago track */}
              <div className="absolute inset-0 flex items-center justify-between pointer-events-none">
                {nodeIndices.map((idx) => {
                  const isCurrent = idx === hud.currentIslandIndex;
                  const isPassed = idx < hud.currentIslandIndex;
                  const isShore = idx === hud.totalNodes - 1;
                  return (
                    <span
                      key={idx}
                      className={`rounded-full transition-transform duration-200 ${
                        isCurrent
                          ? 'w-3.5 h-3.5 bg-[#fff8e6] border-2 border-[#d85734] scale-110 shadow-sm'
                          : isPassed
                            ? 'w-2 h-2 bg-[#63e2ad] border border-[#0b3324]'
                            : isShore
                              ? 'w-2.5 h-2.5 bg-[#f5cf73] border border-[#4a3210]'
                              : 'w-1.5 h-1.5 bg-[#31607a]'
                      }`}
                    />
                  );
                })}
              </div>
            </div>
            <span className="text-[11px] font-semibold text-[#f5d484] whitespace-nowrap">
              Bờ Đích
            </span>
          </div>

          <div className="mt-1.5 flex items-center gap-3 text-xs text-[#d6e8f2]">
            <span className="font-mono-num font-bold text-[#faf3e3]" data-testid="score-readout">
              Điểm: {hud.score.toLocaleString('vi-VN')}
            </span>
            <span aria-hidden="true" className="text-[#6990a6]">·</span>
            <span className="font-mono-num text-[#8de8c0]">
              Chuỗi đúng: {hud.streak}
            </span>
          </div>
        </div>

        {/* Top-Right Utility Buttons */}
        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            type="button"
            tabIndex={-1}
            aria-label={hud.muted ? 'Bật âm thanh (M)' : 'Tắt âm thanh (M)'}
            title="Âm thanh [M]"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            className="nautical-panel w-10 h-10 rounded-xl flex items-center justify-center transition-colors hover:border-[#f5cf78] cursor-pointer"
          >
            <MuteIcon muted={hud.muted} />
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-label="Tạm dừng (P)"
            title="Tạm dừng [P]"
            onClick={(e) => {
              e.currentTarget.blur();
              onTogglePause();
            }}
            className="nautical-panel w-10 h-10 rounded-xl flex items-center justify-center transition-colors hover:border-[#f5cf78] cursor-pointer"
          >
            <PauseIcon />
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-label="Chơi lại chặng (R)"
            title="Chơi lại [R]"
            onClick={(e) => {
              e.currentTarget.blur();
              onRestart();
            }}
            className="nautical-panel w-10 h-10 rounded-xl flex items-center justify-center transition-colors hover:border-[#f5cf78] cursor-pointer"
          >
            <RestartIcon />
          </button>
        </div>
      </div>

      {/* Bottom area: transient event toast + primary Jump CTA when ready */}
      <div className="flex flex-col items-center gap-3 pb-2">
        {hud.toast && !hud.activeQuiz && (
          <div
            data-testid="hud-toast"
            className={`px-4 py-2 rounded-xl border text-xs sm:text-sm font-semibold shadow-lg ${
              hud.toast.tone === 'danger'
                ? 'bg-[#4f1712]/95 border-[#ff8d72] text-[#ffece6]'
                : hud.toast.tone === 'warning'
                  ? 'bg-[#47290e]/95 border-[#f5b453] text-[#fff4de]'
                  : hud.toast.tone === 'success'
                    ? 'bg-[#0e3e2c]/95 border-[#6ee7b7] text-[#e6fff4]'
                    : 'bg-[#0b2a40]/95 border-[#64a6c4] text-[#e6f5fc]'
            }`}
          >
            {hud.toast.text}
          </div>
        )}

        {hud.canJumpNext && hud.nextIslandLabel && !hud.activeQuiz && hud.phase === 'playing' && (
          <button
            type="button"
            data-testid="jump-next-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onJumpNext();
            }}
            className="btn-coral pointer-events-auto inline-flex items-center gap-2.5 px-6 py-3 rounded-xl text-[#fffaf0] font-bold text-sm sm:text-base tracking-wide whitespace-nowrap cursor-pointer"
          >
            <span>Nhảy sang {hud.nextIslandLabel}</span>
            <ArrowRightIcon className="w-4 h-4" />
            <span className="font-mono-num text-xs opacity-90">[Space]</span>
          </button>
        )}
      </div>
    </div>
  );
}
