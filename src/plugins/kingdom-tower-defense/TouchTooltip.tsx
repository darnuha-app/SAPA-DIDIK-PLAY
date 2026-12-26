import React, {useEffect, useRef, useState} from 'react';
import {
  BookOpenCheck,
  Coins,
  Flame,
  HelpCircle,
  Info,
  Shield,
  Sparkles,
  Swords,
  X,
} from 'lucide-react';
import {getKtdAssetUrl} from './assetLoader';
import {
  ENEMY_DEFINITIONS,
  MAX_METEOR_CHARGE,
  PASSIVE_MANA_AMOUNT,
  PASSIVE_MANA_INTERVAL_SEC,
  QUIZ_REWARD_MANA_CORRECT,
  QUIZ_REWARD_MANA_WRONG,
  QUIZ_REWARD_METEOR_CORRECT,
  QUIZ_WAVE_COOLDOWN_SEC,
  TOWER_DEFINITIONS,
  TOWER_ORDER,
  TOWER_SELL_REFUND_RATIO,
} from './constants';
import type {
  EnemyTypeId,
  GameSpeedMultiplier,
  KingdomDefenseGameState,
} from './types';

export const KTD_LONG_PRESS_MS = 380;
export const KTD_TOUCH_TOAST_DURATION_MS = 2700;

export type KtdHudTooltipId =
  | 'hp'
  | 'mana'
  | 'wave'
  | 'speed'
  | 'pause'
  | 'mute'
  | 'fullscreen'
  | 'guide'
  | 'exit';

export interface KtdHudTooltipContext {
  readonly hp?: number;
  readonly maxHp?: number;
  readonly mana?: number;
  readonly wave?: number;
  readonly totalWaves?: number;
  readonly speed?: GameSpeedMultiplier;
  readonly isManuallyPaused?: boolean;
  readonly isMuted?: boolean;
  readonly isFullscreen?: boolean;
}

export const ENEMY_GUIDE_ORDER: readonly EnemyTypeId[] = [
  'slime',
  'robot',
  'bat',
  'golem',
] as const;

export const KTD_GUIDE_TOWER_ENTRIES = TOWER_ORDER.map((id) => {
  const def = TOWER_DEFINITIONS[id];
  const lv1 = def.levels[0];
  return {
    id: def.id,
    name: def.name,
    shortName: def.shortName,
    roleLabel: def.roleLabel,
    description: def.description,
    assetKey: def.assetKey,
    cost: lv1.cost,
    damage: lv1.damage,
    range: lv1.range,
  };
});

export const KTD_GUIDE_ENEMY_ENTRIES = ENEMY_GUIDE_ORDER.map((id) => {
  const def = ENEMY_DEFINITIONS[id];
  return {
    id: def.id,
    name: def.name,
    roleLabel: def.roleLabel,
    assetKey: def.assetKey,
    baseHp: def.baseHp,
    castleDamage: def.castleDamage,
    manaReward: def.manaReward,
    meteorChargeReward: def.meteorChargeReward,
  };
});

/**
 * Returns a concise, friendly Indonesian tooltip for HUD metrics & action controls.
 */
