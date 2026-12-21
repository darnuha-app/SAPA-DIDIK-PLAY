import React, {useMemo, useRef, useState} from 'react';
import {
  AlertTriangle,
  Eye,
  Palette,
  RotateCcw,
  Save,
  ShieldAlert,
  Sparkles,
  Upload,
} from 'lucide-react';
import {ALL_LOCAL_SVG_ASSETS, resolveLocalSvgAsset} from '../../design/localShapes';
import type {InspectorState} from '../../shell/InspectorPanel';
import {
  DEFAULT_REMOTE_CONFIG,
  MAX_BRANDING_LOGO_BYTES,
  MAX_IFP_IDLE_MINUTES,
  MAX_OFFLINE_GRACE_DAYS,
  MIN_IFP_IDLE_MINUTES,
  MIN_OFFLINE_GRACE_DAYS,
  validateSecurityGuardrails,
  type AppRemoteConfig,
  type BrandLogoType,
} from '../config/remoteConfig';
import {uploadBrandingLogoAsset} from '../config/remoteConfigService';
import {
  DEFAULT_BLOCK_B_RULES_TEMPLATE,
  PROMPT_CONTRACT_MAINTENANCE_NOTE,
  PROMPT_CONTRACT_VERSION,
} from '../questions/promptBuilder';

interface AdminTabCoreBrandingProps {
  remoteConfig: AppRemoteConfig;
  isOnline: boolean;
  onSaveRemoteConfig: (
    nextConfig: AppRemoteConfig,
  ) => Promise<{ok: boolean; error?: string; savedToServer?: boolean}>;
  onInspect?: (inspector: InspectorState | null, openPanel?: boolean) => void;
}

