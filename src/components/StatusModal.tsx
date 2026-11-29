import { useState } from 'react';
import { STAGES } from '../game/levels';
import { EDUCATION_LEVELS } from '../game/questions';
import { EducationLevelId, EndOfRunSnapshot, GamePhase } from '../game/types';
import { ArrowRightIcon, BrassCornerFlourish } from './Icons';

const VICTORY_BANNER_URL = '/src/assets/images/victory_shore_banner_1795947019713.jpg';

interface StatusModalProps {
  phase: GamePhase;
  stageId: number;
  stageName: string;
  educationLevelId: EducationLevelId;
  educationLevelLabel: string;
  snapshot: EndOfRunSnapshot | null;
  isSignedIn: boolean;
  cloudSaveStatus: 'idle' | 'saving' | 'saved' | 'error';
  onSelectLevel: (levelId: EducationLevelId) => void;
  onSignIn: () => void;
  onResume: () => void;
  onRestart: () => void;
  onNextStage: (nextStageId: number) => void;
  onReturnTitle: () => void;
}

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function StatusModal({
  phase,
  stageId,
  stageName,
  educationLevelId,
  educationLevelLabel,
  snapshot,
  isSignedIn,
  cloudSaveStatus,
  onSelectLevel,
  onSignIn,
  onResume,
  onRestart,
  onNextStage,
  onReturnTitle,
}: StatusModalProps) {
  const [bannerError, setBannerError] = useState(false);

  if (phase !== 'paused' && phase !== 'gameover') return null;

  const isPaused = phase === 'paused';
  const isVictory = phase === 'gameover' && snapshot?.outcome === 'victory';
  const hasNextStage = isVictory && snapshot !== null && snapshot.stageId < STAGES.length - 1;
  const displayLevel = snapshot && !isPaused ? snapshot.levelLabel : educationLevelLabel;

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(3, 15, 25, 0.76)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="status-modal-title"
    >
      <div className="nautical-modal relative w-full max-w-md rounded-2xl overflow-hidden">
        {/* Golden-hour coastal harbor banner illustration on Victory */}
        {isVictory && !bannerError && (
          <div className="relative h-40 w-full overflow-hidden border-b border-[#d8b366]/45 bg-[#0b334b]">
            <img
              src={VICTORY_BANNER_URL}
              alt="Làng chài ven bờ và ngọn hải đăng rực rỡ lúc hoàng hôn"
              referrerPolicy="no-referrer"
              onError={() => setBannerError(true)}
              className="w-full h-full object-cover"
            />
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background:
                  'linear-gradient(180deg, rgba(6, 22, 34, 0.12) 0%, rgba(11, 42, 62, 0.92) 100%)',
              }}
            />
          </div>
        )}

        <div className="relative p-6 sm:p-7">
          {!isVictory && (
            <>
              <BrassCornerFlourish className="absolute top-2.5 left-2.5" />
              <BrassCornerFlourish className="absolute top-2.5 right-2.5 rotate-90" />
            </>
          )}
          <BrassCornerFlourish className="absolute bottom-2.5 right-2.5 rotate-180" />
          <BrassCornerFlourish className="absolute bottom-2.5 left-2.5 -rotate-90" />

          <div className={`text-center ${isVictory && !bannerError ? '-mt-9 relative z-10' : ''} mb-5`}>
            <div className="text-xs font-semibold tracking-wider text-[#b6d5e6] mb-1.5">
              {stageName}/{STAGES.length} ·{' '}
              <span className="text-[#f6d27a] font-bold">Toán {displayLevel}</span>
            </div>
            <h2
              id="status-modal-title"
              className={`font-display text-3xl font-extrabold tracking-tight ${
                isVictory ? 'title-gold-text' : 'text-[#faf3e3]'
              }`}
            >
              {isPaused ? 'Tạm dừng hành trình' : 'Đến Bờ Thành Công!'}
            </h2>
            {isVictory && (
              <p className="text-sm text-[#cde2ee] mt-1.5">
                Bạn đã chinh phục toàn bộ các hòn đảo Toán học và cập bến an toàn.
              </p>
            )}
          </div>

          {/* Mid-run Mathematics grade level switch during Pause */}
          {isPaused && (
            <div className="mb-5">
              <label
                htmlFor="pause-level-select"
                className="block text-xs font-semibold tracking-wide text-[#b5d4e5] mb-1.5"
              >
                Đổi cấp độ Toán học (áp dụng cho đảo tiếp theo)
              </label>
              <select
                id="pause-level-select"
                data-testid="pause-level-select"
                value={educationLevelId}
                onChange={(e) => onSelectLevel(e.target.value as EducationLevelId)}
                className="w-full rounded-xl border border-[#3c7394] bg-[#071c2b] px-3.5 py-2.5 text-sm font-semibold text-[#faf3e3] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f3cc73] cursor-pointer"
              >
                {EDUCATION_LEVELS.map((lvl) => (
                  <option key={lvl.id} value={lvl.id}>
                    Toán {lvl.label} — {lvl.group}
                  </option>
                ))}
              </select>
            </div>
          )}

          {snapshot && !isPaused && (
            <>
              <div className="grid grid-cols-3 gap-2.5 mb-4">
                <div className="rounded-xl border border-[#2f5d78] bg-[#071c2b] px-3 py-3 text-center">
                  <div className="text-[11px] font-medium text-[#9ec0d4]">Thời gian</div>
                  <div className="font-mono-num text-lg font-bold text-[#faf3e3] mt-0.5">
                    {formatTime(snapshot.elapsedSeconds)}
                  </div>
                </div>
                <div className="rounded-xl border border-[#d6b36a]/55 bg-[#082133] px-3 py-3 text-center">
                  <div className="text-[11px] font-medium text-[#d6c292]">Điểm số</div>
                  <div className="font-mono-num text-lg font-bold text-[#fae087] mt-0.5">
                    {snapshot.score.toLocaleString('vi-VN')}
                  </div>
                </div>
                <div className="rounded-xl border border-[#2f5d78] bg-[#071c2b] px-3 py-3 text-center">
                  <div className="text-[11px] font-medium text-[#9ec0d4]">Đúng / Sai</div>
                  <div className="font-mono-num text-lg font-bold text-[#7cf2b6] mt-0.5">
                    {snapshot.correctAnswers}/{snapshot.totalWrongAnswers}
                  </div>
                </div>
              </div>

              <div className="mb-5 text-center text-xs">
                {isSignedIn ? (
                  <span
                    className={
                      cloudSaveStatus === 'saved'
                        ? 'text-[#7cf2b6] font-semibold'
                        : cloudSaveStatus === 'error'
                          ? 'text-[#ff9c82]'
                          : 'text-[#a8c8da]'
                    }
                  >
                    {cloudSaveStatus === 'saving'
                      ? 'Đang lưu thành tích lên Firebase...'
                      : cloudSaveStatus === 'saved'
                        ? 'Đã lưu thành tích lên Firebase Cloud'
                        : cloudSaveStatus === 'error'
                          ? 'Không thể đồng bộ lên đám mây lúc này (đã lưu trên máy)'
                          : 'Đã lưu tiến độ trên tài khoản của bạn'}
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={onSignIn}
                    className="text-[#f6d27a] hover:text-[#ffe6a8] underline underline-offset-2 font-semibold cursor-pointer"
                  >
                    Đăng nhập Google để lưu thành tích lên Firebase
                  </button>
                )}
              </div>
            </>
          )}

          <div className="flex flex-col gap-2.5">
            {isPaused && (
              <button
                type="button"
                onClick={onResume}
                className="btn-coral w-full py-3 rounded-xl text-[#fffaf0] font-bold text-sm tracking-wide cursor-pointer whitespace-nowrap"
              >
                Tiếp tục hành trình
              </button>
            )}

            {hasNextStage && snapshot && (
              <button
                type="button"
                data-start="true"
                onClick={() => onNextStage(snapshot.stageId + 1)}
                className="btn-coral w-full py-3 rounded-xl text-[#fffaf0] font-bold text-sm tracking-wide cursor-pointer whitespace-nowrap inline-flex items-center justify-center gap-2"
              >
                <span>Sang {STAGES[snapshot.stageId + 1].name} ({STAGES[snapshot.stageId + 1].islandCount} đảo)</span>
                <ArrowRightIcon className="w-4 h-4" />
              </button>
            )}

            {!isPaused && (
              <button
                type="button"
                data-start={!hasNextStage ? 'true' : undefined}
                onClick={onRestart}
                className={`w-full py-3 rounded-xl font-bold text-sm tracking-wide cursor-pointer whitespace-nowrap transition-colors ${
                  hasNextStage
                    ? 'bg-[#123c56] hover:bg-[#194e6e] border border-[#3d7190] text-[#ebf6fc]'
                    : 'btn-coral text-[#fffaf0]'
                }`}
              >
                Chơi lại màn này
              </button>
            )}

            {isPaused && (
              <button
                type="button"
                onClick={onRestart}
                className="w-full py-2.5 rounded-xl bg-[#123c56] hover:bg-[#194e6e] border border-[#3d7190] text-[#ebf6fc] font-semibold text-sm cursor-pointer whitespace-nowrap transition-colors"
              >
                Chơi lại màn
              </button>
            )}

            <button
              type="button"
              onClick={onReturnTitle}
              className="w-full py-2.5 rounded-xl bg-transparent hover:bg-[#11354c] border border-[#2f5d78] text-[#c3dce9] font-semibold text-sm cursor-pointer whitespace-nowrap transition-colors"
            >
              Màn hình chính
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
