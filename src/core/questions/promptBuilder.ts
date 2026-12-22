import {
  PHASE_LABELS,
  QUESTION_TYPES,
  QUESTION_TYPE_LABELS,
  type EducationLevel,
  type EducationPhase,
  type QuestionType,
} from '../storage/schema';
import {defaultKelasForPhase, inferLevelFromPhase} from './universalSchema';

/**
 * ============================================================================
 * KONTRAK SOAL RESMI SAPADIDIK PLAY — VERSI KONTRAK & ATURAN PEMELIHARAAN
 * ============================================================================
 * ATURAN WAJIB PEMELIHARAAN:
 * Setiap kali skema soal (`src/core/questions/universalSchema.ts`) atau
 * Auto-Sanitizer (`src/core/questions/autoSanitizer.ts`) berubah di masa depan,
 * template Blok B (`DEFAULT_BLOCK_B_RULES_TEMPLATE`) WAJIB ikut diperbarui dan
 * `PROMPT_CONTRACT_VERSION` WAJIB dinaikkan (`v1.0` -> `v1.1` -> `v2.0`).
 */
export const PROMPT_CONTRACT_VERSION = 'v1.2';

export const PROMPT_CONTRACT_MAINTENANCE_NOTE =
  'Aturan Pemeliharaan: Setiap kali skema atau validator soal berubah di masa depan, template Blok B wajib diperbarui dan versinya wajib dinaikkan (v1.0 → v1.1 → v1.2 → v2.0).';

export const CUSTOM_OPTION_VALUE = '__custom__' as const;
export const PG_KOMPLEKS_PRESET_VALUE = 'pilihan_ganda_kompleks' as const;
export const PG_KOMPLEKS_PRESET_LABEL = 'PG Kompleks (Multi-Centang TKA)';
export const MAX_REFERENCE_CHARS = 10_000;

export type CognitiveLevel = 'C1' | 'C2' | 'C3' | 'C4' | 'C5' | 'C6';

export const COGNITIVE_LEVEL_LABELS: Record<CognitiveLevel, string> = {
  C1: 'C1 — Mengingat (Fakta & Istilah)',
  C2: 'C2 — Memahami (Konsep Dasar)',
  C3: 'C3 — Menerapkan (Latihan & Hitungan)',
  C4: 'C4 — Menganalisis (Hubungan & Pola)',
  C5: 'C5 — Mengevaluasi (Menilai & Membandingkan)',
  C6: 'C6 — Mencipta (Sintesis & Pemecahan Masalah)',
};

export interface JenjangFasePreset {
  id: string;
  label: string;
  jenjang: EducationLevel;
  fase: EducationPhase;
  kelas: string;
}

export const JENJANG_FASE_PRESETS: readonly JenjangFasePreset[] = [
  {
    id: 'sd_a',
    label: 'SD · Fase A (Kelas 1–2)',
    jenjang: 'SD',
    fase: 'A',
    kelas: '1-2',
  },
  {
    id: 'sd_b',
    label: 'SD · Fase B (Kelas 3–4)',
    jenjang: 'SD',
    fase: 'B',
    kelas: '3-4',
  },
  {
    id: 'sd_c',
    label: 'SD · Fase C (Kelas 5–6)',
    jenjang: 'SD',
    fase: 'C',
    kelas: '5-6',
  },
  {
    id: 'smp_d',
    label: 'SMP · Fase D (Kelas 7–9)',
    jenjang: 'SMP',
    fase: 'D',
    kelas: '7-9',
  },
  {
    id: 'sma_e',
    label: 'SMA · Fase E (Kelas 10)',
    jenjang: 'SMA',
    fase: 'E',
    kelas: '10',
  },
  {
    id: 'sma_f',
    label: 'SMA · Fase F (Kelas 11–12)',
    jenjang: 'SMA',
    fase: 'F',
    kelas: '11-12',
  },
] as const;

export const MAPEL_PRESETS: readonly string[] = [
  'Matematika',
  'IPAS / IPA',
  'IPS',
  'Bahasa Indonesia',
  'Bahasa Inggris',
  'PAI & Budi Pekerti',
  'Bahasa Arab',
  'PPKn / Pendidikan Pancasila',
  'Seni & PJOK',
  'Muatan Lokal / Daerah',
] as const;

export const TOPIK_PRESETS: readonly string[] = [
  'Penjumlahan dan Pengurangan Bilangan 1–20 dengan konteks benda sekitar',
  'Pecahan Senilai, Perbandingan, dan Operasi Pecahan',
  'Ekosistem, Rantai Makanan, dan Siklus Air',
  'Tata Surya, Energi, dan Perubahan Wujud Benda',
  'Membaca Pemahaman, Ide Pokok, dan Kosakata Baku',
  'Keragaman Budaya, Sejarah, dan Kenampakan Alam Indonesia',
  'Hukum Bacaan Tajwid, Surah Pendek, dan Akhlak Terpuji',
  'Vocabulary Dasar, Grammar, dan Reading Comprehension',
] as const;

export interface JumlahSoalPreset {
  id: string;
  label: string;
  count: number;
  unitLabel: string;
  recommendedFor?: string;
}

export const JUMLAH_SOAL_PRESETS: readonly JumlahSoalPreset[] = [
  {id: '5', label: '5 butir soal', count: 5, unitLabel: '5 butir'},
  {id: '8', label: '8 butir soal', count: 8, unitLabel: '8 butir'},
  {id: '10', label: '10 butir soal', count: 10, unitLabel: '10 butir'},
  {
    id: '12',
    label: '12 butir soal (Disarankan untuk Puncak Juara Ilmu)',
    count: 12,
    unitLabel: '12 butir (siap 10 pos + cadangan Puncak Juara Ilmu)',
    recommendedFor: 'millionaire_quiz',
  },
  {id: '15', label: '15 butir soal', count: 15, unitLabel: '15 butir'},
  {id: '20', label: '20 butir soal', count: 20, unitLabel: '20 butir'},
  {
    id: '8_pasang',
    label: '8 pasang kartu (Disarankan untuk Match & Connect)',
    count: 8,
    unitLabel: '8 pasang kartu pada tipe pair (cocok untuk Match & Connect)',
    recommendedFor: 'match_and_connect',
  },
  {
    id: '10_pasang',
    label: '10 pasang kartu (Match & Connect)',
    count: 10,
    unitLabel: '10 pasang kartu pada tipe pair (cocok untuk Match & Connect)',
    recommendedFor: 'match_and_connect',
  },
  {
    id: '12_pasang',
    label: '12 pasang kartu (Match & Connect)',
    count: 12,
    unitLabel: '12 pasang kartu pada tipe pair (cocok untuk Match & Connect)',
    recommendedFor: 'match_and_connect',
  },
] as const;

