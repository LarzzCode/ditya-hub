import {
  formatDateIdShort,
  getShiftMeta,
  type ScheduleDataset,
} from './shiftEngine';
import {
  DITYA_TOOL_SHORTCUTS,
  QURAN_ROUTINES,
  formatRupiah,
  type FinanceLiveSummary,
  type HandoffItem,
  type QuickLinkItem,
} from './ecosystemData';
import { parseQuickTransactionInput } from './quickFinanceEngine';

export type SpotlightAction =
  | { type: 'navigate'; view: 'home' | 'shift' | 'finance' | 'quran' | 'tools' }
  | { type: 'person'; personId: string; dateIso: string }
  | { type: 'roster_filter'; rosterTab: '1' | '2' | '3' | 'OFF' | 'ALL'; dateIso: string }
  | { type: 'quran_reader'; routineId: 'waqiah' | 'mulk' | 'baqarah_last3' }
  | { type: 'external_url'; url: string }
  | { type: 'toggle_stealth' }
  | { type: 'cycle_theme' }
  | { type: 'toggle_reminders' }
  | { type: 'open_share_card' }
  | { type: 'open_weather_radar' }
  | { type: 'open_drop' }
  | { type: 'open_shift_overlap' }
  | { type: 'send_telegram_briefing' }
  | { type: 'focus_handoff' }
  | { type: 'open_standby' }
  | { type: 'focus_uptime' }
  | { type: 'open_telegram_bot' }
  | { type: 'toggle_sky_picker' }
  | { type: 'open_privacy_lock' }
  | { type: 'lock_app_now' }
  | { type: 'toggle_taptic' }
  | { type: 'toggle_jiggle_mode' }
  | { type: 'open_quick_transaction'; draftText?: string }
  | { type: 'open_tasbih' }
  | { type: 'open_apple_shortcuts' };

export interface SpotlightResultItem {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  action: SpotlightAction;
}

export interface SpotlightContext {
  dataset: ScheduleDataset;
  todayIso: string;
  tomorrowIso: string;
  financeSummary: FinanceLiveSummary | null;
  isStealth: boolean;
  remindersEnabled: boolean;
  quickLinks?: QuickLinkItem[];
  handoffItems?: HandoffItem[];
}

function addUnique(list: SpotlightResultItem[], seen: Set<string>, item: SpotlightResultItem): void {
  if (seen.has(item.id)) return;
  seen.add(item.id);
  list.push(item);
}

