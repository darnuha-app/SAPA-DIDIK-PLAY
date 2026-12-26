import React from 'react';
import {
  FastForward,
  HelpCircle,
  LogOut,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {getKtdAssetUrl} from './assetLoader';
import {getKtdHudTooltipMessage, KtdTouchTipButton} from './TouchTooltip';
import type {GameSpeedMultiplier, KingdomDefenseGameState} from './types';

export interface HudOverlayProps {
  readonly state: KingdomDefenseGameState;
  readonly isManuallyPaused: boolean;
  readonly isMuted: boolean;
  readonly isFullscreen: boolean;
  readonly onToggleSpeed: () => void;
  readonly onTogglePause: () => void;
  readonly onToggleMute: () => void;
  readonly onToggleFullscreen: () => void;
  readonly onOpenGuide?: () => void;
  readonly onExitMatch: () => void;
  readonly onTouchTip?: (message: string) => void;
}

/**
 * Compact top HUD bar anchored above the arena keeping total mobile sticky height well under 15%.
 * Displays Castle HP (`hud-shield.webp`), Mana (`hud-crystal.webp`), Wave progress, Speed 1x/2x,
 * Pause, Mute, Fullscreen, Quick Guide `?`, and Exit controls cleanly on one row.
 * Supports tap tooltips on resource meters and long-press tooltips on action buttons.
 */
export const HudOverlay: React.FC<HudOverlayProps> = ({
  state,
  isManuallyPaused,
  isMuted,
  isFullscreen,
  onToggleSpeed,
  onTogglePause,
  onToggleMute,
  onToggleFullscreen,
  onOpenGuide,
  onExitMatch,
  onTouchTip,
}) => {
  const hpLow = state.hp <= Math.ceil(state.maxHp * 0.3);
  const speedLabel: `${GameSpeedMultiplier}x` = `${state.speed}x`;
  const displayedWave = Math.max(1, state.currentWave === 0 ? 1 : state.currentWave);

  const hpTip = getKtdHudTooltipMessage('hp', {hp: state.hp, maxHp: state.maxHp});
  const manaTip = getKtdHudTooltipMessage('mana', {mana: state.mana});
  const waveTip = getKtdHudTooltipMessage('wave', {
    wave: displayedWave,
    totalWaves: state.totalWaves,
  });
  const speedTip = getKtdHudTooltipMessage('speed', {speed: state.speed});
  const pauseTip = getKtdHudTooltipMessage('pause', {isManuallyPaused});
  const muteTip = getKtdHudTooltipMessage('mute', {isMuted});
  const fullscreenTip = getKtdHudTooltipMessage('fullscreen', {isFullscreen});
  const guideTip = getKtdHudTooltipMessage('guide');
  const exitTip = getKtdHudTooltipMessage('exit');

  return (
    <header className="pointer-events-none absolute top-0 right-0 left-0 z-10 flex items-center justify-between gap-1.5 pt-[max(0.5rem,env(safe-area-inset-top))] pr-[max(0.625rem,env(safe-area-inset-right))] pl-[max(0.625rem,env(safe-area-inset-left))] sm:gap-2 sm:pt-[max(0.625rem,env(safe-area-inset-top))] sm:pr-[max(1rem,env(safe-area-inset-right))] sm:pl-[max(1rem,env(safe-area-inset-left))] select-none">
      {/* Left: Core Resource Telemetry (HP, Mana, Wave — tap for instant touch explanation) */}
      <div
        className="pointer-events-auto flex items-center gap-1.5 rounded-xl border border-[#F59E0B]/35 bg-[#0F1B2D]/88 px-2 py-1.5 text-white shadow-lg backdrop-blur-md sm:gap-3.5 sm:px-3.5"
        onPointerDown={(e) => e.stopPropagation()}
      >
        {/* Castle HP */}
        <button
          type="button"
          data-testid="ktd-hud-hp-btn"
          onClick={() => onTouchTip?.(hpTip)}
          aria-label={hpTip}
          title={hpTip}
          style={{touchAction: 'manipulation'}}
          className={`flex items-center gap-1.5 rounded-md px-0.5 tabular-nums transition-opacity active:opacity-80 ${
            hpLow ? 'text-rose-300' : 'text-white'
          }`}
        >
          <img
            src={getKtdAssetUrl('hudShield')}
            alt="HP Benteng"
            referrerPolicy="no-referrer"
            className="h-5 w-5 object-contain sm:h-6 sm:w-6"
          />
          <span className="text-xs font-extrabold sm:text-sm whitespace-nowrap">
            {state.hp}/{state.maxHp}
          </span>
        </button>

        <span className="h-4 w-px bg-slate-700" aria-hidden="true" />

        {/* Mana Crystals */}
        <button
          type="button"
          data-testid="ktd-hud-mana-btn"
          onClick={() => onTouchTip?.(manaTip)}
          aria-label={manaTip}
          title={manaTip}
          style={{touchAction: 'manipulation'}}
          className="flex items-center gap-1.5 rounded-md px-0.5 text-sky-200 tabular-nums transition-opacity active:opacity-80"
        >
          <img
            src={getKtdAssetUrl('hudCrystal')}
            alt="Kristal Mana"
            referrerPolicy="no-referrer"
            className="h-5 w-5 object-contain sm:h-6 sm:w-6"
          />
          <span className="text-xs font-extrabold text-white sm:text-sm whitespace-nowrap">
            {state.mana}
          </span>
        </button>

        <span className="h-4 w-px bg-slate-700" aria-hidden="true" />

        {/* Wave Progress */}
        <button
          type="button"
          data-testid="ktd-hud-wave-btn"
          onClick={() => onTouchTip?.(waveTip)}
          aria-label={waveTip}
          title={waveTip}
          style={{touchAction: 'manipulation'}}
          className="flex items-center gap-1 rounded-md px-0.5 text-xs sm:gap-1.5 sm:text-sm tabular-nums whitespace-nowrap transition-opacity active:opacity-80"
        >
          <span className="font-semibold text-slate-300">Wave</span>
          <span className="font-extrabold text-[#FCD34D]">
            {displayedWave}/{state.totalWaves}
          </span>
          {state.phase === 'prep' && (
            <span className="hidden text-[11px] font-medium text-emerald-300 md:inline">
              · Persiapan
            </span>
          )}
        </button>
      </div>

      {/* Right: Functional Action Controls (long-press ~0.4s for mobile tooltip) */}
      <div
        className="pointer-events-auto flex items-center gap-1 rounded-xl border border-slate-700/80 bg-[#0F1B2D]/88 p-1 shadow-lg backdrop-blur-md sm:gap-1.5"
        onPointerDown={(e) => e.stopPropagation()}
      >
        <KtdTouchTipButton
          testId="ktd-hud-speed-btn"
          onAction={onToggleSpeed}
          onTouchTip={onTouchTip}
          ariaLabel={`Kecepatan ${speedLabel}`}
          title="Ubah kecepatan permainan (1x / 2x)"
          longPressDescription={speedTip}
          className={`inline-flex h-9 min-w-[42px] items-center justify-center gap-1 rounded-lg px-2 text-xs font-extrabold transition-colors whitespace-nowrap sm:h-10 sm:min-w-[44px] ${
            state.speed === 2
              ? 'bg-[#F59E0B] text-[#0F1B2D]'
              : 'bg-[#16253D] text-slate-100 hover:bg-[#1E3354]'
          }`}
        >
          <FastForward className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="tabular-nums">{speedLabel}</span>
        </KtdTouchTipButton>

        <KtdTouchTipButton
          testId="ktd-hud-pause-btn"
          onAction={onTogglePause}
          onTouchTip={onTouchTip}
          ariaLabel={isManuallyPaused ? 'Lanjutkan permainan' : 'Jeda permainan'}
          title={isManuallyPaused ? 'Lanjutkan' : 'Jeda'}
          longPressDescription={pauseTip}
          className={`inline-flex h-9 w-9 items-center justify-center rounded-lg transition-colors sm:h-10 sm:w-10 ${
            isManuallyPaused
              ? 'bg-emerald-500 text-[#0F1B2D]'
              : 'bg-[#16253D] text-slate-100 hover:bg-[#1E3354]'
          }`}
        >
          {isManuallyPaused ? (
            <Play className="h-4 w-4 fill-current" aria-hidden="true" />
          ) : (
            <Pause className="h-4 w-4" aria-hidden="true" />
          )}
        </KtdTouchTipButton>

        <KtdTouchTipButton
          testId="ktd-hud-mute-btn"
          onAction={onToggleMute}
          onTouchTip={onTouchTip}
          ariaLabel={isMuted ? 'Aktifkan suara' : 'Bisukan suara'}
          title={isMuted ? 'Aktifkan suara' : 'Bisukan suara'}
          longPressDescription={muteTip}
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#16253D] text-slate-100 transition-colors hover:bg-[#1E3354] sm:h-10 sm:w-10"
        >
          {isMuted ? (
            <VolumeX className="h-4 w-4 text-amber-300" aria-hidden="true" />
          ) : (
            <Volume2 className="h-4 w-4" aria-hidden="true" />
          )}
        </KtdTouchTipButton>

        <KtdTouchTipButton
          testId="ktd-hud-fullscreen-btn"
          onAction={onToggleFullscreen}
          onTouchTip={onTouchTip}
          ariaLabel={isFullscreen ? 'Keluar layar penuh' : 'Layar penuh'}
          title={isFullscreen ? 'Keluar layar penuh' : 'Layar penuh'}
          longPressDescription={fullscreenTip}
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#16253D] text-slate-100 transition-colors hover:bg-[#1E3354] sm:h-10 sm:w-10"
        >
          {isFullscreen ? (
            <Minimize2 className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Maximize2 className="h-4 w-4" aria-hidden="true" />
          )}
        </KtdTouchTipButton>

        {onOpenGuide && (
          <KtdTouchTipButton
            testId="ktd-hud-guide-btn"
            onAction={onOpenGuide}
            onTouchTip={onTouchTip}
            ariaLabel="Buka panduan cepat"
            title="Panduan cepat menara, musuh & Mana"
            longPressDescription={guideTip}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#16253D] text-[#FCD34D] transition-colors hover:bg-[#1E3354] sm:h-10 sm:w-10"
          >
            <HelpCircle className="h-4 w-4" aria-hidden="true" />
          </KtdTouchTipButton>
        )}

        <KtdTouchTipButton
          testId="ktd-hud-exit-btn"
          onAction={onExitMatch}
          onTouchTip={onTouchTip}
          ariaLabel="Kembali ke lobi"
          title="Kembali ke lobi"
          longPressDescription={exitTip}
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#16253D] text-rose-300 transition-colors hover:bg-rose-500/20 hover:text-rose-200 sm:h-10 sm:w-10"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
        </KtdTouchTipButton>
      </div>
    </header>
  );
};

