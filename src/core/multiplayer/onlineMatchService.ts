import type {RealtimeChannel} from '@supabase/supabase-js';
import {getSupabaseClient, isSupabaseConfigured} from '../auth/supabaseClient';
import type {BotDifficulty} from '../games/adaptiveBotEngine';
import {
  DEFAULT_QUICK_MATCH_TIMEOUT_MS,
  applyBotFallbackToMatch,
  applyOnlineMatchEvent,
  canSendReaction,
  createInitialOnlineMatchState,
  createMatchEventId,
  generateRoomCode,
  getPrivateMatchChannelName,
  getQuickMatchLobbyChannelName,
  isChildSafeReactionId,
  isValidRoomCode,
  normalizeRoomCode,
  reconcilePresencePlayers,
  selectQuickMatchPair,
  type ChildSafeReactionId,
  type OnlineMatchEvent,
  type OnlineMatchRole,
  type OnlineMatchState,
  type OnlinePresenceMember,
} from './onlineMatchLogic';

const MATCH_BROADCAST_EVENT = 'sdp_online_match_event';

export interface OnlineMatchSessionConfig {
  gameId: string;
  localPlayerId: string;
  localDisplayName: string;
  localAvatarEmoji?: string;
  packId?: string | null;
  defaultBotDifficulty?: BotDifficulty;
  quickMatchBucket?: string;
}

export interface QuickMatchOptions {
  /** Time to wait for a real online player before transparently pairing with Bot AI (default 12s) */
  timeoutMs?: number;
  fallbackBotDifficulty?: BotDifficulty;
  isOnline?: boolean;
}

export interface OnlineMatchSessionController {
  getState: () => OnlineMatchState;
  subscribe: (listener: (state: OnlineMatchState) => void) => () => void;
  createPrivateRoom: () => Promise<{ok: boolean; roomCode?: string; error?: string}>;
  joinPrivateRoom: (
    roomCode: string,
  ) => Promise<{ok: boolean; roomCode?: string; error?: string}>;
  startQuickMatch: (
    options?: QuickMatchOptions,
  ) => Promise<{ok: boolean; opponentKind: 'human' | 'bot'; roomCode: string}>;
  setReady: (ready: boolean) => Promise<void>;
  startMatch: (params: {
    packId: string;
    questionIds: string[];
    totalRounds?: number;
  }) => Promise<boolean>;
  submitAnswer: (params: {
    roundIndex: number;
    questionId: string;
    isCorrect: boolean;
    pointsDelta?: number;
    elapsedMs?: number;
  }) => Promise<void>;
  /** Records an AdaptiveBotEngine decision into the unified match state when opponentKind === 'bot' */
  recordBotTurnResult: (params: {
    roundIndex: number;
    questionId: string;
    isCorrect: boolean;
    pointsDelta?: number;
    elapsedMs?: number;
  }) => void;
  advanceRound: (nextRoundIndex: number) => Promise<void>;
  sendReaction: (reactionId: ChildSafeReactionId) => Promise<boolean>;
  finishMatch: (
    reason?: 'completed' | 'host_ended' | 'opponent_left',
  ) => Promise<void>;
  leave: () => void;
}

function extractPresenceMembers(
  rawState: Record<string, unknown[]>,
): OnlinePresenceMember[] {
  const members: OnlinePresenceMember[] = [];
  for (const entries of Object.values(rawState)) {
    if (!Array.isArray(entries)) continue;
    for (const raw of entries) {
      if (!raw || typeof raw !== 'object') continue;
      const obj = raw as Record<string, unknown>;
      const playerId =
        typeof obj.playerId === 'string' ? obj.playerId.trim() : '';
      if (!playerId) continue;
      members.push({
        playerId,
        displayName:
          typeof obj.displayName === 'string' && obj.displayName.trim()
            ? obj.displayName.trim()
            : 'Pemain',
        avatarEmoji:
          typeof obj.avatarEmoji === 'string' ? obj.avatarEmoji : '⚡',
        role: obj.role === 'host' || obj.role === 'guest' ? obj.role : undefined,
        joinedAt:
          typeof obj.joinedAt === 'number' && Number.isFinite(obj.joinedAt)
            ? obj.joinedAt
            : Date.now(),
      });
    }
  }
  return members;
}

/**
 * Creates a real-time Online Match controller backed by Supabase Realtime
 * (Broadcast + Presence) with 6-digit private rooms, deterministic Quick Match,
 * child-safe preset reactions (zero free-text chat), and transparent Bot auto-fallback.
 */