export function querySpotlight(query: string, ctx: SpotlightContext): SpotlightResultItem[] {
  const raw = query.trim();
  const q = raw.toLowerCase();
  const isTomorrow = q.includes('besok');
  const targetDate = isTomorrow ? ctx.tomorrowIso : ctx.todayIso;
  const dateLabel = isTomorrow ? `Besok (${formatDateIdShort(targetDate)})` : `Hari Ini (${formatDateIdShort(targetDate)})`;

  if (!raw) {
    return [
      {
        id: 'quick-shift-today',
        title: 'Jadwal Kerja Hari Ini',
        subtitle: `Lihat ritme pribadi & daftar shift gudang WH-A (${formatDateIdShort(ctx.todayIso)})`,
        badge: 'Jadwal',
        action: { type: 'navigate', view: 'shift' },
      },
      {
        id: 'quick-finance',
        title: 'Sisa Saldo Lar Finance',
        subtitle: ctx.financeSummary
          ? `Saldo: ${formatRupiah(ctx.financeSummary.totalBalance, ctx.isStealth)} • Hari ini: ${formatRupiah(ctx.financeSummary.todayExpense, ctx.isStealth)}`
          : 'Buka ringkasan saldo dan pengeluaran hari ini',
        badge: 'Finance',
        action: { type: 'navigate', view: 'finance' },
      },
      {
        id: 'quick-catat',
        title: 'Catat Transaksi Cepat',
        subtitle: 'Input 3 detik (contoh: -25k kopi bca atau +150k omzet tunai)',
        badge: 'Catat Kas',
        action: { type: 'open_quick_transaction' },
      },
      {
        id: 'quick-waqiah',
        title: "Baca Surat Al-Waqi'ah",
        subtitle: 'Buka pembaca cepat atau lanjut ke Quran PWA',
        badge: 'Quran',
        action: { type: 'quran_reader', routineId: 'waqiah' },
      },
      {
        id: 'quick-mulk',
        title: 'Baca Surat Al-Mulk',
        subtitle: 'Buka pembaca cepat atau lanjut ke Quran PWA',
        badge: 'Quran',
        action: { type: 'quran_reader', routineId: 'mulk' },
      },
      {
        id: 'quick-tools',
        title: 'Buka Ditya Tools',
        subtitle: 'Utilitas PDF, kompres foto, hapus latar, dan QR generator',
        badge: 'Tools',
        action: { type: 'navigate', view: 'tools' },
      },
    ];
  }

  const results: SpotlightResultItem[] = [];
  const seen = new Set<string>();

  // 0. Quick Finance shorthand parsing (e.g. "-25k kopi bca", "+150k omzet tunai", "catat 25rb makan")
  const explicitCatatPrefix = /^(?:\/?catat\b|keluar\b|masuk\b|[+-]\s*(?:rp\.?\s*)?\d)/i.test(raw);
  const walletNames = (ctx.financeSummary?.wallets || []).map((w) => w.name);
  const parsedTx = parseQuickTransactionInput(raw, walletNames);
  if (parsedTx && (explicitCatatPrefix || raw.split(/\s+/).length >= 2)) {
    const labelType = parsedTx.type === 'income' ? 'Pemasukan' : 'Pengeluaran';
    addUnique(results, seen, {
      id: 'quick-tx-parsed',
      title: `Catat ${labelType} ${formatRupiah(parsedTx.amount, ctx.isStealth)}`,
      subtitle: `${parsedTx.description}${parsedTx.walletHint ? ` • Dompet: ${parsedTx.walletHint}` : ''} • Ketuk untuk simpan ke Lar Finance`,
      badge: 'Catat Kas',
      action: { type: 'open_quick_transaction', draftText: raw },
    });
  }

  // 1. Shift & roster filter commands
  const shiftQueries: Array<{ keys: string[]; tab: '1' | '2' | '3' | 'OFF'; label: string }> = [
    { keys: ['shift 1', 's1', 'pagi'], tab: '1', label: 'Shift 1 Pagi (06:00 - 14:00)' },
    { keys: ['shift 2', 's2', 'siang'], tab: '2', label: 'Shift 2 Siang (14:00 - 22:00)' },
    { keys: ['shift 3', 's3', 'malam'], tab: '3', label: 'Shift 3 Malam (22:00 - 06:00)' },
    { keys: ['off', 'libur'], tab: 'OFF', label: 'Personel Libur (OFF)' },
  ];

  for (const sq of shiftQueries) {
    if (sq.keys.some((k) => q.includes(k))) {
      const count = ctx.dataset.people.filter((p) => p.shifts[targetDate] === sq.tab).length;
      addUnique(results, seen, {
        id: `roster-${sq.tab}-${targetDate}`,
        title: `${sq.label} • ${dateLabel}`,
        subtitle: `${count} personel terjadwal • Ketuk untuk filter daftar gudang`,
        badge: 'Filter Shift',
        action: { type: 'roster_filter', rosterTab: sq.tab, dateIso: targetDate },
      });
    }
  }

  // 2. Finance queries
  if (/(catat|jajan|beli|pengeluaran|pemasukan|gajian|safe|jatah|budget)/.test(q)) {
    addUnique(results, seen, {
      id: 'quick-tx-open',
      title: 'Catat Transaksi Cepat',
      subtitle: 'Buka form input cepat ke akun Supabase Lar Finance',
      badge: 'Catat Kas',
      action: { type: 'open_quick_transaction', draftText: parsedTx ? raw : undefined },
    });
  }

  if (/(saldo|pengeluaran|kas|uang|finance|duit|belanja)/.test(q)) {
    addUnique(results, seen, {
      id: 'finance-summary',
      title: 'Ringkasan Kas Lar Finance',
      subtitle: ctx.financeSummary
        ? `Sisa saldo: ${formatRupiah(ctx.financeSummary.totalBalance, ctx.isStealth)} • Pengeluaran hari ini: ${formatRupiah(ctx.financeSummary.todayExpense, ctx.isStealth)}`
        : 'Buka tab Lar Finance untuk masuk dan memuat saldo',
      badge: 'Finance',
      action: { type: 'navigate', view: 'finance' },
    });
  }

  // 3. Quran wirid queries
  for (const routine of QURAN_ROUTINES) {
    const tokens =
      routine.id === 'waqiah'
        ? ['waqiah', "waqi'ah", 'wakiah', 'quran', 'wirid']
        : routine.id === 'mulk'
        ? ['mulk', 'quran', 'wirid']
        : ['baqarah', 'bakarah', '284', '285', '286', 'ayat', 'quran', 'wirid'];
    if (tokens.some((t) => q.includes(t))) {
      addUnique(results, seen, {
        id: `quran-${routine.id}`,
        title: `Baca ${routine.title}`,
        subtitle: `${routine.surahLabel} • Pembaca cepat Ditya Hub`,
        badge: 'Quran',
        action: { type: 'quran_reader', routineId: routine.id },
      });
    }
  }

  // 4. Ditya Tools queries
  for (const tool of DITYA_TOOL_SHORTCUTS) {
    const hay = `${tool.name} ${tool.purpose} ${tool.category}`.toLowerCase();
    const cleanedTokens = q
      .replace(/\b(buka|jalankan|tolong|cari|tool|tools|file|ke)\b/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length >= 2);
    const aliasHit =
      (q.includes('kompres') && tool.id === 'image-compressor') ||
      (q.includes('compress') && tool.id === 'image-compressor') ||
      ((q.includes('bg') || q.includes('background') || q.includes('latar')) &&
        tool.id === 'remove-background') ||
      (q.includes('wa') && tool.id === 'whatsapp-link') ||
      (q.includes('qr') && tool.id === 'qr-generator') ||
      ((q.includes('gabung') || q.includes('merge')) && tool.id === 'pdf-merge') ||
      ((q.includes('pisah') || q.includes('split')) && tool.id === 'pdf-split');

    if (aliasHit || (cleanedTokens.length > 0 && cleanedTokens.some((t) => hay.includes(t)))) {
      addUnique(results, seen, {
        id: `tool-${tool.id}`,
        title: tool.name,
        subtitle: tool.purpose,
        badge: `Tool • ${tool.category}`,
        action: { type: 'external_url', url: tool.url },
      });
    }
  }

  // 5. Personnel matching (strip command words like "besok", "masuk", "apa", "shift", "siapa", "jadwal")
  const personTokens = q
    .replace(/\b(besok|hari|ini|masuk|apa|shift|siapa|jadwal|cek|cari|lihat|tolong|di|ke)\b/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2);

  if (personTokens.length > 0) {
    let personMatches = 0;
    for (const person of ctx.dataset.people) {
      const hay = `${person.name} ${person.position} ${person.group} ${person.warehouse}`.toLowerCase();
      if (personTokens.every((t) => hay.includes(t))) {
        const code = person.shifts[targetDate] || '';
        const meta = getShiftMeta(code);
        addUnique(results, seen, {
          id: `person-${person.id}-${targetDate}`,
          title: person.name,
          subtitle: `${dateLabel}: ${meta.title} (${meta.hours}) • ${person.position} • ${person.group}`,
          badge: meta.shortLabel || '-',
          action: { type: 'person', personId: person.id, dateIso: targetDate },
        });
        personMatches += 1;
        if (personMatches >= 4) break;
      }
    }
  }

  // 6. Navigation & system controls
  if (/(tema|gelap|terang|dark|light|mode)/.test(q)) {
    addUnique(results, seen, {
      id: 'sys-theme',
      title: 'Ganti Tema Tampilan',
      subtitle: 'Beralih antara mode Gelap, Terang, dan Sistem',
      badge: 'Kontrol',
      action: { type: 'cycle_theme' },
    });
  }

  if (/(sensor|stealth|sembunyi|privasi)/.test(q)) {
    addUnique(results, seen, {
      id: 'sys-stealth',
      title: ctx.isStealth ? 'Tampilkan Nominal Rupiah' : 'Sensor Nominal Rupiah',
      subtitle: 'Sembunyikan atau tampilkan angka saldo di semua layar',
      badge: 'Privasi',
      action: { type: 'toggle_stealth' },
    });
  }

  if (/(pengingat|notif|alarm|reminder)/.test(q)) {
    addUnique(results, seen, {
      id: 'sys-reminders',
      title: ctx.remindersEnabled ? 'Nonaktifkan Pengingat Lokal' : 'Aktifkan Pengingat Lokal',
      subtitle: 'Notifikasi 15 menit sebelum jadwal berangkat, kuliah, atau wirid',
      badge: 'Pengingat',
      action: { type: 'toggle_reminders' },
    });
  }

  if (/(bagikan|share|kartu jadwal|png|kirim jadwal)/.test(q)) {
    addUnique(results, seen, {
      id: 'sys-share-card',
      title: 'Bagikan Kartu Jadwal 7 Hari (PNG)',
      subtitle: 'Buat gambar jadwal kerja 7 hari siap kirim ke WhatsApp',
      badge: 'Bagikan',
      action: { type: 'open_share_card' },
    });
  }

  if (/(drop|clipboard|tempel|klip|pindah teks|kirim teks|radar|p2p|airdrop|webrtc|kirim file besar)/.test(q)) {
    addUnique(results, seen, {
      id: 'sys-ditya-drop',
      title: 'Buka Radar AirDrop P2P & Cloud Drop',
      subtitle: 'Kirim file langsung tanpa batas 10 MB via WebRTC P2P atau simpan ke Cloud Drop',
      badge: 'AirDrop',
      action: { type: 'open_drop' },
    });
  }

  if (/(cuaca|hujan|angin|pilangsari|jas hujan|suhu|mendung)/.test(q)) {
    addUnique(results, seen, {
      id: 'sys-weather-radar',
      title: 'Prakiraan Cuaca 12 Jam Pilangsari - WH-A',
      subtitle: 'Lihat animasi kondisi terkini, prakiraan 12 jam, dan panduan berkendara',
      badge: 'Cuaca',
      action: { type: 'open_weather_radar' },
    });
  }

  if (/(libur bareng|shift bareng|overlap|cocokkan|ketemu|satu shift)/.test(q)) {
    addUnique(results, seen, {
      id: 'sys-shift-overlap',
      title: 'Cek Tanggal Libur & Shift Bareng',
      subtitle: 'Cari tanggal OFF bersama atau shift yang sama antar personel WH-A',
      badge: 'Jadwal',
      action: { type: 'open_shift_overlap' },
    });
  }

  if (/(telegram|briefing|bot|kirim jadwal pagi|webhook|perintah|dityahub|\/hariini)/.test(q)) {
    addUnique(results, seen, {
      id: 'sys-telegram-bot',
      title: 'Bot Telegram 2-Arah (@DityaHub_Bot)',
      subtitle: 'Aktifkan webhook, lihat 11 perintah cepat (/hariini, /cari, /drop), atau uji briefing',
      badge: 'Bot',
      action: { type: 'open_telegram_bot' },
    });
    addUnique(results, seen, {
      id: 'sys-telegram-briefing',
      title: 'Kirim Briefing Harian ke Telegram Sekarang',
      subtitle: 'Kirim ringkasan shift, cuaca rute WH-A, dan progres wirid ke @DityaHub_Bot',
      badge: 'Telegram',
      action: { type: 'send_telegram_briefing' },
    });
  }

  if (Array.isArray(ctx.quickLinks)) {
    for (const link of ctx.quickLinks) {
      const linkHay = `${link.title} ${link.category} ${link.url}`.toLowerCase();
      if (linkHay.includes(q) || q.split(/\s+/).filter((t) => t.length >= 2).some((t) => linkHay.includes(t))) {
        addUnique(results, seen, {
          id: `ql-${link.id}`,
          title: link.title,
          subtitle: `${link.category} • ${link.url}`,
          badge: 'Link Cepat',
          action: { type: 'external_url', url: link.url },
        });
      }
    }
  }

  if (/(handoff|lanjutkan|baca nanti|antrean baca|lempar link)/.test(q)) {
    addUnique(results, seen, {
      id: 'sys-handoff',
      title: 'Handoff HP <-> Laptop & Antrean Baca',
      subtitle: 'Lanjutkan tautan atau artikel yang dikirim antar perangkat',
      badge: 'Handoff',
      action: { type: 'focus_handoff' },
    });
  }

  if (/(standby|jam meja|layar penuh|clock|mode malam)/.test(q)) {
    addUnique(results, seen, {
      id: 'sys-standby',
      title: 'Buka Mode StandBy (Jam Meja Layar Penuh)',
      subtitle: 'Tampilan jam besar WIB, agenda berikutnya, dan cuaca Pilangsari',
      badge: 'StandBy',
      action: { type: 'open_standby' },
    });
  }

  if (/(uptime|monitor|status web|ping|down|kecepatan web)/.test(q)) {
    addUnique(results, seen, {
      id: 'sys-uptime',
      title: 'Monitor Uptime & Kecepatan Website',
      subtitle: 'Pantau status online Ditya Hub, Lar Finance, AlQuran PWA, dan Ditya Tools',
      badge: 'Monitor',
      action: { type: 'focus_uptime' },
    });
  }

  if (Array.isArray(ctx.handoffItems)) {
    for (const item of ctx.handoffItems) {
      if (item.status === 'done') continue;
      const hay = `${item.title} ${item.note} ${item.url} ${item.fromDevice}`.toLowerCase();
      if (hay.includes(q) || q.split(/\s+/).filter((t) => t.length >= 2).some((t) => hay.includes(t))) {
        addUnique(results, seen, {
          id: `ho-${item.id}`,
          title: item.title,
          subtitle: `Dari ${item.fromDevice}${item.note ? ` • ${item.note}` : ''}`,
          badge: 'Handoff',
          action: { type: 'external_url', url: item.url },
        });
      }
    }
  }

  if (/(kunci|lock|pin|sidik jari|biometrik|fingerprint|windows hello|privasi)/.test(q)) {
    addUnique(results, seen, {
      id: 'sys-privacy-lock',
      title: 'Kunci Biometrik & PIN Privasi',
      subtitle: 'Atur kunci sidik jari HP, Windows Hello, atau PIN cadangan',
      badge: 'Privasi',
      action: { type: 'open_privacy_lock' },
    });
    addUnique(results, seen, {
      id: 'sys-lock-now',
      title: 'Kunci Ditya Hub Sekarang',
      subtitle: 'Langsung tampilkan layar kunci privasi (Shift+L)',
      badge: 'Privasi',
      action: { type: 'lock_app_now' },
    });
  }

  if (/(taptic|haptic|getar|suara klik|sound)/.test(q)) {
    addUnique(results, seen, {
      id: 'sys-taptic',
      title: 'Taptic Engine & Focus Timer',
      subtitle: 'Atur mode getar iOS, mode hening, dan timer fokus',
      badge: 'Taptic',
      action: { type: 'toggle_taptic' },
    });
  }

  if (/(langit|atmosfer|wallpaper|senja|bintang|fajar|sky)/.test(q)) {
    addUnique(results, seen, {
      id: 'sys-sky-atmosphere',
      title: 'Atmosfer Langit Hidup iOS 27',
      subtitle: 'Ubah atau pratinjau suasana latar langit Pagi, Siang, Senja, Malam, atau Hujan',
      badge: 'Langit',
      action: { type: 'toggle_sky_picker' },
    });
  }

  if (/(jiggle|atur beranda|atur widget|layout|spatial|3d|gyroscope|susun)/.test(q)) {
    addUnique(results, seen, {
      id: 'sys-jiggle-mode',
      title: 'Atur Tata Letak Beranda (Jiggle Mode & 3D)',
      subtitle: 'Geser, ubah ukuran Ringkas/Lebar, atau sembunyikan kartu di Beranda',
      badge: 'Beranda',
      action: { type: 'toggle_jiggle_mode' },
    });
  }

  if (/(beranda|home|utama)/.test(q)) {
    addUnique(results, seen, {
      id: 'nav-home',
      title: 'Kembali ke Beranda',
      subtitle: 'Tampilkan empat modul utama Ditya Hub',
      badge: 'Navigasi',
      action: { type: 'navigate', view: 'home' },
    });
  }

  if (/(jadwal|ritme|roster|gudang)/.test(q)) {
    addUnique(results, seen, {
      id: 'nav-shift',
      title: 'Buka Modul Jadwal Kerja',
      subtitle: `Lihat ritme pribadi & ${ctx.dataset.people.length} personel WH-A`,
      badge: 'Navigasi',
      action: { type: 'navigate', view: 'shift' },
    });
  }

  if (/(portal|publik|jadwal-wh|rekan|share link|kirim jadwal wh)/.test(q)) {
    addUnique(results, seen, {
      id: 'nav-public-wh-portal',
      title: 'Buka Portal Publik Jadwal WH (/jadwal-wh)',
      subtitle: 'Tampilan baca-saja untuk seluruh rekan WH-A & WH-CE tanpa Kunci Privasi',
      badge: 'Portal WH',
      action: { type: 'external_url', url: '/jadwal-wh' },
    });
  }

  if (/(sholat|salat|adzan|azan|imsak|subuh|dzuhur|ashar|maghrib|isya)/.test(q)) {
    addUnique(results, seen, {
      id: 'nav-prayer-times',
      title: 'Jadwal Sholat Majalengka (Kemenag RI)',
      subtitle: 'Lihat jadwal 5 waktu offline & hitung mundur adzan',
      badge: 'Sholat',
      action: { type: 'navigate', view: 'quran' },
    });
  }

  if (/(tasbih|dzikir|zikir)/.test(q)) {
    addUnique(results, seen, {
      id: 'sys-tasbih',
      title: 'Tasbih Haptic Digital',
      subtitle: 'Penghitung dzikir 33/99 dengan umpan balik Taptic Engine',
      badge: 'Tasbih',
      action: { type: 'open_tasbih' },
    });
  }

  if (/(tagihan|bill|langganan|cicilan|listrik|wifi)/.test(q)) {
    addUnique(results, seen, {
      id: 'nav-finance-bills',
      title: 'Tagihan & Langganan Rutin',
      subtitle: 'Cek tagihan bulan ini dan status kunci otomatis jatah aman',
      badge: 'Tagihan',
      action: { type: 'navigate', view: 'finance' },
    });
  }

  if (/(siri|shortcut|pintasan|back tap|iphone|otomasi)/.test(q)) {
    addUnique(results, seen, {
      id: 'sys-apple-shortcuts',
      title: 'Apple Shortcuts, Siri & Back Tap',
      subtitle: 'Buat token aman dan salin resep pintasan untuk iPhone',
      badge: 'iPhone',
      action: { type: 'open_apple_shortcuts' },
    });
  }

  if (q.includes('tool')) {
    addUnique(results, seen, {
      id: 'nav-tools',
      title: 'Buka Modul Ditya Tools',
      subtitle: 'Lihat seluruh 7 pintasan utilitas bebas iklan',
      badge: 'Navigasi',
      action: { type: 'navigate', view: 'tools' },
    });
  }

  return results.slice(0, 8);
}
