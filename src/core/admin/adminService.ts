import {getSupabaseClient, isSupabaseConfigured} from '../auth/supabaseClient';
import {
  cloudItemRowToUniversal,
  type CloudPackRow,
  type CloudQuestionItemRow,
} from '../cloud/cloudSyncService';
import {PREVIEW_SHARED_LIBRARY_CATALOG} from '../cloud/sharedLibraryService';
import type {UserRole} from '../auth/licenseGrace';
import type {PackAudienceScope} from '../config/gameCatalogLogic';
import type {SubscriptionTier} from '../config/tierLogic';
import {BUNDLED_STARTER_PACKS} from '../questions/starterPacks';
import {
  recordToUniversalItem,
  type UniversalQuestionItem,
} from '../questions/universalSchema';
import type {
  EducationLevel,
  EducationPhase,
  PackVisibility,
  QuestionType,
} from '../storage/schema';
import {
  generateLicenseCodeBatch,
  type AdminLicenseCodeRecord,
  type LicenseCodeStatus,
  type LicensePlanType,
  type PaidLicenseTier,
} from './adminLogic';

export interface AdminDashboardSummary {
  totalTeachers: number;
  tierCounts: Record<SubscriptionTier, number>;
  unusedCodes: number;
  activeIfpSessions: number;
  audioStorageBytes: number;
  audioFileCount: number;
  audioQuotaBytes: number;
  isPreviewData: boolean;
}

export interface AdminTeacherDeviceItem {
  id: string;
  device_type: 'mobile' | 'desktop';
  device_label: string;
  registered_at: string;
}

export interface AdminTeacherRecord {
  id: string;
  email: string;
  username?: string | null;
  teacher_name: string;
  school_name: string;
  active_class_name: string;
  role: UserRole;
  license_status: 'free' | 'active' | 'expired';
  license_tier: SubscriptionTier;
  license_plan_code: string | null;
  license_expires_at: string | null;
  created_at: string;
  active_devices: AdminTeacherDeviceItem[];
  active_ifp_session: {
    id: string;
    device_label: string;
    authorized_at: string;
    last_activity_at: string;
  } | null;
}

export interface AdminCloudPackRecord {
  id: string;
  title: string;
  level: EducationLevel;
  phase: EducationPhase;
  kelas: string;
  subject: string;
  bahasa: string;
  visibility: PackVisibility;
  isStarterFree: boolean;
  audienceScope: PackAudienceScope;
  minTier: SubscriptionTier;
  authorLabel: string;
  voiceLabel: string;
  ownerEmail: string;
  ownerName: string;
  supportedTypes: QuestionType[];
  itemCount: number;
  updatedAt: string;
  items: UniversalQuestionItem[];
}

// ============================================================================
// Deterministic Preview State (USED ONLY when Supabase .env is not configured)
// When VITE_SUPABASE_URL & ANON_KEY exist, ALL calls strictly invoke server RPCs.
// ============================================================================
let previewLicenseCodes: AdminLicenseCodeRecord[] = [
  {
    id: 'prev-code-1',
    code: 'SPD-PROS-2026',
    license_tier: 'pro',
    plan_type: 'semester',
    plan_label: 'PRO Semester (180 Hari)',
    duration_days: 180,
    status: 'unused',
    batch_label: 'Batch Sekolah Mitra Q1',
    claimed_by: null,
    claimed_by_email: null,
    claimed_by_name: null,
    claimed_at: null,
    created_at: new Date(Date.now() - 86400000 * 2).toISOString(),
  },
  {
    id: 'prev-code-2',
    code: 'SPD-PLUS-0030',
    license_tier: 'plus',
    plan_type: 'custom',
    plan_label: 'PLUS 30 Hari',
    duration_days: 30,
    status: 'claimed',
    batch_label: 'Promo Mayar Awal Semester',
    claimed_by: 'prev-teacher-2',
    claimed_by_email: 'budi.santoso@sdn01.sch.id',
    claimed_by_name: 'Pak Budi Santoso',
    claimed_at: new Date(Date.now() - 86400000).toISOString(),
    created_at: new Date(Date.now() - 86400000 * 5).toISOString(),
  },
  {
    id: 'prev-code-3',
    code: 'SPD-PLAT-0365',
    license_tier: 'platinum',
    plan_type: 'annual',
    plan_label: 'PLATINUM Tahunan (365 Hari)',
    duration_days: 365,
    status: 'unused',
    batch_label: 'Sekolah Penggerak',
    claimed_by: null,
    claimed_by_email: null,
    claimed_by_name: null,
    claimed_at: null,
    created_at: new Date(Date.now() - 3600000 * 12).toISOString(),
  },
];

