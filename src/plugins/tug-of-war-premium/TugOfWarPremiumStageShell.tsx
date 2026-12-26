import React, {useMemo} from 'react';
import {Hand, Volume2, VolumeX, Zap} from 'lucide-react';
import {GameConfettiCanvas, type SessionWinnerSide} from '../../sdk';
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
  STADIUM_ATMOSPHERE_PRESETS,
  type StadiumAtmosphereId,
} from './atmosphere';
import {
  computeRopeNormalizedRatio,
  type TargetSteps,
  type TeamSide,
  type TeamSize,
  type TimerSeconds,
  type TurnMode,
} from './engine';
import {IndonesianStudentSvg} from './IndonesianStudentSvg';
import {
  FieldTeamCornerBadge,
  LeftTeamCrest,
  PremiumLeftCrest,
  PremiumRightCrest,
  RightTeamCrest,
} from './TeamCrests';

export {
  LeftTeamCrest,
  RightTeamCrest,
  PremiumLeftCrest,
  PremiumRightCrest,
};

export interface TugOfWarHudBarProps {
  leftTeamName: string;
  rightTeamName: string;
  targetSteps: TargetSteps;
  position: number;
  activeTeam: TeamSide;
  arenaState: ArenaAnimationState;
  winnerSide: SessionWinnerSide | null;
  leftCorrect: number;
  rightCorrect: number;
  sfxMuted: boolean;
  onToggleSfxMute: () => void;
  reducedMotion: boolean;
  turnMode?: TurnMode;
  awaitingTeacherPick?: boolean;
  leftHighlightedPlayer?: number;
  rightHighlightedPlayer?: number;
  timerSeconds?: TimerSeconds;
  timerRemainingMs?: number | null;
}

export interface TugOfWarFieldArenaProps {
  leftTeamName: string;
  rightTeamName: string;
  teamSize: TeamSize;
  targetSteps: TargetSteps;
  position: number;
  activeTeam: TeamSide;
  actingTeam: TeamSide;
  arenaState: ArenaAnimationState;
  winnerSide: SessionWinnerSide | null;
  reducedMotion: boolean;
  turnMode?: TurnMode;
  awaitingTeacherPick?: boolean;
  leftHighlightedPlayer?: number;
  rightHighlightedPlayer?: number;
  compactField?: boolean;
  compactOverlay?: boolean;
  celebrationBannerText?: string | null;
  atmosphere?: StadiumAtmosphereId;
  className?: string;
}

export type TugOfWarArenaProps = TugOfWarHudBarProps & TugOfWarFieldArenaProps;

const TIMER_RING_RADIUS = 19;
const TIMER_RING_CIRCUMFERENCE = 2 * Math.PI * TIMER_RING_RADIUS;


/**
 * Top Championship HUD Bar (-T .. 0 .. +T), Circular Countdown Timer & Audio Mute Button.
 */
