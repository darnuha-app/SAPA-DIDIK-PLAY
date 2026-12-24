import React from 'react';
import {
  ArrowLeft,
  Award,
  Check,
  Clock,
  Compass,
  Flag,
  FolderOpen,
  RotateCcw,
  Shield,
  X,
} from 'lucide-react';
import {
  GameConfettiCanvas,
  MathTextRenderer,
  formatDurationMmSs,
} from '../../sdk';
import {
  computeMillionaireActiveDurationSeconds,
  formatAltitudeMdpl,
  getCurrentQuestion,
  resolveMillionaireTeamWinner,
  type MillionaireGameState,
} from './engine';

interface MillionaireCertificateProps {
  gameState: MillionaireGameState;
  packTitle: string;
  savedLocally: boolean;
  reducedMotion?: boolean;
  onPlayAgain: () => void;
  onChangePack?: () => void;
  onBackToLobby: () => void;
}

const LIFELINE_DISPLAY_NAMES: Record<string, string> = {
  fifty_fifty: '50:50',
  ask_class: 'Tanya Kelas',
  hint_or_swap: 'Petunjuk/Ganti',
};

/**
 * Climber Achievement Certificate Screen for Puncak Juara Ilmu.
 * Displays WINNER ("PUNCAK JUARA!"), WALK_AWAY ("BERHENTI AMAN"), TIMEOUT ("WAKTU HABIS"),
 * or WRONG ("GUGUR DI JALUR") strictly using MDPL elevation points (zero currency symbols).
 */