export interface KesulitanPreset {
  id: 'mudah' | 'sedang' | 'bertahap' | 'hots';
  label: string;
  cognitiveFallback: CognitiveLevel;
  promptInstruction: string;
}

export const KESULITAN_PRESETS: readonly KesulitanPreset[] = [
  {
    id: 'mudah',
    label: 'Mudah / C1–C2 (Mengingat & Memahami)',
    cognitiveFallback: 'C2',
    promptInstruction:
      'Mudah / C1–C2 (fokus mengingat fakta dasar dan memahami konsep inti; isi metadata opsional "difficulty": "easy").',
  },
  {
    id: 'sedang',
    label: 'Sedang / C2–C3 (Memahami & Menerapkan)',
    cognitiveFallback: 'C3',
    promptInstruction:
      'Sedang / C2–C3 (fokus pemahaman konsep dan penerapan dalam soal cerita/latihan kontekstual; isi metadata opsional "difficulty": "medium").',
  },
  {
    id: 'bertahap',
    label: 'Bertahap Mudah → Sedang → HOTS (Cocok Puncak Juara Ilmu)',
    cognitiveFallback: 'C3',
    promptInstruction:
      'Bertahap dari Mudah (easy) -> Sedang (medium) -> HOTS/Sulit (hard) secara proporsional. Wajib sertakan field opsional "difficulty" ("easy" / "medium" / "hard") dan "hint" (petunjuk singkat tanpa membocorkan kunci) pada setiap butir soal.',
  },
  {
    id: 'hots',
    label: 'HOTS / C4–C6 (Menganalisis, Mengevaluasi, Mencipta)',
    cognitiveFallback: 'C5',
    promptInstruction:
      'HOTS / C4–C6 (stimulus kontekstual, penalaran kritis, analisis hubungan/pola, dan pemecahan masalah; isi metadata opsional "difficulty": "hard").',
  },
] as const;

export interface RujukanPreset {
  id:
    | 'kurmer_umum'
    | 'regulasi_cp_spesifik'
    | 'buku_teks_modul'
    | 'tanpa_rujukan';
  label: string;
  promptSummary: string;
}

export const RUJUKAN_PRESETS: readonly RujukanPreset[] = [
  {
    id: 'kurmer_umum',
    label:
      'Kurikulum Merdeka — Umum (CP & panduan resmi Kemendikdasmen/Kemendikbudristek terbaru)',
    promptSummary:
      'Kurikulum Merdeka Indonesia — Umum, selaras dengan Capaian Pembelajaran (CP) dan panduan resmi Kemendikdasmen / Kemendikbudristek terbaru.',
  },
  {
    id: 'regulasi_cp_spesifik',
    label:
      'Regulasi & CP Spesifik (Permendikbudristek 12/2024, Permendikdasmen 13/2025, 1/2026, Kepka BSKAP 046/2025, BKPDM 020/2026)',
    promptSummary:
      'Regulasi & Capaian Pembelajaran Spesifik (contoh rujukan: Permendikbudristek No. 12 Tahun 2024, Permendikdasmen No. 13 Tahun 2025, Permendikdasmen No. 1 Tahun 2026 tentang Standar Proses, Kepka BSKAP No. 046/H/KR/2025, dan Kepka BKPDM No. 020 Tahun 2026 — sesuaikan dengan catatan guru di bawah bila ada).',
  },
  {
    id: 'buku_teks_modul',
    label: 'Buku Teks / Modul Ajar Sendiri',
    promptSummary:
      'Buku teks pelajaran resmi sekolah atau Modul Ajar yang digunakan guru di kelas.',
  },
  {
    id: 'tanpa_rujukan',
    label: 'Tanpa Rujukan Khusus',
    promptSummary: '',
  },
] as const;

export const LOCAL_SVG_ASSET_IDS_SUMMARY =
  'Geometri: "circle", "square", "triangle", "star", "hexagon", "trapezoid" | Pecahan: "fraction-half", "fraction-third", "fraction-quarter", "fraction-three-quarters" | Waktu & Sains: "clock-3", "clock-9-30", "balance-scale", "compass-rose"';

export interface PromptBuilderConfig {
  // Core canonical fields (backward-compatible with existing code & tests)
  jenjang: EducationLevel;
  fase: EducationPhase;
  kelas: string;
  mapel: string;
  topik: string;
  tipeSoal: QuestionType;
  jumlahSoal: number;
  levelKognitif: CognitiveLevel;
  bahasa: string;
  aturanDistraktor: string;

  // Upgraded 7-dropdown + custom fields (all optional in type for legacy compat, always populated via normalizePromptBuilderConfig)
  jenjangFasePreset?: string;
  customJenjangFase?: string;

  mapelPreset?: string;
  customMapel?: string;

  topikPreset?: string;
  customTopik?: string;

  tipeSoalPreset?:
    | QuestionType
    | typeof PG_KOMPLEKS_PRESET_VALUE
    | typeof CUSTOM_OPTION_VALUE;
  /** Guardrail: strictly whitelisted subset of the 6 official QUESTION_TYPES */
  customSelectedTypes?: QuestionType[];
  customTypeInstruction?: string;

  jumlahSoalPreset?: string;
  customJumlahSoal?: string;

