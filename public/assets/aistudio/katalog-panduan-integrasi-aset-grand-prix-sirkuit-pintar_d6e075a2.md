# Katalog, Dokumentasi, & Panduan Integrasi Aset

**Game:** SapaDidik Play: Quiz Kart Grand Prix\
**Total Aset:** 42 File Utama\
**Gaya Visual:** *Stylized 3D Soft Matte Clay & Satin Toy Animation*\
**Urutan:** Alfabetis (A–Z) berdasarkan Nama File Resmi

---

## 1. Standar Teknis & Optimasi

Sebelum mengunggah aset ke repositori (`/public/assets/grandprix/` atau CDN), pastikan seluruh file memenuhi spesifikasi berikut agar performa *web-based game* tetap ringan dan tajam:

* **Format:** `.webp` (*lossy* dengan *alpha channel* untuk transparansi, kualitas optimal `80%–85%`).
* **Latar Belakang:**
  * Kategori `bg-*`, `thumb-*`, `icon-*`: Latar penuh (*opaque*), tanpa transparansi.
  * Kategori `item-*`, `kart-*`, `logo-*`, `obs-*`, `prop-*`, `ui-*`: Latar transparan penuh, bersih dari bayangan lantai (*drop shadow* bawaan) dan teks tambahan.
* **Target Ukuran File:**
  * Latar Belakang & Thumbnail (`16:9`): $< 120\text{ KB}$
  * Properti, Gerbang, Kart, & Podium (`1:1`, `512×512`): $< 60\text{ KB}$
  * Item, Rintangan, & Ikon UI (`1:1`, `128×128` – `256×256`): $< 25\text{ KB}$ (ikon HUD idealnya $< 15\text{–}18\text{ KB}$)

---

## 2. Katalog Lengkap Aset (Urutan A–Z)

Tabel berikut diurutkan secara alfabetis berdasarkan **Nama File** untuk mempermudah pencocokan langsung dengan *file explorer* dan kode *renderer*.

