import React, {useEffect, useState} from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  LogIn,
  UserPlus,
  X,
} from 'lucide-react';
import {
  checkUsernameAvailabilityViaRpc,
  isSupabaseConfigured,
  signInTeacherWithGoogle,
  signInWithUsernameOrEmail,
  signUpWithUsername,
} from './authService';
import {
  normalizeUsername,
  ROLE_LABELS,
  ROLE_SHORT_DESCRIPTIONS,
  SELF_SIGNUP_ROLES,
  validateUsername,
  type SelfSignupRole,
} from './roleLogic';

export interface AuthFormContentProps {
  isOnline: boolean;
  initialMode?: 'login' | 'register';
  reasonBanner?: string | null;
  onAuthSuccess: () => Promise<void> | void;
  compactHeader?: boolean;
}

export const AuthFormContent: React.FC<AuthFormContentProps> = ({
  isOnline,
  initialMode = 'login',
  reasonBanner,
  onAuthSuccess,
  compactHeader = false,
}) => {
  const [authMode, setAuthMode] = useState<'login' | 'register'>(initialMode);
  const [identifierInput, setIdentifierInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Registration-only fields (strictly Nama Lengkap, Username, Password, Role Dropdown)
  const [fullNameInput, setFullNameInput] = useState('');
  const [usernameInput, setUsernameInput] = useState('');
  const [roleInput, setRoleInput] = useState<SelfSignupRole>('student');
  const [usernameCheckState, setUsernameCheckState] = useState<{
    status: 'idle' | 'checking' | 'available' | 'invalid';
    message: string | null;
  }>({status: 'idle', message: null});

  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{
    type: 'error' | 'success';
    text: string;
  } | null>(null);

  useEffect(() => {
    setAuthMode(initialMode);
    setNotice(null);
  }, [initialMode]);

  const handleUsernameBlur = async () => {
    const raw = usernameInput.trim();
    if (!raw) {
      setUsernameCheckState({status: 'idle', message: null});
      return;
    }
    const local = validateUsername(raw);
    if (!local.valid) {
      setUsernameCheckState({status: 'invalid', message: local.error});
      return;
    }
    if (!isOnline || !isSupabaseConfigured) {
      setUsernameCheckState({
        status: 'available',
        message: `@${local.normalized} siap digunakan.`,
      });
      return;
    }
    setUsernameCheckState({status: 'checking', message: 'Memeriksa username...'});
    const res = await checkUsernameAvailabilityViaRpc(local.normalized);
    setUsernameCheckState(
      res.available
        ? {status: 'available', message: `@${res.normalized} tersedia.`}
        : {
            status: 'invalid',
            message: res.reason ?? 'Username sudah digunakan.',
          },
    );
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setNotice(null);

    if (authMode === 'login') {
      const res = await signInWithUsernameOrEmail(
        identifierInput,
        passwordInput,
      );
      setBusy(false);
      if (!res.ok) {
        setNotice({type: 'error', text: res.error ?? 'Gagal masuk ke akun.'});
        return;
      }
      setPasswordInput('');
      setNotice({type: 'success', text: 'Berhasil masuk ke akun Anda.'});
      await onAuthSuccess();
      return;
    }

    const res = await signUpWithUsername({
      fullName: fullNameInput,
      username: usernameInput,
      password: passwordInput,
      role: roleInput,
    });
    setBusy(false);
    if (!res.ok) {
      setNotice({type: 'error', text: res.error ?? 'Pendaftaran gagal.'});
      return;
    }

    setPasswordInput('');
    if (res.data?.needsEmailConfirm) {
      setIdentifierInput(normalizeUsername(usernameInput));
      setAuthMode('login');
      setNotice({
        type: 'success',
        text:
          res.message ??
          'Akun berhasil dibuat. Silakan masuk menggunakan username dan kata sandi Anda.',
      });
      return;
    }

    setNotice({
      type: 'success',
      text: res.message ?? 'Akun berhasil dibuat dan langsung masuk.',
    });
    await onAuthSuccess();
  };

  const handleGoogleLogin = async () => {
    setBusy(true);
    setNotice(null);
    const res = await signInTeacherWithGoogle();
    setBusy(false);
    if (!res.ok) {
      setNotice({
        type: 'error',
        text: res.error ?? 'Gagal masuk dengan Google.',
      });
    }
  };

  return (
    <div data-testid="auth-form-container">
      {!compactHeader && (
        <div className="space-y-3 border-b border-[#EFECE6] pb-3.5">
          <div className="min-w-0 pr-9">
            <h2 className="font-display text-lg font-extrabold tracking-tight text-[#151B26]">
              {authMode === 'login' ? 'Masuk ke Akun' : 'Daftar Akun Baru'}
            </h2>
            <p className="mt-0.5 text-xs text-[#5F6A7B]">
              {authMode === 'login'
                ? 'Masukkan username atau email akun Anda.'
                : 'Pilih peran Siswa, Umum, atau Guru sesuai kebutuhan.'}
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Mode masuk atau daftar"
            className="grid grid-cols-2 rounded-xl bg-[#EFECE6] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={authMode === 'login'}
              data-testid="auth-tab-login"
              onClick={() => {
                setAuthMode('login');
                setNotice(null);
              }}
              className={`min-h-[36px] rounded-lg px-3 text-xs font-bold whitespace-nowrap ${
                authMode === 'login'
                  ? 'bg-white text-[#151B26] shadow-xs'
                  : 'bg-transparent text-[#5F6A7B] hover:text-[#151B26]'
              }`}
            >
              Masuk
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={authMode === 'register'}
              data-testid="auth-tab-register"
              onClick={() => {
                setAuthMode('register');
                setNotice(null);
              }}
              className={`min-h-[36px] rounded-lg px-3 text-xs font-bold whitespace-nowrap ${
                authMode === 'register'
                  ? 'bg-white text-[#151B26] shadow-xs'
                  : 'bg-transparent text-[#5F6A7B] hover:text-[#151B26]'
              }`}
            >
              Daftar
            </button>
          </div>
        </div>
      )}

      {reasonBanner && (
        <div
          role="status"
          className="mt-3.5 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-3.5 py-2.5 text-xs font-semibold text-[#1E3A8A]"
        >
          {reasonBanner}
        </div>
      )}

      {!isSupabaseConfigured && (
        <div
          role="status"
          className="mt-3.5 rounded-xl border border-[#FDE68A] bg-[#FEF7E6] px-3.5 py-2.5 text-xs font-semibold text-[#92400E]"
        >
          Layanan akun cloud belum dihubungkan di lingkungan pratinjau ini.
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
        {authMode === 'login' ? (
          <>
            <div>
              <label
                htmlFor="auth-identifier-input"
                className="block text-xs font-bold text-[#3D4756]"
              >
                Username atau Email
              </label>
              <input
                id="auth-identifier-input"
                data-testid="auth-identifier-input"
                type="text"
                autoComplete="username"
                required
                value={identifierInput}
                onChange={(e) => setIdentifierInput(e.target.value)}
                placeholder="Contoh: budi_sd4 atau nama@sekolah.sch.id"
                className="mt-1 min-h-[44px] w-full rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-3.5 text-sm font-medium text-[#151B26] focus:border-[#1B4FD8] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="auth-password-input"
                className="block text-xs font-bold text-[#3D4756]"
              >
                Kata Sandi
              </label>
              <div className="relative mt-1">
                <input
                  id="auth-password-input"
                  data-testid="auth-password-input"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  minLength={6}
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="Masukkan kata sandi"
                  className="min-h-[44px] w-full rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] pl-3.5 pr-11 text-sm font-medium text-[#151B26] focus:border-[#1B4FD8] focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={
                    showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'
                  }
                  className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-[#5F6A7B] hover:bg-[#EFECE6]"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>
          </>
        ) : (
          <>
            <div>
              <label
                htmlFor="reg-fullname-input"
                className="block text-xs font-bold text-[#3D4756]"
              >
                Nama Lengkap
              </label>
              <input
                id="reg-fullname-input"
                data-testid="reg-fullname-input"
                type="text"
                autoComplete="name"
                required
                minLength={2}
                value={fullNameInput}
                onChange={(e) => setFullNameInput(e.target.value)}
                placeholder="Nama lengkap Anda"
                className="mt-1 min-h-[44px] w-full rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-3.5 text-sm font-medium text-[#151B26] focus:border-[#1B4FD8] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="reg-username-input"
                className="block text-xs font-bold text-[#3D4756]"
              >
                Username
              </label>
              <input
                id="reg-username-input"
                data-testid="reg-username-input"
                type="text"
                autoComplete="username"
                required
                minLength={3}
                maxLength={24}
                value={usernameInput}
                onChange={(e) => {
                  const cleaned = e.target.value
                    .toLowerCase()
                    .replace(/[^a-z0-9._]/g, '');
                  setUsernameInput(cleaned);
                  setUsernameCheckState({status: 'idle', message: null});
                }}
                onBlur={() => void handleUsernameBlur()}
                placeholder="contoh: rina_kelas4 (huruf kecil & angka)"
                className="mt-1 min-h-[44px] w-full rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-3.5 font-mono-data text-sm font-semibold text-[#151B26] placeholder:font-sans placeholder:font-normal focus:border-[#1B4FD8] focus:bg-white focus:outline-none"
              />
              {usernameCheckState.message && (
                <p
                  className={`mt-1 text-[11px] font-semibold ${
                    usernameCheckState.status === 'invalid'
                      ? 'text-[#B91C1C]'
                      : usernameCheckState.status === 'available'
                        ? 'text-[#0F766E]'
                        : 'text-[#5F6A7B]'
                  }`}
                >
                  {usernameCheckState.message}
                </p>
              )}
            </div>

            <div className="space-y-3.5">
              <div>
                <label
                  htmlFor="reg-password-input"
                  className="block text-xs font-bold text-[#3D4756]"
                >
                  Kata Sandi
                </label>
                <div className="relative mt-1">
                  <input
                    id="reg-password-input"
                    data-testid="reg-password-input"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    minLength={6}
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    placeholder="Minimal 6 karakter"
                    className="min-h-[44px] w-full rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] pl-3.5 pr-11 text-sm font-medium text-[#151B26] focus:border-[#1B4FD8] focus:bg-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={
                      showPassword
                        ? 'Sembunyikan kata sandi'
                        : 'Lihat kata sandi'
                    }
                    className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-[#5F6A7B] hover:bg-[#EFECE6]"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="reg-role-select"
                  className="block text-xs font-bold text-[#3D4756]"
                >
                  Daftar Sebagai
                </label>
                <select
                  id="reg-role-select"
                  data-testid="reg-role-select"
                  value={roleInput}
                  onChange={(e) =>
                    setRoleInput(e.target.value as SelfSignupRole)
                  }
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-[#DFDCD4] bg-[#F9F8F5] px-3 text-sm font-semibold text-[#151B26] focus:border-[#1B4FD8] focus:bg-white focus:outline-none"
                >
                  {SELF_SIGNUP_ROLES.map((role) => (
                    <option key={role} value={role}>
                      {ROLE_LABELS[role]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <p className="rounded-xl bg-[#F9F8F5] px-3 py-2 text-xs text-[#5F6A7B]">
              <strong className="text-[#151B26]">
                {ROLE_LABELS[roleInput]}:
              </strong>{' '}
              {ROLE_SHORT_DESCRIPTIONS[roleInput]} Sekolah, kelas, dan hobi bisa
              dilengkapi nanti di halaman Profil.
            </p>
          </>
        )}

        {notice && (
          <p
            role="alert"
            data-testid="auth-form-notice"
            className={`flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-semibold ${
              notice.type === 'error'
                ? 'bg-[#FEF2F2] text-[#991B1B]'
                : 'bg-[#ECFDF5] text-[#065F46]'
            }`}
          >
            {notice.type === 'success' && (
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>{notice.text}</span>
          </p>
        )}

        <div className="space-y-2.5 pt-1">
          <button
            type="submit"
            data-testid="auth-submit-btn"
            disabled={busy || !isOnline || !isSupabaseConfigured}
            className="sdp-pressable flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#1B4FD8] px-4 text-sm font-extrabold text-white hover:bg-[#163FB0] disabled:opacity-50"
          >
            {authMode === 'login' ? (
              <LogIn className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <UserPlus className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>
              {busy
                ? 'Memproses...'
                : authMode === 'login'
                  ? 'Masuk'
                  : 'Daftar Akun'}
            </span>
          </button>

          {authMode === 'login' && isSupabaseConfigured && (
            <button
              type="button"
              disabled={busy || !isOnline}
              onClick={() => void handleGoogleLogin()}
              className="sdp-pressable flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-[#DFDCD4] bg-white px-4 text-xs font-bold text-[#151B26] hover:bg-[#F9F8F5] disabled:opacity-50"
            >
              <span>Masuk dengan Google</span>
            </button>
          )}
        </div>

        {/* Bottom Switch Prompt */}
        <div className="border-t border-[#EFECE6] pt-3 text-center text-xs text-[#5F6A7B]">
          {authMode === 'login' ? (
            <>
              Belum punya akun?{' '}
              <button
                type="button"
                data-testid="auth-switch-to-register"
                onClick={() => {
                  setAuthMode('register');
                  setNotice(null);
                }}
                className="font-extrabold text-[#1B4FD8] underline-offset-2 hover:underline"
              >
                Daftar sekarang
              </button>
            </>
          ) : (
            <>
              Sudah punya akun?{' '}
              <button
                type="button"
                data-testid="auth-switch-to-login"
                onClick={() => {
                  setAuthMode('login');
                  setNotice(null);
                }}
                className="font-extrabold text-[#1B4FD8] underline-offset-2 hover:underline"
              >
                Masuk di sini
              </button>
            </>
          )}
        </div>
      </form>
    </div>
  );
};

interface AuthModalProps {
  open: boolean;
  isOnline: boolean;
  initialMode?: 'login' | 'register';
  reasonBanner?: string | null;
  onClose: () => void;
  onAuthSuccess: () => Promise<void> | void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  isOnline,
  initialMode = 'login',
  reasonBanner,
  onClose,
  onAuthSuccess,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Masuk atau Daftar Akun"
      data-testid="auth-modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F1B2D]/55 p-4 backdrop-blur-[2px]"
    >
      <div
        data-testid="auth-modal-dialog"
        className="relative max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-[#DFDCD4] bg-white p-5 shadow-xl sm:p-6"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup jendela masuk"
          data-testid="auth-modal-close"
          className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-xl text-[#5F6A7B] hover:bg-[#EFECE6] hover:text-[#151B26]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>

        <AuthFormContent
          isOnline={isOnline}
          initialMode={initialMode}
          reasonBanner={reasonBanner}
          onAuthSuccess={async () => {
            await onAuthSuccess();
            onClose();
          }}
        />
      </div>
    </div>
  );
};
