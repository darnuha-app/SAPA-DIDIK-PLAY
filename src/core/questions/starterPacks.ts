import {
  PACK_SCHEMA_VERSION,
  type QuestionItemRecord,
  type QuestionPackRecord,
} from '../storage/schema';
import {
  extractSupportedTypes,
  universalItemToRecord,
  type UniversalQuestionItem,
} from './universalSchema';

export interface BundledStarterPackDefinition {
  pack: QuestionPackRecord;
  items: QuestionItemRecord[];
}

const SEED_TIMESTAMP = 1738368000000;

function buildBundledPack(
  meta: Omit<
    QuestionPackRecord,
    'schemaVersion' | 'source' | 'supportedTypes' | 'itemCount' | 'createdAt' | 'updatedAt'
  >,
  rawItems: UniversalQuestionItem[],
): BundledStarterPackDefinition {
  const items = rawItems.map((item, idx) =>
    universalItemToRecord(item, meta.id, idx + 1, SEED_TIMESTAMP),
  );
  const pack: QuestionPackRecord = {
    ...meta,
    schemaVersion: PACK_SCHEMA_VERSION,
    source: 'bundled',
    supportedTypes: extractSupportedTypes(rawItems),
    itemCount: items.length,
    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  };
  return {pack, items};
}

/**
 * 3 Bundled SD Starter Packs (Fase A, Fase B, Fase C) spanning all 6 base question types,
 * Emoji + TTS-ready metadata for Fase A, and raw LaTeX examples for Fase B & C.
 * Protected via source: 'bundled' (read-only until duplicated into user_custom).
 */
