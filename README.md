# Ditya Hub

Beranda kendali pribadi berbasis PWA untuk Gilar Wahiditya Eka Putra (`WH-A • Group C`), dirancang dengan antarmuka spasial iOS 27 (mode gelap, terang, dan sistem) untuk menyatukan empat kebutuhan utama harian:

1. **Jadwal Shift WH & Daftar Penuh Personel**: Memuat jadwal penuh 120 personel Linc Group (Supervisor, Leader, Admin WH, Admin Inventory, Checker, Picker, Stocker, Stock Transfer, dan Operator MHE) dengan filter shift (`Shift 1 06:00-14:00`, `Shift 2 14:00-22:00`, `Shift 3 22:00-06:00`, `MID/Backup`, `OFF`), pencarian nama instan, perbandingan jadwal antar-personel, serta fitur unggah file `.xlsx` / `.csv` bulanan.
2. **Timeline Ritme Harian Adaptif**: Menyesuaikan jam berangkat dari Pilangsari, jam tidur 6 jam, dan target belajar 2 jam kuliah Sistem Informasi Universitas Terbuka secara otomatis mengikuti shift hari tersebut.
3. **Rutinitas Al-Quran (`AlQuranPWA`)**: Pelacak harian *Surat Al-Waqi'ah*, *Surat Al-Mulk*, dan *3 Ayat Terakhir Al-Baqarah* lengkap dengan pembaca surat instan ber-cache offline serta tautan langsung ke aplikasi utama.
4. **Ringkasan Kas `Lar Finance` & Pintasan `Ditya Tools`**: Sinkronisasi baca-saja (*read-only*) ke Supabase `Lar Finance` lengkap dengan sensor nominal (*Stealth Mode*, tombol `B`) serta peluncur cepat ke utilitas `Ditya Tools`.

## Menjalankan Secara Lokal

```bash
npm install
npm run dev
```

## Pengujian & Build Produksi

```bash
npm test
npm run build
```
