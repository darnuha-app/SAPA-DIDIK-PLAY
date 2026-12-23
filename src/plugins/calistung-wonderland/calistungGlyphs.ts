import type {CalistungAgeTier} from './calistungBank';

export type GlyphKind = 'pattern' | 'digit' | 'uppercase' | 'lowercase';

export interface GlyphStroke {
  /** Normalized 0..1 coordinates within the square tracing canvas */
  points: ReadonlyArray<readonly [number, number]>;
  /** True for single-tap dot strokes such as lowercase i and j */
  isDot?: boolean;
}

export interface CalistungGlyph {
  id: string;
  char: string;
  kind: GlyphKind;
  tier: CalistungAgeTier;
  label: string;
  wordAssoc: string;
  emoji: string;
  phoneticPrompt: string;
  strokes: readonly GlyphStroke[];
}

function p(x: number, y: number): readonly [number, number] {
  return [x, y] as const;
}

/**
 * Generates smooth arc points between angleStartDeg and angleEndDeg around (cx, cy).
 */
function arc(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  startDeg: number,
  endDeg: number,
  steps = 12,
): Array<readonly [number, number]> {
  const pts: Array<readonly [number, number]> = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const rad = ((startDeg + (endDeg - startDeg) * t) * Math.PI) / 180;
    pts.push(p(cx + Math.cos(rad) * rx, cy + Math.sin(rad) * ry));
  }
  return pts;
}

/**
 * Multi-Stroke Vector Glyphs (normalized 0..1) following Indonesian beginner writing standards.
 * Includes:
 * - 6 Pra-Menulis patterns (PAUD)
 * - 10 Digits 0-9
 * - 26 Uppercase A-Z
 * - 26 Lowercase a-z
 */
