import { useEffect, useState } from 'react';
import { STAGES } from '../game/levels';
import { EDUCATION_LEVELS, getEducationLevelConfig } from '../game/questions';
import { EducationLevelId } from '../game/types';
import { CloudPlayerProgress, CloudVoyageRecord } from '../services/cloudSync';
import { ArrowRightIcon, BrassCornerFlourish, TitleCrest } from './Icons';

interface TitleScreenProps {
  selectedStage: number;
  selectedLevel: EducationLevelId;
  highestUnlockedStage: number;
  bestScore: number;
  userDisplayName: string | null;
  authReady: boolean;
  authBusy: boolean;
  authError: string | null;
  cloudProgress: CloudPlayerProgress | null;
  voyageRecords: CloudVoyageRecord[];
  onSelectStage: (stageId: number) => void;
  onSelectLevel: (levelId: EducationLevelId) => void;
  onStart: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
  onDeleteRecord: (recordId: string) => void;
}

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function TitleScreen({
  selectedStage,
  selectedLevel,
  highestUnlockedStage,
  bestScore,
  userDisplayName,
  authBusy,
  authError,
  cloudProgress,
  voyageRecords,
  onSelectStage,
  onSelectLevel,
  onStart,
  onSignIn,
  onSignOut,
  onDeleteRecord,
}: TitleScreenProps) {
  const [historyOpen, setHistoryOpen] = useState(false);
  const activeLevelCfg = getEducationLevelConfig(selectedLevel);

  useEffect(() => {
    document.body.dataset.modal = historyOpen ? 'open' : 'closed';
    return () => {
      document.body.dataset.modal = 'closed';
    };
  }, [historyOpen]);

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-5 md:p-8 lg:p-10">
      {/* Measured atmospheric navy scrim protecting typography while revealing the sunlit archipelago on the right */}
      <div
        className="fixed inset-y-0 left-0 w-full md:w-[58%] pointer-events-none"
        style={{
          background:
            'linear-gradient(90deg, rgba(5, 22, 34, 0.95) 0%, rgba(6, 26, 40, 0.82) 60%, rgba(6, 26, 40, 0) 100%)',
        }}
      />

      {/* Top-Right Compact Firebase Account Control */}
      <div className="relative z-10 flex justify-end items-start">
        <div className="pointer-events-auto flex flex-col items-end gap-1.5">
          {userDisplayName ? (
            <div className="nautical-panel flex items-center gap-3 px-4 py-2 rounded-xl text-xs text-[#e8f4fa]">
              <div className="flex flex-col text-right">
                <span className="font-bold text-[#faf3e3] max-w-[165px] truncate">
                  {userDisplayName}
                </span>
                <span className="text-[11px] text-[#8de8c0]">
                  Đã đồng bộ{cloudProgress ? ` · ${cloudProgress.totalVictories} lượt thắng` : ''}
                </span>
              </div>
              <button
                type="button"
                data-testid="open-history-btn"
                onClick={(e) => {
                  e.currentTarget.blur();
                  setHistoryOpen(true);
                }}
                className="px-3 py-1.5 rounded-lg bg-[#144462] hover:bg-[#1c597e] border border-[#d6b36a]/50 text-[#fae3a4] font-semibold whitespace-nowrap cursor-pointer transition-colors"
              >
                Lịch sử ({voyageRecords.length})
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onSignOut();
                }}
                className="px-2.5 py-1.5 rounded-lg bg-transparent hover:bg-[#153a50] border border-[#325f7a] text-[#bdd8e7] font-semibold whitespace-nowrap cursor-pointer transition-colors"
              >
                Đăng xuất
              </button>
            </div>
          ) : (
            <button
              type="button"
              data-testid="google-signin-btn"
              disabled={authBusy}
              onClick={(e) => {
                e.currentTarget.blur();
                onSignIn();
              }}
              className="nautical-panel flex items-center gap-2.5 px-4 py-2.5 rounded-xl text-xs font-semibold text-[#faf3e3] hover:border-[#f5cf78] transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#f3cc73"
                  d="M21.35 11.1h-9.18v2.92h5.27c-.23 1.48-1.69 4.35-5.27 4.35-3.17 0-5.76-2.63-5.76-5.87s2.59-5.87 5.76-5.87c1.81 0 3.02.77 3.71 1.43l2.53-2.44C16.78 4.1 14.68 3.1 12.17 3.1 7.1 3.1 3 7.2 3 12.25s4.1 9.15 9.17 9.15c5.29 0 8.8-3.72 8.8-8.95 0-.6-.06-1.06-.15-1.35z"
                />
              </svg>
              <span>{authBusy ? 'Đang đăng nhập...' : 'Đăng nhập Google để lưu tiến độ'}</span>
            </button>
          )}
          {authError && (
            <div
              className="px-3.5 py-1.5 rounded-lg border border-[#e86b4a]/65 text-[11px] text-[#ffd6c9] max-w-xs text-right shadow-md"
              style={{ backgroundColor: 'rgba(65, 20, 15, 0.94)' }}
            >
              {authError}
            </div>
          )}
        </div>
      </div>

      {/* Main Left Navigator's Folio */}
      <main className="relative z-10 my-auto max-w-[510px] pointer-events-auto">
        <div className="flex items-center gap-4 mb-3.5">
          <TitleCrest />
          <div>
            <div className="text-xs font-semibold tracking-wider text-[#f3cc73] mb-1">
              Môn Toán · Trắc nghiệm &amp; Tự luận
            </div>
            <h1
              className="font-display text-3xl sm:text-4xl lg:text-[46px] font-extrabold tracking-tight leading-[1.05] title-gold-text"
              style={{ textWrap: 'balance' }}
            >
              Vượt Sóng Ra Đảo
            </h1>
          </div>
        </div>

        <div className="brass-divider mb-4" />

        <p className="text-sm leading-relaxed text-[#d3e6f0] mb-5 max-w-md">
          Nhảy qua 5 hòn đảo Toán học để đến bờ. Giải đúng câu Trắc nghiệm hoặc Tự luận mỗi đảo để đi tiếp — sai lùi 2 đảo, sai quá 5 lần về lại Đảo Chính.
        </p>

        {/* Grade Level Selector: Lớp 1 -> Đại học (13 Mathematics levels) */}
        <section className="mb-5">
          <div className="flex items-center justify-between text-xs font-semibold text-[#b8d4e3] mb-2">
            <span>Chọn lớp học (Lớp 1 → Đại học)</span>
            <span
              data-testid="selected-level-readout"
              className="font-bold text-[#f6d27a]"
            >
              {activeLevelCfg.label} · {activeLevelCfg.group}
            </span>
          </div>

          <div
            className="grid grid-cols-5 gap-1.5"
            role="radiogroup"
            aria-label="Chọn cấp độ câu hỏi Toán từ Lớp 1 đến Đại học"
            data-testid="level-selector"
          >
            {EDUCATION_LEVELS.map((level) => {
              const active = selectedLevel === level.id;
              const isUniversity = level.id === 'dai-hoc';
              return (
                <button
                  key={level.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  data-level-id={level.id}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onSelectLevel(level.id);
                  }}
                  className={`px-2 py-2.5 rounded-lg border text-xs font-bold transition-all duration-150 whitespace-nowrap text-center cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f3cc73] ${
                    isUniversity ? 'col-span-3' : ''
                  } ${active ? 'btn-level-active' : 'btn-level-idle'}`}
                >
                  {level.label}
                </button>
              );
            })}
          </div>
        </section>

        {/* Compact 3-stage segmented selector for the chosen grade (3 màn, mỗi màn 5 đảo) */}
        <section className="mb-6">
          <div className="flex items-center justify-between text-xs font-semibold text-[#b8d4e3] mb-2">
            <span>Màn chơi của {activeLevelCfg.label} (3 màn · 5 đảo/màn)</span>
            {bestScore > 0 && (
              <span className="font-mono-num text-[#f6d27a]">
                Kỷ lục · {bestScore.toLocaleString('vi-VN')}
              </span>
            )}
          </div>

          <div
            className="grid grid-cols-3 gap-2"
            role="radiogroup"
            aria-label={`Chọn màn chơi của ${activeLevelCfg.label}`}
            data-testid="stage-selector"
          >
            {STAGES.map((stage) => {
              const active = selectedStage === stage.id;
              const conquered = stage.id < highestUnlockedStage;
              return (
                <button
                  key={stage.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  data-stage-id={stage.id}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onSelectStage(stage.id);
                  }}
                  className={`px-3 py-2.5 rounded-xl border transition-all duration-150 text-center cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f3cc73] ${
                    active ? 'btn-level-active' : 'btn-level-idle'
                  }`}
                >
                  <div className="text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap">
                    <span>{stage.name}</span>
                    {conquered && (
                      <span className="text-[#7cf2b6]" aria-label="Đã hoàn thành">
                        ✓
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-[#9fc3d7] mt-0.5 whitespace-nowrap">
                    {stage.islandCount} đảo · {stage.difficultyLabel}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        <button
          type="button"
          data-start="true"
          onClick={(e) => {
            e.currentTarget.blur();
            onStart();
          }}
          className="btn-coral inline-flex items-center gap-2.5 px-8 py-3.5 rounded-xl text-[#fffaf0] font-bold text-base tracking-wide whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f6d07a]"
        >
          <span>Bắt đầu nhảy đảo</span>
          <ArrowRightIcon className="w-4 h-4" />
        </button>
      </main>

      <div className="relative z-10 text-xs text-[#d1e5f0]/90 hud-stroke tracking-wide">
        Nhấp vào đảo / Space / →: Nhảy sang đảo kế · 1–4 / A–D hoặc gõ đáp án: Trả lời Toán · P / Esc: Tạm dừng · R: Chơi lại
      </div>

      {/* Voyage History Modal (Firebase Firestore records) */}
      {historyOpen && (
        <div
          className="fixed inset-0 z-40 pointer-events-auto flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(3, 14, 24, 0.78)' }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="voyage-history-title"
        >
          <div className="nautical-modal relative w-full max-w-lg rounded-2xl p-6">
            <BrassCornerFlourish className="absolute top-2.5 left-2.5" />
            <BrassCornerFlourish className="absolute top-2.5 right-2.5 rotate-90" />
            <BrassCornerFlourish className="absolute bottom-2.5 right-2.5 rotate-180" />
            <BrassCornerFlourish className="absolute bottom-2.5 left-2.5 -rotate-90" />

            <div className="flex items-center justify-between gap-3 mb-4">
              <div>
                <h2
                  id="voyage-history-title"
                  className="font-display text-2xl font-bold text-[#f8d77f]"
                >
                  Nhật ký vượt đảo
                </h2>
                <p className="text-xs text-[#9ec0d4] mt-0.5">
                  Lưu trên đám mây Firebase · 10 lượt hoàn thành gần nhất
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHistoryOpen(false)}
                className="px-3.5 py-1.5 rounded-lg border border-[#3d6f8c] bg-[#11374f] hover:bg-[#194c6b] text-xs font-semibold text-[#ebf6fc] cursor-pointer transition-colors"
              >
                Đóng
              </button>
            </div>

            {voyageRecords.length === 0 ? (
              <div className="rounded-xl border border-[#244c64] bg-[#071d2c] p-5 text-center text-sm text-[#a8c8da]">
                Chưa có lượt hoàn thành nào được lưu. Chinh phục 5 hòn đảo của một màn để ghi lại thành tích đầu tiên!
              </div>
            ) : (
              <div className="flex flex-col gap-2 max-h-[340px] overflow-y-auto pr-1">
                {voyageRecords.map((rec) => {
                  const stageName = STAGES[rec.stageId]?.name ?? `Màn ${rec.stageId + 1}`;
                  const levelTitle = getEducationLevelConfig(rec.levelId).label;
                  return (
                    <div
                      key={rec.id}
                      className="rounded-xl border border-[#2c5a75] bg-[#071d2c] px-4 py-3 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-[#faf3e3] truncate">
                          Toán {levelTitle} ·{' '}
                          <span className="text-[#f3cc73]">{stageName}</span>
                        </div>
                        <div className="text-xs text-[#9ec0d4] font-mono-num mt-0.5">
                          Điểm {rec.score.toLocaleString('vi-VN')} · Thời gian{' '}
                          {formatDuration(rec.elapsedSeconds)} · Đúng/Sai {rec.correctAnswers}/
                          {rec.totalWrongAnswers}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteRecord(rec.id)}
                        className="shrink-0 px-2.5 py-1 rounded-md border border-[#5e3634] bg-[#30191a] hover:bg-[#4a2325] text-[11px] font-semibold text-[#f5b4a4] cursor-pointer"
                      >
                        Xóa
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
