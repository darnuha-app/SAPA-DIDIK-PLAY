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
  type MillionaireQuestion,
} from './engine';

interface AskClassModalProps {
  question: MillionaireQuestion;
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
 * Lifeline 2 — Tanya Kelas (Diskusi Regu, 1× Pakai).
 * - Renders bars STRICTLY for active question options (A/B for boolean, A/B/C/D for 4-option PG).
 * - Supports both live teacher manual +/- voice counts AND 1-click honest "Ilustrasi Diskusi" simulation.
 * - Automatically freezes the countdown timer while open.
 */
export const AskClassModal: React.FC<AskClassModalProps> = ({
  question,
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
      data-testid="mq-ask-class-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-4"
    >
      <div className="flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border-2 border-[#3B5B8C] bg-[#0F1B33] text-white shadow-2xl">
        {/* Header */}
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-[#23395D] bg-[#0B152A] px-4 py-3 sm:px-5 sm:py-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#1D4ED8] text-white">
              <Users className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h3 className="font-display text-base font-extrabold text-white sm:text-lg">
                Tanya Kelas · Diskusi Regu
              </h3>
              <p className="mt-0.5 flex flex-wrap items-center gap-2 text-xs font-semibold text-[#93C5FD]">
                <span>Catat suara angkat tangan siswa atau tampilkan panduan diskusi</span>
                {timerActive && (
                  <span
                    data-testid="mq-ask-class-timer-paused"
                    className="inline-flex items-center gap-1 rounded-lg bg-[#2D220D] px-2 py-0.5 text-[11px] font-extrabold text-[#FDE68A]"
                  >
                    <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span>Timer dijeda sementara</span>
                  </span>
                )}
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid="mq-close-ask-class-btn"
            aria-label="Tutup Tanya Kelas"
            onClick={onClose}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#3B5B8C] bg-[#132342] text-white hover:bg-[#1E3A66]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Body: Live Bar Chart + Teacher Manual +/- Input */}
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3 sm:px-5">
          {/* Honest Mode Indicator Banner */}
          {isSimulated ? (
            <div
              data-testid="mq-ask-class-simulated-badge"
              role="status"
              className="mb-3 flex items-start gap-2 rounded-2xl border-2 border-[#F59E0B] bg-[#2D220D] px-3 py-2 text-xs text-[#FEF3C7]"
            >
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#FBBF24]" aria-hidden="true" />
              <p className="leading-snug">
                <strong className="font-extrabold text-[#FDE68A]">
                  Ilustrasi Diskusi:
                </strong>{' '}
                Persentase di bawah adalah simulasi panduan diskusi kelas (bukan
                suara nyata siswa). Tekan <strong>+ / -</strong> untuk mencatat
                suara asli di kelas.
              </p>
            </div>
          ) : (
            <div className="mb-3 flex items-center justify-between gap-2 rounded-2xl border border-[#23395D] bg-[#0B152A] px-3.5 py-2 text-xs font-semibold text-[#CBD5E1]">
              <span className="inline-flex items-center gap-1.5">
                <BarChart3 className="h-4 w-4 text-[#60A5FA]" aria-hidden="true" />
                <span>Input Cepat Guru (Angkat Tangan)</span>
              </span>
              <span
                data-testid="mq-ask-class-total-votes"
                className="font-mono font-extrabold text-[#FDE68A] tabular-nums"
              >
                Total: {totalVotes} suara
              </span>
            </div>
          )}

          {/* Bars strictly for existing question options (2 bars for boolean, 4 bars for PG) */}
          <div data-testid="mq-ask-class-bars" className="space-y-2">
            {question.options.map((opt, idx) => {
              const isEliminated = eliminatedOptionIndices.includes(idx);
              const pct = percentages[idx] ?? 0;
              const count = safeVotes[idx] ?? 0;

              return (
                <div
                  key={`poll-${question.id}-${idx}`}
                  data-testid={`mq-poll-row-${idx}`}
                  className={`rounded-2xl border-2 px-3 py-2.5 ${
                    isEliminated
                      ? 'border-[#1E293B] bg-[#0B1324]/70 opacity-50'
                      : 'border-[#2A3F66] bg-[#132342]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex min-w-0 flex-1 items-center gap-2.5">
                      <span
                        className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl font-display text-sm font-extrabold ${
                          isEliminated
                            ? 'bg-[#1E293B] text-[#64748B]'
                            : 'bg-[#1D4ED8] text-white'
                        }`}
                      >
                        {opt.letter}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-sm font-bold text-white">
                        {isEliminated ? (
                          <span className="line-through text-[#64748B]">
                            Dihilangkan (50:50)
                          </span>
                        ) : (
                          <MathTextRenderer text={opt.label} />
                        )}
                      </span>
                    </div>

                    {/* Percentage & Teacher +/- Controls */}
                    <div className="flex shrink-0 items-center gap-2">
                      <span
                        data-testid={`mq-poll-pct-${idx}`}
                        className="min-w-[44px] text-right font-mono text-sm font-extrabold text-[#FDE68A] tabular-nums sm:text-base"
                      >
                        {pct}%
                      </span>

                      {!isEliminated && (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            data-testid={`mq-poll-minus-${idx}`}
                            aria-label={`Kurangi suara opsi ${opt.letter}`}
                            disabled={count <= 0 && !isSimulated}
                            onClick={() => onAdjustVote(idx, -1)}
                            className="sdp-pressable flex h-10 w-10 items-center justify-center rounded-xl border border-[#3B5B8C] bg-[#0B152A] text-white hover:bg-[#1E3A66] disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <Minus className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <span
                            data-testid={`mq-poll-count-${idx}`}
                            className="min-w-[24px] text-center font-mono text-xs font-extrabold text-[#CBD5E1] tabular-nums"
                          >
                            {count}
                          </span>
                          <button
                            type="button"
                            data-testid={`mq-poll-plus-${idx}`}
                            aria-label={`Tambah suara opsi ${opt.letter}`}
                            onClick={() => onAdjustVote(idx, 1)}
                            className="sdp-pressable flex h-10 w-10 items-center justify-center rounded-xl border border-[#3B5B8C] bg-[#1D4ED8] text-white hover:bg-[#2563EB]"
                          >
                            <Plus className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* High-Contrast Horizontal Progress Bar */}
                  <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[#091224]">
                    <div
                      className={`h-full rounded-full ${
                        isSimulated ? 'bg-[#F59E0B]' : 'bg-[#38BDF8]'
                      } ${reducedMotion ? '' : 'transition-[width] duration-150'}`}
                      style={{width: `${pct}%`}}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex shrink-0 flex-col gap-2 border-t border-[#23395D] bg-[#0B152A] px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <button
            type="button"
            data-testid="mq-poll-simulate-btn"
            onClick={onSimulatePoll}
            className="sdp-pressable inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border-2 border-[#F59E0B] bg-[#2D220D] px-4 text-sm font-extrabold text-[#FEF3C7] hover:bg-[#3F2F12]"
          >
            <Sparkles className="h-4 w-4 text-[#FBBF24]" aria-hidden="true" />
            <span>Simulasi Panduan Diskusi</span>
          </button>

          <button
            type="button"
            data-testid="mq-poll-done-btn"
            onClick={onClose}
            className="sdp-pressable inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#10B981] px-5 font-display text-sm font-extrabold text-[#052E16] hover:bg-[#34D399]"
          >
            <span>Selesai Diskusi &amp; Lanjut</span>
          </button>
        </div>
      </div>
    </div>
  );
};
