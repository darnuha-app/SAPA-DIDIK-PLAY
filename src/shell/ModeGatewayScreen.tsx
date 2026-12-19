import React, {useState} from 'react';
import {
  ArrowRight,
  BookOpen,
  ExternalLink,
  Megaphone,
  MonitorPlay,
  QrCode,
  ShieldCheck,
  Sparkles,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type {AppRemoteConfig} from '../core/config/remoteConfig';
import {TIER_LABELS, type SubscriptionTier} from '../core/config/tierLogic';
import type {LocalTeacherProfile} from '../core/storage/schema';
import {resolveLocalSvgAsset} from '../design/localShapes';

interface ModeGatewayScreenProps {
  remoteConfig: AppRemoteConfig;
  teacherProfile: LocalTeacherProfile;
  isAuthenticated: boolean;
  userTier: SubscriptionTier;
  isOnline: boolean;
  isRootAdmin: boolean;
  packCount: number;
  totalQuestionCount: number;
  pluginCount: number;
  onEnterTeacherPrep: () => void;
  onEnterIFPGate: () => void;
}

/**
 * Gerbang Awal Pemilihan Mode SapaDidik Play.
 * Menampilkan 2 kartu berdampingan (2 kolom di layar lebar, 1 kolom di HP)
 * dengan bahasa guru SD yang hangat, bebas istilah teknis, dan menghormati White-Label Remote Config.
 */
export const ModeGatewayScreen: React.FC<ModeGatewayScreenProps> = ({
  remoteConfig,
  teacherProfile,
  isAuthenticated,
  userTier,
  isOnline,
  isRootAdmin,
  packCount,
  totalQuestionCount,
  pluginCount,
  onEnterTeacherPrep,
  onEnterIFPGate,
}) => {
  const [logoImgFailed, setLogoImgFailed] = useState(false);

  const brandSvgAsset =
    remoteConfig.logoType === 'svg'
      ? resolveLocalSvgAsset(remoteConfig.logoValue)
      : null;

  return (
    <div
      data-testid="mode-gateway"
      className="flex min-h-dvh flex-col bg-[#F7F6F2] text-[#151B26]"
    >
      {/* Clean Minimal Brand Header */}
      <header className="border-b border-[#DFDCD4] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:h-16 sm:px-6">
          <div
            data-testid="gateway-brand-wordmark"
            className="flex min-w-0 items-center gap-3"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#DFDCD4] bg-[#F7F6F2]">
              {remoteConfig.logoType === 'svg' && brandSvgAsset ? (
                <img
                  src={brandSvgAsset.svgPath}
                  alt=""
                  aria-hidden="true"
                  className="h-6 w-6 object-contain"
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
                  className="h-6 w-6 rounded object-contain"
                />
              ) : (
                <span aria-hidden="true" className="text-xl leading-none">
                  {remoteConfig.logoValue || '🎓'}
                </span>
              )}
            </div>
            <span className="font-display truncate text-lg font-extrabold tracking-tight text-[#151B26] sm:text-xl">
              {remoteConfig.appName}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-3 text-xs font-bold">
            <span
              className={`inline-flex items-center gap-1.5 whitespace-nowrap ${
                isOnline ? 'text-[#0F766E]' : 'text-[#B45309]'
              }`}
            >
              {isOnline ? (
                <Wifi className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span>
                {isOnline ? 'Terhubung · Siap' : 'Siap Tanpa Internet'}
              </span>
            </span>
          </div>
        </div>
      </header>

      {/* Main Centered Gateway Stage */}
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-4 py-5 sm:px-6 md:py-6">
        <div className="space-y-4 md:space-y-5">
          {/* Dynamic Remote Announcement Banner (Cached Offline) */}
          {remoteConfig.announcementEnabled &&
            (remoteConfig.announcementTitle ||
              remoteConfig.announcementMessage) && (
              <section
                data-testid="gateway-announcement-banner"
                className={`flex items-start gap-3 rounded-2xl border px-4 py-3 ${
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
                    <h2 className="line-clamp-1 text-sm font-extrabold">
                      {remoteConfig.announcementTitle}
                    </h2>
                  )}
                  {remoteConfig.announcementMessage && (
                    <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed opacity-95">
                      {remoteConfig.announcementMessage}
                    </p>
                  )}
                </div>
              </section>
            )}

          {/* Editorial Welcome Heading (Honest Guest Mode vs Logged-in Teacher Identity) */}
          <section className="max-w-3xl">
            <p
              data-testid="gateway-identity-line"
              className="text-xs font-semibold leading-relaxed text-[#5F6A7B]"
            >
              {isAuthenticated ? (
                <>
                  {teacherProfile.schoolName} · {teacherProfile.teacherName} ·
                  Paket{' '}
                  <span className="font-bold text-[#1B4FD8] whitespace-nowrap">
                    {TIER_LABELS[userTier]}
                  </span>
                  {isRootAdmin ? ' · Pengelola Aplikasi' : ''}
                </>
              ) : (
                <>
                  <span className="font-bold text-[#0F766E]">
                    Mode Tamu (Uji Coba)
                  </span>{' '}
                  · Belum masuk akun · Siap Dipakai Tanpa Internet
                </>
              )}
            </p>
            <h1 className="font-display mt-1.5 line-clamp-2 text-2xl font-extrabold tracking-tight text-[#151B26] [text-wrap:balance] sm:text-3xl lg:text-[2.2rem] lg:leading-[1.12]">
              {remoteConfig.tagline ||
                'Siapkan Soal & Mulai Mengajar Interaktif'}
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[#3D4756] md:line-clamp-2">
              {remoteConfig.welcomeText ||
                'Susun paket soal dari HP atau laptop Anda, lalu tampilkan ke layar sentuh kelas untuk belajar bersama siswa—tetap lancar meski tanpa internet.'}
            </p>
          </section>

          {/* Two Distinct Mode Selection Cards: Strictly 2 Columns on Tablet/Laptop/IFP (md:grid-cols-2), 1 Column on Mobile */}
          <section
            aria-label="Pilihan mode perangkat"
            data-testid="gateway-mode-grid"
            className="grid grid-cols-1 items-stretch gap-4 md:grid-cols-2 md:gap-5"
          >
            {/* Card 1: Ruang Guru (HP / Laptop) */}
            <article className="flex flex-col justify-between rounded-3xl border border-[#DFDCD4] bg-white p-5 shadow-xs sm:p-6">
              <div>
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#EEF3FF] text-[#1B4FD8]">
                      <BookOpen className="h-6 w-6" aria-hidden="true" />
                    </div>
                    <img
                      src="/assets/svg/star.svg"
                      alt=""
                      aria-hidden="true"
                      className="h-8 w-8 object-contain opacity-90"
                    />
                  </div>
                  <span className="text-xs font-bold text-[#5F6A7B]">
                    HP &amp; Laptop Guru
                  </span>
                </div>

                <h2 className="font-display mt-4 text-xl font-extrabold text-[#151B26] sm:text-2xl">
                  Ruang Guru
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-[#3D4756]">
                  Siapkan paket soal, buat materi baru bersama AI, dan kelola
                  rekaman suara langsung dari perangkat pribadi Anda.
                </p>

                <ul className="mt-4 space-y-2 border-t border-[#EFECE6] pt-4 text-sm font-medium text-[#3D4756]">
                  <li className="flex items-start gap-2.5">
                    <Sparkles
                      className="mt-0.5 h-4 w-4 shrink-0 text-[#1B4FD8]"
                      aria-hidden="true"
                    />
                    <span>
                      Buat soal cepat pakai AI lengkap dengan rumus &amp; gambar
                      edukasi
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <ShieldCheck
                      className="mt-0.5 h-4 w-4 shrink-0 text-[#0F766E]"
                      aria-hidden="true"
                    />
                    <span>
                      Tersimpan aman di perangkat &amp; siap dipakai tanpa
                      internet
                    </span>
                  </li>
                </ul>
              </div>

              <div className="mt-5 pt-1">
                <button
                  type="button"
                  data-testid="gateway-enter-teacher-btn"
                  onClick={onEnterTeacherPrep}
                  className="sdp-pressable inline-flex min-h-[52px] w-full items-center justify-center gap-2.5 rounded-2xl bg-[#1B4FD8] px-6 text-base font-extrabold text-white hover:bg-[#163FB0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B4FD8]"
                >
                  <span>Masuk Ruang Guru</span>
                  <ArrowRight className="h-5 w-5 shrink-0" aria-hidden="true" />
                </button>
              </div>
            </article>

            {/* Card 2: Mulai Mengajar di Layar Kelas (IFP / Proyektor) */}
            <article className="flex flex-col justify-between rounded-3xl border border-[#1E293B] bg-[#0F1B2D] p-5 text-white shadow-xs sm:p-6">
              <div>
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/12 text-[#93C5FD]">
                      <MonitorPlay className="h-6 w-6" aria-hidden="true" />
                    </div>
                    <img
                      src="/assets/svg/clock-3.svg"
                      alt=""
                      aria-hidden="true"
                      className="h-8 w-8 object-contain opacity-95"
                    />
                  </div>
                  <span className="text-xs font-bold text-[#94A3B8]">
                    Papan Interaktif &amp; Proyektor
                  </span>
                </div>

                <h2 className="font-display mt-4 text-xl font-extrabold text-white sm:text-2xl">
                  Mulai Mengajar di Layar Kelas
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-[#CBD5E1]">
                  Tampilkan kode QR &amp; PIN 6 digit besar di papan tulis
                  sekolah untuk memulai permainan belajar bersama siswa.
                </p>

                <ul className="mt-4 space-y-2 border-t border-white/12 pt-4 text-sm font-medium text-[#E2E8F0]">
                  <li className="flex items-start gap-2.5">
                    <QrCode
                      className="mt-0.5 h-4 w-4 shrink-0 text-[#93C5FD]"
                      aria-hidden="true"
                    />
                    <span>
                      Buka kelas tanpa mengetik kata sandi—cukup pindai dari HP
                      Guru
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <ShieldCheck
                      className="mt-0.5 h-4 w-4 shrink-0 text-[#5EEAD4]"
                      aria-hidden="true"
                    />
                    <span>
                      Tombol besar ramah sentuhan anak SD &amp; aman dari salah
                      pencet
                    </span>
                  </li>
                </ul>
              </div>

              <div className="mt-5 pt-1">
                <button
                  type="button"
                  data-testid="gateway-enter-ifp-btn"
                  onClick={onEnterIFPGate}
                  className="sdp-pressable inline-flex min-h-[52px] w-full items-center justify-center gap-2.5 rounded-2xl bg-white px-6 text-base font-extrabold text-[#0F1B2D] hover:bg-[#EEF3FF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  <MonitorPlay
                    className="h-5 w-5 shrink-0 text-[#1B4FD8]"
                    aria-hidden="true"
                  />
                  <span>Mulai Mengajar di Layar Kelas</span>
                </button>
              </div>
            </article>
          </section>

          {/* Quiet Teacher-Friendly Readiness Footer */}
          <footer className="flex flex-col justify-between gap-2 border-t border-[#DFDCD4] pt-3.5 text-xs text-[#5F6A7B] sm:flex-row sm:items-center">
            <p className="font-medium tabular-nums">
              <strong className="text-[#151B26]">
                {packCount} Paket Soal Tersedia
              </strong>{' '}
              ·{' '}
              <strong className="text-[#151B26]">
                {totalQuestionCount} Butir Soal
              </strong>{' '}
              ·{' '}
              <strong className="text-[#151B26]">
                {pluginCount} Game Siap
              </strong>{' '}
              · Siap Dipakai Tanpa Internet
            </p>
            {(remoteConfig.whatsappCsUrl ||
              remoteConfig.communityGroupUrl ||
              remoteConfig.checkoutUrl) && (
              <div className="flex flex-wrap items-center gap-4">
                {remoteConfig.whatsappCsUrl && (
                  <a
                    href={remoteConfig.whatsappCsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-bold text-[#0F766E] hover:underline"
                  >
                    <span>Bantuan WA</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                )}
                {remoteConfig.communityGroupUrl && (
                  <a
                    href={remoteConfig.communityGroupUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-bold text-[#1B4FD8] hover:underline"
                  >
                    <span>Komunitas Guru</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                )}
                {remoteConfig.checkoutUrl && (
                  <a
                    href={remoteConfig.checkoutUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-bold text-[#151B26] hover:underline"
                  >
                    <span>Upgrade Lisensi</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                )}
              </div>
            )}
          </footer>
        </div>
      </main>
    </div>
  );
};
