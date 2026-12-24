import React from 'react';
import {
  BookOpen,
  CheckCircle2,
  FolderPlus,
  Grid2x2,
  Layers,
  Play,
  Sparkles,
  Timer,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  PHASE_LABELS,
  type QuestionPackRecord,
} from '../../sdk';
import {
  MYSTERY_LUCKY_BOX_MIN_QUESTIONS,
  MYSTERY_TEAM_PROFILES,
  isTimedDetectiveEnabled,
  resolveRecommendedMysteryMode,
  type MysteryClassVariant,
  type MysteryConfig,
  type MysteryGameMode,
  type MysteryQuestion,
  type MysteryStage8BSlots,
  type MysteryTeamCount,
} from './engine';

export interface MysteryLobbyProps {
  activePack: QuestionPackRecord | null;
  availablePacks?: QuestionPackRecord[];
  onSelectPack?: (packId: string) => void;
  onCreateNewPack?: () => void;
  onExitToHub?: () => void;
  questions: MysteryQuestion[];
  loadingQuestions: boolean;
  viewportWidth: number;
  config: MysteryConfig;
  onChangeConfig: (next: MysteryConfig) => void;
  onStartGame: () => void;
  childTouchZone: boolean;
  sfxMuted: boolean;
  onToggleSfxMute: () => void;
  reducedMotion: boolean;
  onToggleReducedMotion: () => void;
}

const TEAM_COUNTS: readonly MysteryTeamCount[] = [2, 3, 4];

