import React, {useState} from 'react';
import {ArrowRight, Lock, Sparkles} from 'lucide-react';
import {
  TIER_LABELS,
  type ResolvedGameCatalogItem,
  type SubscriptionTier,
} from '../core/config/tierLogic';

const HERO_ASSETS = {
  bgPagi: '/assets/millionaire-quiz-premium/bg-arena-pagi-16x9.webp',
  logoPro: '/assets/millionaire-quiz-premium/logo-pro-1x1.webp',
  mascotDuo: '/assets/millionaire-quiz-premium/mascot-duo-climbers-1x1.webp',
  crestRed: '/assets/millionaire-quiz-premium/crest-tim-merah-1x1.webp',
  crestBlue: '/assets/millionaire-quiz-premium/crest-tim-biru-1x1.webp',
} as const;

const SHORT_TIER_LABEL: Record<SubscriptionTier, string> = {
  free: 'Gratis',
  plus: 'Plus',
  pro: 'Pro',
  platinum: 'Platinum',
};

interface GatewayHeroSpotlightProps {
  featuredItem: ResolvedGameCatalogItem | null;
  readyGameCount: number;
  comingSoonCount: number;
  packCount: number;
  totalQuestionCount: number;
  isOnline: boolean;
  showValueStrip?: boolean;
  onPlayFeatured: (item: ResolvedGameCatalogItem) => void;
}

