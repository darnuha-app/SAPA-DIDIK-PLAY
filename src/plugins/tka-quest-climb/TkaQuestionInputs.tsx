import React, {useEffect, useState} from 'react';
import {
  Check,
  CheckCircle2,
  CheckSquare,
  Circle,
  Link2,
  ListOrdered,
  RotateCcw,
  Square,
  X,
  XCircle,
} from 'lucide-react';
import {MathTextRenderer} from '../../sdk';
import type {
  TkaBooleanQuestion,
  TkaDraftAnswer,
  TkaGroupQuestion,
  TkaLockedSubItems,
  TkaPairQuestion,
  TkaPgComplexQuestion,
  TkaPgSingleQuestion,
  TkaQuestion,
  TkaSequenceQuestion,
} from './engine';

interface TkaQuestionInputsProps {
  question: TkaQuestion;
  draft: TkaDraftAnswer;
  disabled: boolean;
  showFeedback: boolean;
  childTouchZone: boolean;
  eliminatedOptions?: readonly string[];
  lockedSubItems?: TkaLockedSubItems;
  onChangeDraft: (nextDraft: TkaDraftAnswer) => void;
}

const OPTION_LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

export const TkaQuestionInputs: React.FC<TkaQuestionInputsProps> = ({
  question,
  draft,
  disabled,
  showFeedback,
  childTouchZone,
  eliminatedOptions = [],
  lockedSubItems,
  onChangeDraft,
}) => {
  switch (question.adapterKind) {
    case 'pg_single':
      return (
        <PgSingleInput
          question={question}
          selectedOption={
            draft.kind === 'pg_single' ? draft.selectedOption : null
          }
          disabled={disabled}
          showFeedback={showFeedback}
          childTouchZone={childTouchZone}
          eliminatedOptions={eliminatedOptions}
          onSelect={(opt) =>
            onChangeDraft({kind: 'pg_single', selectedOption: opt})
          }
        />
      );

    case 'pg_complex':
      return (
        <PgComplexInput
          question={question}
          selectedOptions={
            draft.kind === 'pg_complex' ? draft.selectedOptions : []
          }
          disabled={disabled}
          showFeedback={showFeedback}
          childTouchZone={childTouchZone}
          eliminatedOptions={eliminatedOptions}
          onToggle={(opt) => {
            const current =
              draft.kind === 'pg_complex' ? draft.selectedOptions : [];
            const exists = current.includes(opt);
            const next = exists
              ? current.filter((item) => item !== opt)
              : [...current, opt];
            onChangeDraft({kind: 'pg_complex', selectedOptions: next});
          }}
        />
      );

    case 'boolean':
      return (
        <BooleanInput
          question={question}
          selectedOption={
            draft.kind === 'boolean' ? draft.selectedOption : null
          }
          disabled={disabled}
          showFeedback={showFeedback}
          childTouchZone={childTouchZone}
          onSelect={(opt) =>
            onChangeDraft({kind: 'boolean', selectedOption: opt})
          }
        />
      );

    case 'group':
      return (
        <GroupMatrixInput
          question={question}
          assignments={draft.kind === 'group' ? draft.assignments : {}}
          disabled={disabled}
          showFeedback={showFeedback}
          childTouchZone={childTouchZone}
          lockedIndices={lockedSubItems?.groupIndices ?? []}
          onAssign={(statementIdx, category) => {
            const prev = draft.kind === 'group' ? draft.assignments : {};
            onChangeDraft({
              kind: 'group',
              assignments: {...prev, [statementIdx]: category},
            });
          }}
        />
      );

    case 'pair':
      return (
        <PairTapInput
          question={question}
          matches={draft.kind === 'pair' ? draft.matches : {}}
          disabled={disabled}
          showFeedback={showFeedback}
          childTouchZone={childTouchZone}
          lockedLeftIndices={lockedSubItems?.pairLeftIndices ?? []}
          onChangeMatches={(matches) => onChangeDraft({kind: 'pair', matches})}
        />
      );

    case 'sequence':
      return (
        <SequenceTapInput
          question={question}
          orderedPoolIndices={
            draft.kind === 'sequence' ? draft.orderedPoolIndices : []
          }
          disabled={disabled}
          showFeedback={showFeedback}
          childTouchZone={childTouchZone}
          lockedSlots={lockedSubItems?.sequenceSlots ?? []}
          onChangeOrder={(orderedPoolIndices) =>
            onChangeDraft({kind: 'sequence', orderedPoolIndices})
          }
        />
      );
  }
};

// ============================================================================
// 1. PG TUNGGAL — Radio Circle ( )
// ============================================================================

