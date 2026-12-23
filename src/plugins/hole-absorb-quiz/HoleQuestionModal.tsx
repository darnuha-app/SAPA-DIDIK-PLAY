import React, {useCallback, useEffect, useState} from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Magnet,
  RefreshCw,
  Sparkles,
  Timer,
  XCircle,
} from 'lucide-react';
import {
  AudioSpeakerButton,
  MathTextRenderer,
  VisualMediaRenderer,
  type CompanionAudioTriggerPayload,
} from '../../sdk';
import type {HoleAnswerOutcome, HoleQuestion, HoleTeamEntry} from './engine';

export interface HoleBotQuestionBadge {
  displayName: string;
  avatarEmoji: string;
  label: string;
  isThinking: boolean;
}

export interface HoleQuestionModalProps {
  question: HoleQuestion;
  waveNumber: number;
  totalWaves: number;
  questionNumber: number;
  totalQuestions: number;
  holeTier: number;
  holeSizeMeters: number;
  isLastQuestionInWave: boolean;
  activeTeam?: HoleTeamEntry | null;
  botStatus?: HoleBotQuestionBadge | null;
  childTouchZone: boolean;
  isOnline: boolean;
  companionSpeakerActive?: boolean;
  onCompanionAudioDispatch?: (
    payload: CompanionAudioTriggerPayload,
  ) => Promise<boolean>;
  onSubmitAnswer: (selectedIds: string[]) => HoleAnswerOutcome;
  onAdvance: () => void;
}

