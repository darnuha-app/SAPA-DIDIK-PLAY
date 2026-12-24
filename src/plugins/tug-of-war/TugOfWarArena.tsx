import React, {Suspense, useCallback, useMemo, useState} from 'react';
import {Hand, Volume2, VolumeX, Zap} from 'lucide-react';
import {GameConfettiCanvas} from '../../core/games/GameConfettiCanvas';
import type {SessionWinnerSide} from '../../core/storage/schema';
import {
  FIELD_VIEWBOX_HEIGHT,
  FIELD_VIEWBOX_WIDTH,
  ROPE_BASE_Y,
  ROPE_CENTER_X,
  ROPE_MAX_OFFSET_X,
  computeTeamFormationLayout,
  deriveTeamPose,
  type ArenaAnimationState,
} from './animationState';
import {
  computeRopeNormalizedRatio,
  type TargetSteps,
  type TeamSide,
  type TeamSize,
  type TimerSeconds,
  type TurnMode,
} from './engine';
import {IndonesianStudentSvg} from './IndonesianStudentSvg';
import type {StadiumAtmosphereId} from './stadium3dCamera';
import {
  FieldTeamCornerBadge,
  LeftTeamCrest,
  RightTeamCrest,
} from './TeamCrests';

const LazyTugOfWarStadiumCanvas = React.lazy(() =>
  import('./TugOfWarStadiumCanvas').then((m) => ({
    default: m.TugOfWarStadiumCanvas,
  })),
);

export interface TugOfWarArenaProps {
  leftTeamName: string;
  rightTeamName: string;
  teamSize: TeamSize;
  targetSteps: TargetSteps;
  position: number;
  activeTeam: TeamSide;
  /** Team currently performing Pull or Stumble (falls back to activeTeam) */
  actingTeam: TeamSide;
  /** Official 5-state arena animation state */
  arenaState: ArenaAnimationState;
  /** Winner side during Victory celebration (drives Cheer vs Sportsmanlike Clap) */
  winnerSide: SessionWinnerSide | null;
  leftCorrect: number;
  rightCorrect: number;
  sfxMuted: boolean;
  onToggleSfxMute: () => void;
  reducedMotion: boolean;
  /** Active turn mode (alternating | buzz | teacher_select) */
  turnMode?: TurnMode;
  /** True in teacher_select mode before the teacher chooses which team answers */
  awaitingTeacherPick?: boolean;
  /** Current spotlighted participant number (1..teamSize) for Left Team */
  leftHighlightedPlayer?: number;
  /** Current spotlighted participant number (1..teamSize) for Right Team */
  rightHighlightedPlayer?: number;
  /** Configured timer duration in seconds (0 = Nonaktif) */
  timerSeconds?: TimerSeconds;
  /** Remaining timer in milliseconds (null when Nonaktif) */
  timerRemainingMs?: number | null;
  /** Slightly more compact stadium strip in dual-panel Buzz mode so 720p never overflows */
  compactField?: boolean;
  /** Warm celebration banner shown briefly during Victory beat before Podium */
  celebrationBannerText?: string | null;
  /** Stadium lighting atmosphere preset */
  atmosphere?: StadiumAtmosphereId;
  /** Optional custom sizing classes for the field container (used when centered in Mode Rebutan) */
  fieldClassName?: string;
  /** Uses tighter top badges when placed inside a narrower center column */
  compactOverlay?: boolean;
}

const TIMER_RING_RADIUS = 19;
const TIMER_RING_CIRCUMFERENCE = 2 * Math.PI * TIMER_RING_RADIUS;

/**
 * Top Tug-of-War HUD Bar (-T .. 0 .. +T) + Circular Countdown Timer + Icon+Tooltip SFX Mute.
 */
export const TugOfWarHudBar: React.FC<
  Pick<
    TugOfWarArenaProps,
    | 'leftTeamName'
    | 'rightTeamName'
    | 'teamSize'
    | 'targetSteps'
    | 'position'
    | 'activeTeam'
    | 'arenaState'
    | 'winnerSide'
    | 'leftCorrect'
    | 'rightCorrect'
    | 'sfxMuted'
    | 'onToggleSfxMute'
    | 'reducedMotion'
    | 'turnMode'
    | 'awaitingTeacherPick'
    | 'leftHighlightedPlayer'
    | 'rightHighlightedPlayer'
    | 'timerSeconds'
    | 'timerRemainingMs'
    | 'compactField'
  >
