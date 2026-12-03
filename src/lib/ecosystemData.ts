import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { ShiftCode } from './shiftEngine';

export const LAR_FINANCE_WEB_URL = 'https://lar-finance.wahidityagilar6.workers.dev';
export const DITYA_TOOLS_WEB_URL = 'https://ditya-tools.vercel.app';
export const DEFAULT_QURAN_WEB_URL = 'https://alquranpwa.wahidityagilar6.workers.dev';

export const STEALTH_STORAGE_KEY = 'lar-finance-stealth-mode';
export const FINANCE_CONFIG_STORAGE_KEY = 'ditya-hub-lar-finance-config-v1';
export const QURAN_URL_STORAGE_KEY = 'ditya-hub-quran-url-v1';
export const QURAN_CHECK_STORAGE_KEY = 'ditya-hub-quran-checks-v1';

export interface QuranRoutineItem {
  id: 'waqiah' | 'mulk' | 'baqarah_last3';
  title: string;
  surahLabel: string;
  timingByShift: Record<'1' | '2' | '3' | 'OFF', string>;
  queryParam: string;
}

export const QURAN_ROUTINES: QuranRoutineItem[] = [
  {
    id: 'waqiah',
    title: "Surat Al-Waqi'ah",
    surahLabel: 'QS. 56 • 96 Ayat',
    timingByShift: {
      '1': '04:20 WIB (sebelum berangkat Shift 1)',
      '2': '05:45 WIB (bada Subuh santai)',
      '3': '07:10 WIB (setiba pulang Shift 3)',
      OFF: '05:00 WIB (bada Subuh)',
    },
    queryParam: 'waqiah',
  },
  {
    id: 'mulk',
    title: 'Surat Al-Mulk',
    surahLabel: 'QS. 67 • 30 Ayat',
    timingByShift: {
      '1': '20:45 WIB (sebelum tidur awal)',
      '2': '23:05 WIB (sepulang Shift 2)',
      '3': '19:30 WIB (bada Isya sebelum berangkat)',
      OFF: '21:15 WIB (malam tenang)',
    },
    queryParam: 'mulk',
  },
  {
    id: 'baqarah_last3',
    title: '3 Ayat Terakhir Al-Baqarah',
    surahLabel: 'QS. 2 • Ayat 284 - 286',
    timingByShift: {
      '1': '21:05 WIB (penutup malam)',
      '2': '23:20 WIB (sebelum tidur)',
      '3': '19:50 WIB (sebelum berangkat kerja)',
      OFF: '21:35 WIB (penutup malam)',
    },
    queryParam: 'baqarah_last3',
  },
];

export function getRoutineTimingForShift(item: QuranRoutineItem, shift: ShiftCode): string {
  if (shift === '1' || shift === '2' || shift === '3') {
    return item.timingByShift[shift];
  }
  return item.timingByShift.OFF;
}

export interface DityaToolShortcut {
  id: string;
  name: string;
  purpose: string;
  category: 'PDF' | 'Gambar' | 'Tautan';
  url: string;
}

export const DITYA_TOOL_SHORTCUTS: DityaToolShortcut[] = [
  {
    id: 'image-to-pdf',
    name: 'Image to PDF',
    purpose: 'Gabung foto dokumen atau kertas lapangan jadi satu PDF.',
    category: 'PDF',
    url: `${DITYA_TOOLS_WEB_URL}/tools/image-to-pdf`,
  },
  {
    id: 'image-compressor',
    name: 'Image Compressor',
    purpose: 'Perkecil ukuran foto langsung di browser tanpa iklan.',
    category: 'Gambar',
    url: `${DITYA_TOOLS_WEB_URL}/tools/image-compressor`,
  },
  {
    id: 'remove-background',
    name: 'Remove Background',
    purpose: 'Hapus latar foto otomatis secara lokal.',
    category: 'Gambar',
    url: `${DITYA_TOOLS_WEB_URL}/tools/remove-background`,
  },
  {
    id: 'pdf-merge',
    name: 'PDF Merge',
    purpose: 'Satukan beberapa berkas PDF tugas kuliah UT atau admin.',
    category: 'PDF',
    url: `${DITYA_TOOLS_WEB_URL}/tools/pdf-merge`,
  },
  {
    id: 'pdf-split',
    name: 'PDF Split',
    purpose: 'Ambil halaman tertentu dari modul PDF besar.',
    category: 'PDF',
    url: `${DITYA_TOOLS_WEB_URL}/tools/pdf-split`,
  },
  {
    id: 'whatsapp-link',
    name: 'WhatsApp Link',
    purpose: 'Buat tautan chat WA cepat tanpa simpan nomor.',
    category: 'Tautan',
    url: `${DITYA_TOOLS_WEB_URL}/tools/whatsapp-link`,
  },
  {
    id: 'qr-generator',
    name: 'QR Code Generator',
    purpose: 'Cetak kode QR bersih untuk tautan atau teks.',
    category: 'Tautan',
    url: `${DITYA_TOOLS_WEB_URL}/tools/qr-generator`,
  },
];

