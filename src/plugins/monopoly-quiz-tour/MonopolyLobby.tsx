import React, {useState} from 'react';
import {
  Bot,
  Check,
  Compass,
  Copy,
  FolderOpen,
  Globe,
  LogOut,
  Play,
  Plus,
  Sparkles,
  Users,
  Volume2,
  VolumeX,
  WifiOff,
  Wind,
  Zap,
} from 'lucide-react';
import {
  BOT_DIFFICULTIES,
  BOT_DIFFICULTY_LABELS,
  BOT_PROFILES,
  isValidRoomCode,
  normalizeRoomCode,
  type BotDifficulty,
  type OnlineMatchState,
  type PlayMode,
  type QuestionPackRecord,
} from '../../sdk';
import {
  BOARD_THEMES,
  PAWN_MASCOTS,
  TEAM_DEFAULT_NAMES,
  getRegionPreviewForTheme,
  type MonopolyBoardThemeId,
  type MonopolyPawnId,
} from './boardCities';
import type {MonopolyConfig} from './engine';

export interface MonopolyLobbyProps {
  activePack: QuestionPackRecord | null;
  availablePacks?: QuestionPackRecord[];
  compatibleQuestionCount: number;
  loadingQuestions: boolean;
  isOnline: boolean;
  config: MonopolyConfig;
  sfxMuted: boolean;
  reducedMotion: boolean;
  childTouchZone: boolean;
  onlineState: OnlineMatchState | null;
  onlineBusy: boolean;
  onlineError: string | null;
  onlineDisplayName: string;
  onChangeOnlineDisplayName: (name: string) => void;
  onCreateOnlineRoom: () => void;
  onJoinOnlineRoom: (code: string) => void;
  onStartQuickMatch: () => void;
  onLeaveOnlineRoom: () => void;
  onLaunchOnlineMatch: () => void;
  onChangeConfig: (updater: (prev: MonopolyConfig) => MonopolyConfig) => void;
  onToggleSfx: () => void;
  onToggleReducedMotion: () => void;
  onSelectPack?: (packId: string) => void;
  onCreateNewPack?: () => void;
  onExitToHub?: () => void;
  onStart: () => void;
}

/**
 * Custom inline SVG Nusantara Compass & Golden Monument Emblem
 * Crafted specifically for Game 18 Title Lockup.
 */
const NusantaraCrestEmblem: React.FC = () => (
  <svg
    viewBox="0 0 64 64"
    className="h-14 w-14 shrink-0 sm:h-16 sm:w-16"
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="nusaCrestBg" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#0F766E" />
        <stop offset="100%" stopColor="#065F46" />
      </linearGradient>
      <linearGradient id="nusaGold" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#FEF08A" />
        <stop offset="55%" stopColor="#F59E0B" />
        <stop offset="100%" stopColor="#B45309" />
      </linearGradient>
    </defs>
    <rect x="4" y="6" width="56" height="54" rx="16" fill="#5A3825" />
    <rect x="4" y="4" width="56" height="54" rx="16" fill="url(#nusaCrestBg)" />
    <rect
      x="7"
      y="7"
      width="50"
      height="48"
      rx="13"
      fill="none"
      stroke="#FCD34D"
      strokeWidth="1.5"
      strokeOpacity="0.65"
    />
    <path
      d="M12 45 Q22 40 32 45 T52 45 L52 51 Q32 54 12 51 Z"
      fill="#14B8A6"
      fillOpacity="0.55"
    />
    <rect x="20" y="38" width="24" height="5" rx="2" fill="url(#nusaGold)" />
    <polygon points="27,38 30,17 34,17 37,38" fill="#FFFDF5" />
    <path
      d="M32 9 C35.5 13 35.5 16.5 32 18 C28.5 16.5 28.5 13 32 9 Z"
      fill="url(#nusaGold)"
    />
    <path
      d="M47 16 L48.5 19.5 L52 21 L48.5 22.5 L47 26 L45.5 22.5 L42 21 L45.5 19.5 Z"
      fill="#FEF08A"
    />
  </svg>
);

