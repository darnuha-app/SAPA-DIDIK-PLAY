import React, {useEffect, useState} from 'react';
import {AlertTriangle, ArrowUpCircle, Check, Coins, Hammer, X} from 'lucide-react';
import {getKtdAssetUrl} from './assetLoader';
import {
  computeTowerSellRefund,
  getTowerLevelStats,
  getTowerUpgradeCost,
  TOWER_DEFINITIONS,
  TOWER_ORDER,
} from './constants';
import {virtualToCssPoint, type CanvasViewportTransform} from './canvasRenderer';
import {
  formatKtdUnaffordableBuildFeedback,
  formatKtdUnaffordableUpgradeFeedback,
} from './TouchTooltip';
import type {BuildPadDefinition, TowerInstance, TowerTypeId} from './types';

export interface BuildMenuPlacementResult {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
  readonly overlapsFloatingControls: boolean;
}

export interface ComputeSafeBuildMenuParams {
  readonly pad: BuildPadDefinition;
  readonly isBuildMode: boolean;
  readonly viewport: CanvasViewportTransform;
  readonly compactLandscape: boolean;
  readonly isPrepPhase: boolean;
}

function computeRectOverlapArea(
  a: {left: number; top: number; right: number; bottom: number},
  b: {left: number; top: number; right: number; bottom: number},
): number {
  const overlapW = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
  const overlapH = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
  return overlapW * overlapH;
}

/**
 * Computes a collision-safe CSS position for `BuildActionMenu` that stays strictly
 * inside the viewport, below the top HUD, and avoids the bottom-right `FloatingControls`
 * exclusion zone on compact mobile landscape screens (640x360 .. 932x430) and Desktop/IFP.
 */
export function computeSafeBuildMenuPosition(
  params: ComputeSafeBuildMenuParams,
): BuildMenuPlacementResult {
  const {pad, isBuildMode, viewport, compactLandscape, isPrepPhase} = params;
  const anchor = virtualToCssPoint(pad.x, pad.y, viewport);

  const width = isBuildMode
    ? Math.min(compactLandscape ? 286 : 316, Math.max(220, viewport.cssWidth - 16))
    : Math.min(compactLandscape ? 242 : 262, Math.max(200, viewport.cssWidth - 16));
  const height = isBuildMode
    ? compactLandscape
      ? 206
      : 224
    : compactLandscape
      ? 162
      : 172;

  const minTop = compactLandscape ? 50 : 58;
  const maxTop = Math.max(minTop, viewport.cssHeight - height - 8);
  const minLeft = 8;
  const maxLeft = Math.max(minLeft, viewport.cssWidth - width - 8);

  const floatingW = compactLandscape ? 226 : 254;
  const floatingH = isPrepPhase
    ? compactLandscape
      ? 130
      : 146
    : compactLandscape
      ? 78
      : 88;
  const floatingRect = {
    left: Math.max(0, viewport.cssWidth - floatingW - 8),
    top: Math.max(0, viewport.cssHeight - floatingH - 8),
    right: viewport.cssWidth,
    bottom: viewport.cssHeight,
  };

  const padMargin = Math.max(24, 34 * viewport.scale);
  const preferAbove = pad.y > 390;

  const rawCandidates: Array<{left: number; top: number; bias: number}> = [
    // Primary preferred vertical placement (above for low pads, below for top pads)
    {
      left: anchor.x - width * 0.5,
      top: preferAbove ? anchor.y - height - padMargin : anchor.y + padMargin,
      bias: 0,
    },
    // Opposite vertical placement
    {
      left: anchor.x - width * 0.5,
      top: preferAbove ? anchor.y + padMargin : anchor.y - height - padMargin,
      bias: 12,
    },
    // Left side of pad (ideal for right-side pads near FloatingControls / Castle)
    {
      left: anchor.x - width - padMargin,
      top: anchor.y - height * 0.5,
      bias: 8,
    },
    // Right side of pad (ideal for left-side pads)
    {
      left: anchor.x + padMargin,
      top: anchor.y - height * 0.5,
      bias: 10,
    },
    // Safe top-aligned left of FloatingControls fallback
    {
      left: floatingRect.left - width - 8,
      top: minTop,
      bias: 26,
    },
  ];

  let best: BuildMenuPlacementResult | null = null;
  let bestScore = Number.POSITIVE_INFINITY;

  for (const cand of rawCandidates) {
    const clampedLeft = Math.max(minLeft, Math.min(maxLeft, cand.left));
    const clampedTop = Math.max(minTop, Math.min(maxTop, cand.top));
    const menuRect = {
      left: clampedLeft,
      top: clampedTop,
      right: clampedLeft + width,
      bottom: clampedTop + height,
    };

    const overlapArea = computeRectOverlapArea(menuRect, floatingRect);
    const centerX = clampedLeft + width * 0.5;
    const centerY = clampedTop + height * 0.5;
    const distToAnchor = Math.hypot(centerX - anchor.x, centerY - anchor.y);

    // Strongly penalize any overlap with FloatingControls while keeping menu near the tapped pad
    const score = overlapArea * 1000 + distToAnchor + cand.bias;
    if (score < bestScore) {
      bestScore = score;
      best = {
        left: Math.round(clampedLeft),
        top: Math.round(clampedTop),
        width: Math.round(width),
        height: Math.round(height),
        overlapsFloatingControls: overlapArea > 0,
      };
    }
  }

  return (
    best ?? {
      left: Math.round(minLeft),
      top: Math.round(minTop),
      width: Math.round(width),
      height: Math.round(height),
      overlapsFloatingControls: false,
    }
  );
}

