# Checklist Inventaris & QA Aset Visual — Tarik Tambang Premium

Dokumen pelacak kesiapan aset untuk plugin `src/plugins/tug-of-war-premium/` (`tug_of_war_premium`). Target ekosistem: SapaDidik Play (Offline-First PWA: IFP 65–86", Laptop, HP).

---

## 1. Referensi Visual Produksi (`refs/`)

| Slot | Nama File Standar | Rasio | Status | Catatan QA & Penggunaan di AI Studio |
| :--- | :--- | :---: | :---: | :--- |
| **Slot 1** | `slot1-icon-1x1.png` | `1:1` | **Siap** | Ikon & logo kartun 3D berbingkai emas (`TARIK TAMBANG PREMIUM`). Upload di awal / Tahap 6. |
| **Slot 2** | `slot2-hud-5v5-16x9.png` | `16:9` | **Siap** | Mockup HUD, papan skor, timer, dan formasi 5v5. Upload di awal / Tahap 2. |
| **Slot 3** | `slot3-arena-clean-16x9.png` | `16:9` | **Siap** | Clean plate arena tanpa pemain/tali/UI. Cek ulang area tribun agar bebas teks sponsor mikro. |
| **Slot 4** | `slot4-poses-sheet-16x9.png` | `16:9` | **Siap** | Acuan 7 pose atlet & 6 profil siswa Nusantara. **Catatan:** Abaikan label teks kecil pada gambar (hanya pakai sebagai referensi pose/anatomi). |
| **Slot 5** | `slot5-atmospheres-16x9.png` | `16:9` | **Siap** | Variasi 3 atmosfer (`siang`, `sore`, `malam`). **Catatan:** Abaikan *caption* bawah gambar; pakai sebagai acuan palet pencahayaan. |
| **Slot 6** | `slot6-buzz-3col-16x9.png` | `16:9` | **Siap** | Mockup Mode Rebutan (`buzz`) 3 kolom dual panel (`-T · TENGAH · +T`). Upload saat Tahap 5. |
| **Slot 7** | `slot7-victory-podium-16x9.png` | `16:9` | **Opsional** | Layar kemenangan & podium selebrasi akhir. Bisa dibuat menyusul atau memakai `GameResultPodium` + `GameConfettiCanvas`. |

---

## 2. Aset Final Bundled PWA (`assets-pwa/`)

| Nama File Target | Resolusi | Rasio | Batas Ukuran | Status | Catatan QA |
| :--- | :---: | :---: | :---: | :---: | :--- |
| `thumb-card-512.webp` | `512×512 px` | `1:1` | `< 50 KB` | **Perlu Export** | Kompres dari master thumbnail 1:1. Pastikan bersih dari *watermark* dan tulisan tetap terbaca di kartu katalog kecil. |
| `thumb-banner-1280.webp` | `1280×720 px` | `16:9` | `< 150 KB` | **Perlu Export** | Kompres dari master thumbnail 16:9. Jaga subjek utama di zona aman tengah `70–80%`. |
| `arena-bg-fallback.webp` *(opsional)* | `1280×720 px` | `16:9` | `< 150 KB` | **Opsional** | Hanya jika *fallback* 2D non-WebGL membutuhkan *background plate* statis di luar SVG/Canvas. |

---

## 3. Audit Teknis Sebelum Upload ke AI Studio

* \[ \] Semua file gambar referensi bebas *watermark* pada versi *bundle* akhir (`assets-pwa/`).
* \[ \] Jangan meng-upload `Slot 1`–`Slot 7` sekaligus di prompt pertama; lampirkan bertahap sesuai peta 6 tahap di `docs/prompt-induk.txt`.
* \[ \] Warna utama sesuai palet terkendali: `#F7F6F2`, `#1D6FE8`, `#16A34A`, `#E14B4B`, `#F59E0B`, `#0F1B2D`.
* \[ \] Seluruh ikon/emblem tim non-hue-only (`Harimau Merah` perisai wajik vs `Elang Biru` bintang 5 sudut) konsisten antara 3D, fallback 2D SVG, dan HUD.
* \[ \] Ukuran total aset tambahan `assets-pwa/` tetap ringan (`< 200 KB` gabungan untuk kartu + banner).