  kesulitanPreset?: string;
  customKesulitan?: string;

  rujukanPreset?: string;
  customRujukanLabel?: string;
  referenceNotes?: string;
  attachExternalMaterialFile?: boolean;
}

export const DEFAULT_PROMPT_CONFIG: PromptBuilderConfig = {
  jenjang: 'SD',
  fase: 'A',
  kelas: '1-2',
  mapel: 'Matematika',
  topik:
    'Penjumlahan dan Pengurangan Bilangan 1–20 dengan konteks benda sekitar',
  tipeSoal: 'pilihan_ganda',
  jumlahSoal: 5,
  levelKognitif: 'C2',
  bahasa: 'id-ID',
  aturanDistraktor:
    'Buat pengecoh jawaban yang masuk akal, setara panjang teksnya, tidak menjebak secara bahasa, dan bebas dari opsi "Semua benar/salah".',

  jenjangFasePreset: 'sd_a',
  customJenjangFase: '',
  mapelPreset: 'Matematika',
  customMapel: '',
  topikPreset:
    'Penjumlahan dan Pengurangan Bilangan 1–20 dengan konteks benda sekitar',
  customTopik: '',
  tipeSoalPreset: 'pilihan_ganda',
  customSelectedTypes: ['pilihan_ganda', 'boolean'],
  customTypeInstruction: '',
  jumlahSoalPreset: '5',
  customJumlahSoal: '',
  kesulitanPreset: 'mudah',
  customKesulitan: '',
  rujukanPreset: 'kurmer_umum',
  customRujukanLabel: '',
  referenceNotes: '',
  attachExternalMaterialFile: false,
};

export function clampReferenceNotes(text: string): string {
  if (!text) return '';
  return text.length > MAX_REFERENCE_CHARS
    ? text.slice(0, MAX_REFERENCE_CHARS)
    : text;
}

/**
 * Sanitizes custom multi-type selection so AI NEVER receives invented/invalid `tipe` names.
 */
export function sanitizeOfficialQuestionTypes(
  types: readonly unknown[] | undefined,
  fallback: QuestionType = 'pilihan_ganda',
): QuestionType[] {
  if (!Array.isArray(types)) return [fallback];
  const validSet = new Set<QuestionType>();
  for (const raw of types) {
    if (
      typeof raw === 'string' &&
      (QUESTION_TYPES as readonly string[]).includes(raw)
    ) {
      validSet.add(raw as QuestionType);
    }
  }
  return validSet.size > 0 ? Array.from(validSet) : [fallback];
}

export function getActiveQuestionTypes(
  config: PromptBuilderConfig,
): QuestionType[] {
  if (config.tipeSoalPreset === CUSTOM_OPTION_VALUE) {
    return sanitizeOfficialQuestionTypes(
      config.customSelectedTypes,
      config.tipeSoal || 'pilihan_ganda',
    );
  }
  if (config.tipeSoalPreset === PG_KOMPLEKS_PRESET_VALUE) {
    return ['pilihan_ganda'];
  }
  const single =
    config.tipeSoalPreset &&
    (QUESTION_TYPES as readonly string[]).includes(config.tipeSoalPreset)
      ? (config.tipeSoalPreset as QuestionType)
      : config.tipeSoal;
  return [single || 'pilihan_ganda'];
}

export function findJenjangPresetForPhase(
  phase: EducationPhase,
): JenjangFasePreset {
  return (
    JENJANG_FASE_PRESETS.find((preset) => preset.fase === phase) ??
    JENJANG_FASE_PRESETS[0]
  );
}

/**
 * Infers safe JSON metadata values (jenjang, fase, kelas) even when teacher writes a custom Jenjang/Fase label.
 */
export function inferMetadataFromCustomJenjang(
  customText: string,
  fallback: {jenjang: EducationLevel; fase: EducationPhase; kelas: string},
): {jenjang: EducationLevel; fase: EducationPhase; kelas: string} {
  const text = customText.trim();
  if (!text) return fallback;
  const upper = text.toUpperCase();

  let fase: EducationPhase = fallback.fase;
  const faseMatch = upper.match(/FASE\s*([A-F])\b/);
  if (faseMatch) {
    fase = faseMatch[1] as EducationPhase;
  } else if (/\b(SMA|MA|SMK)\b/.test(upper)) {
    fase = /\b(11|12|XI|XII)\b/.test(upper) ? 'F' : 'E';
  } else if (/\b(SMP|MTS)\b/.test(upper)) {
    fase = 'D';
  } else if (/\b(SD|MI|PAUD|TK)\b/.test(upper)) {
    if (/\b(5|6)\b/.test(upper)) fase = 'C';
    else if (/\b(3|4)\b/.test(upper)) fase = 'B';
    else fase = 'A';
  }

  const jenjang = inferLevelFromPhase(fase);
  const kelasMatch = text.match(/kelas\s*([0-9]+(?:\s*[-–]\s*[0-9]+)?)/i);
  const kelas = kelasMatch
    ? kelasMatch[1].replace(/\s+/g, '')
    : defaultKelasForPhase(fase);

  return {jenjang, fase, kelas};
}

/**
 * Normalizes any partial or legacy PromptBuilderConfig into a complete, safe state.
 */