export interface BuildActionMenuProps {
  readonly pad: BuildPadDefinition | null;
  readonly existingTower: TowerInstance | undefined;
  readonly mana: number;
  readonly viewport: CanvasViewportTransform;
  readonly actionLocked: boolean;
  readonly compactLandscape?: boolean;
  readonly isTouchDevice?: boolean;
  readonly isPrepPhase?: boolean;
  readonly onPreviewTowerChange?: (towerType: TowerTypeId | null) => void;
  readonly onTouchTip?: (message: string) => void;
  readonly onBuild: (padId: string, towerType: TowerTypeId) => void;
  readonly onUpgrade: (padId: string) => void;
  readonly onSell: (padId: string) => void;
  readonly onClose: () => void;
}

/**
 * Contextual popover anchored beside the tapped build pad.
 * - Collision-safe against top HUD & bottom-right `FloatingControls`.
 * - Shows live canvas range preview & tactical tower description before building.
 * - Protects existing towers with 2-step Sell confirmation to prevent accidental mobile taps.
 */
export const BuildActionMenu: React.FC<BuildActionMenuProps> = ({
  pad,
  existingTower,
  mana,
  viewport,
  actionLocked,
  compactLandscape = false,
  isTouchDevice = false,
  isPrepPhase = false,
  onPreviewTowerChange,
  onTouchTip,
  onBuild,
  onUpgrade,
  onSell,
  onClose,
}) => {
  const [confirmingSell, setConfirmingSell] = useState<boolean>(false);
  const [previewTower, setPreviewTower] = useState<TowerTypeId | null>(null);

  const isMobileTouch = compactLandscape || isTouchDevice;

  // Reset sell confirmation & pick sensible initial build range preview when pad changes
  useEffect(() => {
    setConfirmingSell(false);
    if (!pad || existingTower) {
      setPreviewTower(null);
      onPreviewTowerChange?.(null);
      return;
    }

    const firstAffordable =
      TOWER_ORDER.find((t) => mana >= TOWER_DEFINITIONS[t].levels[0].cost) ?? 'arrow';
    setPreviewTower(firstAffordable);
    onPreviewTowerChange?.(firstAffordable);
    // Only reset when tapped pad or tower occupancy changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pad?.id, existingTower?.id]);

  // Clear preview on unmount
  useEffect(() => {
    return () => {
      onPreviewTowerChange?.(null);
    };
  }, [onPreviewTowerChange]);

  if (!pad) return null;

  const isBuildMode = !existingTower;
  const placement = computeSafeBuildMenuPosition({
    pad,
    isBuildMode,
    viewport,
    compactLandscape,
    isPrepPhase,
  });

  const handleSelectPreview = (towerType: TowerTypeId) => {
    setPreviewTower(towerType);
    onPreviewTowerChange?.(towerType);
  };

  if (existingTower) {
    const def = TOWER_DEFINITIONS[existingTower.type];
    const stats = getTowerLevelStats(existingTower.type, existingTower.level);
    const upgradeCost = getTowerUpgradeCost(existingTower.type, existingTower.level);
    const nextStats =
      existingTower.level < 3
        ? getTowerLevelStats(existingTower.type, (existingTower.level + 1) as 2 | 3)
        : null;
    const refund = computeTowerSellRefund(existingTower.totalInvestedMana);
    const canAffordUpgrade = upgradeCost !== null && mana >= upgradeCost;

    return (
      <div
        role="dialog"
        aria-label={`Kelola ${def.name}`}
        data-testid="ktd-manage-tower-menu"
        style={{
          left: `${placement.left}px`,
          top: `${placement.top}px`,
          width: `${placement.width}px`,
        }}
        className={`absolute z-20 rounded-2xl border border-[#F59E0B]/55 bg-[#0F1B2D]/95 text-white shadow-2xl backdrop-blur-md select-none ${
          compactLandscape ? 'p-2.5' : 'p-3'
        }`}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <img
              src={getKtdAssetUrl(def.assetKey)}
              alt={def.name}
              referrerPolicy="no-referrer"
              className={`shrink-0 rounded-lg bg-[#16253D] object-contain p-1 ${
                compactLandscape ? 'h-9 w-9' : 'h-10 w-10'
              }`}
            />
            <div className="min-w-0">
              <div className="truncate text-xs font-extrabold text-white">
                {def.shortName} · Lv.{existingTower.level}
              </div>
              <div className="text-[11px] text-slate-300 tabular-nums">
                DMG {stats.damage} · Jarak {stats.range}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup menu menara"
            style={{touchAction: 'manipulation'}}
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#16253D] text-slate-300 hover:bg-slate-700 hover:text-white"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-2 flex flex-col gap-1.5">
          {upgradeCost !== null && nextStats ? (
            <button
              type="button"
              data-testid="ktd-upgrade-tower-btn"
              aria-disabled={!canAffordUpgrade || actionLocked}
              onClick={() => {
                if (!canAffordUpgrade) {
                  onTouchTip?.(
                    formatKtdUnaffordableUpgradeFeedback(
                      def.shortName,
                      existingTower.level + 1,
                      upgradeCost,
                      mana,
                    ),
                  );
                  return;
                }
                if (actionLocked) return;
                setConfirmingSell(false);
                onUpgrade(pad.id);
              }}
              style={{touchAction: 'manipulation'}}
              className={`flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-left transition-colors ${
                compactLandscape ? 'min-h-[40px]' : 'min-h-[44px] px-3 py-2'
              } ${
                canAffordUpgrade && !actionLocked
                  ? 'bg-[#F59E0B] text-[#0F1B2D] hover:bg-[#FBBF24]'
                  : 'cursor-not-allowed bg-slate-800 text-slate-400'
              }`}
            >
              <span className="min-w-0">
                <span className="flex items-center gap-1 text-xs font-extrabold whitespace-nowrap">
                  <ArrowUpCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Upgrade Lv.{existingTower.level + 1}</span>
                </span>
                <span
                  className={`block text-[10px] font-bold tabular-nums ${
                    canAffordUpgrade ? 'text-[#0F1B2D]/80' : 'text-slate-400'
                  }`}
                >
                  DMG {stats.damage}→{nextStats.damage} · Jarak {stats.range}→{nextStats.range}
                </span>
              </span>
              <span className="shrink-0 text-xs font-black tabular-nums whitespace-nowrap">
                {upgradeCost} Mana
              </span>
            </button>
          ) : (
            <div className="rounded-xl border border-amber-400/30 bg-amber-500/10 px-3 py-1.5 text-center text-xs font-bold text-amber-200">
              Level Maksimal (Lv.3)
            </div>
          )}

          {/* 2-Step Sell Confirmation (Prevents accidental Lv.3 tower deletion on mobile) */}
          {confirmingSell ? (
            <div
              data-testid="ktd-sell-confirm-row"
              className="grid grid-cols-12 gap-1.5"
            >
              <button
                type="button"
                data-testid="ktd-sell-cancel-btn"
                onClick={() => setConfirmingSell(false)}
                style={{touchAction: 'manipulation'}}
                className="col-span-4 inline-flex min-h-[38px] items-center justify-center rounded-xl border border-slate-600 bg-[#16253D] px-2 text-[11px] font-bold text-slate-200 hover:bg-slate-700"
              >
                Batal
              </button>
              <button
                type="button"
                data-testid="ktd-sell-confirm-btn"
                disabled={actionLocked}
                onClick={() => {
                  setConfirmingSell(false);
                  onSell(pad.id);
                }}
                style={{touchAction: 'manipulation'}}
                className="col-span-8 inline-flex min-h-[38px] items-center justify-center gap-1 rounded-xl bg-rose-600 px-2.5 text-[11px] font-extrabold text-white hover:bg-rose-500 whitespace-nowrap"
              >
                <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Yakin Jual (+{refund})</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              data-testid="ktd-sell-tower-btn"
              disabled={actionLocked}
              onClick={() => setConfirmingSell(true)}
              style={{touchAction: 'manipulation'}}
              className={`flex w-full items-center justify-between gap-2 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 text-xs font-bold text-rose-200 transition-colors hover:bg-rose-500/25 whitespace-nowrap ${
                compactLandscape ? 'min-h-[36px] py-1' : 'min-h-[40px] py-1.5'
              }`}
            >
              <span className="inline-flex items-center gap-1.5">
                <Coins className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Jual Menara (70%)</span>
              </span>
              <span className="tabular-nums text-sky-200">+{refund} Mana</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  const activePreviewId: TowerTypeId = previewTower ?? 'arrow';
  const activePreviewDef = TOWER_DEFINITIONS[activePreviewId];
  const activePreviewStats = activePreviewDef.levels[0];
  const activePreviewCost = activePreviewStats.cost;
  const canAffordPreview = mana >= activePreviewCost;
  const missingMana = Math.max(0, activePreviewCost - mana);

  return (
    <div
      role="dialog"
      aria-label={`Bangun menara di Pad ${pad.index}`}
      data-testid="ktd-build-tower-menu"
      style={{
        left: `${placement.left}px`,
        top: `${placement.top}px`,
        width: `${placement.width}px`,
      }}
      className={`absolute z-20 rounded-2xl border border-[#F59E0B]/55 bg-[#0F1B2D]/95 text-white shadow-2xl backdrop-blur-md select-none ${
        compactLandscape ? 'p-2' : 'p-2.5'
      }`}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="mb-1.5 flex items-center justify-between px-0.5">
        <span className="text-xs font-extrabold text-[#FCD34D]">
          Bangun Menara · Pad #{pad.index}
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup menu bangun"
          style={{touchAction: 'manipulation'}}
          className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#16253D] text-slate-300 hover:bg-slate-700 hover:text-white"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-1.5">
        {TOWER_ORDER.map((towerType) => {
          const def = TOWER_DEFINITIONS[towerType];
          const cost = def.levels[0].cost;
          const canAfford = mana >= cost;
          const isPreviewed = activePreviewId === towerType;

          return (
            <button
              key={towerType}
              type="button"
              data-testid={`ktd-build-opt-${towerType}`}
              aria-pressed={isPreviewed}
              onMouseEnter={() => handleSelectPreview(towerType)}
              onFocus={() => handleSelectPreview(towerType)}
              onClick={() => {
                if (isMobileTouch) {
                  // Touch ergonomics: tap 1 previews live range on map + description; tap 2 builds or explains shortfall!
                  if (isPreviewed && canAfford && !actionLocked) {
                    onBuild(pad.id, towerType);
                  } else {
                    if (isPreviewed && !canAfford) {
                      onTouchTip?.(
                        formatKtdUnaffordableBuildFeedback(def.shortName, cost, mana),
                      );
                    }
                    handleSelectPreview(towerType);
                  }
                  return;
                }
                if (canAfford && !actionLocked) {
                  onBuild(pad.id, towerType);
                } else {
                  handleSelectPreview(towerType);
                  if (!canAfford) {
                    onTouchTip?.(
                      formatKtdUnaffordableBuildFeedback(def.shortName, cost, mana),
                    );
                  }
                }
              }}
              style={{touchAction: 'manipulation'}}
              className={`flex items-center gap-1.5 rounded-xl border px-2 text-left transition-all ${
                compactLandscape ? 'min-h-[50px] py-1' : 'min-h-[56px] gap-2 py-1.5'
              } ${
                isPreviewed
                  ? canAfford
                    ? 'border-[#F59E0B] bg-[#1E3354] ring-1 ring-[#FDE047]/70'
                    : 'border-rose-400/70 bg-[#1B253A]'
                  : canAfford && !actionLocked
                    ? 'border-slate-700 bg-[#16253D] hover:border-[#F59E0B] hover:bg-[#1E3354]'
                    : 'border-slate-800 bg-[#111D30] opacity-65'
              }`}
            >
              <img
                src={getKtdAssetUrl(def.assetKey)}
                alt={def.shortName}
                referrerPolicy="no-referrer"
                className={
                  compactLandscape
                    ? 'h-8 w-8 shrink-0 object-contain'
                    : 'h-10 w-10 shrink-0 object-contain'
                }
              />
              <div className="min-w-0 flex-1">
                <div className="truncate text-[11px] font-extrabold text-white">
                  {def.shortName}
                </div>
                <div className="truncate text-[10px] text-slate-300">
                  {def.roleLabel.split('·')[1]?.trim() ?? def.roleLabel}
                </div>
                <div
                  className={`mt-0.5 text-[11px] font-extrabold tabular-nums ${
                    canAfford ? 'text-[#FCD34D]' : 'text-rose-300'
                  }`}
                >
                  {cost} Mana
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Live Preview Info Strip + Explicit 1-Tap Build CTA on Touch */}
      <div
        data-testid="ktd-tower-preview-strip"
        className="mt-1.5 rounded-xl border border-slate-700/80 bg-[#132238] px-2.5 py-1.5"
      >
        <div className="flex items-center justify-between gap-2 text-[10px] font-bold">
          <span className="truncate text-sky-200">{activePreviewDef.name}</span>
          <span className="shrink-0 text-slate-300 tabular-nums">
            DMG {activePreviewStats.damage} · Jarak {activePreviewStats.range}
          </span>
        </div>
        <p className="mt-0.5 text-[10px] leading-snug text-slate-300">
          {activePreviewDef.description}
        </p>

        {isMobileTouch && (
          <div className="mt-1.5">
            {canAffordPreview ? (
              <button
                type="button"
                data-testid="ktd-build-confirm-btn"
                disabled={actionLocked}
                onClick={() => onBuild(pad.id, activePreviewId)}
                style={{touchAction: 'manipulation'}}
                className="inline-flex min-h-[34px] w-full items-center justify-center gap-1.5 rounded-lg bg-[#F59E0B] px-2.5 text-[11px] font-extrabold text-[#0F1B2D] hover:bg-[#FBBF24] disabled:opacity-50"
              >
                <Hammer className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  Bangun {activePreviewDef.shortName} ({activePreviewCost} Mana)
                </span>
              </button>
            ) : (
              <div className="inline-flex min-h-[30px] w-full items-center justify-center gap-1 rounded-lg border border-rose-400/35 bg-rose-500/15 px-2 text-[10px] font-bold text-rose-200">
                <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>Kurang {missingMana} Mana · Jawab Kuis untuk +60 Mana</span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
