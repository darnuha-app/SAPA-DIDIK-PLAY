import {createSeededRng} from '../../sdk';

export const WORLD_SIZE = 2000;
export const WORLD_CENTER = WORLD_SIZE / 2;

export type HoleMapTheme = 'sunny_city' | 'safari_beach' | 'cyber_neon';
export type HoleRingSkin = 'plasma_blue' | 'galaxy_rainbow' | 'dragon_gold';
export type HoleTierLevel = 1 | 2 | 3 | 4;

export interface HoleMapThemeMeta {
  id: HoleMapTheme;
  label: string;
  shortLabel: string;
  emoji: string;
  accentHex: string;
}

export interface HoleRingSkinMeta {
  id: HoleRingSkin;
  label: string;
  shortLabel: string;
  emoji: string;
  previewHex: string;
}

export const HOLE_MAP_THEMES: readonly HoleMapThemeMeta[] = [
  {
    id: 'sunny_city',
    label: 'Kota Ceria Siang',
    shortLabel: 'Kota Siang',
    emoji: '🏙️',
    accentHex: '#0284C7',
  },
  {
    id: 'safari_beach',
    label: 'Taman Safari & Pantai',
    shortLabel: 'Safari Pantai',
    emoji: '🌴',
    accentHex: '#0D9488',
  },
  {
    id: 'cyber_neon',
    label: 'Kota Cyber Neon',
    shortLabel: 'Cyber Neon',
    emoji: '🛸',
    accentHex: '#7C3AED',
  },
] as const;

export const HOLE_RING_SKINS: readonly HoleRingSkinMeta[] = [
  {
    id: 'plasma_blue',
    label: 'Cincin Plasma Biru',
    shortLabel: 'Plasma Biru',
    emoji: '🔵',
    previewHex: '#0EA5E9',
  },
  {
    id: 'galaxy_rainbow',
    label: 'Pelangi Galaksi',
    shortLabel: 'Pelangi',
    emoji: '🌈',
    previewHex: '#A855F7',
  },
  {
    id: 'dragon_gold',
    label: 'Cincin Emas Naga',
    shortLabel: 'Emas Naga',
    emoji: '🔥',
    previewHex: '#F59E0B',
  },
] as const;

export interface MudPuddleHazard {
  id: string;
  x: number;
  y: number;
  radiusPx: number;
  rotation: number;
}

export type CityObjectKind =
  // Tier 1 (Mini)
  | 'coin'
  | 'apple'
  | 'cone'
  | 'bicycle'
  // Tier 2 (Sedang)
  | 'bench'
  | 'juice_kiosk'
  | 'mini_car'
  | 'palm_tree'
  // Tier 3 (Besar)
  | 'school_bus'
  | 'fire_truck'
  | 'house_two_story'
  // Tier 4 (Raksasa)
  | 'skyscraper'
  | 'ferris_wheel'
  | 'ufo_craft';

export interface CityObjectSpec {
  kind: CityObjectKind;
  label: string;
  tier: HoleTierLevel;
  radiusPx: number;
  heightPx: number;
  score: number;
  mass: number;
  primaryHex: string;
  secondaryHex: string;
  accentHex: string;
  roofHex: string;
  shape: 'circle' | 'rect' | 'building' | 'wheel' | 'ufo';
}

export interface WorldCityObject {
  id: string;
  kind: CityObjectKind;
  tier: HoleTierLevel;
  x: number;
  y: number;
  rotation: number;
  radiusPx: number;
  mass: number;
  score: number;
  variant: number;
}

export interface CityRoadSegment {
  orientation: 'h' | 'v';
  center: number;
  width: number;
}

export interface CityParkZone {
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
}

export const CITY_ROADS: readonly CityRoadSegment[] = [
  {orientation: 'v', center: 500, width: 112},
  {orientation: 'v', center: 1000, width: 124},
  {orientation: 'v', center: 1500, width: 112},
  {orientation: 'h', center: 500, width: 112},
  {orientation: 'h', center: 1000, width: 124},
  {orientation: 'h', center: 1500, width: 112},
] as const;

export const CENTRAL_ROUNDABOUT = {
  x: WORLD_CENTER,
  y: WORLD_CENTER,
  outerRadius: 152,
  innerRadius: 88,
} as const;

export const CITY_PARKS: readonly CityParkZone[] = [
  {x: 610, y: 610, w: 280, h: 280, label: 'Taman Kota Barat'},
  {x: 1110, y: 610, w: 280, h: 280, label: 'Taman Kota Timur'},
  {x: 610, y: 1110, w: 280, h: 280, label: 'Alun-Alun Selatan'},
  {x: 1110, y: 1110, w: 280, h: 280, label: 'Kebun Ceria'},
] as const;

