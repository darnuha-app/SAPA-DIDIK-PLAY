import React, {useMemo, useState} from 'react';
import {
  ArrowLeft,
  BookOpen,
  Database,
  ExternalLink,
  HardDrive,
  Megaphone,
  MonitorPlay,
  QrCode,
  RefreshCw,
  Settings,
  ShieldCheck,
  Sparkles,
  UserCircle2,
  Wifi,
  WifiOff,
} from 'lucide-react';
import {resolveLocalSvgAsset} from '../design/localShapes';
import {RootAdminDashboard} from '../core/admin/RootAdminDashboard';
import {TeacherAccountPanel} from '../core/auth/TeacherAccountPanel';
import type {RegisteredDeviceRecord} from '../core/auth/authService';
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
  const [bankSoalNavRequest, setBankSoalNavRequest] = useState<{
    view: 'list' | 'library' | 'ai_builder';
    nonce: number;
  } | null>(null);

  const isLoggedInTeacher = isAuthenticated || Boolean(signedLicense);
  const totalQuestionCount = useMemo(
    () => packs.reduce((sum, pack) => sum + pack.itemCount, 0),
    [packs],
  );

  const jumpToBankSoal = (view: 'list' | 'library' | 'ai_builder') => {
    setBankSoalNavRequest({view, nonce: Date.now()});
    window.requestAnimationFrame(() => {
      document
        .getElementById('bank-soal-section')
        ?.scrollIntoView({behavior: 'smooth', block: 'start'});
    });
  };

  const navItems: Array<{id: PrepTab; label: string; testId: string}> = [
    {id: 'beranda', label: 'Beranda', testId: 'nav-beranda'},
    {id: 'profil', label: 'Profil & Lisensi', testId: 'nav-profil'},
    {id: 'pengaturan', label: 'Pengaturan', testId: 'nav-pengaturan'},
    ...(isRootAdmin
      ? [{id: 'root_admin' as const, label: 'Root Admin', testId: 'nav-root-admin'}]
      : []),
  ];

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

  return (
    <div className="flex min-h-dvh flex-col bg-[#F7F6F2] text-[#151B26]">
      {/* Desktop 3-Zone Top Bar Contract / Compact Mobile Top Bar (56px) */}
      <header className="sticky top-0 z-30 border-b border-[#DFDCD4] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-3 sm:gap-4 sm:px-6 md:h-16 md:gap-6">
          {/* Zone 1: Back to Home + White-Label Wordmark */}
          <div className="flex min-w-0 items-center gap-1.5 sm:gap-3">
            {onBackToGateway && (
              <button
                type="button"
                data-testid="prep-back-home-btn"
                onClick={onBackToGateway}
                className="sdp-pressable inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-2 text-[11px] font-bold text-[#151B26] hover:bg-[#EFECE6] whitespace-nowrap shrink-0 sm:min-h-[40px] sm:gap-1.5 sm:px-3 sm:text-xs"
              >
                <ArrowLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">Halaman Utama</span>
                <span className="sm:hidden">Utama</span>
              </button>
            )}
            <button
              type="button"
              data-testid="brand-wordmark"
              onClick={() =>
                onBackToGateway ? onBackToGateway() : onChangeTab('beranda')
              }
              title="Kembali ke Halaman Utama"
              className="inline-flex min-w-0 items-center gap-1.5 text-left text-sm font-extrabold tracking-tight text-[#151B26] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B4FD8] sm:gap-2 sm:text-lg"
            >
              {remoteConfig.logoType === 'svg' && brandSvgAsset ? (
                <img
                  src={brandSvgAsset.svgPath}
                  alt=""
                  aria-hidden="true"
                  className="h-5 w-5 shrink-0 object-contain sm:h-6 sm:w-6"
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
                  className="h-5 w-5 shrink-0 rounded object-contain sm:h-6 sm:w-6"
                />
              ) : remoteConfig.logoType === 'emoji' && remoteConfig.logoValue ? (
                <span
                  aria-hidden="true"
                  className="text-base leading-none shrink-0 sm:text-lg"
                >
                  {remoteConfig.logoValue}
                </span>
              ) : null}
              <span className="font-display truncate">
                {remoteConfig.appName}
              </span>
            </button>
          </div>

          {/* Zone 2: Clean single-line text nav links (Desktop) */}
          <nav
            aria-label="Navigasi ruang guru"
            className="hidden items-center gap-6 md:flex"
          >
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-testid={item.testId}
                  onClick={() => onChangeTab(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative py-2 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B4FD8] ${
                    isActive
                      ? 'text-[#1B4FD8]'
                      : 'text-[#5F6A7B] hover:text-[#151B26]'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 -bottom-[13px] h-0.5 bg-[#1B4FD8]"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 Subtle Secondary Action for HDMI Laptop-to-Projector Teachers */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              data-testid="enter-teaching-mode-btn"
              onClick={() => onEnterTeachingMode()}
              className="sdp-pressable inline-flex min-h-[38px] items-center justify-center gap-1 rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-2.5 py-1.5 text-[11px] font-bold text-[#151B26] hover:border-[#C7D7FE] hover:bg-[#EEF3FF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B4FD8] whitespace-nowrap shrink-0 sm:min-h-[42px] sm:gap-1.5 sm:px-3.5 sm:py-2 sm:text-sm"
            >
              <MonitorPlay
                className="h-3.5 w-3.5 shrink-0 text-[#1B4FD8] sm:h-4 sm:w-4"
                aria-hidden="true"
              />
              <span className="hidden sm:inline">Tampilan Layar Kelas</span>
              <span className="sm:hidden">Layar Kelas</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container (Generous 1440px presence + safe bottom space for mobile tab bar) */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-24 pt-6 sm:px-6 md:pb-12 md:pt-8">
        {activeTab === 'beranda' && (
          <div className="space-y-8">
            {/* Remote Announcement Banner (Cached Offline via Remote Config) */}
            {remoteConfig.announcementEnabled &&
              (remoteConfig.announcementTitle ||
                remoteConfig.announcementMessage) && (
                <section
                  data-testid="remote-announcement-banner"
                  className={`flex items-start gap-3 rounded-2xl border px-5 py-4 ${
                    remoteConfig.announcementTone === 'success'
                      ? 'border-[#99F6E4] bg-[#ECFAF8] text-[#115E59]'
                      : remoteConfig.announcementTone === 'warning'
                        ? 'border-[#FDE68A] bg-[#FEF7E6] text-[#92400E]'
                        : 'border-[#C7D7FE] bg-[#EEF3FF] text-[#1E3A8A]'
                  }`}
                >
                  <Megaphone
                    className="mt-0.5 h-5 w-5 shrink-0"
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    {remoteConfig.announcementTitle && (
                      <h2 className="text-sm font-extrabold">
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

            {/* Hero / Mode Summary (100% Bahasa Guru SD + 3 Clear Quick-Action Shortcuts) */}
            <section className="rounded-3xl border border-[#DFDCD4] bg-white p-5 sm:p-6 md:p-8">
              <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
                <div className="min-w-0 max-w-2xl">
                  {isLoggedInTeacher ? (
                    <p
                      data-testid="prep-identity-line"
                      className="text-xs font-semibold leading-relaxed text-[#5F6A7B]"
                    >
                      Ruang Guru · {teacherProfile.teacherName} ·{' '}
                      {teacherProfile.schoolName} · Paket{' '}
                      <span className="font-bold text-[#1B4FD8] whitespace-nowrap">
                        {TIER_LABELS[licenseEvaluation.effectiveTier]}
                      </span>
                    </p>
                  ) : (
                    <div
                      data-testid="prep-identity-line"
                      className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold text-[#5F6A7B]"
                    >
                      <span className="font-bold text-[#151B26]">
                        Mode Tamu (Uji Coba)
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>Belum masuk akun</span>
                      <button
                        type="button"
                        data-testid="guest-login-cta"
                        onClick={() => onChangeTab('profil')}
                        className="font-bold text-[#1B4FD8] underline underline-offset-2 hover:text-[#163FB0]"
                      >
                        Masuk / Daftar di Profil
                      </button>
                    </div>
                  )}

                  <h1 className="font-display mt-2 text-2xl font-extrabold tracking-tight text-[#151B26] [text-wrap:balance] sm:text-3xl">
                    {remoteConfig.tagline ||
                      'Siapkan Soal & Mulai Mengajar Interaktif'}
                  </h1>
                  <p className="mt-2 text-sm leading-relaxed text-[#3D4756] sm:text-base">
                    {remoteConfig.welcomeText ||
                      'Buat paket soal dalam hitungan menit, rekam suara guru, lalu tampilkan langsung di papan tulis interaktif—tetap siap dipakai walau tanpa internet.'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <PWAInstallButton variant="compact" />
                </div>
              </div>

              {/* 4 Teacher-Friendly Readiness Metrics (Zero Programmer Jargon) */}
              <div className="mt-5 grid grid-cols-2 gap-4 border-t border-[#EFECE6] pt-5 sm:grid-cols-4">
                <div>
                  <p className="text-xs font-medium text-[#5F6A7B]">Koneksi</p>
                  <p
                    className={`mt-1 flex items-center gap-1.5 text-sm font-bold whitespace-nowrap ${
                      isOnline ? 'text-[#0F766E]' : 'text-[#B45309]'
                    }`}
                  >
                    {isOnline ? (
                      <Wifi className="h-4 w-4 shrink-0" aria-hidden="true" />
                    ) : (
                      <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
                    )}
                    <span>
                      {isOnline ? 'Terhubung · Siap' : 'Tanpa Internet · Siap'}
                    </span>
                  </p>
                </div>

                <div>
                  <p className="text-xs font-medium text-[#5F6A7B]">
                    Paket Soal Saya
                  </p>
                  <p className="font-display mt-1 text-base font-extrabold text-[#151B26] tabular-nums sm:text-lg">
                    {packs.length} paket · {totalQuestionCount} soal
                  </p>
                </div>

                <div>
                  <p className="text-xs font-medium text-[#5F6A7B]">
                    Game Tersedia
                  </p>
                  <p className="font-display mt-1 text-base font-extrabold text-[#151B26] tabular-nums sm:text-lg">
                    {registeredPluginCount} game siap
                  </p>
                </div>

                <div>
                  <p className="text-xs font-medium text-[#5F6A7B]">
                    Paket Akun
                  </p>
                  <p className="font-display mt-1 text-base font-extrabold text-[#1B4FD8] sm:text-lg">
                    {TIER_LABELS[licenseEvaluation.effectiveTier]}
                    {!isLoggedInTeacher && (
                      <span className="ml-1 text-xs font-semibold text-[#5F6A7B]">
                        (Tamu)
                      </span>
                    )}
                  </p>
                </div>
              </div>

              {/* 3 Distinct Teacher Quick-Action Shortcut Cards */}
              <div
                data-testid="beranda-quick-shortcuts"
                className="mt-6 grid grid-cols-1 gap-3 border-t border-[#EFECE6] pt-6 sm:grid-cols-3"
              >
                <button
                  type="button"
                  data-testid="shortcut-connect-ifp"
                  onClick={onOpenConnectIFP}
                  className="sdp-pressable group flex min-h-[104px] items-start gap-3.5 rounded-2xl border border-[#DFDCD4] bg-[#F9F8F5] p-4 text-left transition-colors hover:border-[#1B4FD8] hover:bg-[#EEF3FF]/60"
                >
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#EEF3FF] text-[#1B4FD8] transition-colors group-hover:bg-[#1B4FD8] group-hover:text-white">
                    <QrCode className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-display text-sm font-extrabold text-[#151B26] sm:text-base">
                      Hubungkan ke Layar Kelas
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-[#5F6A7B]">
                      Pindai QR atau ketik PIN 6 digit dari HP di depan kelas
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  data-testid="shortcut-create-ai"
                  onClick={() => jumpToBankSoal('ai_builder')}
                  className="sdp-pressable group flex min-h-[104px] items-start gap-3.5 rounded-2xl border border-[#DFDCD4] bg-[#F9F8F5] p-4 text-left transition-colors hover:border-[#0F766E] hover:bg-[#ECFAF8]/70"
                >
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#ECFAF8] text-[#0F766E] transition-colors group-hover:bg-[#0F766E] group-hover:text-white">
                    <Sparkles className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-display text-sm font-extrabold text-[#151B26] sm:text-base">
                      Buat Soal Cepat via AI (1 Menit)
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-[#5F6A7B]">
                      Pilih materi pelajaran, salin panduan, lalu simpan soal otomatis
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  data-testid="shortcut-manage-packs"
                  onClick={() => jumpToBankSoal('list')}
                  className="sdp-pressable group flex min-h-[104px] items-start gap-3.5 rounded-2xl border border-[#DFDCD4] bg-[#F9F8F5] p-4 text-left transition-colors hover:border-[#B45309] hover:bg-[#FEF7E6]/70"
                >
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FEF7E6] text-[#B45309] transition-colors group-hover:bg-[#B45309] group-hover:text-white">
                    <BookOpen className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-display text-sm font-extrabold text-[#151B26] sm:text-base">
                      Kelola Bank Soal &amp; Rekaman Suara
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-[#5F6A7B]">
                      Atur paket soal, rekam suara guru, atau jelajahi Perpustakaan
                    </p>
                  </div>
                </button>
              </div>
            </section>

            {/* Bank Soal Lokal, Perpustakaan Bersama, & Pusat Prompt AI */}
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
            />

            {/* Optional Remote Help / Community / Checkout Links Strip */}
            {hasHelpLinks && (
              <section
                data-testid="remote-help-links-strip"
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#CBD5E1] bg-white px-5 py-4 text-xs"
              >
                <span className="font-bold text-[#334155]">
                  Bantuan, Komunitas Guru, &amp; Pemesanan Lisensi
                </span>
                <div className="flex flex-wrap items-center gap-3">
                  {remoteConfig.whatsappCsUrl && (
                    <a
                      href={remoteConfig.whatsappCsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#CBD5E1] px-3 font-bold text-[#047857] hover:bg-[#ECFDF5]"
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
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#CBD5E1] px-3 font-bold text-[#1D4ED8] hover:bg-[#EFF6FF]"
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
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#0B1324] px-3.5 font-bold text-white hover:bg-[#1E293B]"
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
          />
        )}

        {activeTab === 'root_admin' && isRootAdmin && (
          <RootAdminDashboard
            isRootAdmin={isRootAdmin}
            isOnline={isOnline}
            remoteConfig={remoteConfig}
            onSaveRemoteConfig={onSaveRemoteConfig}
          />
        )}

        {activeTab === 'pengaturan' && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* PWA Install & Offline Cache Card */}
            <section className="rounded-2xl border border-[#DFDCD4] bg-white p-6">
              <h1 className="font-display text-xl font-extrabold text-[#151B26]">
                Aplikasi Tanpa Internet &amp; Pembaruan
              </h1>
              <p className="mt-1 text-sm text-[#5F6A7B]">
                Seluruh tampilan, gambar, dan materi tersimpan otomatis di
                perangkat agar tetap berjalan lancar tanpa internet. Pembaruan
                ditunda saat sesi mengajar sedang aktif.
              </p>

              <div className="mt-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EFECE6] pt-4">
                  <div>
                    <p className="text-sm font-bold text-[#151B26]">
                      Pemasangan Aplikasi
                    </p>
                    <p className="text-xs text-[#5F6A7B]">
                      Pasang ke layar utama HP, laptop, atau papan tulis sekolah.
                    </p>
                  </div>
                  <PWAInstallButton variant="card" />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EFECE6] pt-4">
                  <div>
                    <p className="text-sm font-bold text-[#151B26]">
                      Kesiapan Mode Tanpa Internet
                    </p>
                    <p className="text-xs text-[#5F6A7B]">
                      {pwaUpdate.swStatus === 'active'
                        ? pwaUpdate.offlineReady
                          ? 'Aktif · Aplikasi siap dipakai 100% tanpa internet'
                          : 'Aktif · Menyiapkan penyimpanan cadangan di latar belakang'
                        : pwaUpdate.swStatus === 'unsupported'
                          ? 'Peramban ini membatasi fitur simpan otomatis'
                          : 'Menyiapkan mode tanpa internet...'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {pwaUpdate.needRefresh && (
                      <button
                        type="button"
                        onClick={() => void pwaUpdate.applyUpdate()}
                        className="min-h-[48px] rounded-xl bg-[#1B4FD8] px-4 py-2 text-xs font-bold text-white hover:bg-[#163FB0]"
                      >
                        Terapkan Pembaruan
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleCheckUpdate()}
                      disabled={checkingUpdate}
                      className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-[#DFDCD4] bg-white px-4 py-2 text-xs font-bold text-[#151B26] hover:bg-[#F9F8F5] disabled:opacity-60"
                    >
                      <RefreshCw
                        className={`h-4 w-4 ${checkingUpdate ? 'animate-spin' : ''}`}
                        aria-hidden="true"
                      />
                      <span>Periksa Versi</span>
                    </button>
                  </div>
                </div>
              </div>
            </section>

            {/* Persistent Storage & Classroom Display Preferences */}
            <section className="rounded-2xl border border-[#DFDCD4] bg-white p-6">
              <div className="flex items-center gap-2">
                <Database className="h-5 w-5 text-[#1B4FD8]" aria-hidden="true" />
                <h2 className="font-display text-xl font-extrabold text-[#151B26]">
                  Penyimpanan Perangkat &amp; Preferensi Layar Kelas
                </h2>
              </div>

              <div className="mt-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EFECE6] pt-4">
                  <div>
                    <p className="text-sm font-bold text-[#151B26]">
                      Penyimpanan Permanen Perangkat
                    </p>
                    <p className="text-xs text-[#5F6A7B]">{persistentLabel}</p>
                    <p className="mt-1 font-mono-data text-xs text-[#3D4756]">
                      Terpakai: {formatStorageBytes(storageStatus?.usageBytes ?? null)}{' '}
                      / Kapasitas: {formatStorageBytes(storageStatus?.quotaBytes ?? null)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void onRetryPersistentStorage()}
                    className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-[#DFDCD4] bg-white px-4 py-2 text-xs font-bold text-[#151B26] hover:bg-[#F9F8F5]"
                  >
                    <HardDrive className="h-4 w-4" aria-hidden="true" />
                    <span>Cek Ulang Izin</span>
                  </button>
                </div>

                <div className="flex items-center justify-between gap-4 border-t border-[#EFECE6] pt-4">
                  <div>
                    <p className="text-sm font-bold text-[#151B26]">
                      Zona Jangkauan Bawah Kelas 1–2 (Default)
                    </p>
                    <p className="text-xs text-[#5F6A7B]">
                      Otomatis pusatkan tombol siswa di bagian bawah layar saat
                      Layar Mengajar dibuka.
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={preferences.defaultChildTouchZone}
                    onClick={() =>
                      void onSavePreferences({
                        ...preferences,
                        defaultChildTouchZone: !preferences.defaultChildTouchZone,
                      })
                    }
                    className={`min-h-[48px] min-w-[84px] rounded-xl px-4 text-xs font-bold transition-colors ${
                      preferences.defaultChildTouchZone
                        ? 'bg-[#1B4FD8] text-white'
                        : 'border border-[#DFDCD4] bg-[#F9F8F5] text-[#3D4756]'
                    }`}
                  >
                    {preferences.defaultChildTouchZone ? 'Aktif' : 'Nonaktif'}
                  </button>
                </div>

                <div className="flex items-center justify-between gap-4 border-t border-[#EFECE6] pt-4">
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
                    className="min-h-[48px] rounded-xl border border-[#DFDCD4] bg-white px-3 text-sm font-semibold text-[#151B26]"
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
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EFECE6] pt-4">
                    <div>
                      <p className="text-sm font-bold text-[#151B26]">
                        Halaman Utama (Pilihan Perangkat)
                      </p>
                      <p className="text-xs text-[#5F6A7B]">
                        Kembali ke halaman awal untuk memilih Ruang Guru atau
                        Layar Mengajar Kelas.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={onBackToGateway}
                      className="sdp-pressable inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-4 py-2 text-xs font-bold text-[#151B26] hover:bg-[#EFECE6]"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Kembali ke Halaman Utama</span>
                    </button>
                  </div>
                )}
              </div>
            </section>
          </div>
        )}
      </main>

      {/* Mobile Fixed Bottom Navigation Bar (64px + 56px top bar = 120px <= 15% of 844px) */}
      <nav
        aria-label="Navigasi bawah seluler"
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
              ? [{id: 'root_admin' as const, label: 'Admin', icon: ShieldCheck}]
              : []),
          ]
        ).map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChangeTab(item.id)}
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
