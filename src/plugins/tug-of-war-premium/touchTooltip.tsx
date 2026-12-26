import React, {useCallback, useEffect, useRef, useState} from 'react';
import {HelpCircle, Info, X} from 'lucide-react';

export const TUG_LONG_PRESS_DELAY_MS = 380;

export type TugTooltipId =
  | 'lobby_mode_alternating'
  | 'lobby_mode_buzz'
  | 'lobby_mode_teacher'
  | 'lobby_atmosphere'
  | 'lobby_explanation'
  | 'lobby_reduce_motion'
  | 'lobby_sfx'
  | 'arena_spotlight'
  | 'arena_extend_timer'
  | 'arena_pause'
  | 'arena_skip'
  | 'arena_fullscreen'
  | 'arena_more'
  | 'arena_sfx_mute';

export interface TugTooltipContent {
  readonly id: TugTooltipId;
  readonly title: string;
  readonly body: string;
}

export interface TugQuickGuideItem {
  readonly badge: string;
  readonly title: string;
  readonly description: string;
}

export const TUG_TOOLTIP_CATALOG: Record<TugTooltipId, TugTooltipContent> = {
  lobby_mode_alternating: {
    id: 'lobby_mode_alternating',
    title: 'Mode Bergantian',
    body: 'Regu Merah dan Biru menjawab bergantian secara adil. Jawaban benar menarik tali +1 langkah.',
  },
  lobby_mode_buzz: {
    id: 'lobby_mode_buzz',
    title: 'Mode Rebutan 2 Regu',
    body: 'Kedua regu berebut menjawab paling cepat & tepat! Di HP, stadion tampil lebar penuh di atas panel Merah & Biru.',
  },
  lobby_mode_teacher: {
    id: 'lobby_mode_teacher',
    title: 'Mode Guru Memilih',
    body: 'Guru menunjuk regu penjawab di setiap soal sebelum tombol jawaban dan timer aktif.',
  },
  lobby_atmosphere: {
    id: 'lobby_atmosphere',
    title: 'Suasana Stadion 3D',
    body: 'Ganti pencahayaan stadion antara Pagi/Siang cerah, Sore senja, atau Malam dengan lampu sorot.',
  },
  lobby_explanation: {
    id: 'lobby_explanation',
    title: 'Pembahasan Korektif',
    body: 'Jika jawaban kurang tepat atau waktu habis, tampilkan kunci jawaban dan pembahasan singkat sebelum soal berikutnya.',
  },
  lobby_reduce_motion: {
    id: 'lobby_reduce_motion',
    title: 'Mode Animasi Hemat',
    body: 'Mengurangi getaran kamera dan efek partikel agar lebih ringan di HP spek rendah atau lebih tenang di kelas.',
  },
  lobby_sfx: {
    id: 'lobby_sfx',
    title: 'Efek Suara Stadion',
    body: 'Aktifkan atau bisukan peluit wasit, derit tali, sorak penonton, dan bunyi jawaban.',
  },
  arena_spotlight: {
    id: 'arena_spotlight',
    title: 'Sorotan Nomor Peserta & Pembahasan',
    body: 'Atur giliran nomor peserta (#1–#N) tiap regu, lewati nomor tertentu, atau aktifkan/matikan pembahasan di tengah laga.',
  },
  arena_extend_timer: {
    id: 'arena_extend_timer',
    title: 'Tambah Waktu (+10 detik)',
    body: 'Tambahkan 10 detik ekstra untuk soal aktif saat siswa masih berdiskusi (maksimal 99 detik).',
  },
  arena_pause: {
    id: 'arena_pause',
    title: 'Jeda Pertandingan',
    body: 'Hentikan sementara timer, gerakan tali 3D, dan tombol jawaban agar guru bisa menjelaskan materi.',
  },
  arena_skip: {
    id: 'arena_skip',
    title: 'Lewati Soal',
    body: 'Lompati soal saat ini ke soal berikutnya tanpa menggeser posisi tali.',
  },
  arena_fullscreen: {
    id: 'arena_fullscreen',
    title: 'Layar Penuh HP',
    body: 'Maksimalkan tampilan stadion 3D dan tombol jawaban dengan menyembunyikan bilah alamat browser.',
  },
  arena_more: {
    id: 'arena_more',
    title: 'Pengaturan Stadion & Akhiri',
    body: 'Buka menu untuk ganti suasana stadion, mode animasi hemat, layar penuh, atau mengakhiri pertandingan dengan aman.',
  },
  arena_sfx_mute: {
    id: 'arena_sfx_mute',
    title: 'Suara Stadion',
    body: 'Ketuk untuk membisukan atau menyalakan kembali efek suara pertandingan.',
  },
};

