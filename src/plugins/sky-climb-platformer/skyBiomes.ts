export type SkyBiomeId =
  | 'lembah_awan_pagi'
  | 'kepulauan_pelangi_senja'
  | 'istana_awan_kristal'
  | 'badai_aurora_stratosfer'
  | 'singgasana_angkasa';

export type SkyMascotId = 'astronaut' | 'fox' | 'garuda';

export interface SkyBiomeSpec {
  id: SkyBiomeId;
  summitIndex: number;
  name: string;
  minAltitudeM: number;
  maxAltitudeM: number;
  skyTopHex: string;
  skyMidHex: string;
  skyBottomHex: string;
  godRayHex: string;
  godRayAlpha: number;
  islandTopHex: string;
  islandRimHex: string;
  islandCliffFrontHex: string;
  islandCliffSideHex: string;
  waterfallHex: string;
  cloudTintHex: string;
  relicName: string;
  relicEmoji: string;
}

export const SKY_BIOMES: readonly SkyBiomeSpec[] = [
  {
    id: 'lembah_awan_pagi',
    summitIndex: 1,
    name: 'Lembah Awan Pagi',
    minAltitudeM: 0,
    maxAltitudeM: 250,
    skyTopHex: '#0284C7',
    skyMidHex: '#38BDF8',
    skyBottomHex: '#E0F2FE',
    godRayHex: '#FEF08A',
    godRayAlpha: 0.22,
    islandTopHex: '#22C55E',
    islandRimHex: '#86EFAC',
    islandCliffFrontHex: '#92400E',
    islandCliffSideHex: '#78350F',
    waterfallHex: '#7DD3FC',
    cloudTintHex: '#FFFFFF',
    relicName: 'Sayap Embun Pagi',
    relicEmoji: '🌤️',
  },
  {
    id: 'kepulauan_pelangi_senja',
    summitIndex: 2,
    name: 'Kepulauan Pelangi Senja',
    minAltitudeM: 250,
    maxAltitudeM: 500,
    skyTopHex: '#6D28D9',
    skyMidHex: '#EC4899',
    skyBottomHex: '#FDBA74',
    godRayHex: '#FDE047',
    godRayAlpha: 0.2,
    islandTopHex: '#F59E0B',
    islandRimHex: '#FDE68A',
    islandCliffFrontHex: '#9A3412',
    islandCliffSideHex: '#7C2D12',
    waterfallHex: '#F9A8D4',
    cloudTintHex: '#FFF1F2',
    relicName: 'Sayap Pelangi Senja',
    relicEmoji: '🌈',
  },
  {
    id: 'istana_awan_kristal',
    summitIndex: 3,
    name: 'Istana Awan Kristal',
    minAltitudeM: 500,
    maxAltitudeM: 750,
    skyTopHex: '#1E3A8A',
    skyMidHex: '#0EA5E9',
    skyBottomHex: '#BAE6FD',
    godRayHex: '#A5F3FC',
    godRayAlpha: 0.19,
    islandTopHex: '#E2E8F0',
    islandRimHex: '#FFFFFF',
    islandCliffFrontHex: '#475569',
    islandCliffSideHex: '#334155',
    waterfallHex: '#67E8F9',
    cloudTintHex: '#F0F9FF',
    relicName: 'Sayap Kristal Langit',
    relicEmoji: '💎',
  },
  {
    id: 'badai_aurora_stratosfer',
    summitIndex: 4,
    name: 'Badai Aurora Stratosfer',
    minAltitudeM: 750,
    maxAltitudeM: 1000,
    skyTopHex: '#0F172A',
    skyMidHex: '#1E1B4B',
    skyBottomHex: '#065F46',
    godRayHex: '#34D399',
    godRayAlpha: 0.2,
    islandTopHex: '#10B981',
    islandRimHex: '#6EE7B7',
    islandCliffFrontHex: '#312E81',
    islandCliffSideHex: '#1E1B4B',
    waterfallHex: '#5EEAD4',
    cloudTintHex: '#CCFBF1',
    relicName: 'Sayap Aurora Utara',
    relicEmoji: '✨',
  },
  {
    id: 'singgasana_angkasa',
    summitIndex: 5,
    name: 'Singgasana Angkasa Nusantara',
    minAltitudeM: 1000,
    maxAltitudeM: 1250,
    skyTopHex: '#020617',
    skyMidHex: '#1E1B4B',
    skyBottomHex: '#4C1D95',
    godRayHex: '#FACC15',
    godRayAlpha: 0.24,
    islandTopHex: '#FACC15',
    islandRimHex: '#FEF08A',
    islandCliffFrontHex: '#4338CA',
    islandCliffSideHex: '#312E81',
    waterfallHex: '#FDE047',
    cloudTintHex: '#EDE9FE',
    relicName: 'Sayap Garuda Maharaja',
    relicEmoji: '👑',
  },
];

export interface SkyMascotSpec {
  id: SkyMascotId;
  name: string;
  emoji: string;
  tagline: string;
  bodyHex: string;
  accentHex: string;
  wingBaseHex: string;
}

export const SKY_MASCOTS: readonly SkyMascotSpec[] = [
  {
    id: 'astronaut',
    name: 'Astronot Cilik',
    emoji: '👨‍🚀',
    tagline: 'Helm kaca & roket bintang',
    bodyHex: '#F8FAFC',
    accentHex: '#0284C7',
    wingBaseHex: '#38BDF8',
  },
  {
    id: 'fox',
    name: 'Rubah Terbang',
    emoji: '🦊',
    tagline: 'Lincah & kacamata penerbang',
    bodyHex: '#F97316',
    accentHex: '#FEF3C7',
    wingBaseHex: '#FB923C',
  },
  {
    id: 'garuda',
    name: 'Pendekar Garuda',
    emoji: '🦅',
    tagline: 'Mahkota emas & sayap Nusantara',
    bodyHex: '#F59E0B',
    accentHex: '#B91C1C',
    wingBaseHex: '#FACC15',
  },
];

export function getBiomeForAltitude(altitudeM: number): SkyBiomeSpec {
  for (let i = SKY_BIOMES.length - 1; i >= 0; i -= 1) {
    if (altitudeM >= SKY_BIOMES[i].minAltitudeM) {
      return SKY_BIOMES[i];
    }
  }
  return SKY_BIOMES[0];
}

export function getMascotSpec(id: SkyMascotId): SkyMascotSpec {
  return SKY_MASCOTS.find((m) => m.id === id) ?? SKY_MASCOTS[0];
}

export interface SkyTeamRelayColorSpec {
  defaultName: string;
  scarfHex: string;
  badgeBgHex: string;
  emoji: string;
}

export const TEAM_RELAY_PALETTE: readonly SkyTeamRelayColorSpec[] = [
  {
    defaultName: 'Regu Garuda',
    scarfHex: '#0284C7',
    badgeBgHex: '#E0F2FE',
    emoji: '🦅',
  },
  {
    defaultName: 'Regu Elang',
    scarfHex: '#DC2626',
    badgeBgHex: '#FEE2E2',
    emoji: '🔥',
  },
  {
    defaultName: 'Regu Merpati',
    scarfHex: '#059669',
    badgeBgHex: '#DCFCE7',
    emoji: '🌿',
  },
  {
    defaultName: 'Regu Rajawali',
    scarfHex: '#D97706',
    badgeBgHex: '#FEF3C7',
    emoji: '⚡',
  },
];

