-- ============================================================================
-- SAPADIDIK PLAY — TAHAP 1B: SUPABASE CORE AUTH, LISENSI RPC & SESI IFP
-- Jalankan seluruh skrip ini di Supabase SQL Editor (Project Baru / Free Tier)
-- ============================================================================

create extension if not exists pgcrypto with schema extensions;

-- ----------------------------------------------------------------------------
-- 1. SCHEMA PRIVAT UNTUK KUNCI PENANDATANGANAN PAYLOAD LISENSI (TIDAK TERBUKA KE API)
-- ----------------------------------------------------------------------------
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists private.signing_keys (
  key_name text primary key,
  secret_hex text not null,
  created_at timestamptz not null default now()
);

insert into private.signing_keys (key_name, secret_hex)
values ('license_payload_hmac_v1', encode(extensions.gen_random_bytes(32), 'hex'))
on conflict (key_name) do nothing;

-- ----------------------------------------------------------------------------
-- 2. TABEL PROFIL GURU (DENGAN KOLOM PERAN teacher / root_admin)
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  teacher_name text not null default 'Guru SapaDidik',
  school_name text not null default 'Sekolah Belum Diatur',
  active_class_name text not null default 'Kelas 1A',
  role text not null default 'teacher' check (role in ('teacher', 'root_admin')),
  license_status text not null default 'free' check (license_status in ('free', 'active', 'expired')),
  license_plan_code text,
  license_expires_at timestamptz,
  last_license_verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_profiles_role on public.profiles (role);

-- Helper cek root_admin (SECURITY DEFINER untuk dipakai aman dalam RLS)
create or replace function public.is_root_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'root_admin'
  );
$$;

-- Trigger otomatis buat profil saat user mendaftar di auth.users
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, teacher_name, school_name)
  values (
    new.id,
    new.email,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'teacher_name'), ''), split_part(coalesce(new.email, 'Guru'), '@', 1)),
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'school_name'), ''), 'Sekolah Belum Diatur')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

-- Trigger pengaman: cegah guru mengubah role atau status lisensi secara langsung via UPDATE tabel
create or replace function public.guard_profile_sensitive_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.role() = 'authenticated' and not public.is_root_admin() then
    if new.role is distinct from old.role
       or new.license_status is distinct from old.license_status
       or new.license_plan_code is distinct from old.license_plan_code
       or new.license_expires_at is distinct from old.license_expires_at
       or new.last_license_verified_at is distinct from old.last_license_verified_at then
      raise exception 'Kolom peran dan status lisensi hanya dapat diubah melalui RPC server.'
        using errcode = '42501';
    end if;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_guard_profile_sensitive_columns on public.profiles;
create trigger trg_guard_profile_sensitive_columns
  before update on public.profiles
  for each row execute function public.guard_profile_sensitive_columns();

-- ----------------------------------------------------------------------------
-- 3. TABEL KODE LISENSI (DURASI FLEKSIBEL: TRIAL / SEMESTER / TAHUNAN / KUSTOM)
-- ----------------------------------------------------------------------------
create table if not exists public.license_codes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^SPD-[A-Z0-9]{4}-[A-Z0-9]{4}$'),
  plan_type text not null check (plan_type in ('trial', 'semester', 'annual', 'custom')),
  plan_label text not null default 'PRO SapaDidik',
  duration_days integer not null check (duration_days > 0 and duration_days <= 3650),
  status text not null default 'unused' check (status in ('unused', 'used', 'revoked')),
  claimed_by uuid references public.profiles(id) on delete set null,
  claimed_at timestamptz,
  batch_label text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_license_codes_status on public.license_codes (status);

-- ----------------------------------------------------------------------------
-- 4. TABEL SLOT PERANGKAT PRIBADI (MAKS 1 HP + 1 LAPTOP AKTIF PER AKUN)
-- ----------------------------------------------------------------------------
create table if not exists public.user_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  device_fingerprint text not null,
  device_type text not null check (device_type in ('mobile', 'desktop')),
  device_label text not null,
  registered_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  revoked_at timestamptz
);

create unique index if not exists uq_user_active_device_slot
  on public.user_devices (user_id, device_type)
  where revoked_at is null;

create index if not exists idx_user_devices_user_id on public.user_devices (user_id);

-- ----------------------------------------------------------------------------
-- 5. TABEL SESI LAYAR MENGAJAR IFP AKTIF (QR + PIN 6 DIGIT, ANTI-SHARING)
-- ----------------------------------------------------------------------------
create table if not exists public.ifp_sessions (
  id uuid primary key default gen_random_uuid(),
  pin_code text not null check (pin_code ~ '^[0-9]{6}$'),
  qr_token text not null unique,
  pairing_secret text not null,
  status text not null default 'pending' check (status in ('pending', 'active', 'revoked', 'expired')),
  teacher_id uuid references public.profiles(id) on delete cascade,
  teacher_name_snapshot text,
  school_name_snapshot text,
  class_name_snapshot text,
  license_status_snapshot text,
  license_expires_at_snapshot timestamptz,
  device_label text not null default 'Layar Mengajar IFP',
  pin_expires_at timestamptz not null,
  authorized_at timestamptz,
  last_activity_at timestamptz not null default now(),
  revoked_at timestamptz,
  revoke_reason text,
  created_at timestamptz not null default now()
);

-- Hanya boleh ada 1 sesi IFP aktif per guru (Anti-Sharing / Pindah Kelas Instan)
create unique index if not exists uq_teacher_single_active_ifp
  on public.ifp_sessions (teacher_id)
  where status = 'active';

create index if not exists idx_ifp_sessions_pin_pending
  on public.ifp_sessions (pin_code)
  where status = 'pending';

create index if not exists idx_ifp_sessions_teacher
  on public.ifp_sessions (teacher_id, status);

-- ----------------------------------------------------------------------------
-- 6. ROW LEVEL SECURITY (RLS) KETAT
-- ----------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.license_codes enable row level security;
alter table public.user_devices enable row level security;
alter table public.ifp_sessions enable row level security;

-- PROFILES
drop policy if exists "profiles_select_own_or_admin" on public.profiles;
create policy "profiles_select_own_or_admin"
  on public.profiles for select
  to authenticated
  using (auth.uid() = id or public.is_root_admin());

drop policy if exists "profiles_update_own_identity" on public.profiles;
create policy "profiles_update_own_identity"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- LICENSE_CODES (Guru TIDAK punya akses langsung ke tabel — wajib via RPC!)
drop policy if exists "license_codes_admin_only" on public.license_codes;
create policy "license_codes_admin_only"
  on public.license_codes for all
  to authenticated
  using (public.is_root_admin())
  with check (public.is_root_admin());

-- USER_DEVICES (Baca milik sendiri; registrasi & cabut via RPC atomik)
drop policy if exists "user_devices_select_own" on public.user_devices;
create policy "user_devices_select_own"
  on public.user_devices for select
  to authenticated
  using (auth.uid() = user_id or public.is_root_admin());

-- IFP_SESSIONS (Guru dapat memantau sesi miliknya; IFP anonim hanya via RPC dengan pairing_secret)
drop policy if exists "ifp_sessions_select_own_teacher" on public.ifp_sessions;
create policy "ifp_sessions_select_own_teacher"
  on public.ifp_sessions for select
  to authenticated
  using (auth.uid() = teacher_id or public.is_root_admin());

-- ----------------------------------------------------------------------------
-- 7. FUNGSI INTERNAL PENANDATANGANAN PAYLOAD LISENSI (HMAC-SHA256)
-- ----------------------------------------------------------------------------
create or replace function private.build_signed_license_payload(p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, private, extensions
as $$
declare
  v_profile public.profiles%rowtype;
  v_effective_status text;
  v_verified_at timestamptz := now();
  v_secret text;
  v_canonical text;
  v_sig text;
begin
  select * into v_profile from public.profiles where id = p_user_id;
  if not found then
    return null;
  end if;

  if v_profile.license_expires_at is not null and v_profile.license_expires_at > v_verified_at then
    v_effective_status := 'active';
  elsif v_profile.license_expires_at is not null and v_profile.license_expires_at <= v_verified_at then
    v_effective_status := 'expired';
  else
    v_effective_status := 'free';
  end if;

  -- Sinkronkan status jika sudah kedaluwarsa
  if v_profile.license_status is distinct from v_effective_status then
    update public.profiles
    set license_status = v_effective_status,
        last_license_verified_at = v_verified_at,
        updated_at = v_verified_at
    where id = p_user_id;
  else
    update public.profiles
    set last_license_verified_at = v_verified_at
    where id = p_user_id;
  end if;

  select secret_hex into v_secret
  from private.signing_keys
  where key_name = 'license_payload_hmac_v1';

  v_canonical := concat_ws(
    '|',
    v_profile.id::text,
    v_effective_status,
    coalesce(v_profile.license_plan_code, 'free'),
    coalesce(extract(epoch from v_profile.license_expires_at)::bigint::text, '0'),
    extract(epoch from v_verified_at)::bigint::text,
    '14'
  );

  v_sig := encode(extensions.hmac(v_canonical::bytea, decode(v_secret, 'hex'), 'sha256'), 'hex');

  return jsonb_build_object(
    'user_id', v_profile.id,
    'email', v_profile.email,
    'teacher_name', v_profile.teacher_name,
    'school_name', v_profile.school_name,
    'active_class_name', v_profile.active_class_name,
    'role', v_profile.role,
    'license_status', v_effective_status,
    'plan_code', coalesce(v_profile.license_plan_code, 'free'),
    'expires_at', v_profile.license_expires_at,
    'verified_at', v_verified_at,
    'grace_days', 14,
    'server_signature', v_sig
  );
end;
$$;

-- ----------------------------------------------------------------------------
-- 8. RPC ATOMIK: STATUS LISENSI & REDEEM KODE LISENSI (ANTI RACE CONDITION)
-- ----------------------------------------------------------------------------
create or replace function public.get_signed_license_status()
returns jsonb
language plpgsql
security definer
set search_path = public, private
as $$
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'error', 'Silakan masuk ke akun guru terlebih dahulu.');
  end if;

  return jsonb_build_object(
    'ok', true,
    'payload', private.build_signed_license_payload(auth.uid())
  );
end;
$$;

create or replace function public.redeem_license_code(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = public, private
as $$
declare
  v_uid uuid := auth.uid();
  v_norm_code text := upper(trim(coalesce(p_code, '')));
  v_code_row public.license_codes%rowtype;
  v_profile public.profiles%rowtype;
  v_base_time timestamptz;
  v_new_expiry timestamptz;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'Sesi login tidak ditemukan. Silakan masuk kembali.');
  end if;

  if v_norm_code !~ '^SPD-[A-Z0-9]{4}-[A-Z0-9]{4}$' then
    return jsonb_build_object('ok', false, 'error', 'Format kode lisensi tidak valid. Gunakan format SPD-XXXX-XXXX.');
  end if;

  -- Kunci baris secara atomik agar 2 akun bersamaan tidak bisa klaim 1 kode
  select * into v_code_row
  from public.license_codes
  where code = v_norm_code
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'Kode lisensi tidak ditemukan. Periksa kembali huruf dan angka yang dimasukkan.');
  end if;

  if v_code_row.status = 'used' then
    return jsonb_build_object('ok', false, 'error', 'Kode lisensi ini sudah pernah digunakan oleh akun lain.');
  end if;

  if v_code_row.status = 'revoked' then
    return jsonb_build_object('ok', false, 'error', 'Kode lisensi ini sudah dinonaktifkan oleh administrator.');
  end if;

  select * into v_profile from public.profiles where id = v_uid for update;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'Profil guru tidak ditemukan.');
  end if;

  v_base_time := greatest(coalesce(v_profile.license_expires_at, now()), now());
  v_new_expiry := v_base_time + make_interval(days => v_code_row.duration_days);

  update public.license_codes
  set status = 'used',
      claimed_by = v_uid,
      claimed_at = now()
  where id = v_code_row.id;

  update public.profiles
  set license_status = 'active',
      license_plan_code = v_code_row.plan_type,
      license_expires_at = v_new_expiry,
      last_license_verified_at = now(),
      updated_at = now()
  where id = v_uid;

  return jsonb_build_object(
    'ok', true,
    'message', format('Lisensi %s aktif hingga %s.', v_code_row.plan_label, to_char(v_new_expiry at time zone 'Asia/Jakarta', 'DD Mon YYYY')),
    'duration_days', v_code_row.duration_days,
    'payload', private.build_signed_license_payload(v_uid)
  );
end;
$$;

