import {
  QUESTION_TYPES,
  type EducationLevel,
  type EducationPhase,
  type QuestionItemRecord,
  type QuestionType,
} from '../storage/schema';

export type VisualType = 'none' | 'emoji' | 'svg' | 'url';
export type AudioType = 'none' | 'tts' | 'blob' | 'url';

export const VISUAL_TYPES: readonly VisualType[] = [
  'none',
  'emoji',
  'svg',
  'url',
];

export const AUDIO_TYPES: readonly AudioType[] = ['none', 'tts', 'blob', 'url'];

/**
 * Standard Blueprint 3.1 pack metadata schema.
 */
export interface UniversalPackMetadata {
  judul_paket: string;
  jenjang: EducationLevel;
  fase: EducationPhase;
  kelas: string;
  mapel: string;
  bahasa: string;
}

export type QuestionDifficulty = 'easy' | 'medium' | 'hard';

/**
 * Uniform question item envelope shared by all 6 base question types.
 * Keeps raw LaTeX, media/TTS, and optional difficulty/hint metadata intact.
 */
export interface UniversalItemEnvelope {
  id: string;
  tipe: QuestionType;
  pertanyaan: string;
  visual_type: VisualType;
  visual_content: string;
  audio_type: AudioType;
  audio_content: string;
  enable_tts: boolean;
  pembahasan: string;
  /** Optional difficulty tier ('easy' | 'medium' | 'hard') used by progressive games like Puncak Juara Ilmu */
  difficulty?: QuestionDifficulty;
  /** Optional short non-spoiler hint shown by teacher/lifeline assist */
  hint?: string;
}

export interface PilihanGandaItem extends UniversalItemEnvelope {
  tipe: 'pilihan_ganda';
  opsi: string[];
  kunci: string;
  /** Optional multi-select answer keys (>= 2 unique exact matches in `opsi`, strictly fewer than `opsi.length`) for PG Kompleks (Multi-Centang TKA) */
  kunci_ganda?: string[];
}

export interface PairEntry {
  kiri: string;
  kanan: string;
}

export interface PairItem extends UniversalItemEnvelope {
  tipe: 'pair';
  pasangan: PairEntry[];
}

export interface SequenceItem extends UniversalItemEnvelope {
  tipe: 'sequence';
  urutan: string[];
}

export interface BooleanItem extends UniversalItemEnvelope {
  tipe: 'boolean';
  kunci: string;
  label_benar: string;
  label_salah: string;
}

export interface GroupEntry {
  teks: string;
  kategori: string;
}

export interface GroupItem extends UniversalItemEnvelope {
  tipe: 'group';
  kategori: string[];
  item_kategori: GroupEntry[];
}

export interface MediaClueItem extends UniversalItemEnvelope {
  tipe: 'media_clue';
  jawaban: string;
  petunjuk: string[];
}

export type UniversalQuestionItem =
  | PilihanGandaItem
  | PairItem
  | SequenceItem
  | BooleanItem
  | GroupItem
  | MediaClueItem;

export interface UniversalQuestionPackPayload {
  metadata: UniversalPackMetadata;
  soal: UniversalQuestionItem[];
}

/**
 * Official Kontrak Soal v1.2 helper:
 * Returns true when an item (UniversalQuestionItem or QuestionItemRecord) is a
 * Pilihan Ganda Kompleks (Multi-Centang) question with `kunci_ganda` containing >= 2 unique keys.
 */