export const AdminTabCoreBranding: React.FC<AdminTabCoreBrandingProps> = ({
  remoteConfig,
  isOnline,
  onSaveRemoteConfig,
  onInspect,
}) => {
  const [appName, setAppName] = useState(remoteConfig.appName);
  const [tagline, setTagline] = useState(remoteConfig.tagline);
  const [welcomeText, setWelcomeText] = useState(remoteConfig.welcomeText);
  const [logoType, setLogoType] = useState<BrandLogoType>(
    remoteConfig.logoType,
  );
  const [logoValue, setLogoValue] = useState(remoteConfig.logoValue);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  const [blockBText, setBlockBText] = useState(
    remoteConfig.promptBlockBOverride || DEFAULT_BLOCK_B_RULES_TEMPLATE,
  );
  const [isCustomBlockB, setIsCustomBlockB] = useState(
    Boolean(remoteConfig.promptBlockBOverride.trim()),
  );

  const [graceDays, setGraceDays] = useState(
    String(remoteConfig.offlineGraceDays),
  );
  const [idleMinutes, setIdleMinutes] = useState(
    String(remoteConfig.ifpIdleTimeoutMinutes),
  );

  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const handleUploadLogo = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setUploadingLogo(true);
    setNotice(null);
    const res = await uploadBrandingLogoAsset(file);
    setUploadingLogo(false);

    if (!res.ok || !res.url) {
      setNotice({
        type: 'error',
        text: res.error ?? 'Gagal mengunggah logo.',
      });
      return;
    }

    setLogoType('url');
    setLogoValue(res.url);
    setNotice({
      type: 'success',
      text: 'Logo berhasil diunggah. Klik "Simpan Pengaturan Inti" untuk menerapkannya.',
    });
  };

  const handleResetBlockB = () => {
    setBlockBText(DEFAULT_BLOCK_B_RULES_TEMPLATE);
    setIsCustomBlockB(false);
    setNotice({
      type: 'success',
      text: `Template Blok B dikembalikan ke Standar Kontrak Soal ${PROMPT_CONTRACT_VERSION}. Klik Simpan untuk menerapkan.`,
    });
  };

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    setNotice(null);

    const parsedGrace = Number(graceDays);
    const parsedIdle = Number(idleMinutes);

    const guardrailCheck = validateSecurityGuardrails({
      offlineGraceDays: parsedGrace,
      ifpIdleTimeoutMinutes: parsedIdle,
    });

    if (!guardrailCheck.valid) {
      setNotice({
        type: 'error',
        text:
          guardrailCheck.errors.join(' ') ||
          'Parameter keamanan di luar batas aman.',
      });
      return;
    }

    setSaving(true);
    const trimmedBlockB = blockBText.trim();
    const shouldStoreOverride =
      isCustomBlockB &&
      trimmedBlockB.length > 0 &&
      trimmedBlockB !== DEFAULT_BLOCK_B_RULES_TEMPLATE.trim();

    const nextConfig: AppRemoteConfig = {
      ...remoteConfig,
      appName: appName.trim() || DEFAULT_REMOTE_CONFIG.appName,
      tagline: tagline.trim(),
      welcomeText: welcomeText.trim(),
      logoType,
      logoValue: logoValue.trim() || DEFAULT_REMOTE_CONFIG.logoValue,
      promptBlockBOverride: shouldStoreOverride ? trimmedBlockB : '',
      offlineGraceDays: parsedGrace,
      ifpIdleTimeoutMinutes: parsedIdle,
    };

    const res = await onSaveRemoteConfig(nextConfig);
    setSaving(false);

    setNotice({
      type: res.ok ? 'success' : 'error',
      text: res.ok
        ? res.savedToServer
          ? 'Branding White-Label, Blok B, dan parameter keamanan tersimpan ke server & cache offline.'
          : 'Pengaturan Inti & Branding tersimpan ke cache lokal (mode preview).'
        : (res.error ?? 'Gagal menyimpan Pengaturan Inti.'),
    });
  };

  const previewSvg = useMemo(
    () => (logoType === 'svg' ? resolveLocalSvgAsset(logoValue) : null),
    [logoType, logoValue],
  );

  const openBrandingPreview = () => {
    onInspect?.(
      {
        title: 'Pratinjau White-Label',
        subtitle: 'Tampilan Sidebar & Beranda Guru',
        content: (
          <div className="space-y-4">
            <div className="rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] p-4">
              <div className="flex items-center gap-2">
                {logoType === 'svg' && previewSvg ? (
                  <img
                    src={previewSvg.svgPath}
                    alt=""
                    aria-hidden="true"
                    className="h-6 w-6 object-contain"
                  />
                ) : logoType === 'url' && logoValue ? (
                  <img
                    src={logoValue}
                    alt=""
                    aria-hidden="true"
                    referrerPolicy="no-referrer"
                    className="h-6 w-6 rounded object-contain"
                  />
                ) : (
                  <span className="text-lg leading-none">
                    {logoValue || '🎓'}
                  </span>
                )}
                <span className="font-display text-base font-extrabold text-[#151B26]">
                  {appName || DEFAULT_REMOTE_CONFIG.appName}
                </span>
              </div>
              <p className="font-display mt-3 text-sm font-extrabold text-[#151B26]">
                {tagline || 'Siapkan Soal & Mulai Mengajar Interaktif'}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#5F6A7B]">
                {welcomeText ||
                  'Buat paket soal dalam hitungan menit, rekam suara guru, lalu tampilkan langsung di papan tulis interaktif.'}
              </p>
            </div>

            <dl className="divide-y divide-[#EFECE6] rounded-xl border border-[#DFDCD4] bg-white text-xs">
              <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
                <dt className="text-[#5F6A7B]">Offline Grace</dt>
                <dd className="font-bold text-[#151B26] tabular-nums">
                  {graceDays} hari
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
                <dt className="text-[#5F6A7B]">IFP Idle Logout</dt>
                <dd className="font-bold text-[#151B26] tabular-nums">
                  {idleMinutes} menit
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
                <dt className="text-[#5F6A7B]">Blok B Prompt</dt>
                <dd className="font-bold text-[#1B4FD8]">
                  {isCustomBlockB
                    ? `Override (${PROMPT_CONTRACT_VERSION})`
                    : `Standar ${PROMPT_CONTRACT_VERSION}`}
                </dd>
              </div>
            </dl>
          </div>
        ),
      },
      true,
    );
  };

  return (
    <form
      onSubmit={handleSave}
      className="space-y-4"
      data-testid="admin-tab-core-branding"
    >
      {notice && (
        <div
          role="status"
          data-testid="admin-branding-notice"
          className={`rounded-xl border px-3.5 py-2.5 text-xs font-bold ${
            notice.type === 'error'
              ? 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
              : 'border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]'
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* 1. Branding White-Label Light */}
      <section className="rounded-2xl border border-[#DFDCD4] bg-white p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFECE6] pb-3">
          <div className="flex items-center gap-2">
            <Palette className="h-4 w-4 text-[#1B4FD8]" aria-hidden="true" />
            <h2 className="font-display text-sm font-extrabold text-[#151B26]">
              Merek &amp; Identitas Aplikasi
            </h2>
          </div>

          <button
            type="button"
            onClick={openBrandingPreview}
            className="sdp-pressable inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#C7D7FE] bg-[#EEF3FF] px-3 text-xs font-bold text-[#1B4FD8] hover:bg-[#1B4FD8] hover:text-white"
          >
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Pratinjau Merek</span>
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3.5 lg:grid-cols-2">
          <div>
            <label
              htmlFor="wl-app-name"
              className="block text-xs font-bold text-[#3D4756]"
            >
              Nama Aplikasi
            </label>
            <input
              id="wl-app-name"
              data-testid="admin-wl-app-name"
              type="text"
              value={appName}
              onChange={(e) => setAppName(e.target.value)}
              placeholder="SapaDidik Play"
              className="mt-1 min-h-[40px] w-full rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-3 text-sm font-bold text-[#151B26] focus:bg-white"
            />
          </div>

          <div>
            <label
              htmlFor="wl-tagline"
              className="block text-xs font-bold text-[#3D4756]"
            >
              Tagline / Judul Utama Beranda
            </label>
            <input
              id="wl-tagline"
              data-testid="admin-wl-tagline"
              type="text"
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              className="mt-1 min-h-[40px] w-full rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-3 text-sm text-[#151B26] focus:bg-white"
            />
          </div>

          <div className="lg:col-span-2">
            <label
              htmlFor="wl-welcome"
              className="block text-xs font-bold text-[#3D4756]"
            >
              Teks Sambutan Beranda Guru
            </label>
            <textarea
              id="wl-welcome"
              rows={2}
              value={welcomeText}
              onChange={(e) => setWelcomeText(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] p-2.5 text-sm text-[#151B26] focus:bg-white"
            />
          </div>

          <div>
            <label
              htmlFor="wl-logo-type"
              className="block text-xs font-bold text-[#3D4756]"
            >
              Sumber Logo Aplikasi
            </label>
            <select
              id="wl-logo-type"
              value={logoType}
              onChange={(e) => setLogoType(e.target.value as BrandLogoType)}
              className="mt-1 min-h-[40px] w-full rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-3 text-xs font-bold text-[#151B26] focus:bg-white"
            >
              <option value="emoji">Emoji Ringan</option>
              <option value="svg">SVG Lokal (Offline)</option>
              <option value="url">
                URL / Unggah Logo (PNG/SVG/WebP ≤ 200 KB)
              </option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#3D4756]">
              Nilai Logo
            </label>
            <div className="mt-1 flex flex-col gap-2 sm:flex-row sm:items-center">
              {logoType === 'svg' ? (
                <select
                  value={logoValue}
                  onChange={(e) => setLogoValue(e.target.value)}
                  className="min-h-[40px] min-w-0 flex-1 rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-3 text-xs font-semibold text-[#151B26] focus:bg-white"
                >
                  {ALL_LOCAL_SVG_ASSETS.map((asset) => (
                    <option key={asset.id} value={asset.id}>
                      {asset.name} ({asset.id})
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  value={logoValue}
                  onChange={(e) => setLogoValue(e.target.value)}
                  placeholder={logoType === 'emoji' ? '🎓' : 'https://...'}
                  className="min-h-[40px] min-w-0 flex-1 rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-3 text-xs text-[#151B26] focus:bg-white"
                />
              )}

              <input
                ref={logoInputRef}
                type="file"
                accept="image/png,image/svg+xml,image/webp,.png,.svg,.webp"
                onChange={(e) => void handleUploadLogo(e)}
                className="hidden"
              />
              <button
                type="button"
                disabled={uploadingLogo}
                onClick={() => logoInputRef.current?.click()}
                className="sdp-pressable inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-3 text-xs font-bold text-[#151B26] hover:bg-[#EFECE6] whitespace-nowrap"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {uploadingLogo
                    ? 'Unggah...'
                    : `Unggah (≤${Math.round(MAX_BRANDING_LOGO_BYTES / 1024)}KB)`}
                </span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Security Guardrails + Blok B Prompt Builder */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <section className="rounded-2xl border border-[#DFDCD4] bg-white p-4 sm:p-5 xl:col-span-5">
          <div className="flex items-center gap-2 border-b border-[#EFECE6] pb-3">
            <ShieldAlert
              className="h-4 w-4 text-[#1B4FD8]"
              aria-hidden="true"
            />
            <h2 className="font-display text-sm font-extrabold text-[#151B26]">
              Parameter Keamanan (Guardrails)
            </h2>
          </div>

          <div className="mt-3.5 space-y-3.5">
            <div>
              <label
                htmlFor="guard-grace-days"
                className="block text-xs font-bold text-[#3D4756]"
              >
                Durasi Offline Grace Period ({MIN_OFFLINE_GRACE_DAYS}–
                {MAX_OFFLINE_GRACE_DAYS} Hari)
              </label>
              <input
                id="guard-grace-days"
                data-testid="admin-grace-days-input"
                type="number"
                value={graceDays}
                onChange={(e) => setGraceDays(e.target.value)}
                className="mt-1 min-h-[40px] w-full rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-3 text-sm font-bold text-[#151B26] tabular-nums focus:bg-white"
              />
              <p className="mt-1 text-[11px] text-[#5F6A7B]">
                Default: 14 hari. Nilai 0 atau &gt;30 otomatis ditolak.
              </p>
            </div>

            <div>
              <label
                htmlFor="guard-idle-minutes"
                className="block text-xs font-bold text-[#3D4756]"
              >
                Auto-Logout Idle Layar IFP ({MIN_IFP_IDLE_MINUTES}–
                {MAX_IFP_IDLE_MINUTES} Menit)
              </label>
              <input
                id="guard-idle-minutes"
                data-testid="admin-idle-minutes-input"
                type="number"
                value={idleMinutes}
                onChange={(e) => setIdleMinutes(e.target.value)}
                className="mt-1 min-h-[40px] w-full rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-3 text-sm font-bold text-[#151B26] tabular-nums focus:bg-white"
              />
              <p className="mt-1 text-[11px] text-[#5F6A7B]">
                Default: 120 menit (2 jam). Nilai &lt;15 atau &gt;480 ditolak.
              </p>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-[#DFDCD4] bg-white p-4 sm:p-5 xl:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFECE6] pb-3">
            <div className="flex flex-wrap items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#1B4FD8]" aria-hidden="true" />
              <h2 className="font-display text-sm font-extrabold text-[#151B26]">
                Template Blok B Prompt Builder
              </h2>
              <span className="rounded-md border border-[#C7D7FE] bg-[#EEF3FF] px-2 py-0.5 text-[10px] font-extrabold text-[#1B4FD8]">
                Kontrak Soal {PROMPT_CONTRACT_VERSION}
                {isCustomBlockB ? ' · Override' : ' · Standar'}
              </span>
            </div>

            <button
              type="button"
              data-testid="admin-reset-block-b-btn"
              onClick={handleResetBlockB}
              className="sdp-pressable inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#DFDCD4] bg-[#F9F8F5] px-3 text-xs font-bold text-[#151B26] hover:bg-[#EFECE6] whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset ke Standar {PROMPT_CONTRACT_VERSION}</span>
            </button>
          </div>

          <div className="mt-3 flex items-start gap-2 rounded-xl border border-[#FDE68A] bg-[#FEF7E6] px-3 py-2 text-[11px] text-[#92400E]">
            <AlertTriangle
              className="mt-0.5 h-3.5 w-3.5 shrink-0"
              aria-hidden="true"
            />
            <div className="space-y-1">
              <p>
                <strong>Hati-hati:</strong> Mengubah kontrak JSON / LaTeX secara
                keliru dapat membuat hasil AI gagal diimpor. Gunakan tombol
                Reset ke Standar {PROMPT_CONTRACT_VERSION} kapan saja.
              </p>
              <p className="text-[#78350F]">{PROMPT_CONTRACT_MAINTENANCE_NOTE}</p>
            </div>
          </div>

          <textarea
            rows={7}
            data-testid="admin-block-b-textarea"
            value={blockBText}
            onChange={(e) => {
              setBlockBText(e.target.value);
              setIsCustomBlockB(true);
            }}
            className="mt-2.5 w-full rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] p-3 font-mono-data text-xs leading-relaxed text-[#151B26] focus:bg-white"
          />
        </section>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          data-testid="admin-save-core-branding-btn"
          disabled={saving || !isOnline}
          className="sdp-pressable inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#1B4FD8] px-5 text-xs font-extrabold text-white hover:bg-[#163FB0] disabled:opacity-50 whitespace-nowrap"
        >
          <Save className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{saving ? 'Menyimpan...' : 'Simpan Pengaturan Inti'}</span>
        </button>
      </div>
    </form>
  );
};
