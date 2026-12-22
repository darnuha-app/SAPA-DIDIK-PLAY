import React from 'react';
import {
  AlertCircle,
  BookOpen,
  Bot,
  CheckSquare,
  Clock,
  Compass,
  FileCheck2,
  Mountain,
  Play,
  Plus,
  Shuffle,
  Sparkles,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  BOT_DIFFICULTIES,
  BOT_PROFILES,
  type BotDifficulty,
  type EducationPhase,
  type PlayMode,
  type QuestionPackRecord,
} from '../../sdk';
import {
  DEFAULT_STAGE_10B_SLOTS,
  TKA_ADAPTER_LABELS,
  TKA_SUPPORTED_TYPES,
  resolveActivePlayMode,
  type TkaAdapterKind,
  type TkaComplexScoringMode,
  type TkaConfig,
  type TkaExpeditionTimerSec,
  type TkaGameMode,
  type TkaQuestion,
  type TkaTryoutPaceMode,
} from './engine';

interface TkaLobbyProps {
  activePack: QuestionPackRecord | null;
  availablePacks?: QuestionPackRecord[];
  onSelectPack?: (packId: string) => void;
  onCreateNewPack?: () => void;
  questions: TkaQuestion[];
  loadingQuestions: boolean;
  config: TkaConfig;
  onChangeConfig: (next: TkaConfig) => void;
  sfxMuted: boolean;
  onToggleSfxMute: () => void;
  reducedMotion: boolean;
  onToggleReducedMotion: () => void;
  childTouchZone: boolean;
  onStartGame: () => void;
}

const FRIENDLY_PHASE: Record<EducationPhase, string> = {
  A: 'Fase A (Kls 1–2)',
  B: 'Fase B (Kls 3–4)',
  C: 'Fase C (Kls 5–6)',
  D: 'Fase D (SMP)',
  E: 'Fase E (Kls 10)',
  F: 'Fase F (Kls 11–12)',
};

const BOT_UI_LABELS: Record<BotDifficulty, {title: string; hint: string}> = {
  easy: {title: 'Santai', hint: 'Tempo tenang'},
  medium: {title: 'Cerdas', hint: 'Seimbang'},
  hard: {title: 'Kilat', hint: 'Cepat & teliti'},
};

function cleanPackTitle(title: string): string {
  return title.replace(/\s*\(Fase\s+[A-F]\)\s*$/i, '').trim() || title;
}

function summarizeQuestionKinds(questions: readonly TkaQuestion[]): string {
  const counts = new Map<TkaAdapterKind, number>();
  for (const q of questions) {
    counts.set(q.adapterKind, (counts.get(q.adapterKind) ?? 0) + 1);
  }
  const parts: string[] = [];
  for (const [kind, count] of counts.entries()) {
    parts.push(`${TKA_ADAPTER_LABELS[kind]} (${count})`);
  }
  return parts.join(' · ');
}

const EXPEDITION_TIMERS: ReadonlyArray<{
  value: TkaExpeditionTimerSec;
  label: string;
}> = [
  {value: 0, label: 'Tanpa Timer'},
  {value: 90, label: '90 dtk/Pos'},
  {value: 150, label: '150 dtk/Pos'},
];

const TRYOUT_PACES: ReadonlyArray<{
  value: TkaTryoutPaceMode;
  label: string;
  hint: (count: number) => string;
}> = [
  {
    value: 'standard_150s',
    label: 'Standar TKA',
    hint: (n) => `${Math.ceil(n * 2.5 * 10) / 10} mnt (2,5 mnt/soal)`,
  },
  {
    value: 'fast_90s',
    label: 'Cepat',
    hint: (n) => `${Math.ceil(n * 1.5 * 10) / 10} mnt (1,5 mnt/soal)`,
  },
  {
    value: 'untimed',
    label: 'Tanpa Timer',
    hint: () => 'Fokus tanpa batas waktu',
  },
];

const COMPLEX_MODES: ReadonlyArray<{
  value: TkaComplexScoringMode;
  label: string;
  desc: string;
}> = [
  {
    value: 'partial_fair',
    label: 'Parsial Adil Anti-Spam',
    desc: 'Poin proporsional; centang semua opsi bernilai 0.',
  },
  {
    value: 'strict_tka',
    label: 'Ketat TKA',
    desc: 'Benar penuh hanya jika seluruh kunci tepat tanpa salah.',
  },
];

