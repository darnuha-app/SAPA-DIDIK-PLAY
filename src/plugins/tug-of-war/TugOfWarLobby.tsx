import React, {useEffect} from 'react';
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  Clock,
  Hand,
  Moon,
  Play,
  Plus,
  Repeat,
  Sparkles,
  Sun,
  Sunset,
  Users,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import type {
  EducationPhase,
  QuestionPackRecord,
} from '../../core/storage/schema';
import {
  STADIUM_ATMOSPHERE_PRESETS,
  type StadiumAtmosphereId,
} from './stadium3dCamera';
import {LeftTeamCrest, RightTeamCrest} from './TeamCrests';
import {
  MAX_TEAM_NAME_LENGTH,
  type DifficultyFilter,
  type TargetSteps,
  type TeamSize,
  type TimerSeconds,
  type TugConfig,
  type TurnMode,
} from './engine';

interface TugOfWarLobbyProps {
  activePack: QuestionPackRecord | null;
  availablePacks?: QuestionPackRecord[];
  onSelectPack?: (packId: string) => void;
  onCreateNewPack?: () => void;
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
  atmosphere?: StadiumAtmosphereId;
  onCycleAtmosphere?: () => void;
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

const DIFFICULTY_OPTIONS: ReadonlyArray<{
  value: DifficultyFilter;
  label: string;
}> = [
  {value: 'pack', label: 'Ikuti Paket'},
  {value: 'mudah', label: 'Mudah'},
  {value: 'sedang', label: 'Sedang'},
  {value: 'menantang', label: 'Menantang'},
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
    hint: '2 Panel Bersama',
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

export {LeftTeamCrest, RightTeamCrest};

/**
 * Quick 5-10 Second Classroom Pre-Game Lobby for Game 01: Tarik Tambang Edukasi.
 * Supports all 3 Turn Modes (Bergantian, Rebutan 2-Panel, Guru Memilih),
 * deterministic Question Timer (0/10/15/20s), and KaTeX Corrective Explanation toggle.
 */
export const TugOfWarLobby: React.FC<TugOfWarLobbyProps> = ({
  activePack,
  availablePacks = [],
  onSelectPack,
  onCreateNewPack,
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
  atmosphere = 'siang',
  onCycleAtmosphere,
  onStartGame,
  onExitToHub,
}) => {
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
      if (!canStart) return;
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
  }, [canStart, onStartGame]);