| No | Nama File Resmi | ID | Kategori | Rasio & Resolusi | Target Size | Deskripsi & Kegunaan |
| :---: | :--- | :---: | :--- | :--- | :---: | :--- |
| **01** | `bg-beach-sky.webp` | #05 | Latar (Bioma) | 16:9 (`1280×720`) | $< 120\text{ KB}$ | Langit Pantai Tropis dengan awan empuk, pulau karang, & mercusuar. *Parallax background* Bioma 1. |
| **02** | `bg-garage-lobby.webp` | #04 | Latar (Menu) | 16:9 (`1280×720`) | $< 120\text{ KB}$ | Latar Garasi / Lobi Mekanik 3D dengan *paddock*, perkakas, & podium. Latar Menu Utama & Garasi. |
| **03** | `bg-neon-sky.webp` | #06 | Latar (Bioma) | 16:9 (`1280×720`) | $< 120\text{ KB}$ | Langit Kota Neon Malam dengan gedung futuristik & lampu sirkuit. *Parallax background* Bioma 2. |
| **04** | `bg-rainbow-sky.webp` | #07 | Latar (Bioma) | 16:9 (`1280×720`) | $< 120\text{ KB}$ | Langit Lembah Pelangi fantasi dengan lengkungan pelangi & awan. *Parallax background* Bioma 3. |
| **05** | `icon-grandprix.webp` | #02 | Identitas | 1:1 (`512×512`) | $< 60\text{ KB}$ | Ikon game kepala Kart Formula merah dengan helm, logo, & bintang. Ikon aplikasi, *favicon*, *launcher*. |
| **06** | `item-magnet.webp` | #26 | Item | 1:1 (`256×256`) | $< 25\text{ KB}$ | Magnet koin tapal kuda merah, ujung perak, cincin emas. Penarik koin otomatis di sekitar kart. |
| **07** | `item-nitro-boost.webp` | #24 | Item | 1:1 (`256×256`) | $< 25\text{ KB}$ | Tabung nitro biru-*cyan*, simbol petir oranye-kuning, indikator energi. Peningkat kecepatan instan. |
| **08** | `item-shield.webp` | #25 | Item | 1:1 (`256×256`) | $< 25\text{ KB}$ | Perisai hijau zamrud, bingkai perak-emas, *chevron* ganda. Kekebalan sementara dari rintangan. |
| **09** | `item-star-coin.webp` | #23 | Item | 1:1 (`256×256`) | $< 25\text{ KB}$ | Koin emas timbul dengan bintang di tengah. Item koleksi (+skor / +bintang kuis) di lintasan. |
| **10** | `kart-buggy-hero.webp` | #12 | Kart (UI) | 1:1 (`512×512`) | $< 60\text{ KB}$ | Kart Buggy Off-Road kuning tampak depan-serong 3/4. Untuk garasi, kartu pilih kart, & podium. |
| **11** | `kart-buggy-rear.webp` | #09 | Kart (Trek) | 1:1 (`512×512`) | $< 60\text{ KB}$ | Kart Buggy Off-Road kuning tampak belakang (suspensi, *roll cage*). Sprite balapan utama. |
| **12** | `kart-formula-hero.webp` | #11 | Kart (UI) | 1:1 (`512×512`) | $< 60\text{ KB}$ | Kart Formula merah tampak depan-serong 3/4. Untuk garasi, kartu pilih kart, & podium. |
| **13** | `kart-formula-rear.webp` | #08 | Kart (Trek) | 1:1 (`512×512`) | $< 60\text{ KB}$ | Kart Formula merah tampak belakang (knalpot, *spoiler*, ban lebar). Sprite balapan utama. |
| **14** | `kart-scooter-hero.webp` | #13 | Kart (UI) | 1:1 (`512×512`) | $< 60\text{ KB}$ | Kart Scooter biru tampak depan-serong 3/4. Untuk garasi, kartu pilih kart, & podium. |
| **15** | `kart-scooter-rear.webp` | #10 | Kart (Trek) | 1:1 (`512×512`) | $< 60\text{ KB}$ | Kart Scooter biru tampak belakang (roda ganda, bodi bulat). Sprite balapan utama. |
| **16** | `logo-grandprix.webp` | #03 | Identitas | 16:9 (`1024×576`) | $< 80\text{ KB}$ | Logo judul 3D dinamis "QUIZ KART GRAND PRIX" + emblem SapaDidik. Layar judul & lobi. |
| **17** | `obs-barrier.webp` | #28 | Rintangan | 1:1 (`384×384`) | $< 40\text{ KB}$ | Barikade pembatas jalan merah-putih bergaris + lampu *hazard*. Penalti kecepatan besar. |
| **18** | `obs-oil-slick.webp` | #29 | Rintangan | 1:1 (`256×256`) | $< 25\text{ KB}$ | Genangan oli ungu gelap mengilap dengan kilau pelangi & gelembung. Efek kart selip (*spin*). |
| **19** | `obs-traffic-cone.webp` | #27 | Rintangan | 1:1 (`256×256`) | $< 25\text{ KB}$ | Kerucut lalu lintas oranye-putih, alas karet gelap. Rintangan statis (penalti kecepatan ringan). |
| **20** | `prop-beach-umbrella.webp` | #15 | Properti | 1:1 (`512×512`) | $< 60\text{ KB}$ | Payung pantai bergaris merah-putih di gundukan pasir kecil. Ornamen tepi jalan Bioma 1. |
| **21** | `prop-chevron-sign.webp` | #20 | Properti | 1:1 (`384×384`) | $< 40\text{ KB}$ | Rambu panah tikungan (`>>>`) kuning-hitam tebal. Peringatan sebelum tikungan tajam. |
| **22** | `prop-holo-arch.webp` | #17 | Properti | 1:1 (`512×512`) | $< 60\text{ KB}$ | Gerbang lengkung holografik *cyan*-ungu futuristik. *Landmark* / gerbang Bioma 2. |
| **23** | `prop-neon-lamp.webp` | #16 | Properti | 1:1 (`512×512`) | $< 60\text{ KB}$ | Tiang lampu neon jalanan dengan pendaran biru-*cyan*. Ornamen tepi jalan Bioma 2. |
| **24** | `prop-palm-tree.webp` | #14 | Properti | 1:1 (`512×512`) | $< 60\text{ KB}$ | Pohon kelapa tropis 3D empuk berbuah kelapa. Ornamen tepi jalan Bioma 1. |
| **25** | `prop-quiz-gate.webp` | #22 | Properti | 1:1 (`512×512`) | $< 60\text{ KB}$ | Gerbang portal kuis biru-putih-emas dengan medali `?`. *Checkpoint* pemicu modal kuis. |
| **26** | `prop-rainbow-crystal.webp` | #18 | Properti | 1:1 (`512×512`) | $< 60\text{ KB}$ | Gugusan kristal pelangi 3D menyala warna-warni. Ornamen tepi jalan Bioma 3. |
| **27** | `prop-star-pillar.webp` | #19 | Properti | 1:1 (`512×512`) | $< 60\text{ KB}$ | Pilar bintang pelangi 3D dengan bintang emas di puncak. Ornamen tepi jalan Bioma 3. |
| **28** | `prop-start-gate.webp` | #21 | Properti | 1:1 (`512×512`) | $< 60\text{ KB}$ | Gerbang *gantry* Start/Finish kotak-kotak + lampu sinyal. Garis awal & akhir semua bioma. |
| **29** | `thumb-grandprix.webp` | #01 | Identitas | 16:9 (`1280×720`) | $< 120\text{ KB}$ | *Thumbnail cover* Grand Prix dengan 3 kart balapan di Sirkuit Pantai. Sampul & *banner*. |
| **30** | `ui-heart-life.webp` | #33 | UI / HUD | 1:1 (`128×128`) | $< 15\text{ KB}$ | Ikon hati nyawa merah ceri empuk. Indikator nyawa (*Life Bar*) di HUD. |
| **31** | `ui-home.webp` | #41 | UI / HUD | 1:1 (`128×128`) | $< 18\text{ KB}$ | Ikon beranda (rumah) atap merah, dinding emas, pintu biru. Tombol kembali ke lobi utama. |
| **32** | `ui-lock.webp` | #35 | UI / HUD | 1:1 (`128×128`) | $< 18\text{ KB}$ | Gembok terkunci emas, lengkungan perak, lubang kunci gelap. Penanda sirkuit/kart terkunci. |
| **33** | `ui-pause.webp` | #38 | UI / HUD | 1:1 (`128×128`) | $< 15\text{ KB}$ | Ikon jeda (\` |
| **34** | `ui-play.webp` | #39 | UI / HUD | 1:1 (`128×128`) | $< 15\text{ KB}$ | Ikon main / lanjut (`▶`) hijau zamrud empuk. Tombol *Resume* / *Play* di menu. |
| **35** | `ui-podium-stand.webp` | #42 | UI / Hasil | 1:1 (`512×512`) | $< 60\text{ KB}$ | Podium juara 1-2-3 bertingkat dengan angka timbul & motif *checkered*. Layar kemenangan. |
| **36** | `ui-restart.webp` | #40 | UI / HUD | 1:1 (`128×128`) | $< 18\text{ KB}$ | Ikon ulangi (`↻`) panah melingkar biru royal dengan aksen *cyan*. Tombol *Restart*. |
| **37** | `ui-sound-off.webp` | #37 | UI / HUD | 1:1 (`128×128`) | $< 18\text{ KB}$ | Speaker biru-perak dengan tanda silang merah ceri. Status tombol audio bisu (*mute*). |
| **38** | `ui-sound-on.webp` | #36 | UI / HUD | 1:1 (`128×128`) | $< 18\text{ KB}$ | Speaker biru-perak dengan dua gelombang suara emas. Status tombol audio aktif. |
| **39** | `ui-star-rating.webp` | #34 | UI / HUD | 1:1 (`128×128`) | $< 15\text{ KB}$ | Bintang rating emas lima sudut empuk. Indikator skor/rating level (1–3 bintang). |
| **40** | `ui-trophy-bronze.webp` | #32 | UI / Hasil | 1:1 (`512×512`) | $< 45\text{ KB}$ | Piala perunggu Juara 3 dengan bintang, daun *laurel*, & plakat emblem SapaDidik Play. |
| **41** | `ui-trophy-gold.webp` | #30 | UI / Hasil | 1:1 (`512×512`) | $< 45\text{ KB}$ | Piala emas Juara 1 dengan bintang, daun *laurel*, & plakat emblem SapaDidik Play. |
| **42** | `ui-trophy-silver.webp` | #31 | UI / Hasil | 1:1 (`512×512`) | $< 45\text{ KB}$ | Piala perak Juara 2 dengan bintang, daun *laurel*, & plakat emblem SapaDidik Play. |

