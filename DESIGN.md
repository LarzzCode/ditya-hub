# Ditya Hub Design System & Direction (v2 - Cloud Sky & Cobalt-Violet iOS)

Reading this as: personal shift-and-life command center PWA for Gilar (warehouse admin on 6-2 rotating shifts and Information Systems student), in an airy iOS cloud-sky, royal-cobalt, and periwinkle-violet visual language modeled on the owner's reference mockup, dial ENERGY 2 / RHYTHM 3 / MOTION 2.

Dial: ENERGY 2 / RHYTHM 3 / MOTION 2

## 1. Identity & Soul

**Ditya Hub** menggabungkan empat kebutuhan harian Gilar Wahiditya Eka Putra (`WH-A Group C`): jadwal penuh 120 personel shift Linc Group, timeline ritme harian 3 shift + kuliah UT, rutinitas bacaan `AlQuranPWA`, ringkasan kas `Lar Finance`, serta pintasan `Ditya Tools`.

Arah visual mengacu langsung pada referensi antarmuka iOS pilihan pemilik: kanvas putih porselen bersih dengan sapuan langit biru-ungu lembut di bagian kepala halaman, kartu utama biru kobalt bertumpuk (*stacked deck hero*) dengan tombol putih kontras di sudut kanan bawah, kartu konten putih bersih berlabel kapsul hitam pekat (`#0F172A`), serta bilah navigasi bawah dengan tombol tengah `+` biru mengambang untuk unggah jadwal Excel cepat. Mode Gelap pendamping juga disediakan penuh dan terverifikasi kontrasnya.

## 2. Palette & Contrast Architecture (R-01, R-21, R-25, R-29, R-34)

Palet aktif dibatasi pada **2 warna inti + 1 aksen terfokus** di atas permukaan netral bersih (memenuhi R-29 dan seluruh pasangan teks teruji >= 4.5:1 WCAG AA):

- **Core 1 - Royal Cobalt (`#1258E8` dengan teks `#FFFFFF` rasio 5.85:1):** Digunakan pada kartu panggung utama, chip tanggal aktif, tombol aksi primer, dan tombol tengah `+` pada navigasi bawah.
- **Core 2 - Cloud Sky & Periwinkle Wash (`#BBD8FF` ke `#E7EEFF` lalu menyatu ke `#F2F6FC` pada mode terang; `#132042` ke `#080D1A` pada mode gelap):** Membentuk atmosfer kepala halaman ala iOS sesuai gambar referensi pemilik sekaligus memisahkan area navigasi atas dari daftar kartu putih di bawahnya (tujuan hierarki tertulis sesuai R-01).
- **Single Deliberate Accent - Iris Violet (`#3B2FD9` / `#5B21B6` di atas `#EDE9FE` pada mode terang, `#DDD6FE` di atas `#2E1065` pada mode gelap):** Dipakai terfokus pada gradasi kedalaman kartu tumpuk utama serta penanda jam aktif pada timeline harian.
- **Neutral Base & Dark Tag Pills:**
  - Light (Default sesuai referensi): Canvas `#F2F6FC`, Card `#FFFFFF`, Obsidian Tag Pill `#0F172A` (teks `#FFFFFF` 17.85:1), Text Primary `#0B132B` (18.38:1), Text Secondary `#425275` (7.79:1), Control Border `#7082A6` (3.87:1 >= 3:1).
  - Dark: Canvas `#080D1A`, Card `#11182B`, Raised `#18223B`, Text Primary `#F4F7FF` (16.48:1), Text Secondary `#A6B6DA` (8.68:1), Control Border `#5B72A6` (3.70:1 >= 3:1).

## 3. One-Line Reasons for Major Decisions (R-31 & Purpose-Gate)

- **Why this color palette & top sky gradient (R-01, R-29):** Sapuan biru langit ke putih di bagian atas dan kartu biru kobalt-ungu mengikuti referensi visual langsung dari pemilik untuk membedakan area status utama dari kartu daftar di bawahnya.
- **Why this layout & RHYTHM 3 composition (R-05, R-14, C-3):** Urutan seksi bervariasi mulai dari bar lokasi dan pencarian cepat, pita chip tanggal horizontal, panggung kartu biru bertumpuk, duet asimetris timeline harian dan kartu ekosistem, daftar personel per jabatan, hingga peluncur `Ditya Tools`.
- **Why this typography (R-06):** Stack optik sistem Apple (`-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", sans-serif`) dengan `tabular-nums` menjaga keterbacaan angka jam shift dan nominal Rupiah di layar iPhone 11 maupun desktop.
- **Why this spacing & responsive scale (R-03, R-05):** Tiga tingkat tata letak responsif (ponsel 1 kolom dengan dock bawah, tablet 2 kolom, desktop 12 kolom dengan navigasi atas) memastikan kepadatan proporsional tanpa geser horizontal.
- **Why distinct border radii & stacked hero card (R-11, R-14):** Dua lapis kartu tipis di atas kartu biru utama memberi penekanan visual pada jadwal shift hari ini sebagai titik fokus tunggal layar, dengan variasi radius (`24px` panggung/modal, `20px` kartu putih, `14px` kolom cari, `10px` tag hitam).
- **Why glassmorphism & shadow dose cap (R-10, R-12, R-13):** Efek blur kaca hanya dipasang pada **1 elemen** (`nav.dh-dock` bawah), dan bayangan elevasi dibatasi hanya pada bilah navigasi bawah beserta tombol mengambang `+` serta `<dialog>` modal.
- **Why functional SVG icons & initial monogram (R-04, R-08, R-22, R-23):** Menggunakan monogram inisial `GW` dan ikon garis fungsional relevan (pin lokasi, kaca pembesar, mata sensor saldo, tambah jadwal `+`) tanpa emoji dekoratif dan tanpa avatar palsu.
- **Why MOTION 2 transitions (R-19):** Umpan balik tekan halus (`scale(0.98)`) dan perpindahan status chip memberi kepastian sentuh di layar ponsel serta otomatis nonaktif pada `prefers-reduced-motion: reduce`.
