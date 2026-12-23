import React, {useState} from 'react';
import {
  Bot,
  Check,
  Copy,
  Globe,
  KeyRound,
  Loader2,
  LogOut,
  Play,
  Users,
  WifiOff,
  Zap,
} from 'lucide-react';
import {
  normalizeRoomCode,
  type OnlineMatchState,
} from '../../sdk';

export interface LccOnlineRoomPanelProps {
  isOnline: boolean;
  displayName: string;
  onlineState: OnlineMatchState | null;
  onlineBusy: boolean;
  onlineError: string | null;
  canStartMatch: boolean;
  onDisplayNameChange: (next: string) => void;
  onCreateRoom: () => void;
  onJoinRoom: (roomCode: string) => void;
  onQuickMatch: () => void;
  onToggleReady: (ready: boolean) => void;
  onHostStartMatch: () => void;
  onLeaveRoom: () => void;
  onPlayOfflineBotFallback: () => void;
}

/**
 * Dedicated 6-Digit Online Match & Quick Match Panel for LCC Duel Online (2 Podiums).
 * Supports private room creation, code join, Quick Match with honest Bot AI fallback,
 * and strict offline safety (zero fake spinners when offline).
 */
export const LccOnlineRoomPanel: React.FC<LccOnlineRoomPanelProps> = ({
  isOnline,
  displayName,
  onlineState,
  onlineBusy,
  onlineError,
  canStartMatch,
  onDisplayNameChange,
  onCreateRoom,
  onJoinRoom,
  onQuickMatch,
  onToggleReady,
  onHostStartMatch,
  onLeaveRoom,
  onPlayOfflineBotFallback,
}) => {
  const [joinCode, setJoinCode] = useState<string>('');
  const [copied, setCopied] = useState<boolean>(false);

  const handleCopyCode = () => {
    if (!onlineState?.roomCode) return;
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(onlineState.roomCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  const localPlayer = onlineState?.players.find(
    (p) => p.playerId === onlineState.localPlayerId,
  );
  const opponent = onlineState?.players.find(
    (p) => p.playerId !== onlineState.localPlayerId,
  );
  const isInRoom = Boolean(
    onlineState &&
      onlineState.status !== 'idle' &&
      onlineState.roomCode.length > 0,
  );

  const isHost = Boolean(
    onlineState && onlineState.hostPlayerId === onlineState.localPlayerId,
  );
  const isBotFallback = onlineState?.opponentKind === 'bot';
  const bothReady =
    Boolean(opponent) &&
    Boolean(localPlayer?.ready) &&
    (isBotFallback || Boolean(opponent?.ready));

  return (
    <section
      data-testid="lcc-online-room-panel"
      className="space-y-3 rounded-2xl border border-[#38BDF8]/35 bg-[#08172E] p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Globe className="h-4 w-4 text-[#38BDF8]" />
          <h2 className="text-xs font-extrabold tracking-wider text-[#BAE6FD] uppercase">
            Ruang Duel Online 2 Podium (Kode 6 Digit &amp; Cari Cepat)
          </h2>
        </div>
        <span
          className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${
            isOnline
              ? 'bg-emerald-500/20 text-emerald-200'
              : 'bg-amber-500/20 text-amber-200'
          }`}
        >
          {isOnline ? 'Koneksi Online Siap' : 'Sedang Offline'}
        </span>
      </div>

      {/* Offline Safe Notice */}
      {!isOnline && !isInRoom && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-400/35 bg-amber-950/40 p-3">
          <div className="flex items-start gap-2 text-xs text-amber-100">
            <WifiOff className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
            <span>
              Perangkat sedang offline. Kamu tetap bisa langsung berduel 2 podium
              melawan <strong>Bot AI (SapaBot)</strong> secara offline!
            </span>
          </div>
          <button
            type="button"
            disabled={!canStartMatch}
            onClick={onPlayOfflineBotFallback}
            className="flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#F59E0B] px-3.5 text-xs font-black text-[#120A01] hover:bg-[#FBBF24] disabled:opacity-45"
          >
            <Bot className="h-3.5 w-3.5" />
            <span>Duel Lawan Bot Sekarang</span>
          </button>
        </div>
      )}

      {/* Player Name Input (before joining room) */}
      {!isInRoom && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-[11px] font-bold text-slate-300">
              Nama Podium Kamu (maks 16 huruf)
            </label>
            <input
              type="text"
              maxLength={16}
              value={displayName}
              onChange={(e) => onDisplayNameChange(e.target.value)}
              placeholder="Misal: Regu Garuda"
              className="min-h-[40px] w-full rounded-xl border border-white/15 bg-[#0F2344] px-3 text-sm font-bold text-white focus:border-[#38BDF8] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-bold text-slate-300">
              Gabung Ruang Teman (Kode 6 Digit)
            </label>
            <div className="flex gap-1.5">
              <input
                type="text"
                maxLength={6}
                value={joinCode}
                onChange={(e) => setJoinCode(normalizeRoomCode(e.target.value))}
                placeholder="ABCDEF"
                aria-label="Kode ruang 6 digit"
                className="min-h-[40px] flex-1 rounded-xl border border-white/15 bg-[#0F2344] px-3 font-mono text-sm font-black tracking-widest text-white uppercase focus:border-[#38BDF8] focus:outline-none"
              />
              <button
                type="button"
                disabled={!isOnline || onlineBusy || joinCode.length < 6}
                onClick={() => onJoinRoom(joinCode)}
                className="flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#2563EB] px-3.5 text-xs font-extrabold text-white hover:bg-[#1D4ED8] disabled:opacity-40"
              >
                <KeyRound className="h-3.5 w-3.5" />
                <span>Gabung</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Primary Online Action Buttons (before room created) */}
      {!isInRoom && (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <button
            type="button"
            disabled={!isOnline || onlineBusy}
            onClick={onCreateRoom}
            className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#38BDF8]/40 bg-[#0F294E] px-4 text-xs font-extrabold text-white hover:bg-[#153566] disabled:opacity-45"
          >
            {onlineBusy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Users className="h-4 w-4 text-[#38BDF8]" />
            )}
            <span>Buat Ruang Privat 6-Digit</span>
          </button>

          <button
            type="button"
            disabled={onlineBusy || !canStartMatch}
            onClick={onQuickMatch}
            className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#F59E0B]/50 bg-[#F59E0B]/15 px-4 text-xs font-extrabold text-[#FDE68A] hover:bg-[#F59E0B]/25 disabled:opacity-45"
          >
            {onlineBusy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Zap className="h-4 w-4 text-[#FBBF24]" />
            )}
            <span>Cari Lawan Cepat (Otomatis Bot bila Sepi)</span>
          </button>
        </div>
      )}

      {/* Active Waiting / Ready Room Card */}
      {isInRoom && onlineState && (
        <div className="space-y-3 rounded-xl border border-[#38BDF8]/35 bg-[#0D2140] p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-bold tracking-wider text-slate-300 uppercase">
                Kode Ruang Duel
              </p>
              <div className="mt-0.5 flex items-center gap-2">
                <span
                  data-testid="lcc-online-room-code"
                  className="font-mono text-2xl font-black tracking-[0.22em] text-[#FDE68A]"
                >
                  {onlineState.roomCode}
                </span>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="flex min-h-[32px] items-center gap-1 rounded-lg border border-white/15 bg-white/10 px-2.5 text-[11px] font-bold text-white hover:bg-white/15"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-300" />
                      <span>Disalin</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Salin</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={onLeaveRoom}
              className="flex min-h-[34px] items-center gap-1.5 rounded-lg border border-rose-400/35 bg-rose-950/50 px-3 text-xs font-bold text-rose-100 hover:bg-rose-900/60"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Keluar Ruang</span>
            </button>
          </div>

          {/* Honest Bot Fallback Notice */}
          {isBotFallback && (
            <div className="flex items-center gap-2 rounded-lg border border-amber-400/35 bg-amber-950/45 px-3 py-2 text-xs font-semibold text-amber-100">
              <Bot className="h-4 w-4 shrink-0 text-amber-300" />
              <span>
                Belum ada penantang online saat ini — kamu dipasangkan secara
                jujur dengan <strong>{opponent?.displayName ?? 'Bot AI'}</strong>!
              </span>
            </div>
          )}

          {/* 2-Podium Presence Cards */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div className="flex items-center justify-between rounded-xl border border-[#22D3EE]/35 bg-[#08172E] px-3 py-2.5">
              <div>
                <p className="text-[10px] font-bold text-[#67E8F9] uppercase">
                  Podium 1 (Kamu · {isHost ? 'Host' : 'Tamu'})
                </p>
                <p className="text-sm font-black text-white">
                  {localPlayer?.displayName ?? displayName}
                </p>
              </div>
              <span
                className={`rounded-md px-2 py-0.5 text-[11px] font-extrabold ${
                  localPlayer?.ready
                    ? 'bg-emerald-500/25 text-emerald-200'
                    : 'bg-white/10 text-slate-300'
                }`}
              >
                {localPlayer?.ready ? 'Siap ✓' : 'Menunggu'}
              </span>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-white/15 bg-[#08172E] px-3 py-2.5">
              <div>
                <p className="text-[10px] font-bold text-amber-300 uppercase">
                  Podium 2 ({isBotFallback ? 'Bot AI' : 'Penantang Online'})
                </p>
                <p className="text-sm font-black text-white">
                  {opponent ? opponent.displayName : 'Menunggu lawan masuk...'}
                </p>
              </div>
              <span
                className={`rounded-md px-2 py-0.5 text-[11px] font-extrabold ${
                  opponent && (opponent.ready || isBotFallback)
                    ? 'bg-emerald-500/25 text-emerald-200'
                    : 'bg-white/10 text-slate-300'
                }`}
              >
                {opponent
                  ? opponent.ready || isBotFallback
                    ? 'Siap ✓'
                    : 'Belum Siap'
                  : '...'}
              </span>
            </div>
          </div>

          {/* Ready & Launch Controls */}
          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => onToggleReady(!localPlayer?.ready)}
              className={`min-h-[40px] rounded-xl px-4 text-xs font-extrabold ${
                localPlayer?.ready
                  ? 'border border-emerald-400/40 bg-emerald-900/40 text-emerald-100'
                  : 'bg-[#22D3EE] text-[#051020] hover:bg-[#67E8F9]'
              }`}
            >
              {localPlayer?.ready ? 'Batalkan Siap' : 'Saya Siap Duel!'}
            </button>

            {(isHost || isBotFallback) && (
              <button
                type="button"
                disabled={!canStartMatch || (!bothReady && !isBotFallback)}
                onClick={onHostStartMatch}
                className="flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#F59E0B] px-4 text-xs font-black text-[#120A01] hover:bg-[#FBBF24] disabled:opacity-45"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>Mulai Duel Panggung!</span>
              </button>
            )}
          </div>
        </div>
      )}

      {onlineError && (
        <p className="rounded-lg border border-rose-400/35 bg-rose-950/50 px-3 py-2 text-xs font-bold text-rose-100">
          {onlineError}
        </p>
      )}

      <p className="text-[11px] text-slate-400">
        Keamanan Anak: Duel Online menggunakan reaksi preset aman tanpa kolom
        obrolan teks bebas.
      </p>
    </section>
  );
};
