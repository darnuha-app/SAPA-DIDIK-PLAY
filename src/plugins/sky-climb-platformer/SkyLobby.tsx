import React, {useEffect, useState} from 'react';
import {
  BookOpen,
  Bot,
  Compass,
  Feather,
  Globe,
  Mountain,
  Play,
  Plus,
  Sparkles,
  User,
  Users,
  Volume2,
  VolumeX,
  WifiOff,
  Zap,
} from 'lucide-react';
import {
  BOT_DIFFICULTIES,
  BOT_PROFILES,
  normalizeRoomCode,
  type BotDifficulty,
  type OnlineMatchState,
  type PlayMode,
  type QuestionPackRecord,
} from '../../sdk';
import {
  SKY_CLIMB_SUPPORTED_TYPES,
  type SkyControlStyle,
  type SkyExpeditionScope,
  type SkyGraphicsQuality,
  type SkyQuizConfig,
} from './engine';
import {SKY_MASCOTS, TEAM_RELAY_PALETTE} from './skyBiomes';

export interface SkyLobbyProps {
  activePack: QuestionPackRecord | null;
  availablePacks: QuestionPackRecord[];
  compatibleQuestionCount: number;
  config: SkyQuizConfig;
  soundMuted: boolean;
  reducedMotion: boolean;
  childTouchZone: boolean;
  isOnline: boolean;
  onlineDisplayName: string;
  onlineState: OnlineMatchState | null;
  onlineBusy: boolean;
  onlineError: string | null;
  onChangeOnlineDisplayName: (name: string) => void;
  onCreateOnlineRoom: () => void;
  onJoinOnlineRoom: (code: string) => void;
  onStartQuickMatch: () => void;
  onLeaveOnlineRoom: () => void;
  onLaunchOnlineMatch: () => void;
  onSelectPack?: (packId: string) => void;
  onCreateNewPack?: () => void;
  onChangeConfig: (patch: Partial<SkyQuizConfig>) => void;
  onToggleSound: () => void;
  onToggleReducedMotion: () => void;
  onStartGame: () => void;
}

const PLAY_MODE_OPTIONS: readonly {
  id: PlayMode;
  label: string;
  icon: 'solo' | 'bot' | 'teams' | 'online';
}[] = [
  {id: 'solo', label: 'Solo', icon: 'solo'},
  {id: 'vs_bot', label: 'Lawan Bot', icon: 'bot'},
  {id: 'local_teams', label: 'Regu Kelas', icon: 'teams'},
  {id: 'online_match', label: 'Online', icon: 'online'},
];

const EXPEDITION_OPTIONS: readonly {
  id: SkyExpeditionScope;
  title: string;
  altitudeLabel: string;
  hint: string;
}[] = [
  {
    id: 'kilat_2',
    title: 'Mendaki Kilat',
    altitudeLabel: '2 Puncak · 500m',
    hint: 'Ideal 6–10 soal (~5 menit)',
  },
  {
    id: 'penuh_5',
    title: 'Ekspedisi Penuh',
    altitudeLabel: '5 Puncak · 1.250m',
    hint: 'Ideal 12–22 soal (~10 menit)',
  },
];

const CONTROL_OPTIONS: readonly {
  id: SkyControlStyle;
  title: string;
  desc: string;
}[] = [
  {
    id: 'auto_bounce',
    title: 'Auto-Bounce',
    desc: '1-Tangan · Default Fase A',
  },
  {
    id: 'manual',
    title: 'Mode Manual',
    desc: 'Lompat & Double Jump',
  },
];

