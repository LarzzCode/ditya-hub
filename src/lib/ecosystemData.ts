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
  totalBalance: number;
  todayExpense: number;
  walletCount: number;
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

async function fetchAllRows<T>(
  buildQuery: () => PromiseLike<{ data: T[] | null; error: { message: string } | null }> & {
    range: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>;
  },
  pageSize = 1000
): Promise<{ data: T[]; error: { message: string } | null }> {
  const allRows: T[] = [];
  let from = 0;

  while (true) {
    const { data, error } = await buildQuery().range(from, from + pageSize - 1);
    if (error) return { data: allRows, error };
    const batch = data || [];
    allRows.push(...batch);
    if (batch.length < pageSize) break;
    from += pageSize;
  }

  return { data: allRows, error: null };
}

function isAfterReconciliation(
  itemDate?: string | null,
  itemCreatedAt?: string | null,
  anchorDate?: string | null,
  anchorCreatedAt?: string | null
): boolean {
  if (!anchorDate) return true;
  if (!itemDate) return false;
  if (itemDate > anchorDate) return true;
  if (itemDate < anchorDate) return false;
  if (itemCreatedAt && anchorCreatedAt) {
    const itemTs = Date.parse(itemCreatedAt);
    const anchorTs = Date.parse(anchorCreatedAt);
    if (Number.isFinite(itemTs) && Number.isFinite(anchorTs)) {
      return itemTs > anchorTs;
    }
  }
  return false;
}

interface RawTxRow {
  amount: number | string | null;
  wallet_id: string | number | null;
  transaction_date: string | null;
  created_at: string | null;
  categories: { type?: string } | { type?: string }[] | null;
}

interface RawWalletRow {
  id: string | number;
  saldo_awal?: number | string | null;
}

interface RawTransferRow {
  amount: number | string | null;
  from_wallet_id: string | number | null;
  to_wallet_id: string | number | null;
  transfer_date: string | null;
  created_at: string | null;
}

interface RawAdjustmentRow {
  wallet_id: string | number | null;
  adjustment_date: string | null;
  actual_balance: number | string | null;
  created_at: string | null;
}

function getTxType(row: RawTxRow): string | undefined {
  const catRel = Array.isArray(row.categories) ? row.categories[0] : row.categories;
  return catRel?.type;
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

  const [txRes, walletRes, transferRes, adjustmentRes] = await Promise.all([
    fetchAllRows<RawTxRow>(() =>
      client
        .from('transactions')
        .select('amount, wallet_id, transaction_date, created_at, categories(type)')
        .eq('user_id', user.id)
    ),
    client
      .from('wallets')
      .select('id, saldo_awal')
      .eq('user_id', user.id),
    fetchAllRows<RawTransferRow>(() =>
      client
        .from('transfers')
        .select('amount, from_wallet_id, to_wallet_id, transfer_date, created_at')
        .eq('user_id', user.id)
    ),
    client
      .from('wallet_adjustments')
      .select('wallet_id, adjustment_date, actual_balance, created_at')
      .eq('user_id', user.id),
  ]);

  if (txRes.error) {
    throw new Error(`Gagal membaca transaksi Lar Finance: ${txRes.error.message}`);
  }

  const transactions = txRes.data || [];
  const wallets = (walletRes.data || []) as RawWalletRow[];
  const transfers = transferRes.error ? [] : transferRes.data || [];
  const adjustments = (adjustmentRes.error ? [] : adjustmentRes.data || []) as RawAdjustmentRow[];

  let todayExpense = 0;
  let lifetimeIncome = 0;
  let lifetimeExpense = 0;

  for (const row of transactions) {
    const amount = Number(row.amount || 0);
    const txType = getTxType(row);
    if (txType === 'income') {
      lifetimeIncome += amount;
    } else {
      lifetimeExpense += amount;
      if (row.transaction_date === todayIso) {
        todayExpense += amount;
      }
    }
  }

  let totalBalance = lifetimeIncome - lifetimeExpense;

  if (wallets.length > 0) {
    const walletIds = new Set(wallets.map((w) => String(w.id)));
    let walletsTotal = 0;

    for (const wallet of wallets) {
      const wid = String(wallet.id);
      const walletTx = transactions.filter((tx) => String(tx.wallet_id) === wid);
      const incoming = transfers.filter((item) => String(item.to_wallet_id) === wid);
      const outgoing = transfers.filter((item) => String(item.from_wallet_id) === wid);
      const walletAdjustments = adjustments
        .filter(
          (item) =>
            String(item.wallet_id) === wid &&
            (!item.adjustment_date || item.adjustment_date <= todayIso)
        )
        .sort((a, b) =>
          `${a.adjustment_date || ''}|${a.created_at || ''}`.localeCompare(
            `${b.adjustment_date || ''}|${b.created_at || ''}`
          )
        );

      const latestReconciliation = walletAdjustments[walletAdjustments.length - 1] || null;

      if (
        latestReconciliation &&
        latestReconciliation.actual_balance != null &&
        Number.isFinite(Number(latestReconciliation.actual_balance))
      ) {
        const anchorDate = latestReconciliation.adjustment_date;
        const anchorCreatedAt = latestReconciliation.created_at;
        const txAfter = walletTx.filter((tx) =>
          isAfterReconciliation(tx.transaction_date, tx.created_at, anchorDate, anchorCreatedAt)
        );
        const inAfter = incoming.filter((item) =>
          isAfterReconciliation(item.transfer_date, item.created_at, anchorDate, anchorCreatedAt)
        );
        const outAfter = outgoing.filter((item) =>
          isAfterReconciliation(item.transfer_date, item.created_at, anchorDate, anchorCreatedAt)
        );

        const walletBal =
          Number(latestReconciliation.actual_balance || 0) +
          txAfter
            .filter((tx) => getTxType(tx) === 'income')
            .reduce((sum, tx) => sum + Number(tx.amount || 0), 0) -
          txAfter
            .filter((tx) => getTxType(tx) !== 'income')
            .reduce((sum, tx) => sum + Number(tx.amount || 0), 0) +
          inAfter.reduce((sum, item) => sum + Number(item.amount || 0), 0) -
          outAfter.reduce((sum, item) => sum + Number(item.amount || 0), 0);

        walletsTotal += walletBal;
      } else {
        const startBal = Number(wallet.saldo_awal || 0);
        const wIncome = walletTx
          .filter((tx) => getTxType(tx) === 'income')
          .reduce((sum, tx) => sum + Number(tx.amount || 0), 0);
        const wExpense = walletTx
          .filter((tx) => getTxType(tx) !== 'income')
          .reduce((sum, tx) => sum + Number(tx.amount || 0), 0);
        const wIn = incoming.reduce((sum, item) => sum + Number(item.amount || 0), 0);
        const wOut = outgoing.reduce((sum, item) => sum + Number(item.amount || 0), 0);
        walletsTotal += startBal + wIncome - wExpense + wIn - wOut;
      }
    }

    // Include any transactions without a matching wallet_id so totals stay consistent
    let unlinkedNet = 0;
    for (const tx of transactions) {
      if (tx.wallet_id == null || !walletIds.has(String(tx.wallet_id))) {
        const amount = Number(tx.amount || 0);
        unlinkedNet += getTxType(tx) === 'income' ? amount : -amount;
      }
    }

    totalBalance = walletsTotal + unlinkedNet;
  }

  return {
    userEmail: user.email || 'Akun Lar Finance',
    totalBalance,
    todayExpense,
    walletCount: wallets.length,
    fetchedAt: new Date().toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Asia/Jakarta',
    }),
  };
}
