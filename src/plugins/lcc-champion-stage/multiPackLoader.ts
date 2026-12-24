import {
  createSeededRng,
  getQuestionItemsByPack,
  isMultiSelectMcq,
  recordToUniversalItem,
  type QuestionPackRecord,
  type QuestionType,
  type UniversalQuestionItem,
} from '../../sdk';

export const LCC_PRESET_STORAGE_KEY = 'sapadidik_lcc_preset_v1';

export const LCC_SUPPORTED_QUESTION_TYPES: readonly QuestionType[] = [
  'pilihan_ganda',
  'boolean',
  'group',
  'pair',
  'sequence',
] as const;

export type MatchScaleId = 'kilat' | 'standar' | 'penuh' | 'online_mini';

export interface MatchScaleConfig {
  id: MatchScaleId;
  label: string;
  shortLabel: string;
  wajibPerTeam: number;
  lemparanPerTeam: number;
  rebutanCount: number;
  tiebreakerReserve: number;
}

export const MATCH_SCALES: Record<MatchScaleId, MatchScaleConfig> = {
  kilat: {
    id: 'kilat',
    label: 'Kilat (2 Wajib, 1 Lempar, 5 Rebutan)',
    shortLabel: 'Kilat',
    wajibPerTeam: 2,
    lemparanPerTeam: 1,
    rebutanCount: 5,
    tiebreakerReserve: 4,
  },
  standar: {
    id: 'standar',
    label: 'Standar (3 Wajib, 2 Lempar, 8 Rebutan)',
    shortLabel: 'Standar',
    wajibPerTeam: 3,
    lemparanPerTeam: 2,
    rebutanCount: 8,
    tiebreakerReserve: 5,
  },
  penuh: {
    id: 'penuh',
    label: 'Lomba Penuh (5 Wajib, 3 Lempar, 10 Rebutan)',
    shortLabel: 'Lomba Penuh',
    wajibPerTeam: 5,
    lemparanPerTeam: 3,
    rebutanCount: 10,
    tiebreakerReserve: 6,
  },
  online_mini: {
    id: 'online_mini',
    label: 'Duel Online (3 Wajib, 2 Lempar, 5 Rebutan)',
    shortLabel: 'Duel Mini',
    wajibPerTeam: 3,
    lemparanPerTeam: 2,
    rebutanCount: 5,
    tiebreakerReserve: 4,
  },
};

export const ENVELOPE_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G'] as const;
export type EnvelopeLetter = (typeof ENVELOPE_LETTERS)[number];

export interface EnvelopePackSource {
  packId: string;
  packTitle: string;
  items: UniversalQuestionItem[];
}

export interface LccEnvelopeDeck {
  envelopeId: string;
  letter: EnvelopeLetter;
  label: string;
  sourcePackId: string;
  sourcePackTitle: string;
  questions: UniversalQuestionItem[];
  rawItemCount: number;
}

export interface LccPackWarning {
  code:
    | 'empty_pack'
    | 'wajib_quota_reduced'
    | 'lemparan_quota_reduced'
    | 'rebutan_reduced'
    | 'cyclic_fill_used'
    | 'missing_envelope_pack';
  severity: 'error' | 'warning' | 'info';
  message: string;
}

export interface BuiltLccMatchDecks {
  sourceMode: 'auto_split' | 'official_envelopes';
  wajibEnvelopes: LccEnvelopeDeck[];
  lemparanEnvelopes: LccEnvelopeDeck[];
  rebutanQuestions: UniversalQuestionItem[];
  tiebreakerQuestions: UniversalQuestionItem[];
  effectiveWajibQuota: number;
  effectiveLemparanQuota: number;
  effectiveRebutanCount: number;
  totalQuestionsPrepared: number;
  usedCyclicMastery: boolean;
  warnings: LccPackWarning[];
}

export interface LccCommitteePreset {
  version: 1;
  savedAt: number;
  teamCount: number;
  membersPerTeam: 1 | 2 | 3;
  scaleId: MatchScaleId;
  sourceMode: 'auto_split' | 'official_envelopes';
  wajibPackIds: string[];
  lemparanPackIds: string[];
  rebutanPackId: string | null;
  teamNames: string[];
  timerMode?: 'adaptive' | 'custom' | 'unlimited';
  wajibTimerSeconds?: number;
  rebutanTimerSeconds?: number;
}

const LCC_TYPE_SET = new Set<string>(LCC_SUPPORTED_QUESTION_TYPES);

/**
 * Checks whether a UniversalQuestionItem is playable inside LCC (5 supported types + non-empty content).
 */
