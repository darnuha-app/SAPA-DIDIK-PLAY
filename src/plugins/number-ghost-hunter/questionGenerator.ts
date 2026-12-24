import type {UniversalQuestionItem} from '../../sdk';
import type {
  GhostHunterDifficulty,
  GhostHunterQuestion,
  MathTopicCode,
} from './types';

export interface MathTopicMeta {
  readonly code: MathTopicCode;
  readonly label: string;
  readonly shortLabel: string;
  readonly symbol: string;
  readonly group: 'Dasar' | 'Menengah' | 'Lanjutan' | 'Kontekstual';
  readonly difficultyWeight: number;
}

export const MATH_TOPIC_CATALOG: readonly MathTopicMeta[] = [
  // Dasar
  {code: 'ADD', label: 'Penjumlahan', shortLabel: 'Tambah', symbol: '+', group: 'Dasar', difficultyWeight: 1.0},
  {code: 'SUB', label: 'Pengurangan', shortLabel: 'Kurang', symbol: '−', group: 'Dasar', difficultyWeight: 1.0},
  {code: 'MUL', label: 'Perkalian', shortLabel: 'Kali', symbol: '×', group: 'Dasar', difficultyWeight: 1.1},
  {code: 'DIV', label: 'Pembagian', shortLabel: 'Bagi', symbol: '÷', group: 'Dasar', difficultyWeight: 1.15},
  {code: 'CYCLE', label: 'Campuran (+ − × ÷)', shortLabel: 'Campur', symbol: '±×÷', group: 'Dasar', difficultyWeight: 1.15},
  // Menengah
  {code: 'ADD_2D', label: 'Penjumlahan 2 Digit', shortLabel: '2D +', symbol: '2D+', group: 'Menengah', difficultyWeight: 1.2},
  {code: 'SUB_2D', label: 'Pengurangan 2 Digit', shortLabel: '2D −', symbol: '2D−', group: 'Menengah', difficultyWeight: 1.2},
  {code: 'POW2', label: 'Bilangan Kuadrat (x²)', shortLabel: 'Kuadrat', symbol: 'x²', group: 'Menengah', difficultyWeight: 1.25},
  {code: 'POW3', label: 'Bilangan Kubik (x³)', shortLabel: 'Kubik', symbol: 'x³', group: 'Menengah', difficultyWeight: 1.35},
  {code: 'SQRT', label: 'Akar Kuadrat (√)', shortLabel: 'Akar 2', symbol: '√', group: 'Menengah', difficultyWeight: 1.25},
  {code: 'CBRT', label: 'Akar Pangkat Tiga (∛)', shortLabel: 'Akar 3', symbol: '∛', group: 'Menengah', difficultyWeight: 1.4},
  // Lanjutan
  {code: 'PCT', label: 'Persentase (%)', shortLabel: 'Persen', symbol: '%', group: 'Lanjutan', difficultyWeight: 1.35},
  {code: 'GCD', label: 'FPB (Faktor Persekutuan)', shortLabel: 'FPB', symbol: 'FPB', group: 'Lanjutan', difficultyWeight: 1.4},
  {code: 'LCM', label: 'KPK (Kelipatan Persekutuan)', shortLabel: 'KPK', symbol: 'KPK', group: 'Lanjutan', difficultyWeight: 1.45},
  // Kontekstual
  {code: 'TIME', label: 'Waktu & Durasi', shortLabel: 'Waktu', symbol: '⏱', group: 'Kontekstual', difficultyWeight: 1.35},
  {code: 'DIST', label: 'Jarak & Kecepatan', shortLabel: 'Jarak', symbol: 'km', group: 'Kontekstual', difficultyWeight: 1.45},
  {code: 'COUNT', label: 'Hitung Objek Cerita', shortLabel: 'Objek', symbol: '🔢', group: 'Kontekstual', difficultyWeight: 1.2},
] as const;

export const MATH_TOPIC_MAP: Record<MathTopicCode, MathTopicMeta> =
  Object.fromEntries(
    MATH_TOPIC_CATALOG.map((item) => [item.code, item]),
  ) as Record<MathTopicCode, MathTopicMeta>;

export const DEFAULT_TOPICS_BY_DIFFICULTY: Record<
  GhostHunterDifficulty,
  readonly MathTopicCode[]