---

## 3. Asset Manifest (Siap Pakai untuk Preloader)

Salin blok TypeScript/JavaScript berikut ke dalam file `src/assets/assetManifest.ts` untuk memudahkan *preloading* seluruh gambar sebelum balapan dimulai.

```typescript
export const ASSET_BASE_PATH = '/assets/grandprix';

export const ASSET_MANIFEST = {
  // Backgrounds
  bgBeachSky: `${ASSET_BASE_PATH}/bg-beach-sky.webp`,
  bgGarageLobby: `${ASSET_BASE_PATH}/bg-garage-lobby.webp`,
  bgNeonSky: `${ASSET_BASE_PATH}/bg-neon-sky.webp`,
  bgRainbowSky: `${ASSET_BASE_PATH}/bg-rainbow-sky.webp`,

  // Identity
  iconGrandprix: `${ASSET_BASE_PATH}/icon-grandprix.webp`,

  // Items
  itemMagnet: `${ASSET_BASE_PATH}/item-magnet.webp`,
  itemNitroBoost: `${ASSET_BASE_PATH}/item-nitro-boost.webp`,
  itemShield: `${ASSET_BASE_PATH}/item-shield.webp`,
  itemStarCoin: `${ASSET_BASE_PATH}/item-star-coin.webp`,

  // Karts
  kartBuggyHero: `${ASSET_BASE_PATH}/kart-buggy-hero.webp`,
  kartBuggyRear: `${ASSET_BASE_PATH}/kart-buggy-rear.webp`,
  kartFormulaHero: `${ASSET_BASE_PATH}/kart-formula-hero.webp`,
  kartFormulaRear: `${ASSET_BASE_PATH}/kart-formula-rear.webp`,
  kartScooterHero: `${ASSET_BASE_PATH}/kart-scooter-hero.webp`,
  kartScooterRear: `${ASSET_BASE_PATH}/kart-scooter-rear.webp`,

  // Logo
  logoGrandprix: `${ASSET_BASE_PATH}/logo-grandprix.webp`,

  // Obstacles
  obsBarrier: `${ASSET_BASE_PATH}/obs-barrier.webp`,
  obsOilSlick: `${ASSET_BASE_PATH}/obs-oil-slick.webp`,
  obsTrafficCone: `${ASSET_BASE_PATH}/obs-traffic-cone.webp`,

  // Props & Gates
  propBeachUmbrella: `${ASSET_BASE_PATH}/prop-beach-umbrella.webp`,
  propChevronSign: `${ASSET_BASE_PATH}/prop-chevron-sign.webp`,
  propHoloArch: `${ASSET_BASE_PATH}/prop-holo-arch.webp`,
  propNeonLamp: `${ASSET_BASE_PATH}/prop-neon-lamp.webp`,
  propPalmTree: `${ASSET_BASE_PATH}/prop-palm-tree.webp`,
  propQuizGate: `${ASSET_BASE_PATH}/prop-quiz-gate.webp`,
  propRainbowCrystal: `${ASSET_BASE_PATH}/prop-rainbow-crystal.webp`,
  propStarPillar: `${ASSET_BASE_PATH}/prop-star-pillar.webp`,
  propStartGate: `${ASSET_BASE_PATH}/prop-start-gate.webp`,

  // Thumbnail
  thumbGrandprix: `${ASSET_BASE_PATH}/thumb-grandprix.webp`,

  // UI & HUD
  uiHeartLife: `${ASSET_BASE_PATH}/ui-heart-life.webp`,
  uiHome: `${ASSET_BASE_PATH}/ui-home.webp`,
  uiLock: `${ASSET_BASE_PATH}/ui-lock.webp`,
  uiPause: `${ASSET_BASE_PATH}/ui-pause.webp`,
  uiPlay: `${ASSET_BASE_PATH}/ui-play.webp`,
  uiPodiumStand: `${ASSET_BASE_PATH}/ui-podium-stand.webp`,
  uiRestart: `${ASSET_BASE_PATH}/ui-restart.webp`,
  uiSoundOff: `${ASSET_BASE_PATH}/ui-sound-off.webp`,
  uiSoundOn: `${ASSET_BASE_PATH}/ui-sound-on.webp`,
  uiStarRating: `${ASSET_BASE_PATH}/ui-star-rating.webp`,
  uiTrophyBronze: `${ASSET_BASE_PATH}/ui-trophy-bronze.webp`,
  uiTrophyGold: `${ASSET_BASE_PATH}/ui-trophy-gold.webp`,
  uiTrophySilver: `${ASSET_BASE_PATH}/ui-trophy-silver.webp`,
} as const;

export type AssetKey = keyof typeof ASSET_MANIFEST;
```