let previewTeachers: AdminTeacherRecord[] = [
  {
    id: 'prev-teacher-1',
    email: 'admin@sapadidik.id',
    teacher_name: 'Tim Kurikulum Utama',
    school_name: 'SapaDidik Nusantara',
    active_class_name: 'Tim Kurasi',
    role: 'root_admin',
    license_status: 'active',
    license_tier: 'platinum',
    license_plan_code: 'root_admin',
    license_expires_at: new Date(Date.now() + 86400000 * 365).toISOString(),
    created_at: new Date(Date.now() - 86400000 * 40).toISOString(),
    active_devices: [
      {
        id: 'dev-adm-1',
        device_type: 'desktop',
        device_label: 'Laptop Admin Kurasi',
        registered_at: new Date(Date.now() - 86400000 * 10).toISOString(),
      },
    ],
    active_ifp_session: null,
  },
  {
    id: 'prev-teacher-2',
    email: 'budi.santoso@sdn01.sch.id',
    teacher_name: 'Pak Budi Santoso',
    school_name: 'SDN 01 Merdeka',
    active_class_name: 'Kelas 4A',
    role: 'teacher',
    license_status: 'active',
    license_tier: 'plus',
    license_plan_code: 'SPD-PLUS-0030',
    license_expires_at: new Date(Date.now() + 86400000 * 28).toISOString(),
    created_at: new Date(Date.now() - 86400000 * 14).toISOString(),
    active_devices: [
      {
        id: 'dev-budi-hp',
        device_type: 'mobile',
        device_label: 'Android HP Guru',
        registered_at: new Date(Date.now() - 86400000 * 12).toISOString(),
      },
      {
        id: 'dev-budi-lap',
        device_type: 'desktop',
        device_label: 'Chrome Windows Laptop',
        registered_at: new Date(Date.now() - 86400000 * 11).toISOString(),
      },
    ],
    active_ifp_session: {
      id: 'ifp-budi-1',
      device_label: 'Smartboard IFP Ruang 4A',
      authorized_at: new Date(Date.now() - 1800000).toISOString(),
      last_activity_at: new Date(Date.now() - 120000).toISOString(),
    },
  },
  {
    id: 'prev-teacher-3',
    email: 'sari.wulandari@smpn2.sch.id',
    teacher_name: 'Ibu Sari Wulandari',
    school_name: 'SMPN 2 Harapan',
    active_class_name: 'Kelas 8B',
    role: 'teacher',
    license_status: 'active',
    license_tier: 'pro',
    license_plan_code: 'SPD-SMST-0180',
    license_expires_at: new Date(Date.now() + 86400000 * 150).toISOString(),
    created_at: new Date(Date.now() - 86400000 * 7).toISOString(),
    active_devices: [
      {
        id: 'dev-sari-hp',
        device_type: 'mobile',
        device_label: 'Safari iPhone',
        registered_at: new Date(Date.now() - 86400000 * 5).toISOString(),
      },
    ],
    active_ifp_session: null,
  },
  {
    id: 'prev-teacher-4',
    email: 'rina.kurnia@sdn05.sch.id',
    teacher_name: 'Ibu Rina Kurnia',
    school_name: 'SDN 05 Cendekia',
    active_class_name: 'Kelas 1C',
    role: 'teacher',
    license_status: 'free',
    license_tier: 'free',
    license_plan_code: null,
    license_expires_at: null,
    created_at: new Date(Date.now() - 86400000 * 3).toISOString(),
    active_devices: [],
    active_ifp_session: null,
  },
];

