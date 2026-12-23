import {
  createSeededRng,
  recordToUniversalItem,
  type AudioType,
  type PlayMode,
  type QuestionItemRecord,
  type QuestionPackRecord,
  type SessionScoreRecord,
  type SessionWinnerSide,
  type VisualType,
} from '../../sdk';
import {
  CALISTUNG_GAME_ID,
  CALISTUNG_STICKERS,
  CALISTUNG_SUPPORTED_PHASES,
  CALISTUNG_SUPPORTED_PLAY_MODES,
  CALISTUNG_SUPPORTED_TYPES,
  CALISTUNG_WORDS,
  COUNTING_ITEMS,
  numberToIndonesianWord,
  sanitizeForIndonesianTts,
  toIndonesianPhoneticText,
  type CalistungActiveStation,
  type CalistungAgeTier,
  type CalistungStationId,
  type CalistungSticker,
  type CalistungWordEntry,
  type CountingItemVisual,
} from './calistungBank';
import {
  CALISTUNG_GLYPHS,
  getGlyphsForTier,
  type CalistungGlyph,
} from './calistungGlyphs';

export {
  CALISTUNG_GAME_ID,
  CALISTUNG_SUPPORTED_PHASES,
  CALISTUNG_SUPPORTED_PLAY_MODES,
  CALISTUNG_SUPPORTED_TYPES,
};

export type CalistungContentSource = 'builtin' | 'pack';

export interface CalistungConfig {
  station: CalistungStationId;
  ageTier: CalistungAgeTier;
  contentSource: CalistungContentSource;
  playMode: PlayMode;
  audioEnabled: boolean;
  roundLength: 5 | 10;
  teamNames: [string, string];
  seed: number;
}

export const DEFAULT_CALISTUNG_CONFIG: CalistungConfig = {
  station: 'campur',
  ageTier: 'paud',
  contentSource: 'builtin',
  playMode: 'solo',
  audioEnabled: true,
  roundLength: 5,
  teamNames: ['Tim Apel', 'Tim Jeruk'],
  seed: 202616,
};

export interface SyllableTile {
  id: string;
  text: string;
  isDistractor: boolean;
  colorHex: string;
  tintHex: string;
}

export interface BacaSyllableChallenge {
  id: string;
  station: 'baca';
  kind: 'syllable_builder';
  prompt: string;
  targetWord: string;
  targetParts: string[];
  tiles: SyllableTile[];
  emoji: string;
  visualType: VisualType;
  visualContent: string;
  audioType: AudioType;
  audioContent: string;
  enableTts: boolean;
  ttsSpeakText: string;
  accentHex: string;
  tintHex: string;
}

export interface BacaChoiceChallenge {
  id: string;
  station: 'baca';
  kind: 'choice_card';
  prompt: string;
  options: string[];
  correctAnswer: string;
  visualType: VisualType;
  visualContent: string;
  audioType: AudioType;
  audioContent: string;
  enableTts: boolean;
  ttsSpeakText: string;
  pembahasan: string;
  hints?: string[];
  sourceLabel?: string;
}

export interface BacaPairChallenge {
  id: string;
  station: 'baca';
  kind: 'pair_match';
  prompt: string;
  pairs: Array<{id: string; left: string; right: string; colorHex: string}>;
  rightOrderIds: string[];
  visualType: VisualType;
  visualContent: string;
  enableTts: boolean;
  ttsSpeakText: string;
  pembahasan?: string;
  sourceLabel?: string;
}

export interface BacaBalloonOption {
  id: string;
  word: string;
  emoji: string;
  colorHex: string;
  tintHex: string;
  laneOffsetPct: number;
  bobPhase: number;
}

export interface BacaBalloonChallenge {
  id: string;
  station: 'baca';
  kind: 'balloon_pop';
  prompt: string;
  targetWord: string;
  targetEmoji: string;
  balloons: BacaBalloonOption[];
  enableTts: boolean;
  ttsSpeakText: string;
}

export interface TulisTraceChallenge {
  id: string;
  station: 'tulis';
  kind: 'magic_trace';
  glyph: CalistungGlyph;
  sourceContextLabel?: string;
}

export interface TulisDotPoint {
  index: number;
  x: number;
  y: number;
}

export interface TulisConnectDotsChallenge {
  id: string;
  station: 'tulis';
  kind: 'connect_dots';
  glyph: CalistungGlyph;
  dots: TulisDotPoint[];
  sourceContextLabel?: string;
}

export interface HitungBasketChallenge {
  id: string;
  station: 'hitung';
  kind: 'basket_count';
  targetCount: number;
  shelfCount: number;
  item: CountingItemVisual;
  prompt: string;
  ttsSpeakText: string;
  sourceLabel?: string;
}

export interface HitungArithmeticChallenge {
  id: string;
  station: 'hitung';
  kind: 'visual_arithmetic';
  operator: '+' | '-' | 'count';
  leftCount: number;
  rightCount: number;
  answer: number;
  options: number[];
  item: CountingItemVisual;
  prompt: string;
  ttsSpeakText: string;
  sourceLabel?: string;
}

export interface HitungCompareChallenge {
  id: string;
  station: 'hitung';
  kind: 'compare_scale';
  goal: 'more' | 'less';
  leftCount: number;
  rightCount: number;
  leftItem: CountingItemVisual;
  rightItem: CountingItemVisual;
  prompt: string;
  ttsSpeakText: string;
}

