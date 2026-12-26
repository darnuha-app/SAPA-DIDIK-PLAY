import React, {useEffect, useState} from 'react';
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

  useEffect(() => {
    if (!reviewOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setReviewOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [reviewOpen]);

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
      className="relative flex min-h-0 flex-1 flex-col overflow-y-auto bg-[#F7F6F2] pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pl-[max(0.5rem,env(safe-area-inset-left))] pr-[max(0.5rem,env(safe-area-inset-right))] sm:p-4 phone-landscape:py-1.5!"
    >
      <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-between gap-2.5 rounded-2xl border-2 border-[#D2DAE4] bg-white p-2.5 shadow-sm sm:gap-4 sm:rounded-3xl sm:p-5 phone-landscape:gap-2! phone-landscape:rounded-2xl! phone-landscape:p-2.5!">
        {/* TOP: Championship Stadium Scene with Laurel Banner & Gold/Silver Podiums */}
        <section
          aria-label="Panggung Selebrasi Kemenangan"
          className="relative overflow-hidden rounded-2xl border-2 border-[#14532D] bg-[#16A34A] px-2.5 pt-2.5 pb-3 text-white sm:rounded-3xl sm:px-6 sm:pt-4 sm:pb-5 phone-landscape:rounded-xl! phone-landscape:px-3! phone-landscape:pt-2! phone-landscape:pb-2!"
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
          <div className="relative z-10 flex flex-col items-center text-center phone-landscape:flex-row! phone-landscape:items-center! phone-landscape:justify-between! phone-landscape:gap-2! phone-landscape:text-left!">
            <div className="inline-flex items-center gap-1.5 rounded-xl border-2 border-[#F59E0B] bg-[#FFFBEB] px-3 py-0.5 text-[10px] font-extrabold tracking-wider text-[#92400E] uppercase shadow-xs sm:gap-2 sm:px-3.5 sm:py-1 sm:text-xs phone-landscape:shrink-0! phone-landscape:px-2.5! phone-landscape:text-[10px]!">
              <Award className="h-3.5 w-3.5 text-[#D97706] sm:h-4 sm:w-4" aria-hidden="true" />
              <span>{summary.winnerRibbonLabel}</span>
            </div>

            <div
              className={`mt-1.5 inline-flex max-w-full items-center gap-2 rounded-2xl border-2 px-3 py-1.5 shadow-sm sm:mt-2 sm:gap-2.5 sm:px-6 sm:py-2.5 phone-landscape:mt-0! phone-landscape:min-w-0! phone-landscape:flex-1! phone-landscape:rounded-xl! phone-landscape:px-3! phone-landscape:py-1! ${headerAccentClass}`}
            >
              {winner === 'left' ? (
                <PremiumLeftCrest className="h-7 w-7 shrink-0 sm:h-10 sm:w-10 phone-landscape:h-6! phone-landscape:w-6!" />
              ) : winner === 'right' ? (
                <PremiumRightCrest className="h-7 w-7 shrink-0 sm:h-10 sm:w-10 phone-landscape:h-6! phone-landscape:w-6!" />
              ) : (
                <Sparkles className="h-6 w-6 shrink-0 text-[#D97706] sm:h-7 sm:w-7" aria-hidden="true" />
              )}
              <div className="min-w-0 text-left">
                <h2
                  data-testid="podium-winner-heading"
                  className="font-display truncate text-base font-extrabold tracking-tight sm:text-2xl 2xl:text-3xl phone-landscape:text-sm!"
                >
                  {summary.winnerHeading}
                </h2>
                <p className="truncate text-[10px] font-bold opacity-90 sm:text-xs phone-landscape:text-[10px]!">
                  Kejuaraan Tarik Tambang Premium · {packTitle} ·{' '}
                  {savedLocally ? 'Hasil tersimpan di perangkat' : 'Ringkasan ronde'}
                </p>
              </div>
            </div>

            <p className="mt-1 max-w-2xl text-[11px] font-bold text-white sm:mt-1.5 sm:text-sm phone-landscape:hidden!">
              {summary.winnerSubtext}
            </p>
          </div>

          {/* Center Championship Podium Display: Crimson Banner | #1 Gold | #2 Silver | Blue Banner */}
          <div className="relative z-10 mt-2.5 grid grid-cols-1 items-end gap-2 sm:mt-4 sm:grid-cols-12 sm:gap-4 phone-landscape:mt-1.5! phone-landscape:grid-cols-12! phone-landscape:gap-2!">
            {/* Left Team Hanging Banner */}
            <div className="hidden sm:col-span-2 sm:flex sm:flex-col sm:items-center phone-landscape:col-span-2! phone-landscape:flex! phone-landscape:flex-col! phone-landscape:items-center!">
              <div className="flex w-full flex-col items-center rounded-b-2xl rounded-t-lg border-2 border-[#F59E0B] bg-[#991B1B] px-2 py-3 text-center shadow-md phone-landscape:rounded-b-xl! phone-landscape:px-1.5! phone-landscape:py-1.5!">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white p-1 phone-landscape:h-7! phone-landscape:w-7! phone-landscape:rounded-lg! phone-landscape:p-0.5!">
                  <PremiumLeftCrest className="h-9 w-9 phone-landscape:h-6! phone-landscape:w-6!" />
                </div>
                <p className="mt-2 w-full truncate font-display text-xs font-extrabold text-white phone-landscape:mt-1! phone-landscape:text-[10px]!">
                  {gameState.config.leftTeamName}
                </p>
                <p className="text-[11px] font-bold text-[#FEF3C7] tabular-nums phone-landscape:text-[10px]!">
                  {gameState.stats.leftCorrect} Benar
                </p>
              </div>
            </div>

            {/* Podium Stage Center: Side-by-Side #1 Gold + #2 Silver on ALL viewports (HP Portrait, HP Landscape, Desktop/IFP) */}
            <div className="grid grid-cols-12 items-end gap-2 sm:col-span-8 sm:gap-3 phone-landscape:col-span-8! phone-landscape:gap-2!">
              {/* GOLD #1 PEDESTAL */}
              <div className="order-1 col-span-7 flex flex-col items-center">
                {/* Champion Athletes + Trophy */}
                <div className="flex items-end justify-center gap-0.5 sm:gap-1">
                  <div className="flex -space-x-3.5 sm:-space-x-3">
                    {PODIUM_TEAM_SLOTS.slice(0, championSlotCount).map((slot) => (
                      <div
                        key={`champ-${slot}`}
                        className="h-14 w-11 sm:h-24 sm:w-20 phone-landscape:h-12! phone-landscape:w-10!"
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
                  <div className="mb-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 border-[#FEF3C7] bg-[#F59E0B] text-white shadow-md sm:h-14 sm:w-14 sm:rounded-2xl phone-landscape:h-8! phone-landscape:w-8! phone-landscape:rounded-lg!">
                    <Trophy className="h-5 w-5 sm:h-8 sm:w-8 phone-landscape:h-4! phone-landscape:w-4!" aria-hidden="true" />
                  </div>
                </div>

                {/* Gold Pedestal Box */}
                <div className="w-full rounded-t-xl border-2 border-[#FEF08A] bg-[#D97706] px-2.5 py-2 text-center shadow-md sm:rounded-t-2xl sm:px-4 sm:py-2.5 phone-landscape:px-2.5! phone-landscape:py-1!">
                  <div className="flex items-center justify-center gap-1.5 sm:gap-2">
                    <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#FEF08A] font-display text-xs font-extrabold text-[#78350F] sm:h-7 sm:w-7 sm:text-sm phone-landscape:h-5! phone-landscape:w-5! phone-landscape:text-[11px]!">
                      {isDraw ? '=' : '1'}
                    </span>
                    <span className="font-display truncate text-xs font-extrabold text-white sm:text-lg phone-landscape:text-xs!">
                      {isDraw ? `${gameState.config.leftTeamName} & ${gameState.config.rightTeamName}` : championName}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-[10px] font-bold text-[#FEF3C7] tabular-nums sm:text-xs phone-landscape:text-[10px]!">
                    {isDraw
                      ? `Skor Seimbang (${gameState.stats.leftCorrect}–${gameState.stats.rightCorrect})`
                      : `Juara Ronde · ${championScore} Benar`}
                  </p>
                </div>
              </div>

              {/* SILVER #2 PEDESTAL */}
              <div className="order-2 col-span-5 flex flex-col items-center">
                <div className="flex -space-x-3">
                  {[1, 2].map((slot) => (
                    <div
                      key={`runner-${slot}`}
                      className="h-12 w-10 sm:h-20 sm:w-16 phone-landscape:h-10! phone-landscape:w-9!"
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

                <div className="w-full rounded-t-xl border-2 border-[#E2E8F0] bg-[#475569] px-2 py-1.5 text-center shadow-sm sm:rounded-t-2xl sm:px-3 sm:py-2 phone-landscape:px-2! phone-landscape:py-1!">
                  <div className="flex items-center justify-center gap-1 sm:gap-2">
                    <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#F1F5F9] font-display text-[11px] font-extrabold text-[#0F1B2D] sm:h-6 sm:w-6 sm:text-xs phone-landscape:h-5! phone-landscape:w-5! phone-landscape:text-[10px]!">
                      {isDraw ? '=' : '2'}
                    </span>
                    <span className="font-display truncate text-xs font-extrabold text-white sm:text-base phone-landscape:text-xs!">
                      {runnerName}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-[10px] font-bold text-[#E2E8F0] tabular-nums sm:text-[11px] phone-landscape:text-[10px]!">
                    {isDraw
                      ? 'Sama Kuat'
                      : `Sportif · ${runnerScore} Benar`}
                  </p>
                </div>
              </div>
            </div>

            {/* Right Team Hanging Banner */}
            <div className="hidden sm:col-span-2 sm:flex sm:flex-col sm:items-center phone-landscape:col-span-2! phone-landscape:flex! phone-landscape:flex-col! phone-landscape:items-center!">
              <div className="flex w-full flex-col items-center rounded-b-2xl rounded-t-lg border-2 border-[#F59E0B] bg-[#1E3A8A] px-2 py-3 text-center shadow-md phone-landscape:rounded-b-xl! phone-landscape:px-1.5! phone-landscape:py-1.5!">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white p-1 phone-landscape:h-7! phone-landscape:w-7! phone-landscape:rounded-lg! phone-landscape:p-0.5!">
                  <PremiumRightCrest className="h-9 w-9 phone-landscape:h-6! phone-landscape:w-6!" />
                </div>
                <p className="mt-2 w-full truncate font-display text-xs font-extrabold text-white phone-landscape:mt-1! phone-landscape:text-[10px]!">
                  {gameState.config.rightTeamName}
                </p>
                <p className="text-[11px] font-bold text-[#DBEAFE] tabular-nums phone-landscape:text-[10px]!">
                  {gameState.stats.rightCorrect} Benar
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* MIDDLE: Rekap Pertandingan (Match Summary Strip) */}
        <section aria-label="Rekap Pertandingan">
          <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5 sm:gap-3 phone-landscape:grid-cols-5! phone-landscape:gap-1.5!">
            <div className="rounded-xl border border-[#BBF7D0] bg-[#ECFDF5] px-2.5 py-2 sm:rounded-2xl sm:px-3.5 sm:py-2.5 phone-landscape:px-2! phone-landscape:py-1!">
              <p className="flex items-center gap-1 text-[11px] font-bold text-[#065F46] sm:gap-1.5 sm:text-xs phone-landscape:text-[10px]!">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" aria-hidden="true" />
                <span>Benar</span>
              </p>
              <p
                data-testid="podium-stat-correct"
                className="font-display mt-0.5 text-xl font-extrabold text-[#065F46] tabular-nums sm:text-2xl phone-landscape:text-base!"
              >
                {gameState.stats.correctCount}
              </p>
            </div>

            <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-2.5 py-2 sm:rounded-2xl sm:px-3.5 sm:py-2.5 phone-landscape:px-2! phone-landscape:py-1!">
              <p className="flex items-center gap-1 text-[11px] font-bold text-[#92400E] sm:gap-1.5 sm:text-xs phone-landscape:text-[10px]!">
                <XCircle className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" aria-hidden="true" />
                <span>Salah</span>
              </p>
              <p
                data-testid="podium-stat-incorrect"
                className="font-display mt-0.5 text-xl font-extrabold text-[#92400E] tabular-nums sm:text-2xl phone-landscape:text-base!"
              >
                {gameState.stats.incorrectCount}
              </p>
            </div>

            <div className="rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-2 sm:rounded-2xl sm:px-3.5 sm:py-2.5 phone-landscape:px-2! phone-landscape:py-1!">
              <p className="flex items-center gap-1 text-[11px] font-bold text-[#475569] sm:gap-1.5 sm:text-xs phone-landscape:text-[10px]!">
                <HelpCircle className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" aria-hidden="true" />
                <span>Terlewati</span>
              </p>
              <p
                data-testid="podium-stat-timeout"
                className="font-display mt-0.5 text-xl font-extrabold text-[#334155] tabular-nums sm:text-2xl phone-landscape:text-base!"
              >
                {gameState.stats.timeoutCount}
              </p>
            </div>

            <div className="col-span-2 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-2.5 py-2 sm:col-span-1 sm:rounded-2xl sm:px-3.5 sm:py-2.5 phone-landscape:col-span-1! phone-landscape:px-2! phone-landscape:py-1!">
              <p className="text-[11px] font-bold text-[#1E3A8A] sm:text-xs phone-landscape:text-[10px]!">Posisi Akhir</p>
              <p
                data-testid="podium-stat-position"
                className="font-display mt-0.5 truncate text-base font-extrabold text-[#1D6FE8] tabular-nums sm:text-xl phone-landscape:text-sm!"
                title={summary.stepsDescriptor}
              >
                {summary.finalPositionLabel}
              </p>
            </div>

            <div className="col-span-1 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-2 sm:col-span-1 sm:rounded-2xl sm:px-3.5 sm:py-2.5 phone-landscape:col-span-1! phone-landscape:px-2! phone-landscape:py-1!">
              <p className="flex items-center gap-1 text-[11px] font-bold text-[#5F6A7B] sm:gap-1.5 sm:text-xs phone-landscape:text-[10px]!">
                <Clock className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" aria-hidden="true" />
                <span className="truncate">Waktu</span>
              </p>
              <p
                data-testid="podium-stat-duration"
                className="font-display mt-0.5 text-lg font-extrabold text-[#0F1B2D] tabular-nums sm:text-2xl phone-landscape:text-base!"
              >
                {summary.durationFormatted}
              </p>
            </div>
          </div>

          <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-[11px] font-semibold text-[#3D4756] sm:mt-2 sm:gap-2 sm:px-3.5 sm:py-2 sm:text-xs phone-landscape:mt-1! phone-landscape:py-1! phone-landscape:text-[10px]!">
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

        {/* BOTTOM: Ergonomic IFP & HP Action Row */}
        <div className="grid grid-cols-2 gap-2 border-t border-[#E2E8F0] pt-2.5 sm:grid-cols-2 sm:gap-2.5 sm:pt-3 lg:grid-cols-4 phone-landscape:grid-cols-4! phone-landscape:gap-1.5! phone-landscape:pt-1.5!">
          <button
            type="button"
            data-testid="podium-review-btn"
            onClick={() => setReviewOpen(true)}
            disabled={reviewItems.length === 0}
            className={`sdp-pressable inline-flex touch-manipulation items-center justify-center gap-1.5 rounded-xl border-2 border-[#93C5FD] bg-[#EFF6FF] px-3 text-xs font-extrabold text-[#1E3A8A] hover:bg-[#DBEAFE] disabled:opacity-50 whitespace-nowrap sm:gap-2 sm:rounded-2xl sm:px-4 sm:text-base phone-landscape:min-h-[40px]! phone-landscape:rounded-xl! phone-landscape:px-2.5! phone-landscape:text-xs! ${
              childTouchZone ? 'min-h-[54px] sm:min-h-[68px]' : 'min-h-[48px] sm:min-h-[58px]'
            }`}
          >
            <BookOpen className="h-4 w-4 shrink-0 sm:h-5 sm:w-5" aria-hidden="true" />
            <span>Pembahasan</span>
          </button>

          <button
            type="button"
            data-testid="podium-play-again-btn"
            data-start="true"
            onClick={onPlayAgain}
            className={`sdp-pressable inline-flex touch-manipulation items-center justify-center gap-1.5 rounded-xl bg-[#E14B4B] px-3 text-xs font-extrabold text-white hover:bg-[#B91C1C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E14B4B] whitespace-nowrap sm:gap-2 sm:rounded-2xl sm:px-5 sm:text-base phone-landscape:min-h-[40px]! phone-landscape:rounded-xl! phone-landscape:px-3! phone-landscape:text-xs! ${
              childTouchZone ? 'min-h-[54px] sm:min-h-[68px]' : 'min-h-[48px] sm:min-h-[58px]'
            }`}
          >
            <RotateCcw className="h-4 w-4 shrink-0 sm:h-5 sm:w-5" aria-hidden="true" />
            <span>Main Lagi</span>
          </button>

          {onChangePack && (
            <button
              type="button"
              data-testid="podium-change-pack-btn"
              onClick={onChangePack}
              className={`sdp-pressable inline-flex touch-manipulation items-center justify-center gap-1.5 rounded-xl border-2 border-[#CBD5E1] bg-[#F8FAFC] px-3 text-xs font-extrabold text-[#0F1B2D] hover:bg-[#E8EEF5] whitespace-nowrap sm:gap-2 sm:rounded-2xl sm:px-4 sm:text-base phone-landscape:min-h-[40px]! phone-landscape:rounded-xl! phone-landscape:px-2.5! phone-landscape:text-xs! ${
                childTouchZone ? 'min-h-[54px] sm:min-h-[68px]' : 'min-h-[48px] sm:min-h-[58px]'
              }`}
            >
              <FolderOpen className="h-4 w-4 shrink-0 text-[#16A34A] sm:h-5 sm:w-5" aria-hidden="true" />
              <span>Ganti Paket</span>
            </button>
          )}

          <button
            type="button"
            data-testid="podium-back-btn"
            onClick={onBackToLobby}
            className={`sdp-pressable inline-flex touch-manipulation items-center justify-center gap-1.5 rounded-xl border-2 border-[#FDE68A] bg-[#FFFBEB] px-3 text-xs font-extrabold text-[#92400E] hover:bg-[#FEF3C7] whitespace-nowrap sm:gap-2 sm:rounded-2xl sm:px-4 sm:text-base phone-landscape:min-h-[40px]! phone-landscape:rounded-xl! phone-landscape:px-2.5! phone-landscape:text-xs! ${
              childTouchZone ? 'min-h-[54px] sm:min-h-[68px]' : 'min-h-[48px] sm:min-h-[58px]'
            } ${!onChangePack ? 'col-span-2 lg:col-span-2 phone-landscape:col-span-2!' : ''}`}
          >
            <ArrowLeft className="h-4 w-4 shrink-0 sm:h-5 sm:w-5" aria-hidden="true" />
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
          <div className="flex max-h-[88dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border-2 border-[#93C5FD] bg-white shadow-xl sm:rounded-3xl">
            <div className="flex items-center justify-between gap-2.5 border-b border-[#E2E8F0] px-4 py-3 sm:gap-3 sm:px-5 sm:py-4 phone-landscape:px-3.5! phone-landscape:py-2!">
              <div className="min-w-0">
                <h3 className="font-display truncate text-base font-extrabold text-[#0F1B2D] sm:text-xl phone-landscape:text-sm!">
                  Pembahasan Soal · {packTitle}
                </h3>
                <p className="text-[11px] font-semibold text-[#5F6A7B] sm:text-xs">
                  Ringkasan kunci jawaban &amp; pembahasan ({reviewItems.length} soal)
                </p>
              </div>
              <button
                type="button"
                data-testid="podium-review-close-btn"
                aria-label="Tutup pembahasan soal"
                onClick={() => setReviewOpen(false)}
                className="sdp-pressable flex h-10 w-10 shrink-0 touch-manipulation items-center justify-center rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-[#0F1B2D] hover:bg-[#E8EEF5] sm:h-11 sm:w-11 phone-landscape:h-9! phone-landscape:w-9!"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 space-y-2.5 overflow-y-auto p-3 sm:space-y-3 sm:p-5 phone-landscape:space-y-2! phone-landscape:p-3!">
              {reviewItems.map((item) => (
                <article
                  key={item.id}
                  className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 sm:rounded-2xl sm:p-4 phone-landscape:p-2.5!"
                >
                  <p className="text-[11px] font-bold text-[#5F6A7B] tabular-nums sm:text-xs">
                    Soal #{item.index} · {item.typeLabel}
                  </p>
                  <div className="font-display mt-1 text-sm font-extrabold text-[#0F1B2D] sm:text-base">
                    <MathTextRenderer text={item.prompt} />
                  </div>
                  <div className="mt-2 flex items-center gap-2 rounded-xl border border-[#86EFAC] bg-[#ECFDF5] px-2.5 py-1.5 text-xs font-extrabold text-[#14532D] sm:mt-2.5 sm:px-3 sm:py-2 sm:text-sm">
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

            <div className="border-t border-[#E2E8F0] px-4 py-2.5 text-right sm:px-5 sm:py-3 phone-landscape:px-3.5! phone-landscape:py-2!">
              <button
                type="button"
                onClick={() => setReviewOpen(false)}
                className="sdp-pressable min-h-[44px] w-full touch-manipulation rounded-xl bg-[#1D6FE8] px-6 text-sm font-extrabold text-white hover:bg-[#1658BE] sm:min-h-[48px] sm:w-auto phone-landscape:min-h-[38px]! phone-landscape:w-auto! phone-landscape:text-xs!"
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