> = {
  sd_awal: ['ADD', 'SUB', 'COUNT'],
  sd_lanjut: ['ADD_2D', 'SUB_2D', 'MUL', 'DIV', 'TIME'],
  smp: ['CYCLE', 'POW2', 'SQRT', 'PCT', 'GCD', 'LCM'],
  sma: ['POW3', 'CBRT', 'PCT', 'GCD', 'LCM', 'DIST'],
};

/** Deterministic Mulberry32 step returning next unsigned 32-bit state and [0, 1) float */
export function nextRngStep(state: number): {nextState: number; value: number} {
  let t = (state + 0x6d2b79f5) >>> 0;
  const nextState = t;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return {nextState, value};
}

class DeterministicRng {
  public state: number;

  constructor(seed: number) {
    this.state = (seed >>> 0) || 1337;
  }

  public next(): number {
    const step = nextRngStep(this.state);
    this.state = step.nextState;
    return step.value;
  }

  public int(min: number, max: number): number {
    const lo = Math.ceil(Math.min(min, max));
    const hi = Math.floor(Math.max(min, max));
    return lo + Math.floor(this.next() * (hi - lo + 1));
  }

  public pick<T>(items: readonly T[]): T {
    return items[Math.floor(this.next() * items.length)] ?? items[0];
  }

  public shuffle<T>(items: readonly T[]): T[] {
    const out = [...items];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      const tmp = out[i];
      out[i] = out[j];
      out[j] = tmp;
    }
    return out;
  }
}

function gcd(a: number, b: number): number {
  let x = Math.abs(Math.trunc(a));
  let y = Math.abs(Math.trunc(b));
  while (y !== 0) {
    const r = x % y;
    x = y;
    y = r;
  }
  return x || 1;
}

function lcm(a: number, b: number): number {
  return Math.abs((a * b) / gcd(a, b));
}

function formatClockTime(totalMinutes: number): string {
  const wrapped = ((totalMinutes % 1440) + 1440) % 1440;
  const hh = Math.floor(wrapped / 60);
  const mm = wrapped % 60;
  return `${String(hh).padStart(2, '0')}.${String(mm).padStart(2, '0')}`;
}

interface RawMathDraft {
  prompt: string;
  answerNum?: number;
  answerText: string;
  unitSuffix?: string;
  trapCandidates?: string[];
  allowNegative?: boolean;
  explanation?: string;
}

function buildNumericDistractors(
  rng: DeterministicRng,
  correct: number,
  options: {
    allowNegative: boolean;
    includeTrap: boolean;
    unitSuffix?: string;
    customTraps?: string[];
  },
): {wrongs: string[]; trapValue: string | undefined} {
  const suffix = options.unitSuffix ?? '';
  const fmt = (n: number) => `${n}${suffix}`;
  const correctStr = fmt(correct);
  const used = new Set<string>([correctStr]);
  const wrongs: string[] = [];
  let trapValue: string | undefined;

  const tryAdd = (candidate: string, isTrap = false): boolean => {
    if (used.has(candidate)) return false;
    used.add(candidate);
    wrongs.push(candidate);
    if (isTrap && !trapValue) {
      trapValue = candidate;
    }
    return true;
  };

  // 1. Custom traps first (e.g. off-by-one, common conversion slip)
  if (options.customTraps && options.customTraps.length > 0) {
    const shuffledTraps = rng.shuffle(options.customTraps);
    for (const trap of shuffledTraps) {
      if (wrongs.length >= (options.includeTrap ? 1 : 0)) break;
      tryAdd(trap, true);
    }
  }

  // 2. Guaranteed near-miss trap for PENJEBAK_DISTRKTOR
  if (options.includeTrap && !trapValue) {
    const nearOffsets = rng.shuffle([1, -1, 2, -2, 10, -10]);
    for (const delta of nearOffsets) {
      const candidate = correct + delta;
      if (!options.allowNegative && candidate < 0) continue;
      if (tryAdd(fmt(candidate), true)) break;
    }
  }

  // 3. Plausible spread distractors scaled to magnitude
  const spread = Math.max(3, Math.min(25, Math.round(Math.abs(correct) * 0.25) + 2));
  const candidateDeltas = rng.shuffle([
    -spread,
    -Math.max(2, Math.round(spread / 2)),
    -1,
    1,
    2,
    Math.max(2, Math.round(spread / 2)),
    spread,
    10,
    -10,
    3,
    -3,
    4,
    -4,
    5,
    -5,
  ]);

  for (const delta of candidateDeltas) {
    if (wrongs.length >= 3) break;
    const val = correct + delta;
    if (!options.allowNegative && val < 0) continue;
    tryAdd(fmt(val), false);
  }

  // 4. Deterministic fallback guarantees 3 unique wrong answers always
  let step = 1;
  while (wrongs.length < 3) {
    const up = correct + step;
    if (tryAdd(fmt(up), false) && wrongs.length >= 3) break;
    const down = correct - step;
    if (options.allowNegative || down >= 0) {
      tryAdd(fmt(down), false);
    }
    step += 1;
  }

  return {wrongs: wrongs.slice(0, 3), trapValue};
}

