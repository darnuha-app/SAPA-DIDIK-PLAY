import {
  buildFriendlyDeviceLabel,
  clearAuthCacheSlot,
  detectPersonalDeviceType,
  getOrCreatePersonalDeviceFingerprint,
  saveSignedLicenseToAuthCache,
  type PersonalDeviceType,
} from './authCache';
import {
  isValidLicenseCodeFormat,
  normalizeLicenseCode,
  type SignedLicensePayload,
} from './licenseGrace';
import {getSupabaseClient, isSupabaseConfigured} from './supabaseClient';
import type {LocalTeacherProfile} from '../storage/schema';

export interface RegisteredDeviceRecord {
  id: string;
  device_fingerprint: string;
  device_type: PersonalDeviceType;
  device_label: string;
  registered_at: string;
  last_seen_at: string;
  revoked_at: string | null;
}

export interface IFPPairingSession {
  sessionId: string;
  pinCode: string;
  qrToken: string;
  pairingSecret: string;
  pinExpiresAt: string;
  isLocalPreview?: boolean;
}

export interface ActiveIFPSessionInfo {
  sessionId: string;
  pairingSecret: string;
  teacherName: string;
  schoolName: string;
  activeClassName: string;
  authorizedAt: string;
  licensePayload: SignedLicensePayload | null;
  isLocalPreview?: boolean;
}

export interface IFPPollResult {
  ok: boolean;
  status: 'pending' | 'active' | 'revoked' | 'expired';
  revokeReason?: string | null;
  teacherName?: string;
  schoolName?: string;
  activeClassName?: string;
  authorizedAt?: string;
  licensePayload?: SignedLicensePayload | null;
}

export interface TeacherActiveIFPRecord {
  id: string;
  device_label: string;
  authorized_at: string | null;
  last_activity_at: string;
  status: string;
}

export interface ActionResult<T = undefined> {
  ok: boolean;
  data?: T;
  message?: string;
  error?: string;
  code?: string;
  occupiedDeviceId?: string;
  occupiedDeviceLabel?: string;
}

function unconfiguredError(): ActionResult<never> {
  return {
    ok: false,
    error:
      'Supabase belum dikonfigurasi. Isi VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY di .env sesuai panduan supabase/README.md.',
  };
}

export async function signInTeacherWithEmail(
  email: string,
  password: string,
): Promise<ActionResult<{userId: string; email: string}>> {
  const client = getSupabaseClient();
  if (!client) return unconfiguredError();

  const cleanEmail = email.trim();
  if (!cleanEmail || !password) {
    return {ok: false, error: 'Email dan kata sandi wajib diisi.'};
  }

  const {data, error} = await client.auth.signInWithPassword({
    email: cleanEmail,
    password,
  });

  if (error || !data.user) {
    return {
      ok: false,
      error:
        error?.message === 'Invalid login credentials'
          ? 'Email atau kata sandi salah. Periksa kembali kredensial Anda.'
          : error?.message ?? 'Gagal masuk ke akun guru.',
    };
  }

  return {
    ok: true,
    data: {userId: data.user.id, email: data.user.email ?? cleanEmail},
  };
}

export async function signUpTeacherWithEmail(params: {
  email: string;
  password: string;
  teacherName: string;
  schoolName: string;
}): Promise<ActionResult<{needsEmailConfirm: boolean}>> {
  const client = getSupabaseClient();
  if (!client) return unconfiguredError();

  const cleanEmail = params.email.trim();
  if (!cleanEmail || params.password.length < 6) {
    return {
      ok: false,
      error: 'Masukkan email valid dan kata sandi minimal 6 karakter.',
    };
  }

  const {data, error} = await client.auth.signUp({
    email: cleanEmail,
    password: params.password,
    options: {
      data: {
        teacher_name: params.teacherName.trim() || 'Guru SapaDidik',
        school_name: params.schoolName.trim() || 'Sekolah Belum Diatur',
      },
    },
  });

  if (error) {
    return {ok: false, error: error.message};
  }

  return {
    ok: true,
    data: {needsEmailConfirm: !data.session},
    message: data.session
      ? 'Akun guru berhasil dibuat dan masuk.'
      : 'Pendaftaran berhasil! Periksa kotak masuk email Anda untuk konfirmasi akun.',
  };
}

export async function signInTeacherWithGoogle(): Promise<ActionResult> {
  const client = getSupabaseClient();
  if (!client) return unconfiguredError();

  const {error} = await client.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: window.location.origin,
    },
  });

  if (error) {
    return {ok: false, error: error.message};
  }
  return {ok: true};
}

export async function signOutTeacher(): Promise<void> {
  const client = getSupabaseClient();
  if (client) {
    await client.auth.signOut().catch(() => {});
  }
  await clearAuthCacheSlot();
}

export async function syncSignedLicenseFromServer(): Promise<
  ActionResult<SignedLicensePayload>
