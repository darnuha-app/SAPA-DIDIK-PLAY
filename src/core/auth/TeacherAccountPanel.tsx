import React, {useEffect, useState} from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  KeyRound,
  Laptop,
  LogIn,
  LogOut,
  MonitorPlay,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Trash2,
} from 'lucide-react';
import {
  isSupabaseConfigured,
  redeemLicenseCodeViaRpc,
  revokePersonalDeviceViaRpc,
  signInTeacherWithEmail,
  signInTeacherWithGoogle,
  signOutTeacher,
  signUpTeacherWithEmail,
  type RegisteredDeviceRecord,
} from './authService';
import {
  normalizeLicenseCode,
  type LicenseEvaluation,
  type SignedLicensePayload,
} from './licenseGrace';
import type {AppRemoteConfig} from '../config/remoteConfig';
import {TIER_LABELS} from '../config/tierLogic';
import type {LocalTeacherProfile} from '../storage/schema';

interface TeacherAccountPanelProps {
  isOnline: boolean;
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
  teacherProfile: LocalTeacherProfile;
  onSaveTeacherProfile: (profile: LocalTeacherProfile) => Promise<void>;
  onAuthStateChanged: () => Promise<void>;
  onSyncLicense: () => Promise<void>;
  onOpenConnectIFP: () => void;
  remoteConfig?: AppRemoteConfig;
}

