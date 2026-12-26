import React, {useEffect, useState} from 'react';
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  Clock,
  Hand,
  HelpCircle,
  Lock,
  Moon,
  Play,
  Repeat,
  Sparkles,
  Sun,
  Sunset,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import type {EducationPhase, QuestionPackRecord} from '../../sdk';
import {
  STADIUM_ATMOSPHERE_IDS,
  STADIUM_ATMOSPHERE_PRESETS,
  type StadiumAtmosphereId,
} from './atmosphere';
import {
  MAX_TEAM_NAME_LENGTH,
  TUG_PREMIUM_GAME_ID,
  type TargetSteps,
  type TeamSize,
  type TimerSeconds,
  type TugConfig,
  type TurnMode,
} from './engine';
import {
  PremiumLeftCrest,
  PremiumRightCrest,
} from './TugOfWarPremiumStageShell';
import {
  TugQuickGuideModal,
  TugTouchTooltipBanner,
  useTugTouchTooltip,
} from './touchTooltip';
const thumbCardWebp = new URL(
  './assets-pwa/thumb-card-512.webp',
  import.meta.url,
).href;

interface TugOfWarPremiumLobbyProps {
  activePack: QuestionPackRecord | null;
  availablePacks?: QuestionPackRecord[];
  onSelectPack?: (packId: string) => void;
  playableCount: number;
  skippedMultiSelectCount?: number;
  loadingQuestions: boolean;
  config: TugConfig;
  onChangeConfig: (next: TugConfig) => void;
  sfxMuted: boolean;
  onToggleSfxMute: () => void;
  reducedMotion: boolean;
  onToggleReducedMotion: () => void;
  childTouchZone: boolean;
  atmosphere: StadiumAtmosphereId;
  onSelectAtmosphere: (next: StadiumAtmosphereId) => void;
  onCycleAtmosphere: () => void;
  isLicensedOffline?: boolean;
  onStartGame: () => void;
  onExitToHub?: () => void;
}

const FRIENDLY_PHASE: Record<EducationPhase, string> = {
  A: 'Kls 1–2',
  B: 'Kls 3–4',
  C: 'Kls 5–6',
  D: 'SMP',
  E: 'SMA E',
  F: 'SMA F',
};

function cleanPackTitle(title: string): string {
  return title.replace(/\s*\(Fase\s+[A-F]\)\s*$/i, '').trim() || title;
}

const TEAM_SIZES: readonly TeamSize[] = [3, 4, 5, 6, 7];

const TARGET_OPTIONS: ReadonlyArray<{
  value: TargetSteps;
  label: string;
  hint: string;
}> = [
  {value: 3, label: '3 Langkah', hint: 'Cepat'},
  {value: 5, label: '5 Langkah', hint: 'Standar'},
  {value: 7, label: '7 Langkah', hint: 'Seru'},
];

const TURN_MODE_OPTIONS: ReadonlyArray<{
  value: TurnMode;
  label: string;
  hint: string;
  icon: 'alternating' | 'buzz' | 'teacher_select';
}> = [
  {
    value: 'alternating',
    label: 'Bergantian',
    hint: 'Kiri ↔ Kanan',
    icon: 'alternating',
  },
  {
    value: 'buzz',
    label: 'Rebutan',
    hint: '3 Kolom Arena',
    icon: 'buzz',
  },
  {
    value: 'teacher_select',
    label: 'Guru Memilih',
    hint: 'Tunjuk Regu',
    icon: 'teacher_select',
  },
];

const TIMER_OPTIONS: ReadonlyArray<{
  value: TimerSeconds;
  label: string;
}> = [
  {value: 0, label: 'Nonaktif'},
  {value: 10, label: '10 dtk'},
  {value: 15, label: '15 dtk'},
  {value: 20, label: '20 dtk'},
];

/**
 * Classroom Pre-Game Lobby for Tarik Tambang Premium (`tug_of_war_premium`).
 * - No question difficulty filter (`difficulty: 'pack'`).
 * - No "+ Buat Paket Baru" button.
 * - Includes visual 3-Atmosphere selector (Slot 5) persisted in `sapadidik_tug_premium_atmosphere_v1`.
 * - Non-licensed previews remain navigable; gating activates when tapping `tug-start-game-btn`.
 */
