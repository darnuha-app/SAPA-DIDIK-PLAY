# Panduan Setup Supabase — SapaDidik Play (Tahap 1B)

## 1. Jalankan Skema SQL
1. Buat project baru di [Supabase](https://supabase.com/) (Free Tier).
2. Buka **SQL Editor** -> buat query baru -> salin seluruh isi file `supabase/schema.sql` lalu klik **Run**.
3. (Opsional) Di **Authentication -> Providers**, aktifkan **Email** dan **Google** (jika ingin menggunakan tombol Masuk dengan Google).
4. (Opsional) Untuk mengangkat 1 akun menjadi `root_admin` bagi persiapan dashboard Tahap 1D, jalankan di SQL Editor:
   ```sql
   update public.profiles
   set role = 'root_admin'
   where email = 'email-admin@sekolah.sch.id';
   ```

## 2. Konfigurasi Variabel Lingkungan (`.env`)
Ambil **Project URL** dan **Publishable / Anon Key** dari **Project Settings -> API**, lalu isi pada `.env` (atau Secrets di AI Studio):

```env
VITE_SUPABASE_URL="https://xxxx.supabase.co"
VITE_SUPABASE_ANON_KEY="eyJhbGciOi..."
```

> **Penting:** Jangan pernah menaruh `service_role` key ke variabel `VITE_*` atau kode frontend. Seluruh operasi sensitif (klaim lisensi, batasan slot perangkat, dan otorisasi QR/PIN) dijalankan secara atomik lewat fungsi PostgreSQL RPC + RLS di server.
