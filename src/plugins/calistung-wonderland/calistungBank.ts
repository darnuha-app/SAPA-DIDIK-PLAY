export const CALISTUNG_GAME_ID = 'calistung_wonderland';

export const CALISTUNG_SUPPORTED_PHASES = ['A'] as const;

export const CALISTUNG_SUPPORTED_TYPES = [
  'pilihan_ganda',
  'boolean',
  'sequence',
  'pair',
  'media_clue',
] as const;

export const CALISTUNG_SUPPORTED_PLAY_MODES = ['solo', 'local_teams'] as const;

export type CalistungStationId = 'baca' | 'tulis' | 'hitung' | 'campur';
export type CalistungActiveStation = 'baca' | 'tulis' | 'hitung';
export type CalistungAgeTier = 'paud' | 'fase_a';

export type CalistungWordCategory =
  | 'hewan'
  | 'buah'
  | 'benda'
  | 'kendaraan'
  | 'alam'
  | 'keluarga';

export interface CalistungWordEntry {
  id: string;
  word: string;
  syllables: string[];
  emoji: string;
  category: CalistungWordCategory;
  tier: CalistungAgeTier;
  accentHex: string;
  tintHex: string;
}

/**
 * 64+ Offline Curriculum-aligned Indonesian Calistung Words (PAUD 4-5 th & Fase A 5-7 th).
 * Every word is split cleanly into phonetic Indonesian syllables (KV / KVK).
 */
