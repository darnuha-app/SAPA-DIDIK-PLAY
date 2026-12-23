/**
 * ============================================================================
 * GAME 18: MONOPOLI KELILING NUSANTARA! — BOARD DATA & 3 THEME DEFINITIONS
 * ============================================================================
 * 5x5 Perimeter Board (16 wide tiles: 4 Corners + 12 Cities in 4 Color Regions).
 * Supports 3 full 2.5D worlds:
 * 1. Jelajah Nusantara (Monas, Jam Gadang, Pura Bali, Raja Ampat)
 * 2. Koloni Planet (Merkurius, Mars, Cincin Saturnus, Mercusuar Bintang)
 * 3. Kerajaan Satwa (Lembah Harimau, Rimba Orangutan, Pulau Komodo, Cenderawasih)
 */

export type MonopolyBoardThemeId = 'nusantara' | 'planet' | 'wildlife';

export type MonopolyPawnId = 'komodo' | 'garuda' | 'orangutan' | 'harimau';

export type MonopolyTileKind =
  | 'start'
  | 'city'
  | 'surprise'
  | 'rest'
  | 'airport';

export type MonopolyRegionId = 'west' | 'java' | 'islands' | 'east';

export type MonopolyLandmarkVisualId =
  | 'jam_gadang'
  | 'danau_toba'
  | 'jembatan_ampera'
  | 'monas'
  | 'gedung_sate'
  | 'tugu_jogja'
  | 'pura_bali'
  | 'pulau_komodo'
  | 'pantai_pink'
  | 'kapal_pinisi'
  | 'danau_sentani'
  | 'raja_ampat'
  | 'planet_dome'
  | 'planet_ring'
  | 'planet_spire'
  | 'wildlife_canopy'
  | 'wildlife_sanctuary'
  | 'wildlife_waterfall';

export interface MonopolyTileDefinition {
  index: number;
  /** 0..4 column on the 5x5 board grid */
  col: number;
  /** 0..4 row on the 5x5 board grid */
  row: number;
  kind: MonopolyTileKind;
  id: string;
  name: string;
  /** Compact 1-2 word label readable inside 64x64px mobile tiles */
  shortName: string;
  emoji: string;
  regionId?: MonopolyRegionId;
  regionName?: string;
  regionColorHex: string;
  regionLightHex: string;
  landmarkVisual?: MonopolyLandmarkVisualId;
  landmarkLabel?: string;
  tagline: string;
}

export interface MonopolyPawnDefinition {
  id: MonopolyPawnId;
  name: string;
  shortName: string;
  emoji: string;
  accentHex: string;
  ringHex: string;
  bgSoftHex: string;
  tagline: string;
}

export interface MonopolyThemeMeta {
  id: MonopolyBoardThemeId;
  name: string;
  emoji: string;
  subtitle: string;
  boardFrameOuterHex: string;
  boardFrameInnerHex: string;
  boardFrameBottomHex: string;
  boardTrayHex: string;
  plazaWaterStartHex: string;
  plazaWaterEndHex: string;
  plazaStrokeHex: string;
  tileSurfaceHex: string;
  tileBorderHex: string;
  tileBevelHex: string;
  tileTextHex: string;
  isDarkSurface: boolean;
}

export type SurpriseCardKind = 'advance_3' | 'bonus_200' | 'build_discount_50';

export interface MonopolySurpriseCard {
  id: SurpriseCardKind;
  title: string;
  description: string;
  badgeText: string;
  emoji: string;
  accentHex: string;
}

export const BOARD_TILE_COUNT = 16;

export const LANDMARK_BUILD_COSTS: Record<1 | 2 | 3, number> = {
  1: 100,
  2: 180,
  3: 260,
};

export const LANDMARK_SCORE_VALUES: Record<0 | 1 | 2 | 3, number> = {
  0: 0,
  1: 150,
  2: 350,
  3: 700,
};

export const LANDMARK_LEVEL_LABELS: Record<0 | 1 | 2 | 3, string> = {
  0: 'Lahan Kosong',
  1: 'Lv 1 · Pondasi Dasar',
  2: 'Lv 2 · Bangunan Bertingkat',
  3: 'Lv 3 · Monumen Emas',
};

export const START_LAP_COIN_BONUS = 250;
export const START_LAP_SCORE_VALUE = 250;
export const REGION_SET_SCORE_BONUS = 300;
export const CORRECT_ANSWER_COINS = 150;
export const CORRECT_ANSWER_POINTS = 100;
export const WRONG_ANSWER_COINS = 50;
export const REST_TILE_COINS = 50;
export const VISIT_HOST_COINS = 50;
export const VISIT_GUEST_COINS = 30;
export const MAX_LEVEL_FESTIVAL_COINS = 150;
export const INITIAL_PLAYER_COINS = 150;
export const DOUBLE_DICE_STREAK_THRESHOLD = 3;

