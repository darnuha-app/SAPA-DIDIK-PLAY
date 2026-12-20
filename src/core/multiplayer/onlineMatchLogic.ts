import {
  BOT_PROFILES,
  createSeededRng,
  type BotDifficulty,
} from '../games/adaptiveBotEngine';

/**
 * 32-character unambiguous alphabet for 6-digit room codes
 * (excludes 0/O and 1/I so codes are easy to read aloud in classrooms).
 */
export const SAFE_ROOM_CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
export const ROOM_CODE_LENGTH = 6;
export const DEFAULT_QUICK_MATCH_TIMEOUT_MS = 12_000;
export const REACTION_COOLDOWN_MS = 1_500;

/**
 * Strictly whitelisted child-safe positive reactions (ZERO free-text chat).
 * Protects students from bullying, spam, or inappropriate messages.
 */
export const CHILD_SAFE_REACTIONS = [
  {id: 'semangat', emoji: '💪', label: 'Semangat!'},
  {id: 'keren', emoji: '🌟', label: 'Keren!'},
  {id: 'mantap', emoji: '👏', label: 'Mantap!'},
  {id: 'hebat', emoji: '🎉', label: 'Hebat!'},
  {id: 'siap', emoji: '🚀', label: 'Siap Main!'},
  {id: 'terima_kasih', emoji: '🙏', label: 'Terima Kasih!'},
] as const;

export type ChildSafeReactionId = (typeof CHILD_SAFE_REACTIONS)[number]['id'];

export type OnlineMatchRole = 'host' | 'guest';

export type OnlineMatchStatus =
  | 'idle'
  | 'connecting'
  | 'waiting_opponent'
  | 'quick_matching'
  | 'ready'
  | 'playing'
  | 'finished'
  | 'disconnected';

export type OpponentKind = 'human' | 'bot';

export interface OnlinePlayerParticipant {
  playerId: string;
  displayName: string;
  avatarEmoji: string;
  role: OnlineMatchRole;
  isBot: boolean;
  connected: boolean;
  ready: boolean;
  score: number;
  correctCount: number;
  incorrectCount: number;
  streak: number;
  lastReactionId?: ChildSafeReactionId;
  lastReactionAt?: number;
}

export interface OnlinePresenceMember {
  playerId: string;
  displayName: string;
  avatarEmoji?: string;
  role?: OnlineMatchRole;
  joinedAt: number;
}

export interface OnlineMatchState {
  roomCode: string;
  gameId: string;
  packId: string | null;
  status: OnlineMatchStatus;
  opponentKind: OpponentKind;
  botDifficulty: BotDifficulty;
  localPlayerId: string;
  hostPlayerId: string;
  seed: string;
  questionIds: string[];
  currentRound: number;
  totalRounds: number;
  players: OnlinePlayerParticipant[];
  /** Idempotency keys in the form `${roundIndex}:${playerId}` preventing double scoring */
  answeredRoundKeys: string[];
  /** Idempotency guard against replayed/duplicate broadcast event IDs */
  processedEventIds: string[];
  startedAt: number | null;
  finishedAt: number | null;
  finishReason: 'completed' | 'host_ended' | 'opponent_left' | null;
  statusNotice: string;
}

interface OnlineEventEnvelope {
  eventId: string;
  senderId: string;
  sentAt: number;
}

