import React, {useEffect} from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Compass,
  FolderOpen,
  Mountain,
  Play,
  Plus,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {PHASE_LABELS, type EducationPhase, type QuestionPackRecord} from '../../sdk';
import {
  LADDER_SIZE_OPTIONS,
  buildMountainLadder,
  formatAltitudeMdpl,
  type ConfirmationMode,
  type LadderSizePreset,
  type MillionaireConfig,
} from './engine';

interface MillionaireLobbyProps {
  activePack: QuestionPackRecord | null;
  availablePacks?: QuestionPackRecord[];
  onSelectPack?: (packId: string) => void;
  onCreateNewPack?: () => void;
  playableQuestionCount: number;
  loadingQuestions: boolean;
  config: MillionaireConfig;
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
 * Defaults are immediately playable (10 Pos MDPL, Mode Konfirmasi Aktif, auto-adapted for short packs).
 */
export const MillionaireLobby: React.FC<MillionaireLobbyProps> = ({
  activePack,
  availablePacks = [],
  onSelectPack,
  onCreateNewPack,
  playableQuestionCount,
  loadingQuestions,
  config,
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
        className="flex min-h-0 flex-1 items-center justify-center rounded-3xl bg-[#0B1324] p-4 text-white"
      >
        <section className="w-full max-w-xl rounded-3xl border-2 border-[#3B5B8C] bg-[#101E38] p-6 text-center shadow-lg sm:p-8">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#2D220D] text-[#FBBF24]">
            <AlertCircle className="h-9 w-9" aria-hidden="true" />
          </div>
          <h2 className="font-display mt-4 text-xl font-extrabold text-white sm:text-2xl">
            Paket Soal Belum Siap untuk Pendakian
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#CBD5E1]">
            {activePack
              ? `Paket "${cleanPackTitle(activePack.title)}" belum memiliki soal Pilihan Ganda atau Benar/Salah. Pilih paket lain di bawah untuk memulai Puncak Juara Ilmu.`
              : 'Belum ada paket soal aktif yang dipilih. Pilih paket berisi soal Pilihan Ganda atau Benar/Salah di bawah.'}
          </p>

          {selectablePacks.length > 0 && onSelectPack && (
            <div className="mt-5 text-left">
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

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            {onCreateNewPack && (
              <button
                type="button"
                data-testid="lobby-create-pack-btn"
                onClick={onCreateNewPack}
                className="sdp-pressable inline-flex min-h-[50px] items-center justify-center gap-2 rounded-2xl bg-[#F59E0B] px-5 text-sm font-extrabold text-[#0B1324] hover:bg-[#FBBF24]"
              >
                <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Buat Paket Soal Baru</span>
              </button>
            )}
            {onExitToHub && (
              <button
                type="button"
                data-testid="mq-back-to-hub-btn"
                onClick={onExitToHub}
                className="sdp-pressable inline-flex min-h-[50px] items-center justify-center gap-2 rounded-2xl border-2 border-[#3B5B8C] bg-[#15284A] px-5 text-sm font-bold text-white hover:bg-[#1E3A66]"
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
      data-testid="mq-lobby"
      className="relative flex min-h-0 flex-1 flex-col items-center justify-start overflow-y-auto rounded-3xl bg-gradient-to-b from-[#0A1326] via-[#112240] to-[#172E54] px-3 py-4 text-white sm:justify-center sm:px-6 sm:py-5"
    >
      {/* Subtle Mountain Dusk Ridge Silhouette Background */}
      <svg
        viewBox="0 0 1200 220"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-32 w-full opacity-35 sm:h-44"
      >
        <polygon points="0,220 180,88 380,220" fill="#081020" />
        <polygon points="260,220 560,42 860,220" fill="#0B172E" />
        <polygon points="740,220 1010,76 1200,220" fill="#081020" />
      </svg>

      <div className="relative z-10 w-full max-w-4xl">
        {/* Crisp Mountain Summit Title Lockup (Inline SVG Crest, Zero Currency) */}
        <div className="mb-3.5 flex flex-col items-center text-center sm:mb-5">
          <div className="inline-flex items-center gap-3 rounded-2xl border-2 border-[#3B5B8C] bg-[#0F1B33] px-4 py-2.5 shadow-md sm:px-6 sm:py-3">
            <svg
              width="38"
              height="38"
              viewBox="0 0 40 40"
              fill="none"
              aria-hidden="true"
              className="shrink-0"
            >
              <rect width="40" height="40" rx="11" fill="#172A4D" />
              <polygon points="6,33 20,10 34,33" fill="#3B82F6" />
              <polygon points="20,10 15,19 20,17 25,19" fill="#F8FAFC" />
              <line x1="20" y1="10" x2="20" y2="4" stroke="#FBBF24" strokeWidth="2" />
              <polygon points="20,4 28,7 20,10" fill="#F59E0B" />
            </svg>
            <div className="text-left">
              <h2 className="font-display text-lg font-extrabold leading-tight tracking-tight text-white sm:text-2xl min-[1440px]:text-3xl!">
                Puncak Juara Ilmu
              </h2>
              <p className="text-xs font-semibold text-[#BAE6FD] sm:text-sm">
                Ekspedisi Pendakian Pengetahuan · Target {formatAltitudeMdpl(3676)}
              </p>
            </div>
          </div>
        </div>

        {/* Main High-Contrast Solid Setup Panel */}
        <section className="rounded-3xl border-2 border-[#334E7B] bg-[#0F1B33] p-4 shadow-xl sm:p-6">
          {/* Row 1: Pack Selector */}
          <div className="flex flex-col gap-2.5 border-b border-[#23395D] pb-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="min-w-0 flex-1">
              <label
                htmlFor="mq-lobby-pack-select"
                className="flex items-center gap-1.5 text-xs font-bold text-[#93C5FD]"
              >
                <FolderOpen className="h-4 w-4 shrink-0 text-[#FBBF24]" aria-hidden="true" />
                <span>
                  Paket Soal Aktif (
                  {loadingQuestions
                    ? 'memuat...'
                    : `${playableQuestionCount} soal PG/Benar-Salah siap`}
                  )
                </span>
              </label>

              {selectablePacks.length > 0 && onSelectPack ? (
                <select
                  id="mq-lobby-pack-select"
                  data-testid="lobby-pack-select"
                  value={activePack?.id ?? ''}
                  onChange={(e) => onSelectPack(e.target.value)}
                  className="mt-1.5 min-h-[48px] w-full rounded-2xl border-2 border-[#3B5B8C] bg-[#0A1326] px-3.5 text-sm font-extrabold text-white focus:border-[#F59E0B] focus:outline-none sm:text-base"
                >
                  {selectablePacks.map((pack) => (
                    <option key={pack.id} value={pack.id}>
                      {cleanPackTitle(pack.title)} · {FRIENDLY_PHASE[pack.phase]} ·{' '}
                      {pack.subject}
                    </option>
                  ))}
                </select>
              ) : (
                <p className="mt-1.5 rounded-2xl border border-[#2A3F66] bg-[#0A1326] px-4 py-3 text-sm font-extrabold text-white">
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
                className="sdp-pressable inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-2xl border-2 border-[#3B5B8C] bg-[#15284A] px-4 text-sm font-extrabold text-white hover:bg-[#1E3A66] whitespace-nowrap"
              >
                <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Buat Paket Baru</span>
              </button>
            )}
          </div>

          {/* Row 2: Ladder Pos Preset + Confirmation Mode */}
          <div className="mt-4 grid grid-cols-1 gap-3.5 md:grid-cols-2">
            {/* 2A: Jumlah Pos Tangga */}
            <div className="rounded-2xl border border-[#2A3F66] bg-[#132342] p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-sm font-extrabold text-white">
                  <Mountain className="h-4 w-4 text-[#FBBF24]" aria-hidden="true" />
                  <span>Jumlah Pos Tangga</span>
                </span>
                <span className="text-xs font-bold text-[#93C5FD] tabular-nums">
                  {previewLadder.length} Pos aktif
                </span>
              </div>

              <div className="mt-2.5 grid grid-cols-2 gap-2.5">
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
                      className={`sdp-pressable flex min-h-[54px] flex-col items-center justify-center rounded-xl border-2 px-3 py-2 text-center transition-colors ${
                        active
                          ? 'border-[#F59E0B] bg-[#2D220D] text-[#FEF3C7]'
                          : 'border-[#2A3F66] bg-[#0B152A] text-[#CBD5E1] hover:border-[#4B6CA3]'
                      }`}
                    >
                      <span className="text-sm font-extrabold">
                        {preset} Pos
                      </span>
                      <span className="text-[11px] font-semibold opacity-85">
                        {preset === 10
                          ? 'Aman: Pos 3 & 6'
                          : 'Aman: Pos 5 & 10'}
                      </span>
                    </button>
                  );
                })}
              </div>

              {isAutoAdapted ? (
                <p
                  data-testid="mq-short-pack-notice"
                  className="mt-2.5 text-xs leading-relaxed font-semibold text-[#FDE68A]"
                >
                  Paket berisi {playableQuestionCount} soal unik — tangga otomatis
                  disesuaikan menjadi {previewLadder.length} Pos hingga 3.676 MDPL
                  {safeHavenLevels.length > 0
                    ? ` (Titik Aman ★ di ${safeHavenLevels.join(' & ')}).`
                    : '.'}
                </p>
              ) : (
                <p className="mt-2.5 text-xs font-medium text-[#CBD5E1]">
                  Ketinggian naik bertahap hingga Puncak 3.676 MDPL dengan Titik
                  Aman ★ di {safeHavenLevels.join(' & ') || 'jalur tengah'}.
                </p>
              )}
            </div>

            {/* 2B: Mode Konfirmasi */}
            <div className="rounded-2xl border border-[#2A3F66] bg-[#132342] p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-sm font-extrabold text-white">
                  <ShieldCheck className="h-4 w-4 text-[#34D399]" aria-hidden="true" />
                  <span>Mode Konfirmasi</span>
                </span>
                <span className="text-xs font-bold text-[#A7F3D0]">
                  Anti Salah Sentuh
                </span>
              </div>

              <div className="mt-2.5 grid grid-cols-2 gap-2.5">
                {(
                  [
                    {
                      id: 'confirm',
                      title: 'Aktif (Yakin?)',
                      desc: 'Kunci Jawaban',
                    },
                    {
                      id: 'direct',
                      title: 'Langsung',
                      desc: '1× Ketuk Kunci',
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
                      className={`sdp-pressable flex min-h-[54px] flex-col items-center justify-center rounded-xl border-2 px-3 py-2 text-center transition-colors ${
                        active
                          ? 'border-[#34D399] bg-[#0A2922] text-[#D1FAE5]'
                          : 'border-[#2A3F66] bg-[#0B152A] text-[#CBD5E1] hover:border-[#4B6CA3]'
                      }`}
                    >
                      <span className="text-sm font-extrabold">
                        {mode.title}
                      </span>
                      <span className="text-[11px] font-semibold opacity-85">
                        {mode.desc}
                      </span>
                    </button>
                  );
                })}
              </div>

              <p className="mt-2.5 text-xs font-medium text-[#CBD5E1]">
                Bantuan aktif: <strong className="text-white">Kompas 50:50</strong>{' '}
                (1× pakai) &amp; <strong className="text-white">Berhenti Aman</strong>.
              </p>
            </div>
          </div>

          {/* Clean Tahap 6B Upcoming Note (Unboxed subtle strip, zero clutter) */}
          <div className="mt-3.5 flex items-start gap-2 rounded-xl border border-[#23395D] bg-[#0B152A] px-3.5 py-2.5 text-xs text-[#94A3B8]">
            <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#60A5FA]" aria-hidden="true" />
            <p className="leading-relaxed">
              <strong className="text-[#CBD5E1]">Fitur V1.1 (Tahap 6B):</strong>{' '}
              Tanya Kelas, Petunjuk / Ganti Soal, Timer Soal, Navigasi Keyboard,
              dan saklar Kurangi Animasi akan diaktifkan pada pembaruan berikutnya.
            </p>
          </div>

          {/* Primary Start CTA */}
          <div className="mt-4 flex flex-col items-center gap-2 sm:flex-row sm:justify-between">
            <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs font-semibold text-[#CBD5E1]">
              <span className="inline-flex items-center gap-1">
                <Compass className="h-3.5 w-3.5 text-[#FBBF24]" aria-hidden="true" />
                <span>50:50 Kompas</span>
              </span>
              <span aria-hidden="true">·</span>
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
              className="sdp-pressable inline-flex min-h-[56px] w-full items-center justify-center gap-2.5 rounded-2xl bg-[#F59E0B] px-7 font-display text-base font-extrabold text-[#0B1324] shadow-md transition-colors hover:bg-[#FBBF24] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto sm:min-w-[240px] sm:text-lg"
            >
              <Play className="h-5 w-5 fill-current" aria-hidden="true" />
              <span>Mulai Pendakian</span>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};