-- ----------------------------------------------------------------------------
-- 9. RPC SLOT PERANGKAT PRIBADI (MAKS 1 HP + 1 LAPTOP PERMANEN)
-- ----------------------------------------------------------------------------
create or replace function public.register_personal_device(
  p_device_fingerprint text,
  p_device_type text,
  p_device_label text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_existing public.user_devices%rowtype;
  v_slot_name text;
  v_new_id uuid;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'Autentikasi diperlukan untuk mendaftarkan perangkat.');
  end if;

  if p_device_type not in ('mobile', 'desktop') then
    return jsonb_build_object('ok', false, 'error', 'Jenis perangkat pribadi harus mobile atau desktop.');
  end if;

  v_slot_name := case when p_device_type = 'mobile' then 'HP Utama' else 'Laptop Pribadi' end;

  -- Cek slot aktif untuk jenis perangkat ini
  select * into v_existing
  from public.user_devices
  where user_id = v_uid
    and device_type = p_device_type
    and revoked_at is null
  for update;

  if found then
    if v_existing.device_fingerprint = p_device_fingerprint then
      update public.user_devices
      set last_seen_at = now(),
          device_label = coalesce(nullif(trim(p_device_label), ''), v_existing.device_label)
      where id = v_existing.id;

      return jsonb_build_object('ok', true, 'device_id', v_existing.id, 'slot_status', 'verified');
    else
      return jsonb_build_object(
        'ok', false,
        'code', 'SLOT_OCCUPIED',
        'occupied_device_id', v_existing.id,
        'occupied_device_label', v_existing.device_label,
        'error', format('Slot %s sudah terdaftar pada "%s". Cabut perangkat lama di menu Profil terlebih dahulu untuk menggantinya.', v_slot_name, v_existing.device_label)
      );
    end if;
  end if;

  insert into public.user_devices (user_id, device_fingerprint, device_type, device_label)
  values (v_uid, trim(p_device_fingerprint), p_device_type, coalesce(nullif(trim(p_device_label), ''), v_slot_name))
  returning id into v_new_id;

  return jsonb_build_object('ok', true, 'device_id', v_new_id, 'slot_status', 'registered');
end;
$$;

create or replace function public.revoke_personal_device(p_device_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_updated integer;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'Silakan masuk terlebih dahulu.');
  end if;

  update public.user_devices
  set revoked_at = now()
  where id = p_device_id
    and user_id = v_uid
    and revoked_at is null;

  get diagnostics v_updated = row_count;
  if v_updated = 0 then
    return jsonb_build_object('ok', false, 'error', 'Perangkat tidak ditemukan atau sudah dicabut.');
  end if;

  return jsonb_build_object('ok', true, 'message', 'Slot perangkat berhasil dicabut dan siap dipakai perangkat baru.');
end;
$$;

-- ----------------------------------------------------------------------------
-- 10. RPC SESI LAYAR MENGAJAR IFP (ZERO PASSWORD, QR + PIN 6 DIGIT, ANTI-SHARING)
-- ----------------------------------------------------------------------------
create or replace function public.create_ifp_pairing_session(
  p_device_label text default 'Layar Mengajar IFP'
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_pin text;
  v_qr_token text;
  v_secret text;
  v_expires timestamptz := now() + interval '2 minutes';
  v_session_id uuid;
  v_attempt integer := 0;
begin
  -- Bersihkan sesi pending lama yang sudah lewat 2 menit
  update public.ifp_sessions
  set status = 'expired'
  where status = 'pending' and pin_expires_at < now();

  loop
    v_attempt := v_attempt + 1;
    v_pin := lpad((floor(random() * 1000000))::int::text, 6, '0');
    exit when not exists (
      select 1 from public.ifp_sessions
      where pin_code = v_pin and status = 'pending' and pin_expires_at >= now()
    ) or v_attempt >= 20;
  end loop;

  v_qr_token := encode(extensions.gen_random_bytes(16), 'hex');
  v_secret := encode(extensions.gen_random_bytes(24), 'hex');

  insert into public.ifp_sessions (
    pin_code,
    qr_token,
    pairing_secret,
    status,
    device_label,
    pin_expires_at
  )
  values (
    v_pin,
    v_qr_token,
    v_secret,
    'pending',
    coalesce(nullif(trim(p_device_label), ''), 'Layar Mengajar IFP'),
    v_expires
  )
  returning id into v_session_id;

  return jsonb_build_object(
    'ok', true,
    'session_id', v_session_id,
    'pin_code', v_pin,
    'qr_token', v_qr_token,
    'pairing_secret', v_secret,
    'pin_expires_at', v_expires
  );
end;
$$;

create or replace function public.authorize_ifp_session(
  p_pin_code text default null,
  p_qr_token text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, private
as $$
declare
  v_uid uuid := auth.uid();
  v_profile public.profiles%rowtype;
  v_session public.ifp_sessions%rowtype;
  v_clean_pin text := regexp_replace(coalesce(p_pin_code, ''), '[^0-9]', '', 'g');
  v_clean_qr text := trim(coalesce(p_qr_token, ''));
  v_kicked_count integer := 0;
  v_effective_license text;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'Silakan masuk ke akun guru di HP/Laptop terlebih dahulu.');
  end if;

  if length(v_clean_pin) <> 6 and length(v_clean_qr) = 0 then
    return jsonb_build_object('ok', false, 'error', 'Masukkan 6 digit PIN yang valid atau pindai kode QR pada layar IFP.');
  end if;

  select * into v_profile from public.profiles where id = v_uid;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'Profil guru tidak ditemukan.');
  end if;

  -- Cari sesi target berdasarkan qr_token (prioritas) atau 6 digit PIN
  if length(v_clean_qr) > 0 then
    select * into v_session
    from public.ifp_sessions
    where qr_token = v_clean_qr
    for update;
  else
    select * into v_session
    from public.ifp_sessions
    where pin_code = v_clean_pin
      and status = 'pending'
    order by created_at desc
    limit 1
    for update;
  end if;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'PIN atau QR tidak dikenali. Periksa angka pada layar IFP atau buat kode baru.');
  end if;

  if v_session.status <> 'pending' then
    return jsonb_build_object('ok', false, 'error', 'Kode QR/PIN ini sudah digunakan atau tidak aktif lagi.');
  end if;

  if v_session.pin_expires_at < now() then
    update public.ifp_sessions set status = 'expired' where id = v_session.id;
    return jsonb_build_object('ok', false, 'error', 'Kode QR/PIN sudah kedaluwarsa (lewat 2 menit). Tekan "Perbarui Kode" di layar IFP.');
  end if;

  -- ANTI-SHARING & PINDAH KELAS INSTAN: cabut otomatis semua sesi IFP aktif lain milik guru ini
  update public.ifp_sessions
  set status = 'revoked',
      revoked_at = now(),
      revoke_reason = 'replaced_by_new_session'
  where teacher_id = v_uid
    and status = 'active'
    and id <> v_session.id;

  get diagnostics v_kicked_count = row_count;

  v_effective_license := case
    when v_profile.license_expires_at is not null and v_profile.license_expires_at > now() then 'active'
    when v_profile.license_expires_at is not null then 'expired'
    else 'free'
  end;

  update public.ifp_sessions
  set status = 'active',
      teacher_id = v_uid,
      teacher_name_snapshot = v_profile.teacher_name,
      school_name_snapshot = v_profile.school_name,
      class_name_snapshot = v_profile.active_class_name,
      license_status_snapshot = v_effective_license,
      license_expires_at_snapshot = v_profile.license_expires_at,
      authorized_at = now(),
      last_activity_at = now()
  where id = v_session.id;

  return jsonb_build_object(
    'ok', true,
    'session_id', v_session.id,
    'replaced_previous_sessions', v_kicked_count,
    'message', case
      when v_kicked_count > 0 then 'Layar Mengajar terhubung. Sesi IFP kelas sebelumnya otomatis diputus.'
      else 'Layar Mengajar berhasil dihubungkan!'
    end
  );
end;
$$;

create or replace function public.poll_ifp_session_status(
  p_session_id uuid,
  p_pairing_secret text
)
returns jsonb
language plpgsql
security definer
set search_path = public, private
as $$
declare
  v_session public.ifp_sessions%rowtype;
  v_license_payload jsonb := null;
begin
  select * into v_session
  from public.ifp_sessions
  where id = p_session_id
    and pairing_secret = p_pairing_secret;

  if not found then
    return jsonb_build_object('ok', false, 'status', 'revoked', 'revoke_reason', 'invalid_secret');
  end if;

  if v_session.status = 'pending' and v_session.pin_expires_at < now() then
    update public.ifp_sessions set status = 'expired' where id = v_session.id;
    return jsonb_build_object('ok', true, 'status', 'expired');
  end if;

  -- Auto-logout idle 2 jam di sisi server
  if v_session.status = 'active' and v_session.last_activity_at < (now() - interval '2 hours') then
    update public.ifp_sessions
    set status = 'revoked',
        revoked_at = now(),
        revoke_reason = 'idle_timeout'
    where id = v_session.id;
    return jsonb_build_object('ok', true, 'status', 'revoked', 'revoke_reason', 'idle_timeout');
  end if;

  if v_session.status = 'active' and v_session.teacher_id is not null then
    v_license_payload := private.build_signed_license_payload(v_session.teacher_id);
  end if;

  return jsonb_build_object(
    'ok', true,
    'status', v_session.status,
    'revoke_reason', v_session.revoke_reason,
    'teacher_name', v_session.teacher_name_snapshot,
    'school_name', v_session.school_name_snapshot,
    'active_class_name', v_session.class_name_snapshot,
    'authorized_at', v_session.authorized_at,
    'license_payload', v_license_payload
  );
end;
$$;