export const CALISTUNG_WORDS: readonly CalistungWordEntry[] = [
  // PAUD (4-5 th) — Simple 2-syllable KV-KV & V-KV words
  {id: 'w-baju', word: 'BAJU', syllables: ['BA', 'JU'], emoji: '👕', category: 'benda', tier: 'paud', accentHex: '#2563EB', tintHex: '#EFF6FF'},
  {id: 'w-buku', word: 'BUKU', syllables: ['BU', 'KU'], emoji: '📖', category: 'benda', tier: 'paud', accentHex: '#0F766E', tintHex: '#ECFAF8'},
  {id: 'w-bola', word: 'BOLA', syllables: ['BO', 'LA'], emoji: '⚽', category: 'benda', tier: 'paud', accentHex: '#EA580C', tintHex: '#FFF7ED'},
  {id: 'w-topi', word: 'TOPI', syllables: ['TO', 'PI'], emoji: '🧢', category: 'benda', tier: 'paud', accentHex: '#1D4ED8', tintHex: '#EEF3FF'},
  {id: 'w-meja', word: 'MEJA', syllables: ['ME', 'JA'], emoji: '🪑', category: 'benda', tier: 'paud', accentHex: '#B45309', tintHex: '#FEF7E6'},
  {id: 'w-susu', word: 'SUSU', syllables: ['SU', 'SU'], emoji: '🥛', category: 'benda', tier: 'paud', accentHex: '#0284C7', tintHex: '#F0F9FF'},
  {id: 'w-roti', word: 'ROTI', syllables: ['RO', 'TI'], emoji: '🍞', category: 'buah', tier: 'paud', accentHex: '#D97706', tintHex: '#FFFBEB'},
  {id: 'w-kue', word: 'KUE', syllables: ['KU', 'E'], emoji: '🍰', category: 'buah', tier: 'paud', accentHex: '#DB2777', tintHex: '#FDF2F8'},
  {id: 'w-apel', word: 'APEL', syllables: ['A', 'PEL'], emoji: '🍎', category: 'buah', tier: 'paud', accentHex: '#DC2626', tintHex: '#FEF2F2'},
  {id: 'w-ceri', word: 'CERI', syllables: ['CE', 'RI'], emoji: '🍒', category: 'buah', tier: 'paud', accentHex: '#E11D48', tintHex: '#FFF1F2'},
  {id: 'w-kiwi', word: 'KIWI', syllables: ['KI', 'WI'], emoji: '🥝', category: 'buah', tier: 'paud', accentHex: '#16A34A', tintHex: '#F0FDF4'},
  {id: 'w-pir', word: 'PEAR', syllables: ['PI', 'R'], emoji: '🍐', category: 'buah', tier: 'paud', accentHex: '#65A30D', tintHex: '#F7FEE7'},
  {id: 'w-ibu', word: 'IBU', syllables: ['I', 'BU'], emoji: '👩', category: 'keluarga', tier: 'paud', accentHex: '#DB2777', tintHex: '#FDF2F8'},
  {id: 'w-ayah', word: 'AYAH', syllables: ['A', 'YAH'], emoji: '👨', category: 'keluarga', tier: 'paud', accentHex: '#2563EB', tintHex: '#EFF6FF'},
  {id: 'w-adik', word: 'ADIK', syllables: ['A', 'DIK'], emoji: '🧒', category: 'keluarga', tier: 'paud', accentHex: '#0D9488', tintHex: '#F0FDFA'},
  {id: 'w-mata', word: 'MATA', syllables: ['MA', 'TA'], emoji: '👀', category: 'keluarga', tier: 'paud', accentHex: '#7C3AED', tintHex: '#F5F3FF'},
  {id: 'w-kaki', word: 'KAKI', syllables: ['KA', 'KI'], emoji: '🦶', category: 'keluarga', tier: 'paud', accentHex: '#D97706', tintHex: '#FFFBEB'},
  {id: 'w-gigi', word: 'GIGI', syllables: ['GI', 'GI'], emoji: '🦷', category: 'keluarga', tier: 'paud', accentHex: '#0284C7', tintHex: '#F0F9FF'},
  {id: 'w-sapi', word: 'SAPI', syllables: ['SA', 'PI'], emoji: '🐄', category: 'hewan', tier: 'paud', accentHex: '#334155', tintHex: '#F8FAFC'},
  {id: 'w-kuda', word: 'KUDA', syllables: ['KU', 'DA'], emoji: '🐴', category: 'hewan', tier: 'paud', accentHex: '#92400E', tintHex: '#FEF3C7'},
  {id: 'w-rusa', word: 'RUSA', syllables: ['RU', 'SA'], emoji: '🦌', category: 'hewan', tier: 'paud', accentHex: '#B45309', tintHex: '#FEF7E6'},
  {id: 'w-ikan', word: 'IKAN', syllables: ['I', 'KAN'], emoji: '🐟', category: 'hewan', tier: 'paud', accentHex: '#0284C7', tintHex: '#F0F9FF'},
  {id: 'w-ayam', word: 'AYAM', syllables: ['A', 'YAM'], emoji: '🐔', category: 'hewan', tier: 'paud', accentHex: '#EA580C', tintHex: '#FFF7ED'},
  {id: 'w-kera', word: 'KERA', syllables: ['KE', 'RA'], emoji: '🐒', category: 'hewan', tier: 'paud', accentHex: '#9A3412', tintHex: '#FFF7ED'},
  {id: 'w-paus', word: 'PAUS', syllables: ['PA', 'US'], emoji: '🐳', category: 'hewan', tier: 'paud', accentHex: '#1D4ED8', tintHex: '#EEF3FF'},
  {id: 'w-batu', word: 'BATU', syllables: ['BA', 'TU'], emoji: '🪨', category: 'alam', tier: 'paud', accentHex: '#475569', tintHex: '#F1F5F9'},
  {id: 'w-awan', word: 'AWAN', syllables: ['A', 'WAN'], emoji: '☁️', category: 'alam', tier: 'paud', accentHex: '#0284C7', tintHex: '#F0F9FF'},
  {id: 'w-api', word: 'API', syllables: ['A', 'PI'], emoji: '🔥', category: 'alam', tier: 'paud', accentHex: '#EA580C', tintHex: '#FFF7ED'},
  {id: 'w-daun', word: 'DAUN', syllables: ['DA', 'UN'], emoji: '🍃', category: 'alam', tier: 'paud', accentHex: '#16A34A', tintHex: '#F0FDF4'},
  {id: 'w-bulan', word: 'BULAN', syllables: ['BU', 'LAN'], emoji: '🌙', category: 'alam', tier: 'paud', accentHex: '#CA8A04', tintHex: '#FEFCE8'},
  {id: 'w-bus', word: 'BIS', syllables: ['BI', 'S'], emoji: '🚌', category: 'kendaraan', tier: 'paud', accentHex: '#D97706', tintHex: '#FFFBEB'},
  {id: 'w-taksi', word: 'TAKSI', syllables: ['TAK', 'SI'], emoji: '🚕', category: 'kendaraan', tier: 'paud', accentHex: '#CA8A04', tintHex: '#FEFCE8'},

  // FASE A (TK B & SD Kelas 1-2) — 2-3 syllables, digraphs, & KVK patterns
  {id: 'w-kucing', word: 'KUCING', syllables: ['KU', 'CING'], emoji: '🐱', category: 'hewan', tier: 'fase_a', accentHex: '#EA580C', tintHex: '#FFF7ED'},
  {id: 'w-gajah', word: 'GAJAH', syllables: ['GA', 'JAH'], emoji: '🐘', category: 'hewan', tier: 'fase_a', accentHex: '#475569', tintHex: '#F1F5F9'},
  {id: 'w-bebek', word: 'BEBEK', syllables: ['BE', 'BEK'], emoji: '🦆', category: 'hewan', tier: 'fase_a', accentHex: '#0F766E', tintHex: '#ECFAF8'},
  {id: 'w-singa', word: 'SINGA', syllables: ['SI', 'NGA'], emoji: '🦁', category: 'hewan', tier: 'fase_a', accentHex: '#D97706', tintHex: '#FFFBEB'},
  {id: 'w-lebah', word: 'LEBAH', syllables: ['LE', 'BAH'], emoji: '🐝', category: 'hewan', tier: 'fase_a', accentHex: '#CA8A04', tintHex: '#FEFCE8'},
  {id: 'w-katak', word: 'KATAK', syllables: ['KA', 'TAK'], emoji: '🐸', category: 'hewan', tier: 'fase_a', accentHex: '#16A34A', tintHex: '#F0FDF4'},
  {id: 'w-penyu', word: 'PENYU', syllables: ['PE', 'NYU'], emoji: '🐢', category: 'hewan', tier: 'fase_a', accentHex: '#0D9488', tintHex: '#F0FDFA'},
  {id: 'w-kelinci', word: 'KELINCI', syllables: ['KE', 'LIN', 'CI'], emoji: '🐰', category: 'hewan', tier: 'fase_a', accentHex: '#DB2777', tintHex: '#FDF2F8'},
  {id: 'w-jerapah', word: 'JERAPAH', syllables: ['JE', 'RA', 'PAH'], emoji: '🦒', category: 'hewan', tier: 'fase_a', accentHex: '#D97706', tintHex: '#FFFBEB'},
  {id: 'w-harimau', word: 'HARIMAU', syllables: ['HA', 'RI', 'MAU'], emoji: '🐯', category: 'hewan', tier: 'fase_a', accentHex: '#EA580C', tintHex: '#FFF7ED'},
  {id: 'w-jeruk', word: 'JERUK', syllables: ['JE', 'RUK'], emoji: '🍊', category: 'buah', tier: 'fase_a', accentHex: '#EA580C', tintHex: '#FFF7ED'},
  {id: 'w-pisang', word: 'PISANG', syllables: ['PI', 'SANG'], emoji: '🍌', category: 'buah', tier: 'fase_a', accentHex: '#CA8A04', tintHex: '#FEFCE8'},
  {id: 'w-nanas', word: 'NANAS', syllables: ['NA', 'NAS'], emoji: '🍍', category: 'buah', tier: 'fase_a', accentHex: '#D97706', tintHex: '#FFFBEB'},
  {id: 'w-anggur', word: 'ANGGUR', syllables: ['ANG', 'GUR'], emoji: '🍇', category: 'buah', tier: 'fase_a', accentHex: '#7C3AED', tintHex: '#F5F3FF'},
  {id: 'w-mangga', word: 'MANGGA', syllables: ['MANG', 'GA'], emoji: '🥭', category: 'buah', tier: 'fase_a', accentHex: '#EA580C', tintHex: '#FFF7ED'},
  {id: 'w-pepaya', word: 'PEPAYA', syllables: ['PE', 'PA', 'YA'], emoji: '🍈', category: 'buah', tier: 'fase_a', accentHex: '#16A34A', tintHex: '#F0FDF4'},
  {id: 'w-semangka', word: 'SEMANGKA', syllables: ['SE', 'MANG', 'KA'], emoji: '🍉', category: 'buah', tier: 'fase_a', accentHex: '#DC2626', tintHex: '#FEF2F2'},
  {id: 'w-mobil', word: 'MOBIL', syllables: ['MO', 'BIL'], emoji: '🚗', category: 'kendaraan', tier: 'fase_a', accentHex: '#DC2626', tintHex: '#FEF2F2'},
  {id: 'w-kapal', word: 'KAPAL', syllables: ['KA', 'PAL'], emoji: '⛵', category: 'kendaraan', tier: 'fase_a', accentHex: '#0284C7', tintHex: '#F0F9FF'},
  {id: 'w-kereta', word: 'KERETA', syllables: ['KE', 'RE', 'TA'], emoji: '🚂', category: 'kendaraan', tier: 'fase_a', accentHex: '#1D4ED8', tintHex: '#EEF3FF'},
  {id: 'w-sepeda', word: 'SEPEDA', syllables: ['SE', 'PE', 'DA'], emoji: '🚲', category: 'kendaraan', tier: 'fase_a', accentHex: '#0F766E', tintHex: '#ECFAF8'},
  {id: 'w-pesawat', word: 'PESAWAT', syllables: ['PE', 'SA', 'WAT'], emoji: '✈️', category: 'kendaraan', tier: 'fase_a', accentHex: '#2563EB', tintHex: '#EFF6FF'},
  {id: 'w-roket', word: 'ROKET', syllables: ['RO', 'KET'], emoji: '🚀', category: 'kendaraan', tier: 'fase_a', accentHex: '#7C3AED', tintHex: '#F5F3FF'},
  {id: 'w-pelangi', word: 'PELANGI', syllables: ['PE', 'LA', 'NGI'], emoji: '🌈', category: 'alam', tier: 'fase_a', accentHex: '#EC4899', tintHex: '#FDF2F8'},
  {id: 'w-bintang', word: 'BINTANG', syllables: ['BIN', 'TANG'], emoji: '⭐', category: 'alam', tier: 'fase_a', accentHex: '#D97706', tintHex: '#FFFBEB'},
  {id: 'w-gunung', word: 'GUNUNG', syllables: ['GU', 'NUNG'], emoji: '⛰️', category: 'alam', tier: 'fase_a', accentHex: '#0F766E', tintHex: '#ECFAF8'},
  {id: 'w-bunga', word: 'BUNGA', syllables: ['BU', 'NGA'], emoji: '🌸', category: 'alam', tier: 'fase_a', accentHex: '#DB2777', tintHex: '#FDF2F8'},
  {id: 'w-pohon', word: 'POHON', syllables: ['PO', 'HON'], emoji: '🌳', category: 'alam', tier: 'fase_a', accentHex: '#16A34A', tintHex: '#F0FDF4'},
  {id: 'w-hujan', word: 'HUJAN', syllables: ['HU', 'JAN'], emoji: '🌧️', category: 'alam', tier: 'fase_a', accentHex: '#0284C7', tintHex: '#F0F9FF'},
  {id: 'w-pensil', word: 'PENSIL', syllables: ['PEN', 'SIL'], emoji: '✏️', category: 'benda', tier: 'fase_a', accentHex: '#D97706', tintHex: '#FFFBEB'},
  {id: 'w-sepatu', word: 'SEPATU', syllables: ['SE', 'PA', 'TU'], emoji: '👟', category: 'benda', tier: 'fase_a', accentHex: '#2563EB', tintHex: '#EFF6FF'},
  {id: 'w-kamera', word: 'KAMERA', syllables: ['KA', 'ME', 'RA'], emoji: '📷', category: 'benda', tier: 'fase_a', accentHex: '#334155', tintHex: '#F8FAFC'},
  {id: 'w-nenek', word: 'NENEK', syllables: ['NE', 'NEK'], emoji: '👵', category: 'keluarga', tier: 'fase_a', accentHex: '#7C3AED', tintHex: '#F5F3FF'},
  {id: 'w-kakek', word: 'KAKEK', syllables: ['KA', 'KEK'], emoji: '👴', category: 'keluarga', tier: 'fase_a', accentHex: '#0F766E', tintHex: '#ECFAF8'},
] as const;