export const PAWN_MASCOTS: readonly MonopolyPawnDefinition[] = [
  {
    id: 'komodo',
    name: 'Komodo Penjelajah',
    shortName: 'Komodo',
    emoji: '🦎',
    accentHex: '#0F766E',
    ringHex: '#14B8A6',
    bgSoftHex: '#CCFBF1',
    tagline: 'Tangguh menyusuri kepulauan',
  },
  {
    id: 'garuda',
    name: 'Garuda Emas',
    shortName: 'Garuda',
    emoji: '🦅',
    accentHex: '#B45309',
    ringHex: '#F59E0B',
    bgSoftHex: '#FEF3C7',
    tagline: 'Cepat terbang melintasi Nusantara',
  },
  {
    id: 'orangutan',
    name: 'Orangutan Cerdas',
    shortName: 'Orangutan',
    emoji: '🦧',
    accentHex: '#C2410C',
    ringHex: '#FB923C',
    bgSoftHex: '#FFEDD5',
    tagline: 'Cermat membangun setiap kota',
  },
  {
    id: 'harimau',
    name: 'Harimau Sumatera',
    shortName: 'Harimau',
    emoji: '🐯',
    accentHex: '#1D4ED8',
    ringHex: '#60A5FA',
    bgSoftHex: '#DBEAFE',
    tagline: 'Berani menaklukkan tantangan',
  },
] as const;

export const TEAM_DEFAULT_NAMES = [
  'Regu Merpati',
  'Regu Garuda',
  'Regu Komodo',
  'Regu Cenderawasih',
] as const;

export const BOARD_THEMES: readonly MonopolyThemeMeta[] = [
  {
    id: 'nusantara',
    name: 'Jelajah Nusantara',
    emoji: '🏝️',
    subtitle: 'Monas, Jam Gadang, Tugu Jogja, Pura Bali, Pinisi & Raja Ampat',
    boardFrameOuterHex: '#5A3825',
    boardFrameInnerHex: '#8C5A3C',
    boardFrameBottomHex: '#3D2416',
    boardTrayHex: '#EAE0D0',
    plazaWaterStartHex: '#E0F5F2',
    plazaWaterEndHex: '#BEE9E4',
    plazaStrokeHex: 'rgba(138, 86, 54, 0.35)',
    tileSurfaceHex: '#FFFDF8',
    tileBorderHex: '#D7C6B0',
    tileBevelHex: '#B7A28A',
    tileTextHex: '#1E293B',
    isDarkSurface: false,
  },
  {
    id: 'planet',
    name: 'Koloni Planet',
    emoji: '🚀',
    subtitle: 'Kubah Mars, Cincin Saturnus, Stasiun Bulan & Mercusuar Bintang',
    boardFrameOuterHex: '#1E293B',
    boardFrameInnerHex: '#334155',
    boardFrameBottomHex: '#0F172A',
    boardTrayHex: '#1E293B',
    plazaWaterStartHex: '#172554',
    plazaWaterEndHex: '#0F172A',
    plazaStrokeHex: 'rgba(56, 189, 248, 0.45)',
    tileSurfaceHex: '#F8FAFC',
    tileBorderHex: '#94A3B8',
    tileBevelHex: '#475569',
    tileTextHex: '#0F172A',
    isDarkSurface: true,
  },
  {
    id: 'wildlife',
    name: 'Kerajaan Satwa',
    emoji: '🌳',
    subtitle: 'Lembah Harimau, Rimba Orangutan, Pulau Komodo & Cenderawasih',
    boardFrameOuterHex: '#2C4A33',
    boardFrameInnerHex: '#46734E',
    boardFrameBottomHex: '#1B3120',
    boardTrayHex: '#DDECD7',
    plazaWaterStartHex: '#DCFCE7',
    plazaWaterEndHex: '#A7F3D0',
    plazaStrokeHex: 'rgba(21, 128, 61, 0.38)',
    tileSurfaceHex: '#FEFDF7',
    tileBorderHex: '#B7D3B0',
    tileBevelHex: '#7D9E75',
    tileTextHex: '#14532D',
    isDarkSurface: false,
  },
] as const;

export const SURPRISE_CARDS: readonly MonopolySurpriseCard[] = [
  {
    id: 'advance_3',
    title: 'Angin Kencang Wisata!',
    description: 'Pionmu melesat maju 3 langkah tambahan menuju tujuan berikutnya!',
    badgeText: 'Maju +3 Langkah',
    emoji: '⛵',
    accentHex: '#0284C7',
  },
  {
    id: 'bonus_200',
    title: 'Hujan Koin Emas!',
    description: 'Penjelajah terpukau oleh catatan belajarmu. Terima +200 Koin Emas!',
    badgeText: '+200 Koin Emas',
    emoji: '🪙',
    accentHex: '#D97706',
  },
  {
    id: 'build_discount_50',
    title: 'Voucher Arsitek Emas!',
    description:
      'Pembangunan atau upgrade monumen berikutnya mendapat diskon 50% Koin!',
    badgeText: 'Diskon Bangun 50%',
    emoji: '🎟️',
    accentHex: '#059669',
  },
] as const;

