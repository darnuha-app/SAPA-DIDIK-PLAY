import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  Ban,
  Check,
  Copy,
  Download,
  HardDrive,
  KeyRound,
  MonitorOff,
  RefreshCw,
  RotateCcw,
  Search,
  Sparkles,
  Users,
} from 'lucide-react';
import {
  TIER_LABELS,
  type SubscriptionTier,
} from '../config/tierLogic';
import {
  buildLicenseCodesCsv,
  computeStorageMeter,
  formatCodesForWhatsApp,
  getPresetDurationDays,
  type AdminLicenseCodeRecord,
  type LicenseCodeStatus,
  type LicensePlanType,
  type PaidLicenseTier,
} from './adminLogic';
import {
  fetchAdminDashboardSummary,
  fetchAdminLicenseCodes,
  fetchAdminTeachers,
  forceRevokeAdminIfpSession,
  generateAdminLicenseCodes,
  resetAdminTeacherDevices,
  revokeAdminLicenseCode,
  updateAdminTeacherLicense,
  type AdminDashboardSummary,
  type AdminTeacherRecord,
} from './adminService';

interface AdminTabDailyCSProps {
  isOnline: boolean;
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

async function copyTextSafe(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const temp = document.createElement('textarea');
    temp.value = text;
    temp.setAttribute('readonly', 'true');
    temp.style.position = 'fixed';
    temp.style.opacity = '0';
    document.body.appendChild(temp);
    temp.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(temp);
    return ok;
  } catch {
    return false;
  }
}

