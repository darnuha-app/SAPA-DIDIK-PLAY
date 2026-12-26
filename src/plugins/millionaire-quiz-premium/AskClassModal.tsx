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
  compactLandscape?: boolean;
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
  compactLandscape = false,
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
      data-compact-landscape={compactLandscape ? 'true' : 'false'}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className={`fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-xs ${
        compactLandscape ? 'p-2' : 'p-3 sm:p-4'
      }`}
    >
      <div
        className={`flex w-full flex-col overflow-hidden border-2 border-amber-300 bg-[#FFFDF7] text-slate-900 shadow-2xl ${
          compactLandscape
            ? 'max-h-[94dvh] max-w-3xl rounded-2xl'
            : 'max-h-[92dvh] max-w-2xl rounded-3xl'
        }`}
      >
        {/* Header */}
        <div
          className={`flex shrink-0 items-center justify-between gap-2 border-b border-amber-200 bg-amber-50/90 ${
            compactLandscape ? 'px-3 py-2' : 'items-start gap-3 px-4 py-3.5 sm:px-5'
          }`}
        >
          <div className={`flex min-w-0 items-center ${compactLandscape ? 'gap-2' : 'gap-3'}`}>
            <div
              className={`flex shrink-0 items-center justify-center bg-blue-600 text-white shadow-sm ${
                compactLandscape ? 'h-8 w-8 rounded-xl' : 'h-11 w-11 rounded-2xl'
              }`}
            >
              <Users className={compactLandscape ? 'h-4 w-4' : 'h-5 w-5'} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <h3
                  className={`font-display font-extrabold text-slate-900 ${
                    compactLandscape ? 'text-sm' : 'text-base sm:text-lg'
                  }`}
                >
                  Tanya Kelas · {teamLabel}
                </h3>
                {compactLandscape && timerActive && (
                  <span
                    data-testid="mp-ask-class-timer-frozen"
                    className="inline-flex items-center gap-1 rounded-md bg-amber-200/80 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-950"
                  >
                    <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span>Timer dijeda</span>
                  </span>
                )}
              </div>
              {!compactLandscape && (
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
              )}
            </div>
          </div>

          <button
            type="button"
            data-testid="mp-close-ask-class-btn"
            aria-label="Tutup Tanya Kelas"
            onClick={onClose}
            style={{touchAction: 'manipulation'}}
            className={`flex shrink-0 items-center justify-center rounded-xl border border-amber-300 bg-white text-slate-700 hover:bg-amber-100 ${
              compactLandscape ? 'h-8 w-8' : 'h-11 w-11'
            }`}
          >
            <X className={compactLandscape ? 'h-4 w-4' : 'h-5 w-5'} aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div
          className={`min-h-0 flex-1 overflow-y-auto ${
            compactLandscape ? 'px-3 py-2' : 'px-4 py-3.5 sm:px-5'
          }`}
        >
          {isSimulated ? (
            <div
              role="status"
              data-testid="mp-ask-class-simulated-notice"
              className={`flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 text-amber-950 ${
                compactLandscape
                  ? 'mb-2 px-2.5 py-1.5 text-[11px]'
                  : 'mb-3 rounded-2xl px-3.5 py-2.5 text-xs'
              }`}
            >
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" aria-hidden="true" />
              <p className="leading-snug">
                <strong className="font-extrabold">Ilustrasi Diskusi:</strong>{' '}
                {compactLandscape
                  ? 'Simulasi diskusi aktif. Ketuk + / - untuk mencatat suara asli kelas.'
                  : 'Persentase di bawah adalah panduan simulasi diskusi kelas. Tekan + / - untuk mencatat suara asli siswa.'}
              </p>
            </div>
          ) : (
            <div
              className={`flex items-center justify-between gap-2 border-b border-slate-200 font-bold text-slate-600 ${
                compactLandscape ? 'mb-2 pb-1 text-[11px]' : 'mb-3 pb-2 text-xs'
              }`}
            >
              <span className="inline-flex items-center gap-1.5">
                <BarChart3 className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
                <span>Input Suara Angkat Tangan</span>
              </span>
              <span className="font-mono font-extrabold text-slate-900 tabular-nums">
                Total: {totalVotes} suara
              </span>
            </div>
          )}

          <div
            className={
              compactLandscape
                ? 'grid grid-cols-2 gap-1.5'
                : 'space-y-2.5'
            }
          >
            {question.options.map((opt, idx) => {
              const isEliminated = eliminatedOptionIndices.includes(idx);
              const pct = percentages[idx] ?? 0;
              const count = safeVotes[idx] ?? 0;

              return (
                <div
                  key={`mp-poll-${question.id}-${idx}`}
                  className={`border ${
                    compactLandscape ? 'rounded-xl px-2.5 py-1.5' : 'rounded-2xl px-3 py-2.5'
                  } ${
                    isEliminated
                      ? 'border-slate-200 bg-slate-100/80 opacity-55'
                      : 'border-slate-200 bg-white'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <div className="flex min-w-0 flex-1 items-center gap-2">
                      <span
                        className={`inline-flex shrink-0 items-center justify-center font-display font-extrabold ${
                          compactLandscape
                            ? 'h-6 w-6 rounded-lg text-xs'
                            : 'h-8 w-8 rounded-xl text-sm'
                        } ${
                          isEliminated
                            ? 'bg-slate-200 text-slate-500'
                            : 'bg-blue-600 text-white'
                        }`}
                      >
                        {opt.letter}
                      </span>
                      <span
                        className={`min-w-0 flex-1 truncate font-bold text-slate-900 ${
                          compactLandscape ? 'text-xs' : 'text-sm'
                        }`}
                      >
                        {isEliminated ? (
                          <span className="line-through text-slate-400">
                            Dihilangkan (50:50)
                          </span>
                        ) : (
                          <MathTextRenderer text={opt.label} />
                        )}
                      </span>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <span
                        className={`text-right font-mono font-extrabold text-slate-900 tabular-nums ${
                          compactLandscape ? 'min-w-[34px] text-xs' : 'min-w-[44px] text-sm'
                        }`}
                      >
                        {pct}%
                      </span>

                      {!isEliminated && (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            aria-label={`Kurangi suara opsi ${opt.letter}`}
                            disabled={count <= 0 && !isSimulated}
                            onClick={() => onAdjustVote(idx, -1)}
                            style={{touchAction: 'manipulation'}}
                            className={`flex items-center justify-center rounded-lg border border-slate-300 bg-slate-50 text-slate-800 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 ${
                              compactLandscape ? 'h-8 w-8' : 'h-11 w-11 rounded-xl'
                            }`}
                          >
                            <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <span
                            className={`text-center font-mono font-extrabold text-slate-700 tabular-nums ${
                              compactLandscape ? 'min-w-[18px] text-[11px]' : 'min-w-[24px] text-xs'
                            }`}
                          >
                            {count}
                          </span>
                          <button
                            type="button"
                            aria-label={`Tambah suara opsi ${opt.letter}`}
                            onClick={() => onAdjustVote(idx, 1)}
                            style={{touchAction: 'manipulation'}}
                            className={`flex items-center justify-center rounded-lg bg-blue-600 text-white hover:bg-blue-700 ${
                              compactLandscape ? 'h-8 w-8' : 'h-11 w-11 rounded-xl'
                            }`}
                          >
                            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  <div
                    className={`w-full overflow-hidden rounded-full bg-slate-100 ${
                      compactLandscape ? 'mt-1.5 h-2' : 'mt-2 h-2.5'
                    }`}
                  >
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
        <div
          className={`flex shrink-0 border-t border-amber-200 bg-amber-50/70 ${
            compactLandscape
              ? 'flex-row items-center justify-between gap-2 px-3 py-2'
              : 'flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5'
          }`}
        >
          <button
            type="button"
            data-testid="mp-poll-simulate-btn"
            onClick={onSimulatePoll}
            style={{touchAction: 'manipulation'}}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-amber-400 bg-white font-extrabold text-amber-900 hover:bg-amber-50 ${
              compactLandscape
                ? 'min-h-[36px] px-3 text-xs'
                : 'min-h-[46px] gap-2 px-4 text-sm'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
            <span>{compactLandscape ? 'Simulasi Diskusi' : 'Simulasi Panduan Diskusi'}</span>
          </button>

          <button
            type="button"
            data-testid="mp-poll-done-btn"
            onClick={onClose}
            style={{touchAction: 'manipulation'}}
            className={`inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 font-display font-extrabold text-white hover:bg-emerald-700 ${
              compactLandscape
                ? 'min-h-[36px] px-4 text-xs'
                : 'min-h-[46px] px-5 text-sm'
            }`}
          >
            <span>{compactLandscape ? 'Selesai & Lanjut' : 'Selesai Diskusi & Lanjut'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