let previewCloudPacks: AdminCloudPackRecord[] = [
  {
    id: 'cloud-curation-math-smp-01',
    title: 'Aljabar & Teorema Pythagoras Interaktif',
    level: 'SMP',
    phase: 'D',
    kelas: '8',
    subject: 'Matematika',
    bahasa: 'id-ID',
    visibility: 'private',
    isStarterFree: false,
    audienceScope: 'teacher_only',
    minTier: 'free',
    authorLabel: 'Ibu Sari Wulandari · SMPN 2 Harapan',
    voiceLabel: 'TTS Bahasa Indonesia (Standar)',
    ownerEmail: 'sari.wulandari@smpn2.sch.id',
    ownerName: 'Ibu Sari Wulandari',
    supportedTypes: ['pilihan_ganda', 'boolean'],
    itemCount: 2,
    updatedAt: new Date(Date.now() - 3600000 * 4).toISOString(),
    items: [
      {
        id: 'cur-math-1',
        tipe: 'pilihan_ganda',
        pertanyaan:
          'Jika panjang sisi siku-siku segitiga adalah $a = 6\\text{ cm}$ dan $b = 8\\text{ cm}$, berapakah panjang sisi miring $c = \\sqrt{a^2 + b^2}$?',
        visual_type: 'svg',
        visual_content: 'triangle',
        audio_type: 'tts',
        audio_content: '',
        enable_tts: true,
        opsi: ['$10\\text{ cm}$', '$12\\text{ cm}$', '$14\\text{ cm}$', '$9\\text{ cm}$'],
        kunci: '$10\\text{ cm}$',
        pembahasan:
          'Dengan teorema Pythagoras: $$c = \\sqrt{6^2 + 8^2} = \\sqrt{36 + 64} = \\sqrt{100} = 10\\text{ cm}$$',
      },
      {
        id: 'cur-math-2',
        tipe: 'boolean',
        pertanyaan:
          'Nilai dari $\\frac{1}{2} + \\frac{1}{4}$ sama dengan $\\frac{3}{4}$.',
        visual_type: 'svg',
        visual_content: 'fraction-three-quarters',
        audio_type: 'tts',
        audio_content: '',
        enable_tts: true,
        kunci: 'Benar',
        label_benar: 'Benar',
        label_salah: 'Salah',
        pembahasan:
          'Samakan penyebut menjadi 4: $\\frac{2}{4} + \\frac{1}{4} = \\frac{3}{4}$.',
      },
    ],
  },
  ...PREVIEW_SHARED_LIBRARY_CATALOG.map((entry) => ({
    id: entry.id,
    title: entry.title,
    level: entry.level,
    phase: entry.phase,
    kelas: entry.kelas,
    subject: entry.subject,
    bahasa: entry.bahasa,
    visibility: entry.visibility as PackVisibility,
    isStarterFree: entry.visibility === 'official',
    audienceScope: (entry.visibility === 'official'
      ? 'public_all'
      : 'teacher_only') as PackAudienceScope,
    minTier: 'free' as SubscriptionTier,
    authorLabel: entry.authorLabel,
    voiceLabel: entry.voiceLabel,
    ownerEmail: 'kurikulum@sapadidik.id',
    ownerName: entry.authorLabel,
    supportedTypes: entry.supportedTypes,
    itemCount: entry.itemCount,
    updatedAt: new Date(entry.updatedAt).toISOString(),
    items: entry.items,
  })),
  ...BUNDLED_STARTER_PACKS.slice(0, 1).map((entry) => ({
    id: `cloud-${entry.pack.id}`,
    title: `${entry.pack.title} (Kandidat Kurasi)`,
    level: entry.pack.level,
    phase: entry.pack.phase,
    kelas: entry.pack.kelas ?? '',
    subject: entry.pack.subject,
    bahasa: entry.pack.bahasa ?? 'id-ID',
    visibility: 'private' as PackVisibility,
    isStarterFree: false,
    audienceScope: 'teacher_only' as PackAudienceScope,
    minTier: 'free' as SubscriptionTier,
    authorLabel: 'Pak Budi Santoso · SDN 01 Merdeka',
    voiceLabel: 'Rekaman Suara Pak Budi',
    ownerEmail: 'budi.santoso@sdn01.sch.id',
    ownerName: 'Pak Budi Santoso',
    supportedTypes: entry.pack.supportedTypes,
    itemCount: entry.items.length,
    updatedAt: new Date(Date.now() - 86400000).toISOString(),
    items: entry.items.map(recordToUniversalItem),
  })),
];

