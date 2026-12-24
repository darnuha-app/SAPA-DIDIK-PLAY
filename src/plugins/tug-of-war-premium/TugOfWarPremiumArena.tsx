import React, {Suspense, useCallback, useState} from 'react';
import {Zap} from 'lucide-react';
import {
  GameConfettiCanvas,
  MathTextRenderer,
  type SessionWinnerSide,
} from '../../sdk';
import {
  ROPE_MAX_OFFSET_X,
  deriveTeamPose,
  type ArenaAnimationState,
} from './animationState';
import type {StadiumAtmosphereId} from './atmosphere';
import {
  computeRopeNormalizedRatio,
  type TargetSteps,
  type TeamSide,
  type TeamSize,
  type TurnMode,
} from './engine';
import {
  LeftTeamCrest,
  PremiumLeftCrest,
  PremiumRightCrest,
  RightTeamCrest,
} from './TeamCrests';
import {
  TugOfWarFieldArena as TugOfWar2DFallbackArena,
  TugOfWarHudBar,
  type TugOfWarArenaProps,
  type TugOfWarFieldArenaProps,
  type TugOfWarHudBarProps,
} from './TugOfWarPremiumStageShell';

const LazyTugOfWarStadiumCanvas = React.lazy(() =>
  import('./TugOfWarStadiumCanvas').then((m) => ({
    default: m.TugOfWarStadiumCanvas,
  })),
);

export {
  LeftTeamCrest,
  RightTeamCrest,
  PremiumLeftCrest,
  PremiumRightCrest,
  TugOfWarHudBar,
  type TugOfWarArenaProps,
  type TugOfWarFieldArenaProps,
  type TugOfWarHudBarProps,
};

export interface BuzzAnswerOption {
  letter: string;
  label: string;
  value: string;
}

export interface BuzzLastOutcomeSummary {
  team?: TeamSide;
  selectedValue?: string;
  isCorrect: boolean;
}

export interface TugOfWarBuzzThreeColumnStageProps {
  questionId: string;
  options: BuzzAnswerOption[];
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
  leftHighlightedPlayer: number;
  rightHighlightedPlayer: number;
  isLocked: boolean;
  isFeedbackOrVictory: boolean;
  lastOutcome: BuzzLastOutcomeSummary | null;
  celebrationBannerText?: string | null;
  atmosphere?: StadiumAtmosphereId;
  onSelectAnswer: (optionValue: string, answeringTeam: TeamSide) => void;
}

/**
 * Pure proportional aspect guard for the 3-column Buzz center stadium frame.
 * Ensures narrow center viewports trigger the < 1.15 camera clamp cleanly.
 */
export function resolveBuzzCenterAspect(widthPx: number, heightPx: number): number {
  const safeW = Math.max(180, widthPx);
  const safeH = Math.max(140, heightPx);
  return Number((safeW / safeH).toFixed(3));
}

/**
 * 3D Nusantara School Stadium Arena with automatic safe 2D SVG fallback.
 * - Renders `TugOfWarStadiumCanvas` (`data-render-mode="3d"`) by default.
 * - Falls back automatically to `TugOfWarPremiumStageShell` 2D SVG (`data-render-mode="fallback"`)
 *   when WebGL is unavailable or triggers `webglcontextlost`.
 * - Zero `backdrop-filter` / `backdrop-blur` overlays over WebGL canvas.
 * - IFP 65–86" crisp sizing and compactOverlay badges (`-T`, `pos · TENGAH`, `+T`) in Buzz 3-column mode.
 */