export function normalizePromptBuilderConfig(
  raw?: Partial<PromptBuilderConfig> | null,
): PromptBuilderConfig {
  const merged = {...DEFAULT_PROMPT_CONFIG, ...(raw ?? {})};

  const fase = (['A', 'B', 'C', 'D', 'E', 'F'] as EducationPhase[]).includes(
    merged.fase,
  )
    ? merged.fase
    : 'A';
  const jenjang = (['SD', 'SMP', 'SMA'] as EducationLevel[]).includes(
    merged.jenjang,
  )
    ? merged.jenjang
    : inferLevelFromPhase(fase);
  const kelas = String(merged.kelas || defaultKelasForPhase(fase)).trim();

  const jenjangPresetFromPhase = findJenjangPresetForPhase(fase).id;
  const jenjangFasePreset =
    merged.jenjangFasePreset === CUSTOM_OPTION_VALUE
      ? CUSTOM_OPTION_VALUE
      : JENJANG_FASE_PRESETS.some((p) => p.id === merged.jenjangFasePreset)
        ? merged.jenjangFasePreset!
        : jenjangPresetFromPhase;

  const mapel = String(merged.mapel ?? '').trim() || DEFAULT_PROMPT_CONFIG.mapel;
  const mapelPreset =
    merged.mapelPreset === CUSTOM_OPTION_VALUE
      ? CUSTOM_OPTION_VALUE
      : MAPEL_PRESETS.includes(merged.mapelPreset ?? '')
        ? merged.mapelPreset!
        : MAPEL_PRESETS.includes(mapel)
          ? mapel
          : CUSTOM_OPTION_VALUE;
  const customMapel =
    mapelPreset === CUSTOM_OPTION_VALUE
      ? String(merged.customMapel ?? mapel)
      : String(merged.customMapel ?? '');

  const topik = String(merged.topik ?? '').trim();
  const topikPreset =
    merged.topikPreset === CUSTOM_OPTION_VALUE
      ? CUSTOM_OPTION_VALUE
      : TOPIK_PRESETS.includes(merged.topikPreset ?? '')
        ? merged.topikPreset!
        : TOPIK_PRESETS.includes(topik)
          ? topik
          : CUSTOM_OPTION_VALUE;
  const customTopik =
    topikPreset === CUSTOM_OPTION_VALUE
      ? String(merged.customTopik ?? topik)
      : String(merged.customTopik ?? '');

  const validTipe: QuestionType = (
    QUESTION_TYPES as readonly string[]
  ).includes(merged.tipeSoal)
    ? merged.tipeSoal
    : 'pilihan_ganda';
  const tipeSoalPreset =
    merged.tipeSoalPreset === CUSTOM_OPTION_VALUE
      ? CUSTOM_OPTION_VALUE
      : merged.tipeSoalPreset === PG_KOMPLEKS_PRESET_VALUE
        ? PG_KOMPLEKS_PRESET_VALUE
        : (QUESTION_TYPES as readonly string[]).includes(
              merged.tipeSoalPreset ?? '',
            )
          ? (merged.tipeSoalPreset as QuestionType)
          : validTipe;
  const customSelectedTypes = sanitizeOfficialQuestionTypes(
    merged.customSelectedTypes,
    validTipe,
  );

  const jumlahSoal = Math.max(
    1,
    Math.min(50, Math.round(Number(merged.jumlahSoal) || 5)),
  );
  const jumlahSoalPreset =
    merged.jumlahSoalPreset === CUSTOM_OPTION_VALUE
      ? CUSTOM_OPTION_VALUE
      : JUMLAH_SOAL_PRESETS.some((p) => p.id === merged.jumlahSoalPreset)
        ? merged.jumlahSoalPreset!
        : JUMLAH_SOAL_PRESETS.find((p) => p.id === String(jumlahSoal))?.id ??
          CUSTOM_OPTION_VALUE;
  const customJumlahSoal =
    jumlahSoalPreset === CUSTOM_OPTION_VALUE
      ? String(merged.customJumlahSoal ?? `${jumlahSoal} butir`)
      : String(merged.customJumlahSoal ?? '');

  const kesulitanPreset =
    merged.kesulitanPreset === CUSTOM_OPTION_VALUE
      ? CUSTOM_OPTION_VALUE
      : KESULITAN_PRESETS.some((p) => p.id === merged.kesulitanPreset)
        ? merged.kesulitanPreset!
        : 'mudah';

  const rujukanPreset =
    merged.rujukanPreset === CUSTOM_OPTION_VALUE
      ? CUSTOM_OPTION_VALUE
      : RUJUKAN_PRESETS.some((p) => p.id === merged.rujukanPreset)
        ? merged.rujukanPreset!
        : 'kurmer_umum';

  return {
    ...merged,
    jenjang,
    fase,
    kelas,
    mapel,
    topik: topik || DEFAULT_PROMPT_CONFIG.topik,
    tipeSoal:
      tipeSoalPreset === CUSTOM_OPTION_VALUE
        ? customSelectedTypes[0]
        : tipeSoalPreset === PG_KOMPLEKS_PRESET_VALUE
          ? 'pilihan_ganda'
          : tipeSoalPreset,
    jumlahSoal,
    levelKognitif: merged.levelKognitif || 'C2',
    bahasa: String(merged.bahasa || 'id-ID').trim() || 'id-ID',
    aturanDistraktor: String(merged.aturanDistraktor ?? ''),

    jenjangFasePreset,
    customJenjangFase: String(merged.customJenjangFase ?? ''),
    mapelPreset,
    customMapel,
    topikPreset,
    customTopik,
    tipeSoalPreset,
    customSelectedTypes,
    customTypeInstruction: String(merged.customTypeInstruction ?? ''),
    jumlahSoalPreset,
    customJumlahSoal,
    kesulitanPreset,
    customKesulitan: String(merged.customKesulitan ?? ''),
    rujukanPreset,
    customRujukanLabel: String(merged.customRujukanLabel ?? ''),
    referenceNotes: clampReferenceNotes(String(merged.referenceNotes ?? '')),
    attachExternalMaterialFile: Boolean(merged.attachExternalMaterialFile),
  };
}

export function createConfigForPhase(
  current: PromptBuilderConfig,
  nextPhase: EducationPhase,
): PromptBuilderConfig {
  const preset = findJenjangPresetForPhase(nextPhase);
  return {
    ...current,
    fase: nextPhase,
    jenjang: inferLevelFromPhase(nextPhase),
    kelas: defaultKelasForPhase(nextPhase),
    jenjangFasePreset: preset.id,
  };
}

/**
 * Returns non-blocking friendly warnings when teacher selects `Kustom (Isi Mandiri)...`
 * but has not filled the custom text field yet, or when reference text approaches limit.
 */
