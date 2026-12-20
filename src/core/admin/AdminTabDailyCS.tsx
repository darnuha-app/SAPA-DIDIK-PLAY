import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  Ban,
  Check,
  ChevronRight,
  Copy,
  Download,
  HardDrive,
  KeyRound,
  MonitorOff,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Sparkles,
  Users,
} from 'lucide-react';
import type {InspectorState} from '../../shell/InspectorPanel';
import {
  extractDisplayIdentifier,
  getRoleLabel,
} from '../auth/roleLogic';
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
  onInspect?: (inspector: InspectorState | null, openPanel?: boolean) => void;
}

type DailySectionView = 'licenses' | 'teachers';
type InspectorTarget =
  | {kind: 'license'; id: string}
  | {kind: 'teacher'; id: string}
  | {kind: 'generator'}
  | null;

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

export const AdminTabDailyCS: React.FC<AdminTabDailyCSProps> = ({
  isOnline,
  onInspect,
}) => {
  const [sectionView, setSectionView] = useState<DailySectionView>('licenses');
  const [summary, setSummary] = useState<AdminDashboardSummary | null>(null);
  const [codes, setCodes] = useState<AdminLicenseCodeRecord[]>([]);
  const [teachers, setTeachers] = useState<AdminTeacherRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Active target for Column 3 Inspector
  const [inspectorTarget, setInspectorTarget] =
    useState<InspectorTarget>(null);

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
  const [copiedSingleCodeId, setCopiedSingleCodeId] = useState<string | null>(
    null,
  );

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

  const handlePlanTypeChange = useCallback((nextType: LicensePlanType) => {
    setGenPlanType(nextType);
    if (nextType !== 'custom') {
      setGenDurationDays(getPresetDurationDays(nextType));
    }
  }, []);

  const handleGenerateCodes = useCallback(
    async (event: React.FormEvent) => {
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
    },
    [genBatchLabel, genCount, genDurationDays, genPlanType, genTier, loadAll],
  );

  const handleCopyWhatsApp = useCallback(
    async (targetList: AdminLicenseCodeRecord[], singleId?: string) => {
      const text = formatCodesForWhatsApp(targetList);
      if (!text) return;
      const ok = await copyTextSafe(text);
      if (ok) {
        if (singleId) {
          setCopiedSingleCodeId(singleId);
          window.setTimeout(() => setCopiedSingleCodeId(null), 2000);
        } else {
          setCopiedWa(true);
          window.setTimeout(() => setCopiedWa(false), 2400);
        }
      }
    },
    [],
  );

  const handleExportCsv = useCallback((targetList: AdminLicenseCodeRecord[]) => {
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
  }, []);

  const handleRevokeCode = useCallback(
    async (codeId: string) => {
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
    },
    [loadAll],
  );

  const handleResetDevices = useCallback(
    async (teacherId: string) => {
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
    },
    [loadAll],
  );

  const handleForceRevokeIfp = useCallback(
    async (teacherId: string) => {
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
    },
    [loadAll],
  );

  const handleSaveTeacherLicense = useCallback(
    async (teacherId: string) => {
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
      setNotice({
        type: res.ok ? 'success' : 'error',
        text: res.ok
          ? (res.message ?? 'Lisensi guru diperbarui.')
          : (res.error ?? 'Gagal memperbarui lisensi guru.'),
      });
      if (res.ok) await loadAll();
    },
    [editDays, editTier, loadAll],
  );

  const openTeacherInspector = useCallback((teacher: AdminTeacherRecord) => {
    setEditTier(teacher.license_tier);
    setEditDays(180);
    setInspectorTarget({kind: 'teacher', id: teacher.id});
  }, []);

  // Build Column 3 Inspector content dynamically whenever target or form state changes
  const activeInspector = useMemo<InspectorState | null>(() => {
    if (!inspectorTarget) return null;

    if (inspectorTarget.kind === 'generator') {
      return {
        title: 'Buat Kode Aktivasi',
        subtitle: 'Buat 1–200 kode paket sekaligus',
        content: (
          <form onSubmit={handleGenerateCodes} className="space-y-3.5">
            <div>
              <label
                htmlFor="gen-count"
                className="block text-xs font-bold text-[#3D4756]"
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
                  setGenCount(
                    Math.max(1, Math.min(200, Number(e.target.value) || 1)),
                  )
                }
                className="mt-1 min-h-[40px] w-full rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-3 text-sm font-bold text-[#151B26] tabular-nums focus:bg-white"
              />
            </div>

            <div>
              <label
                htmlFor="gen-tier"
                className="block text-xs font-bold text-[#3D4756]"
              >
                Tier Paket
              </label>
              <select
                id="gen-tier"
                data-testid="admin-gen-tier"
                value={genTier}
                onChange={(e) => setGenTier(e.target.value as PaidLicenseTier)}
                className="mt-1 min-h-[40px] w-full rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-3 text-sm font-bold text-[#151B26] focus:bg-white"
              >
                <option value="plus">Plus</option>
                <option value="pro">Pro</option>
                <option value="platinum">Platinum</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label
                  htmlFor="gen-plan-type"
                  className="block text-xs font-bold text-[#3D4756]"
                >
                  Preset Durasi
                </label>
                <select
                  id="gen-plan-type"
                  value={genPlanType}
                  onChange={(e) =>
                    handlePlanTypeChange(e.target.value as LicensePlanType)
                  }
                  className="mt-1 min-h-[40px] w-full rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-2.5 text-xs font-bold text-[#151B26] focus:bg-white"
                >
                  <option value="trial">Trial (14 Hr)</option>
                  <option value="semester">Semester (180 Hr)</option>
                  <option value="annual">Tahunan (365 Hr)</option>
                  <option value="custom">Kustom</option>
                </select>
              </div>
              <div>
                <label
                  htmlFor="gen-duration-days"
                  className="block text-xs font-bold text-[#3D4756]"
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
                    setGenDurationDays(
                      Math.max(1, Number(e.target.value) || 1),
                    )
                  }
                  className="mt-1 min-h-[40px] w-full rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-3 text-sm font-bold text-[#151B26] tabular-nums focus:bg-white"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="gen-batch-label"
                className="block text-xs font-bold text-[#3D4756]"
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
                className="mt-1 min-h-[40px] w-full rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-3 text-sm text-[#151B26] focus:bg-white"
              />
            </div>

            <button
              type="submit"
              data-testid="admin-generate-codes-btn"
              disabled={genBusy || !isOnline}
              className="sdp-pressable flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#1B4FD8] px-4 text-xs font-extrabold text-white hover:bg-[#163FB0] disabled:opacity-50"
            >
              <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{genBusy ? 'Membuat Kode...' : 'Generate Kode Sekarang'}</span>
            </button>

            {lastBatchCodes.length > 0 && (
              <div className="space-y-2 border-t border-[#EFECE6] pt-3">
                <p className="text-xs font-bold text-[#0F766E]">
                  Batch Terakhir ({lastBatchCodes.length} kode)
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopyWhatsApp(lastBatchCodes)}
                    className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-2.5 text-xs font-bold text-[#151B26] hover:bg-[#EFECE6]"
                  >
                    <Copy className="h-3.5 w-3.5 text-[#1B4FD8]" aria-hidden="true" />
                    <span>Salin WA</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExportCsv(lastBatchCodes)}
                    className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-[#99F6E4] bg-[#ECFAF8] px-2.5 text-xs font-bold text-[#0F766E] hover:bg-[#CCFBF1]"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Ekspor CSV</span>
                  </button>
                </div>
              </div>
            )}
          </form>
        ),
      };
    }

    if (inspectorTarget.kind === 'license') {
      const code = codes.find((c) => c.id === inspectorTarget.id);
      if (!code) return null;
      const claimedTeacher = code.claimed_by_email
        ? teachers.find(
            (t) =>
              t.email.toLowerCase() === code.claimed_by_email?.toLowerCase(),
          )
        : null;

      return {
        title: code.code,
        subtitle: `Lisensi ${TIER_LABELS[code.license_tier]} · ${code.duration_days} Hari`,
        content: (
          <div
            className="space-y-4"
            data-testid={`license-inspector-${code.code}`}
          >
            <dl className="divide-y divide-[#EFECE6] rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] text-xs">
              <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
                <dt className="text-[#5F6A7B]">Kode Lisensi</dt>
                <dd className="font-mono-data font-bold text-[#151B26]">
                  {code.code}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
                <dt className="text-[#5F6A7B]">Status</dt>
                <dd
                  className={`font-bold ${
                    code.status === 'unused'
                      ? 'text-[#0F766E]'
                      : code.status === 'claimed'
                        ? 'text-[#1B4FD8]'
                        : 'text-[#B91C1C]'
                  }`}
                >
                  {code.status === 'unused'
                    ? 'Belum Dipakai'
                    : code.status === 'claimed'
                      ? 'Sudah Diklaim'
                      : 'Dicabut'}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
                <dt className="text-[#5F6A7B]">Tier &amp; Durasi</dt>
                <dd className="font-bold text-[#151B26] tabular-nums">
                  {TIER_LABELS[code.license_tier]} · {code.duration_days} hari
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
                <dt className="text-[#5F6A7B]">Batch</dt>
                <dd className="font-semibold text-[#151B26]">
                  {code.batch_label || '—'}
                </dd>
              </div>
              {code.status === 'claimed' && (
                <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
                  <dt className="text-[#5F6A7B]">Diklaim Oleh</dt>
                  <dd className="text-right font-bold text-[#151B26]">
                    {code.claimed_by_name || code.claimed_by_email || '—'}
                  </dd>
                </div>
              )}
              <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
                <dt className="text-[#5F6A7B]">Dibuat</dt>
                <dd className="font-semibold text-[#151B26] tabular-nums">
                  {formatDateID(code.created_at)}
                </dd>
              </div>
            </dl>

            <div className="space-y-2 border-t border-[#EFECE6] pt-3">
              <p className="text-xs font-bold text-[#3D4756]">Aksi Kode</p>

              <button
                type="button"
                onClick={() => void handleCopyWhatsApp([code], code.id)}
                className="sdp-pressable flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-[#DFDCD4] bg-white px-4 text-xs font-bold text-[#151B26] hover:bg-[#F9F8F5]"
              >
                {copiedSingleCodeId === code.id ? (
                  <Check
                    className="h-4 w-4 text-[#0F766E]"
                    aria-hidden="true"
                  />
                ) : (
                  <Copy
                    className="h-4 w-4 text-[#1B4FD8]"
                    aria-hidden="true"
                  />
                )}
                <span>
                  {copiedSingleCodeId === code.id
                    ? 'Kode Tersalin!'
                    : 'Salin Format WhatsApp'}
                </span>
              </button>

              {code.status === 'unused' && (
                <button
                  type="button"
                  data-testid={`inspector-revoke-code-${code.code}`}
                  disabled={busyActionId === code.id}
                  onClick={() => void handleRevokeCode(code.id)}
                  className="sdp-pressable flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 text-xs font-bold text-[#B91C1C] hover:bg-[#FEE2E2] disabled:opacity-50"
                >
                  <Ban className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {busyActionId === code.id ? 'Mencabut...' : 'Cabut Kode Ini'}
                  </span>
                </button>
              )}

              {claimedTeacher && (
                <button
                  type="button"
                  onClick={() => {
                    setSectionView('teachers');
                    openTeacherInspector(claimedTeacher);
                  }}
                  className="sdp-pressable flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-[#1B4FD8] px-4 text-xs font-bold text-white hover:bg-[#163FB0]"
                >
                  <Users className="h-4 w-4" aria-hidden="true" />
                  <span>Perpanjang / Kelola Akun Pemilik</span>
                </button>
              )}
            </div>
          </div>
        ),
      };
    }

    if (inspectorTarget.kind === 'teacher') {
      const teacher = teachers.find((t) => t.id === inspectorTarget.id);
      if (!teacher) return null;

      return {
        title: teacher.teacher_name,
        subtitle: `${teacher.school_name} · ${TIER_LABELS[teacher.license_tier]}`,
        content: (
          <div
            className="space-y-4"
            data-testid={`teacher-inspector-${teacher.id}`}
          >
            <dl className="divide-y divide-[#EFECE6] rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] text-xs">
              <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
                <dt className="text-[#5F6A7B]">Akun</dt>
                <dd className="truncate font-semibold text-[#151B26]">
                  {extractDisplayIdentifier({
                    username: teacher.username,
                    email: teacher.email,
                  }) || teacher.email}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
                <dt className="text-[#5F6A7B]">Peran</dt>
                <dd className="font-bold text-[#151B26]">
                  {getRoleLabel(teacher.role)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
                <dt className="text-[#5F6A7B]">Tier &amp; Berlaku</dt>
                <dd className="font-bold text-[#1B4FD8] tabular-nums">
                  {TIER_LABELS[teacher.license_tier]} ·{' '}
                  {formatDateID(teacher.license_expires_at)}
                </dd>
              </div>
              <div className="px-3.5 py-2.5">
                <dt className="text-[#5F6A7B]">Perangkat Terdaftar</dt>
                <dd className="mt-1 font-medium text-[#151B26]">
                  {teacher.active_devices.length > 0
                    ? teacher.active_devices
                        .map(
                          (d) =>
                            `${d.device_type === 'mobile' ? 'HP' : 'Laptop'}: ${d.device_label}`,
                        )
                        .join(' · ')
                    : 'Belum ada perangkat pribadi'}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
                <dt className="text-[#5F6A7B]">Layar IFP</dt>
                <dd className="font-semibold text-[#0F766E]">
                  {teacher.active_ifp_session
                    ? teacher.active_ifp_session.device_label
                    : 'Tidak aktif'}
                </dd>
              </div>
            </dl>

            {/* Tier / Renewal Editor */}
            <div className="space-y-2.5 rounded-xl border border-[#DFDCD4] bg-white p-3.5">
              <p className="text-xs font-extrabold text-[#151B26]">
                Ubah Tier / Perpanjang Masa Aktif
              </p>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-bold text-[#5F6A7B]">
                    Tier Baru
                  </label>
                  <select
                    value={editTier}
                    onChange={(e) =>
                      setEditTier(e.target.value as SubscriptionTier)
                    }
                    className="mt-1 min-h-[38px] w-full rounded-lg border border-[#DFDCD4] bg-[#F9F8F5] px-2.5 text-xs font-bold text-[#151B26]"
                  >
                    <option value="free">Dasar (Free)</option>
                    <option value="plus">Plus</option>
                    <option value="pro">Pro</option>
                    <option value="platinum">Platinum</option>
                  </select>
                </div>

                {editTier !== 'free' && (
                  <div>
                    <label className="block text-[11px] font-bold text-[#5F6A7B]">
                      Masa Aktif (Hari)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={3650}
                      value={editDays}
                      onChange={(e) =>
                        setEditDays(Math.max(1, Number(e.target.value) || 30))
                      }
                      className="mt-1 min-h-[38px] w-full rounded-lg border border-[#DFDCD4] bg-[#F9F8F5] px-2.5 text-xs font-bold text-[#151B26] tabular-nums"
                    />
                  </div>
                )}
              </div>

              <button
                type="button"
                disabled={busyActionId === `lic-${teacher.id}`}
                onClick={() => void handleSaveTeacherLicense(teacher.id)}
                className="sdp-pressable flex min-h-[40px] w-full items-center justify-center rounded-xl bg-[#0F766E] px-4 text-xs font-extrabold text-white hover:bg-[#115E59] disabled:opacity-50"
              >
                Simpan Perubahan Tier
              </button>
            </div>

            {/* Quick CS Device / IFP Actions */}
            <div className="space-y-2 border-t border-[#EFECE6] pt-3">
              <p className="text-xs font-bold text-[#3D4756]">
                Aksi Layanan CS
              </p>
              <button
                type="button"
                data-testid={`admin-reset-devices-${teacher.id}`}
                disabled={
                  busyActionId === `reset-${teacher.id}` ||
                  teacher.active_devices.length === 0
                }
                onClick={() => void handleResetDevices(teacher.id)}
                className="sdp-pressable flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#DFDCD4] bg-white px-3 text-xs font-bold text-[#151B26] hover:bg-[#F9F8F5] disabled:opacity-50"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reset Perangkat</span>
              </button>

              <button
                type="button"
                data-testid={`admin-kick-ifp-${teacher.id}`}
                disabled={
                  busyActionId === `ifp-${teacher.id}` ||
                  !teacher.active_ifp_session
                }
                onClick={() => void handleForceRevokeIfp(teacher.id)}
                className="sdp-pressable flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3 text-xs font-bold text-[#B91C1C] hover:bg-[#FEE2E2] disabled:opacity-50"
              >
                <MonitorOff className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Putus IFP</span>
              </button>
            </div>
          </div>
        ),
      };
    }

    return null;
  }, [
    busyActionId,
    codes,
    copiedSingleCodeId,
    editDays,
    editTier,
    genBatchLabel,
    genBusy,
    genCount,
    genDurationDays,
    genPlanType,
    genTier,
    handleCopyWhatsApp,
    handleExportCsv,
    handleForceRevokeIfp,
    handleGenerateCodes,
    handlePlanTypeChange,
    handleResetDevices,
    handleRevokeCode,
    handleSaveTeacherLicense,
    inspectorTarget,
    isOnline,
    lastBatchCodes,
    openTeacherInspector,
    teachers,
  ]);

  useEffect(() => {
    if (!onInspect) return;
    if (!activeInspector) return;
    onInspect(activeInspector, false);
  }, [activeInspector, onInspect]);

  const openInspectorFor = (target: InspectorTarget) => {
    setInspectorTarget(target);
    if (!target) {
      onInspect?.(null, false);
      return;
    }
    // Schedule open on next tick after activeInspector updates, or signal open immediately
    onInspect?.(
      activeInspector ?? {title: 'Memuat...', content: null},
      true,
    );
  };

  // Ensure panel opens immediately when user explicitly picks a row or generator
  const [openPulse, setOpenPulse] = useState(0);
  useEffect(() => {
    if (openPulse > 0 && activeInspector && onInspect) {
      onInspect(activeInspector, true);
    }
  }, [openPulse, activeInspector, onInspect]);

  return (
    <div className="space-y-4" data-testid="admin-tab-daily-cs">
      {notice && (
        <div
          role="status"
          data-testid="admin-daily-notice"
          className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs font-bold ${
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

      {/* 1. Compact Operational KPI Strip (Single Elevation, Zero Nested Cards) */}
      <section className="rounded-2xl border border-[#DFDCD4] bg-white p-4">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="min-w-0">
            <p className="text-[11px] font-bold text-[#5F6A7B]">
              Total Akun Guru
            </p>
            <p
              data-testid="admin-kpi-teachers"
              className="font-display mt-0.5 text-xl font-extrabold text-[#151B26] tabular-nums"
            >
              {summary?.totalTeachers ?? 0}
            </p>
            <p className="truncate text-[11px] text-[#5F6A7B] tabular-nums">
              Free {summary?.tierCounts.free ?? 0} · Plus{' '}
              {summary?.tierCounts.plus ?? 0} · Pro{' '}
              {summary?.tierCounts.pro ?? 0} · Plat{' '}
              {summary?.tierCounts.platinum ?? 0}
            </p>
          </div>

          <div className="min-w-0">
            <p className="text-[11px] font-bold text-[#5F6A7B]">
              Stok Kode Belum Dipakai
            </p>
            <p
              data-testid="admin-kpi-unused-codes"
              className="font-display mt-0.5 text-xl font-extrabold text-[#1B4FD8] tabular-nums"
            >
              {summary?.unusedCodes ?? 0}
            </p>
            <p className="truncate text-[11px] text-[#5F6A7B]">
              Siap kirim via WA / Mayar / Lynk.id
            </p>
          </div>

          <div className="min-w-0">
            <p className="text-[11px] font-bold text-[#5F6A7B]">
              Layar Mengajar IFP Aktif
            </p>
            <p className="font-display mt-0.5 text-xl font-extrabold text-[#0F766E] tabular-nums">
              {summary?.activeIfpSessions ?? 0}
            </p>
            <p className="truncate text-[11px] text-[#5F6A7B]">
              Sesi kelas terhubung saat ini
            </p>
          </div>

          <div data-testid="admin-storage-meter" className="min-w-0">
            <div className="flex items-center justify-between gap-2">
              <p className="flex items-center gap-1 text-[11px] font-bold text-[#5F6A7B]">
                <HardDrive className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Storage Audio</span>
              </p>
              <span
                className={`text-[11px] font-extrabold tabular-nums ${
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
            <p className="font-display mt-0.5 text-base font-extrabold text-[#151B26] tabular-nums">
              {storageMeter.usedMB} MB{' '}
              <span className="text-[11px] font-semibold text-[#5F6A7B]">
                / {storageMeter.quotaMB} MB
              </span>
            </p>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#EFECE6]">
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
          </div>
        </div>
      </section>

      {/* 2. Workspace View Switcher: Kode Lisensi vs Akun Guru & CS */}
      <section className="overflow-hidden rounded-2xl border border-[#DFDCD4] bg-white">
        <div className="flex flex-col justify-between gap-3 border-b border-[#EFECE6] bg-[#F9F8F5] px-4 py-3 xl:flex-row xl:items-center">
          <div className="inline-flex flex-nowrap overflow-x-auto rounded-xl bg-[#EFECE6] p-1">
            <button
              type="button"
              onClick={() => setSectionView('licenses')}
              className={`inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg px-3 text-xs font-bold whitespace-nowrap ${
                sectionView === 'licenses'
                  ? 'bg-white text-[#151B26] shadow-xs'
                  : 'text-[#5F6A7B] hover:text-[#151B26]'
              }`}
            >
              <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Kode Aktivasi ({codes.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setSectionView('teachers')}
              className={`inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg px-3 text-xs font-bold whitespace-nowrap ${
                sectionView === 'teachers'
                  ? 'bg-white text-[#151B26] shadow-xs'
                  : 'text-[#5F6A7B] hover:text-[#151B26]'
              }`}
            >
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Data Guru ({teachers.length})</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {sectionView === 'licenses' && (
              <>
                <button
                  type="button"
                  data-testid="admin-open-generator-btn"
                  onClick={() => {
                    openInspectorFor({kind: 'generator'});
                    setOpenPulse((p) => p + 1);
                  }}
                  className="sdp-pressable inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#1B4FD8] px-3 text-xs font-bold text-white hover:bg-[#163FB0] whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Buat Kode</span>
                </button>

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
                  className="sdp-pressable inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#DFDCD4] bg-white px-3 text-xs font-bold text-[#151B26] hover:bg-[#EFECE6] whitespace-nowrap"
                >
                  {copiedWa ? (
                    <Check
                      className="h-3.5 w-3.5 text-[#0F766E]"
                      aria-hidden="true"
                    />
                  ) : (
                    <Copy
                      className="h-3.5 w-3.5 text-[#1B4FD8]"
                      aria-hidden="true"
                    />
                  )}
                  <span>{copiedWa ? 'Tersalin!' : 'Salin WA'}</span>
                </button>

                <button
                  type="button"
                  data-testid="admin-export-csv-codes-btn"
                  onClick={() =>
                    handleExportCsv(
                      lastBatchCodes.length > 0 ? lastBatchCodes : codes,
                    )
                  }
                  className="sdp-pressable inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#99F6E4] bg-[#ECFAF8] px-3 text-xs font-bold text-[#0F766E] hover:bg-[#CCFBF1] whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Ekspor CSV</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => void loadAll()}
              disabled={loading}
              aria-label="Segarkan data operasional"
              className="sdp-pressable inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#DFDCD4] bg-white px-3 text-xs font-bold text-[#151B26] hover:bg-[#EFECE6] whitespace-nowrap"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Segarkan</span>
            </button>
          </div>
        </div>

        {/* SUB-VIEW A: Compact License Codes Data Table */}
        {sectionView === 'licenses' && (
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[#EFECE6] px-4 py-2.5">
              <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
                <div className="relative w-full sm:w-56">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#5F6A7B]"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={codeSearch}
                    onChange={(e) => setCodeSearch(e.target.value)}
                    placeholder="Cari kode / batch / email..."
                    aria-label="Cari kode lisensi"
                    className="min-h-[36px] w-full rounded-lg border border-[#DFDCD4] bg-[#F9F8F5] pl-8 pr-3 text-xs font-medium text-[#151B26] focus:bg-white"
                  />
                </div>

                <select
                  aria-label="Filter status kode"
                  value={codeStatusFilter}
                  onChange={(e) =>
                    setCodeStatusFilter(
                      e.target.value as LicenseCodeStatus | 'ALL',
                    )
                  }
                  className="min-h-[36px] rounded-lg border border-[#DFDCD4] bg-[#F9F8F5] px-2.5 text-xs font-bold text-[#151B26]"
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
                    setCodeTierFilter(
                      e.target.value as PaidLicenseTier | 'ALL',
                    )
                  }
                  className="min-h-[36px] rounded-lg border border-[#DFDCD4] bg-[#F9F8F5] px-2.5 text-xs font-bold text-[#151B26]"
                >
                  <option value="ALL">Semua Tier</option>
                  <option value="plus">Plus</option>
                  <option value="pro">Pro</option>
                  <option value="platinum">Platinum</option>
                </select>
              </div>
              <p className="text-[11px] font-semibold text-[#5F6A7B]">
                Klik baris untuk membuka panel aksi di kanan
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] border-collapse text-left text-xs">
                <thead className="bg-[#F9F8F5]">
                  <tr className="border-b border-[#EFECE6] text-[11px] text-[#5F6A7B]">
                    <th className="px-4 py-2.5 font-bold">Kode</th>
                    <th className="px-3 py-2.5 font-bold">Tier &amp; Durasi</th>
                    <th className="px-3 py-2.5 font-bold">Batch</th>
                    <th className="px-3 py-2.5 font-bold">Status / Pemilik</th>
                    <th className="px-4 py-2.5 text-right font-bold">Detail</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFECE6] bg-white">
                  {codes.slice(0, 50).map((item) => {
                    const isSelected =
                      inspectorTarget?.kind === 'license' &&
                      inspectorTarget.id === item.id;
                    return (
                      <tr
                        key={item.id}
                        data-testid={`license-row-${item.code}`}
                        onClick={() => {
                          setInspectorTarget({kind: 'license', id: item.id});
                          setOpenPulse((p) => p + 1);
                        }}
                        className={`cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-[#EEF3FF]/80'
                            : 'hover:bg-[#F9F8F5]'
                        }`}
                      >
                        <td className="px-4 py-2 font-mono-data font-bold text-[#151B26] whitespace-nowrap">
                          {item.code}
                        </td>
                        <td className="px-3 py-2 font-semibold text-[#3D4756] tabular-nums whitespace-nowrap">
                          {TIER_LABELS[item.license_tier]} · {item.duration_days}{' '}
                          hr
                        </td>
                        <td className="px-3 py-2 text-[#5F6A7B]">
                          {item.batch_label || '—'}
                        </td>
                        <td className="px-3 py-2">
                          {item.status === 'unused' ? (
                            <span className="font-bold text-[#0F766E]">
                              Belum Dipakai
                            </span>
                          ) : item.status === 'claimed' ? (
                            <span className="text-[#1B4FD8]">
                              Diklaim ·{' '}
                              {item.claimed_by_name || item.claimed_by_email}
                            </span>
                          ) : (
                            <span className="font-semibold text-[#B91C1C]">
                              Dicabut
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-2 text-right">
                          <ChevronRight
                            className="ml-auto h-4 w-4 text-[#5F6A7B]"
                            aria-hidden="true"
                          />
                        </td>
                      </tr>
                    );
                  })}
                  {codes.length === 0 && (
                    <tr>
                      <td
                        colSpan={5}
                        className="py-8 text-center font-semibold text-[#5F6A7B]"
                      >
                        Tidak ada kode lisensi yang cocok dengan filter ini.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* SUB-VIEW B: Compact Teachers & CS Data Table */}
        {sectionView === 'teachers' && (
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[#EFECE6] px-4 py-2.5">
              <div className="relative w-full sm:w-72">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#5F6A7B]"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  data-testid="admin-teacher-search"
                  value={teacherSearch}
                  onChange={(e) => setTeacherSearch(e.target.value)}
                  placeholder="Cari nama guru, email, atau sekolah..."
                  aria-label="Cari akun guru"
                  className="min-h-[36px] w-full rounded-lg border border-[#DFDCD4] bg-[#F9F8F5] pl-8 pr-3 text-xs font-medium text-[#151B26] focus:bg-white"
                />
              </div>
              <p className="text-[11px] font-semibold text-[#5F6A7B]">
                Klik baris guru untuk ubah tier, reset perangkat, atau putus IFP
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] border-collapse text-left text-xs">
                <thead className="bg-[#F9F8F5]">
                  <tr className="border-b border-[#EFECE6] text-[11px] text-[#5F6A7B]">
                    <th className="px-4 py-2.5 font-bold">Guru &amp; Sekolah</th>
                    <th className="px-3 py-2.5 font-bold">Tier &amp; Berlaku</th>
                    <th className="px-3 py-2.5 font-bold">Perangkat / IFP</th>
                    <th className="px-4 py-2.5 text-right font-bold">Kelola</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFECE6] bg-white">
                  {teachers.map((teacher) => {
                    const isSelected =
                      inspectorTarget?.kind === 'teacher' &&
                      inspectorTarget.id === teacher.id;
                    return (
                      <tr
                        key={teacher.id}
                        data-testid={`admin-teacher-row-${teacher.id}`}
                        onClick={() => {
                          openTeacherInspector(teacher);
                          setOpenPulse((p) => p + 1);
                        }}
                        className={`cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-[#EEF3FF]/80'
                            : 'hover:bg-[#F9F8F5]'
                        }`}
                      >
                        <td className="px-4 py-2.5">
                          <p className="font-bold text-[#151B26]">
                            {teacher.teacher_name}{' '}
                            <span className="font-normal text-[#5F6A7B]">
                              · {teacher.school_name}
                            </span>
                          </p>
                          <p className="text-[11px] text-[#5F6A7B]">
                            {teacher.email}
                          </p>
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap tabular-nums">
                          <span className="font-bold text-[#1B4FD8]">
                            {TIER_LABELS[teacher.license_tier]}
                          </span>
                          <span className="ml-1.5 text-[#5F6A7B]">
                            · {formatDateID(teacher.license_expires_at)}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-[#3D4756] whitespace-nowrap">
                          {teacher.active_devices.length} perangkat ·{' '}
                          <span
                            className={
                              teacher.active_ifp_session
                                ? 'font-bold text-[#0F766E]'
                                : 'text-[#5F6A7B]'
                            }
                          >
                            {teacher.active_ifp_session
                              ? 'IFP Aktif'
                              : 'IFP Idle'}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <ChevronRight
                            className="ml-auto h-4 w-4 text-[#5F6A7B]"
                            aria-hidden="true"
                          />
                        </td>
                      </tr>
                    );
                  })}
                  {teachers.length === 0 && (
                    <tr>
                      <td
                        colSpan={4}
                        className="py-8 text-center font-semibold text-[#5F6A7B]"
                      >
                        Tidak ada akun guru yang cocok dengan pencarian Anda.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