function generateDraftForTopic(
  topic: MathTopicCode,
  difficulty: GhostHunterDifficulty,
  rng: DeterministicRng,
  cycleIndex: number,
): RawMathDraft {
  const isSd = difficulty === 'sd_awal' || difficulty === 'sd_lanjut';

  if (topic === 'CYCLE') {
    const cyclePool: readonly MathTopicCode[] = ['ADD', 'SUB', 'MUL', 'DIV'];
    const delegated = cyclePool[cycleIndex % cyclePool.length];
    return generateDraftForTopic(delegated, difficulty, rng, cycleIndex + 1);
  }

  switch (topic) {
    case 'ADD': {
      const maxA =
        difficulty === 'sd_awal'
          ? 12
          : difficulty === 'sd_lanjut'
            ? 35
            : difficulty === 'smp'
              ? 65
              : 99;
      const a = rng.int(2, maxA);
      const b = rng.int(2, maxA);
      const ans = a + b;
      return {
        prompt: `${a} + ${b} = ?`,
        answerNum: ans,
        answerText: String(ans),
        trapCandidates: [String(ans + 1), String(Math.max(0, ans - 1)), String(ans + 10)],
        allowNegative: false,
      };
    }

    case 'SUB': {
      const maxA =
        difficulty === 'sd_awal'
          ? 18
          : difficulty === 'sd_lanjut'
            ? 45
            : difficulty === 'smp'
              ? 70
              : 99;
      let a = rng.int(4, maxA);
      let b = rng.int(2, maxA);
      // Spec §7 rule 2: SD subtraction MUST be >= 0
      if (isSd && b > a) {
        [a, b] = [b, a];
      } else if (!isSd && a === b) {
        a += rng.int(2, 9);
      }
      const ans = a - b;
      return {
        prompt: `${a} − ${b} = ?`,
        answerNum: ans,
        answerText: String(ans),
        trapCandidates: [String(ans + 1), String(ans - 1), String(Math.abs(ans) + 2)],
        allowNegative: !isSd,
      };
    }

    case 'MUL': {
      const maxFactor =
        difficulty === 'sd_awal'
          ? 6
          : difficulty === 'sd_lanjut'
            ? 10
            : difficulty === 'smp'
              ? 14
              : 18;
      const a = rng.int(2, maxFactor);
      const b = rng.int(2, Math.min(12, maxFactor));
      const ans = a * b;
      return {
        prompt: `${a} × ${b} = ?`,
        answerNum: ans,
        answerText: String(ans),
        trapCandidates: [String(ans + a), String(Math.max(1, ans - b)), String(ans + 1)],
        allowNegative: false,
      };
    }

    case 'DIV': {
      // Spec §7 rule 1: Never divide by zero; exact integer quotient only
      const maxDivisor =
        difficulty === 'sd_awal'
          ? 5
          : difficulty === 'sd_lanjut'
            ? 9
            : difficulty === 'smp'
              ? 12
              : 15;
      const maxQuotient =
        difficulty === 'sd_awal' ? 6 : difficulty === 'sd_lanjut' ? 12 : 16;
      const divisor = rng.int(2, maxDivisor);
      const quotient = rng.int(2, maxQuotient);
      const dividend = divisor * quotient;
      return {
        prompt: `${dividend} ÷ ${divisor} = ?`,
        answerNum: quotient,
        answerText: String(quotient),
        trapCandidates: [String(quotient + 1), String(Math.max(1, quotient - 1)), String(quotient + 2)],
        allowNegative: false,
      };
    }

    case 'ADD_2D': {
      const lo = difficulty === 'sd_awal' ? 10 : 14;
      const hi = difficulty === 'sd_awal' ? 49 : difficulty === 'sd_lanjut' ? 79 : 99;
      const a = rng.int(lo, hi);
      const b = rng.int(lo, hi);
      const ans = a + b;
      return {
        prompt: `${a} + ${b} = ?`,
        answerNum: ans,
        answerText: String(ans),
        trapCandidates: [String(ans + 10), String(ans - 10), String(ans + 1)],
        allowNegative: false,
      };
    }

    case 'SUB_2D': {
      const lo = 12;
      const hi = difficulty === 'sd_awal' ? 59 : 99;
      let a = rng.int(lo, hi);
      let b = rng.int(lo, hi);
      // Spec §7 rule 2: SD SUB_2D MUST be >= 0
      if (isSd && b > a) {
        [a, b] = [b, a];
      }
      if (a === b) a = Math.min(99, a + rng.int(3, 12));
      const ans = a - b;
      return {
        prompt: `${a} − ${b} = ?`,
        answerNum: ans,
        answerText: String(ans),
        trapCandidates: [String(ans + 10), String(ans + 1), String(Math.max(0, ans - 1))],
        allowNegative: !isSd,
      };
    }

    case 'POW2': {
      const maxBase =
        difficulty === 'sd_awal'
          ? 7
          : difficulty === 'sd_lanjut'
            ? 12
            : difficulty === 'smp'
              ? 16
              : 22;
      const base = rng.int(2, maxBase);
      const ans = base * base;
      return {
        prompt: `${base}² = ?`,
        answerNum: ans,
        answerText: String(ans),
        trapCandidates: [String(base * 2), String(ans + base), String(ans - 1)],
        allowNegative: false,
      };
    }

    case 'POW3': {
      const maxBase =
        difficulty === 'sd_awal'
          ? 4
          : difficulty === 'sd_lanjut'
            ? 6
            : difficulty === 'smp'
              ? 9
              : 12;
      const base = rng.int(2, maxBase);
      const ans = base * base * base;
      return {
        prompt: `${base}³ = ?`,
        answerNum: ans,
        answerText: String(ans),
        trapCandidates: [String(base * base), String(base * 3), String(ans + base)],
        allowNegative: false,
      };
    }

    case 'SQRT': {
      // Spec §7 rule 1: Exact perfect square roots only
      const maxRoot =
        difficulty === 'sd_awal'
          ? 8
          : difficulty === 'sd_lanjut'
            ? 13
            : difficulty === 'smp'
              ? 18
              : 25;
      const root = rng.int(2, maxRoot);
      const sq = root * root;
      return {
        prompt: `√${sq} = ?`,
        answerNum: root,
        answerText: String(root),
        trapCandidates: [String(root + 1), String(Math.max(1, root - 1)), String(root + 2)],
        allowNegative: false,
      };
    }

    case 'CBRT': {
      // Spec §7 rule 1: Exact perfect cube roots only
      const maxRoot =
        difficulty === 'sd_awal'
          ? 4
          : difficulty === 'sd_lanjut'
            ? 7
            : difficulty === 'smp'
              ? 10
              : 12;
      const root = rng.int(2, maxRoot);
      const cube = root * root * root;
      return {
        prompt: `∛${cube} = ?`,
        answerNum: root,
        answerText: String(root),
        trapCandidates: [String(root + 1), String(Math.max(1, root - 1)), String(root * 2)],
        allowNegative: false,
      };
    }

    case 'PCT': {
      const pctChoices =
        difficulty === 'sd_awal' || difficulty === 'sd_lanjut'
          ? [10, 20, 25, 50]
          : [5, 10, 15, 20, 25, 30, 40, 50, 75];
      const pct = rng.pick(pctChoices);
      // Pick base multiple so (pct * base) / 100 is strictly an integer
      const step = pct % 25 === 0 ? 4 : pct % 10 === 0 ? 10 : 20;
      const mult = rng.int(2, difficulty === 'sma' ? 15 : 10);
      const base = step * mult;
      const ans = Math.round((pct * base) / 100);
      return {
        prompt: `${pct}% dari ${base} = ?`,
        answerNum: ans,
        answerText: String(ans),
        trapCandidates: [String(ans + 5), String(Math.max(1, ans - 5)), String(Math.round(base / 2))],
        allowNegative: false,
      };
    }

    case 'GCD': {
      const factorPool = isSd ? [2, 3, 4, 5, 6, 8] : [3, 4, 6, 8, 9, 12, 15];
      const g = rng.pick(factorPool);
      const coprimePairs: readonly [number, number][] = [
        [2, 3],
        [2, 5],
        [3, 4],
        [3, 5],
        [4, 5],
        [5, 6],
        [3, 7],
        [4, 7],
      ];
      const [m1, m2] = rng.pick(coprimePairs);
      const a = g * m1;
      const b = g * m2;
      const ans = gcd(a, b);
      return {
        prompt: `FPB dari ${a} dan ${b} = ?`,
        answerNum: ans,
        answerText: String(ans),
        trapCandidates: [String(ans * 2), String(Math.max(1, ans - 1)), String(ans + 2)],
        allowNegative: false,
      };
    }

    case 'LCM': {
      const pairs: readonly [number, number][] = isSd
        ? [
            [3, 4],
            [4, 6],
            [3, 5],
            [6, 8],
            [4, 10],
            [6, 9],
            [5, 6],
            [8, 12],
          ]
        : [
            [6, 8],
            [8, 12],
            [9, 12],
            [6, 15],
            [10, 15],
            [12, 16],
            [12, 18],
            [14, 21],
          ];
      const [a, b] = rng.pick(pairs);
      const ans = lcm(a, b);
      return {
        prompt: `KPK dari ${a} dan ${b} = ?`,
        answerNum: ans,
        answerText: String(ans),
        trapCandidates: [String(a * b === ans ? ans + a : a * b), String(ans + b), String(Math.max(2, ans - a))],
        allowNegative: false,
      };
    }

    case 'TIME': {
      const variant = rng.int(0, 2);
      if (variant === 0) {
        // Add minutes to clock time
        const startHour = rng.int(6, 19);
        const startMin = rng.pick([0, 15, 20, 30, 45]);
        const addMin = rng.pick(isSd ? [15, 30, 45, 60] : [25, 35, 45, 75, 90]);
        const startTotal = startHour * 60 + startMin;
        const endTotal = startTotal + addMin;
        const ans = formatClockTime(endTotal);
        return {
          prompt: `Sekarang pukul ${formatClockTime(startTotal)}. ${addMin} menit lagi pukul?`,
          answerText: ans,
          trapCandidates: [
            formatClockTime(endTotal + 15),
            formatClockTime(endTotal - 15),
            formatClockTime(endTotal + 60),
          ],
          allowNegative: false,
        };
      }
      if (variant === 1) {
        // Hours to minutes conversion
        const hours = rng.int(1, isSd ? 4 : 6);
        const extraMin = rng.pick([0, 15, 20, 30, 45]);
        const ans = hours * 60 + extraMin;
        return {
          prompt:
            extraMin === 0
              ? `${hours} jam = ... menit?`
              : `${hours} jam ${extraMin} menit = ... menit?`,
          answerNum: ans,
          answerText: `${ans} mnt`,
          unitSuffix: ' mnt',
          trapCandidates: [`${ans + 10} mnt`, `${Math.max(10, ans - 15)} mnt`, `${hours * 100 + extraMin} mnt`],
          allowNegative: false,
        };
      }
      // Duration between two times
      const startHour = rng.int(7, 15);
      const startMin = rng.pick([0, 15, 30]);
      const durMin = rng.pick([30, 45, 60, 75, 90, 105]);
      const startTotal = startHour * 60 + startMin;
      const endTotal = startTotal + durMin;
      return {
        prompt: `Dari pukul ${formatClockTime(startTotal)} ke ${formatClockTime(endTotal)} berapa menit?`,
        answerNum: durMin,
        answerText: `${durMin} mnt`,
        unitSuffix: ' mnt',
        trapCandidates: [`${durMin + 15} mnt`, `${Math.max(15, durMin - 15)} mnt`, `${durMin + 30} mnt`],
        allowNegative: false,
      };
    }

    case 'DIST': {
      const mode = rng.int(0, 2);
      const speed = rng.pick(isSd ? [20, 30, 40, 50, 60] : [35, 45, 50, 60, 75, 80]);
      const hours = rng.int(2, isSd ? 4 : 6);
      const dist = speed * hours;

      if (mode === 0) {
        return {
          prompt: `Kecepatan ${speed} km/jam selama ${hours} jam. Jarak tempuh?`,
          answerNum: dist,
          answerText: `${dist} km`,
          unitSuffix: ' km',
          trapCandidates: [`${dist + speed} km`, `${Math.max(10, dist - speed)} km`, `${speed + hours} km`],
          allowNegative: false,
        };
      }
      if (mode === 1) {
        return {
          prompt: `Jarak ${dist} km ditempuh dalam ${hours} jam. Kecepatannya?`,
          answerNum: speed,
          answerText: `${speed} km/j`,
          unitSuffix: ' km/j',
          trapCandidates: [`${speed + 5} km/j`, `${Math.max(5, speed - 5)} km/j`, `${speed + 10} km/j`],
          allowNegative: false,
        };
      }
      return {
        prompt: `Jarak ${dist} km dengan kecepatan ${speed} km/jam. Waktu tempuh?`,
        answerNum: hours,
        answerText: `${hours} jam`,
        unitSuffix: ' jam',
        trapCandidates: [`${hours + 1} jam`, `${Math.max(1, hours - 1)} jam`, `${hours + 2} jam`],
        allowNegative: false,
      };
    }

    case 'COUNT': {
      const stories = [
        {item: 'lentera', container: 'pos jaga'},
        {item: 'kunang-kunang', container: 'pohon beringin'},
        {item: 'baterai senter', container: 'tas pemburu'},
        {item: 'segel cahaya', container: 'kotak emas'},
      ];
      const story = rng.pick(stories);
      const groups = rng.int(2, difficulty === 'sd_awal' ? 5 : 8);
      const perGroup = rng.int(2, difficulty === 'sd_awal' ? 5 : 9);
      const bonus = difficulty === 'sd_awal' ? 0 : rng.int(0, 4);
      const ans = groups * perGroup + bonus;
      const prompt =
        bonus === 0
          ? `Ada ${groups} ${story.container}, masing-masing berisi ${perGroup} ${story.item}. Total ${story.item}?`
          : `Ada ${groups} ${story.container} isi ${perGroup} ${story.item}, ditambah ${bonus} cadangan. Total?`;
      return {
        prompt,
        answerNum: ans,
        answerText: String(ans),
        trapCandidates: [
          String(groups + perGroup + bonus),
          String(ans + 1),
          String(Math.max(1, ans - perGroup)),
        ],
        allowNegative: false,
      };
    }
  }
}