export function getPromptConfigWarnings(
  config: PromptBuilderConfig,
): string[] {
  const warnings: string[] = [];
  if (
    config.jenjangFasePreset === CUSTOM_OPTION_VALUE &&
    !(config.customJenjangFase ?? '').trim()
  ) {
    warnings.push(
      'Jenjang/Fase kustom masih kosong — prompt sementara memakai nilai bawaan agar tetap valid.',
    );
  }
  if (
    config.mapelPreset === CUSTOM_OPTION_VALUE &&
    !(config.customMapel ?? '').trim()
  ) {
    warnings.push(
      'Mata Pelajaran kustom masih kosong — isi nama mapel agar soal lebih tepat sasaran.',
    );
  }
  if (
    config.topikPreset === CUSTOM_OPTION_VALUE &&
    !(config.customTopik ?? '').trim()
  ) {
    warnings.push(
      'Topik / Materi kustom masih kosong — tuliskan topik inti kelas Anda.',
    );
  }
  if (
    config.tipeSoalPreset === CUSTOM_OPTION_VALUE &&
    (!config.customSelectedTypes || config.customSelectedTypes.length === 0)
  ) {
    warnings.push(
      'Pilih minimal 1 dari 6 tipe soal resmi pada mode Campuran / Kustom.',
    );
  }
  if (
    config.jumlahSoalPreset === CUSTOM_OPTION_VALUE &&
    !(config.customJumlahSoal ?? '').trim()
  ) {
    warnings.push(
      'Jumlah item soal kustom masih kosong — prompt sementara memakai angka bawaan.',
    );
  }
  if (
    config.kesulitanPreset === CUSTOM_OPTION_VALUE &&
    !(config.customKesulitan ?? '').trim()
  ) {
    warnings.push(
      'Tingkat kesulitan kustom masih kosong — prompt sementara memakai level kognitif bawaan.',
    );
  }
  if (
    config.rujukanPreset === CUSTOM_OPTION_VALUE &&
    !(config.customRujukanLabel ?? '').trim() &&
    !(config.referenceNotes ?? '').trim()
  ) {
    warnings.push(
      'Rujukan materi kustom masih kosong — tulis sumber CP/regulasi atau pilih preset yang tersedia.',
    );
  }
  if ((config.referenceNotes ?? '').length >= MAX_REFERENCE_CHARS) {
    warnings.push(
      `Teks rujukan mencapai batas aman maksimum ${MAX_REFERENCE_CHARS.toLocaleString('id-ID')} karakter.`,
    );
  }
  return warnings;
}

function getSchemaExampleForType(
  tipeSoal: QuestionType,
  isFaseA: boolean,
  includeDifficultyHint: boolean,
  isPgKompleks = false,
): string {
  const commonVisual = isFaseA
    ? `"visual_type": "emoji",\n      "visual_content": "🍎",\n      "audio_type": "tts",\n      "audio_content": "",\n      "enable_tts": true,`
    : `"visual_type": "none",\n      "visual_content": "",\n      "audio_type": "tts",\n      "audio_content": "",\n      "enable_tts": false,`;

  const optionalMeta = includeDifficultyHint
    ? `\n      "difficulty": "easy",\n      "hint": "Petunjuk singkat tanpa membocorkan kunci jawaban.",`
    : `\n      "difficulty": "medium",\n      "hint": "Petunjuk singkat opsional tanpa membocorkan kunci.",`;

  switch (tipeSoal) {
    case 'pilihan_ganda':
      if (isPgKompleks) {
        return `{
      "id": "pgk-1",
      "tipe": "pilihan_ganda",
      "pertanyaan": "Pilih SEMUA bilangan prima dari daftar berikut.",
      ${commonVisual}
      "opsi": ["2", "4", "5", "9"],
      "kunci": "2",
      "kunci_ganda": ["2", "5"],${optionalMeta}
      "pembahasan": "Bilangan prima hanya habis dibagi 1 dan dirinya sendiri, yaitu 2 dan 5."
    }`;
      }
      return `{
      "id": "pg-1",
      "tipe": "pilihan_ganda",
      "pertanyaan": "Berapakah hasil dari $3 \\\\times 4$?",
      ${commonVisual}
      "opsi": ["10", "12", "14", "16"],
      "kunci": "12",${optionalMeta}
      "pembahasan": "Perkalian $3 \\\\times 4 = 4 + 4 + 4 = 12$."
    }`;

    case 'pair':
      return `{
      "id": "pair-1",
      "tipe": "pair",
      "pertanyaan": "Pasangkan setiap bentuk dengan ciri yang tepat.",
      ${commonVisual}
      "pasangan": [
        { "kiri": "Segitiga", "kanan": "3 sisi" },
        { "kiri": "Persegi", "kanan": "4 sisi sama panjang" },
        { "kiri": "Lingkaran", "kanan": "1 sisi lengkung" }
      ],${optionalMeta}
      "pembahasan": "Setiap bangun datar dikenali dari jumlah dan bentuk sisinya."
    }`;

    case 'sequence':
      return `{
      "id": "seq-1",
      "tipe": "sequence",
      "pertanyaan": "Urutkan tahapan berikut dari awal hingga akhir dengan benar.",
      ${commonVisual}
      "urutan": ["Langkah 1", "Langkah 2", "Langkah 3", "Langkah 4"],${optionalMeta}
      "pembahasan": "Urutan proses berjalan bertahap dari langkah pertama sampai akhir."
    }`;

    case 'boolean':
      return `{
      "id": "bool-1",
      "tipe": "boolean",
      "pertanyaan": "Nilai pecahan $\\\\frac{1}{2}$ sama besar dengan $\\\\frac{2}{4}$.",
      ${commonVisual}
      "label_benar": "Benar",
      "label_salah": "Salah",
      "kunci": "Benar",${optionalMeta}
      "pembahasan": "Pembilang dan penyebut dikali 2 menghasilkan pecahan senilai."
    }`;

    case 'group':
      return `{
      "id": "grp-1",
      "tipe": "group",
      "pertanyaan": "Kelompokkan benda berikut ke dalam kategori yang sesuai.",
      ${commonVisual}
      "kategori": ["Kategori A", "Kategori B"],
      "item_kategori": [
        { "teks": "Contoh 1", "kategori": "Kategori A" },
        { "teks": "Contoh 2", "kategori": "Kategori B" },
        { "teks": "Contoh 3", "kategori": "Kategori A" }
      ],${optionalMeta}
      "pembahasan": "Perhatikan ciri utama tiap benda untuk menentukan kelompoknya."
    }`;

    case 'media_clue':
      return `{
      "id": "clue-1",
      "tipe": "media_clue",
      "pertanyaan": "Tebak konsep atau benda berdasarkan petunjuk bertahap berikut.",
      "visual_type": "emoji",
      "visual_content": "🌞",
      "audio_type": "tts",
      "audio_content": "",
      "enable_tts": ${isFaseA ? 'true' : 'false'},
      "jawaban": "Matahari",
      "petunjuk": [
        "Terbit di sebelah timur setiap pagi.",
        "Menjadi sumber cahaya dan panas utama bagi Bumi."
      ],${optionalMeta}
      "pembahasan": "Matahari adalah bintang pusat tata surya yang menerangi Bumi."
    }`;
  }
}