export function isMultiSelectMcq(
  item:
    | UniversalQuestionItem
    | QuestionItemRecord
    | {
        tipe?: string;
        questionType?: string;
        kunci_ganda?: unknown;
        payload?: Record<string, unknown>;
      }
    | null
    | undefined,
): boolean {
  if (!item || typeof item !== 'object') return false;
  const itemType =
    'tipe' in item && typeof item.tipe === 'string'
      ? item.tipe
      : 'questionType' in item && typeof item.questionType === 'string'
        ? item.questionType
        : '';
  if (itemType !== 'pilihan_ganda') return false;

  const rawMulti =
    'kunci_ganda' in item && Array.isArray(item.kunci_ganda)
      ? item.kunci_ganda
      : 'payload' in item &&
          item.payload !== null &&
          typeof item.payload === 'object' &&
          !Array.isArray(item.payload) &&
          Array.isArray((item.payload as Record<string, unknown>).kunci_ganda)
        ? ((item.payload as Record<string, unknown>).kunci_ganda as unknown[])
        : null;

  if (!rawMulti) return false;
  const uniqueClean = Array.from(
    new Set(
      rawMulti
        .map((entry) => (typeof entry === 'string' ? entry.trim() : ''))
        .filter(Boolean),
    ),
  );
  return uniqueClean.length >= 2;
}

export interface ItemValidationSuccess {
  valid: true;
  item: UniversalQuestionItem;
}

export interface ItemValidationFailure {
  valid: false;
  reason: string;
}

export type ItemValidationResult = ItemValidationSuccess | ItemValidationFailure;

const VALID_LEVELS: readonly EducationLevel[] = ['SD', 'SMP', 'SMA'];
const VALID_PHASES: readonly EducationPhase[] = ['A', 'B', 'C', 'D', 'E', 'F'];

export function inferLevelFromPhase(phase: EducationPhase): EducationLevel {
  if (phase === 'A' || phase === 'B' || phase === 'C') return 'SD';
  if (phase === 'D') return 'SMP';
  return 'SMA';
}

export function defaultKelasForPhase(phase: EducationPhase): string {
  switch (phase) {
    case 'A':
      return '1-2';
    case 'B':
      return '3-4';
    case 'C':
      return '5-6';
    case 'D':
      return '7-9';
    case 'E':
      return '10';
    case 'F':
      return '11-12';
  }
}

function asTrimmedString(value: unknown): string {
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value).trim();
  }
  return '';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isQuestionType(value: string): value is QuestionType {
  return (QUESTION_TYPES as readonly string[]).includes(value);
}

export function normalizeVisualType(value: unknown): VisualType {
  const raw = asTrimmedString(value).toLowerCase();
  if (raw === 'emoji' || raw === 'svg' || raw === 'url' || raw === 'none') {
    return raw;
  }
  return 'none';
}

export function normalizeAudioType(value: unknown): AudioType {
  const raw = asTrimmedString(value).toLowerCase();
  if (raw === 'tts' || raw === 'blob' || raw === 'url' || raw === 'none') {
    return raw;
  }
  return 'none';
}

export function normalizeQuestionDifficulty(
  value: unknown,
): QuestionDifficulty | undefined {
  const raw = asTrimmedString(value).toLowerCase();
  if (raw === 'easy' || raw === 'mudah' || raw === 'dasar') return 'easy';
  if (raw === 'medium' || raw === 'sedang' || raw === 'menengah') {
    return 'medium';
  }
  if (
    raw === 'hard' ||
    raw === 'sulit' ||
    raw === 'tinggi' ||
    raw === 'hots'
  ) {
    return 'hard';
  }
  return undefined;
}

export function normalizePhase(value: unknown): EducationPhase {
  const cleaned = asTrimmedString(value)
    .toUpperCase()
    .replace(/^FASE\s+/i, '')
    .trim();
  if ((VALID_PHASES as readonly string[]).includes(cleaned)) {
    return cleaned as EducationPhase;
  }
  return 'A';
}

export function normalizeLevel(
  value: unknown,
  fallbackPhase: EducationPhase,
): EducationLevel {
  const cleaned = asTrimmedString(value).toUpperCase();
  if ((VALID_LEVELS as readonly string[]).includes(cleaned)) {
    return cleaned as EducationLevel;
  }
  return inferLevelFromPhase(fallbackPhase);
}