create or replace function public.touch_ifp_session_activity(
  p_session_id uuid,
  p_pairing_secret text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_updated integer;
begin
  update public.ifp_sessions
  set last_activity_at = now()
  where id = p_session_id
    and pairing_secret = p_pairing_secret
    and status = 'active';

  get diagnostics v_updated = row_count;
  return jsonb_build_object('ok', v_updated > 0);
end;
$$;

create or replace function public.revoke_ifp_session(
  p_session_id uuid,
  p_pairing_secret text default null,
  p_reason text default 'teacher_exit'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_updated integer;
begin
  update public.ifp_sessions
  set status = 'revoked',
      revoked_at = now(),
      revoke_reason = coalesce(nullif(trim(p_reason), ''), 'teacher_exit')
  where id = p_session_id
    and status in ('pending', 'active')
    and (
      (p_pairing_secret is not null and pairing_secret = p_pairing_secret)
      or (auth.uid() is not null and teacher_id = auth.uid())
    );

  get diagnostics v_updated = row_count;
  return jsonb_build_object('ok', v_updated > 0);
end;
$$;

-- ----------------------------------------------------------------------------
-- 11. HAK EKSEKUSI RPC & REALTIME
-- ----------------------------------------------------------------------------
revoke all on function public.get_signed_license_status() from public;
grant execute on function public.get_signed_license_status() to authenticated;

revoke all on function public.redeem_license_code(text) from public;
grant execute on function public.redeem_license_code(text) to authenticated;

revoke all on function public.register_personal_device(text, text, text) from public;
grant execute on function public.register_personal_device(text, text, text) to authenticated;

revoke all on function public.revoke_personal_device(uuid) from public;
grant execute on function public.revoke_personal_device(uuid) to authenticated;

revoke all on function public.create_ifp_pairing_session(text) from public;
grant execute on function public.create_ifp_pairing_session(text) to anon, authenticated;

revoke all on function public.authorize_ifp_session(text, text) from public;
grant execute on function public.authorize_ifp_session(text, text) to authenticated;

revoke all on function public.poll_ifp_session_status(uuid, text) from public;
grant execute on function public.poll_ifp_session_status(uuid, text) to anon, authenticated;

revoke all on function public.touch_ifp_session_activity(uuid, text) from public;
grant execute on function public.touch_ifp_session_activity(uuid, text) to anon, authenticated;

revoke all on function public.revoke_ifp_session(uuid, text, text) from public;
grant execute on function public.revoke_ifp_session(uuid, text, text) to anon, authenticated;

-- Contoh kode lisensi uji (opsional — hapus/ubah sebelum produksi)
insert into public.license_codes (code, plan_type, plan_label, duration_days, batch_label)
values
  ('SPD-TRIL-0014', 'trial', 'Uji Coba PRO 14 Hari', 14, 'seed-1b'),
  ('SPD-SMST-0180', 'semester', 'PRO Semester (180 Hari)', 180, 'seed-1b'),
  ('SPD-TAHN-0365', 'annual', 'PRO Tahunan (365 Hari)', 365, 'seed-1b')
on conflict (code) do nothing;

-- ============================================================================
-- SAPADIDIK PLAY — TAHAP 1C-3: CLOUD AUTO-SYNC, STORAGE BUCKET, & PERPUSTAKAAN BERSAMA
-- Idempotent (aman dijalankan ulang di atas skema Tahap 1B tanpa merusak data 1B)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 12. TABEL PAKET SOAL CLOUD & ITEM SOAL CLOUD (6 TIPE UNIVERSAL + VISIBILITAS)
-- ----------------------------------------------------------------------------
create table if not exists public.cloud_question_packs (
  id text primary key,
  owner_id uuid references public.profiles(id) on delete cascade,
  title text not null,
  level text not null check (level in ('SD', 'SMP', 'SMA')),
  phase text not null check (phase in ('A', 'B', 'C', 'D', 'E', 'F')),
  kelas text not null default '',
  subject text not null default 'Umum',
  bahasa text not null default 'id-ID',
  schema_version integer not null default 2,
  visibility text not null default 'private'
    check (visibility in ('private', 'official', 'community_curated')),
  author_label text not null default '',
  voice_label text not null default '',
  supported_types text[] not null default '{}',
  item_count integer not null default 0,
  source_pack_id text,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_cloud_packs_owner_updated
  on public.cloud_question_packs (owner_id, updated_at desc);

create index if not exists idx_cloud_packs_public_library
  on public.cloud_question_packs (visibility, phase, subject)
  where deleted_at is null and visibility in ('official', 'community_curated');

create table if not exists public.cloud_question_items (
  id text primary key,
  pack_id text not null references public.cloud_question_packs(id) on delete cascade,
  question_type text not null
    check (question_type in ('pilihan_ganda', 'pair', 'sequence', 'boolean', 'group', 'media_clue')),
  item_order integer not null check (item_order > 0),
  prompt text not null,
  visual_type text not null default 'none'
    check (visual_type in ('none', 'emoji', 'svg', 'url')),
  visual_content text not null default '',
  audio_type text not null default 'none'
    check (audio_type in ('none', 'tts', 'blob', 'url')),
  audio_content text not null default '',
  enable_tts boolean not null default false,
  pembahasan text not null default '',
  payload jsonb not null default '{}'::jsonb,
  media_storage_provider text check (media_storage_provider in ('supabase', 'r2')),
  media_storage_path text,
  media_mime_type text,
  media_label text,
  media_size_bytes integer check (media_size_bytes is null or (media_size_bytes > 0 and media_size_bytes <= 512000)),
  updated_at timestamptz not null default now()
);

create index if not exists idx_cloud_items_pack_order
  on public.cloud_question_items (pack_id, item_order);

create index if not exists idx_cloud_items_storage_path
  on public.cloud_question_items (media_storage_path)
  where media_storage_path is not null;

-- ----------------------------------------------------------------------------
-- 13. TRIGGER KEAMANAN VISIBILITAS (HANYA root_admin BOLEH TERBITKAN OFFICIAL/CURATED)
-- ----------------------------------------------------------------------------
create or replace function public.guard_cloud_pack_visibility()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.role() = 'authenticated' and not public.is_root_admin() then
    if new.visibility <> 'private' then
      raise exception 'Hanya root_admin yang berhak mengubah visibilitas paket menjadi official atau community_curated.'
        using errcode = '42501';
    end if;
    if tg_op = 'INSERT' and new.owner_id is distinct from auth.uid() then
      raise exception 'Guru hanya dapat menyimpan paket pada akun miliknya sendiri.'
        using errcode = '42501';
    end if;
    if tg_op = 'UPDATE' and old.owner_id is distinct from auth.uid() then
      raise exception 'Guru tidak dapat mengubah paket milik pengguna lain.'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_cloud_pack_visibility on public.cloud_question_packs;
create trigger trg_guard_cloud_pack_visibility
  before insert or update on public.cloud_question_packs
  for each row execute function public.guard_cloud_pack_visibility();

-- ----------------------------------------------------------------------------
-- 14. ROW LEVEL SECURITY (RLS) PAKET & ITEM CLOUD
-- ----------------------------------------------------------------------------
alter table public.cloud_question_packs enable row level security;
alter table public.cloud_question_items enable row level security;

-- PACKS: Guru melihat paket miliknya (termasuk soft-delete utk sync) + Perpustakaan Bersama aktif; root_admin melihat semua
drop policy if exists "cloud_packs_select_own_or_library" on public.cloud_question_packs;
create policy "cloud_packs_select_own_or_library"
  on public.cloud_question_packs for select
  to authenticated
  using (
    owner_id = auth.uid()
    or (visibility in ('official', 'community_curated') and deleted_at is null)
    or public.is_root_admin()
  );

drop policy if exists "cloud_packs_insert_own_private" on public.cloud_question_packs;
create policy "cloud_packs_insert_own_private"
  on public.cloud_question_packs for insert
  to authenticated
  with check (
    public.is_root_admin()
    or (owner_id = auth.uid() and visibility = 'private')
  );

drop policy if exists "cloud_packs_update_own_private" on public.cloud_question_packs;
create policy "cloud_packs_update_own_private"
  on public.cloud_question_packs for update
  to authenticated
  using (owner_id = auth.uid() or public.is_root_admin())
  with check (
    public.is_root_admin()
    or (owner_id = auth.uid() and visibility = 'private')
  );

drop policy if exists "cloud_packs_delete_own_or_admin" on public.cloud_question_packs;
create policy "cloud_packs_delete_own_or_admin"
  on public.cloud_question_packs for delete
  to authenticated
  using (owner_id = auth.uid() or public.is_root_admin());

-- ITEMS: Mengikuti kepemilikan / visibilitas paket induk
drop policy if exists "cloud_items_select_accessible" on public.cloud_question_items;
create policy "cloud_items_select_accessible"
  on public.cloud_question_items for select
  to authenticated
  using (
    exists (
      select 1 from public.cloud_question_packs p
      where p.id = cloud_question_items.pack_id
        and (
          p.owner_id = auth.uid()
          or (p.visibility in ('official', 'community_curated') and p.deleted_at is null)
          or public.is_root_admin()
        )
    )
  );

drop policy if exists "cloud_items_write_own_or_admin" on public.cloud_question_items;
create policy "cloud_items_write_own_or_admin"
  on public.cloud_question_items for all
  to authenticated
  using (
    exists (
      select 1 from public.cloud_question_packs p
      where p.id = cloud_question_items.pack_id
        and (p.owner_id = auth.uid() or public.is_root_admin())
    )
  )
  with check (
    exists (
      select 1 from public.cloud_question_packs p
      where p.id = cloud_question_items.pack_id
        and ((p.owner_id = auth.uid() and p.visibility = 'private') or public.is_root_admin())
    )
  );

-- ----------------------------------------------------------------------------
-- 15. SUPABASE STORAGE BUCKET AUDIO CUSTOM (<= 500 KB) & KEBIJAKAN RLS KETAT
-- Konvensi path objek: <owner_uuid>/<pack_id>/<blob_id>.<ext>
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'sapadidik-audio',
  'sapadidik-audio',
  false,
  512000,
  array[
    'audio/mpeg',
    'audio/mp3',
    'audio/ogg',
    'audio/mp4',
    'audio/x-m4a',
    'audio/webm',
    'audio/wav'
  ]
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Guru hanya bisa mengunggah/menimpa/menghapus di folder miliknya sendiri (<auth.uid()>/...)
drop policy if exists "sapadidik_audio_insert_own" on storage.objects;
create policy "sapadidik_audio_insert_own"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'sapadidik-audio'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.is_root_admin()
    )
  );

drop policy if exists "sapadidik_audio_update_own" on storage.objects;
create policy "sapadidik_audio_update_own"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'sapadidik-audio'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.is_root_admin()
    )
  )
  with check (
    bucket_id = 'sapadidik-audio'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.is_root_admin()
    )
  );

drop policy if exists "sapadidik_audio_delete_own" on storage.objects;
create policy "sapadidik_audio_delete_own"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'sapadidik-audio'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.is_root_admin()
    )
  );

-- Guru login dapat mengunduh audio miliknya ATAU audio dari paket official/community_curated
drop policy if exists "sapadidik_audio_select_own_or_library" on storage.objects;
create policy "sapadidik_audio_select_own_or_library"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'sapadidik-audio'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.is_root_admin()
      or exists (
        select 1
        from public.cloud_question_items i
        join public.cloud_question_packs p on p.id = i.pack_id
        where i.media_storage_path = storage.objects.name
          and p.visibility in ('official', 'community_curated')
          and p.deleted_at is null
      )
    )
  );

-- ----------------------------------------------------------------------------
-- 16. RPC SINKRONISASI LAYAR MENGAJAR IFP (TANPA PASSWORD, VALIDASI PAIRING SECRET 1B)
-- ----------------------------------------------------------------------------
create or replace function public.get_ifp_synced_packs(
  p_session_id uuid,
  p_pairing_secret text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session public.ifp_sessions%rowtype;
  v_packs jsonb;
begin
  select * into v_session
  from public.ifp_sessions
  where id = p_session_id
    and pairing_secret = p_pairing_secret
    and status = 'active'
    and last_activity_at >= (now() - interval '2 hours');

  if not found or v_session.teacher_id is null then
    return jsonb_build_object('ok', false, 'error', 'Sesi Layar Mengajar tidak aktif atau sudah berakhir.');
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'pack', to_jsonb(p),
        'items', coalesce(
          (
            select jsonb_agg(to_jsonb(i) order by i.item_order asc)
            from public.cloud_question_items i
            where i.pack_id = p.id
          ),
          '[]'::jsonb
        )
      )
      order by p.updated_at desc
    ),
    '[]'::jsonb
  )
  into v_packs
  from public.cloud_question_packs p
  where p.owner_id = v_session.teacher_id
    and p.deleted_at is null;

  return jsonb_build_object(
    'ok', true,
    'teacher_id', v_session.teacher_id,
    'packs', v_packs
  );
end;
$$;

create or replace function public.get_public_library_packs(
  p_session_id uuid default null,
  p_pairing_secret text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_has_valid_ifp boolean := false;
  v_packs jsonb;
begin
  if auth.uid() is null then
    if p_session_id is not null and p_pairing_secret is not null then
      select exists (
        select 1 from public.ifp_sessions
        where id = p_session_id
          and pairing_secret = p_pairing_secret
          and status = 'active'
          and last_activity_at >= (now() - interval '2 hours')
      ) into v_has_valid_ifp;
    end if;

    if not v_has_valid_ifp then
      return jsonb_build_object('ok', false, 'error', 'Masuk akun guru atau hubungkan Layar IFP untuk mengakses Perpustakaan Bersama.');
    end if;
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'pack', to_jsonb(p),
        'items', coalesce(
          (
            select jsonb_agg(to_jsonb(i) order by i.item_order asc)
            from public.cloud_question_items i
            where i.pack_id = p.id
          ),
          '[]'::jsonb
        )
      )
      order by p.visibility asc, p.updated_at desc
    ),
    '[]'::jsonb
  )
  into v_packs
  from public.cloud_question_packs p
  where p.visibility in ('official', 'community_curated')
    and p.deleted_at is null;

  return jsonb_build_object('ok', true, 'packs', v_packs);
end;
$$;

revoke all on function public.get_ifp_synced_packs(uuid, text) from public;
grant execute on function public.get_ifp_synced_packs(uuid, text) to anon, authenticated;

revoke all on function public.get_public_library_packs(uuid, text) from public;
grant execute on function public.get_public_library_packs(uuid, text) to anon, authenticated;

-- ============================================================================
-- SAPADIDIK PLAY — TAHAP 1D: ROOT ADMIN MANDIRI, MULTI-TIER, & REMOTE CONFIG
-- Idempotent (aman dijalankan ulang di atas skema Tahap 1B + 1C-3)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 17. PERLUASAN MULTI-TIER (free < plus < pro < platinum) & STARTER FREE PACKS
-- ----------------------------------------------------------------------------
alter table public.profiles
  add column if not exists license_tier text not null default 'free';

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'profiles_license_tier_check'
  ) then
    alter table public.profiles
      add constraint profiles_license_tier_check
      check (license_tier in ('free', 'plus', 'pro', 'platinum'));
  end if;
end $$;

-- Backfill akun aktif 1B yang sebelumnya belum punya license_tier -> set ke 'pro'
update public.profiles
set license_tier = 'pro'
where license_status = 'active'
  and license_expires_at > now()
  and license_tier = 'free';

alter table public.license_codes
  add column if not exists license_tier text not null default 'pro';

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'license_codes_license_tier_check'
  ) then
    alter table public.license_codes
      add constraint license_codes_license_tier_check
      check (license_tier in ('plus', 'pro', 'platinum'));
  end if;
end $$;

alter table public.ifp_sessions
  add column if not exists license_tier_snapshot text not null default 'free';

alter table public.cloud_question_packs
  add column if not exists is_starter_free boolean not null default false;

create index if not exists idx_cloud_packs_starter_free
  on public.cloud_question_packs (is_starter_free, updated_at desc)
  where deleted_at is null and is_starter_free = true;

