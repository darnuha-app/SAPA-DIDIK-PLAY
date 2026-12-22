import {
  PROMPT_CONTRACT_MAINTENANCE_NOTE,
  PROMPT_CONTRACT_VERSION,
} from '../questions/promptBuilder';

export const PROMPT_VAULT_CATEGORIES = [
  'game_sdk',
  'question_pack',
  'integration',
  'custom',
] as const;

export type PromptVaultCategory = (typeof PROMPT_VAULT_CATEGORIES)[number];

export const PROMPT_CATEGORY_LABELS: Record<PromptVaultCategory, string> = {
  game_sdk: 'Game SDK & Plugin',
  question_pack: 'Paket Soal & Audio',
  integration: 'Integrasi Cepat',
  custom: 'Kustom Admin',
};

export interface PromptVaultStoredRecord {
  id: string;
  title: string;
  category: PromptVaultCategory;
  summary: string;
  content: string;
  isSystem: boolean;
  sortOrder: number;
  updatedAt: string;
}

export interface PromptVaultItem extends PromptVaultStoredRecord {
  /** True when a built-in system prompt has been edited away from repo defaults */
  isModifiedFromDefault: boolean;
}

export interface PromptDraftInput {
  id?: string;
  title: string;
  category: PromptVaultCategory;
  summary: string;
  content: string;
}

/**
 * 3 Master Prompt Bawaan Sistem — 100% disusun dari path, tipe, dan komponen aktual repositori SapaDidik Play.
 */
