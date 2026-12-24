import React, {useEffect} from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Compass,
  FolderOpen,
  Keyboard,
  Mountain,
  Play,
  ShieldCheck,
  User,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {PHASE_LABELS, type EducationPhase, type QuestionPackRecord} from '../../sdk';
import {
  DEFAULT_MILLIONAIRE_TEAM_NAMES,
  LADDER_SIZE_OPTIONS,
  TIMER_SECONDS_OPTIONS,
  buildMountainLadder,
  formatAltitudeMdpl,
  type ConfirmationMode,
  type LadderSizePreset,
  type MillionaireConfig,
  type MillionairePlayMode,
  type MillionaireTimerOption,
} from './engine';
import {IconTooltipButton} from './IconTooltipButton';

interface MillionaireLobbyProps {
  activePack: QuestionPackRecord | null;
  availablePacks?: QuestionPackRecord[];
  onSelectPack?: (packId: string) => void;
  onCreateNewPack?: () => void;
  playableQuestionCount: number;
  skippedMultiSelectCount?: number;
  loadingQuestions: boolean;
  config: MillionaireConfig;
  sfxEnabled: boolean;
  onToggleSfx: () => void;
  onChangeConfig: (next: MillionaireConfig) => void;
  onStartGame: () => void;
  onExitToHub?: () => void;
}

const FRIENDLY_PHASE: Record<EducationPhase, string> = {
  A: 'Kls 1–2 SD',
  B: 'Kls 3–4 SD',
  C: 'Kls 5–6 SD',
  D: 'SMP',
  E: 'SMA E',
  F: 'SMA F',
};

function cleanPackTitle(title: string): string {
  return title.replace(/\s*\(Fase\s+[A-F]\)\s*$/i, '').trim() || title;
}

/**
 * Quick 5–10 Second Pre-Game Lobby for Game 03: Puncak Juara Ilmu (`millionaire_quiz`).
 * Supports Solo & Tim Kelas (2 Regu Estafet), icon+tooltip utility controls,
 * and omits "Buat Paket Baru" so preparation stays clean in Guru/Admin.
 */