export const AdminTabDailyCS: React.FC<AdminTabDailyCSProps> = ({isOnline}) => {
  const [summary, setSummary] = useState<AdminDashboardSummary | null>(null);
  const [codes, setCodes] = useState<AdminLicenseCodeRecord[]>([]);
  const [teachers, setTeachers] = useState<AdminTeacherRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // License Generator form state
  const [genCount, setGenCount] = useState(5);
  const [genTier, setGenTier] = useState<PaidLicenseTier>('pro');
  const [genPlanType, setGenPlanType] = useState<LicensePlanType>('semester');
  const [genDurationDays, setGenDurationDays] = useState(180);
  const [genBatchLabel, setGenBatchLabel] = useState('');
  const [genBusy, setGenBusy] = useState(false);
  const [lastBatchCodes, setLastBatchCodes] = useState<
    AdminLicenseCodeRecord[]
  >([]);
  const [copiedWa, setCopiedWa] = useState(false);

  // License list filters
  const [codeStatusFilter, setCodeStatusFilter] = useState<
    LicenseCodeStatus | 'ALL'
  >('ALL');
  const [codeTierFilter, setCodeTierFilter] = useState<PaidLicenseTier | 'ALL'>(
    'ALL',
  );
  const [codeSearch, setCodeSearch] = useState('');

  // Teacher CS state
  const [teacherSearch, setTeacherSearch] = useState('');
  const [editingTeacherId, setEditingTeacherId] = useState<string | null>(null);
  const [editTier, setEditTier] = useState<SubscriptionTier>('pro');
  const [editDays, setEditDays] = useState(180);
  const [busyActionId, setBusyActionId] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    const [sumRes, codeRes, teacherRes] = await Promise.all([
      fetchAdminDashboardSummary(),
      fetchAdminLicenseCodes({
        status: codeStatusFilter,
        tier: codeTierFilter,
        search: codeSearch,
      }),
      fetchAdminTeachers(teacherSearch),
    ]);

    if (sumRes.ok && sumRes.data) setSummary(sumRes.data);
    if (codeRes.ok && codeRes.codes) setCodes(codeRes.codes);
    if (teacherRes.ok && teacherRes.teachers) setTeachers(teacherRes.teachers);

    const firstError =
      (!sumRes.ok && sumRes.error) ||
      (!codeRes.ok && codeRes.error) ||
      (!teacherRes.ok && teacherRes.error);
    if (firstError) {
      setNotice({type: 'error', text: firstError});
    }
    setLoading(false);
  }, [codeStatusFilter, codeTierFilter, codeSearch, teacherSearch]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const storageMeter = useMemo(
    () =>
      computeStorageMeter(
        summary?.audioStorageBytes ?? 0,
        summary?.audioQuotaBytes ?? 1073741824,
      ),
    [summary],
  );

  const handlePlanTypeChange = (nextType: LicensePlanType) => {
    setGenPlanType(nextType);
    if (nextType !== 'custom') {
      setGenDurationDays(getPresetDurationDays(nextType));
    }
  };

  const handleGenerateCodes = async (event: React.FormEvent) => {
    event.preventDefault();
    setGenBusy(true);
    setNotice(null);

    const planLabel = `${TIER_LABELS[genTier]} · ${genDurationDays} Hari`;
    const res = await generateAdminLicenseCodes({
      count: genCount,
      tier: genTier,
      planType: genPlanType,
      planLabel,
      durationDays: genDurationDays,
      batchLabel: genBatchLabel,
    });

    setGenBusy(false);
    if (!res.ok || !res.codes) {
      setNotice({
        type: 'error',
        text: res.error ?? 'Gagal membuat kode lisensi.',
      });
      return;
    }

    setLastBatchCodes(res.codes);
    setNotice({
      type: 'success',
      text: `${res.codes.length} kode lisensi ${TIER_LABELS[genTier]} berhasil dibuat dan siap dibagikan.`,
    });
    await loadAll();
  };

  const handleCopyWhatsApp = async (targetList: AdminLicenseCodeRecord[]) => {
    const text = formatCodesForWhatsApp(targetList);
    if (!text) return;
    const ok = await copyTextSafe(text);
    if (ok) {
      setCopiedWa(true);
      window.setTimeout(() => setCopiedWa(false), 2400);
    }
  };

  const handleExportCsv = (targetList: AdminLicenseCodeRecord[]) => {
    if (targetList.length === 0) return;
    const csv = buildLicenseCodesCsv(targetList);
    const blob = new Blob([csv], {type: 'text/csv;charset=utf-8'});
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `sapadidik-lisensi-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  };

  const handleRevokeCode = async (codeId: string) => {
    setBusyActionId(codeId);
    const res = await revokeAdminLicenseCode(codeId);
    setBusyActionId(null);
    setNotice({
      type: res.ok ? 'success' : 'error',
      text: res.ok
        ? (res.message ?? 'Kode dicabut.')
        : (res.error ?? 'Gagal mencabut kode.'),
    });
    if (res.ok) await loadAll();
  };

  const handleResetDevices = async (teacherId: string) => {
    setBusyActionId(`reset-${teacherId}`);
    const res = await resetAdminTeacherDevices(teacherId);
    setBusyActionId(null);
    setNotice({
      type: res.ok ? 'success' : 'error',
      text: res.ok
        ? (res.message ?? 'Slot perangkat direset.')
        : (res.error ?? 'Gagal mereset perangkat.'),
    });
    if (res.ok) await loadAll();
  };

  const handleForceRevokeIfp = async (teacherId: string) => {
    setBusyActionId(`ifp-${teacherId}`);
    const res = await forceRevokeAdminIfpSession(teacherId);
    setBusyActionId(null);
    setNotice({
      type: res.ok ? 'success' : 'error',
      text: res.ok
        ? (res.message ?? 'Sesi IFP diputus.')
        : (res.error ?? 'Gagal memutus sesi IFP.'),
    });
    if (res.ok) await loadAll();
  };

  const handleSaveTeacherLicense = async (teacherId: string) => {
    setBusyActionId(`lic-${teacherId}`);
    const expiresIso =
      editTier === 'free'
        ? null
        : new Date(
            Date.now() + Math.max(1, editDays) * 24 * 60 * 60 * 1000,
          ).toISOString();
    const res = await updateAdminTeacherLicense({
      teacherId,
      tier: editTier,
      expiresAtIso: expiresIso,
      planCode: `admin_${editTier}_${editDays}d`,
    });
    setBusyActionId(null);
    setEditingTeacherId(null);
    setNotice({
      type: res.ok ? 'success' : 'error',
      text: res.ok
        ? (res.message ?? 'Lisensi guru diperbarui.')
        : (res.error ?? 'Gagal memperbarui lisensi guru.'),
    });
    if (res.ok) await loadAll();
  };

  return (
    <div className="space-y-6" data-testid="admin-tab-daily-cs">
      {notice && (
        <div
          role="status"
          data-testid="admin-daily-notice"
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs font-bold ${
            notice.type === 'error'
              ? 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
              : 'border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]'
          }`}
        >
          <span>{notice.text}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="shrink-0 underline"
          >
            Tutup
          </button>
        </div>
      )}

      {/* 1. Radar Ringkas & Kuota Storage Audio */}
      <section className="rounded-3xl border border-[#DFDCD4] bg-white p-5 shadow-xs md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFECE6] pb-4">
          <div className="min-w-0">
            <h2 className="font-display text-lg font-extrabold text-[#151B26]">
              Radar Operasional &amp; Kuota Storage Audio
            </h2>
            <p className="text-xs text-[#475569]">
              Ringkasan pengguna aktif per tier, stok kode lisensi, sesi IFP
              aktif, dan pemakaian bucket audio terhadap batas 1 GB Free Tier.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadAll()}
            disabled={loading}
            className="sdp-pressable inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-xl border border-[#DFDCD4] bg-[#F7F6F2] px-3.5 text-xs font-bold text-[#151B26] hover:bg-[#EFECE6] whitespace-nowrap"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Segarkan Data</span>
          </button>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-[#DFDCD4] bg-[#F7F6F2] p-4">
            <p className="text-xs font-bold text-[#475569]">Total Akun Guru</p>
            <p
              data-testid="admin-kpi-teachers"
              className="font-display mt-1.5 text-2xl font-extrabold text-[#151B26] tabular-nums"
            >
              {summary?.totalTeachers ?? 0}
            </p>
            <p className="mt-1 text-[11px] font-medium text-[#475569] tabular-nums">
              Dasar {summary?.tierCounts.free ?? 0} · Plus{' '}
              {summary?.tierCounts.plus ?? 0} · Pro{' '}
              {summary?.tierCounts.pro ?? 0} · Platinum{' '}
              {summary?.tierCounts.platinum ?? 0}
            </p>
          </div>

          <div className="rounded-2xl border border-[#DFDCD4] bg-[#F7F6F2] p-4">
            <p className="text-xs font-bold text-[#475569]">
              Stok Kode Belum Dipakai
            </p>
            <p
              data-testid="admin-kpi-unused-codes"
              className="font-display mt-1.5 text-2xl font-extrabold text-[#1B4FD8] tabular-nums"
            >
              {summary?.unusedCodes ?? 0}
            </p>
            <p className="mt-1 text-[11px] font-medium text-[#475569]">
              Siap kirim via WA / Mayar / Lynk.id
            </p>
          </div>

          <div className="rounded-2xl border border-[#DFDCD4] bg-[#F7F6F2] p-4">
            <p className="text-xs font-bold text-[#475569]">
              Layar Mengajar IFP Aktif
            </p>
            <p className="font-display mt-1.5 text-2xl font-extrabold text-[#0F766E] tabular-nums">
              {summary?.activeIfpSessions ?? 0}
            </p>
            <p className="mt-1 text-[11px] font-medium text-[#475569]">
              Sesi kelas terhubung saat ini
            </p>
          </div>

          <div
            data-testid="admin-storage-meter"
            className="rounded-2xl border border-[#DFDCD4] bg-[#F7F6F2] p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="flex items-center gap-1.5 text-xs font-bold text-[#475569]">
                <HardDrive className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Storage Audio</span>
              </p>
              <span
                className={`text-xs font-extrabold tabular-nums ${
                  storageMeter.status === 'critical'
                    ? 'text-[#B91C1C]'
                    : storageMeter.status === 'warning'
                      ? 'text-[#B45309]'
                      : 'text-[#0F766E]'
                }`}
              >
                {storageMeter.percent}%
              </span>
            </div>
            <p className="font-display mt-1.5 text-lg font-extrabold text-[#151B26] tabular-nums">
              {storageMeter.usedMB} MB{' '}
              <span className="text-xs font-semibold text-[#64748B]">
                / {storageMeter.quotaMB} MB
              </span>
            </p>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#DFDCD4]">
              <div
                className={`h-full rounded-full transition-all ${
                  storageMeter.status === 'critical'
                    ? 'bg-[#B91C1C]'
                    : storageMeter.status === 'warning'
                      ? 'bg-[#B45309]'
                      : 'bg-[#1B4FD8]'
                }`}
                style={{width: `${Math.max(2, storageMeter.percent)}%`}}
              />
            </div>
            <p className="mt-1.5 text-[11px] text-[#475569] tabular-nums">
              {summary?.audioFileCount ?? 0} berkas · Ambang R2: 85%
            </p>
          </div>
        </div>
      </section>

      {/* 2. Pabrik Kode Lisensi (Multi-Tier Batch Generator + WA Copy + CSV Export) */}
      <section className="rounded-3xl border border-[#DFDCD4] bg-white p-5 shadow-xs md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFECE6] pb-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EEF2FF] text-[#1B4FD8]">
              <KeyRound className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 className="font-display text-lg font-extrabold text-[#151B26]">
                Pabrik Kode Lisensi (Single &amp; Batch)
              </h2>
              <p className="text-xs text-[#475569]">
                Buat kode <code className="font-mono-data">SPD-XXXX-XXXX</code>{' '}
                berjenjang, salin untuk WhatsApp, atau ekspor CSV Mayar/Lynk.id.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="admin-copy-wa-codes-btn"
              onClick={() =>
                void handleCopyWhatsApp(
                  lastBatchCodes.length > 0
                    ? lastBatchCodes
                    : codes.filter((c) => c.status === 'unused'),
                )
              }
              className="sdp-pressable inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#DFDCD4] bg-[#F7F6F2] px-3.5 text-xs font-bold text-[#151B26] hover:bg-[#EFECE6] whitespace-nowrap"
            >
              {copiedWa ? (
                <Check className="h-3.5 w-3.5 text-[#0F766E]" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-[#1B4FD8]" aria-hidden="true" />
              )}
              <span>{copiedWa ? 'Tersalin!' : 'Salin Daftar WA'}</span>
            </button>

            <button
              type="button"
              data-testid="admin-export-csv-codes-btn"
              onClick={() =>
                handleExportCsv(
                  lastBatchCodes.length > 0 ? lastBatchCodes : codes,
                )
              }
              className="sdp-pressable inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#99F6E4] bg-[#F0FDFA] px-3.5 text-xs font-bold text-[#0F766E] hover:bg-[#CCFBF1] whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Ekspor CSV (Mayar/Lynk.id)</span>
            </button>
          </div>
        </div>

        <form
          onSubmit={handleGenerateCodes}
          className="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3"
        >
          <div>
            <label
              htmlFor="gen-count"
              className="block text-xs font-bold text-[#334155]"
            >
              Jumlah Kode (1–200)
            </label>
            <input
              id="gen-count"
              data-testid="admin-gen-count"
              type="number"
              min={1}
              max={200}
              value={genCount}
              onChange={(e) =>
                setGenCount(Math.max(1, Math.min(200, Number(e.target.value) || 1)))
              }
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[#DFDCD4] bg-[#F7F6F2] px-3 text-sm font-bold text-[#151B26] tabular-nums focus:bg-white"
            />
          </div>

          <div>
            <label
              htmlFor="gen-tier"
              className="block text-xs font-bold text-[#334155]"
            >
              Tier Paket
            </label>
            <select
              id="gen-tier"
              data-testid="admin-gen-tier"
              value={genTier}
              onChange={(e) => setGenTier(e.target.value as PaidLicenseTier)}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[#DFDCD4] bg-[#F7F6F2] px-3 text-sm font-bold text-[#151B26] focus:bg-white"
            >
              <option value="plus">Plus</option>
              <option value="pro">Pro</option>
              <option value="platinum">Platinum</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="gen-plan-type"
              className="block text-xs font-bold text-[#334155]"
            >
              Preset Durasi
            </label>
            <select
              id="gen-plan-type"
              value={genPlanType}
              onChange={(e) =>
                handlePlanTypeChange(e.target.value as LicensePlanType)
              }
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[#DFDCD4] bg-[#F7F6F2] px-3 text-sm font-bold text-[#151B26] focus:bg-white"
            >
              <option value="trial">Trial (14 Hari)</option>
              <option value="semester">Semester (180 Hari)</option>
              <option value="annual">Tahunan (365 Hari)</option>
              <option value="custom">Kustom</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="gen-duration-days"
              className="block text-xs font-bold text-[#334155]"
            >
              Masa Aktif (Hari)
            </label>
            <input
              id="gen-duration-days"
              type="number"
              min={1}
              max={3650}
              value={genDurationDays}
              onChange={(e) =>
                setGenDurationDays(Math.max(1, Number(e.target.value) || 1))
              }
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[#DFDCD4] bg-[#F7F6F2] px-3 text-sm font-bold text-[#151B26] tabular-nums focus:bg-white"
            />
          </div>

          <div>
            <label
              htmlFor="gen-batch-label"
              className="block text-xs font-bold text-[#334155]"
            >
              Catatan Batch
            </label>
            <input
              id="gen-batch-label"
              data-testid="admin-gen-batch-label"
              type="text"
              value={genBatchLabel}
              onChange={(e) => setGenBatchLabel(e.target.value)}
              placeholder="Misal: Promo Mei"
              className="mt-1 min-h-[44px] w-full rounded-xl border border-[#DFDCD4] bg-[#F7F6F2] px-3 text-sm text-[#151B26] focus:bg-white"
            />
          </div>

          <div className="flex items-end">
            <button
              type="submit"
              data-testid="admin-generate-codes-btn"
              disabled={genBusy || !isOnline}
              className="sdp-pressable inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#1B4FD8] px-4 text-xs font-extrabold text-white shadow-xs hover:bg-[#173FB3] disabled:opacity-50 whitespace-nowrap"
            >
              <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{genBusy ? 'Membuat...' : 'Generate Kode'}</span>
            </button>
          </div>
        </form>

        {/* Filter & Table Kode Lisensi */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#EFECE6] pt-4">
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <div className="relative w-full sm:w-56">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
                aria-hidden="true"
              />
              <input
                type="text"
                value={codeSearch}
                onChange={(e) => setCodeSearch(e.target.value)}
                placeholder="Cari kode / batch / email..."
                aria-label="Cari kode lisensi"
                className="min-h-[42px] w-full rounded-xl border border-[#DFDCD4] bg-[#F7F6F2] pl-9 pr-3 text-xs font-medium text-[#151B26] focus:bg-white"
              />
            </div>

            <select
              aria-label="Filter status kode"
              value={codeStatusFilter}
              onChange={(e) =>
                setCodeStatusFilter(e.target.value as LicenseCodeStatus | 'ALL')
              }
              className="min-h-[42px] flex-1 rounded-xl border border-[#DFDCD4] bg-[#F7F6F2] px-3 text-xs font-bold text-[#151B26] sm:flex-none"
            >
              <option value="ALL">Semua Status</option>
              <option value="unused">Belum Dipakai</option>
              <option value="claimed">Sudah Diklaim</option>
              <option value="revoked">Dicabut</option>
            </select>

            <select
              aria-label="Filter tier kode"
              value={codeTierFilter}
              onChange={(e) =>
                setCodeTierFilter(e.target.value as PaidLicenseTier | 'ALL')
              }
              className="min-h-[42px] flex-1 rounded-xl border border-[#DFDCD4] bg-[#F7F6F2] px-3 text-xs font-bold text-[#151B26] sm:flex-none"
            >
              <option value="ALL">Semua Tier</option>
              <option value="plus">Plus</option>
              <option value="pro">Pro</option>
              <option value="platinum">Platinum</option>
            </select>
          </div>

          <p className="text-xs font-semibold text-[#475569] tabular-nums">
            Menampilkan {codes.length} kode
          </p>
        </div>

        <div className="mt-3 max-w-full overflow-x-auto rounded-2xl border border-[#EFECE6]">
          <table className="w-full min-w-[640px] border-collapse text-left text-xs">
            <thead className="bg-[#F7F6F2]">
              <tr className="border-b border-[#EFECE6] text-[#475569]">
                <th className="px-3.5 py-3 font-bold">Kode</th>
                <th className="px-3.5 py-3 font-bold">Tier &amp; Durasi</th>
                <th className="px-3.5 py-3 font-bold">Batch</th>
                <th className="px-3.5 py-3 font-bold">Status / Pemilik</th>
                <th className="px-3.5 py-3 text-right font-bold">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFECE6] bg-white">
              {codes.slice(0, 30).map((item) => (
                <tr
                  key={item.id}
                  data-testid={`license-row-${item.code}`}
                  className="hover:bg-[#F7F6F2]/70"
                >
                  <td className="px-3.5 py-2.5 font-mono-data font-bold text-[#151B26]">
                    {item.code}
                  </td>
                  <td className="px-3.5 py-2.5 font-semibold text-[#334155] tabular-nums">
                    {TIER_LABELS[item.license_tier]} · {item.duration_days} hari
                  </td>
                  <td className="px-3.5 py-2.5 text-[#475569]">
                    {item.batch_label || '—'}
                  </td>
                  <td className="px-3.5 py-2.5">
                    {item.status === 'unused' ? (
                      <span className="font-bold text-[#0F766E]">
                        Belum Dipakai
                      </span>
                    ) : item.status === 'claimed' ? (
                      <span className="text-[#1B4FD8]">
                        Diklaim · {item.claimed_by_name || item.claimed_by_email}
                      </span>
                    ) : (
                      <span className="font-semibold text-[#B91C1C]">
                        Dicabut
                      </span>
                    )}
                  </td>
                  <td className="px-3.5 py-2.5 text-right">
                    {item.status === 'unused' ? (
                      <button
                        type="button"
                        disabled={busyActionId === item.id}
                        onClick={() => void handleRevokeCode(item.id)}
                        className="sdp-pressable inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#FECACA] bg-white px-2.5 text-xs font-bold text-[#B91C1C] hover:bg-[#FEF2F2] whitespace-nowrap"
                      >
                        <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Cabut</span>
                      </button>
                    ) : (
                      <span className="text-[#94A3B8]">—</span>
                    )}
                  </td>
                </tr>
              ))}
              {codes.length === 0 && (
                <tr>
                  <td
                    colSpan={5}
                    className="py-6 text-center font-semibold text-[#64748B]"
                  >
                    Tidak ada kode lisensi yang cocok dengan filter ini.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* 3. CS & Manajemen Guru */}
      <section className="rounded-3xl border border-[#DFDCD4] bg-white p-5 shadow-xs md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFECE6] pb-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EEF2FF] text-[#1B4FD8]">
              <Users className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 className="font-display text-lg font-extrabold text-[#151B26]">
                CS &amp; Manajemen Akun Guru
              </h2>
              <p className="text-xs text-[#475569]">
                Bantu guru reset slot HP/Laptop saat ganti perangkat, ubah
                tier/masa aktif manual, atau putus paksa sesi IFP yang tertinggal.
              </p>
            </div>
          </div>

          <div className="relative w-full sm:w-72">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
              aria-hidden="true"
            />
            <input
              type="text"
              data-testid="admin-teacher-search"
              value={teacherSearch}
              onChange={(e) => setTeacherSearch(e.target.value)}
              placeholder="Cari nama guru, email, atau sekolah..."
              aria-label="Cari akun guru"
              className="min-h-[44px] w-full rounded-xl border border-[#DFDCD4] bg-[#F7F6F2] pl-9 pr-3 text-xs font-medium text-[#151B26] focus:bg-white"
            />
          </div>
        </div>

        <div className="mt-4 space-y-3">
          {teachers.map((teacher) => {
            const isEditing = editingTeacherId === teacher.id;
            return (
              <article
                key={teacher.id}
                data-testid={`admin-teacher-row-${teacher.id}`}
                className="rounded-2xl border border-[#DFDCD4] bg-[#F7F6F2] p-4"
              >
                <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-extrabold text-[#151B26]">
                      {teacher.teacher_name}{' '}
                      <span className="font-semibold text-[#475569]">
                        · {teacher.school_name}
                      </span>
                    </p>
                    <p className="mt-0.5 break-words text-xs text-[#475569]">
                      {teacher.email} · Peran:{' '}
                      <strong className="text-[#151B26]">
                        {teacher.role === 'root_admin' ? 'Root Admin' : 'Guru'}
                      </strong>{' '}
                      · Tier:{' '}
                      <strong className="text-[#1B4FD8]">
                        {TIER_LABELS[teacher.license_tier]}
                      </strong>{' '}
                      · Berlaku s.d.{' '}
                      <span className="font-semibold text-[#151B26] tabular-nums">
                        {formatDateID(teacher.license_expires_at)}
                      </span>
                    </p>
                    <p className="mt-1 text-[11px] font-medium text-[#64748B]">
                      Perangkat aktif:{' '}
                      {teacher.active_devices.length > 0
                        ? teacher.active_devices
                            .map((d) => `${d.device_type === 'mobile' ? 'HP' : 'Laptop'}: ${d.device_label}`)
                            .join(' · ')
                        : 'Belum ada perangkat pribadi'}{' '}
                      {teacher.active_ifp_session
                        ? `· IFP Aktif: ${teacher.active_ifp_session.device_label}`
                        : '· IFP: Tidak aktif'}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      data-testid={`admin-reset-devices-${teacher.id}`}
                      disabled={
                        busyActionId === `reset-${teacher.id}` ||
                        teacher.active_devices.length === 0
                      }
                      onClick={() => void handleResetDevices(teacher.id)}
                      className="sdp-pressable inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#DFDCD4] bg-white px-3 text-xs font-bold text-[#151B26] hover:bg-[#EFECE6] disabled:opacity-50 whitespace-nowrap"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Reset Slot Perangkat</span>
                    </button>

                    <button
                      type="button"
                      data-testid={`admin-edit-tier-${teacher.id}`}
                      onClick={() => {
                        if (isEditing) {
                          setEditingTeacherId(null);
                        } else {
                          setEditingTeacherId(teacher.id);
                          setEditTier(teacher.license_tier);
                          setEditDays(180);
                        }
                      }}
                      className="sdp-pressable inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#C7D2FE] bg-white px-3 text-xs font-bold text-[#1B4FD8] hover:bg-[#EEF2FF] whitespace-nowrap"
                    >
                      <span>{isEditing ? 'Tutup Ubah Tier' : 'Ubah Tier / Masa Aktif'}</span>
                    </button>

                    <button
                      type="button"
                      data-testid={`admin-kick-ifp-${teacher.id}`}
                      disabled={
                        busyActionId === `ifp-${teacher.id}` ||
                        !teacher.active_ifp_session
                      }
                      onClick={() => void handleForceRevokeIfp(teacher.id)}
                      className="sdp-pressable inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#FECACA] bg-white px-3 text-xs font-bold text-[#B91C1C] hover:bg-[#FEF2F2] disabled:opacity-50 whitespace-nowrap"
                    >
                      <MonitorOff className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Putus Sesi IFP</span>
                    </button>
                  </div>
                </div>

                {isEditing && (
                  <div className="mt-3 flex flex-wrap items-end gap-3 border-t border-[#DFDCD4] pt-3">
                    <div>
                      <label className="block text-[11px] font-bold text-[#475569]">
                        Tier Baru
                      </label>
                      <select
                        value={editTier}
                        onChange={(e) =>
                          setEditTier(e.target.value as SubscriptionTier)
                        }
                        className="mt-1 min-h-[40px] rounded-lg border border-[#DFDCD4] bg-white px-3 text-xs font-bold text-[#151B26]"
                      >
                        <option value="free">Dasar (Free)</option>
                        <option value="plus">Plus</option>
                        <option value="pro">Pro</option>
                        <option value="platinum">Platinum</option>
                      </select>
                    </div>

                    {editTier !== 'free' && (
                      <div>
                        <label className="block text-[11px] font-bold text-[#475569]">
                          Tambahan Masa Aktif (Hari dari hari ini)
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={3650}
                          value={editDays}
                          onChange={(e) =>
                            setEditDays(Math.max(1, Number(e.target.value) || 30))
                          }
                          className="mt-1 min-h-[40px] w-36 rounded-lg border border-[#DFDCD4] bg-white px-3 text-xs font-bold text-[#151B26] tabular-nums"
                        />
                      </div>
                    )}

                    <button
                      type="button"
                      disabled={busyActionId === `lic-${teacher.id}`}
                      onClick={() => void handleSaveTeacherLicense(teacher.id)}
                      className="sdp-pressable min-h-[40px] rounded-xl bg-[#0F766E] px-4 text-xs font-extrabold text-white hover:bg-[#115E59] whitespace-nowrap"
                    >
                      Simpan Perubahan Tier
                    </button>
                  </div>
                )}
              </article>
            );
          })}

          {teachers.length === 0 && (
            <p className="rounded-2xl border border-dashed border-[#DFDCD4] bg-[#F7F6F2] p-6 text-center text-xs font-semibold text-[#64748B]">
              Tidak ada akun guru yang cocok dengan pencarian Anda.
            </p>
          )}
        </div>
      </section>
    </div>
  );
};
