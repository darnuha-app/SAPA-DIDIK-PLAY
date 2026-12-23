import React, {useEffect, useMemo, useState} from 'react';
import {
  Check,
  CheckCircle2,
  Dices,
  Flame,
  Info,
  Sparkles,
} from 'lucide-react';
import {
  AudioSpeakerButton,
  MathTextRenderer,
  VisualMediaRenderer,
  type CompanionAudioTriggerPayload,
} from '../../sdk';
import type {
  MonopolyAnswerFeedback,
  MonopolyAnswerSubmission,
  MonopolyQuestion,
} from './engine';

export interface MonopolyQuestionPanelProps {
  question: MonopolyQuestion;
  questionNumber: number;
  totalQuestions: number;
  activePlayerName: string;
  activePlayerEmoji: string;
  activePlayerAccentHex: string;
  activePlayerStreak: number;
  feedback: MonopolyAnswerFeedback | null;
  childTouchZone: boolean;
  isOnline: boolean;
  isAnimatingDice: boolean;
  companionSpeakerActive?: boolean;
  onCompanionAudioDispatch?: (
    payload: CompanionAudioTriggerPayload,
  ) => Promise<boolean>;
  onSubmitAnswer: (submission: MonopolyAnswerSubmission) => void;
  onRollDice: () => void;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

function shouldUseSingleColumnOptions(options: readonly string[]): boolean {
  return options.some(
    (opt) => opt.length > 34 || opt.includes('$$') || opt.includes('\\frac'),
  );
}

export const MonopolyQuestionPanel: React.FC<MonopolyQuestionPanelProps> = ({
  question,
  questionNumber,
  totalQuestions,
  activePlayerName,
  activePlayerEmoji,
  activePlayerAccentHex,
  activePlayerStreak,
  feedback,
  childTouchZone,
  isOnline,
  isAnimatingDice,
  companionSpeakerActive,
  onCompanionAudioDispatch,
  onSubmitAnswer,
  onRollDice,
}) => {
  const [selectedComplex, setSelectedComplex] = useState<string[]>([]);
  const [groupAssignments, setGroupAssignments] = useState<
    Record<string, string>
  >({});

  // Reset local interactive draft whenever the question changes
  useEffect(() => {
    setSelectedComplex([]);
    setGroupAssignments({});
  }, [question.id]);

  const useOneColumn = useMemo(() => {
    if (
      question.adapterKind === 'pg_single' ||
      question.adapterKind === 'pg_complex'
    ) {
      return shouldUseSingleColumnOptions(question.opsi);
    }
    return false;
  }, [question]);

  const toggleComplexOption = (opt: string) => {
    if (feedback) return;
    setSelectedComplex((prev) =>
      prev.includes(opt) ? prev.filter((item) => item !== opt) : [...prev, opt],
    );
  };

  const assignGroupCategory = (statementId: string, category: string) => {
    if (feedback) return;
    setGroupAssignments((prev) => ({...prev, [statementId]: category}));
  };

  const allGroupAssigned =
    question.adapterKind === 'group' &&
    question.statements.every((st) => Boolean(groupAssignments[st.id]));

  // Keyboard shortcuts for complex PG (1-4 toggle + Enter), Boolean (1/2), & Group (Enter)
  useEffect(() => {
    if (feedback) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (question.adapterKind === 'boolean') {
        if (e.key === '1') {
          e.preventDefault();
          onSubmitAnswer({kind: 'boolean', value: true});
        } else if (e.key === '2') {
          e.preventDefault();
          onSubmitAnswer({kind: 'boolean', value: false});
        }
        return;
      }

      if (question.adapterKind === 'pg_complex') {
        const digit = Number(e.key);
        if (digit >= 1 && digit <= question.opsi.length) {
          e.preventDefault();
          const opt = question.opsi[digit - 1];
          setSelectedComplex((prev) =>
            prev.includes(opt)
              ? prev.filter((item) => item !== opt)
              : [...prev, opt],
          );
        } else if (e.key === 'Enter' && selectedComplex.length > 0) {
          e.preventDefault();
          onSubmitAnswer({kind: 'pg_complex', values: selectedComplex});
        }
        return;
      }

      if (
        question.adapterKind === 'group' &&
        e.key === 'Enter' &&
        allGroupAssigned
      ) {
        e.preventDefault();
        onSubmitAnswer({kind: 'group', assignments: groupAssignments});
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    feedback,
    question,
    selectedComplex,
    allGroupAssigned,
    groupAssignments,
    onSubmitAnswer,
  ]);

  const hasVisual =
    question.visualType !== 'none' && Boolean(question.visualContent);
  const showAudio = question.enableTts || question.audioType !== 'none';

  return (
    <div
      data-testid="monopoly-question-panel"
      className="flex min-h-0 flex-1 flex-col justify-between gap-3"
    >
      {/* Question Prompt Card */}
      <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto pr-0.5 sm:gap-3">
        <div
          className={`items-center justify-between gap-2 ${
            showAudio || activePlayerStreak >= 2 ? 'flex' : 'hidden lg:flex'
          }`}
        >
          <div className="hidden min-w-0 items-center gap-2 text-xs font-bold text-[#475569] lg:flex">
            <span
              className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-sm text-white"
              style={{backgroundColor: activePlayerAccentHex}}
              aria-hidden="true"
            >
              {activePlayerEmoji}
            </span>
            <span className="truncate font-extrabold text-[#0F172A]">
              {activePlayerName}
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums whitespace-nowrap">
              Soal {questionNumber}/{totalQuestions}
            </span>
            {activePlayerStreak >= 2 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-0.5 font-extrabold text-[#D97706] whitespace-nowrap">
                  <Flame className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{activePlayerStreak}x</span>
                </span>
              </>
            )}
          </div>

          {activePlayerStreak >= 2 && (
            <span className="inline-flex items-center gap-0.5 text-xs font-extrabold text-[#D97706] whitespace-nowrap lg:hidden">
              <Flame className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Combo {activePlayerStreak}x</span>
            </span>
          )}

          {showAudio && (
            <AudioSpeakerButton
              questionId={question.id}
              audioType={question.audioType}
              audioContent={question.audioContent}
              textToSpeak={question.pertanyaan}
              enableTts={question.enableTts}
              isOnline={isOnline}
              ifpSize={false}
              companionModeActive={companionSpeakerActive}
              onCompanionDispatch={onCompanionAudioDispatch}
            />
          )}
        </div>

        {/* Prompt Text + Optional Visual Media */}
        <div className="rounded-2xl border border-[#E5D9C5] bg-[#FFFDF8] p-2.5 sm:p-3.5 lg:p-4 phone-landscape:rounded-xl! phone-landscape:p-2!">
          {hasVisual && (
            <div className="mb-2 flex justify-center sm:mb-3">
              <VisualMediaRenderer
                visualType={question.visualType}
                visualContent={question.visualContent ?? ''}
                isOnline={isOnline}
                alt={question.pertanyaan}
                className={
                  question.visualType === 'emoji'
                    ? 'rounded-xl'
                    : 'max-h-20 rounded-xl sm:max-h-28 lg:max-h-36'
                }
              />
            </div>
          )}

          <div
            data-testid="monopoly-question-prompt"
            className="text-xs leading-relaxed font-bold text-[#1E293B] sm:text-sm lg:text-base"
          >
            <MathTextRenderer text={question.pertanyaan} />
          </div>

          {question.adapterKind === 'pg_complex' && !feedback && (
            <p className="mt-1.5 text-xs font-semibold text-[#0F766E]">
              Pilih lebih dari satu jawaban benar lalu tekan Kunci Jawaban.
            </p>
          )}
        </div>

        {/* Interactive Options — Shown before answering */}
        {!feedback ? (
          <div className="flex flex-col gap-2.5">
            {question.adapterKind === 'pg_single' && (
              <div
                className={`grid gap-2 ${
                  useOneColumn ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'
                }`}
              >
                {question.opsi.map((opt, idx) => (
                  <button
                    key={`${question.id}_${idx}`}
                    type="button"
                    data-testid={`monopoly-option-${idx}`}
                    onClick={() =>
                      onSubmitAnswer({kind: 'pg_single', value: opt})
                    }
                    className={`sdp-pressable flex items-center gap-2.5 rounded-2xl border-2 border-[#DDD0BC] bg-white px-3.5 py-2.5 text-left text-sm font-bold text-[#1E293B] transition-colors hover:border-[#0F766E] hover:bg-[#F0FDF9] focus-visible:outline-2 focus-visible:outline-[#0F766E] phone-landscape:min-h-[42px]! phone-landscape:rounded-xl! phone-landscape:px-2.5! phone-landscape:py-1.5! phone-landscape:text-xs! ${
                      childTouchZone ? 'min-h-[56px]' : 'min-h-[50px]'
                    }`}
                  >
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#F1EBE0] text-xs font-extrabold text-[#334155]">
                      {OPTION_LETTERS[idx] ?? idx + 1}
                    </span>
                    <span className="min-w-0 flex-1 leading-snug">
                      <MathTextRenderer text={opt} />
                    </span>
                  </button>
                ))}
              </div>
            )}

            {question.adapterKind === 'pg_complex' && (
              <div className="flex flex-col gap-2">
                <div
                  className={`grid gap-2 ${
                    useOneColumn ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'
                  }`}
                >
                  {question.opsi.map((opt, idx) => {
                    const checked = selectedComplex.includes(opt);
                    return (
                      <button
                        key={`${question.id}_${idx}`}
                        type="button"
                        data-testid={`monopoly-complex-option-${idx}`}
                        aria-pressed={checked}
                        onClick={() => toggleComplexOption(opt)}
                        className={`sdp-pressable flex items-center gap-2.5 rounded-2xl border-2 px-3.5 py-2.5 text-left text-sm font-bold transition-colors ${
                          childTouchZone ? 'min-h-[56px]' : 'min-h-[50px]'
                        } ${
                          checked
                            ? 'border-[#0F766E] bg-[#ECFDF5] text-[#065F46]'
                            : 'border-[#DDD0BC] bg-white text-[#1E293B] hover:border-[#94A3B8]'
                        }`}
                      >
                        <span
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 ${
                            checked
                              ? 'border-[#0F766E] bg-[#0F766E] text-white'
                              : 'border-[#CBD5E1] bg-white'
                          }`}
                        >
                          {checked && <Check className="h-4 w-4" aria-hidden="true" />}
                        </span>
                        <span className="min-w-0 flex-1 leading-snug">
                          <MathTextRenderer text={opt} />
                        </span>
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  data-testid="monopoly-submit-complex-btn"
                  disabled={selectedComplex.length === 0}
                  onClick={() =>
                    onSubmitAnswer({kind: 'pg_complex', values: selectedComplex})
                  }
                  className={`sdp-pressable mt-1 inline-flex w-full items-center justify-center gap-2 rounded-2xl px-4 text-sm font-extrabold text-white transition-colors ${
                    childTouchZone ? 'min-h-[56px]' : 'min-h-[48px]'
                  } ${
                    selectedComplex.length > 0
                      ? 'bg-[#0F766E] hover:bg-[#0D625B]'
                      : 'cursor-not-allowed bg-[#94A3B8]'
                  }`}
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  <span>Kunci {selectedComplex.length} Pilihan</span>
                </button>
              </div>
            )}

            {question.adapterKind === 'boolean' && (
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  data-testid="monopoly-bool-true"
                  onClick={() =>
                    onSubmitAnswer({kind: 'boolean', value: true})
                  }
                  className={`sdp-pressable flex flex-col items-center justify-center gap-1 rounded-2xl border-2 border-[#A7F3D0] bg-[#ECFDF5] px-4 text-base font-extrabold text-[#065F46] transition-colors hover:border-[#059669] hover:bg-[#D1FAE5] ${
                    childTouchZone ? 'min-h-[76px]' : 'min-h-[68px]'
                  }`}
                >
                  <span>{question.labelBenar}</span>
                </button>
                <button
                  type="button"
                  data-testid="monopoly-bool-false"
                  onClick={() =>
                    onSubmitAnswer({kind: 'boolean', value: false})
                  }
                  className={`sdp-pressable flex flex-col items-center justify-center gap-1 rounded-2xl border-2 border-[#FED7AA] bg-[#FFF7ED] px-4 text-base font-extrabold text-[#9A3412] transition-colors hover:border-[#EA580C] hover:bg-[#FFEDD5] ${
                    childTouchZone ? 'min-h-[76px]' : 'min-h-[68px]'
                  }`}
                >
                  <span>{question.labelSalah}</span>
                </button>
              </div>
            )}

            {question.adapterKind === 'group' && (
              <div className="flex flex-col gap-2.5">
                {question.statements.map((st, idx) => {
                  const chosen = groupAssignments[st.id] ?? '';
                  return (
                    <div
                      key={st.id}
                      className="rounded-2xl border border-[#E2D6C3] bg-white p-3"
                    >
                      <p className="text-xs font-bold text-[#1E293B] sm:text-sm">
                        {idx + 1}. <MathTextRenderer text={st.teks} />
                      </p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {question.kategori.map((cat) => {
                          const active = chosen === cat;
                          return (
                            <button
                              key={cat}
                              type="button"
                              data-testid={`monopoly-group-${idx}-${cat}`}
                              onClick={() => assignGroupCategory(st.id, cat)}
                              className={`min-h-[38px] rounded-xl border px-3 text-xs font-extrabold transition-colors ${
                                active
                                  ? 'border-[#0F766E] bg-[#0F766E] text-white'
                                  : 'border-[#D8C7B2] bg-[#FAF6EE] text-[#334155] hover:border-[#0F766E]'
                              }`}
                            >
                              {cat}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
                <button
                  type="button"
                  data-testid="monopoly-submit-group-btn"
                  disabled={!allGroupAssigned}
                  onClick={() =>
                    onSubmitAnswer({
                      kind: 'group',
                      assignments: groupAssignments,
                    })
                  }
                  className={`sdp-pressable inline-flex w-full items-center justify-center gap-2 rounded-2xl px-4 text-sm font-extrabold text-white transition-colors ${
                    childTouchZone ? 'min-h-[56px]' : 'min-h-[48px]'
                  } ${
                    allGroupAssigned
                      ? 'bg-[#0F766E] hover:bg-[#0D625B]'
                      : 'cursor-not-allowed bg-[#94A3B8]'
                  }`}
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  <span>Periksa Kelompok</span>
                </button>
              </div>
            )}
          </div>
        ) : (
          /* Post-Answer Feedback Card — Always encouraging, zero stress! */
          <div
            data-testid="monopoly-answer-feedback"
            className={`rounded-2xl border-2 p-3.5 sm:p-4 ${
              feedback.isCorrect
                ? 'border-[#34D399] bg-[#ECFDF5]'
                : 'border-[#FBBF24] bg-[#FFFBEB]'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p
                  className={`font-display text-base font-extrabold ${
                    feedback.isCorrect ? 'text-[#065F46]' : 'text-[#92400E]'
                  }`}
                >
                  {feedback.isCorrect
                    ? feedback.diceMode === 'double'
                      ? '⚡ Hebat! Combo Dadu Ganda Aktif!'
                      : 'Benar! Tiket Dadu Siap Dilempar!'
                    : 'Tetap Semangat! Dadu Langkah Kecil Siap!'}
                </p>
                <p className="mt-1 text-xs font-bold text-[#334155]">
                  +{feedback.coinsEarned} 🪙 Koin
                  {feedback.pointsEarned > 0
                    ? ` · +${feedback.pointsEarned} Skor`
                    : ' · Tanpa potongan poin'}
                  {' · '}
                  {feedback.diceMode === 'double'
                    ? '2 Dadu Emas (2–12 langkah)'
                    : feedback.diceMode === 'standard'
                      ? 'Dadu Standar (1–6 langkah)'
                      : 'Dadu Usaha (1–3 langkah)'}
                </p>
              </div>
            </div>

            {!feedback.isCorrect && feedback.correctSummary && (
              <p className="mt-2 rounded-xl bg-white/80 px-3 py-2 text-xs font-semibold text-[#1E293B]">
                Jawaban tepat:{' '}
                <span className="font-extrabold text-[#0F766E]">
                  <MathTextRenderer text={feedback.correctSummary} />
                </span>
              </p>
            )}

            {feedback.explanation && (
              <p className="mt-2 flex items-start gap-1.5 text-xs font-medium text-[#475569]">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0F766E]" aria-hidden="true" />
                <span>
                  <MathTextRenderer text={feedback.explanation} />
                </span>
              </p>
            )}
          </div>
        )}
      </div>

      {/* Bottom Ergonomic Action Button (childTouchZone safe) */}
      {feedback && (
        <button
          type="button"
          data-testid="monopoly-roll-dice-btn"
          disabled={isAnimatingDice}
          onClick={onRollDice}
          className={`sdp-pressable inline-flex w-full shrink-0 items-center justify-center gap-2.5 rounded-2xl px-5 text-base font-extrabold text-white shadow-sm transition-all whitespace-nowrap phone-landscape:min-h-[46px]! phone-landscape:rounded-xl! phone-landscape:text-sm! ${
            childTouchZone ? 'min-h-[72px] sm:min-h-[84px]' : 'min-h-[64px]'
          } ${
            feedback.diceMode === 'double'
              ? 'bg-[#0284C7] hover:bg-[#0369A1]'
              : 'bg-[#D97706] hover:bg-[#B45309]'
          }`}
        >
          {feedback.diceMode === 'double' ? (
            <Sparkles className="h-6 w-6 shrink-0" aria-hidden="true" />
          ) : (
            <Dices className="h-6 w-6 shrink-0" aria-hidden="true" />
          )}
          <span>
            {feedback.diceMode === 'double'
              ? 'LEMPAR DADU GANDA!'
              : feedback.diceMode === 'small'
                ? 'LEMPAR DADU USAHA (1–3)!'
                : 'LEMPAR DADU!'}
          </span>
        </button>
      )}
    </div>
  );
};
