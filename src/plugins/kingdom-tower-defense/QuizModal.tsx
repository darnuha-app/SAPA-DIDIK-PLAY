import React from 'react';
import {ArrowRight, CheckCircle2, ShieldCheck, Sparkles, X} from 'lucide-react';
import {
  AudioSpeakerButton,
  MathTextRenderer,
  VisualMediaRenderer,
  stripLatexForSpeech,
} from '../../sdk';
import {QUIZ_MAX_CHAIN_QUESTIONS} from './constants';
import type {QuizFeedbackState, QuizQuestionItem} from './types';

export interface QuizModalProps {
  readonly open: boolean;
  readonly question: QuizQuestionItem | null;
  readonly feedback: QuizFeedbackState | null;
  readonly questionsAnsweredInSession: number;
  readonly canAnswerAnother: boolean;
  readonly isOnline: boolean;
  readonly isMuted: boolean;
  readonly compactLandscape?: boolean;
  readonly companionSpeakerActive?: boolean;
  readonly onCompanionAudioDispatch?: Parameters<
    typeof AudioSpeakerButton
  >[0]['onCompanionDispatch'];
  readonly onSelectOption: (optionIndex: number) => void;
  readonly onNextQuestion: () => void;
  readonly onClose: () => void;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

/**
 * Educational Quiz Modal with SapaDidik Play KaTeX (`MathTextRenderer`), 3-layer visuals
 * (`VisualMediaRenderer`), and hybrid TTS audio (`AudioSpeakerButton`).
 * Auto-pauses the tower defense engine while open and never penalizes Castle HP on wrong answers.
 * Compact landscape mode keeps prompt, bounded visual, 2x2 options, feedback, and persistent
 * footer cleanly visible on 640x360+ phones without vertical layout jumps.
 */
export const QuizModal: React.FC<QuizModalProps> = ({
  open,
  question,
  feedback,
  questionsAnsweredInSession,
  canAnswerAnother,
  isOnline,
  isMuted,
  compactLandscape = false,
  companionSpeakerActive = false,
  onCompanionAudioDispatch,
  onSelectOption,
  onNextQuestion,
  onClose,
}) => {
  if (!open || !question) return null;

  const speechText = stripLatexForSpeech(question.prompt);
  const hasVisual = question.visualType !== 'none' && Boolean(question.visualContent);
  const hasAudioControl =
    question.enableTts ||
    (question.audioType !== 'none' && Boolean(question.audioContent));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Kuis Isi Mana Benteng"
      data-testid="ktd-quiz-modal"
      className={`fixed inset-0 z-40 flex items-center justify-center bg-[#0F1B2D]/82 backdrop-blur-sm select-none ${
        compactLandscape
          ? 'pt-[max(0.375rem,env(safe-area-inset-top))] pr-[max(0.5rem,env(safe-area-inset-right))] pb-[max(0.375rem,env(safe-area-inset-bottom))] pl-[max(0.5rem,env(safe-area-inset-left))]'
          : 'p-2.5 sm:p-5'
      }`}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div
        className={`flex w-full flex-col overflow-hidden rounded-2xl border-2 border-[#F59E0B]/60 bg-[#132238] text-white shadow-2xl ${
          compactLandscape ? 'max-h-[96dvh] max-w-3xl' : 'max-h-[94dvh] max-w-2xl'
        }`}
      >
        {/* Compact Modal Header */}
        <div
          className={`flex shrink-0 items-center justify-between gap-2 border-b border-slate-700/80 bg-[#0F1B2D] ${
            compactLandscape ? 'px-3 py-1.5' : 'px-4 py-2.5'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles className="h-4 w-4 shrink-0 text-[#F59E0B]" aria-hidden="true" />
            <span className="truncate text-xs font-extrabold text-[#FCD34D] sm:text-sm">
              Isi Mana · {question.subject}
            </span>
            <span className="hidden text-xs text-slate-400 sm:inline">
              · Permainan dijeda otomatis
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0 sm:gap-2">
            {hasAudioControl && (
              <AudioSpeakerButton
                questionId={question.id}
                audioType={question.audioType}
                audioContent={question.audioContent}
                enableTts={question.enableTts}
                textToSpeak={speechText}
                isOnline={isOnline}
                muted={isMuted}
                compact
                iconOnly
                companionModeActive={companionSpeakerActive}
                onCompanionDispatch={onCompanionAudioDispatch}
              />
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup kuis dan kembali ke arena"
              style={{touchAction: 'manipulation'}}
              className={`inline-flex items-center justify-center rounded-xl border border-slate-700 bg-[#16253D] text-slate-200 transition-colors hover:bg-slate-700 hover:text-white ${
                compactLandscape ? 'h-8 w-8' : 'h-9 w-9'
              }`}
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Scrollable Question & Options Body (fits comfortably without scrolling on 640x360) */}
        <div
          className={`min-h-0 flex-1 overflow-y-auto ${
            compactLandscape ? 'px-3 py-2' : 'px-4 py-3 sm:px-5 sm:py-4'
          }`}
        >
          <div
            className={`flex ${
              compactLandscape
                ? 'flex-row items-center gap-2.5'
                : 'flex-col gap-3 sm:flex-row sm:items-start'
            }`}
          >
            {hasVisual && (
              <div
                className={`flex justify-center shrink-0 ${
                  compactLandscape ? 'max-h-[96px] max-w-[132px] overflow-hidden rounded-lg' : ''
                }`}
              >
                <VisualMediaRenderer
                  visualType={question.visualType}
                  visualContent={question.visualContent}
                  isOnline={isOnline}
                  size={compactLandscape ? 'sm' : 'md'}
                />
              </div>
            )}

            <div className="min-w-0 flex-1">
              <MathTextRenderer
                text={question.prompt}
                as="p"
                className={
                  compactLandscape
                    ? 'text-xs font-bold leading-snug text-white sm:text-sm'
                    : 'text-sm font-bold leading-relaxed text-white sm:text-base md:text-lg'
                }
              />
              <p
                className={`text-slate-300 ${
                  compactLandscape ? 'mt-0.5 text-[10px]' : 'mt-1 text-[11px]'
                }`}
              >
                Benar:{' '}
                <strong className="text-emerald-300">+60 Mana &amp; +25% Meteor</strong> ·
                Salah: <strong className="text-amber-300">+10 Mana</strong> (HP aman)
              </p>
            </div>
          </div>

          {/* 2x2 Options Grid (always 2 columns in compactLandscape to eliminate scrolling) */}
          <div
            className={
              compactLandscape
                ? 'mt-2 grid grid-cols-2 gap-1.5'
                : 'mt-3.5 grid grid-cols-1 gap-2 sm:grid-cols-2 sm:gap-2.5'
            }
          >
            {question.options.map((opt, idx) => {
              const isSelected = feedback?.selectedIndex === idx;
              const isCorrectOption = idx === question.correctIndex;
              const hasAnswered = feedback !== null;

              let buttonStyle =
                'border-slate-600/80 bg-[#1A2D4A] text-white hover:border-[#F59E0B] hover:bg-[#223B61]';
              if (hasAnswered) {
                if (isCorrectOption) {
                  buttonStyle =
                    'border-emerald-400 bg-emerald-500/20 text-emerald-100';
                } else if (isSelected) {
                  buttonStyle = 'border-amber-400 bg-amber-500/20 text-amber-100';
                } else {
                  buttonStyle = 'border-slate-700/60 bg-[#142339] text-slate-400 opacity-65';
                }
              }

              return (
                <button
                  key={`${question.id}-opt-${idx}`}
                  type="button"
                  disabled={hasAnswered}
                  onClick={() => onSelectOption(idx)}
                  style={{touchAction: 'manipulation'}}
                  className={`flex items-center rounded-xl border-2 text-left transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FDE047] ${
                    compactLandscape
                      ? 'min-h-[40px] gap-2 px-2.5 py-1.5'
                      : 'min-h-[48px] gap-2.5 px-3 py-2.5'
                  } ${buttonStyle}`}
                >
                  <span
                    className={`flex shrink-0 items-center justify-center rounded-lg bg-[#0F1B2D]/80 font-extrabold text-[#FCD34D] ${
                      compactLandscape ? 'h-6 w-6 text-[11px]' : 'h-7 w-7 text-xs'
                    }`}
                  >
                    {OPTION_LETTERS[idx] ?? idx + 1}
                  </span>
                  <MathTextRenderer
                    text={opt}
                    as="span"
                    className={`min-w-0 flex-1 font-bold leading-snug ${
                      compactLandscape ? 'text-[11px] sm:text-xs' : 'text-xs sm:text-sm'
                    }`}
                  />
                </button>
              );
            })}
          </div>

          {/* Immediate Positive Feedback Banner */}
          {feedback && (
            <div
              className={`rounded-xl border ${
                compactLandscape ? 'mt-2 px-2.5 py-1.5' : 'mt-3.5 px-3.5 py-2.5'
              } ${
                feedback.isCorrect
                  ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-100'
                  : 'border-amber-400/50 bg-amber-500/15 text-amber-100'
              }`}
            >
              <div className="flex items-start gap-2">
                {feedback.isCorrect ? (
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300 sm:h-5 sm:w-5"
                    aria-hidden="true"
                  />
                ) : (
                  <ShieldCheck
                    className="mt-0.5 h-4 w-4 shrink-0 text-amber-300 sm:h-5 sm:w-5"
                    aria-hidden="true"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <div
                    className={
                      compactLandscape
                        ? 'text-[11px] font-extrabold sm:text-xs'
                        : 'text-xs font-extrabold sm:text-sm'
                    }
                  >
                    {feedback.message}
                  </div>
                  {question.explanation && (
                    <MathTextRenderer
                      text={question.explanation}
                      as="p"
                      className={
                        compactLandscape
                          ? 'mt-0.5 text-[11px] leading-snug text-slate-200'
                          : 'mt-1 text-xs leading-relaxed text-slate-200'
                      }
                    />
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Persistent Action Footer (prevents height jump when answering on mobile) */}
        <div
          className={`flex shrink-0 items-center justify-between gap-2 border-t border-slate-700/80 bg-[#0F1B2D] ${
            compactLandscape ? 'px-3 py-1.5' : 'px-4 py-2.5'
          }`}
        >
          <span
            className={`text-slate-300 tabular-nums ${
              compactLandscape ? 'text-[11px]' : 'text-xs'
            }`}
          >
            Soal sesi ini: {questionsAnsweredInSession}/{QUIZ_MAX_CHAIN_QUESTIONS}
          </span>

          {feedback ? (
            <div className="flex items-center gap-2">
              {canAnswerAnother && (
                <button
                  type="button"
                  onClick={onNextQuestion}
                  style={{touchAction: 'manipulation'}}
                  className={`inline-flex items-center gap-1.5 rounded-xl border border-sky-400/60 bg-sky-500/20 px-3 text-xs font-extrabold text-sky-100 transition-colors hover:bg-sky-500/30 whitespace-nowrap ${
                    compactLandscape ? 'min-h-[34px] py-1' : 'min-h-[40px] px-3.5 py-1.5'
                  }`}
                >
                  <span>Soal Lagi</span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                style={{touchAction: 'manipulation'}}
                className={`inline-flex items-center gap-1.5 rounded-xl bg-[#F59E0B] px-3.5 text-xs font-extrabold text-[#0F1B2D] transition-colors hover:bg-[#FBBF24] whitespace-nowrap ${
                  compactLandscape ? 'min-h-[34px] py-1' : 'min-h-[40px] px-4 py-1.5'
                }`}
              >
                <span>Kembali ke Arena</span>
              </button>
            </div>
          ) : (
            <span className="text-[11px] font-medium text-slate-400">
              Ketuk salah satu pilihan jawaban
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