> {
  const client = getSupabaseClient();
  if (!client) return unconfiguredError();

  const {data, error} = await client.rpc('get_signed_license_status');
  if (error) {
    return {ok: false, error: 'Gagal menyegarkan status lisensi dari server.'};
  }

  const res = data as {
    ok?: boolean;
    error?: string;
    payload?: SignedLicensePayload;
  } | null;

  if (!res?.ok || !res.payload) {
    return {ok: false, error: res?.error ?? 'Status lisensi tidak tersedia.'};
  }

  await saveSignedLicenseToAuthCache(res.payload);
  return {ok: true, data: res.payload};
}

export async function redeemLicenseCodeViaRpc(
  rawCode: string,
): Promise<ActionResult<SignedLicensePayload>> {
  const normalized = normalizeLicenseCode(rawCode);
  if (!isValidLicenseCodeFormat(normalized)) {
    return {
      ok: false,
      error: 'Format kode lisensi harus SPD-XXXX-XXXX (contoh: SPD-TRIL-0014).',
    };
  }

  const client = getSupabaseClient();
  if (!client) return unconfiguredError();

  const {data, error} = await client.rpc('redeem_license_code', {
    p_code: normalized,
  });

  if (error) {
    return {
      ok: false,
      error:
        'Tidak dapat menghubungi server lisensi. Pastikan internet aktif lalu coba lagi.',
    };
  }

  const res = data as {
    ok?: boolean;
    message?: string;
    error?: string;
    payload?: SignedLicensePayload;
  } | null;

  if (!res?.ok || !res.payload) {
    return {
      ok: false,
      error: res?.error ?? 'Kode lisensi gagal diklaim.',
    };
  }

  await saveSignedLicenseToAuthCache(res.payload);
  return {
    ok: true,
    data: res.payload,
    message: res.message ?? 'Lisensi PRO berhasil diaktifkan!',
  };
}

export async function updateTeacherProfileOnServer(
  profile: LocalTeacherProfile,
): Promise<ActionResult> {
  const client = getSupabaseClient();
  if (!client) return unconfiguredError();

  const {
    data: {user},
  } = await client.auth.getUser();
  if (!user) {
    return {ok: false, error: 'Sesi guru belum aktif.'};
  }

  const {error} = await client
    .from('profiles')
    .update({
      teacher_name: profile.teacherName,
      school_name: profile.schoolName,
      active_class_name: profile.activeClassName,
    })
    .eq('id', user.id);

  if (error) {
    return {ok: false, error: 'Gagal menyimpan profil ke server.'};
  }
  return {ok: true};
}

export async function registerCurrentPersonalDevice(
  deviceTypeOverride?: PersonalDeviceType,
): Promise<ActionResult<{deviceId: string; deviceType: PersonalDeviceType}>> {
  const client = getSupabaseClient();
  if (!client) return unconfiguredError();

  const fingerprint = await getOrCreatePersonalDeviceFingerprint();
  const deviceType = deviceTypeOverride ?? detectPersonalDeviceType();
  const deviceLabel = buildFriendlyDeviceLabel(deviceType);

  const {data, error} = await client.rpc('register_personal_device', {
    p_device_fingerprint: fingerprint,
    p_device_type: deviceType,
    p_device_label: deviceLabel,
  });

  if (error) {
    return {
      ok: false,
      error: 'Gagal mendaftarkan slot perangkat pribadi di server.',
    };
  }

  const res = data as {
    ok?: boolean;
    device_id?: string;
    code?: string;
    occupied_device_id?: string;
    occupied_device_label?: string;
    error?: string;
  } | null;

  if (!res?.ok) {
    return {
      ok: false,
      code: res?.code,
      occupiedDeviceId: res?.occupied_device_id,
      occupiedDeviceLabel: res?.occupied_device_label,
      error: res?.error ?? 'Slot perangkat penuh.',
    };
  }

  return {
    ok: true,
    data: {deviceId: res.device_id ?? '', deviceType},
  };
}

export async function listRegisteredPersonalDevices(): Promise<
  RegisteredDeviceRecord[]
> {
  const client = getSupabaseClient();
  if (!client) return [];

  const {data, error} = await client
    .from('user_devices')
    .select(
      'id, device_fingerprint, device_type, device_label, registered_at, last_seen_at, revoked_at',
    )
    .is('revoked_at', null)
    .order('registered_at', {ascending: false});

  if (error || !data) {
    return [];
  }
  return data as RegisteredDeviceRecord[];
}

export async function revokePersonalDeviceViaRpc(
  deviceId: string,
): Promise<ActionResult> {
  const client = getSupabaseClient();
  if (!client) return unconfiguredError();

  const {data, error} = await client.rpc('revoke_personal_device', {
    p_device_id: deviceId,
  });

  if (error) {
    return {ok: false, error: 'Gagal mencabut perangkat terdaftar.'};
  }

  const res = data as {ok?: boolean; message?: string; error?: string} | null;
  if (!res?.ok) {
    return {ok: false, error: res?.error ?? 'Perangkat gagal dicabut.'};
  }

  return {ok: true, message: res.message};
}

