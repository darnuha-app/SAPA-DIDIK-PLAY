import React from 'react';
import {
  BarChart3,
  Clock,
  Info,
  Minus,
  Plus,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import {MathTextRenderer} from '../../sdk';
import {
  computeAskClassPercentages,
  type PlayableMountainQuestion,
} from './engine';

export interface AskClassModalProps {
  question: PlayableMountainQuestion;
  teamLabel: string;
  votes: readonly number[];
  eliminatedOptionIndices: readonly number[];
  isSimulated: boolean;
  timerActive: boolean;
  reducedMotion: boolean;
  onAdjustVote: (optionIndex: number, delta: number) => void;
  onSimulatePoll: () => void;
  onClose: () => void;
}

/**
 * Lifeline 2 — Tanya Kelas (Diskusi Regu) for Puncak Juara Ilmu Pro.
 * - Freezes the countdown timer automatically while open.
 * - Supports live manual +/- teacher tallies and honest discussion simulation.
 */
export const AskClassModal: React.FC<AskClassModalProps> = ({
  question,
  teamLabel,
  votes,
  eliminatedOptionIndices,
  isSimulated,
  timerActive,
  reducedMotion,
  onAdjustVote,
  onSimulatePoll,
  onClose,
}) => {
  const safeVotes = question.options.map((_, idx) =>
    eliminatedOptionIndices.includes(idx) ? 0 : Math.max(0, votes[idx] ?? 0),
  );
  const percentages = computeAskClassPercentages(safeVotes);
  const totalVotes = safeVotes.reduce((sum, v) => sum + v, 0);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Tanya Kelas — Diskusi Regu"
      data-testid="mp-ask-class-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-3 backdrop-blur-xs sm:p-4"
    >
      <div className="flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border-2 border-amber-300 bg-[#FFFDF7] text-slate-900 shadow-2xl">
        {/* Header */}
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-amber-200 bg-amber-50/90 px-4 py-3.5 sm:px-5">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-sm">
              <Users className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h3 className="font-display text-base font-extrabold text-slate-900 sm:text-lg">
                Tanya Kelas · {teamLabel}
              </h3>
              <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-semibold text-slate-600">
                <span>Catat suara siswa di kelas atau tampilkan simulasi diskusi</span>
                {timerActive && (
                  <span
                    data-testid="mp-ask-class-timer-frozen"
                    className="inline-flex items-center gap-1 font-extrabold text-amber-800"
                  >
                    <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Timer dijeda sementara</span>
                  </span>
                )}
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid="mp-close-ask-class-btn"
            aria-label="Tutup Tanya Kelas"
            onClick={onClose}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-amber-300 bg-white text-slate-700 hover:bg-amber-100"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3.5 sm:px-5">
          {isSimulated ? (
            <div
              role="status"
              data-testid="mp-ask-class-simulated-notice"
              className="mb-3 flex items-start gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950"
            >
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
              <p className="leading-snug">
                <strong className="font-extrabold">Ilustrasi Diskusi:</strong>{' '}
                Persentase di bawah adalah panduan simulasi diskusi kelas. Tekan{' '}
                <strong>+ / -</strong> untuk mencatat suara asli siswa.
              </p>
            </div>
          ) : (
            <div className="mb-3 flex items-center justify-between gap-2 border-b border-slate-200 pb-2 text-xs font-bold text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <BarChart3 className="h-4 w-4 text-blue-600" aria-hidden="true" />
                <span>Input Suara Angkat Tangan</span>
              </span>
              <span className="font-mono font-extrabold text-slate-900 tabular-nums">
                Total: {totalVotes} suara
              </span>
            </div>
          )}

          <div className="space-y-2.5">
            {question.options.map((opt, idx) => {
              const isEliminated = eliminatedOptionIndices.includes(idx);
              const pct = percentages[idx] ?? 0;
              const count = safeVotes[idx] ?? 0;

              return (
                <div
                  key={`mp-poll-${question.id}-${idx}`}
                  className={`rounded-2xl border px-3 py-2.5 ${
                    isEliminated
                      ? 'border-slate-200 bg-slate-100/80 opacity-55'
                      : 'border-slate-200 bg-white'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex min-w-0 flex-1 items-center gap-2.5">
                      <span
                        className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl font-display text-sm font-extrabold ${
                          isEliminated
                            ? 'bg-slate-200 text-slate-500'
                            : 'bg-blue-600 text-white'
                        }`}
                      >
                        {opt.letter}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-sm font-bold text-slate-900">
                        {isEliminated ? (
                          <span className="line-through text-slate-400">
                            Dihilangkan (50:50)
                          </span>
                        ) : (
                          <MathTextRenderer text={opt.label} />
                        )}
                      </span>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <span className="min-w-[44px] text-right font-mono text-sm font-extrabold text-slate-900 tabular-nums">
                        {pct}%
                      </span>

                      {!isEliminated && (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            aria-label={`Kurangi suara opsi ${opt.letter}`}
                            disabled={count <= 0 && !isSimulated}
                            onClick={() => onAdjustVote(idx, -1)}
                            className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-300 bg-slate-50 text-slate-800 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <Minus className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <span className="min-w-[24px] text-center font-mono text-xs font-extrabold text-slate-700 tabular-nums">
                            {count}
                          </span>
                          <button
                            type="button"
                            aria-label={`Tambah suara opsi ${opt.letter}`}
                            onClick={() => onAdjustVote(idx, 1)}
                            className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600 text-white hover:bg-blue-700"
                          >
                            <Plus className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full ${
                        isSimulated ? 'bg-amber-500' : 'bg-blue-600'
                      } ${reducedMotion ? '' : 'transition-[width] duration-150'}`}
                      style={{width: `${pct}%`}}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="flex shrink-0 flex-col gap-2 border-t border-amber-200 bg-amber-50/70 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <button
            type="button"
            data-testid="mp-poll-simulate-btn"
            onClick={onSimulatePoll}
            className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border-2 border-amber-400 bg-white px-4 text-sm font-extrabold text-amber-900 hover:bg-amber-50"
          >
            <Sparkles className="h-4 w-4 text-amber-600" aria-hidden="true" />
            <span>Simulasi Panduan Diskusi</span>
          </button>

          <button
            type="button"
            data-testid="mp-poll-done-btn"
            onClick={onClose}
            className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 font-display text-sm font-extrabold text-white hover:bg-emerald-700"
          >
            <span>Selesai Diskusi &amp; Lanjut</span>
          </button>
        </div>
      </div>
    </div>
  );
};