export function createOnlineMatchSession(
  config: OnlineMatchSessionConfig,
): OnlineMatchSessionController {
  let state: OnlineMatchState = createInitialOnlineMatchState({
    roomCode: '',
    gameId: config.gameId,
    localPlayerId: config.localPlayerId,
    localDisplayName: config.localDisplayName,
    localAvatarEmoji: config.localAvatarEmoji,
    role: 'host',
    status: 'idle',
    packId: config.packId ?? null,
    botDifficulty: config.defaultBotDifficulty ?? 'medium',
  });

  const listeners = new Set<(next: OnlineMatchState) => void>();
  let activeRoomChannel: RealtimeChannel | null = null;
  let activeLobbyChannel: RealtimeChannel | null = null;
  let localFallbackBc: BroadcastChannel | null = null;
  let quickMatchTimer: ReturnType<typeof setTimeout> | null = null;
  let destroyed = false;

  const emitState = (next: OnlineMatchState) => {
    state = next;
    if (destroyed) return;
    for (const listener of listeners) {
      listener(state);
    }
  };

  const cleanupTransport = () => {
    if (quickMatchTimer) {
      clearTimeout(quickMatchTimer);
      quickMatchTimer = null;
    }

    const client = getSupabaseClient();
    if (activeRoomChannel && client) {
      void client.removeChannel(activeRoomChannel);
    }
    activeRoomChannel = null;

    if (activeLobbyChannel && client) {
      void client.removeChannel(activeLobbyChannel);
    }
    activeLobbyChannel = null;

    if (localFallbackBc) {
      try {
        localFallbackBc.close();
      } catch {
        // Ignore close error
      }
      localFallbackBc = null;
    }
  };

  const broadcastEvent = async (event: OnlineMatchEvent): Promise<void> => {
    if (destroyed) return;

    // Apply immediately on sender (idempotent guard protects against echo)
    emitState(applyOnlineMatchEvent(state, event));

    if (state.opponentKind === 'bot') {
      return;
    }

    if (activeRoomChannel) {
      try {
        await activeRoomChannel.send({
          type: 'broadcast',
          event: MATCH_BROADCAST_EVENT,
          payload: event,
        });
      } catch {
        // Channel may be temporarily reconnecting
      }
    }

    if (localFallbackBc) {
      try {
        localFallbackBc.postMessage({
          event: MATCH_BROADCAST_EVENT,
          payload: event,
        });
      } catch {
        // Ignore local fallback channel errors
      }
    }
  };

  const handleIncomingEvent = (event: OnlineMatchEvent) => {
    if (destroyed || !event) return;
    emitState(applyOnlineMatchEvent(state, event));

    // Host responds authoritatively to reconnect/join sync requests
    if (
      event.type === 'match:sync_request' &&
      state.hostPlayerId === config.localPlayerId &&
      event.senderId !== config.localPlayerId
    ) {
      const syncEvent: OnlineMatchEvent = {
        eventId: createMatchEventId(config.localPlayerId),
        senderId: config.localPlayerId,
        sentAt: Date.now(),
        type: 'match:state_sync',
        snapshot: {
          status: state.status,
          packId: state.packId,
          seed: state.seed,
          questionIds: state.questionIds,
          currentRound: state.currentRound,
          totalRounds: state.totalRounds,
          players: state.players,
          answeredRoundKeys: state.answeredRoundKeys,
          startedAt: state.startedAt,
          finishedAt: state.finishedAt,
          finishReason: state.finishReason,
        },
      };
      void broadcastEvent(syncEvent);
    }
  };

  const attachRoomChannel = async (
    roomCode: string,
    role: OnlineMatchRole,
  ): Promise<void> => {
    cleanupTransport();
    const channelName = getPrivateMatchChannelName(config.gameId, roomCode);
    const joinedAt = Date.now();

    emitState(
      createInitialOnlineMatchState({
        roomCode,
        gameId: config.gameId,
        localPlayerId: config.localPlayerId,
        localDisplayName: config.localDisplayName,
        localAvatarEmoji: config.localAvatarEmoji,
        role,
        status: 'waiting_opponent',
        packId: config.packId ?? null,
        botDifficulty: config.defaultBotDifficulty ?? 'medium',
      }),
    );

    const client = isSupabaseConfigured ? getSupabaseClient() : null;
    if (client) {
      const channel = client.channel(channelName, {
        config: {
          broadcast: {self: false},
          presence: {key: config.localPlayerId},
        },
      });
      activeRoomChannel = channel;

      channel
        .on('broadcast', {event: MATCH_BROADCAST_EVENT}, (msg) => {
          if (msg?.payload) {
            handleIncomingEvent(msg.payload as OnlineMatchEvent);
          }
        })
        .on('presence', {event: 'sync'}, () => {
          const presenceRaw = channel.presenceState();
          const members = extractPresenceMembers(presenceRaw);
          emitState(reconcilePresencePlayers(state, members));
        });

      await new Promise<void>((resolve) => {
        const fallbackResolve = setTimeout(() => resolve(), 2500);
        channel.subscribe(async (status) => {
          if (status === 'SUBSCRIBED') {
            clearTimeout(fallbackResolve);
            try {
              await channel.track({
                playerId: config.localPlayerId,
                displayName: config.localDisplayName,
                avatarEmoji: config.localAvatarEmoji ?? '🎓',
                role,
                joinedAt,
              });
            } catch {
              // Ignore presence track hiccup
            }
            resolve();
          }
        });
      });

      if (role === 'guest') {
        void broadcastEvent({
          eventId: createMatchEventId(config.localPlayerId),
          senderId: config.localPlayerId,
          sentAt: Date.now(),
          type: 'match:sync_request',
        });
      }
      return;
    }

    // Local preview fallback (same-origin tabs only when Supabase env is not configured)
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        const bc = new BroadcastChannel(channelName);
        localFallbackBc = bc;
        bc.onmessage = (ev) => {
          if (ev.data?.event === MATCH_BROADCAST_EVENT && ev.data?.payload) {
            handleIncomingEvent(ev.data.payload as OnlineMatchEvent);
          }
        };
      } catch {
        // Ignore restricted BroadcastChannel environments
      }
    }
  };

  return {
    getState: () => state,

    subscribe: (listener) => {
      listeners.add(listener);
      listener(state);
      return () => {
        listeners.delete(listener);
      };
    },

    createPrivateRoom: async () => {
      if (destroyed) return {ok: false, error: 'Sesi sudah ditutup.'};
      const code = generateRoomCode();
      await attachRoomChannel(code, 'host');
      return {ok: true, roomCode: code};
    },

    joinPrivateRoom: async (rawCode) => {
      if (destroyed) return {ok: false, error: 'Sesi sudah ditutup.'};
      const normalized = normalizeRoomCode(rawCode);
      if (!isValidRoomCode(normalized)) {
        return {
          ok: false,
          error:
            'Kode ruang harus 6 karakter huruf/angka valid (tanpa 0, O, 1, atau I).',
        };
      }
      await attachRoomChannel(normalized, 'guest');
      return {ok: true, roomCode: normalized};
    },

    startQuickMatch: async (options = {}) => {
      cleanupTransport();
      const timeoutMs = options.timeoutMs ?? DEFAULT_QUICK_MATCH_TIMEOUT_MS;
      const botDifficulty =
        options.fallbackBotDifficulty ??
        config.defaultBotDifficulty ??
        'medium';
      const isOnline =
        options.isOnline ??
        (typeof navigator !== 'undefined' ? navigator.onLine : true);

      const provisionalCode = generateRoomCode();
      emitState(
        createInitialOnlineMatchState({
          roomCode: provisionalCode,
          gameId: config.gameId,
          localPlayerId: config.localPlayerId,
          localDisplayName: config.localDisplayName,
          localAvatarEmoji: config.localAvatarEmoji,
          role: 'host',
          status: 'quick_matching',
          packId: config.packId ?? null,
          botDifficulty,
        }),
      );

      const client =
        isOnline && isSupabaseConfigured ? getSupabaseClient() : null;

      // Offline or unconfigured Supabase -> immediately offer transparent Bot opponent
      if (!client) {
        const botState = applyBotFallbackToMatch(state, botDifficulty);
        emitState(botState);
        return {
          ok: true,
          opponentKind: 'bot',
          roomCode: botState.roomCode,
        };
      }

      const lobbyName = getQuickMatchLobbyChannelName(
        config.gameId,
        config.quickMatchBucket ?? 'general',
      );
      const joinedAt = Date.now();

      return new Promise((resolve) => {
        let settled = false;
        const finishWithBot = () => {
          if (settled || destroyed) return;
          settled = true;
          cleanupTransport();
          const botState = applyBotFallbackToMatch(state, botDifficulty);
          emitState(botState);
          resolve({
            ok: true,
            opponentKind: 'bot',
            roomCode: botState.roomCode,
          });
        };

        quickMatchTimer = setTimeout(finishWithBot, Math.max(1500, timeoutMs));

        const lobby = client.channel(lobbyName, {
          config: {presence: {key: config.localPlayerId}},
        });
        activeLobbyChannel = lobby;

        lobby
          .on('presence', {event: 'sync'}, () => {
            if (settled || destroyed) return;
            const members = extractPresenceMembers(lobby.presenceState());
            const pair = selectQuickMatchPair(members, config.localPlayerId);
            if (pair.matched && pair.roomCode && pair.role) {
              settled = true;
              if (quickMatchTimer) {
                clearTimeout(quickMatchTimer);
                quickMatchTimer = null;
              }
              void attachRoomChannel(pair.roomCode, pair.role).then(() => {
                resolve({
                  ok: true,
                  opponentKind: 'human',
                  roomCode: pair.roomCode!,
                });
              });
            }
          })
          .subscribe(async (status) => {
            if (status === 'SUBSCRIBED' && !settled && !destroyed) {
              try {
                await lobby.track({
                  playerId: config.localPlayerId,
                  displayName: config.localDisplayName,
                  avatarEmoji: config.localAvatarEmoji ?? '🎓',
                  joinedAt,
                });
              } catch {
                finishWithBot();
              }
            } else if (
              (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') &&
              !settled
            ) {
              finishWithBot();
            }
          });
      });
    },

    setReady: async (ready) => {
      await broadcastEvent({
        eventId: createMatchEventId(config.localPlayerId),
        senderId: config.localPlayerId,
        sentAt: Date.now(),
        type: 'match:player_ready',
        ready,
      });
    },

    startMatch: async (params) => {
      if (
        state.hostPlayerId &&
        state.hostPlayerId !== config.localPlayerId &&
        state.opponentKind !== 'bot'
      ) {
        return false;
      }
      if (!params.questionIds.length) {
        return false;
      }

      const now = Date.now();
      await broadcastEvent({
        eventId: createMatchEventId(config.localPlayerId, now),
        senderId: config.localPlayerId,
        sentAt: now,
        type: 'match:start',
        seed: `${config.gameId}:${state.roomCode}:${now.toString(36)}`,
        packId: params.packId,
        questionIds: params.questionIds,
        totalRounds: params.totalRounds ?? params.questionIds.length,
        startedAt: now,
      });
      return true;
    },

    submitAnswer: async (params) => {
      const now = Date.now();
      await broadcastEvent({
        eventId: createMatchEventId(config.localPlayerId, now),
        senderId: config.localPlayerId,
        sentAt: now,
        type: 'match:answer',
        roundIndex: params.roundIndex,
        questionId: params.questionId,
        isCorrect: params.isCorrect,
        pointsDelta: params.pointsDelta ?? (params.isCorrect ? 10 : 0),
        elapsedMs: params.elapsedMs ?? 0,
      });
    },

    recordBotTurnResult: (params) => {
      const botPlayer = state.players.find((p) => p.isBot);
      if (!botPlayer) return;
      const now = Date.now();
      emitState(
        applyOnlineMatchEvent(state, {
          eventId: createMatchEventId(botPlayer.playerId, now),
          senderId: botPlayer.playerId,
          sentAt: now,
          type: 'match:answer',
          roundIndex: params.roundIndex,
          questionId: params.questionId,
          isCorrect: params.isCorrect,
          pointsDelta: params.pointsDelta ?? (params.isCorrect ? 10 : 0),
          elapsedMs: params.elapsedMs ?? 0,
        }),
      );
    },

    advanceRound: async (nextRoundIndex) => {
      const now = Date.now();
      await broadcastEvent({
        eventId: createMatchEventId(config.localPlayerId, now),
        senderId: config.localPlayerId,
        sentAt: now,
        type: 'match:round_advance',
        nextRoundIndex,
      });
    },

    sendReaction: async (reactionId) => {
      if (!isChildSafeReactionId(reactionId)) return false;
      const localPlayer = state.players.find(
        (p) => p.playerId === config.localPlayerId,
      );
      const now = Date.now();
      if (!canSendReaction(localPlayer?.lastReactionAt, now)) {
        return false;
      }

      await broadcastEvent({
        eventId: createMatchEventId(config.localPlayerId, now),
        senderId: config.localPlayerId,
        sentAt: now,
        type: 'match:reaction',
        reactionId,
      });
      return true;
    },

    finishMatch: async (reason = 'completed') => {
      const now = Date.now();
      await broadcastEvent({
        eventId: createMatchEventId(config.localPlayerId, now),
        senderId: config.localPlayerId,
        sentAt: now,
        type: 'match:finish',
        reason,
      });
    },

    leave: () => {
      destroyed = true;
      cleanupTransport();
      listeners.clear();
    },
  };
}