export function getKtdHudTooltipMessage(
  id: KtdHudTooltipId,
  ctx: KtdHudTooltipContext = {},
): string {
  switch (id) {
    case 'hp': {
      const stat =
        ctx.hp !== undefined && ctx.maxHp !== undefined
          ? ` (${ctx.hp}/${ctx.maxHp})`
          : '';
      return `HP Benteng${stat} — Berkurang jika musuh lolos masuk gerbang. Pertahankan hingga wave terakhir!`;
    }
    case 'mana': {
      const stat = ctx.mana !== undefined ? ` (${ctx.mana})` : '';
      return `Kristal Mana${stat} — Untuk bangun & upgrade menara. Bertambah +${PASSIVE_MANA_AMOUNT} tiap ${PASSIVE_MANA_INTERVAL_SEC}d, dari musuh, atau Kuis (+${QUIZ_REWARD_MANA_CORRECT}).`;
    }
    case 'wave': {
      const stat =
        ctx.wave !== undefined && ctx.totalWaves !== undefined
          ? ` ${ctx.wave}/${ctx.totalWaves}`
          : '';
      return `Wave${stat} — Gelombang serangan musuh. Kalahkan seluruh gelombang termasuk Bos Golem untuk menang.`;
    }
    case 'speed':
      return ctx.speed === 2
        ? 'Kecepatan 2x aktif — Ketuk untuk kembali ke tempo normal 1x.'
        : 'Kecepatan 1x — Ketuk untuk mempercepat tempo permainan menjadi 2x.';
    case 'pause':
      return ctx.isManuallyPaused
        ? 'Lanjutkan — Jalankan kembali pergerakan musuh dan menara.'
        : 'Jeda — Hentikan sementara semua musuh, menara, dan waktu.';
    case 'mute':
      return ctx.isMuted
        ? 'Suara sedang bisu — Ketuk untuk mengaktifkan kembali efek suara.'
        : 'Suara aktif — Ketuk untuk membisukan efek suara & audio soal.';
    case 'fullscreen':
      return ctx.isFullscreen
        ? 'Keluar Layar Penuh — Kembalikan tampilan ke jendela normal.'
        : 'Layar Penuh Lanskap — Perluas arena ke seluruh layar HP agar makin lega.';
    case 'guide':
      return 'Panduan Cepat — Lihat info 4 menara, 4 musuh, dan cara mengisi Mana/Meteor (otomatis jeda).';
    case 'exit':
      return 'Keluar ke Pilihan Peta — Akan muncul dialog konfirmasi dulu agar tidak salah tekan.';
  }
}

/**
 * Explains clearly why the "Isi Mana" Quiz button cannot be opened right now.
 */
export function formatKtdDisabledQuizFeedback(
  state: Pick<KingdomDefenseGameState, 'phase' | 'quizCooldownSec'>,
): string {
  if (state.phase === 'prep') {
    return `Isi Mana siap dibuka! Jawab kuis untuk +${QUIZ_REWARD_MANA_CORRECT} Mana & +${QUIZ_REWARD_METEOR_CORRECT}% Meteor.`;
  }
  if (state.phase === 'wave' && state.quizCooldownSec > 0) {
    const sec = Math.max(1, Math.ceil(state.quizCooldownSec));
    return `Isi Mana jeda ${sec} detik lagi (jeda ${QUIZ_WAVE_COOLDOWN_SEC}d saat wave). Kalahkan musuh sambil menunggu!`;
  }
  if (state.phase === 'wave') {
    return `Isi Mana siap dibuka! Jawab kuis untuk +${QUIZ_REWARD_MANA_CORRECT} Mana & +${QUIZ_REWARD_METEOR_CORRECT}% Meteor.`;
  }
  return 'Kuis Isi Mana hanya tersedia saat mempertahankan benteng.';
}

/**
 * Explains clearly why "Hujan Meteor" cannot be fired right now (including the common 100% + 0 enemies case).
 */
export function formatKtdDisabledMeteorFeedback(
  state: Pick<KingdomDefenseGameState, 'phase' | 'meteorCharge' | 'enemies'>,
): string {
  const pct = Math.max(
    0,
    Math.min(100, Math.round((state.meteorCharge / MAX_METEOR_CHARGE) * 100)),
  );
  if (state.meteorCharge < MAX_METEOR_CHARGE) {
    return `Hujan Meteor ${pct}% — jawab Kuis (+${QUIZ_REWARD_METEOR_CORRECT}%) atau kalahkan musuh hingga 100%.`;
  }
  if (state.enemies.length === 0) {
    return 'Hujan Meteor 100% siap! Tunggu musuh muncul di arena untuk meluncurkannya.';
  }
  return 'Hujan Meteor siap diluncurkan untuk melibas seluruh musuh aktif di arena!';
}

/**
 * Friendly shortfall explanation when tapping a locked Upgrade button.
 */