export function createDefaultMetadata(
  overrides?: Partial<UniversalPackMetadata>,
): UniversalPackMetadata {
  const fase = overrides?.fase ?? 'A';
  return {
    judul_paket: overrides?.judul_paket ?? 'Paket Soal Baru',
    jenjang: overrides?.jenjang ?? inferLevelFromPhase(fase),
    fase,
    kelas: overrides?.kelas ?? defaultKelasForPhase(fase),
    mapel: overrides?.mapel ?? 'Umum',
    bahasa: overrides?.bahasa ?? 'id-ID',
  };
}

export function normalizePackMetadata(raw: unknown): {
  metadata: UniversalPackMetadata;
  incomplete: boolean;
} {
  if (!isRecord(raw)) {
    return {metadata: createDefaultMetadata(), incomplete: true};
  }

  const rawFase = raw.fase ?? raw.phase;
  const fase = normalizePhase(rawFase);
  const jenjang = normalizeLevel(raw.jenjang ?? raw.level, fase);
  const judul = asTrimmedString(raw.judul_paket ?? raw.judul ?? raw.title);
  const kelas = asTrimmedString(raw.kelas ?? raw.grade);
  const mapel = asTrimmedString(raw.mapel ?? raw.mata_pelajaran ?? raw.subject);
  const bahasa = asTrimmedString(raw.bahasa ?? raw.language) || 'id-ID';

  const incomplete = !judul || !mapel;

  return {
    metadata: {
      judul_paket: judul || 'Paket Soal Impor AI',
      jenjang,
      fase,
      kelas: kelas || defaultKelasForPhase(fase),
      mapel: mapel || 'Umum',
      bahasa,
    },
    incomplete,
  };
}

/**
 * Validates one polymorphic question item against strict Blueprint 3.1 rules
 * for all 6 base types and returns friendly Indonesian failure reasons.
 */
