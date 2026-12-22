import {
  createDefaultMetadata,
  normalizePackMetadata,
  validateUniversalItem,
  type UniversalPackMetadata,
  type UniversalQuestionItem,
} from './universalSchema';

export const MAX_AI_TEXT_IMPORT_BYTES = 2 * 1024 * 1024; // 2 MB safe cap for AI text exports
export const ALLOWED_AI_TEXT_EXTENSIONS = ['.json', '.txt', '.md'] as const;

export interface AiTextImportFileCheck {
  valid: boolean;
  error?: string;
}

/**
 * Validates file metadata before reading an uploaded AI question export (.json, .txt, .md).
 */
export function validateAiTextImportFile(file: {
  name: string;
  size: number;
  type?: string;
}): AiTextImportFileCheck {
  const lowerName = (file.name ?? '').trim().toLowerCase();
  const hasAllowedExt = ALLOWED_AI_TEXT_EXTENSIONS.some((ext) =>
    lowerName.endsWith(ext),
  );
  if (!hasAllowedExt) {
    return {
      valid: false,
      error:
        'Format file belum didukung. Gunakan file teks berekstensi .json, .txt, atau .md dari hasil AI.',
    };
  }
  if (!Number.isFinite(file.size) || file.size <= 0) {
    return {
      valid: false,
      error:
        'File yang dipilih kosong (0 byte). Pastikan file berisi hasil soal dari AI.',
    };
  }
  if (file.size > MAX_AI_TEXT_IMPORT_BYTES) {
    return {
      valid: false,
      error:
        'Ukuran file melebihi batas aman 2 MB. Pastikan Anda mengunggah file teks hasil soal AI (.json, .txt, atau .md).',
    };
  }
  return {valid: true};
}

/**
 * Guards against empty or binary files (e.g., PDF/image renamed to .txt) before sanitization.
 */
export function validateAiTextImportContent(
  rawText: string,
): AiTextImportFileCheck {
  if (!rawText || !rawText.trim()) {
    return {
      valid: false,
      error:
        'Isi file masih kosong. Pastikan file berisi teks JSON soal dari AI.',
    };
  }

  // Detect null bytes or excessive non-printable control chars in first 4096 chars
  const sample = rawText.slice(0, 4096);
  let suspectControlCount = 0;
  for (let i = 0; i < sample.length; i += 1) {
    const code = sample.charCodeAt(i);
    if (code === 0) {
      return {
        valid: false,
        error:
          'File ini tampak bukan file teks biasa (terdeteksi data biner). Unggah file .json, .txt, atau .md yang berisi teks hasil AI.',
      };
    }
    if (code < 32 && code !== 9 && code !== 10 && code !== 13) {
      suspectControlCount += 1;
    }
  }
  if (sample.length > 0 && suspectControlCount / sample.length > 0.05) {
    return {
      valid: false,
      error:
        'File ini tidak terbaca sebagai teks valid. Pastikan Anda mengunggah file teks biasa (.json, .txt, atau .md).',
    };
  }

  return {valid: true};
}

export interface SkippedItemReport {
  itemNumber: number;
  reason: string;
}

export interface SanitizeTextResult {
  cleanedText: string;
  appliedFixes: string[];
}

export interface SanitizeAndValidateResult {
  status: 'success' | 'partial' | 'failed';
  metadata: UniversalPackMetadata;
  needsMetadataReview: boolean;
  validItems: UniversalQuestionItem[];
  skippedItems: SkippedItemReport[];
  totalInputItems: number;
  appliedFixes: string[];
  friendlyMessage: string;
  repairPrompt: string | null;
}

/**
 * Negative-lookbehind regex protecting LaTeX commands from being corrupted by JSON.parse
 * (e.g., \times -> tab+imes, \neq -> newline+eq, \rho -> carriage-return+ho, \beta -> backspace+eta, \frac -> formfeed+rac)
 * while leaving already-escaped double backslashes (\\times) untouched.
 */
const LATEX_COMMAND_REGEX =
  /(?<!\\)\\(?=(?:times|text|textbf|textit|textrm|theta|tau|tan|triangle|to|neq|ne|nu|nabla|notin|rho|rightarrow|Rightarrow|right|mathrm|mathbf|mathbb|beta|binom|bar|big|frac|dfrac|tfrac|forall|sqrt|alpha|gamma|delta|Delta|pi|Pi|sigma|Sigma|sum|int|lim|sin|cos|cot|sec|csc|log|ln|div|pm|mp|leq|le|geq|ge|infty|cdot|cdots|ldots|approx|equiv|left|vec|hat|underline|overline|degree|angle|perp|parallel|in|subset|subseteq|cup|cap|circ|omega|Omega|lambda|mu|phi|psi|eta|kappa|zeta|chi|epsilon|varepsilon|operatorname|quad|qquad|hline|newline|begin|end)\b)/g;