export function isValidLccQuestionItem(
  item: UniversalQuestionItem | null | undefined,
): item is UniversalQuestionItem {
  if (!item || !LCC_TYPE_SET.has(item.tipe)) return false;
  if (typeof item.pertanyaan !== 'string' || item.pertanyaan.trim().length === 0) {
    return false;
  }
  switch (item.tipe) {
    case 'pilihan_ganda':
      return (
        Array.isArray(item.opsi) &&
        item.opsi.length >= 2 &&
        (item.kunci.trim().length > 0 || isMultiSelectMcq(item))
      );
    case 'boolean':
      return item.kunci.trim().length > 0;
    case 'pair':
      return Array.isArray(item.pasangan) && item.pasangan.length >= 2;
    case 'sequence':
      return Array.isArray(item.urutan) && item.urutan.length >= 2;
    case 'group':
      return (
        Array.isArray(item.kategori) &&
        item.kategori.length >= 2 &&
        Array.isArray(item.item_kategori) &&
        item.item_kategori.length >= 2
      );
    default:
      return false;
  }
}

/**
 * Complex questions (`group`, `pair`, `sequence`, and multi-select MCQ) require more
 * interaction time in screen-click mode (`20s` instead of fast `8–12s` Rebutan timer).
 */
export function isComplexLccQuestion(item: UniversalQuestionItem): boolean {
  if (
    item.tipe === 'group' ||
    item.tipe === 'pair' ||
    item.tipe === 'sequence'
  ) {
    return true;
  }
  if (item.tipe === 'pilihan_ganda' && isMultiSelectMcq(item)) {
    return true;
  }
  return false;
}