export function validateUniversalItem(
  raw: unknown,
  fallbackIndex = 1,
): ItemValidationResult {
  if (!isRecord(raw)) {
    return {
      valid: false,
      reason: 'Format item soal bukan objek data yang valid.',
    };
  }

  const rawTipe = asTrimmedString(raw.tipe ?? raw.type ?? raw.questionType)
    .toLowerCase();

  if (!isQuestionType(rawTipe)) {
    return {
      valid: false,
      reason: rawTipe
        ? `Tipe soal "${rawTipe}" tidak dikenali (gunakan salah satu dari 6 tipe dasar).`
        : 'Tipe soal belum diisi.',
    };
  }

  const pertanyaan = asTrimmedString(raw.pertanyaan ?? raw.prompt ?? raw.soal);
  if (!pertanyaan) {
    return {
      valid: false,
      reason: 'Teks pertanyaan masih kosong.',
    };
  }

  const id =
    asTrimmedString(raw.id) || `soal-${fallbackIndex}-${Date.now().toString(36)}`;
  const visual_type = normalizeVisualType(raw.visual_type ?? raw.visualType);
  const visual_content = asTrimmedString(
    raw.visual_content ?? raw.visualContent,
  );
  const rawAudioUrl = asTrimmedString(raw.audio_url ?? raw.audioUrl);
  const rawAudioBlob = asTrimmedString(raw.audio_blob ?? raw.audioBlob);
  let audio_type = normalizeAudioType(raw.audio_type ?? raw.audioType);
  let audio_content = asTrimmedString(raw.audio_content ?? raw.audioContent);
  if (audio_type === 'none' && !audio_content) {
    if (rawAudioBlob) {
      audio_type = 'blob';
      audio_content = rawAudioBlob;
    } else if (rawAudioUrl) {
      audio_type = 'url';
      audio_content = rawAudioUrl;
    }
  }
  const enable_tts =
    typeof raw.enable_tts === 'boolean'
      ? raw.enable_tts
      : typeof raw.enableTts === 'boolean'
        ? raw.enableTts
        : audio_type === 'tts';
  const pembahasan = asTrimmedString(raw.pembahasan ?? raw.explanation);
  const difficulty = normalizeQuestionDifficulty(
    raw.difficulty ?? raw.tingkat_kesulitan,
  );
  const hint = asTrimmedString(raw.hint ?? raw.petunjuk_singkat);

  const envelope: UniversalItemEnvelope = {
    id,
    tipe: rawTipe,
    pertanyaan,
    visual_type,
    visual_content,
    audio_type,
    audio_content,
    enable_tts,
    pembahasan,
    ...(difficulty ? {difficulty} : {}),
    ...(hint ? {hint} : {}),
  };

  switch (rawTipe) {
    case 'pilihan_ganda': {
      const rawOpsi = Array.isArray(raw.opsi)
        ? raw.opsi
        : Array.isArray(raw.options)
          ? raw.options
          : null;

      if (!rawOpsi) {
        return {
          valid: false,
          reason: 'Pilihan Ganda wajib memiliki daftar "opsi".',
        };
      }

      const opsi = rawOpsi.map((entry) => asTrimmedString(entry)).filter(Boolean);
      if (opsi.length < 2) {
        return {
          valid: false,
          reason: 'Pilihan Ganda membutuhkan minimal 2 pilihan jawaban yang terisi.',
        };
      }

      const hasKunciGanda =
        raw.kunci_ganda !== undefined && raw.kunci_ganda !== null;

      if (hasKunciGanda) {
        if (!Array.isArray(raw.kunci_ganda)) {
          return {
            valid: false,
            reason:
              'Field "kunci_ganda" pada Pilihan Ganda Kompleks harus berupa daftar (array) minimal 2 jawaban benar.',
          };
        }

        const cleanedMulti: string[] = [];
        const seenMulti = new Set<string>();
        for (const entry of raw.kunci_ganda) {
          const val = asTrimmedString(entry);
          if (!val) continue;
          if (!seenMulti.has(val)) {
            seenMulti.add(val);
            cleanedMulti.push(val);
          }
        }

        if (cleanedMulti.length < 2) {
          return {
            valid: false,
            reason:
              'Pilihan Ganda Kompleks ("kunci_ganda") wajib memiliki minimal 2 jawaban benar yang berbeda.',
          };
        }

        const unmatchedKey = cleanedMulti.find((key) => !opsi.includes(key));
        if (unmatchedKey) {
          return {
            valid: false,
            reason: `Salah satu kunci ganda "${unmatchedKey}" tidak cocok persis dengan isi daftar opsi.`,
          };
        }

        const uniqueOpsiCount = new Set(opsi).size;
        if (cleanedMulti.length >= uniqueOpsiCount) {
          return {
            valid: false,
            reason:
              'Jumlah jawaban benar pada "kunci_ganda" harus lebih sedikit dari total opsi (wajib ada minimal 1 opsi pengecoh).',
          };
        }

        const rawSingleKunci = asTrimmedString(
          raw.kunci ?? raw.jawaban ?? raw.answer,
        );
        if (rawSingleKunci && !opsi.includes(rawSingleKunci)) {
          return {
            valid: false,
            reason: `Kunci jawaban "${rawSingleKunci}" tidak cocok persis dengan salah satu isi daftar opsi.`,
          };
        }

        return {
          valid: true,
          item: {
            ...envelope,
            tipe: 'pilihan_ganda',
            opsi,
            kunci: rawSingleKunci || cleanedMulti[0],
            kunci_ganda: cleanedMulti,
          },
        };
      }

      const kunci = asTrimmedString(raw.kunci ?? raw.jawaban ?? raw.answer);
      if (!kunci) {
        return {
          valid: false,
          reason: 'Kunci jawaban Pilihan Ganda belum diisi.',
        };
      }

      if (!opsi.includes(kunci)) {
        return {
          valid: false,
          reason: `Kunci jawaban "${kunci}" tidak cocok persis dengan salah satu isi daftar opsi.`,
        };
      }

      return {
        valid: true,
        item: {
          ...envelope,
          tipe: 'pilihan_ganda',
          opsi,
          kunci,
        },
      };
    }

    case 'pair': {
      const rawPairs = Array.isArray(raw.pasangan)
        ? raw.pasangan
        : Array.isArray(raw.pairs)
          ? raw.pairs
          : null;

      if (!rawPairs) {
        return {
          valid: false,
          reason: 'Soal Pasangan (pair) wajib memiliki daftar "pasangan".',
        };
      }

      const pasangan: PairEntry[] = [];
      const seenLeft = new Set<string>();

      for (const entry of rawPairs) {
        if (!isRecord(entry)) {
          return {
            valid: false,
            reason: 'Setiap pasangan wajib berisi teks sisi "kiri" dan "kanan".',
          };
        }
        const kiri = asTrimmedString(entry.kiri ?? entry.left);
        const kanan = asTrimmedString(entry.kanan ?? entry.right);
        if (!kiri || !kanan) {
          return {
            valid: false,
            reason: 'Ada pasangan yang sisi kiri atau kanannya masih kosong.',
          };
        }
        const normalizedKey = kiri.toLowerCase();
        if (seenLeft.has(normalizedKey)) {
          return {
            valid: false,
            reason: `Pasangan "${kiri}" muncul ganda; setiap pasangan harus unik.`,
          };
        }
        seenLeft.add(normalizedKey);
        pasangan.push({kiri, kanan});
      }

      if (pasangan.length < 2) {
        return {
          valid: false,
          reason: 'Soal Pasangan membutuhkan minimal 2 pasang yang unik.',
        };
      }

      return {
        valid: true,
        item: {
          ...envelope,
          tipe: 'pair',
          pasangan,
        },
      };
    }

    case 'sequence': {
      const rawSeq = Array.isArray(raw.urutan)
        ? raw.urutan
        : Array.isArray(raw.steps)
          ? raw.steps
          : null;

      if (!rawSeq) {
        return {
          valid: false,
          reason: 'Soal Urutan (sequence) wajib memiliki daftar "urutan".',
        };
      }

      const urutan = rawSeq.map((step) => asTrimmedString(step)).filter(Boolean);
      if (urutan.length < 2) {
        return {
          valid: false,
          reason: 'Soal Urutan membutuhkan minimal 2 langkah terurut yang terisi.',
        };
      }

      return {
        valid: true,
        item: {
          ...envelope,
          tipe: 'sequence',
          urutan,
        },
      };
    }

    case 'boolean': {
      const label_benar = asTrimmedString(raw.label_benar) || 'Benar';
      const label_salah = asTrimmedString(raw.label_salah) || 'Salah';

      if (label_benar.toLowerCase() === label_salah.toLowerCase()) {
        return {
          valid: false,
          reason: 'Label pilihan benar dan salah tidak boleh sama.',
        };
      }

      const rawKey = raw.kunci ?? raw.correct ?? raw.jawaban;
      let kunci = '';

      if (typeof rawKey === 'boolean') {
        kunci = rawKey ? label_benar : label_salah;
      } else {
        const textKey = asTrimmedString(rawKey);
        if (!textKey) {
          return {
            valid: false,
            reason: 'Kunci jawaban Benar/Salah belum diisi.',
          };
        }
        const lower = textKey.toLowerCase();
        if (lower === 'true' || lower === label_benar.toLowerCase()) {
          kunci = label_benar;
        } else if (lower === 'false' || lower === label_salah.toLowerCase()) {
          kunci = label_salah;
        } else {
          return {
            valid: false,
            reason: `Kunci jawaban "${textKey}" harus tegas memilih "${label_benar}" atau "${label_salah}".`,
          };
        }
      }

      return {
        valid: true,
        item: {
          ...envelope,
          tipe: 'boolean',
          kunci,
          label_benar,
          label_salah,
        },
      };
    }

    case 'group': {
      const rawCategories = Array.isArray(raw.kategori) ? raw.kategori : null;
      const rawMapped = Array.isArray(raw.item_kategori)
        ? raw.item_kategori
        : null;

      if (!rawCategories || !rawMapped) {
        return {
          valid: false,
          reason:
            'Soal Kelompok (group) wajib memiliki daftar "kategori" dan "item_kategori".',
        };
      }

      const kategori = Array.from(
        new Set(rawCategories.map((cat) => asTrimmedString(cat)).filter(Boolean)),
      );
      if (kategori.length < 2) {
        return {
          valid: false,
          reason: 'Soal Kelompok membutuhkan minimal 2 kategori berbeda.',
        };
      }

      const item_kategori: GroupEntry[] = [];
      for (const entry of rawMapped) {
        if (!isRecord(entry)) {
          return {
            valid: false,
            reason:
              'Setiap item kelompok wajib memiliki teks dan nama kategori.',
          };
        }
        const teks = asTrimmedString(entry.teks ?? entry.item ?? entry.label);
        const targetKategori = asTrimmedString(entry.kategori ?? entry.group);
        if (!teks || !targetKategori) {
          return {
            valid: false,
            reason: 'Ada item kelompok yang teks atau kategorinya masih kosong.',
          };
        }
        if (!kategori.includes(targetKategori)) {
          return {
            valid: false,
            reason: `Item "${teks}" menunjuk kategori "${targetKategori}" yang tidak ada di daftar kategori.`,
          };
        }
        item_kategori.push({teks, kategori: targetKategori});
      }

      if (item_kategori.length < 2) {
        return {
          valid: false,
          reason: 'Soal Kelompok membutuhkan minimal 2 item untuk dikelompokkan.',
        };
      }

      return {
        valid: true,
        item: {
          ...envelope,
          tipe: 'group',
          kategori,
          item_kategori,
        },
      };
    }

    case 'media_clue': {
      const jawaban = asTrimmedString(
        raw.jawaban ?? raw.kunci ?? raw.expectedLabel,
      );
      if (!jawaban) {
        return {
          valid: false,
          reason: 'Soal Petunjuk Media wajib memiliki "jawaban" target.',
        };
      }

      const rawHints = Array.isArray(raw.petunjuk)
        ? raw.petunjuk
        : Array.isArray(raw.hints)
          ? raw.hints
          : typeof raw.petunjuk === 'string'
            ? [raw.petunjuk]
            : [];

      const petunjuk = rawHints.map((h) => asTrimmedString(h)).filter(Boolean);
      if (petunjuk.length === 0 && (!visual_content || visual_type === 'none')) {
        return {
          valid: false,
          reason:
            'Soal Petunjuk Media membutuhkan minimal 1 petunjuk teks atau konten visual.',
        };
      }

      return {
        valid: true,
        item: {
          ...envelope,
          tipe: 'media_clue',
          jawaban,
          petunjuk: petunjuk.length > 0 ? petunjuk : ['Amati media yang ditampilkan.'],
        },
      };
    }
  }
}