/**
 * Protects single-backslash LaTeX punctuation tokens (\{, \}, \%, \_, \&) which are invalid JSON escapes.
 */
const LATEX_PUNCTUATION_REGEX = /(?<!\\)\\(?=[{}%_&])/g;

/**
 * Removes ASCII control characters except \t, \n, \r (and BOM \uFEFF).
 */
const INVISIBLE_CONTROL_REGEX = /[\uFEFF\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

/**
 * Extracts the outermost JSON block ({...} or [...]), stripping AI conversational intro/outro
 * and markdown code fences without touching strings inside JSON values.
 */
function extractJsonBoundary(input: string): {
  extracted: string;
  strippedProse: boolean;
} {
  let text = input.trim();
  let strippedProse = false;

  // Prefer explicit ```json fenced block first (Kontrak Soal v1.2), then generic ``` block
  const explicitJsonFence = text.match(/```json\s*([\s\S]*?)```/i);
  const genericFence = explicitJsonFence
    ? null
    : text.match(/```(?:[a-z0-9_-]*)\s*([\s\S]*?)```/i);
  const fenceMatch = explicitJsonFence ?? genericFence;
  if (fenceMatch && fenceMatch[1]) {
    text = fenceMatch[1].trim();
    strippedProse = true;
  }

  const firstObj = text.indexOf('{');
  const firstArr = text.indexOf('[');

  let startIdx = -1;
  let openChar = '';
  let closeChar = '';

  if (firstObj !== -1 && (firstArr === -1 || firstObj < firstArr)) {
    startIdx = firstObj;
    openChar = '{';
    closeChar = '}';
  } else if (firstArr !== -1) {
    startIdx = firstArr;
    openChar = '[';
    closeChar = ']';
  }

  if (startIdx === -1) {
    return {extracted: text, strippedProse};
  }

  const endIdx = text.lastIndexOf(closeChar);
  if (endIdx <= startIdx) {
    return {extracted: text.slice(startIdx), strippedProse: startIdx > 0 || strippedProse};
  }

  if (startIdx > 0 || endIdx < text.length - 1) {
    strippedProse = true;
  }

  // Verify the extracted boundary starts with expected opener
  const extracted = text.slice(startIdx, endIdx + 1).trim();
  if (!extracted.startsWith(openChar)) {
    return {extracted: text, strippedProse};
  }

  return {extracted, strippedProse};
}

/**
 * Layer 1 Auto-Sanitizer (Pre-Parse):
 * - Strips AI prose & markdown fences
 * - Removes invisible control characters
 * - Normalizes smart quotes to straight quotes
 * - Protects single-backslash LaTeX escapes via negative lookbehind BEFORE JSON.parse
 * - Removes trailing commas before } or ]
 */
export function sanitizeRawAiJsonText(rawInput: string): SanitizeTextResult {
  const appliedFixes: string[] = [];

  let text = rawInput ?? '';

  if (INVISIBLE_CONTROL_REGEX.test(text)) {
    text = text.replace(INVISIBLE_CONTROL_REGEX, '');
    appliedFixes.push('Karakter tersembunyi dibersihkan.');
  }

  const {extracted, strippedProse} = extractJsonBoundary(text);
  text = extracted;
  if (strippedProse) {
    appliedFixes.push('Teks pengantar/penutup AI & blok markdown dipangkas.');
  }

  // Convert smart quotes (“ ” ‘ ’) to standard JSON-safe quotes
  if (/[\u201C\u201D\u2018\u2019]/.test(text)) {
    text = text
      .replace(/[\u201C\u201D]/g, '"')
      .replace(/[\u2018\u2019]/g, "'");
    appliedFixes.push('Tanda kutip miring diubah ke tanda kutip standar.');
  }

  // Protect LaTeX commands via negative lookbehind BEFORE JSON.parse
  let latexFixed = false;
  text = text.replace(LATEX_COMMAND_REGEX, () => {
    latexFixed = true;
    return '\\\\';
  });
  text = text.replace(LATEX_PUNCTUATION_REGEX, () => {
    latexFixed = true;
    return '\\\\';
  });
  if (latexFixed) {
    appliedFixes.push(
      'Penulisan rumus matematika/sains (LaTeX) diamankan otomatis agar tidak rusak.',
    );
  }

  // Remove trailing commas right before closing } or ]
  const trailingCommaRegex = /,\s*(?=[}\]])/g;
  if (trailingCommaRegex.test(text)) {
    text = text.replace(trailingCommaRegex, '');
    appliedFixes.push('Koma berlebih di akhir daftar dibersihkan.');
  }

  return {cleanedText: text, appliedFixes};
}