export interface FinanceConnectionConfig {
  supabaseUrl: string;
  supabaseAnonKey: string;
}

export interface FinanceLiveSummary {
  userEmail: string;
  monthLabel: string;
  monthlyIncome: number;
  monthlyExpense: number;
  monthlyNet: number;
  todayExpense: number;
  goalsTotal: number;
  walletCount: number;
  topBudgetAlert: {
    categoryName: string;
    spent: number;
    limit: number;
    percent: number;
  } | null;
  fetchedAt: string;
}

export function formatRupiah(amount: number, stealth: boolean): string {
  if (stealth) return 'Rp ••••••';
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number(amount) || 0);
}

let cachedClientKey = '';
let cachedClient: SupabaseClient | null = null;

export function getFinanceSupabaseClient(config: FinanceConnectionConfig): SupabaseClient {
  const url = config.supabaseUrl.trim();
  const key = config.supabaseAnonKey.trim();
  const signature = `${url}::${key}`;
  if (cachedClient && cachedClientKey === signature) {
    return cachedClient;
  }
  cachedClient = createClient(url, key, {
    auth: {
      persistSession: true,
      storageKey: 'ditya-hub-lar-finance-auth',
    },
  });
  cachedClientKey = signature;
  return cachedClient;
}

export async function fetchFinanceMonthlySummary(
  client: SupabaseClient,
  todayIso: string
): Promise<FinanceLiveSummary | null> {
  const {
    data: { session },
    error: sessionErr,
  } = await client.auth.getSession();

  if (sessionErr) throw new Error(sessionErr.message);
  if (!session?.user) return null;

  const user = session.user;
  const yearMonth = todayIso.slice(0, 7);
  const monthStart = `${yearMonth}-01`;
  const monthEnd = `${yearMonth}-31`;

  const [txRes, budgetRes, walletRes, goalRes] = await Promise.all([
    client
      .from('transactions')
      .select('amount, category_id, transaction_date, categories(name, type)')
      .eq('user_id', user.id)
      .gte('transaction_date', monthStart)
      .lte('transaction_date', monthEnd),
    client
      .from('budgets')
      .select('id, amount, category_id, categories(name)')
      .eq('user_id', user.id),
    client
      .from('wallets')
      .select('id')
      .eq('user_id', user.id),
    client
      .from('goals')
      .select('current_amount')
      .eq('user_id', user.id),
  ]);

  if (txRes.error) {
    throw new Error(`Gagal membaca transaksi Lar Finance: ${txRes.error.message}`);
  }

  let monthlyIncome = 0;
  let monthlyExpense = 0;
  let todayExpense = 0;
  const expenseByCategory: Record<string, number> = {};

  for (const row of txRes.data || []) {
    const amount = Number(row.amount || 0);
    const catRel = Array.isArray(row.categories) ? row.categories[0] : row.categories;
    const txType = (catRel as { type?: string } | null)?.type;

    if (txType === 'income') {
      monthlyIncome += amount;
    } else {
      monthlyExpense += amount;
      if (row.transaction_date === todayIso) {
        todayExpense += amount;
      }
      if (row.category_id != null) {
        const key = String(row.category_id);
        expenseByCategory[key] = (expenseByCategory[key] || 0) + amount;
      }
    }
  }

  let topBudgetAlert: FinanceLiveSummary['topBudgetAlert'] = null;
  for (const b of budgetRes.data || []) {
    const limit = Number(b.amount || 0);
    if (limit <= 0) continue;
    const spent = expenseByCategory[String(b.category_id)] || 0;
    const percent = Math.round((spent / limit) * 100);
    const catRel = Array.isArray(b.categories) ? b.categories[0] : b.categories;
    const categoryName = (catRel as { name?: string } | null)?.name || 'Kategori';
    if (!topBudgetAlert || percent > topBudgetAlert.percent) {
      topBudgetAlert = { categoryName, spent, limit, percent };
    }
  }

  const goalsTotal = (goalRes.data || []).reduce(
    (sum, g) => sum + Number(g.current_amount || 0),
    0
  );

  const [y, m] = yearMonth.split('-').map(Number);
  const monthNames = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
  ];

  return {
    userEmail: user.email || 'Akun Lar Finance',
    monthLabel: `${monthNames[(m || 1) - 1]} ${y}`,
    monthlyIncome,
    monthlyExpense,
    monthlyNet: monthlyIncome - monthlyExpense,
    todayExpense,
    goalsTotal,
    walletCount: (walletRes.data || []).length,
    topBudgetAlert: topBudgetAlert && topBudgetAlert.percent >= 50 ? topBudgetAlert : null,
    fetchedAt: new Date().toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Asia/Jakarta',
    }),
  };
}