export type OnlineMatchEvent =
  | (OnlineEventEnvelope & {
      type: 'match:player_ready';
      ready: boolean;
    })
  | (OnlineEventEnvelope & {
      type: 'match:start';
      seed: string;
      packId: string;
      questionIds: string[];
      totalRounds: number;
      startedAt: number;
    })
  | (OnlineEventEnvelope & {
      type: 'match:answer';
      roundIndex: number;
      questionId: string;
      isCorrect: boolean;
      pointsDelta: number;
      elapsedMs: number;
    })
  | (OnlineEventEnvelope & {
      type: 'match:round_advance';
      nextRoundIndex: number;
    })
  | (OnlineEventEnvelope & {
      type: 'match:reaction';
      reactionId: ChildSafeReactionId;
    })
  | (OnlineEventEnvelope & {
      type: 'match:sync_request';
    })
  | (OnlineEventEnvelope & {
      type: 'match:state_sync';
      snapshot: Pick<
        OnlineMatchState,
        | 'status'
        | 'packId'
        | 'seed'
        | 'questionIds'
        | 'currentRound'
        | 'totalRounds'
        | 'players'
        | 'answeredRoundKeys'
        | 'startedAt'
        | 'finishedAt'
        | 'finishReason'
      >;
    })
  | (OnlineEventEnvelope & {
      type: 'match:finish';
      reason: 'completed' | 'host_ended' | 'opponent_left';
    });

export function generateRoomCode(rng: () => number = Math.random): string {
  let out = '';
  for (let i = 0; i < ROOM_CODE_LENGTH; i += 1) {
    const idx = Math.floor(rng() * SAFE_ROOM_CODE_ALPHABET.length);
    out += SAFE_ROOM_CODE_ALPHABET[idx] ?? 'A';
  }
  return out;
}

export function normalizeRoomCode(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, ROOM_CODE_LENGTH);
}

export function isValidRoomCode(raw: string): boolean {
  const normalized = normalizeRoomCode(raw);
  if (normalized.length !== ROOM_CODE_LENGTH) return false;
  for (let i = 0; i < normalized.length; i += 1) {
    if (!SAFE_ROOM_CODE_ALPHABET.includes(normalized[i])) {
      return false;
    }
  }
  return true;
}

function sanitizeChannelSegment(raw: string, fallback: string): string {
  const cleaned = raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9_-]/g, '');
  return cleaned || fallback;
}

export function getPrivateMatchChannelName(
  gameId: string,
  roomCode: string,
): string {
  const safeGame = sanitizeChannelSegment(gameId, 'game');
  const safeCode = normalizeRoomCode(roomCode);
  return `sapadidik-match-${safeGame}-${safeCode}`;
}

export function getQuickMatchLobbyChannelName(
  gameId: string,
  bucket = 'general',
): string {
  const safeGame = sanitizeChannelSegment(gameId, 'game');
  const safeBucket = sanitizeChannelSegment(bucket, 'general');
  return `sapadidik-quickmatch-${safeGame}-${safeBucket}`;
}

export function isChildSafeReactionId(
  value: unknown,
): value is ChildSafeReactionId {
  return (
    typeof value === 'string' &&
    CHILD_SAFE_REACTIONS.some((item) => item.id === value)
  );
}

export function getChildSafeReaction(id: ChildSafeReactionId) {
  return (
    CHILD_SAFE_REACTIONS.find((r) => r.id === id) ?? CHILD_SAFE_REACTIONS[0]
  );
}

export function canSendReaction(
  lastReactionAt: number | null | undefined,
  nowMs: number,
  cooldownMs = REACTION_COOLDOWN_MS,
): boolean {
  if (!lastReactionAt || !Number.isFinite(lastReactionAt)) return true;
  return nowMs - lastReactionAt >= cooldownMs;
}

export function createMatchEventId(
  senderId: string,
  nowMs = Date.now(),
  rng: () => number = Math.random,
): string {
  const rand = Math.floor(rng() * 1e6).toString(36);
  return `ev_${senderId.slice(0, 8)}_${nowMs.toString(36)}_${rand}`;
}