export function formatKtdUnaffordableUpgradeFeedback(
  towerName: string,
  nextLevel: number,
  upgradeCost: number,
  currentMana: number,
): string {
  const missing = Math.max(1, upgradeCost - currentMana);
  return `Upgrade ${towerName} Lv.${nextLevel} butuh ${upgradeCost} Mana (kurang ${missing} Mana). Ketuk Isi Mana untuk +${QUIZ_REWARD_MANA_CORRECT} Mana!`;
}

/**
 * Friendly shortfall explanation when tapping an unaffordable Tower build card.
 */
export function formatKtdUnaffordableBuildFeedback(
  towerName: string,
  cost: number,
  currentMana: number,
): string {
  const missing = Math.max(1, cost - currentMana);
  return `${towerName} butuh ${cost} Mana (kurang ${missing} Mana). Ketuk Isi Mana untuk +${QUIZ_REWARD_MANA_CORRECT} Mana!`;
}

export interface KtdTouchTipButtonProps {
  readonly testId?: string;
  readonly available?: boolean;
  readonly disabledReason?: string | null;
  readonly longPressDescription: string;
  readonly ariaLabel?: string;
  readonly title?: string;
  readonly className: string;
  readonly onAction: () => void;
  readonly onTouchTip?: (message: string) => void;
  readonly children: React.ReactNode;
}

/**
 * Hybrid touch-ergonomic button for Benteng Penjaga!:
 * - Tap when enabled (`available=true`) -> runs `onAction()`.
 * - Tap when disabled (`available=false`, `aria-disabled="true"`) -> instantly shows `disabledReason` toast.
 * - Long-press (~380ms) -> shows `longPressDescription` toast without firing `onAction()`.
 * - Desktop mouse hover -> preserves native `title` tooltip.
 */
export const KtdTouchTipButton: React.FC<KtdTouchTipButtonProps> = ({
  testId,
  available = true,
  disabledReason,
  longPressDescription,
  ariaLabel,
  title,
  className,
  onAction,
  onTouchTip,
  children,
}) => {
  const pressTimerRef = useRef<number | null>(null);
  const longPressFiredRef = useRef<boolean>(false);
  const pointerOriginRef = useRef<{x: number; y: number} | null>(null);

  const clearPressTimer = () => {
    if (pressTimerRef.current !== null && typeof window !== 'undefined') {
      window.clearTimeout(pressTimerRef.current);
      pressTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      clearPressTimer();
    };
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    longPressFiredRef.current = false;
    pointerOriginRef.current = {x: e.clientX, y: e.clientY};
    clearPressTimer();
    if (!onTouchTip || typeof window === 'undefined') return;
    pressTimerRef.current = window.setTimeout(() => {
      pressTimerRef.current = null;
      longPressFiredRef.current = true;
      onTouchTip(longPressDescription);
    }, KTD_LONG_PRESS_MS);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!pointerOriginRef.current || pressTimerRef.current === null) return;
    const dx = e.clientX - pointerOriginRef.current.x;
    const dy = e.clientY - pointerOriginRef.current.y;
    if (Math.hypot(dx, dy) > 10) {
      clearPressTimer();
    }
  };

  const handlePointerEnd = () => {
    pointerOriginRef.current = null;
    clearPressTimer();
  };

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (longPressFiredRef.current) {
      e.preventDefault();
      longPressFiredRef.current = false;
      return;
    }
    if (!available) {
      e.preventDefault();
      if (onTouchTip) {
        onTouchTip(disabledReason || longPressDescription);
      }
      return;
    }
    onAction();
  };

  return (
    <button
      type="button"
      data-testid={testId}
      aria-label={ariaLabel}
      aria-disabled={!available}
      title={title ?? longPressDescription}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onPointerLeave={handlePointerEnd}
      onContextMenu={(e) => {
        if (longPressFiredRef.current) e.preventDefault();
      }}
      onClick={handleClick}
      style={{touchAction: 'manipulation'}}
      className={className}
    >
      {children}
    </button>
  );
};

