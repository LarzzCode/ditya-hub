# Ditya Hub Design System & Direction (v3 - iOS 27 Spatial 4-Menu Hub)

Reading this as: calm multi-screen personal hub PWA for Gilar (warehouse admin on 6-2 rotating shifts and Information Systems student), in an iOS 27 spatial indigo-blue and iris-violet liquid-glass visual language with directional spring choreography, dial ENERGY 2 / RHYTHM 3 / MOTION 3.

Dial: ENERGY 2 / RHYTHM 3 / MOTION 3

## 1. Identity & Architecture (Anti-Clutter 4-Menu Hub)

Untuk mencegah kelelahan mata akibat tumpukan ratusan data di halaman awal, **Ditya Hub** dipisah menjadi **Beranda 4 Menu Utama** yang tenang dan lega, serta **4 Ruang Khusus** yang dibuka lewat transisi halus (*directional view transitions*):

1. **Jadwal Kerja**: Ringkasan shift hari ini di beranda; saat dibuka memiliki dua sub-tab rapi (*Shift & Ritme 24 Jam* serta *Daftar Penuh 120 Personel WH* + unggah Excel).
2. **Lar Finance**: Ringkasan kas bersih bulanan dengan sensor nominal (*Stealth Mode*); saat dibuka menampilkan rincian pemasukan, pengeluaran harian, peringatan anggaran, tabungan modal usaha, dan koneksi Supabase.
3. **Quran PWA**: Progres wirid harian (*Al-Waqi'ah*, *Al-Mulk*, *3 Ayat Terakhir Al-Baqarah*); saat dibuka menampilkan jadwal baca sesuai shift dan pembaca ayat instan ber-cache offline.
4. **Ditya Tools**: Peluncur utilitas lokal bebas iklan (*PDF, Gambar, Tautan*) dengan penyaring kategori instan.

## 2. Palette & Contrast Architecture (R-01, R-21, R-25, R-29, R-34)

Palet aktif dibatasi pada **2 warna inti + 1 aksen terfokus** di atas netral spasial (seluruh pasangan teks terverifikasi >= 4.5:1 WCAG AA):

- **Core 1 - Spatial Cobalt (`#2563EB` solid dengan teks `#FFFFFF` 5.17:1):** Digunakan pada indikator navigasi aktif, tombol primer, dan penanda shift pagi/siang.
- **Core 2 - Deep Indigo Stage (`#1E2756` ke `#262E69` pada mode gelap 14.19:1; `#1D3B9E` ke `#2B3699` pada mode terang 9.67:1):** Memberi kedalaman pada kartu utama `Jadwal Kerja` di Beranda agar menonjol sebagai keputusan harian pertama.
- **Single Deliberate Accent - Iris Violet (`#6D28D9` solid 7.10:1):** Dipakai khusus pada penanda jam berjalan saat ini dan aksen kedalaman ruang.
- **Neutral Base:**
  - Dark (Default tenang di mata): Canvas `#090D1A`, Satin Card `#131B31` (teks `#F4F6FF` 15.85:1, sekunder `#A9B8DC` 8.61:1), Control Border `#5D74A8` (3.69:1 >= 3:1).
  - Light (Lembut tanpa silau): Canvas `#EEF2FA`, Satin Card `#FFFFFF` (teks `#0D1528` 18.18:1, sekunder `#3F4E70` 8.28:1), Control Border `#6E80A6` (3.96:1 >= 3:1).

## 3. One-Line Reasons for Major Decisions (R-31 & Purpose-Gate)

- **Why this indigo-cobalt-violet palette (R-01, R-29):** Memenuhi arahan langsung pemilik (nuansa ungu dan biru ala iOS 27) dengan kontras tenang yang nyaman dipandang pagi maupun malam tanpa glow penuh halaman.
- **Why 4-menu hub layout & RHYTHM 3 composition (R-05, R-14, C-3):** Beranda hanya menampilkan 4 modul dengan hierarki berbeda (1 panggung lebar `Jadwal Kerja`, duet `Lar Finance` + `Quran PWA`, dan bilah lebar `Ditya Tools`) agar tidak memusingkan mata.
- **Why this typography (R-06):** Stack optik sistem Apple (`-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", sans-serif`) dengan `tabular-nums` menjaga keselarasan angka jam kerja dan nominal Rupiah.
- **Why this spacing & responsive scale (R-03, R-05):** Ruang bernapas lega dengan tiga titik tata letak responsif (ponsel, tablet, desktop) mencegah penumpukan elemen di layar kecil.
- **Why glassmorphism & shadow dose cap (R-10, R-12, R-13):** Efek kaca `backdrop-filter: blur(24px)` dibatasi ketat hanya pada **2 elemen krom mengambang** (`.ios-topbar` dan `.ios-dock`), sedangkan kartu modul memakai kilau tepi satin (`inset 0 1px 0`) tanpa blur bertumpuk agar ringan di GPU ponsel dan nyaman di mata.
- **Why MOTION 3 spring choreography (R-19):** Transisi halaman terarah (`startViewTransition` maju/mundur), pergeseran pil dock (`view-transition-name`), kemunculan kartu bertahap (`staggered spring`), serta animasi masuk-keluar `<dialog>` memperjelas orientasi perpindahan ruang dan otomatis dimatikan saat `prefers-reduced-motion: reduce`.
- **Why functional SVG icons & text monogram (R-04, R-22, R-23):** Menggunakan monogram teks `DH` / `GW` dan ikon garis relevan per modul tanpa emoji dekoratif dan tanpa ilustrasi generik. Radar cuaca rute Pilangsari menggunakan ikon SVG meteorologi khusus dengan gerak GPU ringan (sinar, awan, rintik hujan, kilat) yang langsung mencerminkan kondisi real-time dan tunduk penuh pada `prefers-reduced-motion: reduce`.
