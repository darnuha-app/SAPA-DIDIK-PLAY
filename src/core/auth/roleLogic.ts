import type {UserRole} from './licenseGrace';

export const USER_ROLES = [
  'student',
  'general',
  'teacher',
  'root_admin',
] as const satisfies readonly UserRole[];

export const SELF_SIGNUP_ROLES = [
  'student',
  'general',
  'teacher',
] as const;

export type SelfSignupRole = (typeof SELF_SIGNUP_ROLES)[number];

export const ROLE_LABELS: Record<UserRole, string> = {
  student: 'Siswa',
  general: 'Umum',
  teacher: 'Guru',
  root_admin: 'Pengelola Aplikasi',
};

export const ROLE_SHORT_DESCRIPTIONS: Record<SelfSignupRole, string> = {
  student: 'Mainkan game edukasi dan pilih paket soal yang tersedia.',
  general: 'Akses permainan belajar interaktif secara mandiri.',
  teacher: 'Buat paket soal, gunakan AI, dan tampilkan di layar kelas.',
};

export const INTERNAL_USERNAME_EMAIL_DOMAIN = 'akun.sapadidik.local';
export const USERNAME_REGEX = /^[a-z0-9._]{3,24}$/;
const SIMPLE_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const RESERVED_USERNAMES = new Set([
  'admin',
  'administrator',
  'root',
  'root_admin',
  'rootadmin',
  'superadmin',
  'system',
  'sapadidik',
  'support',
  'moderator',
  'guest',
  'tamu',
]);

export function normalizeUserRole(
  raw: unknown,
  fallback: UserRole = 'teacher',
): UserRole {
  if (
    raw === 'student' ||
    raw === 'general' ||
    raw === 'teacher' ||
    raw === 'root_admin'
  ) {
    return raw;
  }
  return fallback;
}

/**
 * Strictly sanitizes a self-registration role selection.
 * Blocks privilege escalation to 'root_admin' and falls back to least-privilege ('student').
 */
export function sanitizeSignupRole(
  raw: unknown,
  fallback: SelfSignupRole = 'student',
): SelfSignupRole {
  if (raw === 'student' || raw === 'general' || raw === 'teacher') {
    return raw;
  }
  return fallback;
}

export function getRoleLabel(role: UserRole | null | undefined): string {
  if (!role) return 'Tamu';
  return ROLE_LABELS[role] ?? 'Pengguna';
}

export function isRootAdminRole(role: UserRole | null | undefined): boolean {
  return role === 'root_admin';
}

export function canAccessTeacherWorkspace(
  role: UserRole | null | undefined,
): boolean {
  return role === 'teacher' || role === 'root_admin';
}

export function canCreateOrEditPacks(
  role: UserRole | null | undefined,
): boolean {
  return role === 'teacher' || role === 'root_admin';
}

export function canUseSchoolBoardQr(
  role: UserRole | null | undefined,
): boolean {
  return role === 'teacher' || role === 'root_admin';
}

export function canAccessAdminDashboard(
  role: UserRole | null | undefined,
): boolean {
  return role === 'root_admin';
}

export function isPlayerOnlyRole(role: UserRole | null | undefined): boolean {
  return !canAccessTeacherWorkspace(role);
}

export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase();
}

export function validateUsername(
  raw: string,
  options?: {checkReserved?: boolean},
): {valid: boolean; normalized: string; error: string | null} {
  const normalized = normalizeUsername(raw);
  const checkReserved = options?.checkReserved ?? true;

  if (!normalized) {
    return {
      valid: false,
      normalized,
      error: 'Username wajib diisi.',
    };
  }

  if (normalized.length < 3 || normalized.length > 24) {
    return {
      valid: false,
      normalized,
      error: 'Username harus terdiri dari 3 hingga 24 karakter.',
    };
  }

  if (!USERNAME_REGEX.test(normalized)) {
    return {
      valid: false,
      normalized,
      error:
        'Username hanya boleh memakai huruf kecil, angka, titik (.), atau garis bawah (_).',
    };
  }

  if (
    normalized.startsWith('.') ||
    normalized.endsWith('.') ||
    normalized.includes('..')
  ) {
    return {
      valid: false,
      normalized,
      error:
        'Username tidak boleh diawali/diakhiri titik atau memakai dua titik berurutan.',
    };
  }

  if (checkReserved && RESERVED_USERNAMES.has(normalized)) {
    return {
      valid: false,
      normalized,
      error: 'Username ini dicadangkan oleh sistem. Silakan pilih nama lain.',
    };
  }

  return {valid: true, normalized, error: null};
}

export function usernameToInternalEmail(username: string): string {
  const normalized = normalizeUsername(username);
  return `${normalized}@${INTERNAL_USERNAME_EMAIL_DOMAIN}`;
}

export function isInternalUsernameEmail(
  email: string | null | undefined,
): boolean {
  if (!email) return false;
  return email
    .trim()
    .toLowerCase()
    .endsWith(`@${INTERNAL_USERNAME_EMAIL_DOMAIN}`);
}

export function extractDisplayIdentifier(params: {
  username?: string | null;
  email?: string | null;
}): string {
  if (params.username && params.username.trim()) {
    return `@${normalizeUsername(params.username)}`;
  }
  if (params.email && !isInternalUsernameEmail(params.email)) {
    return params.email.trim().toLowerCase();
  }
  if (params.email && isInternalUsernameEmail(params.email)) {
    const localPart = params.email.split('@')[0]?.trim().toLowerCase();
    if (localPart) return `@${localPart}`;
  }
  return '';
}

/**
 * Resolves a single Login input (either Username OR legacy Email like adminsapadidik@gmail.com)
 * into the email address passed to Supabase signInWithPassword.
 */
export function resolveLoginIdentifierToEmail(rawInput: string): {
  ok: boolean;
  email: string;
  kind: 'email' | 'username';
  normalizedIdentifier: string;
  error: string | null;
} {
  const trimmed = rawInput.trim().toLowerCase();
  if (!trimmed) {
    return {
      ok: false,
      email: '',
      kind: 'username',
      normalizedIdentifier: '',
      error: 'Masukkan username atau email akun Anda.',
    };
  }

  // Strip optional leading '@' if user typed '@budi123' (not an email address)
  const withoutLeadingAt =
    trimmed.startsWith('@') && !trimmed.slice(1).includes('@')
      ? trimmed.slice(1)
      : trimmed;

  if (withoutLeadingAt.includes('@')) {
    if (!SIMPLE_EMAIL_REGEX.test(withoutLeadingAt)) {
      return {
        ok: false,
        email: '',
        kind: 'email',
        normalizedIdentifier: withoutLeadingAt,
        error: 'Format email tidak valid.',
      };
    }
    return {
      ok: true,
      email: withoutLeadingAt,
      kind: 'email',
      normalizedIdentifier: withoutLeadingAt,
      error: null,
    };
  }

  const check = validateUsername(withoutLeadingAt, {checkReserved: false});
  if (!check.valid) {
    return {
      ok: false,
      email: '',
      kind: 'username',
      normalizedIdentifier: check.normalized,
      error: check.error,
    };
  }

  return {
    ok: true,
    email: usernameToInternalEmail(check.normalized),
    kind: 'username',
    normalizedIdentifier: check.normalized,
    error: null,
  };
}