export type CalistungChallenge =
  | BacaSyllableChallenge
  | BacaChoiceChallenge
  | BacaPairChallenge
  | BacaBalloonChallenge
  | TulisTraceChallenge
  | TulisConnectDotsChallenge
  | HitungBasketChallenge
  | HitungArithmeticChallenge
  | HitungCompareChallenge;

function shuffleWithRng<T>(arr: readonly T[], rng: () => number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const TILE_PALETTE = [
  {colorHex: '#2563EB', tintHex: '#EFF6FF'},
  {colorHex: '#0F766E', tintHex: '#ECFAF8'},
  {colorHex: '#EA580C', tintHex: '#FFF7ED'},
  {colorHex: '#7C3AED', tintHex: '#F5F3FF'},
  {colorHex: '#DB2777', tintHex: '#FDF2F8'},
] as const;

const CALISTUNG_COMPATIBLE_TYPE_SET = new Set<string>(CALISTUNG_SUPPORTED_TYPES);

/**
 * Returns all Bank Soal packs compatible with Calistung Wonderland (has at least one
 * supported question type), prioritizing Fase A packs first so users can freely pick
 * other available Bank Soal packs while keeping built-in Calistung as default.
 */
export function filterCompatiblePacksForCalistung(
  packs: readonly QuestionPackRecord[],
): QuestionPackRecord[] {
  return packs
    .filter(
      (p) =>
        p.itemCount > 0 &&
        p.supportedTypes.some((t) => CALISTUNG_COMPATIBLE_TYPE_SET.has(t)),
    )
    .sort((a, b) => {
      if (a.phase === 'A' && b.phase !== 'A') return -1;
      if (b.phase === 'A' && a.phase !== 'A') return 1;
      return b.updatedAt - a.updatedAt;
    });
}

export function buildSyllableChallengeFromWord(
  wordEntry: CalistungWordEntry,
  allWords: readonly CalistungWordEntry[],
  rng: () => number,
  indexSeed: number,
): BacaSyllableChallenge {
  const needed = new Set(wordEntry.syllables);
  const distractorPool: string[] = [];
  for (const other of shuffleWithRng(allWords, rng)) {
    for (const syl of other.syllables) {
      if (!needed.has(syl) && !distractorPool.includes(syl)) {
        distractorPool.push(syl);
      }
      if (distractorPool.length >= 2) break;
    }
    if (distractorPool.length >= 2) break;
  }

  const rawParts: Array<{text: string; isDistractor: boolean}> = [
    ...wordEntry.syllables.map((s) => ({text: s, isDistractor: false})),
    ...distractorPool.slice(0, 2).map((s) => ({text: s, isDistractor: true})),
  ];

  const tiles: SyllableTile[] = shuffleWithRng(rawParts, rng).map((part, idx) => {
    const pal = TILE_PALETTE[(idx + indexSeed) % TILE_PALETTE.length];
    return {
      id: `${wordEntry.id}-tile-${indexSeed}-${idx}`,
      text: part.text,
      isDistractor: part.isDistractor,
      colorHex: pal.colorHex,
      tintHex: pal.tintHex,
    };
  });

  return {
    id: `baca-word-${wordEntry.id}-${indexSeed}`,
    station: 'baca',
    kind: 'syllable_builder',
    prompt: `Susun kata: ${wordEntry.word}`,
    targetWord: wordEntry.word,
    targetParts: [...wordEntry.syllables],
    tiles,
    emoji: wordEntry.emoji,
    visualType: 'emoji',
    visualContent: wordEntry.emoji,
    audioType: 'tts',
    audioContent: '',
    enableTts: true,
    ttsSpeakText: `${wordEntry.word.toLowerCase()}!`,
    accentHex: wordEntry.accentHex,
    tintHex: wordEntry.tintHex,
  };
}

export function buildBalloonChallengeFromWord(
  wordEntry: CalistungWordEntry,
  allWords: readonly CalistungWordEntry[],
  rng: () => number,
  indexSeed: number,
): BacaBalloonChallenge {
  const distractors = shuffleWithRng(
    allWords.filter((w) => w.id !== wordEntry.id),
    rng,
  ).slice(0, 3);

  const candidates = shuffleWithRng([wordEntry, ...distractors], rng);
  const balloons: BacaBalloonOption[] = candidates.map((entry, idx) => {
    const pal = TILE_PALETTE[(idx + indexSeed) % TILE_PALETTE.length];
    return {
      id: `balloon-${entry.id}-${indexSeed}-${idx}`,
      word: entry.word,
      emoji: entry.emoji,
      colorHex: pal.colorHex,
      tintHex: pal.tintHex,
      laneOffsetPct: 14 + idx * 24,
      bobPhase: idx * 1.4,
    };
  });

  return {
    id: `baca-balloon-${wordEntry.id}-${indexSeed}`,
    station: 'baca',
    kind: 'balloon_pop',
    prompt: `Pecahkan balon bergambar ${wordEntry.word}!`,
    targetWord: wordEntry.word,
    targetEmoji: wordEntry.emoji,
    balloons,
    enableTts: true,
    ttsSpeakText: `Cari dan pecahkan balon kata ${wordEntry.word.toLowerCase()}!`,
  };
}

export function buildBuiltinPairChallenge(
  wordPool: readonly CalistungWordEntry[],
  rng: () => number,
  indexSeed: number,
): BacaPairChallenge {
  const picked = shuffleWithRng(wordPool, rng).slice(0, 3);
  const pairs = picked.map((w, idx) => ({
    id: `pair-${w.id}-${idx}`,
    left: w.emoji,
    right: w.word,
    colorHex: TILE_PALETTE[idx % TILE_PALETTE.length].colorHex,
  }));
  const rightOrderIds = shuffleWithRng(
    pairs.map((p) => p.id),
    rng,
  );

  return {
    id: `baca-pair-builtin-${indexSeed}`,
    station: 'baca',
    kind: 'pair_match',
    prompt: 'Pasangkan gambar ceria dengan namanya!',
    pairs,
    rightOrderIds,
    visualType: 'emoji',
    visualContent: '🧩',
    enableTts: true,
    ttsSpeakText: 'Yuk pasangkan gambar sebelah kiri dengan kata yang cocok!',
  };
}

export function buildConnectDotsFromGlyph(
  glyph: CalistungGlyph,
  sourceContextLabel?: string,
): TulisConnectDotsChallenge {
  const dots: TulisDotPoint[] = [];
  for (const stroke of glyph.strokes) {
    if (stroke.isDot) {
      dots.push({
        index: dots.length + 1,
        x: stroke.points[0][0],
        y: stroke.points[0][1],
      });
      continue;
    }
    const pts = stroke.points;
    const step = pts.length > 7 ? Math.ceil(pts.length / 4) : pts.length > 4 ? 2 : 1;
    for (let idx = 0; idx < pts.length; idx += step) {
      const [x, y] = pts[idx];
      const tooClose = dots.some((d) => Math.hypot(d.x - x, d.y - y) < 0.09);
      if (!tooClose) {
        dots.push({index: dots.length + 1, x, y});
      }
    }
    const lastPt = pts[pts.length - 1];
    if (lastPt) {
      const tooCloseEnd = dots.some(
        (d) => Math.hypot(d.x - lastPt[0], d.y - lastPt[1]) < 0.09,
      );
      if (!tooCloseEnd) {
        dots.push({index: dots.length + 1, x: lastPt[0], y: lastPt[1]});
      }
    }
  }

  return {
    id: `tulis-dots-${glyph.id}-${dots.length}`,
    station: 'tulis',
    kind: 'connect_dots',
    glyph,
    dots: dots.slice(0, 9).map((d, i) => ({...d, index: i + 1})),
    sourceContextLabel,
  };
}

function pickCountingItemFromText(text: string, fallbackIdx = 0): CountingItemVisual {
  const lower = text.toLowerCase();
  for (const item of COUNTING_ITEMS) {
    if (lower.includes(item.singular.toLowerCase()) || lower.includes(item.emoji)) {
      return item;
    }
  }
  return COUNTING_ITEMS[fallbackIdx % COUNTING_ITEMS.length];
}

/**
 * Extracts concrete counting or simple +/- arithmetic challenges from Bank Soal items
 * (e.g. "Ibu membeli $3$ apel merah dan $4$ apel hijau..." -> 3 + 4 = 7).
 */
export function tryAdaptArithmeticFromPackItem(
  record: QuestionItemRecord,
  rng: () => number,
  indexSeed: number,
): HitungArithmeticChallenge | HitungBasketChallenge | null {
  const item = recordToUniversalItem(record);
  if (item.tipe !== 'pilihan_ganda') return null;

  const cleanQ = item.pertanyaan.replace(/\$/g, '');
  const nums = Array.from(cleanQ.matchAll(/\b(\d{1,2})\b/g)).map((m) =>
    Number.parseInt(m[1], 10),
  );
  const keyNumMatch = item.kunci.replace(/\$/g, '').match(/\b(\d{1,2})\b/);
  if (!keyNumMatch || nums.length < 2) return null;

  const left = nums[0];
  const right = nums[1];
  const answer = Number.parseInt(keyNumMatch[1], 10);
  if (left < 1 || left > 12 || right < 1 || right > 12) return null;

  let operator: '+' | '-' | null = null;
  if (left + right === answer) operator = '+';
  else if (left - right === answer) operator = '-';
  if (!operator) return null;

  const visualItem = pickCountingItemFromText(`${cleanQ} ${item.visual_content}`, indexSeed);

  if (operator === '+' && answer <= 9 && rng() > 0.6) {
    return {
      id: `pack-hitung-basket-${item.id}`,
      station: 'hitung',
      kind: 'basket_count',
      targetCount: answer,
      shelfCount: Math.min(10, answer + 2),
      item: visualItem,
      prompt: cleanQ,
      ttsSpeakText: sanitizeForIndonesianTts(cleanQ),
      sourceLabel: 'Dari Paket Soal Guru',
    };
  }

  const optionSet = new Set<number>([answer]);
  for (const d of shuffleWithRng([-2, -1, 1, 2, 3], rng)) {
    const candidate = answer + d;
    if (candidate >= 0 && candidate <= 24) optionSet.add(candidate);
    if (optionSet.size >= 4) break;
  }

  return {
    id: `pack-hitung-arith-${item.id}`,
    station: 'hitung',
    kind: 'visual_arithmetic',
    operator,
    leftCount: left,
    rightCount: right,
    answer,
    options: Array.from(optionSet).sort((a, b) => a - b),
    item: visualItem,
    prompt: cleanQ,
    ttsSpeakText: sanitizeForIndonesianTts(cleanQ),
    sourceLabel: 'Dari Paket Soal Guru',
  };
}

export function adaptPackItemsToCalistungChallenges(
  records: readonly QuestionItemRecord[],
  rng: () => number,
): {
  bacaChallenges: Array<BacaSyllableChallenge | BacaChoiceChallenge | BacaPairChallenge>;
  hitungChallenges: Array<HitungBasketChallenge | HitungArithmeticChallenge>;
  hintChars: string[];
  hintSourceMap: Record<string, string>;
} {
  const bacaChallenges: Array<
    BacaSyllableChallenge | BacaChoiceChallenge | BacaPairChallenge
  > = [];
  const hitungChallenges: Array<HitungBasketChallenge | HitungArithmeticChallenge> = [];
  const hintChars: string[] = [];
  const hintSourceMap: Record<string, string> = {};

  const registerHintChar = (token: string | undefined, label: string) => {
    const ch = token?.trim().replace(/[^A-Za-z0-9]/g, '').charAt(0);
    if (ch) {
      hintChars.push(ch);
      hintSourceMap[ch.toUpperCase()] = `Dari Paket: "${label}"`;
    }
  };

  for (let i = 0; i < records.length; i++) {
    const item = recordToUniversalItem(records[i]);

    // Check if PG item is also an interactive Hitung concrete math problem
    const adaptedMath = tryAdaptArithmeticFromPackItem(records[i], rng, i);
    if (adaptedMath) {
      hitungChallenges.push(adaptedMath);
    }

    if (item.tipe === 'sequence' && item.urutan.length >= 2) {
      const steps = item.urutan.slice(0, 4);
      const tiles: SyllableTile[] = shuffleWithRng(steps, rng).map(
        (step, idx) => {
          const pal = TILE_PALETTE[(idx + i) % TILE_PALETTE.length];
          return {
            id: `${item.id}-seq-${idx}`,
            text: step,
            isDistractor: false,
            colorHex: pal.colorHex,
            tintHex: pal.tintHex,
          };
        },
      );
      registerHintChar(steps[0], steps[0] ?? 'Urutan');

      bacaChallenges.push({
        id: `pack-seq-${item.id}`,
        station: 'baca',
        kind: 'syllable_builder',
        prompt: item.pertanyaan || 'Susun urutan kata dengan benar!',
        targetWord: steps.join(' '),
        targetParts: steps,
        tiles,
        emoji: item.visual_type === 'emoji' ? item.visual_content || '📚' : '📚',
        visualType: item.visual_type,
        visualContent: item.visual_content,
        audioType: item.audio_type,
        audioContent: item.audio_content,
        enableTts: item.enable_tts ?? true,
        ttsSpeakText: sanitizeForIndonesianTts(
          item.pertanyaan || steps.join(' '),
        ),
        accentHex: '#1B4FD8',
        tintHex: '#EEF3FF',
      });
    } else if (item.tipe === 'pair' && item.pasangan.length >= 2) {
      const subset = item.pasangan.slice(0, 4);
      registerHintChar(subset[0]?.kiri, subset[0]?.kiri ?? 'Pasangan');
      const pairs = subset.map((pair, idx) => ({
        id: `${item.id}-p-${idx}`,
        left: pair.kiri,
        right: pair.kanan,
        colorHex: TILE_PALETTE[(idx + i) % TILE_PALETTE.length].colorHex,
      }));
      bacaChallenges.push({
        id: `pack-pair-${item.id}`,
        station: 'baca',
        kind: 'pair_match',
        prompt: item.pertanyaan || 'Pasangkan kartu kiri dan kanan dengan tepat!',
        pairs,
        rightOrderIds: shuffleWithRng(
          pairs.map((p) => p.id),
          rng,
        ),
        visualType: item.visual_type,
        visualContent: item.visual_content,
        enableTts: item.enable_tts ?? true,
        ttsSpeakText: sanitizeForIndonesianTts(item.pertanyaan),
        pembahasan: item.pembahasan,
        sourceLabel: 'Dari Paket Soal Guru',
      });
    } else if (item.tipe === 'media_clue' && item.jawaban.trim()) {
      registerHintChar(item.jawaban, item.jawaban);
      const fallbackDistractors = shuffleWithRng(CALISTUNG_WORDS, rng)
        .filter((w) => w.word.toLowerCase() !== item.jawaban.trim().toLowerCase())
        .slice(0, 3)
        .map(
          (w) =>
            w.word.charAt(0).toUpperCase() + w.word.slice(1).toLowerCase(),
        );
      const options = shuffleWithRng(
        [item.jawaban.trim(), ...fallbackDistractors],
        rng,
      );
      bacaChallenges.push({
        id: `pack-clue-${item.id}`,
        station: 'baca',
        kind: 'choice_card',
        prompt: item.pertanyaan || 'Amati petunjuk lalu tebak jawabannya!',
        options,
        correctAnswer: item.jawaban.trim(),
        visualType: item.visual_type,
        visualContent: item.visual_content,
        audioType: item.audio_type,
        audioContent: item.audio_content,
        enableTts: item.enable_tts ?? true,
        ttsSpeakText: sanitizeForIndonesianTts(
          [item.pertanyaan, ...(item.petunjuk ?? []).slice(0, 1)].join('. '),
        ),
        pembahasan: item.pembahasan,
        hints: item.petunjuk ?? [],
        sourceLabel: 'Tebak Gambar Paket Guru',
      });
    } else if (item.tipe === 'pilihan_ganda' && item.opsi.length >= 2) {
      registerHintChar(item.kunci, item.kunci);
      bacaChallenges.push({
        id: `pack-pg-${item.id}`,
        station: 'baca',
        kind: 'choice_card',
        prompt: item.pertanyaan,
        options: item.opsi.slice(0, 4),
        correctAnswer: item.kunci,
        visualType: item.visual_type,
        visualContent: item.visual_content,
        audioType: item.audio_type,
        audioContent: item.audio_content,
        enableTts: item.enable_tts ?? true,
        ttsSpeakText: sanitizeForIndonesianTts(item.pertanyaan),
        pembahasan: item.pembahasan,
        sourceLabel: 'Dari Paket Soal Guru',
      });
    } else if (item.tipe === 'boolean') {
      const opts = [item.label_benar || 'Benar', item.label_salah || 'Salah'];
      const correctAnswer =
        item.kunci === 'true' || item.kunci === opts[0] ? opts[0] : opts[1];
      bacaChallenges.push({
        id: `pack-bool-${item.id}`,
        station: 'baca',
        kind: 'choice_card',
        prompt: item.pertanyaan,
        options: opts,
        correctAnswer,
        visualType: item.visual_type,
        visualContent: item.visual_content,
        audioType: item.audio_type,
        audioContent: item.audio_content,
        enableTts: item.enable_tts ?? true,
        ttsSpeakText: sanitizeForIndonesianTts(item.pertanyaan),
        pembahasan: item.pembahasan,
        sourceLabel: 'Dari Paket Soal Guru',
      });
    }
  }

  return {bacaChallenges, hitungChallenges, hintChars, hintSourceMap};
}

export function buildCompareScaleChallenge(
  ageTier: CalistungAgeTier,
  rng: () => number,
  indexSeed: number,
): HitungCompareChallenge {
  const maxVal = ageTier === 'paud' ? 5 : 9;
  const leftCount = 1 + Math.floor(rng() * maxVal);
  let rightCount = 1 + Math.floor(rng() * maxVal);
  if (rightCount === leftCount) {
    rightCount = leftCount >= maxVal ? leftCount - 1 : leftCount + 1;
  }
  const goal: 'more' | 'less' =
    ageTier === 'paud' ? 'more' : rng() > 0.45 ? 'more' : 'less';

  const leftItem = COUNTING_ITEMS[indexSeed % COUNTING_ITEMS.length];
  const rightItem = COUNTING_ITEMS[(indexSeed + 2) % COUNTING_ITEMS.length];

  const prompt =
    goal === 'more'
      ? 'Ketuk keranjang yang jumlahnya LEBIH BANYAK!'
      : 'Ketuk keranjang yang jumlahnya LEBIH SEDIKIT!';
  const ttsSpeakText =
    goal === 'more'
      ? 'Lihat timbangan buah! Keranjang mana yang lebih banyak?'
      : 'Lihat timbangan buah! Keranjang mana yang lebih sedikit?';

  return {
    id: `hitung-compare-${indexSeed}-${leftCount}-${rightCount}`,
    station: 'hitung',
    kind: 'compare_scale',
    goal,
    leftCount,
    rightCount,
    leftItem,
    rightItem,
    prompt,
    ttsSpeakText,
  };
}

export function buildHitungChallenge(
  ageTier: CalistungAgeTier,
  rng: () => number,
  indexSeed: number,
  forceKind?: 'basket_count' | 'visual_arithmetic' | 'compare_scale',
): HitungBasketChallenge | HitungArithmeticChallenge | HitungCompareChallenge {
  if (forceKind === 'compare_scale') {
    return buildCompareScaleChallenge(ageTier, rng, indexSeed);
  }

  // Rotate cleanly across Basket Count, Visual Arithmetic, & Balance Scale Comparison
  if (!forceKind && indexSeed % 3 === 2) {
    return buildCompareScaleChallenge(ageTier, rng, indexSeed);
  }

  const item = COUNTING_ITEMS[Math.floor(rng() * COUNTING_ITEMS.length)];
  const useBasket =
    forceKind === 'basket_count'
      ? true
      : forceKind === 'visual_arithmetic'
        ? false
        : ageTier === 'paud'
          ? indexSeed % 3 === 0
          : indexSeed % 2 === 0;

  if (useBasket) {
    const minTarget = ageTier === 'paud' ? 1 : 2;
    const maxTarget = ageTier === 'paud' ? 5 : 9;
    const targetCount =
      minTarget + Math.floor(rng() * (maxTarget - minTarget + 1));
    const shelfCount = Math.min(
      10,
      Math.max(targetCount + 2, ageTier === 'paud' ? 6 : 8),
    );
    return {
      id: `hitung-basket-${indexSeed}-${targetCount}`,
      station: 'hitung',
      kind: 'basket_count',
      targetCount,
      shelfCount,
      item,
      prompt: `Masukkan ${targetCount} ${item.singular} ke keranjang!`,
      ttsSpeakText: `Ayo masukkan ${numberToIndonesianWord(targetCount)} ${item.singular.toLowerCase()} ke keranjang!`,
    };
  }

  // Visual concrete arithmetic
  const isAddition = ageTier === 'paud' ? true : rng() > 0.35;
  let leftCount = 1 + Math.floor(rng() * (ageTier === 'paud' ? 3 : 6));
  let rightCount = 1 + Math.floor(rng() * (ageTier === 'paud' ? 2 : 5));
  const operator: '+' | '-' = isAddition ? '+' : '-';

  if (operator === '-' && rightCount >= leftCount) {
    leftCount = Math.max(leftCount, rightCount + 1);
  }

  const answer =
    operator === '+' ? leftCount + rightCount : leftCount - rightCount;

  const optionSet = new Set<number>([answer]);
  const deltas = [-2, -1, 1, 2, 3];
  for (const d of shuffleWithRng(deltas, rng)) {
    const candidate = answer + d;
    if (candidate >= 0 && candidate <= 20) {
      optionSet.add(candidate);
    }
    if (optionSet.size >= (ageTier === 'paud' ? 3 : 4)) break;
  }

  const options = Array.from(optionSet).sort((a, b) => a - b);
  const prompt =
    operator === '+'
      ? `Berapa jumlah seluruh ${item.singular}?`
      : `Sisa berapa ${item.singular} sekarang?`;
  const ttsSpeakText =
    operator === '+'
      ? `${numberToIndonesianWord(leftCount)} ${item.singular.toLowerCase()} ditambah ${numberToIndonesianWord(rightCount)} ${item.singular.toLowerCase()}, jadi berapa ya?`
      : `Ada ${numberToIndonesianWord(leftCount)} ${item.singular.toLowerCase()}, terbang ${numberToIndonesianWord(rightCount)}. Sisa berapa ya?`;

  return {
    id: `hitung-arith-${indexSeed}-${leftCount}-${rightCount}`,
    station: 'hitung',
    kind: 'visual_arithmetic',
    operator,
    leftCount,
    rightCount,
    answer,
    options,
    item,
    prompt,
    ttsSpeakText,
  };
}

/**
 * Builds the deterministic session deck for the chosen station, tier, and optional teacher pack.
 * Built-in Calistung curriculum remains the default, while teacher packs cleanly adapt across
 * Baca, Tulis, and Hitung when selected!
 */
export function buildCalistungSessionDeck(params: {
  config: CalistungConfig;
  packItems?: readonly QuestionItemRecord[];
}): CalistungChallenge[] {
  const {config, packItems = []} = params;
  const rng = createSeededRng(config.seed);

  const wordPool =
    config.ageTier === 'paud'
      ? CALISTUNG_WORDS.filter((w) => w.tier === 'paud')
      : [...CALISTUNG_WORDS];
  const shuffledWords = shuffleWithRng(wordPool, rng);

  const adapted =
    config.contentSource === 'pack' && packItems.length > 0
      ? adaptPackItemsToCalistungChallenges(packItems, rng)
      : {
          bacaChallenges: [],
          hitungChallenges: [],
          hintChars: [],
          hintSourceMap: {},
        };

  const glyphPool = shuffleWithRng(
    getGlyphsForTier(
      config.ageTier,
      config.contentSource === 'pack' ? adapted.hintChars : undefined,
    ),
    rng,
  );

  const total = config.roundLength;
  const deck: CalistungChallenge[] = [];
  let bacaIdx = 0;
  let packBacaIdx = 0;
  let packHitungIdx = 0;
  let tulisIdx = 0;
  let hitungIdx = 0;

  const stationOrder: CalistungActiveStation[] = ['baca', 'tulis', 'hitung'];

  for (let i = 0; i < total; i++) {
    const activeStation: CalistungActiveStation =
      config.station === 'campur'
        ? stationOrder[i % stationOrder.length]
        : config.station;

    if (activeStation === 'baca') {
      if (packBacaIdx < adapted.bacaChallenges.length) {
        deck.push(adapted.bacaChallenges[packBacaIdx++]);
      } else {
        const w = shuffledWords[bacaIdx % shuffledWords.length];
        if (bacaIdx % 4 === 1) {
          deck.push(buildBalloonChallengeFromWord(w, wordPool, rng, i));
        } else if (bacaIdx % 4 === 3) {
          deck.push(buildBuiltinPairChallenge(wordPool, rng, i));
        } else {
          deck.push(buildSyllableChallengeFromWord(w, wordPool, rng, i));
        }
        bacaIdx++;
      }
    } else if (activeStation === 'tulis') {
      const glyph =
        glyphPool[tulisIdx % glyphPool.length] ?? CALISTUNG_GLYPHS[0];
      const sourceContext =
        config.contentSource === 'pack'
          ? adapted.hintSourceMap[glyph.char.toUpperCase()]
          : undefined;
      if (tulisIdx % 3 === 2 && glyph.strokes.length >= 1) {
        deck.push(buildConnectDotsFromGlyph(glyph, sourceContext));
      } else {
        deck.push({
          id: `tulis-${glyph.id}-${i}`,
          station: 'tulis',
          kind: 'magic_trace',
          glyph,
          sourceContextLabel: sourceContext,
        });
      }
      tulisIdx++;
    } else {
      if (packHitungIdx < adapted.hitungChallenges.length) {
        deck.push(adapted.hitungChallenges[packHitungIdx++]);
      } else {
        deck.push(buildHitungChallenge(config.ageTier, rng, hitungIdx));
      }
      hitungIdx++;
    }
  }

  return deck;
}

// ============================================================================
// MULTI-STROKE CORRIDOR CHECKPOINT ENGINE (WAHANA TULIS)
// ============================================================================

export interface NormalizedPoint {
  x: number;
  y: number;
}

export interface TracingStrokeProgress {
  activeStrokeIndex: number;
  completedStrokes: boolean[];
  checkpoints: NormalizedPoint[];
  nextCheckpointIndex: number;
  isCurrentStrokeDot: boolean;
  isGlyphComplete: boolean;
  drawnPaths: NormalizedPoint[][];
  offPathCount: number;
}

export const DEFAULT_TRACE_TOLERANCE_NORM = 0.14;
export const DOT_TAP_TOLERANCE_NORM = 0.17;

/**
 * Resamples a polyline of normalized points into evenly spaced checkpoints so
 * long straight strokes (like "|" or "L") require smooth dragging through the middle.
 */
export function resampleStrokePoints(
  rawPoints: ReadonlyArray<readonly [number, number]>,
  targetStepNorm = 0.065,
): NormalizedPoint[] {
  if (rawPoints.length === 0) return [];
  if (rawPoints.length === 1) {
    return [{x: rawPoints[0][0], y: rawPoints[0][1]}];
  }

  const pts = rawPoints.map(([x, y]) => ({x, y}));
  const result: NormalizedPoint[] = [pts[0]];

  for (let i = 1; i < pts.length; i++) {
    const prev = pts[i - 1];
    const curr = pts[i];
    const dist = Math.hypot(curr.x - prev.x, curr.y - prev.y);
    const segments = Math.max(1, Math.round(dist / targetStepNorm));
    for (let s = 1; s <= segments; s++) {
      const t = s / segments;
      result.push({
        x: prev.x + (curr.x - prev.x) * t,
        y: prev.y + (curr.y - prev.y) * t,
      });
    }
  }

  return result;
}

export function createTracingProgress(
  glyph: CalistungGlyph,
): TracingStrokeProgress {
  const firstStroke = glyph.strokes[0];
  const isDot = Boolean(firstStroke?.isDot);
  const checkpoints = firstStroke
    ? isDot
      ? [{x: firstStroke.points[0][0], y: firstStroke.points[0][1]}]
      : resampleStrokePoints(firstStroke.points)
    : [];

  return {
    activeStrokeIndex: 0,
    completedStrokes: glyph.strokes.map(() => false),
    checkpoints,
    nextCheckpointIndex: 0,
    isCurrentStrokeDot: isDot,
    isGlyphComplete: glyph.strokes.length === 0,
    drawnPaths: glyph.strokes.map(() => []),
    offPathCount: 0,
  };
}

export interface TracingEvalResult {
  progress: TracingStrokeProgress;
  event: 'none' | 'advanced' | 'stroke_completed' | 'glyph_completed' | 'off_path';
}

/**
 * Evaluates a normalized pointer position (0..1, 0..1) against the active stroke's
 * tolerant checkpoint corridor. Never rejects shaky 4-year-old hands harshly!
 */
export function evaluateTracingPointerPoint(
  glyph: CalistungGlyph,
  state: TracingStrokeProgress,
  point: NormalizedPoint,
  toleranceNorm = DEFAULT_TRACE_TOLERANCE_NORM,
): TracingEvalResult {
  if (state.isGlyphComplete) {
    return {progress: state, event: 'none'};
  }

  const nextDrawn = state.drawnPaths.map((arr, idx) =>
    idx === state.activeStrokeIndex ? [...arr, point] : arr,
  );

  // Dot stroke: single tap within generous radius completes the stroke immediately!
  if (state.isCurrentStrokeDot) {
    const target = state.checkpoints[0];
    if (!target) {
      return {progress: state, event: 'none'};
    }
    const dist = Math.hypot(point.x - target.x, point.y - target.y);
    if (dist <= Math.max(toleranceNorm, DOT_TAP_TOLERANCE_NORM)) {
      return completeActiveStroke(glyph, {
        ...state,
        nextCheckpointIndex: 1,
        drawnPaths: nextDrawn,
      });
    }
    return {
      progress: {
        ...state,
        drawnPaths: nextDrawn,
        offPathCount: state.offPathCount + 1,
      },
      event: 'off_path',
    };
  }

  const checkpoints = state.checkpoints;
  if (checkpoints.length === 0) {
    return {progress: state, event: 'none'};
  }

  let cursor = state.nextCheckpointIndex;
  let advanced = false;

  // Allow advancing across up to 2 adjacent checkpoints per frame so fast finger swipes stay smooth
  const lookaheadEnd = Math.min(checkpoints.length - 1, cursor + 2);
  for (let idx = cursor; idx <= lookaheadEnd; idx++) {
    const cp = checkpoints[idx];
    const dist = Math.hypot(point.x - cp.x, point.y - cp.y);
    if (dist <= toleranceNorm) {
      cursor = idx + 1;
      advanced = true;
    }
  }

  if (advanced) {
    if (cursor >= checkpoints.length) {
      return completeActiveStroke(glyph, {
        ...state,
        nextCheckpointIndex: checkpoints.length,
        drawnPaths: nextDrawn,
      });
    }
    return {
      progress: {
        ...state,
        nextCheckpointIndex: cursor,
        drawnPaths: nextDrawn,
      },
      event: 'advanced',
    };
  }

  let minCorridorDist = Infinity;
  for (const cp of checkpoints) {
    const d = Math.hypot(point.x - cp.x, point.y - cp.y);
    if (d < minCorridorDist) minCorridorDist = d;
  }

  if (minCorridorDist <= toleranceNorm * 1.25) {
    return {
      progress: {...state, drawnPaths: nextDrawn},
      event: 'none',
    };
  }

  return {
    progress: {
      ...state,
      drawnPaths: nextDrawn,
      offPathCount: state.offPathCount + 1,
    },
    event: 'off_path',
  };
}

function completeActiveStroke(
  glyph: CalistungGlyph,
  state: TracingStrokeProgress,
): TracingEvalResult {
  const completedStrokes = state.completedStrokes.map((done, idx) =>
    idx === state.activeStrokeIndex ? true : done,
  );
  const nextStrokeIdx = state.activeStrokeIndex + 1;

  if (nextStrokeIdx >= glyph.strokes.length) {
    return {
      progress: {
        ...state,
        completedStrokes,
        isGlyphComplete: true,
      },
      event: 'glyph_completed',
    };
  }

  const nextStroke = glyph.strokes[nextStrokeIdx];
  const isDot = Boolean(nextStroke?.isDot);
  const checkpoints = nextStroke
    ? isDot
      ? [{x: nextStroke.points[0][0], y: nextStroke.points[0][1]}]
      : resampleStrokePoints(nextStroke.points)
    : [];

  return {
    progress: {
      activeStrokeIndex: nextStrokeIdx,
      completedStrokes,
      checkpoints,
      nextCheckpointIndex: 0,
      isCurrentStrokeDot: isDot,
      isGlyphComplete: false,
      drawnPaths: state.drawnPaths,
      offPathCount: state.offPathCount,
    },
    event: 'stroke_completed',
  };
}

// ============================================================================
// CONCRETE FRUIT BASKET ENGINE (WAHANA HITUNG)
// ============================================================================

export interface BasketCountState {
  targetCount: number;
  inBasketIds: string[];
  isComplete: boolean;
}

export function createBasketState(targetCount: number): BasketCountState {
  return {
    targetCount,
    inBasketIds: [],
    isComplete: targetCount <= 0,
  };
}

export interface BasketAddResult {
  state: BasketCountState;
  outcome: 'added' | 'already_inside' | 'overflow_bounced';
  spokenText: string;
  gentleNotice: string | null;
}

export function addFruitToBasket(
  state: BasketCountState,
  fruitId: string,
  itemSingular: string,
): BasketAddResult {
  if (state.inBasketIds.includes(fruitId)) {
    return {
      state,
      outcome: 'already_inside',
      spokenText: '',
      gentleNotice: null,
    };
  }

  if (state.inBasketIds.length >= state.targetCount) {
    const wordNum = numberToIndonesianWord(state.targetCount);
    return {
      state,
      outcome: 'overflow_bounced',
      spokenText: `Ups, sudah cukup ${wordNum} ya!`,
      gentleNotice: `Ups, sudah ${state.targetCount} ${itemSingular} — cukup segini ya!`,
    };
  }

  const nextIds = [...state.inBasketIds, fruitId];
  const nextCount = nextIds.length;
  const isComplete = nextCount === state.targetCount;
  const wordNum = numberToIndonesianWord(nextCount);

  return {
    state: {
      ...state,
      inBasketIds: nextIds,
      isComplete,
    },
    outcome: 'added',
    spokenText: isComplete
      ? `${wordNum}! Hore, pas ${wordNum} ${itemSingular.toLowerCase()}!`
      : `${wordNum}!`,
    gentleNotice: null,
  };
}

export function removeFruitFromBasket(
  state: BasketCountState,
  fruitId: string,
): BasketCountState {
  const nextIds = state.inBasketIds.filter((id) => id !== fruitId);
  return {
    ...state,
    inBasketIds: nextIds,
    isComplete: nextIds.length === state.targetCount,
  };
}

// ============================================================================
// STICKERS, STARS & SESSION SCORE PAYLOAD
// ============================================================================

export function computeCalistungStars(
  firstTryCount: number,
  totalChallenges: number,
): 2 | 3 {
  if (totalChallenges <= 0) return 3;
  return firstTryCount >= Math.ceil(totalChallenges * 0.6) ? 3 : 2;
}

export function pickNextStickerReward(
  unlockedIds: readonly string[],
  seed: number,
): CalistungSticker {
  const locked = CALISTUNG_STICKERS.filter((s) => !unlockedIds.includes(s.id));
  const pool = locked.length > 0 ? locked : [...CALISTUNG_STICKERS];
  const idx = Math.abs(seed) % pool.length;
  return pool[idx];
}

export function buildCalistungSessionScorePayload(params: {
  activePack: QuestionPackRecord | null;
  config: CalistungConfig;
  totalItems: number;
  correctFirstTry: number;
  gentleRetries: number;
  teamScores: [number, number];
  durationSeconds: number;
}): SessionScoreRecord {
  const {
    activePack,
    config,
    totalItems,
    correctFirstTry,
    gentleRetries,
    teamScores,
    durationSeconds,
  } = params;

  let winner: SessionWinnerSide = 'draw';
  if (config.playMode === 'local_teams') {
    if (teamScores[0] > teamScores[1]) winner = 'left';
    else if (teamScores[1] > teamScores[0]) winner = 'right';
    else winner = 'draw';
  } else {
    winner = 'left';
  }

  return {
    id: `calistung-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    game_id: CALISTUNG_GAME_ID,
    package_id: activePack?.id ?? 'sandbox_calistung',
    grade:
      activePack?.kelas ??
      (config.ageTier === 'paud' ? 'PAUD / TK' : 'Kelas 1–2 SD'),
    phase: 'A',
    subject: activePack?.subject ?? `Calistung (${config.station})`,
    team_names:
      config.playMode === 'local_teams'
        ? config.teamNames
        : ['Pemain Ceria', 'Taman Calistung'],
    team_size: config.playMode === 'local_teams' ? 2 : 1,
    target_steps: totalItems,
    turn_mode: `${config.playMode}:${config.station}`,
    correct_count: correctFirstTry,
    incorrect_count: gentleRetries,
    timeout_count: 0,
    final_position: totalItems,
    winner,
    duration: Math.max(1, Math.round(durationSeconds)),
    completed_at: Date.now(),
    synced: false,
  };
}

export {toIndonesianPhoneticText, sanitizeForIndonesianTts};