-- Helper peringkat tier deterministik: free (0) < plus (1) < pro (2) < platinum (3)
create or replace function public.license_tier_rank(p_tier text)
returns integer
language sql
immutable
as $$
  select case lower(coalesce(p_tier, 'free'))
    when 'platinum' then 3
    when 'pro' then 2
    when 'plus' then 1
    else 0
  end;
$$;

-- Perkuat trigger pelindung kolom sensitif profil agar guru tidak bisa mengubah license_tier langsung
create or replace function public.guard_profile_sensitive_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.role() = 'authenticated' and not public.is_root_admin() then
    if new.role is distinct from old.role
       or new.license_status is distinct from old.license_status
       or new.license_tier is distinct from old.license_tier
       or new.license_plan_code is distinct from old.license_plan_code
       or new.license_expires_at is distinct from old.license_expires_at
       or new.last_license_verified_at is distinct from old.last_license_verified_at then
      raise exception 'Kolom peran, tier, dan status lisensi hanya dapat diubah melalui RPC server.'
        using errcode = '42501';
    end if;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- 18. TABEL REMOTE CONFIG TUNGGAL (WHITE-LABEL, PROMO, KATALOG GAME, BLOK B, KEAMANAN)
-- ----------------------------------------------------------------------------
create table if not exists public.app_remote_config (
  id text primary key check (id = 'global'),
  app_name text not null default 'SapaDidik Play',
  tagline text not null default 'Ekosistem EdTech PWA Offline-First untuk Kelas & Layar Sentuh IFP',
  welcome_text text not null default 'Siapkan paket soal dari penyimpanan lokal perangkat sebelum membuka Layar Mengajar IFP di ruang kelas. Seluruh tampilan dan aset lokal tetap beroperasi penuh walau sinyal terputus.',
  logo_type text not null default 'emoji' check (logo_type in ('emoji', 'svg', 'url')),
  logo_value text not null default '🎓',
  announcement_enabled boolean not null default false,
  announcement_title text not null default '',
  announcement_message text not null default '',
  announcement_tone text not null default 'info' check (announcement_tone in ('info', 'success', 'warning')),
  whatsapp_cs_url text not null default '',
  community_group_url text not null default '',
  checkout_url text not null default '',
  prompt_block_b_override text not null default '',
  offline_grace_days integer not null default 14 check (offline_grace_days >= 1 and offline_grace_days <= 30),
  ifp_idle_timeout_minutes integer not null default 120 check (ifp_idle_timeout_minutes >= 15 and ifp_idle_timeout_minutes <= 480),
  game_overrides jsonb not null default '{}'::jsonb,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

insert into public.app_remote_config (id)
values ('global')
on conflict (id) do nothing;

alter table public.app_remote_config enable row level security;

drop policy if exists "remote_config_read_all" on public.app_remote_config;
create policy "remote_config_read_all"
  on public.app_remote_config for select
  to anon, authenticated
  using (id = 'global');

drop policy if exists "remote_config_write_admin_only" on public.app_remote_config;
create policy "remote_config_write_admin_only"
  on public.app_remote_config for all
  to authenticated
  using (public.is_root_admin())
  with check (public.is_root_admin());

-- Helper membaca parameter keamanan dari Remote Config secara aman
create or replace function private.get_effective_security_params()
returns table (grace_days integer, ifp_idle_minutes integer)
language sql
stable
security definer
set search_path = public
as $$
  select
    least(30, greatest(1, coalesce((select offline_grace_days from public.app_remote_config where id = 'global'), 14))) as grace_days,
    least(480, greatest(15, coalesce((select ifp_idle_timeout_minutes from public.app_remote_config where id = 'global'), 120))) as ifp_idle_minutes;
$$;

-- ----------------------------------------------------------------------------
-- 19. PEMBARUAN PAYLOAD LISENSI MULTI-TIER, REDEEM ANTI-DOWNGRADE, & IDLE DINAMIS
-- ----------------------------------------------------------------------------
create or replace function private.build_signed_license_payload(p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, private, extensions
as $$
declare
  v_profile public.profiles%rowtype;
  v_effective_status text;
  v_effective_tier text;
  v_grace_days integer := 14;
  v_verified_at timestamptz := now();
  v_secret text;
  v_canonical text;
  v_sig text;
begin
  select * into v_profile from public.profiles where id = p_user_id;
  if not found then
    return null;
  end if;

  select s.grace_days into v_grace_days from private.get_effective_security_params() s;

  if v_profile.license_expires_at is not null and v_profile.license_expires_at > v_verified_at then
    v_effective_status := 'active';
    v_effective_tier := case when v_profile.license_tier = 'free' then 'pro' else v_profile.license_tier end;
  elsif v_profile.license_expires_at is not null and v_profile.license_expires_at <= v_verified_at then
    v_effective_status := 'expired';
    v_effective_tier := 'free';
  else
    v_effective_status := 'free';
    v_effective_tier := 'free';
  end if;

  -- Root Admin selalu memiliki akses evaluasi penuh lintas tier
  if v_profile.role = 'root_admin' and v_effective_status = 'free' then
    v_effective_tier := 'platinum';
  end if;

  if v_profile.license_status is distinct from v_effective_status then
    update public.profiles
    set license_status = v_effective_status,
        last_license_verified_at = v_verified_at,
        updated_at = v_verified_at
    where id = p_user_id;
  else
    update public.profiles
    set last_license_verified_at = v_verified_at
    where id = p_user_id;
  end if;

  select secret_hex into v_secret
  from private.signing_keys
  where key_name = 'license_payload_hmac_v1';

  v_canonical := concat_ws(
    '|',
    v_profile.id::text,
    v_effective_status,
    v_effective_tier,
    coalesce(v_profile.license_plan_code, 'free'),
    coalesce(extract(epoch from v_profile.license_expires_at)::bigint::text, '0'),
    extract(epoch from v_verified_at)::bigint::text,
    v_grace_days::text
  );

  v_sig := encode(extensions.hmac(v_canonical::bytea, decode(v_secret, 'hex'), 'sha256'), 'hex');

  return jsonb_build_object(
    'user_id', v_profile.id,
    'email', v_profile.email,
    'teacher_name', v_profile.teacher_name,
    'school_name', v_profile.school_name,
    'active_class_name', v_profile.active_class_name,
    'role', v_profile.role,
    'license_status', v_effective_status,
    'license_tier', v_effective_tier,
    'plan_code', coalesce(v_profile.license_plan_code, 'free'),
    'expires_at', v_profile.license_expires_at,
    'verified_at', v_verified_at,
    'grace_days', v_grace_days,
    'server_signature', v_sig
  );
end;
$$;

-- Redeem kode lisensi Multi-Tier: dukung upgrade tengah jalan, tolak downgrade tidak sengaja
create or replace function public.redeem_license_code(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = public, private
as $$
declare
  v_uid uuid := auth.uid();
  v_norm_code text := upper(trim(coalesce(p_code, '')));
  v_code_row public.license_codes%rowtype;
  v_profile public.profiles%rowtype;
  v_current_active_tier text := 'free';
  v_target_tier text;
  v_base_time timestamptz;
  v_new_expiry timestamptz;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'Sesi login tidak ditemukan. Silakan masuk kembali.');
  end if;

  if v_norm_code !~ '^SPD-[A-Z0-9]{4}-[A-Z0-9]{4}$' then
    return jsonb_build_object('ok', false, 'error', 'Format kode lisensi tidak valid. Gunakan format SPD-XXXX-XXXX.');
  end if;

  select * into v_code_row
  from public.license_codes
  where code = v_norm_code
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'Kode lisensi tidak ditemukan. Periksa kembali huruf dan angka yang dimasukkan.');
  end if;

  if v_code_row.status = 'used' then
    return jsonb_build_object('ok', false, 'error', 'Kode lisensi ini sudah pernah digunakan oleh akun lain.');
  end if;

  if v_code_row.status = 'revoked' then
    return jsonb_build_object('ok', false, 'error', 'Kode lisensi ini sudah dinonaktifkan oleh administrator.');
  end if;

  select * into v_profile from public.profiles where id = v_uid for update;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'Profil guru tidak ditemukan.');
  end if;

  v_target_tier := coalesce(v_code_row.license_tier, 'pro');

  if v_profile.license_expires_at is not null and v_profile.license_expires_at > now() then
    v_current_active_tier := case when v_profile.license_tier = 'free' then 'pro' else v_profile.license_tier end;
  else
    v_current_active_tier := 'free';
  end if;

  -- Proteksi anti-downgrade: tolak kode tier lebih rendah saat akun masih aktif di tier lebih tinggi
  if public.license_tier_rank(v_current_active_tier) > public.license_tier_rank(v_target_tier) then
    return jsonb_build_object(
      'ok', false,
      'code', 'TIER_DOWNGRADE_BLOCKED',
      'error', format(
        'Akun Anda masih aktif di paket %s hingga %s. Kode paket %s tidak digunakan agar tier Anda tidak turun secara tidak sengaja.',
        upper(v_current_active_tier),
        to_char(v_profile.license_expires_at at time zone 'Asia/Jakarta', 'DD Mon YYYY'),
        upper(v_target_tier)
      )
    );
  end if;

  v_base_time := greatest(coalesce(v_profile.license_expires_at, now()), now());
  v_new_expiry := v_base_time + make_interval(days => v_code_row.duration_days);

  update public.license_codes
  set status = 'used',
      claimed_by = v_uid,
      claimed_at = now()
  where id = v_code_row.id;

  update public.profiles
  set license_status = 'active',
      license_tier = v_target_tier,
      license_plan_code = v_code_row.plan_type,
      license_expires_at = v_new_expiry,
      last_license_verified_at = now(),
      updated_at = now()
  where id = v_uid;

  return jsonb_build_object(
    'ok', true,
    'message', case
      when public.license_tier_rank(v_target_tier) > public.license_tier_rank(v_current_active_tier) and v_current_active_tier <> 'free'
        then format('Upgrade berhasil ke paket %s (%s) aktif hingga %s.', upper(v_target_tier), v_code_row.plan_label, to_char(v_new_expiry at time zone 'Asia/Jakarta', 'DD Mon YYYY'))
      else format('Lisensi %s (%s) aktif hingga %s.', upper(v_target_tier), v_code_row.plan_label, to_char(v_new_expiry at time zone 'Asia/Jakarta', 'DD Mon YYYY'))
    end,
    'license_tier', v_target_tier,
    'duration_days', v_code_row.duration_days,
    'payload', private.build_signed_license_payload(v_uid)
  );
end;
$$;

-- Perbarui poll_ifp_session_status, get_ifp_synced_packs, dan get_public_library_packs agar memakai idle timeout dinamis
create or replace function public.poll_ifp_session_status(
  p_session_id uuid,
  p_pairing_secret text
)
returns jsonb
language plpgsql
security definer
set search_path = public, private
as $$
declare
  v_session public.ifp_sessions%rowtype;
  v_license_payload jsonb := null;
  v_idle_minutes integer := 120;
begin
  select s.ifp_idle_minutes into v_idle_minutes from private.get_effective_security_params() s;

  select * into v_session
  from public.ifp_sessions
  where id = p_session_id
    and pairing_secret = p_pairing_secret;

  if not found then
    return jsonb_build_object('ok', false, 'status', 'revoked', 'revoke_reason', 'invalid_secret');
  end if;

  if v_session.status = 'pending' and v_session.pin_expires_at < now() then
    update public.ifp_sessions set status = 'expired' where id = v_session.id;
    return jsonb_build_object('ok', true, 'status', 'expired');
  end if;

  if v_session.status = 'active' and v_session.last_activity_at < (now() - make_interval(mins => v_idle_minutes)) then
    update public.ifp_sessions
    set status = 'revoked',
        revoked_at = now(),
        revoke_reason = 'idle_timeout'
    where id = v_session.id;
    return jsonb_build_object('ok', true, 'status', 'revoked', 'revoke_reason', 'idle_timeout');
  end if;

  if v_session.status = 'active' and v_session.teacher_id is not null then
    v_license_payload := private.build_signed_license_payload(v_session.teacher_id);
  end if;

  return jsonb_build_object(
    'ok', true,
    'status', v_session.status,
    'revoke_reason', v_session.revoke_reason,
    'teacher_name', v_session.teacher_name_snapshot,
    'school_name', v_session.school_name_snapshot,
    'active_class_name', v_session.class_name_snapshot,
    'authorized_at', v_session.authorized_at,
    'license_payload', v_license_payload
  );
end;
$$;

create or replace function public.get_ifp_synced_packs(
  p_session_id uuid,
  p_pairing_secret text
)
returns jsonb
language plpgsql
security definer
set search_path = public, private
as $$
declare
  v_session public.ifp_sessions%rowtype;
  v_packs jsonb;
  v_idle_minutes integer := 120;