---

## 4. Panduan Integrasi & Rendering

### A. Proyeksi Pseudo-3D (Canvas)

Untuk merender properti (`prop-*`), rintangan (`obs-*`), dan item (`item-*`) di dalam `kartCanvasRenderer.ts`, gunakan rumus proyeksi standar berdasarkan kedalaman kamera:

$$
\text{scale} = \frac{\text{camDepth}}{z_{\text{obj}} - z_{\text{cam}}}
$$

$$
x_{\text{screen}} = \text{centerX} + (x_{\text{obj}} - x_{\text{cam}}) \cdot \text{scale}
$$

$$
y_{\text{screen}} = \text{centerY} - (y_{\text{obj}} - y_{\text{cam}}) \cdot \text{scale}
$$

### B. Titik Jangkar (*Anchor Point*) & Urutan Layer (*Z-Order*)

Selalu render objek dari jarak terjauh ke terdekat (*Painter's Algorithm*):

1. **Layer 1 — Latar Belakang (`bg-*`):** Geser secara horizontal (*parallax*) berlawanan dengan kelengkungan tikungan jalan.
2. **Layer 2 — Permukaan Jalan & Genangan Oli (`obs-oil-slick.webp`):**
   * *Anchor:* `(0.5, 0.68)`.
   * **Penting:** Jangan tambahkan bayangan elips di bawah genangan oli. Render di bawah *layer* ban kart agar mobil terlihat melindas di atasnya.
3. **Layer 3 — Properti Tepi, Rintangan, & Item:**
   * `obs-traffic-cone.webp`, `obs-barrier.webp`, `prop-*`: *Anchor* tengah-bawah `(0.5, 0.90)` dengan bayangan elips gelap tipis (`rgba(0,0,0,0.28)`) di bawah alas.
   * `item-*`: *Anchor* tengah `(0.5, 0.50)`. Tambahkan animasi melayang naik-turun (*bobbing*):

     $$
     y_{\text{offset}} = \sin(t \cdot 4) \cdot 6
     $$
4. **Layer 4 — Kart Pemain (`kart-*-rear.webp`):**
   * *Anchor:* `(0.5, 0.92)`.
   * Tambahkan efek goyangan suspensi halus: $\Delta y = \sin(t \cdot \text{speed}) \cdot 2$.
5. **Layer 5 — Gerbang & Portal (`prop-start-gate.webp`, `prop-quiz-gate.webp`):**
   * Picu modal UI kuis ketika $|z_{\text{kart}} - z_{\text{quizGate}}| < \text{threshold}$.

### C. Efek Animasi & Status UI (CSS / Tailwind)

* **Koin Berputar (`item-star-coin.webp`):** Gunakan transformasi skala horizontal di kanvas `ctx.scale(Math.sin(t * 5), 1)` (pastikan koin diberi sedikit *padding* atau tidak terpotong di tepi).
* **Status Kosong Tanpa Aset Tambahan (`ui-heart-life.webp`, `ui-star-rating.webp`):**

  ```css
  .icon-inactive {
    filter: grayscale(100%) brightness(0.55) opacity(0.45);
  }
  ```
* **Bayangan Dinamis & Kontras Piala/UI:** Karena semua aset UI transparan tanpa bayangan bawaan, tambahkan *drop-shadow* agar menonjol (terutama `ui-trophy-silver.webp` dan `ui-lock.webp`):

  ```css
  .ui-asset-shadow {
    filter: drop-shadow(0px 4px 6px rgba(0, 0, 0, 0.35));
  }
  ```
* **Penyesuaian Optik Tombol Play (`ui-play.webp`):** Saat diletakkan di dalam tombol bulat sempurna, geser sedikit ke kanan (`translate-x-[2px]`) agar terasa benar-benar di tengah secara visual.
* **Susunan Podium (`ui-podium-stand.webp`):**
  * **Tengah (Juara 1):** `kart-formula-hero.webp` + `ui-trophy-gold.webp`
  * **Kiri (Juara 2):** `kart-buggy-hero.webp` + `ui-trophy-silver.webp`
  * **Kanan (Juara 3):** `kart-scooter-hero.webp` + `ui-trophy-bronze.webp`