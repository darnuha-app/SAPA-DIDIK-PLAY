import React, {Suspense, lazy, useCallback, useState} from 'react';
import {ROUND_DISPLAY_META} from './engine';
import {STUDIO_THEME_PALETTES} from './lccStageMath';
import type {LccStagePropsSnapshot} from './lccStageScene';
import {LccStage2DFallback} from './LccStage2DFallback';

const LazyLccStage3DCanvas = lazy(() => import('./LccStage3DCanvas'));

class LccStage3DErrorBoundary extends React.Component<
  {onError: () => void; children: React.ReactNode},
  {hasError: boolean}
> {
  constructor(props: {onError: () => void; children: React.ReactNode}) {
    super(props);
    this.state = {hasError: false};
  }

  static getDerivedStateFromError(): {hasError: boolean} {
    return {hasError: true};
  }

  componentDidCatch(): void {
    this.props.onError();
  }

  render(): React.ReactNode {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

export interface LccStageViewportProps extends LccStagePropsSnapshot {
  /** Optional click handler to advance past a cinematic round bumper overlay */
  onAdvanceBumper?: () => void;
  className?: string;
}

/**
 * Unified lazy-loaded 3D Broadcast TV Studio Viewport for Game 28 (`lcc_champion_stage`).
 * Automatically falls back to the 2D broadcast stage if WebGL is unavailable or throws,
 * and overlays a crisp broadcast Round Bumper title card during `round_bumper` / `tiebreaker_intro`.
 */
export const LccStageViewport: React.FC<LccStageViewportProps> = ({
  onAdvanceBumper,
  className = '',
  ...stageProps
}) => {
  const [webglFailed, setWebglFailed] = useState<boolean>(false);

  const handleFallback = useCallback(() => {
    setWebglFailed(true);
  }, []);

  const theme = STUDIO_THEME_PALETTES[stageProps.themeId];
  const roundMeta = ROUND_DISPLAY_META[stageProps.roundId];
  const showBumperOverlay =
    stageProps.phase === 'round_bumper' ||
    stageProps.phase === 'tiebreaker_intro';

  return (
    <div
      data-testid="lcc-stage-viewport"
      data-stage-theme={stageProps.themeId}
      data-stage-phase={stageProps.phase}
      data-stage-teams={stageProps.teams.length}
      data-stage-members={stageProps.membersPerTeam}
      className={`relative h-full w-full overflow-hidden select-none ${className}`}
      style={{backgroundColor: theme.backgroundHex}}
    >
      {webglFailed ? (
        <LccStage2DFallback {...stageProps} />
      ) : (
        <LccStage3DErrorBoundary onError={handleFallback}>
          <Suspense
            fallback={
              <div
                className="flex h-full w-full items-center justify-center text-xs font-bold tracking-wider text-slate-300"
                style={{backgroundColor: theme.backgroundHex}}
              >
                Menyiapkan Panggung Studio TV 3D...
              </div>
            }
          >
            <LazyLccStage3DCanvas
              {...stageProps}
              onWebglFallback={handleFallback}
            />
          </Suspense>
        </LccStage3DErrorBoundary>
      )}

      {/* Broadcast Round Bumper Stinger Overlay (Zero backdrop-filter over WebGL!) */}
      {showBumperOverlay && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center p-3">
          <div
            className="pointer-events-auto flex max-w-lg flex-col items-center rounded-2xl border-2 px-6 py-4 text-center shadow-2xl"
            style={{
              backgroundColor: 'rgba(6, 13, 28, 0.92)',
              borderColor: theme.secondaryGoldHex,
            }}
          >
            <span
              className="text-[11px] font-extrabold tracking-widest uppercase"
              style={{color: theme.secondaryGoldHex}}
            >
              {roundMeta.badgeText}
            </span>
            <h2 className="font-display mt-1 text-xl font-black tracking-tight text-white sm:text-2xl">
              {roundMeta.title}
            </h2>
            <p className="mt-1 text-xs font-medium text-slate-200 sm:text-sm">
              {roundMeta.subtitle}
            </p>
            {onAdvanceBumper && (
              <button
                type="button"
                onClick={onAdvanceBumper}
                className="mt-3 min-h-[40px] rounded-xl px-5 text-xs font-extrabold tracking-wide text-[#071022] transition-opacity hover:opacity-90"
                style={{backgroundColor: theme.secondaryGoldHex}}
              >
                Lanjut ke Panggung
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