/**
 * Extracts type-specific payload while preserving raw LaTeX and media fields intact.
 */
export function universalItemToRecord(
  item: UniversalQuestionItem,
  packId: string,
  order: number,
  updatedAt = Date.now(),
): QuestionItemRecord {
  let payload: Record<string, unknown>;
  switch (item.tipe) {
    case 'pilihan_ganda':
      payload = {
        opsi: item.opsi,
        kunci: item.kunci,
        ...(item.kunci_ganda && item.kunci_ganda.length >= 2
          ? {kunci_ganda: [...item.kunci_ganda]}
          : {}),
      };
      break;
    case 'pair':
      payload = {pasangan: item.pasangan};
      break;
    case 'sequence':
      payload = {urutan: item.urutan};
      break;
    case 'boolean':
      payload = {
        kunci: item.kunci,
        label_benar: item.label_benar,
        label_salah: item.label_salah,
      };
      break;
    case 'group':
      payload = {
        kategori: item.kategori,
        item_kategori: item.item_kategori,
      };
      break;
    case 'media_clue':
      payload = {
        jawaban: item.jawaban,
        petunjuk: item.petunjuk,
      };
      break;
  }

  if (item.difficulty) {
    payload.difficulty = item.difficulty;
  }
  if (item.hint) {
    payload.hint = item.hint;
  }

  return {
    id: item.id,
    packId,
    questionType: item.tipe,
    order,
    prompt: item.pertanyaan,
    visualType: item.visual_type,
    visualContent: item.visual_content,
    audioType: item.audio_type,
    audioContent: item.audio_content,
    enableTts: item.enable_tts,
    pembahasan: item.pembahasan,
    payload,
    mediaRefs:
      item.audio_type === 'blob' && item.audio_content
        ? [item.audio_content]
        : [],
    updatedAt,
  };
}