export const TUG_QUICK_GUIDE_PLAY_RULES: readonly TugQuickGuideItem[] = [
  {
    badge: '+1',
    title: 'Jawab Benar → Tarik Tali Kuat!',
    description:
      'Setiap jawaban benar menggeser tali 1 langkah ke arah regumu dengan hentakan kamera dan derit tali 3D.',
  },
  {
    badge: '!',
    title: 'Match Point (1 Langkah Menuju Menang)',
    description:
      'Saat tali tinggal 1 langkah lagi menuju zona menang, indikator emas Match Point menyala di arena.',
  },
  {
    badge: '3 Mode',
    title: 'Bergantian · Rebutan · Guru Memilih',
    description:
      'Di Mode Rebutan, salah menjawab menggeser tali 1 langkah ke lawan, sedangkan waktu habis tetap netral (0).',
  },
];

export const TUG_QUICK_GUIDE_MOBILE_TIPS: readonly TugQuickGuideItem[] = [
  {
    badge: 'Tahan',
    title: 'Tekan-Tahan Tombol untuk Info Cepat',
    description:
      'Di layar sentuh HP, tekan-tahan tombol kontrol guru atau opsi lobi sekitar 0,4 detik untuk melihat penjelasannya.',
  },
  {
    badge: '#1/#1',
    title: 'Sorotan Peserta & Opsi Aman',
    description:
      'Ketuk #L/#R untuk mengatur nomor siswa aktif. Tombol Akhiri disimpan di menu "Opsi" agar tidak tersentuh tidak sengaja.',
  },
  {
    badge: 'Layar',
    title: 'Miringkan HP & Layar Penuh',
    description:
      'Posisi mendatar (Landscape) memberi stadion 3D paling sinematik dan tombol Rebutan 50/50 paling lega.',
  },
];

export function getTugTooltipContent(id: TugTooltipId): TugTooltipContent {
  return TUG_TOOLTIP_CATALOG[id];
}

export type TugHapticKind = 'pull' | 'match_point' | 'stumble' | 'victory';

const HAPTIC_PATTERNS: Record<TugHapticKind, number[]> = {
  pull: [22],
  match_point: [24, 34, 34],
  stumble: [16, 24, 16],
  victory: [28, 36, 28, 36, 68],
};

/**
 * Safe, subtle haptic pulse for handheld phones when rope pulls or reaches Match Point.
 * Always a no-op when reducedMotion is active or when browser lacks Vibration API.
 */
export function triggerTugHaptic(
  kind: TugHapticKind,
  options: {reducedMotion: boolean; muted?: boolean},
): boolean {
  if (options.reducedMotion || options.muted) {
    return false;
  }
  if (
    typeof navigator === 'undefined' ||
    typeof navigator.vibrate !== 'function'
  ) {
    return false;
  }
  try {
    return Boolean(navigator.vibrate(HAPTIC_PATTERNS[kind]));
  } catch {
    return false;
  }
}

export interface LongPressTooltipBinding {
  onPointerDown: (e: React.PointerEvent<HTMLElement>) => void;
  onPointerUp: () => void;
  onPointerCancel: () => void;
  onPointerLeave: () => void;
  onClickCapture: (e: React.MouseEvent<HTMLElement>) => void;
}

/**
 * Hybrid long-press touch tooltip manager:
 * - Holding a control for ~380ms displays a concise floating explanation banner
 *   and suppresses that tap's click action so exploring buttons never causes accidents.
 */
