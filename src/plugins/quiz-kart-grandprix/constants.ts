import type {EducationPhase} from '../../sdk';
import type {
  BiomeDefinition,
  BiomeId,
  GrandPrixConfig,
  GrandPrixQuestion,
  GrandPrixTooltipId,
  KartDefinition,
  KartId,
  NitroTier,
  RaceTempoId,
  SprintObstacleKind,
  SprintPowerUpKind,
  TeamColorDefinition,
  TeamColorId,
} from './types';

export const QUIZ_KART_GAME_ID = 'quiz_kart_grandprix';
export const QUIZ_KART_GAME_TITLE = 'Grand Prix Sirkuit Pintar!';

export const VIRTUAL_CANVAS_WIDTH = 1280;
export const VIRTUAL_CANVAS_HEIGHT = 720;
export const MAX_RENDER_DPR = 2;
export const MAX_FRAME_DT_SEC = 0.05;

export const COUNTDOWN_STEP_MS = 850;
export const SPRINT_DURATION_MS = 2800;
export const RAPID_TAP_LOCK_MS = 300;
export const REACTION_BUBBLE_DURATION_MS = 2200;
export const STANDARD_SECTOR_TIMER_MS = 15000;
export const READING_FRIENDLY_SECTOR_TIMER_MS = 25000;
export const ONLINE_SECTOR_TIMEOUT_MS = 15000;
export const DEFAULT_SECTOR_COUNT = 8;
export const MAX_HEARTS = 3;

export const NITRO_THRESHOLDS_MS: Record<
  RaceTempoId,
  {readonly superNitroMaxMs: number; readonly turboMaxMs: number}
> = {
  standard: {
    superNitroMaxMs: 3000,
    turboMaxMs: 7000,
  },
  reading_friendly: {
    superNitroMaxMs: 6000,
    turboMaxMs: 11000,
  },
};

export const NITRO_REWARDS: Record<
  NitroTier,
  {
    readonly meters: number;
    readonly points: number;
    readonly label: string;
    readonly shortLabel: string;
    readonly accentHex: string;
  }
> = {
  super_nitro: {
    meters: 200,
    points: 150,
    label: 'SUPER NITRO!',
    shortLabel: 'Super Nitro',
    accentHex: '#06B6D4',
  },
  turbo: {
    meters: 150,
    points: 120,
    label: 'TURBO BOOST!',
    shortLabel: 'Turbo',
    accentHex: '#F97316',
  },
  cruise: {
    meters: 110,
    points: 100,
    label: 'MELAJU MANTAP!',
    shortLabel: 'Melaju',
    accentHex: '#22C55E',
  },
  slip: {
    meters: 40,
    points: 0,
    label: 'BAN SLIP! TETAP MAJU',
    shortLabel: 'Ban Slip',
    accentHex: '#F59E0B',
  },
};

export const COMBO_STEP_METERS = 20;
export const COMBO_MAX_METERS = 60;
export const COMBO_STEP_POINTS = 25;
export const COMBO_MAX_POINTS = 75;

export const PODIUM_BONUS_BY_RANK: Readonly<Record<number, number>> = {
  1: 200,
  2: 100,
  3: 50,
  4: 50,
};

export const ITEM_EFFECT_CONFIG: Record<
  SprintPowerUpKind,
  {
    readonly assetKey: 'itemStarCoin' | 'itemNitroBoost' | 'itemShield' | 'itemMagnet';
    readonly label: string;
    readonly bonusMeters: number;
    readonly bonusPoints: number;
    readonly coinValue: number;
  }
> = {
  star_coin: {
    assetKey: 'itemStarCoin',
    label: 'Koin Bintang',
    bonusMeters: 10,
    bonusPoints: 35,
    coinValue: 1,
  },
  nitro_boost: {
    assetKey: 'itemNitroBoost',
    label: 'Tabung Nitro',
    bonusMeters: 45,
    bonusPoints: 50,
    coinValue: 0,
  },
  shield: {
    assetKey: 'itemShield',
    label: 'Perisai Sasis',
    bonusMeters: 15,
    bonusPoints: 30,
    coinValue: 0,
  },
  magnet: {
    assetKey: 'itemMagnet',
    label: 'Magnet Koin',
    bonusMeters: 15,
    bonusPoints: 30,
    coinValue: 0,
  },
};