export function createInitialOnlineMatchState(params: {
  roomCode: string;
  gameId: string;
  localPlayerId: string;
  localDisplayName: string;
  localAvatarEmoji?: string;
  role: OnlineMatchRole;
  status?: OnlineMatchStatus;
  packId?: string | null;
  botDifficulty?: BotDifficulty;
}): OnlineMatchState {
  const cleanName = params.localDisplayName.trim().slice(0, 24) || 'Pemain';
  const localParticipant: OnlinePlayerParticipant = {
    playerId: params.localPlayerId,
    displayName: cleanName,
    avatarEmoji: params.localAvatarEmoji ?? '🎓',
    role: params.role,
    isBot: false,
    connected: true,
    ready: params.role === 'host',
    score: 0,
    correctCount: 0,
    incorrectCount: 0,
    streak: 0,
  };

  return {
    roomCode: normalizeRoomCode(params.roomCode),
    gameId: params.gameId,
    packId: params.packId ?? null,
    status: params.status ?? 'waiting_opponent',
    opponentKind: 'human',
    botDifficulty: params.botDifficulty ?? 'medium',
    localPlayerId: params.localPlayerId,
    hostPlayerId: params.role === 'host' ? params.localPlayerId : '',
    seed: `${params.gameId}:${normalizeRoomCode(params.roomCode)}`,
    questionIds: [],
    currentRound: 0,
    totalRounds: 0,
    players: [localParticipant],
    answeredRoundKeys: [],
    processedEventIds: [],
    startedAt: null,
    finishedAt: null,
    finishReason: null,
    statusNotice:
      params.status === 'quick_matching'
        ? 'Mencari lawan online yang sedang siap...'
        : 'Menunggu lawan bergabung dengan kode ruang...',
  };
}

/**
 * Reconciles live Supabase Presence members into match state idempotently:
 * - Adds new human players (up to max 2 players for head-to-head match).
 * - Marks departed human players as `connected: false` without wiping their scores.
 * - Preserves Bot opponents cleanly when in Bot fallback mode.
 */
export function reconcilePresencePlayers(
  state: OnlineMatchState,
  presenceMembers: readonly OnlinePresenceMember[],
  maxPlayers = 2,
): OnlineMatchState {
  if (state.opponentKind === 'bot') {
    return state;
  }

  const presentIds = new Set(presenceMembers.map((m) => m.playerId));
  const nextPlayers: OnlinePlayerParticipant[] = state.players.map((player) => {
    if (player.isBot) return player;
    const isPresent = presentIds.has(player.playerId);
    return {
      ...player,
      connected: isPresent || player.playerId === state.localPlayerId,
    };
  });

  const existingIds = new Set(nextPlayers.map((p) => p.playerId));
  const sortedIncoming = [...presenceMembers].sort(
    (a, b) => a.joinedAt - b.joinedAt,
  );

  for (const member of sortedIncoming) {
    if (existingIds.has(member.playerId)) continue;
    if (nextPlayers.length >= maxPlayers) break;

    const assignedRole: OnlineMatchRole =
      member.role ?? (state.hostPlayerId === member.playerId ? 'host' : 'guest');

    nextPlayers.push({
      playerId: member.playerId,
      displayName: member.displayName.trim().slice(0, 24) || 'Pemain',
      avatarEmoji: member.avatarEmoji ?? '⚡',
      role: assignedRole,
      isBot: false,
      connected: true,
      ready: assignedRole === 'host',
      score: 0,
      correctCount: 0,
      incorrectCount: 0,
      streak: 0,
    });
    existingIds.add(member.playerId);
  }

  // Ensure hostPlayerId is known if host joined via presence
  let nextHostId = state.hostPlayerId;
  if (!nextHostId) {
    const foundHost = nextPlayers.find((p) => p.role === 'host');
    if (foundHost) {
      nextHostId = foundHost.playerId;
    }
  }

  const connectedHumans = nextPlayers.filter((p) => !p.isBot && p.connected);
  let nextStatus = state.status;
  let nextNotice = state.statusNotice;

  if (
    (state.status === 'waiting_opponent' || state.status === 'connecting') &&
    connectedHumans.length >= 2
  ) {
    nextStatus = 'ready';
    nextNotice = 'Lawan sudah bergabung! Siap memulai pertandingan.';
  } else if (state.status === 'ready' && connectedHumans.length < 2) {
    nextStatus = 'waiting_opponent';
    nextNotice = 'Menunggu lawan kembali tersambung...';
  }

  return {
    ...state,
    hostPlayerId: nextHostId,
    players: nextPlayers,
    status: nextStatus,
    statusNotice: nextNotice,
  };
}