export const CALISTUNG_GLYPHS: readonly CalistungGlyph[] = [
  // === 1. PRA-MENULIS (PAUD) ===
  {
    id: 'pat-tegak',
    char: '|',
    kind: 'pattern',
    tier: 'paud',
    label: 'Garis Tegak',
    wordAssoc: 'Pohon Lurus',
    emoji: '🌲',
    phoneticPrompt: 'Ayo tarik garis tegak lurus dari atas ke bawah!',
    strokes: [{points: [p(0.5, 0.16), p(0.5, 0.5), p(0.5, 0.84)]}],
  },
  {
    id: 'pat-datar',
    char: '—',
    kind: 'pattern',
    tier: 'paud',
    label: 'Garis Datar',
    wordAssoc: 'Jembatan',
    emoji: '🌉',
    phoneticPrompt: 'Tarik garis datar dari kiri ke kanan!',
    strokes: [{points: [p(0.16, 0.5), p(0.5, 0.5), p(0.84, 0.5)]}],
  },
  {
    id: 'pat-miring',
    char: '/',
    kind: 'pattern',
    tier: 'paud',
    label: 'Garis Miring',
    wordAssoc: 'Perosotan',
    emoji: '🛝',
    phoneticPrompt: 'Meluncur! Tarik garis miring dari atas ke bawah!',
    strokes: [{points: [p(0.76, 0.2), p(0.5, 0.5), p(0.24, 0.8)]}],
  },
  {
    id: 'pat-lengkung',
    char: '⌒',
    kind: 'pattern',
    tier: 'paud',
    label: 'Garis Pelangi',
    wordAssoc: 'Pelangi',
    emoji: '🌈',
    phoneticPrompt: 'Ikuti lengkungan pelangi yang indah!',
    strokes: [{points: arc(0.5, 0.72, 0.32, 0.44, 180, 360, 12)}],
  },
  {
    id: 'pat-lingkaran',
    char: '◯',
    kind: 'pattern',
    tier: 'paud',
    label: 'Lingkaran',
    wordAssoc: 'Bola',
    emoji: '⚽',
    phoneticPrompt: 'Buat lingkaran bulat seperti bola!',
    strokes: [{points: arc(0.5, 0.5, 0.3, 0.3, -90, 270, 18)}],
  },
  {
    id: 'pat-zigzag',
    char: 'W',
    kind: 'pattern',
    tier: 'paud',
    label: 'Bukit Zig-Zag',
    wordAssoc: 'Gunung',
    emoji: '⛰️',
    phoneticPrompt: 'Naik turun mengikuti garis gunung zig-zag!',
    strokes: [
      {points: [p(0.15, 0.25), p(0.32, 0.78), p(0.5, 0.3), p(0.68, 0.78), p(0.85, 0.25)]},
    ],
  },

  // === 2. ANGKA 0-9 ===
  {
    id: 'num-0',
    char: '0',
    kind: 'digit',
    tier: 'fase_a',
    label: 'Angka Nol',
    wordAssoc: 'Donat',
    emoji: '🍩',
    phoneticPrompt: 'Angka Nol! Melingkar bulat seperti donat.',
    strokes: [{points: arc(0.5, 0.5, 0.22, 0.32, -90, 270, 18)}],
  },
  {
    id: 'num-1',
    char: '1',
    kind: 'digit',
    tier: 'paud',
    label: 'Angka Satu',
    wordAssoc: 'Lilin',
    emoji: '🕯️',
    phoneticPrompt: 'Angka Satu! Naik sedikit lalu lurus ke bawah.',
    strokes: [{points: [p(0.38, 0.3), p(0.52, 0.18), p(0.52, 0.82)]}],
  },
  {
    id: 'num-2',
    char: '2',
    kind: 'digit',
    tier: 'paud',
    label: 'Angka Dua',
    wordAssoc: 'Bebek',
    emoji: '🦆',
    phoneticPrompt: 'Angka Dua! Melengkung seperti leher bebek lalu datar.',
    strokes: [
      {
        points: [
          ...arc(0.5, 0.34, 0.2, 0.16, 195, 390, 10),
          p(0.28, 0.82),
          p(0.74, 0.82),
        ],
      },
    ],
  },
  {
    id: 'num-3',
    char: '3',
    kind: 'digit',
    tier: 'paud',
    label: 'Angka Tiga',
    wordAssoc: 'Kupu-Kupu',
    emoji: '🦋',
    phoneticPrompt: 'Angka Tiga! Dua lengkungan ceria.',
    strokes: [
      {
        points: [
          ...arc(0.48, 0.34, 0.2, 0.16, 200, 450, 9),
          ...arc(0.48, 0.66, 0.22, 0.16, 270, 520, 9),
        ],
      },
    ],
  },
  {
    id: 'num-4',
    char: '4',
    kind: 'digit',
    tier: 'paud',
    label: 'Angka Empat',
    wordAssoc: 'Kursi Terbalik',
    emoji: '🪑',
    phoneticPrompt: 'Angka Empat! Dua tarikan garis rapi.',
    strokes: [
      {points: [p(0.6, 0.18), p(0.24, 0.62), p(0.76, 0.62)]},
      {points: [p(0.6, 0.18), p(0.6, 0.84)]},
    ],
  },
  {
    id: 'num-5',
    char: '5',
    kind: 'digit',
    tier: 'paud',
    label: 'Angka Lima',
    wordAssoc: 'Bintang Laut',
    emoji: '⭐',
    phoneticPrompt: 'Angka Lima! Turun, perut buncit, lalu topi di atas.',
    strokes: [
      {
        points: [
          p(0.32, 0.18),
          p(0.32, 0.48),
          ...arc(0.48, 0.64, 0.22, 0.18, 220, 500, 10),
        ],
      },
      {points: [p(0.32, 0.18), p(0.72, 0.18)]},
    ],
  },
  {
    id: 'num-6',
    char: '6',
    kind: 'digit',
    tier: 'fase_a',
    label: 'Angka Enam',
    wordAssoc: 'Siput',
    emoji: '🐌',
    phoneticPrompt: 'Angka Enam! Melingkar turun ke perut bulat di bawah.',
    strokes: [
      {
        points: [
          p(0.66, 0.22),
          p(0.44, 0.22),
          p(0.28, 0.46),
          ...arc(0.5, 0.65, 0.22, 0.18, 180, 540, 14),
        ],
      },
    ],
  },
  {
    id: 'num-7',
    char: '7',
    kind: 'digit',
    tier: 'fase_a',
    label: 'Angka Tujuh',
    wordAssoc: 'Cangkul',
    emoji: '⛳',
    phoneticPrompt: 'Angka Tujuh! Ke kanan lalu miring ke bawah.',
    strokes: [{points: [p(0.26, 0.2), p(0.74, 0.2), p(0.4, 0.84)]}],
  },
  {
    id: 'num-8',
    char: '8',
    kind: 'digit',
    tier: 'fase_a',
    label: 'Angka Delapan',
    wordAssoc: 'Boneka Salju',
    emoji: '⛄',
    phoneticPrompt: 'Angka Delapan! Dua lingkaran menyambung seperti huruf S.',
    strokes: [
      {
        points: [
          ...arc(0.5, 0.34, 0.18, 0.15, -45, -270, 9),
          ...arc(0.5, 0.66, 0.2, 0.17, -90, 270, 12),
          ...arc(0.5, 0.34, 0.18, 0.15, 90, -45, 6),
        ],
      },
    ],
  },
  {
    id: 'num-9',
    char: '9',
    kind: 'digit',
    tier: 'fase_a',
    label: 'Angka Sembilan',
    wordAssoc: 'Balon',
    emoji: '🎈',
    phoneticPrompt: 'Angka Sembilan! Kepala bulat di atas lalu turun.',
    strokes: [
      {
        points: [
          ...arc(0.48, 0.36, 0.21, 0.18, 0, -360, 14),
          p(0.69, 0.36),
          p(0.69, 0.68),
          ...arc(0.48, 0.68, 0.21, 0.15, 0, 150, 7),
        ],
      },
    ],
  },

  // === 3. HURUF BESAR A-Z ===
  {
    id: 'upper-A',
    char: 'A',
    kind: 'uppercase',
    tier: 'paud',
    label: 'Huruf A',
    wordAssoc: 'Apel',
    emoji: '🍎',
    phoneticPrompt: 'Aa untuk Apel! Kaki kiri, kaki kanan, lalu jembatan tengah.',
    strokes: [
      {points: [p(0.5, 0.16), p(0.22, 0.84)]},
      {points: [p(0.5, 0.16), p(0.78, 0.84)]},
      {points: [p(0.32, 0.6), p(0.68, 0.6)]},
    ],
  },
  {
    id: 'upper-B',
    char: 'B',
    kind: 'uppercase',
    tier: 'fase_a',
    label: 'Huruf B',
    wordAssoc: 'Baju',
    emoji: '👕',
    phoneticPrompt: 'Be untuk Baju! Tiang tegak dan dua perut bulat.',
    strokes: [
      {points: [p(0.3, 0.16), p(0.3, 0.84)]},
      {
        points: [
          p(0.3, 0.16),
          ...arc(0.48, 0.33, 0.22, 0.17, -90, 90, 8),
          p(0.3, 0.5),
          ...arc(0.5, 0.67, 0.24, 0.17, -90, 90, 8),
          p(0.3, 0.84),
        ],
      },
    ],
  },
  {
    id: 'upper-C',
    char: 'C',
    kind: 'uppercase',
    tier: 'fase_a',
    label: 'Huruf C',
    wordAssoc: 'Ceri',
    emoji: '🍒',
    phoneticPrompt: 'Ce untuk Ceri! Melengkung seperti bulan sabit.',
    strokes: [{points: arc(0.54, 0.5, 0.28, 0.34, -45, -315, 16)}],
  },
  {
    id: 'upper-D',
    char: 'D',
    kind: 'uppercase',
    tier: 'fase_a',
    label: 'Huruf D',
    wordAssoc: 'Daun',
    emoji: '🍃',
    phoneticPrompt: 'De untuk Daun! Tiang tegak dan lengkungan besar.',
    strokes: [
      {points: [p(0.28, 0.16), p(0.28, 0.84)]},
      {points: [p(0.28, 0.16), ...arc(0.42, 0.5, 0.32, 0.34, -90, 90, 14), p(0.28, 0.84)]},
    ],
  },
  {
    id: 'upper-E',
    char: 'E',
    kind: 'uppercase',
    tier: 'paud',
    label: 'Huruf E',
    wordAssoc: 'Ember',
    emoji: '🪣',
    phoneticPrompt: 'Ee untuk Ember! Tiang tegak dengan tiga tangga ke kanan.',
    strokes: [
      {points: [p(0.3, 0.16), p(0.3, 0.84)]},
      {points: [p(0.3, 0.16), p(0.72, 0.16)]},
      {points: [p(0.3, 0.5), p(0.66, 0.5)]},
      {points: [p(0.3, 0.84), p(0.72, 0.84)]},
    ],
  },
  {
    id: 'upper-F',
    char: 'F',
    kind: 'uppercase',
    tier: 'fase_a',
    label: 'Huruf F',
    wordAssoc: 'Foto',
    emoji: '📷',
    phoneticPrompt: 'Ef untuk Foto! Tiang tegak dan dua tangan ke kanan.',
    strokes: [
      {points: [p(0.3, 0.16), p(0.3, 0.84)]},
      {points: [p(0.3, 0.16), p(0.72, 0.16)]},
      {points: [p(0.3, 0.5), p(0.64, 0.5)]},
    ],
  },
  {
    id: 'upper-G',
    char: 'G',
    kind: 'uppercase',
    tier: 'fase_a',
    label: 'Huruf G',
    wordAssoc: 'Gajah',
    emoji: '🐘',
    phoneticPrompt: 'Ge untuk Gajah! Melengkung seperti C lalu masuk ke dalam.',
    strokes: [
      {points: [...arc(0.52, 0.5, 0.28, 0.34, -40, -355, 16), p(0.56, 0.52)]},
    ],
  },
  {
    id: 'upper-H',
    char: 'H',
    kind: 'uppercase',
    tier: 'fase_a',
    label: 'Huruf H',
    wordAssoc: 'Harimau',
    emoji: '🐯',
    phoneticPrompt: 'Ha untuk Harimau! Dua tiang berdiri dihubungkan jembatan tengah.',
    strokes: [
      {points: [p(0.28, 0.16), p(0.28, 0.84)]},
      {points: [p(0.72, 0.16), p(0.72, 0.84)]},
      {points: [p(0.28, 0.5), p(0.72, 0.5)]},
    ],
  },
  {
    id: 'upper-I',
    char: 'I',
    kind: 'uppercase',
    tier: 'paud',
    label: 'Huruf I',
    wordAssoc: 'Ikan',
    emoji: '🐟',
    phoneticPrompt: 'Ii untuk Ikan! Garis tegak lurus di tengah.',
    strokes: [
      {points: [p(0.5, 0.18), p(0.5, 0.82)]},
      {points: [p(0.34, 0.18), p(0.66, 0.18)]},
      {points: [p(0.34, 0.82), p(0.66, 0.82)]},
    ],
  },
  {
    id: 'upper-J',
    char: 'J',
    kind: 'uppercase',
    tier: 'fase_a',
    label: 'Huruf J',
    wordAssoc: 'Jeruk',
    emoji: '🍊',
    phoneticPrompt: 'Je untuk Jeruk! Turun lalu melengkung seperti gagang payung.',
    strokes: [
      {points: [p(0.62, 0.18), p(0.62, 0.64), ...arc(0.45, 0.64, 0.17, 0.18, 0, 180, 9)]},
    ],
  },
  {
    id: 'upper-K',
    char: 'K',
    kind: 'uppercase',
    tier: 'fase_a',
    label: 'Huruf K',
    wordAssoc: 'Kucing',
    emoji: '🐱',
    phoneticPrompt: 'Ka untuk Kucing! Tiang tegak dan dua kaki menyentuh tengah.',
    strokes: [
      {points: [p(0.28, 0.16), p(0.28, 0.84)]},
      {points: [p(0.72, 0.16), p(0.28, 0.52)]},
      {points: [p(0.42, 0.42), p(0.74, 0.84)]},
    ],
  },
  {
    id: 'upper-L',
    char: 'L',
    kind: 'uppercase',
    tier: 'fase_a',
    label: 'Huruf L',
    wordAssoc: 'Lebah',
    emoji: '🐝',
    phoneticPrompt: 'El untuk Lebah! Turun lurus lalu belok ke kanan.',
    strokes: [{points: [p(0.3, 0.16), p(0.3, 0.82), p(0.72, 0.82)]}],
  },
  {
    id: 'upper-M',
    char: 'M',
    kind: 'uppercase',
    tier: 'fase_a',
    label: 'Huruf M',
    wordAssoc: 'Mobil',
    emoji: '🚗',
    phoneticPrompt: 'Em untuk Mobil! Naik, turun ke tengah, naik lagi, lalu turun.',
    strokes: [
      {points: [p(0.2, 0.84), p(0.2, 0.18)]},
      {points: [p(0.2, 0.18), p(0.5, 0.62), p(0.8, 0.18)]},
      {points: [p(0.8, 0.18), p(0.8, 0.84)]},
    ],
  },
  {
    id: 'upper-N',
    char: 'N',
    kind: 'uppercase',
    tier: 'fase_a',
    label: 'Huruf N',
    wordAssoc: 'Nanas',
    emoji: '🍍',
    phoneticPrompt: 'En untuk Nanas! Tiang kiri, miring ke bawah, lalu naik.',
    strokes: [
      {points: [p(0.26, 0.84), p(0.26, 0.16)]},
      {points: [p(0.26, 0.16), p(0.74, 0.84)]},
      {points: [p(0.74, 0.84), p(0.74, 0.16)]},
    ],
  },
  {
    id: 'upper-O',
    char: 'O',
    kind: 'uppercase',
    tier: 'paud',
    label: 'Huruf O',
    wordAssoc: 'Obor',
    emoji: '🔦',
    phoneticPrompt: 'Oo untuk Obor! Lingkaran besar yang rapi.',
    strokes: [{points: arc(0.5, 0.5, 0.28, 0.34, -90, 270, 18)}],
  },
  {
    id: 'upper-P',
    char: 'P',
    kind: 'uppercase',
    tier: 'fase_a',
    label: 'Huruf P',
    wordAssoc: 'Pisang',
    emoji: '🍌',
    phoneticPrompt: 'Pe untuk Pisang! Tiang tegak dan kepala di atas.',
    strokes: [
      {points: [p(0.3, 0.16), p(0.3, 0.84)]},
      {points: [p(0.3, 0.16), ...arc(0.48, 0.34, 0.22, 0.18, -90, 90, 10), p(0.3, 0.52)]},
    ],
  },
  {
    id: 'upper-Q',
    char: 'Q',
    kind: 'uppercase',
    tier: 'fase_a',
    label: 'Huruf Q',
    wordAssoc: 'Quran',
    emoji: '📖',
    phoneticPrompt: 'Ki! Lingkaran O ditambah ekor kecil di kanan bawah.',
    strokes: [
      {points: arc(0.5, 0.48, 0.28, 0.32, -90, 270, 18)},
      {points: [p(0.54, 0.62), p(0.78, 0.84)]},
    ],
  },
  {
    id: 'upper-R',
    char: 'R',
    kind: 'uppercase',
    tier: 'fase_a',
    label: 'Huruf R',
    wordAssoc: 'Roket',
    emoji: '🚀',
    phoneticPrompt: 'Er untuk Roket! Seperti huruf P lalu tambah kaki miring.',
    strokes: [
      {points: [p(0.28, 0.16), p(0.28, 0.84)]},
      {
        points: [
          p(0.28, 0.16),
          ...arc(0.48, 0.33, 0.22, 0.17, -90, 90, 9),
          p(0.28, 0.5),
          p(0.72, 0.84),
        ],
      },
    ],
  },
  {
    id: 'upper-S',
    char: 'S',
    kind: 'uppercase',
    tier: 'fase_a',
    label: 'Huruf S',
    wordAssoc: 'Sapi',
    emoji: '🐄',
    phoneticPrompt: 'Es untuk Sapi! Berkelok lembut seperti ular yang ramah.',
    strokes: [
      {
        points: [
          ...arc(0.5, 0.34, 0.2, 0.16, -20, -270, 10),
          ...arc(0.5, 0.66, 0.21, 0.17, -90, 160, 10),
        ],
      },
    ],
  },
  {
    id: 'upper-T',
    char: 'T',
    kind: 'uppercase',
    tier: 'fase_a',
    label: 'Huruf T',
    wordAssoc: 'Topi',
    emoji: '🧢',
    phoneticPrompt: 'Te untuk Topi! Garis atap di atas lalu tiang di tengah.',
    strokes: [
      {points: [p(0.22, 0.18), p(0.78, 0.18)]},
      {points: [p(0.5, 0.18), p(0.5, 0.84)]},
    ],
  },
  {
    id: 'upper-U',
    char: 'U',
    kind: 'uppercase',
    tier: 'paud',
    label: 'Huruf U',
    wordAssoc: 'Ular',
    emoji: '🐍',
    phoneticPrompt: 'Uu untuk Ular! Turun, melengkung seperti mangkuk, lalu naik.',
    strokes: [
      {
        points: [
          p(0.26, 0.18),
          p(0.26, 0.56),
          ...arc(0.5, 0.56, 0.24, 0.26, 180, 0, 10),
          p(0.74, 0.18),
        ],
      },
    ],
  },
  {
    id: 'upper-V',
    char: 'V',
    kind: 'uppercase',
    tier: 'fase_a',
    label: 'Huruf V',
    wordAssoc: 'Vas Bunga',
    emoji: '🏺',
    phoneticPrompt: 'Ve untuk Vas! Miring ke bawah tengah lalu naik ke kanan.',
    strokes: [{points: [p(0.22, 0.18), p(0.5, 0.84), p(0.78, 0.18)]}],
  },
  {
    id: 'upper-W',
    char: 'W',
    kind: 'uppercase',
    tier: 'fase_a',
    label: 'Huruf W',
    wordAssoc: 'Wortel',
    emoji: '🥕',
    phoneticPrompt: 'We untuk Wortel! Dua huruf V bergandengan!',
    strokes: [
      {points: [p(0.16, 0.18), p(0.34, 0.84), p(0.5, 0.4), p(0.66, 0.84), p(0.84, 0.18)]},
    ],
  },
  {
    id: 'upper-X',
    char: 'X',
    kind: 'uppercase',
    tier: 'fase_a',
    label: 'Huruf X',
    wordAssoc: 'Xilofon',
    emoji: '🎶',
    phoneticPrompt: 'Eks untuk Xilofon! Dua garis miring bersilang di tengah.',
    strokes: [
      {points: [p(0.24, 0.18), p(0.76, 0.82)]},
      {points: [p(0.76, 0.18), p(0.24, 0.82)]},
    ],
  },
  {
    id: 'upper-Y',
    char: 'Y',
    kind: 'uppercase',
    tier: 'fase_a',
    label: 'Huruf Y',
    wordAssoc: 'Yoyo',
    emoji: '🪀',
    phoneticPrompt: 'Ye untuk Yoyo! Huruf V di atas lalu tiang turun ke bawah.',
    strokes: [
      {points: [p(0.24, 0.18), p(0.5, 0.52)]},
      {points: [p(0.76, 0.18), p(0.5, 0.52), p(0.5, 0.84)]},
    ],
  },
  {
    id: 'upper-Z',
    char: 'Z',
    kind: 'uppercase',
    tier: 'fase_a',
    label: 'Huruf Z',
    wordAssoc: 'Zebra',
    emoji: '🦓',
    phoneticPrompt: 'Zet untuk Zebra! Ke kanan, miring ke bawah, lalu ke kanan lagi.',
    strokes: [{points: [p(0.24, 0.2), p(0.76, 0.2), p(0.24, 0.8), p(0.76, 0.8)]}],
  },

  // === 4. HURUF KECIL a-z (Fase A / Tahap 19B Lengkap) ===
  {
    id: 'lower-a',
    char: 'a',
    kind: 'lowercase',
    tier: 'fase_a',
    label: 'Huruf a kecil',
    wordAssoc: 'Apel',
    emoji: '🍎',
    phoneticPrompt: 'Huruf a kecil! Lingkaran bulat lalu tiang pendek di kanan.',
    strokes: [
      {points: arc(0.46, 0.58, 0.2, 0.2, -30, -330, 14)},
      {points: [p(0.66, 0.38), p(0.66, 0.8)]},
    ],
  },
  {
    id: 'lower-b',
    char: 'b',
    kind: 'lowercase',
    tier: 'fase_a',
    label: 'Huruf b kecil',
    wordAssoc: 'Bola',
    emoji: '⚽',
    phoneticPrompt: 'Huruf b kecil! Tiang tinggi turun lalu perut buncit di kanan.',
    strokes: [
      {points: [p(0.34, 0.16), p(0.34, 0.82)]},
      {points: arc(0.52, 0.6, 0.18, 0.2, 180, 540, 14)},
    ],
  },
  {
    id: 'lower-c',
    char: 'c',
    kind: 'lowercase',
    tier: 'fase_a',
    label: 'Huruf c kecil',
    wordAssoc: 'Ceri',
    emoji: '🍒',
    phoneticPrompt: 'Huruf c kecil! Lengkungan mungil menghadap kanan.',
    strokes: [{points: arc(0.54, 0.58, 0.2, 0.22, -45, -315, 14)}],
  },
  {
    id: 'lower-d',
    char: 'd',
    kind: 'lowercase',
    tier: 'fase_a',
    label: 'Huruf d kecil',
    wordAssoc: 'Daun',
    emoji: '🍃',
    phoneticPrompt: 'Huruf d kecil! Lingkaran dulu di kiri lalu tiang tinggi di kanan.',
    strokes: [
      {points: arc(0.46, 0.6, 0.19, 0.2, -30, -330, 14)},
      {points: [p(0.65, 0.16), p(0.65, 0.82)]},
    ],
  },
  {
    id: 'lower-e',
    char: 'e',
    kind: 'lowercase',
    tier: 'fase_a',
    label: 'Huruf e kecil',
    wordAssoc: 'Ekor',
    emoji: '🦊',
    phoneticPrompt: 'Huruf e kecil! Garis datar ke kanan lalu melingkar ke atas.',
    strokes: [{points: [p(0.32, 0.56), p(0.7, 0.56), ...arc(0.5, 0.58, 0.2, 0.22, 0, -310, 14)]}],
  },
  {
    id: 'lower-f',
    char: 'f',
    kind: 'lowercase',
    tier: 'fase_a',
    label: 'Huruf f kecil',
    wordAssoc: 'Foto',
    emoji: '📷',
    phoneticPrompt: 'Huruf f kecil! Gagang payung terbalik lalu garis palang.',
    strokes: [
      {points: [...arc(0.58, 0.3, 0.14, 0.14, -20, -180, 8), p(0.44, 0.84)]},
      {points: [p(0.3, 0.48), p(0.64, 0.48)]},
    ],
  },
  {
    id: 'lower-g',
    char: 'g',
    kind: 'lowercase',
    tier: 'fase_a',
    label: 'Huruf g kecil',
    wordAssoc: 'Gajah',
    emoji: '🐘',
    phoneticPrompt: 'Huruf g kecil! Kepala bulat lalu ekor melengkung ke bawah.',
    strokes: [
      {points: arc(0.46, 0.48, 0.19, 0.19, 0, -360, 14)},
      {points: [p(0.65, 0.32), p(0.65, 0.72), ...arc(0.48, 0.72, 0.17, 0.16, 0, 160, 8)]},
    ],
  },
  {
    id: 'lower-h',
    char: 'h',
    kind: 'lowercase',
    tier: 'fase_a',
    label: 'Huruf h kecil',
    wordAssoc: 'Hujan',
    emoji: '🌧️',
    phoneticPrompt: 'Huruf h kecil! Tiang tinggi turun lalu bukit kecil ke kanan.',
    strokes: [
      {points: [p(0.34, 0.16), p(0.34, 0.82)]},
      {points: [p(0.34, 0.56), ...arc(0.5, 0.56, 0.16, 0.16, 180, 360, 8), p(0.66, 0.82)]},
    ],
  },
  {
    id: 'lower-i',
    char: 'i',
    kind: 'lowercase',
    tier: 'fase_a',
    label: 'Huruf i kecil',
    wordAssoc: 'Ikan',
    emoji: '🐟',
    phoneticPrompt: 'Huruf i kecil! Garis pendek turun lalu ketuk titik di atasnya!',
    strokes: [
      {points: [p(0.5, 0.42), p(0.5, 0.82)]},
      {points: [p(0.5, 0.24), p(0.5, 0.25)], isDot: true},
    ],
  },
  {
    id: 'lower-j',
    char: 'j',
    kind: 'lowercase',
    tier: 'fase_a',
    label: 'Huruf j kecil',
    wordAssoc: 'Jeruk',
    emoji: '🍊',
    phoneticPrompt: 'Huruf j kecil! Turun melengkung lalu ketuk titik di atas!',
    strokes: [
      {points: [p(0.56, 0.4), p(0.56, 0.72), ...arc(0.42, 0.72, 0.14, 0.14, 0, 165, 8)]},
      {points: [p(0.56, 0.22), p(0.56, 0.23)], isDot: true},
    ],
  },
  {
    id: 'lower-k',
    char: 'k',
    kind: 'lowercase',
    tier: 'fase_a',
    label: 'Huruf k kecil',
    wordAssoc: 'Kuda',
    emoji: '🐴',
    phoneticPrompt: 'Huruf k kecil! Tiang tinggi dan kaki mungil di bawah.',
    strokes: [
      {points: [p(0.34, 0.16), p(0.34, 0.82)]},
      {points: [p(0.66, 0.42), p(0.34, 0.62), p(0.68, 0.82)]},
    ],
  },
  {
    id: 'lower-l',
    char: 'l',
    kind: 'lowercase',
    tier: 'fase_a',
    label: 'Huruf l kecil',
    wordAssoc: 'Lilin',
    emoji: '🕯️',
    phoneticPrompt: 'Huruf l kecil! Satu garis lurus tegak dari atas ke bawah.',
    strokes: [{points: [p(0.5, 0.16), p(0.5, 0.5), p(0.5, 0.82)]}],
  },
  {
    id: 'lower-m',
    char: 'm',
    kind: 'lowercase',
    tier: 'fase_a',
    label: 'Huruf m kecil',
    wordAssoc: 'Meja',
    emoji: '🪑',
    phoneticPrompt: 'Huruf m kecil! Tiang pendek dan dua bukit kembar!',
    strokes: [
      {
        points: [
          p(0.2, 0.42),
          p(0.2, 0.8),
          p(0.2, 0.52),
          ...arc(0.35, 0.54, 0.15, 0.14, 180, 360, 7),
          p(0.5, 0.8),
          p(0.5, 0.54),
          ...arc(0.65, 0.54, 0.15, 0.14, 180, 360, 7),
          p(0.8, 0.8),
        ],
      },
    ],
  },
  {
    id: 'lower-n',
    char: 'n',
    kind: 'lowercase',
    tier: 'fase_a',
    label: 'Huruf n kecil',
    wordAssoc: 'Nanas',
    emoji: '🍍',
    phoneticPrompt: 'Huruf n kecil! Tiang pendek lalu satu bukit melengkung.',
    strokes: [
      {
        points: [
          p(0.32, 0.4),
          p(0.32, 0.82),
          p(0.32, 0.56),
          ...arc(0.5, 0.56, 0.18, 0.16, 180, 360, 9),
          p(0.68, 0.82),
        ],
      },
    ],
  },
  {
    id: 'lower-o',
    char: 'o',
    kind: 'lowercase',
    tier: 'fase_a',
    label: 'Huruf o kecil',
    wordAssoc: 'Obor',
    emoji: '🔦',
    phoneticPrompt: 'Huruf o kecil! Lingkaran kecil yang bulat!',
    strokes: [{points: arc(0.5, 0.58, 0.22, 0.22, -90, 270, 16)}],
  },
  {
    id: 'lower-p',
    char: 'p',
    kind: 'lowercase',
    tier: 'fase_a',
    label: 'Huruf p kecil',
    wordAssoc: 'Pohon',
    emoji: '🌳',
    phoneticPrompt: 'Huruf p kecil! Tiang turun ke bawah dan kepala bulat di kanan.',
    strokes: [
      {points: [p(0.34, 0.36), p(0.34, 0.88)]},
      {points: arc(0.52, 0.52, 0.18, 0.18, 180, 540, 14)},
    ],
  },
  {
    id: 'lower-q',
    char: 'q',
    kind: 'lowercase',
    tier: 'fase_a',
    label: 'Huruf q kecil',
    wordAssoc: 'Quran',
    emoji: '📖',
    phoneticPrompt: 'Huruf q kecil! Kepala bulat di kiri lalu tiang turun ke bawah.',
    strokes: [
      {points: arc(0.46, 0.52, 0.18, 0.18, 0, -360, 14)},
      {points: [p(0.64, 0.36), p(0.64, 0.88)]},
    ],
  },
  {
    id: 'lower-r',
    char: 'r',
    kind: 'lowercase',
    tier: 'fase_a',
    label: 'Huruf r kecil',
    wordAssoc: 'Roti',
    emoji: '🍞',
    phoneticPrompt: 'Huruf r kecil! Tiang pendek dan dahan kecil di atas.',
    strokes: [
      {points: [p(0.38, 0.4), p(0.38, 0.82)]},
      {points: [p(0.38, 0.56), ...arc(0.54, 0.56, 0.16, 0.16, 180, 320, 7)]},
    ],
  },
  {
    id: 'lower-s',
    char: 's',
    kind: 'lowercase',
    tier: 'fase_a',
    label: 'Huruf s kecil',
    wordAssoc: 'Susu',
    emoji: '🥛',
    phoneticPrompt: 'Huruf s kecil! Melengkung lembut seperti huruf S mungil.',
    strokes: [
      {
        points: [
          ...arc(0.5, 0.48, 0.16, 0.12, -20, -270, 8),
          ...arc(0.5, 0.72, 0.16, 0.12, -90, 160, 8),
        ],
      },
    ],
  },
  {
    id: 'lower-t',
    char: 't',
    kind: 'lowercase',
    tier: 'fase_a',
    label: 'Huruf t kecil',
    wordAssoc: 'Topi',
    emoji: '🧢',
    phoneticPrompt: 'Huruf t kecil! Garis tegak dengan lengkung bawah dan palang.',
    strokes: [
      {points: [p(0.46, 0.2), p(0.46, 0.74), ...arc(0.56, 0.74, 0.1, 0.1, 180, 40, 6)]},
      {points: [p(0.3, 0.42), p(0.64, 0.42)]},
    ],
  },
  {
    id: 'lower-u',
    char: 'u',
    kind: 'lowercase',
    tier: 'fase_a',
    label: 'Huruf u kecil',
    wordAssoc: 'Ulat',
    emoji: '🐛',
    phoneticPrompt: 'Huruf u kecil! Mangkuk kecil lalu tiang turun di kanan.',
    strokes: [
      {points: [p(0.3, 0.4), p(0.3, 0.64), ...arc(0.48, 0.64, 0.18, 0.18, 180, 0, 9), p(0.66, 0.4)]},
      {points: [p(0.66, 0.4), p(0.66, 0.82)]},
    ],
  },
  {
    id: 'lower-v',
    char: 'v',
    kind: 'lowercase',
    tier: 'fase_a',
    label: 'Huruf v kecil',
    wordAssoc: 'Vas',
    emoji: '🏺',
    phoneticPrompt: 'Huruf v kecil! Turun miring lalu naik miring.',
    strokes: [{points: [p(0.28, 0.4), p(0.5, 0.82), p(0.72, 0.4)]}],
  },
  {
    id: 'lower-w',
    char: 'w',
    kind: 'lowercase',
    tier: 'fase_a',
    label: 'Huruf w kecil',
    wordAssoc: 'Wortel',
    emoji: '🥕',
    phoneticPrompt: 'Huruf w kecil! Dua lembah v kecil bersambung!',
    strokes: [
      {points: [p(0.2, 0.4), p(0.35, 0.82), p(0.5, 0.52), p(0.65, 0.82), p(0.8, 0.4)]},
    ],
  },
  {
    id: 'lower-x',
    char: 'x',
    kind: 'lowercase',
    tier: 'fase_a',
    label: 'Huruf x kecil',
    wordAssoc: 'Xilofon',
    emoji: '🎶',
    phoneticPrompt: 'Huruf x kecil! Silang mungil di tengah.',
    strokes: [
      {points: [p(0.3, 0.4), p(0.7, 0.82)]},
      {points: [p(0.7, 0.4), p(0.3, 0.82)]},
    ],
  },
  {
    id: 'lower-y',
    char: 'y',
    kind: 'lowercase',
    tier: 'fase_a',
    label: 'Huruf y kecil',
    wordAssoc: 'Yoyo',
    emoji: '🪀',
    phoneticPrompt: 'Huruf y kecil! Miring ke kanan lalu garis panjang ke kiri bawah.',
    strokes: [
      {points: [p(0.3, 0.38), p(0.5, 0.68)]},
      {points: [p(0.7, 0.38), p(0.34, 0.88)]},
    ],
  },
  {
    id: 'lower-z',
    char: 'z',
    kind: 'lowercase',
    tier: 'fase_a',
    label: 'Huruf z kecil',
    wordAssoc: 'Zebra',
    emoji: '🦓',
    phoneticPrompt: 'Huruf z kecil! Kanan, miring bawah, lalu kanan lagi.',
    strokes: [{points: [p(0.28, 0.4), p(0.72, 0.4), p(0.28, 0.82), p(0.72, 0.82)]}],
  },
] as const;

export function getGlyphsForTier(
  tier: CalistungAgeTier,
  filterChars?: string[],
): CalistungGlyph[] {
  const basePool =
    tier === 'paud'
      ? CALISTUNG_GLYPHS.filter((g) => g.tier === 'paud')
      : [...CALISTUNG_GLYPHS];

  if (filterChars && filterChars.length > 0) {
    const wanted = new Set(filterChars.map((c) => c.trim()).filter(Boolean));
    const matched = CALISTUNG_GLYPHS.filter(
      (g) => wanted.has(g.char) || wanted.has(g.char.toUpperCase()),
    );
    if (matched.length > 0) {
      return matched;
    }
  }

  return basePool;
}