export const OBSTACLE_EFFECT_CONFIG: Record<
  SprintObstacleKind,
  {
    readonly assetKey: 'obsTrafficCone' | 'obsBarrier' | 'obsOilSlick';
    readonly label: string;
    readonly speedPenaltyMeters: number;
    readonly slipSec: number;
    readonly losesHeart: boolean;
  }
> = {
  traffic_cone: {
    assetKey: 'obsTrafficCone',
    label: 'Kerucut Lintasan',
    speedPenaltyMeters: 18,
    slipSec: 0.45,
    losesHeart: false,
  },
  barrier: {
    assetKey: 'obsBarrier',
    label: 'Barikade',
    speedPenaltyMeters: 30,
    slipSec: 0.65,
    losesHeart: true,
  },
  oil_slick: {
    assetKey: 'obsOilSlick',
    label: 'Genangan Oli',
    speedPenaltyMeters: 22,
    slipSec: 0.75,
    losesHeart: false,
  },
};

export const KART_IDS: readonly KartId[] = ['formula', 'buggy', 'scooter'];

export const KARTS: Record<KartId, KartDefinition> = {
  formula: {
    id: 'formula',
    name: 'Formula Turbo',
    shortName: 'Formula',
    tagline: 'Aerodinamis & gesit di tikungan cepat',
    heroAsset: 'kartFormulaHero',
    rearAsset: 'kartFormulaRear',
    accentHex: '#EF4444',
    badgeBgHex: '#FEE2E2',
  },
  buggy: {
    id: 'buggy',
    name: 'Buggy Reli',
    shortName: 'Buggy',
    tagline: 'Tangguh, stabil, & penuh gaya off-road',
    heroAsset: 'kartBuggyHero',
    rearAsset: 'kartBuggyRear',
    accentHex: '#F59E0B',
    badgeBgHex: '#FEF3C7',
  },
  scooter: {
    id: 'scooter',
    name: 'Skuter Kilat',
    shortName: 'Skuter',
    tagline: 'Lincah, ringan, & lihai menyalip lawan',
    heroAsset: 'kartScooterHero',
    rearAsset: 'kartScooterRear',
    accentHex: '#2563EB',
    badgeBgHex: '#DBEAFE',
  },
};

export const BIOME_IDS: readonly BiomeId[] = ['beach', 'neon', 'rainbow'];

export const BIOMES: Record<BiomeId, BiomeDefinition> = {
  beach: {
    id: 'beach',
    name: 'Pantai Tropis',
    shortName: 'Pantai',
    description: 'Sirkuit cerah tepi laut dengan pohon kelapa & payung pantai',
    skyAsset: 'bgBeachSky',
    tallPropAsset: 'propPalmTree',
    lowPropAsset: 'propBeachUmbrella',
    skyFallbackTop: '#38BDF8',
    skyFallbackBottom: '#BAE6FD',
    groundLightHex: '#FDE68A',
    groundDarkHex: '#FCD34D',
    roadLightHex: '#475569',
    roadDarkHex: '#334155',
    rumblePrimaryHex: '#EF4444',
    rumbleSecondaryHex: '#FFFFFF',
    laneStripeHex: '#F8FAFC',
    curveIntensity: 1.0,
    accentHex: '#0EA5E9',
  },
  neon: {
    id: 'neon',
    name: 'Kota Neon Malam',
    shortName: 'Kota Neon',
    description: 'Lintasan futuristik malam hari dengan lampu neon & gerbang holo',
    skyAsset: 'bgNeonSky',
    tallPropAsset: 'propNeonLamp',
    lowPropAsset: 'propHoloArch',
    skyFallbackTop: '#0F172A',
    skyFallbackBottom: '#312E81',
    groundLightHex: '#1E1B4B',
    groundDarkHex: '#17153B',
    roadLightHex: '#334155',
    roadDarkHex: '#1E293B',
    rumblePrimaryHex: '#06B6D4',
    rumbleSecondaryHex: '#EC4899',
    laneStripeHex: '#38BDF8',
    curveIntensity: 1.22,
    accentHex: '#8B5CF6',
  },
  rainbow: {
    id: 'rainbow',
    name: 'Lembah Pelangi',
    shortName: 'Pelangi',
    description: 'Sirkuit fantasi ceria berhiaskan kristal pelangi & pilar bintang',
    skyAsset: 'bgRainbowSky',
    tallPropAsset: 'propRainbowCrystal',
    lowPropAsset: 'propStarPillar',
    skyFallbackTop: '#7DD3FC',
    skyFallbackBottom: '#FBCFE8',
    groundLightHex: '#86EFAC',
    groundDarkHex: '#4ADE80',
    roadLightHex: '#6366F1',
    roadDarkHex: '#4F46E5',
    rumblePrimaryHex: '#FACC15',
    rumbleSecondaryHex: '#FFFFFF',
    laneStripeHex: '#FEF08A',
    curveIntensity: 1.12,
    accentHex: '#EC4899',
  },
};