/**
 * Transitions a Quick Match search cleanly to an honest, transparent offline Bot opponent
 * when no real human opponent is found within the timeout window (or when offline).
 */
export function applyBotFallbackToMatch(
  state: OnlineMatchState,
  difficulty: BotDifficulty = state.botDifficulty,
): OnlineMatchState {
  const botProfile = BOT_PROFILES[difficulty] ?? BOT_PROFILES.medium;
  const localOnly = state.players.filter(
    (p) => p.playerId === state.localPlayerId,
  );
  const hostLocal: OnlinePlayerParticipant = localOnly[0]
    ? {...localOnly[0], role: 'host', ready: true, connected: true}
    : {
        playerId: state.localPlayerId,
        displayName: 'Pemain',
        avatarEmoji: '🎓',
        role: 'host',
        isBot: false,
        connected: true,
        ready: true,
        score: 0,
        correctCount: 0,
        incorrectCount: 0,
        streak: 0,
      };

  const botParticipant: OnlinePlayerParticipant = {
    playerId: botProfile.id,
    displayName: botProfile.displayName,
    avatarEmoji: botProfile.avatarEmoji,
    role: 'guest',
    isBot: true,
    connected: true,
    ready: true,
    score: 0,
    correctCount: 0,
    incorrectCount: 0,
    streak: 0,
  };

  return {
    ...state,
    opponentKind: 'bot',
    botDifficulty: difficulty,
    hostPlayerId: hostLocal.playerId,
    status: 'ready',
    players: [hostLocal, botParticipant],
    statusNotice: `Belum ada lawan online — tanding langsung melawan ${botProfile.displayName} (Bot ${botProfile.badgeLabel})!`,
  };
}

/**
 * Pure, strictly idempotent reducer for all Online Match Realtime events.
 * Duplicate event IDs or duplicate answers for the same `(roundIndex, playerId)` are safely ignored.
 */
