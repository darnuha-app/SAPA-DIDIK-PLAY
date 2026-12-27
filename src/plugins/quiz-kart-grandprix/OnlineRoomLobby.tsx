import React, {useState} from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  KeyRound,
  Radio,
  Users,
  WifiOff,
  Zap,
} from 'lucide-react';
import {
  CHILD_SAFE_REACTIONS,
  canSendReaction,
  isValidRoomCode,
  normalizeRoomCode,
  type ChildSafeReactionId,
  type OnlineMatchState,
} from '../../sdk';
import {getGrandPrixAssetUrl} from './assetLoader';
import {BIOMES, KARTS} from './constants';
import type {GrandPrixConfig} from './types';

interface OnlineRoomLobbyProps {
  readonly config: GrandPrixConfig;
  readonly onlineState: OnlineMatchState;
  readonly isOnline: boolean;
  readonly isStarting: boolean;
  readonly onCreatePrivateRoom: () => Promise<void>;
  readonly onJoinPrivateRoom: (code: string) => Promise<{ok: boolean; error?: string}>;
  readonly onStartQuickMatch: () => Promise<void>;
  readonly onToggleReady: () => Promise<void>;
  readonly onSendReaction: (reactionId: ChildSafeReactionId) => Promise<void>;
  readonly onStartOnlineMatch: () => Promise<void>;
  readonly onCancelToLobby: () => void;
}