export const BUNDLED_STARTER_PACKS: BundledStarterPackDefinition[] = [
  // 1. SD Fase A (Kelas 1–2): Pilihan Ganda + Pair + Media Clue (Emoji & TTS aktif)
  buildBundledPack(
    {
      id: 'bundled-sd-fase-a-hitung-bangun',
      title: 'Berhitung & Mengenal Benda (Fase A)',
      level: 'SD',
      phase: 'A',
      kelas: '1-2',
      subject: 'Matematika',
      bahasa: 'id-ID',
    },
    [
      {
        id: 'bundled-fa-1',
        tipe: 'pilihan_ganda',
        pertanyaan: 'Ibu membeli $3$ apel merah dan $4$ apel hijau. Berapa jumlah semua apel Ibu?',
        visual_type: 'emoji',
        visual_content: '🍎🍏',
        audio_type: 'tts',
        audio_content: '',
        enable_tts: true,
        opsi: ['6 apel', '7 apel', '8 apel'],
        kunci: '7 apel',
        pembahasan: 'Hitung maju dari $3$ ditambah $4$: $3 + 4 = 7$ apel.',
      },
      {
        id: 'bundled-fa-2',
        tipe: 'pair',
        pertanyaan: 'Pasangkan bangun datar dengan jumlah sisinya yang benar.',
        visual_type: 'emoji',
        visual_content: '🔺🟦⭕',
        audio_type: 'tts',
        audio_content: '',
        enable_tts: true,
        pasangan: [
          {kiri: 'Segitiga', kanan: '3 sisi lurus'},
          {kiri: 'Persegi', kanan: '4 sisi sama panjang'},
          {kiri: 'Lingkaran', kanan: '1 sisi lengkung'},
        ],
        pembahasan: 'Segitiga punya 3 sisi, persegi punya 4 sisi, dan lingkaran melengkung.',
      },
      {
        id: 'bundled-fa-3',
        tipe: 'media_clue',
        pertanyaan: 'Amati ikon bentuk berikut lalu tebak nama bangun datarnya!',
        visual_type: 'svg',
        visual_content: '/assets/svg/hexagon.svg',
        audio_type: 'tts',
        audio_content: '',
        enable_tts: true,
        jawaban: 'Segi Enam',
        petunjuk: [
          'Memiliki 6 sisi lurus yang sama panjang.',
          'Bentuknya mirip sarang lebah madu.',
        ],
        pembahasan: 'Bangun datar dengan 6 sisi disebut segi enam (heksagon).',
      },
    ],
  ),

  // 2. SD Fase B (Kelas 3–4): Pilihan Ganda + Sequence + Boolean (LaTeX pecahan & perkalian)
  buildBundledPack(
    {
      id: 'bundled-sd-fase-b-pecahan-siklus',
      title: 'Perkalian, Pecahan & Siklus Air (Fase B)',
      level: 'SD',
      phase: 'B',
      kelas: '3-4',
      subject: 'Matematika & IPAS',
      bahasa: 'id-ID',
    },
    [
      {
        id: 'bundled-fb-1',
        tipe: 'pilihan_ganda',
        pertanyaan: 'Hasil dari operasi perkalian $6 \\times 7$ adalah...',
        visual_type: 'emoji',
        visual_content: '🧮',
        audio_type: 'tts',
        audio_content: '',
        enable_tts: false,
        opsi: ['36', '42', '48', '49'],
        kunci: '42',
        pembahasan: 'Perkalian $6 \\times 7 = 42$.',
      },
      {
        id: 'bundled-fb-2',
        tipe: 'sequence',
        pertanyaan: 'Urutkan tahapan siklus air dari penguapan sampai turun ke bumi.',
        visual_type: 'emoji',
        visual_content: '🌊☁️🌧️',
        audio_type: 'none',
        audio_content: '',
        enable_tts: false,
        urutan: [
          'Evaporasi (Air menguap terkena panas matahari)',
          'Kondensasi (Uap air mengembun membentuk awan)',
          'Presipitasi (Air turun sebagai hujan)',
          'Infiltrasi (Air meresap kembali ke tanah)',
        ],
        pembahasan: 'Siklus air berlangsung terus-menerus dari evaporasi hingga infiltrasi.',
      },
      {
        id: 'bundled-fb-3',
        tipe: 'boolean',
        pertanyaan: 'Pecahan $\\frac{1}{2}$ lebih besar nilainya dibandingkan pecahan $\\frac{1}{4}$.',
        visual_type: 'emoji',
        visual_content: '🍕',
        audio_type: 'none',
        audio_content: '',
        enable_tts: false,
        label_benar: 'Benar',
        label_salah: 'Salah',
        kunci: 'Benar',
        pembahasan: 'Karena pembilang sama ($1$) dan penyebut $2 < 4$, maka $\\frac{1}{2} > \\frac{1}{4}$.',
      },
    ],
  ),

  // 3. SD Fase C (Kelas 5–6): Group + Pilihan Ganda + Boolean (LaTeX luas & klasifikasi)
  buildBundledPack(
    {
      id: 'bundled-sd-fase-c-sains-geometri',
      title: 'Klasifikasi Zat & Luas Bangun (Fase C)',
      level: 'SD',
      phase: 'C',
      kelas: '5-6',
      subject: 'IPAS & Matematika',
      bahasa: 'id-ID',
    },
    [
      {
        id: 'bundled-fc-1',
        tipe: 'group',
        pertanyaan: 'Kelompokkan contoh berikut ke dalam Perubahan Fisika atau Perubahan Kimia.',
        visual_type: 'emoji',
        visual_content: '🧪',
        audio_type: 'none',
        audio_content: '',
        enable_tts: false,
        kategori: ['Perubahan Fisika', 'Perubahan Kimia'],
        item_kategori: [
          {teks: 'Es batu mencair', kategori: 'Perubahan Fisika'},
          {teks: 'Kertas dibakar menjadi abu', kategori: 'Perubahan Kimia'},
          {teks: 'Air mendidih menjadi uap', kategori: 'Perubahan Fisika'},
          {teks: 'Besi berkarat terkena udara lembap', kategori: 'Perubahan Kimia'},
        ],
        pembahasan: 'Perubahan fisika tidak menghasilkan zat baru, sedangkan perubahan kimia menghasilkan zat baru.',
      },
      {
        id: 'bundled-fc-2',
        tipe: 'pilihan_ganda',
        pertanyaan: 'Sebuah segitiga memiliki alas $a = 10\\ \\text{cm}$ dan tinggi $t = 8\\ \\text{cm}$. Luas segitiga tersebut dengan rumus $L = \\frac{1}{2} \\times a \\times t$ adalah...',
        visual_type: 'svg',
        visual_content: '/assets/svg/triangle.svg',
        audio_type: 'none',
        audio_content: '',
        enable_tts: false,
        opsi: ['$30\\ \\text{cm}^2$', '$40\\ \\text{cm}^2$', '$80\\ \\text{cm}^2$', '$18\\ \\text{cm}^2$'],
        kunci: '$40\\ \\text{cm}^2$',
        pembahasan: '$L = \\frac{1}{2} \\times 10 \\times 8 = 40\\ \\text{cm}^2$.',
      },
      {
        id: 'bundled-fc-3',
        tipe: 'boolean',
        pertanyaan: 'Hasil dari $\\frac{2}{3} + \\frac{1}{6}$ adalah $\\frac{3}{9}$, sehingga $\\frac{2}{3} + \\frac{1}{6} \\neq \\frac{5}{6}$.',
        visual_type: 'none',
        visual_content: '',
        audio_type: 'none',
        audio_content: '',
        enable_tts: false,
        label_benar: 'Benar',
        label_salah: 'Salah',
        kunci: 'Salah',
        pembahasan: 'Samakan penyebut menjadi $6$: $\\frac{4}{6} + \\frac{1}{6} = \\frac{5}{6}$, sehingga pernyataan tersebut salah.',
      },
    ],
  ),
];