export function applyOnlineMatchEvent(
  state: OnlineMatchState,
  event: OnlineMatchEvent,
): OnlineMatchState {
  if (!event || typeof event.eventId !== 'string' || !event.eventId.trim()) {
    return state;
  }

  // Idempotency Guard #1: Ignore duplicate or replayed broadcast events
  if (state.processedEventIds.includes(event.eventId)) {
    return state;
  }

  const nextProcessed = [...state.processedEventIds.slice(-299), event.eventId];

  switch (event.type) {
    case 'match:player_ready': {
      const nextPlayers = state.players.map((p) =>
        p.playerId === event.senderId ? {...p, ready: Boolean(event.ready)} : p,
      );
      return {
        ...state,
        players: nextPlayers,
        processedEventIds: nextProcessed,
      };
    }

    case 'match:start': {
      if (!Array.isArray(event.questionIds) || event.questionIds.length === 0) {
        return {...state, processedEventIds: nextProcessed};
      }
      const resetPlayers = state.players.map((p) => ({
        ...p,
        ready: true,
        score: 0,
        correctCount: 0,
        incorrectCount: 0,
        streak: 0,
      }));
      return {
        ...state,
        status: 'playing',
        packId: event.packId,
        seed: event.seed,
        questionIds: [...event.questionIds],
        totalRounds: Math.max(1, event.totalRounds || event.questionIds.length),
        currentRound: 0,
        players: resetPlayers,
        answeredRoundKeys: [],
        startedAt: event.startedAt || event.sentAt,
        finishedAt: null,
        finishReason: null,
        statusNotice: 'Pertandingan dimulai! Semangat menjawab!',
        processedEventIds: nextProcessed,
      };
    }

    case 'match:answer': {
      if (state.status !== 'playing') {
        return {...state, processedEventIds: nextProcessed};
      }

      const roundKey = `${event.roundIndex}:${event.senderId}`;
      // Idempotency Guard #2: One player can only score once per round
      if (state.answeredRoundKeys.includes(roundKey)) {
        return {...state, processedEventIds: nextProcessed};
      }

      // Clamp points safely (anti-tamper, never negative score)
      const safeDelta = event.isCorrect
        ? Math.max(0, Math.min(1000, Math.round(event.pointsDelta || 1)))
        : 0;

      const nextPlayers = state.players.map((p) => {
        if (p.playerId !== event.senderId) return p;
        return {
          ...p,
          score: p.score + safeDelta,
          correctCount: p.correctCount + (event.isCorrect ? 1 : 0),
          incorrectCount: p.incorrectCount + (event.isCorrect ? 0 : 1),
          streak: event.isCorrect ? p.streak + 1 : 0,
        };
      });

      return {
        ...state,
        players: nextPlayers,
        answeredRoundKeys: [...state.answeredRoundKeys, roundKey],
        processedEventIds: nextProcessed,
      };
    }

    case 'match:round_advance': {
      if (state.status !== 'playing') {
        return {...state, processedEventIds: nextProcessed};
      }
      const nextRound = Math.max(state.currentRound, Math.floor(event.nextRoundIndex));
      if (state.totalRounds > 0 && nextRound >= state.totalRounds) {
        return {
          ...state,
          status: 'finished',
          currentRound: state.totalRounds,
          finishedAt: event.sentAt,
          finishReason: 'completed',
          statusNotice: 'Semua ronde selesai! Lihat hasil pertandingan.',
          processedEventIds: nextProcessed,
        };
      }
      return {
        ...state,
        currentRound: nextRound,
        processedEventIds: nextProcessed,
      };
    }

    case 'match:reaction': {
      // Strictly reject non-whitelisted reaction IDs (zero arbitrary chat text)
      if (!isChildSafeReactionId(event.reactionId)) {
        return {...state, processedEventIds: nextProcessed};
      }
      const target = state.players.find((p) => p.playerId === event.senderId);
      if (!target || !canSendReaction(target.lastReactionAt, event.sentAt)) {
        return {...state, processedEventIds: nextProcessed};
      }
      const nextPlayers = state.players.map((p) =>
        p.playerId === event.senderId
          ? {
              ...p,
              lastReactionId: event.reactionId,
              lastReactionAt: event.sentAt,
            }
          : p,
      );
      return {
        ...state,
        players: nextPlayers,
        processedEventIds: nextProcessed,
      };
    }

    case 'match:state_sync': {
      // Host-authoritative state reconciliation for reconnecting guests
      const snap = event.snapshot;
      if (!snap) return {...state, processedEventIds: nextProcessed};
      return {
        ...state,
        status: snap.status,
        packId: snap.packId,
        seed: snap.seed,
        questionIds: [...snap.questionIds],
        currentRound: snap.currentRound,
        totalRounds: snap.totalRounds,
        players: snap.players.map((p) => ({...p})),
        answeredRoundKeys: Array.from(
          new Set([...state.answeredRoundKeys, ...snap.answeredRoundKeys]),
        ),
        startedAt: snap.startedAt,
        finishedAt: snap.finishedAt,
        finishReason: snap.finishReason,
        processedEventIds: nextProcessed,
      };
    }

    case 'match:finish': {
      if (state.status === 'finished') {
        return {...state, processedEventIds: nextProcessed};
      }
      return {
        ...state,
        status: 'finished',
        finishedAt: event.sentAt,
        finishReason: event.reason,
        statusNotice:
          event.reason === 'opponent_left'
            ? 'Lawan meninggalkan ruangan. Hasil akhir telah dicatat.'
            : 'Pertandingan selesai! Kerja bagus untuk semua pemain.',
        processedEventIds: nextProcessed,
      };
    }

    case 'match:sync_request':
    default:
      return {...state, processedEventIds: nextProcessed};
  }
}