export const GatewayHeroSpotlight: React.FC<GatewayHeroSpotlightProps> = ({
  featuredItem,
  readyGameCount,
  comingSoonCount,
  packCount,
  totalQuestionCount,
  isOnline,
  showValueStrip = false,
  onPlayFeatured,
}) => {
  const [bgFailed, setBgFailed] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);
  const [mascotFailed, setMascotFailed] = useState(false);
  const [crestRedFailed, setCrestRedFailed] = useState(false);
  const [crestBlueFailed, setCrestBlueFailed] = useState(false);

  const isMillionairePro =
    featuredItem?.plugin.id === 'millionaire_quiz_premium';
  const heroTitle = featuredItem?.title || 'Puncak Juara Ilmu Pro';
  const heroDescription = isMillionairePro
    ? 'Kuis ekspedisi papan pendakian menuju puncak Mahameru 3.676 MDPL. Mendukung mode 2 Tim dan Solo langsung di proyektor kelas.'
    : featuredItem?.description ||
      'Permainan edukasi interaktif siap pakai untuk ruang kelas, proyektor, dan perangkat siswa.';

  const ctaLabel = !featuredItem
    ? 'Jelajahi Etalase'
    : featuredItem.isTierLocked
      ? `Buka Paket ${TIER_LABELS[featuredItem.minTier]}`
      : 'Main Sekarang';

  return (
    <section
      aria-label="Sorotan Permainan Unggulan"
      data-testid="home-hero-section"
      className="mb-6 space-y-3"
    >
      {/* Hero Spotlight Card — Layered Real Assets + Crisp HTML/CSS Copy */}
      <div
        data-testid="home-hero-spotlight"
        className="relative isolate overflow-hidden rounded-2xl border border-[#DFDCD4] bg-[#0F1B2D] text-white"
      >
        {/* Background Atmospheric Layer + Measured Contrast Scrim */}
        {!bgFailed ? (
          <img
            src={HERO_ASSETS.bgPagi}
            alt="Pemandangan Gunung Mahameru Pagi"
            referrerPolicy="no-referrer"
            onError={() => setBgFailed(true)}
            className="pointer-events-none absolute inset-0 h-full w-full object-cover object-[70%_38%] select-none"
          />
        ) : (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_78%_30%,#38BDF8_0%,#1E3A8A_48%,#0F1B2D_100%)]"
          />
        )}

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0F1B2D]/95 via-[#0F1B2D]/82 to-[#0F1B2D]/35 sm:via-[#0F1B2D]/78 sm:to-[#0F1B2D]/20"
        />

        {/* Hero Inner Grid: Copy & CTA (Left) + Mascot & Team Crests (Right) */}
        <div className="relative z-10 flex min-h-[196px] flex-col justify-between gap-5 px-5 py-5 sm:min-h-[224px] sm:flex-row sm:items-center sm:px-7 sm:py-6 lg:min-h-[242px] lg:px-8">
          {/* Left Content */}
          <div className="min-w-0 max-w-xl flex-1">
            <p className="text-[11px] font-semibold tracking-wide text-[#FCD34D] sm:text-xs">
              Permainan Unggulan · Ekspedisi 3.676 MDPL · PAUD – SMA
            </p>

            <h1 className="mt-1.5 font-display text-2xl font-extrabold leading-tight tracking-tight text-white [text-wrap:balance] sm:text-3xl lg:text-[34px]">
              {heroTitle}
            </h1>

            <p className="mt-2 max-w-lg text-xs leading-relaxed text-[#E2E8F0] sm:text-sm">
              {heroDescription}
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2.5">
              {featuredItem && (
                <button
                  type="button"
                  data-testid="hero-featured-play-btn"
                  onClick={() => onPlayFeatured(featuredItem)}
                  className="sdp-pressable inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#F59E0B] px-5 py-2.5 text-xs font-extrabold text-[#0F1B2D] hover:bg-[#FBBF24] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FDE68A] whitespace-nowrap shrink-0 sm:text-sm"
                >
                  {featuredItem.isTierLocked ? (
                    <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
                  ) : (
                    <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
                  )}
                  <span>{ctaLabel}</span>
                  <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </button>
              )}

              {featuredItem && (
                <span className="text-xs font-medium text-[#CBD5E1]">
                  {SHORT_TIER_LABEL[featuredItem.minTier]} · 2 Tim &amp; Solo ·
                  Tanpa kuota saat main
                </span>
              )}
            </div>
          </div>

          {/* Right Visual Composition (Tablet & Laptop/IFP) */}
          <div className="hidden shrink-0 items-end justify-end gap-2.5 sm:flex">
            {!crestRedFailed && (
              <div className="hidden flex-col items-center lg:flex">
                <img
                  src={HERO_ASSETS.crestRed}
                  alt="Lambang Tim Merah"
                  referrerPolicy="no-referrer"
                  onError={() => setCrestRedFailed(true)}
                  className="h-16 w-16 object-contain drop-shadow-md select-none"
                />
              </div>
            )}

            {!mascotFailed && (
              <img
                src={HERO_ASSETS.mascotDuo}
                alt="Maskot Pendaki Ilmu"
                referrerPolicy="no-referrer"
                onError={() => setMascotFailed(true)}
                className="h-36 w-36 object-contain drop-shadow-lg select-none lg:h-44 lg:w-44"
              />
            )}

            <div className="flex flex-col items-center gap-1.5">
              {!logoFailed && (
                <img
                  src={HERO_ASSETS.logoPro}
                  alt="Logo Puncak Juara Ilmu Pro"
                  referrerPolicy="no-referrer"
                  onError={() => setLogoFailed(true)}
                  className="h-24 w-24 object-contain drop-shadow-lg select-none lg:h-28 lg:w-28"
                />
              )}
              {!crestBlueFailed && (
                <img
                  src={HERO_ASSETS.crestBlue}
                  alt="Lambang Tim Biru"
                  referrerPolicy="no-referrer"
                  onError={() => setCrestBlueFailed(true)}
                  className="hidden h-16 w-16 object-contain drop-shadow-md select-none lg:block"
                />
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Authentic Capability & Local Inventory Strip (Hidden by default; Root Admin toggleable) */}
      {showValueStrip && (
        <div
          data-testid="home-value-strip"
          className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3"
        >
        <div className="rounded-xl border border-[#DFDCD4] bg-white px-3.5 py-2.5">
          <p className="text-[11px] font-semibold text-[#5F6A7B]">
            Etalase Permainan
          </p>
          <p className="mt-0.5 font-display text-sm font-extrabold text-[#151B26] tabular-nums sm:text-base">
            {readyGameCount} Siap Main
          </p>
          <p className="text-[11px] text-[#5F6A7B] tabular-nums">
            +{comingSoonCount} dalam pengembangan
          </p>
        </div>

        <div className="rounded-xl border border-[#DFDCD4] bg-white px-3.5 py-2.5">
          <p className="text-[11px] font-semibold text-[#5F6A7B]">
            Bank Soal Lokal
          </p>
          <p className="mt-0.5 font-display text-sm font-extrabold text-[#151B26] tabular-nums sm:text-base">
            {packCount} Paket · {totalQuestionCount} Soal
          </p>
          <p className="text-[11px] text-[#5F6A7B]">
            Tersimpan di perangkat
          </p>
        </div>

        <div className="rounded-xl border border-[#DFDCD4] bg-white px-3.5 py-2.5">
          <p className="text-[11px] font-semibold text-[#5F6A7B]">
            Format Mengajar
          </p>
          <p className="mt-0.5 font-display text-sm font-extrabold text-[#151B26] sm:text-base">
            2 Tim &amp; Solo
          </p>
          <p className="text-[11px] text-[#5F6A7B]">
            Optimal di IFP &amp; Proyektor
          </p>
        </div>

        <div className="rounded-xl border border-[#DFDCD4] bg-white px-3.5 py-2.5">
          <p className="text-[11px] font-semibold text-[#5F6A7B]">
            Kesiapan Offline
          </p>
          <p className="mt-0.5 font-display text-sm font-extrabold text-[#0F766E] sm:text-base">
            {isOnline ? 'Siap Offline PWA' : 'Mode Offline Aktif'}
          </p>
          <p className="text-[11px] text-[#5F6A7B]">
            Lancar tanpa koneksi internet
          </p>
        </div>
        </div>
      )}
    </section>
  );
};