/**
 * 16 Perimeter tiles arranged clockwise around the 5x5 grid starting at Top-Left (0, 0):
 * Top row:    0(0,0)  1(1,0)  2(2,0)  3(3,0)  4(4,0)
 * Right col:                                   5(4,1)
 *                                              6(4,2)
 *                                              7(4,3)
 * Bottom row: 12(0,4) 11(1,4) 10(2,4) 9(3,4)  8(4,4)
 * Left col:   13(0,3)
 *             14(0,2)
 *             15(0,1)
 */
export const NUSANTARA_BOARD_TILES: readonly MonopolyTileDefinition[] = [
  {
    index: 0,
    col: 0,
    row: 0,
    kind: 'start',
    id: 'start_nusantara',
    name: 'Gerbang Start',
    shortName: 'START',
    emoji: '🏁',
    regionColorHex: '#D97706',
    regionLightHex: '#FEF3C7',
    tagline: 'Melewati atau mendarat memberi +250 Koin & +1 Bintang Putaran!',
  },
  {
    index: 1,
    col: 1,
    row: 0,
    kind: 'city',
    id: 'jam_gadang',
    name: 'Jam Gadang',
    shortName: 'Jam Gadang',
    emoji: '🕰️',
    regionId: 'west',
    regionName: 'Sumatera',
    regionColorHex: '#DC4C3E',
    regionLightHex: '#FEECE9',
    landmarkVisual: 'jam_gadang',
    landmarkLabel: 'Menara Jam Gadang Bukittinggi',
    tagline: 'Ikon megah Sumatera Barat dengan atap bagonjong khas Minang.',
  },
  {
    index: 2,
    col: 2,
    row: 0,
    kind: 'city',
    id: 'danau_toba',
    name: 'Danau Toba',
    shortName: 'Danau Toba',
    emoji: '🏞️',
    regionId: 'west',
    regionName: 'Sumatera',
    regionColorHex: '#DC4C3E',
    regionLightHex: '#FEECE9',
    landmarkVisual: 'danau_toba',
    landmarkLabel: 'Kaldera Danau Toba & Samosir',
    tagline: 'Danau vulkanik terbesar di Asia Tenggara dengan Rumah Bolon.',
  },
  {
    index: 3,
    col: 3,
    row: 0,
    kind: 'city',
    id: 'jembatan_ampera',
    name: 'Jembatan Ampera',
    shortName: 'Ampera',
    emoji: '🌉',
    regionId: 'west',
    regionName: 'Sumatera',
    regionColorHex: '#DC4C3E',
    regionLightHex: '#FEECE9',
    landmarkVisual: 'jembatan_ampera',
    landmarkLabel: 'Jembatan Ampera Sungai Musi',
    tagline: 'Jembatan merah bersejarah kebanggaan masyarakat Palembang.',
  },
  {
    index: 4,
    col: 4,
    row: 0,
    kind: 'surprise',
    id: 'taman_kejutan',
    name: 'Taman Kejutan',
    shortName: 'Kejutan',
    emoji: '🎁',
    regionColorHex: '#7C3AED',
    regionLightHex: '#F3E8FF',
    tagline: 'Buka Kartu Flip Emas berhadiah langkah ekstra, koin, atau diskon!',
  },
  {
    index: 5,
    col: 4,
    row: 1,
    kind: 'city',
    id: 'monas',
    name: 'Monas Jakarta',
    shortName: 'Monas',
    emoji: '🗼',
    regionId: 'java',
    regionName: 'Jawa',
    regionColorHex: '#1D4ED8',
    regionLightHex: '#E8F0FE',
    landmarkVisual: 'monas',
    landmarkLabel: 'Monumen Nasional Jakarta',
    tagline: 'Tugu menjulang dengan lidah api emas lambang semangat kemerdekaan.',
  },
  {
    index: 6,
    col: 4,
    row: 2,
    kind: 'city',
    id: 'gedung_sate',
    name: 'Gedung Sate',
    shortName: 'Gd. Sate',
    emoji: '🏛️',
    regionId: 'java',
    regionName: 'Jawa',
    regionColorHex: '#1D4ED8',
    regionLightHex: '#E8F0FE',
    landmarkVisual: 'gedung_sate',
    landmarkLabel: 'Gedung Sate Bandung',
    tagline: 'Bangunan bersejarah Bandung dengan ornamen enam tusuk sate.',
  },
  {
    index: 7,
    col: 4,
    row: 3,
    kind: 'city',
    id: 'tugu_jogja',
    name: 'Tugu Yogyakarta',
    shortName: 'Tugu Jogja',
    emoji: '⛩️',
    regionId: 'java',
    regionName: 'Jawa',
    regionColorHex: '#1D4ED8',
    regionLightHex: '#E8F0FE',
    landmarkVisual: 'tugu_jogja',
    landmarkLabel: 'Tugu Pal Putih Yogyakarta',
    tagline: 'Simbol persatuan di jantung kota budaya Yogyakarta.',
  },
  {
    index: 8,
    col: 4,
    row: 4,
    kind: 'rest',
    id: 'istirahat_nyaman',
    name: 'Istirahat Nyaman',
    shortName: 'Istirahat',
    emoji: '☕',
    regionColorHex: '#059669',
    regionLightHex: '#ECFDF5',
    tagline: 'Rehat santai menikmati es kelapa segar +50 Koin Santai!',
  },
  {
    index: 9,
    col: 3,
    row: 4,
    kind: 'city',
    id: 'pura_bali',
    name: 'Pura Ulun Danu',
    shortName: 'Pura Bali',
    emoji: '🛕',
    regionId: 'islands',
    regionName: 'Bali & Nusa',
    regionColorHex: '#0F766E',
    regionLightHex: '#E6F9F5',
    landmarkVisual: 'pura_bali',
    landmarkLabel: 'Pura Ulun Danu Beratan Bali',
    tagline: 'Pura bertingkat anggun yang mengapung indah di tepi danau Bali.',
  },
  {
    index: 10,
    col: 2,
    row: 4,
    kind: 'city',
    id: 'pulau_komodo',
    name: 'Pulau Komodo',
    shortName: 'Komodo',
    emoji: '🦎',
    regionId: 'islands',
    regionName: 'Bali & Nusa',
    regionColorHex: '#0F766E',
    regionLightHex: '#E6F9F5',
    landmarkVisual: 'pulau_komodo',
    landmarkLabel: 'Taman Nasional Komodo NTT',
    tagline: 'Habitat asli kadal purba raksasa warisan dunia di Nusa Tenggara.',
  },
  {
    index: 11,
    col: 1,
    row: 4,
    kind: 'city',
    id: 'pantai_pink',
    name: 'Pantai Pink',
    shortName: 'Pantai Pink',
    emoji: '🏖️',
    regionId: 'islands',
    regionName: 'Bali & Nusa',
    regionColorHex: '#0F766E',
    regionLightHex: '#E6F9F5',
    landmarkVisual: 'pantai_pink',
    landmarkLabel: 'Pantai Pasir Merah Muda Lombok',
    tagline: 'Hamparan pasir merah muda berkilau alami di tepi laut biru jernih.',
  },
  {
    index: 12,
    col: 0,
    row: 4,
    kind: 'airport',
    id: 'bandara_nusantara',
    name: 'Bandara Nusantara',
    shortName: 'Bandara',
    emoji: '✈️',
    regionColorHex: '#0369A1',
    regionLightHex: '#E0F2FE',
    tagline: 'Terbang melintasi papan langsung menuju kota impian di seberang!',
  },
  {
    index: 13,
    col: 0,
    row: 3,
    kind: 'city',
    id: 'kapal_pinisi',
    name: 'Kapal Pinisi',
    shortName: 'Pinisi',
    emoji: '⛵',
    regionId: 'east',
    regionName: 'Timur Nusantara',
    regionColorHex: '#C27803',
    regionLightHex: '#FEF7E0',
    landmarkVisual: 'kapal_pinisi',
    landmarkLabel: 'Perahu Layar Pinisi Makassar',
    tagline: 'Karya legendaris pelaut Nusantara yang diakui warisan UNESCO.',
  },
  {
    index: 14,
    col: 0,
    row: 2,
    kind: 'city',
    id: 'danau_sentani',
    name: 'Danau Sentani',
    shortName: 'Sentani',
    emoji: '🛶',
    regionId: 'east',
    regionName: 'Timur Nusantara',
    regionColorHex: '#C27803',
    regionLightHex: '#FEF7E0',
    landmarkVisual: 'danau_sentani',
    landmarkLabel: 'Festival Danau Sentani Papua',
    tagline: 'Keindahan perbukitan hijau dan seni ukir budaya tepi Danau Sentani.',
  },
  {
    index: 15,
    col: 0,
    row: 1,
    kind: 'city',
    id: 'raja_ampat',
    name: 'Raja Ampat',
    shortName: 'Raja Ampat',
    emoji: '🏝️',
    regionId: 'east',
    regionName: 'Timur Nusantara',
    regionColorHex: '#C27803',
    regionLightHex: '#FEF7E0',
    landmarkVisual: 'raja_ampat',
    landmarkLabel: 'Kepulauan Karst Raja Ampat',
    tagline: 'Gugusan pulau zamrud surga bahari paling memukau di timur Indonesia.',
  },
] as const;

