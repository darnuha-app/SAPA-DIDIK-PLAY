import React, {useState} from 'react';
import {
  ArrowLeft,
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  FolderOpen,
  HelpCircle,
  RotateCcw,
  Sparkles,
  Trophy,
  X,
  XCircle,
} from 'lucide-react';
import {
  GameConfettiCanvas,
  MathTextRenderer,
  type SessionWinnerSide,
} from '../../sdk';
import {
  STADIUM_ATMOSPHERE_PRESETS,
  type StadiumAtmosphereId,
} from './atmosphere';
import type {TeamSize, TugGameState, TugQuestion} from './engine';
import {IndonesianStudentSvg} from './IndonesianStudentSvg';
import {
  buildSessionQuestionReviewItems,
  deriveTugPodiumSummary,
} from './podiumSummary';
import {PremiumLeftCrest, PremiumRightCrest} from './TeamCrests';

export interface TugOfWarPremiumPodiumProps {
  gameState: Pick<
    TugGameState,
    | 'winner'
    | 'position'
    | 'config'
    | 'stats'
    | 'elapsedMs'
    | 'activePlayerByTeam'
  >;
  questions: readonly TugQuestion[];
  packTitle: string;
  atmosphere: StadiumAtmosphereId;
  reducedMotion: boolean;
  savedLocally: boolean;
  childTouchZone?: boolean;
  onPlayAgain: () => void;
  onChangePack?: () => void;
  onBackToLobby: () => void;
}

const PODIUM_TEAM_SLOTS = [1, 2, 3] as const;

/**
 * Championship Victory Podium Screen for Tarik Tambang Premium (`slot7-victory-podium-16x9.webp`).
 * - Synced to active Stadium Atmosphere (`siang` | `sore` | `malam`) with zero `backdrop-blur`.
 * - Features #1 Gold Champion & #2 Silver Runner-Up Nusantara athlete pedestals,
 *   hanging Harimau Merah & Elang Biru banners, GameConfettiCanvas, 4-col Match Summary,
 *   and working interactive "Pembahasan Soal" drawer.
 * - Preserves all `GameResultPodium` `data-testid` selectors for QA parity.
 */