function getTypeValidationRule(
  tipeSoal: QuestionType,
  isPgKompleks = false,
): string {
  switch (tipeSoal) {
    case 'pilihan_ganda':
      if (isPgKompleks) {
        return 'KHUSUS PG Kompleks (tipe tetap "pilihan_ganda"): array "opsi" minimal 4 pilihan, WAJIB sertakan array "kunci_ganda" berisi >= 2 string unik yang SELURUHNYA cocok persis karakter-per-karakter dengan elemen di "opsi" dan jumlahnya lebih sedikit dari total "opsi" (wajib ada minimal 1 pengecoh), serta isi "kunci" dengan elemen pertama "kunci_ganda".';
      }
      return 'KHUSUS pilihan_ganda: array "opsi" minimal 2 pilihan (disarankan 4 opsi) dan nilai "kunci" WAJIB sama persis karakter-per-karakter dengan salah satu elemen di dalam "opsi". Hanya gunakan "kunci_ganda" (array >= 2 string cocok persis dengan "opsi" dan < total "opsi") jika diminta PG Kompleks multi-centang; untuk PG biasa tetap gunakan "kunci" tunggal.';
    case 'pair':
      return 'KHUSUS pair: array "pasangan" minimal 2 pasang unik (sisi "kiri" tidak boleh duplikat) berisi objek { "kiri": "...", "kanan": "..." }.';
    case 'sequence':
      return 'KHUSUS sequence: array "urutan" berisi minimal 2 langkah dalam urutan yang BENAR dari awal ke akhir.';
    case 'boolean':
      return 'KHUSUS boolean: sertakan "label_benar" & "label_salah" (misal "Benar"/"Salah"), dan nilai "kunci" WAJIB persis sama dengan salah satu label tersebut.';
    case 'group':
      return 'KHUSUS group: array "kategori" minimal 2 nama kategori, dan setiap elemen di "item_kategori" WAJIB menunjuk nama "kategori" yang persis ada di array "kategori".';
    case 'media_clue':
      return 'KHUSUS media_clue: sertakan string "jawaban" target dan array "petunjuk" bertahap minimal 1 kalimat jelas.';
  }
}