export const PLANET_BOARD_TILES: readonly MonopolyTileDefinition[] = [
  {
    index: 0,
    col: 0,
    row: 0,
    kind: 'start',
    id: 'start_planet',
    name: 'Stasiun Start',
    shortName: 'START',
    emoji: '🚀',
    regionColorHex: '#F59E0B',
    regionLightHex: '#FEF3C7',
    tagline: 'Melewati orbit Start memberi +250 Koin & +1 Bintang Orbit!',
  },
  {
    index: 1,
    col: 1,
    row: 0,
    kind: 'city',
    id: 'kawah_merkurius',
    name: 'Kawah Merkurius',
    shortName: 'Merkurius',
    emoji: '☄️',
    regionId: 'west',
    regionName: 'Orbit Dalam',
    regionColorHex: '#E11D48',
    regionLightHex: '#FFE4E6',
    landmarkVisual: 'planet_dome',
    landmarkLabel: 'Kubah Surya Merkurius',
    tagline: 'Pangkalan penangkap energi surya terdekat dengan Matahari.',
  },
  {
    index: 2,
    col: 2,
    row: 0,
    kind: 'city',
    id: 'awan_venus',
    name: 'Awan Venus',
    shortName: 'Venus',
    emoji: '🌤️',
    regionId: 'west',
    regionName: 'Orbit Dalam',
    regionColorHex: '#E11D48',
    regionLightHex: '#FFE4E6',
    landmarkVisual: 'planet_spire',
    landmarkLabel: 'Observatorium Awan Venus',
    tagline: 'Kota melayang megah di atas lapisan awan keemasan Venus.',
  },
  {
    index: 3,
    col: 3,
    row: 0,
    kind: 'city',
    id: 'stasiun_bulan',
    name: 'Stasiun Bulan',
    shortName: 'Bulan',
    emoji: '🌕',
    regionId: 'west',
    regionName: 'Orbit Dalam',
    regionColorHex: '#E11D48',
    regionLightHex: '#FFE4E6',
    landmarkVisual: 'planet_dome',
    landmarkLabel: 'Pangkalan Kawah Tranquility',
    tagline: 'Laboratorium sains antariksa dengan pemandangan Bumi biru.',
  },
  {
    index: 4,
    col: 4,
    row: 0,
    kind: 'surprise',
    id: 'komet_kejutan',
    name: 'Komet Kejutan',
    shortName: 'Kejutan',
    emoji: '🌠',
    regionColorHex: '#7C3AED',
    regionLightHex: '#F3E8FF',
    tagline: 'Buka Kartu Kosmik Emas untuk dorongan roket, koin, atau diskon!',
  },
  {
    index: 5,
    col: 4,
    row: 1,
    kind: 'city',
    id: 'kubah_mars',
    name: 'Kubah Mars',
    shortName: 'Mars',
    emoji: '🔴',
    regionId: 'java',
    regionName: 'Planet Merah',
    regionColorHex: '#EA580C',
    regionLightHex: '#FFEDD5',
    landmarkVisual: 'planet_dome',
    landmarkLabel: 'Bio-Kubah Koloni Mars',
    tagline: 'Taman hidroponik kaca pertama di daratan merah Mars.',
  },
  {
    index: 6,
    col: 4,
    row: 2,
    kind: 'city',
    id: 'lembah_valles',
    name: 'Lembah Valles',
    shortName: 'Valles',
    emoji: '🏔️',
    regionId: 'java',
    regionName: 'Planet Merah',
    regionColorHex: '#EA580C',
    regionLightHex: '#FFEDD5',
    landmarkVisual: 'planet_spire',
    landmarkLabel: 'Menara Ngarai Valles Marineris',
    tagline: 'Ngarai terpanjang di tata surya yang kaya mineral angkasa.',
  },
  {
    index: 7,
    col: 4,
    row: 3,
    kind: 'city',
    id: 'puncak_olympus',
    name: 'Puncak Olympus',
    shortName: 'Olympus',
    emoji: '🌋',
    regionId: 'java',
    regionName: 'Planet Merah',
    regionColorHex: '#EA580C',
    regionLightHex: '#FFEDD5',
    landmarkVisual: 'planet_spire',
    landmarkLabel: 'Mercusuar Olympus Mons',
    tagline: 'Gunung tertinggi di tata surya dengan sinyal navigasi galaksi.',
  },
  {
    index: 8,
    col: 4,
    row: 4,
    kind: 'rest',
    id: 'kubah_istirahat',
    name: 'Kubah Istirahat',
    shortName: 'Istirahat',
    emoji: '🛸',
    regionColorHex: '#059669',
    regionLightHex: '#ECFDF5',
    tagline: 'Isi ulang oksigen & daya roket +50 Koin Antariksa!',
  },
  {
    index: 9,
    col: 3,
    row: 4,
    kind: 'city',
    id: 'badai_jupiter',
    name: 'Orbit Jupiter',
    shortName: 'Jupiter',
    emoji: '🌀',
    regionId: 'islands',
    regionName: 'Raksasa Gas',
    regionColorHex: '#7C3AED',
    regionLightHex: '#F3E8FF',
    landmarkVisual: 'planet_ring',
    landmarkLabel: 'Stasiun Cincin Jupiter',
    tagline: 'Wahana penjelajah gas raksasa yang mengitari Bintik Merah.',
  },
  {
    index: 10,
    col: 2,
    row: 4,
    kind: 'city',
    id: 'cincin_saturnus',
    name: 'Cincin Saturnus',
    shortName: 'Saturnus',
    emoji: '🪐',
    regionId: 'islands',
    regionName: 'Raksasa Gas',
    regionColorHex: '#7C3AED',
    regionLightHex: '#F3E8FF',
    landmarkVisual: 'planet_ring',
    landmarkLabel: 'Gerbang Cincin Es Saturnus',
    tagline: 'Stasiun wisata kristal yang melayang di tengah cincin es berkilau.',
  },
  {
    index: 11,
    col: 1,
    row: 4,
    kind: 'city',
    id: 'bulan_titan',
    name: 'Bulan Titan',
    shortName: 'Titan',
    emoji: '🌙',
    regionId: 'islands',
    regionName: 'Raksasa Gas',
    regionColorHex: '#7C3AED',
    regionLightHex: '#F3E8FF',
    landmarkVisual: 'planet_dome',
    landmarkLabel: 'Pelabuhan Danau Titan',
    tagline: 'Satelit berkabut oranye dengan stasiun riset atmosfer unik.',
  },
  {
    index: 12,
    col: 0,
    row: 4,
    kind: 'airport',
    id: 'portal_warp',
    name: 'Portal Warp',
    shortName: 'Warp',
    emoji: '🌌',
    regionColorHex: '#0284C7',
    regionLightHex: '#E0F2FE',
    tagline: 'Lompatan hiper-ruang langsung menuju koloni planet di seberang!',
  },
  {
    index: 13,
    col: 0,
    row: 3,
    kind: 'city',
    id: 'awan_uranus',
    name: 'Awan Uranus',
    shortName: 'Uranus',
    emoji: '💠',
    regionId: 'east',
    regionName: 'Batas Galaksi',
    regionColorHex: '#0284C7',
    regionLightHex: '#E0F2FE',
    landmarkVisual: 'planet_ring',
    landmarkLabel: 'Stasiun Biru Uranus',
    tagline: 'Planet biru zamrud yang berotasi miring menawan di tepi tata surya.',
  },
  {
    index: 14,
    col: 0,
    row: 2,
    kind: 'city',
    id: 'samudra_neptunus',
    name: 'Angin Neptunus',
    shortName: 'Neptunus',
    emoji: '🌊',
    regionId: 'east',
    regionName: 'Batas Galaksi',
    regionColorHex: '#0284C7',
    regionLightHex: '#E0F2FE',
    landmarkVisual: 'planet_dome',
    landmarkLabel: 'Kubah Badai Biru Neptunus',
    tagline: 'Pangkalan penangkap angin super kencang di ujung tata surya.',
  },
  {
    index: 15,
    col: 0,
    row: 1,
    kind: 'city',
    id: 'mercusuar_bintang',
    name: 'Mercusuar Bintang',
    shortName: 'Bintang',
    emoji: '⭐',
    regionId: 'east',
    regionName: 'Batas Galaksi',
    regionColorHex: '#0284C7',
    regionLightHex: '#E0F2FE',
    landmarkVisual: 'planet_spire',
    landmarkLabel: 'Citadel Bintang Galaksi',
    tagline: 'Menara pemandu cahaya emas di gerbang petualangan antar-bintang.',
  },
] as const;

