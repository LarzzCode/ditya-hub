# Ditya Hub Design System & Direction

Reading this as: personal shift-and-life command center PWA for Gilar (warehouse admin on 6-2 rotating shifts and Information Systems student), in an iOS 27 spatial indigo-and-cobalt visual language, dial ENERGY 2 / RHYTHM 3 / MOTION 2.

Dial: ENERGY 2 / RHYTHM 3 / MOTION 2

## 1. Identity & Soul

**Ditya Hub** adalah beranda kendali pribadi harian Gilar Wahiditya Eka Putra untuk menavigasi hidup dengan rotasi kerja 3 shift di WH-A Linc Group, kuliah online Universitas Terbuka, pemantauan kas `Lar_Finance`, rutinitas bacaan `AlQuranPWA`, serta pintasan `Ditya Tools`.

Karakter visualnya terinspirasi dari bahasa antarmuka spasial iOS 27 sesuai arahan langsung pemilik produk, dipadukan dengan palet biru kobalt dan ungu iris yang tegas, tenang di mata saat dibuka subuh (Shift 1) maupun tengah malam (Shift 3), serta tetap tajam di bawah lampu gudang terang melalui dukungan penuh Mode Gelap, Mode Terang, dan Mode Sistem.

## 2. Palette & Contrast Architecture (R-01, R-21, R-25, R-29, R-34)

Palet aktif dibatasi ketat pada **2 warna inti + 1 aksen terfokus** di atas netral spasial (memenuhi batas R-29):

- **Core 1 - Cobalt Shift (`#2563EB` solid / `#BFDBFE` teks di atas `#172554` pada mode gelap / `#1E40AF` di atas `#DBEAFE` pada mode terang):** Menandai status kerja aktif, kontrol primer, dan indikator tab terpilih.
- **Core 2 - Deep Indigo Stage (`#1E1B4B` ke `#272463` pada panggung utama):** Memisahkan panggung status shift hari ini (elemen keputusan utama) dari permukaan kartu sekunder di bawahnya.
- **Single Deliberate Accent - Iris Violet (`#6D28D9` solid / `#DDD6FE` di atas `#2E1065` pada mode gelap / `#5B21B6` di atas `#EDE9FE` pada mode terang):** Dipakai khusus pada satu momen fokus per layar (blok aktivitas jam berjalan pada timeline harian serta progres rutinitas ibadah aktif), tidak disebar ke seluruh tombol atau dekorasi.
- **Semantic Status Tints (berpasangan dengan teks eksplisit, bukan warna saja):** Emerald untuk status `OFF` / selesai bacaan, Amber untuk pengingat mendekati batas budget.
- **Neutral Base:**
  - Dark: Canvas `#080B14`, Surface `#12192B`, Raised `#19223A`, Control Border `#5C73A6` (>= 3.6:1 terhadap Surface), Text Primary `#F4F6FF`, Text Secondary `#A8B6D8`.
  - Light: Canvas `#F3F5FB`, Surface `#FFFFFF`, Raised `#EBF0FA`, Control Border `#7484A6` (>= 3:1 terhadap Surface), Text Primary `#0B1120`, Text Secondary `#3E4C6D`.

## 3. One-Line Reasons for Major Decisions (R-31 & Purpose-Gate)

- **Why this color palette (R-01, R-29):** Perpaduan indigo gelap, biru kobalt, dan aksen ungu iris diminta langsung oleh pemilik serta berfungsi memisahkan panggung shift utama dari modul pendukung tanpa memakai gradien pelangi atau glow penuh halaman.
- **Why this layout & RHYTHM 3 composition (R-05, R-14, C-3):** Setiap seksi memiliki komposisi berbeda sesuai bobot keputusannya: panggung status shift penuh di atas, pita tanggal geser horizontal, duet asimetris timeline jam hidup vs ringkasan finansial-ibadah, tabel/daftar personel satu shift dengan filter instan, dan baris peluncur cepat `Ditya Tools`.
- **Why this typography (R-06):** Stack sistem optik Apple (`-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Plus Jakarta Sans", sans-serif`) dengan `tabular-nums` dipilih agar jam shift (`06:00 - 14:00`), hitungan mundur hari libur, dan angka Rupiah sejajar presisi di layar iPhone 11 maupun desktop.
- **Why this spacing & responsive scale (R-03, R-05):** Skala `clamp()` dan tiga titik tata letak (kolom tunggal di ponsel, 2 kolom di tablet, komposisi asimetris 12-kolom di layar lebar) menjaga kepadatan informasi tetap nyaman tanpa ruang kosong berlebihan di ponsel.
- **Why cards and distinct border radii (R-11, R-14):** Radius dibedakan menurut fungsi hierarki (`24px` panggung/dialog, `18px` panel modul, `12px` tombol/input, `26px` kapsul dock navigasi bawah) agar input, kartu, dan navigasi tidak seragam berbentuk pil.
- **Why glassmorphism & shadow dose cap (R-10, R-12, R-13):** Efek blur kaca (`backdrop-filter`) dan bayangan elevasi dibatasi hanya pada **1 elemen mengambang** yaitu dock navigasi bawah (`nav.ios-dock`) serta modal `<dialog>` saat terbuka untuk menandai lapisan atas, sementara seluruh kartu lain menggunakan permukaan solid yang ringan di GPU ponsel.
- **Why custom geometric inline icons & text monogram (R-04, R-22, R-23):** Menggunakan wordmark teks `Ditya Hub`, inisial teks `GW` / `DH`, dan ikon garis fungsional seperlunya (sensor mata saldo, tema terang/gelap, unggah jadwal) tanpa emoji dekoratif dan tanpa ilustrasi generik.
- **Why MOTION 2 transitions (R-19):** Transisi pegas halus (`200ms cubic-bezier(0.22, 1, 0.36, 1)`) dan umpan balik tekan (`scale(0.985)`) dipakai hanya saat berpindah tanggal/tab atau membuka dialog untuk mengonfirmasi interaksi sentuh, dan dimatikan penuh saat `prefers-reduced-motion: reduce`.
