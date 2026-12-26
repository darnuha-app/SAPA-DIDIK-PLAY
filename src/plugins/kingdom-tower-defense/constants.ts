import {
  isMultiSelectMcq,
  recordToUniversalItem,
  type QuestionItemRecord,
} from '../../sdk';
import type {
  EnemyDefinition,
  EnemyTypeId,
  QuizQuestionItem,
  TowerDefinition,
  TowerLevel,
  TowerTypeId,
  WaveDefinition,
  WaveDifficultyId,
  WaveDifficultyOption,
  WaveSpawnGroup,
} from './types';

export const KTD_PLUGIN_ID = 'kingdom_tower_defense' as const;
export const KTD_PLUGIN_TITLE = 'Benteng Penjaga!' as const;
export const KTD_DEFAULT_MIN_TIER = 'free' as const;
export const KTD_DEFAULT_PRO_GATE_ENABLED = false as const;

export const VIRTUAL_WIDTH = 1280;
export const VIRTUAL_HEIGHT = 720;
export const LETTERBOX_BG_HEX = '#0F1B2D';
export const ROYAL_GOLD_HEX = '#F59E0B';

export const INITIAL_MANA = 150;
export const INITIAL_CASTLE_HP = 20;
export const INITIAL_METEOR_CHARGE = 25;
export const MAX_METEOR_CHARGE = 100;

export const PASSIVE_MANA_INTERVAL_SEC = 3;
export const PASSIVE_MANA_AMOUNT = 2;

export const TOWER_SELL_REFUND_RATIO = 0.7;
export const ACTION_RAPID_TAP_LOCK_MS = 300;

export const QUIZ_WAVE_COOLDOWN_SEC = 20;
export const QUIZ_MAX_CHAIN_QUESTIONS = 3;
export const QUIZ_REWARD_MANA_CORRECT = 60;
export const QUIZ_REWARD_METEOR_CORRECT = 25;
export const QUIZ_REWARD_MANA_WRONG = 10;

export const METEOR_BASE_DAMAGE = 160;
export const METEOR_WAVE_DAMAGE_BONUS = 22;
export const METEOR_SCREEN_SHAKE_SEC = 0.48;
export const METEOR_SCREEN_SHAKE_INTENSITY = 8;

export const MAX_DELTA_TIME_SEC = 0.05;

export const WAVE_DIFFICULTY_OPTIONS: readonly WaveDifficultyOption[] = [
  {
    id: 'fast',
    label: 'Cepat',
    totalWaves: 5,
    description: '5 Gelombang · Cocok untuk sesi singkat',
    badgeHex: '#10B981',
  },
  {
    id: 'standard',
    label: 'Standar',
    totalWaves: 8,
    description: '8 Gelombang · Seimbang untuk kelas',
    badgeHex: '#F59E0B',
  },
  {
    id: 'challenge',
    label: 'Tantangan',
    totalWaves: 10,
    description: '10 Gelombang · Bos Golem lebih tangguh',
    badgeHex: '#EF4444',
  },
] as const;

export const DEFAULT_WAVE_DIFFICULTY: WaveDifficultyId = 'standard';

export const TOWER_ORDER: readonly TowerTypeId[] = [
  'arrow',
  'ice',
  'cannon',
  'lightning',
] as const;