export async function fetchAdminDashboardSummary(): Promise<{
  ok: boolean;
  data?: AdminDashboardSummary;
  error?: string;
}> {
  if (!isSupabaseConfigured) {
    const tierCounts: Record<SubscriptionTier, number> = {
      free: 0,
      plus: 0,
      pro: 0,
      platinum: 0,
    };
    for (const teacher of previewTeachers) {
      const isActivePaid =
        teacher.license_status === 'active' &&
        teacher.license_tier !== 'free' &&
        (!teacher.license_expires_at ||
          Date.parse(teacher.license_expires_at) > Date.now());
      tierCounts[isActivePaid ? teacher.license_tier : 'free'] += 1;
    }

    return {
      ok: true,
      data: {
        totalTeachers: previewTeachers.length,
        tierCounts,
        unusedCodes: previewLicenseCodes.filter((c) => c.status === 'unused')
          .length,
        activeIfpSessions: previewTeachers.filter(
          (t) => t.active_ifp_session !== null,
        ).length,
        audioStorageBytes: 184 * 1024 * 1024, // 184 MB preview usage vs 1024 MB Free Tier
        audioFileCount: 412,
        audioQuotaBytes: 1073741824,
        isPreviewData: true,
      },
    };
  }

  const client = getSupabaseClient();
  if (!client) return {ok: false, error: 'Klien Supabase tidak tersedia.'};

  const {data, error} = await client.rpc('admin_get_dashboard_summary');
  if (error) return {ok: false, error: error.message};
  if (!data?.ok) {
    return {ok: false, error: data?.error ?? 'Gagal memuat ringkasan Admin.'};
  }

  return {
    ok: true,
    data: {
      totalTeachers: Number(data.total_teachers ?? 0),
      tierCounts: {
        free: Number(data.tier_counts?.free ?? 0),
        plus: Number(data.tier_counts?.plus ?? 0),
        pro: Number(data.tier_counts?.pro ?? 0),
        platinum: Number(data.tier_counts?.platinum ?? 0),
      },
      unusedCodes: Number(data.unused_codes ?? 0),
      activeIfpSessions: Number(data.active_ifp_sessions ?? 0),
      audioStorageBytes: Number(data.audio_storage_bytes ?? 0),
      audioFileCount: Number(data.audio_file_count ?? 0),
      audioQuotaBytes: Number(data.audio_quota_bytes ?? 1073741824),
      isPreviewData: false,
    },
  };
}

