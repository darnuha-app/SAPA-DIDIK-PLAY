import React, {useEffect, useRef, useState} from 'react';
import {
  Compass,
  Flag,
  HelpCircle,
  Info,
  Lightbulb,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import type {AtmospherePreference} from './assets';

export type TouchLifelineTooltipId =
  | 'fifty_fifty'
  | 'ask_class'
  | 'hint_or_swap'
  | 'walk_away';

export interface GuideFeatureItem {
  readonly id: string;
  readonly title: string;
  readonly summary: string;
  readonly toneClass: string;
}

export const ARENA_QUICK_GUIDE_ITEMS: readonly GuideFeatureItem[] = [
  {
    id: 'fifty_fifty',
    title: '50:50 (Kompas 2 Jalur)',
    summary:
      'Menghilangkan 2 pilihan jawaban yang salah secara otomatis. Aktif pada soal dengan 4 pilihan (1× per tim).',
    toneClass: 'border-amber-200 bg-amber-50/80 text-amber-950',
  },
  {
    id: 'ask_class',
    title: 'Tanya Kelas',
    summary:
      'Buka papan polling pendapat teman sekelas atau simulasi suara. Timer otomatis berhenti selama berdiskusi.',
    toneClass: 'border-sky-200 bg-sky-50/80 text-sky-950',
  },
  {
    id: 'hint_or_swap',
    title: 'Petunjuk / Ganti Soal',
    summary:
      'Menampilkan petunjuk soal (jika tersedia) atau menukar ke soal cadangan dari paket soal (1× per tim).',
    toneClass: 'border-violet-200 bg-violet-50/80 text-violet-950',
  },
  {
    id: 'walk_away',
    title: 'Amankan Skor',
    summary:
      'Mengunci poin dan ketinggian saat ini agar aman dan tidak bisa turun lagi jika soal berikutnya dirasa terlalu sulit.',
    toneClass: 'border-emerald-200 bg-emerald-50/80 text-emerald-950',
  },
  {
    id: 'safe_haven',
    title: 'Titik Aman (Bendera Hijau)',
    summary:
      'Pos penyelamat di jalur Mahameru. Jika salah menjawab, posisi tim hanya turun sampai Titik Aman terakhir yang sudah dilewati.',
    toneClass: 'border-teal-200 bg-teal-50/80 text-teal-950',
  },
  {
    id: 'touch_tip',
    title: 'Tips Sentuh Cepat di HP',
    summary:
      'Ketuk tombol yang redup untuk tahu alasannya, atau tekan tahan sejenak (~0,4 detik) pada tombol bantuan untuk melihat penjelasannya.',
    toneClass: 'border-slate-200 bg-slate-50 text-slate-900',
  },
];

export const LOBBY_FEATURE_TIPS = {
  confirmation: {
    title: 'Konfirmasi Jawaban',
    body: 'Kunci (Yakin?): siswa pilih opsi dulu lalu tekan "Kunci Jawaban" agar tidak salah sentuh. Langsung 1×: sekali ketuk langsung diperiksa.',
  },
  teamFlow: {
    title: 'Format Adu 2 Tim',
    body: 'Bergantian: satu tim menjawab tiap giliran. Adu Rebutan: kedua tim berebut 1 soal sama (jika salah, lawan boleh merebut). Balap Puncak: masing-masing tim punya soal sendiri dan berlomba paling cepat ke puncak!',
  },
  timerOrPenalty: {
    title: 'Timer & Penalti Salah',
    body: 'Timer Per Soal membatasi waktu berpikir (pilih Off jika tanpa batas). Pada Balap Puncak, salah menjawab mengunci panel tim beberapa detik sesuai pengaturan penalti.',
  },
  atmosphere: {
    title: 'Suasana Arena Mahameru',
    body: 'Auto mengubah langit secara bertahap dari Pagi Cerah → Siang Terang → Senja Mahameru seiring ketinggian pendakian. Bisa juga dikunci ke satu suasana.',
  },
} as const;

const LIFELINE_BASE_DESCRIPTIONS: Readonly<Record<TouchLifelineTooltipId, string>> = {
  fifty_fifty: '50:50 — Menghapus 2 opsi jawaban salah (khusus soal 4 pilihan).',
  ask_class: 'Tanya Kelas — Polling pendapat kelas; timer otomatis dijeda.',
  hint_or_swap: 'Petunjuk / Ganti — Tampilkan petunjuk atau ganti ke soal cadangan.',
  walk_away: 'Amankan Skor — Kunci poin & pos saat ini agar aman tidak turun.',
};

const ATMOSPHERE_CYCLE_ORDER: readonly AtmospherePreference[] = [
  'auto',
  'pagi',
  'siang',
  'senja',
];

const ATMOSPHERE_CYCLE_LABELS: Readonly<Record<AtmospherePreference, {short: string; full: string}>> = {
  auto: {short: 'Auto', full: 'Otomatis (Pagi → Siang → Senja)'},
  pagi: {short: 'Pagi', full: 'Pagi Cerah'},
  siang: {short: 'Siang', full: 'Siang Terang'},
  senja: {short: 'Senja', full: 'Senja Mahameru'},
};

export function getNextAtmospherePreference(
  current: AtmospherePreference,
): AtmospherePreference {
  const idx = ATMOSPHERE_CYCLE_ORDER.indexOf(current);
  if (idx < 0) return 'pagi';
  return ATMOSPHERE_CYCLE_ORDER[(idx + 1) % ATMOSPHERE_CYCLE_ORDER.length];
}

export function getAtmosphereCycleLabel(pref: AtmospherePreference): {
  readonly short: string;
  readonly full: string;
} {
  return ATMOSPHERE_CYCLE_LABELS[pref] ?? ATMOSPHERE_CYCLE_LABELS.auto;
}

/**
 * Formats friendly Indonesian touch-tooltip messages when a player taps a disabled
 * lifeline/walk-away button on mobile (where hover `title` does not exist).
 */
export function formatDisabledLifelineFeedback(
  id: TouchLifelineTooltipId,
  reason: string | null | undefined,
): string {
  const normalized = (reason ?? '').trim().toLowerCase();
  const label =
    id === 'fifty_fifty'
      ? '50:50'
      : id === 'ask_class'
        ? 'Tanya Kelas'
        : id === 'hint_or_swap'
          ? 'Petunjuk/Ganti'
          : 'Amankan Skor';

  if (normalized.includes('sudah dipakai')) {
    return `Bantuan ${label} sudah dipakai oleh tim ini.`;
  }
  if (normalized.includes('menunggu giliran')) {
    return `Tunggu giliran timmu untuk memakai ${label}.`;
  }
  if (normalized.includes('perlu 4 opsi')) {
    return '50:50 hanya aktif untuk soal dengan 4 pilihan jawaban.';
  }
  if (normalized.includes('habis') || normalized.includes('cadangan')) {
    return 'Tidak ada petunjuk maupun soal cadangan tersisa untuk paket ini.';
  }
  if (normalized.includes('terkunci') || normalized.includes('siaga')) {
    return `${label} sedang terkunci — tunggu soal aktif atau selesai penalti.`;
  }
  if (id === 'walk_away') {
    return 'Amankan Skor hanya bisa ditekan saat giliran timmu aktif menjawab.';
  }
  if (reason && reason.trim().length > 0) {
    return `${label}: ${reason.trim()}.`;
  }
  return LIFELINE_BASE_DESCRIPTIONS[id];
}

export function getLifelineLongPressDescription(
  id: TouchLifelineTooltipId,
  hintMode?: 'hint' | 'swap' | 'exhausted' | 'locked',
): string {
  if (id === 'hint_or_swap') {
    if (hintMode === 'swap') {
      return 'Ganti Soal — Tukar soal ini dengan soal cadangan dari paket soal.';
    }
    if (hintMode === 'hint') {
      return 'Petunjuk — Tampilkan kata kunci petunjuk untuk membantu menjawab.';
    }
  }
  return LIFELINE_BASE_DESCRIPTIONS[id];
}

export interface TouchLifelineButtonProps {
  readonly id: TouchLifelineTooltipId;
  readonly testId: string;
  readonly available: boolean;
  readonly disabledReason?: string | null;
  readonly longPressDescription: string;
  readonly title: string;
  readonly className: string;
  readonly onAction: () => void;
  readonly onTouchTip: (message: string) => void;
  readonly children: React.ReactNode;
}

const LONG_PRESS_MS = 380;

/**
 * Hybrid touch-friendly button:
 * - Tap when enabled -> triggers `onAction`.
 * - Tap when disabled (`aria-disabled`) -> shows instant touch tooltip explaining WHY.
 * - Long-press (~380ms) -> shows feature description without accidentally firing action.
 * - Desktop hover -> still keeps native `title` attribute.
 */
export const TouchLifelineButton: React.FC<TouchLifelineButtonProps> = ({
  testId,
  available,
  disabledReason,
  longPressDescription,
  title,
  className,
  onAction,
  onTouchTip,
  children,
}) => {
  const pressTimerRef = useRef<number | null>(null);
  const longPressFiredRef = useRef(false);

  const clearPressTimer = () => {
    if (pressTimerRef.current !== null) {
      window.clearTimeout(pressTimerRef.current);
      pressTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      clearPressTimer();
    };
  }, []);

  const handlePointerDown = () => {
    longPressFiredRef.current = false;
    clearPressTimer();
    pressTimerRef.current = window.setTimeout(() => {
      pressTimerRef.current = null;
      longPressFiredRef.current = true;
      onTouchTip(longPressDescription);
    }, LONG_PRESS_MS);
  };

  const handlePointerEnd = () => {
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
      onTouchTip(disabledReason || longPressDescription);
      return;
    }
    onAction();
  };

  return (
    <button
      type="button"
      data-testid={testId}
      aria-disabled={!available}
      title={title}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onPointerLeave={handlePointerEnd}
      onContextMenu={(e) => {
        if (longPressFiredRef.current) e.preventDefault();
      }}
      onClick={handleClick}
      style={{touchAction: 'manipulation'}}
      className={`${className} ${
        !available ? 'cursor-not-allowed opacity-45 hover:bg-white' : ''
      }`}
    >
      {children}
    </button>
  );
};

