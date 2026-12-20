import React, {useMemo, useState} from 'react';
import {
  ChevronRight,
  ExternalLink,
  Gamepad2,
  KeyRound,
  Lock,
  LogIn,
  Megaphone,
  QrCode,
  RotateCcw,
  UserCircle2,
  X,
} from 'lucide-react';
import type {UserRole} from '../core/auth/licenseGrace';
import {canAccessTeacherWorkspace} from '../core/auth/roleLogic';
import {
  DEFAULT_HOME_POPULAR_LIMIT,
  filterAndSortHomeGames,
  GAME_CATALOG_FILTER_LABELS,
  GAME_CATALOG_SORT_FILTERS,
  type GameCatalogSortFilter,
  type GamePlayStatsMap,
} from '../core/config/gameCatalogLogic';
import type {AppRemoteConfig} from '../core/config/remoteConfig';
import {
  EDUCATION_LEVELS,
  EDUCATION_LEVEL_LABELS,
  TIER_LABELS,
  resolveGameCatalogItem,
  type EducationLevel,
  type ResolvedGameCatalogItem,
  type SubscriptionTier,
} from '../core/config/tierLogic';
import {gamePluginRegistry} from '../core/registry/pluginRegistry';
import type {GamePluginDefinition} from '../core/registry/types';
import type {LocalTeacherProfile} from '../core/storage/schema';
import {resolveLocalSvgAsset} from '../design/localShapes';

export type HomeFeatureIntent =
  | 'ruang_guru'
  | 'ai_builder'
  | 'bank_soal'
  | 'perpustakaan'
  | 'langganan'
  | 'login';

interface ModeGatewayScreenProps {
  remoteConfig: AppRemoteConfig;
  teacherProfile: LocalTeacherProfile;
  isAuthenticated: boolean;
  userRole?: UserRole;
  userTier: SubscriptionTier;
  isOnline: boolean;
  isRootAdmin: boolean;
  packCount: number;
  totalQuestionCount: number;
  pluginCount: number;
  playStats?: GamePlayStatsMap;
  onEnterTeacherPrep: () => void;
  onEnterIFPGate: () => void;
  onQuickPlayPlugin?: (plugin: GamePluginDefinition) => void;
  onOpenFeature?: (intent: HomeFeatureIntent) => void;
}

const SHORT_TIER_NAME: Record<SubscriptionTier, string> = {
  free: 'Gratis',
  plus: 'Plus',
  pro: 'Pro',
  platinum: 'Platinum',
};

function formatEducationLevelsSummary(levels: readonly EducationLevel[]): string {
  if (levels.length === 0) return 'Semua Jenjang';
  if (levels.length === EDUCATION_LEVELS.length) return 'PAUD – SMA';
  return levels.map((lvl) => EDUCATION_LEVEL_LABELS[lvl]).join(', ');
}

/**
 * Halaman Utama "Game-First" Minimal (Tahap 3C):
 * - Header bersih dengan brand dan tombol Masuk / Daftar (atau Ruang Guru / Profil Saya setelah masuk).
 * - Secara default menampilkan 6 game terpopuler dinamis (berdasarkan statistik penggunaan).
 * - Filter ganda yang dapat dikombinasikan: Urutan/Lisensi (Terpopuler, Terbaru, Gratis, Plus, Pro, Platinum, Semua Game)
 *   + Jenjang Pendidikan (Semua, PAUD, SD, SMP, SMA).
 * - Kartu game minimal: Ikon Game + Nama Singkat + Deskripsi Singkat (seluruhnya dapat diedit dari Root Admin).
 */