function resolveDisplayFields(config: PromptBuilderConfig) {
  // 1. Jenjang / Fase / Kelas
  const isCustomJenjang = config.jenjangFasePreset === CUSTOM_OPTION_VALUE;
  const customJenjangVal = (config.customJenjangFase ?? '').trim();
  const inferredMeta =
    isCustomJenjang && customJenjangVal
      ? inferMetadataFromCustomJenjang(customJenjangVal, {
          jenjang: config.jenjang,
          fase: config.fase,
          kelas: config.kelas,
        })
      : {
          jenjang: config.jenjang,
          fase: config.fase,
          kelas: config.kelas.trim() || defaultKelasForPhase(config.fase),
        };
  const jenjangDisplay =
    isCustomJenjang && customJenjangVal
      ? `${customJenjangVal} (pemetaan metadata sistem: ${inferredMeta.jenjang} / ${PHASE_LABELS[inferredMeta.fase]}, Kelas ${inferredMeta.kelas})`
      : `${inferredMeta.jenjang} (${PHASE_LABELS[inferredMeta.fase]}, Kelas ${inferredMeta.kelas})`;

  // 2. Mata Pelajaran
  const subjectText =
    config.mapelPreset === CUSTOM_OPTION_VALUE
      ? (config.customMapel ?? '').trim() || config.mapel.trim() || 'Umum'
      : config.mapelPreset || config.mapel.trim() || 'Umum';

  // 3. Topik / Materi
  const topicText =
    config.topikPreset === CUSTOM_OPTION_VALUE
      ? (config.customTopik ?? '').trim() ||
        config.topik.trim() ||
        'Materi inti sesuai capaian pembelajaran'
      : config.topikPreset ||
        config.topik.trim() ||
        'Materi inti sesuai capaian pembelajaran';

  // 4. Tipe Soal
  const activeTypes = getActiveQuestionTypes(config);
  const isCustomType = config.tipeSoalPreset === CUSTOM_OPTION_VALUE;
  const isPgKompleksPreset = config.tipeSoalPreset === PG_KOMPLEKS_PRESET_VALUE;
  const typeDescription = isCustomType
    ? `Campuran Resmi (${activeTypes.map((t) => `${QUESTION_TYPE_LABELS[t]} ["${t}"]`).join(', ')})${
        (config.customTypeInstruction ?? '').trim()
          ? ` — Catatan distribusi: ${(config.customTypeInstruction ?? '').trim()}`
          : ''
      }`
    : isPgKompleksPreset
      ? `${PG_KOMPLEKS_PRESET_LABEL} (kode tipe resmi: "pilihan_ganda" dengan field wajib "kunci_ganda" berisi 2–3 jawaban benar yang cocok persis dengan "opsi")`
      : `${QUESTION_TYPE_LABELS[activeTypes[0]]} (kode tipe: "${activeTypes[0]}")`;

  // 5. Jumlah Item Soal
  const safeCount = Math.max(
    1,
    Math.min(50, Math.round(config.jumlahSoal || 5)),
  );
  const matchedJumlahPreset = JUMLAH_SOAL_PRESETS.find(
    (p) => p.id === config.jumlahSoalPreset,
  );
  const jumlahDescription =
    config.jumlahSoalPreset === CUSTOM_OPTION_VALUE
      ? (config.customJumlahSoal ?? '').trim() || `${safeCount} butir`
      : matchedJumlahPreset
        ? matchedJumlahPreset.unitLabel
        : `${safeCount} butir`;

  // 6. Tingkat Kesulitan
  const matchedKesulitan = KESULITAN_PRESETS.find(
    (p) => p.id === config.kesulitanPreset,
  );
  const kesulitanDescription =
    config.kesulitanPreset === CUSTOM_OPTION_VALUE
      ? (config.customKesulitan ?? '').trim() ||
        COGNITIVE_LEVEL_LABELS[config.levelKognitif]
      : matchedKesulitan
        ? matchedKesulitan.promptInstruction
        : COGNITIVE_LEVEL_LABELS[config.levelKognitif];

  // 7. Rujukan Materi / CP / Regulasi / URL
  const matchedRujukan = RUJUKAN_PRESETS.find(
    (p) => p.id === config.rujukanPreset,
  );
  const customRujukanVal = (config.customRujukanLabel ?? '').trim();
  const refNotes = clampReferenceNotes((config.referenceNotes ?? '').trim());
  const attachFile = Boolean(config.attachExternalMaterialFile);

  let rujukanSummary = '';
  if (config.rujukanPreset === CUSTOM_OPTION_VALUE) {
    rujukanSummary = customRujukanVal || 'Rujukan materi kustom guru';
  } else if (matchedRujukan && matchedRujukan.id !== 'tanpa_rujukan') {
    rujukanSummary = matchedRujukan.promptSummary;
  }

  return {
    inferredMeta,
    jenjangDisplay,
    subjectText,
    topicText,
    activeTypes,
    isCustomType,
    isPgKompleksPreset,
    typeDescription,
    jumlahDescription,
    kesulitanDescription,
    rujukanSummary,
    refNotes,
    attachFile,
    isProgressiveDifficulty: config.kesulitanPreset === 'bertahap',
  };
}

/**
 * Blok A: Editable Pedagogical Instructions crafted from all 7 teacher dropdowns & custom fields.
 */
export function buildEditablePedagogyBlock(config: PromptBuilderConfig): string {
  const r = resolveDisplayFields(config);

  const lines: string[] = [
    '=== BLOK A: INSTRUKSI PEDAGOGIS GURU ===',
    `Peran: Bertindaklah sebagai guru ahli penyusun soal Indonesia untuk jenjang ${r.jenjangDisplay}.`,
    `Mata Pelajaran: ${r.subjectText}`,
    `Topik / Tujuan Pembelajaran: ${r.topicText}`,
    `Tipe Soal: ${r.typeDescription}`,
    `Jumlah Item Soal: ${r.jumlahDescription}`,
    `Tingkat Kesulitan & Level Kognitif: ${r.kesulitanDescription}`,
    `Bahasa Soal: ${config.bahasa || 'id-ID'} (gunakan kalimat jelas, ramah siswa, dan sesuai usia ${PHASE_LABELS[r.inferredMeta.fase]}).`,
  ];

  if (r.rujukanSummary || r.refNotes || r.attachFile) {
    lines.push('');
    lines.push('--- RUJUKAN MATERI, CP, REGULASI & ANTI-HALUSINASI ---');
    if (r.rujukanSummary) {
      lines.push(`Rujukan Utama: ${r.rujukanSummary}`);
    }
    if (r.refNotes) {
      lines.push(`Catatan CP / TP / Nomor Regulasi / URL Sumber:\n${r.refNotes}`);
    }
    if (r.attachFile) {
      lines.push(
        'Lampiran Materi Guru di AI: Guru akan melampirkan file materi (PDF/Word/Foto) langsung pada percakapan AI ini. PRIORITASKAN isi file lampiran tersebut sebagai sumber utama penyusunan soal dan JANGAN mengarang fakta di luar materi yang diberikan.',
      );
    }
    lines.push(
      'Guardrail Anti-Halusinasi: Susun seluruh soal berlandaskan rujukan/CP/materi di atas secara akurat. JANGAN mengarang nomor regulasi, kutipan pasal, definisi, atau fakta di luar materi yang pasti kebenarannya.',
    );
  }

  lines.push(
    `Panduan Kualitas Pengecoh / Konten: ${
      config.aturanDistraktor.trim() ||
      'Pastikan seluruh isi akurat secara keilmuan dan jelas bagi siswa.'
    }`,
  );

  return lines.join('\n');
}