export const BUILTIN_SYSTEM_PROMPTS: readonly PromptVaultStoredRecord[] = [
  {
    id: 'sdk_new_game_plugin',
    title: 'Master Prompt Pembuatan Game Plugin Baru (Untuk Tim / AI Luar)',
    category: 'game_sdk',
    summary:
      'Kontrak lengkap SapaDidik Game SDK (src/sdk), 6 tipe soal, AdaptiveBotEngine offline, Online Match Realtime, dan standar ergonomi IFP Blueprint 4.0.',
    isSystem: true,
    sortOrder: 10,
    updatedAt: '2026-01-01T00:00:00.000Z',
    content: `# MASTER PROMPT: BUAT GAME PLUGIN BARU SAPADIDIK PLAY

Anda adalah Senior Frontend Game Engineer yang sedang membangun 1 modul game edukasi baru untuk aplikasi **SapaDidik Play** (React + TypeScript + Tailwind CSS v4 + Offline-First PWA untuk layar sentuh IFP 65–86", laptop, dan HP).

## 1. ATURAN ISOLASI WAJIB (ZERO-DESTRUCTION)
- Buat SELURUH kode game hanya di dalam 1 folder baru: \`src/plugins/<slug-game-baru>/\` (contoh: \`src/plugins/kuis-jutaan/\`).
- **DILARANG** mengedit file apa pun di dalam \`src/core/*\`, \`src/shell/*\`, \`src/App.tsx\`, \`supabase/schema.sql\`, atau folder game lain seperti \`src/plugins/tug-of-war/*\`.
- **1 PINTU IMPOR RESMI:** Seluruh kontrak, renderer soal, audio, SFX, podium, konfeti, dan Bot AI WAJIB diimpor hanya dari \`../../sdk\` (barrel publik \`src/sdk/index.ts\`). Jangan mengimpor langsung dari \`../../core/*\`.
- Ikuti referensi folder starter resmi di \`src/plugins/_template/\`.

## 2. KONTRAK EKSPOR PLUGIN (\`src/plugins/<slug>/index.ts\`)
Ekspor 1 objek bertipe \`GamePluginDefinition\` dari \`../../sdk\`:
\`\`\`ts
import type { GamePluginDefinition } from '../../sdk';
import { NamaGameComponent } from './NamaGameComponent';

export const namaGamePlugin: GamePluginDefinition = {
  id: 'slug_game_unik', // huruf kecil, angka, _ atau - (2-64 karakter)
  name: 'Nama Singkat Game',
  description: 'Deskripsi singkat 1-2 kalimat manfaat edukatif game ini.',
  supportedPhases: ['A', 'B', 'C', 'D', 'E', 'F'], // minimal 1 Fase Kurikulum Merdeka
  supportedQuestionTypes: ['pilihan_ganda', 'boolean'], // minimal 1 dari 6 tipe soal resmi
  supportedPlayModes: ['solo', 'vs_bot'], // pilihan: 'solo' | 'vs_bot' | 'local_teams' | 'online_match'
  defaultPlayMode: 'solo',
  category: 'kuis', // 'diagnostik' | 'kuis' | 'eksplorasi' | 'kolaborasi'
  minTier: 'free', // 'free' | 'plus' | 'pro' | 'platinum'
  iconEmoji: '🎯',
  displayOrder: 20,
  isSandbox: false,
  component: NamaGameComponent,
};
\`\`\`

## 3. PROPS RESMI KOMPONEN GAME (\`GameStagePluginProps\`)
Komponen utama Anda dirender di dalam wrapper host \`IFPTeachingStage\` dan menerima props berikut:
- \`activePack: QuestionPackRecord | null\` — paket soal terpilih saat ini.
- \`childTouchZone: boolean\` — jika \`true\` (Fase A / Kelas 1–2 SD), posisikan tombol interaksi utama di zona bawah layar dan perbesar target sentuh (\`min-h-[68px]\` s/d \`72px\`).
- \`isOnline: boolean\` — status koneksi internet untuk graceful offline fallback.
- \`teacherProfile: LocalTeacherProfile\` — profil guru/pemain aktif.
- \`onDataMutated: () => Promise<void>\` — panggil setelah menyimpan skor sesi ke IndexedDB.
- \`companionSpeakerActive?: boolean\` & \`onCompanionAudioDispatch?\` — teruskan ke \`AudioSpeakerButton\`.
- \`availablePacks?: QuestionPackRecord[]\` & \`onSelectPack?: (packId: string) => void\` — gunakan untuk pemilih paket soal langsung di Lobby Game.
- \`onCreateNewPack?: () => void\` — **PENTING:** tampilkan tombol "Buat Paket Soal Baru" HANYA jika \`onCreateNewPack\` terdefinisi (untuk peran Siswa/Umum, prop ini sengaja \`undefined\`).
- \`onExitToHub?: () => void\` — teruskan ke \`onChangePack\` pada \`GameResultPodium\`.
- \`initialPlayMode?: PlayMode\` — mode bermain awal opsional.

## 4. DAFTAR EXPORT RESMI DI \`../../sdk\`
- **Data Soal & Skor Offline:** \`getQuestionItemsByPack(packId)\`, \`getPackWithUniversalItems(packId)\`, \`recordToUniversalItem(record)\`, \`isMultiSelectMcq(item)\`, \`saveSessionScore(record)\`, \`getSessionScoresByGame(gameId)\`, \`PHASE_LABELS\`, \`QUESTION_TYPES\`, \`QUESTION_TYPE_LABELS\`.
- **Renderer Wajib (Anti-Crash & Offline):**
  - \`MathTextRenderer\` — render teks & rumus KaTeX (\`$...$\` dan \`$$...$$\`) dengan fallback aman.
  - \`VisualMediaRenderer\` — visual 3 lapis (Emoji, SVG lokal \`/assets/svg/*.svg\`, URL eksternal auto-sembunyi saat offline).
  - \`AudioSpeakerButton\` & \`hybridAudioPlayer\` — audio 2 lapis (blob IndexedDB -> URL -> TTS \`id-ID\`) anti tumpang tindih saat rapid-tap.
- **Game Feel & Aksesibilitas:**
  - \`gameSfx\` (\`playClick\`, \`playCorrect\`, \`playWrong\`, \`playPullStep\`, \`playPodiumFanfare\`) — 0 KB Web Audio synth.
  - \`gameMotion\` (\`isReduced()\`, \`subscribe()\`) — hormati preferensi Kurangi Animasi.
  - \`GameResultPodium\` & \`GameConfettiCanvas\` — layar hasil seragam yang suportif & anti-mempermalukan siswa.
- **Lawan Komputer Offline (Bot AI — 0 Biaya API):**
  - \`BOT_PROFILES\`, \`BOT_DIFFICULTIES\`, \`generateBotDecision(question, context)\`, \`generateGenericBotDecision(input, context)\`, \`createBotThinkingTimeline(decision)\`, \`scheduleBotDecision(decision, callbacks)\` (WAJIB panggil \`cancel()\` saat unmount/ganti soal!).
- **Tanding Online Realtime (Private Room 6-Digit, Quick Match & Auto-Fallback Bot):**
  - \`createOnlineMatchSession(config)\` (\`createPrivateRoom\`, \`joinPrivateRoom\`, \`startQuickMatch\`, \`setReady\`, \`startMatch\`, \`submitAnswer\`, \`recordBotTurnResult\`, \`advanceRound\`, \`sendReaction\`, \`finishMatch\`, \`leave\`), \`resolveOnlineMatchWinner\`, \`CHILD_SAFE_REACTIONS\`, \`isValidRoomCode\`.
  - **ATURAN KEAMANAN ANAK:** Gunakan HANYA reaksi positif preset \`CHILD_SAFE_REACTIONS\` (**DILARANG** membuat chat teks bebas), dan selalu panggil \`session.leave()\` saat unmount. Jika \`startQuickMatch()\` beralih ke \`opponentKind === 'bot'\`, tampilkan badge Bot secara jujur (jangan menyamar sebagai manusia).

## 5. KONTRAK 6 TIPE SOAL UNIVERSAL (\`UniversalQuestionItem\`)
Setelah memanggil \`getQuestionItemsByPack(activePack.id)\` dan \`recordToUniversalItem\`, setiap item punya envelope seragam (\`id\`, \`tipe\`, \`pertanyaan\`, \`visual_type\`, \`visual_content\`, \`audio_type\`, \`audio_content\`, \`enable_tts\`, \`pembahasan\`) plus field khusus:
1. \`pilihan_ganda\`: \`opsi: string[]\`, \`kunci: string\`, opsional \`kunci_ganda?: string[]\` (PG Kompleks multi-centang; cek via \`isMultiSelectMcq(item)\` — game PG tunggal WAJIB melewati item ini secara aman)
2. \`boolean\`: \`kunci: string\`, \`label_benar: string\`, \`label_salah: string\`
3. \`pair\`: \`pasangan: Array<{ kiri: string; kanan: string }>\`
4. \`sequence\`: \`urutan: string[]\`
5. \`group\`: \`kategori: string[]\`, \`item_kategori: Array<{ teks: string; kategori: string }>\`
6. \`media_clue\`: \`jawaban: string\`, \`petunjuk: string[]\`

## 6. GUARDRAILS WAJIB BLUEPRINT 4.0
- **Ergonomi IFP:** Seluruh tombol jawaban & aksi utama minimal \`64×64 CSS px\` (\`min-h-[64px]\`), tanpa hover-only interaction, anti salah pencet (rapid-tap guard/lock saat feedback aktif).
- **Tanpa Tombol Keluar Duplikat:** \`IFPTeachingStage\` sudah menyediakan tombol \`Keluar\` (tahan 2 detik), \`Layar Penuh\`, dan \`Turunkan Tombol\` di header atas. JANGAN buat tombol keluar duplikat di dalam kanvas game.
- **Pedagogi Positif (Anti-Mempermalukan):** Tidak boleh ada suara buzzer kasar, ejekan, skor minus, atau tulisan "Kalah/Bodoh". Jawaban salah cukup ditandai hangat & suportif.
- **Tangguh Saat Paket Kosong & Offline:** Tampilkan pesan ramah jika paket kosong/tidak cocok tipe soalnya, dan pastikan seluruh gameplay berjalan 100% offline.
- **Unit Test Wajib:** Pisahkan logika inti (skor, giliran, kondisi menang) ke file murni \`engine.ts\` dan sertakan unit test \`engine.test.ts\` memakai \`node:test\` + \`node:assert/strict\`.

---
### IDE GAME YANG AKAN DIBANGUN:
[TULIS NAMA GAME, MEKANIK, MODE BERMAIN (SOLO / BOT / TIM), DAN TARGET JENJANG DI SINI]`,
  },
  {
    id: 'official_question_pack_audio',
    title: `Master Prompt Pengembangan Paket Soal Resmi & Audio (Kontrak Soal ${PROMPT_CONTRACT_VERSION})`,
    category: 'question_pack',
    summary:
      `Kontrak Soal ${PROMPT_CONTRACT_VERSION} — format JSON aktual 6 tipe soal SapaDidik termasuk dukungan resmi PG Kompleks multi-centang (kunci_ganda), metadata difficulty/hint, LaTeX KaTeX double-backslash, 14 ID SVG lokal, dan panduan audio/TTS.`,
    isSystem: true,
    sortOrder: 20,
    updatedAt: '2026-01-01T00:00:00.000Z',
    content: `# MASTER PROMPT: PENYUSUNAN PAKET SOAL RESMI SAPADIDIK PLAY (KONTRAK SOAL ${PROMPT_CONTRACT_VERSION})

Susun 1 paket soal edukatif berbahasa Indonesia yang siap diimpor langsung ke **Bank Soal / Kurasi Root Admin SapaDidik Play** tanpa error validasi (100% kompatibel dengan \`src/core/questions/universalSchema.ts\` & \`autoSanitizer.ts\`).

> **${PROMPT_CONTRACT_MAINTENANCE_NOTE}**

## 1. ATURAN OUTPUT JSON KETAT (KONTRAK SOAL ${PROMPT_CONTRACT_VERSION})
- Bungkus seluruh objek JSON valid di dalam **TEPAT 1 blok kode markdown berlabel \`\`\`json ... \`\`\`** tanpa teks pembuka/penutup di luar blok dan tanpa trailing comma (agar tombol Salin/Unduh di AI langsung rapi).
- **Aturan Rumus Matematika/IPA (KaTeX):**
  - Gunakan \`$...$\` untuk rumus sebaris dan \`$$...$$\` untuk rumus blok.
  - **WAJIB double backslash (\`\\\\\`)** untuk setiap perintah LaTeX di dalam string JSON agar tidak rusak saat di-parse:
    - BENAR: \`"Berapakah hasil dari $\\\\frac{1}{2} + \\\\frac{1}{4}$?"\`
    - SALAH: \`"Berapakah hasil dari $\\frac{1}{2}$?"\`

## 2. STRUKTUR WAJIB (\`UniversalQuestionPackPayload\`)
\`\`\`json
{
  "metadata": {
    "judul_paket": "Judul Paket Singkat & Jelas",
    "jenjang": "SD",
    "fase": "B",
    "kelas": "3-4",
    "mapel": "Matematika",
    "bahasa": "id-ID"
  },
  "soal": []
}
\`\`\`
Nilai valid:
- \`jenjang\`: \`"SD"\` | \`"SMP"\` | \`"SMA"\`
- \`fase\`: \`"A"\` (Kelas 1-2 SD), \`"B"\` (3-4 SD), \`"C"\` (5-6 SD), \`"D"\` (7-9 SMP), \`"E"\` (10 SMA), \`"F"\` (11-12 SMA).

## 3. SKEMA PERSIS 6 TIPE SOAL DASAR (\`src/core/questions/universalSchema.ts\`)
Setiap item di dalam array \`soal\` WAJIB memiliki field dasar:
\`id\`, \`tipe\`, \`pertanyaan\`, \`visual_type\` (\`"none" | "emoji" | "svg" | "url"\`), \`visual_content\`, \`audio_type\` (\`"none" | "tts" | "blob" | "url"\`), \`audio_content\`, \`enable_tts\` (\`boolean\`), \`pembahasan\`.
Field opsional yang didukung Game Engine (misal Puncak Juara Ilmu & simulasi TKA):
- \`difficulty\`: \`"easy" | "medium" | "hard"\`
- \`hint\`: petunjuk singkat 1 kalimat tanpa membocorkan kunci jawaban.
- \`kunci_ganda\` *(khusus \`pilihan_ganda\` Kompleks multi-centang)*: hanya gunakan jika diminta PG Kompleks multi-centang (array \`>= 2\` string unik yang cocok persis dengan \`opsi\` dan lebih sedikit dari total \`opsi\`); untuk PG biasa tetap gunakan \`kunci\` tunggal.

1. **\`pilihan_ganda\`** (minimal 2 opsi; PG biasa gunakan \`kunci\` tunggal yang persis sama dengan salah satu isi \`opsi\`; PG Kompleks multi-centang gunakan \`kunci_ganda\` array \`>= 2\` elemen unik cocok persis dengan \`opsi\` & \`< opsi.length\`):
   - PG Biasa: \`{ "id": "q1", "tipe": "pilihan_ganda", "pertanyaan": "...", "opsi": ["A", "B", "C", "D"], "kunci": "A", "difficulty": "easy", "hint": "Petunjuk singkat...", "visual_type": "emoji", "visual_content": "🍎", "audio_type": "tts", "audio_content": "", "enable_tts": true, "pembahasan": "..." }\`
   - PG Kompleks (Multi-Centang TKA): \`{ "id": "q1k", "tipe": "pilihan_ganda", "pertanyaan": "Pilih SEMUA bilangan prima:", "opsi": ["2", "4", "5", "9"], "kunci": "2", "kunci_ganda": ["2", "5"], "difficulty": "medium", "hint": "...", ... }\`
2. **\`boolean\`** (\`kunci\` WAJIB persis sama dengan \`label_benar\` atau \`label_salah\`):
   \`{ "id": "q2", "tipe": "boolean", "pertanyaan": "...", "label_benar": "Benar", "label_salah": "Salah", "kunci": "Benar", "difficulty": "easy", "hint": "...", ... }\`
3. **\`pair\`** (minimal 2 pasangan; sisi \`kiri\` unik):
   \`{ "id": "q3", "tipe": "pair", "pertanyaan": "...", "pasangan": [{ "kiri": "Jawa Barat", "kanan": "Bandung" }, { "kiri": "Jawa Timur", "kanan": "Surabaya" }], ... }\`
4. **\`sequence\`** (minimal 2 langkah berurutan dari awal ke akhir):
   \`{ "id": "q4", "tipe": "sequence", "pertanyaan": "...", "urutan": ["Telur", "Ulat", "Kepompong", "Kupu-kupu"], ... }\`
5. **\`group\`** (minimal 2 kategori & minimal 2 item; \`kategori\` pada setiap item WAJIB terdaftar di array \`kategori\`):
   \`{ "id": "q5", "tipe": "group", "pertanyaan": "...", "kategori": ["Herbivora", "Karnivora"], "item_kategori": [{ "teks": "Sapi", "kategori": "Herbivora" }, { "teks": "Harimau", "kategori": "Karnivora" }], ... }\`
6. **\`media_clue\`** (wajib punya \`jawaban\` dan minimal 1 \`petunjuk\` atau visual):
   \`{ "id": "q6", "tipe": "media_clue", "pertanyaan": "...", "jawaban": "Garuda", "petunjuk": ["Burung nasional Indonesia", "Memiliki sayap lebar"], ... }\`

## 4. PANDUAN VISUAL 3 LAPIS & AUDIO OFFLINE
- **Fase A (Kelas 1–2 SD / PAUD):** Prioritaskan \`visual_type: "emoji"\` atau \`"svg"\` lokal, kalimat singkat, serta \`audio_type: "tts"\` + \`enable_tts: true\`.
- **Daftar 14 ID SVG Lokal Pre-Cached (\`visual_type: "svg"\`, 100% offline):**
  - Geometri: \`circle\`, \`square\`, \`triangle\`, \`star\`, \`hexagon\`, \`trapezoid\`
  - Pecahan: \`fraction-half\`, \`fraction-third\`, \`fraction-quarter\`, \`fraction-three-quarters\`
  - Waktu & Sains: \`clock-3\`, \`clock-9-30\`, \`balance-scale\`, \`compass-rose\`
- **Rekaman Suara Resmi (Opsional saat kurasi di Bank Soal):** Gunakan file \`.mp3\` / \`.ogg\` / \`.m4a\` maksimal **500 KB** per butir soal agar ringan di perangkat sekolah.
- **Catatan Distribusi Root Admin:** Setelah diimpor & disinkronkan, atur \`audience_scope\` (\`teachers_only\` atau \`public_all\` untuk Siswa/Umum) serta \`min_tier\` (\`free\` / \`plus\` / \`pro\` / \`platinum\`) di tab **Kurasi Soal**.

---
### SPESIFIKASI PAKET SOAL YANG DIMINTA:
- Mapel & Topik: [ISI DI SINI]
- Jenjang / Fase / Kelas: [ISI DI SINI]
- Jumlah & Tipe Soal: [ISI DI SINI]`,
  },
  {
    id: 'fast_github_integration',
    title: 'Prompt Integrasi Cepat (Hemat Token untuk AI Studio Utama)',
    category: 'integration',
    summary:
      'Template ringkas untuk mendaftarkan folder plugin baru dari GitHub ke Plugin Registry lalu menjalankan Contract Guard & seluruh unit test.',
    isSystem: true,
    sortOrder: 30,
    updatedAt: '2026-01-01T00:00:00.000Z',
    content: `# PROMPT INTEGRASI CEPAT GAME PLUGIN BARU (HEMAT TOKEN)

Folder plugin game baru sudah masuk ke repositori di: \`src/plugins/[NAMA_FOLDER_PLUGIN]/\`.

Lakukan langkah integrasi **atomik & non-destruktif** berikut saja:
1. Baca \`src/plugins/[NAMA_FOLDER_PLUGIN]/index.ts\` dan pastikan komponennya hanya mengimpor utilitas Core dari \`../../sdk\` (jika ada impor liar ke \`../../core/*\`, perbaiki hanya di dalam folder plugin tersebut).
2. Daftarkan **1 baris** plugin tersebut di \`src/plugins/index.ts\` lewat \`gamePluginRegistry.register(...)\`.
3. **DILARANG** mengubah \`src/plugins/tug-of-war/*\`, \`src/core/*\`, Auth/RLS Supabase, IndexedDB, maupun tampilan Beranda/Dashboard yang sudah ada.
4. Jalankan verifikasi penuh:
   - \`find src -name '*.test.ts' -print0 | xargs -0 npx --yes tsx --test\` (pastikan \`pluginContractGuard.test.ts\` dan seluruh unit test lama & baru **100% PASS**).
   - \`tsc --noEmit\` (0 error) dan \`npm run build\` (sukses).
5. Cek singkat di browser bahwa kartu game baru muncul rapi di Beranda tanpa merusak filter jenjang/lisensi maupun game sebelumnya, lalu laporkan hasil secara ringkas.`,
  },
];