export const WILDLIFE_BOARD_TILES: readonly MonopolyTileDefinition[] = [
  {
    index: 0,
    col: 0,
    row: 0,
    kind: 'start',
    id: 'start_wildlife',
    name: 'Gerbang Rimba',
    shortName: 'START',
    emoji: '🌿',
    regionColorHex: '#D97706',
    regionLightHex: '#FEF3C7',
    tagline: 'Melewati Gerbang Rimba memberi +250 Koin & +1 Bintang Konservasi!',
  },
  {
    index: 1,
    col: 1,
    row: 0,
    kind: 'city',
    id: 'lembah_harimau',
    name: 'Lembah Harimau',
    shortName: 'Harimau',
    emoji: '🐯',
    regionId: 'west',
    regionName: 'Rimba Sumatera',
    regionColorHex: '#15803D',
    regionLightHex: '#DCFCE7',
    landmarkVisual: 'wildlife_canopy',
    landmarkLabel: 'Suaka Harimau Leuser',
    tagline: 'Hutan hujan lebat rumah sang penjaga rimba Sumatera.',
  },
  {
    index: 2,
    col: 2,
    row: 0,
    kind: 'city',
    id: 'sungai_gajah',
    name: 'Sungai Gajah',
    shortName: 'Gajah',
    emoji: '🐘',
    regionId: 'west',
    regionName: 'Rimba Sumatera',
    regionColorHex: '#15803D',
    regionLightHex: '#DCFCE7',
    landmarkVisual: 'wildlife_waterfall',
    landmarkLabel: 'Taman Konservasi Way Kambas',
    tagline: 'Tepian sungai jernih tempat kawanan gajah bermain bersama.',
  },
  {
    index: 3,
    col: 3,
    row: 0,
    kind: 'city',
    id: 'taman_badak',
    name: 'Taman Badak',
    shortName: 'Badak',
    emoji: '🦏',
    regionId: 'west',
    regionName: 'Rimba Sumatera',
    regionColorHex: '#15803D',
    regionLightHex: '#DCFCE7',
    landmarkVisual: 'wildlife_sanctuary',
    landmarkLabel: 'Cagar Alam Badak Ujung Kulon',
    tagline: 'Habitat lestari satwa langka kebanggaan dunia di tepi pantai.',
  },
  {
    index: 4,
    col: 4,
    row: 0,
    kind: 'surprise',
    id: 'hutan_kejutan',
    name: 'Hutan Kejutan',
    shortName: 'Kejutan',
    emoji: '🎁',
    regionColorHex: '#7C3AED',
    regionLightHex: '#F3E8FF',
    tagline: 'Temukan Kartu Rimba Emas berhadiah langkah ekstra, koin, atau diskon!',
  },
  {
    index: 5,
    col: 4,
    row: 1,
    kind: 'city',
    id: 'rimba_orangutan',
    name: 'Rimba Orangutan',
    shortName: 'Orangutan',
    emoji: '🦧',
    regionId: 'java',
    regionName: 'Hutan Borneo',
    regionColorHex: '#B45309',
    regionLightHex: '#FEF3C7',
    landmarkVisual: 'wildlife_canopy',
    landmarkLabel: 'Taman Nasional Tanjung Puting',
    tagline: 'Kanopi pohon raksasa tempat orangutan cerdas berayun bebas.',
  },
  {
    index: 6,
    col: 4,
    row: 2,
    kind: 'city',
    id: 'teluk_bekantan',
    name: 'Teluk Bekantan',
    shortName: 'Bekantan',
    emoji: '🐒',
    regionId: 'java',
    regionName: 'Hutan Borneo',
    regionColorHex: '#B45309',
    regionLightHex: '#FEF3C7',
    landmarkVisual: 'wildlife_waterfall',
    landmarkLabel: 'Suaka Bakau Bekantan',
    tagline: 'Hutan bakau hijau yang rimbun di sepanjang muara sungai Borneo.',
  },
  {
    index: 7,
    col: 4,
    row: 3,
    kind: 'city',
    id: 'bukit_enggang',
    name: 'Bukit Enggang',
    shortName: 'Enggang',
    emoji: '🪶',
    regionId: 'java',
    regionName: 'Hutan Borneo',
    regionColorHex: '#B45309',
    regionLightHex: '#FEF3C7',
    landmarkVisual: 'wildlife_sanctuary',
    landmarkLabel: 'Menara Pantau Burung Rangkong',
    tagline: 'Puncak pepohonan tinggi tempat burung enggang mengepakkan sayap.',
  },
  {
    index: 8,
    col: 4,
    row: 4,
    kind: 'rest',
    id: 'mata_air_tenang',
    name: 'Mata Air Tenang',
    shortName: 'Istirahat',
    emoji: '💧',
    regionColorHex: '#059669',
    regionLightHex: '#ECFDF5',
    tagline: 'Beristirahat di tepi telaga rimba yang sejuk +50 Koin Alam!',
  },
  {
    index: 9,
    col: 3,
    row: 4,
    kind: 'city',
    id: 'suaka_komodo',
    name: 'Pulau Komodo',
    shortName: 'Komodo',
    emoji: '🦎',
    regionId: 'islands',
    regionName: 'Sabana Nusa',
    regionColorHex: '#0F766E',
    regionLightHex: '#CCFBF1',
    landmarkVisual: 'wildlife_sanctuary',
    landmarkLabel: 'Suaka Komodo Sabana Emas',
    tagline: 'Bukit sabana eksotis rumah kadal purba raksasa Indonesia.',
  },
  {
    index: 10,
    col: 2,
    row: 4,
    kind: 'city',
    id: 'teluk_penyu',
    name: 'Teluk Penyu',
    shortName: 'Penyu',
    emoji: '🐢',
    regionId: 'islands',
    regionName: 'Sabana Nusa',
    regionColorHex: '#0F766E',
    regionLightHex: '#CCFBF1',
    landmarkVisual: 'wildlife_waterfall',
    landmarkLabel: 'Konservasi Penyu Hijau',
    tagline: 'Pantai bersih tempat tukik kecil memulai petualangan ke samudra.',
  },
  {
    index: 11,
    col: 1,
    row: 4,
    kind: 'city',
    id: 'padang_rusa',
    name: 'Padang Rusa',
    shortName: 'Rusa',
    emoji: '🦌',
    regionId: 'islands',
    regionName: 'Sabana Nusa',
    regionColorHex: '#0F766E',
    regionLightHex: '#CCFBF1',
    landmarkVisual: 'wildlife_canopy',
    landmarkLabel: 'Padang Savana Baluran',
    tagline: 'Hamparan rumput keemasan tempat kawanan rusa berlari riang.',
  },
  {
    index: 12,
    col: 0,
    row: 4,
    kind: 'airport',
    id: 'jembatan_kanopi',
    name: 'Sayap Kanopi',
    shortName: 'Terbang',
    emoji: '🦜',
    regionColorHex: '#0284C7',
    regionLightHex: '#E0F2FE',
    tagline: 'Terbang bersama kawanan burung melintasi puncak hutan ke seberang!',
  },
  {
    index: 13,
    col: 0,
    row: 3,
    kind: 'city',
    id: 'hutan_cenderawasih',
    name: 'Cenderawasih',
    shortName: 'Cendrawasih',
    emoji: '🦜',
    regionId: 'east',
    regionName: 'Surga Papua',
    regionColorHex: '#0369A1',
    regionLightHex: '#E0F2FE',
    landmarkVisual: 'wildlife_canopy',
    landmarkLabel: 'Cagar Burung Surga Papua',
    tagline: 'Hutan berkabut tempat tarian indah burung Cenderawasih.',
  },
  {
    index: 14,
    col: 0,
    row: 2,
    kind: 'city',
    id: 'lembah_kasuari',
    name: 'Lembah Kasuari',
    shortName: 'Kasuari',
    emoji: '🦚',
    regionId: 'east',
    regionName: 'Surga Papua',
    regionColorHex: '#0369A1',
    regionLightHex: '#E0F2FE',
    landmarkVisual: 'wildlife_sanctuary',
    landmarkLabel: 'Lembah Konservasi Lorentz',
    tagline: 'Lembah hijau sejuk rumah burung Kasuari bertopi mahkota.',
  },
  {
    index: 15,
    col: 0,
    row: 1,
    kind: 'city',
    id: 'teluk_paus',
    name: 'Teluk Paus Biru',
    shortName: 'Paus Biru',
    emoji: '🐋',
    regionId: 'east',
    regionName: 'Surga Papua',
    regionColorHex: '#0369A1',
    regionLightHex: '#E0F2FE',
    landmarkVisual: 'wildlife_waterfall',
    landmarkLabel: 'Taman Laut Teluk Cenderawasih',
    tagline: 'Lautan biru jernih tempat paus raksasa berenang damai.',
  },
] as const;

