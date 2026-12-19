import {
  PHASE_LABELS,
  QUESTION_TYPE_LABELS,
  type EducationLevel,
  type EducationPhase,
  type QuestionType,
} from '../storage/schema';
import {defaultKelasForPhase, inferLevelFromPhase} from './universalSchema';

export type CognitiveLevel = 'C1' | 'C2' | 'C3' | 'C4' | 'C5' | 'C6';

export const COGNITIVE_LEVEL_LABELS: Record<CognitiveLevel, string> = {
  C1: 'C1 — Mengingat (Fakta & Istilah)',
  C2: 'C2 — Memahami (Konsep Dasar)',
  C3: 'C3 — Menerapkan (Latihan & Hitungan)',
  C4: 'C4 — Menganalisis (Hubungan & Pola)',
  C5: 'C5 — Mengevaluasi (Menilai & Membandingkan)',
  C6: 'C6 — Mencipta (Sintesis & Pemecahan Masalah)',
};

export interface PromptBuilderConfig {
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
}

export const DEFAULT_PROMPT_CONFIG: PromptBuilderConfig = {
  jenjang: 'SD',
  fase: 'A',
  kelas: '2',
  mapel: 'Matematika',
  topik: 'Penjumlahan dan Pengurangan Bilangan 1–20 dengan konteks benda sekitar',
  tipeSoal: 'pilihan_ganda',
  jumlahSoal: 5,
  levelKognitif: 'C2',
  bahasa: 'id-ID',
  aturanDistraktor:
    'Buat pengecoh jawaban yang masuk akal, setara panjang teksnya, tidak menjebak secara bahasa, dan bebas dari opsi "Semua benar/salah".',
};

export function createConfigForPhase(
  current: PromptBuilderConfig,
  nextPhase: EducationPhase,
): PromptBuilderConfig {
  return {
    ...current,
    fase: nextPhase,
    jenjang: inferLevelFromPhase(nextPhase),
    kelas: defaultKelasForPhase(nextPhase),
  };
}

function getSchemaExampleForType(
  tipeSoal: QuestionType,
  isFaseA: boolean,
): string {
  const commonVisual = isFaseA
    ? `"visual_type": "emoji",\n      "visual_content": "🍎",\n      "audio_type": "tts",\n      "audio_content": "",\n      "enable_tts": true,`
    : `"visual_type": "none",\n      "visual_content": "",\n      "audio_type": "tts",\n      "audio_content": "",\n      "enable_tts": false,`;

  switch (tipeSoal) {
    case 'pilihan_ganda':
      return `{
      "id": "pg-1",
      "tipe": "pilihan_ganda",
      "pertanyaan": "Berapakah hasil dari $3 \\\\times 4$?",
      ${commonVisual}
      "opsi": ["10", "12", "14", "16"],
      "kunci": "12",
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
      ],
      "pembahasan": "Setiap bangun datar dikenali dari jumlah dan bentuk sisinya."
    }`;

    case 'sequence':
      return `{
      "id": "seq-1",
      "tipe": "sequence",
      "pertanyaan": "Urutkan tahapan berikut dari awal hingga akhir dengan benar.",
      ${commonVisual}
      "urutan": ["Langkah 1", "Langkah 2", "Langkah 3", "Langkah 4"],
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
      "kunci": "Benar",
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
      ],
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
      ],
      "pembahasan": "Matahari adalah bintang pusat tata surya yang menerangi Bumi."
    }`;
  }
}

/**
 * Blok A: Editable Pedagogical Instructions crafted from teacher inputs.
 */
export function buildEditablePedagogyBlock(config: PromptBuilderConfig): string {
  const safeCount = Math.max(1, Math.min(30, Math.round(config.jumlahSoal || 5)));
  const topicText =
    config.topik.trim() || 'Materi inti sesuai capaian pembelajaran';
  const subjectText = config.mapel.trim() || 'Umum';
  const classText = config.kelas.trim() || defaultKelasForPhase(config.fase);

  return [
    '=== BLOK A: INSTRUKSI PEDAGOGIS GURU ===',
    `Peran: Bertindaklah sebagai guru ahli penyusun soal Kurikulum Merdeka Indonesia untuk jenjang ${config.jenjang} (${PHASE_LABELS[config.fase]}, Kelas ${classText}).`,
    `Mata Pelajaran: ${subjectText}`,
    `Topik / Tujuan Pembelajaran: ${topicText}`,
    `Tipe Soal: ${QUESTION_TYPE_LABELS[config.tipeSoal]} (kode tipe: "${config.tipeSoal}")`,
    `Jumlah Soal: ${safeCount} butir`,
    `Level Kognitif Target: ${COGNITIVE_LEVEL_LABELS[config.levelKognitif]}`,
    `Bahasa Soal: ${config.bahasa || 'id-ID'} (gunakan kalimat jelas, ramah siswa, dan sesuai usia ${PHASE_LABELS[config.fase]}).`,
    `Panduan Kualitas Pengecoh / Konten: ${config.aturanDistraktor.trim() || 'Pastikan seluruh isi akurat secara keilmuan dan jelas bagi siswa.'}`,
  ].join('\n');
}

