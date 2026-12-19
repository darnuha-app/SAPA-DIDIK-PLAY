/**
 * Design Tokens SapaDidik Play — Sistem Visual Terpadu "Hangat, Cerdas, & Berwibawa"
 *
 * Dirancang agar langsung dapat dipakai ulang oleh Core Engine maupun 20+ modul game
 * (Fase A hingga SMA):
 * - Permukaan hangat ramah mata (#F7F6F2) untuk kerja persiapan guru di HP/Laptop
 * - Permukaan kontras tinggi anti-silau (#F2F4F7 + #0F1B2D) untuk layar IFP 65–86 inci
 * - Standar ergonomi sentuh 48×48 px (umum) dan 64×64 px+ (Zona Anak Fase A)
 * - Animasi super ringan (60fps compositor-only) untuk browser IFP Android ber-RAM rendah
 */
export const IFP_DESIGN_TOKENS = {
  palette: {
    /* Existing keys preserved for 100% backward compatibility */
    canvasAntiGlare: '#F2F4F7',
    canvasWarmTeacher: '#F7F6F2',
    surfacePrimary: '#FFFFFF',
    surfaceSubtle: '#EFECE6',
    surfaceIfpSubtle: '#E8EEF5',
    borderHairline: '#DFDCD4',
    borderIfpHairline: '#D2DAE4',
    inkPrimary: '#151B26',
    inkSecondary: '#3D4756',
    inkMuted: '#5F6A7B',
    navyExecutive: '#0F1B2D',
    accentPrimary: '#1B4FD8',
    accentPrimaryHover: '#163FB0',
    accentTint: '#EEF3FF',
    semanticSafe: '#0F766E',
    semanticSafeTint: '#ECFAF8',
    semanticWarn: '#B45309',
    semanticWarnTint: '#FEF7E6',
    semanticDanger: '#B91C1C',
    semanticDangerTint: '#FEF2F2',
    tierPlus: '#0F766E',
    tierPro: '#1B4FD8',
    tierPlatinum: '#6D28D9',
  },
  phaseAccents: {
    A: {ink: '#1B4FD8', tint: '#EEF3FF', label: 'Fase A · Kls 1–2'},
    B: {ink: '#0F766E', tint: '#ECFAF8', label: 'Fase B · Kls 3–4'},
    C: {ink: '#B45309', tint: '#FEF7E6', label: 'Fase C · Kls 5–6'},
    D: {ink: '#0369A1', tint: '#F0F9FF', label: 'Fase D · SMP'},
    E: {ink: '#6D28D9', tint: '#F5F3FF', label: 'Fase E · SMA X'},
    F: {ink: '#9F1239', tint: '#FFF1F2', label: 'Fase F · SMA XI–XII'},
  },
  ergonomics: {
    minGeneralTargetPx: 48,
    minPhaseATargetPx: 64,
    recommendedPhaseATargetPx: 80,
    recommendedGapPx: 16,
    exitHoldDurationMs: 2000,
  },
  radii: {
    control: '0.75rem',
    card: '1rem',
    stagePanel: '1.25rem',
    gatewayHero: '1.5rem',
  },
  typography: {
    displayFont: "'Bricolage Grotesque', 'Plus Jakarta Sans', system-ui, sans-serif",
    bodyFont: "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif",
    monoFont: "'JetBrains Mono', ui-monospace, SFMono-Regular, monospace",
    classroomHeadingRem: 'clamp(1.5rem, 2.4vw, 2.35rem)',
    classroomPromptRem: 'clamp(1.125rem, 1.65vw, 1.55rem)',
  },
} as const;