export function useTugTouchTooltip(autoHideMs = 3800): {
  activeTooltip: TugTooltipContent | null;
  showTooltip: (id: TugTooltipId) => void;
  dismissTooltip: () => void;
  bindLongPress: (id: TugTooltipId) => LongPressTooltipBinding;
} {
  const [activeTooltip, setActiveTooltip] = useState<TugTooltipContent | null>(
    null,
  );
  const pressTimerRef = useRef<number | null>(null);
  const hideTimerRef = useRef<number | null>(null);
  const suppressNextClickRef = useRef<boolean>(false);

  const clearTimers = useCallback(() => {
    if (pressTimerRef.current !== null) {
      window.clearTimeout(pressTimerRef.current);
      pressTimerRef.current = null;
    }
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  const dismissTooltip = useCallback(() => {
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
    setActiveTooltip(null);
  }, []);

  const showTooltip = useCallback(
    (id: TugTooltipId) => {
      if (hideTimerRef.current !== null) {
        window.clearTimeout(hideTimerRef.current);
      }
      setActiveTooltip(TUG_TOOLTIP_CATALOG[id]);
      hideTimerRef.current = window.setTimeout(() => {
        setActiveTooltip(null);
        hideTimerRef.current = null;
      }, autoHideMs);
    },
    [autoHideMs],
  );

  const cancelPendingPress = useCallback(() => {
    if (pressTimerRef.current !== null) {
      window.clearTimeout(pressTimerRef.current);
      pressTimerRef.current = null;
    }
  }, []);

  const bindLongPress = useCallback(
    (id: TugTooltipId): LongPressTooltipBinding => ({
      onPointerDown: (e) => {
        if (e.button !== 0 && e.pointerType === 'mouse') return;
        cancelPendingPress();
        suppressNextClickRef.current = false;
        pressTimerRef.current = window.setTimeout(() => {
          suppressNextClickRef.current = true;
          showTooltip(id);
          pressTimerRef.current = null;
        }, TUG_LONG_PRESS_DELAY_MS);
      },
      onPointerUp: () => {
        cancelPendingPress();
      },
      onPointerCancel: () => {
        cancelPendingPress();
      },
      onPointerLeave: () => {
        cancelPendingPress();
      },
      onClickCapture: (e) => {
        if (suppressNextClickRef.current) {
          suppressNextClickRef.current = false;
          e.preventDefault();
          e.stopPropagation();
        }
      },
    }),
    [cancelPendingPress, showTooltip],
  );

  return {
    activeTooltip,
    showTooltip,
    dismissTooltip,
    bindLongPress,
  };
}

/**
 * Solid high-contrast floating touch tooltip banner (zero backdrop-blur).
 */
export const TugTouchTooltipBanner: React.FC<{
  tooltip: TugTooltipContent | null;
  onDismiss: () => void;
}> = ({tooltip, onDismiss}) => {
  if (!tooltip) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="tug-touch-tooltip-banner"
      data-tooltip-id={tooltip.id}
      className="pointer-events-auto fixed inset-x-3 bottom-16 z-40 mx-auto flex max-w-md items-start gap-2.5 rounded-2xl border-2 border-[#60A5FA] bg-[#0F1B2D] px-3.5 py-2.5 text-white shadow-xl phone-landscape:bottom-12!"
    >
      <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#1D6FE8] text-white">
        <Info className="h-4 w-4" aria-hidden="true" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="font-display text-xs font-extrabold text-[#FDE68A]">
          {tooltip.title}
        </p>
        <p className="mt-0.5 text-[11px] font-medium leading-snug text-white/95">
          {tooltip.body}
        </p>
      </div>
      <button
        type="button"
        aria-label="Tutup info fitur"
        onClick={onDismiss}
        className="flex h-7 w-7 shrink-0 touch-manipulation items-center justify-center rounded-lg bg-white/15 text-white hover:bg-white/25"
      >
        <X className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  );
};

/**
 * Solid scrollable Quick Guide modal (`?`) for both Lobby and Active Arena (zero backdrop-blur).
 */
export const TugQuickGuideModal: React.FC<{
  open: boolean;
  onClose: () => void;
}> = ({open, onClose}) => {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Panduan cepat Tarik Tambang Premium"
      data-testid="tug-quick-guide-modal"
      className="absolute inset-0 z-30 flex items-center justify-center overflow-y-auto rounded-2xl bg-[#0F1B2D]/82 p-3 sm:p-4 phone-landscape:p-2!"
    >
      <div className="max-h-[88dvh] w-full max-w-xl overflow-y-auto rounded-3xl border-2 border-[#93C5FD] bg-white p-4 shadow-xl sm:p-6 phone-landscape:max-w-2xl! phone-landscape:rounded-2xl! phone-landscape:p-3.5!">
        <div className="flex items-center justify-between gap-2 border-b border-[#E2E8F0] pb-2.5">
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#1D6FE8] phone-landscape:h-7! phone-landscape:w-7!">
              <HelpCircle className="h-5 w-5 phone-landscape:h-4! phone-landscape:w-4!" aria-hidden="true" />
            </span>
            <div>
              <h2 className="font-display text-base font-extrabold text-[#0F1B2D] sm:text-lg phone-landscape:text-sm!">
                Panduan Cepat Tarik Tambang Premium
              </h2>
              <p className="text-[11px] font-semibold text-[#5F6A7B] phone-landscape:text-[10px]!">
                Tips bermain nyaman di HP, Laptop, maupun IFP
              </p>
            </div>
          </div>
          <button
            type="button"
            data-testid="tug-quick-guide-close"
            aria-label="Tutup panduan cepat"
            onClick={onClose}
            className="sdp-pressable flex h-9 w-9 touch-manipulation items-center justify-center rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-[#3D4756] hover:bg-[#E8EEF5]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-3 phone-landscape:mt-2! phone-landscape:grid-cols-2! phone-landscape:gap-2!">
          <div className="rounded-2xl border border-[#DBEAFE] bg-[#F8FAFC] p-3 phone-landscape:p-2.5!">
            <p className="text-[11px] font-extrabold tracking-wide text-[#1D6FE8] uppercase">
              Aturan Tarikan Tali
            </p>
            <ul className="mt-2 flex flex-col gap-2">
              {TUG_QUICK_GUIDE_PLAY_RULES.map((item) => (
                <li key={item.title} className="flex items-start gap-2">
                  <span className="mt-0.5 inline-flex min-w-[44px] shrink-0 items-center justify-center rounded-lg bg-[#1D6FE8] px-1.5 py-0.5 text-[10px] font-extrabold text-white">
                    {item.badge}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-[#0F1B2D]">
                      {item.title}
                    </p>
                    <p className="text-[11px] font-medium leading-snug text-[#475569]">
                      {item.description}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] p-3 phone-landscape:p-2.5!">
            <p className="text-[11px] font-extrabold tracking-wide text-[#B45309] uppercase">
              Fitur &amp; Kenyamanan HP
            </p>
            <ul className="mt-2 flex flex-col gap-2">
              {TUG_QUICK_GUIDE_MOBILE_TIPS.map((item) => (
                <li key={item.title} className="flex items-start gap-2">
                  <span className="mt-0.5 inline-flex min-w-[44px] shrink-0 items-center justify-center rounded-lg bg-[#D97706] px-1.5 py-0.5 text-[10px] font-extrabold text-white">
                    {item.badge}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-[#0F1B2D]">
                      {item.title}
                    </p>
                    <p className="text-[11px] font-medium leading-snug text-[#475569]">
                      {item.description}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-3.5 flex justify-end phone-landscape:mt-2.5!">
          <button
            type="button"
            data-testid="tug-quick-guide-ok"
            onClick={onClose}
            className="sdp-pressable min-h-[44px] w-full touch-manipulation rounded-2xl bg-[#1D6FE8] px-5 text-sm font-extrabold text-white hover:bg-[#1658BE] sm:w-auto phone-landscape:min-h-[38px]! phone-landscape:rounded-xl! phone-landscape:text-xs!"
          >
            Siap Bermain!
          </button>
        </div>
      </div>
    </div>
  );
};