export function isPromptVaultCategory(
  value: unknown,
): value is PromptVaultCategory {
  return (
    typeof value === 'string' &&
    (PROMPT_VAULT_CATEGORIES as readonly string[]).includes(value)
  );
}

export function sanitizePromptSlug(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
  return cleaned.length >= 2 ? cleaned : 'prompt_kustom';
}

export function createCustomPromptId(
  title: string,
  existingIds: ReadonlySet<string>,
  nowMs = Date.now(),
): string {
  const base = `custom_${sanitizePromptSlug(title)}`;
  if (!existingIds.has(base)) {
    return base;
  }
  const suffix = nowMs.toString(36).slice(-5);
  const candidate = `${base.slice(0, 56)}_${suffix}`;
  if (!existingIds.has(candidate)) {
    return candidate;
  }
  let counter = 2;
  while (existingIds.has(`${base.slice(0, 56)}_${counter}`)) {
    counter += 1;
  }
  return `${base.slice(0, 56)}_${counter}`;
}

export function validatePromptDraft(draft: PromptDraftInput): {
  valid: boolean;
  error?: string;
  normalized?: {
    title: string;
    category: PromptVaultCategory;
    summary: string;
    content: string;
  };
} {
  const title = draft.title.trim();
  const summary = draft.summary.trim();
  const content = draft.content.replace(/\r\n/g, '\n');

  if (title.length < 3 || title.length > 160) {
    return {
      valid: false,
      error: 'Judul prompt wajib diisi (minimal 3 dan maksimal 160 karakter).',
    };
  }
  if (content.trim().length < 10) {
    return {
      valid: false,
      error: 'Isi prompt minimal 10 karakter agar siap disalin.',
    };
  }
  if (summary.length > 260) {
    return {
      valid: false,
      error: 'Ringkasan prompt maksimal 260 karakter.',
    };
  }

  return {
    valid: true,
    normalized: {
      title,
      category: isPromptVaultCategory(draft.category)
        ? draft.category
        : 'custom',
      summary,
      content,
    },
  };
}