export const CITY_OBJECT_CATALOG: Record<CityObjectKind, CityObjectSpec> = {
  // Tier 1: Mini (+10 skor, +1 massa)
  coin: {
    kind: 'coin',
    label: 'Koin Emas',
    tier: 1,
    radiusPx: 11,
    heightPx: 6,
    score: 10,
    mass: 1,
    primaryHex: '#FBBF24',
    secondaryHex: '#D97706',
    accentHex: '#FEF3C7',
    roofHex: '#F59E0B',
    shape: 'circle',
  },
  apple: {
    kind: 'apple',
    label: 'Apel Merah',
    tier: 1,
    radiusPx: 12,
    heightPx: 7,
    score: 10,
    mass: 1,
    primaryHex: '#EF4444',
    secondaryHex: '#B91C1C',
    accentHex: '#22C55E',
    roofHex: '#F87171',
    shape: 'circle',
  },
  cone: {
    kind: 'cone',
    label: 'Kerucut Jalan',
    tier: 1,
    radiusPx: 12,
    heightPx: 11,
    score: 10,
    mass: 1,
    primaryHex: '#F97316',
    secondaryHex: '#C2410C',
    accentHex: '#FFFFFF',
    roofHex: '#FB923C',
    shape: 'circle',
  },
  bicycle: {
    kind: 'bicycle',
    label: 'Sepeda Kota',
    tier: 1,
    radiusPx: 15,
    heightPx: 9,
    score: 10,
    mass: 1,
    primaryHex: '#0EA5E9',
    secondaryHex: '#0369A1',
    accentHex: '#1E293B',
    roofHex: '#38BDF8',
    shape: 'rect',
  },

  // Tier 2: Sedang (+30 skor, +3 massa)
  bench: {
    kind: 'bench',
    label: 'Bangku Taman',
    tier: 2,
    radiusPx: 21,
    heightPx: 12,
    score: 30,
    mass: 3,
    primaryHex: '#B45309',
    secondaryHex: '#78350F',
    accentHex: '#475569',
    roofHex: '#D97706',
    shape: 'rect',
  },
  juice_kiosk: {
    kind: 'juice_kiosk',
    label: 'Kios Jus Segar',
    tier: 2,
    radiusPx: 26,
    heightPx: 20,
    score: 30,
    mass: 3,
    primaryHex: '#FB7185',
    secondaryHex: '#E11D48',
    accentHex: '#FEF08A',
    roofHex: '#F43F5E',
    shape: 'building',
  },
  mini_car: {
    kind: 'mini_car',
    label: 'Mobil Mini',
    tier: 2,
    radiusPx: 25,
    heightPx: 15,
    score: 30,
    mass: 3,
    primaryHex: '#3B82F6',
    secondaryHex: '#1D4ED8',
    accentHex: '#BAE6FD',
    roofHex: '#60A5FA',
    shape: 'rect',
  },
  palm_tree: {
    kind: 'palm_tree',
    label: 'Pohon Palem',
    tier: 2,
    radiusPx: 24,
    heightPx: 22,
    score: 30,
    mass: 3,
    primaryHex: '#22C55E',
    secondaryHex: '#15803D',
    accentHex: '#92400E',
    roofHex: '#4ADE80',
    shape: 'circle',
  },

  // Tier 3: Besar (+80 skor, +8 massa)
  school_bus: {
    kind: 'school_bus',
    label: 'Bus Sekolah',
    tier: 3,
    radiusPx: 40,
    heightPx: 24,
    score: 80,
    mass: 8,
    primaryHex: '#FACC15',
    secondaryHex: '#CA8A04',
    accentHex: '#1E293B',
    roofHex: '#FDE047',
    shape: 'rect',
  },
  fire_truck: {
    kind: 'fire_truck',
    label: 'Truk Pemadam',
    tier: 3,
    radiusPx: 42,
    heightPx: 25,
    score: 80,
    mass: 8,
    primaryHex: '#DC2626',
    secondaryHex: '#991B1B',
    accentHex: '#E2E8F0',
    roofHex: '#EF4444',
    shape: 'rect',
  },
  house_two_story: {
    kind: 'house_two_story',
    label: 'Rumah Tingkat',
    tier: 3,
    radiusPx: 48,
    heightPx: 34,
    score: 80,
    mass: 8,
    primaryHex: '#FEF3C7',
    secondaryHex: '#D97706',
    accentHex: '#38BDF8',
    roofHex: '#EA580C',
    shape: 'building',
  },

  // Tier 4: Raksasa (+200 skor, +20 massa)
  skyscraper: {
    kind: 'skyscraper',
    label: 'Gedung Pencakar Langit',
    tier: 4,
    radiusPx: 66,
    heightPx: 54,
    score: 200,
    mass: 20,
    primaryHex: '#64748B',
    secondaryHex: '#334155',
    accentHex: '#7DD3FC',
    roofHex: '#94A3B8',
    shape: 'building',
  },
  ferris_wheel: {
    kind: 'ferris_wheel',
    label: 'Bianglala Kota',
    tier: 4,
    radiusPx: 72,
    heightPx: 50,
    score: 200,
    mass: 20,
    primaryHex: '#EC4899',
    secondaryHex: '#9D174D',
    accentHex: '#FDE047',
    roofHex: '#F472B6',
    shape: 'wheel',
  },
  ufo_craft: {
    kind: 'ufo_craft',
    label: 'UFO Raksasa',
    tier: 4,
    radiusPx: 68,
    heightPx: 44,
    score: 200,
    mass: 20,
    primaryHex: '#8B5CF6',
    secondaryHex: '#5B21B6',
    accentHex: '#34D399',
    roofHex: '#A78BFA',
    shape: 'ufo',
  },
};