export const DEFAULT_BLOCK_B_RULES_TEMPLATE = [
  '=== BLOK B: SYSTEM CONTRACT (TERKUNCI — WAJIB DIPATUHI AI) ===',
  '1. KELUARAN JSON MURNI: Keluarkan HANYA 1 objek JSON valid tanpa teks pengantar, tanpa teks penutup, tanpa penjelasan tambahan di luar JSON.',
  '2. RUMUS MATEMATIKA & SAINS (LATEX): Setiap simbol/rumus wajib ditulis dalam format LaTeX diapit tanda $ ... $ dengan DOUBLE-BACKSLASH agar aman di-parse JSON (contoh benar: "$\\\\frac{1}{2}$", "$3 \\\\times 4 = 12$", "$\\\\neq$", "$\\\\beta$", "$\\\\rho$").',
  '{{MEDIA_RULE}}',
  '4. VALIDASI TIPE SOAL: {{TYPE_RULE}}',
  '5. STRUKTUR JSON WAJIB (IKUTI PERSIS NAMA KUNCI BERIKUT):',
  '{{JSON_SCHEMA_BLOCK}}',
].join('\n');

/**
 * Blok B: Strictly Read-Only System Contract (Blueprint 3.1 Poin 5).
 * Locked in the teacher UI so teachers cannot accidentally break the JSON schema rules.
 * Supports Root Admin Remote Config override while always injecting dynamic schema placeholders safely.
 */
export function buildLockedSystemContract(
  config: PromptBuilderConfig,
  customBlockBTemplate?: string,
): string {
  const isFaseA = config.fase === 'A';
  const exampleItem = getSchemaExampleForType(config.tipeSoal, isFaseA);

  const typeSpecificRule = (() => {
    switch (config.tipeSoal) {
      case 'pilihan_ganda':
        return 'KHUSUS pilihan_ganda: array "opsi" minimal 2 pilihan dan nilai "kunci" WAJIB sama persis karakter-per-karakter dengan salah satu elemen di dalam "opsi".';
      case 'pair':
        return 'KHUSUS pair: array "pasangan" minimal 2 pasang unik berisi objek { "kiri": "...", "kanan": "..." }.';
      case 'sequence':
        return 'KHUSUS sequence: array "urutan" berisi minimal 2 langkah dalam urutan yang BENAR dari awal ke akhir.';
      case 'boolean':
        return 'KHUSUS boolean: sertakan "label_benar" & "label_salah" (misal "Benar"/"Salah" atau "Lebih Besar"/"Lebih Kecil"), dan nilai "kunci" WAJIB persis sama dengan salah satu label tersebut.';
      case 'group':
        return 'KHUSUS group: array "kategori" minimal 2 nama kategori, dan setiap elemen di "item_kategori" WAJIB menunjuk nama "kategori" yang persis ada di array "kategori".';
      case 'media_clue':
        return 'KHUSUS media_clue: sertakan string "jawaban" target dan array "petunjuk" bertahap minimal 1 kalimat jelas.';
    }
  })();

  const mediaRule = isFaseA
    ? '3. PRIORITAS FASE A (KELAS 1–2 SD): Prioritaskan "visual_type": "emoji" dengan emoji relevan yang ramah anak serta set "enable_tts": true dan "audio_type": "tts" pada setiap butir soal.'
    : '3. MEDIA & AUDIO: Gunakan "visual_type" salah satu dari "none" | "emoji" | "svg" | "url", dan "audio_type" salah satu dari "none" | "tts" | "blob".';

  const jsonSchemaBlock = [
    '{',
    '  "metadata": {',
    `    "judul_paket": "Judul singkat & jelas sesuai topik",`,
    `    "jenjang": "${config.jenjang}",`,
    `    "fase": "${config.fase}",`,
    `    "kelas": "${config.kelas || defaultKelasForPhase(config.fase)}",`,
    `    "mapel": "${config.mapel || 'Umum'}",`,
    `    "bahasa": "${config.bahasa || 'id-ID'}"`,
    '  },',
    '  "soal": [',
    `    ${exampleItem}`,
    '  ]',
    '}',
  ].join('\n');

  const trimmedOverride = (customBlockBTemplate ?? '').trim();
  const template =
    trimmedOverride.length > 0
      ? trimmedOverride
      : DEFAULT_BLOCK_B_RULES_TEMPLATE;

  let rendered = template
    .replaceAll('{{MEDIA_RULE}}', mediaRule)
    .replaceAll('{{TYPE_RULE}}', typeSpecificRule)
    .replaceAll('{{JSON_SCHEMA_BLOCK}}', jsonSchemaBlock);

  // Safety net: if Root Admin wrote a custom override without {{JSON_SCHEMA_BLOCK}}, still append the mandatory JSON contract
  if (
    trimmedOverride.length > 0 &&
    !trimmedOverride.includes('{{JSON_SCHEMA_BLOCK}}') &&
    !trimmedOverride.includes('"metadata"')
  ) {
    rendered = `${rendered}\n\n5. STRUKTUR JSON WAJIB:\n${jsonSchemaBlock}`;
  }

  return rendered;
}

/**
 * Combines editable Blok A + strictly read-only Blok B into a single clipboard-ready prompt.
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
