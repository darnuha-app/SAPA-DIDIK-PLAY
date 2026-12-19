import React from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  FolderOpen,
  HelpCircle,
  RotateCcw,
  Sparkles,
  Trophy,
  XCircle,
} from 'lucide-react';
import type {SessionWinnerSide} from '../storage/schema';

export interface GameResultTeamSummary {
  name: string;
  scoreLabel: string;
  accentHex: string;
  badgeIcon: React.ReactNode;
}

export interface GameResultPodiumProps {
  gameTitle: string;
  packTitle: string;
  winner: SessionWinnerSide;
  winnerHeading: string;
  winnerSubtext: string;
  leftTeam: GameResultTeamSummary;
  rightTeam: GameResultTeamSummary;
  correctCount: number;
  incorrectCount: number;
  timeoutCount: number;
  finalPositionLabel: string;
  durationSeconds: number;
  savedLocally: boolean;
  childTouchZone?: boolean;
  onPlayAgain: () => void;
  onChangePack?: () => void;
  onBackToLobby: () => void;
}

export function formatDurationMmSs(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/**
 * Shared Reusable Result Podium Component for all 20+ SapaDidik Play classroom games.
 * Anti-shaming, joyful, high-contrast IFP layout with ergonomic >= 64px action buttons.
 */
export const GameResultPodium: React.FC<GameResultPodiumProps> = ({
  gameTitle,
  packTitle,
  winner,
  winnerHeading,
  winnerSubtext,
  leftTeam,
  rightTeam,
  correctCount,
  incorrectCount,
  timeoutCount,
  finalPositionLabel,
  durationSeconds,
  savedLocally,
  childTouchZone = false,
  onPlayAgain,
  onChangePack,
  onBackToLobby,
}) => {
  const winnerTint =
    winner === 'left'
      ? 'border-[#FECACA] bg-[#FEF2F2]'
      : winner === 'right'
        ? 'border-[#BFDBFE] bg-[#EFF6FF]'
        : 'border-[#FDE68A] bg-[#FEF7E6]';

  const winnerAccent =
    winner === 'left'
      ? 'bg-[#DC2626] text-white'
      : winner === 'right'
        ? 'bg-[#1D4ED8] text-white'
        : 'bg-[#D97706] text-white';

  return (
    <div
      data-testid="game-result-podium"
      className="flex min-h-0 flex-1 items-center justify-center overflow-y-auto p-2 sm:p-4"
    >
      <section className="flex w-full max-w-4xl flex-col gap-5 rounded-3xl border-2 border-[#D2DAE4] bg-white p-5 shadow-sm sm:p-7">
        {/* Celebration Banner */}
        <div
          className={`flex flex-col items-center justify-between gap-4 rounded-2xl border-2 p-5 text-center sm:flex-row sm:text-left ${winnerTint}`}
        >
          <div className="flex flex-col items-center gap-3.5 sm:flex-row">
            <div
              className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl shadow-xs ${winnerAccent}`}
            >
              {winner === 'draw' ? (
                <Sparkles className="h-9 w-9" aria-hidden="true" />
              ) : (
                <Trophy className="h-9 w-9" aria-hidden="true" />
              )}
            </div>
            <div>
              <p className="text-xs font-bold text-[#5F6A7B]">
                {gameTitle} · {packTitle}
              </p>
              <h2
                data-testid="podium-winner-heading"
                className="font-display mt-0.5 text-2xl font-extrabold tracking-tight text-[#151B26] sm:text-3xl"
              >
                {winnerHeading}
              </h2>
              <p className="mt-1 text-sm font-semibold text-[#3D4756]">
                {winnerSubtext}
              </p>
            </div>
          </div>

          <div className="shrink-0 text-right">
            <p className="text-xs font-semibold text-[#5F6A7B]">
              {savedLocally ? 'Hasil tersimpan di perangkat' : 'Ringkasan ronde'}
            </p>
          </div>
        </div>

        {/* Team Comparison Podium Row */}
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          {[
            {side: 'left' as const, data: leftTeam},
            {side: 'right' as const, data: rightTeam},
          ].map(({side, data}) => {
            const isWinner = winner === side;
            return (
              <div
                key={side}
                className={`flex items-center justify-between gap-3 rounded-2xl border-2 p-4 ${
                  isWinner
                    ? 'border-[#151B26] bg-[#F8FAFC]'
                    : 'border-[#E2E8F0] bg-white'
                }`}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-white"
                    style={{backgroundColor: data.accentHex}}
                  >
                    {data.badgeIcon}
                  </div>
                  <div className="min-w-0">
                    <p className="font-display truncate text-lg font-extrabold text-[#151B26]">
                      {data.name}
                    </p>
                    <p className="text-xs font-semibold text-[#5F6A7B]">
                      {isWinner
                        ? 'Juara Ronde Ini'
                        : winner === 'draw'
                          ? 'Sama Kuat & Kompak'
                          : 'Tetap Semangat & Hebat'}
                    </p>
                  </div>
                </div>
                <p className="font-display shrink-0 text-lg font-extrabold text-[#151B26] tabular-nums">
                  {data.scoreLabel}
                </p>
              </div>
            );
          })}
        </div>

        {/* Quantitative Classroom Metrics */}
        <div className="grid grid-cols-2 gap-3 border-t border-[#E2E8F0] pt-4 sm:grid-cols-5">
          <div className="rounded-2xl bg-[#ECFDF5] px-3.5 py-3">
            <p className="flex items-center gap-1.5 text-xs font-bold text-[#065F46]">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Benar</span>
            </p>
            <p
              data-testid="podium-stat-correct"
              className="font-display mt-1 text-2xl font-extrabold text-[#065F46] tabular-nums"
            >
              {correctCount}
            </p>
          </div>

          <div className="rounded-2xl bg-[#FEF7E6] px-3.5 py-3">
            <p className="flex items-center gap-1.5 text-xs font-bold text-[#92400E]">
              <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Salah</span>
            </p>
            <p
              data-testid="podium-stat-incorrect"
              className="font-display mt-1 text-2xl font-extrabold text-[#92400E] tabular-nums"
            >
              {incorrectCount}
            </p>
          </div>

          <div className="rounded-2xl bg-[#F1F5F9] px-3.5 py-3">
            <p className="flex items-center gap-1.5 text-xs font-bold text-[#475569]">
              <HelpCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Terlewati</span>
            </p>
            <p
              data-testid="podium-stat-timeout"
              className="font-display mt-1 text-2xl font-extrabold text-[#334155] tabular-nums"
            >
              {timeoutCount}
            </p>
          </div>

          <div className="rounded-2xl bg-[#EEF3FF] px-3.5 py-3">
            <p className="text-xs font-bold text-[#1E3A8A]">Posisi Akhir</p>
            <p
              data-testid="podium-stat-position"
              className="font-display mt-1 truncate text-xl font-extrabold text-[#1B4FD8] tabular-nums"
            >
              {finalPositionLabel}
            </p>
          </div>

          <div className="col-span-2 rounded-2xl bg-[#F8FAFC] px-3.5 py-3 sm:col-span-1">
            <p className="flex items-center gap-1.5 text-xs font-bold text-[#5F6A7B]">
              <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Durasi</span>
            </p>
            <p
              data-testid="podium-stat-duration"
              className="font-display mt-1 text-2xl font-extrabold text-[#151B26] tabular-nums"
            >
              {formatDurationMmSs(durationSeconds)}
            </p>
          </div>
        </div>

        {/* Ergonomic IFP Action Row */}
        <div className="grid grid-cols-1 gap-3 border-t border-[#E2E8F0] pt-4 sm:grid-cols-3">
          <button
            type="button"
            data-testid="podium-play-again-btn"
            data-start="true"
            onClick={onPlayAgain}
            className={`sdp-pressable inline-flex items-center justify-center gap-2.5 rounded-2xl bg-[#1B4FD8] px-5 text-base font-extrabold text-white hover:bg-[#163FB0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B4FD8] whitespace-nowrap ${
              childTouchZone ? 'min-h-[68px]' : 'min-h-[60px]'
            }`}
          >
            <RotateCcw className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>Main Lagi</span>
          </button>

          {onChangePack && (
            <button
              type="button"
              data-testid="podium-change-pack-btn"
              onClick={onChangePack}
              className={`sdp-pressable inline-flex items-center justify-center gap-2.5 rounded-2xl border-2 border-[#CBD5E1] bg-[#F8FAFC] px-5 text-base font-extrabold text-[#151B26] hover:bg-[#E8EEF5] whitespace-nowrap ${
                childTouchZone ? 'min-h-[68px]' : 'min-h-[60px]'
              }`}
            >
              <FolderOpen className="h-5 w-5 shrink-0 text-[#0F766E]" aria-hidden="true" />
              <span>Ganti Paket</span>
            </button>
          )}

          <button
            type="button"
            data-testid="podium-back-btn"
            onClick={onBackToLobby}
            className={`sdp-pressable inline-flex items-center justify-center gap-2.5 rounded-2xl border-2 border-[#CBD5E1] bg-white px-5 text-base font-extrabold text-[#151B26] hover:bg-[#F1F5F9] whitespace-nowrap ${
              childTouchZone ? 'min-h-[68px]' : 'min-h-[60px]'
            }`}
          >
            <ArrowLeft className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>Kembali</span>
          </button>
        </div>
      </section>
    </div>
  );
};