export const SkyLobby: React.FC<SkyLobbyProps> = ({
  activePack,
  availablePacks,
  compatibleQuestionCount,
  config,
  soundMuted,
  reducedMotion,
  childTouchZone,
  isOnline,
  onlineDisplayName,
  onlineState,
  onlineBusy,
  onlineError,
  onChangeOnlineDisplayName,
  onCreateOnlineRoom,
  onJoinOnlineRoom,
  onStartQuickMatch,
  onLeaveOnlineRoom,
  onLaunchOnlineMatch,
  onSelectPack,
  onCreateNewPack,
  onChangeConfig,
  onToggleSound,
  onToggleReducedMotion,
  onStartGame,
}) => {
  const [joinCodeInput, setJoinCodeInput] = useState('');

  const isOnlineMode = config.playMode === 'online_match';
  const onlineRoomReady =
    Boolean(onlineState?.roomCode) &&
    ((onlineState?.players.length ?? 0) >= 2 ||
      onlineState?.opponentKind === 'bot');
  const canStartLocal = Boolean(activePack) && compatibleQuestionCount > 0;
  const canLaunchCurrent = isOnlineMode
    ? canStartLocal && isOnline && onlineRoomReady
    : canStartLocal;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!canLaunchCurrent) return;
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLSelectElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (isOnlineMode) {
          onLaunchOnlineMatch();
        } else {
          onStartGame();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [canLaunchCurrent, isOnlineMode, onLaunchOnlineMatch, onStartGame]);

  const compatiblePacks = availablePacks.filter((p) =>
    p.supportedTypes.some((t) => SKY_CLIMB_SUPPORTED_TYPES.includes(t)),
  );

  return (
    <div
      data-testid="sky-lobby"
      className="flex min-h-0 flex-1 items-start justify-center overflow-y-auto bg-[#EFF6FF] p-2.5 sm:p-4 phone-landscape:p-1.5!"
    >
      <div className="my-auto grid w-full max-w-5xl grid-cols-1 gap-3.5 rounded-3xl border border-[#CBD5E1] bg-white p-3.5 shadow-sm sm:p-5 md:grid-cols-12 phone-landscape:grid-cols-12! phone-landscape:gap-2.5! phone-landscape:rounded-2xl! phone-landscape:p-2.5!">
        {/* Left Atmospheric Sky World Preview */}
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-[#BAE6FD] bg-gradient-to-b from-[#0369A1] via-[#0284C7] to-[#BAE6FD] p-4 text-white md:col-span-5 phone-landscape:col-span-5! phone-landscape:gap-1.5! phone-landscape:p-2.5!">
          <div className="space-y-1.5 phone-landscape:space-y-0.5!">
            <div className="text-xs font-bold tracking-wide text-[#FEF08A] phone-landscape:text-[10px]!">
              2.5D–3D Sky Climb Platformer · Platinum
            </div>
            <h1 className="font-display text-2xl font-black tracking-tight text-white drop-shadow-xs sm:text-3xl phone-landscape:text-base!">
              Lompat Awan Ke Puncak!
            </h1>
            <p className="text-xs leading-relaxed text-[#F0F9FF] sm:text-sm phone-landscape:line-clamp-2! phone-landscape:text-[11px]! phone-landscape:leading-snug!">
              Daki 5 bioma langit hingga Singgasana Angkasa, tunggangi Geyser
              Angin, dan isi Stamina Sayap lewat 5 tipe soal!
            </p>
          </div>

          {/* Core Highlight Strip */}
          <div className="grid grid-cols-2 gap-2 text-[#0F172A] phone-landscape:gap-1!">
            <div className="rounded-xl bg-white/94 px-3 py-2 phone-landscape:px-2! phone-landscape:py-1!">
              <div className="flex items-center gap-1.5 text-xs font-black text-[#0369A1] phone-landscape:text-[11px]!">
                <Mountain className="h-3.5 w-3.5 shrink-0" />
                <span>Puncak Langit</span>
              </div>
              <div className="mt-0.5 text-[11px] font-semibold text-[#334155] phone-landscape:text-[10px]!">
                {config.expeditionScope === 'penuh_5'
                  ? '5 Bioma · 1.250m'
                  : '2 Bioma · 500m'}
              </div>
            </div>

            <div className="rounded-xl bg-white/94 px-3 py-2 phone-landscape:px-2! phone-landscape:py-1!">
              <div className="flex items-center gap-1.5 text-xs font-black text-[#B45309] phone-landscape:text-[11px]!">
                <Zap className="h-3.5 w-3.5 shrink-0" />
                <span>Stamina &amp; Geyser</span>
              </div>
              <div className="mt-0.5 text-[11px] font-semibold text-[#334155] phone-landscape:text-[10px]!">
                Updraft + Roket Garuda
              </div>
            </div>
          </div>

          {/* Mascot Selector */}
          <div className="space-y-1.5 phone-landscape:space-y-1!">
            <div className="text-[11px] font-bold text-[#F0F9FF] phone-landscape:text-[10px]!">
              Pilih Maskot Pendaki
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {SKY_MASCOTS.map((m) => {
                const selected = config.mascotId === m.id;
                const shortLabel =
                  m.id === 'garuda' ? 'Garuda' : m.name.split(' ')[0];
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onChangeConfig({mascotId: m.id})}
                    className={`flex flex-col items-center gap-0.5 rounded-xl border px-2 py-2 text-center transition phone-landscape:py-1! ${
                      selected
                        ? 'border-[#FEF08A] bg-[#0F172A] text-white shadow-sm'
                        : 'border-white/50 bg-white/92 text-[#0F172A] hover:bg-white'
                    }`}
                  >
                    <span className="text-lg leading-none phone-landscape:text-sm!">
                      {m.emoji}
                    </span>
                    <span className="w-full truncate text-[11px] font-extrabold phone-landscape:text-[10px]!">
                      {shortLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 rounded-lg bg-[#0F172A]/25 px-2.5 py-1 text-[11px] font-bold text-white phone-landscape:hidden!">
            <Compass className="h-3.5 w-3.5 shrink-0 text-[#FEF08A]" />
            <span>A/D atau Panah Gerak · Space Lompat · Shift Roket · P Jeda</span>
          </div>
        </div>

        {/* Right Setup & Launch Controls */}
        <div className="flex flex-col justify-between gap-2.5 md:col-span-7 phone-landscape:col-span-7! phone-landscape:gap-2!">
          <div className="space-y-2 phone-landscape:space-y-1.5!">
            {/* Pack Selector */}
            <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-2.5 phone-landscape:p-2!">
              <div className="mb-1 flex flex-wrap items-center justify-between gap-1">
                <label
                  htmlFor="sky-pack-select"
                  className="flex items-center gap-1.5 text-xs font-bold text-[#334155]"
                >
                  <BookOpen className="h-3.5 w-3.5 text-[#0284C7]" />
                  <span>Paket Soal Aktif</span>
                </label>
                <span className="text-[11px] font-extrabold tabular-nums text-[#0369A1]">
                  {compatibleQuestionCount} soal siap · Cyclic Mastery Deck
                </span>
              </div>

              {compatiblePacks.length > 0 && onSelectPack ? (
                <select
                  id="sky-pack-select"
                  value={activePack?.id ?? ''}
                  onChange={(e) => onSelectPack(e.target.value)}
                  className="w-full rounded-xl border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs font-bold text-[#0F172A] focus:border-[#0284C7] focus:outline-none sm:text-sm"
                >
                  {compatiblePacks.map((pack) => (
                    <option key={pack.id} value={pack.id}>
                      {pack.title} ({pack.itemCount} soal)
                    </option>
                  ))}
                </select>
              ) : (
                <div className="rounded-xl border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-bold text-[#0F172A]">
                  {activePack?.title ?? 'Belum ada paket soal dipilih'}
                </div>
              )}

              {compatibleQuestionCount === 0 && (
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#FED7AA] bg-[#FFF7ED] px-3 py-2 text-xs font-semibold text-[#9A3412]">
                  <span>
                    Paket ini belum memiliki soal Pilihan Ganda, Benar/Salah,
                    Kelompok, Pasangan, atau Urutan.
                  </span>
                  {onCreateNewPack && (
                    <button
                      type="button"
                      onClick={onCreateNewPack}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#EA580C] px-2.5 py-1 text-xs font-bold text-white hover:bg-[#C2410C]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Buat Paket</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* 4 Play Modes Selector */}
            <div className="space-y-1">
              <div className="text-[11px] font-bold text-[#475569]">
                Mode Bermain
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {PLAY_MODE_OPTIONS.map((m) => {
                  const active = config.playMode === m.id;
                  const disabledOffline = m.id === 'online_match' && !isOnline;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      data-testid={`sky-mode-${m.id}`}
                      onClick={() => onChangeConfig({playMode: m.id})}
                      className={`flex items-center justify-center gap-1 rounded-xl border px-2 py-1.5 text-xs font-black transition phone-landscape:py-1! ${
                        active
                          ? 'border-[#0284C7] bg-[#0284C7] text-white shadow-xs'
                          : disabledOffline
                            ? 'border-[#E2E8F0] bg-[#F8FAFC] text-[#94A3B8]'
                            : 'border-[#E2E8F0] bg-white text-[#334155] hover:bg-[#F8FAFC]'
                      }`}
                    >
                      {m.icon === 'solo' && <User className="h-3.5 w-3.5 shrink-0" />}
                      {m.icon === 'bot' && <Bot className="h-3.5 w-3.5 shrink-0" />}
                      {m.icon === 'teams' && <Users className="h-3.5 w-3.5 shrink-0" />}
                      {m.icon === 'online' && <Globe className="h-3.5 w-3.5 shrink-0" />}
                      <span className="truncate">{m.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Sub-panel: vs_bot Difficulty */}
              {config.playMode === 'vs_bot' && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#BAE6FD] bg-[#F0F9FF] px-3 py-1.5">
                  <span className="text-[11px] font-bold text-[#0369A1]">
                    Kesulitan Bot AI:
                  </span>
                  <div className="flex items-center gap-1">
                    {BOT_DIFFICULTIES.map((diff: BotDifficulty) => {
                      const prof = BOT_PROFILES[diff];
                      const active = config.botDifficulty === diff;
                      return (
                        <button
                          key={diff}
                          type="button"
                          onClick={() => onChangeConfig({botDifficulty: diff})}
                          className={`rounded-lg px-2 py-1 text-[11px] font-black transition ${
                            active
                              ? 'bg-[#0284C7] text-white'
                              : 'bg-white text-[#334155] hover:bg-[#E0F2FE]'
                          }`}
                        >
                          {prof.avatarEmoji} {prof.badgeLabel}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Sub-panel: local_teams Relay Setup (2-4 Regu) */}
              {config.playMode === 'local_teams' && (
                <div className="space-y-1.5 rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] px-3 py-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-[#166534]">
                      Estafet Regu Kelas (Ganti tiap Pos Puncak):
                    </span>
                    <div className="flex items-center gap-1">
                      {([2, 3, 4] as const).map((cnt) => (
                        <button
                          key={cnt}
                          type="button"
                          onClick={() => onChangeConfig({teamCount: cnt})}
                          className={`rounded-lg px-2 py-0.5 text-[11px] font-black ${
                            config.teamCount === cnt
                              ? 'bg-[#16A34A] text-white'
                              : 'bg-white text-[#334155]'
                          }`}
                        >
                          {cnt} Regu
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                    {Array.from({length: config.teamCount}, (_, idx) => {
                      const pal = TEAM_RELAY_PALETTE[idx] ?? TEAM_RELAY_PALETTE[0];
                      return (
                        <div
                          key={idx}
                          className="flex items-center gap-1 rounded-lg border border-[#CBD5E1] bg-white px-2 py-1"
                        >
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{backgroundColor: pal.scarfHex}}
                          />
                          <input
                            type="text"
                            maxLength={16}
                            aria-label={`Nama Regu ${idx + 1}`}
                            value={config.teamNames[idx] ?? pal.defaultName}
                            onChange={(e) => {
                              const next = [...config.teamNames];
                              next[idx] = e.target.value;
                              onChangeConfig({teamNames: next});
                            }}
                            className="w-full min-w-0 bg-transparent text-[11px] font-bold text-[#0F172A] focus:outline-none"
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Sub-panel: online_match 6-Digit Room & Quick Match */}
              {config.playMode === 'online_match' && (
                <div
                  data-testid="sky-online-panel"
                  className="space-y-2 rounded-xl border border-[#DDD6FE] bg-[#F5F3FF] px-3 py-2"
                >
                  {!isOnline ? (
                    <div className="flex items-center gap-2 text-xs font-bold text-[#7C2D12]">
                      <WifiOff className="h-4 w-4 shrink-0 text-[#EA580C]" />
                      <span>
                        Mode Online tidak tersedia saat offline. Pilih Solo,
                        Lawan Bot, atau Regu Kelas.
                      </span>
                    </div>
                  ) : !onlineState?.roomCode ? (
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <input
                          type="text"
                          maxLength={16}
                          placeholder="Nama Pendaki"
                          value={onlineDisplayName}
                          onChange={(e) => onChangeOnlineDisplayName(e.target.value)}
                          className="min-w-[120px] flex-1 rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1 text-xs font-bold text-[#0F172A] focus:border-[#7C3AED] focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={onlineBusy}
                          onClick={onCreateOnlineRoom}
                          className="rounded-lg bg-[#7C3AED] px-2.5 py-1 text-xs font-black text-white hover:bg-[#6D28D9] disabled:opacity-60"
                        >
                          Buat Ruang 6-Digit
                        </button>
                        <button
                          type="button"
                          disabled={onlineBusy}
                          onClick={onStartQuickMatch}
                          className="rounded-lg bg-[#0284C7] px-2.5 py-1 text-xs font-black text-white hover:bg-[#0369A1] disabled:opacity-60"
                        >
                          Cari Lawan Cepat
                        </button>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          maxLength={6}
                          placeholder="Kode 6 Digit (cth: K7M9P2)"
                          value={joinCodeInput}
                          onChange={(e) =>
                            setJoinCodeInput(normalizeRoomCode(e.target.value))
                          }
                          className="flex-1 rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1 text-xs font-black uppercase tracking-widest text-[#0F172A] focus:border-[#7C3AED] focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={onlineBusy || joinCodeInput.length < 6}
                          onClick={() => onJoinOnlineRoom(joinCodeInput)}
                          className="rounded-lg border border-[#7C3AED] bg-white px-3 py-1 text-xs font-black text-[#6D28D9] hover:bg-[#EDE9FE] disabled:opacity-50"
                        >
                          Gabung
                        </button>
                      </div>
                      {onlineError && (
                        <div className="text-[11px] font-bold text-[#DC2626]">
                          {onlineError}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-[#4C1D95]">
                            Kode Ruang:
                          </span>
                          <span
                            data-testid="sky-room-code"
                            className="rounded-lg bg-[#4C1D95] px-2.5 py-0.5 font-mono text-sm font-black tracking-widest text-white"
                          >
                            {onlineState.roomCode}
                          </span>
                          {onlineState.opponentKind === 'bot' && (
                            <span className="rounded-lg bg-[#FEF3C7] px-2 py-0.5 text-[11px] font-black text-[#92400E]">
                              🤖 Bot AI
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={onLeaveOnlineRoom}
                          className="text-[11px] font-bold text-[#DC2626] hover:underline"
                        >
                          Tutup Ruang
                        </button>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold text-[#334155]">
                        {onlineState.players.map((p) => (
                          <span
                            key={p.playerId}
                            className="rounded-lg border border-[#DDD6FE] bg-white px-2 py-0.5"
                          >
                            {p.avatarEmoji} {p.displayName}
                          </span>
                        ))}
                      </div>
                      <div className="text-[11px] font-semibold text-[#5B21B6]">
                        {onlineState.statusNotice}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Expedition Scope */}
            <div className="space-y-1">
              <div className="text-[11px] font-bold text-[#475569]">
                Jarak Pendakian
              </div>
              <div className="grid grid-cols-2 gap-2">
                {EXPEDITION_OPTIONS.map((opt) => {
                  const active = config.expeditionScope === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onChangeConfig({expeditionScope: opt.id})}
                      className={`rounded-xl border px-3 py-1.5 text-left transition phone-landscape:py-1! ${
                        active
                          ? 'border-[#0284C7] bg-[#EFF6FF] text-[#0C4A6E] ring-1 ring-[#0284C7]'
                          : 'border-[#E2E8F0] bg-white text-[#334155] hover:bg-[#F8FAFC]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 text-xs font-black sm:text-sm phone-landscape:text-xs!">
                        <span>{opt.title}</span>
                        <span className="text-[11px] font-bold tabular-nums text-[#0284C7]">
                          {opt.altitudeLabel}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-[#64748B] phone-landscape:hidden!">
                        {opt.hint}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Control Style + Graphics Quality Row */}
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div className="space-y-1">
                <div className="text-[11px] font-bold text-[#475569]">
                  Gaya Kontrol
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {CONTROL_OPTIONS.map((c) => {
                    const active = config.controlStyle === c.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => onChangeConfig({controlStyle: c.id})}
                        className={`rounded-xl border px-2.5 py-1.5 text-left transition phone-landscape:py-1! ${
                          active
                            ? 'border-[#0284C7] bg-[#E0F2FE] text-[#0C4A6E]'
                            : 'border-[#E2E8F0] bg-white text-[#334155] hover:bg-[#F8FAFC]'
                        }`}
                      >
                        <div className="truncate text-xs font-black">
                          {c.title}
                        </div>
                        <div className="truncate text-[10px] text-[#64748B]">
                          {c.desc}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1">
                <div className="text-[11px] font-bold text-[#475569]">
                  Kualitas Grafis
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      {id: 'ultra', label: 'Ultra 2.5D/3D', desc: 'Aurora & Air Terjun'},
                      {id: 'hemat', label: 'Hemat Daya', desc: 'Ringan semua HP'},
                    ] as const
                  ).map((g) => {
                    const active = config.graphicsQuality === g.id;
                    return (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() =>
                          onChangeConfig({
                            graphicsQuality: g.id as SkyGraphicsQuality,
                          })
                        }
                        className={`rounded-xl border px-2.5 py-1.5 text-left transition phone-landscape:py-1! ${
                          active
                            ? 'border-[#0284C7] bg-[#E0F2FE] text-[#0C4A6E]'
                            : 'border-[#E2E8F0] bg-white text-[#334155] hover:bg-[#F8FAFC]'
                        }`}
                      >
                        <div className="truncate text-xs font-black">
                          {g.label}
                        </div>
                        <div className="truncate text-[10px] text-[#64748B]">
                          {g.desc}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Bar: Audio, Motion & Primary CTA */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] pt-2 phone-landscape:pt-1.5!">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onToggleSound}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-bold text-[#334155] hover:bg-[#F8FAFC] phone-landscape:min-h-[34px]!"
              >
                {soundMuted ? (
                  <VolumeX className="h-4 w-4 text-[#64748B]" />
                ) : (
                  <Volume2 className="h-4 w-4 text-[#0284C7]" />
                )}
                <span>{soundMuted ? 'Senyap' : 'Audio Aktif'}</span>
              </button>

              <button
                type="button"
                onClick={onToggleReducedMotion}
                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition phone-landscape:min-h-[34px]! ${
                  reducedMotion
                    ? 'border-[#0284C7] bg-[#E0F2FE] text-[#0C4A6E]'
                    : 'border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#F8FAFC]'
                }`}
              >
                <Feather className="h-4 w-4" />
                <span>Kurangi Animasi</span>
              </button>
            </div>

            <button
              type="button"
              data-start="true"
              data-testid="sky-start-button"
              disabled={!canLaunchCurrent}
              onClick={isOnlineMode ? onLaunchOnlineMatch : onStartGame}
              className={`inline-flex items-center justify-center gap-2 rounded-2xl bg-[#0284C7] px-6 text-sm font-black text-white shadow-sm transition hover:bg-[#0369A1] active:scale-[0.99] disabled:bg-[#94A3B8] ${
                childTouchZone
                  ? 'min-h-[52px] phone-landscape:min-h-[40px]!'
                  : 'min-h-[46px] phone-landscape:min-h-[38px]!'
              }`}
            >
              <Play className="h-4 w-4 fill-current" />
              <span>
                {isOnlineMode ? 'Mulai Balap Online!' : 'Mulai Mendaki!'}
              </span>
              <Sparkles className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
