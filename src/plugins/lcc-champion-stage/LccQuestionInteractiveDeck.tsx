import React, {useEffect, useMemo, useState} from 'react';
import {
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import {
  MathTextRenderer,
  isMultiSelectMcq,
  type UniversalQuestionItem,
} from '../../sdk';
import {
  formatLccCorrectAnswerSummary,
  type AnswerMethod,
  type LccScreenAnswerSubmission,
} from './engine';
import {deterministicShuffle} from './multiPackLoader';

export interface LccQuestionInteractiveDeckProps {
  question: UniversalQuestionItem;
  questionInstanceKey: string;
  answerMethod: AnswerMethod;
  keyRevealed: boolean;
  canTechnicalReset: boolean;
  childTouchZone?: boolean;
  compactLandscape?: boolean;
  onSubmitScreenAnswer: (submission: LccScreenAnswerSubmission) => void;
  onJuryDecision: (isCorrect: boolean) => void;
  onToggleKeyReveal: () => void;
  onResetTechnicalBuzzer: () => void;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'] as const;

/**
 * Interactive answer controls supporting all 5 official LCC question types
 * (`pilihan_ganda` single + multi-select `kunci_ganda`, `boolean`, `pair`,
 * `sequence`, `group`) as well as Projector-Safe Jury Oral Verification.
 */
export const LccQuestionInteractiveDeck: React.FC<
  LccQuestionInteractiveDeckProps
> = ({
  question,
  questionInstanceKey,
  answerMethod,
  keyRevealed,
  canTechnicalReset,
  childTouchZone = false,
  compactLandscape = false,
  onSubmitScreenAnswer,
  onJuryDecision,
  onToggleKeyReveal,
  onResetTechnicalBuzzer,
}) => {
  // Multi-select MCQ state
  const [selectedMcqMulti, setSelectedMcqMulti] = useState<string[]>([]);

  // Pair matching state
  const [activeLeftPair, setActiveLeftPair] = useState<string | null>(null);
  const [pairedMap, setPairedMap] = useState<Record<string, string>>({});

  // Sequence ordering state
  const [orderedSequence, setOrderedSequence] = useState<string[]>([]);

  // Group classification state
  const [selectedGroupItem, setSelectedGroupItem] = useState<string | null>(
    null,
  );
  const [groupAssignments, setGroupAssignments] = useState<
    Record<string, string>
  >({});

  // Reset interactive states cleanly whenever the active question changes
  useEffect(() => {
    setSelectedMcqMulti([]);
    setActiveLeftPair(null);
    setPairedMap({});
    setOrderedSequence([]);
    setSelectedGroupItem(null);
    setGroupAssignments({});
  }, [questionInstanceKey]);

  const shuffledPairRight = useMemo(() => {
    if (question.tipe !== 'pair') return [];
    return deterministicShuffle(
      question.pasangan.map((p) => p.kanan),
      `${questionInstanceKey}:pair_right`,
    );
  }, [question, questionInstanceKey]);

  const shuffledSequencePool = useMemo(() => {
    if (question.tipe !== 'sequence') return [];
    return deterministicShuffle(
      question.urutan,
      `${questionInstanceKey}:sequence_pool`,
    );
  }, [question, questionInstanceKey]);

  const shuffledGroupItems = useMemo(() => {
    if (question.tipe !== 'group') return [];
    return deterministicShuffle(
      question.item_kategori.map((entry) => entry.teks),
      `${questionInstanceKey}:group_items`,
    );
  }, [question, questionInstanceKey]);

  // =========================================================================
  // 1. PROJECTOR-SAFE JURY ORAL VERIFICATION MODE
  // =========================================================================
  if (answerMethod === 'jury_oral') {
    const answerSummary = formatLccCorrectAnswerSummary(question);
    return (
      <div className="flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/12 bg-white/5 px-3 py-2">
          <button
            type="button"
            onClick={onToggleKeyReveal}
            className="flex min-h-[38px] items-center gap-2 rounded-lg border border-[#F59E0B]/40 bg-[#F59E0B]/15 px-3 text-xs font-extrabold text-[#FDE68A] hover:bg-[#F59E0B]/25"
          >
            {keyRevealed ? (
              <>
                <EyeOff className="h-4 w-4 shrink-0" />
                <span>Sembunyikan Kunci</span>
              </>
            ) : (
              <>
                <Eye className="h-4 w-4 shrink-0" />
                <span>Buka Kunci Jawaban (Juri)</span>
              </>
            )}
          </button>

          {canTechnicalReset && (
            <button
              type="button"
              onClick={onResetTechnicalBuzzer}
              className="flex min-h-[38px] items-center gap-1.5 rounded-lg border border-sky-400/35 bg-sky-500/15 px-3 text-xs font-bold text-sky-200 hover:bg-sky-500/25"
              title="Batalkan bel salah pencet tanpa penalti (Tombol X)"
            >
              <RotateCcw className="h-3.5 w-3.5 shrink-0" />
              <span>Reset Bel Teknis [X]</span>
            </button>
          )}
        </div>

        {keyRevealed && (
          <div className="rounded-xl border border-emerald-400/35 bg-emerald-950/60 px-3.5 py-2.5 text-sm text-emerald-100">
            <span className="text-[11px] font-extrabold tracking-wider text-emerald-300 uppercase">
              Kunci Jawaban Resmi
            </span>
            <div className="mt-1 font-bold text-white">
              <MathTextRenderer text={answerSummary} />
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => onJuryDecision(true)}
            className={`flex items-center justify-center gap-2 rounded-2xl border-2 border-emerald-400/70 bg-emerald-600 font-extrabold text-white shadow-lg transition-transform active:scale-[0.98] hover:bg-emerald-500 ${
              childTouchZone
                ? 'min-h-[76px] text-lg'
                : compactLandscape
                  ? 'min-h-[52px] text-sm'
                  : 'min-h-[60px] text-base'
            }`}
          >
            <CheckCircle2 className="h-5 w-5 shrink-0" />
            <span>BENAR [Y]</span>
          </button>
          <button
            type="button"
            onClick={() => onJuryDecision(false)}
            className={`flex items-center justify-center gap-2 rounded-2xl border-2 border-rose-400/70 bg-rose-600/90 font-extrabold text-white shadow-lg transition-transform active:scale-[0.98] hover:bg-rose-500 ${
              childTouchZone
                ? 'min-h-[76px] text-lg'
                : compactLandscape
                  ? 'min-h-[52px] text-sm'
                  : 'min-h-[60px] text-base'
            }`}
          >
            <XCircle className="h-5 w-5 shrink-0" />
            <span>SALAH [N]</span>
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 2. SCREEN CLICK MODE — ALL 5 OFFICIAL QUESTION TYPES
  // =========================================================================
  const btnMinH = childTouchZone
    ? 'min-h-[68px]'
    : compactLandscape
      ? 'min-h-[44px]'
      : 'min-h-[52px]';

  // 2A. PILIHAN GANDA (Single & Multi-Select `kunci_ganda`)
  if (question.tipe === 'pilihan_ganda') {
    const multi = isMultiSelectMcq(question);
    return (
      <div className="flex flex-col gap-2">
        {multi && (
          <div className="flex items-center justify-between text-xs font-bold text-[#FDE68A]">
            <span>Pilih semua jawaban yang benar (Multi-Pilihan)</span>
            <span>{selectedMcqMulti.length} dipilih</span>
          </div>
        )}
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {question.opsi.map((opt, idx) => {
            const letter = OPTION_LETTERS[idx] ?? String(idx + 1);
            const isSelected = multi && selectedMcqMulti.includes(opt);
            return (
              <button
                key={`${idx}-${opt}`}
                type="button"
                onClick={() => {
                  if (multi) {
                    setSelectedMcqMulti((prev) =>
                      prev.includes(opt)
                        ? prev.filter((item) => item !== opt)
                        : [...prev, opt],
                    );
                  } else {
                    onSubmitScreenAnswer({
                      tipe: 'pilihan_ganda',
                      selectedOption: opt,
                    });
                  }
                }}
                className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition-all active:scale-[0.99] ${btnMinH} ${
                  isSelected
                    ? 'border-[#22D3EE] bg-[#22D3EE]/20 text-white'
                    : 'border-white/15 bg-[#0D1C38] text-slate-100 hover:border-[#22D3EE]/60 hover:bg-[#13284D]'
                }`}
              >
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-black ${
                    isSelected
                      ? 'bg-[#22D3EE] text-[#051020]'
                      : 'bg-white/10 text-[#FDE68A]'
                  }`}
                >
                  {isSelected ? <Check className="h-4 w-4" /> : letter}
                </span>
                <span className="min-w-0 flex-1 text-xs font-bold leading-snug sm:text-sm">
                  <MathTextRenderer text={opt} />
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          {multi && (
            <button
              type="button"
              disabled={selectedMcqMulti.length === 0}
              onClick={() =>
                onSubmitScreenAnswer({
                  tipe: 'pilihan_ganda',
                  selectedOption: selectedMcqMulti[0] ?? '',
                  selectedOptions: selectedMcqMulti,
                })
              }
              className="min-h-[44px] flex-1 rounded-xl bg-[#22D3EE] px-4 text-xs font-black text-[#051020] disabled:opacity-40"
            >
              Kirim {selectedMcqMulti.length} Jawaban Terpilih
            </button>
          )}
          {canTechnicalReset && (
            <button
              type="button"
              onClick={onResetTechnicalBuzzer}
              className="flex min-h-[36px] items-center gap-1.5 rounded-lg border border-sky-400/35 bg-sky-500/15 px-3 text-xs font-bold text-sky-200 hover:bg-sky-500/25"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Bel Teknis [X]</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  // 2B. BOOLEAN (Benar / Salah)
  if (question.tipe === 'boolean') {
    const labelTrue = question.label_benar?.trim() || 'Benar';
    const labelFalse = question.label_salah?.trim() || 'Salah';
    const choices = [
      {val: labelTrue, keyHint: 'A', tone: 'emerald'},
      {val: labelFalse, keyHint: 'B', tone: 'rose'},
    ];
    return (
      <div className="flex flex-col gap-2">
        <div className="grid grid-cols-2 gap-2.5">
          {choices.map((c) => (
            <button
              key={c.val}
              type="button"
              onClick={() =>
                onSubmitScreenAnswer({tipe: 'boolean', selectedValue: c.val})
              }
              className={`flex items-center justify-center gap-2 rounded-2xl border-2 font-extrabold text-white transition-transform active:scale-[0.98] ${
                childTouchZone
                  ? 'min-h-[76px] text-lg'
                  : compactLandscape
                    ? 'min-h-[52px] text-sm'
                    : 'min-h-[60px] text-base'
              } ${
                c.tone === 'emerald'
                  ? 'border-emerald-400/60 bg-emerald-600/85 hover:bg-emerald-500'
                  : 'border-rose-400/60 bg-rose-600/85 hover:bg-rose-500'
              }`}
            >
              <span>{c.val}</span>
            </button>
          ))}
        </div>
        {canTechnicalReset && (
          <button
            type="button"
            onClick={onResetTechnicalBuzzer}
            className="self-end flex min-h-[36px] items-center gap-1.5 rounded-lg border border-sky-400/35 bg-sky-500/15 px-3 text-xs font-bold text-sky-200 hover:bg-sky-500/25"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset Bel Teknis [X]</span>
          </button>
        )}
      </div>
    );
  }

  // 2C. PAIR (Menjodohkan)
  if (question.tipe === 'pair') {
    const leftItems = question.pasangan.map((p) => p.kiri);
    const matchedCount = Object.keys(pairedMap).length;
    const allMatched = matchedCount === leftItems.length;

    return (
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between text-xs font-semibold text-slate-300">
          <span>
            Ketuk item kiri lalu jodohkan dengan pasangan kanan ({matchedCount}/
            {leftItems.length})
          </span>
          {matchedCount > 0 && (
            <button
              type="button"
              onClick={() => {
                setPairedMap({});
                setActiveLeftPair(null);
              }}
              className="text-xs font-bold text-sky-300 hover:underline"
            >
              Ulangi
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="flex flex-col gap-1.5">
            {leftItems.map((leftText, idx) => {
              const isPicked = activeLeftPair === leftText;
              const isMatched = Boolean(pairedMap[leftText]);
              return (
                <button
                  key={`left-${idx}`}
                  type="button"
                  onClick={() => setActiveLeftPair(leftText)}
                  className={`flex min-h-[42px] items-center gap-2 rounded-xl border px-2.5 py-1.5 text-left text-xs font-bold ${
                    isPicked
                      ? 'border-[#F59E0B] bg-[#F59E0B]/20 text-white'
                      : isMatched
                        ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-100'
                        : 'border-white/15 bg-[#0D1C38] text-slate-100 hover:border-white/35'
                  }`}
                >
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-white/15 text-[11px] font-black text-white">
                    {idx + 1}
                  </span>
                  <span className="min-w-0 flex-1 leading-snug">
                    <MathTextRenderer text={leftText} />
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col gap-1.5">
            {shuffledPairRight.map((rightText, idx) => {
              const matchedLeftIdx = leftItems.findIndex(
                (l) => pairedMap[l] === rightText,
              );
              const isTaken = matchedLeftIdx >= 0;
              return (
                <button
                  key={`right-${idx}`}
                  type="button"
                  disabled={!activeLeftPair && !isTaken}
                  onClick={() => {
                    if (activeLeftPair) {
                      setPairedMap((prev) => {
                        const next = {...prev};
                        // Free any previous owner of this right item
                        for (const k of Object.keys(next)) {
                          if (next[k] === rightText) delete next[k];
                        }
                        next[activeLeftPair] = rightText;
                        return next;
                      });
                      setActiveLeftPair(null);
                    }
                  }}
                  className={`flex min-h-[42px] items-center justify-between gap-2 rounded-xl border px-2.5 py-1.5 text-left text-xs font-bold ${
                    isTaken
                      ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-100'
                      : activeLeftPair
                        ? 'border-[#22D3EE]/55 bg-[#102647] text-white hover:bg-[#173663]'
                        : 'border-white/10 bg-white/5 text-slate-400'
                  }`}
                >
                  <span className="min-w-0 flex-1 leading-snug">
                    <MathTextRenderer text={rightText} />
                  </span>
                  {isTaken && (
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-emerald-500 text-[11px] font-black text-[#041C12]">
                      {matchedLeftIdx + 1}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={!allMatched}
            onClick={() =>
              onSubmitScreenAnswer({
                tipe: 'pair',
                pairs: leftItems.map((kiri) => ({
                  kiri,
                  kanan: pairedMap[kiri] ?? '',
                })),
              })
            }
            className="min-h-[44px] flex-1 rounded-xl bg-[#22D3EE] px-4 text-xs font-black text-[#051020] disabled:opacity-40"
          >
            Kirim Pasangan ({matchedCount}/{leftItems.length})
          </button>
          {canTechnicalReset && (
            <button
              type="button"
              onClick={onResetTechnicalBuzzer}
              className="flex min-h-[44px] items-center gap-1 rounded-xl border border-sky-400/35 bg-sky-500/15 px-3 text-xs font-bold text-sky-200"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  // 2D. SEQUENCE (Urutan Langkah)
  if (question.tipe === 'sequence') {
    const remaining = shuffledSequencePool.filter(
      (item) => !orderedSequence.includes(item),
    );
    const isComplete = orderedSequence.length === question.urutan.length;
    return (
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between text-xs font-semibold text-slate-300">
          <span>
            Ketuk langkah secara berurutan ({orderedSequence.length}/
            {question.urutan.length})
          </span>
          {orderedSequence.length > 0 && (
            <button
              type="button"
              onClick={() => setOrderedSequence([])}
              className="text-xs font-bold text-sky-300 hover:underline"
            >
              Reset Urutan
            </button>
          )}
        </div>

        {orderedSequence.length > 0 && (
          <div className="flex flex-wrap gap-1.5 rounded-xl border border-emerald-400/30 bg-emerald-950/40 p-2">
            {orderedSequence.map((step, idx) => (
              <button
                key={`seq-picked-${idx}`}
                type="button"
                onClick={() =>
                  setOrderedSequence((prev) => prev.filter((_, i) => i !== idx))
                }
                className="flex items-center gap-1.5 rounded-lg bg-emerald-500/25 px-2.5 py-1 text-xs font-bold text-emerald-100 hover:bg-emerald-500/40"
              >
                <span className="font-mono font-black text-emerald-300">
                  {idx + 1}.
                </span>
                <MathTextRenderer text={step} />
              </button>
            ))}
          </div>
        )}

        <div className="flex flex-wrap gap-1.5">
          {remaining.map((step, idx) => (
            <button
              key={`seq-rem-${idx}`}
              type="button"
              onClick={() => setOrderedSequence((prev) => [...prev, step])}
              className="min-h-[40px] rounded-xl border border-white/15 bg-[#0D1C38] px-3 py-1.5 text-xs font-bold text-white hover:border-[#22D3EE]"
            >
              <MathTextRenderer text={step} />
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={!isComplete}
            onClick={() =>
              onSubmitScreenAnswer({
                tipe: 'sequence',
                orderedItems: orderedSequence,
              })
            }
            className="min-h-[44px] flex-1 rounded-xl bg-[#22D3EE] px-4 text-xs font-black text-[#051020] disabled:opacity-40"
          >
            Kirim Urutan ({orderedSequence.length}/{question.urutan.length})
          </button>
          {canTechnicalReset && (
            <button
              type="button"
              onClick={onResetTechnicalBuzzer}
              className="flex min-h-[44px] items-center gap-1 rounded-xl border border-sky-400/35 bg-sky-500/15 px-3 text-xs font-bold text-sky-200"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  // 2E. GROUP (Klasifikasi Kategori)
  if (question.tipe === 'group') {
    const assignedCount = Object.keys(groupAssignments).length;
    const totalCount = shuffledGroupItems.length;
    const allAssigned = assignedCount === totalCount;
    const unassigned = shuffledGroupItems.filter((it) => !groupAssignments[it]);

    return (
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between text-xs font-semibold text-slate-300">
          <span>
            Pilih item lalu ketuk kotak kategori tujuan ({assignedCount}/
            {totalCount})
          </span>
          {assignedCount > 0 && (
            <button
              type="button"
              onClick={() => {
                setGroupAssignments({});
                setSelectedGroupItem(null);
              }}
              className="text-xs font-bold text-sky-300 hover:underline"
            >
              Ulangi
            </button>
          )}
        </div>

        {unassigned.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {unassigned.map((itemText, idx) => {
              const active = selectedGroupItem === itemText;
              return (
                <button
                  key={`grp-item-${idx}`}
                  type="button"
                  onClick={() => setSelectedGroupItem(itemText)}
                  className={`min-h-[38px] rounded-xl border px-3 py-1 text-xs font-bold ${
                    active
                      ? 'border-[#F59E0B] bg-[#F59E0B]/25 text-white'
                      : 'border-white/15 bg-[#0D1C38] text-slate-100 hover:border-white/35'
                  }`}
                >
                  <MathTextRenderer text={itemText} />
                </button>
              );
            })}
          </div>
        )}

        <div className="grid grid-cols-2 gap-2">
          {question.kategori.map((cat) => {
            const members = shuffledGroupItems.filter(
              (it) => groupAssignments[it] === cat,
            );
            return (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  const targetItem = selectedGroupItem ?? unassigned[0] ?? null;
                  if (!targetItem) return;
                  setGroupAssignments((prev) => ({...prev, [targetItem]: cat}));
                  setSelectedGroupItem(null);
                }}
                className={`flex min-h-[58px] flex-col items-start rounded-xl border p-2 text-left transition-colors ${
                  selectedGroupItem
                    ? 'border-[#22D3EE] bg-[#102647] hover:bg-[#173663]'
                    : 'border-white/15 bg-white/5 hover:border-white/30'
                }`}
              >
                <span className="text-[11px] font-extrabold tracking-wide text-[#FDE68A] uppercase">
                  {cat}
                </span>
                <div className="mt-1 flex flex-wrap gap-1 text-[11px] text-slate-200">
                  {members.length === 0 ? (
                    <span className="text-slate-400">Ketuk untuk taruh</span>
                  ) : (
                    members.map((m) => (
                      <span
                        key={m}
                        className="rounded bg-white/15 px-1.5 py-0.5 font-semibold text-white"
                      >
                        {m}
                      </span>
                    ))
                  )}
                </div>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={!allAssigned}
            onClick={() =>
              onSubmitScreenAnswer({
                tipe: 'group',
                assignments: groupAssignments,
              })
            }
            className="min-h-[44px] flex-1 rounded-xl bg-[#22D3EE] px-4 text-xs font-black text-[#051020] disabled:opacity-40"
          >
            Kirim Klasifikasi ({assignedCount}/{totalCount})
          </button>
          {canTechnicalReset && (
            <button
              type="button"
              onClick={onResetTechnicalBuzzer}
              className="flex min-h-[44px] items-center gap-1 rounded-xl border border-sky-400/35 bg-sky-500/15 px-3 text-xs font-bold text-sky-200"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  return null;
};
