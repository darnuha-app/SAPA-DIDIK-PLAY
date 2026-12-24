import {TUG_PREMIUM_ATMOSPHERE_STORAGE_KEY} from './engine';

export type StadiumAtmosphereId = 'siang' | 'sore' | 'malam';

export const STADIUM_ATMOSPHERE_IDS: readonly StadiumAtmosphereId[] = [
  'siang',
  'sore',
  'malam',
];

export interface StadiumAtmospherePreset {
  id: StadiumAtmosphereId;
  label: string;
  shortLabel: string;
  subtitle: string;
  badgeBg: string;
  badgeText: string;
  badgeBorder: string;
  skyTopCss: string;
  skyBottomCss: string;
  turfLightCss: string;
  turfDarkCss: string;
  standCss: string;
  roofCss: string;
  ledBgCss: string;
  ledTextCss: string;
  floodlightGlowOpacity: number;
  skyHex: number;
  fogHex: number;
  fogDensity: number;
  hemiSkyHex: number;
  hemiGroundHex: number;
  hemiIntensity: number;
  sunHex: number;
  sunIntensity: number;
  sunPos: [number, number, number];
  rimHex: number;
  rimIntensity: number;
  lampEmissiveHex: number;
  lampEmissiveIntensity: number;
  beamOpacity: number;
  exposure: number;
}

/**
 * 3 Stadium Lighting & Atmosphere Presets matching Slot 5 reference:
 * 1. Siang Cerah (Daylight)
 * 2. Sore Emas / Senja (Golden Hour)
 * 3. Stadion Malam (Night Match)
 */
export const STADIUM_ATMOSPHERE_PRESETS: Record<
  StadiumAtmosphereId,
  StadiumAtmospherePreset
> = {
  siang: {
    id: 'siang',
    label: 'Siang Cerah',
    shortLabel: 'Siang',
    subtitle: 'Langit cerah alami & rumput segar',
    badgeBg: '#F0F9FF',
    badgeText: '#0369A1',
    badgeBorder: '#7DD3FC',
    skyTopCss: '#67B7F7',
    skyBottomCss: '#DDF2FF',
    turfLightCss: '#22994A',
    turfDarkCss: '#187B3B',
    standCss: '#64748B',
    roofCss: '#334155',
    ledBgCss: '#1D6FE8',
    ledTextCss: '#FFFFFF',
    floodlightGlowOpacity: 0.16,
    skyHex: 0xc5e1ff,
    fogHex: 0xc5e1ff,
    fogDensity: 0.0085,
    hemiSkyHex: 0x93c5fd,
    hemiGroundHex: 0x14532d,
    hemiIntensity: 0.88,
    sunHex: 0xfff0d1,
    sunIntensity: 2.25,
    sunPos: [7.5, 13.5, 10.5],
    rimHex: 0xfef08a,
    rimIntensity: 0.62,
    lampEmissiveHex: 0xfff7ed,
    lampEmissiveIntensity: 0.9,
    beamOpacity: 0.0,
    exposure: 1.04,
  },
  sore: {
    id: 'sore',
    label: 'Sore Emas',
    shortLabel: 'Sore',
    subtitle: 'Senja hangat bernuansa final turnamen',
    badgeBg: '#FFFBEB',
    badgeText: '#B45309',
    badgeBorder: '#F59E0B',
    skyTopCss: '#C96A3B',
    skyBottomCss: '#FDE09E',
    turfLightCss: '#2D8A3E',
    turfDarkCss: '#206C2E',
    standCss: '#5B4B44',
    roofCss: '#362B28',
    ledBgCss: '#B45309',
    ledTextCss: '#FFFBEB',
    floodlightGlowOpacity: 0.42,
    skyHex: 0xf7b97e,
    fogHex: 0xf9c892,
    fogDensity: 0.011,
    hemiSkyHex: 0xfdba74,
    hemiGroundHex: 0x3b2f1e,
    hemiIntensity: 0.82,
    sunHex: 0xff9e44,
    sunIntensity: 2.45,
    sunPos: [-12.0, 6.2, 9.0],
    rimHex: 0xa78bfa,
    rimIntensity: 0.78,
    lampEmissiveHex: 0xfef08a,
    lampEmissiveIntensity: 1.65,
    beamOpacity: 0.06,
    exposure: 1.06,
  },
  malam: {
    id: 'malam',
    label: 'Stadion Malam',
    shortLabel: 'Malam',
    subtitle: 'Sorot 4 menara lampu laga kejuaraan',
    badgeBg: '#0F1B2D',
    badgeText: '#E0F2FE',
    badgeBorder: '#1D6FE8',
    skyTopCss: '#0B1426',
    skyBottomCss: '#1E3A6E',
    turfLightCss: '#188040',
    turfDarkCss: '#115D2E',
    standCss: '#26354B',
    roofCss: '#0F1B2D',
    ledBgCss: '#0F1B2D',
    ledTextCss: '#93C5FD',
    floodlightGlowOpacity: 0.85,
    skyHex: 0x0f1b33,
    fogHex: 0x162442,
    fogDensity: 0.013,
    hemiSkyHex: 0x60a5fa,
    hemiGroundHex: 0x064e3b,
    hemiIntensity: 0.78,
    sunHex: 0xe0f2fe,
    sunIntensity: 2.55,
    sunPos: [2.0, 15.0, 8.5],
    rimHex: 0x38bdf8,
    rimIntensity: 0.95,
    lampEmissiveHex: 0xffffff,
    lampEmissiveIntensity: 2.8,
    beamOpacity: 0.14,
    exposure: 1.12,
  },
};

export function isValidAtmosphereId(value: unknown): value is StadiumAtmosphereId {
  return value === 'siang' || value === 'sore' || value === 'malam';
}

export function nextStadiumAtmosphere(
  current: StadiumAtmosphereId,
): StadiumAtmosphereId {
  if (current === 'siang') return 'sore';
  if (current === 'sore') return 'malam';
  return 'siang';
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function readStoredAtmosphere(
  storage: StorageLike | null | undefined = typeof window !== 'undefined'
    ? window.localStorage
    : null,
): StadiumAtmosphereId {
  try {
    const raw = storage?.getItem(TUG_PREMIUM_ATMOSPHERE_STORAGE_KEY);
    if (isValidAtmosphereId(raw)) {
      return raw;
    }
  } catch {
    // Ignore storage access errors in restricted environments
  }
  return 'siang';
}

export function writeStoredAtmosphere(
  atmosphere: StadiumAtmosphereId,
  storage: StorageLike | null | undefined = typeof window !== 'undefined'
    ? window.localStorage
    : null,
): StadiumAtmosphereId {
  const safeValue: StadiumAtmosphereId = isValidAtmosphereId(atmosphere)
    ? atmosphere
    : 'siang';
  try {
    storage?.setItem(TUG_PREMIUM_ATMOSPHERE_STORAGE_KEY, safeValue);
  } catch {
    // Safe no-op on restricted environments
  }
  return safeValue;
}
