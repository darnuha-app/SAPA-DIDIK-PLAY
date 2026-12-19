import React, {useCallback, useMemo, useState} from 'react';
import {
  ArrowLeft,
  BookOpen,
  BookOpenCheck,
  Database,
  ExternalLink,
  Gamepad2,
  HardDrive,
  KeyRound,
  LogIn,
  LogOut,
  Megaphone,
  Menu,
  MonitorPlay,
  Palette,
  PanelRightOpen,
  QrCode,
  RefreshCw,
  Settings,
  ShieldCheck,
  Sparkles,
  UserCircle2,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import {resolveLocalSvgAsset} from '../design/localShapes';
import {
  RootAdminDashboard,
  type AdminSubTab,
} from '../core/admin/RootAdminDashboard';
import {TeacherAccountPanel} from '../core/auth/TeacherAccountPanel';
import {
  signOutTeacher,
  type RegisteredDeviceRecord,
} from '../core/auth/authService';
import type {
  LicenseEvaluation,
  SignedLicensePayload,
} from '../core/auth/licenseGrace';
import type {AppRemoteConfig} from '../core/config/remoteConfig';
import {TIER_LABELS} from '../core/config/tierLogic';
import {PWAInstallButton} from '../core/pwa/PWAInstallButton';
import type {PWAUpdateState} from '../core/pwa/usePWAUpdate';
import {BankSoalManager} from '../core/questions/ui/BankSoalManager';
import {
  formatStorageBytes,
  type PersistentStorageStatus,
} from '../core/storage/persistence';
import {
  PHASE_LABELS,
  type DevicePreferences,
  type EducationPhase,
  type LocalTeacherProfile,
  type QuestionPackRecord,
  type StoreCounts,
} from '../core/storage/schema';
import {InspectorPanel, type InspectorState} from './InspectorPanel';

export type PrepTab = 'beranda' | 'profil' | 'pengaturan' | 'root_admin';

interface TeacherPrepShellProps {
  activeTab: PrepTab;
  onChangeTab: (tab: PrepTab) => void;
  onEnterTeachingMode: (initialPackId?: string) => void;
  onOpenConnectIFP: () => void;
  onBackToGateway?: () => void;
  isOnline: boolean;
  pwaUpdate: PWAUpdateState;
  storageStatus: PersistentStorageStatus | null;
  onRetryPersistentStorage: () => Promise<void>;
  packs: QuestionPackRecord[];
  storeCounts: StoreCounts | null;
  teacherProfile: LocalTeacherProfile;
  onSaveTeacherProfile: (profile: LocalTeacherProfile) => Promise<void>;
  preferences: DevicePreferences;
  onSavePreferences: (prefs: DevicePreferences) => Promise<void>;
  registeredPluginCount: number;
  isAuthenticated: boolean;
  authEmail: string | null;
  signedLicense: SignedLicensePayload | null;
  licenseEvaluation: LicenseEvaluation;
  devices: RegisteredDeviceRecord[];
  currentFingerprint: string | null;
  deviceSlotError: {
    message: string;
    occupiedDeviceId?: string;
    occupiedDeviceLabel?: string;
  } | null;
  onAuthStateChanged: () => Promise<void>;
  onSyncLicense: () => Promise<void>;
  onPacksMutated: () => Promise<void>;
  syncStatusBanner?: {
    phase: 'synced' | 'waiting_signal' | 'syncing' | 'error' | 'local_mode';
    label: string;
    detail: string;
    pendingCount: number;
    canManualSync: boolean;
  };
  onTriggerManualSync?: () => Promise<void>;
  remoteConfig: AppRemoteConfig;
  onSaveRemoteConfig: (
    nextConfig: AppRemoteConfig,
  ) => Promise<{ok: boolean; error?: string; savedToServer?: boolean}>;
  isRootAdmin: boolean;
}

const ADMIN_SUB_MENUS: Array<{
  id: AdminSubTab;
  label: string;
  icon: React.ComponentType<{className?: string; 'aria-hidden'?: boolean}>;
}> = [
  {id: 'daily_cs', label: 'Harian & CS', icon: KeyRound},
  {id: 'curation', label: 'Konten & Kurasi', icon: BookOpenCheck},
  {id: 'catalog_promo', label: 'Katalog Game & Promo', icon: Gamepad2},
  {id: 'core_branding', label: 'Inti & Branding', icon: Palette},
];

export const TeacherPrepShell: React.FC<TeacherPrepShellProps> = ({
  activeTab,
  onChangeTab,
  onEnterTeachingMode,
  onOpenConnectIFP,
  onBackToGateway,
  isOnline,
  pwaUpdate,
  storageStatus,
  onRetryPersistentStorage,
  packs,
  storeCounts: _storeCounts,
  teacherProfile,
  onSaveTeacherProfile,
  preferences,
  onSavePreferences,
  registeredPluginCount,
  isAuthenticated,
  authEmail,
  signedLicense,
  licenseEvaluation,
  devices,
  currentFingerprint,
  deviceSlotError,
  onAuthStateChanged,
  onSyncLicense,
  onPacksMutated,
  syncStatusBanner,
  onTriggerManualSync,
  remoteConfig,
  onSaveRemoteConfig,
  isRootAdmin,
}) => {
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [logoImgFailed, setLogoImgFailed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [signOutBusy, setSignOutBusy] = useState(false);
  const [adminSubTab, setAdminSubTab] = useState<AdminSubTab>('daily_cs');

  // Column 3 Collapsible Inspector state
  const [inspector, setInspector] = useState<InspectorState | null>(null);
  const [inspectorOpen, setInspectorOpen] = useState(false);

  const [bankSoalNavRequest, setBankSoalNavRequest] = useState<{
    view: 'list' | 'library' | 'ai_builder';
    nonce: number;
  } | null>(null);

  const isLoggedInTeacher = isAuthenticated || Boolean(signedLicense);
  const totalQuestionCount = useMemo(
    () => packs.reduce((sum, pack) => sum + pack.itemCount, 0),
    [packs],
  );

  const handleInspect = useCallback(
    (next: InspectorState | null, openPanel?: boolean) => {
      setInspector(next);
      if (next === null) {
        setInspectorOpen(false);
      } else if (openPanel) {
        setInspectorOpen(true);
      }
    },
    [],
  );

  const handleCloseInspector = useCallback(() => {
    setInspectorOpen(false);
  }, []);

  const handleSwitchTab = useCallback(
    (tab: PrepTab, nextAdminSubTab?: AdminSubTab) => {
      onChangeTab(tab);
      if (nextAdminSubTab) {
        setAdminSubTab(nextAdminSubTab);
      }
      setInspector(null);
      setInspectorOpen(false);
      setMobileMenuOpen(false);
    },
    [onChangeTab],
  );

  const handleSidebarSignOut = async () => {
    setSignOutBusy(true);
    await signOutTeacher();
    setSignOutBusy(false);
    setMobileMenuOpen(false);
    await onAuthStateChanged();
  };

  const jumpToBankSoal = (view: 'list' | 'library' | 'ai_builder') => {
    setBankSoalNavRequest({view, nonce: Date.now()});
    window.requestAnimationFrame(() => {
      document
        .getElementById('bank-soal-section')
        ?.scrollIntoView({behavior: 'smooth', block: 'start'});
    });
  };

  const brandSvgAsset =
    remoteConfig.logoType === 'svg'
      ? resolveLocalSvgAsset(remoteConfig.logoValue)
      : null;

  const hasHelpLinks = Boolean(
    remoteConfig.whatsappCsUrl ||
      remoteConfig.communityGroupUrl ||
      remoteConfig.checkoutUrl,
  );

  const handleCheckUpdate = async () => {
    setCheckingUpdate(true);
    await pwaUpdate.checkForUpdates();
    setCheckingUpdate(false);
  };

  const persistentLabel =
    storageStatus?.status === 'granted'
      ? 'Penyimpanan Persisten Aktif'
      : storageStatus?.status === 'denied_or_best_effort'
        ? 'Mode Best-Effort (Browser membatasi izin persisten)'
        : 'Tidak Didukung Peramban (Tetap berjalan normal)';

  const breadcrumb = useMemo(() => {
    if (activeTab === 'beranda') {
      return {section: 'Ruang Guru', page: 'Beranda & Bank Soal'};
    }
    if (activeTab === 'profil') {
      return {section: 'Ruang Guru', page: 'Profil & Lisensi'};
    }
    if (activeTab === 'pengaturan') {
      return {section: 'Ruang Guru', page: 'Pengaturan Perangkat'};
    }
    const sub =
      ADMIN_SUB_MENUS.find((item) => item.id === adminSubTab)?.label ??
      'Harian & CS';
    return {section: 'Root Admin', page: sub};
  }, [activeTab, adminSubTab]);

  const renderBrandMark = () => (
    <div className="flex min-w-0 items-center gap-2">
      {remoteConfig.logoType === 'svg' && brandSvgAsset ? (
        <img
          src={brandSvgAsset.svgPath}
          alt=""
          aria-hidden="true"
          className="h-6 w-6 shrink-0 object-contain"
        />
      ) : remoteConfig.logoType === 'url' &&
        remoteConfig.logoValue &&
        !logoImgFailed ? (
        <img
          src={remoteConfig.logoValue}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          onError={() => setLogoImgFailed(true)}
          className="h-6 w-6 shrink-0 rounded object-contain"
        />
      ) : remoteConfig.logoType === 'emoji' && remoteConfig.logoValue ? (
        <span aria-hidden="true" className="text-lg leading-none shrink-0">
          {remoteConfig.logoValue}
        </span>
      ) : null}
      <span className="font-display truncate text-base font-extrabold tracking-tight text-[#151B26]">
        {remoteConfig.appName}
      </span>
    </div>
  );

  const renderSidebarBody = (isMobileDrawer = false) => (
    <div className="flex h-full flex-col">
      {/* Sidebar Top: Brand Logo & App Name */}
      <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-[#EFECE6] px-4">
        <button
          type="button"
          data-testid={isMobileDrawer ? 'mobile-brand-wordmark' : 'brand-wordmark'}
          onClick={() => {
            if (onBackToGateway) {
              setMobileMenuOpen(false);
              onBackToGateway();
            } else {
              handleSwitchTab('beranda');
            }
          }}
          title="Kembali ke Halaman Utama"
          className="min-w-0 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B4FD8]"
        >
          {renderBrandMark()}
        </button>

        {isMobileDrawer && (
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Tutup menu navigasi"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#DFDCD4] bg-[#F9F8F5] text-[#151B26]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Sidebar Scrollable Navigation */}
      <div className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {/* Primary Teacher Workspace Group */}
        <div>
          <p className="px-2.5 text-[11px] font-bold text-[#5F6A7B]">
            Ruang Guru
          </p>
          <nav
            aria-label={
              isMobileDrawer
                ? 'Navigasi menu seluler'
                : 'Navigasi ruang guru'
            }
            className="mt-1.5 space-y-1"
          >
            {(
              [
                {
                  id: 'beranda' as const,
                  label: 'Beranda & Bank Soal',
                  icon: BookOpen,
                  testId: 'nav-beranda',
                },
                {
                  id: 'profil' as const,
                  label: 'Profil & Lisensi',
                  icon: UserCircle2,
                  testId: 'nav-profil',
                },
                {
                  id: 'pengaturan' as const,
                  label: 'Pengaturan',
                  icon: Settings,
                  testId: 'nav-pengaturan',
                },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-testid={
                    isMobileDrawer ? `drawer-${item.testId}` : item.testId
                  }
                  onClick={() => handleSwitchTab(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex min-h-[40px] w-full items-center gap-2.5 rounded-xl px-2.5 text-left text-xs font-bold transition-colors ${
                    isActive
                      ? 'bg-[#EEF3FF] text-[#1B4FD8]'
                      : 'text-[#3D4756] hover:bg-[#F9F8F5] hover:text-[#151B26]'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Root Admin 4 Sub-Menus (Directly inside Left Sidebar) */}
        {isRootAdmin && (
          <div className="border-t border-[#EFECE6] pt-4">
            <p className="flex items-center gap-1.5 px-2.5 text-[11px] font-bold text-[#0F766E]">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Root Admin</span>
            </p>
            <nav
              aria-label="Sub-menu Root Admin"
              className="mt-1.5 space-y-1"
            >
              {ADMIN_SUB_MENUS.map((sub) => {
                const Icon = sub.icon;
                const isActive =
                  activeTab === 'root_admin' && adminSubTab === sub.id;
                return (
                  <button
                    key={sub.id}
                    type="button"
                    data-testid={
                      isMobileDrawer
                        ? `drawer-admin-nav-${sub.id}`
                        : `sidebar-admin-nav-${sub.id}`
                    }
                    onClick={() => handleSwitchTab('root_admin', sub.id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`flex min-h-[40px] w-full items-center gap-2.5 rounded-xl px-2.5 text-left text-xs font-bold transition-colors ${
                      isActive
                        ? 'bg-[#EEF3FF] text-[#1B4FD8]'
                        : 'text-[#3D4756] hover:bg-[#F9F8F5] hover:text-[#151B26]'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden={true} />
                    <span className="truncate">{sub.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        )}

        {/* Classroom Mode Shortcuts (Clearly separated from Log Out) */}
        <div className="space-y-1.5 border-t border-[#EFECE6] pt-4">
          <p className="px-2.5 text-[11px] font-bold text-[#5F6A7B]">
            Layar Mengajar
          </p>
          <button
            type="button"
            data-testid={
              isMobileDrawer
                ? 'drawer-connect-ifp-btn'
                : 'sidebar-connect-ifp-btn'
            }
            onClick={() => {
              setMobileMenuOpen(false);
              onOpenConnectIFP();
            }}
            className="sdp-pressable flex min-h-[40px] w-full items-center gap-2.5 rounded-xl border border-[#C7D7FE] bg-[#EEF3FF] px-3 text-left text-xs font-bold text-[#1B4FD8] hover:bg-[#1B4FD8] hover:text-white"
          >
            <QrCode className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="truncate">Hubungkan Layar Kelas</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              onEnterTeachingMode();
            }}
            className="sdp-pressable flex min-h-[40px] w-full items-center gap-2.5 rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-3 text-left text-xs font-bold text-[#151B26] hover:bg-[#EFECE6]"
          >
            <MonitorPlay
              className="h-4 w-4 shrink-0 text-[#1B4FD8]"
              aria-hidden="true"
            />
            <span className="truncate">Buka Layar Mengajar</span>
          </button>

          {onBackToGateway && (
            <button
              type="button"
              data-testid={
                isMobileDrawer
                  ? 'drawer-back-home-btn'
                  : 'prep-back-home-btn'
              }
              onClick={() => {
                setMobileMenuOpen(false);
                onBackToGateway();
              }}
              className="flex min-h-[38px] w-full items-center gap-2.5 rounded-xl px-2.5 text-left text-xs font-semibold text-[#5F6A7B] hover:bg-[#F9F8F5] hover:text-[#151B26]"
            >
              <ArrowLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">Halaman Utama</span>
            </button>
          )}
        </div>
      </div>

      {/* Sidebar Bottom Pinned Footer: Identity + Log Out / Login */}
      <div className="shrink-0 space-y-2.5 border-t border-[#EFECE6] bg-[#F9F8F5] p-3">
        <div className="min-w-0 px-1">
          <p className="truncate text-xs font-extrabold text-[#151B26]">
            {isLoggedInTeacher ? teacherProfile.teacherName : 'Mode Tamu'}
          </p>
          <p className="truncate text-[11px] font-medium text-[#5F6A7B]">
            {isLoggedInTeacher
              ? `${authEmail || teacherProfile.schoolName} · ${TIER_LABELS[licenseEvaluation.effectiveTier]}`
              : `Belum masuk · Paket ${TIER_LABELS[licenseEvaluation.effectiveTier]}`}
          </p>
        </div>

        {isAuthenticated ? (
          <button
            type="button"
            data-testid={
              isMobileDrawer ? 'drawer-logout-btn' : 'sidebar-logout-btn'
            }
            disabled={signOutBusy}
            onClick={() => void handleSidebarSignOut()}
            className="sdp-pressable flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl border border-[#FECACA] bg-white px-3 text-xs font-bold text-[#B91C1C] hover:bg-[#FEF2F2] disabled:opacity-60"
          >
            <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{signOutBusy ? 'Keluar...' : 'Keluar / Log Out'}</span>
          </button>
        ) : (
          <button
            type="button"
            data-testid={
              isMobileDrawer ? 'drawer-login-btn' : 'sidebar-login-btn'
            }
            onClick={() => handleSwitchTab('profil')}
            className="sdp-pressable flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl border border-[#DFDCD4] bg-white px-3 text-xs font-bold text-[#151B26] hover:bg-[#EFECE6]"
          >
            <LogIn className="h-3.5 w-3.5 shrink-0 text-[#1B4FD8]" aria-hidden="true" />
            <span>Masuk Akun Guru</span>
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex min-h-dvh w-full bg-[#F7F6F2] text-[#151B26]">
      {/* COLUMN 1: Fixed Left Navigation Sidebar (Desktop & Tablet Landscape md+) */}
      <aside
        data-testid="dashboard-sidebar"
        className="hidden md:flex md:sticky md:top-0 md:h-dvh md:w-[232px] md:shrink-0 md:flex-col border-r border-[#DFDCD4] bg-white"
      >
        {renderSidebarBody(false)}
      </aside>

      {/* Mobile Slide-Over Sidebar Drawer (< md) */}
      {mobileMenuOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Menu navigasi utama"
          data-testid="mobile-sidebar-drawer"
          className="fixed inset-0 z-50 flex md:hidden"
        >
          <div className="relative z-10 flex h-full w-[272px] max-w-[85vw] flex-col border-r border-[#DFDCD4] bg-white shadow-2xl">
            {renderSidebarBody(true)}
          </div>
          <button
            type="button"
            aria-label="Tutup menu navigasi"
            onClick={() => setMobileMenuOpen(false)}
            className="flex-1 bg-[#0F1B2D]/45 backdrop-blur-[1px]"
          />
        </div>
      )}

      {/* COLUMN 2: Center Main Workspace Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Compact Contextual Top Bar (56px) */}
        <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-[#DFDCD4] bg-white/95 px-3 backdrop-blur-sm sm:px-5 lg:px-6">
          {/* Left: Mobile Hamburger + Breadcrumb */}
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              data-testid="mobile-menu-toggle-btn"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Buka menu navigasi"
              className="sdp-pressable inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] text-[#151B26] md:hidden"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>

            <div className="flex min-w-0 items-center gap-1.5 text-xs sm:text-sm">
              <span className="hidden font-semibold text-[#5F6A7B] sm:inline whitespace-nowrap">
                {breadcrumb.section}
              </span>
              <span
                aria-hidden="true"
                className="hidden text-[#C9C4B8] sm:inline"
              >
                /
              </span>
              <h1 className="font-display truncate text-sm font-extrabold text-[#151B26] sm:text-base">
                {breadcrumb.page}
              </h1>
            </div>
          </div>

          {/* Right: Quiet Connection State + Quick Teach + Inspector Toggle */}
          <div className="flex shrink-0 items-center gap-2">
            <span
              className={`hidden items-center gap-1.5 text-xs font-semibold lg:inline-flex whitespace-nowrap ${
                isOnline ? 'text-[#0F766E]' : 'text-[#B45309]'
              }`}
            >
              {isOnline ? (
                <Wifi className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              )}
              <span>{isOnline ? 'Online' : 'Offline · Siap'}</span>
            </span>

            <button
              type="button"
              data-testid="enter-teaching-mode-btn"
              onClick={() => onEnterTeachingMode()}
              className="sdp-pressable inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-3 text-xs font-bold text-[#151B26] hover:border-[#C7D7FE] hover:bg-[#EEF3FF] whitespace-nowrap shrink-0"
            >
              <MonitorPlay
                className="h-3.5 w-3.5 shrink-0 text-[#1B4FD8]"
                aria-hidden="true"
              />
              <span className="hidden sm:inline">Layar Kelas</span>
              <span className="sm:hidden">Kelas</span>
            </button>

            {inspector && !inspectorOpen && (
              <button
                type="button"
                data-testid="inspector-reopen-btn"
                onClick={() => setInspectorOpen(true)}
                aria-label="Buka panel detail"
                title="Buka panel detail"
                className="sdp-pressable inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#C7D7FE] bg-[#EEF3FF] px-2.5 text-xs font-bold text-[#1B4FD8] hover:bg-[#1B4FD8] hover:text-white whitespace-nowrap shrink-0"
              >
                <PanelRightOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="hidden xl:inline">Panel Detail</span>
              </button>
            )}
          </div>
        </header>

        {/* Main Workspace Viewport */}
        <main className="mx-auto w-full max-w-[1360px] flex-1 px-3 pb-24 pt-4 sm:px-5 md:pb-8 lg:px-6 lg:pt-5">
          {activeTab === 'beranda' && (
            <div className="space-y-4">
              {/* Remote Announcement Banner */}
              {remoteConfig.announcementEnabled &&
                (remoteConfig.announcementTitle ||
                  remoteConfig.announcementMessage) && (
                  <section
                    data-testid="remote-announcement-banner"
                    className={`flex items-start gap-3 rounded-xl border px-4 py-3 ${
                      remoteConfig.announcementTone === 'success'
                        ? 'border-[#99F6E4] bg-[#ECFAF8] text-[#115E59]'
                        : remoteConfig.announcementTone === 'warning'
                          ? 'border-[#FDE68A] bg-[#FEF7E6] text-[#92400E]'
                          : 'border-[#C7D7FE] bg-[#EEF3FF] text-[#1E3A8A]'
                    }`}
                  >
                    <Megaphone
                      className="mt-0.5 h-4 w-4 shrink-0"
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      {remoteConfig.announcementTitle && (
                        <h2 className="text-xs font-extrabold">
                          {remoteConfig.announcementTitle}
                        </h2>
                      )}
                      {remoteConfig.announcementMessage && (
                        <p className="mt-0.5 text-xs leading-relaxed opacity-95">
                          {remoteConfig.announcementMessage}
                        </p>
                      )}
                    </div>
                  </section>
                )}

              {/* Compact Dashboard Summary & Quick-Action Strip */}
              <section className="rounded-2xl border border-[#DFDCD4] bg-white p-4">
                <div className="flex flex-col justify-between gap-3 xl:flex-row xl:items-center">
                  <div className="min-w-0">
                    {isLoggedInTeacher ? (
                      <p
                        data-testid="prep-identity-line"
                        className="text-xs font-semibold text-[#5F6A7B]"
                      >
                        {teacherProfile.teacherName} · {teacherProfile.schoolName}{' '}
                        · Paket{' '}
                        <span className="font-bold text-[#1B4FD8]">
                          {TIER_LABELS[licenseEvaluation.effectiveTier]}
                        </span>
                      </p>
                    ) : (
                      <div
                        data-testid="prep-identity-line"
                        className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-semibold text-[#5F6A7B]"
                      >
                        <span className="font-bold text-[#151B26]">
                          Mode Tamu (Uji Coba)
                        </span>
                        <span aria-hidden="true">·</span>
                        <button
                          type="button"
                          data-testid="guest-login-cta"
                          onClick={() => handleSwitchTab('profil')}
                          className="font-bold text-[#1B4FD8] underline underline-offset-2 hover:text-[#163FB0]"
                        >
                          Masuk / Daftar di Profil
                        </button>
                      </div>
                    )}
                    <p className="font-display mt-0.5 text-lg font-extrabold tracking-tight text-[#151B26] sm:text-xl">
                      {remoteConfig.tagline ||
                        'Siapkan Soal & Mulai Mengajar Interaktif'}
                    </p>
                  </div>

                  {/* 3 Compact Productivity Quick Actions */}
                  <div
                    data-testid="beranda-quick-shortcuts"
                    className="flex flex-wrap items-center gap-2 shrink-0"
                  >
                    <button
                      type="button"
                      data-testid="shortcut-connect-ifp"
                      onClick={onOpenConnectIFP}
                      className="sdp-pressable inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#1B4FD8] px-3.5 text-xs font-bold text-white hover:bg-[#163FB0] whitespace-nowrap"
                    >
                      <QrCode className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Hubungkan Layar</span>
                    </button>

                    <button
                      type="button"
                      data-testid="shortcut-create-ai"
                      onClick={() => jumpToBankSoal('ai_builder')}
                      className="sdp-pressable inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#99F6E4] bg-[#ECFAF8] px-3 text-xs font-bold text-[#0F766E] hover:bg-[#CCFBF1] whitespace-nowrap"
                    >
                      <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Buat Soal via AI</span>
                    </button>

                    <PWAInstallButton variant="compact" />
                  </div>
                </div>

                {/* Compact 4-Metric Tabular Strip */}
                <div className="mt-3.5 grid grid-cols-2 gap-3 border-t border-[#EFECE6] pt-3.5 sm:grid-cols-4">
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium text-[#5F6A7B]">
                      Paket Soal
                    </p>
                    <p className="font-display text-sm font-extrabold text-[#151B26] tabular-nums sm:text-base">
                      {packs.length} paket · {totalQuestionCount} soal
                    </p>
                  </div>

                  <div className="min-w-0">
                    <p className="text-[11px] font-medium text-[#5F6A7B]">
                      Game Tersedia
                    </p>
                    <p className="font-display text-sm font-extrabold text-[#151B26] tabular-nums sm:text-base">
                      {registeredPluginCount} game siap
                    </p>
                  </div>

                  <div className="min-w-0">
                    <p className="text-[11px] font-medium text-[#5F6A7B]">
                      Paket Akun
                    </p>
                    <p className="font-display text-sm font-extrabold text-[#1B4FD8] sm:text-base">
                      {TIER_LABELS[licenseEvaluation.effectiveTier]}
                      {!isLoggedInTeacher ? ' (Tamu)' : ''}
                    </p>
                  </div>

                  <div className="min-w-0">
                    <p className="text-[11px] font-medium text-[#5F6A7B]">
                      Status Koneksi
                    </p>
                    <p
                      className={`text-sm font-bold ${
                        isOnline ? 'text-[#0F766E]' : 'text-[#B45309]'
                      }`}
                    >
                      {isOnline ? 'Terhubung · Siap' : 'Offline · Siap'}
                    </p>
                  </div>
                </div>
              </section>

              {/* Main Workspace Table: Bank Soal, Perpustakaan Bersama, & Prompt AI */}
              <BankSoalManager
                packs={packs}
                isOnline={isOnline}
                teacherAuthorLabel={teacherProfile.teacherName}
                syncStatusBanner={syncStatusBanner}
                onTriggerManualSync={onTriggerManualSync}
                onPacksMutated={onPacksMutated}
                onEnterTeachingMode={onEnterTeachingMode}
                customBlockBTemplate={remoteConfig.promptBlockBOverride}
                requestedView={bankSoalNavRequest}
                onInspect={handleInspect}
              />

              {/* Optional Remote Help / Community / Checkout Links Strip */}
              {hasHelpLinks && (
                <section
                  data-testid="remote-help-links-strip"
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#DFDCD4] bg-white px-4 py-3 text-xs"
                >
                  <span className="font-bold text-[#3D4756]">
                    Bantuan, Komunitas Guru, &amp; Pemesanan Lisensi
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    {remoteConfig.whatsappCsUrl && (
                      <a
                        href={remoteConfig.whatsappCsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#DFDCD4] px-3 font-bold text-[#0F766E] hover:bg-[#ECFAF8]"
                      >
                        <span>WhatsApp CS</span>
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                    )}
                    {remoteConfig.communityGroupUrl && (
                      <a
                        href={remoteConfig.communityGroupUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#DFDCD4] px-3 font-bold text-[#1B4FD8] hover:bg-[#EEF3FF]"
                      >
                        <span>Grup Komunitas</span>
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                    )}
                    {remoteConfig.checkoutUrl && (
                      <a
                        href={remoteConfig.checkoutUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#0F1B2D] px-3 font-bold text-white hover:bg-[#1E293B]"
                      >
                        <span>Upgrade Lisensi</span>
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                </section>
              )}
            </div>
          )}

          {activeTab === 'profil' && (
            <TeacherAccountPanel
              isOnline={isOnline}
              isAuthenticated={isAuthenticated}
              authEmail={authEmail}
              signedLicense={signedLicense}
              licenseEvaluation={licenseEvaluation}
              devices={devices}
              currentFingerprint={currentFingerprint}
              deviceSlotError={deviceSlotError}
              teacherProfile={teacherProfile}
              onSaveTeacherProfile={onSaveTeacherProfile}
              onAuthStateChanged={onAuthStateChanged}
              onSyncLicense={onSyncLicense}
              onOpenConnectIFP={onOpenConnectIFP}
              remoteConfig={remoteConfig}
              onInspect={handleInspect}
            />
          )}

          {activeTab === 'root_admin' && isRootAdmin && (
            <RootAdminDashboard
              isRootAdmin={isRootAdmin}
              isOnline={isOnline}
              remoteConfig={remoteConfig}
              onSaveRemoteConfig={onSaveRemoteConfig}
              activeSubTab={adminSubTab}
              onChangeSubTab={(sub) => handleSwitchTab('root_admin', sub)}
              onInspect={handleInspect}
            />
          )}

          {activeTab === 'pengaturan' && (
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              {/* PWA Install & Offline Cache Panel */}
              <section className="rounded-2xl border border-[#DFDCD4] bg-white p-5">
                <h2 className="font-display text-base font-extrabold text-[#151B26]">
                  Aplikasi Tanpa Internet &amp; Pembaruan
                </h2>
                <p className="mt-1 text-xs text-[#5F6A7B]">
                  Seluruh tampilan, gambar, dan materi tersimpan otomatis di
                  perangkat agar tetap berjalan lancar tanpa internet.
                </p>

                <div className="mt-4 divide-y divide-[#EFECE6]">
                  <div className="flex flex-wrap items-center justify-between gap-3 py-3.5">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#151B26]">
                        Pemasangan Aplikasi
                      </p>
                      <p className="text-xs text-[#5F6A7B]">
                        Pasang ke layar utama HP, laptop, atau papan tulis
                        sekolah.
                      </p>
                    </div>
                    <PWAInstallButton variant="card" />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-3.5">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#151B26]">
                        Kesiapan Mode Tanpa Internet
                      </p>
                      <p className="text-xs text-[#5F6A7B]">
                        {pwaUpdate.swStatus === 'active'
                          ? pwaUpdate.offlineReady
                            ? 'Aktif · Siap dipakai 100% tanpa internet'
                            : 'Aktif · Menyiapkan penyimpanan cadangan'
                          : pwaUpdate.swStatus === 'unsupported'
                            ? 'Peramban membatasi simpan otomatis'
                            : 'Menyiapkan mode tanpa internet...'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {pwaUpdate.needRefresh && (
                        <button
                          type="button"
                          onClick={() => void pwaUpdate.applyUpdate()}
                          className="min-h-[40px] rounded-xl bg-[#1B4FD8] px-3.5 text-xs font-bold text-white hover:bg-[#163FB0]"
                        >
                          Terapkan Pembaruan
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleCheckUpdate()}
                        disabled={checkingUpdate}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-3.5 text-xs font-bold text-[#151B26] hover:bg-[#EFECE6] disabled:opacity-60"
                      >
                        <RefreshCw
                          className={`h-3.5 w-3.5 ${checkingUpdate ? 'animate-spin' : ''}`}
                          aria-hidden="true"
                        />
                        <span>Periksa Versi</span>
                      </button>
                    </div>
                  </div>
                </div>
              </section>

              {/* Persistent Storage & Classroom Display Preferences */}
              <section className="rounded-2xl border border-[#DFDCD4] bg-white p-5">
                <div className="flex items-center gap-2">
                  <Database
                    className="h-4 w-4 text-[#1B4FD8]"
                    aria-hidden="true"
                  />
                  <h2 className="font-display text-base font-extrabold text-[#151B26]">
                    Penyimpanan &amp; Preferensi Layar Kelas
                  </h2>
                </div>

                <div className="mt-4 divide-y divide-[#EFECE6]">
                  <div className="flex flex-wrap items-center justify-between gap-3 py-3.5">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#151B26]">
                        Penyimpanan Permanen Perangkat
                      </p>
                      <p className="text-xs text-[#5F6A7B]">{persistentLabel}</p>
                      <p className="mt-0.5 font-mono-data text-[11px] text-[#3D4756]">
                        Terpakai:{' '}
                        {formatStorageBytes(storageStatus?.usageBytes ?? null)} /{' '}
                        {formatStorageBytes(storageStatus?.quotaBytes ?? null)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void onRetryPersistentStorage()}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-3.5 text-xs font-bold text-[#151B26] hover:bg-[#EFECE6]"
                    >
                      <HardDrive className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Cek Ulang Izin</span>
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-4 py-3.5">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#151B26]">
                        Zona Jangkauan Bawah Kelas 1–2
                      </p>
                      <p className="text-xs text-[#5F6A7B]">
                        Pusatkan tombol siswa di bagian bawah saat Layar
                        Mengajar dibuka.
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={preferences.defaultChildTouchZone}
                      onClick={() =>
                        void onSavePreferences({
                          ...preferences,
                          defaultChildTouchZone:
                            !preferences.defaultChildTouchZone,
                        })
                      }
                      className={`min-h-[40px] min-w-[78px] shrink-0 rounded-xl px-3.5 text-xs font-bold transition-colors ${
                        preferences.defaultChildTouchZone
                          ? 'bg-[#1B4FD8] text-white'
                          : 'border border-[#DFDCD4] bg-[#F9F8F5] text-[#3D4756]'
                      }`}
                    >
                      {preferences.defaultChildTouchZone ? 'Aktif' : 'Nonaktif'}
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 py-3.5">
                    <label
                      htmlFor="default-phase-select"
                      className="text-sm font-bold text-[#151B26]"
                    >
                      Fase Mengajar Utama
                    </label>
                    <select
                      id="default-phase-select"
                      value={preferences.defaultPhase}
                      onChange={(e) =>
                        void onSavePreferences({
                          ...preferences,
                          defaultPhase: e.target.value as EducationPhase,
                        })
                      }
                      className="min-h-[40px] rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-3 text-xs font-semibold text-[#151B26]"
                    >
                      {(['A', 'B', 'C', 'D', 'E', 'F'] as EducationPhase[]).map(
                        (phase) => (
                          <option key={phase} value={phase}>
                            {PHASE_LABELS[phase]}
                          </option>
                        ),
                      )}
                    </select>
                  </div>

                  {onBackToGateway && (
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-3.5">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#151B26]">
                          Halaman Utama (Pilihan Perangkat)
                        </p>
                        <p className="text-xs text-[#5F6A7B]">
                          Pilih ulang antara Ruang Guru atau Layar Mengajar
                          Kelas.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={onBackToGateway}
                        className="sdp-pressable inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-3.5 text-xs font-bold text-[#151B26] hover:bg-[#EFECE6]"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Halaman Utama</span>
                      </button>
                    </div>
                  )}
                </div>
              </section>
            </div>
          )}
        </main>
      </div>

      {/* COLUMN 3: Collapsible Inspector Panel (Desktop Right Rail / Mobile Slide-Up Bottom Sheet) */}
      <InspectorPanel
        open={inspectorOpen}
        inspector={inspector}
        onClose={handleCloseInspector}
      />

      {/* Mobile Fixed Bottom Navigation Bar (56px top + 64px bottom = 120px <= 15% of 844px) */}
      <nav
        aria-label="Navigasi bawah seluler"
        data-testid="mobile-bottom-nav"
        className={`fixed inset-x-0 bottom-0 z-30 grid h-16 border-t border-[#DFDCD4] bg-white/95 backdrop-blur-md md:hidden ${
          isRootAdmin ? 'grid-cols-5' : 'grid-cols-4'
        }`}
      >
        {(
          [
            {id: 'beranda' as const, label: 'Beranda', icon: BookOpen},
            {id: 'profil' as const, label: 'Profil', icon: UserCircle2},
            {id: 'pengaturan' as const, label: 'Pengaturan', icon: Settings},
            ...(isRootAdmin
              ? [
                  {
                    id: 'root_admin' as const,
                    label: 'Admin',
                    icon: ShieldCheck,
                  },
                ]
              : []),
          ]
        ).map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSwitchTab(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`sdp-pressable relative flex min-h-[48px] flex-col items-center justify-center gap-1 text-[11px] font-bold transition-colors ${
                active ? 'text-[#1B4FD8]' : 'text-[#5F6A7B]'
              }`}
            >
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-3 top-0 h-0.5 rounded-full bg-[#1B4FD8]"
                />
              )}
              <Icon className="h-5 w-5" aria-hidden="true" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => onEnterTeachingMode()}
          className="sdp-pressable flex min-h-[48px] flex-col items-center justify-center gap-1 text-[11px] font-bold text-[#151B26]"
        >
          <MonitorPlay className="h-5 w-5 text-[#1B4FD8]" aria-hidden="true" />
          <span className="truncate">Mengajar</span>
        </button>
      </nav>
    </div>
  );
};