export function getBuiltinSystemPromptById(
  id: string,
): PromptVaultStoredRecord | null {
  return BUILTIN_SYSTEM_PROMPTS.find((item) => item.id === id) ?? null;
}

/**
 * Merges persisted DB/IndexedDB prompt records with built-in repo system defaults.
 * - Always guarantees all 3 built-in system prompts exist (even if DB is empty or offline).
 * - Flags any edited system prompt with `isModifiedFromDefault: true` so 1-click Reset works cleanly.
 * - Appends all custom Root Admin prompts sorted by sortOrder & updatedAt.
 */
export function mergePromptVaultWithDefaults(
  storedRecords: readonly PromptVaultStoredRecord[],
): PromptVaultItem[] {
  const storedById = new Map<string, PromptVaultStoredRecord>();
  for (const rec of storedRecords) {
    if (rec && typeof rec.id === 'string' && rec.id.trim()) {
      storedById.set(rec.id.trim(), rec);
    }
  }

  const result: PromptVaultItem[] = [];
  const builtinIds = new Set<string>();

  for (const builtin of BUILTIN_SYSTEM_PROMPTS) {
    builtinIds.add(builtin.id);
    const override = storedById.get(builtin.id);
    if (override) {
      const isModified =
        override.title.trim() !== builtin.title.trim() ||
        override.summary.trim() !== builtin.summary.trim() ||
        override.content.trim() !== builtin.content.trim();
      result.push({
        ...builtin,
        title: override.title.trim() || builtin.title,
        summary: override.summary.trim(),
        content: override.content.trim() ? override.content : builtin.content,
        category: isPromptVaultCategory(override.category)
          ? override.category
          : builtin.category,
        updatedAt: override.updatedAt || builtin.updatedAt,
        isSystem: true,
        isModifiedFromDefault: isModified,
      });
    } else {
      result.push({
        ...builtin,
        isModifiedFromDefault: false,
      });
    }
  }

  const customs: PromptVaultItem[] = [];
  for (const rec of storedRecords) {
    if (!rec || !rec.id || builtinIds.has(rec.id)) continue;
    customs.push({
      id: rec.id,
      title: rec.title,
      category: isPromptVaultCategory(rec.category) ? rec.category : 'custom',
      summary: rec.summary ?? '',
      content: rec.content,
      isSystem: false,
      sortOrder: typeof rec.sortOrder === 'number' ? rec.sortOrder : 100,
      updatedAt: rec.updatedAt || new Date().toISOString(),
      isModifiedFromDefault: false,
    });
  }

  customs.sort((a, b) => {
    if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
    return b.updatedAt.localeCompare(a.updatedAt);
  });

  return [...result, ...customs];
}