/**
 * Indonesian Phonetic Spelling Map so Web Speech TTS (`id-ID`) reads single
 * letters with authentic Indonesian school pronunciation instead of English.
 */
export const PHOENETIC_ID_MAP: Readonly<Record<string, string>> = {
  A: 'Aa',
  B: 'Be',
  C: 'Ce',
  D: 'De',
  E: 'Ee',
  F: 'Ef',
  G: 'Ge',
  H: 'Ha',
  I: 'Ii',
  J: 'Je',
  K: 'Ka',
  L: 'El',
  M: 'Em',
  N: 'En',
  O: 'Oo',
  P: 'Pe',
  Q: 'Ki',
  R: 'Er',
  S: 'Es',
  T: 'Te',
  U: 'Uu',
  V: 'Ve',
  W: 'We',
  X: 'Eks',
  Y: 'Ye',
  Z: 'Zet',
};

export const INDONESIAN_NUMBER_WORDS: readonly string[] = [
  'Nol',
  'Satu',
  'Dua',
  'Tiga',
  'Empat',
  'Lima',
  'Enam',
  'Tujuh',
  'Delapan',
  'Sembilan',
  'Sepuluh',
  'Sebelas',
  'Dua belas',
  'Tiga belas',
  'Empat belas',
  'Lima belas',
  'Enam belas',
  'Tujuh belas',
  'Delapan belas',
  'Sembilan belas',
  'Dua puluh',
];

