import React, {useEffect, useState} from 'react';
import {
  CheckCircle2,
  KeyRound,
  LogOut,
  ShieldCheck,
  UserCircle2,
  X,
} from 'lucide-react';
import type {AppRemoteConfig} from '../config/remoteConfig';
import {TIER_LABELS} from '../config/tierLogic';
import type {LocalTeacherProfile} from '../storage/schema';
import {redeemLicenseCodeViaRpc, signOutTeacher} from './authService';
import {
  normalizeLicenseCode,
  type LicenseEvaluation,
  type SignedLicensePayload,
} from './licenseGrace';
import {extractDisplayIdentifier, getRoleLabel} from './roleLogic';

interface PlayerProfileModalProps {
  open: boolean;
  initialTab?: 'profil' | 'lisensi';
  isOnline: boolean;
  authEmail: string | null;
  signedLicense: SignedLicensePayload | null;
  licenseEvaluation: LicenseEvaluation;
  profile: LocalTeacherProfile;
  remoteConfig: AppRemoteConfig;
  onSaveProfile: (profile: LocalTeacherProfile) => Promise<void>;
  onAuthStateChanged: () => Promise<void>;
  onClose: () => void;
}

export const PlayerProfileModal: React.FC<PlayerProfileModalProps> = ({
  open,
  initialTab = 'profil',
  isOnline,
  authEmail,
  signedLicense,
  licenseEvaluation,
  profile,
  remoteConfig,
  onSaveProfile,
  onAuthStateChanged,
  onClose,
}) => {
  const [tab, setTab] = useState<'profil' | 'lisensi'>(initialTab);
  const [draft, setDraft] = useState<LocalTeacherProfile>(profile);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileNotice, setProfileNotice] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  const [licenseInput, setLicenseInput] = useState('');
  const [redeemBusy, setRedeemBusy] = useState(false);
  const [redeemFeedback, setRedeemFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab, open]);

  useEffect(() => {
    setDraft(profile);
  }, [profile]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const roleLabel = getRoleLabel(signedLicense?.role);
  const displayHandle = extractDisplayIdentifier({
    username: signedLicense?.username ?? profile.username,
    email: authEmail ?? signedLicense?.email,
  });

  const handleSaveProfile = async (event: React.FormEvent) => {
    event.preventDefault();
    setProfileError(null);
    setProfileNotice(null);

    const fullName = draft.teacherName.trim();
    if (fullName.length < 2) {
      setProfileError('Nama lengkap minimal 2 karakter.');
      return;
    }

    setSavingProfile(true);
    await onSaveProfile({
      ...draft,
      teacherName: fullName,
      schoolName: draft.schoolName.trim() || 'Belum Diisi',
      activeClassName:
        (draft.gradeLevel ?? draft.activeClassName ?? '').trim() || 'Umum',
      gradeLevel: (draft.gradeLevel ?? '').trim(),
      hobbies: (draft.hobbies ?? '').trim(),
      cityOrRegion: (draft.cityOrRegion ?? '').trim(),
    });
    setSavingProfile(false);
    setProfileNotice('Profil berhasil diperbarui.');
  };

  const handleRedeem = async (event: React.FormEvent) => {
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
      text: res.message ?? 'Lisensi berhasil diaktifkan.',
    });
    await onAuthStateChanged();
  };

  const handleLogout = async () => {
    await signOutTeacher();
    await onAuthStateChanged();
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Profil dan Lisensi Akun"
      data-testid="player-profile-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F1B2D]/55 p-4 backdrop-blur-[2px]"
    >
      <div className="relative max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#DFDCD4] bg-white p-5 shadow-xl sm:p-6">
        <div className="flex items-start justify-between gap-3 border-b border-[#EFECE6] pb-3.5">
          <div className="min-w-0">
            <h2 className="font-display text-base font-extrabold text-[#151B26]">
              {profile.teacherName || 'Akun Saya'}
            </h2>
            <p className="mt-0.5 truncate text-xs text-[#5F6A7B]">
              <span>{roleLabel}</span>
              {displayHandle && (
                <>
                  <span aria-hidden="true"> · </span>
                  <span className="font-mono-data">{displayHandle}</span>
                </>
              )}
              <span aria-hidden="true"> · </span>
              <span>Paket {TIER_LABELS[licenseEvaluation.effectiveTier]}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup profil"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[#5F6A7B] hover:bg-[#EFECE6] hover:text-[#151B26]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Segmented Tab Switch */}
        <div className="mt-4 grid grid-cols-2 gap-1 rounded-xl bg-[#EFECE6] p-1">
          <button
            type="button"
            onClick={() => setTab('profil')}
            className={`inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition-colors ${
              tab === 'profil'
                ? 'bg-white text-[#151B26] shadow-xs'
                : 'text-[#5F6A7B] hover:text-[#151B26]'
            }`}
          >
            <UserCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Profil Saya</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('lisensi')}
            className={`inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition-colors ${
              tab === 'lisensi'
                ? 'bg-white text-[#151B26] shadow-xs'
                : 'text-[#5F6A7B] hover:text-[#151B26]'
            }`}
          >
            <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Lisensi</span>
          </button>
        </div>

        {tab === 'profil' ? (
          <form onSubmit={handleSaveProfile} className="mt-4 space-y-3.5">
            <div>
              <label
                htmlFor="player-fullname"
                className="block text-xs font-bold text-[#3D4756]"
              >
                Nama Lengkap
              </label>
              <input
                id="player-fullname"
                type="text"
                required
                value={draft.teacherName}
                onChange={(e) =>
                  setDraft((prev) => ({...prev, teacherName: e.target.value}))
                }
                className="mt-1 min-h-[42px] w-full rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-3 text-sm font-medium text-[#151B26] focus:border-[#1B4FD8] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="player-school"
                  className="block text-xs font-bold text-[#3D4756]"
                >
                  Sekolah / Instansi (Opsional)
                </label>
                <input
                  id="player-school"
                  type="text"
                  value={draft.schoolName === 'Belum Diisi' ? '' : draft.schoolName}
                  onChange={(e) =>
                    setDraft((prev) => ({...prev, schoolName: e.target.value}))
                  }
                  placeholder="Contoh: SDN 01 Merdeka"
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-3 text-sm font-medium text-[#151B26] focus:border-[#1B4FD8] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="player-grade"
                  className="block text-xs font-bold text-[#3D4756]"
                >
                  Kelas / Jenjang (Opsional)
                </label>
                <input
                  id="player-grade"
                  type="text"
                  value={draft.gradeLevel ?? ''}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      gradeLevel: e.target.value,
                      activeClassName: e.target.value,
                    }))
                  }
                  placeholder="Contoh: Kelas 4 SD"
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-3 text-sm font-medium text-[#151B26] focus:border-[#1B4FD8] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="player-hobbies"
                  className="block text-xs font-bold text-[#3D4756]"
                >
                  Hobi / Minat (Opsional)
                </label>
                <input
                  id="player-hobbies"
                  type="text"
                  value={draft.hobbies ?? ''}
                  onChange={(e) =>
                    setDraft((prev) => ({...prev, hobbies: e.target.value}))
                  }
                  placeholder="Contoh: Matematika, Sains, Menggambar"
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-3 text-sm font-medium text-[#151B26] focus:border-[#1B4FD8] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="player-city"
                  className="block text-xs font-bold text-[#3D4756]"
                >
                  Kota / Daerah (Opsional)
                </label>
                <input
                  id="player-city"
                  type="text"
                  value={draft.cityOrRegion ?? ''}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      cityOrRegion: e.target.value,
                    }))
                  }
                  placeholder="Contoh: Bandung"
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-3 text-sm font-medium text-[#151B26] focus:border-[#1B4FD8] focus:bg-white focus:outline-none"
                />
              </div>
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
              disabled={savingProfile}
              className="sdp-pressable flex min-h-[42px] w-full items-center justify-center rounded-xl bg-[#1B4FD8] px-4 text-xs font-extrabold text-white hover:bg-[#163FB0] disabled:opacity-50"
            >
              {savingProfile ? 'Menyimpan...' : 'Simpan Profil'}
            </button>
          </form>
        ) : (
          <div className="mt-4 space-y-4">
            <div className="rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] p-4">
              <div className="flex items-center gap-2 text-sm font-extrabold text-[#151B26]">
                <ShieldCheck
                  className="h-4 w-4 shrink-0 text-[#0F766E]"
                  aria-hidden="true"
                />
                <span>
                  Paket Aktif: {TIER_LABELS[licenseEvaluation.effectiveTier]}
                </span>
              </div>
              <p className="mt-1 text-xs text-[#5F6A7B]">
                {licenseEvaluation.message}
              </p>
              {remoteConfig.checkoutUrl &&
                licenseEvaluation.effectiveTier !== 'platinum' && (
                  <a
                    href={remoteConfig.checkoutUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="sdp-pressable mt-3 inline-flex min-h-[38px] items-center justify-center rounded-xl bg-[#0F1B2D] px-4 text-xs font-bold text-white hover:bg-[#1E293B]"
                  >
                    Beli / Upgrade Lisensi
                  </a>
                )}
            </div>

            <form onSubmit={handleRedeem} className="space-y-2">
              <label
                htmlFor="player-license-input"
                className="block text-xs font-bold text-[#3D4756]"
              >
                Kode Aktivasi
              </label>
              <div className="flex gap-2">
                <input
                  id="player-license-input"
                  type="text"
                  value={licenseInput}
                  onChange={(e) =>
                    setLicenseInput(normalizeLicenseCode(e.target.value))
                  }
                  placeholder="SPD-XXXX-XXXX"
                  maxLength={14}
                  className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-3 font-mono-data text-sm font-bold tracking-wider text-[#151B26] uppercase focus:border-[#1B4FD8] focus:bg-white focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={redeemBusy || !isOnline || !licenseInput.trim()}
                  className="sdp-pressable inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-xl bg-[#1B4FD8] px-4 text-xs font-extrabold text-white hover:bg-[#163FB0] disabled:opacity-50 whitespace-nowrap"
                >
                  {redeemBusy ? 'Memeriksa...' : 'Aktifkan'}
                </button>
              </div>
              {redeemFeedback && (
                <p
                  role="status"
                  className={`rounded-xl px-3 py-2 text-xs font-semibold ${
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
        )}

        <div className="mt-5 flex justify-end border-t border-[#EFECE6] pt-3.5">
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="sdp-pressable inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 text-xs font-bold text-[#B91C1C] hover:bg-[#FEE2E2]"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Keluar Akun</span>
          </button>
        </div>
      </div>
    </div>
  );
};