export const TugOfWarPremiumLobby: React.FC<TugOfWarPremiumLobbyProps> = ({
  activePack,
  availablePacks = [],
  onSelectPack,
  playableCount,
  skippedMultiSelectCount = 0,
  loadingQuestions,
  config,
  onChangeConfig,
  sfxMuted,
  onToggleSfxMute,
  reducedMotion,
  onToggleReducedMotion,
  childTouchZone,
  atmosphere,
  onSelectAtmosphere,
  onCycleAtmosphere,
  isLicensedOffline = true,
  onStartGame,
  onExitToHub,
}) => {
  const [logoError, setLogoError] = useState(false);
  const [quickGuideOpen, setQuickGuideOpen] = useState(false);
  const {activeTooltip, dismissTooltip, bindLongPress} = useTugTouchTooltip();
  const atmospherePreset =
    STADIUM_ATMOSPHERE_PRESETS[atmosphere] ?? STADIUM_ATMOSPHERE_PRESETS.siang;
  const compatiblePacks = availablePacks.filter((pack) =>
    pack.supportedTypes.some(
      (type) => type === 'pilihan_ganda' || type === 'boolean',
    ),
  );
  const selectablePacks =
    compatiblePacks.length > 0 ? compatiblePacks : availablePacks;
  const canStart = !loadingQuestions && Boolean(activePack) && playableCount > 0;
  const isPhaseA = activePack?.phase === 'A';

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (quickGuideOpen) {
          e.preventDefault();
          setQuickGuideOpen(false);
          return;
        }
        if (activeTooltip) {
          e.preventDefault();
          dismissTooltip();
          return;
        }
      }
      if (!canStart || quickGuideOpen) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        onStartGame();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [canStart, onStartGame, quickGuideOpen, activeTooltip, dismissTooltip]);

  if (!loadingQuestions && (!activePack || playableCount === 0)) {
    return (
      <div
        data-testid="tug-incompatible-pack"
        data-game-id={TUG_PREMIUM_GAME_ID}
        className="flex min-h-0 flex-1 items-center justify-center bg-[#F7F6F2] p-4"
      >
        <section className="w-full max-w-xl rounded-3xl border-2 border-[#FDE68A] bg-white p-7 text-center shadow-xs">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#FEF7E6] text-[#B45309]">
            <AlertCircle className="h-9 w-9" aria-hidden="true" />
          </div>
          <h2 className="font-display mt-4 text-2xl font-extrabold text-[#0F1B2D]">
            {skippedMultiSelectCount > 0
              ? 'Paket Ini Khusus PG Kompleks (Multi-Centang)'
              : 'Paket Soal Belum Cocok untuk Tarik Tambang Premium'}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#3D4756]">
            {activePack
              ? skippedMultiSelectCount > 0
                ? `Paket "${cleanPackTitle(activePack.title)}" berisi ${skippedMultiSelectCount} soal Pilihan Ganda Kompleks (multi-centang). Tarik Tambang Premium memainkan Pilihan Ganda tunggal atau Benar / Salah. Pilih paket lain di bawah.`
                : `Paket "${cleanPackTitle(activePack.title)}" belum memiliki soal Pilihan Ganda atau Benar / Salah. Pilih paket lain di bawah.`
              : 'Belum ada paket soal aktif yang dipilih. Pilih paket lain melalui daftar di bawah atau kembali ke katalog.'}
          </p>

          {selectablePacks.length > 0 && onSelectPack && (
            <div className="mt-5 text-left">
              <label
                htmlFor="tug-premium-incompatible-pack-select"
                className="block text-xs font-bold text-[#3D4756]"
              >
                Pilih Paket Soal yang Cocok
              </label>
              <select
                id="tug-premium-incompatible-pack-select"
                data-testid="lobby-pack-select"
                value={activePack?.id ?? ''}
                onChange={(e) => onSelectPack(e.target.value)}
                className="mt-1.5 min-h-[48px] w-full rounded-xl border-2 border-[#C7D7FE] bg-[#F8FAFC] px-3.5 text-sm font-bold text-[#0F1B2D]"
              >
                {selectablePacks.map((pack) => (
                  <option key={pack.id} value={pack.id}>
                    {cleanPackTitle(pack.title)} · {FRIENDLY_PHASE[pack.phase]} ·{' '}
                    {pack.itemCount} soal
                  </option>
                ))}
              </select>
            </div>
          )}

          {onExitToHub && (
            <div className="mt-5 flex justify-center">
              <button
                type="button"
                data-testid="tug-back-to-hub-btn"
                onClick={onExitToHub}
                className="sdp-pressable inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border border-[#D2DAE4] bg-white px-5 text-sm font-bold text-[#0F1B2D] hover:bg-[#F3F1EB]"
              >
                <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Kembali ke Katalog</span>
              </button>
            </div>
          )}
        </section>
      </div>
    );
  }

  const ruleSummary =
    config.turnMode === 'buzz'
      ? 'Mode Rebutan 3 Kolom: Salah bergeser 1 ke lawan · Waktu habis tetap 0 (netral).'
      : config.turnMode === 'teacher_select'
        ? 'Mode Guru Memilih: Benar tarik 1 · Salah atau habis waktu bergeser 1 ke lawan.'
        : 'Aturan Kejuaraan: Benar tarik 1 langkah · Salah atau habis waktu bergeser 1 ke lawan.';

  return (
    <div
      data-testid="tug-lobby"
      data-game-id={TUG_PREMIUM_GAME_ID}
      className="flex min-h-0 flex-1 flex-col gap-2 bg-[#F7F6F2] p-1 sm:gap-2.5 lg:justify-between phone-landscape:gap-1.5!"
    >
      {/* Scrollable Lobby Setup Region so Instant-Start Footer stays pinned on HP Portrait & Landscape */}
      <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto sm:gap-2.5 lg:justify-between phone-landscape:gap-1.5!">
        {/* Top Strip: Pack Selector + 4 Quick Toggle Controls */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#DFDCD4] bg-white px-3 py-2 sm:gap-2.5 sm:px-5 sm:py-2.5 phone-landscape:gap-1.5! phone-landscape:rounded-xl! phone-landscape:px-2.5! phone-landscape:py-1.5!">
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2 sm:gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#FDE68A] bg-[#FFFBEB] text-[#D97706] sm:h-11 sm:w-11 phone-landscape:h-8! phone-landscape:w-8!">
              {logoError ? (
                <Trophy className="h-5 w-5 phone-landscape:h-4! phone-landscape:w-4!" aria-hidden="true" />
              ) : (
                <img
                  src={thumbCardWebp}
                  alt="Logo Tarik Tambang Premium"
                  referrerPolicy="no-referrer"
                  onError={() => setLogoError(true)}
                  className="h-9 w-9 object-contain sm:h-10 sm:w-10 phone-landscape:h-7! phone-landscape:w-7!"
                />
              )}
            </div>

            {selectablePacks.length > 0 && onSelectPack ? (
              <div className="min-w-[180px] max-w-md flex-1">
                <label
                  htmlFor="tug-premium-lobby-pack-select"
                  className="block text-[11px] font-bold text-[#5F6A7B] phone-landscape:text-[10px]!"
                >
                  Paket Soal Aktif (
                  {loadingQuestions
                    ? 'memuat...'
                    : `${playableCount} soal siap${skippedMultiSelectCount > 0 ? ` · ${skippedMultiSelectCount} PG Kompleks dilewati` : ''}`}
                  )
                </label>
                <select
                  id="tug-premium-lobby-pack-select"
                  data-testid="lobby-pack-select"
                  value={activePack?.id ?? ''}
                  onChange={(e) => onSelectPack(e.target.value)}
                  className="mt-0.5 min-h-[38px] w-full rounded-xl border border-[#C7D7FE] bg-[#F8FAFC] px-2.5 text-xs font-extrabold text-[#0F1B2D] focus:border-[#1D6FE8] focus:outline-none sm:min-h-[40px] sm:px-3 sm:text-sm phone-landscape:min-h-[32px]! phone-landscape:text-xs!"
                >
                  {selectablePacks.map((pack) => (
                    <option key={pack.id} value={pack.id}>
                      {cleanPackTitle(pack.title)} · {FRIENDLY_PHASE[pack.phase]} ·{' '}
                      {pack.itemCount} soal
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="min-w-0">
                <h2 className="font-display truncate text-sm font-extrabold text-[#0F1B2D] sm:text-lg phone-landscape:text-sm!">
                  Persiapan · Tarik Tambang Premium
                </h2>
                <p className="truncate text-[11px] font-semibold text-[#5F6A7B] sm:text-xs phone-landscape:text-[10px]!">
                  {loadingQuestions
                    ? 'Memuat daftar soal dari paket aktif...'
                    : `${cleanPackTitle(activePack?.title ?? '')} · ${activePack ? FRIENDLY_PHASE[activePack.phase] : '-'} · ${playableCount} soal siap${skippedMultiSelectCount > 0 ? ` · ${skippedMultiSelectCount} PG Kompleks dilewati` : ''}`}
                </p>
              </div>
            )}
          </div>

          {/* Quick Icon Controls + Quick Guide (?) */}
          <div className="flex w-full flex-wrap items-center justify-between gap-1.5 sm:w-auto sm:justify-end sm:gap-2 phone-landscape:w-auto! phone-landscape:gap-1!">
            <button
              type="button"
              data-testid="lobby-atmosphere-btn"
              onClick={onCycleAtmosphere}
              title={`Ganti Suasana Stadion (Saat ini: ${atmospherePreset.label})`}
              {...bindLongPress('lobby_atmosphere')}
              className={`sdp-pressable inline-flex min-h-[38px] touch-manipulation items-center gap-1 rounded-xl border-2 px-2 text-[11px] font-extrabold whitespace-nowrap sm:min-h-[48px] sm:gap-1.5 sm:px-3 sm:text-sm phone-landscape:min-h-[34px]! phone-landscape:px-2! phone-landscape:text-[11px]! ${
                atmosphere === 'malam'
                  ? 'border-[#1D6FE8] bg-[#0F1B2D] text-[#E0F2FE]'
                  : atmosphere === 'sore'
                    ? 'border-[#F59E0B] bg-[#FFFBEB] text-[#B45309]'
                    : 'border-[#7DD3FC] bg-[#F0F9FF] text-[#0369A1]'
              }`}
            >
              {atmosphere === 'malam' ? (
                <Moon className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" aria-hidden="true" />
              ) : atmosphere === 'sore' ? (
                <Sunset className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" aria-hidden="true" />
              ) : (
                <Sun className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" aria-hidden="true" />
              )}
              <span>
                <span className="hidden sm:inline phone-landscape:hidden!">Stadion: </span>
                {atmospherePreset.shortLabel}
              </span>
            </button>

            <button
              type="button"
              data-testid="lobby-explanation-toggle-btn"
              aria-pressed={config.showExplanation}
              onClick={() =>
                onChangeConfig({
                  ...config,
                  showExplanation: !config.showExplanation,
                })
              }
              {...bindLongPress('lobby_explanation')}
              className={`sdp-pressable inline-flex min-h-[38px] touch-manipulation items-center gap-1 rounded-xl border-2 px-2 text-[11px] font-extrabold whitespace-nowrap sm:min-h-[48px] sm:gap-1.5 sm:px-3 sm:text-sm phone-landscape:min-h-[34px]! phone-landscape:px-2! phone-landscape:text-[11px]! ${
                config.showExplanation
                  ? 'border-[#16A34A] bg-[#ECFDF5] text-[#15803D]'
                  : 'border-[#D2DAE4] bg-[#F8FAFC] text-[#5F6A7B] hover:bg-[#E8EEF5]'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" aria-hidden="true" />
              <span className="hidden sm:inline phone-landscape:hidden!">
                {config.showExplanation
                  ? 'Pembahasan: Aktif'
                  : 'Pembahasan: Nonaktif'}
              </span>
              <span className="sm:hidden phone-landscape:inline!">
                {config.showExplanation ? 'Bahas: On' : 'Bahas: Off'}
              </span>
            </button>

            <button
              type="button"
              data-testid="lobby-reduce-motion-btn"
              aria-pressed={reducedMotion}
              onClick={onToggleReducedMotion}
              {...bindLongPress('lobby_reduce_motion')}
              className={`sdp-pressable inline-flex min-h-[38px] touch-manipulation items-center gap-1 rounded-xl border-2 px-2 text-[11px] font-extrabold whitespace-nowrap sm:min-h-[48px] sm:gap-1.5 sm:px-3 sm:text-sm phone-landscape:min-h-[34px]! phone-landscape:px-2! phone-landscape:text-[11px]! ${
                reducedMotion
                  ? 'border-[#1D6FE8] bg-[#EFF6FF] text-[#1D6FE8]'
                  : 'border-[#D2DAE4] bg-[#F8FAFC] text-[#0F1B2D] hover:bg-[#E8EEF5]'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" aria-hidden="true" />
              <span className="hidden sm:inline phone-landscape:hidden!">
                {reducedMotion ? 'Animasi: Hemat' : 'Kurangi Animasi'}
              </span>
              <span className="sm:hidden phone-landscape:inline!">
                {reducedMotion ? 'Hemat' : 'Animasi'}
              </span>
            </button>

            <button
              type="button"
              data-testid="lobby-sfx-mute-btn"
              aria-pressed={sfxMuted}
              onClick={onToggleSfxMute}
              {...bindLongPress('lobby_sfx')}
              className={`sdp-pressable inline-flex min-h-[38px] touch-manipulation items-center gap-1 rounded-xl border-2 px-2 text-[11px] font-extrabold whitespace-nowrap sm:min-h-[48px] sm:gap-1.5 sm:px-3 sm:text-sm phone-landscape:min-h-[34px]! phone-landscape:px-2! phone-landscape:text-[11px]! ${
                sfxMuted
                  ? 'border-[#FDE68A] bg-[#FEF7E6] text-[#92400E]'
                  : 'border-[#D2DAE4] bg-[#F8FAFC] text-[#0F1B2D] hover:bg-[#E8EEF5]'
              }`}
            >
              {sfxMuted ? (
                <VolumeX className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" aria-hidden="true" />
              ) : (
                <Volume2 className="h-3.5 w-3.5 shrink-0 text-[#16A34A] sm:h-4 sm:w-4" aria-hidden="true" />
              )}
              <span className="hidden sm:inline phone-landscape:hidden!">
                {sfxMuted ? 'Suara: Bisu' : 'Suara: Aktif'}
              </span>
              <span className="sm:hidden phone-landscape:inline!">
                {sfxMuted ? 'Bisu' : 'Suara'}
              </span>
            </button>

            <button
              type="button"
              data-testid="tug-quick-guide-btn"
              aria-label="Panduan cepat permainan"
              title="Panduan Cepat & Tips HP"
              onClick={() => {
                dismissTooltip();
                setQuickGuideOpen(true);
              }}
              className="sdp-pressable inline-flex min-h-[38px] min-w-[38px] touch-manipulation items-center justify-center gap-1 rounded-xl border-2 border-[#93C5FD] bg-[#EFF6FF] px-2 text-xs font-extrabold text-[#1D6FE8] hover:bg-[#DBEAFE] sm:min-h-[48px] sm:px-3 sm:text-sm phone-landscape:min-h-[34px]! phone-landscape:min-w-[34px]! phone-landscape:px-2!"
            >
              <HelpCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline phone-landscape:hidden!">Panduan</span>
            </button>
          </div>
        </div>

        {/* Main 2-Column Setup Grid */}
        <div className="grid shrink-0 grid-cols-1 gap-2.5 sm:gap-3 lg:min-h-0 lg:flex-1 lg:grid-cols-12 phone-landscape:grid-cols-12! phone-landscape:gap-2!">
        {/* Left Column: Team Names, Size 3v3..7v7, 3 Turn Modes */}
        <section className="flex flex-col justify-between gap-2.5 rounded-2xl border border-[#D2DAE4] bg-white p-3 sm:gap-3 sm:rounded-3xl sm:p-4.5 lg:col-span-7 phone-landscape:col-span-7! phone-landscape:gap-2! phone-landscape:rounded-2xl! phone-landscape:p-2.5!">
          <div>
            <p className="text-[11px] font-bold text-[#5F6A7B] sm:text-xs">
              Nama &amp; Identitas Kedua Regu (Opsional, maks. 16 huruf)
            </p>
            <div className="mt-1.5 grid grid-cols-2 gap-2 sm:mt-2 sm:gap-2.5">
              <div className="rounded-xl border-2 border-[#FECACA] bg-[#FEF2F2]/75 p-2 sm:rounded-2xl sm:p-3 phone-landscape:p-2!">
                <label
                  htmlFor="tug-left-team-input"
                  className="flex items-center gap-1.5 text-[11px] font-extrabold text-[#B91C1C] sm:gap-2 sm:text-xs"
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-white ring-1 ring-[#FECACA] sm:h-7 sm:w-7">
                    <PremiumLeftCrest className="h-5 w-5 sm:h-6 sm:w-6" />
                  </span>
                  <span className="truncate">
                    <span className="hidden sm:inline phone-landscape:hidden!">Regu Kiri · Harimau Merah</span>
                    <span className="sm:hidden phone-landscape:inline!">Regu Merah</span>
                  </span>
                </label>
                <input
                  id="tug-left-team-input"
                  data-testid="tug-left-team-input"
                  type="text"
                  maxLength={MAX_TEAM_NAME_LENGTH}
                  value={config.leftTeamName}
                  placeholder="Tim Merah"
                  onChange={(e) =>
                    onChangeConfig({
                      ...config,
                      leftTeamName: e.target.value.slice(0, MAX_TEAM_NAME_LENGTH),
                    })
                  }
                  className="mt-1.5 min-h-[40px] w-full rounded-xl border-2 border-[#FCA5A5] bg-white px-2.5 text-sm font-extrabold text-[#0F1B2D] focus:border-[#E14B4B] focus:outline-none sm:min-h-[46px] sm:px-3 sm:text-base phone-landscape:min-h-[36px]! phone-landscape:text-xs!"
                />
              </div>

              <div className="rounded-xl border-2 border-[#BFDBFE] bg-[#EFF6FF]/75 p-2 sm:rounded-2xl sm:p-3 phone-landscape:p-2!">
                <label
                  htmlFor="tug-right-team-input"
                  className="flex items-center gap-1.5 text-[11px] font-extrabold text-[#1D6FE8] sm:gap-2 sm:text-xs"
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-white ring-1 ring-[#BFDBFE] sm:h-7 sm:w-7">
                    <PremiumRightCrest className="h-5 w-5 sm:h-6 sm:w-6" />
                  </span>
                  <span className="truncate">
                    <span className="hidden sm:inline phone-landscape:hidden!">Regu Kanan · Elang Biru</span>
                    <span className="sm:hidden phone-landscape:inline!">Regu Biru</span>
                  </span>
                </label>
                <input
                  id="tug-right-team-input"
                  data-testid="tug-right-team-input"
                  type="text"
                  maxLength={MAX_TEAM_NAME_LENGTH}
                  value={config.rightTeamName}
                  placeholder="Tim Biru"
                  onChange={(e) =>
                    onChangeConfig({
                      ...config,
                      rightTeamName: e.target.value.slice(0, MAX_TEAM_NAME_LENGTH),
                    })
                  }
                  className="mt-1.5 min-h-[40px] w-full rounded-xl border-2 border-[#93C5FD] bg-white px-2.5 text-sm font-extrabold text-[#0F1B2D] focus:border-[#1D6FE8] focus:outline-none sm:min-h-[46px] sm:px-3 sm:text-base phone-landscape:min-h-[36px]! phone-landscape:text-xs!"
                />
              </div>
            </div>
          </div>

          {/* Team Size Selector (3v3..7v7, default 4v4) */}
          <div className="border-t border-[#E2E8F0] pt-2.5 sm:pt-3 phone-landscape:pt-2!">
            <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2">
              <span className="flex items-center gap-1.5 text-xs font-extrabold text-[#0F1B2D] sm:text-sm">
                <Users className="h-4 w-4 text-[#1D6FE8]" aria-hidden="true" />
                <span>Jumlah Anggota per Tim</span>
              </span>
              <span className="text-[11px] font-semibold text-[#5F6A7B] tabular-nums sm:text-xs">
                {config.teamSize} siswa Merah vs {config.teamSize} siswa Biru
              </span>
            </div>

            <div
              role="radiogroup"
              aria-label="Pilih jumlah anggota per tim"
              className="mt-1.5 grid grid-cols-5 gap-1.5 sm:mt-2 sm:gap-2"
            >
              {TEAM_SIZES.map((size) => {
                const selected = config.teamSize === size;
                return (
                  <button
                    key={size}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    data-testid={`tug-size-${size}v${size}`}
                    onClick={() => onChangeConfig({...config, teamSize: size})}
                    className={`sdp-pressable flex min-h-[42px] touch-manipulation flex-col items-center justify-center rounded-xl border-2 px-1.5 text-xs font-extrabold tabular-nums transition-colors sm:min-h-[48px] sm:px-2 sm:text-sm phone-landscape:min-h-[36px]! phone-landscape:text-xs! ${
                      selected
                        ? 'border-[#1D6FE8] bg-[#1D6FE8] text-white'
                        : 'border-[#D2DAE4] bg-[#F8FAFC] text-[#0F1B2D] hover:border-[#93C5FD]'
                    }`}
                  >
                    <span>
                      {size}v{size}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3 Turn Modes */}
          <div className="border-t border-[#E2E8F0] pt-2.5 sm:pt-3 phone-landscape:pt-2!">
            <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2">
              <span className="text-xs font-extrabold text-[#0F1B2D] sm:text-sm">
                Mode Giliran Bermain
              </span>
              <span className="text-[11px] font-semibold text-[#5F6A7B] sm:text-xs">
                Sorotan peserta #1–#{config.teamSize} aktif otomatis
              </span>
            </div>

            <div
              role="radiogroup"
              aria-label="Pilih mode giliran bermain"
              className="mt-1.5 grid grid-cols-3 gap-1.5 sm:mt-2 sm:gap-2"
            >
              {TURN_MODE_OPTIONS.map((opt) => {
                const selected = config.turnMode === opt.value;
                const modeTooltipId =
                  opt.value === 'buzz'
                    ? 'lobby_mode_buzz'
                    : opt.value === 'teacher_select'
                      ? 'lobby_mode_teacher'
                      : 'lobby_mode_alternating';
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    data-testid={`tug-mode-${opt.value}`}
                    onClick={() =>
                      onChangeConfig({...config, turnMode: opt.value})
                    }
                    {...bindLongPress(modeTooltipId)}
                    className={`sdp-pressable flex min-h-[64px] touch-manipulation flex-col items-center justify-center gap-1 rounded-xl border-2 px-2 py-2 text-center transition-colors sm:min-h-[58px] sm:flex-row sm:justify-start sm:gap-2.5 sm:rounded-2xl sm:px-3 sm:text-left phone-landscape:min-h-[48px]! phone-landscape:flex-row! phone-landscape:gap-1.5! phone-landscape:px-2! phone-landscape:py-1.5! phone-landscape:text-left! ${
                      selected
                        ? 'border-[#1D6FE8] bg-[#EFF6FF] text-[#1D6FE8]'
                        : 'border-[#D2DAE4] bg-[#F8FAFC] text-[#0F1B2D] hover:border-[#93C5FD]'
                    }`}
                  >
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg sm:h-9 sm:w-9 sm:rounded-xl phone-landscape:h-7! phone-landscape:w-7! ${
                        selected
                          ? 'bg-[#1D6FE8] text-white'
                          : 'bg-white text-[#3D4756] ring-1 ring-[#D2DAE4]'
                      }`}
                    >
                      {opt.icon === 'alternating' ? (
                        <Repeat className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
                      ) : opt.icon === 'buzz' ? (
                        <Zap className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
                      ) : (
                        <Hand className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[11px] font-extrabold sm:text-sm phone-landscape:text-[11px]!">
                        {opt.label}
                      </span>
                      <span
                        className={`block truncate text-[10px] font-semibold sm:text-[11px] ${
                          selected ? 'text-[#1E40AF]' : 'text-[#5F6A7B]'
                        }`}
                      >
                        {opt.hint}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Right Column: Target Steps, Timer, & Slot 5 3-Atmosphere Selector */}
        <section className="flex flex-col justify-between gap-2.5 rounded-2xl border border-[#D2DAE4] bg-white p-3 sm:gap-3 sm:rounded-3xl sm:p-4.5 lg:col-span-5 phone-landscape:col-span-5! phone-landscape:gap-2! phone-landscape:rounded-2xl! phone-landscape:p-2.5!">
          {/* Target Steps (3 / 5 / 7) */}
          <div>
            <p className="text-xs font-extrabold text-[#0F1B2D] sm:text-sm">
              Target Langkah Menang
            </p>
            <div
              role="radiogroup"
              aria-label="Pilih target langkah menang"
              className="mt-1.5 grid grid-cols-3 gap-1.5 sm:mt-2 sm:gap-2"
            >
              {TARGET_OPTIONS.map((opt) => {
                const selected = config.targetSteps === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    data-testid={`tug-target-${opt.value}`}
                    onClick={() =>
                      onChangeConfig({...config, targetSteps: opt.value})
                    }
                    className={`sdp-pressable flex min-h-[46px] touch-manipulation flex-col items-center justify-center rounded-xl border-2 px-1.5 text-center transition-colors sm:min-h-[54px] sm:rounded-2xl sm:px-2 phone-landscape:min-h-[40px]! ${
                      selected
                        ? 'border-[#16A34A] bg-[#16A34A] text-white'
                        : 'border-[#D2DAE4] bg-[#F8FAFC] text-[#0F1B2D] hover:border-[#86EFAC]'
                    }`}
                  >
                    <span className="text-xs font-extrabold tabular-nums sm:text-sm phone-landscape:text-xs!">
                      {opt.label}
                    </span>
                    <span
                      className={`text-[10px] font-semibold sm:text-[11px] ${
                        selected ? 'text-white/90' : 'text-[#5F6A7B]'
                      }`}
                    >
                      {opt.hint}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Deterministic Question Timer */}
          <div className="border-t border-[#E2E8F0] pt-2.5 sm:pt-3 phone-landscape:pt-2!">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <span className="flex items-center gap-1.5 text-xs font-extrabold text-[#0F1B2D] sm:text-sm">
                <Clock className="h-4 w-4 text-[#16A34A]" aria-hidden="true" />
                <span>Timer per Soal</span>
              </span>
              <span
                data-testid="lobby-timer-recommendation"
                className="text-[11px] font-bold text-[#16A34A]"
              >
                {isPhaseA
                  ? 'Fase A: disarankan Nonaktif'
                  : `Fase ${activePack?.phase ?? 'B'}: disarankan 15 dtk`}
              </span>
            </div>

            <div
              role="radiogroup"
              aria-label="Pilih durasi timer per soal"
              className="mt-1.5 grid grid-cols-4 gap-1.5 sm:mt-2"
            >
              {TIMER_OPTIONS.map((opt) => {
                const selected = config.timerSeconds === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    data-testid={`tug-timer-${opt.value}`}
                    onClick={() =>
                      onChangeConfig({...config, timerSeconds: opt.value})
                    }
                    className={`sdp-pressable flex min-h-[42px] touch-manipulation items-center justify-center rounded-xl border-2 px-1.5 text-xs font-extrabold tabular-nums transition-colors sm:min-h-[48px] sm:px-2 phone-landscape:min-h-[36px]! phone-landscape:text-[11px]! ${
                      selected
                        ? 'border-[#16A34A] bg-[#16A34A] text-white'
                        : 'border-[#D2DAE4] bg-[#F8FAFC] text-[#0F1B2D] hover:border-[#86EFAC]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Slot 5 Visual 3-Atmosphere Selector (Siang Cerah | Sore Emas | Stadion Malam) */}
          <div className="border-t border-[#E2E8F0] pt-2.5 sm:pt-3 phone-landscape:pt-2!">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-extrabold text-[#0F1B2D] sm:text-sm">
                Atmosfer Stadion
              </p>
              <span className="text-[11px] font-semibold text-[#5F6A7B]">
                Tersimpan otomatis
              </span>
            </div>
            <div
              role="radiogroup"
              aria-label="Pilih atmosfer pencahayaan stadion"
              className="mt-1.5 grid grid-cols-3 gap-1.5 sm:mt-2 sm:gap-2"
            >
              {STADIUM_ATMOSPHERE_IDS.map((atmId) => {
                const item = STADIUM_ATMOSPHERE_PRESETS[atmId];
                const selected = atmosphere === atmId;
                return (
                  <button
                    key={atmId}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    data-testid={`lobby-atmosphere-${atmId}`}
                    onClick={() => onSelectAtmosphere(atmId)}
                    className={`sdp-pressable flex touch-manipulation flex-col overflow-hidden rounded-xl border-2 text-left transition-colors sm:rounded-2xl ${
                      selected
                        ? 'border-[#1D6FE8] ring-2 ring-[#1D6FE8]/25'
                        : 'border-[#D2DAE4] hover:border-[#93C5FD]'
                    }`}
                  >
                    <div
                      className="flex h-7 w-full items-center justify-between px-2 sm:h-9 phone-landscape:h-6!"
                      style={{
                        background: `linear-gradient(180deg, ${item.skyTopCss} 0%, ${item.skyBottomCss} 62%, ${item.turfLightCss} 62%, ${item.turfDarkCss} 100%)`,
                      }}
                    >
                      <span
                        className="flex h-5 w-5 items-center justify-center rounded-md bg-white/90 shadow-xs"
                        style={{color: item.badgeText}}
                      >
                        {atmId === 'malam' ? (
                          <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : atmId === 'sore' ? (
                          <Sunset className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <Sun className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                      </span>
                    </div>
                    <div className="bg-white px-2 py-1 sm:py-1.5">
                      <span className="block truncate text-[11px] font-extrabold text-[#0F1B2D] sm:text-xs">
                        {item.shortLabel}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      </div>
      </div>

      {/* Pinned Instant-Start Footer Row (Always 1 tap away on HP Portrait & Landscape) */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-[#CBD5E1] bg-white px-3 py-2 shadow-sm sm:gap-3 sm:border sm:border-[#D2DAE4] sm:px-5 sm:py-2.5 sm:shadow-none phone-landscape:gap-2! phone-landscape:rounded-xl! phone-landscape:px-3! phone-landscape:py-1.5!">
        <p className="hidden max-w-2xl text-xs font-semibold text-[#5F6A7B] sm:block sm:text-sm phone-landscape:block! phone-landscape:max-w-md! phone-landscape:text-[11px]!">
          {ruleSummary}
        </p>

        <div className="flex w-full items-center justify-between gap-2 sm:w-auto phone-landscape:w-auto!">
          <div className="min-w-0 sm:hidden phone-landscape:hidden!">
            <p className="truncate text-[11px] font-extrabold text-[#0F1B2D] tabular-nums">
              {config.teamSize}v{config.teamSize} · {config.targetSteps} Langkah ·{' '}
              {config.timerSeconds > 0 ? `${config.timerSeconds} dtk` : 'Tanpa Timer'}
            </p>
            <p className="truncate text-[10px] font-semibold text-[#5F6A7B]">
              {config.turnMode === 'buzz'
                ? 'Mode Rebutan'
                : config.turnMode === 'teacher_select'
                  ? 'Guru Memilih'
                  : 'Mode Bergantian'}
            </p>
          </div>

          <button
            type="button"
            data-testid="tug-start-game-btn"
            data-start="true"
            disabled={!canStart}
            onClick={onStartGame}
            className={`sdp-pressable inline-flex shrink-0 touch-manipulation items-center justify-center gap-2 rounded-2xl bg-[#16A34A] px-5 text-sm font-extrabold text-white shadow-sm hover:bg-[#15803D] disabled:cursor-not-allowed disabled:bg-[#CBD5E1] disabled:text-[#64748B] whitespace-nowrap sm:gap-3 sm:px-8 sm:text-lg phone-landscape:min-h-[40px]! phone-landscape:rounded-xl! phone-landscape:px-5! phone-landscape:text-sm! ${
              childTouchZone
                ? 'min-h-[50px] sm:min-h-[64px]'
                : 'min-h-[46px] sm:min-h-[58px]'
            }`}
          >
            {!isLicensedOffline ? (
              <Lock className="h-4 w-4 shrink-0 sm:h-5 sm:w-5" aria-hidden="true" />
            ) : (
              <Play
                className="h-4 w-4 shrink-0 fill-current sm:h-6 sm:w-6"
                aria-hidden="true"
              />
            )}
            <span>Mulai Bermain</span>
          </button>
        </div>
      </div>

      <TugTouchTooltipBanner
        tooltip={activeTooltip}
        onDismiss={dismissTooltip}
      />
      <TugQuickGuideModal
        open={quickGuideOpen}
        onClose={() => setQuickGuideOpen(false)}
      />
    </div>
  );
};