export const REGION_CITY_INDICES: Record<MonopolyRegionId, readonly number[]> = {
  west: [1, 2, 3],
  java: [5, 6, 7],
  islands: [9, 10, 11],
  east: [13, 14, 15],
};

export const REGION_LABELS: Record<MonopolyRegionId, string> = {
  west: 'Wilayah Sumatera',
  java: 'Wilayah Jawa',
  islands: 'Wilayah Bali & Nusa',
  east: 'Wilayah Timur Nusantara',
};

export const THEME_REGION_LABELS: Record<
  MonopolyBoardThemeId,
  Record<MonopolyRegionId, string>
> = {
  nusantara: REGION_LABELS,
  planet: {
    west: 'Sektor Orbit Dalam',
    java: 'Sektor Planet Merah',
    islands: 'Sektor Raksasa Gas',
    east: 'Sektor Batas Galaksi',
  },
  wildlife: {
    west: 'Rimba Sumatera',
    java: 'Hutan Borneo',
    islands: 'Sabana Nusa',
    east: 'Surga Papua',
  },
};

export function getRegionLabelsForTheme(
  themeId: MonopolyBoardThemeId,
): Record<MonopolyRegionId, string> {
  return THEME_REGION_LABELS[themeId] ?? REGION_LABELS;
}