export interface FloatingKtdTouchToastProps {
  readonly message: string | null;
  readonly onDismiss: () => void;
}

/**
 * Lightweight floating touch tooltip anchored below the top HUD bar,
 * auto-dismissed or dismissed on tap, never blocking bottom-right controls.
 */
export const FloatingKtdTouchToast: React.FC<FloatingKtdTouchToastProps> = ({
  message,
  onDismiss,
}) => {
  if (!message) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="ktd-touch-tooltip-toast"
      onClick={onDismiss}
      onPointerDown={(e) => e.stopPropagation()}
      className="pointer-events-auto fixed top-[max(3.35rem,calc(env(safe-area-inset-top)+2.95rem))] left-1/2 z-[45] flex max-w-[min(92vw,440px)] -translate-x-1/2 cursor-pointer items-center gap-2 rounded-xl border border-[#F59E0B]/70 bg-[#0F1B2D]/96 px-3 py-2 text-xs font-bold text-amber-100 shadow-2xl backdrop-blur-md select-none sm:top-[max(4rem,calc(env(safe-area-inset-top)+3.35rem))]"
    >
      <Info className="h-4 w-4 shrink-0 text-[#FCD34D]" aria-hidden="true" />
      <span className="leading-snug">{message}</span>
    </div>
  );
};

type QuickGuideTab = 'towers' | 'enemies' | 'tactics';

export interface KtdQuickGuideModalProps {
  readonly open: boolean;
  readonly compactLandscape: boolean;
  readonly onClose: () => void;
}

/**
 * Compact 3-tab Quick Guide modal (`Menara` | `Musuh` | `Mana & Meteor`)
 * designed to fit cleanly in 1 mobile landscape viewport (`640x360`+) while
 * the game engine stays safely auto-paused via the `'dialog'` pause reason.
 */