export const MillionaireCertificate: React.FC<MillionaireCertificateProps> = ({
  gameState,
  packTitle,
  savedLocally,
  reducedMotion = false,
  onPlayAgain,
  onChangePack,
  onBackToLobby,
}) => {
  const isTeamMode = gameState.playMode === 'local_teams';
  const status = gameState.endStatus ?? 'WALK_AWAY';
  const isWinner = status === 'WINNER';
  const isWalkAway = status === 'WALK_AWAY';
  const isTimeout = status === 'TIMEOUT';
  const isWrong = status === 'WRONG';
  const showCorrectReview = !isTeamMode && (isWrong || isTimeout);

  const teamWinnerSide = resolveMillionaireTeamWinner(gameState);
  const winningTeamLabel =
    teamWinnerSide === 'left'
      ? `${gameState.teamNames[0]} Unggul!`
      : teamWinnerSide === 'right'
        ? `${gameState.teamNames[1]} Unggul!`
        : 'Hasil Seri Seimbang!';

  const durationSeconds = computeMillionaireActiveDurationSeconds(gameState);

  const lastQuestion = getCurrentQuestion(gameState);
  const correctOpt =
    showCorrectReview && lastQuestion && gameState.revealedCorrectIndex !== null
      ? lastQuestion.options[gameState.revealedCorrectIndex] ?? null
      : null;

  const badgeTitle = isTeamMode
    ? isWalkAway
      ? 'EKSPEDISI SELESAI'
      : 'JUARA TIM PUNCAK!'
    : isWinner
      ? 'PUNCAK JUARA!'
      : isWalkAway
        ? 'BERHENTI AMAN'
        : isTimeout
          ? 'WAKTU HABIS'
          : 'GUGUR DI JALUR';

  const headline = isTeamMode
    ? winningTeamLabel
    : isWinner
      ? 'Selamat! Kamu Menaklukkan Puncak Pengetahuan!'
      : isWalkAway
        ? 'Keputusan Bijak! Poin Ketinggian Berhasil Diamankan'
        : isTimeout
          ? 'Waktu Habis — Poin Titik Aman Tersimpan'
          : 'Tetap Semangat! Jalur Pendakian Siap Dicoba Lagi';

  const lifelineSummary =
    gameState.lifelinesUsed.length > 0
      ? gameState.lifelinesUsed
          .map((id) => LIFELINE_DISPLAY_NAMES[id] ?? id)
          .join(', ')
      : 'Tanpa Bantuan';

  return (
    <div
      data-testid="mq-certificate"
      data-end-status={status}
      className="relative flex min-h-0 flex-1 flex-col items-center justify-start overflow-y-auto rounded-3xl bg-gradient-to-b from-[#091224] via-[#112240] to-[#172E54] px-3 py-4 text-white sm:justify-center sm:px-6 sm:py-6 phone-landscape:justify-start! phone-landscape:py-2!"
    >
      <GameConfettiCanvas active={isWinner} reducedMotion={reducedMotion} />

      <section className="relative z-10 w-full max-w-2xl rounded-3xl border-2 border-[#3B5B8C] bg-[#0F1B33] p-5 text-center shadow-2xl sm:p-7 phone-landscape:rounded-2xl! phone-landscape:p-4!">
        {/* Emblem Crest */}
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-[#F59E0B] bg-[#2D220D] text-[#FBBF24] sm:h-20 sm:w-20">
          {isWinner ? (
            <Flag className="h-9 w-9 sm:h-10 sm:w-10" aria-hidden="true" />
          ) : isWalkAway ? (
            <Shield className="h-9 w-9 text-[#34D399] sm:h-10 sm:w-10" aria-hidden="true" />
          ) : isTimeout ? (
            <Clock className="h-9 w-9 text-[#FBBF24] sm:h-10 sm:w-10" aria-hidden="true" />
          ) : (
            <Award className="h-9 w-9 text-[#93C5FD] sm:h-10 sm:w-10" aria-hidden="true" />
          )}
        </div>

        {/* Status Banner Label */}
        <div className="mt-3">
          <span
            data-testid="mq-end-status-label"
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1 text-xs font-extrabold tracking-wider sm:text-sm ${
              isWinner
                ? 'bg-[#F59E0B] text-[#0B1324]'
                : isWalkAway
                  ? 'bg-[#10B981] text-[#052E16]'
                  : isTimeout
                    ? 'bg-[#991B1B] text-[#FEE2E2]'
                    : 'bg-[#1E3A66] text-[#BAE6FD]'
            }`}
          >
            {isWinner ? (
              <Check className="h-4 w-4 stroke-[3]" aria-hidden="true" />
            ) : isWalkAway ? (
              <Shield className="h-4 w-4" aria-hidden="true" />
            ) : isTimeout ? (
              <Clock className="h-4 w-4" aria-hidden="true" />
            ) : (
              <X className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{badgeTitle}</span>
          </span>
        </div>

        <h2 className="font-display mt-3 text-xl font-extrabold leading-tight text-white [text-wrap:balance] sm:text-2xl min-[1440px]:text-3xl!">
          {headline}
        </h2>
        <p className="mt-1 text-xs font-semibold text-[#93C5FD] sm:text-sm">
          Sertifikat Pendaki · {packTitle}
        </p>

        {/* Hero Elevation Metric or 2-Team Scoreboard */}
        {isTeamMode ? (
          <div
            data-testid="mq-certificate-team-scores"
            className="mt-4 grid grid-cols-2 gap-3 text-left"
          >
            <div
              className={`rounded-2xl border-2 p-3.5 ${
                teamWinnerSide === 'left'
                  ? 'border-[#F59E0B] bg-[#2D1420]'
                  : 'border-[#EF4444]/40 bg-[#0B152A]'
              }`}
            >
              <p className="flex items-center justify-between gap-1 text-xs font-extrabold text-[#FCA5A5]">
                <span className="truncate">{gameState.teamNames[0]}</span>
                {teamWinnerSide === 'left' && <span>★</span>}
              </p>
              <p className="mt-1 font-mono text-xl font-extrabold text-white tabular-nums sm:text-2xl">
                {formatAltitudeMdpl(gameState.teamPoints[0])}
              </p>
              <p className="mt-0.5 text-[11px] font-semibold text-[#CBD5E1]">
                {gameState.teamCorrectCounts[0]} benar
              </p>
            </div>

            <div
              className={`rounded-2xl border-2 p-3.5 ${
                teamWinnerSide === 'right'
                  ? 'border-[#F59E0B] bg-[#0C2547]'
                  : 'border-[#38BDF8]/40 bg-[#0B152A]'
              }`}
            >
              <p className="flex items-center justify-between gap-1 text-xs font-extrabold text-[#7DD3FC]">
                <span className="truncate">{gameState.teamNames[1]}</span>
                {teamWinnerSide === 'right' && <span>★</span>}
              </p>
              <p className="mt-1 font-mono text-xl font-extrabold text-white tabular-nums sm:text-2xl">
                {formatAltitudeMdpl(gameState.teamPoints[1])}
              </p>
              <p className="mt-0.5 text-[11px] font-semibold text-[#CBD5E1]">
                {gameState.teamCorrectCounts[1]} benar
              </p>
            </div>
          </div>
        ) : (
          <div className="mt-4 rounded-2xl border-2 border-[#2A3F66] bg-[#0B152A] px-4 py-4">
            <p className="text-xs font-bold tracking-wide text-[#94A3B8]">
              KETINGGIAN TERSIMPAN
            </p>
            <p
              data-testid="mq-certificate-points"
              className="mt-1 font-mono text-3xl font-extrabold text-[#FDE68A] tabular-nums sm:text-4xl min-[1440px]:text-5xl!"
            >
              {formatAltitudeMdpl(gameState.pointsEarned)}
            </p>
          </div>
        )}

        {/* 3 Compact Tabular Stat Tiles */}
        <div className="mt-3.5 grid grid-cols-3 gap-2.5 text-left">
          <div className="rounded-2xl border border-[#23395D] bg-[#132342] p-3">
            <span className="block text-[11px] font-bold text-[#93C5FD]">
              Pos Tercapai
            </span>
            <span
              data-testid="mq-certificate-pos"
              className="mt-1 block font-mono text-base font-extrabold text-white tabular-nums sm:text-lg"
            >
              {gameState.reachedLevel} / {gameState.ladder.length}
            </span>
          </div>

          <div className="rounded-2xl border border-[#23395D] bg-[#132342] p-3">
            <span className="flex items-center gap-1 text-[11px] font-bold text-[#93C5FD]">
              <Compass className="h-3.5 w-3.5 text-[#FBBF24]" aria-hidden="true" />
              <span>Bantuan</span>
            </span>
            <span className="mt-1 block truncate text-xs font-extrabold text-white sm:text-sm">
              {lifelineSummary}
            </span>
          </div>

          <div className="rounded-2xl border border-[#23395D] bg-[#132342] p-3">
            <span className="flex items-center gap-1 text-[11px] font-bold text-[#93C5FD]">
              <Clock className="h-3.5 w-3.5 text-[#34D399]" aria-hidden="true" />
              <span>Durasi</span>
            </span>
            <span className="mt-1 block font-mono text-base font-extrabold text-white tabular-nums sm:text-lg">
              {formatDurationMmSs(durationSeconds)}
            </span>
          </div>
        </div>

        {/* If WRONG or TIMEOUT, show clear educational review of the correct answer + explanation */}
        {showCorrectReview && correctOpt && (
          <div
            data-testid="mq-wrong-review"
            className="mt-3.5 rounded-2xl border border-[#10B981]/60 bg-[#0A2922] p-3.5 text-left text-xs text-[#D1FAE5] sm:text-sm"
          >
            <p className="flex items-center gap-1.5 font-extrabold text-[#34D399]">
              <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                Jawaban Benar ({correctOpt.letter}):{' '}
                <MathTextRenderer text={correctOpt.label} />
              </span>
            </p>
            {lastQuestion?.pembahasan && (
              <p className="mt-1 leading-relaxed text-[#A7F3D0]">
                <MathTextRenderer text={lastQuestion.pembahasan} />
              </p>
            )}
          </div>
        )}

        {/* Offline Score Saved Note */}
        <p className="mt-3 text-xs font-semibold text-[#94A3B8]">
          {savedLocally
            ? 'Hasil sesi tersimpan offline di perangkat ini.'
            : 'Menyimpan ringkasan sesi ke perangkat...'}
        </p>

        {/* Action Buttons */}
        <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
          <button
            type="button"
            data-testid="mq-play-again-btn"
            data-start="true"
            onClick={onPlayAgain}
            className="sdp-pressable inline-flex min-h-[52px] flex-1 items-center justify-center gap-2 rounded-2xl bg-[#F59E0B] px-5 font-display text-sm font-extrabold text-[#0B1324] hover:bg-[#FBBF24] sm:text-base"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Main Lagi</span>
          </button>

          {onChangePack && (
            <button
              type="button"
              data-testid="mq-change-pack-btn"
              onClick={onChangePack}
              className="sdp-pressable inline-flex min-h-[52px] flex-1 items-center justify-center gap-2 rounded-2xl border-2 border-[#3B5B8C] bg-[#15284A] px-5 text-sm font-extrabold text-white hover:bg-[#1E3A66]"
            >
              <FolderOpen className="h-4 w-4" aria-hidden="true" />
              <span>Ganti Paket</span>
            </button>
          )}

          <button
            type="button"
            data-testid="mq-back-lobby-btn"
            onClick={onBackToLobby}
            className="sdp-pressable inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border-2 border-[#2A3F66] bg-[#0B152A] px-5 text-sm font-bold text-[#CBD5E1] hover:border-[#4B6CA3] hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Kembali</span>
          </button>
        </div>
      </section>
    </div>
  );
};
