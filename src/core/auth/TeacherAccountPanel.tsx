import React, {useCallback, useEffect, useState} from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  KeyRound,
  Laptop,
  LogIn,
  MonitorPlay,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Trash2,
} from 'lucide-react';
import type {InspectorState} from '../../shell/InspectorPanel';
import {
  isSupabaseConfigured,
  redeemLicenseCodeViaRpc,
  revokePersonalDeviceViaRpc,
  signInTeacherWithEmail,
  signInTeacherWithGoogle,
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
  onInspect?: (inspector: InspectorState | null, openPanel?: boolean) => void;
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
  onInspect,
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
        ? 'Identitas guru disinkronkan ke server dan perangkat ini.'
        : 'Identitas guru tersimpan di perangkat ini dan tampil di Layar Mengajar.',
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
      text: res.message ?? 'Lisensi berhasil diaktifkan!',
    });
    await onAuthStateChanged();
  };

  const handleRevokeDevice = useCallback(
    async (deviceId: string) => {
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
      onInspect?.(null, false);
      await onAuthStateChanged();
    },
    [onAuthStateChanged, onInspect],
  );

  const mobileDevice = devices.find((d) => d.device_type === 'mobile') ?? null;
  const desktopDevice =
    devices.find((d) => d.device_type === 'desktop') ?? null;

  const inspectDeviceSlot = (
    slotTitle: string,
    device: RegisteredDeviceRecord | null,
    description: string,
  ) => {
    onInspect?.(
      {
        title: slotTitle,
        subtitle: device ? 'Slot Terisi' : 'Slot Kosong',
        content: (
          <div className="space-y-4">
            <dl className="divide-y divide-[#EFECE6] rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] text-xs">
              <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
                <dt className="text-[#5F6A7B]">Status</dt>
                <dd className="font-bold text-[#151B26]">
                  {device ? 'Aktif Terdaftar' : 'Belum Terdaftar'}
                </dd>
              </div>
              {device && (
                <>
                  <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
                    <dt className="text-[#5F6A7B]">Perangkat</dt>
                    <dd className="text-right font-bold text-[#151B26]">
                      {device.device_label}
                      {device.device_fingerprint === currentFingerprint
                        ? ' (Ini)'
                        : ''}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
                    <dt className="text-[#5F6A7B]">Terdaftar</dt>
                    <dd className="font-bold text-[#151B26] tabular-nums">
                      {formatDateID(device.registered_at)}
                    </dd>
                  </div>
                </>
              )}
            </dl>
            <p className="text-xs leading-relaxed text-[#5F6A7B]">
              {description}
            </p>
            {device && (
              <button
                type="button"
                disabled={deviceBusyId === device.id}
                onClick={() => void handleRevokeDevice(device.id)}
                className="sdp-pressable flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 text-xs font-bold text-[#B91C1C] hover:bg-[#FEE2E2] disabled:opacity-60"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                <span>
                  {deviceBusyId === device.id
                    ? 'Mencabut...'
                    : `Cabut ${slotTitle}`}
                </span>
              </button>
            )}
          </div>
        ),
      },
      true,
    );
  };

  return (
    <div className="space-y-4">
      {/* Dedicated Prominent Banner: Hubungkan Layar Mengajar (Completely separated from Sidebar Log Out) */}
      <section className="flex flex-col justify-between gap-3 rounded-2xl border border-[#C7D7FE] bg-[#EEF3FF]/80 px-4 py-3.5 sm:flex-row sm:items-center sm:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#1B4FD8] text-white">
            <QrCode className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 className="font-display text-sm font-extrabold text-[#151B26] sm:text-base">
              Siap Mengajar di Papan Tulis Interaktif (IFP)?
            </h2>
            <p className="text-xs text-[#3D4756]">
              Hubungkan layar kelas sementara lewat QR atau PIN 6 digit tanpa
              meninggalkan login di komputer kelas.
            </p>
          </div>
        </div>
        <button
          type="button"
          data-testid="open-connect-ifp-btn"
          onClick={onOpenConnectIFP}
          className="sdp-pressable inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl bg-[#1B4FD8] px-4 text-xs font-extrabold text-white hover:bg-[#163FB0] whitespace-nowrap sm:text-sm"
        >
          <MonitorPlay className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Hubungkan Layar Mengajar</span>
        </button>
      </section>

      {/* Unconfigured Supabase Setup Guidance (Only if .env keys are not yet set) */}
      {!isSupabaseConfigured && (
        <section className="rounded-xl border border-[#FDE68A] bg-[#FEF7E6] px-4 py-3 text-xs text-[#92400E]">
          <p className="font-bold">
            Mode Lokal Aktif — Backend Supabase belum terhubung
          </p>
          <p className="mt-0.5 leading-relaxed">
            Jalankan <code className="font-mono-data">supabase/schema.sql</code>{' '}
            di Supabase SQL Editor lalu isi{' '}
            <code className="font-mono-data">VITE_SUPABASE_URL</code> dan{' '}
            <code className="font-mono-data">VITE_SUPABASE_ANON_KEY</code> untuk
            sinkronisasi akun &amp; lisensi live.
          </p>
        </section>
      )}

      {/* Compact 2-Column Main Grid: Auth/Identity (Left) + License & Redeem (Right) */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Left: Teacher Auth or Profile Identity */}
        <section className="rounded-2xl border border-[#DFDCD4] bg-white p-5 xl:col-span-7">
          {!isAuthenticated && isSupabaseConfigured ? (
            <div>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFECE6] pb-3.5">
                <div className="min-w-0">
                  <h2 className="font-display text-base font-extrabold text-[#151B26]">
                    {authMode === 'login'
                      ? 'Masuk Akun Guru'
                      : 'Daftar Akun Guru Baru'}
                  </h2>
                  <p className="mt-0.5 text-xs text-[#5F6A7B]">
                    Gunakan hanya di HP Utama &amp; Laptop Pribadi guru.
                  </p>
                </div>

                <div className="inline-flex rounded-lg bg-[#EFECE6] p-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('login');
                      setAuthNotice(null);
                    }}
                    className={`min-h-[34px] rounded-md px-3 text-xs font-bold ${
                      authMode === 'login'
                        ? 'bg-white text-[#151B26] shadow-xs'
                        : 'text-[#5F6A7B]'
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
                    className={`min-h-[34px] rounded-md px-3 text-xs font-bold ${
                      authMode === 'register'
                        ? 'bg-white text-[#151B26] shadow-xs'
                        : 'text-[#5F6A7B]'
                    }`}
                  >
                    Daftar Baru
                  </button>
                </div>
              </div>

              <form onSubmit={handleAuthSubmit} className="mt-4 space-y-3.5">
                {authMode === 'register' && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="reg-teacher-name"
                        className="block text-xs font-bold text-[#3D4756]"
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
                        className="mt-1 min-h-[42px] w-full rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-3 text-sm font-medium focus:border-[#1B4FD8] focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="reg-school-name"
                        className="block text-xs font-bold text-[#3D4756]"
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
                        className="mt-1 min-h-[42px] w-full rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-3 text-sm font-medium focus:border-[#1B4FD8] focus:bg-white focus:outline-none"
                      />
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="auth-email-input"
                      className="block text-xs font-bold text-[#3D4756]"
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
                      className="mt-1 min-h-[42px] w-full rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-3 text-sm font-medium focus:border-[#1B4FD8] focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="auth-password-input"
                      className="block text-xs font-bold text-[#3D4756]"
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
                      className="mt-1 min-h-[42px] w-full rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-3 text-sm font-medium focus:border-[#1B4FD8] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                {authNotice && (
                  <p
                    role="alert"
                    className={`rounded-xl px-3.5 py-2 text-xs font-semibold ${
                      authNotice.type === 'error'
                        ? 'bg-[#FEF2F2] text-[#991B1B]'
                        : 'bg-[#ECFDF5] text-[#065F46]'
                    }`}
                  >
                    {authNotice.text}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <button
                    type="submit"
                    disabled={authBusy || !isOnline}
                    className="sdp-pressable inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[#1B4FD8] px-4 text-xs font-bold text-white hover:bg-[#163FB0] disabled:opacity-50"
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
                    className="sdp-pressable inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-[#DFDCD4] bg-white px-4 text-xs font-bold text-[#151B26] hover:bg-[#F9F8F5] disabled:opacity-50"
                  >
                    <span>Masuk dengan Google</span>
                  </button>
                </div>
              </form>
            </div>
          ) : (
            <div>
              <div className="border-b border-[#EFECE6] pb-3.5">
                <p className="text-xs font-semibold text-[#5F6A7B]">
                  {isAuthenticated
                    ? `${authEmail ?? 'Akun Terverifikasi'} · Peran: ${
                        signedLicense?.role === 'root_admin'
                          ? 'Root Admin'
                          : 'Guru'
                      }`
                    : 'Identitas Lokal Perangkat (Siap Offline)'}
                </p>
                <h2 className="font-display mt-0.5 text-base font-extrabold text-[#151B26]">
                  Identitas Guru &amp; Kelas Aktif
                </h2>
              </div>

              <form onSubmit={handleProfileSave} className="mt-4 space-y-3.5">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="teacher-name-input"
                      className="block text-xs font-bold text-[#3D4756]"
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
                      className="mt-1 min-h-[42px] w-full rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-3 text-sm font-medium text-[#151B26] focus:border-[#1B4FD8] focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="school-name-input"
                      className="block text-xs font-bold text-[#3D4756]"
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
                      className="mt-1 min-h-[42px] w-full rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-3 text-sm font-medium text-[#151B26] focus:border-[#1B4FD8] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="class-name-input"
                    className="block text-xs font-bold text-[#3D4756]"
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
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-3 text-sm font-medium text-[#151B26] focus:border-[#1B4FD8] focus:bg-white focus:outline-none"
                  />
                </div>

                {profileError && (
                  <p role="alert" className="text-xs font-semibold text-[#B91C1C]">
                    {profileError}
                  </p>
                )}

                {profileNotice && (
                  <p
                    role="status"
                    className="flex items-center gap-1.5 text-xs font-semibold text-[#0F766E]"
                  >
                    <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{profileNotice}</span>
                  </p>
                )}

                <button
                  type="submit"
                  className="sdp-pressable inline-flex min-h-[42px] items-center justify-center rounded-xl bg-[#0F1B2D] px-4 text-xs font-bold text-white hover:bg-[#1E293B]"
                >
                  Simpan Identitas Guru
                </button>
              </form>
            </div>
          )}
        </section>

        {/* Right: Compact License Status + Single-Gate Redeem */}
        <section className="flex flex-col justify-between rounded-2xl border border-[#DFDCD4] bg-white p-5 xl:col-span-5">
          <div>
            <div className="flex items-center justify-between gap-2 border-b border-[#EFECE6] pb-3.5">
              <div className="flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-[#1B4FD8]" aria-hidden="true" />
                <h2 className="font-display text-base font-extrabold text-[#151B26]">
                  Lisensi &amp; Aktivasi Kode
                </h2>
              </div>
              {isAuthenticated && isOnline && (
                <button
                  type="button"
                  onClick={() => void onSyncLicense()}
                  aria-label="Segarkan status lisensi dari server"
                  className="sdp-pressable inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#DFDCD4] bg-[#F9F8F5] px-2.5 text-xs font-bold text-[#3D4756] hover:bg-[#EFECE6]"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Segarkan</span>
                </button>
              )}
            </div>

            {/* 4-Tier Strip */}
            <div
              aria-label="Jenjang paket lisensi"
              className="mt-3.5 grid grid-cols-4 gap-1 rounded-xl bg-[#EFECE6] p-1 text-center text-[11px] font-bold"
            >
              {(['free', 'plus', 'pro', 'platinum'] as const).map((tier) => {
                const isCurrent = licenseEvaluation.effectiveTier === tier;
                return (
                  <div
                    key={tier}
                    className={`rounded-lg py-1 ${
                      isCurrent ? 'bg-[#0F1B2D] text-white' : 'text-[#5F6A7B]'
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

            {/* Compact Verified License Summary */}
            <div
              data-testid="license-status-card"
              className={`mt-3 rounded-xl border p-3.5 ${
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
                <span className="flex items-center gap-1.5 text-xs font-extrabold text-[#151B26]">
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
                        ? `Perlu Sinkronisasi (>${remoteConfig?.offlineGraceDays ?? 14} Hari)`
                        : licenseEvaluation.state === 'clock_anomaly'
                          ? 'Anomali Waktu Perangkat'
                          : licenseEvaluation.state === 'license_expired'
                            ? 'Lisensi Kedaluwarsa'
                            : 'Paket Dasar (Free)'}
                  </span>
                </span>
              </div>

              <p className="mt-1 text-xs leading-relaxed text-[#3D4756]">
                {licenseEvaluation.message}
              </p>

              <dl className="mt-2.5 grid grid-cols-2 gap-2 border-t border-black/10 pt-2 text-[11px]">
                <div>
                  <dt className="text-[#5F6A7B]">Aktif Hingga</dt>
                  <dd className="font-bold text-[#151B26] tabular-nums">
                    {formatDateID(signedLicense?.expires_at)}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#5F6A7B]">Verifikasi Server</dt>
                  <dd className="font-bold text-[#151B26] tabular-nums">
                    {formatDateID(signedLicense?.verified_at)}
                  </dd>
                </div>
              </dl>

              {remoteConfig?.checkoutUrl &&
                licenseEvaluation.effectiveTier !== 'platinum' && (
                  <a
                    href={remoteConfig.checkoutUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-testid="teacher-upgrade-checkout-link"
                    className="sdp-pressable mt-2.5 inline-flex min-h-[38px] items-center justify-center rounded-lg bg-[#0F1B2D] px-3.5 text-xs font-bold text-white hover:bg-[#1E293B]"
                  >
                    Beli / Upgrade Paket Lisensi
                  </a>
                )}
            </div>

            {/* Redeem Form */}
            <form onSubmit={handleRedeemSubmit} className="mt-3.5 space-y-2.5">
              <div>
                <label
                  htmlFor="redeem-license-input"
                  className="block text-xs font-bold text-[#3D4756]"
                >
                  Redeem Kode Lisensi
                </label>
                <div className="mt-1 flex gap-2">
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
                    className="min-h-[42px] min-w-0 flex-1 rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-3 font-mono-data text-sm font-bold tracking-wider text-[#151B26] uppercase focus:border-[#1B4FD8] focus:bg-white focus:outline-none"
                  />
                  <button
                    type="submit"
                    data-testid="redeem-license-btn"
                    disabled={redeemBusy || !licenseInput.trim()}
                    className="sdp-pressable inline-flex min-h-[42px] shrink-0 items-center justify-center rounded-xl bg-[#1B4FD8] px-4 text-xs font-extrabold text-white hover:bg-[#163FB0] disabled:opacity-50 whitespace-nowrap"
                  >
                    {redeemBusy ? 'Cek...' : 'Aktifkan'}
                  </button>
                </div>
              </div>

              {redeemFeedback && (
                <p
                  role="status"
                  data-testid="redeem-feedback"
                  className={`rounded-lg px-3 py-2 text-xs font-semibold ${
                    redeemFeedback.type === 'success'
                      ? 'bg-[#ECFAF8] text-[#115E59]'
                      : 'bg-[#FEF2F2] text-[#991B1B]'
                  }`}
                >
                  {redeemFeedback.text}
                </p>
              )}
            </form>
          </div>

          <p className="mt-3 border-t border-[#EFECE6] pt-2.5 text-[11px] text-[#5F6A7B]">
            Aktif offline hingga {remoteConfig?.offlineGraceDays ?? 14} hari
            setelah verifikasi server terakhir.
          </p>
        </section>
      </div>

      {/* Bottom Compact Table: Personal Device Slots */}
      <section className="overflow-hidden rounded-2xl border border-[#DFDCD4] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFECE6] px-5 py-3.5">
          <div>
            <h2 className="font-display text-sm font-extrabold text-[#151B26]">
              Perangkat Terdaftar (Maks 1 HP + 1 Laptop + 1 Layar Kelas)
            </h2>
            <p className="text-xs text-[#5F6A7B]">
              Klik baris perangkat untuk melihat detail atau mencabut slot lama.
            </p>
          </div>
        </div>

        {deviceSlotError && (
          <div
            role="alert"
            className="mx-5 mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] p-3"
          >
            <p className="text-xs font-semibold text-[#991B1B]">
              {deviceSlotError.message}
            </p>
            {deviceSlotError.occupiedDeviceId && (
              <button
                type="button"
                disabled={deviceBusyId === deviceSlotError.occupiedDeviceId}
                onClick={() =>
                  void handleRevokeDevice(deviceSlotError.occupiedDeviceId!)
                }
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#B91C1C] px-3 text-xs font-bold text-white hover:bg-[#991B1B]"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Cabut Perangkat Lama</span>
              </button>
            )}
          </div>
        )}

        {deviceNotice && (
          <p
            role="status"
            className="mx-5 mt-3 rounded-xl bg-[#EEF3FF] px-3.5 py-2 text-xs font-semibold text-[#1E3A8A]"
          >
            {deviceNotice}
          </p>
        )}

        <div className="divide-y divide-[#EFECE6]">
          {/* Slot 1: HP */}
          <button
            type="button"
            onClick={() =>
              inspectDeviceSlot(
                'Slot 1 · HP Utama',
                mobileDevice,
                'Terisi otomatis saat Anda masuk dari HP pribadi. Cabut slot jika berganti ponsel.',
              )
            }
            className="flex w-full items-center justify-between gap-3 px-5 py-3 text-left text-xs transition-colors hover:bg-[#F9F8F5]"
          >
            <div className="flex min-w-0 items-center gap-3">
              <Smartphone
                className="h-4 w-4 shrink-0 text-[#1B4FD8]"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className="font-bold text-[#151B26]">Slot 1 · HP Utama</p>
                <p className="truncate text-[#5F6A7B]">
                  {mobileDevice
                    ? `${mobileDevice.device_label}${mobileDevice.device_fingerprint === currentFingerprint ? ' (Perangkat ini)' : ''} · Terdaftar ${formatDateID(mobileDevice.registered_at)}`
                    : 'Kosong · Terisi otomatis saat masuk dari HP'}
                </p>
              </div>
            </div>
            <ChevronRight
              className="h-4 w-4 shrink-0 text-[#5F6A7B]"
              aria-hidden="true"
            />
          </button>

          {/* Slot 2: Laptop */}
          <button
            type="button"
            onClick={() =>
              inspectDeviceSlot(
                'Slot 2 · Laptop Pribadi',
                desktopDevice,
                'Terisi otomatis saat Anda masuk dari laptop/PC pribadi. Cabut slot jika berganti laptop.',
              )
            }
            className="flex w-full items-center justify-between gap-3 px-5 py-3 text-left text-xs transition-colors hover:bg-[#F9F8F5]"
          >
            <div className="flex min-w-0 items-center gap-3">
              <Laptop
                className="h-4 w-4 shrink-0 text-[#1B4FD8]"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className="font-bold text-[#151B26]">
                  Slot 2 · Laptop Pribadi
                </p>
                <p className="truncate text-[#5F6A7B]">
                  {desktopDevice
                    ? `${desktopDevice.device_label}${desktopDevice.device_fingerprint === currentFingerprint ? ' (Perangkat ini)' : ''} · Terdaftar ${formatDateID(desktopDevice.registered_at)}`
                    : 'Kosong · Terisi otomatis saat masuk dari Laptop'}
                </p>
              </div>
            </div>
            <ChevronRight
              className="h-4 w-4 shrink-0 text-[#5F6A7B]"
              aria-hidden="true"
            />
          </button>

          {/* Slot 3: IFP Classroom */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-xs">
            <div className="flex min-w-0 items-center gap-3">
              <MonitorPlay
                className="h-4 w-4 shrink-0 text-[#0F766E]"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className="font-bold text-[#151B26]">
                  Slot 3 · Layar Mengajar (IFP)
                </p>
                <p className="text-[#5F6A7B]">
                  Sesi sementara via QR/PIN — otomatis terputus saat berpindah
                  kelas.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenConnectIFP}
              className="sdp-pressable inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg border border-[#C7D7FE] bg-[#EEF3FF] px-3 font-bold text-[#1B4FD8] hover:bg-[#1B4FD8] hover:text-white whitespace-nowrap"
            >
              <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Hubungkan QR/PIN</span>
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