/**
 * Layer 3 Rescue Prompt (1-click copy for teachers to paste back into ChatGPT / Gemini).
 */
export function buildAiRepairPrompt(brokenSnippet?: string): string {
  const excerpt = brokenSnippet
    ? brokenSnippet.trim().slice(0, 600)
    : '';

  const baseLines = [
    'PERINTAH PERBAIKAN FORMAT JSON (SAPADIDIK PLAY - BLUEPRINT 3.1):',
    'Jawaban JSON sebelumnya tidak dapat dibaca sistem karena ada kesalahan format tanda kutip, koma, atau struktur kunci.',
    'Tolong perbaiki dan kirim ulang HANYA dalam format JSON murni yang valid dengan aturan ketat berikut:',
    '1. Dilarang menulis kata pengantar, penutup, atau catatan apa pun di luar blok JSON.',
    '2. Gunakan struktur akar: { "metadata": { "judul_paket", "jenjang", "fase", "kelas", "mapel", "bahasa" }, "soal": [ ... ] }.',
    '3. Semua simbol LaTeX di dalam teks wajib memakai double-backslash (contoh: "$\\\\frac{1}{2}$", "$3 \\\\times 4 = 12$", "$\\\\neq$").',
    '4. Untuk tipe "pilihan_ganda" biasa, pastikan nilai "kunci" sama persis karakter-per-karakter dengan salah satu elemen di array "opsi". Untuk PG Kompleks multi-centang, gunakan array "kunci_ganda" berisi >= 2 elemen unik yang cocok persis dengan "opsi" dan lebih sedikit dari total "opsi".',
    '5. Pastikan tidak ada koma gantung (trailing comma) sebelum tanda ] atau }.',
  ];

  if (excerpt) {
    baseLines.push(
      '',
      'Cuplikan teks yang perlu diperbaiki:',
      excerpt + (brokenSnippet && brokenSnippet.trim().length > 600 ? '\n...(terpotong)' : ''),
    );
  }

  return baseLines.join('\n');
}

/**
 * Full 3-Layer Auto-Sanitizer + Per-Item Schema Validator + Partial Save Engine.
 * Never exposes technical `SyntaxError` messages to teachers.
 */