export interface GenerateMathQuestionParams {
  topics: readonly MathTopicCode[];
  difficulty: GhostHunterDifficulty;
  rngState: number;
  sequenceId: number;
  includeDistractorTrap?: boolean;
  recentPrompts?: readonly string[];
}

export interface GeneratedQuestionResult {
  question: GhostHunterQuestion;
  nextRngState: number;
}

/**
 * Generates a single deterministic, validated 4-option math question from the
 * 17 built-in topics (Spec §7), avoiding recent duplicates and supporting
 * PENJEBAK_DISTRKTOR realistic near-miss traps.
 */
export function generateMathQuestion(
  params: GenerateMathQuestionParams,
): GeneratedQuestionResult {
  const rng = new DeterministicRng(params.rngState);
  const topicPool =
    params.topics.length > 0
      ? params.topics
      : DEFAULT_TOPICS_BY_DIFFICULTY[params.difficulty];
  const recentSet = new Set(params.recentPrompts ?? []);

  let selectedTopic: MathTopicCode = rng.pick(topicPool);
  let draft = generateDraftForTopic(
    selectedTopic,
    params.difficulty,
    rng,
    params.sequenceId,
  );

  // Up to 6 attempts to avoid repeating a prompt from the recent window
  for (let attempt = 0; attempt < 6; attempt++) {
    if (!recentSet.has(draft.prompt)) break;
    selectedTopic = rng.pick(topicPool);
    draft = generateDraftForTopic(
      selectedTopic,
      params.difficulty,
      rng,
      params.sequenceId + attempt + 1,
    );
  }

  let wrongs: string[];
  let trapValue: string | undefined;

  if (typeof draft.answerNum === 'number') {
    const built = buildNumericDistractors(rng, draft.answerNum, {
      allowNegative: Boolean(draft.allowNegative),
      includeTrap: Boolean(params.includeDistractorTrap),
      unitSuffix: draft.unitSuffix,
      customTraps: draft.trapCandidates,
    });
    wrongs = built.wrongs;
    trapValue = built.trapValue;
  } else {
    // Non-numeric formatted answer (e.g. clock string "09.45")
    const used = new Set<string>([draft.answerText]);
    wrongs = [];
    for (const cand of draft.trapCandidates ?? []) {
      if (!used.has(cand) && wrongs.length < 3) {
        used.add(cand);
        wrongs.push(cand);
        if (params.includeDistractorTrap && !trapValue) {
          trapValue = cand;
        }
      }
    }
    let fallbackMin = 15;
    while (wrongs.length < 3) {
      const cand = formatClockTime(600 + fallbackMin);
      if (!used.has(cand)) {
        used.add(cand);
        wrongs.push(cand);
      }
      fallbackMin += 20;
    }
  }

  const allOptions = rng.shuffle([draft.answerText, ...wrongs]);
  const correctIndex = allOptions.indexOf(draft.answerText);
  const distractorTrapIndex =
    trapValue !== undefined ? allOptions.indexOf(trapValue) : undefined;
  const meta = MATH_TOPIC_MAP[selectedTopic];

  return {
    question: {
      id: `ngh-q-${params.sequenceId}-${selectedTopic}`,
      topic: selectedTopic,
      prompt: draft.prompt,
      options: allOptions,
      correctIndex: correctIndex >= 0 ? correctIndex : 0,
      correctAnswer: draft.answerText,
      difficultyWeight: meta.difficultyWeight,
      distractorTrapIndex:
        distractorTrapIndex !== undefined && distractorTrapIndex >= 0
          ? distractorTrapIndex
          : undefined,
      explanation: draft.explanation,
    },
    nextRngState: rng.state,
  };
}