export const TkaLobby: React.FC<TkaLobbyProps> = ({
  activePack,
  availablePacks = [],
  onSelectPack,
  onCreateNewPack,
  questions,
  loadingQuestions,
  config,
  onChangeConfig,
  sfxMuted,
  onToggleSfxMute,
  reducedMotion,
  onToggleReducedMotion,
  childTouchZone,
  onStartGame,
}) => {
  const compatiblePacks = availablePacks.filter((pack) =>
    pack.supportedTypes.some((type) =>
      (TKA_SUPPORTED_TYPES as readonly string[]).includes(type),
    ),
  );
  const selectablePacks =
    compatiblePacks.length > 0 ? compatiblePacks : availablePacks;

  const canStart = !loadingQuestions && Boolean(activePack) && questions.length > 0;
  const hasPgComplex = questions.some((q) => q.adapterKind === 'pg_complex');

  const activePlayMode = resolveActivePlayMode(config);
  const activeSlots = {
    ...DEFAULT_STAGE_10B_SLOTS,
    ...(config.stage10bSlots ?? {}),
  };

  const handleSelectSessionPreset = (
    gameMode: TkaGameMode,
    playModeExtension: PlayMode,
  ) => {
    onChangeConfig({
      ...config,
      gameMode,
      shuffleQuestions: gameMode === 'tryout_sim' ? false : config.shuffleQuestions,
      stage10bSlots: {
        ...activeSlots,
        playModeExtension: gameMode === 'tryout_sim' ? 'solo' : playModeExtension,
      },
    });
  };

  // Friendly Empty / Incompatible Pack Guard (Never starts with 0 playable TKA items)
  if (!loadingQuestions && (!activePack || questions.length === 0)) {
    return (
      <div
        data-testid="tka-incompatible-pack"
        className="flex min-h-0 flex-1 items-center justify-center bg-[#F8FAFC] p-4"
      >
        <section className="w-full max-w-xl rounded-2xl border border-[#CBD5E1] bg-white p-6 text-center shadow-sm sm:p-8">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FEF3C7] text-[#B45309]">
            <AlertCircle className="h-7 w-7" aria-hidden="true" />
          </div>
          <h2 className="font-display mt-4 text-xl font-bold text-[#0F172A] sm:text-2xl">
            Paket Soal Belum Cocok untuk Misi Puncak TKA
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#475569]">
            {activePack
              ? `Paket "${cleanPackTitle(activePack.title)}" tidak memiliki soal Pilihan Ganda, PG Kompleks, Benar/Salah, Kategori, Pasangan, atau Urutan (soal Petunjuk Media tidak dipakai di simulasi TKA). Pilih paket lain di bawah untuk memulai.`
              : 'Belum ada paket soal aktif. Pilih paket berisi soal TKA di bawah untuk memulai sesi.'}
          </p>

          {selectablePacks.length > 0 && onSelectPack && (
            <div className="mt-5 text-left">
              <label
                htmlFor="tka-empty-pack-select"
                className="block text-xs font-semibold text-[#334155]"
              >
                Pilih Paket Soal yang Tersedia
              </label>
              <select
                id="tka-empty-pack-select"
                data-testid="lobby-pack-select"
                value={activePack?.id ?? ''}
                onChange={(e) => onSelectPack(e.target.value)}
                className="mt-1.5 min-h-[48px] w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 text-sm font-semibold text-[#0F172A] focus:border-[#1D4ED8] focus:outline-none"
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

          {onCreateNewPack && (
            <div className="mt-5 flex justify-center">
              <button
                type="button"
                onClick={onCreateNewPack}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#1E40AF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Buat Paket Soal Baru
              </button>
            </div>
          )}
        </section>
      </div>
    );
  }

  const startButtonLabel =
    config.gameMode === 'tryout_sim'
      ? 'Mulai Tryout Resmi TKA'
      : activePlayMode === 'vs_bot'
        ? 'Mulai Duel Lawan Bot'
        : activePlayMode === 'local_teams'
          ? 'Mulai Duel Regu Kelas'
          : 'Mulai Ekspedisi Puncak';

  return (
    <div
      data-testid="tka-lobby"
      className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-[#F8FAFC] px-3 py-4 sm:px-6 sm:py-6"
    >
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-5">
        {/* Clean Editorial Hero Header */}
        <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#1D4ED8]">
                <Mountain className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Simulasi Persiapan TKA · Offline-First</span>
              </div>
              <h1 className="font-display mt-1.5 text-balance text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl">
                Misi Puncak TKA!
              </h1>
              <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[#475569]">
                Latihan soal TKA lintas format dengan kanvas coretan hitung, kartu
                taktik, duel bot rival, dan bedah kelas bersama Rapor Skor 0–100.
              </p>
            </div>

            <button
              type="button"
              onClick={onToggleSfxMute}
              aria-label={sfxMuted ? 'Aktifkan suara efek' : 'Senyapkan suara efek'}
              className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2 text-xs font-semibold text-[#334155] transition-colors hover:bg-[#F1F5F9] whitespace-nowrap"
            >
              {sfxMuted ? (
                <>
                  <VolumeX className="h-4 w-4 text-[#64748B]" aria-hidden="true" />
                  <span>Suara Senyap</span>
                </>
              ) : (
                <>
                  <Volume2 className="h-4 w-4 text-[#1D4ED8]" aria-hidden="true" />
                  <span>Efek Suara Aktif</span>
                </>
              )}
            </button>
          </div>

          {/* Active Pack Selector Row */}
          <div className="mt-5 border-t border-[#E2E8F0] pt-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div className="min-w-0 flex-1">
                <label
                  htmlFor="tka-pack-select"
                  className="flex items-center gap-1.5 text-xs font-semibold text-[#334155]"
                >
                  <BookOpen className="h-3.5 w-3.5 text-[#1D4ED8]" aria-hidden="true" />
                  <span>Paket Soal Aktif</span>
                </label>
                {selectablePacks.length > 0 && onSelectPack ? (
                  <select
                    id="tka-pack-select"
                    data-testid="lobby-pack-select"
                    value={activePack?.id ?? ''}
                    onChange={(e) => onSelectPack(e.target.value)}
                    className="mt-1.5 min-h-[46px] w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 text-sm font-semibold text-[#0F172A] focus:border-[#1D4ED8] focus:outline-none"
                  >
                    {selectablePacks.map((pack) => (
                      <option key={pack.id} value={pack.id}>
                        {cleanPackTitle(pack.title)} · {FRIENDLY_PHASE[pack.phase]} ·{' '}
                        {pack.subject}
                      </option>
                    ))}
                  </select>
                ) : (
                  <p className="mt-1 text-sm font-semibold text-[#0F172A]">
                    {activePack ? cleanPackTitle(activePack.title) : 'Memuat paket...'}
                  </p>
                )}
              </div>

              {onCreateNewPack && (
                <button
                  type="button"
                  onClick={onCreateNewPack}
                  className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-semibold text-[#1E293B] transition-colors hover:bg-[#F8FAFC] whitespace-nowrap"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>Paket Baru</span>
                </button>
              )}
            </div>

            <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#475569]">
              <span className="font-semibold text-[#0F172A] tabular-nums">
                {loadingQuestions ? 'Memuat soal...' : `${questions.length} soal siap`}
              </span>
              {!loadingQuestions && questions.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{summarizeQuestionKinds(questions)}</span>
                </>
              )}
            </div>
          </div>
        </section>

        {/* Configuration Grid (2 columns on lg+) */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* 1. Mode Selection (4 clean modes + Bot/Team options) */}
          <section className="flex flex-col gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm">
            <h2 className="text-sm font-bold text-[#0F172A]">
              1. Pilih Mode Sesi
            </h2>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {/* Ekspedisi Solo */}
              <button
                type="button"
                data-testid="mode-ekspedisi"
                onClick={() => handleSelectSessionPreset('ekspedisi', 'solo')}
                className={`flex flex-col items-start rounded-xl border-2 p-3.5 text-left transition-colors ${
                  config.gameMode === 'ekspedisi' && activePlayMode === 'solo'
                    ? 'border-[#1D4ED8] bg-[#EFF6FF]'
                    : 'border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#CBD5E1]'
                }`}
              >
                <div className="flex items-center gap-2 text-sm font-bold text-[#0F172A]">
                  <Compass
                    className={`h-4 w-4 shrink-0 ${
                      config.gameMode === 'ekspedisi' && activePlayMode === 'solo'
                        ? 'text-[#1D4ED8]'
                        : 'text-[#64748B]'
                    }`}
                    aria-hidden="true"
                  />
                  <span>Ekspedisi Puncak — Solo</span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#475569]">
                  Pembahasan tiap pos, Combo Fokus, plus 3 Kartu Taktik &amp; Pos
                  Cadangan.
                </p>
              </button>

              {/* Tryout Resmi Solo */}
              <button
                type="button"
                data-testid="mode-tryout"
                onClick={() => handleSelectSessionPreset('tryout_sim', 'solo')}
                className={`flex flex-col items-start rounded-xl border-2 p-3.5 text-left transition-colors ${
                  config.gameMode === 'tryout_sim'
                    ? 'border-[#1D4ED8] bg-[#EFF6FF]'
                    : 'border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#CBD5E1]'
                }`}
              >
                <div className="flex items-center gap-2 text-sm font-bold text-[#0F172A]">
                  <FileCheck2
                    className={`h-4 w-4 shrink-0 ${
                      config.gameMode === 'tryout_sim'
                        ? 'text-[#1D4ED8]'
                        : 'text-[#64748B]'
                    }`}
                    aria-hidden="true"
                  />
                  <span>Tryout Resmi TKA — Solo</span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#475569]">
                  Simulasi CBT bebas lompat nomor, Ragu-Ragu, dan coretan per nomor.
                </p>
              </button>

              {/* Lawan Bot Rival */}
              <button
                type="button"
                data-testid="mode-vs-bot"
                onClick={() => handleSelectSessionPreset('ekspedisi', 'vs_bot')}
                className={`flex flex-col items-start rounded-xl border-2 p-3.5 text-left transition-colors ${
                  config.gameMode === 'ekspedisi' && activePlayMode === 'vs_bot'
                    ? 'border-[#1D4ED8] bg-[#EFF6FF]'
                    : 'border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#CBD5E1]'
                }`}
              >
                <div className="flex items-center gap-2 text-sm font-bold text-[#0F172A]">
                  <Bot
                    className={`h-4 w-4 shrink-0 ${
                      config.gameMode === 'ekspedisi' && activePlayMode === 'vs_bot'
                        ? 'text-[#1D4ED8]'
                        : 'text-[#64748B]'
                    }`}
                    aria-hidden="true"
                  />
                  <span>Lawan Bot Rival</span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#475569]">
                  Adu ketepatan mendaki puncak melawan Bot adaptif (Santai / Cerdas /
                  Kilat).
                </p>
              </button>

              {/* Bedah TKA Duel Regu */}
              <button
                type="button"
                data-testid="mode-local-teams"
                onClick={() => handleSelectSessionPreset('ekspedisi', 'local_teams')}
                className={`flex flex-col items-start rounded-xl border-2 p-3.5 text-left transition-colors ${
                  config.gameMode === 'ekspedisi' && activePlayMode === 'local_teams'
                    ? 'border-[#1D4ED8] bg-[#EFF6FF]'
                    : 'border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#CBD5E1]'
                }`}
              >
                <div className="flex items-center gap-2 text-sm font-bold text-[#0F172A]">
                  <Users
                    className={`h-4 w-4 shrink-0 ${
                      config.gameMode === 'ekspedisi' && activePlayMode === 'local_teams'
                        ? 'text-[#1D4ED8]'
                        : 'text-[#64748B]'
                    }`}
                    aria-hidden="true"
                  />
                  <span>Bedah TKA Duel Regu</span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#475569]">
                  2 regu bergantian memecahkan soal &amp; membahas strategi di layar
                  kelas.
                </p>
              </button>
            </div>

            {/* Sub-config: Bot Rival Difficulty */}
            {config.gameMode === 'ekspedisi' && activePlayMode === 'vs_bot' && (
              <div
                data-testid="tka-bot-profile-picker"
                className="rounded-xl border border-[#BFDBFE] bg-[#F8FAFC] p-3.5"
              >
                <div className="text-xs font-bold text-[#1E3A8A]">
                  Pilih Profil Bot Rival
                </div>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  {BOT_DIFFICULTIES.map((diff) => {
                    const profile = BOT_PROFILES[diff];
                    const ui = BOT_UI_LABELS[diff];
                    const active = activeSlots.botDifficulty === diff;
                    return (
                      <button
                        key={diff}
                        type="button"
                        data-testid={`tka-bot-diff-${diff}`}
                        onClick={() =>
                          onChangeConfig({
                            ...config,
                            stage10bSlots: {
                              ...activeSlots,
                              botDifficulty: diff,
                            },
                          })
                        }
                        className={`flex flex-col items-start rounded-xl border px-2.5 py-2 text-left transition-colors ${
                          active
                            ? 'border-[#1D4ED8] bg-[#1D4ED8] text-white'
                            : 'border-[#CBD5E1] bg-white text-[#0F172A] hover:bg-[#F1F5F9]'
                        }`}
                      >
                        <span className="text-xs font-bold whitespace-nowrap">
                          {profile.avatarEmoji} {ui.title}
                        </span>
                        <span
                          className={`text-[11px] ${
                            active ? 'text-[#DBEAFE]' : 'text-[#64748B]'
                          }`}
                        >
                          {profile.displayName} · {ui.hint}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Sub-config: Local Teams Names */}
            {config.gameMode === 'ekspedisi' && activePlayMode === 'local_teams' && (
              <div
                data-testid="tka-team-names-picker"
                className="rounded-xl border border-[#A7F3D0] bg-[#F8FAFC] p-3.5"
              >
                <div className="text-xs font-bold text-[#065F46]">
                  Nama Regu Kelas (Bergantian per Pos)
                </div>
                <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <input
                    type="text"
                    aria-label="Nama Regu Pertama"
                    maxLength={24}
                    value={activeSlots.teamNames[0]}
                    onChange={(e) =>
                      onChangeConfig({
                        ...config,
                        stage10bSlots: {
                          ...activeSlots,
                          teamNames: [e.target.value, activeSlots.teamNames[1]],
                        },
                      })
                    }
                    placeholder="Regu Alfa"
                    className="min-h-[42px] rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs font-semibold text-[#0F172A] focus:border-[#1D4ED8] focus:outline-none"
                  />
                  <input
                    type="text"
                    aria-label="Nama Regu Kedua"
                    maxLength={24}
                    value={activeSlots.teamNames[1]}
                    onChange={(e) =>
                      onChangeConfig({
                        ...config,
                        stage10bSlots: {
                          ...activeSlots,
                          teamNames: [activeSlots.teamNames[0], e.target.value],
                        },
                      })
                    }
                    placeholder="Regu Beta"
                    className="min-h-[42px] rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs font-semibold text-[#0F172A] focus:border-[#1D4ED8] focus:outline-none"
                  />
                </div>
              </div>
            )}
          </section>

          {/* 2 & 3. Timer, PG Kompleks Scoring, Shuffle & Kurangi Animasi */}
          <section className="flex flex-col gap-4 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm">
            {/* Timer */}
            <div>
              <h2 className="flex items-center gap-1.5 text-sm font-bold text-[#0F172A]">
                <Clock className="h-4 w-4 text-[#1D4ED8]" aria-hidden="true" />
                <span>
                  2. Pengaturan Waktu{' '}
                  {config.gameMode === 'tryout_sim' ? '(Total Ujian)' : '(Per Pos)'}
                </span>
              </h2>

              {config.gameMode === 'ekspedisi' ? (
                <div className="mt-2.5 grid grid-cols-3 gap-2">
                  {EXPEDITION_TIMERS.map((opt) => {
                    const active = config.expeditionTimerSec === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() =>
                          onChangeConfig({
                            ...config,
                            expeditionTimerSec: opt.value,
                          })
                        }
                        className={`min-h-[44px] rounded-xl border px-2.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                          active
                            ? 'border-[#1D4ED8] bg-[#1D4ED8] text-white'
                            : 'border-[#CBD5E1] bg-[#F8FAFC] text-[#334155] hover:bg-[#F1F5F9]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {TRYOUT_PACES.map((opt) => {
                    const active = config.tryoutPaceMode === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() =>
                          onChangeConfig({
                            ...config,
                            tryoutPaceMode: opt.value,
                          })
                        }
                        className={`flex min-h-[52px] flex-col items-start justify-center rounded-xl border px-3 py-2 text-left transition-colors ${
                          active
                            ? 'border-[#1D4ED8] bg-[#1D4ED8] text-white'
                            : 'border-[#CBD5E1] bg-[#F8FAFC] text-[#334155] hover:bg-[#F1F5F9]'
                        }`}
                      >
                        <span className="text-xs font-bold whitespace-nowrap">
                          {opt.label}
                        </span>
                        <span
                          className={`text-[11px] tabular-nums ${
                            active ? 'text-[#DBEAFE]' : 'text-[#64748B]'
                          }`}
                        >
                          {opt.hint(Math.max(1, questions.length))}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* PG Kompleks Scoring */}
            <div className="border-t border-[#E2E8F0] pt-3.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-1.5 text-sm font-bold text-[#0F172A]">
                  <CheckSquare className="h-4 w-4 text-[#1D4ED8]" aria-hidden="true" />
                  <span>3. Penilaian PG Kompleks</span>
                </h2>
                {hasPgComplex && (
                  <span className="text-xs font-semibold text-[#047857]">
                    Aktif di paket ini
                  </span>
                )}
              </div>
              <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {COMPLEX_MODES.map((opt) => {
                  const active = config.complexScoringMode === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() =>
                        onChangeConfig({
                          ...config,
                          complexScoringMode: opt.value,
                        })
                      }
                      className={`rounded-xl border p-2.5 text-left transition-colors ${
                        active
                          ? 'border-[#1D4ED8] bg-[#EFF6FF]'
                          : 'border-[#CBD5E1] bg-[#F8FAFC] hover:bg-[#F1F5F9]'
                      }`}
                    >
                      <div className="text-xs font-bold text-[#0F172A]">
                        {opt.label}
                      </div>
                      <p className="mt-0.5 text-[11px] leading-snug text-[#475569]">
                        {opt.desc}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Shuffle + Reduced Motion Switches */}
            <div className="flex flex-col gap-3 border-t border-[#E2E8F0] pt-3.5">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#0F172A]">
                    <Shuffle className="h-3.5 w-3.5 text-[#475569]" aria-hidden="true" />
                    <span>Acak Urutan Soal</span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-[#64748B]">
                    Nonaktif secara bawaan di Tryout agar urutan mudah → sukar guru
                    terjaga.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={config.shuffleQuestions}
                  aria-label="Acak Urutan Soal"
                  onClick={() =>
                    onChangeConfig({
                      ...config,
                      shuffleQuestions: !config.shuffleQuestions,
                    })
                  }
                  className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
                    config.shuffleQuestions ? 'bg-[#1D4ED8]' : 'bg-[#CBD5E1]'
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${
                      config.shuffleQuestions ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              <div className="flex items-center justify-between gap-3 border-t border-[#F1F5F9] pt-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#0F172A]">
                    <Sparkles className="h-3.5 w-3.5 text-[#475569]" aria-hidden="true" />
                    <span>Kurangi Animasi</span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-[#64748B]">
                    Membantu fokus siswa &amp; menjaga kelancaran di papan IFP sekolah.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  data-testid="tka-reduced-motion-toggle"
                  aria-checked={reducedMotion}
                  aria-label="Kurangi Animasi"
                  onClick={onToggleReducedMotion}
                  className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
                    reducedMotion ? 'bg-[#1D4ED8]' : 'bg-[#CBD5E1]'
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${
                      reducedMotion ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            </div>
          </section>
        </div>

        {/* Single Dominant Primary Action */}
        <div className="flex flex-col items-stretch justify-end gap-2 sm:flex-row sm:items-center">
          <button
            type="button"
            data-testid="tka-start-btn"
            disabled={!canStart}
            onClick={onStartGame}
            className={`inline-flex items-center justify-center gap-2.5 rounded-xl bg-[#1D4ED8] px-7 font-bold text-white shadow-sm transition-colors hover:bg-[#1E40AF] disabled:cursor-not-allowed disabled:bg-[#94A3B8] ${
              childTouchZone
                ? 'min-h-[68px] text-base sm:min-w-[280px]'
                : 'min-h-[54px] text-sm sm:min-w-[260px]'
            }`}
          >
            <Play className="h-5 w-5 fill-current" aria-hidden="true" />
            <span>{startButtonLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