export const DEFAULT_BLOCK_B_RULES_TEMPLATE = [
  `=== BLOK B: SYSTEM CONTRACT — KONTRAK SOAL ${PROMPT_CONTRACT_VERSION} (TERKUNCI — WAJIB DIPATUHI AI) ===`,
  '1. KELUARAN JSON MURNI DALAM 1 BLOK KODE MARKDOWN: Bungkus seluruh objek JSON valid di dalam TEPAT 1 blok kode markdown berlabel ```json ... ``` tanpa teks pengantar, tanpa teks penutup, tanpa komentar, tanpa trailing comma, dan tanpa penjelasan tambahan di luar blok (agar guru langsung mendapat tombol 1-klik Salin atau Unduh yang rapi).',
  '2. RUMUS MATEMATIKA & SAINS (LATEX / KATEX): Setiap simbol/rumus wajib ditulis dalam format LaTeX diapit tanda $ ... $ (sebaris) atau $$ ... $$ (blok) dengan DOUBLE-BACKSLASH agar aman di-parse JSON (contoh benar: "$\\\\frac{1}{2}$", "$3 \\\\times 4 = 12$", "$\\\\sqrt{16}$", "$\\\\neq$", "$\\\\beta$", "$\\\\rho$").',
  '{{MEDIA_RULE}}',
  '4. VALIDASI 6 TIPE SOAL RESMI (DILARANG MEMBUAT NAMA TIPE BARU): Hanya gunakan kode "tipe" resmi: "pilihan_ganda" | "boolean" | "pair" | "sequence" | "group" | "media_clue". {{TYPE_RULE}}',
  '5. ATURAN PG KOMPLEKS MULTI-CENTANG ("kunci_ganda") & METADATA OPSIONAL: Hanya gunakan "kunci_ganda" (array >= 2 string unik yang cocok persis dengan "opsi" dan lebih sedikit dari total "opsi") jika diminta PG Kompleks multi-centang; untuk PG biasa tetap gunakan "kunci" tunggal. Setiap butir juga dapat menyertakan "difficulty" ("easy" | "medium" | "hard"), "hint" (petunjuk singkat tanpa membocorkan kunci), dan "pembahasan" singkat yang mendidik.',
  '6. STRUKTUR JSON WAJIB (IKUTI PERSIS NAMA KUNCI BERIKUT — KOMPATIBEL AUTO-SANITIZER SAPADIDIK PLAY):',
  '{{JSON_SCHEMA_BLOCK}}',
].join('\n');

/**
 * Blok B: Strictly Read-Only System Contract (`Kontrak Soal v1.2`).
 * Locked in the teacher UI so teachers cannot accidentally break the JSON schema rules.
 * Supports Root Admin Remote Config override while always injecting dynamic schema placeholders safely.
 */
export function buildLockedSystemContract(
  config: PromptBuilderConfig,
  customBlockBTemplate?: string,
): string {
  const r = resolveDisplayFields(config);
  const isFaseA = r.inferredMeta.fase === 'A';
  const activeTypes = r.activeTypes;

  const exampleItems = activeTypes
    .map((type) =>
      getSchemaExampleForType(
        type,
        isFaseA,
        r.isProgressiveDifficulty,
        r.isPgKompleksPreset,
      ),
    )
    .join(',\n    ');

  const typeSpecificRule =
    activeTypes.length === 1
      ? getTypeValidationRule(activeTypes[0], r.isPgKompleksPreset)
      : activeTypes
          .map((type) => getTypeValidationRule(type, false))
          .join(' ');

  const mediaRule = isFaseA
    ? `3. PRIORITAS MEDIA & AUDIO FASE A (KELAS 1–2 SD): Prioritaskan "visual_type": "emoji" dengan emoji relevan yang ramah anak (atau "svg" lokal pre-cached: ${LOCAL_SVG_ASSET_IDS_SUMMARY}), serta set "enable_tts": true dan "audio_type": "tts" pada setiap butir soal.`
    : `3. MEDIA 3 LAPIS & AUDIO OFFLINE: Gunakan "visual_type" salah satu dari "none" | "emoji" | "svg" | "url" (14 ID SVG lokal offline: ${LOCAL_SVG_ASSET_IDS_SUMMARY}), dan "audio_type" salah satu dari "none" | "tts" | "blob" | "url" + boolean "enable_tts".`;

  const jsonSchemaBlock = [
    '{',
    '  "metadata": {',
    `    "judul_paket": "Judul singkat & jelas sesuai topik",`,
    `    "jenjang": "${r.inferredMeta.jenjang}",`,
    `    "fase": "${r.inferredMeta.fase}",`,
    `    "kelas": "${r.inferredMeta.kelas}",`,
    `    "mapel": "${r.subjectText.replace(/"/g, '\\"')}",`,
    `    "bahasa": "${config.bahasa || 'id-ID'}"`,
    '  },',
    '  "soal": [',
    `    ${exampleItems}`,
    '  ]',
    '}',
  ].join('\n');

  const trimmedOverride = (customBlockBTemplate ?? '').trim();
  const template =
    trimmedOverride.length > 0
      ? trimmedOverride
      : DEFAULT_BLOCK_B_RULES_TEMPLATE;

  let rendered = template
    .replaceAll('{{CONTRACT_VERSION}}', PROMPT_CONTRACT_VERSION)
    .replaceAll('{{MEDIA_RULE}}', mediaRule)
    .replaceAll('{{TYPE_RULE}}', typeSpecificRule)
    .replaceAll('{{JSON_SCHEMA_BLOCK}}', jsonSchemaBlock);

  // Safety net: if Root Admin wrote a custom override without {{JSON_SCHEMA_BLOCK}}, still append the mandatory JSON contract
  if (
    trimmedOverride.length > 0 &&
    !trimmedOverride.includes('{{JSON_SCHEMA_BLOCK}}') &&
    !trimmedOverride.includes('"metadata"')
  ) {
    rendered = `${rendered}\n\n6. STRUKTUR JSON WAJIB (${PROMPT_CONTRACT_VERSION}):\n${jsonSchemaBlock}`;
  }

  return rendered;
}

/**
 * Combines editable Blok A + strictly read-only Blok B (`Kontrak Soal v1.0`) into a single clipboard-ready prompt.
 */
export function buildFullAiPrompt(
  config: PromptBuilderConfig,
  customBlockAText?: string,
  customBlockBTemplate?: string,
): string {
  const blockA =
    customBlockAText !== undefined && customBlockAText.trim().length > 0
      ? customBlockAText.trim()
      : buildEditablePedagogyBlock(config);
  const blockB = buildLockedSystemContract(config, customBlockBTemplate);
  return `${blockA}\n\n${blockB}`;
}
