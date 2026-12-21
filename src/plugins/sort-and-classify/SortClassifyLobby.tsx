import React, {useEffect, useMemo} from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Clock,
  FolderOpen,
  Gauge,
  Info,
  Layers,
  Play,
  Plus,
  Sparkles,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  PHASE_LABELS,
  type EducationPhase,
  type QuestionPackRecord,
} from '../../sdk';
import {
  SORT_TIMER_OPTIONS,
  analyzePackConveyorSuitability,
  resolveDefaultAutoAudio,
  type SortClassifyConfig,
  type SortGameMode,
  type SortRound,
  type SortTimerOption,
} from './engine';

interface SortClassifyLobbyProps {
  activePack: QuestionPackRecord | null;
  availablePacks?: QuestionPackRecord[];
  onSelectPack?: (packId: string) => void;
  onCreateNewPack?: () => void;
  rounds: SortRound[];
  loadingQuestions: boolean;
  config: SortClassifyConfig;
  onChangeConfig: (next: SortClassifyConfig) => void;
  childTouchZone: boolean;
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
 * Fast 5–10 Second Pre-Game Lobby for Game 04: Pilah Cepat! (`sort_and_classify`) — V1.2 Complete.
 * Supports 3 Modes (Santai, Ban Berjalan 60fps, Estafet Tim Merah ◆ vs Biru ★),
 * Round Timer (Nonaktif/45/60/90s), Auto-Audio toggle, and non-blocking Conveyor advice.
 */
export const SortClassifyLobby: React.FC<SortClassifyLobbyProps> = ({
  activePack,
  availablePacks = [],
  onSelectPack,
  onCreateNewPack,
  rounds,
  loadingQuestions,
  config,
  onChangeConfig,
  childTouchZone,
  onStartGame,
  onExitToHub,
}) => {
  const compatiblePacks = availablePacks.filter((pack) =>
    pack.supportedTypes.includes('group'),
  );
  const selectablePacks =
    compatiblePacks.length > 0 ? compatiblePacks : availablePacks;

  const totalItems = rounds.reduce((sum, r) => sum + r.items.length, 0);
  const totalBatchedQuestions = rounds.some((r) => r.totalBatchesInQuestion > 1);
  const canStart =
    !loadingQuestions &&
    Boolean(activePack) &&
    rounds.length > 0 &&
    totalItems > 0;
  const isPhaseA = activePack?.phase === 'A';

  const conveyorSuitability = useMemo(
    () => analyzePackConveyorSuitability(rounds),
    [rounds],
  );

  const handleModeSelect = (nextMode: SortGameMode) => {
    onChangeConfig({
      ...config,
      gameMode: nextMode,
      // Auto-audio defaults OFF on Conveyor (anti-noise) & ON for Fase A Relaxed
      autoAudio: resolveDefaultAutoAudio(nextMode, activePack?.phase),
    });
  };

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
      if (e.key === 'Enter') {
        e.preventDefault();
        onStartGame();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [canStart, onStartGame]);

  // Empty or incompatible pack guard (never starts gameplay without valid `group` items)
  if (!loadingQuestions && (!activePack || rounds.length === 0 || totalItems === 0)) {
    return (
      <div
        data-testid="sort-incompatible-pack"
        className="flex min-h-0 flex-1 items-center justify-center overflow-y-auto p-3 sm:p-5"
      >
        <section className="w-full max-w-xl rounded-3xl border-2 border-[#FDE68A] bg-white p-5 text-center shadow-xs sm:p-8">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#FEF7E6] text-[#B45309]">
            <AlertCircle className="h-9 w-9" aria-hidden="true" />
          </div>
          <h2 className="font-display mt-4 text-xl font-extrabold text-[#151B26] sm:text-2xl">
            Paket Soal Belum Memiliki Soal Kelompok
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#475569]">
            {activePack
              ? `Paket "${cleanPackTitle(activePack.title)}" belum memiliki soal bertipe Kelompok (Group) yang valid dengan minimal 2 kategori terisi. Silakan pilih paket lain di bawah untuk mulai memilah.`
              : 'Belum ada paket soal aktif yang dipilih. Pilih paket soal bertipe Kelompok (Group) di bawah.'}
          </p>

          {selectablePacks.length > 0 && onSelectPack && (
            <div className="mt-5 space-y-3 text-left">
              {compatiblePacks.length > 0 && (
                <button
                  type="button"
                  data-testid="sort-quick-pick-compatible-btn"
                  onClick={() => onSelectPack(compatiblePacks[0].id)}
                  className="sdp-pressable inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-[#0F766E] px-5 text-sm font-extrabold text-white hover:bg-[#0D5D57]"
                >
                  <FolderOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">
                    Gunakan Paket: {cleanPackTitle(compatiblePacks[0].title)}
                  </span>
                </button>
              )}
              <div>
                <label
                  htmlFor="sort-incompatible-pack-select"
                  className="block text-xs font-bold text-[#475569]"
                >
                  {compatiblePacks.length > 0
                    ? 'Atau Pilih Paket Soal Kelompok Lainnya'
                    : 'Daftar Paket Soal Tersedia'}
                </label>
                <select
                  id="sort-incompatible-pack-select"
                  data-testid="lobby-pack-select"
                  value={
                    selectablePacks.some((p) => p.id === activePack?.id)
                      ? activePack?.id ?? ''
                      : ''
                  }
                  onChange={(e) => {
                    if (e.target.value) onSelectPack(e.target.value);
                  }}
                  className="mt-1.5 min-h-[48px] w-full rounded-xl border-2 border-[#CBD5E1] bg-[#F8FAFC] px-3.5 text-sm font-bold text-[#151B26]"
                >
                  <option value="" disabled>
                    -- Pilih paket soal yang kompatibel --
                  </option>
                  {selectablePacks.map((pack) => (
                    <option key={pack.id} value={pack.id}>
                      {cleanPackTitle(pack.title)} · {FRIENDLY_PHASE[pack.phase]} ·{' '}
                      {pack.itemCount} soal
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            {onCreateNewPack && (
              <button
                type="button"
                data-testid="lobby-create-pack-btn"
                onClick={onCreateNewPack}
                className="sdp-pressable inline-flex min-h-[50px] items-center justify-center gap-2 rounded-2xl bg-[#1B4FD8] px-5 text-sm font-extrabold text-white hover:bg-[#163FB0]"
              >
                <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Buat Paket Soal Baru</span>
              </button>
            )}
            {onExitToHub && (
              <button
                type="button"
                data-testid="sort-back-to-hub-btn"
                onClick={onExitToHub}
                className="sdp-pressable inline-flex min-h-[50px] items-center justify-center gap-2 rounded-2xl border-2 border-[#CBD5E1] bg-white px-5 text-sm font-bold text-[#151B26] hover:bg-[#F1F5F9]"
              >
                <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Kembali ke Beranda</span>
              </button>
            )}
          </div>
        </section>
      </div>
    );
  }

  return (
    <div
      data-testid="sort-lobby"
      className="flex min-h-0 flex-1 flex-col items-center justify-start overflow-y-auto px-2 py-2 sm:justify-center sm:px-4 sm:py-3"
    >
      <div className="w-full max-w-5xl">
        {/* High-Contrast Sorting Desk Emblem */}
        <div className="mb-2.5 flex flex-col items-center text-center sm:mb-3.5">
          <div className="inline-flex items-center gap-3 rounded-2xl border-2 border-[#0F766E] bg-[#0F4C75] px-4 py-2 text-white shadow-sm sm:px-7 sm:py-2.5">
            <svg
              width="32"
              height="32"
              viewBox="0 0 36 36"
              fill="none"
              aria-hidden="true"
              className="shrink-0"
            >
              <rect x="11" y="4" width="14" height="11" rx="3" fill="#FBBF24" />
              <path
                d="M18 15V20M18 20L10 23M18 20L26 23"
                stroke="#BAE6FD"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              <rect x="4" y="23" width="12" height="9" rx="2.5" fill="#38BDF8" />
              <rect x="20" y="23" width="12" height="9" rx="2.5" fill="#34D399" />
            </svg>
            <div className="text-left">
              <h2 className="font-display text-base leading-tight font-extrabold tracking-tight text-white sm:text-2xl min-[1440px]:text-3xl!">
                Pilah Cepat!
              </h2>
              <p className="text-[11px] font-semibold text-[#BAE6FD] sm:text-sm">
                Meja Sortir Keranjang Pintar · Santai, Ban Berjalan, &amp; Estafet Tim
              </p>
            </div>
          </div>
        </div>

        {/* Fast 5–10s Quick-Start Board */}
        <section className="rounded-3xl border-2 border-[#CBD5E1] bg-white p-3.5 shadow-sm sm:p-5 min-[1440px]:p-6!">
          {/* Row 1: Pack Selector */}
          <div className="flex flex-col gap-2.5 border-b border-[#E2E8F0] pb-3.5 sm:flex-row sm:items-end sm:justify-between">
            <div className="min-w-0 flex-1">
              <label
                htmlFor="sort-lobby-pack-select"
                className="flex items-center gap-1.5 text-xs font-bold text-[#475569]"
              >
                <FolderOpen
                  className="h-4 w-4 text-[#0F766E]"
                  aria-hidden="true"
                />
                <span>
                  Paket Soal Aktif (
                  {loadingQuestions
                    ? 'memuat...'
                    : `${rounds.length} ronde · ${totalItems} item siap dipilah`}
                  )
                </span>
              </label>

              {selectablePacks.length > 0 && onSelectPack ? (
                <select
                  id="sort-lobby-pack-select"
                  data-testid="lobby-pack-select"
                  value={activePack?.id ?? ''}
                  onChange={(e) => onSelectPack(e.target.value)}
                  className="mt-1.5 min-h-[48px] w-full rounded-2xl border-2 border-[#CBD5E1] bg-[#F8FAFC] px-3.5 text-sm font-extrabold text-[#151B26] focus:border-[#0F4C75] focus:outline-none sm:text-base"
                >
                  {selectablePacks.map((pack) => (
                    <option key={pack.id} value={pack.id}>
                      {cleanPackTitle(pack.title)} · {FRIENDLY_PHASE[pack.phase]}{' '}
                      · {pack.subject}
                    </option>
                  ))}
                </select>
              ) : (
                <p className="mt-1.5 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 text-sm font-extrabold text-[#151B26]">
                  {activePack
                    ? `${cleanPackTitle(activePack.title)} · ${PHASE_LABELS[activePack.phase]}`
                    : 'Memuat paket soal...'}
                </p>
              )}
            </div>

            {onCreateNewPack && (
              <button
                type="button"
                data-testid="lobby-create-pack-btn"
                onClick={onCreateNewPack}
                className="sdp-pressable inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-2xl border-2 border-[#BFDBFE] bg-[#EFF6FF] px-4 text-sm font-extrabold text-[#1D4ED8] hover:bg-[#DBEAFE] whitespace-nowrap"
              >
                <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Buat Paket Baru</span>
              </button>
            )}
          </div>

          {/* Row 2: 3 Game Modes + Timer + Auto-Audio */}
          <div className="mt-3.5 grid grid-cols-1 gap-3 lg:grid-cols-12">
            {/* 2A. Mode Permainan (Santai / Ban Berjalan / Estafet Tim) */}
            <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 lg:col-span-6">
              <span className="flex items-center gap-1.5 text-xs font-extrabold text-[#151B26] sm:text-sm">
                <Sparkles
                  className="h-4 w-4 text-[#0F766E]"
                  aria-hidden="true"
                />
                <span>Mode Permainan</span>
              </span>

              <div
                role="radiogroup"
                aria-label="Pilih mode permainan Pilah Cepat"
                className="mt-2 grid grid-cols-3 gap-2"
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={config.gameMode === 'relaxed'}
                  data-testid="sort-mode-relaxed"
                  onClick={() => handleModeSelect('relaxed')}
                  className={`sdp-pressable flex min-h-[56px] flex-col items-center justify-center rounded-xl border-2 px-2 py-1.5 text-center transition-colors ${
                    config.gameMode === 'relaxed'
                      ? 'border-[#0F766E] bg-[#CCFBF1] text-[#115E59] shadow-xs'
                      : 'border-[#E2E8F0] bg-white text-[#334155] hover:border-[#94A3B8]'
                  }`}
                >
                  <span className="text-xs font-extrabold sm:text-sm">
                    Santai
                  </span>
                  <span className="text-[10px] font-semibold opacity-80">
                    Group Sort
                  </span>
                </button>

                <button
                  type="button"
                  role="radio"
                  aria-checked={config.gameMode === 'conveyor'}
                  data-testid="sort-mode-conveyor"
                  onClick={() => handleModeSelect('conveyor')}
                  className={`sdp-pressable flex min-h-[56px] flex-col items-center justify-center rounded-xl border-2 px-2 py-1.5 text-center transition-colors ${
                    config.gameMode === 'conveyor'
                      ? 'border-[#D97706] bg-[#FEF3C7] text-[#92400E] shadow-xs'
                      : 'border-[#E2E8F0] bg-white text-[#334155] hover:border-[#94A3B8]'
                  }`}
                >
                  <span className="inline-flex items-center gap-1 text-xs font-extrabold sm:text-sm">
                    <Gauge className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Ban Berjalan</span>
                  </span>
                  <span className="text-[10px] font-semibold opacity-80">
                    Arcade 60fps
                  </span>
                </button>

                <button
                  type="button"
                  role="radio"
                  aria-checked={config.gameMode === 'relay'}
                  data-testid="sort-mode-relay"
                  onClick={() => handleModeSelect('relay')}
                  className={`sdp-pressable flex min-h-[56px] flex-col items-center justify-center rounded-xl border-2 px-2 py-1.5 text-center transition-colors ${
                    config.gameMode === 'relay'
                      ? 'border-[#1D4ED8] bg-[#DBEAFE] text-[#1E3A8A] shadow-xs'
                      : 'border-[#E2E8F0] bg-white text-[#334155] hover:border-[#94A3B8]'
                  }`}
                >
                  <span className="inline-flex items-center gap-1 text-xs font-extrabold sm:text-sm">
                    <Users className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Estafet Tim</span>
                  </span>
                  <span className="text-[10px] font-semibold opacity-80">
                    ◆ vs ★
                  </span>
                </button>
              </div>

              {/* Relay Team Name Inputs (Tim Merah ◆ vs Tim Biru ★) */}
              {config.gameMode === 'relay' && (
                <div className="mt-2.5 grid grid-cols-2 gap-2">
                  <div>
                    <label
                      htmlFor="sort-team-red"
                      className="block text-[11px] font-extrabold text-[#B91C1C]"
                    >
                      ◆ Regu 1 (Merah)
                    </label>
                    <input
                      id="sort-team-red"
                      type="text"
                      data-testid="sort-team-red-input"
                      maxLength={18}
                      value={config.teamNames[0]}
                      onChange={(e) =>
                        onChangeConfig({
                          ...config,
                          teamNames: [e.target.value, config.teamNames[1]],
                        })
                      }
                      placeholder="Tim Merah"
                      className="mt-1 min-h-[40px] w-full rounded-xl border-2 border-[#FECACA] bg-white px-2.5 text-xs font-bold text-[#151B26] focus:border-[#DC2626] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="sort-team-blue"
                      className="block text-[11px] font-extrabold text-[#1D4ED8]"
                    >
                      ★ Regu 2 (Biru)
                    </label>
                    <input
                      id="sort-team-blue"
                      type="text"
                      data-testid="sort-team-blue-input"
                      maxLength={18}
                      value={config.teamNames[1]}
                      onChange={(e) =>
                        onChangeConfig({
                          ...config,
                          teamNames: [config.teamNames[0], e.target.value],
                        })
                      }
                      placeholder="Tim Biru"
                      className="mt-1 min-h-[40px] w-full rounded-xl border-2 border-[#BFDBFE] bg-white px-2.5 text-xs font-bold text-[#151B26] focus:border-[#1D4ED8] focus:outline-none"
                    />
                  </div>
                </div>
              )}

              {/* Non-blocking Friendly Recommendation when pack has long text / >=2 KaTeX */}
              {conveyorSuitability.recommendRelaxed && (
                <div
                  data-testid="sort-conveyor-advice"
                  className="mt-2.5 flex items-start gap-2 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-3 py-2 text-[11px] leading-snug font-semibold text-[#92400E]"
                >
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{conveyorSuitability.reason}</span>
                </div>
              )}
            </div>

            {/* 2B. Timer Ronde */}
            <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 lg:col-span-3">
              <div className="flex items-center justify-between gap-1">
                <span className="flex items-center gap-1.5 text-xs font-extrabold text-[#151B26] sm:text-sm">
                  <Clock className="h-4 w-4 text-[#B45309]" aria-hidden="true" />
                  <span>Timer Ronde</span>
                </span>
                {isPhaseA && (
                  <span className="rounded bg-[#ECFAF8] px-1.5 py-0.5 text-[10px] font-bold text-[#0F766E]">
                    Fase A: Nonaktif
                  </span>
                )}
              </div>

              <div
                role="radiogroup"
                aria-label="Pilih timer per ronde"
                className="mt-2 grid grid-cols-2 gap-1.5"
              >
                {SORT_TIMER_OPTIONS.map((sec: SortTimerOption) => {
                  const selected = config.timerSeconds === sec;
                  return (
                    <button
                      key={sec}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      data-testid={`sort-timer-${sec}`}
                      onClick={() =>
                        onChangeConfig({...config, timerSeconds: sec})
                      }
                      className={`sdp-pressable flex min-h-[44px] items-center justify-center gap-1 rounded-xl border-2 px-2 text-xs font-extrabold tabular-nums transition-colors ${
                        selected
                          ? 'border-[#D97706] bg-[#FEF3C7] text-[#92400E] shadow-xs'
                          : 'border-[#E2E8F0] bg-white text-[#334155] hover:border-[#94A3B8]'
                      }`}
                    >
                      {selected && (
                        <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      )}
                      <span>{sec === 0 ? 'Nonaktif' : `${sec} dtk`}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2C. Audio Otomatis & Batch Info */}
            <div className="flex flex-col justify-between gap-2 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 lg:col-span-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                      config.autoAudio
                        ? 'bg-[#CCFBF1] text-[#0F766E]'
                        : 'bg-[#E2E8F0] text-[#64748B]'
                    }`}
                  >
                    {config.autoAudio ? (
                      <Volume2 className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <VolumeX className="h-4 w-4" aria-hidden="true" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-[#151B26]">
                      Audio Otomatis
                    </p>
                    <p className="text-[10px] leading-tight font-semibold text-[#64748B]">
                      {config.gameMode === 'conveyor'
                        ? 'Default nonaktif di Ban Berjalan'
                        : 'Bacakan kartu + rumus otomatis'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={config.autoAudio}
                  aria-label="Toggle Audio Otomatis"
                  data-testid="sort-lobby-audio-toggle"
                  onClick={() =>
                    onChangeConfig({...config, autoAudio: !config.autoAudio})
                  }
                  className={`min-h-[36px] shrink-0 rounded-xl border-2 px-2.5 text-xs font-extrabold transition-colors ${
                    config.autoAudio
                      ? 'border-[#0F766E] bg-[#0F766E] text-white'
                      : 'border-[#CBD5E1] bg-white text-[#475569]'
                  }`}
                >
                  {config.autoAudio ? 'Aktif' : 'Bisu'}
                </button>
              </div>

              {totalBatchedQuestions ? (
                <p className="flex items-center gap-1.5 rounded-xl bg-[#ECFAF8] px-2.5 py-1.5 text-[11px] font-bold text-[#0F766E]">
                  <Layers className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Auto-batch &gt;4 kategori aktif (bebas scroll).</span>
                </p>
              ) : (
                <p className="rounded-xl bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#64748B]">
                  Dukung ketuk, seret magnetik, &amp; tombol keyboard <strong className="text-[#151B26]">1–4 / P / Esc</strong>.
                </p>
              )}
            </div>
          </div>

          {/* Row 3: Primary Start CTA */}
          <div className="mt-4 flex flex-col items-stretch justify-between gap-2.5 border-t border-[#E2E8F0] pt-3.5 sm:flex-row sm:items-center">
            <p className="text-xs font-semibold text-[#64748B]">
              {rounds.length > 0
                ? `Ronde 1: ${rounds[0].baskets.length} keranjang (${rounds[0].items.length} item) · Mode ${
                    config.gameMode === 'conveyor'
                      ? 'Ban Berjalan'
                      : config.gameMode === 'relay'
                        ? 'Estafet Tim'
                        : 'Santai'
                  }.`
                : 'Mempersiapkan meja sortir...'}
            </p>

            <button
              type="button"
              data-testid="sort-start-btn"
              data-start="true"
              disabled={!canStart}
              onClick={onStartGame}
              className={`sdp-pressable inline-flex items-center justify-center gap-2.5 rounded-2xl border-2 border-[#B45309] border-b-[5px] bg-[#F59E0B] px-8 text-base font-extrabold text-[#151B26] shadow-sm transition-transform hover:bg-[#FBBF24] active:translate-y-[2px] disabled:cursor-not-allowed disabled:border-[#CBD5E1] disabled:bg-[#E2E8F0] disabled:text-[#64748B] whitespace-nowrap sm:text-lg ${
                childTouchZone
                  ? 'min-h-[64px]'
                  : 'min-h-[56px] min-[1440px]:min-h-[68px]!'
              }`}
            >
              <Play
                className="h-5 w-5 shrink-0 fill-current"
                aria-hidden="true"
              />
              <span>Mulai Bermain</span>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};