function formatDateID(iso: string | null | undefined): string {
  if (!iso) return '—';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return '—';
  return parsed.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export const TeacherAccountPanel: React.FC<TeacherAccountPanelProps> = ({
  isOnline,
  isAuthenticated,
  authEmail,
  signedLicense,
  licenseEvaluation,
  devices,
  currentFingerprint,
  deviceSlotError,
  teacherProfile,
  onSaveTeacherProfile,
  onAuthStateChanged,
  onSyncLicense,
  onOpenConnectIFP,
  remoteConfig,
}) => {
  // Login / Register state
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [regTeacherName, setRegTeacherName] = useState('');
  const [regSchoolName, setRegSchoolName] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authNotice, setAuthNotice] = useState<{
    type: 'error' | 'success';
    text: string;
  } | null>(null);

  // Profile editor state
  const [profileDraft, setProfileDraft] =
    useState<LocalTeacherProfile>(teacherProfile);
  const [profileNotice, setProfileNotice] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  // License redeem state
  const [licenseInput, setLicenseInput] = useState('');
  const [redeemBusy, setRedeemBusy] = useState(false);
  const [redeemFeedback, setRedeemFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Device management state
  const [deviceBusyId, setDeviceBusyId] = useState<string | null>(null);
  const [deviceNotice, setDeviceNotice] = useState<string | null>(null);

  useEffect(() => {
    setProfileDraft(teacherProfile);
  }, [teacherProfile]);

  const handleAuthSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setAuthBusy(true);
    setAuthNotice(null);

    if (authMode === 'login') {
      const res = await signInTeacherWithEmail(emailInput, passwordInput);
      setAuthBusy(false);
      if (!res.ok) {
        setAuthNotice({type: 'error', text: res.error ?? 'Gagal masuk.'});
        return;
      }
      setPasswordInput('');
      setAuthNotice({type: 'success', text: 'Berhasil masuk ke akun guru.'});
      await onAuthStateChanged();
    } else {
      const res = await signUpTeacherWithEmail({
        email: emailInput,
        password: passwordInput,
        teacherName: regTeacherName,
        schoolName: regSchoolName,
      });
      setAuthBusy(false);
      if (!res.ok) {
        setAuthNotice({type: 'error', text: res.error ?? 'Gagal mendaftar.'});
        return;
      }
      setPasswordInput('');
      setAuthNotice({
        type: 'success',
        text: res.message ?? 'Akun berhasil dibuat.',
      });
      await onAuthStateChanged();
    }
  };

  const handleGoogleLogin = async () => {
    setAuthBusy(true);
    setAuthNotice(null);
    const res = await signInTeacherWithGoogle();
    setAuthBusy(false);
    if (!res.ok) {
      setAuthNotice({
        type: 'error',
        text: res.error ?? 'Gagal memulai login Google.',
      });
    }
  };

  const handleSignOut = async () => {
    setAuthBusy(true);
    await signOutTeacher();
    setAuthBusy(false);
    await onAuthStateChanged();
  };

  const handleProfileSave = async (event: React.FormEvent) => {
    event.preventDefault();
    setProfileError(null);
    setProfileNotice(null);

    const teacherName = profileDraft.teacherName.trim();
    const schoolName = profileDraft.schoolName.trim();
    const activeClassName = profileDraft.activeClassName.trim() || 'Kelas Umum';

    if (!teacherName || !schoolName) {
      setProfileError('Nama guru dan nama sekolah wajib diisi.');
      return;
    }

    await onSaveTeacherProfile({teacherName, schoolName, activeClassName});
    setProfileNotice(
      isAuthenticated && isOnline
        ? 'Identitas guru disinkronkan ke server dan IndexedDB lokal.'
        : 'Identitas guru tersimpan ke IndexedDB lokal dan tampil di Layar Mengajar IFP.',
    );
  };

  const handleRedeemSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setRedeemFeedback(null);
    setRedeemBusy(true);
    const res = await redeemLicenseCodeViaRpc(licenseInput);
    setRedeemBusy(false);

    if (!res.ok) {
      setRedeemFeedback({
        type: 'error',
        text: res.error ?? 'Kode lisensi tidak valid.',
      });
      return;
    }

    setLicenseInput('');
    setRedeemFeedback({
      type: 'success',
      text: res.message ?? 'Lisensi PRO berhasil diaktifkan!',
    });
    await onAuthStateChanged();
  };

  const handleRevokeDevice = async (deviceId: string) => {
    setDeviceBusyId(deviceId);
    setDeviceNotice(null);
    const res = await revokePersonalDeviceViaRpc(deviceId);
    setDeviceBusyId(null);
    if (!res.ok) {
      setDeviceNotice(res.error ?? 'Gagal mencabut perangkat.');
      return;
    }
    setDeviceNotice(
      res.message ??
        'Perangkat berhasil dicabut. Silakan masuk ulang di perangkat baru.',
    );
    await onAuthStateChanged();
  };

  const mobileDevice = devices.find((d) => d.device_type === 'mobile') ?? null;
  const desktopDevice =
    devices.find((d) => d.device_type === 'desktop') ?? null;

  return (
    <div className="space-y-6">
      {/* Unconfigured Supabase Setup Guidance (Only shown if .env keys are not yet set) */}
      {!isSupabaseConfigured && (
        <section className="rounded-3xl border border-[#DFDCD4] bg-white p-5 sm:p-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="min-w-0">
              <p className="text-xs font-bold text-[#B45309]">
                Konfigurasi Backend Supabase Diperlukan untuk Mode Live
              </p>
              <h2 className="font-display mt-1 text-lg font-extrabold text-[#151B26]">
                Siap Terhubung ke Supabase (Free Tier)
              </h2>
              <p className="mt-1 text-sm text-[#5F6A7B]">
                Jalankan <code className="font-mono-data text-xs">supabase/schema.sql</code>{' '}
                di Supabase SQL Editor lalu isi{' '}
                <code className="font-mono-data text-xs">VITE_SUPABASE_URL</code> dan{' '}
                <code className="font-mono-data text-xs">VITE_SUPABASE_ANON_KEY</code>{' '}
                (lihat <code className="font-mono-data text-xs">supabase/README.md</code>).
              </p>
            </div>
            <button
              type="button"
              data-testid="open-connect-ifp-btn"
              onClick={onOpenConnectIFP}
              className="sdp-pressable inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-xl bg-[#0F1B2D] px-4 text-sm font-bold text-white hover:bg-[#1E293B] whitespace-nowrap"
            >
              <MonitorPlay className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Hubungkan Layar Mengajar</span>
            </button>
          </div>
        </section>
      )}

      {/* Top Row: Auth / Account Status + License Activation */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Column: Teacher Auth & Identity */}
        <section className="rounded-3xl border border-[#DFDCD4] bg-white p-6 lg:col-span-7">
          {!isAuthenticated && isSupabaseConfigured ? (
            <div>
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h1 className="text-xl font-extrabold text-[#0B1324]">
                    {authMode === 'login'
                      ? 'Masuk Akun Guru (Perangkat Pribadi)'
                      : 'Daftar Akun Guru Baru'}
                  </h1>
                  <p className="mt-1 text-sm text-[#475569]">
                    Login sandi hanya digunakan di HP Utama &amp; Laptop Pribadi
                    guru, tidak pernah di papan tulis sekolah.
                  </p>
                </div>
              </div>

              <div className="mt-4 inline-flex rounded-xl bg-[#E8EEF5] p-1">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('login');
                    setAuthNotice(null);
                  }}
                  className={`min-h-[44px] rounded-lg px-4 text-sm font-bold ${
                    authMode === 'login'
                      ? 'bg-white text-[#0B1324] shadow-xs'
                      : 'text-[#475569]'
                  }`}
                >
                  Masuk
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('register');
                    setAuthNotice(null);
                  }}
                  className={`min-h-[44px] rounded-lg px-4 text-sm font-bold ${
                    authMode === 'register'
                      ? 'bg-white text-[#0B1324] shadow-xs'
                      : 'text-[#475569]'
                  }`}
                >
                  Daftar Baru
                </button>
              </div>

              <form onSubmit={handleAuthSubmit} className="mt-5 space-y-4">
                {authMode === 'register' && (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="reg-teacher-name"
                        className="block text-sm font-semibold text-[#0B1324]"
                      >
                        Nama Guru
                      </label>
                      <input
                        id="reg-teacher-name"
                        type="text"
                        required
                        value={regTeacherName}
                        onChange={(e) => setRegTeacherName(e.target.value)}
                        placeholder="Ibu Sari Wulandari"
                        className="mt-1 min-h-[48px] w-full rounded-xl border border-[#CBD5E1] px-4 text-sm font-medium"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="reg-school-name"
                        className="block text-sm font-semibold text-[#0B1324]"
                      >
                        Nama Sekolah
                      </label>
                      <input
                        id="reg-school-name"
                        type="text"
                        required
                        value={regSchoolName}
                        onChange={(e) => setRegSchoolName(e.target.value)}
                        placeholder="SDN 04 Nusantara"
                        className="mt-1 min-h-[48px] w-full rounded-xl border border-[#CBD5E1] px-4 text-sm font-medium"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="auth-email-input"
                    className="block text-sm font-semibold text-[#0B1324]"
                  >
                    Email Guru
                  </label>
                  <input
                    id="auth-email-input"
                    type="email"
                    required
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder="nama.guru@sekolah.sch.id"
                    className="mt-1 min-h-[48px] w-full rounded-xl border border-[#CBD5E1] px-4 text-sm font-medium"
                  />
                </div>

                <div>
                  <label
                    htmlFor="auth-password-input"
                    className="block text-sm font-semibold text-[#0B1324]"
                  >
                    Kata Sandi
                  </label>
                  <input
                    id="auth-password-input"
                    type="password"
                    required
                    minLength={6}
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    placeholder="Minimal 6 karakter"
                    className="mt-1 min-h-[48px] w-full rounded-xl border border-[#CBD5E1] px-4 text-sm font-medium"
                  />
                </div>

                {authNotice && (
                  <p
                    role="alert"
                    className={`rounded-xl px-4 py-2.5 text-sm font-semibold ${
                      authNotice.type === 'error'
                        ? 'bg-[#FEF2F2] text-[#991B1B]'
                        : 'bg-[#ECFDF5] text-[#065F46]'
                    }`}
                  >
                    {authNotice.text}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="submit"
                    disabled={authBusy || !isOnline}
                    className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-5 text-sm font-bold text-white hover:bg-[#1E40AF] disabled:opacity-50"
                  >
                    <LogIn className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {authBusy
                        ? 'Memproses...'
                        : authMode === 'login'
                          ? 'Masuk dengan Email'
                          : 'Buat Akun Guru'}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={authBusy || !isOnline}
                    onClick={() => void handleGoogleLogin()}
                    className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[#CBD5E1] bg-white px-5 text-sm font-bold text-[#0B1324] hover:bg-[#F1F5F9] disabled:opacity-50"
                  >
                    <span>Masuk dengan Google</span>
                  </button>
                </div>
              </form>
            </div>
          ) : (
            <div>
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E2E8F0] pb-4">
                <div>
                  <p className="text-xs font-semibold text-[#475569]">
                    {isAuthenticated
                      ? `${authEmail ?? 'Akun Terverifikasi'} · Peran: ${
                          signedLicense?.role === 'root_admin'
                            ? 'Root Admin'
                            : 'Guru'
                        }`
                      : 'Identitas Lokal Perangkat (Offline-First)'}
                  </p>
                  <h1 className="mt-1 text-xl font-extrabold text-[#0B1324]">
                    Profil Guru &amp; Identitas Layar Mengajar
                  </h1>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {isAuthenticated && (
                    <>
                      <button
                        type="button"
                        data-testid="open-connect-ifp-btn"
                        onClick={onOpenConnectIFP}
                        className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#1D4ED8] px-4 text-sm font-bold text-white hover:bg-[#1E40AF] whitespace-nowrap"
                      >
                        <MonitorPlay className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>Hubungkan Layar Mengajar</span>
                      </button>

                      <button
                        type="button"
                        disabled={authBusy}
                        onClick={() => void handleSignOut()}
                        className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-[#CBD5E1] bg-white px-4 text-sm font-bold text-[#334155] hover:bg-[#F1F5F9] whitespace-nowrap"
                      >
                        <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>Keluar</span>
                      </button>
                    </>
                  )}
                </div>
              </div>

              <form onSubmit={handleProfileSave} className="mt-5 space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="teacher-name-input"
                      className="block text-sm font-semibold text-[#0B1324]"
                    >
                      Nama Guru
                    </label>
                    <input
                      id="teacher-name-input"
                      type="text"
                      value={profileDraft.teacherName}
                      onChange={(e) =>
                        setProfileDraft((prev) => ({
                          ...prev,
                          teacherName: e.target.value,
                        }))
                      }
                      className="mt-1.5 min-h-[48px] w-full rounded-xl border border-[#CBD5E1] bg-white px-4 text-sm font-medium text-[#0B1324] focus:border-[#1D4ED8] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="school-name-input"
                      className="block text-sm font-semibold text-[#0B1324]"
                    >
                      Nama Sekolah
                    </label>
                    <input
                      id="school-name-input"
                      type="text"
                      value={profileDraft.schoolName}
                      onChange={(e) =>
                        setProfileDraft((prev) => ({
                          ...prev,
                          schoolName: e.target.value,
                        }))
                      }
                      className="mt-1.5 min-h-[48px] w-full rounded-xl border border-[#CBD5E1] bg-white px-4 text-sm font-medium text-[#0B1324] focus:border-[#1D4ED8] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="class-name-input"
                    className="block text-sm font-semibold text-[#0B1324]"
                  >
                    Kelas Aktif
                  </label>
                  <input
                    id="class-name-input"
                    type="text"
                    value={profileDraft.activeClassName}
                    onChange={(e) =>
                      setProfileDraft((prev) => ({
                        ...prev,
                        activeClassName: e.target.value,
                      }))
                    }
                    className="mt-1.5 min-h-[48px] w-full rounded-xl border border-[#CBD5E1] bg-white px-4 text-sm font-medium text-[#0B1324] focus:border-[#1D4ED8] focus:outline-none"
                  />
                </div>

                {profileError && (
                  <p role="alert" className="text-sm font-semibold text-[#B91C1C]">
                    {profileError}
                  </p>
                )}

                {profileNotice && (
                  <p
                    role="status"
                    className="flex items-center gap-2 text-sm font-semibold text-[#047857]"
                  >
                    <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{profileNotice}</span>
                  </p>
                )}

                <button
                  type="submit"
                  className="inline-flex min-h-[48px] items-center justify-center rounded-xl bg-[#0B1324] px-5 text-sm font-bold text-white hover:bg-[#1E293B]"
                >
                  Simpan Identitas Lokal
                </button>
              </form>
            </div>
          )}
        </section>

        {/* Right Column: Hybrid License Redeem (RPC + Offline Grace Period) */}
        <section className="flex flex-col justify-between rounded-3xl border border-[#DFDCD4] bg-white p-6 lg:col-span-5">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <KeyRound className="h-5 w-5 text-[#1B4FD8]" aria-hidden="true" />
                <h2 className="font-display text-lg font-extrabold text-[#151B26]">
                  Lisensi &amp; Redeem Kode
                </h2>
              </div>
              {isAuthenticated && isOnline && (
                <button
                  type="button"
                  onClick={() => void onSyncLicense()}
                  aria-label="Segarkan status lisensi dari server"
                  className="sdp-pressable inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#DFDCD4] bg-[#F9F8F5] px-3 text-xs font-bold text-[#3D4756] hover:bg-[#EFECE6]"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Segarkan</span>
                </button>
              )}
            </div>

            {/* Clean 4-Tier Progression Strip */}
            <div
              aria-label="Jenjang paket lisensi"
              className="mt-4 grid grid-cols-4 gap-1 rounded-xl bg-[#EFECE6] p-1 text-center text-[11px] font-bold"
            >
              {(['free', 'plus', 'pro', 'platinum'] as const).map((tier) => {
                const isCurrent = licenseEvaluation.effectiveTier === tier;
                return (
                  <div
                    key={tier}
                    className={`rounded-lg py-1.5 ${
                      isCurrent
                        ? 'bg-[#0F1B2D] text-white'
                        : 'text-[#5F6A7B]'
                    }`}
                  >
                    {tier === 'free'
                      ? 'Dasar'
                      : tier === 'plus'
                        ? 'Plus'
                        : tier === 'pro'
                          ? 'Pro'
                          : 'Platinum'}
                  </div>
                );
              })}
            </div>

            {/* Verified License Status Summary */}
            <div
              data-testid="license-status-card"
              className={`mt-4 rounded-2xl border p-4 ${
                licenseEvaluation.isProAllowed
                  ? 'border-[#99F6E4] bg-[#ECFAF8]'
                  : licenseEvaluation.state === 'grace_expired' ||
                      licenseEvaluation.state === 'clock_anomaly' ||
                      licenseEvaluation.state === 'tampered'
                    ? 'border-[#FDE68A] bg-[#FEF7E6]'
                    : 'border-[#DFDCD4] bg-[#F9F8F5]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-sm font-extrabold text-[#151B26]">
                  {licenseEvaluation.isProAllowed ? (
                    <ShieldCheck
                      className="h-4 w-4 shrink-0 text-[#0F766E]"
                      aria-hidden="true"
                    />
                  ) : (
                    <AlertTriangle
                      className="h-4 w-4 shrink-0 text-[#B45309]"
                      aria-hidden="true"
                    />
                  )}
                  <span>
                    {licenseEvaluation.isProAllowed
                      ? `Aktif · ${TIER_LABELS[licenseEvaluation.effectiveTier]}`
                      : licenseEvaluation.state === 'grace_expired'
                        ? `Perlu Sinkronisasi Online (>${remoteConfig?.offlineGraceDays ?? 14} Hari)`
                        : licenseEvaluation.state === 'clock_anomaly'
                          ? 'Anomali Waktu Perangkat'
                          : licenseEvaluation.state === 'license_expired'
                            ? 'Lisensi Kedaluwarsa'
                            : 'Paket Dasar (Free)'}
                  </span>
                </span>
              </div>

              <p className="mt-1.5 text-xs leading-relaxed text-[#3D4756]">
                {licenseEvaluation.message}
              </p>

              {remoteConfig?.checkoutUrl &&
                licenseEvaluation.effectiveTier !== 'platinum' && (
                  <a
                    href={remoteConfig.checkoutUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-testid="teacher-upgrade-checkout-link"
                    className="sdp-pressable mt-3 inline-flex min-h-[42px] items-center justify-center rounded-xl bg-[#0F1B2D] px-4 text-xs font-bold text-white hover:bg-[#1E293B]"
                  >
                    Beli / Upgrade Paket Lisensi
                  </a>
                )}

              <dl className="mt-3 grid grid-cols-2 gap-2 border-t border-black/10 pt-2.5 text-xs">
                <div>
                  <dt className="text-[#5F6A7B]">Masa Aktif Hingga</dt>
                  <dd className="mt-0.5 font-bold text-[#151B26] tabular-nums">
                    {formatDateID(signedLicense?.expires_at)}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#5F6A7B]">Verifikasi Server</dt>
                  <dd className="mt-0.5 font-bold text-[#151B26] tabular-nums">
                    {formatDateID(signedLicense?.verified_at)}
                  </dd>
                </div>
              </dl>
            </div>

            {/* Single-Gate Redeem Form (SPD-XXXX-XXXX via RPC) */}
            <form onSubmit={handleRedeemSubmit} className="mt-5 space-y-3">
              <div>
                <label
                  htmlFor="redeem-license-input"
                  className="block text-sm font-bold text-[#151B26]"
                >
                  Redeem Kode Lisensi
                </label>
                <input
                  id="redeem-license-input"
                  data-testid="redeem-license-input"
                  type="text"
                  value={licenseInput}
                  onChange={(e) =>
                    setLicenseInput(normalizeLicenseCode(e.target.value))
                  }
                  placeholder="SPD-XXXX-XXXX"
                  maxLength={14}
                  className="mt-1.5 min-h-[48px] w-full rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-4 font-mono-data text-base font-bold tracking-wider text-[#151B26] uppercase focus:border-[#1B4FD8] focus:bg-white focus:outline-none"
                />
              </div>

              {redeemFeedback && (
                <p
                  role="status"
                  data-testid="redeem-feedback"
                  className={`rounded-xl px-3.5 py-2 text-xs font-semibold ${
                    redeemFeedback.type === 'success'
                      ? 'bg-[#ECFAF8] text-[#115E59]'
                      : 'bg-[#FEF2F2] text-[#991B1B]'
                  }`}
                >
                  {redeemFeedback.text}
                </p>
              )}

              <button
                type="submit"
                data-testid="redeem-license-btn"
                disabled={redeemBusy || !licenseInput.trim()}
                className="sdp-pressable flex min-h-[48px] w-full items-center justify-center rounded-xl bg-[#1B4FD8] px-4 text-sm font-extrabold text-white hover:bg-[#163FB0] disabled:opacity-50"
              >
                {redeemBusy
                  ? 'Memverifikasi di Server...'
                  : 'Aktifkan Kode Lisensi'}
              </button>
            </form>
          </div>

          <p className="mt-4 border-t border-[#EFECE6] pt-3 text-[11px] leading-relaxed text-[#5F6A7B]">
            Validasi kode diproses atomik melalui Supabase RPC (mendukung
            upgrade tier tengah jalan). Setelah aktif, status tersimpan di{' '}
            <code className="font-mono-data">IndexedDB</code> dengan masa
            tenggang offline {remoteConfig?.offlineGraceDays ?? 14} hari.
          </p>
        </section>
      </div>

      {/* Bottom Row: Personal Device Slot Manager (Max 1 HP + 1 Laptop Permanent + 1 Active IFP) */}
      <section className="rounded-3xl border border-[#DFDCD4] bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] pb-4">
          <div>
            <h2 className="text-lg font-extrabold text-[#0B1324]">
              Slot Perangkat Terdaftar (Maks 1 HP + 1 Laptop + 1 Layar IFP)
            </h2>
            <p className="mt-0.5 text-sm text-[#475569]">
              Jika berganti HP atau laptop pribadi, cabut perangkat lama di sini
              sebelum masuk dari perangkat baru.
            </p>
          </div>
        </div>

        {deviceSlotError && (
          <div
            role="alert"
            className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] p-4"
          >
            <p className="text-sm font-semibold text-[#991B1B]">
              {deviceSlotError.message}
            </p>
            {deviceSlotError.occupiedDeviceId && (
              <button
                type="button"
                disabled={deviceBusyId === deviceSlotError.occupiedDeviceId}
                onClick={() =>
                  void handleRevokeDevice(deviceSlotError.occupiedDeviceId!)
                }
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#B91C1C] px-4 text-xs font-bold text-white hover:bg-[#991B1B]"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Cabut Perangkat Lama &amp; Ganti</span>
              </button>
            )}
          </div>
        )}

        {deviceNotice && (
          <p
            role="status"
            className="mt-4 rounded-xl bg-[#EFF6FF] px-4 py-2.5 text-xs font-semibold text-[#1E3A8A]"
          >
            {deviceNotice}
          </p>
        )}

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
          {/* Slot 1: HP Utama */}
          <div className="flex flex-col justify-between rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-4">
            <div>
              <div className="flex items-center gap-2 text-sm font-bold text-[#0B1324]">
                <Smartphone className="h-4 w-4 text-[#1D4ED8]" aria-hidden="true" />
                <span>Slot 1 · HP Utama</span>
              </div>
              {mobileDevice ? (
                <div className="mt-2 space-y-1 text-xs text-[#334155]">
                  <p className="font-bold text-[#0B1324]">
                    {mobileDevice.device_label}
                    {mobileDevice.device_fingerprint === currentFingerprint
                      ? ' (Perangkat ini)'
                      : ''}
                  </p>
                  <p className="text-[#475569]">
                    Terdaftar: {formatDateID(mobileDevice.registered_at)}
                  </p>
                </div>
              ) : (
                <p className="mt-2 text-xs text-[#475569]">
                  Kosong · Otomatis terisi saat guru masuk dari HP.
                </p>
              )}
            </div>
            {mobileDevice && (
              <button
                type="button"
                disabled={deviceBusyId === mobileDevice.id}
                onClick={() => void handleRevokeDevice(mobileDevice.id)}
                className="mt-4 inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs font-bold text-[#991B1B] hover:bg-[#FEF2F2]"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Cabut Slot HP</span>
              </button>
            )}
          </div>

          {/* Slot 2: Laptop Pribadi */}
          <div className="flex flex-col justify-between rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-4">
            <div>
              <div className="flex items-center gap-2 text-sm font-bold text-[#0B1324]">
                <Laptop className="h-4 w-4 text-[#1D4ED8]" aria-hidden="true" />
                <span>Slot 2 · Laptop Pribadi</span>
              </div>
              {desktopDevice ? (
                <div className="mt-2 space-y-1 text-xs text-[#334155]">
                  <p className="font-bold text-[#0B1324]">
                    {desktopDevice.device_label}
                    {desktopDevice.device_fingerprint === currentFingerprint
                      ? ' (Perangkat ini)'
                      : ''}
                  </p>
                  <p className="text-[#475569]">
                    Terdaftar: {formatDateID(desktopDevice.registered_at)}
                  </p>
                </div>
              ) : (
                <p className="mt-2 text-xs text-[#475569]">
                  Kosong · Otomatis terisi saat guru masuk dari Laptop.
                </p>
              )}
            </div>
            {desktopDevice && (
              <button
                type="button"
                disabled={deviceBusyId === desktopDevice.id}
                onClick={() => void handleRevokeDevice(desktopDevice.id)}
                className="mt-4 inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs font-bold text-[#991B1B] hover:bg-[#FEF2F2]"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Cabut Slot Laptop</span>
              </button>
            )}
          </div>

          {/* Slot 3: Layar Mengajar IFP (Ephemeral QR/PIN) */}
          <div className="flex flex-col justify-between rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-4">
            <div>
              <div className="flex items-center gap-2 text-sm font-bold text-[#0B1324]">
                <MonitorPlay className="h-4 w-4 text-[#047857]" aria-hidden="true" />
                <span>Slot 3 · Layar Mengajar (IFP)</span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[#475569]">
                Sementara via QR atau 6 Digit PIN. Membuka sesi di kelas baru
                otomatis memutus sesi kelas sebelumnya.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenConnectIFP}
              className="mt-4 inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-[#1D4ED8] bg-white px-3 text-xs font-bold text-[#1D4ED8] hover:bg-[#EFF6FF]"
            >
              <MonitorPlay className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Hubungkan via QR / PIN</span>
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