export const TugOfWarFieldArena: React.FC<TugOfWarFieldArenaProps> = (
  props,
) => {
  const [webglFallback, setWebglFallback] = useState(false);
  const handleWebglFallback = useCallback(() => {
    setWebglFallback(true);
  }, []);

  if (webglFallback) {
    return <TugOfWar2DFallbackArena {...props} />;
  }

  const {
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
  } = props;

  const normalizedRatio = computeRopeNormalizedRatio(position, targetSteps);
  const svgRopeOffsetX = Math.round(normalizedRatio * ROPE_MAX_OFFSET_X);
  const leftPose = deriveTeamPose(arenaState, 'left', actingTeam, winnerSide);
  const rightPose = deriveTeamPose(arenaState, 'right', actingTeam, winnerSide);

  const isVictoryVisual =
    arenaState === 'victory' ||
    (arenaState === 'paused' && winnerSide !== null);
  const isPaused = arenaState === 'paused';
  const posLabel = position > 0 ? `+${position}` : `${position}`;

  return (
    <section
      data-testid="tug-field-arena"
      data-arena-state={arenaState}
      data-atmosphere={atmosphere}
      data-reduced-motion={reducedMotion ? 'true' : 'false'}
      data-render-mode="3d"
      data-position={position}
      data-team-size={teamSize}
      data-left-pose={leftPose}
      data-right-pose={rightPose}
      aria-label={`Arena tarik tambang 3D posisi ${position} dari target ${targetSteps}`}
      className={`relative w-full overflow-hidden rounded-2xl border-2 border-[#14532D] bg-[#16A34A] shadow-sm phone-landscape:min-h-0! phone-landscape:rounded-xl! ${
        compactOverlay
          ? 'h-full min-h-[164px] sm:min-h-[224px] 2xl:min-h-[296px]'
          : compactField
            ? 'h-[clamp(142px,20dvh,184px)] sm:h-[clamp(182px,25vh,268px)] 2xl:h-[clamp(225px,28vh,330px)] phone-landscape:h-full!'
            : 'h-[clamp(176px,25dvh,232px)] sm:h-[clamp(228px,32vh,332px)] 2xl:h-[clamp(290px,36vh,430px)] min-[1920px]:h-[clamp(340px,38vh,480px)] phone-landscape:h-full!'
      } ${className}`}
    >
      <Suspense
        fallback={
          <div className="flex h-full w-full items-center justify-center bg-[#16A34A] text-xs font-extrabold text-white/95">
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

      {/* Lightweight non-blocking top indicators (solid/rgba only, zero backdrop-blur) */}
      <div className="pointer-events-none absolute inset-x-0 top-2 flex items-center justify-between gap-1 px-2 sm:px-3 2xl:top-3 2xl:px-4 phone-landscape:top-1.5! phone-landscape:px-1.5!">
        <div className="flex items-center gap-1 rounded-xl border border-white/70 bg-[#991B1B]/95 px-2 py-0.5 text-white shadow-sm 2xl:gap-1.5 2xl:px-3 2xl:py-1 phone-landscape:rounded-lg! phone-landscape:px-1.5!">
          <PremiumLeftCrest className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4 2xl:h-5 2xl:w-5" />
          <span className="text-[10px] font-extrabold tracking-wide tabular-nums sm:text-xs 2xl:text-sm phone-landscape:text-[9px]!">
            {compactOverlay ? `-${targetSteps}` : `MENANG -${targetSteps}`}
          </span>
        </div>

        <div className="rounded-xl border border-white/70 bg-[#0F1B2D]/92 px-2 py-0.5 text-[10px] font-extrabold tracking-wide text-white shadow-sm tabular-nums sm:text-xs 2xl:px-3 2xl:py-1 2xl:text-sm phone-landscape:rounded-lg! phone-landscape:px-1.5! phone-landscape:text-[9px]!">
          {compactOverlay ? `${posLabel} · TENGAH` : '0 · TENGAH'}
        </div>

        <div className="flex items-center gap-1 rounded-xl border border-white/70 bg-[#1E3A8A]/95 px-2 py-0.5 text-white shadow-sm 2xl:gap-1.5 2xl:px-3 2xl:py-1 phone-landscape:rounded-lg! phone-landscape:px-1.5!">
          <span className="text-[10px] font-extrabold tracking-wide tabular-nums sm:text-xs 2xl:text-sm phone-landscape:text-[9px]!">
            {compactOverlay ? `+${targetSteps}` : `MENANG +${targetSteps}`}
          </span>
          <PremiumRightCrest className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4 2xl:h-5 2xl:w-5" />
        </div>
      </div>

      {/* Machine-readable state mirrors preserving test selectors in 3D mode */}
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
          <div className="rounded-xl border-2 border-[#F59E0B] bg-[#0F1B2D]/94 px-4 py-1.5 text-center text-xs font-extrabold text-white shadow-md sm:text-sm 2xl:px-5 2xl:py-2 2xl:text-base">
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

/**
 * Mode Rebutan (Buzz) 3-Column Stage matching `slot6-buzz-3col-16x9.webp`:
 * - Desktop / IFP / Tablet (`md:`): Left Red Panel | Center Compact 3D Arena | Right Blue Panel.
 * - HP Portrait (`< 768px`): Center Arena forced `order-1` above both team answer panels.
 * - HP Landscape (`max-height: 540px`): Forced 3 columns (`phone-landscape:grid-cols-[minmax(0,1fr)_minmax(0,1.16fr)_minmax(0,1fr)]!`).
 * - Zero `backdrop-blur` overlays; high-contrast IFP 65–86" touch buttons (`2xl:min-h-[84px]`).
 */
export const TugOfWarBuzzThreeColumnStage: React.FC<
  TugOfWarBuzzThreeColumnStageProps
> = ({
  questionId,
  options,
  leftTeamName,
  rightTeamName,
  teamSize,
  targetSteps,
  position,
  activeTeam,
  actingTeam,
  arenaState,
  winnerSide,
  reducedMotion,
  turnMode = 'buzz',
  awaitingTeacherPick = false,
  leftHighlightedPlayer,
  rightHighlightedPlayer,
  isLocked,
  isFeedbackOrVictory,
  lastOutcome,
  celebrationBannerText = null,
  atmosphere = 'siang',
  onSelectAnswer,
}) => {
  return (
    <div
      data-testid="tug-buzz-dual-panels"
      className="grid min-h-0 flex-1 grid-cols-1 items-stretch gap-2 md:grid-cols-[minmax(0,1fr)_minmax(0,1.16fr)_minmax(0,1fr)] md:gap-2.5 2xl:gap-3.5 phone-landscape:col-span-12! phone-landscape:grid-cols-[minmax(0,1fr)_minmax(0,1.16fr)_minmax(0,1fr)]! phone-landscape:gap-1.5!"
    >
      {/* LEFT RED TEAM PANEL (Harimau Merah · PENJAWAB KIRI) */}
      <div
        data-testid="tug-buzz-panel-left"
        className="order-2 flex min-h-0 flex-col justify-between gap-1.5 overflow-hidden rounded-2xl border-2 border-[#FCA5A5] bg-[#FEF2F2] p-2 sm:p-2.5 2xl:gap-2.5 2xl:rounded-3xl 2xl:p-3.5 md:order-1 phone-landscape:order-1! phone-landscape:gap-1! phone-landscape:rounded-xl! phone-landscape:p-1.5!"
      >
        <div className="flex items-center justify-between gap-2 rounded-xl bg-[#E14B4B] px-2.5 py-1.5 text-white shadow-xs 2xl:px-3.5 2xl:py-2 phone-landscape:gap-1! phone-landscape:rounded-lg! phone-landscape:px-2! phone-landscape:py-1!">
          <div className="flex min-w-0 items-center gap-1.5 2xl:gap-2 phone-landscape:gap-1!">
            <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-white p-0.5 2xl:h-8 2xl:w-8 phone-landscape:h-5! phone-landscape:w-5!">
              <PremiumLeftCrest className="h-5 w-5 2xl:h-7 2xl:w-7 phone-landscape:h-4! phone-landscape:w-4!" />
            </div>
            <div className="min-w-0">
              <p className="font-display truncate text-xs font-extrabold sm:text-sm 2xl:text-base phone-landscape:text-[10px]!">
                {leftTeamName}
              </p>
              <p className="hidden truncate text-[10px] font-bold tracking-wide text-white/90 uppercase sm:block 2xl:text-[11px] phone-landscape:hidden!">
                Penjawab Kiri
              </p>
            </div>
          </div>
          <span className="shrink-0 rounded-lg bg-white px-2 py-0.5 text-[11px] font-extrabold text-[#991B1B] tabular-nums 2xl:px-2.5 2xl:py-1 2xl:text-sm phone-landscape:px-1.5! phone-landscape:text-[10px]!">
            #{leftHighlightedPlayer}
          </span>
        </div>

        <div className="grid flex-1 grid-cols-2 gap-1.5 sm:gap-2 2xl:gap-2.5 phone-landscape:gap-1!">
          {options.map((opt, idx) => {
            const isThisTeamSelected =
              lastOutcome?.team === 'left' &&
              lastOutcome.selectedValue === opt.value;
            const isCorrectHighlight =
              isFeedbackOrVictory &&
              Boolean(lastOutcome?.isCorrect) &&
              isThisTeamSelected;
            const isWrongSelected =
              isFeedbackOrVictory &&
              Boolean(lastOutcome) &&
              !lastOutcome?.isCorrect &&
              isThisTeamSelected;

            return (
              <button
                key={`buzz-left-${questionId}-${opt.letter}-${idx}`}
                type="button"
                data-testid={`tug-buzz-left-${opt.letter}`}
                data-option-value={opt.value}
                disabled={isLocked}
                onClick={() => onSelectAnswer(opt.value, 'left')}
                className={`flex min-h-[48px] w-full items-center gap-2 rounded-xl border-2 border-b-[4px] px-2 py-1.5 text-left transition-transform active:translate-y-[2px] active:border-b-[2px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E14B4B] sm:min-h-[64px] sm:px-2.5 2xl:min-h-[82px] 2xl:gap-3 2xl:rounded-2xl 2xl:border-b-[5px] 2xl:px-3.5 min-[1920px]:min-h-[96px] phone-landscape:min-h-[38px]! phone-landscape:gap-1! phone-landscape:rounded-lg! phone-landscape:border-b-[3px]! phone-landscape:px-1.5! phone-landscape:py-1! ${
                  isCorrectHighlight
                    ? 'border-[#16A34A] border-b-[#14532D] bg-[#DCFCE7] text-[#14532D]'
                    : isWrongSelected
                      ? 'border-[#F59E0B] border-b-[#92400E] bg-[#FEF3C7] text-[#78350F]'
                      : isLocked
                        ? 'cursor-not-allowed border-[#CBD5E1] border-b-[#94A3B8] bg-white text-[#64748B] opacity-75'
                        : 'border-[#E14B4B] border-b-[#991B1B] bg-white text-[#0F1B2D] hover:bg-[#FEE2E2]'
                }`}
              >
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-display text-xs font-extrabold sm:h-9 sm:w-9 sm:text-sm 2xl:h-11 2xl:w-11 2xl:rounded-xl 2xl:text-lg phone-landscape:h-5! phone-landscape:w-5! phone-landscape:rounded-md! phone-landscape:text-[10px]! ${
                    isCorrectHighlight
                      ? 'bg-[#16A34A] text-white'
                      : isWrongSelected
                        ? 'bg-[#F59E0B] text-[#0F1B2D]'
                        : 'bg-[#E14B4B] text-white'
                  }`}
                >
                  {opt.letter}
                </span>
                <span className="font-display min-w-0 flex-1 break-words text-xs font-extrabold leading-tight sm:text-base 2xl:text-xl min-[1920px]:text-2xl phone-landscape:text-[11px]!">
                  <MathTextRenderer text={opt.label} />
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* CENTER COMPACT 3D ARENA (order-1 on HP Portrait!) */}
      <div className="order-1 flex min-h-[164px] flex-col gap-1.5 md:order-2 phone-landscape:order-2! phone-landscape:min-h-0! phone-landscape:gap-0!">
        <div className="hidden items-center justify-center gap-2 rounded-xl border-2 border-[#F59E0B] bg-[#FFFBEB] px-3 py-1 text-center shadow-2xs sm:flex 2xl:py-1.5 phone-landscape:hidden!">
          <Zap
            className="h-4 w-4 shrink-0 text-[#D97706] 2xl:h-5 2xl:w-5"
            aria-hidden="true"
          />
          <span className="font-display truncate text-xs font-extrabold tracking-wide text-[#0F1B2D] 2xl:text-sm">
            REBUTAN! SIAPA CEPAT &amp; TEPAT MENARIK TALI
          </span>
        </div>

        <div className="min-h-0 flex-1">
          <TugOfWarFieldArena
            leftTeamName={leftTeamName}
            rightTeamName={rightTeamName}
            teamSize={teamSize}
            targetSteps={targetSteps}
            position={position}
            activeTeam={activeTeam}
            actingTeam={actingTeam}
            arenaState={arenaState}
            winnerSide={winnerSide}
            reducedMotion={reducedMotion}
            turnMode={turnMode}
            awaitingTeacherPick={awaitingTeacherPick}
            leftHighlightedPlayer={leftHighlightedPlayer}
            rightHighlightedPlayer={rightHighlightedPlayer}
            compactField={true}
            compactOverlay={true}
            celebrationBannerText={celebrationBannerText}
            atmosphere={atmosphere}
            className="h-full!"
          />
        </div>
      </div>

      {/* RIGHT BLUE TEAM PANEL (Elang Biru · PENJAWAB KANAN) */}
      <div
        data-testid="tug-buzz-panel-right"
        className="order-3 flex min-h-0 flex-col justify-between gap-1.5 overflow-hidden rounded-2xl border-2 border-[#93C5FD] bg-[#EFF6FF] p-2 sm:p-2.5 2xl:gap-2.5 2xl:rounded-3xl 2xl:p-3.5 md:order-3 phone-landscape:order-3! phone-landscape:gap-1! phone-landscape:rounded-xl! phone-landscape:p-1.5!"
      >
        <div className="flex items-center justify-between gap-2 rounded-xl bg-[#1D6FE8] px-2.5 py-1.5 text-white shadow-xs 2xl:px-3.5 2xl:py-2 phone-landscape:gap-1! phone-landscape:rounded-lg! phone-landscape:px-2! phone-landscape:py-1!">
          <span className="shrink-0 rounded-lg bg-white px-2 py-0.5 text-[11px] font-extrabold text-[#1E3A8A] tabular-nums 2xl:px-2.5 2xl:py-1 2xl:text-sm phone-landscape:px-1.5! phone-landscape:text-[10px]!">
            #{rightHighlightedPlayer}
          </span>
          <div className="flex min-w-0 items-center gap-1.5 text-right 2xl:gap-2 phone-landscape:gap-1!">
            <div className="min-w-0">
              <p className="font-display truncate text-xs font-extrabold sm:text-sm 2xl:text-base phone-landscape:text-[10px]!">
                {rightTeamName}
              </p>
              <p className="hidden truncate text-[10px] font-bold tracking-wide text-white/90 uppercase sm:block 2xl:text-[11px] phone-landscape:hidden!">
                Penjawab Kanan
              </p>
            </div>
            <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-white p-0.5 2xl:h-8 2xl:w-8 phone-landscape:h-5! phone-landscape:w-5!">
              <PremiumRightCrest className="h-5 w-5 2xl:h-7 2xl:w-7 phone-landscape:h-4! phone-landscape:w-4!" />
            </div>
          </div>
        </div>

        <div className="grid flex-1 grid-cols-2 gap-1.5 sm:gap-2 2xl:gap-2.5 phone-landscape:gap-1!">
          {options.map((opt, idx) => {
            const isThisTeamSelected =
              lastOutcome?.team === 'right' &&
              lastOutcome.selectedValue === opt.value;
            const isCorrectHighlight =
              isFeedbackOrVictory &&
              Boolean(lastOutcome?.isCorrect) &&
              isThisTeamSelected;
            const isWrongSelected =
              isFeedbackOrVictory &&
              Boolean(lastOutcome) &&
              !lastOutcome?.isCorrect &&
              isThisTeamSelected;

            return (
              <button
                key={`buzz-right-${questionId}-${opt.letter}-${idx}`}
                type="button"
                data-testid={`tug-buzz-right-${opt.letter}`}
                data-option-value={opt.value}
                disabled={isLocked}
                onClick={() => onSelectAnswer(opt.value, 'right')}
                className={`flex min-h-[48px] w-full items-center gap-2 rounded-xl border-2 border-b-[4px] px-2 py-1.5 text-left transition-transform active:translate-y-[2px] active:border-b-[2px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D6FE8] sm:min-h-[64px] sm:px-2.5 2xl:min-h-[82px] 2xl:gap-3 2xl:rounded-2xl 2xl:border-b-[5px] 2xl:px-3.5 min-[1920px]:min-h-[96px] phone-landscape:min-h-[38px]! phone-landscape:gap-1! phone-landscape:rounded-lg! phone-landscape:border-b-[3px]! phone-landscape:px-1.5! phone-landscape:py-1! ${
                  isCorrectHighlight
                    ? 'border-[#16A34A] border-b-[#14532D] bg-[#DCFCE7] text-[#14532D]'
                    : isWrongSelected
                      ? 'border-[#F59E0B] border-b-[#92400E] bg-[#FEF3C7] text-[#78350F]'
                      : isLocked
                        ? 'cursor-not-allowed border-[#CBD5E1] border-b-[#94A3B8] bg-white text-[#64748B] opacity-75'
                        : 'border-[#1D6FE8] border-b-[#1E3A8A] bg-white text-[#0F1B2D] hover:bg-[#DBEAFE]'
                }`}
              >
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-display text-xs font-extrabold sm:h-9 sm:w-9 sm:text-sm 2xl:h-11 2xl:w-11 2xl:rounded-xl 2xl:text-lg phone-landscape:h-5! phone-landscape:w-5! phone-landscape:rounded-md! phone-landscape:text-[10px]! ${
                    isCorrectHighlight
                      ? 'bg-[#16A34A] text-white'
                      : isWrongSelected
                        ? 'bg-[#F59E0B] text-[#0F1B2D]'
                        : 'bg-[#1D6FE8] text-white'
                  }`}
                >
                  {opt.letter}
                </span>
                <span className="font-display min-w-0 flex-1 break-words text-xs font-extrabold leading-tight sm:text-base 2xl:text-xl min-[1920px]:text-2xl phone-landscape:text-[11px]!">
                  <MathTextRenderer text={opt.label} />
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