export const TOWER_DEFINITIONS: Readonly<Record<TowerTypeId, TowerDefinition>> = {
  arrow: {
    id: 'arrow',
    name: 'Menara Panah Angin',
    shortName: 'Panah Angin',
    roleLabel: 'Cepat · Target Tunggal',
    description: 'Menembak panah cepat dengan jangkauan luas untuk musuh lincah.',
    assetKey: 'towerArrow',
    accentHex: '#38BDF8',
    flipTowardsTarget: true,
    projectileSpeed: 640,
    levels: [
      {level: 1, cost: 50, damage: 24, range: 195, fireRate: 1.55},
      {level: 2, cost: 75, damage: 40, range: 218, fireRate: 1.8},
      {level: 3, cost: 110, damage: 64, range: 242, fireRate: 2.05},
    ],
  },
  ice: {
    id: 'ice',
    name: 'Menara Kristal Es',
    shortName: 'Kristal Es',
    roleLabel: 'Pelambat · Beku 40%',
    description: 'Memperlambat gerak musuh sebesar 40% selama 2,5 detik.',
    assetKey: 'towerIce',
    accentHex: '#22D3EE',
    flipTowardsTarget: false,
    projectileSpeed: 500,
    levels: [
      {
        level: 1,
        cost: 75,
        damage: 18,
        range: 180,
        fireRate: 1.05,
        slowPercent: 0.4,
        slowDurationSec: 2.5,
      },
      {
        level: 2,
        cost: 110,
        damage: 30,
        range: 202,
        fireRate: 1.2,
        slowPercent: 0.4,
        slowDurationSec: 2.5,
      },
      {
        level: 3,
        cost: 160,
        damage: 48,
        range: 224,
        fireRate: 1.35,
        slowPercent: 0.4,
        slowDurationSec: 2.5,
      },
    ],
  },
  cannon: {
    id: 'cannon',
    name: 'Meriam Api Naga',
    shortName: 'Meriam Api',
    roleLabel: 'Ledakan · Area (AoE)',
    description: 'Tembakan bola api berat yang meledak ke sekelompok musuh.',
    assetKey: 'towerCannon',
    accentHex: '#FB923C',
    flipTowardsTarget: true,
    projectileSpeed: 410,
    levels: [
      {
        level: 1,
        cost: 100,
        damage: 54,
        range: 176,
        fireRate: 0.62,
        splashRadius: 74,
      },
      {
        level: 2,
        cost: 150,
        damage: 88,
        range: 194,
        fireRate: 0.7,
        splashRadius: 86,
      },
      {
        level: 3,
        cost: 220,
        damage: 138,
        range: 212,
        fireRate: 0.78,
        splashRadius: 100,
      },
    ],
  },
  lightning: {
    id: 'lightning',
    name: 'Menara Petir Cakrawala',
    shortName: 'Petir Cakrawala',
    roleLabel: 'Petir Berantai · 3 Musuh',
    description: 'Menyambar hingga 3 musuh berdekatan sekaligus secara instan.',
    assetKey: 'towerLightning',
    accentHex: '#C084FC',
    flipTowardsTarget: false,
    projectileSpeed: 0,
    levels: [
      {
        level: 1,
        cost: 125,
        damage: 34,
        range: 198,
        fireRate: 0.92,
        chainCount: 3,
        chainRadius: 155,
      },
      {
        level: 2,
        cost: 185,
        damage: 56,
        range: 220,
        fireRate: 1.05,
        chainCount: 3,
        chainRadius: 170,
      },
      {
        level: 3,
        cost: 270,
        damage: 86,
        range: 244,
        fireRate: 1.18,
        chainCount: 3,
        chainRadius: 185,
      },
    ],
  },
} as const;

export function getTowerLevelStats(
  type: TowerTypeId,
  level: TowerLevel,
) {
  return TOWER_DEFINITIONS[type].levels[level - 1];
}

export function getTowerUpgradeCost(
  type: TowerTypeId,
  currentLevel: TowerLevel,
): number | null {
  const levels = TOWER_DEFINITIONS[type].levels;
  if (currentLevel === 1) return levels[1].cost;
  if (currentLevel === 2) return levels[2].cost;
  return null;
}

export function computeTowerSellRefund(totalInvestedMana: number): number {
  return Math.max(0, Math.round(totalInvestedMana * TOWER_SELL_REFUND_RATIO));
}