export function numberToIndonesianWord(n: number): string {
  const safe = Math.round(n);
  if (safe >= 0 && safe < INDONESIAN_NUMBER_WORDS.length) {
    return INDONESIAN_NUMBER_WORDS[safe];
  }
  return String(safe);
}

/**
 * Converts single isolated letters (e.g. "B", "c") or digit strings into
 * natural Indonesian TTS-safe speech without English accent drift.
 */
export function toIndonesianPhoneticText(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';

  // Single letter A-Z / a-z
  if (/^[A-Za-z]$/.test(trimmed)) {
    return PHOENETIC_ID_MAP[trimmed.toUpperCase()] ?? trimmed;
  }

  // Pure integer 0..20
  if (/^\d{1,2}$/.test(trimmed)) {
    const val = Number.parseInt(trimmed, 10);
    if (val >= 0 && val <= 20) {
      return numberToIndonesianWord(val);
    }
  }

  return trimmed;
}

/**
 * Sanitizes mixed strings for Indonesian Web Speech TTS (strips emojis & stray punctuation,
 * replaces isolated single letters like "Huruf B" -> "Huruf Be").
 */
export function sanitizeForIndonesianTts(raw: string): string {
  const withoutEmoji = raw
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, ' ')
    .replace(/[_*`~^]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!withoutEmoji) return '';

  // If the entire string is 1 letter, use direct phonetic map
  if (/^[A-Za-z]$/.test(withoutEmoji)) {
    return PHOENETIC_ID_MAP[withoutEmoji.toUpperCase()] ?? withoutEmoji;
  }

  // Replace standalone single-letter tokens (e.g., "Huruf B untuk Baju")
  return withoutEmoji.replace(/(^|\s)([A-Za-z])(?=\s|[.,!?]|$)/g, (full, pre: string, ch: string) => {
    const upper = ch.toUpperCase();
    // Keep common Indonesian single-letter words only if lowercase 'd'/'k'? No, Indonesian has 'di'/'ke', not single letters!
    return `${pre}${PHOENETIC_ID_MAP[upper] ?? ch}`;
  });
}

export interface CalistungSticker {
  id: string;
  name: string;
  emoji: string;
  bgHex: string;
  borderHex: string;
  cheerText: string;
}

export const CALISTUNG_STICKERS: readonly CalistungSticker[] = [
  {id: 'st-singa', name: 'Singa Pemberani', emoji: '🦁', bgHex: '#FEF3C7', borderHex: '#F59E0B', cheerText: 'Hebat! Singa Pemberani bergabung bersamamu!'},
  {id: 'st-roket', name: 'Roket Angkasa', emoji: '🚀', bgHex: '#EEF2FF', borderHex: '#4F46E5', cheerText: 'Wuuush! Roket Angkasa siap meluncur tinggi!'},
  {id: 'st-kupu', name: 'Kupu-Kupu Pelangi', emoji: '🦋', bgHex: '#FDF2F8', borderHex: '#EC4899', cheerText: 'Indah sekali! Kupu-Kupu Pelangi hinggap di bukumu!'},
  {id: 'st-dino', name: 'Dino Pintar', emoji: '🦕', bgHex: '#ECFDF5', borderHex: '#10B981', cheerText: 'Keren! Dino Pintar memberi tos semangat!'},
  {id: 'st-pelangi', name: 'Pelangi Ceria', emoji: '🌈', bgHex: '#F0F9FF', borderHex: '#0284C7', cheerText: 'Cerah! Pelangi Ceria menyinari taman bermainmu!'},
  {id: 'st-lebah', name: 'Lebah Juara', emoji: '🐝', bgHex: '#FEFCE8', borderHex: '#EAB308', cheerText: 'Bzzz! Lebah Juara bangga dengan ketekunanmu!'},
  {id: 'st-paus', name: 'Paus Biru', emoji: '🐳', bgHex: '#EFF6FF', borderHex: '#2563EB', cheerText: 'Splash! Paus Biru ikut bertepuk tangan!'},
  {id: 'st-bintang', name: 'Bintang Emas', emoji: '🌟', bgHex: '#FFF7ED', borderHex: '#EA580C', cheerText: 'Berkilau! Bintang Emas untuk anak hebat!'},
] as const;

export interface CountingItemVisual {
  id: string;
  singular: string;
  emoji: string;
  fillHex: string;
  highlightHex: string;
  leafHex: string;
}

export const COUNTING_ITEMS: readonly CountingItemVisual[] = [
  {id: 'apel', singular: 'Apel', emoji: '🍎', fillHex: '#EF4444', highlightHex: '#FCA5A5', leafHex: '#22C55E'},
  {id: 'jeruk', singular: 'Jeruk', emoji: '🍊', fillHex: '#F97316', highlightHex: '#FDBA74', leafHex: '#16A34A'},
  {id: 'pisang', singular: 'Pisang', emoji: '🍌', fillHex: '#FACC15', highlightHex: '#FEF08A', leafHex: '#854D0E'},
  {id: 'stroberi', singular: 'Stroberi', emoji: '🍓', fillHex: '#E11D48', highlightHex: '#FDA4AF', leafHex: '#15803D'},
  {id: 'anggur', singular: 'Anggur', emoji: '🍇', fillHex: '#8B5CF6', highlightHex: '#C4B5FD', leafHex: '#22C55E'},
  {id: 'bintang', singular: 'Bintang', emoji: '⭐', fillHex: '#F59E0B', highlightHex: '#FDE68A', leafHex: '#B45309'},
] as const;