export const MillionaireLobby: React.FC<MillionaireLobbyProps> = ({
  activePack,
  availablePacks = [],
  onSelectPack,
  onCreateNewPack: _onCreateNewPack,
  playableQuestionCount,
  skippedMultiSelectCount = 0,
  loadingQuestions,
  config,
  sfxEnabled,
  onToggleSfx,
  onChangeConfig,
  onStartGame,
  onExitToHub,
}) => {
  const compatiblePacks = availablePacks.filter(
    (pack) =>
      pack.supportedTypes.includes('pilihan_ganda') ||
      pack.supportedTypes.includes('boolean'),
  );
  const selectablePacks =
    compatiblePacks.length > 0 ? compatiblePacks : availablePacks;

  const canStart =
    !loadingQuestions && Boolean(activePack) && playableQuestionCount > 0;

  const playMode: MillionairePlayMode =
    config.playMode === 'local_teams' ? 'local_teams' : 'solo';
  const teamNames: [string, string] = [
    config.teamNames?.[0] ?? DEFAULT_MILLIONAIRE_TEAM_NAMES[0],
    config.teamNames?.[1] ?? DEFAULT_MILLIONAIRE_TEAM_NAMES[1],
  ];

  const previewLadder = buildMountainLadder(
    config.requestedLadderSize,
    playableQuestionCount,
  );
  const safeHavenLevels = previewLadder
    .filter((r) => r.isSafeHaven)
    .map((r) => `Pos ${r.level}`);
  const isAutoAdapted =
    playableQuestionCount > 0 &&
    playableQuestionCount < config.requestedLadderSize;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!canStart) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.tagName === 'BUTTON')
      ) {
        return;
      }
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onStartGame();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [canStart, onStartGame]);

  // Empty / Incompatible Pack Guard (Never starts with 0 compatible questions)
  if (!loadingQuestions && (!activePack || playableQuestionCount === 0)) {
    return (
      <div
        data-testid="mq-incompatible-pack"
        className="flex min-h-0 flex-1 items-center justify-center overflow-y-auto rounded-3xl bg-[#0B1324] p-4 text-white"
      >
        <section className="w-full max-w-xl rounded-3xl border-2 border-[#3B5B8C] bg-[#101E38] p-6 text-center shadow-lg sm:p-8 phone-landscape:p-4!">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#2D220D] text-[#FBBF24] phone-landscape:h-11! phone-landscape:w-11!">
            <AlertCircle className="h-9 w-9 phone-landscape:h-6! phone-landscape:w-6!" aria-hidden="true" />
          </div>
          <h2 className="font-display mt-4 text-xl font-extrabold text-white sm:text-2xl phone-landscape:mt-2! phone-landscape:text-lg!">
            {skippedMultiSelectCount > 0
              ? 'Paket Ini Khusus PG Kompleks (Multi-Centang)'
              : 'Paket Soal Belum Siap untuk Pendakian'}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#CBD5E1] phone-landscape:mt-1! phone-landscape:text-xs!">
            {activePack
              ? skippedMultiSelectCount > 0
                ? `Paket "${cleanPackTitle(activePack.title)}" berisi ${skippedMultiSelectCount} soal Pilihan Ganda Kompleks (multi-centang). Puncak Juara Ilmu memainkan Pilihan Ganda tunggal atau Benar/Salah. Pilih paket lain di bawah untuk memulai.`
                : `Paket "${cleanPackTitle(activePack.title)}" belum memiliki soal Pilihan Ganda atau Benar/Salah. Pilih paket lain di bawah untuk memulai.`
              : 'Belum ada paket soal aktif yang dipilih. Pilih paket berisi soal Pilihan Ganda atau Benar/Salah di bawah.'}
          </p>

          {selectablePacks.length > 0 && onSelectPack && (
            <div className="mt-5 text-left phone-landscape:mt-3!">
              <label
                htmlFor="mq-incompatible-pack-select"
                className="block text-xs font-bold text-[#93C5FD]"
              >
                Pilih Paket Soal yang Tersedia
              </label>
              <select
                id="mq-incompatible-pack-select"
                data-testid="lobby-pack-select"
                value={activePack?.id ?? ''}
                onChange={(e) => onSelectPack(e.target.value)}
                className="mt-1.5 min-h-[48px] w-full rounded-xl border-2 border-[#3B5B8C] bg-[#0B152A] px-3.5 text-sm font-bold text-white"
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
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3 phone-landscape:mt-3!">
              <button
                type="button"
                data-testid="mq-back-to-hub-btn"
                onClick={onExitToHub}
                className="sdp-pressable inline-flex min-h-[50px] items-center justify-center gap-2 rounded-2xl border-2 border-[#3B5B8C] bg-[#15284A] px-5 text-sm font-bold text-white hover:bg-[#1E3A66] phone-landscape:min-h-[40px]!"
              >
                <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Kembali ke Beranda</span>
              </button>
            </div>
          )}
        </section>
      </div>
    );
  }

  return (
    <div
      data-testid="mq-lobby"
      className="relative flex min-h-0 flex-1 flex-col items-center justify-start overflow-y-auto rounded-3xl bg-gradient-to-b from-[#0A1326] via-[#112240] to-[#172E54] px-3 py-3 text-white sm:justify-center sm:px-6 sm:py-5 phone-landscape:justify-start! phone-landscape:rounded-2xl! phone-landscape:px-3! phone-landscape:py-2!"
    >
      {/* Subtle Mountain Dusk Ridge Silhouette Background */}
      <svg
        viewBox="0 0 1200 220"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-28 w-full opacity-35 sm:h-44 phone-landscape:h-20!"
      >
        <polygon points="0,220 180,88 380,220" fill="#081020" />
        <polygon points="260,220 560,42 860,220" fill="#0B172E" />
        <polygon points="740,220 1010,76 1200,220" fill="#081020" />
      </svg>

      <div className="relative z-10 w-full max-w-4xl">
        {/* Crisp Mountain Summit Title Lockup (Compact on Phone Landscape) */}
        <div className="mb-3 flex flex-col items-center text-center sm:mb-4 phone-landscape:mb-2!">
          <div className="inline-flex items-center gap-3 rounded-2xl border-2 border-[#3B5B8C] bg-[#0F1B33] px-4 py-2 shadow-md sm:px-6 sm:py-2.5 phone-landscape:gap-2! phone-landscape:rounded-xl! phone-landscape:px-3! phone-landscape:py-1.5!">
            <svg
              width="34"
              height="34"
              viewBox="0 0 40 40"
              fill="none"
              aria-hidden="true"
              className="shrink-0 phone-landscape:h-7! phone-landscape:w-7!"
            >
              <rect width="40" height="40" rx="11" fill="#172A4D" />
              <polygon points="6,33 20,10 34,33" fill="#3B82F6" />
              <polygon points="20,10 15,19 20,17 25,19" fill="#F8FAFC" />
              <line x1="20" y1="10" x2="20" y2="4" stroke="#FBBF24" strokeWidth="2" />
              <polygon points="20,4 28,7 20,10" fill="#F59E0B" />
            </svg>
            <div className="text-left">
              <h2 className="font-display text-lg font-extrabold leading-tight tracking-tight text-white sm:text-2xl min-[1440px]:text-3xl! phone-landscape:text-base!">
                Puncak Juara Ilmu
              </h2>
              <p className="text-xs font-semibold text-[#BAE6FD] sm:text-sm phone-landscape:text-[11px]!">
                Ekspedisi Pengetahuan · Target {formatAltitudeMdpl(3676)}
              </p>
            </div>
          </div>
        </div>

        {/* Main High-Contrast Solid Setup Panel */}
        <section className="rounded-3xl border-2 border-[#334E7B] bg-[#0F1B33] p-3.5 shadow-xl sm:p-5 phone-landscape:rounded-2xl! phone-landscape:p-3!">
          {/* Row 1: Pack Selector + Icon-Tooltip SFX Toggle */}
          <div className="flex items-end gap-2.5 border-b border-[#23395D] pb-3.5 phone-landscape:pb-2.5!">
            <div className="min-w-0 flex-1">
              <label
                htmlFor="mq-lobby-pack-select"
                className="flex items-center gap-1.5 text-xs font-bold text-[#93C5FD]"
              >
                <FolderOpen className="h-4 w-4 shrink-0 text-[#FBBF24]" aria-hidden="true" />
                <span className="truncate">
                  Paket Soal (
                  {loadingQuestions
                    ? 'memuat...'
                    : `${playableQuestionCount} soal siap${skippedMultiSelectCount > 0 ? ` · ${skippedMultiSelectCount} PG Kompleks dilewati` : ''}`}
                  )
                </span>
              </label>

              {selectablePacks.length > 0 && onSelectPack ? (
                <select
                  id="mq-lobby-pack-select"
                  data-testid="lobby-pack-select"
                  value={activePack?.id ?? ''}
                  onChange={(e) => onSelectPack(e.target.value)}
                  className="mt-1.5 min-h-[46px] w-full rounded-2xl border-2 border-[#3B5B8C] bg-[#0A1326] px-3.5 text-sm font-extrabold text-white focus:border-[#F59E0B] focus:outline-none sm:text-base phone-landscape:mt-1! phone-landscape:min-h-[38px]! phone-landscape:rounded-xl! phone-landscape:text-xs!"
                >
                  {selectablePacks.map((pack) => (
                    <option key={pack.id} value={pack.id}>
                      {cleanPackTitle(pack.title)} · {FRIENDLY_PHASE[pack.phase]} ·{' '}
                      {pack.subject}
                    </option>
                  ))}
                </select>
              ) : (
                <p className="mt-1.5 rounded-2xl border border-[#2A3F66] bg-[#0A1326] px-4 py-2.5 text-sm font-extrabold text-white">
                  {activePack
                    ? `${cleanPackTitle(activePack.title)} · ${PHASE_LABELS[activePack.phase]}`
                    : 'Memuat paket soal...'}
                </p>
              )}
            </div>

            <IconTooltipButton
              data-testid="mq-lobby-sfx-toggle"
              aria-label={sfxEnabled ? 'Matikan efek suara' : 'Aktifkan efek suara'}
              aria-pressed={sfxEnabled}
              tooltip={sfxEnabled ? 'Efek Suara: Aktif' : 'Efek Suara: Bisu'}
              tooltipAlign="right"
              tooltipPlacement="bottom"
              onClick={onToggleSfx}
              className={`sdp-pressable flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-2xl border-2 transition-colors phone-landscape:h-[38px]! phone-landscape:w-[38px]! phone-landscape:rounded-xl! ${
                sfxEnabled
                  ? 'border-[#34D399] bg-[#0A2922] text-[#34D399] hover:bg-[#113D33]'
                  : 'border-[#334155] bg-[#0B152A] text-[#94A3B8] hover:border-[#4B6CA3]'
              }`}
            >
              {sfxEnabled ? (
                <Volume2 className="h-5 w-5 phone-landscape:h-4! phone-landscape:w-4!" aria-hidden="true" />
              ) : (
                <VolumeX className="h-5 w-5 phone-landscape:h-4! phone-landscape:w-4!" aria-hidden="true" />
              )}
            </IconTooltipButton>
          </div>

          {/* Row 2: Mode Bermain (Solo vs Tim Kelas) + Optional Team Names */}
          <div className="mt-3 rounded-2xl border border-[#2A3F66] bg-[#132342] p-3 phone-landscape:mt-2! phone-landscape:p-2.5!">
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-sm font-extrabold text-white phone-landscape:text-xs!">
                  <Users className="h-4 w-4 text-[#60A5FA]" aria-hidden="true" />
                  <span>Mode Bermain</span>
                </span>
                <span className="text-xs font-semibold text-[#93C5FD] sm:hidden">
                  {playMode === 'local_teams' ? '2 Regu Estafet' : 'Ekspedisi Tunggal'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:w-[320px]">
                <button
                  type="button"
                  data-testid="mq-mode-solo"
                  aria-pressed={playMode === 'solo'}
                  onClick={() =>
                    onChangeConfig({...config, playMode: 'solo'})
                  }
                  className={`sdp-pressable flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border-2 px-3 text-xs font-extrabold transition-colors sm:text-sm phone-landscape:min-h-[34px]! ${
                    playMode === 'solo'
                      ? 'border-[#F59E0B] bg-[#2D220D] text-[#FEF3C7]'
                      : 'border-[#2A3F66] bg-[#0B152A] text-[#CBD5E1] hover:border-[#4B6CA3]'
                  }`}
                >
                  <User className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Solo / Kelas</span>
                </button>
                <button
                  type="button"
                  data-testid="mq-mode-teams"
                  aria-pressed={playMode === 'local_teams'}
                  onClick={() =>
                    onChangeConfig({...config, playMode: 'local_teams'})
                  }
                  className={`sdp-pressable flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border-2 px-3 text-xs font-extrabold transition-colors sm:text-sm phone-landscape:min-h-[34px]! ${
                    playMode === 'local_teams'
                      ? 'border-[#38BDF8] bg-[#0C2547] text-[#E0F2FE]'
                      : 'border-[#2A3F66] bg-[#0B152A] text-[#CBD5E1] hover:border-[#4B6CA3]'
                  }`}
                >
                  <Users className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Tim (2 Regu)</span>
                </button>
              </div>
            </div>

            {playMode === 'local_teams' && (
              <div className="mt-2.5 grid grid-cols-1 gap-2 border-t border-[#23395D] pt-2.5 sm:grid-cols-2 phone-landscape:grid-cols-2!">
                <label className="flex items-center gap-2 rounded-xl border border-[#EF4444]/50 bg-[#2A0E18] px-3 py-1.5">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#EF4444]" aria-hidden="true" />
                  <input
                    type="text"
                    maxLength={16}
                    data-testid="mq-team-left-input"
                    aria-label="Nama Regu 1"
                    value={teamNames[0]}
                    onChange={(e) =>
                      onChangeConfig({
                        ...config,
                        teamNames: [e.target.value, teamNames[1]],
                      })
                    }
                    placeholder="Tim Merah"
                    className="w-full min-w-0 bg-transparent text-xs font-extrabold text-white placeholder-[#FDA4AF]/60 focus:outline-none sm:text-sm"
                  />
                </label>
                <label className="flex items-center gap-2 rounded-xl border border-[#38BDF8]/50 bg-[#0C2547] px-3 py-1.5">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#38BDF8]" aria-hidden="true" />
                  <input
                    type="text"
                    maxLength={16}
                    data-testid="mq-team-right-input"
                    aria-label="Nama Regu 2"
                    value={teamNames[1]}
                    onChange={(e) =>
                      onChangeConfig({
                        ...config,
                        teamNames: [teamNames[0], e.target.value],
                      })
                    }
                    placeholder="Tim Biru"
                    className="w-full min-w-0 bg-transparent text-xs font-extrabold text-white placeholder-[#7DD3FC]/60 focus:outline-none sm:text-sm"
                  />
                </label>
              </div>
            )}
          </div>

          {/* Row 3: Ladder Pos + Confirmation Mode + Optional Timer */}
          <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3 phone-landscape:mt-2! phone-landscape:grid-cols-3! phone-landscape:gap-2!">
            {/* 3A: Jumlah Pos Tangga */}
            <div className="rounded-2xl border border-[#2A3F66] bg-[#132342] p-3 phone-landscape:p-2!">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-white sm:text-sm">
                  <Mountain className="h-4 w-4 text-[#FBBF24]" aria-hidden="true" />
                  <span>Tangga Pos</span>
                </span>
                <span className="text-[11px] font-bold text-[#93C5FD] tabular-nums">
                  {previewLadder.length} Pos
                </span>
              </div>

              <div className="mt-2 grid grid-cols-2 gap-2">
                {LADDER_SIZE_OPTIONS.map((preset: LadderSizePreset) => {
                  const active = config.requestedLadderSize === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      data-testid={`mq-ladder-${preset}`}
                      aria-pressed={active}
                      onClick={() =>
                        onChangeConfig({...config, requestedLadderSize: preset})
                      }
                      className={`sdp-pressable flex min-h-[48px] flex-col items-center justify-center rounded-xl border-2 px-2 py-1.5 text-center transition-colors phone-landscape:min-h-[38px]! ${
                        active
                          ? 'border-[#F59E0B] bg-[#2D220D] text-[#FEF3C7]'
                          : 'border-[#2A3F66] bg-[#0B152A] text-[#CBD5E1] hover:border-[#4B6CA3]'
                      }`}
                    >
                      <span className="text-xs font-extrabold sm:text-sm">
                        {preset} Pos
                      </span>
                      <span className="text-[10px] font-semibold opacity-85 phone-landscape:hidden!">
                        {preset === 10 ? 'Aman 3 & 6' : 'Aman 5 & 10'}
                      </span>
                    </button>
                  );
                })}
              </div>

              {isAutoAdapted ? (
                <p
                  data-testid="mq-short-pack-notice"
                  className="mt-2 text-[11px] leading-snug font-semibold text-[#FDE68A]"
                >
                  Paket {playableQuestionCount} soal: otomatis jadi{' '}
                  {previewLadder.length} Pos (Titik Aman {safeHavenLevels.join(' & ') || '-'}).
                </p>
              ) : (
                <p className="mt-2 text-[11px] font-medium text-[#CBD5E1] phone-landscape:hidden!">
                  Target 3.676 MDPL · Aman ★ di {safeHavenLevels.join(' & ')}.
                </p>
              )}
            </div>

            {/* 3B: Mode Konfirmasi */}
            <div className="rounded-2xl border border-[#2A3F66] bg-[#132342] p-3 phone-landscape:p-2!">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-white sm:text-sm">
                  <ShieldCheck className="h-4 w-4 text-[#34D399]" aria-hidden="true" />
                  <span>Konfirmasi</span>
                </span>
                <span className="text-[11px] font-bold text-[#A7F3D0]">
                  Anti Salah Tap
                </span>
              </div>

              <div className="mt-2 grid grid-cols-2 gap-2">
                {(
                  [
                    {
                      id: 'confirm',
                      title: 'Yakin?',
                      desc: '2× Ketuk',
                    },
                    {
                      id: 'direct',
                      title: 'Langsung',
                      desc: '1× Ketuk',
                    },
                  ] as Array<{
                    id: ConfirmationMode;
                    title: string;
                    desc: string;
                  }>
                ).map((mode) => {
                  const active = config.confirmationMode === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      data-testid={`mq-confirm-${mode.id}`}
                      aria-pressed={active}
                      onClick={() =>
                        onChangeConfig({...config, confirmationMode: mode.id})
                      }
                      className={`sdp-pressable flex min-h-[48px] flex-col items-center justify-center rounded-xl border-2 px-2 py-1.5 text-center transition-colors phone-landscape:min-h-[38px]! ${
                        active
                          ? 'border-[#34D399] bg-[#0A2922] text-[#D1FAE5]'
                          : 'border-[#2A3F66] bg-[#0B152A] text-[#CBD5E1] hover:border-[#4B6CA3]'
                      }`}
                    >
                      <span className="text-xs font-extrabold sm:text-sm">
                        {mode.title}
                      </span>
                      <span className="text-[10px] font-semibold opacity-85 phone-landscape:hidden!">
                        {mode.desc}
                      </span>
                    </button>
                  );
                })}
              </div>

              <p className="mt-2 text-[11px] font-medium text-[#CBD5E1] phone-landscape:hidden!">
                3 bantuan: 50:50, Tanya Kelas, Petunjuk/Ganti.
              </p>
            </div>

            {/* 3C: Timer Soal Opsional */}
            <div className="rounded-2xl border border-[#2A3F66] bg-[#132342] p-3 phone-landscape:p-2!">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-white sm:text-sm">
                  <Clock className="h-4 w-4 text-[#60A5FA]" aria-hidden="true" />
                  <span>Timer</span>
                </span>
                <span className="text-[11px] font-bold text-[#93C5FD]">
                  {(config.timerSeconds ?? 0) === 0
                    ? 'Santai'
                    : `${config.timerSeconds} dtk/soal`}
                </span>
              </div>

              <div className="mt-2 grid grid-cols-2 gap-1.5">
                {TIMER_SECONDS_OPTIONS.map((sec: MillionaireTimerOption) => {
                  const active = (config.timerSeconds ?? 0) === sec;
                  return (
                    <button
                      key={sec}
                      type="button"
                      data-testid={`mq-timer-${sec}`}
                      aria-pressed={active}
                      onClick={() =>
                        onChangeConfig({...config, timerSeconds: sec})
                      }
                      className={`sdp-pressable flex min-h-[38px] items-center justify-center rounded-xl border-2 px-2 text-xs font-extrabold transition-colors phone-landscape:min-h-[32px]! ${
                        active
                          ? 'border-[#60A5FA] bg-[#172D54] text-white'
                          : 'border-[#2A3F66] bg-[#0B152A] text-[#CBD5E1] hover:border-[#4B6CA3]'
                      }`}
                    >
                      {sec === 0 ? 'Nonaktif' : `${sec} dtk`}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Primary Start CTA */}
          <div className="mt-3.5 flex flex-col items-center gap-2 sm:flex-row sm:justify-between phone-landscape:mt-2.5! phone-landscape:flex-row!">
            <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs font-semibold text-[#CBD5E1]">
              <span className="inline-flex items-center gap-1">
                <Compass className="h-3.5 w-3.5 text-[#FBBF24]" aria-hidden="true" />
                <span>
                  {playMode === 'local_teams'
                    ? '3 Bantuan / Regu'
                    : '3 Bantuan Aktif'}
                </span>
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 phone-landscape:hidden!">
                <Keyboard className="h-3.5 w-3.5 text-[#60A5FA]" aria-hidden="true" />
                <span>A–F / 1–3 / P</span>
              </span>
              <span aria-hidden="true" className="phone-landscape:hidden!">·</span>
              <span className="inline-flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#34D399]" aria-hidden="true" />
                <span>100% Offline</span>
              </span>
            </div>

            <button
              type="button"
              data-testid="mq-start-btn"
              data-start="true"
              disabled={!canStart}
              onClick={onStartGame}
              className="sdp-pressable inline-flex min-h-[52px] w-full items-center justify-center gap-2.5 rounded-2xl bg-[#F59E0B] px-7 font-display text-base font-extrabold text-[#0B1324] shadow-md transition-colors hover:bg-[#FBBF24] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto sm:min-w-[230px] sm:text-lg phone-landscape:min-h-[42px]! phone-landscape:w-auto! phone-landscape:rounded-xl! phone-landscape:px-5! phone-landscape:text-sm!"
            >
              <Play className="h-5 w-5 fill-current phone-landscape:h-4! phone-landscape:w-4!" aria-hidden="true" />
              <span>Mulai Pendakian</span>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};