export const ENEMY_DEFINITIONS: Readonly<Record<EnemyTypeId, EnemyDefinition>> = {
  slime: {
    id: 'slime',
    name: 'Slime Awan',
    roleLabel: 'Pasukan Dasar',
    assetKey: 'enemySlime',
    baseHp: 68,
    baseSpeed: 64,
    castleDamage: 1,
    manaReward: 12,
    meteorChargeReward: 4,
    renderScale: 1.0,
    flyOffsetY: 0,
    animationStyle: 'bounce',
    accentHex: '#38BDF8',
  },
  robot: {
    id: 'robot',
    name: 'Robot Roda',
    roleLabel: 'Cepat & Tangkas',
    assetKey: 'enemyRobot',
    baseHp: 96,
    baseSpeed: 88,
    castleDamage: 2,
    manaReward: 16,
    meteorChargeReward: 5,
    renderScale: 1.02,
    flyOffsetY: 0,
    animationStyle: 'vibrate',
    accentHex: '#F59E0B',
  },
  bat: {
    id: 'bat',
    name: 'Kelelawar Ungu',
    roleLabel: 'Terbang Lincah',
    assetKey: 'enemyBat',
    baseHp: 78,
    baseSpeed: 102,
    castleDamage: 2,
    manaReward: 15,
    meteorChargeReward: 5,
    renderScale: 0.96,
    flyOffsetY: -22,
    animationStyle: 'hover',
    accentHex: '#A855F7',
  },
  golem: {
    id: 'golem',
    name: 'Golem Batu',
    roleLabel: 'Tank / Bos Benteng',
    assetKey: 'enemyGolem',
    baseHp: 390,
    baseSpeed: 46,
    castleDamage: 5,
    manaReward: 42,
    meteorChargeReward: 14,
    renderScale: 1.35,
    flyOffsetY: 0,
    animationStyle: 'heavy',
    accentHex: '#EF4444',
  },
} as const;

const WAVE_TITLES: readonly string[] = [
  'Pawai Slime Awan',
  'Serbuan Robot Roda',
  'Sayap Kelelawar Ungu',
  'Barisan Campuran',
  'Ujian Golem Penjaga',
  'Badai Roda & Sayap',
  'Kepungan Dua Lapis',
  'Serangan Raja Golem',
  'Gelombang Elite Malam',
  'Pertempuran Puncak Benteng',
];

export function getTotalWavesForDifficulty(difficulty: WaveDifficultyId): number {
  const found = WAVE_DIFFICULTY_OPTIONS.find((item) => item.id === difficulty);
  return found ? found.totalWaves : 8;
}

/**
 * Deterministic wave generator supporting 5 (Cepat), 8 (Standar), and 10 (Tantangan) waves.
 * Carefully balanced against starting 150 Mana, passive mana, and optional Quiz Mana boosts.
 */