export const OBJECT_KINDS_BY_TIER: Record<HoleTierLevel, readonly CityObjectKind[]> = {
  1: ['coin', 'apple', 'cone', 'bicycle'],
  2: ['bench', 'juice_kiosk', 'mini_car', 'palm_tree'],
  3: ['school_bus', 'fire_truck', 'house_two_story'],
  4: ['skyscraper', 'ferris_wheel', 'ufo_craft'],
};

export const MINI_CAR_PALETTES: readonly [string, string, string][] = [
  ['#3B82F6', '#1D4ED8', '#60A5FA'],
  ['#10B981', '#047857', '#34D399'],
  ['#F59E0B', '#B45309', '#FBBF24'],
  ['#EC4899', '#BE185D', '#F472B6'],
  ['#8B5CF6', '#6D28D9', '#A78BFA'],
];

export const HOUSE_ROOF_PALETTES: readonly [string, string][] = [
  ['#EA580C', '#C2410C'],
  ['#0284C7', '#0369A1'],
  ['#16A34A', '#15803D'],
  ['#DC2626', '#B91C1C'],
];

export function isPointOnRoad(x: number, y: number, margin = 0): boolean {
  const distCenter = Math.hypot(x - CENTRAL_ROUNDABOUT.x, y - CENTRAL_ROUNDABOUT.y);
  if (
    distCenter >= CENTRAL_ROUNDABOUT.innerRadius - margin &&
    distCenter <= CENTRAL_ROUNDABOUT.outerRadius + margin
  ) {
    return true;
  }
  for (const road of CITY_ROADS) {
    const half = road.width / 2 + margin;
    if (road.orientation === 'v' && Math.abs(x - road.center) <= half) {
      return true;
    }
    if (road.orientation === 'h' && Math.abs(y - road.center) <= half) {
      return true;
    }
  }
  return false;
}

function hasOverlap(
  x: number,
  y: number,
  radius: number,
  existing: readonly WorldCityObject[],
  padding = 12,
): boolean {
  for (let i = 0; i < existing.length; i++) {
    const o = existing[i];
    const minDist = radius + o.radiusPx + padding;
    const dx = x - o.x;
    const dy = y - o.y;
    if (dx * dx + dy * dy < minDist * minDist) {
      return true;
    }
  }
  return false;
}

function makeWorldObject(
  id: string,
  kind: CityObjectKind,
  x: number,
  y: number,
  rotation: number,
  variant: number,
): WorldCityObject {
  const spec = CITY_OBJECT_CATALOG[kind];
  return {
    id,
    kind,
    tier: spec.tier,
    x,
    y,
    rotation,
    radiusPx: spec.radiusPx,
    mass: spec.mass,
    score: spec.score,
    variant,
  };
}

/**
 * Generates a rich, balanced 2000x2000 Sunny City object layout:
 * - Guaranteed ring of Tier 1 snacks/coins/cones right near the player's starting plaza
 *   so the first 3 seconds feel instantly rewarding.
 * - Tier 2 park benches, kiosks, palm trees, and colorful mini cars along parks & avenues.
 * - Tier 3 school buses, fire trucks, and two-story houses in city blocks & wide lanes.
 * - Tier 4 iconic skyscrapers, ferris wheels, and UFO landmarks in outer downtown blocks.
 */