export const MysteryLobby: React.FC<MysteryLobbyProps> = ({
  activePack,
  availablePacks,
  onSelectPack,
  onCreateNewPack,
  onExitToHub,
  questions,
  loadingQuestions,
  viewportWidth,
  config,
  onChangeConfig,
  onStartGame,
  childTouchZone,
  sfxMuted,
  onToggleSfxMute,
  reducedMotion,
  onToggleReducedMotion,
}) => {
  const compatiblePacks = (availablePacks ?? []).filter((pack) =>
    pack.supportedTypes.includes('media_clue'),
  );
  const recommendation = resolveRecommendedMysteryMode(viewportWidth, questions);
  const hasValidQuestions = Boolean(activePack) && questions.length > 0;
  const isWideViewport = viewportWidth >= 1024;
  const slots = config.stage8bSlots;
  const timedEnabled = isTimedDetectiveEnabled(config);
  const hasAnyVisualQuestion = questions.some((q) => q.hasVisual);

  const updateSlots = (patch: Partial<MysteryStage8BSlots>) => {
    onChangeConfig({
      ...config,
      stage8bSlots: {
        ...slots,
        ...patch,
      },
    });
  };

  const setMode = (gameMode: MysteryGameMode) => {
    onChangeConfig({
      ...config,
      gameMode,
      stage8bSlots: {
        ...slots,
        boardSelectionMode:
          gameMode === 'class_stage' ? slots.boardSelectionMode : 'sequential',
      },
    });
  };

  const setClassVariant = (classVariant: MysteryClassVariant) => {
    onChangeConfig({...config, classVariant});
  };

  const setTeamCount = (teamCount: MysteryTeamCount) => {
    onChangeConfig({...config, teamCount});
  };

  return (
    <div
      data-testid="mystery-lobby"
      className="flex min-h-0 flex-1 flex-col overflow-y-auto px-1 py-1 sm:px-2 sm:py-2"
    >
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-3 pb-3 sm:gap-3.5">
        {/* Compact Hero + Pack Selector Strip */}
        <section className="rounded-2xl border-2 border-[#1E3A5F] bg-[#132342] p-3.5 text-white shadow-sm sm:p-5">
          <div className="flex items-start justify-between gap-2.5">
            <div className="flex min-w-0 flex-1 items-start gap-2.5 sm:gap-3">
              <div
                aria-hidden="true"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-amber-300/40 bg-[#1E3A5F] text-amber-300 sm:h-14 sm:w-14"
              >
                <svg
                  viewBox="0 0 48 48"
                  className="h-7 w-7 sm:h-9 sm:w-9"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <rect
                    x="7"
                    y="15"
                    width="34"
                    height="25"
                    rx="4"
                    fill="#1D4ED8"
                    stroke="#FCD34D"
                    strokeWidth="2.5"
                  />
                  <path
                    d="M5 17C5 13.6863 7.68629 11 11 11H37C40.3137 11 43 13.6863 43 17V20H5V17Z"
                    fill="#F59E0B"
                    stroke="#FEF3C7"
                    strokeWidth="2"
                  />
                  <circle cx="24" cy="28" r="5" fill="#FEF3C7" />
                  <path
                    d="M24 25.5V30.5M22.2 27.3L24 25.5L25.8 27.3"
                    stroke="#132342"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
              <div className="min-w-0">
                <p className="text-[10px] font-bold tracking-wider text-amber-300 uppercase sm:text-[11px]">
                  Tebak Petunjuk · Media Clue
                </p>
                <h1 className="text-lg font-black tracking-tight text-white sm:text-2xl">
                  Kotak Misteri!
                </h1>
                <p className="mt-0.5 text-xs text-slate-200 sm:text-sm">
                  Buka petunjuk bertahap, deduksi jawabannya sebelum tirai terbuka.
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                data-testid="mystery-lobby-motion-btn"
                onClick={onToggleReducedMotion}
                aria-label={reducedMotion ? 'Aktifkan animasi penuh' : 'Kurangi animasi'}
                aria-pressed={reducedMotion}
                className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-bold transition-colors ${
                  childTouchZone ? 'min-h-[44px] min-w-[44px]' : 'min-h-[40px] min-w-[40px]'
                } ${
                  reducedMotion
                    ? 'border-sky-300 bg-sky-900/60 text-sky-100'
                    : 'border-slate-500/70 bg-[#1E3A5F] text-white hover:bg-[#274B78]'
                }`}
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                <span className="hidden md:inline">
                  {reducedMotion ? 'Animasi Ringan' : 'Animasi Penuh'}
                </span>
              </button>

              <button
                type="button"
                data-testid="mystery-lobby-sfx-btn"
                onClick={onToggleSfxMute}
                aria-label={sfxMuted ? 'Aktifkan efek suara' : 'Bisukan efek suara'}
                aria-pressed={sfxMuted}
                className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-bold transition-colors sm:px-3 ${
                  childTouchZone ? 'min-h-[44px] min-w-[44px]' : 'min-h-[40px] min-w-[40px]'
                } ${
                  sfxMuted
                    ? 'border-amber-400/60 bg-amber-950/50 text-amber-200'
                    : 'border-slate-500/70 bg-[#1E3A5F] text-white hover:bg-[#274B78]'
                }`}
              >
                {sfxMuted ? (
                  <VolumeX className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Volume2 className="h-4 w-4" aria-hidden="true" />
                )}
                <span className="hidden sm:inline">{sfxMuted ? 'Efek Senyap' : 'Efek Aktif'}</span>
              </button>
            </div>
          </div>

          {/* Pack Switcher Bar */}
          <div className="mt-3 flex flex-col gap-2 border-t border-white/15 pt-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 flex-1 flex-col gap-1 sm:flex-row sm:items-center sm:gap-2.5">
              <label
                htmlFor="mystery-pack-select"
                className="inline-flex shrink-0 items-center gap-1.5 text-xs font-bold text-slate-200"
              >
                <BookOpen className="h-4 w-4 text-amber-300" aria-hidden="true" />
                <span>Paket Soal:</span>
              </label>

              {onSelectPack && compatiblePacks.length > 0 ? (
                <select
                  id="mystery-pack-select"
                  data-testid="mystery-pack-select"
                  value={activePack?.id ?? ''}
                  onChange={(e) => onSelectPack(e.target.value)}
                  className="min-h-[44px] w-full min-w-0 flex-1 rounded-xl border border-slate-400/50 bg-[#0F1D36] px-3 py-2 text-xs font-bold text-white focus:border-amber-300 focus:outline-none sm:text-sm"
                >
                  {!compatiblePacks.some((p) => p.id === activePack?.id) && activePack && (
                    <option value={activePack.id}>
                      {activePack.title} (Belum ada soal media_clue)
                    </option>
                  )}
                  {compatiblePacks.map((pack) => (
                    <option key={pack.id} value={pack.id}>
                      {pack.title} · {PHASE_LABELS[pack.phase]}
                    </option>
                  ))}
                </select>
              ) : (
                <div className="truncate rounded-xl border border-white/15 bg-[#0F1D36] px-3 py-2 text-xs font-bold text-white sm:text-sm">
                  {activePack ? activePack.title : 'Belum ada paket dipilih'}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {hasValidQuestions && (
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A5F] px-2.5 py-1.5 text-xs font-bold tabular-nums text-amber-200">
                  <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                  {questions.length} Kotak Misteri
                </span>
              )}
              {onCreateNewPack && (
                <button
                  type="button"
                  data-testid="mystery-create-pack-btn"
                  onClick={onCreateNewPack}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-amber-300/60 bg-amber-500/20 px-3 py-2 text-xs font-bold text-amber-100 hover:bg-amber-500/30"
                >
                  <FolderPlus className="h-4 w-4" aria-hidden="true" />
                  <span>Buat Paket</span>
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Empty / Incompatible Pack Guard */}
        {loadingQuestions ? (
          <div className="rounded-2xl border-2 border-[#CBD5E1] bg-white p-6 text-center text-sm font-bold text-[#334155]">
            Memuat kotak misteri dari penyimpanan lokal...
          </div>
        ) : !hasValidQuestions ? (
          <section
            data-testid="mystery-empty-pack-guard"
            className="rounded-2xl border-2 border-amber-300 bg-amber-50 p-5 text-center shadow-sm sm:p-6"
          >
            <h2 className="text-lg font-black text-[#132342]">
              Paket ini belum memiliki soal Kotak Misteri (media_clue)
            </h2>
            <p className="mx-auto mt-1.5 max-w-lg text-xs text-[#475569] sm:text-sm">
              Pilih paket lain yang mendukung tipe soal <strong>media_clue</strong> pada
              daftar paket di atas, atau buat paket baru di Bank Soal agar permainan bisa dimulai.
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
              {onCreateNewPack && (
                <button
                  type="button"
                  data-testid="mystery-empty-create-btn"
                  onClick={onCreateNewPack}
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#132342] px-5 py-2.5 text-sm font-extrabold text-white hover:bg-[#1E3A5F]"
                >
                  <FolderPlus className="h-4 w-4" aria-hidden="true" />
                  <span>Buat Paket Media Clue</span>
                </button>
              )}
              {onExitToHub && (
                <button
                  type="button"
                  data-testid="mystery-empty-exit-btn"
                  onClick={onExitToHub}
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border-2 border-[#CBD5E1] bg-white px-5 py-2.5 text-sm font-extrabold text-[#132342] hover:bg-slate-50"
                >
                  <span>Kembali ke Daftar Game</span>
                </button>
              )}
            </div>
          </section>
        ) : (
          <>
            {/* Section 1: Mode Main */}
            <section className="rounded-2xl border-2 border-[#CBD5E1] bg-white p-3.5 shadow-sm sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-black tracking-tight text-[#132342] sm:text-base">
                  1. Pilih Mode Main
                </h2>
                <span className="text-xs font-semibold text-[#475569]">
                  {isWideViewport
                    ? 'Layar lebar terdeteksi — Panggung Kelas siap dipakai'
                    : 'Layar ringkas terdeteksi — Mode Mandiri siap dipakai'}
                </span>
              </div>

              <div className="mt-3 grid grid-cols-1 gap-2.5 md:grid-cols-3">
                <button
                  type="button"
                  data-testid="mystery-mode-class-stage"
                  aria-pressed={config.gameMode === 'class_stage'}
                  onClick={() => setMode('class_stage')}
                  className={`flex flex-col items-start rounded-xl border-2 p-3.5 text-left transition-all ${
                    config.gameMode === 'class_stage'
                      ? 'border-[#1B4FD8] bg-[#EFF6FF] shadow-xs'
                      : 'border-[#CBD5E1] bg-white hover:border-[#94A3B8]'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-sm font-black text-[#132342]">
                      <Users className="h-4 w-4 text-[#1B4FD8]" aria-hidden="true" />
                      Panggung Kelas
                    </span>
                    {recommendation.recommendedMode === 'class_stage' && (
                      <span className="text-[11px] font-extrabold text-[#1B4FD8]">
                        Disarankan
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs leading-snug text-[#475569]">
                    Guru memandu di IFP/Laptop. Tirai tertutup sampai jawaban siap dinilai bersama.
                  </p>
                </button>

                <button
                  type="button"
                  data-testid="mystery-mode-solo-mcq"
                  aria-pressed={config.gameMode === 'solo_mcq'}
                  disabled={!recommendation.hasEnoughForMcq}
                  onClick={() => {
                    if (recommendation.hasEnoughForMcq) {
                      setMode('solo_mcq');
                    }
                  }}
                  className={`flex flex-col items-start rounded-xl border-2 p-3.5 text-left transition-all ${
                    !recommendation.hasEnoughForMcq
                      ? 'cursor-not-allowed border-[#E2E8F0] bg-slate-50 opacity-60'
                      : config.gameMode === 'solo_mcq'
                        ? 'border-[#1B4FD8] bg-[#EFF6FF] shadow-xs'
                        : 'border-[#CBD5E1] bg-white hover:border-[#94A3B8]'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-sm font-black text-[#132342]">
                      <Sparkles className="h-4 w-4 text-[#D97706]" aria-hidden="true" />
                      Mandiri · Pilihan Cepat
                    </span>
                    {!recommendation.hasEnoughForMcq ? (
                      <span className="text-[11px] font-bold text-[#92400E]">
                        Butuh ≥3 jawaban
                      </span>
                    ) : (
                      recommendation.recommendedMode === 'solo_mcq' && (
                        <span className="text-[11px] font-extrabold text-[#1B4FD8]">
                          Disarankan
                        </span>
                      )
                    )}
                  </div>
                  <p className="mt-1 text-xs leading-snug text-[#475569]">
                    {recommendation.hasEnoughForMcq
                      ? 'Siswa memilih jawaban dari opsi cepat A–D dengan grid adaptif 2×2 atau 1×4.'
                      : 'Memerlukan minimal 3 jawaban unik atau opsi pengecoh agar pilihan tetap menantang.'}
                  </p>
                </button>

                <button
                  type="button"
                  data-testid="mystery-mode-solo-selfcheck"
                  aria-pressed={config.gameMode === 'solo_selfcheck'}
                  onClick={() => setMode('solo_selfcheck')}
                  className={`flex flex-col items-start rounded-xl border-2 p-3.5 text-left transition-all ${
                    config.gameMode === 'solo_selfcheck'
                      ? 'border-[#1B4FD8] bg-[#EFF6FF] shadow-xs'
                      : 'border-[#CBD5E1] bg-white hover:border-[#94A3B8]'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-sm font-black text-[#132342]">
                      <CheckCircle2 className="h-4 w-4 text-[#047857]" aria-hidden="true" />
                      Mandiri · Kartu Jujur
                    </span>
                    {recommendation.recommendedMode === 'solo_selfcheck' && (
                      <span className="text-[11px] font-extrabold text-[#047857]">
                        Disarankan
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs leading-snug text-[#475569]">
                    Tebak dalam hati atau lisan, lalu buka jawaban untuk menilai kejujuranmu sendiri.
                  </p>
                </button>
              </div>

              {recommendation.advisoryMessage && (
                <p
                  data-testid="mystery-mini-pack-advisory"
                  className="mt-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-[#92400E]"
                >
                  {recommendation.advisoryMessage}
                </p>
              )}

              {/* Class Stage Sub-Controls: Peserta Kelas + Format Papan (1..N) */}
              {config.gameMode === 'class_stage' && (
                <div
                  data-testid="mystery-class-subcontrols"
                  className="mt-3.5 space-y-3 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-3 sm:p-4"
                >
                  <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="text-xs font-black tracking-wide text-[#132342] uppercase">
                        Peserta Kelas
                      </p>
                      <p className="text-xs text-[#475569]">
                        Main kompak satu kelas atau adu cepat 2–4 regu bergilir.
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        data-testid="mystery-variant-single"
                        aria-pressed={config.classVariant === 'single_class'}
                        onClick={() => setClassVariant('single_class')}
                        className={`min-h-[44px] rounded-xl border-2 px-3.5 py-2 text-xs font-extrabold transition-colors sm:text-sm ${
                          config.classVariant === 'single_class'
                            ? 'border-[#132342] bg-[#132342] text-white'
                            : 'border-[#CBD5E1] bg-white text-[#132342] hover:bg-slate-50'
                        }`}
                      >
                        1 Kelas Kompak
                      </button>
                      <button
                        type="button"
                        data-testid="mystery-variant-duel"
                        aria-pressed={config.classVariant === 'team_duel'}
                        onClick={() => setClassVariant('team_duel')}
                        className={`min-h-[44px] rounded-xl border-2 px-3.5 py-2 text-xs font-extrabold transition-colors sm:text-sm ${
                          config.classVariant === 'team_duel'
                            ? 'border-[#132342] bg-[#132342] text-white'
                            : 'border-[#CBD5E1] bg-white text-[#132342] hover:bg-slate-50'
                        }`}
                      >
                        Duel Regu (2–4)
                      </button>
                    </div>
                  </div>

                  {config.classVariant === 'team_duel' && (
                    <div className="border-t border-[#CBD5E1] pt-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#334155]">
                          Jumlah Regu:
                        </span>
                        <div className="flex items-center gap-2">
                          {TEAM_COUNTS.map((count) => (
                            <button
                              key={count}
                              type="button"
                              data-testid={`mystery-team-count-${count}`}
                              aria-pressed={config.teamCount === count}
                              onClick={() => setTeamCount(count)}
                              className={`min-h-[42px] min-w-[68px] rounded-xl border-2 px-3 py-1.5 text-xs font-black transition-colors sm:text-sm ${
                                config.teamCount === count
                                  ? 'border-[#1B4FD8] bg-[#1B4FD8] text-white'
                                  : 'border-[#CBD5E1] bg-white text-[#132342] hover:bg-slate-50'
                              }`}
                            >
                              {count} Regu
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                        {MYSTERY_TEAM_PROFILES.slice(0, config.teamCount).map((team) => (
                          <div
                            key={team.id}
                            style={{
                              backgroundColor: team.bgTintHex,
                              borderColor: team.borderHex,
                              color: team.textHex,
                            }}
                            className="flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-extrabold"
                          >
                            <span aria-hidden="true" className="text-base leading-none">
                              {team.symbol}
                            </span>
                            <span className="truncate">{team.name}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Tahap 8B: Format Papan (Urutan Langsung vs Papan Kotak Nomor 1..N) */}
                  <div className="flex flex-col gap-2.5 border-t border-[#CBD5E1] pt-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="text-xs font-black tracking-wide text-[#132342] uppercase">
                        Format Papan
                      </p>
                      <p className="text-xs text-[#475569]">
                        {questions.length >= MYSTERY_LUCKY_BOX_MIN_QUESTIONS
                          ? `Papan Kotak Nomor mengacak 1..N beserta peluang Kotak Berkah (+50 ${config.classVariant === 'team_duel' ? 'bonus regu' : 'bonus kelas'}).`
                          : 'Papan Kotak Nomor menampilkan seluruh soal secara utuh (Kotak Berkah aktif mulai 4 soal).'}
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        data-testid="mystery-board-mode-sequential"
                        aria-pressed={slots.boardSelectionMode === 'sequential'}
                        onClick={() => updateSlots({boardSelectionMode: 'sequential'})}
                        className={`min-h-[44px] rounded-xl border-2 px-3 py-2 text-xs font-extrabold transition-colors sm:text-sm ${
                          slots.boardSelectionMode === 'sequential'
                            ? 'border-[#1B4FD8] bg-[#1B4FD8] text-white'
                            : 'border-[#CBD5E1] bg-white text-[#132342] hover:bg-slate-50'
                        }`}
                      >
                        Urutan Langsung
                      </button>
                      <button
                        type="button"
                        data-testid="mystery-board-mode-grid"
                        aria-pressed={slots.boardSelectionMode === 'mystery_grid'}
                        onClick={() => updateSlots({boardSelectionMode: 'mystery_grid'})}
                        className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border-2 px-3 py-2 text-xs font-extrabold transition-colors sm:text-sm ${
                          slots.boardSelectionMode === 'mystery_grid'
                            ? 'border-[#1B4FD8] bg-[#1B4FD8] text-white'
                            : 'border-[#CBD5E1] bg-white text-[#132342] hover:bg-slate-50'
                        }`}
                      >
                        <Grid2x2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>Kotak Nomor (1..N)</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </section>

            {/* Section 2: Tahap 8B Options (Intip Gambar, Detektif Cepat, Audio Otomatis) */}
            <section
              data-testid="mystery-8b-options"
              className="rounded-2xl border-2 border-[#CBD5E1] bg-white p-3.5 shadow-sm sm:p-5"
            >
              <h2 className="text-sm font-black tracking-tight text-[#132342] sm:text-base">
                2. Opsi Tantangan &amp; Aksesibilitas
              </h2>

              <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
                {/* 2A. Intip Gambar */}
                <div className="flex flex-col justify-between gap-2 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-3">
                  <div>
                    <p className="text-xs font-black text-[#132342]">Intip Gambar</p>
                    <p className="mt-0.5 text-[11px] leading-snug text-[#475569]">
                      {hasAnyVisualQuestion
                        ? 'Buka ubin 3D satu per satu seiring petunjuk terbuka (jawaban tetap terkunci).'
                        : 'Paket ini tanpa gambar — tirai otomatis ringkas.'}
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      data-testid="mystery-reveal-mode-curtain"
                      aria-pressed={slots.tileRevealMode === 'curtain'}
                      onClick={() => updateSlots({tileRevealMode: 'curtain'})}
                      className={`min-h-[40px] rounded-lg border-2 px-2 py-1.5 text-xs font-extrabold ${
                        slots.tileRevealMode === 'curtain'
                          ? 'border-[#132342] bg-[#132342] text-white'
                          : 'border-[#CBD5E1] bg-white text-[#334155]'
                      }`}
                    >
                      Tutup Penuh
                    </button>
                    <button
                      type="button"
                      data-testid="mystery-reveal-mode-peek"
                      aria-pressed={slots.tileRevealMode === 'peek_tiles_3d'}
                      onClick={() => updateSlots({tileRevealMode: 'peek_tiles_3d'})}
                      className={`min-h-[40px] rounded-lg border-2 px-2 py-1.5 text-xs font-extrabold ${
                        slots.tileRevealMode === 'peek_tiles_3d'
                          ? 'border-[#1B4FD8] bg-[#1B4FD8] text-white'
                          : 'border-[#CBD5E1] bg-white text-[#334155]'
                      }`}
                    >
                      Intip Ubin 3D
                    </button>
                  </div>
                </div>

                {/* 2B. Detektif Cepat (Timed Detective 0-7-14-24s) */}
                <div className="flex flex-col justify-between gap-2 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-3">
                  <div>
                    <p className="inline-flex items-center gap-1 text-xs font-black text-[#132342]">
                      <Timer className="h-3.5 w-3.5 text-[#D97706]" aria-hidden="true" />
                      Kecepatan Permainan
                    </p>
                    <p className="mt-0.5 text-[11px] leading-snug text-[#475569]">
                      Detektif Cepat membuka petunjuk otomatis di detik ke-7 &amp; 14 (batas 24 dtk).
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      data-testid="mystery-timer-mode-relaxed"
                      aria-pressed={!timedEnabled}
                      onClick={() => updateSlots({fastDetectiveTimerSec: null})}
                      className={`min-h-[40px] rounded-lg border-2 px-2 py-1.5 text-xs font-extrabold ${
                        !timedEnabled
                          ? 'border-[#132342] bg-[#132342] text-white'
                          : 'border-[#CBD5E1] bg-white text-[#334155]'
                      }`}
                    >
                      Santai
                    </button>
                    <button
                      type="button"
                      data-testid="mystery-timer-mode-fast"
                      aria-pressed={timedEnabled}
                      onClick={() => updateSlots({fastDetectiveTimerSec: 24})}
                      className={`min-h-[40px] rounded-lg border-2 px-2 py-1.5 text-xs font-extrabold ${
                        timedEnabled
                          ? 'border-[#D97706] bg-[#D97706] text-white'
                          : 'border-[#CBD5E1] bg-white text-[#334155]'
                      }`}
                    >
                      Detektif Cepat
                    </button>
                  </div>
                </div>

                {/* 2C. Audio Otomatis (TTS Auto-Read) */}
                <div className="flex flex-col justify-between gap-2 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-3">
                  <div>
                    <p className="inline-flex items-center gap-1 text-xs font-black text-[#132342]">
                      <Volume2 className="h-3.5 w-3.5 text-[#1B4FD8]" aria-hidden="true" />
                      Audio Otomatis (TTS)
                    </p>
                    <p className="mt-0.5 text-[11px] leading-snug text-[#475569]">
                      Bacakan petunjuk baru otomatis dengan pembersih rumus matematika (bawaan aktif Fase A).
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      data-testid="mystery-autoread-on"
                      aria-pressed={slots.autoReadCluesEnabled}
                      onClick={() => updateSlots({autoReadCluesEnabled: true})}
                      className={`min-h-[40px] rounded-lg border-2 px-2 py-1.5 text-xs font-extrabold ${
                        slots.autoReadCluesEnabled
                          ? 'border-[#047857] bg-[#047857] text-white'
                          : 'border-[#CBD5E1] bg-white text-[#334155]'
                      }`}
                    >
                      Aktif
                    </button>
                    <button
                      type="button"
                      data-testid="mystery-autoread-off"
                      aria-pressed={!slots.autoReadCluesEnabled}
                      onClick={() => updateSlots({autoReadCluesEnabled: false})}
                      className={`min-h-[40px] rounded-lg border-2 px-2 py-1.5 text-xs font-extrabold ${
                        !slots.autoReadCluesEnabled
                          ? 'border-[#132342] bg-[#132342] text-white'
                          : 'border-[#CBD5E1] bg-white text-[#334155]'
                      }`}
                    >
                      Manual
                    </button>
                  </div>
                </div>
              </div>
            </section>

            {/* Scoring Rule Strip + Primary CTA */}
            <section className="flex flex-col gap-3 rounded-2xl border-2 border-[#CBD5E1] bg-white p-3.5 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-4">
              <div className="space-y-1 text-xs text-[#334155]">
                <p className="font-black text-[#132342]">
                  Poin Deduksi: Petunjuk 1 (+300) · Petunjuk 2 (+200) · Petunjuk 3+ (+100)
                </p>
                <p className="text-[11px] text-[#64748B]">
                  Pintasan Laptop/IFP: Space/Enter (Petunjuk/Tahan), C (Petunjuk), R (Buka), 1–9 (Pilih), B (Benar), L (Lempar/Lanjut), P (Jeda).
                </p>
              </div>

              <button
                type="button"
                data-testid="mystery-start-btn"
                data-start="true"
                onClick={onStartGame}
                className={`inline-flex w-full shrink-0 items-center justify-center gap-2.5 rounded-2xl bg-[#1B4FD8] px-7 font-black text-white shadow-sm transition-colors hover:bg-[#163FB0] active:scale-[0.99] sm:w-auto ${
                  childTouchZone
                    ? 'min-h-[64px] text-lg'
                    : 'min-h-[56px] text-base sm:min-h-[60px] sm:text-lg'
                }`}
              >
                <Play className="h-5 w-5 fill-current" aria-hidden="true" />
                <span>Mulai Bermain</span>
              </button>
            </section>
          </>
        )}
      </div>
    </div>
  );
};
