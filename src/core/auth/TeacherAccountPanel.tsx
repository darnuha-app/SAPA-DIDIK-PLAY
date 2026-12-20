import React, {useCallback, useEffect, useState} from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  KeyRound,
  Laptop,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Trash2,
} from 'lucide-react';
import type {InspectorState} from '../../shell/InspectorPanel';
import {AuthFormContent} from './AuthModal';
import {
  isSupabaseConfigured,
  redeemLicenseCodeViaRpc,
  revokePersonalDeviceViaRpc,
  type RegisteredDeviceRecord,
} from './authService';
import {
  normalizeLicenseCode,
  type LicenseEvaluation,
  type SignedLicensePayload,
} from './licenseGrace';
import {
  canAccessTeacherWorkspace,
  extractDisplayIdentifier,
  getRoleLabel,
} from './roleLogic';
import type {AppRemoteConfig} from '../config/remoteConfig';
import {TIER_LABELS} from '../config/tierLogic';
import type {LocalTeacherProfile} from '../storage/schema';

interface TeacherAccountPanelProps {
  section?: 'profil' | 'langganan';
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
  section = 'profil',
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
  remoteConfig,
  onInspect,
}) => {
  // Profile editor state
  const [profileDraft, setProfileDraft] =
    useState<LocalTeacherProfile>(teacherProfile);
  const [profileNotice, setProfileNotice] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  // License activation state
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

  const activeRole = signedLicense?.role;
  const isTeacherOrAdmin = canAccessTeacherWorkspace(activeRole ?? 'teacher');
  const displayIdentifier = extractDisplayIdentifier({
    username: signedLicense?.username ?? teacherProfile.username,
    email: authEmail ?? signedLicense?.email,
  });

  const handleProfileSave = async (event: React.FormEvent) => {
    event.preventDefault();
    setProfileError(null);
    setProfileNotice(null);

    const teacherName = profileDraft.teacherName.trim();
    const schoolName = profileDraft.schoolName.trim();
    const activeClassName = profileDraft.activeClassName.trim() || 'Kelas Umum';

    if (!teacherName) {
      setProfileError('Nama lengkap wajib diisi.');
      return;
    }

    if (isTeacherOrAdmin && !schoolName) {
      setProfileError('Nama sekolah wajib diisi untuk profil guru.');
      return;
    }

    await onSaveTeacherProfile({
      ...profileDraft,
      teacherName,
      schoolName: schoolName || 'Belum Diisi',
      activeClassName,
      hobbies: (profileDraft.hobbies ?? '').trim(),
      gradeLevel: (profileDraft.gradeLevel ?? '').trim(),
      cityOrRegion: (profileDraft.cityOrRegion ?? '').trim(),
    });
    setProfileNotice('Data profil berhasil disimpan.');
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
        text: res.error ?? 'Kode aktivasi tidak valid.',
      });
      return;
    }

    setLicenseInput('');
    setRedeemFeedback({
      type: 'success',
      text: res.message ?? 'Paket berhasil diaktifkan.',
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
        res.message ?? 'Perangkat berhasil dicabut dari akun Anda.',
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
        subtitle: device ? 'Aktif' : 'Kosong',
        content: (
          <div className="space-y-4">
            <dl className="divide-y divide-[#EFECE6] rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] text-xs">
              <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
                <dt className="text-[#5F6A7B]">Status</dt>
                <dd className="font-bold text-[#151B26]">
                  {device ? 'Terdaftar' : 'Belum terdaftar'}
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

  /* =====================================================================
   * SECTION 1: STATUS LANGGANAN (Strictly Separated from Profil Saya)
   * ===================================================================== */
  if (section === 'langganan') {
    return (
      <div className="mx-auto max-w-2xl space-y-4" data-testid="langganan-page">
        <section className="rounded-2xl border border-[#DFDCD4] bg-white p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2 border-b border-[#EFECE6] pb-3.5">
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-[#1B4FD8]" aria-hidden="true" />
              <h2 className="font-display text-base font-extrabold text-[#151B26]">
                Paket Aktif
              </h2>
            </div>
            {isAuthenticated && isOnline && (
              <button
                type="button"
                onClick={() => void onSyncLicense()}
                aria-label="Periksa status langganan"
                className="sdp-pressable inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#DFDCD4] bg-[#F9F8F5] px-3 text-xs font-bold text-[#3D4756] hover:bg-[#EFECE6]"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Perbarui</span>
              </button>
            )}
          </div>

          {/* 4-Tier Strip */}
          <div
            aria-label="Daftar paket"
            className="mt-4 grid grid-cols-4 gap-1 rounded-xl bg-[#EFECE6] p-1 text-center text-xs font-bold"
          >
            {(['free', 'plus', 'pro', 'platinum'] as const).map((tier) => {
              const isCurrent = licenseEvaluation.effectiveTier === tier;
              return (
                <div
                  key={tier}
                  className={`rounded-lg py-1.5 ${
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

          {/* Status Summary */}
          <div
            data-testid="license-status-card"
            className={`mt-4 rounded-xl border p-4 ${
              licenseEvaluation.isProAllowed
                ? 'border-[#99F6E4] bg-[#ECFAF8]'
                : licenseEvaluation.state === 'grace_expired' ||
                    licenseEvaluation.state === 'clock_anomaly' ||
                    licenseEvaluation.state === 'tampered'
                  ? 'border-[#FDE68A] bg-[#FEF7E6]'
                  : 'border-[#DFDCD4] bg-[#F9F8F5]'
            }`}
          >
            <div className="flex items-center gap-2 text-sm font-extrabold text-[#151B26]">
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
                  ? `Aktif · Paket ${TIER_LABELS[licenseEvaluation.effectiveTier]}`
                  : licenseEvaluation.state === 'grace_expired'
                    ? 'Perlu koneksi internet untuk pembaruan status'
                    : licenseEvaluation.state === 'clock_anomaly'
                      ? 'Periksa tanggal dan jam perangkat Anda'
                      : licenseEvaluation.state === 'license_expired'
                        ? 'Masa aktif paket telah berakhir'
                        : 'Paket Dasar (Gratis)'}
              </span>
            </div>

            <dl className="mt-3 grid grid-cols-2 gap-3 border-t border-black/10 pt-3 text-xs">
              <div>
                <dt className="text-[#5F6A7B]">Aktif Hingga</dt>
                <dd className="mt-0.5 font-bold text-[#151B26] tabular-nums">
                  {formatDateID(signedLicense?.expires_at)}
                </dd>
              </div>
              <div>
                <dt className="text-[#5F6A7B]">Terakhir Diperiksa</dt>
                <dd className="mt-0.5 font-bold text-[#151B26] tabular-nums">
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
                  className="sdp-pressable mt-3.5 inline-flex min-h-[40px] items-center justify-center rounded-xl bg-[#0F1B2D] px-4 text-xs font-bold text-white hover:bg-[#1E293B]"
                >
                  Upgrade Paket
                </a>
              )}
          </div>

          {/* Kode Aktivasi Form */}
          <form onSubmit={handleRedeemSubmit} className="mt-5 space-y-2.5">
            <label
              htmlFor="redeem-license-input"
              className="block text-xs font-bold text-[#3D4756]"
            >
              Kode Aktivasi
            </label>
            <div className="flex gap-2">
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
                className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-3.5 font-mono-data text-sm font-bold tracking-wider text-[#151B26] uppercase focus:border-[#1B4FD8] focus:bg-white focus:outline-none"
              />
              <button
                type="submit"
                data-testid="redeem-license-btn"
                disabled={redeemBusy || !licenseInput.trim()}
                className="sdp-pressable inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-xl bg-[#1B4FD8] px-5 text-xs font-extrabold text-white hover:bg-[#163FB0] disabled:opacity-50 whitespace-nowrap"
              >
                {redeemBusy ? 'Memeriksa...' : 'Aktifkan'}
              </button>
            </div>

            {redeemFeedback && (
              <p
                role="status"
                data-testid="redeem-feedback"
                className={`rounded-xl px-3.5 py-2.5 text-xs font-semibold ${
                  redeemFeedback.type === 'success'
                    ? 'bg-[#ECFAF8] text-[#115E59]'
                    : 'bg-[#FEF2F2] text-[#991B1B]'
                }`}
              >
                {redeemFeedback.text}
              </p>
            )}
          </form>

          <p className="mt-4 border-t border-[#EFECE6] pt-3 text-[11px] text-[#5F6A7B]">
            Tetap aktif tanpa internet hingga{' '}
            {remoteConfig?.offlineGraceDays ?? 14} hari.
          </p>
        </section>
      </div>
    );
  }

  /* =====================================================================
   * SECTION 2: PROFIL SAYA (Strictly Identity & Personal Devices Only)
   * ===================================================================== */
  return (
    <div className="mx-auto max-w-2xl space-y-4" data-testid="profil-page">
      {/* 1. Login/Register OR Identity Editor */}
      <section className="rounded-2xl border border-[#DFDCD4] bg-white p-5 sm:p-6">
        {!isAuthenticated && isSupabaseConfigured ? (
          <AuthFormContent
            isOnline={isOnline}
            onAuthSuccess={onAuthStateChanged}
          />
        ) : (
          <div>
            <div className="border-b border-[#EFECE6] pb-3.5">
              <h2 className="font-display text-base font-extrabold text-[#151B26]">
                {isTeacherOrAdmin ? 'Identitas Guru' : 'Identitas Akun'}
              </h2>
              <p className="mt-0.5 text-xs font-medium text-[#5F6A7B]">
                <span>{getRoleLabel(activeRole ?? 'teacher')}</span>
                {isAuthenticated && displayIdentifier && (
                  <>
                    <span aria-hidden="true"> · </span>
                    <span className="font-mono-data">{displayIdentifier}</span>
                  </>
                )}
              </p>
            </div>

            <form onSubmit={handleProfileSave} className="mt-4 space-y-3.5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="teacher-name-input"
                    className="block text-xs font-bold text-[#3D4756]"
                  >
                    {isTeacherOrAdmin ? 'Nama Guru' : 'Nama Lengkap'}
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
                    {isTeacherOrAdmin
                      ? 'Nama Sekolah'
                      : 'Sekolah / Instansi (Opsional)'}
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

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="class-name-input"
                    className="block text-xs font-bold text-[#3D4756]"
                  >
                    {isTeacherOrAdmin ? 'Kelas Aktif' : 'Kelas / Jenjang'}
                  </label>
                  <input
                    id="class-name-input"
                    type="text"
                    value={profileDraft.activeClassName}
                    onChange={(e) =>
                      setProfileDraft((prev) => ({
                        ...prev,
                        activeClassName: e.target.value,
                        gradeLevel: e.target.value,
                      }))
                    }
                    placeholder="Contoh: Kelas 4A"
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-3 text-sm font-medium text-[#151B26] focus:border-[#1B4FD8] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="city-region-input"
                    className="block text-xs font-bold text-[#3D4756]"
                  >
                    Kota / Daerah (Opsional)
                  </label>
                  <input
                    id="city-region-input"
                    type="text"
                    value={profileDraft.cityOrRegion ?? ''}
                    onChange={(e) =>
                      setProfileDraft((prev) => ({
                        ...prev,
                        cityOrRegion: e.target.value,
                      }))
                    }
                    placeholder="Contoh: Yogyakarta"
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-3 text-sm font-medium text-[#151B26] focus:border-[#1B4FD8] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="hobbies-input"
                  className="block text-xs font-bold text-[#3D4756]"
                >
                  Hobi / Minat Belajar (Opsional)
                </label>
                <input
                  id="hobbies-input"
                  type="text"
                  value={profileDraft.hobbies ?? ''}
                  onChange={(e) =>
                    setProfileDraft((prev) => ({
                      ...prev,
                      hobbies: e.target.value,
                    }))
                  }
                  placeholder="Contoh: Matematika, Sains, Membaca"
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
                data-testid="save-profile-btn"
                className="sdp-pressable inline-flex min-h-[42px] items-center justify-center rounded-xl bg-[#1B4FD8] px-5 text-xs font-bold text-white hover:bg-[#163FB0]"
              >
                Simpan
              </button>
            </form>
          </div>
        )}
      </section>

      {/* 2. Perangkat Terdaftar (HP & Laptop Only) */}
      <section className="overflow-hidden rounded-2xl border border-[#DFDCD4] bg-white">
        <div className="border-b border-[#EFECE6] px-5 py-3.5">
          <h2 className="font-display text-sm font-extrabold text-[#151B26]">
            Perangkat Terdaftar
          </h2>
          <p className="mt-0.5 text-xs text-[#5F6A7B]">
            Maksimal 1 HP dan 1 laptop pribadi.
          </p>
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
          <button
            type="button"
            onClick={() =>
              inspectDeviceSlot(
                'HP Utama',
                mobileDevice,
                'Terisi otomatis saat Anda masuk dari HP pribadi. Cabut jika berganti perangkat.',
              )
            }
            className="flex w-full items-center justify-between gap-3 px-5 py-3.5 text-left text-xs transition-colors hover:bg-[#F9F8F5]"
          >
            <div className="flex min-w-0 items-center gap-3">
              <Smartphone
                className="h-4 w-4 shrink-0 text-[#1B4FD8]"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className="font-bold text-[#151B26]">HP Utama</p>
                <p className="truncate text-[#5F6A7B]">
                  {mobileDevice
                    ? `${mobileDevice.device_label}${mobileDevice.device_fingerprint === currentFingerprint ? ' (Perangkat ini)' : ''} · ${formatDateID(mobileDevice.registered_at)}`
                    : 'Belum terdaftar'}
                </p>
              </div>
            </div>
            <ChevronRight
              className="h-4 w-4 shrink-0 text-[#5F6A7B]"
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            onClick={() =>
              inspectDeviceSlot(
                'Laptop Pribadi',
                desktopDevice,
                'Terisi otomatis saat Anda masuk dari laptop pribadi. Cabut jika berganti perangkat.',
              )
            }
            className="flex w-full items-center justify-between gap-3 px-5 py-3.5 text-left text-xs transition-colors hover:bg-[#F9F8F5]"
          >
            <div className="flex min-w-0 items-center gap-3">
              <Laptop
                className="h-4 w-4 shrink-0 text-[#1B4FD8]"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className="font-bold text-[#151B26]">Laptop Pribadi</p>
                <p className="truncate text-[#5F6A7B]">
                  {desktopDevice
                    ? `${desktopDevice.device_label}${desktopDevice.device_fingerprint === currentFingerprint ? ' (Perangkat ini)' : ''} · ${formatDateID(desktopDevice.registered_at)}`
                    : 'Belum terdaftar'}
                </p>
              </div>
            </div>
            <ChevronRight
              className="h-4 w-4 shrink-0 text-[#5F6A7B]"
              aria-hidden="true"
            />
          </button>
        </div>
      </section>
    </div>
  );
};