export interface FloatingTouchToastProps {
  readonly message: string | null;
  readonly onDismiss: () => void;
}

export const FloatingTouchToast: React.FC<FloatingTouchToastProps> = ({
  message,
  onDismiss,
}) => {
  if (!message) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="mp-touch-tooltip-toast"
      onClick={onDismiss}
      className="fixed top-12 left-1/2 z-[65] flex max-w-[min(92vw,420px)] -translate-x-1/2 items-center gap-2 rounded-2xl border border-amber-300/80 bg-slate-950/94 px-3.5 py-2 text-xs font-bold text-amber-100 shadow-2xl backdrop-blur-md"
    >
      <Info className="h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
      <span className="leading-snug">{message}</span>
    </div>
  );
};

export interface ArenaQuickGuideModalProps {
  readonly open: boolean;
  readonly compactLandscape: boolean;
  readonly timerActive: boolean;
  readonly onClose: () => void;
}

export const ArenaQuickGuideModal: React.FC<ArenaQuickGuideModalProps> = ({
  open,
  compactLandscape,
  timerActive,
  onClose,
}) => {
  if (!open) return null;

  const iconFor = (id: string) => {
    switch (id) {
      case 'fifty_fifty':
        return <Compass className="h-3.5 w-3.5 shrink-0 text-amber-600" aria-hidden="true" />;
      case 'ask_class':
        return <Users className="h-3.5 w-3.5 shrink-0 text-sky-600" aria-hidden="true" />;
      case 'hint_or_swap':
        return <Lightbulb className="h-3.5 w-3.5 shrink-0 text-violet-600" aria-hidden="true" />;
      case 'walk_away':
        return <Flag className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />;
      case 'safe_haven':
        return <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-teal-600" aria-hidden="true" />;
      default:
        return <Sparkles className="h-3.5 w-3.5 shrink-0 text-slate-600" aria-hidden="true" />;
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Panduan Cepat Fitur Puncak Juara Ilmu Pro"
      data-testid="mp-quick-guide-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-2.5 backdrop-blur-xs sm:p-4"
    >
      <div
        className={`flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-3xl border-2 border-amber-300 bg-[#FFFDF7] text-slate-900 shadow-2xl ${
          compactLandscape ? 'max-w-2xl' : 'max-w-xl'
        }`}
      >
        <header
          className={`flex shrink-0 items-center justify-between gap-2 border-b border-amber-200 bg-amber-50/90 ${
            compactLandscape ? 'px-3.5 py-2' : 'px-5 py-3.5'
          }`}
        >
          <div className="flex min-w-0 items-center gap-2">
            <HelpCircle className="h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
            <div className="min-w-0">
              <h3
                className={`truncate font-display font-black text-slate-900 ${
                  compactLandscape ? 'text-sm' : 'text-base sm:text-lg'
                }`}
              >
                Panduan Cepat Fitur Ekspedisi
              </h3>
              {timerActive && (
                <p className="text-[10px] font-bold text-amber-800">
                  Timer dijeda otomatis selama panduan ini dibuka
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            data-testid="mp-quick-guide-close-btn"
            aria-label="Tutup panduan cepat"
            onClick={onClose}
            style={{touchAction: 'manipulation'}}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-900/10 text-slate-700 hover:bg-slate-900/20"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </header>

        <div
          className={`grid min-h-0 flex-1 overflow-y-auto ${
            compactLandscape
              ? 'grid-cols-2 gap-2 p-2.5'
              : 'grid-cols-1 gap-2.5 p-4 sm:grid-cols-2'
          }`}
        >
          {ARENA_QUICK_GUIDE_ITEMS.map((item) => (
            <div
              key={item.id}
              className={`rounded-2xl border p-2.5 ${item.toneClass}`}
            >
              <div className="flex items-center gap-1.5 font-display text-xs font-black">
                {iconFor(item.id)}
                <span>{item.title}</span>
              </div>
              <p className="mt-1 text-[11px] leading-snug font-medium opacity-90">
                {item.summary}
              </p>
            </div>
          ))}
        </div>

        <footer
          className={`flex shrink-0 justify-end border-t border-amber-200 bg-white ${
            compactLandscape ? 'px-3 py-2' : 'px-5 py-3'
          }`}
        >
          <button
            type="button"
            onClick={onClose}
            style={{touchAction: 'manipulation'}}
            className={`inline-flex items-center justify-center rounded-xl bg-amber-500 font-display font-black text-slate-950 hover:bg-amber-400 ${
              compactLandscape ? 'min-h-[34px] px-4 text-xs' : 'min-h-[42px] px-5 text-sm'
            }`}
          >
            Mengerti, Lanjut Mendaki!
          </button>
        </footer>
      </div>
    </div>
  );
};

export interface FeatureInfoTipButtonProps {
  readonly tipKey: keyof typeof LOBBY_FEATURE_TIPS;
}

/**
 * Tap-friendly `?` info toggle for Lobby configuration groups (works cleanly on mobile touch & desktop).
 */
export const FeatureInfoTipButton: React.FC<FeatureInfoTipButtonProps> = ({
  tipKey,
}) => {
  const [open, setOpen] = useState(false);
  const tip = LOBBY_FEATURE_TIPS[tipKey];

  return (
    <div className="relative inline-flex items-center">
      <button
        type="button"
        data-testid={`mp-lobby-tip-btn-${tipKey}`}
        aria-expanded={open}
        aria-label={`Penjelasan ${tip.title}`}
        title={tip.body}
        onClick={() => setOpen((prev) => !prev)}
        style={{touchAction: 'manipulation'}}
        className={`inline-flex h-5 w-5 items-center justify-center rounded-full border text-[10px] font-black transition-colors ${
          open
            ? 'border-amber-500 bg-amber-500 text-slate-950'
            : 'border-slate-300 bg-slate-100 text-slate-600 hover:border-amber-400 hover:bg-amber-50 hover:text-amber-800'
        }`}
      >
        ?
      </button>

      {open && (
        <div
          role="status"
          data-testid={`mp-lobby-tip-card-${tipKey}`}
          className="fixed inset-x-3 bottom-4 z-50 mx-auto max-w-md rounded-2xl border-2 border-amber-300 bg-slate-950/96 p-3.5 text-left text-white shadow-2xl backdrop-blur-md sm:absolute sm:inset-x-auto sm:top-6 sm:bottom-auto sm:left-0 sm:w-72"
        >
          <div className="flex items-start justify-between gap-2">
            <p className="font-display text-xs font-black text-amber-200">
              {tip.title}
            </p>
            <button
              type="button"
              aria-label="Tutup info"
              onClick={() => setOpen(false)}
              className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-white/10 text-slate-200 hover:bg-white/20"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
          <p className="mt-1 text-xs leading-relaxed font-medium text-slate-100">
            {tip.body}
          </p>
        </div>
      )}
    </div>
  );
};