export function generateWavesForDifficulty(
  difficulty: WaveDifficultyId,
): readonly WaveDefinition[] {
  const totalWaves = getTotalWavesForDifficulty(difficulty);
  const waves: WaveDefinition[] = [];

  for (let w = 1; w <= totalWaves; w++) {
    const progress = totalWaves > 1 ? (w - 1) / (totalWaves - 1) : 1;
    const hpScale = Number((1 + (w - 1) * 0.16 + progress * 0.12).toFixed(2));
    const speedScale = Number((1 + progress * 0.14).toFixed(2));
    const isFinalWave = w === totalWaves;
    const isMidBossWave = totalWaves >= 8 && w === Math.ceil(totalWaves / 2);

    const groups: WaveSpawnGroup[] = [];

    if (w === 1) {
      groups.push({
        enemyType: 'slime',
        count: 6,
        intervalSec: 1.35,
        startDelaySec: 0.4,
        hpMultiplier: 1.0,
        speedMultiplier: 1.0,
      });
    } else if (w === 2) {
      groups.push(
        {
          enemyType: 'slime',
          count: 5,
          intervalSec: 1.15,
          startDelaySec: 0.3,
          hpMultiplier: hpScale,
          speedMultiplier: speedScale,
        },
        {
          enemyType: 'robot',
          count: 4,
          intervalSec: 1.25,
          startDelaySec: 5.5,
          hpMultiplier: hpScale,
          speedMultiplier: speedScale,
        },
      );
    } else if (w === 3) {
      groups.push(
        {
          enemyType: 'bat',
          count: 6,
          intervalSec: 1.0,
          startDelaySec: 0.3,
          hpMultiplier: hpScale,
          speedMultiplier: speedScale,
        },
        {
          enemyType: 'slime',
          count: 5,
          intervalSec: 1.0,
          startDelaySec: 4.5,
          hpMultiplier: hpScale,
          speedMultiplier: speedScale,
        },
      );
    } else if (isFinalWave) {
      groups.push(
        {
          enemyType: 'robot',
          count: 5 + Math.floor(totalWaves / 2),
          intervalSec: 0.9,
          startDelaySec: 0.3,
          hpMultiplier: hpScale,
          speedMultiplier: speedScale,
        },
        {
          enemyType: 'bat',
          count: 6 + Math.floor(totalWaves / 2),
          intervalSec: 0.85,
          startDelaySec: 3.2,
          hpMultiplier: hpScale,
          speedMultiplier: speedScale,
        },
        {
          enemyType: 'golem',
          count: totalWaves >= 10 ? 3 : 2,
          intervalSec: 3.4,
          startDelaySec: 6.0,
          hpMultiplier: Number((hpScale * 1.15).toFixed(2)),
          speedMultiplier: 1.0,
        },
      );
    } else if (isMidBossWave) {
      groups.push(
        {
          enemyType: 'slime',
          count: 6,
          intervalSec: 0.95,
          startDelaySec: 0.3,
          hpMultiplier: hpScale,
          speedMultiplier: speedScale,
        },
        {
          enemyType: 'golem',
          count: 1,
          intervalSec: 2.5,
          startDelaySec: 3.5,
          hpMultiplier: hpScale,
          speedMultiplier: 1.0,
        },
        {
          enemyType: 'bat',
          count: 5,
          intervalSec: 0.95,
          startDelaySec: 6.2,
          hpMultiplier: hpScale,
          speedMultiplier: speedScale,
        },
      );
    } else {
      const slimeCount = 4 + Math.floor(w * 0.6);
      const robotCount = 3 + Math.floor(w * 0.65);
      const batCount = 3 + Math.floor(w * 0.55);
      groups.push(
        {
          enemyType: 'slime',
          count: slimeCount,
          intervalSec: 0.95,
          startDelaySec: 0.3,
          hpMultiplier: hpScale,
          speedMultiplier: speedScale,
        },
        {
          enemyType: 'robot',
          count: robotCount,
          intervalSec: 1.0,
          startDelaySec: 3.0,
          hpMultiplier: hpScale,
          speedMultiplier: speedScale,
        },
        {
          enemyType: 'bat',
          count: batCount,
          intervalSec: 0.9,
          startDelaySec: 5.8,
          hpMultiplier: hpScale,
          speedMultiplier: speedScale,
        },
      );
      if (w >= 6) {
        groups.push({
          enemyType: 'golem',
          count: w >= 8 ? 2 : 1,
          intervalSec: 3.6,
          startDelaySec: 8.0,
          hpMultiplier: hpScale,
          speedMultiplier: 1.0,
        });
      }
    }

    waves.push({
      waveNumber: w,
      title: WAVE_TITLES[(w - 1) % WAVE_TITLES.length],
      clearBonusMana: 35 + w * 8,
      groups,
    });
  }

  return waves;
}

/**
 * 16 Built-in Offline Fallback Quiz Questions (Matematika Dasar, IPA & Pengetahuan Umum SD-SMP).
 * Guarantees anti-soft-lock whenever no question pack is loaded or pack extraction yields 0 items.
 */