export const TugOfWarPremiumPodium: React.FC<TugOfWarPremiumPodiumProps> = ({
  gameState,
  questions,
  packTitle,
  atmosphere,
  reducedMotion,
  savedLocally,
  childTouchZone = false,
  onPlayAgain,
  onChangePack,
  onBackToLobby,
}) => {
  const [reviewOpen, setReviewOpen] = useState(false);

  const summary = deriveTugPodiumSummary(gameState);
  const reviewItems = buildSessionQuestionReviewItems(questions);
  const preset =
    STADIUM_ATMOSPHERE_PRESETS[atmosphere] ?? STADIUM_ATMOSPHERE_PRESETS.siang;

  const winner: SessionWinnerSide = summary.winner;
  const isDraw = winner === 'draw';
  const championSide = winner === 'right' ? 'right' : 'left';
  const runnerSide = championSide === 'left' ? 'right' : 'left';

  const championName =
    championSide === 'left'
      ? gameState.config.leftTeamName
      : gameState.config.rightTeamName;
  const runnerName =
    runnerSide === 'left'
      ? gameState.config.leftTeamName
      : gameState.config.rightTeamName;
  const championScore =
    championSide === 'left'
      ? gameState.stats.leftCorrect
      : gameState.stats.rightCorrect;
  const runnerScore =
    runnerSide === 'left'
      ? gameState.stats.leftCorrect
      : gameState.stats.rightCorrect;

  const teamSize: TeamSize = gameState.config.teamSize;
  const championSlotCount = Math.min(3, teamSize);

  const headerAccentClass =
    winner === 'left'
      ? 'border-[#FCA5A5] bg-[#FEF2F2] text-[#991B1B]'
      : winner === 'right'
        ? 'border-[#93C5FD] bg-[#EFF6FF] text-[#1E3A8A]'
        : 'border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]';

  const stageTopBg =
    atmosphere === 'malam'
      ? '#0F1B2D'
      : atmosphere === 'sore'
        ? '#B45309'
        : '#1D6FE8';

  const stageHorizonBg =
    atmosphere === 'malam'
      ? '#1E293B'
      : atmosphere === 'sore'
        ? '#F59E0B'
        : '#60A5FA';

  return (
    <div
      data-testid="game-result-podium"
      data-game-id="tug_of_war_premium"
      data-atmosphere={atmosphere}
      className="relative flex min-h-0 flex-1 flex-col overflow-y-auto bg-[#F7F6F2] p-2 sm:p-4"
    >
      <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-between gap-3 rounded-3xl border-2 border-[#D2DAE4] bg-white p-3 shadow-sm sm:gap-4 sm:p-5">
        {/* TOP: Championship Stadium Scene with Laurel Banner & Gold/Silver Podiums */}
        <section
          aria-label="Panggung Selebrasi Kemenangan"
          className="relative overflow-hidden rounded-2xl border-2 border-[#14532D] bg-[#16A34A] px-3 pt-3 pb-4 text-white sm:rounded-3xl sm:px-6 sm:pt-4 sm:pb-5"
          style={{
            backgroundColor: stageTopBg,
          }}
        >
          {/* Procedural Layered Stadium Sky, Floodlights, Stand & Turf (Zero External Images, Zero Blur) */}
          <svg
            viewBox="0 0 1200 420"
            preserveAspectRatio="xMidYMax slice"
            className="pointer-events-none absolute inset-0 h-full w-full"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="podium-sky-grad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={stageTopBg} />
                <stop offset="68%" stopColor={stageHorizonBg} />
                <stop offset="100%" stopColor={stageHorizonBg} />
              </linearGradient>
              <linearGradient id="podium-turf-grad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#16A34A" />
                <stop offset="100%" stopColor="#14532D" />
              </linearGradient>
            </defs>

            <rect width="1200" height="270" fill="url(#podium-sky-grad)" />

            {/* Stadium Bowl Silhouette */}
            <path
              d="M0 165 Q600 105 1200 165 L1200 265 L0 265 Z"
              fill={atmosphere === 'malam' ? '#1E293B' : '#334155'}
              opacity="0.72"
            />
            <rect
              x="0"
              y="246"
              width="1200"
              height="16"
              fill="#0F1B2D"
              opacity="0.88"
            />

            {/* Floodlight Towers */}
            <g opacity={atmosphere === 'siang' ? '0.55' : '0.92'}>
              <rect x="128" y="46" width="54" height="26" rx="4" fill="#F8FAFC" />
              <rect x="1018" y="46" width="54" height="26" rx="4" fill="#F8FAFC" />
              <polygon
                points="155,72 280,260 65,260"
                fill="#FEF9C3"
                opacity={preset.beamOpacity > 0 ? Math.min(0.28, preset.beamOpacity) : 0.08}
              />
              <polygon
                points="1045,72 1135,260 920,260"
                fill="#FEF9C3"
                opacity={preset.beamOpacity > 0 ? Math.min(0.28, preset.beamOpacity) : 0.08}
              />
            </g>

            {/* Celebration Starbursts */}
            {!reducedMotion && (
              <g opacity="0.88">
                <circle cx="195" cy="86" r="3.5" fill="#FDE047" />
                <circle cx="222" cy="70" r="2.5" fill="#FCA5A5" />
                <circle cx="174" cy="108" r="2.5" fill="#93C5FD" />
                <circle cx="240" cy="96" r="3" fill="#FFFFFF" />

                <circle cx="995" cy="88" r="3.5" fill="#FDE047" />
                <circle cx="972" cy="68" r="2.5" fill="#93C5FD" />
                <circle cx="1024" cy="106" r="2.5" fill="#FCA5A5" />
                <circle cx="955" cy="98" r="3" fill="#FFFFFF" />
              </g>
            )}

            {/* Emerald Championship Turf & Pitch Markings */}
            <rect x="0" y="262" width="1200" height="158" fill="url(#podium-turf-grad)" />
            <ellipse
              cx="600"
              cy="355"
              rx="290"
              ry="42"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="4"
              opacity="0.55"
            />
            <line
              x1="600"
              y1="262"
              x2="600"
              y2="420"
              stroke="#FFFFFF"
              strokeWidth="4"
              opacity="0.65"
            />
          </svg>

          {/* Celebratory Confetti Canvas */}
          <GameConfettiCanvas
            active={true}
            paused={reviewOpen}
            reducedMotion={reducedMotion}
          />

          {/* Top Laurel Celebration Header */}
          <div className="relative z-10 flex flex-col items-center text-center">
            <div className="inline-flex items-center gap-2 rounded-xl border-2 border-[#F59E0B] bg-[#FFFBEB] px-3.5 py-1 text-[11px] font-extrabold tracking-wider text-[#92400E] uppercase shadow-xs sm:text-xs">
              <Award className="h-4 w-4 text-[#D97706]" aria-hidden="true" />
              <span>{summary.winnerRibbonLabel}</span>
            </div>

            <div
              className={`mt-2 inline-flex max-w-full items-center gap-2.5 rounded-2xl border-2 px-4 py-2 shadow-sm sm:px-6 sm:py-2.5 ${headerAccentClass}`}
            >
              {winner === 'left' ? (
                <PremiumLeftCrest className="h-8 w-8 shrink-0 sm:h-10 sm:w-10" />
              ) : winner === 'right' ? (
                <PremiumRightCrest className="h-8 w-8 shrink-0 sm:h-10 sm:w-10" />
              ) : (
                <Sparkles className="h-7 w-7 shrink-0 text-[#D97706]" aria-hidden="true" />
              )}
              <div className="min-w-0 text-left">
                <h2
                  data-testid="podium-winner-heading"
                  className="font-display truncate text-lg font-extrabold tracking-tight sm:text-2xl 2xl:text-3xl"
                >
                  {summary.winnerHeading}
                </h2>
                <p className="truncate text-[11px] font-bold opacity-90 sm:text-xs">
                  Kejuaraan Tarik Tambang Premium · {packTitle} ·{' '}
                  {savedLocally ? 'Hasil tersimpan di perangkat' : 'Ringkasan ronde'}
                </p>
              </div>
            </div>

            <p className="mt-1.5 max-w-2xl text-xs font-bold text-white sm:text-sm">
              {summary.winnerSubtext}
            </p>
          </div>

          {/* Center Championship Podium Display: Crimson Banner | #2 Silver | #1 Gold | Blue Banner */}
          <div className="relative z-10 mt-3 grid grid-cols-1 items-end gap-3 sm:mt-4 sm:grid-cols-12 sm:gap-4">
            {/* Left Team Hanging Banner */}
            <div className="hidden sm:col-span-2 sm:flex sm:flex-col sm:items-center">
              <div className="flex w-full flex-col items-center rounded-b-2xl rounded-t-lg border-2 border-[#F59E0B] bg-[#991B1B] px-2 py-3 text-center shadow-md">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white p-1">
                  <PremiumLeftCrest className="h-9 w-9" />
                </div>
                <p className="mt-2 truncate w-full font-display text-xs font-extrabold text-white">
                  {gameState.config.leftTeamName}
                </p>
                <p className="text-[11px] font-bold text-[#FEF3C7] tabular-nums">
                  {gameState.stats.leftCorrect} Benar
                </p>
              </div>
            </div>

            {/* Podium Stage Center: #1 Gold + #2 Silver */}
            <div className="grid grid-cols-1 items-end gap-2.5 sm:col-span-8 sm:grid-cols-12 sm:gap-3">
              {/* GOLD #1 PEDESTAL */}
              <div className="order-1 flex flex-col items-center sm:order-1 sm:col-span-7">
                {/* Champion Athletes + Trophy */}
                <div className="flex items-end justify-center gap-1">
                  <div className="flex -space-x-4 sm:-space-x-3">
                    {PODIUM_TEAM_SLOTS.slice(0, championSlotCount).map((slot) => (
                      <div
                        key={`champ-${slot}`}
                        className="h-20 w-16 sm:h-24 sm:w-20"
                      >
                        <svg
                          viewBox="-42 -66 84 118"
                          className="h-full w-full overflow-visible"
                          aria-hidden="true"
                        >
                          <IndonesianStudentSvg
                            side={
                              isDraw
                                ? slot === 2
                                  ? 'right'
                                  : 'left'
                                : championSide
                            }
                            playerNumber={slot}
                            x={0}
                            y={0}
                            scale={1}
                            pose="victory_cheer"
                            isHighlighted={slot === 1}
                            reducedMotion={reducedMotion}
                          />
                        </svg>
                      </div>
                    ))}
                  </div>
                  <div className="mb-1 flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border-2 border-[#FEF3C7] bg-[#F59E0B] text-white shadow-md sm:h-14 sm:w-14">
                    <Trophy className="h-7 w-7 sm:h-8 sm:w-8" aria-hidden="true" />
                  </div>
                </div>

                {/* Gold Pedestal Box */}
                <div className="w-full rounded-t-2xl border-2 border-[#FEF08A] bg-[#D97706] px-4 py-2.5 text-center shadow-md">
                  <div className="flex items-center justify-center gap-2">
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#FEF08A] font-display text-sm font-extrabold text-[#78350F]">
                      {isDraw ? '=' : '1'}
                    </span>
                    <span className="font-display truncate text-base font-extrabold text-white sm:text-lg">
                      {isDraw ? `${gameState.config.leftTeamName} & ${gameState.config.rightTeamName}` : championName}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs font-bold text-[#FEF3C7] tabular-nums">
                    {isDraw
                      ? `Skor Seimbang (${gameState.stats.leftCorrect}–${gameState.stats.rightCorrect})`
                      : `Juara Ronde · ${championScore} Jawaban Benar`}
                  </p>
                </div>
              </div>

              {/* SILVER #2 PEDESTAL */}
              <div className="order-2 flex flex-col items-center sm:order-2 sm:col-span-5">
                <div className="flex -space-x-3">
                  {[1, 2].map((slot) => (
                    <div
                      key={`runner-${slot}`}
                      className="h-16 w-14 sm:h-20 sm:w-16"
                    >
                      <svg
                        viewBox="-42 -66 84 118"
                        className="h-full w-full overflow-visible"
                        aria-hidden="true"
                      >
                        <IndonesianStudentSvg
                          side={runnerSide}
                          playerNumber={slot}
                          x={0}
                          y={0}
                          scale={1}
                          pose="victory_clap"
                          isHighlighted={false}
                          reducedMotion={reducedMotion}
                        />
                      </svg>
                    </div>
                  ))}
                </div>

                <div className="w-full rounded-t-2xl border-2 border-[#E2E8F0] bg-[#475569] px-3 py-2 text-center shadow-sm">
                  <div className="flex items-center justify-center gap-2">
                    <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#F1F5F9] font-display text-xs font-extrabold text-[#0F1B2D]">
                      {isDraw ? '=' : '2'}
                    </span>
                    <span className="font-display truncate text-sm font-extrabold text-white sm:text-base">
                      {runnerName}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] font-bold text-[#E2E8F0] tabular-nums">
                    {isDraw
                      ? 'Sama Kuat & Kompak'
                      : `Sportif & Hebat · ${runnerScore} Benar`}
                  </p>
                </div>
              </div>
            </div>

            {/* Right Team Hanging Banner */}
            <div className="hidden sm:col-span-2 sm:flex sm:flex-col sm:items-center">
              <div className="flex w-full flex-col items-center rounded-b-2xl rounded-t-lg border-2 border-[#F59E0B] bg-[#1E3A8A] px-2 py-3 text-center shadow-md">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white p-1">
                  <PremiumRightCrest className="h-9 w-9" />
                </div>
                <p className="mt-2 truncate w-full font-display text-xs font-extrabold text-white">
                  {gameState.config.rightTeamName}
                </p>
                <p className="text-[11px] font-bold text-[#DBEAFE] tabular-nums">
                  {gameState.stats.rightCorrect} Benar
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* MIDDLE: Rekap Pertandingan (Match Summary Strip) */}
        <section aria-label="Rekap Pertandingan">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5 sm:gap-3">
            <div className="rounded-2xl border border-[#BBF7D0] bg-[#ECFDF5] px-3.5 py-2.5">
              <p className="flex items-center gap-1.5 text-xs font-bold text-[#065F46]">
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Benar</span>
              </p>
              <p
                data-testid="podium-stat-correct"
                className="font-display mt-0.5 text-2xl font-extrabold text-[#065F46] tabular-nums"
              >
                {gameState.stats.correctCount}
              </p>
            </div>

            <div className="rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] px-3.5 py-2.5">
              <p className="flex items-center gap-1.5 text-xs font-bold text-[#92400E]">
                <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Salah</span>
              </p>
              <p
                data-testid="podium-stat-incorrect"
                className="font-display mt-0.5 text-2xl font-extrabold text-[#92400E] tabular-nums"
              >
                {gameState.stats.incorrectCount}
              </p>
            </div>

            <div className="rounded-2xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5">
              <p className="flex items-center gap-1.5 text-xs font-bold text-[#475569]">
                <HelpCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Terlewati</span>
              </p>
              <p
                data-testid="podium-stat-timeout"
                className="font-display mt-0.5 text-2xl font-extrabold text-[#334155] tabular-nums"
              >
                {gameState.stats.timeoutCount}
              </p>
            </div>

            <div className="rounded-2xl border border-[#BFDBFE] bg-[#EFF6FF] px-3.5 py-2.5">
              <p className="text-xs font-bold text-[#1E3A8A]">Posisi Akhir</p>
              <p
                data-testid="podium-stat-position"
                className="font-display mt-0.5 truncate text-lg font-extrabold text-[#1D6FE8] tabular-nums sm:text-xl"
                title={summary.stepsDescriptor}
              >
                {summary.finalPositionLabel}
              </p>
            </div>

            <div className="col-span-2 rounded-2xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 sm:col-span-1">
              <p className="flex items-center gap-1.5 text-xs font-bold text-[#5F6A7B]">
                <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Waktu Bermain</span>
              </p>
              <p
                data-testid="podium-stat-duration"
                className="font-display mt-0.5 text-2xl font-extrabold text-[#0F1B2D] tabular-nums"
              >
                {summary.durationFormatted}
              </p>
            </div>
          </div>

          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2 text-xs font-semibold text-[#3D4756]">
            <span>
              Sorotan Akhir: <strong className="text-[#0F1B2D]">{summary.mvpHighlightLabel}</strong>
            </span>
            <span className="tabular-nums">
              {gameState.config.leftTeamName} ({gameState.stats.leftCorrect}) vs{' '}
              {gameState.config.rightTeamName} ({gameState.stats.rightCorrect}) ·{' '}
              {summary.stepsDescriptor}
            </span>
          </div>
        </section>

        {/* BOTTOM: Ergonomic IFP Action Row */}
        <div className="grid grid-cols-1 gap-2.5 border-t border-[#E2E8F0] pt-3 sm:grid-cols-2 lg:grid-cols-4">
          <button
            type="button"
            data-testid="podium-review-btn"
            onClick={() => setReviewOpen(true)}
            disabled={reviewItems.length === 0}
            className={`sdp-pressable inline-flex items-center justify-center gap-2 rounded-2xl border-2 border-[#93C5FD] bg-[#EFF6FF] px-4 text-sm font-extrabold text-[#1E3A8A] hover:bg-[#DBEAFE] disabled:opacity-50 whitespace-nowrap sm:text-base ${
              childTouchZone ? 'min-h-[68px]' : 'min-h-[58px]'
            }`}
          >
            <BookOpen className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>Pembahasan Soal</span>
          </button>

          <button
            type="button"
            data-testid="podium-play-again-btn"
            data-start="true"
            onClick={onPlayAgain}
            className={`sdp-pressable inline-flex items-center justify-center gap-2 rounded-2xl bg-[#E14B4B] px-5 text-sm font-extrabold text-white hover:bg-[#B91C1C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E14B4B] whitespace-nowrap sm:text-base ${
              childTouchZone ? 'min-h-[68px]' : 'min-h-[58px]'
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
              className={`sdp-pressable inline-flex items-center justify-center gap-2 rounded-2xl border-2 border-[#CBD5E1] bg-[#F8FAFC] px-4 text-sm font-extrabold text-[#0F1B2D] hover:bg-[#E8EEF5] whitespace-nowrap sm:text-base ${
                childTouchZone ? 'min-h-[68px]' : 'min-h-[58px]'
              }`}
            >
              <FolderOpen className="h-5 w-5 shrink-0 text-[#16A34A]" aria-hidden="true" />
              <span>Ganti Paket</span>
            </button>
          )}

          <button
            type="button"
            data-testid="podium-back-btn"
            onClick={onBackToLobby}
            className={`sdp-pressable inline-flex items-center justify-center gap-2 rounded-2xl border-2 border-[#FDE68A] bg-[#FFFBEB] px-4 text-sm font-extrabold text-[#92400E] hover:bg-[#FEF3C7] whitespace-nowrap sm:text-base ${
              childTouchZone ? 'min-h-[68px]' : 'min-h-[58px]'
            } ${!onChangePack ? 'lg:col-span-2' : ''}`}
          >
            <ArrowLeft className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>Kembali ke Lobby</span>
          </button>
        </div>
      </div>

      {/* Modal Pembahasan Soal Kelas */}
      {reviewOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Pembahasan soal pertandingan"
          data-testid="podium-review-modal"
          className="absolute inset-0 z-30 flex items-center justify-center bg-[#0F1B2D]/80 p-3 sm:p-6"
        >
          <div className="flex max-h-[88dvh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border-2 border-[#93C5FD] bg-white shadow-xl">
            <div className="flex items-center justify-between gap-3 border-b border-[#E2E8F0] px-5 py-4">
              <div className="min-w-0">
                <h3 className="font-display truncate text-lg font-extrabold text-[#0F1B2D] sm:text-xl">
                  Pembahasan Soal · {packTitle}
                </h3>
                <p className="text-xs font-semibold text-[#5F6A7B]">
                  Ringkasan kunci jawaban &amp; pembahasan ({reviewItems.length} soal)
                </p>
              </div>
              <button
                type="button"
                data-testid="podium-review-close-btn"
                aria-label="Tutup pembahasan soal"
                onClick={() => setReviewOpen(false)}
                className="sdp-pressable flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-[#0F1B2D] hover:bg-[#E8EEF5]"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-4 sm:p-5">
              {reviewItems.map((item) => (
                <article
                  key={item.id}
                  className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4"
                >
                  <p className="text-xs font-bold text-[#5F6A7B] tabular-nums">
                    Soal #{item.index} · {item.typeLabel}
                  </p>
                  <div className="font-display mt-1 text-base font-extrabold text-[#0F1B2D]">
                    <MathTextRenderer text={item.prompt} />
                  </div>
                  <div className="mt-2.5 flex items-center gap-2 rounded-xl border border-[#86EFAC] bg-[#ECFDF5] px-3 py-2 text-sm font-extrabold text-[#14532D]">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#16A34A] text-xs text-white">
                      {item.correctLetter}
                    </span>
                    <div className="min-w-0 flex-1">
                      <MathTextRenderer text={item.correctLabel} />
                    </div>
                  </div>
                  {item.pembahasan && (
                    <div className="mt-2 text-xs leading-relaxed font-medium text-[#3D4756] sm:text-sm">
                      <MathTextRenderer text={item.pembahasan} />
                    </div>
                  )}
                </article>
              ))}
            </div>

            <div className="border-t border-[#E2E8F0] px-5 py-3 text-right">
              <button
                type="button"
                onClick={() => setReviewOpen(false)}
                className="sdp-pressable min-h-[48px] rounded-xl bg-[#1D6FE8] px-6 text-sm font-extrabold text-white hover:bg-[#1658BE]"
              >
                Tutup Pembahasan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