export function deterministicShuffle<T>(items: readonly T[], seed: string): T[] {
  const rng = createSeededRng(seed);
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

/**
 * Draws `count` items from `pool`. If `pool` is smaller than `count`, repeats
 * items via Cyclic Mastery Deck with deterministic unique instance IDs.
 */
export function drawWithCyclicMastery(
  pool: readonly UniversalQuestionItem[],
  count: number,
  seed: string,
  cyclePrefix: string,
): {items: UniversalQuestionItem[]; cycled: boolean} {
  if (pool.length === 0 || count <= 0) {
    return {items: [], cycled: false};
  }
  const result: UniversalQuestionItem[] = [];
  let cycled = false;
  let cycle = 0;

  while (result.length < count) {
    const batch = deterministicShuffle(pool, `${seed}:${cyclePrefix}:c${cycle}`);
    for (const item of batch) {
      if (result.length >= count) break;
      if (cycle === 0) {
        result.push(item);
      } else {
        cycled = true;
        result.push({
          ...item,
          id: `${item.id}__${cyclePrefix}_c${cycle}_${result.length}`,
        });
      }
    }
    cycle += 1;
  }

  return {items: result, cycled};
}

/**
 * Checks whether a pack's metadata indicates compatibility with LCC's 5 playable question types.
 */
export function isPackCompatibleWithLcc(
  pack: Pick<QuestionPackRecord, 'supportedTypes' | 'itemCount'>,
  validCountOverride?: number,
): boolean {
  if (typeof validCountOverride === 'number') {
    return validCountOverride > 0;
  }
  if (pack.itemCount <= 0) return false;
  if (!Array.isArray(pack.supportedTypes) || pack.supportedTypes.length === 0) {
    return true;
  }
  return pack.supportedTypes.some((t) => LCC_TYPE_SET.has(t));
}

/**
 * Formats an informative dropdown option label displaying title, subject, phase,
 * and valid LCC question count so committee organizers can match difficulty & weight fairly.
 */
export function formatLccPackOptionLabel(
  pack: Pick<
    QuestionPackRecord,
    'title' | 'subject' | 'phase' | 'itemCount' | 'supportedTypes'
  >,
  validCountOverride?: number,
): string {
  const count =
    typeof validCountOverride === 'number' ? validCountOverride : pack.itemCount;
  const compatible = isPackCompatibleWithLcc(pack, validCountOverride);
  const title = pack.title.trim();
  const metaParts: string[] = [];
  if (pack.subject?.trim()) metaParts.push(pack.subject.trim());
  const phaseTag = pack.phase?.trim() ? `Fase ${pack.phase.trim()}` : '';
  if (phaseTag && !title.toLowerCase().includes(phaseTag.toLowerCase())) {
    metaParts.push(phaseTag);
  }
  const metaSuffix = metaParts.length > 0 ? ` · ${metaParts.join(' · ')}` : '';
  if (!compatible || count <= 0) {
    return `[⚠ 0 soal LCC] ${title}${metaSuffix}`;
  }
  return `[${count} soal] ${title}${metaSuffix}`;
}

/**
 * Computes clean pack slot assignments for `N Wajib + N Lemparan + 1 Rebutan`.
 * - `'distinct_auto'`: distributes distinct LCC-compatible packs across Wajib, Lemparan,
 *   and Rebutan so different teams/rounds don't silently reuse the exact same pack when
 *   multiple packs exist in the Bank Soal.
 * - `'uniform_active'`: assigns all slots to the selected active pack.
 */
export function buildSmartMultiPackAssignment(params: {
  availablePacks: readonly QuestionPackRecord[];
  teamCount: number;
  strategy: 'distinct_auto' | 'uniform_active';
  activePackId?: string | null;
  packValidCounts?: Readonly<Record<string, number>>;
  maxSlots?: number;
}): {
  wajibPackIds: string[];
  lemparanPackIds: string[];
  rebutanPackId: string | null;
} {
  const slots = Math.max(
    1,
    Math.min(7, params.maxSlots ?? Math.max(7, params.teamCount)),
  );
  const compatiblePacks = params.availablePacks.filter((p) =>
    isPackCompatibleWithLcc(p, params.packValidCounts?.[p.id]),
  );
  const pool =
    compatiblePacks.length > 0 ? compatiblePacks : [...params.availablePacks];

  const activeIsCompatible =
    params.activePackId &&
    pool.some((p) => p.id === params.activePackId);
  const fallbackId =
    (activeIsCompatible ? params.activePackId : pool[0]?.id) ??
    params.activePackId ??
    '';

  if (!fallbackId) {
    return {wajibPackIds: [], lemparanPackIds: [], rebutanPackId: null};
  }

  if (params.strategy === 'uniform_active') {
    return {
      wajibPackIds: Array.from({length: slots}, () => fallbackId),
      lemparanPackIds: Array.from({length: slots}, () => fallbackId),
      rebutanPackId: fallbackId,
    };
  }

  // Place activePack first (if compatible) so index 0 feels intuitive, followed by other distinct packs
  const orderedPool = [
    ...pool.filter((p) => p.id === fallbackId),
    ...pool.filter((p) => p.id !== fallbackId),
  ];

  const teamSpan = Math.max(1, Math.min(7, params.teamCount));
  const wajibPackIds = Array.from({length: slots}, (_, i) => {
    return orderedPool[i % orderedPool.length]?.id ?? fallbackId;
  });

  // Offset Lemparan by teamSpan so Wajib[0..N-1] and Lemparan[0..N-1] get distinct packs whenever available
  const lemparanOffset =
    orderedPool.length > 1 ? Math.min(teamSpan, orderedPool.length - 1) : 0;
  const lemparanPackIds = Array.from({length: slots}, (_, i) => {
    return (
      orderedPool[(i + lemparanOffset) % orderedPool.length]?.id ?? fallbackId
    );
  });

  // Pick a distinct pack for Rebutan when >= 2*N + 1 (or >= 3) packs exist
  const rebutanIdx =
    orderedPool.length >= teamSpan * 2 + 1
      ? teamSpan * 2
      : orderedPool.length >= 2
        ? orderedPool.length - 1
        : 0;
  const rebutanPackId = orderedPool[rebutanIdx]?.id ?? fallbackId;

  return {wajibPackIds, lemparanPackIds, rebutanPackId};
}

/**
 * Shuffles the envelope list order (`🎲 Kocok Amplop`) while re-assigning clean stage
 * envelope letters `Amplop A` .. `Amplop G` in sequential order so stage labels stay neat
 * while the underlying pack assignments are randomized.
 */
export function shuffleEnvelopes<T extends {sourcePackId: string}>(
  envelopes: readonly T[],
  seed: string,
): T[] {
  const shuffled = deterministicShuffle(envelopes, `envelope-shuffle:${seed}`);
  return shuffled.map((env, idx) => {
    const letter = ENVELOPE_LETTERS[idx] ?? 'A';
    const record = env as Record<string, unknown>;
    const next: Record<string, unknown> = {...record};
    if ('letter' in record) {
      next.letter = letter;
    }
    if ('label' in record) {
      next.label = `Amplop ${letter}`;
    }
    if (typeof record.envelopeId === 'string') {
      const prefix = record.envelopeId.includes('_')
        ? record.envelopeId.slice(0, record.envelopeId.lastIndexOf('_') + 1)
        : 'env_';
      next.envelopeId = `${prefix}${letter}`;
    }
    return next as T;
  });
}

export interface BuildOfficialEnvelopeDecksInput {
  teamCount: number;
  scaleId: MatchScaleId;
  wajibSources: readonly EnvelopePackSource[];
  lemparanSources: readonly EnvelopePackSource[];
  rebutanSource: EnvelopePackSource | null;
  answerMethod: 'screen_click' | 'jury_oral';
  shuffleOrder?: boolean;
  seed?: string;
}

/**
 * Official Multi-Pack LCC Loader with Standardized Round Quota:
 * - Guarantees EVERY team receives the exact same Wajib & Lemparan question count
 *   (`Math.min(targetQuota, smallestEnvelopeCount)`) so official school competitions stay 100% fair.
 * - Produces early Lobby warnings whenever any assigned envelope has fewer questions than target.
 */
export function buildOfficialEnvelopeDecks(
  input: BuildOfficialEnvelopeDecksInput,
): BuiltLccMatchDecks {
  const clampedTeams = Math.max(2, Math.min(7, Math.floor(input.teamCount)));
  const scale = MATCH_SCALES[input.scaleId] ?? MATCH_SCALES.standar;
  const seed = input.seed ?? 'lcc-official-v1';
  const warnings: LccPackWarning[] = [];

  const sanitizedWajib = Array.from({length: clampedTeams}, (_, idx) => {
    const src = input.wajibSources[idx];
    const valid = src ? src.items.filter(isValidLccQuestionItem) : [];
    return {
      packId: src?.packId ?? `missing_wajib_${idx}`,
      packTitle: src?.packTitle ?? `Amplop Wajib ${idx + 1}`,
      items: valid,
      missing: !src,
    };
  });

  const sanitizedLemparan = Array.from({length: clampedTeams}, (_, idx) => {
    const src = input.lemparanSources[idx];
    const valid = src ? src.items.filter(isValidLccQuestionItem) : [];
    return {
      packId: src?.packId ?? `missing_lemparan_${idx}`,
      packTitle: src?.packTitle ?? `Amplop Lemparan ${idx + 1}`,
      items: valid,
      missing: !src,
    };
  });

  const rebutanValid = input.rebutanSource
    ? input.rebutanSource.items.filter(isValidLccQuestionItem)
    : [];

  const missingWajib = sanitizedWajib.filter((s) => s.missing || s.items.length === 0);
  if (missingWajib.length > 0) {
    warnings.push({
      code: 'missing_envelope_pack',
      severity: 'error',
      message: `${missingWajib.length} amplop Babak Wajib belum memiliki soal yang valid.`,
    });
  }

  const missingLemparan = sanitizedLemparan.filter(
    (s) => s.missing || s.items.length === 0,
  );
  if (missingLemparan.length > 0) {
    warnings.push({
      code: 'missing_envelope_pack',
      severity: 'warning',
      message: `${missingLemparan.length} amplop Babak Lemparan kosong atau belum dipilih.`,
    });
  }

  // Standardized Round Quota for Wajib
  const minWajibAvailable =
    sanitizedWajib.length > 0
      ? Math.min(...sanitizedWajib.map((s) => s.items.length))
      : 0;
  const effectiveWajibQuota = Math.min(scale.wajibPerTeam, minWajibAvailable);
  if (minWajibAvailable > 0 && effectiveWajibQuota < scale.wajibPerTeam) {
    const shortest = sanitizedWajib.find((s) => s.items.length === minWajibAvailable);
    warnings.push({
      code: 'wajib_quota_reduced',
      severity: 'warning',
      message: `Kuota Seragam Babak Wajib disesuaikan menjadi ${effectiveWajibQuota} soal/tim (paket "${shortest?.packTitle ?? 'Amplop'}" hanya memiliki ${minWajibAvailable} soal) agar 100% adil.`,
    });
  }

  // Standardized Round Quota for Lemparan
  const minLemparanAvailable =
    sanitizedLemparan.length > 0
      ? Math.min(...sanitizedLemparan.map((s) => s.items.length))
      : 0;
  const effectiveLemparanQuota = Math.min(
    scale.lemparanPerTeam,
    minLemparanAvailable,
  );
  if (minLemparanAvailable > 0 && effectiveLemparanQuota < scale.lemparanPerTeam) {
    const shortest = sanitizedLemparan.find(
      (s) => s.items.length === minLemparanAvailable,
    );
    warnings.push({
      code: 'lemparan_quota_reduced',
      severity: 'warning',
      message: `Kuota Seragam Babak Lemparan disesuaikan menjadi ${effectiveLemparanQuota} soal/tim (paket "${shortest?.packTitle ?? 'Amplop'}" hanya memiliki ${minLemparanAvailable} soal).`,
    });
  }

  const orderedWajib = input.shuffleOrder
    ? deterministicShuffle(sanitizedWajib, `${seed}:wajib-order`)
    : sanitizedWajib;
  const orderedLemparan = input.shuffleOrder
    ? deterministicShuffle(sanitizedLemparan, `${seed}:lemparan-order`)
    : sanitizedLemparan;

  const wajibEnvelopes: LccEnvelopeDeck[] = orderedWajib.map((src, idx) => {
    const letter = ENVELOPE_LETTERS[idx] ?? 'A';
    const picked = deterministicShuffle(src.items, `${seed}:wajib-q-${idx}`).slice(
      0,
      effectiveWajibQuota,
    );
    return {
      envelopeId: `wajib_${letter}`,
      letter,
      label: `Amplop ${letter}`,
      sourcePackId: src.packId,
      sourcePackTitle: src.packTitle,
      questions: picked,
      rawItemCount: src.items.length,
    };
  });

  const lemparanEnvelopes: LccEnvelopeDeck[] = orderedLemparan.map((src, idx) => {
    const letter = ENVELOPE_LETTERS[idx] ?? 'A';
    const picked = deterministicShuffle(
      src.items,
      `${seed}:lemparan-q-${idx}`,
    ).slice(0, effectiveLemparanQuota);
    return {
      envelopeId: `lemparan_${letter}`,
      letter,
      label: `Amplop ${letter}`,
      sourcePackId: src.packId,
      sourcePackTitle: src.packTitle,
      questions: picked,
      rawItemCount: src.items.length,
    };
  });

  // Prioritize fast questions for Rebutan when running screen_click mode
  const prioritizedRebutan =
    input.answerMethod === 'screen_click'
      ? [
          ...deterministicShuffle(
            rebutanValid.filter((q) => !isComplexLccQuestion(q)),
            `${seed}:reb-fast`,
          ),
          ...deterministicShuffle(
            rebutanValid.filter((q) => isComplexLccQuestion(q)),
            `${seed}:reb-complex`,
          ),
        ]
      : deterministicShuffle(rebutanValid, `${seed}:reb-all`);

  let usedCyclicMastery = false;
  let rebutanQuestions: UniversalQuestionItem[] = [];
  if (prioritizedRebutan.length >= scale.rebutanCount) {
    rebutanQuestions = prioritizedRebutan.slice(0, scale.rebutanCount);
  } else if (prioritizedRebutan.length > 0) {
    rebutanQuestions = prioritizedRebutan;
    warnings.push({
      code: 'rebutan_reduced',
      severity: 'warning',
      message: `Paket Babak Rebutan hanya memiliki ${prioritizedRebutan.length} soal dari target ${scale.rebutanCount} soal.`,
    });
  } else {
    warnings.push({
      code: 'rebutan_reduced',
      severity: 'error',
      message: 'Paket Babak Rebutan belum dipilih atau tidak memiliki soal valid.',
    });
  }

  // Build tie-breaker reserve from unused Rebutan items first, then fallback pool
  const usedRebutanIds = new Set(rebutanQuestions.map((q) => q.id));
  const leftoverRebutan = prioritizedRebutan.filter(
    (q) => !usedRebutanIds.has(q.id),
  );
  const allFallbackPool = [
    ...leftoverRebutan,
    ...rebutanValid,
    ...sanitizedWajib.flatMap((s) => s.items),
    ...sanitizedLemparan.flatMap((s) => s.items),
  ];
  const uniqueFallbackMap = new Map<string, UniversalQuestionItem>();
  for (const q of allFallbackPool) {
    if (!uniqueFallbackMap.has(q.id)) {
      uniqueFallbackMap.set(q.id, q);
    }
  }
  const tieDraw = drawWithCyclicMastery(
    Array.from(uniqueFallbackMap.values()),
    scale.tiebreakerReserve,
    `${seed}:tiebreaker`,
    'tb',
  );
  if (tieDraw.cycled) {
    usedCyclicMastery = true;
  }

  const totalQuestionsPrepared =
    wajibEnvelopes.reduce((sum, e) => sum + e.questions.length, 0) +
    lemparanEnvelopes.reduce((sum, e) => sum + e.questions.length, 0) +
    rebutanQuestions.length;

  return {
    sourceMode: 'official_envelopes',
    wajibEnvelopes,
    lemparanEnvelopes,
    rebutanQuestions,
    tiebreakerQuestions: tieDraw.items,
    effectiveWajibQuota,
    effectiveLemparanQuota,
    effectiveRebutanCount: rebutanQuestions.length,
    totalQuestionsPrepared,
    usedCyclicMastery,
    warnings,
  };
}

export interface BuildAutoSplitDecksInput {
  packId: string;
  packTitle: string;
  items: readonly UniversalQuestionItem[];
  teamCount: number;
  scaleId: MatchScaleId;
  answerMethod: 'screen_click' | 'jury_oral';
  seed?: string;
}

/**
 * Auto-Split Single Pack Loader (Instant / Solo / Bot / Online / 1-Pack Classroom):
 * - Automatically splits 1 activePack cleanly across Wajib, Lemparan, Rebutan, and Tie-Breaker.
 * - Prioritizes fast PG/Boolean items for Rebutan when `answerMethod === 'screen_click'`
 *   and puts complex (`group`/`pair`/`sequence`/multi-select) items into Wajib & Lemparan first.
 * - Activates Cyclic Mastery Deck automatically when the pack has fewer items than required
 *   so small packs (< 9 questions) remain smoothly playable without crashing.
 */
export function buildAutoSplitDecks(
  input: BuildAutoSplitDecksInput,
): BuiltLccMatchDecks {
  const clampedTeams = Math.max(1, Math.min(7, Math.floor(input.teamCount)));
  const scale = MATCH_SCALES[input.scaleId] ?? MATCH_SCALES.standar;
  const seed = input.seed ?? `lcc-auto:${input.packId}`;
  const warnings: LccPackWarning[] = [];

  const validItems = input.items.filter(isValidLccQuestionItem);
  if (validItems.length === 0) {
    warnings.push({
      code: 'empty_pack',
      severity: 'error',
      message:
        'Paket soal ini belum memiliki soal yang kompatibel untuk Panggung Cerdas Cermat. Pilih paket lain yang memiliki soal Pilihan Ganda, Benar/Salah, Pasangan, Urutan, atau Kelompok.',
    });
    return {
      sourceMode: 'auto_split',
      wajibEnvelopes: [],
      lemparanEnvelopes: [],
      rebutanQuestions: [],
      tiebreakerQuestions: [],
      effectiveWajibQuota: 0,
      effectiveLemparanQuota: 0,
      effectiveRebutanCount: 0,
      totalQuestionsPrepared: 0,
      usedCyclicMastery: false,
      warnings,
    };
  }

  const fastItems = deterministicShuffle(
    validItems.filter((q) => !isComplexLccQuestion(q)),
    `${seed}:fast`,
  );
  const complexItems = deterministicShuffle(
    validItems.filter((q) => isComplexLccQuestion(q)),
    `${seed}:complex`,
  );

  // Order pool so complex items are consumed first by Wajib & Lemparan,
  // leaving fast items for Rebutan in screen_click mode!
  const orderedForRounds =
    input.answerMethod === 'screen_click'
      ? [...complexItems, ...fastItems]
      : deterministicShuffle(validItems, `${seed}:all`);

  const neededWajib = clampedTeams * scale.wajibPerTeam;
  const neededLemparan = clampedTeams * scale.lemparanPerTeam;
  const neededRebutan = scale.rebutanCount;
  const neededTotal = neededWajib + neededLemparan + neededRebutan;

  let usedCyclicMastery = false;

  // Draw Rebutan first from fast items when screen_click so Rebutan stays snappy
  let rebutanQuestions: UniversalQuestionItem[];
  let remainingPool: UniversalQuestionItem[];

  if (input.answerMethod === 'screen_click' && fastItems.length > 0) {
    if (fastItems.length >= neededRebutan) {
      rebutanQuestions = fastItems.slice(0, neededRebutan);
      const usedSet = new Set(rebutanQuestions.map((q) => q.id));
      remainingPool = orderedForRounds.filter((q) => !usedSet.has(q.id));
    } else {
      // Take all fast items for Rebutan, fill rest from complex or cyclic fast
      const leftoverFast = [...fastItems];
      const needMore = neededRebutan - leftoverFast.length;
      const fillSource =
        complexItems.length > neededWajib + neededLemparan
          ? complexItems.slice(neededWajib + neededLemparan)
          : validItems;
      const extraDraw = drawWithCyclicMastery(
        fillSource,
        needMore,
        `${seed}:reb-extra`,
        'reb',
      );
      if (extraDraw.cycled || validItems.length < neededTotal) {
        usedCyclicMastery = true;
      }
      rebutanQuestions = [...leftoverFast, ...extraDraw.items];
      const usedSet = new Set(leftoverFast.map((q) => q.id));
      remainingPool = orderedForRounds.filter((q) => !usedSet.has(q.id));
    }
  } else {
    const drawAll = drawWithCyclicMastery(
      orderedForRounds,
      neededTotal,
      `${seed}:split`,
      'all',
    );
    usedCyclicMastery = drawAll.cycled;
    rebutanQuestions = drawAll.items.slice(neededWajib + neededLemparan);
    remainingPool = drawAll.items.slice(0, neededWajib + neededLemparan);
  }

  // Fill Wajib + Lemparan from remainingPool (falling back to full validItems via Cyclic Mastery)
  let wajibAndLemparanStream: UniversalQuestionItem[];
  const neededWl = neededWajib + neededLemparan;
  if (remainingPool.length >= neededWl) {
    wajibAndLemparanStream = remainingPool.slice(0, neededWl);
  } else {
    const missingCount = neededWl - remainingPool.length;
    const cyclicDraw = drawWithCyclicMastery(
      validItems,
      missingCount,
      `${seed}:wl-cyclic`,
      'wl',
    );
    usedCyclicMastery = true;
    wajibAndLemparanStream = [...remainingPool, ...cyclicDraw.items];
  }

  const wajibEnvelopes: LccEnvelopeDeck[] = Array.from(
    {length: clampedTeams},
    (_, idx) => {
      const letter = ENVELOPE_LETTERS[idx] ?? 'A';
      const start = idx * scale.wajibPerTeam;
      const questions = wajibAndLemparanStream.slice(
        start,
        start + scale.wajibPerTeam,
      );
      return {
        envelopeId: `wajib_${letter}`,
        letter,
        label: `Amplop ${letter}`,
        sourcePackId: input.packId,
        sourcePackTitle: input.packTitle,
        questions,
        rawItemCount: validItems.length,
      };
    },
  );

  const lemparanOffset = neededWajib;
  const lemparanEnvelopes: LccEnvelopeDeck[] = Array.from(
    {length: clampedTeams},
    (_, idx) => {
      const letter = ENVELOPE_LETTERS[idx] ?? 'A';
      const start = lemparanOffset + idx * scale.lemparanPerTeam;
      const questions = wajibAndLemparanStream.slice(
        start,
        start + scale.lemparanPerTeam,
      );
      return {
        envelopeId: `lemparan_${letter}`,
        letter,
        label: `Amplop ${letter}`,
        sourcePackId: input.packId,
        sourcePackTitle: input.packTitle,
        questions,
        rawItemCount: validItems.length,
      };
    },
  );

  const tiePool = fastItems.length > 0 ? fastItems : validItems;
  const tieDraw = drawWithCyclicMastery(
    tiePool,
    scale.tiebreakerReserve,
    `${seed}:tiebreaker`,
    'tb',
  );

  if (usedCyclicMastery) {
    warnings.push({
      code: 'cyclic_fill_used',
      severity: 'info',
      message: `Paket berisi ${validItems.length} soal — sebagian soal diputar ulang otomatis (Cyclic Mastery Deck) agar 3 babak berjalan penuh.`,
    });
  }

  return {
    sourceMode: 'auto_split',
    wajibEnvelopes,
    lemparanEnvelopes,
    rebutanQuestions,
    tiebreakerQuestions: tieDraw.items,
    effectiveWajibQuota: scale.wajibPerTeam,
    effectiveLemparanQuota: scale.lemparanPerTeam,
    effectiveRebutanCount: rebutanQuestions.length,
    totalQuestionsPrepared: neededWajib + neededLemparan + rebutanQuestions.length,
    usedCyclicMastery,
    warnings,
  };
}

/**
 * Loads multiple packs asynchronously from IndexedDB via official SDK helper
 * `getQuestionItemsByPack`, returning clean `EnvelopePackSource` entries.
 */
export async function loadEnvelopePackSourcesFromDb(
  packIds: readonly string[],
  availablePacks: readonly QuestionPackRecord[],
): Promise<EnvelopePackSource[]> {
  const packMap = new Map(availablePacks.map((p) => [p.id, p]));
  const uniqueIds = Array.from(new Set(packIds.filter(Boolean)));
  const loadedMap = new Map<string, UniversalQuestionItem[]>();

  await Promise.all(
    uniqueIds.map(async (packId) => {
      try {
        const records = await getQuestionItemsByPack(packId);
        const items = records
          .map(recordToUniversalItem)
          .filter(isValidLccQuestionItem);
        loadedMap.set(packId, items);
      } catch {
        loadedMap.set(packId, []);
      }
    }),
  );

  return packIds.map((packId, idx) => {
    const meta = packMap.get(packId);
    return {
      packId,
      packTitle: meta?.title ?? `Paket Amplop ${idx + 1}`,
      items: loadedMap.get(packId) ?? [],
    };
  });
}

/**
 * Computes valid LCC question counts for each available pack in IndexedDB so
 * Lobby dropdowns never mislead panitia when a pack only contains unsupported types (`media_clue`).
 */
export async function loadLccPackValidCountMap(
  availablePacks: readonly QuestionPackRecord[],
): Promise<Record<string, number>> {
  const counts: Record<string, number> = {};
  await Promise.all(
    availablePacks.map(async (pack) => {
      try {
        const records = await getQuestionItemsByPack(pack.id);
        counts[pack.id] = records
          .map(recordToUniversalItem)
          .filter(isValidLccQuestionItem).length;
      } catch {
        counts[pack.id] = isPackCompatibleWithLcc(pack) ? pack.itemCount : 0;
      }
    }),
  );
  return counts;
}

/**
 * Safe persistence for Committee Lobby Preset (`sapadidik_lcc_preset_v1`).
 * Always guarded with `try/catch` so strict cross-origin iframes never throw SecurityError.
 */
export function loadLccCommitteePreset(): LccCommitteePreset | null {
  if (typeof window === 'undefined') return null;
  try {
    const storage = window.localStorage;
    if (!storage) return null;
    const raw = storage.getItem(LCC_PRESET_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LccCommitteePreset>;
    if (parsed.version !== 1 || typeof parsed.teamCount !== 'number') {
      return null;
    }
    const teamCount = Math.max(2, Math.min(7, Math.floor(parsed.teamCount)));
    const membersPerTeam: 1 | 2 | 3 =
      parsed.membersPerTeam === 1 || parsed.membersPerTeam === 2
        ? parsed.membersPerTeam
        : 3;
    const scaleId: MatchScaleId =
      parsed.scaleId && parsed.scaleId in MATCH_SCALES
        ? parsed.scaleId
        : 'standar';
    const sourceMode =
      parsed.sourceMode === 'official_envelopes'
        ? 'official_envelopes'
        : 'auto_split';

    const timerMode =
      parsed.timerMode === 'adaptive' ||
      parsed.timerMode === 'custom' ||
      parsed.timerMode === 'unlimited'
        ? parsed.timerMode
        : undefined;
    const wajibTimerSeconds =
      typeof parsed.wajibTimerSeconds === 'number' &&
      Number.isFinite(parsed.wajibTimerSeconds)
        ? Math.max(5, Math.min(300, Math.round(parsed.wajibTimerSeconds)))
        : undefined;
    const rebutanTimerSeconds =
      typeof parsed.rebutanTimerSeconds === 'number' &&
      Number.isFinite(parsed.rebutanTimerSeconds)
        ? Math.max(5, Math.min(300, Math.round(parsed.rebutanTimerSeconds)))
        : undefined;

    return {
      version: 1,
      savedAt: typeof parsed.savedAt === 'number' ? parsed.savedAt : Date.now(),
      teamCount,
      membersPerTeam,
      scaleId,
      sourceMode,
      wajibPackIds: Array.isArray(parsed.wajibPackIds)
        ? parsed.wajibPackIds.filter((v): v is string => typeof v === 'string')
        : [],
      lemparanPackIds: Array.isArray(parsed.lemparanPackIds)
        ? parsed.lemparanPackIds.filter(
            (v): v is string => typeof v === 'string',
          )
        : [],
      rebutanPackId:
        typeof parsed.rebutanPackId === 'string' ? parsed.rebutanPackId : null,
      teamNames: Array.isArray(parsed.teamNames)
        ? parsed.teamNames.filter((v): v is string => typeof v === 'string')
        : [],
      timerMode,
      wajibTimerSeconds,
      rebutanTimerSeconds,
    };
  } catch {
    return null;
  }
}

export function saveLccCommitteePreset(preset: LccCommitteePreset): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const storage = window.localStorage;
    if (!storage) return false;
    storage.setItem(LCC_PRESET_STORAGE_KEY, JSON.stringify(preset));
    return true;
  } catch {
    return false;
  }
}

export function clearLccCommitteePreset(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage?.removeItem(LCC_PRESET_STORAGE_KEY);
  } catch {
    // Ignore storage restrictions
  }
}
