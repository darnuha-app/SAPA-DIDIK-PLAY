import type {GhostId, GhostProfile} from './types';

/**
 * Catalog of 7 friendly-spooky Indonesian folklore ghosts synchronized with
 * Reference Sheet 3 and Spec v2.0.0 §5 & §6.2.
 */
export const GHOST_ROSTER: readonly GhostProfile[] = [
  {
    id: 'pocong',
    displayLabel: 'Pocong Lompat',
    folkloreSubtitle: 'Lompat parabola berirama',
    sealHp: 1,
    trait: 'RITME_STABIL',
    traitTitle: 'Ritme Stabil',
    traitDescription:
      'Melompat konstan dan ramah pemula; ideal untuk pemanasan berhitung cepat.',
    motionPattern: 'hop_parabola',
    auraHex: '#E2E8F0',
    badgeHex: '#334155',
    pointsMultiplier: 1.0,
    telegraphBaseMs: 8000,
    baseSpeed: 0.085,
    minWave: 1,
    isBossEligible: false,
    sprite: {
      id: 'pocong',
      src: '/assets/pemburu-hantu-angka/ghosts/pocong.png',
      width: 512,
      height: 512,
      pivotX: 0.5,
      pivotY: 0.94,
    },
  },
  {
    id: 'kuntilanak',
    displayLabel: 'Kuntilanak Bayang',
    folkloreSubtitle: 'Melayang halus mengikuti gelombang',
    sealHp: 1,
    trait: 'GANGGUAN_VISIBILITAS',
    traitTitle: 'Bayang Berkedip',
    traitDescription:
      'Mengaburkan opsi tipis di 2 detik akhir (dinonaktifkan otomatis saat Mode Ramah SD).',
    motionPattern: 'float_sine',
    auraHex: '#7DD3FC',
    badgeHex: '#0369A1',
    pointsMultiplier: 1.15,
    telegraphBaseMs: 7500,
    baseSpeed: 0.095,
    minWave: 1,
    isBossEligible: false,
    sprite: {
      id: 'kuntilanak',
      src: '/assets/pemburu-hantu-angka/ghosts/kuntilanak.png',
      width: 512,
      height: 512,
      pivotX: 0.5,
      pivotY: 0.45,
    },
  },
  {
    id: 'genderuwo',
    displayLabel: 'Genderuwo Lorong',
    folkloreSubtitle: 'Penjaga rimba bertubuh besar',
    sealHp: 2,
    trait: 'ARMOR_ANGKA',
    traitTitle: 'Perisai Angka (2 HP)',
    traitDescription:
      'Butuh 2 jawaban benar beruntun, atau 1 tembakan saat Segel Ganda aktif (Streak ≥ 2).',
    motionPattern: 'heavy_stomp',
    auraHex: '#84CC16',
    badgeHex: '#3F6212',
    pointsMultiplier: 1.45,
    telegraphBaseMs: 9200,
    baseSpeed: 0.068,
    minWave: 2,
    isBossEligible: true,
    sprite: {
      id: 'genderuwo',
      src: '/assets/pemburu-hantu-angka/ghosts/genderuwo.png',
      width: 640,
      height: 640,
      pivotX: 0.5,
      pivotY: 0.95,
    },
  },
  {
    id: 'tuyul',
    displayLabel: 'Tuyul Gesit',
    folkloreSubtitle: 'Pelari lincah jalur zig-zag',
    sealHp: 1,
    trait: 'PENCURI_WAKTU',
    traitTitle: 'Pencuri Waktu',
    traitDescription:
      'Berlari lincah; bila berhasil menembus garis batas akan memangkas bonus waktu ronde.',
    motionPattern: 'zigzag_peek',
    auraHex: '#34D399',
    badgeHex: '#065F46',
    pointsMultiplier: 1.2,
    telegraphBaseMs: 6800,
    baseSpeed: 0.112,
    minWave: 1,
    isBossEligible: false,
    sprite: {
      id: 'tuyul',
      src: '/assets/pemburu-hantu-angka/ghosts/tuyul.png',
      width: 512,
      height: 512,
      pivotX: 0.5,
      pivotY: 0.92,
    },
  },
  {
    id: 'sundel',
    displayLabel: 'Kuntilanak Putih',
    folkloreSubtitle: 'Melayang anggun berkebaya gading',
    sealHp: 1,
    trait: 'PENJEBAK_DISTRKTOR',
    traitTitle: 'Pengecoh Mirip',
    traitDescription:
      'Menyelipkan minimal 1 angka pengecoh yang sangat mendekati jawaban asli.',
    motionPattern: 'smooth_drift',
    auraHex: '#FDE68A',
    badgeHex: '#92400E',
    pointsMultiplier: 1.25,
    telegraphBaseMs: 7800,
    baseSpeed: 0.09,
    minWave: 2,
    isBossEligible: false,
    sprite: {
      id: 'sundel',
      src: '/assets/pemburu-hantu-angka/ghosts/sundel.png',
      width: 512,
      height: 512,
      pivotX: 0.5,
      pivotY: 0.55,
    },
  },
  {
    id: 'wewe',
    displayLabel: 'Nenek Mistik',
    folkloreSubtitle: 'Penjaga kabut hutan tua',
    sealHp: 2,
    trait: 'KABUT_JALUR',
    traitTitle: 'Kabut Jalur',
    traitDescription:
      'Menyapu jalur dengan kabut tipis sesaat sebelum wujudnya terlihat jelas oleh senter.',
    motionPattern: 'mist_emerge',
    auraHex: '#2DD4BF',
    badgeHex: '#115E59',
    pointsMultiplier: 1.35,
    telegraphBaseMs: 8400,
    baseSpeed: 0.078,
    minWave: 3,
    isBossEligible: true,
    sprite: {
      id: 'wewe',
      src: '/assets/pemburu-hantu-angka/ghosts/wewe.png',
      width: 640,
      height: 640,
      pivotX: 0.5,
      pivotY: 0.65,
    },
  },
  {
    id: 'jenglot',
    displayLabel: 'Jenglot Segel',
    folkloreSubtitle: 'Roh kuno kecil berenergi kilat',
    sealHp: 1,
    trait: 'TIMER_PENDEK',
    traitTitle: 'Timer Kilat (+40%)',
    traitDescription:
      'Jendela waktu segel lebih singkat, tetapi memberi bonus skor +40% bila tertangkap.',
    motionPattern: 'micro_jitter',
    auraHex: '#FBBF24',
    badgeHex: '#B45309',
    pointsMultiplier: 1.4,
    telegraphBaseMs: 6000,
    baseSpeed: 0.118,
    minWave: 2,
    isBossEligible: false,
    sprite: {
      id: 'jenglot',
      src: '/assets/pemburu-hantu-angka/ghosts/jenglot.png',
      width: 512,
      height: 512,
      pivotX: 0.5,
      pivotY: 0.85,
    },
  },
] as const;

export const GHOST_ROSTER_MAP: Record<GhostId, GhostProfile> = {
  pocong: GHOST_ROSTER[0],
  kuntilanak: GHOST_ROSTER[1],
  genderuwo: GHOST_ROSTER[2],
  tuyul: GHOST_ROSTER[3],
  sundel: GHOST_ROSTER[4],
  wewe: GHOST_ROSTER[5],
  jenglot: GHOST_ROSTER[6],
};

export function getGhostProfile(id: GhostId): GhostProfile {
  return GHOST_ROSTER_MAP[id];
}

export function getEligibleGhostsForWave(wave: number): GhostProfile[] {
  const safeWave = Math.max(1, Math.floor(wave));
  return GHOST_ROSTER.filter((g) => g.minWave <= safeWave);
}
