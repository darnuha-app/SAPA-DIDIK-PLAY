import React, {useEffect} from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Clock,
  FolderOpen,
  Link2,
  Play,
  Plus,
  Shuffle,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {PHASE_LABELS, type EducationPhase, type QuestionPackRecord} from '../../sdk';
import {
  PAIRS_PER_ROUND_OPTIONS,
  TIMER_SECONDS_OPTIONS,
  type MatchConnectConfig,
  type PairsPerRoundOption,
  type TimerSecondsOption,
} from './engine';

interface MatchConnectLobbyProps {
  activePack: QuestionPackRecord | null;
  availablePacks?: QuestionPackRecord[];
  onSelectPack?: (packId: string) => void;
  onCreateNewPack?: () => void;
  playablePairCount: number;
  loadingQuestions: boolean;
  config: MatchConnectConfig;
  onChangeConfig: (next: MatchConnectConfig) => void;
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
 * Quick 5–10 Second Pre-Game Lobby for Game 02: Match & Connect (Tarik Garis / Jodohkan).
 * Includes Tahap 5B V1.1 controls: Mode Main (Santai vs Estafet Tim), Timer Ronde (Nonaktif/30/60/90s),
 * Audio Otomatis, and Pembahasan Saat Waktu Habis — ready to press "Mulai Bermain" immediately.
 */
export const MatchConnectLobby: React.FC<MatchConnectLobbyProps> = ({
  activePack,
  availablePacks = [],
  onSelectPack,
  onCreateNewPack,
  playablePairCount,
  loadingQuestions,
  config,
  onChangeConfig,
  childTouchZone,
  onStartGame,
  onExitToHub,
}) => {
  const compatiblePacks = availablePacks.filter((pack) =>
    pack.supportedTypes.includes('pair'),
  );
  const selectablePacks =
    compatiblePacks.length > 0 ? compatiblePacks : availablePacks;
  const canStart =
    !loadingQuestions && Boolean(activePack) && playablePairCount > 0;
  const isPhaseA = activePack?.phase === 'A';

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

  if (!loadingQuestions && (!activePack || playablePairCount === 0)) {
    return (
      <div
        data-testid="match-incompatible-pack"
        className="flex min-h-0 flex-1 items-center justify-center p-3 sm:p-5"
      >
        <section className="w-full max-w-xl rounded-3xl border-2 border-[#FDE68A] bg-white p-6 text-center shadow-xs sm:p-8">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#FEF7E6] text-[#B45309]">
            <AlertCircle className="h-9 w-9" aria-hidden="true" />
          </div>
          <h2 className="font-display mt-4 text-xl font-extrabold text-[#151B26] sm:text-2xl">
            Paket Soal Belum Memiliki Soal Pasangan
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#475569]">
            {activePack
              ? `Paket "${cleanPackTitle(activePack.title)}" belum memiliki soal bertipe Pasangan (Pair). Pilih paket lain di bawah agar permainan Tarik Garis bisa dimulai.`
              : 'Belum ada paket soal aktif yang dipilih. Pilih paket soal bertipe Pasangan di bawah.'}
          </p>

          {selectablePacks.length > 0 && onSelectPack && (
            <div className="mt-5 text-left">
              <label
                htmlFor="match-incompatible-pack-select"
                className="block text-xs font-bold text-[#475569]"
              >
                Pilih Paket Soal yang Tersedia
              </label>
              <select
                id="match-incompatible-pack-select"
                data-testid="lobby-pack-select"
                value={activePack?.id ?? ''}
                onChange={(e) => onSelectPack(e.target.value)}
                className="mt-1.5 min-h-[48px] w-full rounded-xl border-2 border-[#CBD5E1] bg-[#F8FAFC] px-3.5 text-sm font-bold text-[#151B26]"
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
                className="sdp-pressable inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-[#1B4FD8] px-5 text-sm font-extrabold text-white hover:bg-[#163FB0]"
              >
                <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Buat Paket Soal Baru</span>
              </button>
            )}
            {onExitToHub && (
              <button
                type="button"
                data-testid="match-back-to-hub-btn"
                onClick={onExitToHub}
                className="sdp-pressable inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border border-[#CBD5E1] bg-white px-5 text-sm font-bold text-[#151B26] hover:bg-[#F1F5F9]"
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

  const estimatedRounds =
    playablePairCount > 0
      ? Math.ceil(playablePairCount / config.pairsPerRound)
      : 1;

  return (
    <div
      data-testid="match-lobby"
      className="flex min-h-0 flex-1 flex-col items-center justify-start overflow-y-auto px-1 py-2 sm:justify-center sm:px-4 sm:py-3"
    >
      <div className="w-full max-w-5xl">
        {/* Crisp Vector Ribbon Title Emblem (Pure CSS + Inline SVG, Zero Mockup Raster) */}
        <div className="mb-2.5 flex flex-col items-center text-center sm:mb-3.5">
          <div className="relative inline-flex items-center gap-2.5 rounded-2xl border-2 border-[#0E7490] bg-[#0F4C75] px-4 py-2 text-white shadow-sm sm:px-7 sm:py-2.5">
            <svg
              width="32"
              height="32"
              viewBox="0 0 36 36"
              fill="none"
              aria-hidden="true"
              className="shrink-0"
            >
              <circle cx="9" cy="11" r="4.5" fill="#FBBF24" />
              <circle cx="27" cy="25" r="4.5" fill="#34D399" />
              <path
                d="M13 12C19 12 17 24 23 24"
                stroke="#FDE68A"
                strokeWidth="3"
                strokeLinecap="round"
              />
              <circle cx="9" cy="25" r="3.5" fill="#93C5FD" />
              <circle cx="27" cy="11" r="3.5" fill="#93C5FD" />
            </svg>
            <div className="text-left">
              <h2 className="font-display text-base leading-tight font-extrabold tracking-tight text-white sm:text-2xl min-[1440px]:text-3xl!">
                Tarik Garis: Match &amp; Connect
              </h2>
              <p className="text-[11px] font-semibold text-[#BAE6FD] sm:text-sm">
                Jodohkan pasangan kartu · Ketuk, seret, atau tombol keyboard
              </p>
            </div>
          </div>
        </div>

        {/* Main Quick-Setup Board */}
        <section className="rounded-3xl border-2 border-[#CBD5E1] bg-white p-3.5 shadow-sm sm:p-5 min-[1440px]:p-6!">
          {/* Row 1: Pack Selector */}
          <div className="flex flex-col gap-2.5 border-b border-[#E2E8F0] pb-3.5 sm:flex-row sm:items-end sm:justify-between">
            <div className="min-w-0 flex-1">
              <label
                htmlFor="match-lobby-pack-select"
                className="flex items-center gap-1.5 text-xs font-bold text-[#475569]"
              >
                <FolderOpen className="h-4 w-4 text-[#0F766E]" aria-hidden="true" />
                <span>
                  Paket Soal Aktif ({loadingQuestions ? 'memuat...' : `${playablePairCount} pasang tersedia · ${estimatedRounds} ronde`})
                </span>
              </label>

              {selectablePacks.length > 0 && onSelectPack ? (
                <select
                  id="match-lobby-pack-select"
                  data-testid="lobby-pack-select"
                  value={activePack?.id ?? ''}
                  onChange={(e) => onSelectPack(e.target.value)}
                  className="mt-1.5 min-h-[48px] w-full rounded-2xl border-2 border-[#CBD5E1] bg-[#F8FAFC] px-3.5 text-sm font-extrabold text-[#151B26] focus:border-[#0F4C75] focus:outline-none sm:text-base"
                >
                  {selectablePacks.map((pack) => (
                    <option key={pack.id} value={pack.id}>
                      {cleanPackTitle(pack.title)} · {FRIENDLY_PHASE[pack.phase]} · {pack.subject}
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

          {/* Row 2: Pairs per Round + Mode Main + Timer Ronde */}
          <div className="mt-3.5 grid grid-cols-1 gap-3 lg:grid-cols-12">
            {/* 2A. Jumlah Pasangan */}
            <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 lg:col-span-4">
              <div className="flex items-center justify-between gap-1.5">
                <span className="flex items-center gap-1.5 text-xs font-extrabold text-[#151B26] sm:text-sm">
                  <Link2 className="h-4 w-4 text-[#0F4C75]" aria-hidden="true" />
                  <span>Jumlah Pasangan</span>
                </span>
                <span className="text-[11px] font-semibold text-[#64748B]">
                  {playablePairCount < config.pairsPerRound
                    ? `${playablePairCount} tampil penuh`
                    : 'per ronde'}
                </span>
              </div>

              <div
                role="radiogroup"
                aria-label="Pilih jumlah pasangan per ronde"
                className="mt-2 grid grid-cols-2 gap-2"
              >
                {PAIRS_PER_ROUND_OPTIONS.map((count: PairsPerRoundOption) => {
                  const selected = config.pairsPerRound === count;
                  return (
                    <button
                      key={count}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      data-testid={`match-pairs-${count}`}
                      onClick={() =>
                        onChangeConfig({...config, pairsPerRound: count})
                      }
                      className={`sdp-pressable flex min-h-[46px] items-center justify-center gap-1 rounded-xl border-2 px-2.5 text-xs font-extrabold tabular-nums transition-colors sm:text-sm ${
                        selected
                          ? 'border-[#D97706] bg-[#FEF3C7] text-[#92400E] shadow-xs'
                          : 'border-[#E2E8F0] bg-white text-[#334155] hover:border-[#94A3B8]'
                      }`}
                    >
                      {selected && (
                        <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      )}
                      <span>{count} Pasang</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2B. Mode Main: Santai vs Estafet Tim */}
            <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 lg:col-span-4">
              <span className="flex items-center gap-1.5 text-xs font-extrabold text-[#151B26] sm:text-sm">
                <Users className="h-4 w-4 text-[#0F766E]" aria-hidden="true" />
                <span>Mode Main</span>
              </span>

              <div
                role="radiogroup"
                aria-label="Pilih mode permainan"
                className="mt-2 grid grid-cols-2 gap-2"
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={config.playMode === 'santai'}
                  data-testid="match-mode-santai"
                  onClick={() =>
                    onChangeConfig({...config, playMode: 'santai'})
                  }
                  className={`sdp-pressable flex min-h-[46px] flex-col items-center justify-center rounded-xl border-2 px-2 py-1.5 text-center transition-colors ${
                    config.playMode === 'santai'
                      ? 'border-[#D97706] bg-[#FEF3C7] text-[#92400E] shadow-xs'
                      : 'border-[#E2E8F0] bg-white text-[#334155] hover:border-[#94A3B8]'
                  }`}
                >
                  <span className="text-xs font-extrabold sm:text-sm">
                    Santai
                  </span>
                  <span className="text-[10px] font-semibold opacity-80">
                    Kelas Bersama
                  </span>
                </button>

                <button
                  type="button"
                  role="radio"
                  aria-checked={config.playMode === 'estafet'}
                  data-testid="match-mode-estafet"
                  onClick={() =>
                    onChangeConfig({...config, playMode: 'estafet'})
                  }
                  className={`sdp-pressable flex min-h-[46px] flex-col items-center justify-center rounded-xl border-2 px-2 py-1.5 text-center transition-colors ${
                    config.playMode === 'estafet'
                      ? 'border-[#0F766E] bg-[#CCFBF1] text-[#115E59] shadow-xs'
                      : 'border-[#E2E8F0] bg-white text-[#334155] hover:border-[#94A3B8]'
                  }`}
                >
                  <span className="text-xs font-extrabold sm:text-sm">
                    Estafet Tim
                  </span>
                  <span className="text-[10px] font-semibold opacity-80">
                    2 Regu Bergantian
                  </span>
                </button>
              </div>

              {config.playMode === 'estafet' && (
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    aria-label="Nama regu kiri"
                    data-testid="match-team-left-input"
                    maxLength={16}
                    value={config.teamLeftName}
                    onChange={(e) =>
                      onChangeConfig({...config, teamLeftName: e.target.value})
                    }
                    placeholder="Regu Biru"
                    className="min-h-[40px] rounded-xl border border-[#CBD5E1] bg-white px-2.5 text-xs font-bold text-[#151B26] focus:border-[#0F4C75] focus:outline-none"
                  />
                  <input
                    type="text"
                    aria-label="Nama regu kanan"
                    data-testid="match-team-right-input"
                    maxLength={16}
                    value={config.teamRightName}
                    onChange={(e) =>
                      onChangeConfig({...config, teamRightName: e.target.value})
                    }
                    placeholder="Regu Oranye"
                    className="min-h-[40px] rounded-xl border border-[#CBD5E1] bg-white px-2.5 text-xs font-bold text-[#151B26] focus:border-[#0F4C75] focus:outline-none"
                  />
                </div>
              )}
            </div>

            {/* 2C. Timer Ronde (Nonaktif disarankan untuk Fase A) */}
            <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 lg:col-span-4">
              <div className="flex items-center justify-between gap-1.5">
                <span className="flex items-center gap-1.5 text-xs font-extrabold text-[#151B26] sm:text-sm">
                  <Clock className="h-4 w-4 text-[#B45309]" aria-hidden="true" />
                  <span>Timer Ronde</span>
                </span>
                {isPhaseA && (
                  <span className="rounded-md bg-[#ECFAF8] px-1.5 py-0.5 text-[10px] font-bold text-[#0F766E]">
                    Fase A: Nonaktif disarankan
                  </span>
                )}
              </div>

              <div
                role="radiogroup"
                aria-label="Pilih timer per ronde"
                className="mt-2 grid grid-cols-2 gap-2"
              >
                {TIMER_SECONDS_OPTIONS.map((sec: TimerSecondsOption) => {
                  const selected = config.timerSeconds === sec;
                  return (
                    <button
                      key={sec}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      data-testid={`match-timer-${sec}`}
                      onClick={() =>
                        onChangeConfig({...config, timerSeconds: sec})
                      }
                      className={`sdp-pressable flex min-h-[46px] items-center justify-center gap-1 rounded-xl border-2 px-2.5 text-xs font-extrabold tabular-nums transition-colors sm:text-sm ${
                        selected
                          ? 'border-[#D97706] bg-[#FEF3C7] text-[#92400E] shadow-xs'
                          : 'border-[#E2E8F0] bg-white text-[#334155] hover:border-[#94A3B8]'
                      }`}
                    >
                      {selected && (
                        <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      )}
                      <span>{sec === 0 ? 'Nonaktif' : `${sec} Detik`}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Row 3: Audio Otomatis + Pembahasan Waktu Habis + Info Acak Kolom */}
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-12">
            {/* Audio Otomatis Toggle */}
            <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 sm:col-span-4">
              <div className="flex items-center gap-2.5">
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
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
                <div>
                  <p className="text-xs font-extrabold text-[#151B26]">
                    Audio Otomatis
                  </p>
                  <p className="text-[11px] text-[#64748B]">
                    Lafalkan pasangan saat cocok
                  </p>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={config.autoAudio}
                aria-label="Toggle Audio Otomatis"
                data-testid="match-lobby-audio-toggle"
                onClick={() =>
                  onChangeConfig({...config, autoAudio: !config.autoAudio})
                }
                className={`min-h-[40px] shrink-0 rounded-xl border-2 px-3 text-xs font-extrabold transition-colors ${
                  config.autoAudio
                    ? 'border-[#0F766E] bg-[#0F766E] text-white'
                    : 'border-[#CBD5E1] bg-white text-[#475569]'
                }`}
              >
                {config.autoAudio ? 'Aktif' : 'Bisu'}
              </button>
            </div>

            {/* Pembahasan Saat Waktu Habis Toggle */}
            <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 sm:col-span-4">
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-[#151B26]">
                  Pembahasan Waktu Habis
                </p>
                <p className="text-[11px] text-[#64748B]">
                  Garis bantu netral jika waktu 00:00
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={config.showDiscussionOnTimeout}
                aria-label="Toggle Tampilkan Pembahasan Saat Waktu Habis"
                data-testid="match-lobby-discussion-toggle"
                onClick={() =>
                  onChangeConfig({
                    ...config,
                    showDiscussionOnTimeout: !config.showDiscussionOnTimeout,
                  })
                }
                className={`min-h-[40px] shrink-0 rounded-xl border-2 px-3 text-xs font-extrabold transition-colors ${
                  config.showDiscussionOnTimeout
                    ? 'border-[#1B4FD8] bg-[#1B4FD8] text-white'
                    : 'border-[#CBD5E1] bg-white text-[#475569]'
                }`}
              >
                {config.showDiscussionOnTimeout ? 'Aktif' : 'Off'}
              </button>
            </div>

            {/* Acak Kolom Info */}
            <div className="flex items-center gap-2.5 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 sm:col-span-4">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#CCFBF1] text-[#0F766E]">
                <Shuffle className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-[#151B26]">
                  Acak Kolom Kanan Otomatis
                </p>
                <p className="text-[11px] leading-tight text-[#64748B]">
                  Tidak pernah sejajar lurus 1-1
                </p>
              </div>
            </div>
          </div>

          {/* Row 4: Primary Start Action */}
          <div className="mt-4 flex flex-col items-stretch justify-between gap-2.5 border-t border-[#E2E8F0] pt-3.5 sm:flex-row sm:items-center">
            <p className="text-xs font-medium text-[#64748B]">
              Mendukung sentuhan jari, seret garis, maupun navigasi keyboard (<span className="font-bold text-[#334155]">Tab / Panah + Enter</span>).
            </p>

            <button
              type="button"
              data-testid="match-start-btn"
              data-start="true"
              disabled={!canStart}
              onClick={onStartGame}
              className={`sdp-pressable inline-flex items-center justify-center gap-2.5 rounded-2xl border-2 border-[#B45309] border-b-[5px] bg-[#F59E0B] px-8 text-base font-extrabold text-[#151B26] shadow-sm transition-transform hover:bg-[#FBBF24] active:translate-y-[2px] disabled:cursor-not-allowed disabled:border-[#CBD5E1] disabled:bg-[#E2E8F0] disabled:text-[#64748B] whitespace-nowrap sm:text-lg ${
                childTouchZone
                  ? 'min-h-[64px]'
                  : 'min-h-[56px] min-[1440px]:min-h-[68px]!'
              }`}
            >
              <Play className="h-5 w-5 shrink-0 fill-current" aria-hidden="true" />
              <span>Mulai Bermain</span>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};