export const ModeGatewayScreen: React.FC<ModeGatewayScreenProps> = ({
  remoteConfig,
  isAuthenticated,
  userRole = 'teacher',
  userTier,
  isRootAdmin,
  playStats = {},
  onEnterTeacherPrep,
  onEnterIFPGate,
  onQuickPlayPlugin,
  onOpenFeature,
}) => {
  const [logoImgFailed, setLogoImgFailed] = useState(false);
  const [failedCardIcons, setFailedCardIcons] = useState<
    Record<string, boolean>
  >({});
  const [sortFilter, setSortFilter] =
    useState<GameCatalogSortFilter>('popular');
  const [educationLevelFilter, setEducationLevelFilter] = useState<
    EducationLevel | 'all'
  >('all');
  const [showAllPopular, setShowAllPopular] = useState(false);
  const [lockedModalPlugin, setLockedModalPlugin] = useState<{
    title: string;
    minTier: SubscriptionTier;
  } | null>(null);

  const brandSvgAsset =
    remoteConfig.logoType === 'svg'
      ? resolveLocalSvgAsset(remoteConfig.logoValue)
      : null;

  const resolvedCatalogItems = useMemo<ResolvedGameCatalogItem[]>(() => {
    const allPlugins = gamePluginRegistry.getAll();
    return allPlugins.map((plugin, idx) => {
      const rawOverride = remoteConfig.gameOverrides[plugin.id];
      return resolveGameCatalogItem({
        plugin,
        override: rawOverride,
        userTier,
        isRootAdmin,
        isPackCompatible: true,
        fallbackOrder: (idx + 1) * 10,
      });
    });
  }, [remoteConfig.gameOverrides, userTier, isRootAdmin]);

  const filterResult = useMemo(
    () =>
      filterAndSortHomeGames({
        items: resolvedCatalogItems,
        filter: sortFilter,
        educationLevel: educationLevelFilter,
        playStats,
        showAll: showAllPopular,
        popularLimit: DEFAULT_HOME_POPULAR_LIMIT,
      }),
    [
      resolvedCatalogItems,
      sortFilter,
      educationLevelFilter,
      playStats,
      showAllPopular,
    ],
  );

  const handleFeatureAction = (intent: HomeFeatureIntent) => {
    if (onOpenFeature) {
      onOpenFeature(intent);
      return;
    }
    onEnterTeacherPrep();
  };

  const handleCardPlayClick = (resolved: ResolvedGameCatalogItem) => {
    if (resolved.status === 'coming_soon') return;
    if (resolved.isTierLocked) {
      setLockedModalPlugin({
        title: resolved.title,
        minTier: resolved.minTier,
      });
      return;
    }
    if (onQuickPlayPlugin) {
      onQuickPlayPlugin(resolved.plugin);
      return;
    }
    onEnterIFPGate();
  };

  const handleResetFilters = () => {
    setSortFilter('all');
    setEducationLevelFilter('all');
    setShowAllPopular(true);
  };

  const showLoginButton = !isAuthenticated;
  const isTeacherRole = canAccessTeacherWorkspace(userRole);

  const sectionSubtitle =
    sortFilter === 'popular' && !showAllPopular
      ? `${filterResult.visibleGames.length} permainan terpopuler`
      : `${filterResult.visibleGames.length} permainan tersedia`;

  return (
    <div
      data-testid="mode-gateway"
      className="flex min-h-dvh flex-col bg-[#F7F6F2] text-[#151B26]"
    >
      {/* Clean Single-Row Top Bar */}
      <header className="sticky top-0 z-20 border-b border-[#E6E3DB] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          {/* Zone 1: Clean Brand Wordmark */}
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] text-lg">
              {remoteConfig.logoType === 'url' &&
              remoteConfig.logoValue &&
              !logoImgFailed ? (
                <img
                  src={remoteConfig.logoValue}
                  alt={remoteConfig.appName}
                  referrerPolicy="no-referrer"
                  onError={() => setLogoImgFailed(true)}
                  className="h-full w-full object-cover"
                />
              ) : brandSvgAsset ? (
                <img
                  src={brandSvgAsset.svgPath}
                  alt={remoteConfig.appName}
                  className="h-5 w-5 object-contain"
                />
              ) : (
                <span aria-hidden="true">{remoteConfig.logoValue || '🎓'}</span>
              )}
            </div>
            <span
              data-testid="gateway-brand-wordmark"
              className="truncate font-display text-lg font-extrabold tracking-tight text-[#151B26] whitespace-nowrap"
            >
              {remoteConfig.appName}
            </span>
          </div>

          {/* Zone 2: Single Primary Auth / Workspace Action */}
          <div className="flex shrink-0 items-center">
            <button
              type="button"
              data-testid="gateway-enter-teacher-btn"
              onClick={() =>
                handleFeatureAction(
                  showLoginButton
                    ? 'login'
                    : isTeacherRole
                      ? 'ruang_guru'
                      : 'login',
                )
              }
              className={`sdp-pressable inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-extrabold transition-colors whitespace-nowrap shrink-0 sm:min-h-[42px] sm:text-sm ${
                showLoginButton
                  ? 'bg-[#151B26] text-white hover:bg-[#1E293B]'
                  : 'border border-[#C7D7FE] bg-[#EEF3FF] text-[#1B4FD8] hover:bg-[#E0E9FF]'
              }`}
            >
              {showLoginButton ? (
                <>
                  <LogIn className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Masuk / Daftar</span>
                </>
              ) : (
                <>
                  <UserCircle2
                    className="h-4 w-4 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{isTeacherRole ? 'Ruang Guru' : 'Profil Saya'}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Pure Game Catalog */}
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 py-6 sm:px-6 sm:py-8">
        {/* Optional Root Admin Announcement Banner */}
        {remoteConfig.announcementEnabled &&
          remoteConfig.announcementMessage.trim().length > 0 && (
            <div
              data-testid="gateway-announcement-banner"
              className={`mb-5 flex items-start gap-3 rounded-2xl border px-4 py-3 text-sm ${
                remoteConfig.announcementTone === 'warning'
                  ? 'border-[#FDE68A] bg-[#FEF7E6] text-[#92400E]'
                  : remoteConfig.announcementTone === 'success'
                    ? 'border-[#99F6E4] bg-[#ECFAF8] text-[#115E59]'
                    : 'border-[#BFDBFE] bg-[#EEF3FF] text-[#1E3A8A]'
              }`}
            >
              <Megaphone
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-hidden="true"
              />
              <div className="min-w-0">
                {remoteConfig.announcementTitle.trim() && (
                  <p className="font-bold">{remoteConfig.announcementTitle}</p>
                )}
                <p className="text-xs leading-relaxed opacity-90 sm:text-sm">
                  {remoteConfig.announcementMessage}
                </p>
              </div>
            </div>
          )}

        {/* Section Header + Dual Clean Filters */}
        <section aria-label="Katalog Permainan" className="pb-8">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#151B26] [text-wrap:balance] sm:text-[28px]">
              Permainan Edukasi
            </h1>
            <p
              data-testid="home-games-count"
              className="text-xs font-semibold text-[#5F6A7B] tabular-nums sm:text-sm"
            >
              {sectionSubtitle}
            </p>
          </div>

          {/* Filter Toolbar: Sort/License Tabs + PAUD-SMA Education Level Control */}
          <div className="mt-4 flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
            {/* Row 1: Sort & License Filter Tabs */}
            <div
              role="tablist"
              aria-label="Filter urutan dan lisensi game"
              data-testid="home-sort-filter-bar"
              className="-mx-4 flex items-center gap-1 overflow-x-auto px-4 pb-0.5 sm:mx-0 sm:px-0 sm:pb-0"
            >
              <div className="inline-flex items-center gap-1 rounded-xl bg-[#EFECE6] p-1">
                {GAME_CATALOG_SORT_FILTERS.map((key) => {
                  const active = sortFilter === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      data-testid={`home-filter-${key}`}
                      onClick={() => {
                        setSortFilter(key);
                        setShowAllPopular(key === 'all');
                      }}
                      className={`min-h-[36px] rounded-lg px-3 text-xs font-bold whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-white text-[#151B26] shadow-xs'
                          : 'bg-transparent text-[#5F6A7B] hover:text-[#151B26]'
                      }`}
                    >
                      {GAME_CATALOG_FILTER_LABELS[key]}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Row 2: Education Level Filter (Semua, PAUD, SD, SMP, SMA) */}
            <div
              role="group"
              aria-label="Filter jenjang pendidikan"
              data-testid="home-level-filter-bar"
              className="flex items-center gap-2"
            >
              <span className="shrink-0 text-xs font-semibold text-[#5F6A7B]">
                Jenjang
              </span>
              <div className="inline-flex items-center gap-1 overflow-x-auto rounded-xl bg-[#EFECE6] p-1">
                <button
                  type="button"
                  aria-pressed={educationLevelFilter === 'all'}
                  data-testid="home-level-all"
                  onClick={() => setEducationLevelFilter('all')}
                  className={`min-h-[36px] rounded-lg px-2.5 text-xs font-bold whitespace-nowrap shrink-0 ${
                    educationLevelFilter === 'all'
                      ? 'bg-white text-[#151B26] shadow-xs'
                      : 'bg-transparent text-[#5F6A7B] hover:text-[#151B26]'
                  }`}
                >
                  Semua
                </button>
                {EDUCATION_LEVELS.map((level) => {
                  const active = educationLevelFilter === level;
                  return (
                    <button
                      key={level}
                      type="button"
                      aria-pressed={active}
                      data-testid={`home-level-${level}`}
                      onClick={() => setEducationLevelFilter(level)}
                      className={`min-h-[36px] rounded-lg px-2.5 text-xs font-bold whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-white text-[#151B26] shadow-xs'
                          : 'bg-transparent text-[#5F6A7B] hover:text-[#151B26]'
                      }`}
                    >
                      {EDUCATION_LEVEL_LABELS[level]}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Minimal Game Cards Grid */}
          {filterResult.visibleGames.length === 0 ? (
            <div
              data-testid="home-empty-state"
              className="mt-6 rounded-2xl border border-[#DFDCD4] bg-white px-6 py-12 text-center"
            >
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F7F6F2] text-[#5F6A7B]">
                <Gamepad2 className="h-6 w-6" aria-hidden="true" />
              </div>
              <p className="mt-3 font-display text-base font-extrabold text-[#151B26]">
                Belum ada permainan untuk filter ini
              </p>
              <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-[#5F6A7B] sm:text-sm">
                {educationLevelFilter !== 'all'
                  ? `Belum ada permainan ${EDUCATION_LEVEL_LABELS[educationLevelFilter]} pada kategori ${GAME_CATALOG_FILTER_LABELS[sortFilter]}.`
                  : `Belum ada permainan pada kategori ${GAME_CATALOG_FILTER_LABELS[sortFilter]}.`}
              </p>
              <button
                type="button"
                data-testid="home-reset-filters-btn"
                onClick={handleResetFilters}
                className="sdp-pressable mt-4 inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[#1B4FD8] px-4 text-xs font-extrabold text-white hover:bg-[#163FB0] sm:text-sm"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Tampilkan Semua Game</span>
              </button>
            </div>
          ) : (
            <div
              data-testid="home-game-grid"
              className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
            >
              {filterResult.visibleGames.map((resolved) => {
                const {plugin} = resolved;
                const svgIcon =
                  resolved.iconType === 'svg'
                    ? resolveLocalSvgAsset(resolved.iconValue)
                    : null;
                const isComingSoon = resolved.status === 'coming_soon';
                const iconUrlFailed = Boolean(failedCardIcons[plugin.id]);

                return (
                  <button
                    key={plugin.id}
                    type="button"
                    disabled={isComingSoon}
                    data-testid={`home-game-card-${plugin.id}`}
                    onClick={() => handleCardPlayClick(resolved)}
                    className={`group sdp-pressable flex flex-col rounded-2xl border bg-white p-5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B4FD8] ${
                      isComingSoon
                        ? 'cursor-not-allowed border-[#E6E3DB] opacity-70'
                        : 'border-[#DFDCD4] hover:border-[#B8C4DA]'
                    }`}
                  >
                    {/* Top Row: Game Icon + Quiet Launch/Lock Affordance */}
                    <div className="flex w-full items-start justify-between gap-3">
                      <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-[#F7F6F2] text-3xl">
                        {resolved.iconType === 'url' &&
                        resolved.iconValue &&
                        !iconUrlFailed ? (
                          <img
                            src={resolved.iconValue}
                            alt={resolved.title}
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setFailedCardIcons((prev) => ({
                                ...prev,
                                [plugin.id]: true,
                              }))
                            }
                            className="h-full w-full object-cover"
                          />
                        ) : svgIcon ? (
                          <img
                            src={svgIcon.svgPath}
                            alt={resolved.title}
                            className="h-9 w-9 object-contain"
                          />
                        ) : (
                          <span aria-hidden="true">
                            {resolved.iconValue || '🎮'}
                          </span>
                        )}
                      </div>

                      {resolved.isTierLocked ? (
                        <span
                          data-testid={`home-locked-plugin-${plugin.id}`}
                          className="inline-flex items-center gap-1 pt-1 text-xs font-bold text-[#B45309]"
                        >
                          <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{SHORT_TIER_NAME[resolved.minTier]}</span>
                        </span>
                      ) : isComingSoon ? (
                        <span className="pt-1 text-xs font-semibold text-[#5F6A7B]">
                          Segera Hadir
                        </span>
                      ) : (
                        <ChevronRight
                          data-testid={`home-play-plugin-${plugin.id}`}
                          className="mt-1 h-5 w-5 shrink-0 text-[#9CA3AF] transition-transform group-hover:translate-x-0.5 group-hover:text-[#1B4FD8]"
                          aria-hidden="true"
                        />
                      )}
                    </div>

                    {/* Minimal Core Content: Short Name + Short Description */}
                    <div className="mt-4 flex-1">
                      <h2 className="font-display text-lg font-extrabold leading-snug text-[#151B26] group-hover:text-[#1B4FD8]">
                        {resolved.title}
                      </h2>
                      <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-[#5F6A7B]">
                        {resolved.description}
                      </p>
                    </div>

                    {/* Quiet Unboxed Metadata Line (Zero Pill Discipline) */}
                    <div className="mt-4 flex w-full flex-wrap items-center gap-x-2 gap-y-1 border-t border-[#EFECE6] pt-3 text-xs font-medium text-[#5F6A7B]">
                      <span>
                        {formatEducationLevelsSummary(resolved.educationLevels)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          resolved.minTier === 'free'
                            ? 'font-semibold text-[#0F766E]'
                            : 'font-semibold text-[#1B4FD8]'
                        }
                      >
                        {SHORT_TIER_NAME[resolved.minTier]}
                      </span>
                      {resolved.isNew && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-bold text-[#0F766E]">Baru</span>
                        </>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Expand CTA when Popular view is capped at 6 */}
          {filterResult.hasMoreToShow && (
            <div className="mt-6 flex justify-center">
              <button
                type="button"
                data-testid="home-show-all-btn"
                onClick={() => {
                  setSortFilter('all');
                  setShowAllPopular(true);
                }}
                className="sdp-pressable inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-[#DFDCD4] bg-white px-5 text-sm font-bold text-[#151B26] hover:bg-[#EFECE6]"
              >
                <span>
                  Tampilkan Semua Game ({filterResult.totalMatchingCount})
                </span>
              </button>
            </div>
          )}
        </section>

        {/* Quiet Utility Footer */}
        <footer className="mt-auto flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-[#E6E3DB] pt-5 text-xs text-[#5F6A7B]">
          <button
            type="button"
            data-testid="gateway-enter-ifp-btn"
            onClick={onEnterIFPGate}
            className="inline-flex min-h-[36px] items-center gap-1.5 font-semibold text-[#3D4756] hover:text-[#151B26]"
          >
            <QrCode className="h-3.5 w-3.5 text-[#1B4FD8]" aria-hidden="true" />
            <span>Papan Sekolah (QR)</span>
          </button>

          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              data-testid="home-license-link"
              onClick={() => handleFeatureAction('langganan')}
              className="inline-flex min-h-[36px] items-center gap-1.5 font-semibold text-[#3D4756] hover:text-[#151B26]"
            >
              <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Aktivasi Lisensi</span>
            </button>

            {remoteConfig.whatsappCsUrl && (
              <a
                href={remoteConfig.whatsappCsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[36px] items-center gap-1 font-semibold text-[#1B4FD8] hover:underline"
              >
                <span>Bantuan WA</span>
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            )}
          </div>
        </footer>
      </main>

      {/* Contextual License Upgrade Modal for Tier-Locked Games */}
      {lockedModalPlugin && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Lisensi dibutuhkan"
          data-testid="home-license-modal"
          onClick={(e) => {
            if (e.target === e.currentTarget) setLockedModalPlugin(null);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F1B2D]/50 p-4 backdrop-blur-[2px]"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#DFDCD4] bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FEF7E6] text-[#B45309]">
                  <Lock className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="font-display text-lg font-extrabold text-[#151B26]">
                    Buka Permainan Ini
                  </h2>
                  <p className="text-xs font-semibold text-[#5F6A7B]">
                    {lockedModalPlugin.title}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setLockedModalPlugin(null)}
                aria-label="Tutup"
                className="flex h-9 w-9 items-center justify-center rounded-xl text-[#5F6A7B] hover:bg-[#EFECE6] hover:text-[#151B26]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <p className="mt-4 text-sm leading-relaxed text-[#3D4756]">
              Permainan ini termasuk dalam paket{' '}
              <strong className="text-[#151B26]">
                {TIER_LABELS[lockedModalPlugin.minTier]}
              </strong>
              . Jika Anda sudah memiliki Kode Aktivasi lisensi, silakan masukkan
              sekarang untuk langsung membukanya.
            </p>

            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                data-testid="license-modal-activate-btn"
                onClick={() => {
                  setLockedModalPlugin(null);
                  handleFeatureAction('langganan');
                }}
                className="sdp-pressable flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#1B4FD8] px-4 text-sm font-extrabold text-white hover:bg-[#163FB0]"
              >
                <KeyRound className="h-4 w-4" aria-hidden="true" />
                <span>Masukkan Kode Lisensi</span>
              </button>

              {remoteConfig.checkoutUrl && (
                <a
                  href={remoteConfig.checkoutUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="license-modal-buy-btn"
                  className="sdp-pressable flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#DFDCD4] bg-white px-4 text-sm font-bold text-[#151B26] hover:bg-[#F9F8F5]"
                >
                  <span>Beli Lisensi {TIER_LABELS[lockedModalPlugin.minTier]}</span>
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                </a>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