export const MonopolyLobby: React.FC<MonopolyLobbyProps> = ({
  activePack,
  availablePacks = [],
  compatibleQuestionCount,
  loadingQuestions,
  isOnline,
  config,
  sfxMuted,
  reducedMotion,
  childTouchZone,
  onlineState,
  onlineBusy,
  onlineError,
  onlineDisplayName,
  onChangeOnlineDisplayName,
  onCreateOnlineRoom,
  onJoinOnlineRoom,
  onStartQuickMatch,
  onLeaveOnlineRoom,
  onLaunchOnlineMatch,
  onChangeConfig,
  onToggleSfx,
  onToggleReducedMotion,
  onSelectPack,
  onCreateNewPack,
  onExitToHub,
  onStart,
}) => {
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);

  const canStartLocal = !loadingQuestions && compatibleQuestionCount > 0;
  const normalizedJoinCode = normalizeRoomCode(joinCodeInput);
  const joinCodeValid = isValidRoomCode(normalizedJoinCode);

  const isOnlineReadyToLaunch = Boolean(
    onlineState &&
      onlineState.roomCode &&
      onlineState.players.length >= 2 &&
      canStartLocal,
  );

  const activeThemeMeta =
    BOARD_THEMES.find((t) => t.id === config.boardTheme) ?? BOARD_THEMES[0];
  const regionPreviews = getRegionPreviewForTheme(config.boardTheme);

  const setPlayMode = (playMode: PlayMode) => {
    if (playMode === 'online_match' && !isOnline) return;
    if (config.playMode === 'online_match' && playMode !== 'online_match') {
      onLeaveOnlineRoom();
    }
    onChangeConfig((prev) => ({...prev, playMode}));
  };

  const setBoardTheme = (boardTheme: MonopolyBoardThemeId) => {
    onChangeConfig((prev) => ({...prev, boardTheme}));
  };

  const setTeamCount = (teamCount: 2 | 3 | 4) => {
    onChangeConfig((prev) => ({...prev, teamCount}));
  };

  const setBotCount = (botCount: 1 | 2 | 3) => {
    onChangeConfig((prev) => ({...prev, botCount}));
  };

  const setBotDifficulty = (botDifficulty: BotDifficulty) => {
    onChangeConfig((prev) => ({...prev, botDifficulty}));
  };

  const setTeamName = (index: number, value: string) => {
    onChangeConfig((prev) => {
      const nextNames = [...prev.teamNames];
      nextNames[index] = value;
      return {...prev, teamNames: nextNames};
    });
  };

  const setSoloPawn = (pawnId: MonopolyPawnId) => {
    onChangeConfig((prev) => ({...prev, soloPawnId: pawnId}));
  };

  const handleCopyCode = () => {
    if (!onlineState?.roomCode) return;
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(onlineState.roomCode).catch(() => {});
    }
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 1800);
  };

  return (
    <div
      data-testid="monopoly-lobby"
      className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-[#F7F3EA] px-3 py-3 sm:px-6 sm:py-5"
    >
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 sm:gap-5">
        {/* Hero Title Card — Warm Nusantara Tabletop Identity */}
        <section className="rounded-3xl border border-[#DFD2BE] bg-[#FFFDF8] p-4 shadow-xs sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3.5">
              <NusantaraCrestEmblem />
              <div className="min-w-0">
                <h1 className="font-display text-xl font-extrabold tracking-tight text-[#1E293B] sm:text-3xl">
                  Monopoli Keliling Nusantara!
                </h1>
                <p className="mt-1 text-xs font-medium text-[#526071] sm:text-sm">
                  3 Tema Papan 2.5D · Solo, Bot AI, 2–4 Regu Kelas &amp; Tanding Online
                </p>
              </div>
            </div>

            {/* Compact Sound & Reduced Motion Controls */}
            <div className="flex items-center gap-2 self-start sm:self-center">
              <button
                type="button"
                data-testid="monopoly-lobby-sfx-btn"
                onClick={onToggleSfx}
                aria-label={sfxMuted ? 'Aktifkan suara game' : 'Senyapkan suara game'}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#DFD2BE] bg-[#FAF6EE] px-3 text-xs font-bold text-[#334155] transition-colors hover:bg-[#EFE7D8] whitespace-nowrap shrink-0"
              >
                {sfxMuted ? (
                  <VolumeX className="h-4 w-4 text-[#B45309]" aria-hidden="true" />
                ) : (
                  <Volume2 className="h-4 w-4 text-[#0F766E]" aria-hidden="true" />
                )}
                <span>{sfxMuted ? 'Senyap' : 'Suara Aktif'}</span>
              </button>

              <button
                type="button"
                data-testid="monopoly-lobby-motion-btn"
                onClick={onToggleReducedMotion}
                aria-pressed={reducedMotion}
                className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                  reducedMotion
                    ? 'border-[#0F766E] bg-[#CCFBF1] text-[#0F766E]'
                    : 'border-[#DFD2BE] bg-[#FAF6EE] text-[#334155] hover:bg-[#EFE7D8]'
                }`}
              >
                <Wind className="h-4 w-4" aria-hidden="true" />
                <span>{reducedMotion ? 'Animasi Ringan' : 'Animasi 60fps'}</span>
              </button>
            </div>
          </div>

          {/* Active Pack Bar & Direct Switcher */}
          <div className="mt-4 flex flex-col gap-2.5 border-t border-[#ECE2D0] pt-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#64748B]">
                Paket Soal Aktif
              </p>
              {activePack ? (
                <p className="mt-0.5 truncate text-sm font-bold text-[#1E293B]">
                  {activePack.title}{' '}
                  <span className="font-semibold text-[#0F766E]">
                    · {loadingQuestions ? 'Memuat...' : `${compatibleQuestionCount} soal siap dimainkan`}
                  </span>
                </p>
              ) : (
                <p className="mt-0.5 text-sm font-bold text-[#B45309]">
                  Belum ada paket soal dipilih
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {availablePacks.length > 0 && onSelectPack && (
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#475569]">
                  <span className="sr-only">Pilih paket soal</span>
                  <select
                    data-testid="monopoly-pack-select"
                    value={activePack?.id ?? ''}
                    onChange={(e) => onSelectPack(e.target.value)}
                    className="min-h-[42px] max-w-[260px] rounded-xl border border-[#D8C7B2] bg-white px-3 text-xs font-bold text-[#1E293B] focus:border-[#0F766E] focus:outline-none sm:max-w-[300px]"
                  >
                    {availablePacks.map((pack) => (
                      <option key={pack.id} value={pack.id}>
                        {pack.title.includes(`Fase ${pack.phase}`)
                          ? pack.title
                          : `${pack.title} (Fase ${pack.phase})`}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              {onCreateNewPack && (
                <button
                  type="button"
                  onClick={onCreateNewPack}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#D8C7B2] bg-white px-3 text-xs font-bold text-[#1E293B] transition-colors hover:bg-[#FAF6EE] whitespace-nowrap shrink-0"
                >
                  <Plus className="h-4 w-4 text-[#0F766E]" aria-hidden="true" />
                  <span>Buat Paket</span>
                </button>
              )}
            </div>
          </div>

          {!loadingQuestions && compatibleQuestionCount === 0 && (
            <div
              data-testid="monopoly-empty-pack-notice"
              className="mt-4 flex flex-col gap-3 rounded-2xl border border-[#FCD34D] bg-[#FFFBEB] p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <p className="text-sm font-extrabold text-[#92400E]">
                  Paket ini belum memiliki soal Pilihan Ganda, Benar/Salah, atau Kelompok
                </p>
                <p className="mt-0.5 text-xs font-medium text-[#78350F]">
                  Pilih paket lain di atas atau kembali ke daftar paket agar tur bisa dimulai.
                </p>
              </div>
              {onExitToHub && (
                <button
                  type="button"
                  onClick={onExitToHub}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#B45309] px-4 text-xs font-extrabold text-white hover:bg-[#92400E] whitespace-nowrap shrink-0"
                >
                  <FolderOpen className="h-4 w-4" aria-hidden="true" />
                  <span>Pilih Paket Lain</span>
                </button>
              )}
            </div>
          )}
        </section>

        {/* Two-Column Setup Grid */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Left: 4 Play Modes + Mode-Specific Setup */}
          <section className="flex flex-col justify-between gap-4 rounded-3xl border border-[#DFD2BE] bg-[#FFFDF8] p-4 shadow-xs sm:p-5 lg:col-span-7">
            <div className="flex flex-col gap-4">
              <div>
                <h2 className="font-display text-base font-extrabold text-[#1E293B]">
                  1. Pilih Mode Permainan
                </h2>
                <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {/* Mode 1: Solo */}
                  <button
                    type="button"
                    data-testid="monopoly-mode-solo"
                    onClick={() => setPlayMode('solo')}
                    className={`flex min-h-[72px] flex-col items-start justify-center rounded-2xl border-2 p-3 text-left transition-all ${
                      config.playMode === 'solo'
                        ? 'border-[#0F766E] bg-[#ECFDF5] shadow-xs'
                        : 'border-[#E6DAC8] bg-white hover:border-[#C5B39A]'
                    }`}
                  >
                    <span className="flex items-center gap-2 text-sm font-extrabold text-[#0F172A]">
                      <Compass className="h-4 w-4 text-[#0F766E]" aria-hidden="true" />
                      <span>Tur Solo</span>
                    </span>
                    <span className="mt-0.5 text-xs font-medium text-[#475569]">
                      Bangun monumen emas mandiri sepanjang paket soal
                    </span>
                  </button>

                  {/* Mode 2: Vs Bot AI (Offline) */}
                  <button
                    type="button"
                    data-testid="monopoly-mode-vs-bot"
                    onClick={() => setPlayMode('vs_bot')}
                    className={`flex min-h-[72px] flex-col items-start justify-center rounded-2xl border-2 p-3 text-left transition-all ${
                      config.playMode === 'vs_bot'
                        ? 'border-[#D97706] bg-[#FFFBEB] shadow-xs'
                        : 'border-[#E6DAC8] bg-white hover:border-[#C5B39A]'
                    }`}
                  >
                    <span className="flex items-center gap-2 text-sm font-extrabold text-[#0F172A]">
                      <Bot className="h-4 w-4 text-[#D97706]" aria-hidden="true" />
                      <span>Adu Tur Bot AI</span>
                    </span>
                    <span className="mt-0.5 text-xs font-medium text-[#475569]">
                      Lawan 1–3 Bot cerdas 100% offline tanpa internet
                    </span>
                  </button>

                  {/* Mode 3: Local Teams (2-4 Regu Kelas) */}
                  <button
                    type="button"
                    data-testid="monopoly-mode-teams"
                    onClick={() => setPlayMode('local_teams')}
                    className={`flex min-h-[72px] flex-col items-start justify-center rounded-2xl border-2 p-3 text-left transition-all ${
                      config.playMode === 'local_teams'
                        ? 'border-[#1D4ED8] bg-[#EFF6FF] shadow-xs'
                        : 'border-[#E6DAC8] bg-white hover:border-[#C5B39A]'
                    }`}
                  >
                    <span className="flex items-center gap-2 text-sm font-extrabold text-[#0F172A]">
                      <Users className="h-4 w-4 text-[#1D4ED8]" aria-hidden="true" />
                      <span>Pesta 2–4 Regu Kelas</span>
                    </span>
                    <span className="mt-0.5 text-xs font-medium text-[#475569]">
                      Regu bergantian menjawab soal di 1 papan IFP
                    </span>
                  </button>

                  {/* Mode 4: Online Match */}
                  <button
                    type="button"
                    data-testid="monopoly-mode-online"
                    disabled={!isOnline}
                    onClick={() => setPlayMode('online_match')}
                    className={`flex min-h-[72px] flex-col items-start justify-center rounded-2xl border-2 p-3 text-left transition-all ${
                      !isOnline
                        ? 'cursor-not-allowed border-[#E2E8F0] bg-[#F8FAFC] opacity-70'
                        : config.playMode === 'online_match'
                          ? 'border-[#7C3AED] bg-[#F5F3FF] shadow-xs'
                          : 'border-[#E6DAC8] bg-white hover:border-[#C5B39A]'
                    }`}
                  >
                    <span className="flex items-center gap-2 text-sm font-extrabold text-[#0F172A]">
                      {isOnline ? (
                        <Globe className="h-4 w-4 text-[#7C3AED]" aria-hidden="true" />
                      ) : (
                        <WifiOff className="h-4 w-4 text-[#64748B]" aria-hidden="true" />
                      )}
                      <span>Tanding Online</span>
                    </span>
                    <span className="mt-0.5 text-xs font-medium text-[#475569]">
                      {isOnline
                        ? 'Ruang Privat 6-Digit atau Cari Lawan Cepat'
                        : 'Perlu koneksi internet untuk tanding online'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Mode-Specific Panel */}
              {config.playMode === 'local_teams' && (
                <div className="border-t border-[#ECE2D0] pt-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-display text-sm font-extrabold text-[#1E293B]">
                      2. Jumlah &amp; Nama Regu
                    </h3>
                    <div className="flex items-center gap-1 rounded-xl bg-[#F3ECE0] p-1">
                      {([2, 3, 4] as const).map((count) => (
                        <button
                          key={count}
                          type="button"
                          data-testid={`monopoly-team-count-${count}`}
                          onClick={() => setTeamCount(count)}
                          className={`min-h-[34px] rounded-lg px-3 text-xs font-extrabold transition-colors whitespace-nowrap ${
                            config.teamCount === count
                              ? 'bg-[#1D4ED8] text-white'
                              : 'text-[#475569] hover:text-[#0F172A]'
                          }`}
                        >
                          {count} Regu
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {Array.from({length: config.teamCount}, (_, idx) => {
                      const mascot = PAWN_MASCOTS[idx % PAWN_MASCOTS.length];
                      return (
                        <label
                          key={mascot.id}
                          className="flex items-center gap-2.5 rounded-2xl border border-[#E2D6C3] bg-white px-3 py-2"
                        >
                          <span
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-lg"
                            style={{backgroundColor: mascot.bgSoftHex}}
                            aria-hidden="true"
                          >
                            {mascot.emoji}
                          </span>
                          <input
                            type="text"
                            maxLength={18}
                            aria-label={`Nama Regu ${idx + 1}`}
                            value={config.teamNames[idx] ?? TEAM_DEFAULT_NAMES[idx]}
                            onChange={(e) => setTeamName(idx, e.target.value)}
                            placeholder={TEAM_DEFAULT_NAMES[idx]}
                            className="min-w-0 flex-1 bg-transparent text-sm font-bold text-[#1E293B] focus:outline-none"
                          />
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              {config.playMode === 'vs_bot' && (
                <div
                  data-testid="monopoly-bot-config"
                  className="flex flex-col gap-3.5 border-t border-[#ECE2D0] pt-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-display text-sm font-extrabold text-[#1E293B]">
                      2. Atur Lawan Bot AI (Offline)
                    </h3>
                    <div className="flex items-center gap-1 rounded-xl bg-[#F3ECE0] p-1">
                      {([1, 2, 3] as const).map((count) => (
                        <button
                          key={count}
                          type="button"
                          data-testid={`monopoly-bot-count-${count}`}
                          onClick={() => setBotCount(count)}
                          className={`min-h-[34px] rounded-lg px-3 text-xs font-extrabold transition-colors whitespace-nowrap ${
                            config.botCount === count
                              ? 'bg-[#D97706] text-white'
                              : 'text-[#475569] hover:text-[#0F172A]'
                          }`}
                        >
                          {count} Bot
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    {BOT_DIFFICULTIES.map((diff) => {
                      const profile = BOT_PROFILES[diff];
                      const active = config.botDifficulty === diff;
                      return (
                        <button
                          key={diff}
                          type="button"
                          data-testid={`monopoly-bot-diff-${diff}`}
                          onClick={() => setBotDifficulty(diff)}
                          className={`flex flex-col items-start rounded-2xl border-2 px-3 py-2.5 text-left transition-all ${
                            active
                              ? 'border-[#D97706] bg-[#FFFBEB]'
                              : 'border-[#E6DAC8] bg-white hover:border-[#C5B39A]'
                          }`}
                        >
                          <span className="text-xs font-extrabold text-[#0F172A]">
                            🤖 {BOT_DIFFICULTY_LABELS[diff]}
                          </span>
                          <span className="mt-0.5 text-[11px] font-medium text-[#526071]">
                            {profile.displayName}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {config.playMode === 'online_match' && (
                <div
                  data-testid="monopoly-online-panel"
                  className="flex flex-col gap-3 border-t border-[#ECE2D0] pt-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-display text-sm font-extrabold text-[#1E293B]">
                      2. Lobi Tanding Online (Aman Anak)
                    </h3>
                    {onlineState?.roomCode && (
                      <button
                        type="button"
                        data-testid="monopoly-online-leave-btn"
                        onClick={onLeaveOnlineRoom}
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-[#E2D6C3] bg-white px-2.5 text-xs font-bold text-[#B91C1C] hover:bg-[#FEF2F2]"
                      >
                        <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Keluar Ruang</span>
                      </button>
                    )}
                  </div>

                  {!onlineState?.roomCode ? (
                    <>
                      <label className="flex items-center gap-2 rounded-2xl border border-[#E2D6C3] bg-white px-3 py-2">
                        <span className="text-xs font-bold text-[#64748B] whitespace-nowrap">
                          Nama Tampil:
                        </span>
                        <input
                          type="text"
                          data-testid="monopoly-online-name-input"
                          maxLength={18}
                          value={onlineDisplayName}
                          onChange={(e) => onChangeOnlineDisplayName(e.target.value)}
                          placeholder="Penjelajah Kelas"
                          className="min-w-0 flex-1 bg-transparent text-sm font-bold text-[#1E293B] focus:outline-none"
                        />
                      </label>

                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <button
                          type="button"
                          data-testid="monopoly-online-quickmatch-btn"
                          disabled={onlineBusy || !canStartLocal}
                          onClick={onStartQuickMatch}
                          className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-[#7C3AED] px-4 text-xs font-extrabold text-white hover:bg-[#6D28D9] disabled:opacity-50"
                        >
                          <Zap className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span>
                            {onlineBusy ? 'Mencari Lawan...' : 'Cari Lawan Cepat'}
                          </span>
                        </button>

                        <button
                          type="button"
                          data-testid="monopoly-online-create-room-btn"
                          disabled={onlineBusy || !canStartLocal}
                          onClick={onCreateOnlineRoom}
                          className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border-2 border-[#7C3AED] bg-white px-4 text-xs font-extrabold text-[#6D28D9] hover:bg-[#F5F3FF] disabled:opacity-50"
                        >
                          <Globe className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span>Buat Ruang Privat 6-Digit</span>
                        </button>
                      </div>

                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          data-testid="monopoly-online-join-input"
                          maxLength={6}
                          value={joinCodeInput}
                          onChange={(e) =>
                            setJoinCodeInput(e.target.value.toUpperCase())
                          }
                          placeholder="Kode 6-Digit (mis. K7M9P2)"
                          aria-label="Masukkan kode ruang privat 6 digit"
                          className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-[#D8C7B2] bg-white px-3 text-xs font-extrabold tracking-widest text-[#1E293B] uppercase focus:border-[#7C3AED] focus:outline-none"
                        />
                        <button
                          type="button"
                          data-testid="monopoly-online-join-btn"
                          disabled={onlineBusy || !joinCodeValid || !canStartLocal}
                          onClick={() => onJoinOnlineRoom(normalizedJoinCode)}
                          className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#1E293B] px-4 text-xs font-extrabold text-white hover:bg-[#0F172A] disabled:opacity-40 whitespace-nowrap shrink-0"
                        >
                          Gabung
                        </button>
                      </div>
                    </>
                  ) : (
                    <div
                      data-testid="monopoly-online-room-card"
                      className="rounded-2xl border-2 border-[#DDD6FE] bg-[#FAF8FF] p-3.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-[11px] font-bold text-[#6D28D9]">
                            {onlineState.opponentKind === 'bot'
                              ? 'Mode Cari Lawan · 🤖 Lawan Bot AI'
                              : 'Kode Ruang Privat'}
                          </p>
                          <div className="mt-0.5 flex items-center gap-2">
                            <span
                              data-testid="monopoly-online-room-code"
                              className="font-display text-xl font-extrabold tracking-widest text-[#1E293B]"
                            >
                              {onlineState.roomCode}
                            </span>
                            <button
                              type="button"
                              onClick={handleCopyCode}
                              className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-[#DDD6FE] bg-white px-2 text-[11px] font-bold text-[#6D28D9] hover:bg-[#F5F3FF]"
                            >
                              {copiedCode ? (
                                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                              )}
                              <span>{copiedCode ? 'Tersalin' : 'Salin'}</span>
                            </button>
                          </div>
                        </div>

                        {onlineState.opponentKind === 'bot' && (
                          <span
                            data-testid="monopoly-online-bot-fallback-badge"
                            className="rounded-lg bg-[#FEF3C7] px-2.5 py-1 text-xs font-extrabold text-[#92400E]"
                          >
                            🤖 Lawan Bot AI
                          </span>
                        )}
                      </div>

                      {onlineState.statusNotice && (
                        <p className="mt-2 text-xs font-semibold text-[#5B21B6]">
                          {onlineState.statusNotice}
                        </p>
                      )}

                      <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {onlineState.players.map((p) => (
                          <div
                            key={p.playerId}
                            className="flex items-center justify-between rounded-xl border border-[#E9D5FF] bg-white px-3 py-2 text-xs"
                          >
                            <span className="truncate font-extrabold text-[#1E293B]">
                              {p.isBot ? '🤖 ' : '🧭 '}
                              {p.displayName}
                              {p.playerId === onlineState.localPlayerId
                                ? ' (Kamu)'
                                : ''}
                            </span>
                            <span className="font-bold text-[#0F766E]">
                              {p.ready ? 'Siap' : 'Menunggu'}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {onlineError && (
                    <p
                      role="alert"
                      className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs font-bold text-[#B91C1C]"
                    >
                      {onlineError}
                    </p>
                  )}
                </div>
              )}

              {/* Solo / Vs Bot / Online Mascot Selector */}
              {config.playMode !== 'local_teams' && (
                <div className="border-t border-[#ECE2D0] pt-4">
                  <h3 className="font-display text-sm font-extrabold text-[#1E293B]">
                    {config.playMode === 'solo'
                      ? '2. Pilih Maskot Pion'
                      : '3. Pilih Maskot Pionmu'}
                  </h3>
                  <div className="mt-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    {PAWN_MASCOTS.map((mascot) => {
                      const selected = config.soloPawnId === mascot.id;
                      return (
                        <button
                          key={mascot.id}
                          type="button"
                          data-testid={`monopoly-pawn-${mascot.id}`}
                          onClick={() => setSoloPawn(mascot.id)}
                          className={`flex flex-col items-center rounded-2xl border-2 px-2.5 py-2.5 text-center transition-all ${
                            selected
                              ? 'border-[#D97706] bg-[#FFFBEB] shadow-xs'
                              : 'border-[#E6DAC8] bg-white hover:border-[#C5B39A]'
                          }`}
                        >
                          <span
                            className="flex h-10 w-10 items-center justify-center rounded-full border-2 text-xl"
                            style={{
                              backgroundColor: mascot.bgSoftHex,
                              borderColor: mascot.accentHex,
                            }}
                            aria-hidden="true"
                          >
                            {mascot.emoji}
                          </span>
                          <span className="mt-1.5 text-xs font-extrabold text-[#1E293B]">
                            {mascot.shortName}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Dynamic 4-Region Route Preview matching Selected Board Theme */}
            <div className="grid grid-cols-2 gap-2 border-t border-[#ECE2D0] pt-3.5 text-xs sm:grid-cols-4">
              {regionPreviews.map((reg) => (
                <div
                  key={reg.id}
                  className="rounded-xl border border-[#EAE0D0] bg-[#FAF7F0] px-2.5 py-2"
                >
                  <p className="font-extrabold" style={{color: reg.color}}>
                    {reg.name}
                  </p>
                  <p className="mt-0.5 truncate text-[11px] font-medium text-[#526071]">
                    {reg.cities}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* Right: Interactive 3-Theme Board Selector & Start CTA */}
          <section className="flex flex-col justify-between gap-4 rounded-3xl border border-[#DFD2BE] bg-[#FFFDF8] p-4 shadow-xs sm:p-5 lg:col-span-5">
            <div>
              <h2 className="font-display text-base font-extrabold text-[#1E293B]">
                Pilih Tema Papan 2.5D
              </h2>
              <div className="mt-2.5 flex flex-col gap-2">
                {BOARD_THEMES.map((theme) => {
                  const isActive = config.boardTheme === theme.id;
                  return (
                    <button
                      key={theme.id}
                      type="button"
                      data-testid={`monopoly-theme-${theme.id}`}
                      aria-pressed={isActive}
                      onClick={() => setBoardTheme(theme.id)}
                      className={`flex items-center gap-3 rounded-2xl border-2 px-3.5 py-2.5 text-left transition-all ${
                        isActive
                          ? 'border-[#0F766E] bg-[#ECFDF5] shadow-xs'
                          : 'border-[#EAE0D0] bg-white hover:border-[#C5B39A]'
                      }`}
                    >
                      <span
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-2xl"
                        style={{backgroundColor: theme.plazaWaterStartHex}}
                        aria-hidden="true"
                      >
                        {theme.emoji}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-extrabold text-[#1E293B]">
                          {theme.name}
                        </p>
                        <p className="truncate text-xs font-medium text-[#526071]">
                          {theme.subtitle}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="mt-4 border-t border-[#ECE2D0] pt-3 text-xs font-medium text-[#475569]">
                <p className="font-bold text-[#0F766E]">
                  Aturan Ramah Anak &amp; Anti-Stres:
                </p>
                <p className="mt-1 leading-relaxed">
                  Tanpa penjara &amp; tanpa denda bangkrut · Jawaban salah tetap
                  dapat Dadu Langkah Kecil (1–3) + 50 🪙 · Mampir ke kota teman
                  saling memberi bonus wisata!
                </p>
              </div>
            </div>

            {config.playMode === 'online_match' ? (
              <button
                type="button"
                data-testid="monopoly-start-online-btn"
                disabled={!isOnlineReadyToLaunch}
                onClick={onLaunchOnlineMatch}
                className={`sdp-pressable inline-flex w-full items-center justify-center gap-2.5 rounded-2xl px-6 text-base font-extrabold text-white shadow-sm transition-colors whitespace-nowrap ${
                  childTouchZone ? 'min-h-[64px]' : 'min-h-[58px]'
                } ${
                  isOnlineReadyToLaunch
                    ? 'bg-[#7C3AED] hover:bg-[#6D28D9]'
                    : 'cursor-not-allowed bg-[#94A3B8]'
                }`}
              >
                <Play className="h-5 w-5 fill-current shrink-0" aria-hidden="true" />
                <span>
                  {isOnlineReadyToLaunch
                    ? `Mulai Tanding · ${activeThemeMeta.name}`
                    : onlineState?.roomCode
                      ? 'Menunggu Lawan Bergabung...'
                      : 'Cari Lawan atau Buat Ruang Dulu'}
                </span>
              </button>
            ) : (
              <button
                type="button"
                data-testid="monopoly-start-btn"
                data-start="true"
                disabled={!canStartLocal}
                onClick={onStart}
                className={`sdp-pressable inline-flex w-full items-center justify-center gap-2.5 rounded-2xl px-6 text-base font-extrabold text-white shadow-sm transition-colors whitespace-nowrap ${
                  childTouchZone ? 'min-h-[64px]' : 'min-h-[58px]'
                } ${
                  canStartLocal
                    ? 'bg-[#0F766E] hover:bg-[#0D625B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E]'
                    : 'cursor-not-allowed bg-[#94A3B8]'
                }`}
              >
                {canStartLocal ? (
                  <>
                    <Play className="h-5 w-5 fill-current shrink-0" aria-hidden="true" />
                    <span>
                      {config.playMode === 'vs_bot'
                        ? `Mulai Adu Bot · ${activeThemeMeta.name}`
                        : `Mulai ${activeThemeMeta.name}!`}
                    </span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-5 w-5 shrink-0" aria-hidden="true" />
                    <span>Pilih Paket Soal Dulu</span>
                  </>
                )}
              </button>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