export function getRegionPreviewForTheme(themeId: MonopolyBoardThemeId): Array<{
  id: MonopolyRegionId;
  name: string;
  cities: string;
  color: string;
}> {
  const tiles = getBoardTilesForTheme(themeId);
  const regions: MonopolyRegionId[] = ['west', 'java', 'islands', 'east'];
  return regions.map((regionId) => {
    const indices = REGION_CITY_INDICES[regionId];
    const regionTiles = indices.map((idx) => tiles[idx]);
    return {
      id: regionId,
      name: regionTiles[0]?.regionName ?? getRegionLabelsForTheme(themeId)[regionId],
      cities: regionTiles.map((t) => t.shortName).join(' · '),
      color: regionTiles[0]?.regionColorHex ?? '#0F766E',
    };
  });
}

export function getBoardTilesForTheme(
  themeId: MonopolyBoardThemeId,
): readonly MonopolyTileDefinition[] {
  if (themeId === 'planet') return PLANET_BOARD_TILES;
  if (themeId === 'wildlife') return WILDLIFE_BOARD_TILES;
  return NUSANTARA_BOARD_TILES;
}

export function getTileByIndex(
  index: number,
  themeId: MonopolyBoardThemeId = 'nusantara',
): MonopolyTileDefinition {
  const tiles = getBoardTilesForTheme(themeId);
  const safeIndex =
    ((Math.floor(index) % BOARD_TILE_COUNT) + BOARD_TILE_COUNT) %
    BOARD_TILE_COUNT;
  return tiles[safeIndex];
}

export function getPawnById(pawnId: MonopolyPawnId): MonopolyPawnDefinition {
  return (
    PAWN_MASCOTS.find((item) => item.id === pawnId) ?? PAWN_MASCOTS[0]
  );
}
