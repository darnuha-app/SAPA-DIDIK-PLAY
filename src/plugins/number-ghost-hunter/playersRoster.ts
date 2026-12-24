import type {HunterAvatarId, HunterAvatarProfile} from './types';

/**
 * Roster of 6 Islamic 2.5D Hunter Avatars synchronized with Reference Sheet 2
 * and Spec v2.0.0 §4 (unique pedestal colors & signature light tools).
 */
export const HUNTER_AVATARS: readonly HunterAvatarProfile[] = [
  {
    id: 'reza',
    slotNumber: 1,
    name: 'Reza',
    gender: 'L',
    pedestalLabel: 'Oranye-Amber',
    pedestalTopHex: '#FDBA74',
    pedestalMidHex: '#EA580C',
    pedestalEdgeHex: '#9A3412',
    glowHex: '#FB923C',
    beamHex: '#FEF08A',
    accentTextHex: '#FFEDD5',
    styleSummary: 'Peci merah, syal Nusantara, senter klasik',
    lightTool: 'senter',
    sprite: {
      id: 'reza',
      src: '/assets/pemburu-hantu-angka/avatars/reza.png',
      width: 512,
      height: 512,
      pivotX: 0.5,
      pivotY: 0.94,
    },
  },
  {
    id: 'andi',
    slotNumber: 2,
    name: 'Andi',
    gender: 'L',
    pedestalLabel: 'Biru Langit',
    pedestalTopHex: '#7DD3FC',
    pedestalMidHex: '#0284C7',
    pedestalEdgeHex: '#075985',
    glowHex: '#38BDF8',
    beamHex: '#BAE6FD',
    accentTextHex: '#E0F2FE',
    styleSummary: 'Peci putih, kacamata, hoodie gelap',
    lightTool: 'senter',
    sprite: {
      id: 'andi',
      src: '/assets/pemburu-hantu-angka/avatars/andi.png',
      width: 512,
      height: 512,
      pivotX: 0.5,
      pivotY: 0.94,
    },
  },
  {
    id: 'bimo',
    slotNumber: 3,
    name: 'Bimo',
    gender: 'L',
    pedestalLabel: 'Hijau Zamrud',
    pedestalTopHex: '#6EE7B7',
    pedestalMidHex: '#059669',
    pedestalEdgeHex: '#065F46',
    glowHex: '#34D399',
    beamHex: '#A7F3D0',
    accentTextHex: '#D1FAE5',
    styleSummary: 'Peci hijau motif, rompi denim petualang',
    lightTool: 'senter',
    sprite: {
      id: 'bimo',
      src: '/assets/pemburu-hantu-angka/avatars/bimo.png',
      width: 512,
      height: 512,
      pivotX: 0.5,
      pivotY: 0.94,
    },
  },
  {
    id: 'siti',
    slotNumber: 4,
    name: 'Siti',
    gender: 'P',
    pedestalLabel: 'Merah Muda',
    pedestalTopHex: '#F9A8D4',
    pedestalMidHex: '#DB2777',
    pedestalEdgeHex: '#9D174D',
    glowHex: '#F472B6',
    beamHex: '#FCE7F3',
    accentTextHex: '#FCE7F3',
    styleSummary: 'Hijab zaitun, pin bunga, jaket lapangan',
    lightTool: 'senter',
    sprite: {
      id: 'siti',
      src: '/assets/pemburu-hantu-angka/avatars/siti.png',
      width: 512,
      height: 512,
      pivotX: 0.5,
      pivotY: 0.94,
    },
  },
  {
    id: 'nisa',
    slotNumber: 5,
    name: 'Nisa',
    gender: 'P',
    pedestalLabel: 'Ungu Amethyst',
    pedestalTopHex: '#D8B4FE',
    pedestalMidHex: '#7C3AED',
    pedestalEdgeHex: '#5B21B6',
    glowHex: '#A78BFA',
    beamHex: '#FDE68A',
    accentTextHex: '#EDE9FE',
    styleSummary: 'Hijab ungu, gamis motif, lentera emas',
    lightTool: 'lentera',
    sprite: {
      id: 'nisa',
      src: '/assets/pemburu-hantu-angka/avatars/nisa.png',
      width: 512,
      height: 512,
      pivotX: 0.5,
      pivotY: 0.94,
    },
  },
  {
    id: 'maya',
    slotNumber: 6,
    name: 'Maya',
    gender: 'P',
    pedestalLabel: 'Kuning Emas',
    pedestalTopHex: '#FDE047',
    pedestalMidHex: '#D97706',
    pedestalEdgeHex: '#92400E',
    glowHex: '#FBBF24',
    beamHex: '#FEF9C3',
    accentTextHex: '#FEF3C7',
    styleSummary: 'Hijab terakota, jaket petualang jingga',
    lightTool: 'senter',
    sprite: {
      id: 'maya',
      src: '/assets/pemburu-hantu-angka/avatars/maya.png',
      width: 512,
      height: 512,
      pivotX: 0.5,
      pivotY: 0.94,
    },
  },
] as const;

export const HUNTER_AVATAR_MAP: Record<HunterAvatarId, HunterAvatarProfile> = {
  reza: HUNTER_AVATARS[0],
  andi: HUNTER_AVATARS[1],
  bimo: HUNTER_AVATARS[2],
  siti: HUNTER_AVATARS[3],
  nisa: HUNTER_AVATARS[4],
  maya: HUNTER_AVATARS[5],
};

export function getHunterAvatar(id: HunterAvatarId): HunterAvatarProfile {
  return HUNTER_AVATAR_MAP[id];
}

/**
 * Guarantees unique pedestal avatars across 1–4 players (Spec §4 note).
 * Preserves valid non-duplicate picks and fills conflicts from remaining roster slots.
 */
export function allocateUniqueAvatars(
  playerCount: 1 | 2 | 3 | 4,
  preferred: readonly HunterAvatarId[] = [],
): HunterAvatarId[] {
  const used = new Set<HunterAvatarId>();
  const result: HunterAvatarId[] = [];
  const allIds = HUNTER_AVATARS.map((a) => a.id);

  for (let i = 0; i < playerCount; i++) {
    const candidate = preferred[i];
    if (candidate && candidate in HUNTER_AVATAR_MAP && !used.has(candidate)) {
      used.add(candidate);
      result.push(candidate);
    } else {
      const nextFree = allIds.find((id) => !used.has(id)) ?? allIds[i % allIds.length];
      used.add(nextFree);
      result.push(nextFree);
    }
  }
  return result;
}