export const FALLBACK_QUIZ_QUESTIONS: readonly QuizQuestionItem[] = [
  {
    id: 'ktd-fb-01',
    prompt: 'Hasil dari $7 \\times 8$ adalah...',
    options: ['54', '56', '64', '48'],
    correctIndex: 1,
    subject: 'Matematika',
    explanation: '$7 \\times 8 = 56$.',
    visualType: 'none',
    visualContent: '',
    audioType: 'none',
    audioContent: '',
    enableTts: false,
    isFallback: true,
  },
  {
    id: 'ktd-fb-02',
    prompt: 'Berapakah hasil penjumlahan pecahan $\\frac{1}{2} + \\frac{1}{4}$?',
    options: ['$\\frac{2}{6}$', '$\\frac{3}{4}$', '$\\frac{2}{4}$', '$1$'],
    correctIndex: 1,
    subject: 'Matematika',
    explanation: '$\\frac{1}{2} = \\frac{2}{4}$, sehingga $\\frac{2}{4} + \\frac{1}{4} = \\frac{3}{4}$.',
    visualType: 'none',
    visualContent: '',
    audioType: 'none',
    audioContent: '',
    enableTts: false,
    isFallback: true,
  },
  {
    id: 'ktd-fb-03',
    prompt: 'Sebuah persegi memiliki panjang sisi $9\\text{ cm}$. Keliling persegi tersebut adalah...',
    options: ['$18\\text{ cm}$', '$27\\text{ cm}$', '$36\\text{ cm}$', '$81\\text{ cm}$'],
    correctIndex: 2,
    subject: 'Matematika',
    explanation: 'Keliling persegi $= 4 \\times s = 4 \\times 9 = 36\\text{ cm}$.',
    visualType: 'none',
    visualContent: '',
    audioType: 'none',
    audioContent: '',
    enableTts: false,
    isFallback: true,
  },
  {
    id: 'ktd-fb-04',
    prompt: 'Nilai dari $\\sqrt{81} + 5$ adalah...',
    options: ['12', '13', '14', '15'],
    correctIndex: 2,
    subject: 'Matematika',
    explanation: '$\\sqrt{81} = 9$, lalu $9 + 5 = 14$.',
    visualType: 'none',
    visualContent: '',
    audioType: 'none',
    audioContent: '',
    enableTts: false,
    isFallback: true,
  },
  {
    id: 'ktd-fb-05',
    prompt: 'Jika $3x = 24$, maka nilai $x$ adalah...',
    options: ['6', '7', '8', '9'],
    correctIndex: 2,
    subject: 'Matematika',
    explanation: '$x = 24 \\div 3 = 8$.',
    visualType: 'none',
    visualContent: '',
    audioType: 'none',
    audioContent: '',
    enableTts: false,
    isFallback: true,
  },
  {
    id: 'ktd-fb-06',
    prompt: 'Luas segitiga dengan alas $10\\text{ cm}$ dan tinggi $6\\text{ cm}$ adalah...',
    options: ['$30\\text{ cm}^2$', '$60\\text{ cm}^2$', '$16\\text{ cm}^2$', '$20\\text{ cm}^2$'],
    correctIndex: 0,
    subject: 'Matematika',
    explanation: 'Luas segitiga $= \\frac{1}{2} \\times 10 \\times 6 = 30\\text{ cm}^2$.',
    visualType: 'none',
    visualContent: '',
    audioType: 'none',
    audioContent: '',
    enableTts: false,
    isFallback: true,
  },
  {
    id: 'ktd-fb-07',
    prompt: 'Proses tumbuhan hijau membuat makanan sendiri menggunakan cahaya matahari disebut...',
    options: ['Respirasi', 'Fotosintesis', 'Transpirasi', 'Adaptasi'],
    correctIndex: 1,
    subject: 'IPA',
    explanation: 'Fotosintesis mengubah air dan $\\text{CO}_2$ menjadi glukosa dan oksigen dengan cahaya matahari.',
    visualType: 'none',
    visualContent: '',
    audioType: 'none',
    audioContent: '',
    enableTts: false,
    isFallback: true,
  },
  {
    id: 'ktd-fb-08',
    prompt: 'Planet terbesar dalam tata surya kita adalah...',
    options: ['Mars', 'Saturnus', 'Jupiter', 'Neptunus'],
    correctIndex: 2,
    subject: 'IPA',
    explanation: 'Jupiter adalah planet gas raksasa terbesar di tata surya.',
    visualType: 'none',
    visualContent: '',
    audioType: 'none',
    audioContent: '',
    enableTts: false,
    isFallback: true,
  },
  {
    id: 'ktd-fb-09',
    prompt: 'Perubahan wujud benda dari cair menjadi gas disebut...',
    options: ['Mencair', 'Membeku', 'Menguap', 'Mengembun'],
    correctIndex: 2,
    subject: 'IPA',
    explanation: 'Menguap adalah perubahan wujud zat cair menjadi gas, misalnya air yang mendidih.',
    visualType: 'none',
    visualContent: '',
    audioType: 'none',
    audioContent: '',
    enableTts: false,
    isFallback: true,
  },
  {
    id: 'ktd-fb-10',
    prompt: 'Bagian darah yang berfungsi mengangkut oksigen ke seluruh tubuh adalah...',
    options: ['Sel darah putih', 'Sel darah merah', 'Keping darah', 'Plasma getah'],
    correctIndex: 1,
    subject: 'IPA',
    explanation: 'Sel darah merah (eritrosit) mengandung hemoglobin pengikat oksigen.',
    visualType: 'none',
    visualContent: '',
    audioType: 'none',
    audioContent: '',
    enableTts: false,
    isFallback: true,
  },
  {
    id: 'ktd-fb-11',
    prompt: 'Sumber energi utama yang menyinari dan menghangatkan Bumi adalah...',
    options: ['Bulan', 'Matahari', 'Angin', 'Bintang Utara'],
    correctIndex: 1,
    subject: 'IPA',
    explanation: 'Matahari memancarkan energi cahaya dan panas utama bagi kehidupan di Bumi.',
    visualType: 'none',
    visualContent: '',
    audioType: 'none',
    audioContent: '',
    enableTts: false,
    isFallback: true,
  },
  {
    id: 'ktd-fb-12',
    prompt: 'Benda yang dapat menghantarkan panas dengan baik disebut...',
    options: ['Isolator', 'Konduktor', 'Resistor', 'Reflektor'],
    correctIndex: 1,
    subject: 'IPA',
    explanation: 'Konduktor (seperti besi dan aluminium) menghantarkan panas dengan baik.',
    visualType: 'none',
    visualContent: '',
    audioType: 'none',
    audioContent: '',
    enableTts: false,
    isFallback: true,
  },
  {
    id: 'ktd-fb-13',
    prompt: 'Pulau terbesar yang wilayahnya sepenuhnya berada di Indonesia adalah...',
    options: ['Jawa', 'Sumatra', 'Sulawesi', 'Bali'],
    correctIndex: 1,
    subject: 'IPS',
    explanation: 'Sumatra adalah pulau terbesar yang seluruh wilayahnya berada di Indonesia.',
    visualType: 'none',
    visualContent: '',
    audioType: 'none',
    audioContent: '',
    enableTts: false,
    isFallback: true,
  },
  {
    id: 'ktd-fb-14',
    prompt: 'Semboyan negara Indonesia "Bhinneka Tunggal Ika" memiliki arti...',
    options: [
      'Bersatu kita teguh bercerai kita runtuh',
      'Berbeda-beda tetapi tetap satu jua',
      'Maju bersama membangun bangsa',
      'Adil dan makmur untuk semua',
    ],
    correctIndex: 1,
    subject: 'PPKn',
    explanation: 'Bhinneka Tunggal Ika berarti berbeda-beda tetapi tetap satu jua.',
    visualType: 'none',
    visualContent: '',
    audioType: 'none',
    audioContent: '',
    enableTts: false,
    isFallback: true,
  },
  {
    id: 'ktd-fb-15',
    prompt: 'Hasil dari $125 - 48 + 23$ adalah...',
    options: ['90', '98', '100', '102'],
    correctIndex: 2,
    subject: 'Matematika',
    explanation: '$125 - 48 = 77$, lalu $77 + 23 = 100$.',
    visualType: 'none',
    visualContent: '',
    audioType: 'none',
    audioContent: '',
    enableTts: false,
    isFallback: true,
  },
  {
    id: 'ktd-fb-16',
    prompt: 'Hewan pemakan tumbuhan saja disebut kelompok...',
    options: ['Karnivora', 'Herbivora', 'Omnivora', 'Insektivora'],
    correctIndex: 1,
    subject: 'IPA',
    explanation: 'Herbivora adalah hewan pemakan tumbuhan seperti sapi, kelinci, dan rusa.',
    visualType: 'none',
    visualContent: '',
    audioType: 'none',
    audioContent: '',
    enableTts: false,
    isFallback: true,
  },
] as const;