/**
 * Converts an IndexedDB QuestionItemRecord back into the canonical UniversalQuestionItem,
 * including backward-compatible support for legacy Tahap 1A record payloads.
 */
export function recordToUniversalItem(
  record: QuestionItemRecord,
): UniversalQuestionItem {
  const p = record.payload ?? {};
  const payloadDifficulty = normalizeQuestionDifficulty(
    p.difficulty ?? p.tingkat_kesulitan,
  );
  const payloadHint = asTrimmedString(p.hint ?? p.petunjuk_singkat);

  const base: UniversalItemEnvelope = {
    id: record.id,
    tipe: record.questionType,
    pertanyaan: record.prompt,
    visual_type: record.visualType ?? 'none',
    visual_content: record.visualContent ?? '',
    audio_type: record.audioType ?? 'none',
    audio_content: record.audioContent ?? record.mediaRefs[0] ?? '',
    enable_tts: record.enableTts ?? record.audioType === 'tts',
    pembahasan: record.pembahasan ?? '',
    ...(payloadDifficulty ? {difficulty: payloadDifficulty} : {}),
    ...(payloadHint ? {hint: payloadHint} : {}),
  };

  switch (record.questionType) {
    case 'pilihan_ganda': {
      const opsi = Array.isArray(p.opsi)
        ? p.opsi.map(String)
        : Array.isArray(p.options)
          ? p.options.map(String)
          : ['Pilihan A', 'Pilihan B'];
      const cleanedMulti = Array.isArray(p.kunci_ganda)
        ? Array.from(
            new Set(
              p.kunci_ganda
                .map((entry) => asTrimmedString(entry))
                .filter(Boolean),
            ),
          )
        : [];
      const kunci =
        typeof p.kunci === 'string' && p.kunci.trim().length > 0
          ? p.kunci
          : cleanedMulti.length >= 2
            ? cleanedMulti[0]
            : typeof p.answerIndex === 'number' && opsi[p.answerIndex]
              ? opsi[p.answerIndex]
              : opsi[0] ?? '';
      return {
        ...base,
        tipe: 'pilihan_ganda',
        opsi,
        kunci,
        ...(cleanedMulti.length >= 2 ? {kunci_ganda: cleanedMulti} : {}),
      };
    }

    case 'pair': {
      const pasangan: PairEntry[] = Array.isArray(p.pasangan)
        ? p.pasangan
            .filter(isRecord)
            .map((entry) => ({
              kiri: asTrimmedString(entry.kiri),
              kanan: asTrimmedString(entry.kanan),
            }))
        : Array.isArray(p.pairs)
          ? p.pairs
              .filter(isRecord)
              .map((entry) => ({
                kiri: asTrimmedString(entry.left),
                kanan: asTrimmedString(entry.right),
              }))
          : [];
      return {...base, tipe: 'pair', pasangan};
    }

    case 'sequence': {
      const urutan = Array.isArray(p.urutan)
        ? p.urutan.map(String)
        : Array.isArray(p.steps)
          ? p.steps.map(String)
          : [];
      return {...base, tipe: 'sequence', urutan};
    }

    case 'boolean': {
      const label_benar = asTrimmedString(p.label_benar) || 'Benar';
      const label_salah = asTrimmedString(p.label_salah) || 'Salah';
      const kunci =
        typeof p.kunci === 'string'
          ? p.kunci
          : typeof p.correct === 'boolean'
            ? p.correct
              ? label_benar
              : label_salah
            : label_benar;
      return {...base, tipe: 'boolean', kunci, label_benar, label_salah};
    }

    case 'group': {
      if (Array.isArray(p.kategori) && Array.isArray(p.item_kategori)) {
        return {
          ...base,
          tipe: 'group',
          kategori: p.kategori.map(String),
          item_kategori: p.item_kategori
            .filter(isRecord)
            .map((entry) => ({
              teks: asTrimmedString(entry.teks),
              kategori: asTrimmedString(entry.kategori),
            })),
        };
      }
      // Legacy Tahap 1A fallback ({ groups: { Cat: [items] } })
      const kategori: string[] = [];
      const item_kategori: GroupEntry[] = [];
      if (isRecord(p.groups)) {
        for (const [cat, members] of Object.entries(p.groups)) {
          kategori.push(cat);
          if (Array.isArray(members)) {
            for (const member of members) {
              item_kategori.push({teks: String(member), kategori: cat});
            }
          }
        }
      }
      return {...base, tipe: 'group', kategori, item_kategori};
    }

    case 'media_clue': {
      const jawaban =
        asTrimmedString(p.jawaban ?? p.expectedLabel ?? p.sampleAnswer) || '';
      const petunjuk = Array.isArray(p.petunjuk)
        ? p.petunjuk.map(String)
        : ['Amati petunjuk yang tersedia.'];
      const visualType =
        base.visual_type !== 'none'
          ? base.visual_type
          : typeof p.assetPath === 'string'
            ? 'svg'
            : 'none';
      const visualContent =
        base.visual_content ||
        (typeof p.assetPath === 'string' ? p.assetPath : '');
      return {
        ...base,
        visual_type: visualType,
        visual_content: visualContent,
        tipe: 'media_clue',
        jawaban,
        petunjuk,
      };
    }
  }
}