export const TEAM_COLOR_IDS: readonly TeamColorId[] = [
  'crimson',
  'azure',
  'amber',
  'emerald',
];

export const TEAM_COLORS: Record<TeamColorId, TeamColorDefinition> = {
  crimson: {
    id: 'crimson',
    label: 'Merah Kilat',
    ringHex: '#EF4444',
    glowRgba: 'rgba(239, 68, 68, 0.52)',
    badgeBgHex: '#DC2626',
    badgeTextHex: '#FFFFFF',
    trailRgba: 'rgba(252, 165, 165, 0.65)',
  },
  azure: {
    id: 'azure',
    label: 'Biru Turbo',
    ringHex: '#2563EB',
    glowRgba: 'rgba(37, 99, 235, 0.52)',
    badgeBgHex: '#1D4ED8',
    badgeTextHex: '#FFFFFF',
    trailRgba: 'rgba(147, 197, 253, 0.65)',
  },
  amber: {
    id: 'amber',
    label: 'Emas Juara',
    ringHex: '#F59E0B',
    glowRgba: 'rgba(245, 158, 11, 0.55)',
    badgeBgHex: '#D97706',
    badgeTextHex: '#FFFFFF',
    trailRgba: 'rgba(253, 224, 71, 0.65)',
  },
  emerald: {
    id: 'emerald',
    label: 'Hijau Sirkuit',
    ringHex: '#10B981',
    glowRgba: 'rgba(16, 185, 129, 0.52)',
    badgeBgHex: '#059669',
    badgeTextHex: '#FFFFFF',
    trailRgba: 'rgba(110, 231, 183, 0.65)',
  },
};

export const DEFAULT_LOCAL_TEAM_NAMES: readonly [string, string, string, string] = [
  'Regu Merah',
  'Regu Biru',
  'Regu Emas',
  'Regu Hijau',
];

export function getRecommendedTempoForPhase(
  phase: EducationPhase | null | undefined,
): RaceTempoId {
  return phase === 'A' ? 'reading_friendly' : 'standard';
}

export function createDefaultGrandPrixConfig(
  phase: EducationPhase = 'B',
): GrandPrixConfig {
  return {
    playMode: 'solo',
    kartId: 'formula',
    biomeId: 'beach',
    teamColorId: 'crimson',
    tempo: getRecommendedTempoForPhase(phase),
    botDifficulty: 'medium',
    botRaceSize: 'grand_prix_4',
    localTeamCount: 2,
    localTeamNames: DEFAULT_LOCAL_TEAM_NAMES,
    sectorCount: DEFAULT_SECTOR_COUNT,
    phase,
  };
}

export const GRAND_PRIX_TOOLTIPS: Record<
  GrandPrixTooltipId,
  {readonly title: string; readonly body: string}
