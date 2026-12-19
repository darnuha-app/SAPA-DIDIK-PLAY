import React, {useRef, useState} from 'react';
import {
  AlertTriangle,
  Palette,
  RotateCcw,
  Save,
  ShieldAlert,
  Sparkles,
  Upload,
} from 'lucide-react';
import {ALL_LOCAL_SVG_ASSETS} from '../../design/localShapes';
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
import {DEFAULT_BLOCK_B_RULES_TEMPLATE} from '../questions/promptBuilder';

interface AdminTabCoreBrandingProps {
  remoteConfig: AppRemoteConfig;
  isOnline: boolean;
  onSaveRemoteConfig: (
    nextConfig: AppRemoteConfig,
  ) => Promise<{ok: boolean; error?: string; savedToServer?: boolean}>;
}

export const AdminTabCoreBranding: React.FC<AdminTabCoreBrandingProps> = ({
  remoteConfig,
  isOnline,
  onSaveRemoteConfig,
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
      text: 'Template Blok B dikembalikan ke default bawaan Blueprint 3.1. Klik Simpan untuk menerapkan.',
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

  return (
    <form
      onSubmit={handleSave}
      className="space-y-6"
      data-testid="admin-tab-core-branding"
    >
      {notice && (
        <div
          role="status"
          data-testid="admin-branding-notice"
          className={`rounded-xl border px-4 py-3 text-xs font-bold ${
            notice.type === 'error'
              ? 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
              : 'border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]'
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* 1. Branding White-Label Light */}
      <section className="rounded-3xl border border-[#DFDCD4] bg-white p-5 shadow-xs md:p-6">
        <div className="flex items-center gap-2.5 border-b border-[#EFECE6] pb-4">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EEF2FF] text-[#1B4FD8]">
            <Palette className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="font-display text-lg font-extrabold text-[#151B26]">
              Branding Aplikasi (White-Label Light)
            </h2>
            <p className="text-xs text-[#475569]">
              Nama aplikasi, tagline, teks sambutan, dan logo otomatis
              disinkronkan &amp; di-cache di IndexedDB untuk mode offline.
            </p>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div>
            <label
              htmlFor="wl-app-name"
              className="block text-xs font-bold text-[#334155]"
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
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[#DFDCD4] bg-[#F7F6F2] px-3 text-sm font-bold text-[#151B26] focus:bg-white"
            />
          </div>

          <div>
            <label
              htmlFor="wl-tagline"
              className="block text-xs font-bold text-[#334155]"
            >
              Tagline / Judul Utama Beranda
            </label>
            <input
              id="wl-tagline"
              data-testid="admin-wl-tagline"
              type="text"
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[#DFDCD4] bg-[#F7F6F2] px-3 text-sm text-[#151B26] focus:bg-white"
            />
          </div>

          <div className="lg:col-span-2">
            <label
              htmlFor="wl-welcome"
              className="block text-xs font-bold text-[#334155]"
            >
              Teks Sambutan Beranda Guru
            </label>
            <textarea
              id="wl-welcome"
              rows={2}
              value={welcomeText}
              onChange={(e) => setWelcomeText(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#DFDCD4] bg-[#F7F6F2] p-3 text-sm text-[#151B26] focus:bg-white"
            />
          </div>

          <div>
            <label
              htmlFor="wl-logo-type"
              className="block text-xs font-bold text-[#334155]"
            >
              Sumber Logo Aplikasi
            </label>
            <select
              id="wl-logo-type"
              value={logoType}
              onChange={(e) =>
                setLogoType(e.target.value as BrandLogoType)
              }
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[#DFDCD4] bg-[#F7F6F2] px-3 text-sm font-bold text-[#151B26] focus:bg-white"
            >
              <option value="emoji">Emoji Ringan</option>
              <option value="svg">SVG Lokal (Offline)</option>
              <option value="url">URL / Unggah Logo (PNG/SVG/WebP ≤ 200 KB)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#334155]">
              Nilai Logo
            </label>
            <div className="mt-1 flex flex-col gap-2 sm:flex-row sm:items-center">
              {logoType === 'svg' ? (
                <select
                  value={logoValue}
                  onChange={(e) => setLogoValue(e.target.value)}
                  className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-[#DFDCD4] bg-[#F7F6F2] px-3 text-sm font-semibold text-[#151B26] focus:bg-white"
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
                  className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-[#DFDCD4] bg-[#F7F6F2] px-3 text-sm text-[#151B26] focus:bg-white"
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
                className="sdp-pressable inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#DFDCD4] bg-[#F7F6F2] px-3 text-xs font-bold text-[#151B26] hover:bg-[#EFECE6] whitespace-nowrap"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {uploadingLogo
                    ? 'Mengunggah...'
                    : `Unggah (≤${Math.round(MAX_BRANDING_LOGO_BYTES / 1024)}KB)`}
                </span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Template Blok B Prompt Builder */}
      <section className="rounded-3xl border border-[#DFDCD4] bg-white p-5 shadow-xs md:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EFECE6] pb-4">
          <div className="flex items-start gap-2.5 min-w-0">
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EEF2FF] text-[#1B4FD8]">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 className="font-display text-lg font-extrabold text-[#151B26]">
                Template Blok B Prompt Builder (Aturan Teknis AI)
              </h2>
              <p className="text-xs text-[#475569]">
                Aturan ini disuntikkan ke Blok B terkunci milik seluruh guru.
                Skema JSON 6 tipe soal tetap dipertahankan otomatis sebagai
                jaring pengaman.
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid="admin-reset-block-b-btn"
            onClick={handleResetBlockB}
            className="sdp-pressable inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#DFDCD4] bg-[#F7F6F2] px-3.5 text-xs font-bold text-[#151B26] hover:bg-[#EFECE6] whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset ke Default Bawaan</span>
          </button>
        </div>

        <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-xs text-[#92400E]">
          <AlertTriangle
            className="mt-0.5 h-4 w-4 shrink-0"
            aria-hidden="true"
          />
          <p>
            <strong>Peringatan Hati-Hati:</strong> Mengubah aturan JSON atau
            double-backslash LaTeX secara tidak tepat dapat membuat output AI
            lebih sering gagal diimpor. Gunakan tombol{' '}
            <strong>Reset ke Default Bawaan</strong> kapan saja untuk kembali
            ke kontrak Blueprint 3.1.
          </p>
        </div>

        <textarea
          rows={9}
          data-testid="admin-block-b-textarea"
          value={blockBText}
          onChange={(e) => {
            setBlockBText(e.target.value);
            setIsCustomBlockB(true);
          }}
          className="mt-3 w-full rounded-2xl border border-[#DFDCD4] bg-[#F7F6F2] p-3.5 font-mono-data text-xs leading-relaxed text-[#151B26] focus:bg-white"
        />
      </section>

      {/* 3. Parameter Keamanan & Guardrails */}
      <section className="rounded-3xl border border-[#DFDCD4] bg-white p-5 shadow-xs md:p-6">
        <div className="flex items-center gap-2.5 border-b border-[#EFECE6] pb-4">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EEF2FF] text-[#1B4FD8]">
            <ShieldAlert className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="font-display text-lg font-extrabold text-[#151B26]">
              Parameter Keamanan (Dengan Guardrails Server &amp; Klien)
            </h2>
            <p className="text-xs text-[#475569]">
              Batas aman dikunci ketat agar aplikasi tidak bisa lumpuh akibat
              salah ketik angka 0 atau ekstrem.
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="guard-grace-days"
              className="block text-xs font-bold text-[#334155]"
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
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[#DFDCD4] bg-[#F7F6F2] px-3 text-sm font-bold text-[#151B26] tabular-nums focus:bg-white"
            />
            <p className="mt-1 text-[11px] text-[#64748B]">
              Default Blueprint 3.1: 14 hari. Nilai 0 atau &gt;30 otomatis
              ditolak.
            </p>
          </div>

          <div>
            <label
              htmlFor="guard-idle-minutes"
              className="block text-xs font-bold text-[#334155]"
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
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[#DFDCD4] bg-[#F7F6F2] px-3 text-sm font-bold text-[#151B26] tabular-nums focus:bg-white"
            />
            <p className="mt-1 text-[11px] text-[#64748B]">
              Default Blueprint 3.1: 120 menit (2 jam). Nilai &lt;15 atau &gt;480
              otomatis ditolak.
            </p>
          </div>
        </div>
      </section>

      <div className="flex justify-end">
        <button
          type="submit"
          data-testid="admin-save-core-branding-btn"
          disabled={saving || !isOnline}
          className="sdp-pressable inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#1B4FD8] px-6 text-sm font-extrabold text-white shadow-xs hover:bg-[#173FB3] disabled:opacity-50 whitespace-nowrap"
        >
          <Save className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{saving ? 'Menyimpan...' : 'Simpan Pengaturan Inti'}</span>
        </button>
      </div>
    </form>
  );
};