export function generateInitialCityObjects(seed = 202619): WorldCityObject[] {
  const rng = createSeededRng(seed);
  const objects: WorldCityObject[] = [];
  let seq = 1;

  const tryPlace = (
    kind: CityObjectKind,
    x: number,
    y: number,
    rotation: number,
    padding = 10,
  ): boolean => {
    const spec = CITY_OBJECT_CATALOG[kind];
    if (
      x < spec.radiusPx + 40 ||
      x > WORLD_SIZE - spec.radiusPx - 40 ||
      y < spec.radiusPx + 40 ||
      y > WORLD_SIZE - spec.radiusPx - 40
    ) {
      return false;
    }
    // Keep exact starting spot clear (center roundabout core)
    if (Math.hypot(x - WORLD_CENTER, y - WORLD_CENTER) < 62 + spec.radiusPx) {
      return false;
    }
    if (hasOverlap(x, y, spec.radiusPx, objects, padding)) {
      return false;
    }
    objects.push(
      makeWorldObject(
        `obj_${seq++}`,
        kind,
        Math.round(x),
        Math.round(y),
        rotation,
        Math.floor(rng() * 5),
      ),
    );
    return true;
  };

  // 1. Place Tier 4 landmarks first so they own prime downtown block real estate
  const landmarkSpots: readonly {kind: CityObjectKind; x: number; y: number}[] = [
    {kind: 'skyscraper', x: 240, y: 240},
    {kind: 'skyscraper', x: 750, y: 240},
    {kind: 'ferris_wheel', x: 1250, y: 240},
    {kind: 'skyscraper', x: 1760, y: 240},
    {kind: 'ufo_craft', x: 240, y: 750},
    {kind: 'skyscraper', x: 1760, y: 750},
    {kind: 'skyscraper', x: 240, y: 1250},
    {kind: 'ferris_wheel', x: 1760, y: 1250},
    {kind: 'skyscraper', x: 240, y: 1760},
    {kind: 'ufo_craft', x: 750, y: 1760},
    {kind: 'skyscraper', x: 1250, y: 1760},
    {kind: 'skyscraper', x: 1760, y: 1760},
  ];
  for (const spot of landmarkSpots) {
    tryPlace(spot.kind, spot.x, spot.y, 0, 20);
  }

  // 2. Place Tier 3 houses in residential blocks + buses/fire trucks along avenues
  const tier3BlockCenters = [
    [340, 340],
    [660, 340],
    [1340, 340],
    [1660, 340],
    [340, 660],
    [1660, 660],
    [340, 1340],
    [1660, 1340],
    [340, 1660],
    [660, 1660],
    [1340, 1660],
    [1660, 1660],
    [760, 760],
    [1240, 760],
    [760, 1240],
    [1240, 1240],
  ];
  for (const [bx, by] of tier3BlockCenters) {
    const jitterX = (rng() - 0.5) * 44;
    const jitterY = (rng() - 0.5) * 44;
    tryPlace('house_two_story', bx + jitterX, by + jitterY, 0, 16);
  }

  const avenueVehicles: readonly {
    kind: 'school_bus' | 'fire_truck';
    x: number;
    y: number;
    rot: number;
  }[] = [
    {kind: 'school_bus', x: 500, y: 310, rot: Math.PI / 2},
    {kind: 'fire_truck', x: 1500, y: 310, rot: -Math.PI / 2},
    {kind: 'school_bus', x: 310, y: 1000, rot: 0},
    {kind: 'fire_truck', x: 1690, y: 1000, rot: Math.PI},
    {kind: 'school_bus', x: 500, y: 1690, rot: -Math.PI / 2},
    {kind: 'fire_truck', x: 1500, y: 1690, rot: Math.PI / 2},
    {kind: 'school_bus', x: 1000, y: 300, rot: Math.PI / 2},
    {kind: 'fire_truck', x: 1000, y: 1700, rot: -Math.PI / 2},
  ];
  for (const v of avenueVehicles) {
    tryPlace(v.kind, v.x, v.y, v.rot, 14);
  }

  // 3. Place welcoming Tier 1 ring around the starting roundabout so action starts instantly!
  const starterKinds: readonly CityObjectKind[] = ['coin', 'apple', 'cone', 'bicycle'];
  for (let i = 0; i < 20; i++) {
    const angle = (i / 20) * Math.PI * 2;
    const dist = 108 + (i % 3) * 32;
    const kind = starterKinds[i % starterKinds.length];
    tryPlace(
      kind,
      WORLD_CENTER + Math.cos(angle) * dist,
      WORLD_CENTER + Math.sin(angle) * dist,
      angle,
      8,
    );
  }

  // 4. Populate Tier 2 objects (benches, palm trees, juice kiosks in parks + mini cars on roads)
  const tier2Target = 44;
  let tier2Placed = 0;
  for (let attempt = 0; attempt < 420 && tier2Placed < tier2Target; attempt++) {
    const x = 110 + rng() * (WORLD_SIZE - 220);
    const y = 110 + rng() * (WORLD_SIZE - 220);
    const onRoad = isPointOnRoad(x, y, -16);
    const kind: CityObjectKind = onRoad
      ? 'mini_car'
      : (['palm_tree', 'bench', 'juice_kiosk', 'palm_tree'] as const)[
          Math.floor(rng() * 4)
        ];
    const rot = onRoad
      ? Math.abs((x % 500) - 0) < 60
        ? Math.PI / 2
        : 0
      : rng() * Math.PI * 2;
    if (tryPlace(kind, x, y, rot, 14)) {
      tier2Placed++;
    }
  }

  // 5. Populate abundant Tier 1 clusters across sidewalks, parks, and intersections
  const tier1Target = 86;
  let tier1Placed = 0;
  for (let attempt = 0; attempt < 600 && tier1Placed < tier1Target; attempt++) {
    const x = 80 + rng() * (WORLD_SIZE - 160);
    const y = 80 + rng() * (WORLD_SIZE - 160);
    const kind = starterKinds[Math.floor(rng() * starterKinds.length)];
    if (tryPlace(kind, x, y, rng() * Math.PI * 2, 10)) {
      tier1Placed++;
    }
  }

  return objects;
}