export function applyPromptSave(
  currentStored: readonly PromptVaultStoredRecord[],
  draft: PromptDraftInput,
  nowIso = new Date().toISOString(),
): {
  ok: boolean;
  error?: string;
  saved?: PromptVaultStoredRecord;
  nextStored?: PromptVaultStoredRecord[];
} {
  const validation = validatePromptDraft(draft);
  if (!validation.valid || !validation.normalized) {
    return {ok: false, error: validation.error};
  }

  const existingIds = new Set<string>([
    ...BUILTIN_SYSTEM_PROMPTS.map((p) => p.id),
    ...currentStored.map((p) => p.id),
  ]);

  const builtinMatch = draft.id ? getBuiltinSystemPromptById(draft.id) : null;
  const targetId = draft.id?.trim()
    ? draft.id.trim()
    : createCustomPromptId(validation.normalized.title, existingIds);

  const existingCustom = currentStored.find((p) => p.id === targetId);
  const nextRecord: PromptVaultStoredRecord = {
    id: targetId,
    title: validation.normalized.title,
    category: builtinMatch
      ? builtinMatch.category
      : validation.normalized.category,
    summary: validation.normalized.summary,
    content: validation.normalized.content,
    isSystem: Boolean(builtinMatch),
    sortOrder: builtinMatch
      ? builtinMatch.sortOrder
      : (existingCustom?.sortOrder ?? 100),
    updatedAt: nowIso,
  };

  const filtered = currentStored.filter((p) => p.id !== targetId);
  return {
    ok: true,
    saved: nextRecord,
    nextStored: [...filtered, nextRecord],
  };
}

