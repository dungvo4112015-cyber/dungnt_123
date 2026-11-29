import { FormEvent, useEffect, useRef, useState } from 'react';
import { getEducationLevelConfig } from '../game/questions';
import { ActiveQuizState } from '../game/types';
import { ArrowRightIcon, BrassCornerFlourish } from './Icons';

interface QuizModalProps {
  quiz: ActiveQuizState;
  wrongCount: number;
  maxWrongBeforeTeleport: number;
  onAnswer: (choiceIndex: number) => void;
  onAnswerWritten: (rawAnswer: string) => void;
}

const CHOICE_LETTERS = ['A', 'B', 'C', 'D'] as const;

export function QuizModal({
  quiz,
  wrongCount,
  maxWrongBeforeTeleport,
  onAnswer,
  onAnswerWritten,
}: QuizModalProps) {
  const { question, islandIndex, selectedChoice, submittedText, result, feedbackText } = quiz;
  const isLocked = result !== 'pending';
  const isWritten = question.format === 'written';
  const atFinalStrike = wrongCount >= maxWrongBeforeTeleport && result === 'pending';
  const levelLabel = getEducationLevelConfig(question.levelId).label;

  const [draftAnswer, setDraftAnswer] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setDraftAnswer('');
    if (isWritten && !isLocked) {
      const id = window.setTimeout(() => {
        inputRef.current?.focus();
      }, 30);
      return () => window.clearTimeout(id);
    }
  }, [question.id, isWritten, isLocked]);

  const handleWrittenSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (isLocked || !draftAnswer.trim()) return;
    onAnswerWritten(draftAnswer);
  };

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(3, 15, 25, 0.74)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="island-quiz-title"
      data-testid="quiz-modal"
      data-quiz-format={question.format}
    >
      <div className="nautical-modal relative w-full max-w-lg rounded-2xl p-6 sm:p-7">
        <BrassCornerFlourish className="absolute top-2.5 left-2.5" />
        <BrassCornerFlourish className="absolute top-2.5 right-2.5 rotate-90" />
        <BrassCornerFlourish className="absolute bottom-2.5 right-2.5 rotate-180" />
        <BrassCornerFlourish className="absolute bottom-2.5 left-2.5 -rotate-90" />

        {/* Top Metadata Line (clean unboxed text with typographic separators) */}
        <div className="flex items-center justify-between gap-3 text-xs font-semibold text-[#a8cce0] mb-3">
          <span data-testid="quiz-meta-line">
            Đảo {islandIndex} <span aria-hidden="true">·</span>{' '}
            <span className="text-[#f6d27a] font-bold">{levelLabel}</span>{' '}
            <span aria-hidden="true">·</span>{' '}
            <span className={isWritten ? 'text-[#8de8c0] font-bold' : 'text-[#cbe3ef]'}>
              {isWritten ? 'Tự luận' : 'Trắc nghiệm'}
            </span>{' '}
            <span aria-hidden="true">·</span> {question.category}
          </span>
          <span
            className={`font-mono-num font-bold shrink-0 ${
              atFinalStrike ? 'text-[#ff9b7a]' : 'text-[#f6d27a]'
            }`}
          >
            Sai: {Math.min(wrongCount, maxWrongBeforeTeleport)}/{maxWrongBeforeTeleport}
          </span>
        </div>

        <div className="brass-divider mb-4" />

        {/* Question Prompt */}
        <h2
          id="island-quiz-title"
          className="font-display text-xl sm:text-[23px] font-bold text-[#fff8ea] leading-snug mb-5"
          style={{ textWrap: 'balance' }}
        >
          {question.prompt}
        </h2>

        {/* Warning line when player already has 5 strikes */}
        {atFinalStrike && (
          <div className="mb-4 px-3.5 py-2.5 rounded-xl border border-[#e86b4a]/65 bg-[#3d1612]/95 text-xs font-semibold text-[#ffd6c9]">
            Cảnh báo: Bạn đã sai 5 lần. Sai thêm 1 lần nữa sẽ bị dịch chuyển về lại Hòn Đảo Chính!
          </div>
        )}

        {/* Written (Tự luận) Free-Response Form */}
        {isWritten ? (
          <form onSubmit={handleWrittenSubmit} className="flex flex-col gap-3">
            {question.hint && !isLocked && (
              <div className="text-xs text-[#a5cbe0]">
                Gợi ý: <span className="text-[#d9eef8]">{question.hint}</span>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                ref={inputRef}
                type="text"
                inputMode="text"
                autoComplete="off"
                disabled={isLocked}
                data-testid="written-answer-input"
                value={isLocked ? (submittedText ?? draftAnswer) : draftAnswer}
                onChange={(e) => setDraftAnswer(e.target.value)}
                placeholder="Nhập đáp án Toán của bạn..."
                className={`flex-1 rounded-xl border px-4 py-3 text-base font-mono-num font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f3cc73] transition-colors ${
                  isLocked
                    ? result === 'correct'
                      ? 'bg-[#125d40] border-[#6ee7b7] text-[#ecfdf5]'
                      : 'bg-[#6e2119] border-[#f4846a] text-[#fff1ed]'
                    : 'bg-[#071c2b] border-[#3d7494] text-[#fff9ec] placeholder:text-[#7ca2b8]'
                }`}
              />
              <button
                type="submit"
                disabled={isLocked || !draftAnswer.trim()}
                data-testid="submit-written-btn"
                className="btn-coral inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-bold text-[#fffaf0] whitespace-nowrap cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <span>Nộp đáp án</span>
                <ArrowRightIcon className="w-4 h-4" />
              </button>
            </div>

            {isLocked && question.displayAnswer && (
              <div className="rounded-xl border border-[#2f5d78] bg-[#071c2b] px-4 py-2.5 text-sm flex items-center justify-between gap-2">
                <span className="text-[#a5c7da]">Đáp án chuẩn:</span>
                <span className="font-mono-num font-bold text-[#fae087]">
                  {question.displayAnswer}
                </span>
              </div>
            )}
          </form>
        ) : (
          /* 4 Tactile Multiple-Choice Math Answer Cards */
          <div className="grid grid-cols-1 gap-2.5">
            {(question.choices ?? []).map((choice, idx) => {
              const isSelected = selectedChoice === idx;
              const isCorrectChoice = idx === question.correctIndex;

              let buttonStyle =
                'bg-[#0f3852] border-[#356c8d]/80 text-[#f5efe2] hover:bg-[#164b6d] hover:border-[#f3ca6d] hover:-translate-y-0.5';
              let keyBadgeStyle = 'bg-[#071c2b] border-[#5285a3]/70 text-[#fae29c]';

              if (isLocked) {
                if (isCorrectChoice) {
                  buttonStyle = 'bg-[#125d40] border-[#6ee7b7] text-[#ecfdf5] shadow-md';
                  keyBadgeStyle = 'bg-[#0a3c28] border-[#6ee7b7] text-[#a7f3d0]';
                } else if (isSelected) {
                  buttonStyle = 'bg-[#6e2119] border-[#f4846a] text-[#fff1ed]';
                  keyBadgeStyle = 'bg-[#47120d] border-[#f4846a] text-[#ffd4c7]';
                } else {
                  buttonStyle = 'bg-[#081f2f] border-[#1f4054] text-[#7a99ac]';
                  keyBadgeStyle = 'bg-[#061622] border-[#25475c] text-[#6d8a9c]';
                }
              }

              return (
                <button
                  key={idx}
                  type="button"
                  disabled={isLocked}
                  data-choice-index={idx}
                  data-correct={isCorrectChoice ? 'true' : 'false'}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onAnswer(idx);
                  }}
                  className={`w-full text-left px-4 py-3 rounded-xl border transition-all duration-150 flex items-center gap-3.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f3cc73] ${buttonStyle} ${
                    isLocked ? 'cursor-default' : 'cursor-pointer'
                  }`}
                >
                  <span
                    className={`w-7 h-7 rounded-lg border font-mono-num text-xs font-bold flex items-center justify-center shrink-0 ${keyBadgeStyle}`}
                  >
                    {CHOICE_LETTERS[idx]}
                  </span>
                  <span className="text-sm sm:text-[15.5px] font-semibold leading-snug flex-1">
                    {choice}
                  </span>
                  <span className="font-mono-num text-[11px] text-[#8db2c7] shrink-0">
                    [{idx + 1}]
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Result feedback bar or rule reminder */}
        <div className="mt-5 pt-3.5 border-t border-[#234e67] text-xs sm:text-sm font-medium">
          {result === 'pending' ? (
            <span className="text-[#a8c8da]">
              {isWritten
                ? 'Nhập kết quả và nhấn Enter để nộp (+200 điểm cơ bản) · Sai lùi 2 đảo.'
                : 'Giải đúng câu Toán để nhảy sang đảo tiếp theo · Sai sẽ lùi 2 hòn đảo.'}
            </span>
          ) : (
            <span
              data-testid="quiz-feedback"
              className={
                result === 'correct'
                  ? 'text-[#7cf2b6] font-bold'
                  : result === 'teleport'
                    ? 'text-[#7af0f8] font-bold'
                    : 'text-[#ff9c82] font-bold'
              }
            >
              {feedbackText}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