/**
 * Bonus Upgrade: Converts compatible SapaDidik Bank Soal items (`pilihan_ganda` & `boolean`)
 * into clean GhostHunterQuestion entries so teachers can also run Science/PAI/IPS packs!
 */
export function convertPackItemsToGhostQuestions(
  items: readonly UniversalQuestionItem[],
  seed = 42,
): GhostHunterQuestion[] {
  const rng = new DeterministicRng(seed);
  const converted: GhostHunterQuestion[] = [];

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (item.tipe === 'pilihan_ganda') {
      // Skip multi-select complex MCQ so rapid 1-tap gameplay stays exact
      if (Array.isArray(item.kunci_ganda) && item.kunci_ganda.length >= 2) {
        continue;
      }
      const rawOptions = item.opsi
        .map((o) => String(o ?? '').trim())
        .filter((o) => o.length > 0);
      const uniqueOptions = Array.from(new Set(rawOptions));
      const correctText = String(item.kunci ?? '').trim();
      if (
        uniqueOptions.length < 2 ||
        !correctText ||
        !uniqueOptions.includes(correctText)
      ) {
        continue;
      }

      const distractors = rng
        .shuffle(uniqueOptions.filter((o) => o !== correctText))
        .slice(0, 3);
      const finalOptions = rng.shuffle([correctText, ...distractors]);
      const finalCorrectIndex = finalOptions.indexOf(correctText);
      if (finalCorrectIndex < 0) continue;

      converted.push({
        id: `ngh-pack-${item.id || i}`,
        topic: 'PACK',
        prompt: item.pertanyaan.trim(),
        options: finalOptions,
        correctIndex: finalCorrectIndex,
        correctAnswer: correctText,
        difficultyWeight: 1.2,
        explanation: item.pembahasan || undefined,
      });
    } else if (item.tipe === 'boolean') {
      const labelBenar = (item.label_benar || 'Benar').trim();
      const labelSalah = (item.label_salah || 'Salah').trim();
      const options = [labelBenar, labelSalah];
      const normalizedKey = String(item.kunci ?? '').trim().toLowerCase();
      const isBenar =
        normalizedKey === labelBenar.toLowerCase() ||
        normalizedKey === 'benar' ||
        normalizedKey === 'true';
      const correctIndex = isBenar ? 0 : 1;
      converted.push({
        id: `ngh-pack-${item.id || i}`,
        topic: 'PACK',
        prompt: item.pertanyaan.trim(),
        options,
        correctIndex,
        correctAnswer: options[correctIndex],
        difficultyWeight: 1.1,
        explanation: item.pembahasan || undefined,
      });
    }
  }

  return converted;
}