> = {
  lobby_mode_solo: {
    title: 'Solo Time Trial',
    body: 'Balapan mandiri melatih kecepatan menjawab soal dan mengumpulkan koin bintang sebanyak mungkin.',
  },
  lobby_mode_bot: {
    title: 'Lawan Bot AI (Offline)',
    body: 'Tanding balap 1v1 atau Grand Prix 4 mobil melawan pembalap Bot cerdas tanpa butuh internet.',
  },
  lobby_mode_teams: {
    title: 'Grand Prix 2–4 Regu Kelas',
    body: 'Cocok di papan interaktif (IFP) atau layar kelas! 2 hingga 4 regu berlomba bergantian menuju garis finis.',
  },
  lobby_mode_online: {
    title: 'Tanding Online Real-Time',
    body: 'Buat Room kode 6 digit bersama teman atau Quick Match cepat dengan tombol reaksi positif ramah anak.',
  },
  lobby_tempo: {
    title: 'Tempo Balapan & Super Nitro',
    body: 'Ramah Baca memberi waktu Super Nitro hingga 6 detik (ideal untuk Fase A/kelas awal). Standar memberi batas 3 detik.',
  },
  lobby_biome: {
    title: 'Pilihan 3 Sirkuit Bioma',
    body: 'Pilih lintasan Pantai Tropis yang cerah, Kota Neon futuristik, atau Lembah Pelangi yang penuh warna.',
  },
  lobby_kart: {
    title: 'Pilih 3 Model Kart 3D',
    body: 'Pilih Formula Turbo, Buggy Reli, atau Skuter Kilat. Semua kart adil dan seimbang untuk kelas.',
  },
  hud_hearts: {
    title: 'Perisai Sasis (Hati)',
    body: 'Melindungi kart dari barikade. Walau hati habis, balapan tetap lanjut dengan ramah tanpa Game Over mendadak!',
  },
  hud_nitro_item: {
    title: 'Tabung Nitro & Koin Bintang',
    body: 'Saat fase Sprint, arahkan kart untuk mengambil Tabung Nitro (+45 m) dan Koin Bintang (+35 poin).',
  },
  hud_shield_item: {
    title: 'Perisai Zamrud',
    body: 'Menangkis 1 rintangan (kerucut, barikade, atau genangan oli) secara otomatis tanpa melambat.',
  },
  hud_magnet_item: {
    title: 'Magnet Koin',
    body: 'Menarik seluruh Koin Bintang di lajur sebelah secara otomatis selama fase Sprint berlangsung.',
  },
  hud_steer: {
    title: 'Kemudi 3 Lajur Saat Sprint',
    body: 'Saat fase Sprint Nitro aktif, ketuk sisi kiri/kanan layar atau tombol panah ← / → untuk berpindah lajur.',
  },
  hud_sound: {
    title: 'Audio Mesin & Efek Balap',
    body: 'Nyalakan atau bisukan suara mesin, peluit start, dan Nitro. Suara mesin otomatis mengecil saat membaca soal.',
  },
  hud_pause: {
    title: 'Jeda Balapan',
    body: 'Hentikan balapan sejenak di mode Solo, Bot, atau Regu Kelas. Di mode Online, timer tetap berjalan sinkron.',
  },
};

export const GRAND_PRIX_QUICK_GUIDE_STEPS: ReadonlyArray<{
  readonly badge: string;
  readonly title: string;
  readonly description: string;
}> = [
  {
    badge: '1. Baca',
    title: 'Baca Soal dengan Tenang',
    description:
      'Saat masuk gerbang kuis, mobil melaju santai (15%) agar siswa nyaman membaca soal tanpa pusing.',
  },
  {
    badge: '2. Nitro',
    title: 'Jawab Cepat → Ledakan Super Nitro!',
    description:
      'Jawaban benar memicu api Nitro biru/oranye untuk menyalip lawan. Jawaban salah hanya Ban Slip kecil (+40 m).',
  },
  {
    badge: '3. Belok',
    title: 'Geser Lajur Saat Sprint (Opsional)',
    description:
      'Saat panel soal hilang (2,8 detik), ketuk kiri/kanan layar (atau ←/→) untuk ambil Koin, Nitro, Perisai, & Magnet sambil hindari rintangan!',
  },
];

/**
 * 16 built-in Indonesian fallback questions (mix of pilihan_ganda & boolean, SD–SMP friendly)
 * used automatically when the active pack is empty or has no compatible items.
 */