const PgSingleInput: React.FC<{
  question: TkaPgSingleQuestion;
  selectedOption: string | null;
  disabled: boolean;
  showFeedback: boolean;
  childTouchZone: boolean;
  eliminatedOptions: readonly string[];
  onSelect: (option: string) => void;
}> = ({
  question,
  selectedOption,
  disabled,
  showFeedback,
  childTouchZone,
  eliminatedOptions,
  onSelect,
}) => {
  return (
    <div
      data-testid="tka-input-pg-single"
      role="radiogroup"
      aria-label="Pilihan jawaban tunggal"
      className="flex flex-col gap-2.5"
    >
      {question.opsi.map((opt, idx) => {
        const letter = OPTION_LETTERS[idx] ?? String(idx + 1);
        const isSelected = selectedOption === opt;
        const isKey = opt === question.kunci;
        const isEliminated = !showFeedback && eliminatedOptions.includes(opt);

        let cardClass =
          'border-[#CBD5E1] bg-white text-[#0F172A] hover:border-[#94A3B8] hover:bg-[#F8FAFC]';
        if (isEliminated) {
          cardClass =
            'border-[#E2E8F0] bg-[#F1F5F9] text-[#94A3B8] opacity-50 line-through';
        } else if (showFeedback) {
          if (isKey) {
            cardClass = 'border-[#059669] bg-[#ECFDF5] text-[#064E3B]';
          } else if (isSelected && !isKey) {
            cardClass = 'border-[#E11D48] bg-[#FFF1F2] text-[#881337]';
          } else {
            cardClass = 'border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B]';
          }
        } else if (isSelected) {
          cardClass = 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1E3A8A]';
        }

        return (
          <button
            key={`${question.id}-opt-${idx}`}
            type="button"
            role="radio"
            aria-checked={isSelected}
            disabled={disabled || isEliminated}
            data-eliminated={isEliminated ? 'true' : undefined}
            data-testid={`tka-pg-option-${idx}`}
            onClick={() => !isEliminated && onSelect(opt)}
            className={`flex w-full items-center gap-3 rounded-xl border-2 px-3.5 text-left transition-colors disabled:cursor-default ${
              childTouchZone ? 'min-h-[60px] py-3' : 'min-h-[50px] py-2.5'
            } ${cardClass}`}
          >
            <span className="flex shrink-0 items-center justify-center">
              {showFeedback && isKey ? (
                <CheckCircle2
                  className="h-5 w-5 text-[#059669]"
                  aria-hidden="true"
                />
              ) : showFeedback && isSelected && !isKey ? (
                <XCircle
                  className="h-5 w-5 text-[#E11D48]"
                  aria-hidden="true"
                />
              ) : isSelected ? (
                <span className="flex h-5 w-5 items-center justify-center rounded-full border-2 border-[#1D4ED8] bg-[#1D4ED8]">
                  <span className="h-2 w-2 rounded-full bg-white" />
                </span>
              ) : (
                <Circle
                  className="h-5 w-5 text-[#94A3B8]"
                  aria-hidden="true"
                />
              )}
            </span>

            <span className="w-6 shrink-0 text-sm font-bold tabular-nums opacity-75">
              {letter}.
            </span>

            <span className="min-w-0 flex-1 break-words text-sm font-medium leading-snug sm:text-base">
              <MathTextRenderer text={opt} />
            </span>

            {isEliminated && (
              <span className="shrink-0 text-[11px] font-bold no-underline">
                Dieliminasi
              </span>
            )}

            {showFeedback && isKey && (
              <span className="shrink-0 text-xs font-bold text-[#047857]">
                Benar
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
};

// ============================================================================
// 2. PG KOMPLEKS (MULTI-CENTANG TKA) — Checkbox [ ]
// ============================================================================

const PgComplexInput: React.FC<{
  question: TkaPgComplexQuestion;
  selectedOptions: string[];
  disabled: boolean;
  showFeedback: boolean;
  childTouchZone: boolean;
  eliminatedOptions: readonly string[];
  onToggle: (option: string) => void;
}> = ({
  question,
  selectedOptions,
  disabled,
  showFeedback,
  childTouchZone,
  eliminatedOptions,
  onToggle,
}) => {
  const keySet = new Set(question.kunciGanda);

  return (
    <div data-testid="tka-input-pg-complex" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-3.5 py-2.5 text-xs text-[#1E3A8A]">
        <div className="flex items-center gap-2 font-bold">
          <CheckSquare className="h-4 w-4 shrink-0 text-[#1D4ED8]" aria-hidden="true" />
          <span>Pilih &gt; 1 Jawaban (Centang semua yang benar)</span>
        </div>
        <span className="font-semibold tabular-nums text-[#1D4ED8]">
          {selectedOptions.length} dipilih
        </span>
      </div>

      <div role="group" aria-label="Pilihan ganda kompleks" className="flex flex-col gap-2.5">
        {question.opsi.map((opt, idx) => {
          const letter = OPTION_LETTERS[idx] ?? String(idx + 1);
          const isChecked = selectedOptions.includes(opt);
          const isKey = keySet.has(opt);
          const isEliminated = !showFeedback && eliminatedOptions.includes(opt);

          let cardClass =
            'border-[#CBD5E1] bg-white text-[#0F172A] hover:border-[#94A3B8] hover:bg-[#F8FAFC]';
          let feedbackLabel: string | null = null;

          if (isEliminated) {
            cardClass =
              'border-[#E2E8F0] bg-[#F1F5F9] text-[#94A3B8] opacity-50 line-through';
          } else if (showFeedback) {
            if (isKey && isChecked) {
              cardClass = 'border-[#059669] bg-[#ECFDF5] text-[#064E3B]';
              feedbackLabel = 'Tepat';
            } else if (isKey && !isChecked) {
              cardClass = 'border-[#D97706] bg-[#FFFBEB] text-[#78350F]';
              feedbackLabel = 'Kunci terlewat';
            } else if (!isKey && isChecked) {
              cardClass = 'border-[#E11D48] bg-[#FFF1F2] text-[#881337]';
              feedbackLabel = 'Bukan kunci';
            } else {
              cardClass = 'border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B]';
            }
          } else if (isChecked) {
            cardClass = 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1E3A8A]';
          }

          return (
            <button
              key={`${question.id}-multi-${idx}`}
              type="button"
              role="checkbox"
              aria-checked={isChecked}
              disabled={disabled || isEliminated}
              data-eliminated={isEliminated ? 'true' : undefined}
              data-testid={`tka-pgc-option-${idx}`}
              onClick={() => !isEliminated && onToggle(opt)}
              className={`flex w-full items-center gap-3 rounded-xl border-2 px-3.5 text-left transition-colors disabled:cursor-default ${
                childTouchZone ? 'min-h-[60px] py-3' : 'min-h-[50px] py-2.5'
              } ${cardClass}`}
            >
              <span className="flex shrink-0 items-center justify-center">
                {isChecked ? (
                  <span
                    className={`flex h-5 w-5 items-center justify-center rounded-md border-2 ${
                      showFeedback
                        ? isKey
                          ? 'border-[#059669] bg-[#059669] text-white'
                          : 'border-[#E11D48] bg-[#E11D48] text-white'
                        : 'border-[#1D4ED8] bg-[#1D4ED8] text-white'
                    }`}
                  >
                    <Check className="h-3.5 w-3.5 stroke-[3]" aria-hidden="true" />
                  </span>
                ) : (
                  <Square
                    className={`h-5 w-5 ${
                      showFeedback && isKey
                        ? 'text-[#D97706]'
                        : 'text-[#94A3B8]'
                    }`}
                    aria-hidden="true"
                  />
                )}
              </span>

              <span className="w-6 shrink-0 text-sm font-bold tabular-nums opacity-75">
                {letter}.
              </span>

              <span className="min-w-0 flex-1 break-words text-sm font-medium leading-snug sm:text-base">
                <MathTextRenderer text={opt} />
              </span>

              {isEliminated && (
                <span className="shrink-0 text-[11px] font-bold no-underline">
                  Dieliminasi
                </span>
              )}

              {feedbackLabel && (
                <span className="shrink-0 text-xs font-bold">
                  {feedbackLabel}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};

// ============================================================================
// 3. BOOLEAN — 2 Large High-Contrast Cards
// ============================================================================

const BooleanInput: React.FC<{
  question: TkaBooleanQuestion;
  selectedOption: string | null;
  disabled: boolean;
  showFeedback: boolean;
  childTouchZone: boolean;
  onSelect: (option: string) => void;
}> = ({
  question,
  selectedOption,
  disabled,
  showFeedback,
  childTouchZone,
  onSelect,
}) => {
  const choices = [
    {label: question.labelBenar, testId: 'tka-bool-true'},
    {label: question.labelSalah, testId: 'tka-bool-false'},
  ];

  return (
    <div
      data-testid="tka-input-boolean"
      role="radiogroup"
      aria-label="Pilihan benar atau salah"
      className="grid grid-cols-1 gap-3 sm:grid-cols-2"
    >
      {choices.map((choice) => {
        const isSelected = selectedOption === choice.label;
        const isKey = choice.label === question.kunci;

        let cardClass =
          'border-[#CBD5E1] bg-white text-[#0F172A] hover:border-[#94A3B8] hover:bg-[#F8FAFC]';
        if (showFeedback) {
          if (isKey) {
            cardClass = 'border-[#059669] bg-[#ECFDF5] text-[#064E3B]';
          } else if (isSelected && !isKey) {
            cardClass = 'border-[#E11D48] bg-[#FFF1F2] text-[#881337]';
          } else {
            cardClass = 'border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B]';
          }
        } else if (isSelected) {
          cardClass = 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1E3A8A]';
        }

        return (
          <button
            key={choice.label}
            type="button"
            role="radio"
            aria-checked={isSelected}
            disabled={disabled}
            data-testid={choice.testId}
            onClick={() => onSelect(choice.label)}
            className={`flex flex-col items-center justify-center gap-2 rounded-2xl border-2 px-4 text-center transition-colors disabled:cursor-default ${
              childTouchZone ? 'min-h-[96px] py-4' : 'min-h-[82px] py-3.5'
            } ${cardClass}`}
          >
            <span className="text-base font-bold sm:text-lg">
              <MathTextRenderer text={choice.label} />
            </span>
            {showFeedback && isKey && (
              <span className="inline-flex items-center gap-1 text-xs font-bold text-[#047857]">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                Kunci Benar
              </span>
            )}
            {showFeedback && isSelected && !isKey && (
              <span className="inline-flex items-center gap-1 text-xs font-bold text-[#BE123C]">
                <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                Pilihanmu
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
};

// ============================================================================
// 4. GROUP — Matriks Pernyataan TKA (<= 4 categories, row-by-row)
// ============================================================================

const GroupMatrixInput: React.FC<{
  question: TkaGroupQuestion;
  assignments: Record<number, string>;
  disabled: boolean;
  showFeedback: boolean;
  childTouchZone: boolean;
  lockedIndices: readonly number[];
  onAssign: (statementIdx: number, category: string) => void;
}> = ({
  question,
  assignments,
  disabled,
  showFeedback,
  childTouchZone,
  lockedIndices,
  onAssign,
}) => {
  const answeredCount = question.statements.filter((_, idx) =>
    Boolean(assignments[idx]),
  ).length;

  return (
    <div data-testid="tka-input-group" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#475569]">
        <span className="font-semibold text-[#0F172A]">
          Tentukan kategori yang tepat untuk setiap pernyataan:
        </span>
        <span className="font-semibold tabular-nums text-[#1D4ED8]">
          {answeredCount}/{question.statements.length} terisi
        </span>
      </div>

      <div className="flex flex-col divide-y divide-[#E2E8F0] rounded-xl border border-[#CBD5E1] bg-white">
        {question.statements.map((st, stIdx) => {
          const picked = assignments[stIdx] ?? null;
          const isRowRight = picked === st.kategori;
          const isRowLocked = !showFeedback && lockedIndices.includes(stIdx);

          return (
            <div
              key={`${question.id}-st-${stIdx}`}
              data-testid={`tka-group-row-${stIdx}`}
              className={`flex flex-col gap-2.5 p-3.5 ${
                showFeedback
                  ? isRowRight
                    ? 'bg-[#F0FDF4]'
                    : 'bg-[#FFF1F2]'
                  : isRowLocked
                    ? 'bg-[#ECFDF5]'
                    : 'bg-white'
              }`}
            >
              <div className="flex items-start gap-2.5">
                <span className="mt-0.5 text-xs font-bold tabular-nums text-[#64748B]">
                  {stIdx + 1}.
                </span>
                <div className="min-w-0 flex-1 break-words text-sm font-medium leading-snug text-[#0F172A]">
                  <MathTextRenderer text={st.teks} />
                </div>
                {isRowLocked && (
                  <span className="shrink-0 text-[11px] font-bold text-[#047857]">
                    Terkunci 50:50
                  </span>
                )}
                {showFeedback && (
                  <span
                    className={`shrink-0 text-xs font-bold ${
                      isRowRight ? 'text-[#047857]' : 'text-[#BE123C]'
                    }`}
                  >
                    {isRowRight ? 'Tepat' : `Kunci: ${st.kategori}`}
                  </span>
                )}
              </div>

              <div
                className={`grid gap-2 ${
                  question.kategori.length === 2
                    ? 'grid-cols-2'
                    : question.kategori.length === 3
                      ? 'grid-cols-1 sm:grid-cols-3'
                      : 'grid-cols-2 sm:grid-cols-4'
                }`}
              >
                {question.kategori.map((cat, catIdx) => {
                  const isActive = picked === cat;
                  const isCorrectCat = st.kategori === cat;

                  let btnClass =
                    'border-[#CBD5E1] bg-[#F8FAFC] text-[#334155] hover:border-[#94A3B8] hover:bg-[#F1F5F9]';
                  if (showFeedback) {
                    if (isCorrectCat) {
                      btnClass =
                        'border-[#059669] bg-[#059669] text-white font-bold';
                    } else if (isActive && !isCorrectCat) {
                      btnClass =
                        'border-[#E11D48] bg-[#E11D48] text-white font-bold';
                    } else {
                      btnClass =
                        'border-[#E2E8F0] bg-white text-[#94A3B8]';
                    }
                  } else if (isActive) {
                    btnClass = isRowLocked
                      ? 'border-[#059669] bg-[#059669] text-white font-bold'
                      : 'border-[#1D4ED8] bg-[#1D4ED8] text-white font-bold';
                  }

                  return (
                    <button
                      key={`${question.id}-st-${stIdx}-cat-${catIdx}`}
                      type="button"
                      disabled={disabled || isRowLocked}
                      aria-pressed={isActive}
                      data-testid={`tka-group-btn-${stIdx}-${catIdx}`}
                      onClick={() => !isRowLocked && onAssign(stIdx, cat)}
                      className={`rounded-lg border px-2.5 py-2 text-center text-xs font-semibold leading-tight transition-colors disabled:cursor-default ${
                        childTouchZone ? 'min-h-[48px]' : 'min-h-[42px]'
                      } ${btnClass}`}
                    >
                      <span className="break-words">
                        <MathTextRenderer text={cat} />
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// ============================================================================
// 5A. PAIR — Tap Left then Tap Right with [1]–[A] Badges (Zero Drag-and-Drop!)
// ============================================================================

const PairTapInput: React.FC<{
  question: TkaPairQuestion;
  matches: Record<number, number>;
  disabled: boolean;
  showFeedback: boolean;
  childTouchZone: boolean;
  lockedLeftIndices: readonly number[];
  onChangeMatches: (matches: Record<number, number>) => void;
}> = ({
  question,
  matches,
  disabled,
  showFeedback,
  childTouchZone,
  lockedLeftIndices,
  onChangeMatches,
}) => {
  const [activeLeftIdx, setActiveLeftIdx] = useState<number | null>(0);

  // Reset selected left pointer when switching to another pair question
  useEffect(() => {
    const firstUnlocked = question.pasangan.findIndex(
      (_, idx) => !lockedLeftIndices.includes(idx),
    );
    setActiveLeftIdx(firstUnlocked >= 0 ? firstUnlocked : null);
  }, [question.id, lockedLeftIndices, question.pasangan]);

  // Reverse lookup: rightIndex -> leftIndex
  const rightToLeft = new Map<number, number>();
  for (const [leftStr, rightIdx] of Object.entries(matches)) {
    rightToLeft.set(rightIdx, Number(leftStr));
  }

  // Map rightIndex -> display letter ('A', 'B', ...) in shuffled right column
  const rightIndexToLetter = new Map<number, string>();
  question.shuffledRightOptions.forEach((opt, displayPos) => {
    rightIndexToLetter.set(
      opt.rightIndex,
      OPTION_LETTERS[displayPos] ?? String(displayPos + 1),
    );
  });

  const handleTapLeft = (leftIdx: number) => {
    if (disabled || lockedLeftIndices.includes(leftIdx)) return;
    setActiveLeftIdx((prev) => (prev === leftIdx ? null : leftIdx));
  };

  const handleUnpairLeft = (leftIdx: number) => {
    if (disabled || lockedLeftIndices.includes(leftIdx)) return;
    const next = {...matches};
    delete next[leftIdx];
    onChangeMatches(next);
    setActiveLeftIdx(leftIdx);
  };

  const handleTapRight = (rightIndex: number) => {
    if (disabled) return;
    // Prevent stealing a right item locked by 50:50
    const existingOwner = rightToLeft.get(rightIndex);
    if (
      typeof existingOwner === 'number' &&
      lockedLeftIndices.includes(existingOwner)
    ) {
      return;
    }

    // If no unlocked left selected, pick the first unmatched unlocked left automatically
    let targetLeft =
      activeLeftIdx !== null && !lockedLeftIndices.includes(activeLeftIdx)
        ? activeLeftIdx
        : null;
    if (targetLeft === null) {
      const firstUnpaired = question.pasangan.findIndex(
        (_, idx) =>
          !lockedLeftIndices.includes(idx) && typeof matches[idx] !== 'number',
      );
      if (firstUnpaired >= 0) {
        targetLeft = firstUnpaired;
      } else {
        return;
      }
    }

    const next = {...matches};
    for (const [lKey, rVal] of Object.entries(next)) {
      if (
        rVal === rightIndex &&
        Number(lKey) !== targetLeft &&
        !lockedLeftIndices.includes(Number(lKey))
      ) {
        delete next[Number(lKey)];
      }
    }
    if (next[targetLeft] === rightIndex) {
      delete next[targetLeft];
      onChangeMatches(next);
      return;
    }

    next[targetLeft] = rightIndex;
    onChangeMatches(next);

    const nextUnpaired = question.pasangan.findIndex(
      (_, idx) =>
        !lockedLeftIndices.includes(idx) && typeof next[idx] !== 'number',
    );
    setActiveLeftIdx(nextUnpaired >= 0 ? nextUnpaired : null);
  };

  const pairedCount = Object.keys(matches).length;

  return (
    <div data-testid="tka-input-pair" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#475569]">
        <span className="flex items-center gap-1.5 font-semibold text-[#0F172A]">
          <Link2 className="h-3.5 w-3.5 text-[#1D4ED8]" aria-hidden="true" />
          <span>Ketuk item kiri [1..{question.pasangan.length}], lalu ketuk pasangannya di kanan [A..{OPTION_LETTERS[question.pasangan.length - 1] ?? 'Z'}]</span>
        </span>
        <span className="font-semibold tabular-nums text-[#1D4ED8]">
          {pairedCount}/{question.pasangan.length} terpasang
        </span>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {/* Left Column */}
        <div className="flex flex-col gap-2">
          <div className="text-xs font-bold text-[#475569]">Daftar Kiri</div>
          {question.pasangan.map((pair, leftIdx) => {
            const matchedRight = matches[leftIdx];
            const isMatched = typeof matchedRight === 'number';
            const isRowLocked = !showFeedback && lockedLeftIndices.includes(leftIdx);
            const isFocused = !disabled && !isRowLocked && activeLeftIdx === leftIdx;
            const matchedLetter = isMatched
              ? rightIndexToLetter.get(matchedRight) ?? '?'
              : null;
            const isRightPair =
              isMatched &&
              (matchedRight === leftIdx ||
                question.pasangan[matchedRight]?.kanan === pair.kanan);

            let cardClass = 'border-[#CBD5E1] bg-white text-[#0F172A]';
            if (showFeedback) {
              cardClass = isRightPair
                ? 'border-[#059669] bg-[#ECFDF5] text-[#064E3B]'
                : 'border-[#E11D48] bg-[#FFF1F2] text-[#881337]';
            } else if (isRowLocked) {
              cardClass = 'border-[#059669] bg-[#ECFDF5] text-[#064E3B]';
            } else if (isFocused) {
              cardClass =
                'border-[#1D4ED8] bg-[#EFF6FF] text-[#1E3A8A] ring-2 ring-[#BFDBFE]';
            } else if (isMatched) {
              cardClass = 'border-[#0284C7] bg-[#F0F9FF] text-[#0C4A6E]';
            }

            return (
              <div
                key={`${question.id}-left-${leftIdx}`}
                className={`flex items-center gap-2 rounded-xl border-2 px-3 transition-colors ${
                  childTouchZone ? 'min-h-[56px] py-2.5' : 'min-h-[48px] py-2'
                } ${cardClass}`}
              >
                <button
                  type="button"
                  disabled={disabled || isRowLocked}
                  data-testid={`tka-pair-left-${leftIdx}`}
                  onClick={() => handleTapLeft(leftIdx)}
                  className="flex min-w-0 flex-1 items-center gap-2 text-left disabled:cursor-default"
                >
                  <span className="shrink-0 rounded-md bg-[#E2E8F0] px-1.5 py-0.5 text-xs font-bold tabular-nums text-[#0F172A]">
                    [{leftIdx + 1}]
                  </span>
                  <span className="min-w-0 flex-1 break-words text-sm font-medium leading-snug">
                    <MathTextRenderer text={pair.kiri} />
                  </span>
                </button>

                {isMatched && matchedLetter && (
                  <div className="flex shrink-0 items-center gap-1">
                    <span
                      className={`rounded-md px-1.5 py-0.5 text-xs font-bold tabular-nums text-white ${
                        isRowLocked ? 'bg-[#059669]' : 'bg-[#1D4ED8]'
                      }`}
                    >
                      [{leftIdx + 1}]–[{matchedLetter}]
                    </span>
                    {!disabled && !isRowLocked && (
                      <button
                        type="button"
                        aria-label={`Lepas pasangan nomor ${leftIdx + 1}`}
                        onClick={() => handleUnpairLeft(leftIdx)}
                        className="flex h-7 w-7 items-center justify-center rounded-md text-[#64748B] hover:bg-[#E2E8F0] hover:text-[#0F172A]"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Right Column */}
        <div className="flex flex-col gap-2">
          <div className="text-xs font-bold text-[#475569]">Pasangan Kanan</div>
          {question.shuffledRightOptions.map((opt, displayPos) => {
            const letter = OPTION_LETTERS[displayPos] ?? String(displayPos + 1);
            const pairedLeftIdx = rightToLeft.get(opt.rightIndex);
            const isPaired = typeof pairedLeftIdx === 'number';
            const isRightLocked =
              !showFeedback &&
              typeof pairedLeftIdx === 'number' &&
              lockedLeftIndices.includes(pairedLeftIdx);

            let cardClass =
              'border-[#CBD5E1] bg-white text-[#0F172A] hover:border-[#1D4ED8] hover:bg-[#F8FAFC]';
            if (isRightLocked) {
              cardClass = 'border-[#059669] bg-[#ECFDF5] text-[#064E3B]';
            } else if (isPaired) {
              cardClass = 'border-[#0284C7] bg-[#F0F9FF] text-[#0C4A6E]';
            }

            return (
              <button
                key={`${question.id}-right-${opt.rightIndex}`}
                type="button"
                disabled={disabled || isRightLocked}
                data-testid={`tka-pair-right-${displayPos}`}
                onClick={() => handleTapRight(opt.rightIndex)}
                className={`flex w-full items-center gap-2 rounded-xl border-2 px-3 text-left transition-colors disabled:cursor-default ${
                  childTouchZone ? 'min-h-[56px] py-2.5' : 'min-h-[48px] py-2'
                } ${cardClass}`}
              >
                <span className="shrink-0 rounded-md bg-[#E2E8F0] px-1.5 py-0.5 text-xs font-bold text-[#0F172A]">
                  [{letter}]
                </span>
                <span className="min-w-0 flex-1 break-words text-sm font-medium leading-snug">
                  <MathTextRenderer text={opt.text} />
                </span>
                {isPaired && (
                  <span
                    className={`shrink-0 rounded-md px-1.5 py-0.5 text-xs font-bold tabular-nums text-white ${
                      isRightLocked ? 'bg-[#059669]' : 'bg-[#0284C7]'
                    }`}
                  >
                    [{pairedLeftIdx + 1}]–[{letter}]
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 5B. SEQUENCE — Tap Steps to Fill Slots [1] -> [2] -> [3] (Tap Slot to Undo)
// ============================================================================

const SequenceTapInput: React.FC<{
  question: TkaSequenceQuestion;
  orderedPoolIndices: number[];
  disabled: boolean;
  showFeedback: boolean;
  childTouchZone: boolean;
  lockedSlots: readonly number[];
  onChangeOrder: (orderedPoolIndices: number[]) => void;
}> = ({
  question,
  orderedPoolIndices,
  disabled,
  showFeedback,
  childTouchZone,
  lockedSlots,
  onChangeOrder,
}) => {
  const usedSet = new Set(orderedPoolIndices);

  const handlePickStep = (poolIndex: number) => {
    if (disabled || usedSet.has(poolIndex)) return;
    if (orderedPoolIndices.length >= question.urutan.length) return;
    onChangeOrder([...orderedPoolIndices, poolIndex]);
  };

  const handleRemoveSlot = (slotPos: number) => {
    if (disabled || lockedSlots.includes(slotPos)) return;
    // Keep locked positions fixed while shifting unlocked choices compactly
    const lockedMap = new Map<number, number>();
    for (const lp of lockedSlots) {
      const val = orderedPoolIndices[lp];
      if (typeof val === 'number') lockedMap.set(lp, val);
    }
    const unlockedQueue = orderedPoolIndices.filter(
      (_, idx) => !lockedSlots.includes(idx) && idx !== slotPos,
    );
    const rebuilt: number[] = [];
    let uCursor = 0;
    for (let pos = 0; pos < question.urutan.length; pos += 1) {
      if (lockedMap.has(pos)) {
        rebuilt.push(lockedMap.get(pos)!);
      } else if (uCursor < unlockedQueue.length) {
        rebuilt.push(unlockedQueue[uCursor]);
        uCursor += 1;
      } else {
        break;
      }
    }
    onChangeOrder(rebuilt);
  };

  const handleResetUnlocked = () => {
    if (disabled) return;
    const preserved: number[] = [];
    for (let pos = 0; pos < question.urutan.length; pos += 1) {
      if (lockedSlots.includes(pos) && typeof orderedPoolIndices[pos] === 'number') {
        preserved.push(orderedPoolIndices[pos]);
      } else {
        break;
      }
    }
    onChangeOrder(preserved);
  };

  return (
    <div data-testid="tka-input-sequence" className="flex flex-col gap-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#475569]">
        <span className="flex items-center gap-1.5 font-semibold text-[#0F172A]">
          <ListOrdered className="h-3.5 w-3.5 text-[#1D4ED8]" aria-hidden="true" />
          <span>Ketuk langkah secara berurutan (ketuk slot untuk membatalkan)</span>
        </span>
        {!disabled && orderedPoolIndices.length > lockedSlots.length && (
          <button
            type="button"
            onClick={handleResetUnlocked}
            className="inline-flex items-center gap-1 font-semibold text-[#1D4ED8] hover:underline"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Ulangi Urutan</span>
          </button>
        )}
      </div>

      {/* Ordered Slots [1] -> [2] -> [3] */}
      <div className="flex flex-col gap-2 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-3">
        <div className="text-xs font-bold text-[#475569]">
          Urutan Jawabanmu ({orderedPoolIndices.length}/{question.urutan.length})
        </div>
        {question.urutan.map((expectedStep, pos) => {
          const pickedPoolIdx = orderedPoolIndices[pos];
          const hasValue = typeof pickedPoolIdx === 'number';
          const pickedText = hasValue ? question.urutan[pickedPoolIdx] : null;
          const isSlotRight = hasValue && pickedText === expectedStep;
          const isSlotLocked = !showFeedback && lockedSlots.includes(pos);

          let slotClass = hasValue
            ? isSlotLocked
              ? 'border-[#059669] bg-[#ECFDF5] text-[#064E3B]'
              : 'border-[#1D4ED8] bg-white text-[#0F172A]'
            : 'border-dashed border-[#CBD5E1] bg-[#F8FAFC] text-[#94A3B8]';
          if (showFeedback) {
            slotClass = isSlotRight
              ? 'border-[#059669] bg-[#ECFDF5] text-[#064E3B]'
              : 'border-[#E11D48] bg-[#FFF1F2] text-[#881337]';
          }

          return (
            <button
              key={`${question.id}-slot-${pos}`}
              type="button"
              disabled={disabled || !hasValue || isSlotLocked}
              data-testid={`tka-seq-slot-${pos}`}
              onClick={() => handleRemoveSlot(pos)}
              className={`flex w-full items-center gap-2.5 rounded-xl border-2 px-3 text-left transition-colors disabled:cursor-default ${
                childTouchZone ? 'min-h-[52px] py-2.5' : 'min-h-[44px] py-2'
              } ${slotClass}`}
            >
              <span className="shrink-0 rounded-md bg-[#E2E8F0] px-2 py-0.5 text-xs font-bold tabular-nums text-[#0F172A]">
                [{pos + 1}]
              </span>
              <span className="min-w-0 flex-1 break-words text-sm font-medium leading-snug">
                {pickedText ? (
                  <MathTextRenderer text={pickedText} />
                ) : (
                  <span>Ketuk langkah di bawah untuk mengisi posisi {pos + 1}...</span>
                )}
              </span>
              {isSlotLocked && (
                <span className="shrink-0 text-[11px] font-bold text-[#047857]">
                  Terkunci 50:50
                </span>
              )}
              {hasValue && !disabled && !isSlotLocked && (
                <X className="h-4 w-4 shrink-0 text-[#64748B]" aria-hidden="true" />
              )}
              {showFeedback && !isSlotRight && (
                <span className="shrink-0 text-xs font-bold text-[#BE123C]">
                  Seharusnya: {expectedStep}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Shuffled Step Choices */}
      <div className="flex flex-col gap-2">
        <div className="text-xs font-bold text-[#475569]">Pilihan Langkah</div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {question.shuffledPool.map((opt, idx) => {
            const isUsed = usedSet.has(opt.poolIndex);
            return (
              <button
                key={`${question.id}-pool-${opt.poolIndex}`}
                type="button"
                disabled={disabled || isUsed}
                data-testid={`tka-seq-choice-${idx}`}
                onClick={() => handlePickStep(opt.poolIndex)}
                className={`flex items-center gap-2 rounded-xl border-2 px-3.5 text-left text-sm font-medium transition-colors ${
                  childTouchZone ? 'min-h-[54px] py-2.5' : 'min-h-[46px] py-2'
                } ${
                  isUsed
                    ? 'cursor-default border-[#E2E8F0] bg-[#F1F5F9] text-[#94A3B8] line-through'
                    : 'border-[#CBD5E1] bg-white text-[#0F172A] hover:border-[#1D4ED8] hover:bg-[#EFF6FF]'
                }`}
              >
                <span className="min-w-0 flex-1 break-words leading-snug">
                  <MathTextRenderer text={opt.text} />
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