/**
 * Safely respawns fresh swallowable objects outside the visible camera rectangle
 * so players never run out of fun targets during long action waves.
 */
export function spawnOffCameraObjects(params: {
  existing: readonly WorldCityObject[];
  maxTier: HoleTierLevel;
  count: number;
  cameraX: number;
  cameraY: number;
  viewHalfWidth: number;
  viewHalfHeight: number;
  seed: number;
  idPrefix: string;
}): WorldCityObject[] {
  const rng = createSeededRng(params.seed);
  const created: WorldCityObject[] = [];
  const combined: WorldCityObject[] = [...params.existing];
  const margin = 120;

  const allowedTiers: HoleTierLevel[] = [];
  for (let t = 1 as HoleTierLevel; t <= params.maxTier; t = (t + 1) as HoleTierLevel) {
    allowedTiers.push(t);
  }

  let attempts = 0;
  while (created.length < params.count && attempts < params.count * 24) {
    attempts++;
    const x = 90 + rng() * (WORLD_SIZE - 180);
    const y = 90 + rng() * (WORLD_SIZE - 180);

    // Must be strictly outside visible camera bounds (+ margin)
    const insideCamera =
      Math.abs(x - params.cameraX) < params.viewHalfWidth + margin &&
      Math.abs(y - params.cameraY) < params.viewHalfHeight + margin;
    if (insideCamera) {
      continue;
    }

    // Weight slightly toward current maxTier and maxTier - 1 for satisfying growth
    const tierPickIdx =
      rng() < 0.55
        ? allowedTiers.length - 1
        : Math.floor(rng() * allowedTiers.length);
    const tier = allowedTiers[tierPickIdx];
    const kinds = OBJECT_KINDS_BY_TIER[tier];
    const kind = kinds[Math.floor(rng() * kinds.length)];
    const spec = CITY_OBJECT_CATALOG[kind];

    if (hasOverlap(x, y, spec.radiusPx, combined, 12)) {
      continue;
    }

    const obj = makeWorldObject(
      `${params.idPrefix}_${created.length + 1}`,
      kind,
      Math.round(x),
      Math.round(y),
      rng() * Math.PI * 2,
      Math.floor(rng() * 5),
    );
    created.push(obj);
    combined.push(obj);
  }

  return created;
}

/**
 * Generates 8 optional playful mud puddles along avenues (avoiding exact spawn center).
 * Touching a puddle slows movement gently for 1 second with zero score penalty.
 */
export function generateMudPuddles(seed = 202619): MudPuddleHazard[] {
  const rng = createSeededRng(seed + 777);
  const spots: readonly [number, number][] = [
    [500, 740],
    [1500, 740],
    [500, 1260],
    [1500, 1260],
    [740, 500],
    [1260, 500],
    [740, 1500],
    [1260, 1500],
  ];

  return spots.map(([sx, sy], idx) => ({
    id: `mud_${idx + 1}`,
    x: Math.round(sx + (rng() - 0.5) * 32),
    y: Math.round(sy + (rng() - 0.5) * 32),
    radiusPx: 30 + Math.round(rng() * 8),
    rotation: rng() * Math.PI * 2,
  }));
}