begin
  select s.ifp_idle_minutes into v_idle_minutes from private.get_effective_security_params() s;

  select * into v_session
  from public.ifp_sessions
  where id = p_session_id
    and pairing_secret = p_pairing_secret
    and status = 'active'
    and last_activity_at >= (now() - make_interval(mins => v_idle_minutes));

  if not found or v_session.teacher_id is null then
    return jsonb_build_object('ok', false, 'error', 'Sesi Layar Mengajar tidak aktif atau sudah berakhir.');
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'pack', to_jsonb(p),
        'items', coalesce(
          (
            select jsonb_agg(to_jsonb(i) order by i.item_order asc)
            from public.cloud_question_items i
            where i.pack_id = p.id
          ),
          '[]'::jsonb
        )
      )
      order by p.updated_at desc
    ),
    '[]'::jsonb
  )
  into v_packs
  from public.cloud_question_packs p
  where p.owner_id = v_session.teacher_id
    and p.deleted_at is null;

  return jsonb_build_object(
    'ok', true,
    'teacher_id', v_session.teacher_id,
    'packs', v_packs
  );
end;
$$;

create or replace function public.get_public_library_packs(
  p_session_id uuid default null,
  p_pairing_secret text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, private
as $$
declare
  v_has_valid_ifp boolean := false;
  v_idle_minutes integer := 120;
  v_packs jsonb;
begin
  select s.ifp_idle_minutes into v_idle_minutes from private.get_effective_security_params() s;

  if auth.uid() is null then
    if p_session_id is not null and p_pairing_secret is not null then
      select exists (
        select 1 from public.ifp_sessions
        where id = p_session_id
          and pairing_secret = p_pairing_secret
          and status = 'active'
          and last_activity_at >= (now() - make_interval(mins => v_idle_minutes))
      ) into v_has_valid_ifp;
    end if;

    if not v_has_valid_ifp then
      return jsonb_build_object('ok', false, 'error', 'Masuk akun guru atau hubungkan Layar IFP untuk mengakses Perpustakaan Bersama.');
    end if;
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'pack', to_jsonb(p),
        'items', coalesce(
          (
            select jsonb_agg(to_jsonb(i) order by i.item_order asc)
            from public.cloud_question_items i
            where i.pack_id = p.id
          ),
          '[]'::jsonb
        )
      )
      order by p.visibility asc, p.updated_at desc
    ),
    '[]'::jsonb
  )
  into v_packs
  from public.cloud_question_packs p
  where p.visibility in ('official', 'community_curated')
    and p.deleted_at is null;

  return jsonb_build_object('ok', true, 'packs', v_packs);
end;
$$;

-- ----------------------------------------------------------------------------
-- 20. PERBAIKAN CELAH AUDIO IFP 1C-3 + DUKUNGAN LOGO BRANDING ROOT ADMIN
-- Bucket public=true mengizinkan GET langsung oleh IFP anonim HANYA via path UUID
-- acak dari RPC terverifikasi, sementara RLS storage.objects tetap 100% memblokir
-- directory listing (.list()) bagi anon!
-- ----------------------------------------------------------------------------
update storage.buckets
set
  public = true,
  file_size_limit = 512000,
  allowed_mime_types = array[
    'audio/mpeg',
    'audio/mp3',
    'audio/ogg',
    'audio/mp4',
    'audio/x-m4a',
    'audio/webm',
    'audio/wav',
    'image/png',
    'image/svg+xml',
    'image/webp'
  ]
where id = 'sapadidik-audio';

-- Pastikan pengguna anon TIDAK memiliki policy SELECT di storage.objects (anti directory listing)
drop policy if exists "sapadidik_audio_anon_list_block" on storage.objects;