export const HoleQuestionModal: React.FC<HoleQuestionModalProps> = ({
  question,
  waveNumber,
  totalWaves,
  questionNumber,
  totalQuestions,
  holeTier,
  holeSizeMeters,
  isLastQuestionInWave,
  activeTeam,
  botStatus,
  childTouchZone,
  isOnline,
  companionSpeakerActive,
  onCompanionAudioDispatch,
  onSubmitAnswer,
  onAdvance,
}) => {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [outcome, setOutcome] = useState<HoleAnswerOutcome | null>(null);

  // Reset local selection cleanly whenever question changes
  useEffect(() => {
    setSelectedIds([]);
    setOutcome(null);
  }, [question.id]);

  const handleOptionClick = useCallback(
    (optionId: string) => {
      if (outcome?.isCorrect) return;
      if (outcome && !outcome.isCorrect) {
        // Allowing direct retry click clears previous wrong banner immediately
        setOutcome(null);
      }

      if (question.isMultiSelect) {
        setSelectedIds((prev) =>
          prev.includes(optionId)
            ? prev.filter((id) => id !== optionId)
            : [...prev, optionId],
        );
        return;
      }

      setSelectedIds([optionId]);
      const res = onSubmitAnswer([optionId]);
      setOutcome(res);
    },
    [onSubmitAnswer, outcome, question.isMultiSelect],
  );

  const handleMultiSubmit = useCallback(() => {
    if (selectedIds.length === 0 || outcome?.isCorrect) return;
    const res = onSubmitAnswer(selectedIds);
    setOutcome(res);
  }, [onSubmitAnswer, outcome?.isCorrect, selectedIds]);

  const handleRetry = useCallback(() => {
    setSelectedIds([]);
    setOutcome(null);
  }, []);

  // Keyboard 1-4 answer shortcuts + Enter to continue
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (outcome?.isCorrect) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onAdvance();
        }
        return;
      }

      const num = Number(e.key);
      if (Number.isInteger(num) && num >= 1 && num <= question.options.length) {
        e.preventDefault();
        handleOptionClick(question.options[num - 1].id);
        return;
      }

      if (e.key === 'Enter' && question.isMultiSelect && selectedIds.length > 0) {
        e.preventDefault();
        handleMultiSubmit();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleMultiSubmit,
    handleOptionClick,
    onAdvance,
    outcome?.isCorrect,
    question.isMultiSelect,
    question.options,
    selectedIds.length,
  ]);

  const visualType = question.visualType ?? 'none';
  const visualContent = question.visualContent?.trim() ?? '';
  const hasVisual = visualType !== 'none' && visualContent.length > 0;

  const hasAudio =
    Boolean(question.enableTts) ||
    (question.audioType && question.audioType !== 'none');

  const isShortGrid =
    question.options.length <= 4 &&
    question.options.every((opt) => opt.text.length <= 42);
  const isLandscapeGrid =
    question.options.length <= 4 &&
    question.options.every((opt) => opt.text.length <= 68);

  return (
    <div
      data-testid="hole-question-modal"
      className="absolute inset-0 z-20 flex items-center justify-center overflow-y-auto bg-[#0F172A]/82 p-2.5 sm:p-4 phone-landscape:p-1.5!"
    >
      <div className="flex max-h-full w-full max-w-2xl flex-col gap-3 overflow-y-auto rounded-3xl border-2 border-[#38BDF8]/60 bg-white p-4 shadow-2xl sm:p-5 phone-landscape:max-w-3xl! phone-landscape:gap-1.5! phone-landscape:rounded-2xl! phone-landscape:p-2.5!">
        {/* Active Team Turn Banner (local_teams mode) */}
        {activeTeam && (
          <div
            data-testid="hole-team-turn-banner"
            className="flex items-center justify-between gap-2 rounded-xl border-2 px-3 py-1.5 text-xs font-black sm:text-sm phone-landscape:py-1!"
            style={{
              backgroundColor: activeTeam.badgeBgHex,
              borderColor: activeTeam.accentHex,
              color: activeTeam.accentHex,
            }}
          >
            <span>
              Giliran {activeTeam.emoji} {activeTeam.name}!
            </span>
            <span className="tabular-nums">
              {activeTeam.questionPoints + activeTeam.swallowedObjectScore} pts
            </span>
          </div>
        )}

        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-2.5 phone-landscape:pb-1.5!">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-lg bg-[#0284C7] px-2.5 py-1 text-xs font-black text-white">
              Gelombang {waveNumber}/{totalWaves}
            </span>
            <span className="text-xs font-bold text-[#475569]">
              Soal {questionNumber}/{totalQuestions}
            </span>
            {botStatus && (
              <span
                data-testid="hole-bot-question-status"
                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-extrabold ${
                  botStatus.isThinking
                    ? 'border-[#FDA4AF] bg-[#FFF1F2] text-[#9F1239]'
                    : 'border-[#86EFAC] bg-[#F0FDF4] text-[#166534]'
                }`}
              >
                <span>{botStatus.avatarEmoji}</span>
                <span>{botStatus.label}</span>
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 text-xs font-extrabold text-[#0369A1]">
            <span>
              Tier {holeTier} • {Math.round(holeSizeMeters)}m
            </span>
            {hasAudio && (
              <AudioSpeakerButton
                questionId={question.id}
                audioType={question.audioType}
                audioContent={question.audioContent}
                enableTts={question.enableTts}
                textToSpeak={question.prompt}
                isOnline={isOnline}
                ifpSize={false}
                companionModeActive={companionSpeakerActive}
                onCompanionDispatch={onCompanionAudioDispatch}
                label="Bacakan"
              />
            )}
          </div>
        </div>

        {/* Prompt + Optional Visual Media */}
        <div className="flex flex-col items-center gap-2.5 text-center phone-landscape:flex-row! phone-landscape:items-center! phone-landscape:justify-center! phone-landscape:gap-3! phone-landscape:text-left!">
          {hasVisual && (
            <div className="flex shrink-0 items-center justify-center phone-landscape:max-h-20! phone-landscape:overflow-hidden!">
              <VisualMediaRenderer
                visualType={visualType}
                visualContent={visualContent}
                isOnline={isOnline}
                size="md"
              />
            </div>
          )}
          <div className="min-w-0 flex-1 space-y-1">
            {question.isMultiSelect && (
              <div className="text-xs font-bold text-[#0369A1]">
                Pilih semua jawaban yang benar lalu tekan Periksa Jawaban
              </div>
            )}
            <div className="text-base font-extrabold leading-snug text-[#0F172A] sm:text-lg phone-landscape:text-sm!">
              <MathTextRenderer text={question.prompt} />
            </div>
          </div>
        </div>

        {/* Options Grid (2x2 or 1x4 adaptive, 2x2 in phone-landscape up to 68 chars) */}
        <div
          className={`grid gap-2.5 phone-landscape:gap-1.5! ${
            isShortGrid
              ? 'grid-cols-1 sm:grid-cols-2 phone-landscape:grid-cols-2!'
              : isLandscapeGrid
                ? 'grid-cols-1 phone-landscape:grid-cols-2!'
                : 'grid-cols-1'
          }`}
        >
          {question.options.map((opt, idx) => {
            const isSelected = selectedIds.includes(opt.id);
            const isCorrectOption = question.correctOptionIds.includes(opt.id);
            let toneClass =
              'border-[#CBD5E1] bg-[#F8FAFC] text-[#0F172A] hover:border-[#0EA5E9] hover:bg-[#F0F9FF]';

            if (outcome?.isCorrect && isCorrectOption) {
              toneClass =
                'border-[#16A34A] bg-[#DCFCE7] text-[#14532D] ring-2 ring-[#22C55E]/40';
            } else if (outcome && !outcome.isCorrect && isSelected) {
              toneClass = 'border-[#EA580C] bg-[#FFEDD5] text-[#7C2D12]';
            } else if (isSelected) {
              toneClass =
                'border-[#0284C7] bg-[#E0F2FE] text-[#0C4A6E] ring-2 ring-[#38BDF8]/40';
            }

            return (
              <button
                key={opt.id}
                type="button"
                data-testid={`hole-option-${idx}`}
                onClick={() => handleOptionClick(opt.id)}
                className={`flex items-center gap-3 rounded-2xl border-2 px-3.5 py-2.5 text-left transition active:scale-[0.99] phone-landscape:rounded-xl! phone-landscape:px-3! phone-landscape:py-1.5! ${
                  childTouchZone
                    ? 'min-h-[56px] phone-landscape:min-h-[42px]!'
                    : 'min-h-[48px] phone-landscape:min-h-[40px]!'
                } ${toneClass}`}
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white text-xs font-black text-[#0F172A] shadow-2xs phone-landscape:h-6! phone-landscape:w-6!">
                  {opt.label}
                </span>
                <span className="min-w-0 flex-1 text-sm font-bold leading-snug sm:text-base phone-landscape:text-xs!">
                  <MathTextRenderer text={opt.text} />
                </span>
              </button>
            );
          })}
        </div>

        {/* Multi-select submit button */}
        {question.isMultiSelect && !outcome?.isCorrect && (
          <button
            type="button"
            disabled={selectedIds.length === 0}
            onClick={handleMultiSubmit}
            className="w-full rounded-xl bg-[#0284C7] py-2.5 text-sm font-black text-white transition hover:bg-[#0369A1] disabled:bg-[#94A3B8]"
          >
            Periksa Jawaban ({selectedIds.length} dipilih)
          </button>
        )}

        {/* Encouraging Feedback & Action Transition */}
        {outcome && (
          <div
            data-testid="hole-question-feedback"
            className={`flex flex-col gap-2.5 rounded-2xl border-2 p-3 sm:flex-row sm:items-center sm:justify-between phone-landscape:flex-row! phone-landscape:p-2! ${
              outcome.isCorrect
                ? 'border-[#86EFAC] bg-[#F0FDF4] text-[#14532D]'
                : 'border-[#FED7AA] bg-[#FFF7ED] text-[#9A3412]'
            }`}
          >
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-sm font-black phone-landscape:text-xs!">
                {outcome.isCorrect ? (
                  <>
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#16A34A]" />
                    <span>
                      {outcome.isFirstTry
                        ? `Tepat! +${outcome.pointsAwarded} Poin`
                        : `Bagus! +${outcome.pointsAwarded} Poin`}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-0.5 text-xs font-extrabold text-[#0369A1]">
                      <Timer className="h-3 w-3" />
                      {outcome.actionTimeAddedSec} dtk
                    </span>
                    {outcome.magnetAddedSec > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-[#FEF08A] px-2 py-0.5 text-xs font-extrabold text-[#92400E]">
                        <Magnet className="h-3 w-3" />
                        Magnet {outcome.magnetAddedSec} dtk
                      </span>
                    )}
                  </>
                ) : (
                  <>
                    <XCircle className="h-4 w-4 shrink-0 text-[#EA580C]" />
                    <span>
                      Belum tepat — tidak ada pengurangan poin! Coba lagi atau
                      langsung serap kota (10 dtk).
                    </span>
                  </>
                )}
              </div>
              {outcome.pembahasan && (
                <div className="text-xs font-medium opacity-90">
                  <MathTextRenderer text={outcome.pembahasan} />
                </div>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {!outcome.isCorrect && (
                <button
                  type="button"
                  onClick={handleRetry}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#FDBA74] bg-white px-3 py-2 text-xs font-black text-[#C2410C] hover:bg-[#FFEDD5]"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Coba Lagi</span>
                </button>
              )}
              <button
                type="button"
                data-testid="hole-question-continue"
                onClick={onAdvance}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0284C7] px-4 py-2 text-xs font-black text-white shadow-xs hover:bg-[#0369A1] sm:text-sm"
              >
                {isLastQuestionInWave ? (
                  <>
                    <Sparkles className="h-4 w-4" />
                    <span>Serap Kota!</span>
                  </>
                ) : (
                  <>
                    <span>Soal Berikutnya</span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