export const KtdQuickGuideModal: React.FC<KtdQuickGuideModalProps> = ({
  open,
  compactLandscape,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<QuickGuideTab>('towers');

  if (!open) return null;

  const refundPct = Math.round(TOWER_SELL_REFUND_RATIO * 100);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Panduan Cepat Benteng Penjaga"
      data-testid="ktd-quick-guide-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      onPointerDown={(e) => e.stopPropagation()}
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#0F1B2D]/82 p-2 backdrop-blur-sm sm:p-4 select-none"
    >
      <div
        className={`flex max-h-[94dvh] w-full flex-col overflow-hidden rounded-2xl border border-[#F59E0B]/55 bg-[#132238] text-white shadow-2xl ${
          compactLandscape ? 'max-w-2xl' : 'max-w-xl'
        }`}
      >
        {/* Header */}
        <header
          className={`flex shrink-0 items-center justify-between gap-2 border-b border-slate-700/80 bg-[#0F1B2D]/90 ${
            compactLandscape ? 'px-3 py-2' : 'px-4 py-3'
          }`}
        >
          <div className="flex min-w-0 items-center gap-2">
            <HelpCircle
              className="h-4 w-4 shrink-0 text-[#FCD34D]"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <h2
                className={`truncate font-extrabold text-white ${
                  compactLandscape ? 'text-xs sm:text-sm' : 'text-sm sm:text-base'
                }`}
              >
                Panduan Cepat Benteng Penjaga
              </h2>
              <p className="truncate text-[10px] font-medium text-amber-200/90">
                Permainan dijeda otomatis selama panduan ini dibuka
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid="ktd-quick-guide-close-btn"
            aria-label="Tutup panduan cepat"
            onClick={onClose}
            style={{touchAction: 'manipulation'}}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#16253D] text-slate-300 hover:bg-slate-700 hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </header>

        {/* Segmented Tab Controls */}
        <div
          className={`flex shrink-0 items-center gap-1.5 border-b border-slate-800 bg-[#101E33] ${
            compactLandscape ? 'px-3 py-1.5' : 'px-4 py-2'
          }`}
        >
          <div
            role="tablist"
            aria-label="Kategori panduan"
            className="grid w-full grid-cols-3 gap-1 rounded-xl bg-[#0B1524] p-1"
          >
            <button
              type="button"
              role="tab"
              data-testid="ktd-guide-tab-towers"
              aria-selected={activeTab === 'towers'}
              onClick={() => setActiveTab('towers')}
              style={{touchAction: 'manipulation'}}
              className={`inline-flex min-h-[32px] items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-extrabold transition-colors whitespace-nowrap ${
                activeTab === 'towers'
                  ? 'bg-[#F59E0B] text-[#0F1B2D]'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Shield className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>4 Menara</span>
            </button>
            <button
              type="button"
              role="tab"
              data-testid="ktd-guide-tab-enemies"
              aria-selected={activeTab === 'enemies'}
              onClick={() => setActiveTab('enemies')}
              style={{touchAction: 'manipulation'}}
              className={`inline-flex min-h-[32px] items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-extrabold transition-colors whitespace-nowrap ${
                activeTab === 'enemies'
                  ? 'bg-[#F59E0B] text-[#0F1B2D]'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Swords className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>4 Musuh</span>
            </button>
            <button
              type="button"
              role="tab"
              data-testid="ktd-guide-tab-tactics"
              aria-selected={activeTab === 'tactics'}
              onClick={() => setActiveTab('tactics')}
              style={{touchAction: 'manipulation'}}
              className={`inline-flex min-h-[32px] items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-extrabold transition-colors whitespace-nowrap ${
                activeTab === 'tactics'
                  ? 'bg-[#F59E0B] text-[#0F1B2D]'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Mana & Meteor</span>
            </button>
          </div>
        </div>

        {/* Tab Panel Body */}
        <div
          className={`min-h-0 flex-1 overflow-y-auto ${
            compactLandscape ? 'p-2.5' : 'p-3.5'
          }`}
        >
          {activeTab === 'towers' && (
            <div className="grid grid-cols-2 gap-2">
              {KTD_GUIDE_TOWER_ENTRIES.map((tower) => (
                <div
                  key={tower.id}
                  className="flex items-start gap-2.5 rounded-xl border border-slate-700/80 bg-[#0F1B2D]/85 p-2.5"
                >
                  <img
                    src={getKtdAssetUrl(tower.assetKey)}
                    alt={tower.name}
                    referrerPolicy="no-referrer"
                    className={
                      compactLandscape
                        ? 'h-10 w-10 shrink-0 rounded-lg bg-[#16253D] object-contain p-1'
                        : 'h-12 w-12 shrink-0 rounded-lg bg-[#16253D] object-contain p-1'
                    }
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-1">
                      <h3 className="truncate text-xs font-extrabold text-white">
                        {tower.shortName}
                      </h3>
                      <span className="shrink-0 text-[11px] font-extrabold text-[#FCD34D] tabular-nums">
                        {tower.cost} Mana
                      </span>
                    </div>
                    <div className="mt-0.5 text-[10px] font-semibold text-sky-300 tabular-nums">
                      {tower.roleLabel} · DMG {tower.damage} · Jarak {tower.range}
                    </div>
                    <p className="mt-1 text-[11px] leading-snug text-slate-300">
                      {tower.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'enemies' && (
            <div className="grid grid-cols-2 gap-2">
              {KTD_GUIDE_ENEMY_ENTRIES.map((enemy) => (
                <div
                  key={enemy.id}
                  className="flex items-start gap-2.5 rounded-xl border border-slate-700/80 bg-[#0F1B2D]/85 p-2.5"
                >
                  <img
                    src={getKtdAssetUrl(enemy.assetKey)}
                    alt={enemy.name}
                    referrerPolicy="no-referrer"
                    className={
                      compactLandscape
                        ? 'h-10 w-10 shrink-0 rounded-lg bg-[#16253D] object-contain p-1'
                        : 'h-12 w-12 shrink-0 rounded-lg bg-[#16253D] object-contain p-1'
                    }
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-1">
                      <h3 className="truncate text-xs font-extrabold text-white">
                        {enemy.name}
                      </h3>
                      <span className="shrink-0 text-[10px] font-extrabold text-rose-300 tabular-nums">
                        -{enemy.castleDamage} HP
                      </span>
                    </div>
                    <div className="mt-0.5 text-[10px] font-semibold text-amber-200/90">
                      {enemy.roleLabel}
                    </div>
                    <div className="mt-1 text-[11px] text-slate-300 tabular-nums">
                      HP Dasar {enemy.baseHp} · Hadiah +{enemy.manaReward} Mana · +
                      {enemy.meteorChargeReward}% Meteor
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'tactics' && (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-700/80 bg-[#0F1B2D]/85 p-2.5">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-sky-300">
                  <BookOpenCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Isi Mana lewat Kuis</span>
                </div>
                <p className="mt-1 text-[11px] leading-snug text-slate-300">
                  Jawaban benar memberi <strong className="text-white">+{QUIZ_REWARD_MANA_CORRECT} Mana</strong> dan{' '}
                  <strong className="text-[#FCD34D]">+{QUIZ_REWARD_METEOR_CORRECT}% Meteor</strong>. Jika salah tetap dapat +{QUIZ_REWARD_MANA_WRONG} Mana tanpa mengurangi HP benteng. Permainan otomatis jeda saat kuis dibuka.
                </p>
              </div>

              <div className="rounded-xl border border-slate-700/80 bg-[#0F1B2D]/85 p-2.5">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-amber-300">
                  <Flame className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Hujan Meteor Cahaya</span>
                </div>
                <p className="mt-1 text-[11px] leading-snug text-slate-300">
                  Kumpulkan charge hingga <strong className="text-white">100%</strong> lewat Kuis atau mengalahkan musuh. Saat musuh muncul di arena, ketuk tombol Meteor untuk melibas seluruh musuh aktif sekaligus.
                </p>
              </div>

              <div className="rounded-xl border border-slate-700/80 bg-[#0F1B2D]/85 p-2.5">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-300">
                  <Coins className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Bangun, Upgrade & Jual</span>
                </div>
                <p className="mt-1 text-[11px] leading-snug text-slate-300">
                  Ketuk pad batu di jalur untuk melihat pratinjau jangkauan menara sebelum membangun. Upgrade hingga Lv.3 untuk daya serang lebih kuat, atau jual menara dengan pengembalian <strong className="text-white">{refundPct}% Mana</strong> (pengaman 2-ketuk).
                </p>
              </div>

              <div className="rounded-xl border border-slate-700/80 bg-[#0F1B2D]/85 p-2.5">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-100">
                  <Info className="h-3.5 w-3.5 shrink-0 text-[#FCD34D]" aria-hidden="true" />
                  <span>Tips Sentuh di HP</span>
                </div>
                <p className="mt-1 text-[11px] leading-snug text-slate-300">
                  Ketuk tombol yang redup (misalnya Meteor atau Upgrade) untuk langsung tahu alasannya. Tekan tahan sejenak pada ikon HUD atas atau kontrol bawah untuk melihat fungsi tombolnya.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <footer
          className={`flex shrink-0 items-center justify-end border-t border-slate-700/80 bg-[#0F1B2D]/90 ${
            compactLandscape ? 'px-3 py-1.5' : 'px-4 py-2.5'
          }`}
        >
          <button
            type="button"
            data-testid="ktd-quick-guide-confirm-btn"
            onClick={onClose}
            style={{touchAction: 'manipulation'}}
            className={`inline-flex items-center justify-center rounded-xl bg-[#F59E0B] font-extrabold text-[#0F1B2D] hover:bg-[#FBBF24] whitespace-nowrap ${
              compactLandscape ? 'min-h-[34px] px-4 text-xs' : 'min-h-[40px] px-5 text-xs sm:text-sm'
            }`}
          >
            Mengerti, Lanjut Bertahan
          </button>
        </footer>
      </div>
    </div>
  );
};