/**
 * Safely extracts playable single-choice MCQ & Boolean questions from a SapaDidik Play pack.
 * Always falls back to `FALLBACK_QUIZ_QUESTIONS` if no compatible items exist (anti-soft-lock).
 */
export function extractKtdQuizQuestions(
  records: readonly QuestionItemRecord[],
  subjectLabel: string = 'Pengetahuan Umum',
): readonly QuizQuestionItem[] {
  const extracted: QuizQuestionItem[] = [];

  for (const record of records) {
    if (record.questionType !== 'pilihan_ganda' && record.questionType !== 'boolean') {
      continue;
    }

    const universal = recordToUniversalItem(record);
    if (!universal) continue;

    if (universal.tipe === 'pilihan_ganda') {
      if (isMultiSelectMcq(universal)) continue;
      const cleanOpts = universal.opsi
        .map((opt) => String(opt ?? '').trim())
        .filter((opt) => opt.length > 0);
      if (cleanOpts.length < 2) continue;

      const normalizedKey = String(universal.kunci ?? '').trim();
      let correctIdx = cleanOpts.findIndex(
        (opt) => opt.toLowerCase() === normalizedKey.toLowerCase(),
      );
      if (correctIdx < 0 && /^[A-Fa-f]$/.test(normalizedKey)) {
        const letterIdx = normalizedKey.toUpperCase().charCodeAt(0) - 65;
        if (letterIdx >= 0 && letterIdx < cleanOpts.length) {
          correctIdx = letterIdx;
        }
      }
      if (correctIdx < 0) correctIdx = 0;

      extracted.push({
        id: universal.id,
        prompt: universal.pertanyaan,
        options: cleanOpts.slice(0, 4),
        correctIndex: Math.min(correctIdx, Math.min(cleanOpts.length, 4) - 1),
        subject: subjectLabel,
        explanation: universal.pembahasan ?? '',
        visualType: universal.visual_type ?? 'none',
        visualContent: universal.visual_content ?? '',
        audioType: universal.audio_type ?? 'none',
        audioContent: universal.audio_content ?? '',
        enableTts: Boolean(universal.enable_tts),
        isFallback: false,
      });
    } else if (universal.tipe === 'boolean') {
      const benarLabel = universal.label_benar?.trim() || 'Benar';
      const salahLabel = universal.label_salah?.trim() || 'Salah';
      const normalizedKey = String(universal.kunci ?? '').trim().toLowerCase();
      const isSalah =
        normalizedKey === 'salah' ||
        normalizedKey === 'false' ||
        normalizedKey === salahLabel.toLowerCase();

      extracted.push({
        id: universal.id,
        prompt: universal.pertanyaan,
        options: [benarLabel, salahLabel],
        correctIndex: isSalah ? 1 : 0,
        subject: subjectLabel,
        explanation: universal.pembahasan ?? '',
        visualType: universal.visual_type ?? 'none',
        visualContent: universal.visual_content ?? '',
        audioType: universal.audio_type ?? 'none',
        audioContent: universal.audio_content ?? '',
        enableTts: Boolean(universal.enable_tts),
        isFallback: false,
      });
    }
  }

  return extracted.length > 0 ? extracted : FALLBACK_QUIZ_QUESTIONS;
}