export function createEmptyUniversalItem(
  tipe: QuestionType,
  enableTts = false,
): UniversalQuestionItem {
  const base: UniversalItemEnvelope = {
    id: `soal-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    tipe,
    pertanyaan: '',
    visual_type: 'none',
    visual_content: '',
    audio_type: enableTts ? 'tts' : 'none',
    audio_content: '',
    enable_tts: enableTts,
    pembahasan: '',
  };

  switch (tipe) {
    case 'pilihan_ganda':
      return {
        ...base,
        tipe: 'pilihan_ganda',
        opsi: ['Pilihan A', 'Pilihan B', 'Pilihan C'],
        kunci: 'Pilihan A',
      };
    case 'pair':
      return {
        ...base,
        tipe: 'pair',
        pasangan: [
          {kiri: '', kanan: ''},
          {kiri: '', kanan: ''},
        ],
      };
    case 'sequence':
      return {
        ...base,
        tipe: 'sequence',
        urutan: ['', '', ''],
      };
    case 'boolean':
      return {
        ...base,
        tipe: 'boolean',
        label_benar: 'Benar',
        label_salah: 'Salah',
        kunci: 'Benar',
      };
    case 'group':
      return {
        ...base,
        tipe: 'group',
        kategori: ['Kategori 1', 'Kategori 2'],
        item_kategori: [
          {teks: '', kategori: 'Kategori 1'},
          {teks: '', kategori: 'Kategori 2'},
        ],
      };
    case 'media_clue':
      return {
        ...base,
        tipe: 'media_clue',
        jawaban: '',
        petunjuk: [''],
      };
  }
}

export function extractSupportedTypes(
  items: readonly Pick<UniversalQuestionItem, 'tipe'>[],
): QuestionType[] {
  const unique = new Set<QuestionType>();
  for (const item of items) {
    unique.add(item.tipe);
  }
  return Array.from(unique);
}