export const TugOfWarHudBar: React.FC<TugOfWarHudBarProps> = ({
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
      className="grid grid-cols-12 items-center gap-1 rounded-2xl border border-[#CBD5E1] bg-white px-2 py-1 shadow-xs sm:gap-2.5 sm:px-4 sm:py-2 2xl:px-5 2xl:py-2.5 phone-landscape:col-span-12! phone-landscape:gap-1! phone-landscape:rounded-xl! phone-landscape:px-1.5! phone-landscape:py-0.5!"
    >
      {/* Left Team Scoreboard */}
      <div
        className={`order-1 col-span-5 flex min-w-0 items-center gap-1.5 rounded-xl border-2 px-1.5 py-1 transition-colors sm:order-1 sm:col-span-3 sm:gap-2 sm:px-2.5 2xl:gap-3 2xl:px-3.5 2xl:py-2 phone-landscape:order-1! phone-landscape:col-span-3! phone-landscape:gap-1.5! phone-landscape:rounded-lg! phone-landscape:px-1.5! phone-landscape:py-0.5! ${
          leftCardActive
            ? 'border-[#E14B4B] bg-[#FEF2F2]'
            : 'border-[#E2E8F0] bg-[#F8FAFC]'
        }`}
      >
        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FEF2F2] ring-1 ring-[#FECACA] sm:h-9 sm:w-9 2xl:h-12 2xl:w-12 phone-landscape:h-6! phone-landscape:w-6!">
          <PremiumLeftCrest className="h-6 w-6 sm:h-8 sm:w-8 2xl:h-10 2xl:w-10 phone-landscape:h-5! phone-landscape:w-5!" />
        </div>
        <div className="min-w-0 flex-1">
          <p
            data-testid="hud-left-team-name"
            className="font-display truncate text-[11px] font-extrabold text-[#0F1B2D] sm:text-sm 2xl:text-lg min-[1920px]:text-xl phone-landscape:text-[11px]!"
          >
            {leftTeamName}
          </p>
          <p
            data-testid="hud-left-spotlight"
            className="truncate text-[10px] font-bold text-[#B91C1C] tabular-nums sm:text-[11px] 2xl:text-sm phone-landscape:text-[9px]!"
          >
            <span className="hidden sm:inline phone-landscape:hidden!">Peserta </span>#
            {leftHighlightedPlayer} · {leftCorrect} benar
          </p>
        </div>
        <div
          aria-hidden="true"
          className="hidden h-7 min-w-[28px] shrink-0 items-center justify-center rounded-full border-2 border-[#FFFFFF] bg-[#F59E0B] px-1.5 font-display text-xs font-extrabold text-[#0F1B2D] shadow-xs tabular-nums md:flex 2xl:h-9 2xl:min-w-[36px] 2xl:text-base phone-landscape:hidden!"
        >
          {leftCorrect}
        </div>
      </div>

      {/* Center Rope Scale (-T .. 0 .. +T) */}
      <div className="order-3 col-span-12 flex min-w-0 flex-col items-center border-t border-[#E2E8F0] pt-1 sm:order-2 sm:col-span-5 sm:border-t-0 sm:pt-0 phone-landscape:order-2! phone-landscape:col-span-5! phone-landscape:border-t-0! phone-landscape:pt-0!">
        <div
          data-testid="hud-active-turn"
          className={`mb-1 inline-flex max-w-full items-center gap-1.5 rounded-lg px-2 py-0.5 text-[11px] font-extrabold sm:text-sm 2xl:text-base min-[1920px]:text-lg phone-landscape:mb-0.5! phone-landscape:px-1! phone-landscape:py-0! phone-landscape:text-[11px]! ${
            isVictoryVisual
              ? 'bg-[#ECFDF5] text-[#16A34A]'
              : isBuzzMode
                ? 'border border-[#F59E0B] bg-[#FFFBEB] text-[#92400E]'
                : awaitingTeacherPick
                  ? 'text-[#1D6FE8]'
                  : activeTeam === 'left'
                    ? 'text-[#E14B4B]'
                    : 'text-[#1D6FE8]'
          }`}
        >
          {!isVictoryVisual &&
            (awaitingTeacherPick ? (
              <Hand className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4 phone-landscape:h-3! phone-landscape:w-3!" aria-hidden="true" />
            ) : isBuzzMode ? (
              <Zap className="h-3.5 w-3.5 shrink-0 text-[#D97706] sm:h-4 sm:w-4 phone-landscape:h-3! phone-landscape:w-3!" aria-hidden="true" />
            ) : activeTeam === 'left' ? (
              <PremiumLeftCrest className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4 phone-landscape:h-3! phone-landscape:w-3!" />
            ) : (
              <PremiumRightCrest className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4 phone-landscape:h-3! phone-landscape:w-3!" />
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

        <div className="relative w-full max-w-md px-2 2xl:max-w-lg">
          <div className="relative h-2 w-full overflow-hidden rounded-full bg-[#E2E8F0] sm:h-3 2xl:h-3.5 phone-landscape:h-2!">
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
            className="pointer-events-none absolute top-1 -translate-x-1/2 -translate-y-1/2 sm:top-1.5 2xl:top-[7px] phone-landscape:top-1!"
          >
            <div className="flex h-4 w-4 items-center justify-center rounded-full border-2 border-white bg-[#F59E0B] text-[8px] font-extrabold text-[#0F1B2D] shadow-sm tabular-nums sm:h-6 sm:w-6 sm:text-[10px] 2xl:h-7 2xl:w-7 2xl:text-xs phone-landscape:h-4! phone-landscape:w-4! phone-landscape:text-[8px]!">
              {position > 0 ? `+${position}` : position}
            </div>
          </div>

          <div className="mt-0.5 flex items-center justify-between text-[9px] font-extrabold text-[#5F6A7B] tabular-nums sm:mt-1.5 sm:text-[10px] 2xl:text-xs phone-landscape:hidden!">
            {ticks.map((tick) => {
              const isKeyTick =
                tick === -targetSteps || tick === 0 || tick === targetSteps;
              return (
                <span
                  key={tick}
                  className={`${isKeyTick ? 'inline' : 'hidden sm:inline'} ${
                    tick === -targetSteps
                      ? 'text-[#E14B4B]'
                      : tick === targetSteps
                        ? 'text-[#1D6FE8]'
                        : tick === 0
                          ? 'text-[#0F1B2D]'
                          : ''
                  }`}
                >
                  {tick > 0 ? `+${tick}` : tick}
                </span>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right Team Scoreboard + Circular Timer + SFX Mute */}
      <div className="order-2 col-span-7 flex min-w-0 items-center justify-end gap-1 sm:order-3 sm:col-span-4 sm:gap-2 phone-landscape:order-3! phone-landscape:col-span-4! phone-landscape:gap-1!">
        <div
          className={`flex min-w-0 flex-1 items-center gap-1.5 rounded-xl border-2 px-1.5 py-1 transition-colors sm:gap-2 sm:px-2.5 2xl:gap-3 2xl:px-3.5 2xl:py-2 phone-landscape:gap-1.5! phone-landscape:rounded-lg! phone-landscape:px-1.5! phone-landscape:py-0.5! ${
            rightCardActive
              ? 'border-[#1D6FE8] bg-[#EFF6FF]'
              : 'border-[#E2E8F0] bg-[#F8FAFC]'
          }`}
        >
          <div
            aria-hidden="true"
            className="hidden h-7 min-w-[28px] shrink-0 items-center justify-center rounded-full border-2 border-[#FFFFFF] bg-[#F59E0B] px-1.5 font-display text-xs font-extrabold text-[#0F1B2D] shadow-xs tabular-nums md:flex 2xl:h-9 2xl:min-w-[36px] 2xl:text-base phone-landscape:hidden!"
          >
            {rightCorrect}
          </div>
          <div className="min-w-0 flex-1 text-right">
            <p
              data-testid="hud-right-team-name"
              className="font-display truncate text-[11px] font-extrabold text-[#0F1B2D] sm:text-sm 2xl:text-lg min-[1920px]:text-xl phone-landscape:text-[11px]!"
            >
              {rightTeamName}
            </p>
            <p
              data-testid="hud-right-spotlight"
              className="truncate text-[10px] font-bold text-[#1D6FE8] tabular-nums sm:text-[11px] 2xl:text-sm phone-landscape:text-[9px]!"
            >
              <span className="hidden sm:inline phone-landscape:hidden!">Peserta </span>#
              {rightHighlightedPlayer} · {rightCorrect} benar
            </p>
          </div>
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#EFF6FF] ring-1 ring-[#BFDBFE] sm:h-9 sm:w-9 2xl:h-12 2xl:w-12 phone-landscape:h-6! phone-landscape:w-6!">
            <PremiumRightCrest className="h-6 w-6 sm:h-8 sm:w-8 2xl:h-10 2xl:w-10 phone-landscape:h-5! phone-landscape:w-5!" />
          </div>
        </div>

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
                      : '#16A34A'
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

        <button
          type="button"
          data-testid="tug-sfx-mute-btn"
          aria-pressed={sfxMuted}
          aria-label={sfxMuted ? 'Aktifkan efek suara game' : 'Bisukan efek suara game'}
          title={sfxMuted ? 'Efek Suara Bisu (Ketuk untuk aktifkan)' : 'Bisukan Efek Suara'}
          onClick={onToggleSfxMute}
          className={`sdp-pressable inline-flex h-9 w-9 shrink-0 touch-manipulation items-center justify-center rounded-xl border-2 transition-colors sm:h-12 sm:w-12 2xl:h-13 2xl:w-13 phone-landscape:h-8! phone-landscape:w-8! phone-landscape:rounded-lg! ${
            sfxMuted
              ? 'border-[#FDE68A] bg-[#FEF7E6] text-[#92400E]'
              : 'border-[#D2DAE4] bg-[#F8FAFC] text-[#0F1B2D] hover:bg-[#E8EEF5]'
          }`}
        >
          {sfxMuted ? (
            <VolumeX className="h-4 w-4 sm:h-5 sm:w-5 phone-landscape:h-3.5! phone-landscape:w-3.5!" aria-hidden="true" />
          ) : (
            <Volume2 className="h-4 w-4 text-[#16A34A] sm:h-5 sm:w-5 phone-landscape:h-3.5! phone-landscape:w-3.5!" aria-hidden="true" />
          )}
        </button>
      </div>
    </section>
  );
};

/**
 * Slot 3 & Slot 5 Stadium Base Stage Field (Stage 2 Foundation).
 * Stage 3–5 attaches the full Three.js 3D Stadium & articulated student rigs.
 */
export const TugOfWarFieldArena: React.FC<TugOfWarFieldArenaProps> = ({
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
  compactOverlay = false,
  celebrationBannerText = null,
  atmosphere = 'siang',
  className = '',
}) => {
  const preset =
    STADIUM_ATMOSPHERE_PRESETS[atmosphere] ?? STADIUM_ATMOSPHERE_PRESETS.siang;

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
  const ropePathD = isVictoryVisual
    ? `M ${ropeStartX} ${ROPE_BASE_Y + 26} Q ${ROPE_CENTER_X} ${ROPE_BASE_Y + 52} ${ropeEndX} ${ROPE_BASE_Y + 26}`
    : `M ${ropeStartX} ${ROPE_BASE_Y} L ${ropeEndX} ${ROPE_BASE_Y}`;

  const ribbonY = isVictoryVisual ? ROPE_BASE_Y + 39 : ROPE_BASE_Y;
  const ropeTransition = isPaused
    ? 'none'
    : reducedMotion
      ? 'transform 110ms ease-out'
      : 'transform 620ms cubic-bezier(0.22, 1, 0.36, 1)';

  const posLabel = position > 0 ? `+${position}` : `${position}`;

  return (
    <section
      data-testid="tug-field-arena"
      data-arena-state={arenaState}
      data-atmosphere={atmosphere}
      data-reduced-motion={reducedMotion ? 'true' : 'false'}
      data-render-mode="fallback"
      data-position={position}
      data-team-size={teamSize}
      data-left-pose={leftPose}
      data-right-pose={rightPose}
      aria-label={`Arena tarik tambang posisi ${position} dari target ${targetSteps}`}
      className={`relative w-full overflow-hidden rounded-2xl border-2 border-[#14532D] bg-[#16A34A] shadow-sm phone-landscape:min-h-0! phone-landscape:rounded-xl! ${
        compactOverlay
          ? 'h-full min-h-[156px] sm:min-h-[210px]'
          : compactField
            ? 'h-[clamp(142px,20dvh,184px)] sm:h-[clamp(182px,25vh,268px)] 2xl:h-[clamp(225px,28vh,330px)] phone-landscape:h-full!'
            : 'h-[clamp(176px,25dvh,232px)] sm:h-[clamp(228px,32vh,332px)] 2xl:h-[clamp(290px,36vh,430px)] phone-landscape:h-full!'
      } ${className}`}
    >
      <svg
        viewBox={`0 0 ${FIELD_VIEWBOX_WIDTH} ${FIELD_VIEWBOX_HEIGHT}`}
        preserveAspectRatio="xMidYMid slice"
        className="h-full w-full"
      >
        <defs>
          <linearGradient id="towPremiumSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={preset.skyTopCss} />
            <stop offset="100%" stopColor={preset.skyBottomCss} />
          </linearGradient>
          <linearGradient id="towPremiumTurf" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={preset.turfLightCss} />
            <stop offset="100%" stopColor={preset.turfDarkCss} />
          </linearGradient>
        </defs>

        {/* Sky Backdrop (Slot 5 Atmosphere) */}
        <rect x="0" y="0" width={FIELD_VIEWBOX_WIDTH} height="92" fill="url(#towPremiumSky)" />

        {/* Floodlight Towers + Soft Beams (Slot 3 + Slot 5) */}
        {[200, 1000].map((tx) => (
          <g key={tx}>
            <rect x={tx - 4} y="6" width="8" height="36" fill={preset.roofCss} />
            <rect
              x={tx - 24}
              y="4"
              width="48"
              height="15"
              rx="3"
              fill="#F8FAFC"
              stroke={preset.roofCss}
              strokeWidth="2"
            />
            {preset.beamOpacity > 0 && (
              <polygon
                points={`${tx - 20},19 ${tx + 20},19 ${tx + 120},170 ${tx - 120},170`}
                fill="#FEF9C3"
                opacity={preset.beamOpacity}
              />
            )}
          </g>
        ))}

        {/* Curved Stadium Roof & Bleachers (Slot 3) */}
        <path
          d="M 0 38 Q 600 12 1200 38 L 1200 84 L 0 84 Z"
          fill={preset.standCss}
        />
        <path
          d="M 0 38 Q 600 12 1200 38 L 1200 48 Q 600 22 0 48 Z"
          fill={preset.roofCss}
        />

        {/* Bunting Flags along Upper Rim */}
        <path
          d="M 30 48 Q 600 26 1170 48"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="1.5"
          strokeDasharray="10 10"
        />

        {/* LED Perimeter Ribbon (SAPADIDIK ARENA · TARIK TAMBANG) */}
        <rect x="0" y="72" width={FIELD_VIEWBOX_WIDTH} height="16" fill={preset.ledBgCss} />
        <text
          x="210"
          y="83"
          textAnchor="middle"
          fill={preset.ledTextCss}
          fontSize="9.5"
          fontWeight="900"
          fontFamily="system-ui, sans-serif"
          letterSpacing="1.2"
        >
          SAPADIDIK ARENA · TARIK TAMBANG
        </text>
        <text
          x="600"
          y="83"
          textAnchor="middle"
          fill="#F59E0B"
          fontSize="9.5"
          fontWeight="900"
          fontFamily="system-ui, sans-serif"
          letterSpacing="1.2"
        >
          SPORTIF &amp; CERDAS
        </text>
        <text
          x="990"
          y="83"
          textAnchor="middle"
          fill={preset.ledTextCss}
          fontSize="9.5"
          fontWeight="900"
          fontFamily="system-ui, sans-serif"
          letterSpacing="1.2"
        >
          SAPADIDIK ARENA · TARIK TAMBANG
        </text>

        {/* Stadium Team Corner Badges (Harimau Merah vs Elang Biru) */}
        <FieldTeamCornerBadge side="left" />
        <FieldTeamCornerBadge side="right" />

        {/* Manicured Two-Tone Grass Pitch (Slot 3) */}
        <rect
          x="0"
          y="88"
          width={FIELD_VIEWBOX_WIDTH}
          height={FIELD_VIEWBOX_HEIGHT - 88}
          fill="url(#towPremiumTurf)"
        />
        {[0, 150, 300, 450, 600, 750, 900, 1050].map((stripeX, idx) =>
          idx % 2 === 0 ? (
            <rect
              key={stripeX}
              x={stripeX}
              y="88"
              width="150"
              height={FIELD_VIEWBOX_HEIGHT - 88}
              fill="#0F1B2D"
              opacity="0.08"
            />
          ) : null,
        )}

        {/* Win Zone Shading & Crisp Chalk Markings */}
        <rect x="0" y="92" width="460" height="122" fill="rgba(225, 75, 75, 0.14)" />
        <line
          x1="460"
          y1="90"
          x2="460"
          y2="215"
          stroke="#FCA5A5"
          strokeWidth="4"
          strokeDasharray="9 6"
        />
        <rect x="740" y="92" width="460" height="122" fill="rgba(29, 111, 232, 0.14)" />
        <line
          x1="740"
          y1="90"
          x2="740"
          y2="215"
          stroke="#93C5FD"
          strokeWidth="4"
          strokeDasharray="9 6"
        />
        <ellipse
          cx={ROPE_CENTER_X}
          cy={ROPE_BASE_Y + 26}
          rx="86"
          ry="28"
          fill="none"
          stroke="rgba(255, 255, 255, 0.65)"
          strokeWidth="3.5"
        />
        <line
          x1={ROPE_CENTER_X}
          y1="88"
          x2={ROPE_CENTER_X}
          y2="218"
          stroke="#FFFFFF"
          strokeWidth="4"
        />

        {/* Rope & Team Athletes Group synced 1-to-1 with position */}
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
              fill="#E14B4B"
              stroke="#7F1D1D"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            <polygon
              points="6,4 17,37 5,29 0,38"
              fill="#F59E0B"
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
            <circle cx="0" cy="0" r="6.5" fill="#E14B4B" />
          </g>
        </g>
      </svg>

      {/* Non-blocking Top Indicators (Compact in Buzz 3-Column Mode) */}
      <div className="pointer-events-none absolute inset-x-0 top-2 flex items-center justify-between gap-1 px-2 sm:px-3 phone-landscape:top-1.5! phone-landscape:px-1.5!">
        <div className="flex items-center gap-1 rounded-xl border border-white/60 bg-[#991B1B]/92 px-2 py-0.5 text-white shadow-sm phone-landscape:rounded-lg! phone-landscape:px-1.5!">
          <PremiumLeftCrest className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
          <span className="text-[10px] font-extrabold tracking-wide tabular-nums sm:text-xs phone-landscape:text-[9px]!">
            {compactOverlay ? `-${targetSteps}` : `MENANG -${targetSteps}`}
          </span>
        </div>

        <div className="rounded-xl border border-white/60 bg-[#0F1B2D]/90 px-2 py-0.5 text-[10px] font-extrabold tracking-wide text-white shadow-sm tabular-nums sm:text-xs phone-landscape:rounded-lg! phone-landscape:px-1.5! phone-landscape:text-[9px]!">
          {compactOverlay ? `${posLabel} · TENGAH` : '0 · TENGAH'}
        </div>

        <div className="flex items-center gap-1 rounded-xl border border-white/60 bg-[#1E3A8A]/92 px-2 py-0.5 text-white shadow-sm phone-landscape:rounded-lg! phone-landscape:px-1.5!">
          <span className="text-[10px] font-extrabold tracking-wide tabular-nums sm:text-xs phone-landscape:text-[9px]!">
            {compactOverlay ? `+${targetSteps}` : `MENANG +${targetSteps}`}
          </span>
          <PremiumRightCrest className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
        </div>
      </div>

      {/* Shared Confetti Overlay during Victory */}
      <GameConfettiCanvas
        active={isVictoryVisual}
        paused={isPaused}
        reducedMotion={reducedMotion}
      />

      {celebrationBannerText && (
        <div
          role="status"
          data-testid="tug-victory-celebration-banner"
          className="pointer-events-none absolute inset-x-0 bottom-2.5 flex justify-center px-3"
        >
          <div className="rounded-xl border-2 border-[#F59E0B] bg-[#0F1B2D]/92 px-4 py-1.5 text-center text-xs font-extrabold text-white shadow-md sm:text-sm">
            {celebrationBannerText}
          </div>
        </div>
      )}
    </section>
  );
};

export const TugOfWarArena: React.FC<TugOfWarArenaProps> = (props) => {
  return (
    <div className="flex shrink-0 flex-col gap-1.5 sm:gap-2 phone-landscape:contents!">
      <TugOfWarHudBar {...props} />
      <TugOfWarFieldArena
        {...props}
        className="phone-landscape:col-span-6!"
      />
    </div>
  );
};