export function sanitizeAndValidateAiJson(
  rawInput: string,
): SanitizeAndValidateResult {
  const trimmed = (rawInput ?? '').trim();

  if (!trimmed) {
    return {
      status: 'failed',
      metadata: createDefaultMetadata(),
      needsMetadataReview: true,
      validItems: [],
      skippedItems: [],
      totalInputItems: 0,
      appliedFixes: [],
      friendlyMessage:
        'Kolom masih kosong. Tempel hasil JSON dari AI Anda di sini terlebih dahulu.',
      repairPrompt: null,
    };
  }

  // Layer 1: Pre-parse sanitization
  const {cleanedText, appliedFixes} = sanitizeRawAiJsonText(trimmed);

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleanedText);
  } catch {
    // Layer 3: Friendly human-language fallback (zero SyntaxError jargon!)
    return {
      status: 'failed',
      metadata: createDefaultMetadata(),
      needsMetadataReview: true,
      validItems: [],
      skippedItems: [],
      totalInputItems: 0,
      appliedFixes,
      friendlyMessage:
        'Format teks dari AI belum rapi sehingga belum bisa dibaca otomatis. Jangan khawatir—klik tombol di bawah untuk menyalin perintah perbaikan, lalu tempel kembali ke ChatGPT atau Gemini Anda.',
      repairPrompt: buildAiRepairPrompt(trimmed),
    };
  }

  // Normalize root shape: supports standard { metadata, soal } OR raw array [...]
  let metadata = createDefaultMetadata();
  let needsMetadataReview = false;
  let rawItems: unknown[] = [];

  if (Array.isArray(parsed)) {
    rawItems = parsed;
    needsMetadataReview = true;
    appliedFixes.push(
      'AI mengirim daftar soal tanpa metadata; sistem membungkusnya otomatis. Lengkapi judul & fase sebelum menyimpan.',
    );
  } else if (typeof parsed === 'object' && parsed !== null) {
    const obj = parsed as Record<string, unknown>;
    const normalizedMeta = normalizePackMetadata(obj.metadata ?? obj.meta ?? obj);
    metadata = normalizedMeta.metadata;
    needsMetadataReview = normalizedMeta.incomplete;

    const candidateList =
      obj.soal ?? obj.items ?? obj.questions ?? obj.daftar_soal;
    if (Array.isArray(candidateList)) {
      rawItems = candidateList;
    } else if (typeof obj.tipe === 'string' && typeof obj.pertanyaan === 'string') {
      // Single question object pasted directly
      rawItems = [obj];
      needsMetadataReview = true;
      appliedFixes.push(
        'Terdeteksi 1 objek soal tunggal; dibungkus otomatis ke dalam paket.',
      );
    } else {
      return {
        status: 'failed',
        metadata,
        needsMetadataReview: true,
        validItems: [],
        skippedItems: [],
        totalInputItems: 0,
        appliedFixes,
        friendlyMessage:
          'Daftar soal tidak ditemukan pada teks yang ditempel. Pastikan hasil AI memuat daftar "soal" atau gunakan perintah perbaikan di bawah ini.',
        repairPrompt: buildAiRepairPrompt(trimmed),
      };
    }
  } else {
    return {
      status: 'failed',
      metadata: createDefaultMetadata(),
      needsMetadataReview: true,
      validItems: [],
      skippedItems: [],
      totalInputItems: 0,
      appliedFixes,
      friendlyMessage:
        'Teks yang ditempel bukan paket soal yang valid. Klik tombol perintah perbaikan agar AI mengirim ulang format yang sesuai.',
      repairPrompt: buildAiRepairPrompt(trimmed),
    };
  }

  if (rawItems.length === 0) {
    return {
      status: 'failed',
      metadata,
      needsMetadataReview: true,
      validItems: [],
      skippedItems: [],
      totalInputItems: 0,
      appliedFixes,
      friendlyMessage:
        'Daftar soal masih kosong (0 butir). Minta AI membuat minimal 1 butir soal.',
      repairPrompt: buildAiRepairPrompt(trimmed),
    };
  }

  // Layer 2: Per-item independent validation + Partial Save
  const validItems: UniversalQuestionItem[] = [];
  const skippedItems: SkippedItemReport[] = [];
  const usedIds = new Set<string>();

  rawItems.forEach((entry, index) => {
    const itemNumber = index + 1;
    const result = validateUniversalItem(entry, itemNumber);

    if (!result.valid) {
      skippedItems.push({itemNumber, reason: result.reason});
      return;
    }

    // Ensure unique IDs across items in the same pack
    let uniqueId = result.item.id;
    if (usedIds.has(uniqueId)) {
      uniqueId = `${uniqueId}-${itemNumber}`;
    }
    usedIds.add(uniqueId);
    validItems.push({...result.item, id: uniqueId});
  });

  if (validItems.length === 0) {
    return {
      status: 'failed',
      metadata,
      needsMetadataReview,
      validItems: [],
      skippedItems,
      totalInputItems: rawItems.length,
      appliedFixes,
      friendlyMessage: `Semua ${rawItems.length} butir soal belum memenuhi syarat struktur paket. Periksa ringkasan di bawah atau salin perintah perbaikan untuk AI.`,
      repairPrompt: buildAiRepairPrompt(trimmed),
    };
  }

  if (skippedItems.length > 0) {
    const skippedNumbers = skippedItems
      .map((item) => `No. ${item.itemNumber}`)
      .join(', ');
    return {
      status: 'partial',
      metadata,
      needsMetadataReview,
      validItems,
      skippedItems,
      totalInputItems: rawItems.length,
      appliedFixes,
      friendlyMessage: `${validItems.length} dari ${rawItems.length} soal berhasil dibaca dan siap disimpan. Soal ${skippedNumbers} dilewati karena struktur belum lengkap.`,
      repairPrompt: buildAiRepairPrompt(trimmed),
    };
  }

  return {
    status: 'success',
    metadata,
    needsMetadataReview,
    validItems,
    skippedItems: [],
    totalInputItems: rawItems.length,
    appliedFixes,
    friendlyMessage: `Mantap! Semua ${validItems.length} butir soal valid dan siap disimpan ke Bank Soal lokal.`,
    repairPrompt: null,
  };
}