export async function fetchAdminLicenseCodes(filters: {
  status?: LicenseCodeStatus | 'ALL';
  tier?: PaidLicenseTier | 'ALL';
  search?: string;
}): Promise<{ok: boolean; codes?: AdminLicenseCodeRecord[]; error?: string}> {
  const status = filters.status ?? 'ALL';
  const tier = filters.tier ?? 'ALL';
  const search = (filters.search ?? '').trim().toLowerCase();

  if (!isSupabaseConfigured) {
    const filtered = previewLicenseCodes.filter((c) => {
      if (status !== 'ALL' && c.status !== status) return false;
      if (tier !== 'ALL' && c.license_tier !== tier) return false;
      if (search) {
        const hay = `${c.code} ${c.batch_label ?? ''} ${c.claimed_by_email ?? ''} ${c.claimed_by_name ?? ''}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });
    return {ok: true, codes: filtered};
  }

  const client = getSupabaseClient();
  if (!client) return {ok: false, error: 'Klien Supabase tidak tersedia.'};

  const {data, error} = await client.rpc('admin_list_license_codes', {
    p_status: status,
    p_tier: tier,
    p_search: search,
  });
  if (error) return {ok: false, error: error.message};
  if (!data?.ok) {
    return {ok: false, error: data?.error ?? 'Gagal memuat daftar kode lisensi.'};
  }
  return {ok: true, codes: (data.codes ?? []) as AdminLicenseCodeRecord[]};
}

export async function generateAdminLicenseCodes(params: {
  count: number;
  tier: PaidLicenseTier;
  planType: LicensePlanType;
  planLabel: string;
  durationDays: number;
  batchLabel: string;
}): Promise<{
  ok: boolean;
  codes?: AdminLicenseCodeRecord[];
  error?: string;
}> {
  if (!isSupabaseConfigured) {
    const batch = generateLicenseCodeBatch({
      count: params.count,
      existingCodes: previewLicenseCodes.map((c) => c.code),
    });
    const nowIso = new Date().toISOString();
    const created: AdminLicenseCodeRecord[] = batch.map((code, idx) => ({
      id: `prev-gen-${Date.now()}-${idx}`,
      code,
      license_tier: params.tier,
      plan_type: params.planType,
      plan_label:
        params.planLabel.trim() ||
        `${params.tier.toUpperCase()} ${params.durationDays} Hari`,
      duration_days: params.durationDays,
      status: 'unused',
      batch_label: params.batchLabel.trim() || null,
      claimed_by: null,
      claimed_by_email: null,
      claimed_by_name: null,
      claimed_at: null,
      created_at: nowIso,
    }));
    previewLicenseCodes = [...created, ...previewLicenseCodes];
    return {ok: true, codes: created};
  }

  const client = getSupabaseClient();
  if (!client) return {ok: false, error: 'Klien Supabase tidak tersedia.'};

  const {data, error} = await client.rpc('admin_generate_license_codes', {
    p_count: params.count,
    p_tier: params.tier,
    p_plan_type: params.planType,
    p_plan_label: params.planLabel,
    p_duration_days: params.durationDays,
    p_batch_label: params.batchLabel,
  });
  if (error) return {ok: false, error: error.message};
  if (!data?.ok) {
    return {ok: false, error: data?.error ?? 'Gagal membuat kode lisensi.'};
  }
  return {ok: true, codes: (data.codes ?? []) as AdminLicenseCodeRecord[]};
}

export async function revokeAdminLicenseCode(
  codeId: string,
): Promise<{ok: boolean; message?: string; error?: string}> {
  if (!isSupabaseConfigured) {
    const target = previewLicenseCodes.find((c) => c.id === codeId);
    if (!target || target.status !== 'unused') {
      return {
        ok: false,
        error: 'Kode tidak ditemukan atau sudah dipakai/dicabut.',
      };
    }
    target.status = 'revoked';
    return {ok: true, message: 'Kode lisensi berhasil dicabut.'};
  }

  const client = getSupabaseClient();
  if (!client) return {ok: false, error: 'Klien Supabase tidak tersedia.'};

  const {data, error} = await client.rpc('admin_revoke_license_code', {
    p_code_id: codeId,
  });
  if (error) return {ok: false, error: error.message};
  if (!data?.ok) {
    return {ok: false, error: data?.error ?? 'Gagal mencabut kode lisensi.'};
  }
  return {ok: true, message: data.message};
}

export async function fetchAdminTeachers(
  search = '',
): Promise<{ok: boolean; teachers?: AdminTeacherRecord[]; error?: string}> {
  const q = search.trim().toLowerCase();

  if (!isSupabaseConfigured) {
    const filtered = previewTeachers.filter((t) => {
      if (!q) return true;
      return `${t.teacher_name} ${t.email} ${t.school_name}`
        .toLowerCase()
        .includes(q);
    });
    return {ok: true, teachers: filtered};
  }

  const client = getSupabaseClient();
  if (!client) return {ok: false, error: 'Klien Supabase tidak tersedia.'};

  const {data, error} = await client.rpc('admin_list_teachers', {
    p_search: q,
  });
  if (error) return {ok: false, error: error.message};
  if (!data?.ok) {
    return {ok: false, error: data?.error ?? 'Gagal memuat daftar guru.'};
  }
  return {ok: true, teachers: (data.teachers ?? []) as AdminTeacherRecord[]};
}

export async function resetAdminTeacherDevices(
  teacherId: string,
): Promise<{ok: boolean; message?: string; error?: string}> {
  if (!isSupabaseConfigured) {
    const teacher = previewTeachers.find((t) => t.id === teacherId);
    if (!teacher) return {ok: false, error: 'Akun guru tidak ditemukan.'};
    const count = teacher.active_devices.length;
    teacher.active_devices = [];
    return {ok: true, message: `${count} slot perangkat berhasil direset.`};
  }

  const client = getSupabaseClient();
  if (!client) return {ok: false, error: 'Klien Supabase tidak tersedia.'};

  const {data, error} = await client.rpc('admin_reset_teacher_devices', {
    p_teacher_id: teacherId,
  });
  if (error) return {ok: false, error: error.message};
  if (!data?.ok) {
    return {ok: false, error: data?.error ?? 'Gagal mereset slot perangkat.'};
  }
  return {ok: true, message: data.message};
}

export async function updateAdminTeacherLicense(params: {
  teacherId: string;
  tier: SubscriptionTier;
  expiresAtIso: string | null;
  planCode?: string;
}): Promise<{ok: boolean; message?: string; error?: string}> {
  if (!isSupabaseConfigured) {
    const teacher = previewTeachers.find((t) => t.id === params.teacherId);
    if (!teacher) return {ok: false, error: 'Akun guru tidak ditemukan.'};
    teacher.license_tier = params.tier;
    if (params.tier === 'free' || !params.expiresAtIso) {
      teacher.license_status = 'free';
      teacher.license_expires_at = null;
    } else {
      teacher.license_expires_at = params.expiresAtIso;
      teacher.license_status =
        Date.parse(params.expiresAtIso) > Date.now() ? 'active' : 'expired';
    }
    teacher.license_plan_code = params.planCode ?? 'admin_grant';
    return {
      ok: true,
      message: `Tier ${teacher.teacher_name} diperbarui ke ${params.tier.toUpperCase()}.`,
    };
  }

  const client = getSupabaseClient();
  if (!client) return {ok: false, error: 'Klien Supabase tidak tersedia.'};

  const {data, error} = await client.rpc('admin_update_teacher_license', {
    p_teacher_id: params.teacherId,
    p_tier: params.tier,
    p_expires_at: params.expiresAtIso,
    p_plan_code: params.planCode ?? 'admin_grant',
  });
  if (error) return {ok: false, error: error.message};
  if (!data?.ok) {
    return {ok: false, error: data?.error ?? 'Gagal memperbarui tier guru.'};
  }
  return {ok: true, message: data.message};
}

export async function forceRevokeAdminIfpSession(
  teacherId: string,
): Promise<{ok: boolean; message?: string; error?: string}> {
  if (!isSupabaseConfigured) {
    const teacher = previewTeachers.find((t) => t.id === teacherId);
    if (!teacher) return {ok: false, error: 'Akun guru tidak ditemukan.'};
    const hadSession = teacher.active_ifp_session !== null;
    teacher.active_ifp_session = null;
    return {
      ok: true,
      message: hadSession
        ? 'Sesi IFP guru berhasil diputus paksa. Layar akan kembali ke gerbang QR/PIN.'
        : 'Tidak ada sesi IFP aktif pada akun guru ini.',
    };
  }

  const client = getSupabaseClient();
  if (!client) return {ok: false, error: 'Klien Supabase tidak tersedia.'};

  const {data, error} = await client.rpc('admin_force_revoke_ifp_session', {
    p_teacher_id: teacherId,
  });
  if (error) return {ok: false, error: error.message};
  if (!data?.ok) {
    return {ok: false, error: data?.error ?? 'Gagal memutus sesi IFP.'};
  }
  return {ok: true, message: data.message};
}

export async function fetchAdminCloudPacks(filters: {
  phase?: EducationPhase | 'ALL';
  visibility?: PackVisibility | 'ALL';
  search?: string;
}): Promise<{ok: boolean; packs?: AdminCloudPackRecord[]; error?: string}> {
  const phase = filters.phase ?? 'ALL';
  const visibility = filters.visibility ?? 'ALL';
  const search = (filters.search ?? '').trim().toLowerCase();

  if (!isSupabaseConfigured) {
    const filtered = previewCloudPacks.filter((p) => {
      if (phase !== 'ALL' && p.phase !== phase) return false;
      if (visibility !== 'ALL' && p.visibility !== visibility) return false;
      if (search) {
        const hay = `${p.title} ${p.subject} ${p.voiceLabel} ${p.authorLabel}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });
    return {ok: true, packs: filtered};
  }

  const client = getSupabaseClient();
  if (!client) return {ok: false, error: 'Klien Supabase tidak tersedia.'};

  const {data, error} = await client.rpc('admin_list_cloud_packs', {
    p_phase: phase,
    p_visibility: visibility,
    p_search: search,
  });
  if (error) return {ok: false, error: error.message};
  if (!data?.ok) {
    return {ok: false, error: data?.error ?? 'Gagal memuat paket soal cloud.'};
  }

  const mapped: AdminCloudPackRecord[] = (
    (data.packs ?? []) as Array<{
      pack: CloudPackRow & {
        is_starter_free?: boolean;
        audience_scope?: string;
        min_tier?: string;
      };
      owner_email?: string;
      owner_name?: string;
      items: CloudQuestionItemRow[];
    }>
  ).map((bundle) => ({
    id: bundle.pack.id,
    title: bundle.pack.title,
    level: bundle.pack.level as EducationLevel,
    phase: bundle.pack.phase as EducationPhase,
    kelas: bundle.pack.kelas ?? '',
    subject: bundle.pack.subject ?? 'Umum',
    bahasa: bundle.pack.bahasa ?? 'id-ID',
    visibility: bundle.pack.visibility as PackVisibility,
    isStarterFree: Boolean(bundle.pack.is_starter_free),
    audienceScope:
      bundle.pack.audience_scope === 'public_all'
        ? 'public_all'
        : 'teacher_only',
    minTier:
      bundle.pack.min_tier === 'plus' ||
      bundle.pack.min_tier === 'pro' ||
      bundle.pack.min_tier === 'platinum'
        ? bundle.pack.min_tier
        : 'free',
    authorLabel: bundle.pack.author_label ?? '',
    voiceLabel: bundle.pack.voice_label ?? '',
    ownerEmail: bundle.owner_email ?? '',
    ownerName: bundle.owner_name ?? bundle.pack.author_label ?? 'Guru',
    supportedTypes: (bundle.pack.supported_types ?? []) as QuestionType[],
    itemCount: Number(bundle.pack.item_count ?? bundle.items?.length ?? 0),
    updatedAt: bundle.pack.updated_at,
    items: (bundle.items ?? []).map(cloudItemRowToUniversal),
  }));

  return {ok: true, packs: mapped};
}

export async function updateAdminCloudPackCuration(params: {
  packId: string;
  title: string;
  subject: string;
  phase: EducationPhase;
  voiceLabel: string;
  authorLabel: string;
  visibility: PackVisibility;
  isStarterFree: boolean;
  audienceScope?: PackAudienceScope;
  minTier?: SubscriptionTier;
  editedItems?: UniversalQuestionItem[];
}): Promise<{ok: boolean; message?: string; error?: string}> {
  const safeStarterFree =
    params.visibility === 'private' ? false : params.isStarterFree;
  const safeAudienceScope: PackAudienceScope =
    params.visibility === 'private'
      ? 'teacher_only'
      : (params.audienceScope ?? 'teacher_only');
  const safeMinTier: SubscriptionTier = params.minTier ?? 'free';

  if (!isSupabaseConfigured) {
    previewCloudPacks = previewCloudPacks.map((pack) =>
      pack.id === params.packId
        ? {
            ...pack,
            title: params.title.trim() || pack.title,
            subject: params.subject.trim() || pack.subject,
            phase: params.phase,
            voiceLabel: params.voiceLabel.trim(),
            authorLabel: params.authorLabel.trim(),
            visibility: params.visibility,
            isStarterFree: safeStarterFree,
            audienceScope: safeAudienceScope,
            minTier: safeMinTier,
            updatedAt: new Date().toISOString(),
            items: params.editedItems ?? pack.items,
          }
        : pack,
    );
    return {
      ok: true,
      message: `Kurasi "${params.title}" tersimpan (${params.visibility}${safeAudienceScope === 'public_all' ? ` · Siswa & Umum (${safeMinTier.toUpperCase()})` : ''}).`,
    };
  }

  const client = getSupabaseClient();
  if (!client) return {ok: false, error: 'Klien Supabase tidak tersedia.'};

  const itemsJson = params.editedItems
    ? params.editedItems.map((item) => {
        const payload: Record<string, unknown> = {};
        if (item.tipe === 'pilihan_ganda') {
          payload.opsi = item.opsi;
          payload.kunci = item.kunci;
          if (item.kunci_ganda && item.kunci_ganda.length >= 2) {
            payload.kunci_ganda = [...item.kunci_ganda];
          }
        } else if (item.tipe === 'boolean') {
          payload.kunci = item.kunci;
          payload.label_benar = item.label_benar;
          payload.label_salah = item.label_salah;
        } else if (item.tipe === 'pair') {
          payload.pasangan = item.pasangan;
        } else if (item.tipe === 'sequence') {
          payload.urutan = item.urutan;
        } else if (item.tipe === 'group') {
          payload.kategori = item.kategori;
          payload.item_kategori = item.item_kategori;
        } else if (item.tipe === 'media_clue') {
          payload.jawaban = item.jawaban;
          payload.petunjuk = item.petunjuk;
        }
        if (item.difficulty) {
          payload.difficulty = item.difficulty;
        }
        if (item.hint) {
          payload.hint = item.hint;
        }
        return {
          id: item.id,
          prompt: item.pertanyaan,
          pembahasan: item.pembahasan,
          payload,
        };
      })
    : null;

  const {data, error} = await client.rpc('admin_update_cloud_pack_curation', {
    p_pack_id: params.packId,
    p_title: params.title,
    p_subject: params.subject,
    p_phase: params.phase,
    p_voice_label: params.voiceLabel,
    p_author_label: params.authorLabel,
    p_visibility: params.visibility,
    p_is_starter_free: safeStarterFree,
    p_items_json: itemsJson,
  });

  if (error) return {ok: false, error: error.message};
  if (!data?.ok) {
    return {
      ok: false,
      error: data?.error ?? 'Gagal menyimpan kurasi paket soal.',
    };
  }

  // Persist Stage 3A audience_scope & min_tier access control when RPC is available
  if (params.audienceScope !== undefined || params.minTier !== undefined) {
    const accessRes = await client.rpc('admin_update_cloud_pack_access', {
      p_pack_id: params.packId,
      p_audience_scope: safeAudienceScope,
      p_min_tier: safeMinTier,
    });
    if (accessRes.data && !accessRes.data.ok) {
      return {
        ok: false,
        error:
          accessRes.data.error ??
          'Kurasi tersimpan, namun gagal memperbarui akses Siswa/Umum.',
      };
    }
  }

  return {ok: true, message: data.message};
}