/**
 * Deterministic peer-pairing algorithm for Quick Match Presence lobby:
 * When 2+ real players wait in the same Quick Match channel, both clients run this
 * pure function on the same Presence snapshot and converge on the EXACT same
 * `hostId` and `roomCode` without needing a central matchmaking server!
 */
export function selectQuickMatchPair(
  waitingMembers: readonly OnlinePresenceMember[],
  localPlayerId: string,
): {
  matched: boolean;
  roomCode?: string;
  hostPlayerId?: string;
  peer?: OnlinePresenceMember;
  role?: OnlineMatchRole;
} {
  const uniqueMap = new Map<string, OnlinePresenceMember>();
  for (const m of waitingMembers) {
    if (m.playerId && !uniqueMap.has(m.playerId)) {
      uniqueMap.set(m.playerId, m);
    }
  }

  const ordered = Array.from(uniqueMap.values()).sort((a, b) => {
    if (a.joinedAt !== b.joinedAt) return a.joinedAt - b.joinedAt;
    return a.playerId.localeCompare(b.playerId);
  });

  const localIdx = ordered.findIndex((m) => m.playerId === localPlayerId);
  if (localIdx < 0) {
    return {matched: false};
  }

  // Pair adjacent indices: (0,1), (2,3), ...
  const pairStart = localIdx % 2 === 0 ? localIdx : localIdx - 1;
  const first = ordered[pairStart];
  const second = ordered[pairStart + 1];

  if (!first || !second) {
    return {matched: false};
  }

  const peer = first.playerId === localPlayerId ? second : first;
  const hostPlayerId =
    first.playerId.localeCompare(second.playerId) <= 0
      ? first.playerId
      : second.playerId;
  const guestPlayerId =
    hostPlayerId === first.playerId ? second.playerId : first.playerId;

  const deterministicRng = createSeededRng(`qm:${hostPlayerId}:${guestPlayerId}`);
  const roomCode = generateRoomCode(deterministicRng);

  return {
    matched: true,
    roomCode,
    hostPlayerId,
    peer,
    role: hostPlayerId === localPlayerId ? 'host' : 'guest',
  };
}

export function resolveOnlineMatchWinner(
  state: OnlineMatchState,
): {
  outcome: 'local' | 'opponent' | 'draw';
  localPlayer: OnlinePlayerParticipant | null;
  opponentPlayer: OnlinePlayerParticipant | null;
  heading: string;
} {
  const localPlayer =
    state.players.find((p) => p.playerId === state.localPlayerId) ?? null;
  const opponentPlayer =
    state.players.find((p) => p.playerId !== state.localPlayerId) ?? null;

  if (!localPlayer || !opponentPlayer) {
    return {
      outcome: 'local',
      localPlayer,
      opponentPlayer,
      heading: 'Sesi Selesai! Hebat!',
    };
  }

  if (localPlayer.score > opponentPlayer.score) {
    return {
      outcome: 'local',
      localPlayer,
      opponentPlayer,
      heading: `Luar Biasa! ${localPlayer.displayName} Unggul!`,
    };
  }

  if (opponentPlayer.score > localPlayer.score) {
    return {
      outcome: 'opponent',
      localPlayer,
      opponentPlayer,
      heading: `${opponentPlayer.displayName} Unggul — Tetap Semangat!`,
    };
  }

  return {
    outcome: 'draw',
    localPlayer,
    opponentPlayer,
    heading: 'Hasil Seri — Sama-Sama Hebat!',
  };
}
