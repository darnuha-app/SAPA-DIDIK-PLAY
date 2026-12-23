import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  Link2,
  RefreshCw,
  Rocket,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  AudioSpeakerButton,
  MathTextRenderer,
  VisualMediaRenderer,
  createSeededRng,
  type CompanionAudioTriggerPayload,
} from '../../sdk';
import type {
  SkyAnswerOutcome,
  SkyAnswerSubmission,
  SkyQuestion,
} from './engine';

export interface SkyQuestionModalProps {
  question: SkyQuestion;
  questionNumber: number;
  biomeName: string;
  altitudeM: number;
  stamina?: number;
  checkpointSummit: number | null;
  checkpointGateTotal?: number;
  checkpointGateRemaining?: number;
  isFinalSummitGate?: boolean;
  childTouchZone: boolean;
  isOnline: boolean;
  onlineSecondsLeft?: number | null;
  rivalStatusText?: string | null;
  companionSpeakerActive?: boolean;
  onCompanionAudioDispatch?: (
    payload: CompanionAudioTriggerPayload,
  ) => Promise<boolean>;
  onSubmitAnswer: (submission: SkyAnswerSubmission) => SkyAnswerOutcome;
  onContinueClimb: () => void;
}

function deterministicShuffle<T>(items: readonly T[], seedKey: string): T[] {
  const arr = [...items];
  const rng = createSeededRng(seedKey);
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

export const SkyQuestionModal: React.FC<SkyQuestionModalProps> = ({
  question,
  questionNumber,
  biomeName,
  altitudeM,
  stamina,
  checkpointSummit,
  checkpointGateTotal = 0,
  checkpointGateRemaining = 0,
  isFinalSummitGate = false,
  childTouchZone,
  isOnline,
  onlineSecondsLeft = null,
  rivalStatusText = null,
  companionSpeakerActive,
  onCompanionAudioDispatch,
  onSubmitAnswer,
  onContinueClimb,
}) => {
  const [outcome, setOutcome] = useState<SkyAnswerOutcome | null>(null);

  // State for pilihan_ganda / boolean
  const [selectedTexts, setSelectedTexts] = useState<string[]>([]);

  // State for group
  const [activeGroupItem, setActiveGroupItem] = useState<string | null>(null);
  const [groupAssignments, setGroupAssignments] = useState<Record<string, string>>({});

  // State for pair
  const [activePairLeft, setActivePairLeft] = useState<string | null>(null);
  const [pairMap, setPairMap] = useState<Record<string, string>>({});

  // State for sequence
  const [sequenceOrder, setSequenceOrder] = useState<string[]>([]);

  const shuffledGroupItems = useMemo(
    () =>
      deterministicShuffle(
        question.groupEntries.map((e) => e.teks),
        `sky_grp_${question.id}`,
      ),
    [question.groupEntries, question.id],
  );

  const shuffledPairRights = useMemo(
    () =>
      deterministicShuffle(
        question.pairEntries.map((p) => p.kanan),
        `sky_pair_${question.id}`,
      ),
    [question.id, question.pairEntries],
  );

  // Reset per-question interactive state cleanly
  useEffect(() => {
    setOutcome(null);
    setSelectedTexts([]);
    setActiveGroupItem(shuffledGroupItems[0] ?? null);
    setGroupAssignments({});
    setActivePairLeft(question.pairEntries[0]?.kiri ?? null);
    setPairMap({});
    if (question.sourceType === 'sequence') {
      let shuf = deterministicShuffle(
        question.sequenceSteps,
        `sky_seq_${question.id}`,
      );
      // Avoid already-solved initial order when possible
      if (
        shuf.length > 1 &&
        shuf.every((v, idx) => v === question.sequenceSteps[idx])
      ) {
        shuf = [shuf[1], shuf[0], ...shuf.slice(2)];
      }
      setSequenceOrder(shuf);
    } else {
      setSequenceOrder([]);
    }
  }, [question, shuffledGroupItems]);

  const handleChoiceClick = useCallback(
    (text: string) => {
      if (outcome?.isCorrect) return;
      if (outcome && !outcome.isCorrect) {
        setOutcome(null);
      }

      if (question.isMultiSelect) {
        setSelectedTexts((prev) =>
          prev.includes(text)
            ? prev.filter((item) => item !== text)
            : [...prev, text],
        );
        return;
      }

      setSelectedTexts([text]);
      const res = onSubmitAnswer({kind: 'choice', selectedTexts: [text]});
      setOutcome(res);
    },
    [onSubmitAnswer, outcome, question.isMultiSelect],
  );

  const handleCheckComposite = useCallback(() => {
    if (outcome?.isCorrect) return;
    if (question.sourceType === 'pilihan_ganda') {
      if (selectedTexts.length === 0) return;
      setOutcome(onSubmitAnswer({kind: 'choice', selectedTexts}));
      return;
    }
    if (question.sourceType === 'group') {
      setOutcome(onSubmitAnswer({kind: 'group', assignments: groupAssignments}));
      return;
    }
    if (question.sourceType === 'pair') {
      setOutcome(onSubmitAnswer({kind: 'pair', pairs: pairMap}));
      return;
    }
    if (question.sourceType === 'sequence') {
      setOutcome(onSubmitAnswer({kind: 'sequence', order: sequenceOrder}));
    }
  }, [
    groupAssignments,
    onSubmitAnswer,
    outcome?.isCorrect,
    pairMap,
    question.sourceType,
    selectedTexts,
    sequenceOrder,
  ]);

  const handleRetry = useCallback(() => {
    setOutcome(null);
    if (question.sourceType === 'pilihan_ganda' || question.sourceType === 'boolean') {
      setSelectedTexts([]);
    }
  }, [question.sourceType]);

  // Keyboard shortcuts 1-4 (for choice/boolean) + Enter/Space to continue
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
          onContinueClimb();
        }
        return;
      }

      if (
        question.sourceType === 'pilihan_ganda' ||
        question.sourceType === 'boolean'
      ) {
        const idx = Number(e.key) - 1;
        if (Number.isInteger(idx) && idx >= 0 && idx < question.options.length) {
          e.preventDefault();
          handleChoiceClick(question.options[idx]);
          return;
        }
      }

      if (e.key === 'Enter') {
        e.preventDefault();
        handleCheckComposite();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleCheckComposite,
    handleChoiceClick,
    onContinueClimb,
    outcome?.isCorrect,
    question.options,
    question.sourceType,
  ]);

  const moveSequenceStep = (index: number, delta: -1 | 1) => {
    if (outcome?.isCorrect) return;
    if (outcome && !outcome.isCorrect) setOutcome(null);
    const target = index + delta;
    if (target < 0 || target >= sequenceOrder.length) return;
    setSequenceOrder((prev) => {
      const next = [...prev];
      const tmp = next[index];
      next[index] = next[target];
      next[target] = tmp;
      return next;
    });
  };

  const visualType = question.visualType ?? 'none';
  const visualContent = question.visualContent?.trim() ?? '';
  const hasVisual = visualType !== 'none' && visualContent.length > 0;
  const hasAudio =
    Boolean(question.enableTts) ||
    (question.audioType && question.audioType !== 'none');

  const allGroupsAssigned =
    question.sourceType === 'group' &&
    question.groupEntries.every((e) => Boolean(groupAssignments[e.teks]));
  const allPairsMatched =
    question.sourceType === 'pair' &&
    question.pairEntries.every((p) => Boolean(pairMap[p.kiri]));

  const effectiveGateTotal = Math.max(1, checkpointGateTotal || 1);
  const effectiveGateRemaining = Math.max(
    0,
    outcome?.isCorrect ? outcome.checkpointGateRemaining : checkpointGateRemaining,
  );
  const gateCurrentStep = Math.min(
    effectiveGateTotal,
    effectiveGateTotal - effectiveGateRemaining + (outcome?.isCorrect ? 0 : 1),
  );

  return (
    <div
      data-testid="sky-question-modal"
      className="absolute inset-0 z-25 flex items-center justify-center bg-[#0F172A]/82 p-2.5 sm:p-4 phone-landscape:p-1.5!"
    >
      <div className="flex max-h-[88dvh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border-2 border-[#38BDF8]/70 bg-white shadow-2xl phone-landscape:max-h-[86dvh]! phone-landscape:rounded-2xl!">
        {/* Top Modal Header */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2.5 phone-landscape:px-3! phone-landscape:py-1.5!">
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-[#334155]">
            <span
              data-testid="sky-modal-badge"
              className={`inline-flex items-center gap-1 font-black ${
                checkpointSummit !== null ? 'text-[#B45309]' : 'text-[#0369A1]'
              }`}
            >
              <Zap className="h-3.5 w-3.5 text-[#F59E0B]" />
              {checkpointSummit !== null
                ? `${isFinalSummitGate ? '👑 Gerbang Puncak Final' : `🛡️ Gerbang Pos ${checkpointSummit}`} · Soal ${gateCurrentStep}/${effectiveGateTotal}`
                : `⚡ Isi Stamina Sayap${typeof stamina === 'number' ? ` (${stamina}%)` : ''}`}
            </span>
            <span aria-hidden="true">·</span>
            <span>Soal #{questionNumber}</span>
            <span aria-hidden="true">·</span>
            <span className="hidden sm:inline">{biomeName}</span>
            <span className="tabular-nums text-[#0284C7]">
              ({Math.round(altitudeM)}m)
            </span>
            {rivalStatusText && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[11px] font-extrabold text-[#6D28D9]">
                  {rivalStatusText}
                </span>
              </>
            )}
            {onlineSecondsLeft !== null && (
              <>
                <span aria-hidden="true">·</span>
                <span
                  data-testid="sky-online-timer"
                  className={`font-black tabular-nums ${
                    onlineSecondsLeft <= 5 ? 'text-[#DC2626]' : 'text-[#0369A1]'
                  }`}
                >
                  {onlineSecondsLeft} dtk
                </span>
              </>
            )}
          </div>

          {hasAudio && (
            <AudioSpeakerButton
              questionId={question.id}
              audioType={question.audioType}
              audioContent={question.audioContent}
              enableTts={question.enableTts}
              textToSpeak={question.prompt}
              isOnline={isOnline}
              ifpSize={false}
              iconOnly={true}
              companionModeActive={companionSpeakerActive}
              onCompanionDispatch={onCompanionAudioDispatch}
              label="Bacakan Soal"
            />
          )}
        </div>

        {/* 2-Column Horizontal Body on Landscape & Tablet+; Stacked on narrow Portrait */}
        <div className="grid min-h-0 flex-1 grid-cols-1 divide-y divide-[#E2E8F0] overflow-hidden md:grid-cols-12 md:divide-x md:divide-y-0 phone-landscape:grid-cols-12! phone-landscape:divide-x! phone-landscape:divide-y-0!">
          {/* Left Column (46% -> 5 cols): Prompt + Stimulus Image */}
          <div className="flex min-h-0 flex-col justify-center gap-3 overflow-y-auto p-4 md:col-span-5 phone-landscape:col-span-5! phone-landscape:gap-2! phone-landscape:p-3!">
            {hasVisual && (
              <div className="flex shrink-0 items-center justify-center phone-landscape:max-h-24! phone-landscape:overflow-hidden!">
                <VisualMediaRenderer
                  visualType={visualType}
                  visualContent={visualContent}
                  isOnline={isOnline}
                  size="md"
                />
              </div>
            )}
            <div className="text-base font-extrabold leading-snug text-[#0F172A] sm:text-lg phone-landscape:text-sm!">
              <MathTextRenderer text={question.prompt} />
            </div>
            {question.isMultiSelect && (
              <div className="text-xs font-bold text-[#0369A1]">
                Pilih semua jawaban yang benar lalu tekan Periksa Jawaban.
              </div>
            )}
          </div>

          {/* Right Column (54% -> 7 cols): Interactive Answer Area (independent scroll) */}
          <div className="flex min-h-0 flex-col justify-between gap-2.5 overflow-y-auto p-4 md:col-span-7 phone-landscape:col-span-7! phone-landscape:gap-2! phone-landscape:p-3!">
            {/* Type 1 & 2: Pilihan Ganda & Boolean */}
            {(question.sourceType === 'pilihan_ganda' ||
              question.sourceType === 'boolean') && (
              <div className="space-y-2">
                <div
                  className={`grid gap-2 phone-landscape:gap-1.5! ${
                    question.options.length <= 4 &&
                    question.options.every((o) => o.length <= 48)
                      ? 'grid-cols-1 sm:grid-cols-2 phone-landscape:grid-cols-2!'
                      : 'grid-cols-1'
                  }`}
                >
                  {question.options.map((optText, idx) => {
                    const isSelected = selectedTexts.includes(optText);
                    const isKey = question.correctOptions.includes(optText);
                    let cls =
                      'border-[#CBD5E1] bg-[#F8FAFC] text-[#0F172A] hover:border-[#0EA5E9] hover:bg-[#F0F9FF]';
                    if (outcome?.isCorrect && isKey) {
                      cls = 'border-[#16A34A] bg-[#DCFCE7] text-[#14532D]';
                    } else if (outcome && !outcome.isCorrect && isSelected) {
                      cls = 'border-[#EA580C] bg-[#FFEDD5] text-[#7C2D12]';
                    } else if (isSelected) {
                      cls = 'border-[#0284C7] bg-[#E0F2FE] text-[#0C4A6E]';
                    }

                    return (
                      <button
                        key={`${optText}-${idx}`}
                        type="button"
                        data-testid={`sky-option-${idx}`}
                        onClick={() => handleChoiceClick(optText)}
                        className={`flex items-center gap-2.5 rounded-xl border-2 px-3 py-2 text-left transition active:scale-[0.99] ${
                          childTouchZone
                            ? 'min-h-[52px] phone-landscape:min-h-[40px]!'
                            : 'min-h-[44px] phone-landscape:min-h-[38px]!'
                        } ${cls}`}
                      >
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-white text-xs font-black text-[#0F172A] shadow-2xs">
                          {OPTION_LETTERS[idx] ?? idx + 1}
                        </span>
                        <span className="min-w-0 flex-1 text-xs font-bold sm:text-sm phone-landscape:text-xs!">
                          <MathTextRenderer text={optText} />
                        </span>
                      </button>
                    );
                  })}
                </div>

                {question.isMultiSelect && !outcome?.isCorrect && (
                  <button
                    type="button"
                    disabled={selectedTexts.length === 0}
                    onClick={handleCheckComposite}
                    className="w-full rounded-xl bg-[#0284C7] py-2 text-xs font-black text-white hover:bg-[#0369A1] disabled:bg-[#94A3B8] sm:text-sm"
                  >
                    Periksa Jawaban ({selectedTexts.length} dipilih)
                  </button>
                )}
              </div>
            )}

            {/* Type 3: Group Classification */}
            {question.sourceType === 'group' && (
              <div className="space-y-2.5">
                <div className="text-xs font-bold text-[#475569]">
                  Ketuk item lalu pilih kategorinya:
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {shuffledGroupItems.map((itemText) => {
                    const assignedCat = groupAssignments[itemText];
                    const isActive = activeGroupItem === itemText;
                    return (
                      <button
                        key={itemText}
                        type="button"
                        onClick={() => {
                          if (outcome?.isCorrect) return;
                          if (outcome && !outcome.isCorrect) setOutcome(null);
                          setActiveGroupItem(itemText);
                        }}
                        className={`rounded-xl border px-2.5 py-1.5 text-xs font-bold transition ${
                          isActive
                            ? 'border-[#0284C7] bg-[#0284C7] text-white'
                            : assignedCat
                              ? 'border-[#86EFAC] bg-[#F0FDF4] text-[#166534]'
                              : 'border-[#CBD5E1] bg-white text-[#0F172A]'
                        }`}
                      >
                        <MathTextRenderer text={itemText} />
                        {assignedCat ? ` → ${assignedCat}` : ''}
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {question.categories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => {
                        if (!activeGroupItem || outcome?.isCorrect) return;
                        if (outcome && !outcome.isCorrect) setOutcome(null);
                        const next = {...groupAssignments, [activeGroupItem]: cat};
                        setGroupAssignments(next);
                        const nextUnassigned = shuffledGroupItems.find(
                          (item) => !next[item],
                        );
                        if (nextUnassigned) setActiveGroupItem(nextUnassigned);
                      }}
                      className="rounded-xl border-2 border-dashed border-[#0284C7]/50 bg-[#F0F9FF] px-3 py-2 text-left text-xs font-black text-[#0369A1] hover:bg-[#E0F2FE]"
                    >
                      <div>Kelompok: {cat}</div>
                      <div className="mt-0.5 text-[11px] font-semibold text-[#475569]">
                        {shuffledGroupItems
                          .filter((it) => groupAssignments[it] === cat)
                          .join(', ') || 'Ketuk untuk masukkan'}
                      </div>
                    </button>
                  ))}
                </div>

                {!outcome?.isCorrect && (
                  <button
                    type="button"
                    disabled={!allGroupsAssigned}
                    onClick={handleCheckComposite}
                    className="w-full rounded-xl bg-[#0284C7] py-2 text-xs font-black text-white hover:bg-[#0369A1] disabled:bg-[#94A3B8] sm:text-sm"
                  >
                    Periksa Kelompok
                  </button>
                )}
              </div>
            )}

            {/* Type 4: Tap-to-Pair (Compact for 360px Landscape!) */}
            {question.sourceType === 'pair' && (
              <div className="space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#475569]">
                  <Link2 className="h-3.5 w-3.5 text-[#0284C7]" />
                  <span>Ketuk sisi kiri lalu ketuk pasangannya di kanan:</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {/* Left Column */}
                  <div className="space-y-1.5">
                    {question.pairEntries.map((entry, idx) => {
                      const pairedRight = pairMap[entry.kiri];
                      const isActive = activePairLeft === entry.kiri;
                      return (
                        <button
                          key={entry.kiri}
                          type="button"
                          onClick={() => {
                            if (outcome?.isCorrect) return;
                            if (outcome && !outcome.isCorrect) setOutcome(null);
                            if (isActive && pairedRight) {
                              const copy = {...pairMap};
                              delete copy[entry.kiri];
                              setPairMap(copy);
                            } else {
                              setActivePairLeft(entry.kiri);
                            }
                          }}
                          className={`flex w-full items-center justify-between gap-1.5 rounded-xl border-2 px-2.5 py-1.5 text-left text-xs font-bold transition ${
                            isActive
                              ? 'border-[#0284C7] bg-[#E0F2FE] text-[#0C4A6E]'
                              : pairedRight
                                ? 'border-[#86EFAC] bg-[#F0FDF4] text-[#166534]'
                                : 'border-[#CBD5E1] bg-white text-[#0F172A]'
                          }`}
                        >
                          <span className="truncate">
                            {idx + 1}. <MathTextRenderer text={entry.kiri} />
                          </span>
                          {pairedRight && (
                            <span className="shrink-0 text-[10px] font-black text-[#15803D]">
                              ✓
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {/* Right Column */}
                  <div className="space-y-1.5">
                    {shuffledPairRights.map((rightText, idx) => {
                      const matchedLeft = Object.keys(pairMap).find(
                        (k) => pairMap[k] === rightText,
                      );
                      return (
                        <button
                          key={`${rightText}-${idx}`}
                          type="button"
                          onClick={() => {
                            if (!activePairLeft || outcome?.isCorrect) return;
                            if (outcome && !outcome.isCorrect) setOutcome(null);
                            const next: Record<string, string> = {};
                            for (const [k, v] of Object.entries(pairMap)) {
                              if (v !== rightText) next[k] = v;
                            }
                            next[activePairLeft] = rightText;
                            setPairMap(next);
                            const nextUnpaired = question.pairEntries.find(
                              (e) => !next[e.kiri],
                            );
                            if (nextUnpaired) setActivePairLeft(nextUnpaired.kiri);
                          }}
                          className={`flex w-full items-center justify-between gap-1.5 rounded-xl border-2 px-2.5 py-1.5 text-left text-xs font-bold transition ${
                            matchedLeft
                              ? 'border-[#38BDF8] bg-[#F0F9FF] text-[#0369A1]'
                              : 'border-[#CBD5E1] bg-[#F8FAFC] text-[#0F172A] hover:border-[#0284C7]'
                          }`}
                        >
                          <span className="truncate">
                            <MathTextRenderer text={rightText} />
                          </span>
                          {matchedLeft && (
                            <span className="shrink-0 text-[10px] font-black">
                              ← {question.pairEntries.findIndex((e) => e.kiri === matchedLeft) + 1}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {!outcome?.isCorrect && (
                  <button
                    type="button"
                    disabled={!allPairsMatched}
                    onClick={handleCheckComposite}
                    className="w-full rounded-xl bg-[#0284C7] py-2 text-xs font-black text-white hover:bg-[#0369A1] disabled:bg-[#94A3B8] sm:text-sm"
                  >
                    Periksa Pasangan
                  </button>
                )}
              </div>
            )}

            {/* Type 5: Sequence Orderer */}
            {question.sourceType === 'sequence' && (
              <div className="space-y-2">
                <div className="text-xs font-bold text-[#475569]">
                  Susun urutan dari atas ke bawah:
                </div>
                <div className="space-y-1.5">
                  {sequenceOrder.map((stepText, idx) => (
                    <div
                      key={`${stepText}-${idx}`}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-1.5"
                    >
                      <div className="flex min-w-0 items-center gap-2 text-xs font-bold text-[#0F172A]">
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[#0284C7] text-[11px] font-black text-white tabular-nums">
                          {idx + 1}
                        </span>
                        <span className="truncate">
                          <MathTextRenderer text={stepText} />
                        </span>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          aria-label={`Naikkan langkah ${idx + 1}`}
                          disabled={idx === 0 || Boolean(outcome?.isCorrect)}
                          onClick={() => moveSequenceStep(idx, -1)}
                          className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#E0F2FE] disabled:opacity-40"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Turunkan langkah ${idx + 1}`}
                          disabled={
                            idx === sequenceOrder.length - 1 ||
                            Boolean(outcome?.isCorrect)
                          }
                          onClick={() => moveSequenceStep(idx, 1)}
                          className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#E0F2FE] disabled:opacity-40"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {!outcome?.isCorrect && (
                  <button
                    type="button"
                    onClick={handleCheckComposite}
                    className="w-full rounded-xl bg-[#0284C7] py-2 text-xs font-black text-white hover:bg-[#0369A1] sm:text-sm"
                  >
                    Periksa Urutan
                  </button>
                )}
              </div>
            )}

            {/* Outcome Feedback + Continue CTA */}
            {outcome && (
              <div
                data-testid="sky-question-feedback"
                className={`flex flex-col gap-2 rounded-2xl border-2 p-2.5 sm:flex-row sm:items-center sm:justify-between ${
                  outcome.isCorrect
                    ? 'border-[#86EFAC] bg-[#F0FDF4] text-[#14532D]'
                    : 'border-[#FED7AA] bg-[#FFF7ED] text-[#9A3412]'
                }`}
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs font-black sm:text-sm">
                    {outcome.isCorrect ? (
                      <>
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-[#16A34A]" />
                        <span>
                          Tepat! +{outcome.pointsAwarded} Poin · Stamina 100%
                        </span>
                        {outcome.jetpackAwarded && (
                          <span className="inline-flex items-center gap-1 font-extrabold text-[#B45309]">
                            <Rocket className="h-3.5 w-3.5" />
                            +1 Sayap Roket!
                          </span>
                        )}
                      </>
                    ) : (
                      <>
                        <XCircle className="h-4 w-4 shrink-0 text-[#EA580C]" />
                        <span>
                          {checkpointSummit !== null
                            ? 'Belum tepat — Jawab benar untuk membuka Gerbang Pos ini!'
                            : 'Belum tepat — Coba lagi agar Stamina penuh 100% & Roket!'}
                        </span>
                      </>
                    )}
                  </div>
                  {outcome.isCorrect &&
                    checkpointSummit !== null &&
                    outcome.checkpointGateRemaining > 0 && (
                      <div className="text-[11px] font-bold text-[#0369A1]">
                        Selesaikan {outcome.checkpointGateRemaining} soal lagi untuk membuka gerbang!
                      </div>
                    )}
                  {outcome.pembahasan && (
                    <div className="text-[11px] font-medium opacity-90">
                      <MathTextRenderer text={outcome.pembahasan} />
                    </div>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  {!outcome.isCorrect ? (
                    <>
                      <button
                        type="button"
                        data-testid="sky-question-retry"
                        onClick={handleRetry}
                        className="inline-flex items-center gap-1 rounded-xl bg-[#EA580C] px-3 py-1.5 text-xs font-black text-white shadow-xs hover:bg-[#C2410C]"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        <span>Coba Lagi</span>
                      </button>
                      {checkpointSummit === null && (
                        <button
                          type="button"
                          data-testid="sky-question-emergency-skip"
                          onClick={onContinueClimb}
                          className="inline-flex items-center gap-1 rounded-xl border border-[#FDBA74] bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#9A3412] hover:bg-[#FFEDD5]"
                        >
                          <span>Lewati (30%)</span>
                          <ArrowRight className="h-3 w-3" />
                        </button>
                      )}
                    </>
                  ) : (
                    <button
                      type="button"
                      data-testid="sky-question-continue"
                      onClick={onContinueClimb}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#0284C7] px-3.5 py-1.5 text-xs font-black text-white shadow-xs hover:bg-[#0369A1]"
                    >
                      <span>
                        {outcome.checkpointGateRemaining > 0
                          ? `Soal Gerbang Berikutnya`
                          : isFinalSummitGate && outcome.checkpointCleared
                            ? 'Klaim Singgasana Puncak!'
                            : 'Lanjut Mendaki!'}
                      </span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