  if (!loadingQuestions && (!activePack || playableCount === 0)) {
    return (
      <div
        data-testid="tug-incompatible-pack"
        className="flex min-h-0 flex-1 items-center justify-center p-4"
      >
        <section className="w-full max-w-xl rounded-3xl border-2 border-[#FDE68A] bg-white p-7 text-center shadow-xs">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#FEF7E6] text-[#B45309]">
            <AlertCircle className="h-9 w-9" aria-hidden="true" />
          </div>
          <h2 className="font-display mt-4 text-2xl font-extrabold text-[#151B26]">
            {skippedMultiSelectCount > 0
              ? 'Paket Ini Khusus PG Kompleks (Multi-Centang)'
              : 'Paket Soal Belum Cocok untuk Tarik Tambang'}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#3D4756]">
            {activePack
              ? skippedMultiSelectCount > 0
                ? `Paket "${cleanPackTitle(activePack.title)}" berisi ${skippedMultiSelectCount} soal Pilihan Ganda Kompleks (multi-centang) yang disiapkan untuk game simulasi TKA / multi-centang. Tarik Tambang Edukasi hanya memainkan Pilihan Ganda tunggal atau Benar / Salah. Pilih paket lain di bawah atau buat paket soal baru.`
                : `Paket "${cleanPackTitle(activePack.title)}" belum memiliki soal Pilihan Ganda atau Benar / Salah. Pilih paket lain di bawah atau buat paket soal baru.`
              : 'Belum ada paket soal aktif yang dipilih. Pilih paket di bawah atau buat paket soal baru.'}
          </p>

          {selectablePacks.length > 0 && onSelectPack && (
            <div className="mt-5 text-left">
              <label
                htmlFor="tug-incompatible-pack-select"
                className="block text-xs font-bold text-[#3D4756]"
              >
                Pilih Paket Soal yang Cocok
              </label>
              <select
                id="tug-incompatible-pack-select"
                data-testid="lobby-pack-select"
                value={activePack?.id ?? ''}
                onChange={(e) => onSelectPack(e.target.value)}
                className="mt-1.5 min-h-[48px] w-full rounded-xl border-2 border-[#C7D7FE] bg-[#F8FAFC] px-3.5 text-sm font-bold text-[#151B26]"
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

          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            {onCreateNewPack && (
              <button
                type="button"
                data-testid="lobby-create-pack-btn"
                onClick={onCreateNewPack}
                className="sdp-pressable inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-[#1B4FD8] px-5 text-sm font-extrabold text-white hover:bg-[#163FB0]"
              >
                <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Buat Paket Soal Baru</span>
              </button>
            )}
            {onExitToHub && (
              <button
                type="button"
                data-testid="tug-back-to-hub-btn"
                onClick={onExitToHub}
                className="sdp-pressable inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border border-[#D2DAE4] bg-white px-5 text-sm font-bold text-[#151B26] hover:bg-[#F3F1EB]"
              >
                <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Kembali</span>
              </button>
            )}
          </div>
        </section>
      </div>
    );
  }

  const ruleSummary =
    config.turnMode === 'buzz'
      ? 'Mode Rebutan: Kedua regu menjawab bersamaan dari panel kiri & kanan · Jawaban pertama yang masuk dikunci otomatis.'
      : config.turnMode === 'teacher_select'
        ? 'Mode Guru Memilih: Guru menunjuk regu penjawab di setiap soal sebelum tombol jawaban terbuka.'
        : 'Aturan adil: Jawaban benar menarik tali 1 langkah · Jawaban salah tidak menguntungkan lawan.';

  return (
    <div
      data-testid="tug-lobby"
      className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto lg:justify-between phone-landscape:gap-1.5!"
    >
      {/* Compact Pack Selector & Quick Controls Strip */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#DFDCD4] bg-white px-3.5 py-2 sm:px-4 phone-landscape:gap-1.5! phone-landscape:rounded-xl! phone-landscape:px-2.5! phone-landscape:py-1.5!">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#ECFDF5] text-2xl">
            <span aria-hidden="true">🪢</span>
          </div>

          {selectablePacks.length > 0 && onSelectPack ? (
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
              <div className="min-w-[200px] max-w-md flex-1">
                <label
                  htmlFor="tug-lobby-pack-select"
                  className="block text-[11px] font-bold text-[#5F6A7B]"
                >
                  Paket Soal Aktif (
                  {loadingQuestions
                    ? 'memuat...'
                    : `${playableCount} soal siap${skippedMultiSelectCount > 0 ? ` · ${skippedMultiSelectCount} PG Kompleks dilewati` : ''}`}
                  )
                </label>
                <select
                  id="tug-lobby-pack-select"
                  data-testid="lobby-pack-select"
                  value={activePack?.id ?? ''}
                  onChange={(e) => onSelectPack(e.target.value)}
                  className="mt-0.5 min-h-[40px] w-full rounded-xl border border-[#C7D7FE] bg-[#F8FAFC] px-3 text-xs font-extrabold text-[#151B26] focus:border-[#1B4FD8] focus:outline-none sm:text-sm"
                >
                  {selectablePacks.map((pack) => (
                    <option key={pack.id} value={pack.id}>
                      {cleanPackTitle(pack.title)} · {FRIENDLY_PHASE[pack.phase]} ·{' '}
                      {pack.itemCount} soal
                    </option>
                  ))}
                </select>
              </div>

              {onCreateNewPack && (
                <button
                  type="button"
                  data-testid="lobby-create-pack-btn"
                  onClick={onCreateNewPack}
                  className="sdp-pressable mt-3.5 inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border border-[#C7D7FE] bg-[#EEF3FF] px-3 text-xs font-extrabold text-[#1B4FD8] hover:bg-[#E0E9FF] whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Buat Paket Baru</span>
                </button>
              )}
            </div>
          ) : (
            <div className="min-w-0">
              <h2 className="font-display truncate text-base font-extrabold text-[#151B26] sm:text-lg">
                Persiapan Cepat · Tarik Tambang Edukasi
              </h2>
              <p className="truncate text-xs font-semibold text-[#5F6A7B]">
                {loadingQuestions
                  ? 'Memuat daftar soal dari paket aktif...'
                  : `${cleanPackTitle(activePack?.title ?? '')} · ${activePack ? FRIENDLY_PHASE[activePack.phase] : '-'} · ${playableCount} soal siap dimainkan`}
              </p>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          {onCycleAtmosphere && (
            <button
              type="button"
              data-testid="lobby-atmosphere-btn"
              onClick={onCycleAtmosphere}
              title={`Ganti Suasana Stadion (Saat ini: ${atmospherePreset.label})`}
              className={`sdp-pressable inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border-2 px-2.5 text-xs font-extrabold whitespace-nowrap sm:min-h-[48px] sm:px-3 sm:text-sm ${
                atmosphere === 'malam'
                  ? 'border-[#1E3A8A] bg-[#0F172A] text-[#E0F2FE]'
                  : atmosphere === 'sore'
                    ? 'border-[#F59E0B] bg-[#FFFBEB] text-[#B45309]'
                    : 'border-[#7DD3FC] bg-[#F0F9FF] text-[#0369A1]'
              }`}
            >
              {atmosphere === 'malam' ? (
                <Moon className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : atmosphere === 'sore' ? (
                <Sunset className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <Sun className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span>Stadion: {atmospherePreset.shortLabel}</span>
            </button>
          )}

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
            className={`sdp-pressable inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border-2 px-2.5 text-xs font-extrabold whitespace-nowrap sm:min-h-[48px] sm:px-3 sm:text-sm ${
              config.showExplanation
                ? 'border-[#0F766E] bg-[#F0FDFA] text-[#0F766E]'
                : 'border-[#D2DAE4] bg-[#F8FAFC] text-[#5F6A7B] hover:bg-[#E8EEF5]'
            }`}
          >
            <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {config.showExplanation
                ? 'Pembahasan: Aktif'
                : 'Pembahasan: Nonaktif'}
            </span>
          </button>

          <button
            type="button"
            data-testid="lobby-reduce-motion-btn"
            aria-pressed={reducedMotion}
            onClick={onToggleReducedMotion}
            className={`sdp-pressable inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border-2 px-2.5 text-xs font-extrabold whitespace-nowrap sm:min-h-[48px] sm:px-3 sm:text-sm ${
              reducedMotion
                ? 'border-[#1B4FD8] bg-[#EEF3FF] text-[#1B4FD8]'
                : 'border-[#D2DAE4] bg-[#F8FAFC] text-[#151B26] hover:bg-[#E8EEF5]'
            }`}
          >
            <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {reducedMotion ? 'Animasi: Hemat' : 'Kurangi Animasi'}
            </span>
          </button>

          <button
            type="button"
            data-testid="lobby-sfx-mute-btn"
            aria-pressed={sfxMuted}
            onClick={onToggleSfxMute}
            className={`sdp-pressable inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border-2 px-2.5 text-xs font-extrabold whitespace-nowrap sm:min-h-[48px] sm:px-3 sm:text-sm ${
              sfxMuted
                ? 'border-[#FDE68A] bg-[#FEF7E6] text-[#92400E]'
                : 'border-[#D2DAE4] bg-[#F8FAFC] text-[#151B26] hover:bg-[#E8EEF5]'
            }`}
          >
            {sfxMuted ? (
              <VolumeX className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <Volume2 className="h-4 w-4 shrink-0 text-[#0F766E]" aria-hidden="true" />
            )}
            <span>{sfxMuted ? 'Suara: Bisu' : 'Suara: Aktif'}</span>
          </button>
        </div>
      </div>

      {/* Main 2-Column Compact Setup Grid */}
      <div className="grid shrink-0 grid-cols-1 gap-2.5 lg:min-h-0 lg:flex-1 lg:grid-cols-12 phone-landscape:grid-cols-12! phone-landscape:gap-2!">
        {/* Left: Teams, Formation 3v3..7v7, and 3 Turn Modes */}
        <section className="flex flex-col justify-between gap-2.5 rounded-3xl border border-[#D2DAE4] bg-white p-3.5 sm:p-4 lg:col-span-7 phone-landscape:col-span-7! phone-landscape:gap-2! phone-landscape:rounded-2xl! phone-landscape:p-2.5!">
          <div>
            <p className="text-xs font-bold text-[#5F6A7B]">
              Nama &amp; Identitas Kedua Regu (Opsional, maks. 16 huruf)
            </p>
            <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {/* Left Team (Merah + Tiger Crest) */}
              <div className="rounded-2xl border-2 border-[#FECACA] bg-[#FEF2F2]/70 p-3">
                <label
                  htmlFor="tug-left-team-input"
                  className="flex items-center gap-2 text-xs font-extrabold text-[#B91C1C]"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-white ring-1 ring-[#FECACA]">
                    <LeftTeamCrest className="h-6 w-6" />
                  </span>
                  <span>Regu Kiri · Harimau Merah</span>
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
                  className="mt-1.5 min-h-[46px] w-full rounded-xl border-2 border-[#FCA5A5] bg-white px-3 text-base font-extrabold text-[#151B26] focus:border-[#DC2626] focus:outline-none"
                />
              </div>

              {/* Right Team (Biru + Eagle Crest) */}
              <div className="rounded-2xl border-2 border-[#BFDBFE] bg-[#EFF6FF]/70 p-3">
                <label
                  htmlFor="tug-right-team-input"
                  className="flex items-center gap-2 text-xs font-extrabold text-[#1D4ED8]"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-white ring-1 ring-[#BFDBFE]">
                    <RightTeamCrest className="h-6 w-6" />
                  </span>
                  <span>Regu Kanan · Elang Biru</span>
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
                  className="mt-1.5 min-h-[46px] w-full rounded-xl border-2 border-[#93C5FD] bg-white px-3 text-base font-extrabold text-[#151B26] focus:border-[#1D4ED8] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Team Size Selector (3v3..7v7) */}
          <div className="border-t border-[#E2E8F0] pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-sm font-extrabold text-[#151B26]">
                <Users className="h-4 w-4 text-[#1B4FD8]" aria-hidden="true" />
                <span>Jumlah Anggota per Tim</span>
              </span>
              <span className="text-xs font-semibold text-[#5F6A7B] tabular-nums">
                {config.teamSize} siswa Merah vs {config.teamSize} siswa Biru
              </span>
            </div>

            <div
              role="radiogroup"
              aria-label="Pilih jumlah anggota per tim"
              className="mt-2 grid grid-cols-5 gap-2"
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
                    className={`sdp-pressable flex min-h-[48px] flex-col items-center justify-center rounded-xl border-2 px-2 text-sm font-extrabold tabular-nums transition-colors ${
                      selected
                        ? 'border-[#1B4FD8] bg-[#1B4FD8] text-white'
                        : 'border-[#D2DAE4] bg-[#F8FAFC] text-[#151B26] hover:border-[#93C5FD]'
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

          {/* 3 Turn Modes (Bergantian | Rebutan 2-Panel | Guru Memilih) */}
          <div className="border-t border-[#E2E8F0] pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-extrabold text-[#151B26]">
                Mode Giliran Bermain
              </span>
              <span className="text-xs font-semibold text-[#5F6A7B]">
                Sorotan peserta #1–#{config.teamSize} aktif otomatis
              </span>
            </div>

            <div
              role="radiogroup"
              aria-label="Pilih mode giliran bermain"
              className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3"
            >
              {TURN_MODE_OPTIONS.map((opt) => {
                const selected = config.turnMode === opt.value;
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
                    className={`sdp-pressable flex min-h-[58px] items-center gap-2.5 rounded-2xl border-2 px-3 py-2 text-left transition-colors ${
                      selected
                        ? 'border-[#1B4FD8] bg-[#EEF3FF] text-[#1B4FD8]'
                        : 'border-[#D2DAE4] bg-[#F8FAFC] text-[#151B26] hover:border-[#93C5FD]'
                    }`}
                  >
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                        selected
                          ? 'bg-[#1B4FD8] text-white'
                          : 'bg-white text-[#3D4756] ring-1 ring-[#D2DAE4]'
                      }`}
                    >
                      {opt.icon === 'alternating' ? (
                        <Repeat className="h-4 w-4" aria-hidden="true" />
                      ) : opt.icon === 'buzz' ? (
                        <Zap className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Hand className="h-4 w-4" aria-hidden="true" />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-extrabold sm:text-sm">
                        {opt.label}
                      </span>
                      <span
                        className={`block truncate text-[11px] font-semibold ${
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

        {/* Right: Target Steps, Question Timer, & Difficulty */}
        <section className="flex flex-col justify-between gap-2.5 rounded-3xl border border-[#D2DAE4] bg-white p-3.5 sm:p-4 lg:col-span-5 phone-landscape:col-span-5! phone-landscape:gap-2! phone-landscape:rounded-2xl! phone-landscape:p-2.5!">
          {/* Target Steps (T = 3, 5, 7) */}
          <div>
            <p className="text-sm font-extrabold text-[#151B26]">
              Target Langkah Menang
            </p>
            <div
              role="radiogroup"
              aria-label="Pilih target langkah menang"
              className="mt-2 grid grid-cols-3 gap-2"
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
                    className={`sdp-pressable flex min-h-[54px] flex-col items-center justify-center rounded-2xl border-2 px-2 text-center transition-colors ${
                      selected
                        ? 'border-[#0F766E] bg-[#0F766E] text-white'
                        : 'border-[#D2DAE4] bg-[#F8FAFC] text-[#151B26] hover:border-[#5EEAD4]'
                    }`}
                  >
                    <span className="text-sm font-extrabold tabular-nums">
                      {opt.label}
                    </span>
                    <span
                      className={`text-[11px] font-semibold ${
                        selected ? 'text-white/85' : 'text-[#5F6A7B]'
                      }`}
                    >
                      {opt.hint}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Deterministic Question Timer (Nonaktif | 10s | 15s | 20s) */}
          <div className="border-t border-[#E2E8F0] pt-3">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <span className="flex items-center gap-1.5 text-sm font-extrabold text-[#151B26]">
                <Clock className="h-4 w-4 text-[#0F766E]" aria-hidden="true" />
                <span>Timer per Soal</span>
              </span>
              <span
                data-testid="lobby-timer-recommendation"
                className="text-[11px] font-bold text-[#0F766E]"
              >
                {isPhaseA
                  ? 'Fase A: disarankan Nonaktif'
                  : `Fase ${activePack?.phase ?? 'B'}: disarankan 15 dtk`}
              </span>
            </div>

            <div
              role="radiogroup"
              aria-label="Pilih durasi timer per soal"
              className="mt-2 grid grid-cols-4 gap-1.5"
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
                    className={`sdp-pressable flex min-h-[48px] items-center justify-center rounded-xl border-2 px-2 text-xs font-extrabold tabular-nums transition-colors ${
                      selected
                        ? 'border-[#0F766E] bg-[#0F766E] text-white'
                        : 'border-[#D2DAE4] bg-[#F8FAFC] text-[#151B26] hover:border-[#5EEAD4]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Difficulty Filter */}
          <div className="border-t border-[#E2E8F0] pt-3">
            <p className="text-sm font-extrabold text-[#151B26]">
              Tingkat Soal
            </p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {DIFFICULTY_OPTIONS.map((opt) => {
                const selected = config.difficulty === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={selected}
                    onClick={() =>
                      onChangeConfig({...config, difficulty: opt.value})
                    }
                    className={`sdp-pressable min-h-[44px] rounded-xl border-2 px-3 text-xs font-extrabold transition-colors ${
                      selected
                        ? 'border-[#0F1B2D] bg-[#0F1B2D] text-white'
                        : 'border-[#D2DAE4] bg-[#F8FAFC] text-[#3D4756] hover:bg-[#E8EEF5]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      </div>

      {/* Primary Instant-Start Footer Row (<= 2 taps from Hub!) */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[#D2DAE4] bg-white px-4 py-2 sm:px-5 phone-landscape:gap-2! phone-landscape:rounded-xl! phone-landscape:px-3! phone-landscape:py-1.5!">
        <p className="max-w-2xl text-xs font-semibold text-[#5F6A7B] sm:text-sm phone-landscape:max-w-md! phone-landscape:text-[11px]!">
          {ruleSummary}
        </p>

        <button
          type="button"
          data-testid="tug-start-game-btn"
          data-start="true"
          disabled={!canStart}
          onClick={onStartGame}
          className={`sdp-pressable inline-flex w-full items-center justify-center gap-3 rounded-2xl bg-[#15803D] px-8 text-base font-extrabold text-white shadow-sm hover:bg-[#166534] disabled:cursor-not-allowed disabled:bg-[#CBD5E1] disabled:text-[#64748B] whitespace-nowrap sm:w-auto sm:text-lg phone-landscape:min-h-[42px]! phone-landscape:w-auto! phone-landscape:rounded-xl! phone-landscape:px-5! phone-landscape:text-sm! ${
            childTouchZone ? 'min-h-[56px] sm:min-h-[64px]' : 'min-h-[52px] sm:min-h-[58px]'
          }`}
        >
          <Play className="h-5 w-5 shrink-0 fill-current sm:h-6 sm:w-6" aria-hidden="true" />
          <span>Mulai Bermain</span>
        </button>
      </div>
    </div>
  );
};