export const FALLBACK_GRAND_PRIX_QUESTIONS: readonly GrandPrixQuestion[] = [
  {
    id: 'gp-fb-01',
    questionType: 'pilihan_ganda',
    prompt: 'Planet manakah yang dikenal sebagai Planet Merah di tata surya kita?',
    options: [
      {id: 'a', letter: 'A', label: 'Mars', value: 'Mars'},
      {id: 'b', letter: 'B', label: 'Venus', value: 'Venus'},
      {id: 'c', letter: 'C', label: 'Jupiter', value: 'Jupiter'},
      {id: 'd', letter: 'D', label: 'Merkurius', value: 'Merkurius'},
    ],
    correctValue: 'Mars',
    pembahasan: 'Mars disebut Planet Merah karena permukaannya kaya oksida besi (karat).',
    visualType: 'none',
    visualContent: '',
    audioType: 'tts',
    audioContent: '',
    enableTts: true,
    source: 'fallback',
  },
  {
    id: 'gp-fb-02',
    questionType: 'pilihan_ganda',
    prompt: 'Berapakah hasil dari $12 \\times 6$?',
    options: [
      {id: 'a', letter: 'A', label: '62', value: '62'},
      {id: 'b', letter: 'B', label: '72', value: '72'},
      {id: 'c', letter: 'C', label: '76', value: '76'},
      {id: 'd', letter: 'D', label: '68', value: '68'},
    ],
    correctValue: '72',
    pembahasan: '12 × 6 = (10 × 6) + (2 × 6) = 60 + 12 = 72.',
    visualType: 'none',
    visualContent: '',
    audioType: 'tts',
    audioContent: '',
    enableTts: true,
    source: 'fallback',
  },
  {
    id: 'gp-fb-03',
    questionType: 'boolean',
    prompt: 'Tumbuhan hijau menghasilkan oksigen saat melakukan fotosintesis pada siang hari.',
    options: [
      {id: 'a', letter: 'A', label: 'Benar', value: 'Benar'},
      {id: 'b', letter: 'B', label: 'Salah', value: 'Salah'},
    ],
    correctValue: 'Benar',
    pembahasan: 'Fotosintesis memanfaatkan cahaya matahari, air, dan karbon dioksida untuk menghasilkan glukosa dan oksigen.',
    visualType: 'none',
    visualContent: '',
    audioType: 'tts',
    audioContent: '',
    enableTts: true,
    source: 'fallback',
  },
  {
    id: 'gp-fb-04',
    questionType: 'pilihan_ganda',
    prompt: 'Ibu kota Provinsi Jawa Tengah adalah ...',
    options: [
      {id: 'a', letter: 'A', label: 'Surabaya', value: 'Surabaya'},
      {id: 'b', letter: 'B', label: 'Semarang', value: 'Semarang'},
      {id: 'c', letter: 'C', label: 'Bandung', value: 'Bandung'},
      {id: 'd', letter: 'D', label: 'Yogyakarta', value: 'Yogyakarta'},
    ],
    correctValue: 'Semarang',
    pembahasan: 'Semarang adalah ibu kota Provinsi Jawa Tengah.',
    visualType: 'none',
    visualContent: '',
    audioType: 'tts',
    audioContent: '',
    enableTts: true,
    source: 'fallback',
  },
  {
    id: 'gp-fb-05',
    questionType: 'pilihan_ganda',
    prompt: 'Jika sebuah mobil melaju dengan kecepatan $60\\text{ km/jam}$ selama $2\\text{ jam}$, berapa jarak yang ditempuh?',
    options: [
      {id: 'a', letter: 'A', label: '90 km', value: '90 km'},
      {id: 'b', letter: 'B', label: '100 km', value: '100 km'},
      {id: 'c', letter: 'C', label: '120 km', value: '120 km'},
      {id: 'd', letter: 'D', label: '150 km', value: '150 km'},
    ],
    correctValue: '120 km',
    pembahasan: 'Jarak = Kecepatan × Waktu = 60 km/jam × 2 jam = 120 km.',
    visualType: 'none',
    visualContent: '',
    audioType: 'tts',
    audioContent: '',
    enableTts: true,
    source: 'fallback',
  },
  {
    id: 'gp-fb-06',
    questionType: 'boolean',
    prompt: 'Segitiga sama sisi memiliki tiga sudut yang besarnya berbeda-beda.',
    options: [
      {id: 'a', letter: 'A', label: 'Benar', value: 'Benar'},
      {id: 'b', letter: 'B', label: 'Salah', value: 'Salah'},
    ],
    correctValue: 'Salah',
    pembahasan: 'Segitiga sama sisi memiliki tiga sisi sama panjang dan tiga sudut sama besar, yaitu masing-masing 60°.',
    visualType: 'none',
    visualContent: '',
    audioType: 'tts',
    audioContent: '',
    enableTts: true,
    source: 'fallback',
  },
  {
    id: 'gp-fb-07',
    questionType: 'pilihan_ganda',
    prompt: 'Benda yang dapat ditarik kuat oleh magnet adalah ...',
    options: [
      {id: 'a', letter: 'A', label: 'Kaca bening', value: 'Kaca bening'},
      {id: 'b', letter: 'B', label: 'Paku besi', value: 'Paku besi'},
      {id: 'c', letter: 'C', label: 'Penggaris kayu', value: 'Penggaris kayu'},
      {id: 'd', letter: 'D', label: 'Sedotan plastik', value: 'Sedotan plastik'},
    ],
    correctValue: 'Paku besi',
    pembahasan: 'Besi termasuk bahan feromagnetik sehingga dapat ditarik kuat oleh magnet.',
    visualType: 'none',
    visualContent: '',
    audioType: 'tts',
    audioContent: '',
    enableTts: true,
    source: 'fallback',
  },
  {
    id: 'gp-fb-08',
    questionType: 'pilihan_ganda',
    prompt: 'Alat musik tradisional Angklung berasal dari daerah ...',
    options: [
      {id: 'a', letter: 'A', label: 'Bali', value: 'Bali'},
      {id: 'b', letter: 'B', label: 'Jawa Barat', value: 'Jawa Barat'},
      {id: 'c', letter: 'C', label: 'Sumatra Utara', value: 'Sumatra Utara'},
      {id: 'd', letter: 'D', label: 'Papua', value: 'Papua'},
    ],
    correctValue: 'Jawa Barat',
    pembahasan: 'Angklung adalah alat musik bambu warisan budaya dari Jawa Barat yang diakui UNESCO.',
    visualType: 'none',
    visualContent: '',
    audioType: 'tts',
    audioContent: '',
    enableTts: true,
    source: 'fallback',
  },
  {
    id: 'gp-fb-09',
    questionType: 'pilihan_ganda',
    prompt: 'Berapakah hasil dari $\\frac{3}{4} + \\frac{1}{4}$?',
    options: [
      {id: 'a', letter: 'A', label: '1', value: '1'},
      {id: 'b', letter: 'B', label: '1/2', value: '1/2'},
      {id: 'c', letter: 'C', label: '3/8', value: '3/8'},
      {id: 'd', letter: 'D', label: '2', value: '2'},
    ],
    correctValue: '1',
    pembahasan: 'Penyebut sudah sama, sehingga 3/4 + 1/4 = 4/4 = 1.',
    visualType: 'none',
    visualContent: '',
    audioType: 'tts',
    audioContent: '',
    enableTts: true,
    source: 'fallback',
  },
  {
    id: 'gp-fb-10',
    questionType: 'boolean',
    prompt: 'Air mendidih pada suhu 100°C pada tekanan udara normal di permukaan laut.',
    options: [
      {id: 'a', letter: 'A', label: 'Benar', value: 'Benar'},
      {id: 'b', letter: 'B', label: 'Salah', value: 'Salah'},
    ],
    correctValue: 'Benar',
    pembahasan: 'Pada tekanan 1 atmosfer, titik didih air murni adalah 100°C.',
    visualType: 'none',
    visualContent: '',
    audioType: 'tts',
    audioContent: '',
    enableTts: true,
    source: 'fallback',
  },
  {
    id: 'gp-fb-11',
    questionType: 'pilihan_ganda',
    prompt: 'Semboyan negara Indonesia yang berarti "Berbeda-beda tetapi tetap satu" adalah ...',
    options: [
      {id: 'a', letter: 'A', label: 'Tut Wuri Handayani', value: 'Tut Wuri Handayani'},
      {id: 'b', letter: 'B', label: 'Bhinneka Tunggal Ika', value: 'Bhinneka Tunggal Ika'},
      {id: 'c', letter: 'C', label: 'Sumpah Pemuda', value: 'Sumpah Pemuda'},
      {id: 'd', letter: 'D', label: 'Garuda Pancasila', value: 'Garuda Pancasila'},
    ],
    correctValue: 'Bhinneka Tunggal Ika',
    pembahasan: 'Bhinneka Tunggal Ika tertulis pada pita yang dicengkeram burung Garuda Pancasila.',
    visualType: 'none',
    visualContent: '',
    audioType: 'tts',
    audioContent: '',
    enableTts: true,
    source: 'fallback',
  },
  {
    id: 'gp-fb-12',
    questionType: 'pilihan_ganda',
    prompt: 'Organ tubuh manusia yang berfungsi memompa darah ke seluruh tubuh adalah ...',
    options: [
      {id: 'a', letter: 'A', label: 'Paru-paru', value: 'Paru-paru'},
      {id: 'b', letter: 'B', label: 'Lambung', value: 'Lambung'},
      {id: 'c', letter: 'C', label: 'Jantung', value: 'Jantung'},
      {id: 'd', letter: 'D', label: 'Ginjal', value: 'Ginjal'},
    ],
    correctValue: 'Jantung',
    pembahasan: 'Jantung memompa darah kaya oksigen ke seluruh tubuh melalui pembuluh darah.',
    visualType: 'none',
    visualContent: '',
    audioType: 'tts',
    audioContent: '',
    enableTts: true,
    source: 'fallback',
  },
  {
    id: 'gp-fb-13',
    questionType: 'pilihan_ganda',
    prompt: 'Sinonim (persamaan kata) dari kata "cermat" adalah ...',
    options: [
      {id: 'a', letter: 'A', label: 'Teliti', value: 'Teliti'},
      {id: 'b', letter: 'B', label: 'Lalai', value: 'Lalai'},
      {id: 'c', letter: 'C', label: 'Cepat', value: 'Cepat'},
      {id: 'd', letter: 'D', label: 'Ramai', value: 'Ramai'},
    ],
    correctValue: 'Teliti',
    pembahasan: 'Cermat bermakna penuh perhatian, hati-hati, dan teliti.',
    visualType: 'none',
    visualContent: '',
    audioType: 'tts',
    audioContent: '',
    enableTts: true,
    source: 'fallback',
  },
  {
    id: 'gp-fb-14',
    questionType: 'boolean',
    prompt: 'Lumba-lumba termasuk kelompok hewan mamalia yang bernapas menggunakan paru-paru.',
    options: [
      {id: 'a', letter: 'A', label: 'Benar', value: 'Benar'},
      {id: 'b', letter: 'B', label: 'Salah', value: 'Salah'},
    ],
    correctValue: 'Benar',
    pembahasan: 'Lumba-lumba adalah mamalia laut yang melahirkan, menyusui, dan bernapas dengan paru-paru.',
    visualType: 'none',
    visualContent: '',
    audioType: 'tts',
    audioContent: '',
    enableTts: true,
    source: 'fallback',
  },
  {
    id: 'gp-fb-15',
    questionType: 'pilihan_ganda',
    prompt: 'Keliling sebuah persegi yang memiliki panjang sisi $9\\text{ cm}$ adalah ...',
    options: [
      {id: 'a', letter: 'A', label: '18 cm', value: '18 cm'},
      {id: 'b', letter: 'B', label: '27 cm', value: '27 cm'},
      {id: 'c', letter: 'C', label: '36 cm', value: '36 cm'},
      {id: 'd', letter: 'D', label: '81 cm', value: '81 cm'},
    ],
    correctValue: '36 cm',
    pembahasan: 'Keliling persegi = 4 × sisi = 4 × 9 cm = 36 cm.',
    visualType: 'none',
    visualContent: '',
    audioType: 'tts',
    audioContent: '',
    enableTts: true,
    source: 'fallback',
  },
  {
    id: 'gp-fb-16',
    questionType: 'pilihan_ganda',
    prompt: 'Sumber energi utama bagi kehidupan dan siklus air di Bumi adalah ...',
    options: [
      {id: 'a', letter: 'A', label: 'Bulan', value: 'Bulan'},
      {id: 'b', letter: 'B', label: 'Matahari', value: 'Matahari'},
      {id: 'c', letter: 'C', label: 'Angin darat', value: 'Angin darat'},
      {id: 'd', letter: 'D', label: 'Batu bara', value: 'Batu bara'},
    ],
    correctValue: 'Matahari',
    pembahasan: 'Energi panas dan cahaya Matahari menggerakkan fotosintesis serta penguapan dalam siklus air.',
    visualType: 'none',
    visualContent: '',
    audioType: 'tts',
    audioContent: '',
    enableTts: true,
    source: 'fallback',
  },
];