export const OnlineRoomLobby: React.FC<OnlineRoomLobbyProps> = ({
  config,
  onlineState,
  isOnline,
  isStarting,
  onCreatePrivateRoom,
  onJoinPrivateRoom,
  onStartQuickMatch,
  onToggleReady,
  onSendReaction,
  onStartOnlineMatch,
  onCancelToLobby,
}) => {
  const [joinCode, setJoinCode] = useState('');
  const [joinError, setJoinError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [busyAction, setBusyAction] = useState<'create' | 'join' | 'quick' | null>(null);
  const [reactionTick, setReactionTick] = useState(0);

  const selectedBiome = BIOMES[config.biomeId];
  const selectedKart = KARTS[config.kartId];

  const localPlayer = onlineState.players.find(
    (p) => p.playerId === onlineState.localPlayerId,
  );
  const isHost =
    onlineState.hostPlayerId === onlineState.localPlayerId ||
    onlineState.opponentKind === 'bot';
  const hasOpponent = onlineState.players.length >= 2;
  const inRoom =
    onlineState.status === 'waiting_opponent' ||
    onlineState.status === 'ready' ||
    onlineState.status === 'quick_matching';

  const normalizedInput = normalizeRoomCode(joinCode);
  const canJoinSubmit = isValidRoomCode(normalizedInput) && busyAction === null;

  const canReactNow = (() => {
    void reactionTick;
    return canSendReaction(localPlayer?.lastReactionAt, Date.now());
  })();

  const handleCopyCode = async () => {
    if (!onlineState.roomCode) return;
    try {
      await navigator.clipboard.writeText(onlineState.roomCode);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // Clipboard API may be blocked in embedded iframe
    }
  };

  const handleCreate = async () => {
    setJoinError(null);
    setBusyAction('create');
    try {
      await onCreatePrivateRoom();
    } finally {
      setBusyAction(null);
    }
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    setJoinError(null);
    if (!isValidRoomCode(normalizedInput)) {
      setJoinError('Kode Room harus 6 huruf/angka valid (tanpa 0, O, 1, atau I).');
      return;
    }
    setBusyAction('join');
    try {
      const res = await onJoinPrivateRoom(normalizedInput);
      if (!res.ok) {
        setJoinError(res.error ?? 'Gagal bergabung ke Room.');
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleQuick = async () => {
    setJoinError(null);
    setBusyAction('quick');
    try {
      await onStartQuickMatch();
    } finally {
      setBusyAction(null);
    }
  };

  const handleReactionTap = async (id: ChildSafeReactionId) => {
    await onSendReaction(id);
    setReactionTick((t) => t + 1);
    window.setTimeout(() => setReactionTick((t) => t + 1), 1600);
  };

  return (
    <div
      data-testid="grandprix-online-lobby"
      className="relative flex h-full min-h-0 flex-1 flex-col overflow-hidden bg-slate-950 text-white"
    >
      <img
        src={getGrandPrixAssetUrl('bgGarageLobby')}
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-75"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-slate-950/80 via-slate-900/70 to-slate-950/92"
      />

      {/* Top Bar */}
      <div className="relative z-10 flex shrink-0 items-center justify-between gap-3 border-b border-white/15 bg-slate-950/55 px-3 py-2.5 backdrop-blur-md sm:px-5">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onCancelToLobby}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-extrabold text-white hover:bg-white/20 whitespace-nowrap"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Kembali ke Garasi</span>
          </button>
          <div className="hidden sm:block">
            <p className="text-sm font-extrabold text-white">
              Lobi Tanding Online Real-Time
            </p>
            <p className="text-xs text-sky-200/90">
              {selectedBiome.name} · {selectedKart.name}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs font-bold">
          {isOnline ? (
            <span className="inline-flex items-center gap-1.5 text-emerald-300">
              <Radio className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Terhubung</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-amber-300">
              <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Offline (Fallback Bot AI)</span>
            </span>
          )}
        </div>
      </div>

      {/* Body */}
      <div className="relative z-10 flex-1 overflow-y-auto px-3 py-4 sm:px-5">
        <div className="mx-auto max-w-4xl">
          {!inRoom ? (
            /* ENTRY CARDS: Quick Match, Create 6-Digit Room, Join Room */
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {/* Quick Match Card */}
              <div className="flex flex-col justify-between gap-4 rounded-3xl border border-white/20 bg-slate-950/70 p-5 shadow-2xl backdrop-blur-md">
                <div>
                  <div className="flex items-center gap-2 text-sky-300">
                    <Zap className="h-5 w-5 shrink-0" aria-hidden="true" />
                    <h2 className="text-base font-black tracking-tight text-white">
                      Quick Match Cepat
                    </h2>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-slate-300">
                    Mencari lawan balap online secara otomatis. Jika belum ada teman yang tersedia dalam 12 detik (atau saat offline), kamu langsung dipasangkan secara jujur melawan{' '}
                    <strong className="text-amber-300">🤖 Bot AI</strong>.
                  </p>
                </div>

                <div className="flex items-center justify-center py-2">
                  <img
                    src={getGrandPrixAssetUrl(selectedKart.heroAsset)}
                    alt={selectedKart.name}
                    referrerPolicy="no-referrer"
                    className="h-28 w-auto object-contain drop-shadow-[0_12px_18px_rgba(0,0,0,0.6)]"
                  />
                </div>

                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => void handleQuick()}
                  data-testid="grandprix-quick-match-btn"
                  className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-sky-500 px-5 py-3 text-sm font-extrabold text-white shadow-[0_4px_0_#0284C7] transition-transform hover:bg-sky-400 active:translate-y-0.5 disabled:opacity-60 whitespace-nowrap"
                >
                  <Zap className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    {busyAction === 'quick'
                      ? 'Mencari Lawan Balap...'
                      : 'Cari Lawan Cepat'}
                  </span>
                </button>
              </div>

              {/* Private 6-Digit Room Card */}
              <div className="flex flex-col justify-between gap-4 rounded-3xl border border-white/20 bg-white/95 p-5 text-slate-900 shadow-2xl">
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <KeyRound className="h-5 w-5 shrink-0 text-sky-600" aria-hidden="true" />
                    <h2 className="text-base font-black tracking-tight text-slate-900">
                      Room Pribadi (Kode 6 Digit)
                    </h2>
                  </div>
                  <p className="text-xs leading-relaxed text-slate-600">
                    Cocok untuk duel antar teman sekelas! Buat kode ruang baru dan bagikan, atau masukkan 6 digit kode dari temanmu.
                  </p>

                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => void handleCreate()}
                    data-testid="grandprix-create-room-btn"
                    className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-emerald-500 px-5 py-2.5 text-sm font-extrabold text-white shadow-[0_4px_0_#15803D] transition-transform hover:bg-emerald-400 active:translate-y-0.5 disabled:opacity-60 whitespace-nowrap"
                  >
                    <Users className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      {busyAction === 'create'
                        ? 'Membuat Room...'
                        : 'Buat Room Baru (Jadi Host)'}
                    </span>
                  </button>
                </div>

                <form
                  onSubmit={(e) => void handleJoin(e)}
                  className="space-y-2.5 border-t border-slate-200 pt-3.5"
                >
                  <label className="block text-xs font-extrabold text-slate-700">
                    Sudah punya kode dari teman?
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={joinCode}
                      onChange={(e) => {
                        setJoinCode(normalizeRoomCode(e.target.value));
                        setJoinError(null);
                      }}
                      placeholder="CONTOH: K7P9QM"
                      maxLength={6}
                      aria-label="Masukkan 6 digit kode Room"
                      className="min-h-[46px] flex-1 rounded-xl border-2 border-slate-300 bg-slate-50 px-3.5 font-mono text-base font-black tracking-widest text-slate-900 uppercase focus:border-sky-600 focus:bg-white focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={!canJoinSubmit}
                      data-testid="grandprix-join-room-btn"
                      className="min-h-[46px] rounded-xl bg-slate-900 px-4 text-xs font-extrabold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap"
                    >
                      {busyAction === 'join' ? 'Masuk...' : 'Gabung'}
                    </button>
                  </div>
                  {joinError && (
                    <p className="text-xs font-bold text-rose-600">{joinError}</p>
                  )}
                </form>
              </div>
            </div>
          ) : (
            /* ACTIVE ROOM STAGING SCREEN */
            <div className="space-y-4 rounded-3xl border border-white/20 bg-white/95 p-5 text-slate-900 shadow-2xl">
              {/* Room Code & Status Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3.5">
                <div>
                  <p className="text-xs font-bold text-slate-500">
                    {onlineState.status === 'quick_matching'
                      ? 'Quick Match Aktif'
                      : 'Kode Room Balapan'}
                  </p>
                  <div className="mt-0.5 flex items-center gap-2">
                    <span
                      data-testid="grandprix-room-code"
                      className="font-mono text-2xl font-black tracking-[0.2em] text-slate-900 sm:text-3xl"
                    >
                      {onlineState.roomCode || '------'}
                    </span>
                    {onlineState.roomCode && (
                      <button
                        type="button"
                        onClick={() => void handleCopyCode()}
                        className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-slate-300 bg-slate-100 px-2.5 py-1 text-xs font-extrabold text-slate-700 hover:bg-slate-200 whitespace-nowrap"
                      >
                        {copiedCode ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                            <span>Tersalin</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Salin</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>

                {onlineState.opponentKind === 'bot' && (
                  <div
                    data-testid="grandprix-honest-bot-badge"
                    className="rounded-2xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-extrabold text-amber-900"
                  >
                    🤖 Lawan Bot AI (Fallback Transparan)
                  </div>
                )}
              </div>

              {onlineState.statusNotice && (
                <p className="text-xs font-semibold text-sky-800">
                  {onlineState.statusNotice}
                </p>
              )}

              {/* Roster Grid */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {onlineState.players.map((player) => {
                  const isMe = player.playerId === onlineState.localPlayerId;
                  return (
                    <div
                      key={player.playerId}
                      className={`flex items-center justify-between gap-3 rounded-2xl border-2 p-3.5 ${
                        isMe
                          ? 'border-sky-500 bg-sky-50'
                          : 'border-slate-200 bg-slate-50'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white text-xl shadow-sm">
                          {player.isBot ? '🤖' : player.avatarEmoji || '🏎️'}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-black text-slate-900">
                            {player.displayName}
                            {isMe ? ' (Kamu)' : ''}
                          </p>
                          <p className="text-xs text-slate-500">
                            {player.isBot
                              ? '🤖 Lawan Bot AI'
                              : player.role === 'host'
                                ? 'Host Room'
                                : 'Tamu Online'}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`shrink-0 text-xs font-extrabold ${
                          player.ready ? 'text-emerald-700' : 'text-amber-600'
                        }`}
                      >
                        {player.ready ? 'Siap' : 'Menunggu'}
                      </span>
                    </div>
                  );
                })}

                {onlineState.players.length < 2 && (
                  <div className="flex items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 p-4 text-center text-xs font-bold text-slate-500">
                    {onlineState.status === 'quick_matching'
                      ? 'Sedang mencari pembalap lain di sirkuit...'
                      : 'Menunggu teman memasukkan kode 6 digit di atas...'}
                  </div>
                )}
              </div>

              {/* Child-Safe Preset Reactions (ZERO free-text chat) */}
              <div className="space-y-2 border-t border-slate-200 pt-3">
                <p className="text-xs font-extrabold text-slate-600">
                  Sapa Lawan (Reaksi Positif Ramah Anak)
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {CHILD_SAFE_REACTIONS.map((rx) => (
                    <button
                      key={rx.id}
                      type="button"
                      disabled={!canReactNow}
                      onClick={() => void handleReactionTap(rx.id)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-extrabold text-slate-800 hover:border-sky-400 hover:bg-sky-50 disabled:opacity-45 whitespace-nowrap"
                    >
                      <span aria-hidden="true">{rx.emoji}</span>
                      <span>{rx.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Start / Ready Action Row */}
              <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-slate-200 pt-3">
                {!isHost && (
                  <button
                    type="button"
                    onClick={() => void onToggleReady()}
                    className={`min-h-[48px] rounded-2xl px-6 py-2.5 text-sm font-extrabold transition-colors whitespace-nowrap ${
                      localPlayer?.ready
                        ? 'border-2 border-emerald-500 bg-emerald-50 text-emerald-800'
                        : 'bg-sky-600 text-white shadow-[0_4px_0_#0369A1] hover:bg-sky-500'
                    }`}
                  >
                    {localPlayer?.ready ? 'Status: Siap! (Batal)' : 'Saya Siap Balap!'}
                  </button>
                )}

                {isHost && (
                  <button
                    type="button"
                    disabled={!hasOpponent || isStarting}
                    onClick={() => void onStartOnlineMatch()}
                    data-testid="grandprix-online-start-btn"
                    className="flex min-h-[50px] items-center justify-center gap-2.5 rounded-2xl bg-emerald-500 px-6 py-3 text-sm font-extrabold text-white shadow-[0_4px_0_#15803D] transition-transform hover:bg-emerald-400 active:translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap"
                  >
                    <img
                      src={getGrandPrixAssetUrl('uiPlay')}
                      alt=""
                      aria-hidden="true"
                      referrerPolicy="no-referrer"
                      className="h-6 w-6 translate-x-[2px] object-contain drop-shadow-[0_2px_3px_rgba(0,0,0,0.35)]"
                    />
                    <span>
                      {isStarting
                        ? 'Menyiapkan Lintasan...'
                        : hasOpponent
                          ? 'Mulai Balapan Online!'
                          : 'Menunggu Lawan Bergabung...'}
                    </span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