> = ({
  leftTeamName,
  rightTeamName,
  targetSteps,
  position,
  activeTeam,
  arenaState,
  winnerSide,
  leftCorrect,
  rightCorrect,
  sfxMuted,
  onToggleSfxMute,
  reducedMotion,
  turnMode = 'alternating',
  awaitingTeacherPick = false,
  leftHighlightedPlayer = 1,
  rightHighlightedPlayer = 1,
  timerSeconds = 0,
  timerRemainingMs = null,
  compactField = false,
}) => {
  const normalizedRatio = computeRopeNormalizedRatio(position, targetSteps);
  const hudPercent = ((normalizedRatio + 1) / 2) * 100;

  const ticks = useMemo(
    () => Array.from({length: targetSteps * 2 + 1}, (_, idx) => idx - targetSteps),
    [targetSteps],
  );

  const isVictoryVisual =
    arenaState === 'victory' ||
    (arenaState === 'paused' && winnerSide !== null);
  const isPaused = arenaState === 'paused';
  const isBuzzMode = turnMode === 'buzz';

  const activeTeamName = activeTeam === 'left' ? leftTeamName : rightTeamName;
  const activePlayerNum =
    activeTeam === 'left' ? leftHighlightedPlayer : rightHighlightedPlayer;

  const leftCardActive =
    !isVictoryVisual &&
    !awaitingTeacherPick &&
    (isBuzzMode || activeTeam === 'left');
  const rightCardActive =
    !isVictoryVisual &&
    !awaitingTeacherPick &&
    (isBuzzMode || activeTeam === 'right');

  // Circular Timer SVG computation (high-contrast, calm teal -> warm amber <= 5s, zero strobe)
  const hasTimer = timerSeconds > 0;
  const effectiveRemainingMs = Math.max(
    0,
    timerRemainingMs ?? timerSeconds * 1000,
  );
  const displaySeconds = Math.ceil(effectiveRemainingMs / 1000);
  const timerBaselineMs = Math.max(timerSeconds * 1000, effectiveRemainingMs, 1);
  const timerProgress = Math.max(
    0,
    Math.min(1, effectiveRemainingMs / timerBaselineMs),
  );
  const timerDashOffset = TIMER_RING_CIRCUMFERENCE * (1 - timerProgress);
  const isTimerIdle = isPaused || awaitingTeacherPick || isVictoryVisual;
  const isTimerWarning = !isTimerIdle && displaySeconds <= 5;

  return (
    <section
      data-testid="tug-hud-bar"
      className={`grid shrink-0 grid-cols-12 items-center gap-1.5 rounded-2xl border border-[#CBD5E1] bg-white px-2 shadow-xs sm:gap-2.5 sm:px-4 2xl:px-5 2xl:py-2.5 phone-landscape:col-span-12! phone-landscape:gap-1.5! phone-landscape:rounded-xl! phone-landscape:px-2! phone-landscape:py-1! ${
        compactField ? 'py-1 sm:py-1.5' : 'py-1.5 sm:py-2'
      }`}
    >
        {/* Left Team Scoreboard (Harimau Merah) */}
        <div
          className={`order-1 col-span-5 flex min-w-0 items-center gap-1.5 rounded-xl border-2 px-1.5 py-1 transition-colors sm:order-1 sm:col-span-3 sm:gap-2 sm:px-2.5 2xl:gap-3 2xl:px-3.5 2xl:py-1.5 phone-landscape:order-1! phone-landscape:col-span-3! phone-landscape:gap-1.5! phone-landscape:rounded-lg! phone-landscape:px-1.5! phone-landscape:py-0.5! ${
            leftCardActive
              ? 'border-[#DC2626] bg-[#FEF2F2]'
              : 'border-[#E2E8F0] bg-[#F8FAFC]'
          }`}
        >
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FEF2F2] ring-1 ring-[#FECACA] sm:h-9 sm:w-9 2xl:h-11 2xl:w-11 phone-landscape:h-6! phone-landscape:w-6!">
            <LeftTeamCrest className="h-6 w-6 sm:h-8 sm:w-8 2xl:h-9 2xl:w-9 phone-landscape:h-5! phone-landscape:w-5!" />
          </div>
          <div className="min-w-0 flex-1">
            <p
              data-testid="hud-left-team-name"
              className="font-display truncate text-[11px] font-extrabold text-[#151B26] sm:text-sm 2xl:text-base phone-landscape:text-[11px]!"
            >
              {leftTeamName}
            </p>
            <p
              data-testid="hud-left-spotlight"
              className="truncate text-[10px] font-bold text-[#B91C1C] tabular-nums sm:text-[11px] 2xl:text-xs phone-landscape:text-[9px]!"
            >
              <span className="hidden sm:inline phone-landscape:hidden!">Peserta </span>#
              {leftHighlightedPlayer} · {leftCorrect} benar
            </p>
          </div>
        </div>

        {/* Center Scale (-T .. 0 .. +T) + Active Turn / Mode Label */}
        <div className="order-3 col-span-12 flex min-w-0 flex-col items-center border-t border-[#E2E8F0] pt-1 sm:order-2 sm:col-span-5 sm:border-t-0 sm:pt-0 phone-landscape:order-2! phone-landscape:col-span-5! phone-landscape:border-t-0! phone-landscape:pt-0!">
          <div
            data-testid="hud-active-turn"
            className={`mb-1 inline-flex max-w-full items-center gap-1.5 text-[11px] font-extrabold sm:text-sm 2xl:text-base phone-landscape:mb-0.5! phone-landscape:text-[11px]! ${
              isVictoryVisual || isBuzzMode
                ? 'text-[#0F766E]'
                : awaitingTeacherPick
                  ? 'text-[#1B4FD8]'
                  : activeTeam === 'left'
                    ? 'text-[#B91C1C]'
                    : 'text-[#1D4ED8]'
            }`}
          >
            {!isVictoryVisual &&
              (awaitingTeacherPick ? (
                <Hand className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4 phone-landscape:h-3! phone-landscape:w-3!" aria-hidden="true" />
              ) : isBuzzMode ? (
                <Zap className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4 phone-landscape:h-3! phone-landscape:w-3!" aria-hidden="true" />
              ) : activeTeam === 'left' ? (
                <LeftTeamCrest className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4 phone-landscape:h-3! phone-landscape:w-3!" />
              ) : (
                <RightTeamCrest className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4 phone-landscape:h-3! phone-landscape:w-3!" />
              ))}
            <span className="truncate">
              {isVictoryVisual
                ? winnerSide === 'left'
                  ? `${leftTeamName} Mencapai Zona Menang!`
                  : winnerSide === 'right'
                    ? `${rightTeamName} Mencapai Zona Menang!`
                    : 'Pertandingan Selesai!'
                : awaitingTeacherPick
                  ? 'Guru memilih regu penjawab...'
                  : isBuzzMode
                    ? 'Mode Rebutan · Siapa Cepat & Tepat!'
                    : `Giliran: ${activeTeamName} · Peserta #${activePlayerNum}`}
            </span>
          </div>

          {/* Synchronized Step Meter (-T .. 0 .. +T) */}
          <div className="relative w-full max-w-md px-2">
            <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-[#E2E8F0] sm:h-3">
              <div className="absolute inset-y-0 left-0 w-1/2 bg-[#FEE2E2]" />
              <div className="absolute inset-y-0 right-0 w-1/2 bg-[#DBEAFE]" />
              <div className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-[#0F1B2D]" />
            </div>

            <div
              data-testid="tug-hud-marker"
              data-position={position}
              data-ratio={normalizedRatio.toFixed(4)}
              style={{
                left: `calc(${hudPercent}%)`,
                transition: isPaused
                  ? 'none'
                  : reducedMotion
                    ? 'left 110ms ease-out'
                    : 'left 580ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
              className="pointer-events-none absolute top-[5px] -translate-x-1/2 -translate-y-1/2 sm:top-1.5"
            >
              <div className="flex h-5 w-5 items-center justify-center rounded-full border-2 border-white bg-[#F59E0B] text-[9px] font-extrabold text-[#151B26] shadow-sm tabular-nums sm:h-6 sm:w-6 sm:text-[10px]">
                {position > 0 ? `+${position}` : position}
              </div>
            </div>

            <div className="mt-1 flex items-center justify-between text-[9px] font-extrabold text-[#5F6A7B] tabular-nums sm:mt-1.5 sm:text-[10px] phone-landscape:hidden!">
              {ticks.map((tick) => (
                <span
                  key={tick}
                  className={
                    tick === -targetSteps
                      ? 'text-[#DC2626]'
                      : tick === targetSteps
                        ? 'text-[#1D4ED8]'
                        : tick === 0
                          ? 'text-[#151B26]'
                          : ''
                  }
                >
                  {tick > 0 ? `+${tick}` : tick}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Right Team Scoreboard (Elang Biru) + Circular Timer Ring + Separate SFX Mute */}
        <div className="order-2 col-span-7 flex min-w-0 items-center justify-end gap-1 sm:order-3 sm:col-span-4 sm:gap-2 phone-landscape:order-3! phone-landscape:col-span-4! phone-landscape:gap-1!">
          <div
            className={`flex min-w-0 flex-1 items-center gap-1.5 rounded-xl border-2 px-1.5 py-1 transition-colors sm:gap-2 sm:px-2.5 2xl:gap-3 2xl:px-3.5 2xl:py-1.5 phone-landscape:gap-1.5! phone-landscape:rounded-lg! phone-landscape:px-1.5! phone-landscape:py-0.5! ${
              rightCardActive
                ? 'border-[#1D4ED8] bg-[#EFF6FF]'
                : 'border-[#E2E8F0] bg-[#F8FAFC]'
            }`}
          >
            <div className="min-w-0 flex-1 text-right">
              <p
                data-testid="hud-right-team-name"
                className="font-display truncate text-[11px] font-extrabold text-[#151B26] sm:text-sm 2xl:text-base phone-landscape:text-[11px]!"
              >
                {rightTeamName}
              </p>
              <p
                data-testid="hud-right-spotlight"
                className="truncate text-[10px] font-bold text-[#1D4ED8] tabular-nums sm:text-[11px] 2xl:text-xs phone-landscape:text-[9px]!"
              >
                <span className="hidden sm:inline phone-landscape:hidden!">Peserta </span>#
                {rightHighlightedPlayer} · {rightCorrect} benar
              </p>
            </div>
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#EFF6FF] ring-1 ring-[#BFDBFE] sm:h-9 sm:w-9 2xl:h-11 2xl:w-11 phone-landscape:h-6! phone-landscape:w-6!">
              <RightTeamCrest className="h-6 w-6 sm:h-8 sm:w-8 2xl:h-9 2xl:w-9 phone-landscape:h-5! phone-landscape:w-5!" />
            </div>
          </div>

          {/* High-Contrast Circular Countdown Timer Ring (Calm Teal > 5s, Warm Amber <= 5s, Zero Flash) */}
          {hasTimer && (
            <div
              data-testid="tug-hud-timer"
              data-remaining-seconds={displaySeconds}
              data-timer-warning={isTimerWarning ? 'true' : 'false'}
              role="timer"
              aria-label={`Sisa waktu menjawab ${displaySeconds} detik`}
              className={`relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 transition-colors sm:h-12 sm:w-12 2xl:h-13 2xl:w-13 phone-landscape:h-8! phone-landscape:w-8! phone-landscape:rounded-lg! ${
                isTimerIdle
                  ? 'border-[#CBD5E1] bg-[#F8FAFC]'
                  : isTimerWarning
                    ? 'border-[#F59E0B] bg-[#FFFBEB]'
                    : 'border-[#5EEAD4] bg-[#F0FDFA]'
              }`}
            >
              <svg
                viewBox="0 0 48 48"
                className="h-8 w-8 -rotate-90 sm:h-11 sm:w-11 phone-landscape:h-7! phone-landscape:w-7!"
                aria-hidden="true"
              >
                <circle
                  cx="24"
                  cy="24"
                  r={TIMER_RING_RADIUS}
                  fill="none"
                  stroke={isTimerWarning ? '#FDE68A' : '#CBD5E1'}
                  strokeWidth="4"
                />
                <circle
                  cx="24"
                  cy="24"
                  r={TIMER_RING_RADIUS}
                  fill="none"
                  stroke={
                    isTimerIdle
                      ? '#64748B'
                      : isTimerWarning
                        ? '#D97706'
                        : '#0F766E'
                  }
                  strokeWidth="4"
                  strokeLinecap="round"
                  strokeDasharray={TIMER_RING_CIRCUMFERENCE}
                  strokeDashoffset={timerDashOffset}
                  style={{
                    transition: isPaused ? 'none' : 'stroke-dashoffset 120ms linear',
                  }}
                />
              </svg>
              <span
                className={`absolute font-display text-[11px] font-extrabold tabular-nums sm:text-sm phone-landscape:text-[10px]! ${
                  isTimerIdle
                    ? 'text-[#475569]'
                    : isTimerWarning
                      ? 'text-[#92400E]'
                      : 'text-[#0F1B2D]'
                }`}
              >
                {displaySeconds}
              </span>
            </div>
          )}

          <div className="group/tip relative inline-flex shrink-0">
            <button
              type="button"
              data-testid="tug-sfx-mute-btn"
              aria-pressed={sfxMuted}
              aria-label={sfxMuted ? 'Aktifkan efek suara game' : 'Bisukan efek suara game'}
              onClick={onToggleSfxMute}
              className={`sdp-pressable inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 transition-colors sm:h-12 sm:w-12 2xl:h-13 2xl:w-13 phone-landscape:h-8! phone-landscape:w-8! phone-landscape:rounded-lg! ${
                sfxMuted
                  ? 'border-[#FDE68A] bg-[#FEF7E6] text-[#92400E]'
                  : 'border-[#D2DAE4] bg-[#F8FAFC] text-[#151B26] hover:bg-[#E8EEF5]'
              }`}
            >
              {sfxMuted ? (
                <VolumeX className="h-4 w-4 sm:h-5 sm:w-5 phone-landscape:h-3.5! phone-landscape:w-3.5!" aria-hidden="true" />
              ) : (
                <Volume2 className="h-4 w-4 text-[#0F766E] sm:h-5 sm:w-5 phone-landscape:h-3.5! phone-landscape:w-3.5!" aria-hidden="true" />
              )}
            </button>
            <span
              role="tooltip"
              className="pointer-events-none invisible absolute top-full right-0 z-40 mt-2 whitespace-nowrap rounded-lg bg-[#0F1B2D] px-2.5 py-1 text-[11px] font-bold text-white opacity-0 shadow-lg transition-opacity duration-150 group-hover/tip:visible group-hover/tip:opacity-100 group-focus-within/tip:visible group-focus-within/tip:opacity-100"
            >
              {sfxMuted
                ? 'Efek Suara: Bisu (Ketuk untuk aktifkan)'
                : 'Efek Suara: Aktif (Ketuk untuk bisukan)'}
              <span
                aria-hidden="true"
                className="absolute right-3 bottom-full h-0 w-0 border-x-4 border-b-4 border-x-transparent border-b-[#0F1B2D]"
              />
            </span>
          </div>
        </div>
      </section>
  );
};

/**
 * 3D Nusantara School Stadium Arena (with automatic safe 2D SVG fallback).
 * Supports both full-width banner placement and centered column placement in Mode Rebutan.
 */
export const TugOfWarFieldArena: React.FC<
  Pick<
    TugOfWarArenaProps,
    | 'teamSize'
    | 'targetSteps'
    | 'position'
    | 'activeTeam'
    | 'actingTeam'
    | 'arenaState'
    | 'winnerSide'
    | 'reducedMotion'
    | 'turnMode'
    | 'awaitingTeacherPick'
    | 'leftHighlightedPlayer'
    | 'rightHighlightedPlayer'
    | 'compactField'
    | 'celebrationBannerText'
    | 'atmosphere'
    | 'fieldClassName'
    | 'compactOverlay'
  >
> = ({
  teamSize,
  targetSteps,
  position,
  activeTeam,
  actingTeam,
  arenaState,
  winnerSide,
  reducedMotion,
  turnMode = 'alternating',
  awaitingTeacherPick = false,
  leftHighlightedPlayer = 1,
  rightHighlightedPlayer = 1,
  compactField = false,
  celebrationBannerText = null,
  atmosphere = 'siang',
  fieldClassName,
  compactOverlay = false,
}) => {
  const [webglFallback, setWebglFallback] = useState(false);
  const handleWebglFallback = useCallback(() => {
    setWebglFallback(true);
  }, []);

  const normalizedRatio = computeRopeNormalizedRatio(position, targetSteps);
  const svgRopeOffsetX = Math.round(normalizedRatio * ROPE_MAX_OFFSET_X);

  const leftFormation = useMemo(
    () => computeTeamFormationLayout('left', teamSize),
    [teamSize],
  );
  const rightFormation = useMemo(
    () => computeTeamFormationLayout('right', teamSize),
    [teamSize],
  );

  const leftPose = deriveTeamPose(arenaState, 'left', actingTeam, winnerSide);
  const rightPose = deriveTeamPose(arenaState, 'right', actingTeam, winnerSide);

  const isVictoryVisual =
    arenaState === 'victory' ||
    (arenaState === 'paused' && winnerSide !== null);
  const isPaused = arenaState === 'paused';
  const isBuzzMode = turnMode === 'buzz';

  const leftCardActive =
    !isVictoryVisual &&
    !awaitingTeacherPick &&
    (isBuzzMode || activeTeam === 'left');
  const rightCardActive =
    !isVictoryVisual &&
    !awaitingTeacherPick &&
    (isBuzzMode || activeTeam === 'right');

  const ropeStartX = leftFormation.ropeStartX;
  const ropeEndX = rightFormation.ropeEndX;

  // Rope path: taut straight line along y = 144 during gameplay; droops slack onto grass during Victory
  const ropePathD = isVictoryVisual
    ? `M ${ropeStartX} ${ROPE_BASE_Y + 26} Q ${ROPE_CENTER_X} ${ROPE_BASE_Y + 52} ${ropeEndX} ${ROPE_BASE_Y + 26}`
    : `M ${ropeStartX} ${ROPE_BASE_Y} L ${ropeEndX} ${ROPE_BASE_Y}`;

  const ribbonY = isVictoryVisual ? ROPE_BASE_Y + 39 : ROPE_BASE_Y;
  const ropeTransition = isPaused
    ? 'none'
    : reducedMotion
      ? 'transform 110ms ease-out'
      : 'transform 620ms cubic-bezier(0.22, 1, 0.36, 1)';

  const defaultFieldSizeClass = compactField
    ? 'h-[clamp(124px,19dvh,190px)] sm:h-[clamp(146px,22dvh,244px)] 2xl:h-[clamp(205px,27dvh,320px)] phone-landscape:h-full! phone-landscape:min-h-0! phone-landscape:col-span-5!'
    : 'h-[clamp(144px,23dvh,224px)] sm:h-[clamp(168px,26dvh,310px)] 2xl:h-[clamp(245px,33dvh,410px)] phone-landscape:h-full! phone-landscape:min-h-0! phone-landscape:col-span-6!';

  return (
      <section
        data-testid="tug-field-arena"
        data-arena-state={arenaState}
        data-atmosphere={atmosphere}
        data-reduced-motion={reducedMotion ? 'true' : 'false'}
        data-render-mode={webglFallback ? 'fallback' : '3d'}
        data-position={position}
        data-team-size={teamSize}
        data-left-pose={leftPose}
        data-right-pose={rightPose}
        aria-label={`Arena tarik tambang 3D posisi ${position} dari target ${targetSteps}`}
        className={`relative w-full overflow-hidden rounded-2xl border-2 border-[#14532D] bg-[#1B823E] shadow-sm phone-landscape:rounded-xl! ${
          fieldClassName ?? defaultFieldSizeClass
        } ${isPaused ? 'tow-paused' : ''} ${reducedMotion ? 'tow-reduced-motion' : ''}`}
      >
        {!webglFallback ? (
          <>
            <Suspense
              fallback={
                <div className="flex h-full w-full items-center justify-center bg-[#1B823E] text-xs font-extrabold text-white/90">
                  Menyiapkan Stadion 3D...
                </div>
              }
            >
              <LazyTugOfWarStadiumCanvas
                position={position}
                targetSteps={targetSteps}
                teamSize={teamSize}
                activeTeam={activeTeam}
                actingTeam={actingTeam}
                arenaState={arenaState}
                winnerSide={winnerSide}
                leftHighlightedPlayer={leftHighlightedPlayer}
                rightHighlightedPlayer={rightHighlightedPlayer}
                turnMode={turnMode}
                awaitingTeacherPick={awaitingTeacherPick}
                reducedMotion={reducedMotion}
                atmosphere={atmosphere}
                onWebglFallback={handleWebglFallback}
              />
            </Suspense>

            {/* Lightweight non-blocking top stadium overlay indicators (solid/rgba only, zero backdrop-blur) */}
            <div
              className={`pointer-events-none absolute inset-x-0 flex items-center justify-between gap-1 ${
                compactOverlay
                  ? 'top-1.5 px-1.5 sm:top-2 sm:px-2'
                  : 'top-2 px-2.5 sm:px-3.5 phone-landscape:top-1.5! phone-landscape:px-1.5!'
              }`}
            >
              <div
                className={`flex items-center rounded-xl border border-white/60 bg-[#991B1B]/92 text-white shadow-sm phone-landscape:rounded-lg! ${
                  compactOverlay
                    ? 'gap-1 px-1.5 py-0.5'
                    : 'gap-1.5 px-2 py-1 phone-landscape:gap-1! phone-landscape:px-1.5! phone-landscape:py-0.5!'
                }`}
              >
                <LeftTeamCrest
                  className={
                    compactOverlay
                      ? 'h-3.5 w-3.5 shrink-0'
                      : 'h-4 w-4 shrink-0 sm:h-5 sm:w-5 phone-landscape:h-3.5! phone-landscape:w-3.5!'
                  }
                />
                <span
                  className={`font-extrabold tracking-wide tabular-nums ${
                    compactOverlay
                      ? 'text-[9px] sm:text-[10px]'
                      : 'text-[10px] sm:text-xs 2xl:text-sm phone-landscape:text-[9px]!'
                  }`}
                >
                  {compactOverlay ? `-${targetSteps}` : `MENANG -${targetSteps}`}
                </span>
              </div>

              <div
                className={`rounded-xl border border-white/60 bg-[#0F1B2D]/88 font-extrabold tracking-wide text-white shadow-sm tabular-nums phone-landscape:rounded-lg! ${
                  compactOverlay
                    ? 'px-1.5 py-0.5 text-[9px] sm:text-[10px]'
                    : 'px-2.5 py-1 text-[10px] sm:text-xs 2xl:text-sm phone-landscape:px-1.5! phone-landscape:py-0.5! phone-landscape:text-[9px]!'
                }`}
              >
                {compactOverlay
                  ? `${position > 0 ? `+${position}` : position} · TENGAH`
                  : '0 · TENGAH'}
              </div>

              <div
                className={`flex items-center rounded-xl border border-white/60 bg-[#1E3A8A]/92 text-white shadow-sm phone-landscape:rounded-lg! ${
                  compactOverlay
                    ? 'gap-1 px-1.5 py-0.5'
                    : 'gap-1.5 px-2 py-1 phone-landscape:gap-1! phone-landscape:px-1.5! phone-landscape:py-0.5!'
                }`}
              >
                <span
                  className={`font-extrabold tracking-wide tabular-nums ${
                    compactOverlay
                      ? 'text-[9px] sm:text-[10px]'
                      : 'text-[10px] sm:text-xs 2xl:text-sm phone-landscape:text-[9px]!'
                  }`}
                >
                  {compactOverlay ? `+${targetSteps}` : `MENANG +${targetSteps}`}
                </span>
                <RightTeamCrest
                  className={
                    compactOverlay
                      ? 'h-3.5 w-3.5 shrink-0'
                      : 'h-4 w-4 shrink-0 sm:h-5 sm:w-5 phone-landscape:h-3.5! phone-landscape:w-3.5!'
                  }
                />
              </div>
            </div>

            {/* Machine-readable state mirrors preserving full accessibility & test selectors in 3D mode */}
            <div className="sr-only" aria-hidden="true">
              <span
                data-testid="tug-rope-group"
                data-position={position}
                data-offset-x={svgRopeOffsetX}
                data-rope-slack={isVictoryVisual ? 'true' : 'false'}
              />
              <span
                data-testid="arena-team-row-left"
                data-team-size={teamSize}
                data-pose={leftPose}
              />
              <span
                data-testid="arena-team-row-right"
                data-team-size={teamSize}
                data-pose={rightPose}
              />
            </div>
          </>
        ) : (
          <svg
            viewBox={`0 0 ${FIELD_VIEWBOX_WIDTH} ${FIELD_VIEWBOX_HEIGHT}`}
            preserveAspectRatio="xMidYMid meet"
            className="h-full w-full"
          >
            <defs>
              <linearGradient id="towTurfGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#22994A" />
                <stop offset="55%" stopColor="#1B823E" />
                <stop offset="100%" stopColor="#166B33" />
              </linearGradient>
              <radialGradient id="towCenterGlow" cx="50%" cy="62%" r="36%">
                <stop offset="0%" stopColor="rgba(255,255,255,0.16)" />
                <stop offset="100%" stopColor="rgba(255,255,255,0)" />
              </radialGradient>
            </defs>

            <rect
              x="0"
              y="0"
              width={FIELD_VIEWBOX_WIDTH}
              height={FIELD_VIEWBOX_HEIGHT}
              fill="url(#towTurfGrad)"
            />

            {[0, 150, 300, 450, 600, 750, 900, 1050].map((stripeX, idx) =>
              idx % 2 === 0 ? (
                <rect
                  key={stripeX}
                  x={stripeX}
                  y="0"
                  width="150"
                  height={FIELD_VIEWBOX_HEIGHT}
                  fill="#14532D"
                  opacity="0.22"
                />
              ) : null,
            )}

            <rect
              x="0"
              y="0"
              width={FIELD_VIEWBOX_WIDTH}
              height={FIELD_VIEWBOX_HEIGHT}
              fill="url(#towCenterGlow)"
            />

            <rect
              x="16"
              y="12"
              width="1168"
              height="196"
              rx="10"
              fill="none"
              stroke="rgba(255,255,255,0.82)"
              strokeWidth="3"
            />
            <rect
              x="18"
              y="14"
              width="442"
              height="192"
              fill="rgba(220,38,38,0.13)"
            />
            <line
              x1="460"
              y1="12"
              x2="460"
              y2="208"
              stroke="#FCA5A5"
              strokeWidth="4"
              strokeDasharray="10 7"
            />
            <rect
              x="364"
              y="19"
              width="92"
              height="24"
              rx="6"
              fill="#DC2626"
              stroke="#FFFFFF"
              strokeWidth="1.5"
            />
            <text
              x="410"
              y="35"
              textAnchor="middle"
              fill="#FFFFFF"
              fontSize="11.5"
              fontWeight="800"
              fontFamily="system-ui, sans-serif"
            >
              MENANG -{targetSteps}
            </text>

            <rect
              x="740"
              y="14"
              width="442"
              height="192"
              fill="rgba(29,78,216,0.14)"
            />
            <line
              x1="740"
              y1="12"
              x2="740"
              y2="208"
              stroke="#93C5FD"
              strokeWidth="4"
              strokeDasharray="10 7"
            />
            <rect
              x="744"
              y="19"
              width="92"
              height="24"
              rx="6"
              fill="#1D4ED8"
              stroke="#FFFFFF"
              strokeWidth="1.5"
            />
            <text
              x="790"
              y="35"
              textAnchor="middle"
              fill="#FFFFFF"
              fontSize="11.5"
              fontWeight="800"
              fontFamily="system-ui, sans-serif"
            >
              MENANG +{targetSteps}
            </text>

            <circle
              cx={ROPE_CENTER_X}
              cy={ROPE_BASE_Y}
              r="38"
              fill="none"
              stroke="rgba(255,255,255,0.48)"
              strokeWidth="3"
            />
            <line
              x1={ROPE_CENTER_X}
              y1="12"
              x2={ROPE_CENTER_X}
              y2="208"
              stroke="#FFFFFF"
              strokeWidth="4"
            />
            <rect
              x="556"
              y="19"
              width="88"
              height="24"
              rx="6"
              fill="#0F1B2D"
              stroke="#FFFFFF"
              strokeWidth="1.4"
            />
            <text
              x={ROPE_CENTER_X}
              y="35"
              textAnchor="middle"
              fill="#FFFFFF"
              fontSize="10.8"
              fontWeight="800"
              fontFamily="system-ui, sans-serif"
            >
              0 · TENGAH
            </text>

            <FieldTeamCornerBadge side="left" />
            <FieldTeamCornerBadge side="right" />

            <g
              data-testid="tug-rope-group"
              data-position={position}
              data-offset-x={svgRopeOffsetX}
              data-rope-slack={isVictoryVisual ? 'true' : 'false'}
              style={{
                transform: `translateX(${svgRopeOffsetX}px)`,
                transition: ropeTransition,
              }}
            >
              <g data-testid="tug-hemp-rope">
                <path
                  d={ropePathD}
                  fill="none"
                  stroke="#713F12"
                  strokeWidth="12"
                  strokeLinecap="round"
                />
                <path
                  d={ropePathD}
                  fill="none"
                  stroke="#D97706"
                  strokeWidth="8.5"
                  strokeLinecap="round"
                />
                <path
                  d={ropePathD}
                  fill="none"
                  stroke="#FDE68A"
                  strokeWidth="3.6"
                  strokeDasharray="9 8"
                  strokeLinecap="round"
                />
              </g>

              <g
                data-testid="arena-team-row-left"
                data-team-size={teamSize}
                data-pose={leftPose}
              >
                {leftFormation.slots.map((slot) => (
                  <IndonesianStudentSvg
                    key={`left-${slot.playerNumber}`}
                    side="left"
                    playerNumber={slot.playerNumber}
                    x={slot.x}
                    y={slot.y}
                    scale={slot.scale}
                    pose={leftPose}
                    isHighlighted={
                      leftCardActive && slot.playerNumber === leftHighlightedPlayer
                    }
                    reducedMotion={reducedMotion}
                  />
                ))}
              </g>

              <g
                data-testid="arena-team-row-right"
                data-team-size={teamSize}
                data-pose={rightPose}
              >
                {rightFormation.slots.map((slot) => (
                  <IndonesianStudentSvg
                    key={`right-${slot.playerNumber}`}
                    side="right"
                    playerNumber={slot.playerNumber}
                    x={slot.x}
                    y={slot.y}
                    scale={slot.scale}
                    pose={rightPose}
                    isHighlighted={
                      rightCardActive && slot.playerNumber === rightHighlightedPlayer
                    }
                    reducedMotion={reducedMotion}
                  />
                ))}
              </g>

              <g
                data-testid="tug-rope-ribbon"
                transform={`translate(${ROPE_CENTER_X}, ${ribbonY})`}
              >
                <polygon
                  points="-6,4 -17,37 -5,29 0,38"
                  fill="#DC2626"
                  stroke="#7F1D1D"
                  strokeWidth="1.4"
                  strokeLinejoin="round"
                />
                <polygon
                  points="6,4 17,37 5,29 0,38"
                  fill="#FBBF24"
                  stroke="#78350F"
                  strokeWidth="1.4"
                  strokeLinejoin="round"
                />
                <circle
                  cx="0"
                  cy="0"
                  r="14"
                  fill="#F59E0B"
                  stroke="#FFFFFF"
                  strokeWidth="3.2"
                />
                <circle cx="0" cy="0" r="6.5" fill="#DC2626" />
              </g>
            </g>
          </svg>
        )}

        {/* Shared 60fps Lightweight Confetti Overlay during Victory Celebration */}
        <GameConfettiCanvas
          active={isVictoryVisual}
          paused={isPaused}
          reducedMotion={reducedMotion}
        />

        {/* Warm Non-Blocking Celebration Ribbon Banner during Victory Beat */}
        {celebrationBannerText && (
          <div
            role="status"
            data-testid="tug-victory-celebration-banner"
            className="pointer-events-none absolute inset-x-0 bottom-2.5 flex justify-center px-3"
          >
            <div className="rounded-xl border-2 border-[#FDE047] bg-[#0F1B2D]/92 px-4 py-1.5 text-center text-xs font-extrabold text-white shadow-md sm:text-sm">
              {celebrationBannerText}
            </div>
          </div>
        )}
      </section>
  );
};

/**
 * Standard stacked HUD Bar + 3D/2D Field Arena wrapper used in Bergantian and Guru Memilih modes.
 */
export const TugOfWarArena: React.FC<TugOfWarArenaProps> = (props) => (
  <div className="flex shrink-0 flex-col gap-1.5 sm:gap-2 phone-landscape:contents!">
    <TugOfWarHudBar {...props} />
    <TugOfWarFieldArena {...props} />
  </div>
);