// ============================================================================
// IFP TEACHING SESSION RPCs (Zero-Password QR + 6-Digit PIN, Anti-Sharing)
// ============================================================================

export async function createIFPPairingSessionViaRpc(
  deviceLabel = 'Layar Mengajar IFP',
): Promise<ActionResult<IFPPairingSession>> {
  const client = getSupabaseClient();
  if (!client) {
    return unconfiguredError();
  }

  const {data, error} = await client.rpc('create_ifp_pairing_session', {
    p_device_label: deviceLabel,
  });

  if (error) {
    return {
      ok: false,
      error: 'Gagal membuat kode QR/PIN baru. Pastikan layar IFP terhubung internet.',
    };
  }

  const res = data as {
    ok?: boolean;
    session_id?: string;
    pin_code?: string;
    qr_token?: string;
    pairing_secret?: string;
    pin_expires_at?: string;
    error?: string;
  } | null;

  if (!res?.ok || !res.session_id || !res.pin_code || !res.qr_token || !res.pairing_secret) {
    return {ok: false, error: res?.error ?? 'Gagal membuat sesi pairing IFP.'};
  }

  return {
    ok: true,
    data: {
      sessionId: res.session_id,
      pinCode: res.pin_code,
      qrToken: res.qr_token,
      pairingSecret: res.pairing_secret,
      pinExpiresAt: res.pin_expires_at ?? new Date(Date.now() + 120_000).toISOString(),
    },
  };
}

export async function authorizeIFPSessionViaRpc(input: {
  pinCode?: string;
  qrToken?: string;
}): Promise<ActionResult<{sessionId: string; replacedPrevious: number}>> {
  const client = getSupabaseClient();
  if (!client) return unconfiguredError();

  const {data, error} = await client.rpc('authorize_ifp_session', {
    p_pin_code: input.pinCode ?? null,
    p_qr_token: input.qrToken ?? null,
  });

  if (error) {
    return {
      ok: false,
      error: 'Gagal menghubungi server untuk menghubungkan Layar Mengajar.',
    };
  }

  const res = data as {
    ok?: boolean;
    session_id?: string;
    replaced_previous_sessions?: number;
    message?: string;
    error?: string;
  } | null;

  if (!res?.ok || !res.session_id) {
    return {
      ok: false,
      error: res?.error ?? 'PIN atau QR tidak valid atau sudah kedaluwarsa.',
    };
  }

  return {
    ok: true,
    data: {
      sessionId: res.session_id,
      replacedPrevious: res.replaced_previous_sessions ?? 0,
    },
    message: res.message ?? 'Layar Mengajar berhasil dihubungkan!',
  };
}

export async function pollIFPSessionStatusViaRpc(
  sessionId: string,
  pairingSecret: string,
): Promise<IFPPollResult | null> {
  const client = getSupabaseClient();
  if (!client) return null;

  const {data, error} = await client.rpc('poll_ifp_session_status', {
    p_session_id: sessionId,
    p_pairing_secret: pairingSecret,
  });

  if (error || !data) {
    // Network offline or transient error: return null so IFP stays active offline!
    return null;
  }

  const res = data as {
    ok?: boolean;
    status?: IFPPollResult['status'];
    revoke_reason?: string | null;
    teacher_name?: string;
    school_name?: string;
    active_class_name?: string;
    authorized_at?: string;
    license_payload?: SignedLicensePayload | null;
  };

  return {
    ok: Boolean(res.ok),
    status: res.status ?? 'pending',
    revokeReason: res.revoke_reason ?? null,
    teacherName: res.teacher_name,
    schoolName: res.school_name,
    activeClassName: res.active_class_name,
    authorizedAt: res.authorized_at,
    licensePayload: res.license_payload ?? null,
  };
}

export async function touchIFPSessionActivityViaRpc(
  sessionId: string,
  pairingSecret: string,
): Promise<void> {
  const client = getSupabaseClient();
  if (!client) return;
  await client
    .rpc('touch_ifp_session_activity', {
      p_session_id: sessionId,
      p_pairing_secret: pairingSecret,
    })
    .then(() => undefined, () => undefined);
}

export async function revokeIFPSessionViaRpc(
  sessionId: string,
  pairingSecret?: string | null,
  reason: string = 'teacher_exit',
): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return true;

  const {data, error} = await client.rpc('revoke_ifp_session', {
    p_session_id: sessionId,
    p_pairing_secret: pairingSecret ?? null,
    p_reason: reason,
  });

  if (error) return false;
  return Boolean((data as {ok?: boolean} | null)?.ok);
}

export async function listActiveIFPSessionsForTeacher(): Promise<
  TeacherActiveIFPRecord[]
> {
  const client = getSupabaseClient();
  if (!client) return [];

  const {data, error} = await client
    .from('ifp_sessions')
    .select('id, device_label, authorized_at, last_activity_at, status')
    .eq('status', 'active')
    .order('authorized_at', {ascending: false});

  if (error || !data) return [];
  return data as TeacherActiveIFPRecord[];
}

export {isSupabaseConfigured};