/**
 * 1-Click Reset ke Bawaan Repo: removes any admin override for a system prompt
 * so it immediately reverts to the clean canonical version in BUILTIN_SYSTEM_PROMPTS.
 */
export function resetSystemPromptToDefault(
  currentStored: readonly PromptVaultStoredRecord[],
  systemPromptId: string,
): {
  ok: boolean;
  error?: string;
  restored?: PromptVaultStoredRecord;
  nextStored?: PromptVaultStoredRecord[];
} {
  const builtin = getBuiltinSystemPromptById(systemPromptId);
  if (!builtin) {
    return {
      ok: false,
      error: 'Prompt ini bukan prompt bawaan sistem sehingga tidak memiliki versi default repo.',
    };
  }

  return {
    ok: true,
    restored: builtin,
    nextStored: currentStored.filter((item) => item.id !== systemPromptId),
  };
}

/**
 * Deletes a custom Root Admin prompt while strictly blocking deletion of built-in system prompts.
 */
export function removeCustomPrompt(
  currentStored: readonly PromptVaultStoredRecord[],
  promptId: string,
): {
  ok: boolean;
  error?: string;
  nextStored?: PromptVaultStoredRecord[];
} {
  if (getBuiltinSystemPromptById(promptId)) {
    return {
      ok: false,
      error:
        'Prompt bawaan sistem tidak dapat dihapus. Gunakan tombol "Reset ke Bawaan Repo" untuk mengembalikannya.',
    };
  }

  return {
    ok: true,
    nextStored: currentStored.filter((item) => item.id !== promptId),
  };
}

export function countPromptMetrics(content: string): {
  chars: number;
  words: number;
  lines: number;
} {
  const trimmed = content.trim();
  if (!trimmed) return {chars: 0, words: 0, lines: 0};
  return {
    chars: content.length,
    words: trimmed.split(/\s+/).filter(Boolean).length,
    lines: content.split('\n').length,
  };
}