-- Policy unggah/ubah/hapus folder branding/* khusus root_admin (logo <= 200 KB dicek klien & app)
drop policy if exists "sapadidik_branding_admin_write" on storage.objects;
create policy "sapadidik_branding_admin_write"
  on storage.objects for all
  to authenticated
  using (
    bucket_id = 'sapadidik-audio'
    and (storage.foldername(name))[1] = 'branding'
    and public.is_root_admin()
  )
  with check (
    bucket_id = 'sapadidik-audio'
    and (storage.foldername(name))[1] = 'branding'
    and public.is_root_admin()
  );

-- ----------------------------------------------------------------------------
-- 21. RPC PUBLIK: REMOTE CONFIG & PAKET STARTER GRATIS RESMI
-- ----------------------------------------------------------------------------
create or replace function public.get_remote_config()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select to_jsonb(c) from public.app_remote_config c where c.id = 'global'),
    '{}'::jsonb
  );
$$;

create or replace function public.get_starter_free_packs()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_packs jsonb;
begin
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'pack', to_jsonb(p),
        'items', coalesce(
          (
            select jsonb_agg(to_jsonb(i) order by i.item_order asc)
            from public.cloud_question_items i
            where i.pack_id = p.id
          ),
          '[]'::jsonb
        )
      )
      order by p.updated_at desc
    ),
    '[]'::jsonb
  )
  into v_packs
  from public.cloud_question_packs p
  where p.is_starter_free = true
    and p.visibility in ('official', 'community_curated')
    and p.deleted_at is null;

  return jsonb_build_object('ok', true, 'packs', v_packs);
end;
$$;

-- ----------------------------------------------------------------------------
-- 22. SELURUH POSTGRESQL RPC KHUSUS ROOT ADMIN (ZERO-TRUST SERVER-SIDE CHECK)
-- ----------------------------------------------------------------------------
create or replace function public.admin_get_dashboard_summary()
returns jsonb
language plpgsql
security definer
set search_path = public, storage
as $$
declare
  v_total_teachers integer := 0;
  v_free_count integer := 0;
  v_plus_count integer := 0;
  v_pro_count integer := 0;
  v_platinum_count integer := 0;
  v_unused_codes integer := 0;
  v_active_ifp_sessions integer := 0;
  v_audio_bytes bigint := 0;
  v_audio_files integer := 0;
begin
  if not public.is_root_admin() then
    return jsonb_build_object('ok', false, 'error', 'Akses ditolak. Hanya akun Root Admin yang diizinkan.');
  end if;

  select count(*) into v_total_teachers from public.profiles;

  select
    count(*) filter (where license_status <> 'active' or license_expires_at is null or license_expires_at <= now() or license_tier = 'free'),
    count(*) filter (where license_status = 'active' and license_expires_at > now() and license_tier = 'plus'),
    count(*) filter (where license_status = 'active' and license_expires_at > now() and license_tier = 'pro'),
    count(*) filter (where license_status = 'active' and license_expires_at > now() and license_tier = 'platinum')
  into v_free_count, v_plus_count, v_pro_count, v_platinum_count
  from public.profiles;

  select count(*) into v_unused_codes from public.license_codes where status = 'unused';
  select count(*) into v_active_ifp_sessions from public.ifp_sessions where status = 'active';

  -- Estimasi pemakaian Storage Audio dari metadata tabel item + objek bucket sapadidik-audio
  select
    coalesce(sum(coalesce((metadata ->> 'size')::bigint, 0)), 0),
    count(*)
  into v_audio_bytes, v_audio_files
  from storage.objects
  where bucket_id = 'sapadidik-audio';

  if v_audio_bytes = 0 then
    select coalesce(sum(media_size_bytes), 0), count(*)
    into v_audio_bytes, v_audio_files
    from public.cloud_question_items
    where media_storage_path is not null;
  end if;

  return jsonb_build_object(
    'ok', true,
    'total_teachers', v_total_teachers,
    'tier_counts', jsonb_build_object(
      'free', v_free_count,
      'plus', v_plus_count,
      'pro', v_pro_count,
      'platinum', v_platinum_count
    ),
    'unused_codes', v_unused_codes,
    'active_ifp_sessions', v_active_ifp_sessions,
    'audio_storage_bytes', v_audio_bytes,
    'audio_file_count', v_audio_files,
    'audio_quota_bytes', 1073741824
  );
end;
$$;

create or replace function public.admin_list_license_codes(
  p_status text default 'ALL',
  p_tier text default 'ALL',
  p_search text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_rows jsonb;
  v_q text := lower(trim(coalesce(p_search, '')));
begin
  if not public.is_root_admin() then
    return jsonb_build_object('ok', false, 'error', 'Akses ditolak. Hanya akun Root Admin yang diizinkan.');
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', c.id,
        'code', c.code,
        'license_tier', c.license_tier,
        'plan_type', c.plan_type,
        'plan_label', c.plan_label,
        'duration_days', c.duration_days,
        'status', c.status,
        'batch_label', c.batch_label,
        'claimed_by', c.claimed_by,
        'claimed_by_email', p.email,
        'claimed_by_name', p.teacher_name,
        'claimed_at', c.claimed_at,
        'created_at', c.created_at
      )
      order by c.created_at desc
    ),
    '[]'::jsonb
  )
  into v_rows
  from public.license_codes c
  left join public.profiles p on p.id = c.claimed_by
  where (p_status = 'ALL' or c.status = p_status)
    and (p_tier = 'ALL' or c.license_tier = p_tier)
    and (
      v_q = ''
      or lower(c.code) like '%' || v_q || '%'
      or lower(coalesce(c.batch_label, '')) like '%' || v_q || '%'
      or lower(coalesce(p.email, '')) like '%' || v_q || '%'
      or lower(coalesce(p.teacher_name, '')) like '%' || v_q || '%'
    );

  return jsonb_build_object('ok', true, 'codes', v_rows);
end;
$$;

create or replace function public.admin_generate_license_codes(
  p_count integer,
  p_tier text,
  p_plan_type text,
  p_plan_label text,
  p_duration_days integer,
  p_batch_label text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_safe_count integer := least(200, greatest(1, coalesce(p_count, 1)));
  v_i integer := 0;
  v_code text;
  v_p1 text;
  v_p2 text;
  v_j integer;
  v_inserted jsonb := '[]'::jsonb;
  v_row public.license_codes%rowtype;
begin
  if not public.is_root_admin() then
    return jsonb_build_object('ok', false, 'error', 'Akses ditolak. Hanya akun Root Admin yang diizinkan.');
  end if;

  if p_tier not in ('plus', 'pro', 'platinum') then
    return jsonb_build_object('ok', false, 'error', 'Tier kode lisensi harus plus, pro, atau platinum.');
  end if;

  if p_plan_type not in ('trial', 'semester', 'annual', 'custom') then
    return jsonb_build_object('ok', false, 'error', 'Jenis paket tidak valid.');
  end if;

  if p_duration_days is null or p_duration_days < 1 or p_duration_days > 3650 then
    return jsonb_build_object('ok', false, 'error', 'Durasi masa aktif harus antara 1 hingga 3650 hari.');
  end if;

  while v_i < v_safe_count loop
    v_p1 := '';
    v_p2 := '';
    for v_j in 1..4 loop
      v_p1 := v_p1 || substr(v_alphabet, 1 + floor(random() * length(v_alphabet))::int, 1);
      v_p2 := v_p2 || substr(v_alphabet, 1 + floor(random() * length(v_alphabet))::int, 1);
    end loop;
    v_code := 'SPD-' || v_p1 || '-' || v_p2;

    if not exists (select 1 from public.license_codes where code = v_code) then
      insert into public.license_codes (
        code,
        license_tier,
        plan_type,
        plan_label,
        duration_days,
        status,
        batch_label,
        created_by
      )
      values (
        v_code,
        p_tier,
        p_plan_type,
        coalesce(nullif(trim(p_plan_label), ''), upper(p_tier) || ' ' || p_duration_days || ' Hari'),
        p_duration_days,
        'unused',
        nullif(trim(coalesce(p_batch_label, '')), ''),
        auth.uid()
      )
      returning * into v_row;

      v_inserted := v_inserted || jsonb_build_array(to_jsonb(v_row));
      v_i := v_i + 1;
    end if;
  end loop;

  return jsonb_build_object('ok', true, 'generated_count', v_safe_count, 'codes', v_inserted);
end;
$$;

create or replace function public.admin_revoke_license_code(p_code_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_updated integer := 0;
begin
  if not public.is_root_admin() then
    return jsonb_build_object('ok', false, 'error', 'Akses ditolak. Hanya akun Root Admin yang diizinkan.');
  end if;

  update public.license_codes
  set status = 'revoked'
  where id = p_code_id
    and status = 'unused';

  get diagnostics v_updated = row_count;
  if v_updated = 0 then
    return jsonb_build_object('ok', false, 'error', 'Kode tidak ditemukan atau sudah dipakai/dicabut.');
  end if;

  return jsonb_build_object('ok', true, 'message', 'Kode lisensi berhasil dicabut.');
end;
$$;

create or replace function public.admin_list_teachers(p_search text default '')
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_q text := lower(trim(coalesce(p_search, '')));
  v_rows jsonb;
begin
  if not public.is_root_admin() then
    return jsonb_build_object('ok', false, 'error', 'Akses ditolak. Hanya akun Root Admin yang diizinkan.');
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', p.id,
        'email', p.email,
        'teacher_name', p.teacher_name,
        'school_name', p.school_name,
        'active_class_name', p.active_class_name,
        'role', p.role,
        'license_status', p.license_status,
        'license_tier', p.license_tier,
        'license_plan_code', p.license_plan_code,
        'license_expires_at', p.license_expires_at,
        'created_at', p.created_at,
        'active_devices', coalesce(
          (
            select jsonb_agg(
              jsonb_build_object(
                'id', d.id,
                'device_type', d.device_type,
                'device_label', d.device_label,
                'registered_at', d.registered_at
              )
            )
            from public.user_devices d
            where d.user_id = p.id and d.revoked_at is null
          ),
          '[]'::jsonb
        ),
        'active_ifp_session', (
          select jsonb_build_object(
            'id', s.id,
            'device_label', s.device_label,
            'authorized_at', s.authorized_at,
            'last_activity_at', s.last_activity_at
          )
          from public.ifp_sessions s
          where s.teacher_id = p.id and s.status = 'active'
          order by s.authorized_at desc
          limit 1
        )
      )
      order by p.created_at desc
    ),
    '[]'::jsonb
  )
  into v_rows
  from public.profiles p
  where v_q = ''
     or lower(coalesce(p.teacher_name, '')) like '%' || v_q || '%'
     or lower(coalesce(p.email, '')) like '%' || v_q || '%'
     or lower(coalesce(p.school_name, '')) like '%' || v_q || '%';

  return jsonb_build_object('ok', true, 'teachers', v_rows);
end;
$$;

create or replace function public.admin_reset_teacher_devices(p_teacher_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer := 0;
begin
  if not public.is_root_admin() then
    return jsonb_build_object('ok', false, 'error', 'Akses ditolak. Hanya akun Root Admin yang diizinkan.');
  end if;

  update public.user_devices
  set revoked_at = now()
  where user_id = p_teacher_id
    and revoked_at is null;

  get diagnostics v_count = row_count;
  return jsonb_build_object(
    'ok', true,
    'revoked_count', v_count,
    'message', format('%s slot perangkat berhasil direset.', v_count)
  );
end;
$$;

create or replace function public.admin_update_teacher_license(
  p_teacher_id uuid,
  p_tier text,
  p_expires_at timestamptz default null,
  p_plan_code text default 'admin_grant'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_status text;
begin
  if not public.is_root_admin() then
    return jsonb_build_object('ok', false, 'error', 'Akses ditolak. Hanya akun Root Admin yang diizinkan.');
  end if;

  if p_tier not in ('free', 'plus', 'pro', 'platinum') then
    return jsonb_build_object('ok', false, 'error', 'Tier harus free, plus, pro, atau platinum.');
  end if;

  if p_tier = 'free' or p_expires_at is null then
    v_status := 'free';
  elsif p_expires_at > now() then
    v_status := 'active';
  else
    v_status := 'expired';
  end if;

  update public.profiles
  set license_tier = p_tier,
      license_status = v_status,
      license_expires_at = case when p_tier = 'free' then null else p_expires_at end,
      license_plan_code = coalesce(nullif(trim(p_plan_code), ''), 'admin_grant'),
      last_license_verified_at = now(),
      updated_at = now()
  where id = p_teacher_id;

  return jsonb_build_object('ok', true, 'message', format('Tier guru diperbarui ke %s.', upper(p_tier)));
end;
$$;

create or replace function public.admin_force_revoke_ifp_session(p_teacher_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer := 0;
begin
  if not public.is_root_admin() then
    return jsonb_build_object('ok', false, 'error', 'Akses ditolak. Hanya akun Root Admin yang diizinkan.');
  end if;

  update public.ifp_sessions
  set status = 'revoked',
      revoked_at = now(),
      revoke_reason = 'admin_force_disconnect'
  where teacher_id = p_teacher_id
    and status = 'active';

  get diagnostics v_count = row_count;
  return jsonb_build_object(
    'ok', true,
    'revoked_count', v_count,
    'message', case
      when v_count > 0 then 'Sesi IFP guru berhasil diputus paksa. Layar akan kembali ke gerbang QR/PIN.'
      else 'Tidak ada sesi IFP aktif pada akun guru ini.'
    end
  );
end;
$$;

create or replace function public.admin_list_cloud_packs(
  p_phase text default 'ALL',
  p_visibility text default 'ALL',
  p_search text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_q text := lower(trim(coalesce(p_search, '')));
  v_packs jsonb;
begin
  if not public.is_root_admin() then
    return jsonb_build_object('ok', false, 'error', 'Akses ditolak. Hanya akun Root Admin yang diizinkan.');
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'pack', to_jsonb(p),
        'owner_email', pr.email,
        'owner_name', pr.teacher_name,
        'items', coalesce(
          (
            select jsonb_agg(to_jsonb(i) order by i.item_order asc)
            from public.cloud_question_items i
            where i.pack_id = p.id
          ),
          '[]'::jsonb
        )
      )
      order by p.updated_at desc
    ),
    '[]'::jsonb
  )
  into v_packs
  from public.cloud_question_packs p
  left join public.profiles pr on pr.id = p.owner_id
  where p.deleted_at is null
    and (p_phase = 'ALL' or p.phase = p_phase)
    and (p_visibility = 'ALL' or p.visibility = p_visibility)
    and (
      v_q = ''
      or lower(p.title) like '%' || v_q || '%'
      or lower(p.subject) like '%' || v_q || '%'
      or lower(coalesce(p.voice_label, '')) like '%' || v_q || '%'
      or lower(coalesce(p.author_label, '')) like '%' || v_q || '%'
    );

  return jsonb_build_object('ok', true, 'packs', v_packs);
end;
$$;

create or replace function public.admin_update_cloud_pack_curation(
  p_pack_id text,
  p_title text,
  p_subject text,
  p_phase text,
  p_voice_label text,
  p_author_label text,
  p_visibility text,
  p_is_starter_free boolean default false,
  p_items_json jsonb default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_item jsonb;
  v_idx integer := 0;
begin
  if not public.is_root_admin() then
    return jsonb_build_object('ok', false, 'error', 'Akses ditolak. Hanya akun Root Admin yang diizinkan.');
  end if;

  if p_visibility not in ('private', 'official', 'community_curated') then
    return jsonb_build_object('ok', false, 'error', 'Status visibilitas harus private, official, atau community_curated.');
  end if;

  if p_phase not in ('A', 'B', 'C', 'D', 'E', 'F') then
    return jsonb_build_object('ok', false, 'error', 'Fase harus A sampai F.');
  end if;

  update public.cloud_question_packs
  set title = coalesce(nullif(trim(p_title), ''), title),
      subject = coalesce(nullif(trim(p_subject), ''), subject),
      phase = p_phase,
      voice_label = trim(coalesce(p_voice_label, '')),
      author_label = trim(coalesce(p_author_label, '')),
      visibility = p_visibility,
      is_starter_free = case when p_visibility = 'private' then false else coalesce(p_is_starter_free, false) end,
      updated_at = now()
  where id = p_pack_id;

  -- Jika Admin memperbaiki salah ketik pada item soal, perbarui teks prompt/pembahasan/payload aman
  if p_items_json is not null and jsonb_typeof(p_items_json) = 'array' then
    for v_item in select * from jsonb_array_elements(p_items_json) loop
      v_idx := v_idx + 1;
      update public.cloud_question_items
      set prompt = coalesce(v_item ->> 'prompt', prompt),
          pembahasan = coalesce(v_item ->> 'pembahasan', pembahasan),
          payload = coalesce(v_item -> 'payload', payload),
          updated_at = now()
      where id = (v_item ->> 'id')
        and pack_id = p_pack_id;
    end loop;
  end if;

  return jsonb_build_object('ok', true, 'message', 'Kurasi paket soal berhasil disimpan.');
end;
$$;

create or replace function public.admin_upsert_remote_config(p_config jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_grace integer;
  v_idle integer;
  v_logo_type text;
  v_ann_tone text;
  v_saved public.app_remote_config%rowtype;
begin
  if not public.is_root_admin() then
    return jsonb_build_object('ok', false, 'error', 'Akses ditolak. Hanya akun Root Admin yang diizinkan.');
  end if;

  v_grace := coalesce((p_config ->> 'offline_grace_days')::integer, 14);
  v_idle := coalesce((p_config ->> 'ifp_idle_timeout_minutes')::integer, 120);

  -- Guardrails mutlak server-side
  if v_grace < 1 or v_grace > 30 then
    return jsonb_build_object('ok', false, 'error', 'Durasi Offline Grace Period wajib antara 1 hingga 30 hari.');
  end if;

  if v_idle < 15 or v_idle > 480 then
    return jsonb_build_object('ok', false, 'error', 'Durasi Auto-Logout Idle IFP wajib antara 15 hingga 480 menit.');
  end if;

  v_logo_type := coalesce(p_config ->> 'logo_type', 'emoji');
  if v_logo_type not in ('emoji', 'svg', 'url') then
    v_logo_type := 'emoji';
  end if;

  v_ann_tone := coalesce(p_config ->> 'announcement_tone', 'info');
  if v_ann_tone not in ('info', 'success', 'warning') then
    v_ann_tone := 'info';
  end if;

  insert into public.app_remote_config (
    id,
    app_name,
    tagline,
    welcome_text,
    logo_type,
    logo_value,
    announcement_enabled,
    announcement_title,
    announcement_message,
    announcement_tone,
    whatsapp_cs_url,
    community_group_url,
    checkout_url,
    prompt_block_b_override,
    offline_grace_days,
    ifp_idle_timeout_minutes,
    game_overrides,
    updated_by,
    updated_at
  )
  values (
    'global',
    coalesce(nullif(trim(p_config ->> 'app_name'), ''), 'SapaDidik Play'),
    coalesce(trim(p_config ->> 'tagline'), ''),
    coalesce(trim(p_config ->> 'welcome_text'), ''),
    v_logo_type,
    coalesce(trim(p_config ->> 'logo_value'), '🎓'),
    coalesce((p_config ->> 'announcement_enabled')::boolean, false),
    coalesce(trim(p_config ->> 'announcement_title'), ''),
    coalesce(trim(p_config ->> 'announcement_message'), ''),
    v_ann_tone,
    coalesce(trim(p_config ->> 'whatsapp_cs_url'), ''),
    coalesce(trim(p_config ->> 'community_group_url'), ''),
    coalesce(trim(p_config ->> 'checkout_url'), ''),
    coalesce(p_config ->> 'prompt_block_b_override', ''),
    v_grace,
    v_idle,
    coalesce(p_config -> 'game_overrides', '{}'::jsonb),
    auth.uid(),
    now()
  )
  on conflict (id) do update
  set
    app_name = excluded.app_name,
    tagline = excluded.tagline,
    welcome_text = excluded.welcome_text,
    logo_type = excluded.logo_type,
    logo_value = excluded.logo_value,
    announcement_enabled = excluded.announcement_enabled,
    announcement_title = excluded.announcement_title,
    announcement_message = excluded.announcement_message,
    announcement_tone = excluded.announcement_tone,
    whatsapp_cs_url = excluded.whatsapp_cs_url,
    community_group_url = excluded.community_group_url,
    checkout_url = excluded.checkout_url,
    prompt_block_b_override = excluded.prompt_block_b_override,
    offline_grace_days = excluded.offline_grace_days,
    ifp_idle_timeout_minutes = excluded.ifp_idle_timeout_minutes,
    game_overrides = excluded.game_overrides,
    updated_by = auth.uid(),
    updated_at = now()
  returning * into v_saved;

  return jsonb_build_object('ok', true, 'config', to_jsonb(v_saved));
end;
$$;

-- Hak eksekusi RPC Tahap 1D
revoke all on function public.get_remote_config() from public;
grant execute on function public.get_remote_config() to anon, authenticated;

revoke all on function public.get_starter_free_packs() from public;
grant execute on function public.get_starter_free_packs() to anon, authenticated;

revoke all on function public.admin_get_dashboard_summary() from public;
grant execute on function public.admin_get_dashboard_summary() to authenticated;

revoke all on function public.admin_list_license_codes(text, text, text) from public;
grant execute on function public.admin_list_license_codes(text, text, text) to authenticated;

revoke all on function public.admin_generate_license_codes(integer, text, text, text, integer, text) from public;
grant execute on function public.admin_generate_license_codes(integer, text, text, text, integer, text) to authenticated;

revoke all on function public.admin_revoke_license_code(uuid) from public;
grant execute on function public.admin_revoke_license_code(uuid) to authenticated;

revoke all on function public.admin_list_teachers(text) from public;
grant execute on function public.admin_list_teachers(text) to authenticated;

revoke all on function public.admin_reset_teacher_devices(uuid) from public;
grant execute on function public.admin_reset_teacher_devices(uuid) to authenticated;

revoke all on function public.admin_update_teacher_license(uuid, text, timestamptz, text) from public;
grant execute on function public.admin_update_teacher_license(uuid, text, timestamptz, text) to authenticated;

revoke all on function public.admin_force_revoke_ifp_session(uuid) from public;
grant execute on function public.admin_force_revoke_ifp_session(uuid) to authenticated;

revoke all on function public.admin_list_cloud_packs(text, text, text) from public;
grant execute on function public.admin_list_cloud_packs(text, text, text) to authenticated;

revoke all on function public.admin_update_cloud_pack_curation(text, text, text, text, text, text, text, boolean, jsonb) from public;
grant execute on function public.admin_update_cloud_pack_curation(text, text, text, text, text, text, text, boolean, jsonb) to authenticated;

revoke all on function public.admin_upsert_remote_config(jsonb) from public;
grant execute on function public.admin_upsert_remote_config(jsonb) to authenticated;

-- Contoh kode multi-tier (opsional untuk uji cepat)
insert into public.license_codes (code, license_tier, plan_type, plan_label, duration_days, batch_label)
values
  ('SPD-PLUS-0030', 'plus', 'custom', 'PLUS 30 Hari', 30, 'seed-1d'),
  ('SPD-PLAT-0365', 'platinum', 'annual', 'PLATINUM Tahunan (365 Hari)', 365, 'seed-1d')
on conflict (code) do nothing;

-- ----------------------------------------------------------------------------
-- 22. HAK AKSES TABEL PUBLIC (WAJIB UNTUK SUPABASE HARDENED / NEW PUBLISHABLE KEY)
-- Seluruh tabel di bawah sudah dilindungi kebijakan RLS ketat per auth.uid() & is_root_admin().
-- Skema `private` dan `private.signing_keys` tetap tertutup total untuk anon & authenticated.
-- ----------------------------------------------------------------------------
grant usage on schema public to anon, authenticated;

grant select, update on table public.profiles to authenticated;
grant select on table public.user_devices to authenticated;
grant select on table public.ifp_sessions to authenticated;
grant select, insert, update, delete on table public.cloud_question_packs to authenticated;
grant select, insert, update, delete on table public.cloud_question_items to authenticated;
grant select on table public.app_remote_config to anon, authenticated;
grant insert, update on table public.app_remote_config to authenticated;
grant select, insert, update, delete on table public.license_codes to authenticated;

-- ============================================================================
-- 23. TAHAP 3A — DUKUNGAN 4 PERAN (SISWA/UMUM/GURU/ADMIN), USERNAME,
--     AKSES SOAL SISWA BERBASIS LISENSI, & STATISTIK POPULARITAS GAME
--     (100% IDEMPOTENT & AMAN UNTUK AKUN LAMA TERMASUK adminsapadidik@gmail.com)
-- ============================================================================

-- 23.1 Perluas kolom & constraint peran di public.profiles (0 data lama berubah)
do $$
declare
  v_con record;
begin
  for v_con in
    select c.conname
    from pg_constraint c
    join pg_class t on t.oid = c.conrelid
    join pg_namespace n on n.oid = t.relnamespace
    where n.nspname = 'public'
      and t.relname = 'profiles'
      and c.contype = 'c'
      and pg_get_constraintdef(c.oid) ilike '%role%'
  loop
    execute format('alter table public.profiles drop constraint if exists %I', v_con.conname);
  end loop;
end
$$;

alter table public.profiles
  add constraint profiles_role_check
  check (role in ('student', 'general', 'teacher', 'root_admin'));

alter table public.profiles
  add column if not exists username text,
  add column if not exists hobbies text not null default '',
  add column if not exists grade_level text not null default '',
  add column if not exists city_or_region text not null default '';

do $$
begin
  if not exists (
    select 1
    from pg_constraint c
    join pg_class t on t.oid = c.conrelid
    join pg_namespace n on n.oid = t.relnamespace
    where n.nspname = 'public'
      and t.relname = 'profiles'
      and c.conname = 'profiles_username_format_check'
  ) then
    alter table public.profiles
      add constraint profiles_username_format_check
      check (
        username is null
        or (
          username ~ '^[a-z0-9._]{3,24}$'
          and left(username, 1) <> '.'
          and right(username, 1) <> '.'
          and position('..' in username) = 0
        )
      );
  end if;
end
$$;

create unique index if not exists idx_profiles_username_unique
  on public.profiles (lower(username))
  where username is not null;

-- 23.2 Perbarui trigger pendaftaran akun baru:
--      Allowlist ketat ('student', 'general', 'teacher') — BLOKIR eskalasi 'root_admin'!
--      Default tetap 'teacher' demi kompatibilitas mundur.
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_raw_role text := lower(trim(coalesce(new.raw_user_meta_data ->> 'role', '')));
  v_safe_role text := case
    when v_raw_role in ('student', 'general', 'teacher') then v_raw_role
    else 'teacher'
  end;
  v_raw_username text := lower(trim(coalesce(new.raw_user_meta_data ->> 'username', '')));
  v_safe_username text := null;
  v_default_name text;
  v_default_school text;
begin
  if v_raw_username ~ '^[a-z0-9._]{3,24}$'
     and left(v_raw_username, 1) <> '.'
     and right(v_raw_username, 1) <> '.'
     and position('..' in v_raw_username) = 0 then
    v_safe_username := v_raw_username;
  end if;

  v_default_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'teacher_name'), ''),
    v_safe_username,
    split_part(coalesce(new.email, 'Pengguna'), '@', 1)
  );

  v_default_school := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'school_name'), ''),
    case
      when v_safe_role = 'student' then 'Belum Diisi'
      when v_safe_role = 'general' then 'Pengguna Umum'
      else 'Sekolah Belum Diatur'
    end
  );

  insert into public.profiles (
    id,
    email,
    username,
    teacher_name,
    school_name,
    role
  )
  values (
    new.id,
    new.email,
    v_safe_username,
    v_default_name,
    v_default_school,
    v_safe_role
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

-- 23.3 Perkuat pelindung kolom sensitif profil:
--      Tetap blokir edit role & license_* oleh non-admin; blokir perubahan username jika sudah terisi
create or replace function public.guard_profile_sensitive_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.role() = 'authenticated' and not public.is_root_admin() then
    if new.role is distinct from old.role
       or new.license_status is distinct from old.license_status
       or new.license_tier is distinct from old.license_tier
       or new.license_plan_code is distinct from old.license_plan_code
       or new.license_expires_at is distinct from old.license_expires_at
       or new.last_license_verified_at is distinct from old.last_license_verified_at then
      raise exception 'Kolom peran, tier, dan status lisensi hanya dapat diubah melalui RPC server.'
        using errcode = '42501';
    end if;

    if old.username is not null and new.username is distinct from old.username then
      raise exception 'Username yang sudah terdaftar tidak dapat diubah langsung.'
        using errcode = '42501';
    end if;
  end if;

  if new.username is not null then
    new.username := lower(trim(new.username));
  end if;
  new.updated_at := now();
  return new;
end;
$$;

-- 23.4 RPC publik cek ketersediaan username (tanpa membocorkan email atau data profil)
create or replace function public.check_username_available(p_username text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_norm text := lower(trim(coalesce(p_username, '')));
  v_taken boolean := false;
begin
  if v_norm !~ '^[a-z0-9._]{3,24}$'
     or left(v_norm, 1) = '.'
     or right(v_norm, 1) = '.'
     or position('..' in v_norm) > 0 then
    return jsonb_build_object(
      'available', false,
      'normalized', v_norm,
      'reason', 'Username harus 3-24 karakter (huruf kecil, angka, titik, atau garis bawah) dan tidak diawali/diakhiri titik.'
    );
  end if;

  select exists (
    select 1 from public.profiles
    where lower(username) = v_norm
  ) into v_taken;

  return jsonb_build_object(
    'available', not v_taken,
    'normalized', v_norm,
    'reason', case when v_taken then 'Username sudah digunakan akun lain.' else null end
  );
end;
$$;

-- 23.5 Perbarui payload lisensi bertanda tangan agar menyertakan username (kompatibel 100% dengan HMAC lama)
create or replace function private.build_signed_license_payload(p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, private, extensions
as $$
declare
  v_profile public.profiles%rowtype;
  v_effective_status text;
  v_effective_tier text;
  v_grace_days integer := 14;
  v_verified_at timestamptz := now();
  v_secret text;
  v_canonical text;
  v_sig text;
begin
  select * into v_profile from public.profiles where id = p_user_id;
  if not found then
    return null;
  end if;

  select s.grace_days into v_grace_days from private.get_effective_security_params() s;

  if v_profile.license_expires_at is not null and v_profile.license_expires_at > v_verified_at then
    v_effective_status := 'active';
    v_effective_tier := case when v_profile.license_tier = 'free' then 'pro' else v_profile.license_tier end;
  elsif v_profile.license_expires_at is not null and v_profile.license_expires_at <= v_verified_at then
    v_effective_status := 'expired';
    v_effective_tier := 'free';
  else
    v_effective_status := 'free';
    v_effective_tier := 'free';
  end if;

  if v_profile.role = 'root_admin' and v_effective_status = 'free' then
    v_effective_tier := 'platinum';
  end if;

  if v_profile.license_status is distinct from v_effective_status then
    update public.profiles
    set license_status = v_effective_status,
        last_license_verified_at = v_verified_at,
        updated_at = v_verified_at
    where id = p_user_id;
  else
    update public.profiles
    set last_license_verified_at = v_verified_at
    where id = p_user_id;
  end if;

  select secret_hex into v_secret
  from private.signing_keys
  where key_name = 'license_payload_hmac_v1';

  v_canonical := concat_ws(
    '|',
    v_profile.id::text,
    v_effective_status,
    v_effective_tier,
    coalesce(v_profile.license_plan_code, 'free'),
    coalesce(extract(epoch from v_profile.license_expires_at)::bigint::text, '0'),
    extract(epoch from v_verified_at)::bigint::text,
    v_grace_days::text
  );

  v_sig := encode(extensions.hmac(v_canonical::bytea, decode(v_secret, 'hex'), 'sha256'), 'hex');

  return jsonb_build_object(
    'user_id', v_profile.id,
    'email', v_profile.email,
    'username', v_profile.username,
    'teacher_name', v_profile.teacher_name,
    'school_name', v_profile.school_name,
    'active_class_name', v_profile.active_class_name,
    'role', v_profile.role,
    'license_status', v_effective_status,
    'license_tier', v_effective_tier,
    'plan_code', coalesce(v_profile.license_plan_code, 'free'),
    'expires_at', v_profile.license_expires_at,
    'verified_at', v_verified_at,
    'grace_days', v_grace_days,
    'server_signature', v_sig
  );
end;
$$;

-- 23.6 Akses paket soal untuk Siswa/Umum + Lisensi paket di public.cloud_question_packs
alter table public.cloud_question_packs
  add column if not exists audience_scope text not null default 'teacher_only'
    check (audience_scope in ('teacher_only', 'public_all')),
  add column if not exists min_tier text not null default 'free'
    check (min_tier in ('free', 'plus', 'pro', 'platinum'));

create index if not exists idx_cloud_packs_public_student
  on public.cloud_question_packs (audience_scope, min_tier, phase)
  where deleted_at is null and visibility in ('official', 'community_curated');

-- Perkuat trigger cloud_question_packs:
-- 1) Hanya teacher & root_admin boleh menulis paket ke cloud_question_packs
-- 2) Non-admin tidak boleh mengatur audience_scope = 'public_all' atau min_tier <> 'free'
create or replace function public.guard_cloud_pack_visibility()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text;
begin
  if auth.role() = 'authenticated' and not public.is_root_admin() then
    select role into v_role from public.profiles where id = auth.uid();
    if coalesce(v_role, '') not in ('teacher', 'root_admin') then
      raise exception 'Akun Siswa atau Umum tidak memiliki izin membuat atau mengubah paket soal.'
        using errcode = '42501';
    end if;

    if new.visibility <> 'private' then
      raise exception 'Hanya root_admin yang berhak mengubah visibilitas paket menjadi official atau community_curated.'
        using errcode = '42501';
    end if;
    if new.audience_scope <> 'teacher_only' or new.min_tier <> 'free' then
      raise exception 'Hanya root_admin yang berhak mengatur akses paket untuk Siswa/Umum dan tingkat lisensi paket.'
        using errcode = '42501';
    end if;
    if tg_op = 'INSERT' and new.owner_id is distinct from auth.uid() then
      raise exception 'Guru hanya dapat menyimpan paket pada akun miliknya sendiri.'
        using errcode = '42501';
    end if;
    if tg_op = 'UPDATE' and old.owner_id is distinct from auth.uid() then
      raise exception 'Guru tidak dapat mengubah paket milik pengguna lain.'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

-- RPC khusus Root Admin untuk mengatur akses Siswa/Umum dan tingkat lisensi paket soal
create or replace function public.admin_update_cloud_pack_access(
  p_pack_id text,
  p_audience_scope text,
  p_min_tier text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_updated public.cloud_question_packs%rowtype;
begin
  if not public.is_root_admin() then
    return jsonb_build_object('ok', false, 'error', 'Akses ditolak. Hanya akun Root Admin yang diizinkan.');
  end if;

  if p_audience_scope not in ('teacher_only', 'public_all') then
    return jsonb_build_object('ok', false, 'error', 'audience_scope harus teacher_only atau public_all.');
  end if;

  if p_min_tier not in ('free', 'plus', 'pro', 'platinum') then
    return jsonb_build_object('ok', false, 'error', 'min_tier harus free, plus, pro, atau platinum.');
  end if;

  update public.cloud_question_packs
  set audience_scope = p_audience_scope,
      min_tier = p_min_tier,
      updated_at = now()
  where id = p_pack_id
    and deleted_at is null
  returning * into v_updated;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'Paket soal tidak ditemukan.');
  end if;

  return jsonb_build_object('ok', true, 'pack', to_jsonb(v_updated));
end;
$$;

-- RPC publik untuk Siswa, Umum, & Tamu membaca paket soal berizin 'public_all'
-- Server-enforced tier gating: isi soal ('items') HANYA dikirim jika tier pemanggil memenuhi min_tier paket!
create or replace function public.get_public_student_packs()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_effective_tier text := 'free';
  v_caller_rank integer := 0;
  v_profile public.profiles%rowtype;
  v_packs jsonb;
begin
  if auth.uid() is not null then
    select * into v_profile from public.profiles where id = auth.uid();
    if found then
      if v_profile.role = 'root_admin' then
        v_effective_tier := 'platinum';
      elsif v_profile.license_expires_at is not null and v_profile.license_expires_at > now() then
        v_effective_tier := case when v_profile.license_tier = 'free' then 'pro' else v_profile.license_tier end;
      end if;
    end if;
  end if;

  v_caller_rank := public.license_tier_rank(v_effective_tier);

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'pack', to_jsonb(p),
        'unlocked', (v_caller_rank >= public.license_tier_rank(p.min_tier)),
        'required_tier', p.min_tier,
        'items', case
          when v_caller_rank >= public.license_tier_rank(p.min_tier) then coalesce(
            (
              select jsonb_agg(to_jsonb(i) order by i.item_order asc)
              from public.cloud_question_items i
              where i.pack_id = p.id
            ),
            '[]'::jsonb
          )
          else '[]'::jsonb
        end
      )
      order by public.license_tier_rank(p.min_tier) asc, p.updated_at desc
    ),
    '[]'::jsonb
  )
  into v_packs
  from public.cloud_question_packs p
  where p.visibility in ('official', 'community_curated')
    and p.audience_scope = 'public_all'
    and p.deleted_at is null;

  return jsonb_build_object(
    'ok', true,
    'effective_tier', v_effective_tier,
    'packs', v_packs
  );
end;
$$;

-- 23.7 Tabel statistik popularitas permainan (ringan, hanya bisa ditambah via RPC tervalidasi)
create table if not exists public.game_play_stats (
  game_id text primary key check (game_id ~ '^[a-z0-9_-]{2,64}$'),
  play_count bigint not null default 0 check (play_count >= 0),
  last_played_at timestamptz not null default now()
);

alter table public.game_play_stats enable row level security;

drop policy if exists "game_play_stats_read_all" on public.game_play_stats;
create policy "game_play_stats_read_all"
  on public.game_play_stats for select
  to anon, authenticated
  using (true);

create or replace function public.get_game_play_stats()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'ok', true,
    'stats', coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'game_id', s.game_id,
            'play_count', s.play_count,
            'last_played_at', s.last_played_at
          )
          order by s.play_count desc, s.last_played_at desc
        )
        from public.game_play_stats s
      ),
      '[]'::jsonb
    )
  );
$$;

create or replace function public.increment_game_play_count(p_game_id text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_clean text := lower(trim(coalesce(p_game_id, '')));
  v_new_count bigint;
begin
  if v_clean !~ '^[a-z0-9_-]{2,64}$' then
    return jsonb_build_object('ok', false, 'error', 'ID game tidak valid.');
  end if;

  insert into public.game_play_stats (game_id, play_count, last_played_at)
  values (v_clean, 1, now())
  on conflict (game_id) do update
    set play_count = public.game_play_stats.play_count + 1,
        last_played_at = now()
  returning play_count into v_new_count;

  return jsonb_build_object(
    'ok', true,
    'game_id', v_clean,
    'play_count', v_new_count
  );
end;
$$;

-- 23.8 Hak akses tabel & RPC Tahap 3A
grant select on table public.game_play_stats to anon, authenticated;

revoke all on function public.check_username_available(text) from public;
grant execute on function public.check_username_available(text) to anon, authenticated;

revoke all on function public.admin_update_cloud_pack_access(text, text, text) from public;
grant execute on function public.admin_update_cloud_pack_access(text, text, text) to authenticated;

revoke all on function public.get_public_student_packs() from public;
grant execute on function public.get_public_student_packs() to anon, authenticated;

revoke all on function public.get_game_play_stats() from public;
grant execute on function public.get_game_play_stats() to anon, authenticated;

revoke all on function public.increment_game_play_count(text) from public;
grant execute on function public.increment_game_play_count(text) to anon, authenticated;

-- ============================================================================
-- 24. TAHAP 4B — PUSAT MASTER PROMPT PRIVAT KHUSUS ROOT ADMIN (NON-DESTRUKTIF)
-- Tabel privat `admin_prompt_vault` terlindungi penuh oleh RLS `is_root_admin()`.
-- Akun guru biasa, siswa, umum, anon, maupun layar IFP TIDAK memiliki akses baca/tulis.
-- ============================================================================

create table if not exists public.admin_prompt_vault (
  id text primary key,
  title text not null,
  category text not null default 'custom'
    check (category in ('game_sdk', 'question_pack', 'integration', 'custom')),
  summary text not null default '',
  content text not null,
  is_system boolean not null default false,
  sort_order integer not null default 100,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.admin_prompt_vault enable row level security;

drop policy if exists "admin_prompt_vault_root_only" on public.admin_prompt_vault;
create policy "admin_prompt_vault_root_only"
  on public.admin_prompt_vault
  for all
  to authenticated
  using (public.is_root_admin())
  with check (public.is_root_admin());

create or replace function public.admin_list_prompt_vault()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_root_admin() then
    raise exception 'Akses ditolak: Pusat Prompt hanya untuk Root Admin.';
  end if;

  return jsonb_build_object(
    'ok', true,
    'items', coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'id', v.id,
            'title', v.title,
            'category', v.category,
            'summary', v.summary,
            'content', v.content,
            'is_system', v.is_system,
            'sort_order', v.sort_order,
            'updated_at', v.updated_at
          )
          order by v.sort_order asc, v.updated_at desc
        )
        from public.admin_prompt_vault v
      ),
      '[]'::jsonb
    )
  );
end;
$$;

create or replace function public.admin_upsert_prompt_vault(
  p_id text,
  p_title text,
  p_category text default 'custom',
  p_summary text default '',
  p_content text default '',
  p_is_system boolean default false,
  p_sort_order integer default 100
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id text := lower(trim(coalesce(p_id, '')));
  v_title text := trim(coalesce(p_title, ''));
  v_category text := lower(trim(coalesce(p_category, 'custom')));
  v_summary text := trim(coalesce(p_summary, ''));
  v_content text := coalesce(p_content, '');
  v_now timestamptz := now();
begin
  if not public.is_root_admin() then
    raise exception 'Akses ditolak: Pusat Prompt hanya untuk Root Admin.';
  end if;

  if v_id !~ '^[a-z0-9_][a-z0-9_-]{1,63}$' then
    return jsonb_build_object('ok', false, 'error', 'ID prompt tidak valid.');
  end if;

  if char_length(v_title) < 3 or char_length(v_title) > 160 then
    return jsonb_build_object('ok', false, 'error', 'Judul prompt wajib 3–160 karakter.');
  end if;

  if char_length(trim(v_content)) < 10 then
    return jsonb_build_object('ok', false, 'error', 'Isi prompt minimal 10 karakter.');
  end if;

  if v_category not in ('game_sdk', 'question_pack', 'integration', 'custom') then
    v_category := 'custom';
  end if;

  insert into public.admin_prompt_vault (
    id, title, category, summary, content, is_system, sort_order, updated_by, updated_at
  )
  values (
    v_id, v_title, v_category, v_summary, v_content, coalesce(p_is_system, false),
    coalesce(p_sort_order, 100), auth.uid(), v_now
  )
  on conflict (id) do update
    set title = excluded.title,
        category = excluded.category,
        summary = excluded.summary,
        content = excluded.content,
        is_system = excluded.is_system,
        sort_order = excluded.sort_order,
        updated_by = auth.uid(),
        updated_at = v_now;

  return jsonb_build_object(
    'ok', true,
    'item', jsonb_build_object(
      'id', v_id,
      'title', v_title,
      'category', v_category,
      'summary', v_summary,
      'content', v_content,
      'is_system', coalesce(p_is_system, false),
      'sort_order', coalesce(p_sort_order, 100),
      'updated_at', v_now
    )
  );
end;
$$;

create or replace function public.admin_delete_prompt_vault(p_id text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id text := lower(trim(coalesce(p_id, '')));
begin
  if not public.is_root_admin() then
    raise exception 'Akses ditolak: Pusat Prompt hanya untuk Root Admin.';
  end if;

  if v_id = '' then
    return jsonb_build_object('ok', false, 'error', 'ID prompt wajib diisi.');
  end if;

  delete from public.admin_prompt_vault where id = v_id;
  return jsonb_build_object('ok', true, 'id', v_id);
end;
$$;

-- Hak akses privat ketat: HANYA authenticated (dan RLS + RPC memblokir selain root_admin)
revoke all on table public.admin_prompt_vault from anon, public;
grant select, insert, update, delete on table public.admin_prompt_vault to authenticated;

revoke all on function public.admin_list_prompt_vault() from public;
grant execute on function public.admin_list_prompt_vault() to authenticated;

revoke all on function public.admin_upsert_prompt_vault(text, text, text, text, text, boolean, integer) from public;
grant execute on function public.admin_upsert_prompt_vault(text, text, text, text, text, boolean, integer) to authenticated;

revoke all on function public.admin_delete_prompt_vault(text) from public;
grant execute on function public.admin_delete_prompt_vault(text) to authenticated;

-- =============================================================================
-- 25. PROMPT BUILDER MULTI-TEMPLATE PRIVAT (SYNC LINTAS HP <-> LAPTOP)
-- =============================================================================
-- Tabel privat per pemilik akun (Guru & Root Admin) — BUKAN bagian dari
-- `app_remote_config` global. Terlindungi penuh oleh RLS `owner_id = auth.uid()`
-- serta tombstone `deleted_at` agar template terhapus tidak bangkit kembali.

create table if not exists public.prompt_templates (
  id text primary key,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 2 and 160),
  contract_version text not null default 'v1.0' check (char_length(trim(contract_version)) between 2 and 24),
  config jsonb not null default '{}'::jsonb check (octet_length(config::text) <= 24000),
  custom_block_a text check (custom_block_a is null or char_length(custom_block_a) <= 12000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index if not exists idx_prompt_templates_owner_updated
  on public.prompt_templates (owner_id, updated_at desc);

alter table public.prompt_templates enable row level security;

drop policy if exists "prompt_templates_owner_select" on public.prompt_templates;
create policy "prompt_templates_owner_select"
  on public.prompt_templates
  for select
  to authenticated
  using (owner_id = auth.uid());

drop policy if exists "prompt_templates_owner_insert" on public.prompt_templates;
create policy "prompt_templates_owner_insert"
  on public.prompt_templates
  for insert
  to authenticated
  with check (owner_id = auth.uid());

drop policy if exists "prompt_templates_owner_update" on public.prompt_templates;
create policy "prompt_templates_owner_update"
  on public.prompt_templates
  for update
  to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

drop policy if exists "prompt_templates_owner_delete" on public.prompt_templates;
create policy "prompt_templates_owner_delete"
  on public.prompt_templates
  for delete
  to authenticated
  using (owner_id = auth.uid());

-- WAJIB: Hak akses eksplisit untuk role authenticated agar tidak terkena 42501
revoke all on table public.prompt_templates from anon, public;
grant select, insert, update, delete on table public.prompt_templates to authenticated;
