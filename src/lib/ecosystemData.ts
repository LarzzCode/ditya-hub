import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { ScheduleDataset, ShiftCode } from './shiftEngine';
import {
  evaluateSubscriptionItems,
  normalizeSafeToSpendConfig,
  resolveCategoryMatch,
  resolveWalletMatch,
  type FinanceCategoryOption,
  type FinanceCategoryRuleOption,
  type FinanceSubscriptionItem,
  type FinanceWalletOption,
  type QuickTxType,
  type SafeToSpendConfig,
} from './quickFinanceEngine';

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

export interface FinanceDailyTransactionItem {
  id: string;
  type: 'income' | 'expense';
  amount: number;
  category: string;
  wallet: string;
  description: string;
  createdAt: string;
  timeWib?: string;
}

export interface FinanceDailyTransferItem {
  id: string;
  amount: number;
  fromWallet: string;
  toWallet: string;
  transferDate: string;
  createdAt: string;
  timeWib?: string;
}

export interface FinanceDailyBucket {
  dateIso: string;
  todayIncome: number;
  todayExpense: number;
  transactions: FinanceDailyTransactionItem[];
  transfers: FinanceDailyTransferItem[];
}

export interface FinanceLiveSummary {
  userEmail: string;
  totalBalance: number;
  todayExpense: number;
  walletCount: number;
  fetchedAt: string;
  todayIso?: string;
  todayIncome?: number;
  todayTransactions?: FinanceDailyTransactionItem[];
  todayTransfers?: FinanceDailyTransferItem[];
  recentDays?: FinanceDailyBucket[];
  wallets?: FinanceWalletOption[];
  categories?: FinanceCategoryOption[];
  categoryRules?: FinanceCategoryRuleOption[];
  last31DaysExpenseByDate?: Record<string, number>;
  subscriptions?: FinanceSubscriptionItem[];
  unpaidBillsTotal?: number;
}

export async function syncDailyFinanceSnapshotToWorker(
  summary: FinanceLiveSummary
): Promise<void> {
  if (!summary.todayIso || typeof fetch !== 'function') return;
  try {
    const payloadJson = JSON.stringify({
      dateIso: summary.todayIso,
      totalBalance: summary.totalBalance,
      todayIncome: summary.todayIncome ?? 0,
      todayExpense: summary.todayExpense ?? 0,
      transactions: Array.isArray(summary.todayTransactions)
        ? summary.todayTransactions.slice(0, 80)
        : [],
      transfers: Array.isArray(summary.todayTransfers)
        ? summary.todayTransfers.slice(0, 40)
        : [],
      recentDays: Array.isArray(summary.recentDays)
        ? summary.recentDays.slice(0, 7)
        : undefined,
      subscriptions: Array.isArray(summary.subscriptions)
        ? summary.subscriptions.slice(0, 40)
        : undefined,
    });
    const sigKey = 'ditya-hub-fin-sync-sig-v1';
    if (typeof sessionStorage !== 'undefined') {
      try {
        const rawPrev = sessionStorage.getItem(sigKey);
        if (rawPrev) {
          const prev = JSON.parse(rawPrev) as { sig?: string; ts?: number };
          if (
            prev?.sig === payloadJson &&
            typeof prev.ts === 'number' &&
            Date.now() - prev.ts < 10 * 60 * 1000
          ) {
            return;
          }
        }
      } catch {
        // Proceed with sync if sessionStorage unreadable
      }
    }
    const res = await fetch('/api/finance-daily-sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      cache: 'no-store',
      body: payloadJson,
    });
    if (res.ok && typeof sessionStorage !== 'undefined') {
      try {
        sessionStorage.setItem(sigKey, JSON.stringify({ sig: payloadJson, ts: Date.now() }));
      } catch {
        // Ignore storage write error
      }
    }
  } catch {
    // Silent fallback when offline or worker unreachable
  }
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
  id?: string | number | null;
  amount: number | string | null;
  category_id?: number | string | null;
  wallet_id: string | number | null;
  transaction_date: string | null;
  description?: string | null;
  created_at: string | null;
  tags?: string[] | null;
  categories: { name?: string; type?: string } | { name?: string; type?: string }[] | null;
  wallets?: { name?: string } | { name?: string }[] | null;
}

interface RawWalletRow {
  id: string | number;
  name?: string | null;
  saldo_awal?: number | string | null;
}

interface RawTransferRow {
  id?: string | number | null;
  amount: number | string | null;
  from_wallet_id: string | number | null;
  to_wallet_id: string | number | null;
  transfer_date: string | null;
  created_at: string | null;
}

function extractLarFinanceTimeTag(tags?: string[] | null): string {
  if (!Array.isArray(tags)) return '';
  const hit = tags.find((tag) => String(tag || '').toLowerCase().startsWith('time:'));
  if (!hit) return '';
  const raw = String(hit).slice('time:'.length).trim();
  const match = raw.match(/^([01]?\d|2[0-3])[:.]([0-5]\d)(?:[:.][0-5]\d)?$/);
  if (!match) return '';
  return `${match[1].padStart(2, '0')}:${match[2]} WIB`;
}

function shiftIsoDateUtc(isoDate: string, deltaDays: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + deltaDays)).toISOString().slice(0, 10);
}

function dedupeById<T extends { id?: string | number | null }>(rows: T[]): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const row of rows) {
    if (row.id === null || row.id === undefined) {
      out.push(row);
      continue;
    }
    const key = String(row.id);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(row);
  }
  return out;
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

function getTxCategoryName(row: RawTxRow): string {
  const catRel = Array.isArray(row.categories) ? row.categories[0] : row.categories;
  return (catRel?.name || '').trim() || (catRel?.type === 'income' ? 'Pemasukan' : 'Pengeluaran');
}

function getTxWalletName(row: RawTxRow): string {
  const walletRel = Array.isArray(row.wallets) ? row.wallets[0] : row.wallets;
  return (walletRel?.name || '').trim();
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

  const [txRes, walletRes, transferRes, adjustmentRes, catRes, ruleRes, subRes] = await Promise.all([
    fetchAllRows<RawTxRow>(() =>
      client
        .from('transactions')
        .select('id, amount, category_id, wallet_id, transaction_date, description, created_at, tags, categories(name, type), wallets(name)')
        .eq('user_id', user.id)
        .order('transaction_date', { ascending: false })
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
    ),
    client
      .from('wallets')
      .select('id, name, saldo_awal')
      .eq('user_id', user.id),
    fetchAllRows<RawTransferRow>(() =>
      client
        .from('transfers')
        .select('id, amount, from_wallet_id, to_wallet_id, transfer_date, created_at')
        .eq('user_id', user.id)
        .order('transfer_date', { ascending: false })
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
    ),
    client
      .from('wallet_adjustments')
      .select('wallet_id, adjustment_date, actual_balance, created_at')
      .eq('user_id', user.id),
    client
      .from('categories')
      .select('id, name, type, icon')
      .or(`user_id.is.null,user_id.eq.${user.id}`)
      .order('name', { ascending: true }),
    client
      .from('category_rules')
      .select('transaction_type, match_operator, match_value, category_id, wallet_id, priority, is_active')
      .eq('user_id', user.id)
      .eq('is_active', true)
      .order('priority', { ascending: true }),
    client
      .from('subscriptions')
      .select('id, name, amount, category_id, payment_method, due_date, categories(name)')
      .eq('user_id', user.id)
      .order('due_date', { ascending: true }),
  ]);

  if (txRes.error) {
    throw new Error(`Gagal membaca transaksi Lar Finance: ${txRes.error.message}`);
  }

  const transactions = dedupeById(txRes.data || []);
  const wallets = (walletRes.data || []) as RawWalletRow[];
  const walletNameById = new Map(
    wallets.map((w) => [String(w.id), String(w.name || '').trim() || 'Dompet'])
  );
  const transfers = transferRes.error ? [] : dedupeById(transferRes.data || []);
  const adjustments = (adjustmentRes.error ? [] : adjustmentRes.data || []) as RawAdjustmentRow[];
  const categories: FinanceCategoryOption[] = (catRes.error ? [] : catRes.data || [])
    .filter((c: { id?: number | string; name?: string; type?: string }) => c && c.id != null && c.name)
    .map((c: { id: number | string; name: string; type?: string; icon?: string | null }) => ({
      id: Number(c.id),
      name: String(c.name).trim(),
      type: c.type === 'income' ? 'income' : 'expense',
      ...(c.icon ? { icon: String(c.icon) } : {}),
    }));
  const categoryRules: FinanceCategoryRuleOption[] = (ruleRes.error ? [] : ruleRes.data || [])
    .filter((r: { match_value?: string; category_id?: number | string | null }) => r && r.match_value && r.category_id != null)
    .map((r: {
      transaction_type?: string;
      match_operator?: string;
      match_value: string;
      category_id: number | string;
      wallet_id?: string | number | null;
      priority?: number | null;
    }) => ({
      transactionType: r.transaction_type === 'income' ? 'income' : 'expense',
      matchOperator:
        r.match_operator === 'equals' || r.match_operator === 'starts_with'
          ? r.match_operator
          : 'contains',
      matchValue: String(r.match_value).trim(),
      categoryId: Number(r.category_id),
      walletId: r.wallet_id != null ? String(r.wallet_id) : null,
      priority: Number.isFinite(Number(r.priority)) ? Number(r.priority) : 100,
    }));

  const recentDateSet = new Set<string>();
  const recentDateList: string[] = [];
  for (let delta = -6; delta <= 0; delta += 1) {
    const dIso = shiftIsoDateUtc(todayIso, delta);
    recentDateSet.add(dIso);
    recentDateList.push(dIso);
  }
  const bucketMap = new Map<string, FinanceDailyBucket>();
  for (const dIso of recentDateList) {
    bucketMap.set(dIso, {
      dateIso: dIso,
      todayIncome: 0,
      todayExpense: 0,
      transactions: [],
      transfers: [],
    });
  }

  const expense31CutoffIso = shiftIsoDateUtc(todayIso, -31);
  const last31DaysExpenseByDate: Record<string, number> = {};

  let todayIncome = 0;
  let todayExpense = 0;
  let lifetimeIncome = 0;
  let lifetimeExpense = 0;
  const todayTransactions: FinanceDailyTransactionItem[] = [];

  for (const row of transactions) {
    const amount = Number(row.amount || 0);
    const txType = getTxType(row) === 'income' ? 'income' : 'expense';
    if (txType === 'income') {
      lifetimeIncome += amount;
      if (row.transaction_date === todayIso) {
        todayIncome += amount;
      }
    } else {
      lifetimeExpense += amount;
      if (row.transaction_date === todayIso) {
        todayExpense += amount;
      }
      if (
        row.transaction_date &&
        row.transaction_date >= expense31CutoffIso &&
        row.transaction_date <= todayIso &&
        amount > 0
      ) {
        last31DaysExpenseByDate[row.transaction_date] =
          (last31DaysExpenseByDate[row.transaction_date] || 0) + amount;
      }
    }
    if (row.transaction_date && recentDateSet.has(row.transaction_date)) {
      const timeTagWib = extractLarFinanceTimeTag(row.tags);
      const item: FinanceDailyTransactionItem = {
        id: String(row.id ?? `${row.created_at || ''}_${amount}_${todayTransactions.length}`),
        type: txType,
        amount,
        category: getTxCategoryName(row),
        wallet: getTxWalletName(row) || (row.wallet_id != null ? walletNameById.get(String(row.wallet_id)) || '' : ''),
        description: String(row.description || '').trim(),
        createdAt: String(row.created_at || ''),
        ...(timeTagWib ? { timeWib: timeTagWib } : {}),
      };
      const bucket = bucketMap.get(row.transaction_date);
      if (bucket) {
        if (txType === 'income') bucket.todayIncome += amount;
        else bucket.todayExpense += amount;
        bucket.transactions.push(item);
      }
      if (row.transaction_date === todayIso) {
        todayTransactions.push(item);
      }
    }
  }

  for (const tr of transfers) {
    const dIso = tr.transfer_date || '';
    if (!dIso || !recentDateSet.has(dIso)) continue;
    const amount = Number(tr.amount || 0);
    if (!Number.isFinite(amount) || amount <= 0) continue;
    const bucket = bucketMap.get(dIso);
    if (bucket) {
      bucket.transfers.push({
        id: String(tr.id ?? `tr_${tr.created_at || ''}_${amount}_${bucket.transfers.length}`),
        amount,
        fromWallet: tr.from_wallet_id != null ? walletNameById.get(String(tr.from_wallet_id)) || 'Dompet' : 'Dompet',
        toWallet: tr.to_wallet_id != null ? walletNameById.get(String(tr.to_wallet_id)) || 'Dompet' : 'Dompet',
        transferDate: dIso,
        createdAt: String(tr.created_at || ''),
      });
    }
  }

  for (const bucket of bucketMap.values()) {
    bucket.transactions.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    bucket.transfers.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }
  todayTransactions.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const todayTransfers = bucketMap.get(todayIso)?.transfers || [];
  const recentDays = recentDateList.map((dIso) => bucketMap.get(dIso)!).filter(Boolean);

  let totalBalance = lifetimeIncome - lifetimeExpense;
  const walletOptions: FinanceWalletOption[] = [];

  if (wallets.length > 0) {
    const walletIds = new Set(wallets.map((w) => String(w.id)));
    let walletsTotal = 0;

    for (const wallet of wallets) {
      const wid = String(wallet.id);
      const walletName = String(wallet.name || '').trim() || 'Dompet';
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
      let walletBal = 0;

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

        walletBal =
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
        walletBal = startBal + wIncome - wExpense + wIn - wOut;
        walletsTotal += walletBal;
      }

      walletOptions.push({
        id: wid,
        name: walletName,
        balance: walletBal,
      });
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

  const currentMonthPrefix = todayIso.slice(0, 7);
  const currentMonthTxs = transactions.filter((tx) =>
    String(tx.transaction_date || '').startsWith(currentMonthPrefix)
  );
  const rawSubs = (subRes.error ? [] : subRes.data || []) as Array<{
    id: number | string;
    name?: string | null;
    amount?: number | string | null;
    due_date?: number | string | null;
    category_id?: number | string | null;
    payment_method?: string | null;
    categories?: { name?: string | null } | { name?: string | null }[] | null;
  }>;
  const billsEval = evaluateSubscriptionItems(rawSubs, currentMonthTxs, todayIso);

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
    todayIso,
    todayIncome,
    todayTransactions,
    todayTransfers,
    recentDays,
    wallets: walletOptions,
    categories,
    categoryRules,
    last31DaysExpenseByDate,
    subscriptions: billsEval.subscriptions,
    unpaidBillsTotal: billsEval.unpaidBillsTotal,
  };
}

export type CloudSyncStatus =
  | 'idle'
  | 'syncing'
  | 'synced'
  | 'needs_login'
  | 'table_missing'
  | 'error';

export type QuranChecksMap = Record<string, Record<string, boolean>>;
export type RhythmChecksMap = Record<string, boolean>;

export interface DityaHubCloudState {
  quranChecks: QuranChecksMap;
  rhythmChecks: RhythmChecksMap;
  customSchedule: ScheduleDataset | null;
  remindersEnabled: boolean;
  updatedAt: string;
}

export const DITYA_HUB_SYNC_SQL = `create table if not exists public.ditya_hub_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  quran_checks jsonb not null default '{}'::jsonb,
  rhythm_checks jsonb not null default '{}'::jsonb,
  custom_schedule jsonb,
  reminders_enabled boolean not null default false,
  updated_at timestamptz not null default now()
);

alter table public.ditya_hub_state add column if not exists custom_schedule jsonb;
alter table public.ditya_hub_state add column if not exists reminders_enabled boolean not null default false;

alter table public.ditya_hub_state enable row level security;

drop policy if exists "Users can read own Ditya Hub state" on public.ditya_hub_state;
create policy "Users can read own Ditya Hub state"
on public.ditya_hub_state
for select
to authenticated
using ((select auth.uid()) = user_id);

drop policy if exists "Users can insert own Ditya Hub state" on public.ditya_hub_state;
create policy "Users can insert own Ditya Hub state"
on public.ditya_hub_state
for insert
to authenticated
with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update own Ditya Hub state" on public.ditya_hub_state;
create policy "Users can update own Ditya Hub state"
on public.ditya_hub_state
for update
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);`;

function isMissingSyncTableError(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  if (err.code === '42P01' || err.code === 'PGRST205') return true;
  const msg = (err.message || '').toLowerCase();
  return (
    msg.includes('ditya_hub_state') &&
    (msg.includes('does not exist') || msg.includes('schema cache') || msg.includes('not found'))
  );
}

export function mergeQuranChecks(
  local: QuranChecksMap,
  remote: QuranChecksMap | null | undefined
): QuranChecksMap {
  if (!remote || typeof remote !== 'object') return local;
  const merged: QuranChecksMap = { ...local };
  for (const [dateKey, dayVal] of Object.entries(remote)) {
    if (!dayVal || typeof dayVal !== 'object') continue;
    const localDay = merged[dateKey] || {};
    const combined: Record<string, boolean> = { ...localDay };
    for (const [routineId, checked] of Object.entries(dayVal)) {
      combined[routineId] = Boolean(localDay[routineId]) || Boolean(checked);
    }
    merged[dateKey] = combined;
  }
  return merged;
}

export function mergeRhythmChecks(
  local: RhythmChecksMap,
  remote: RhythmChecksMap | null | undefined
): RhythmChecksMap {
  if (!remote || typeof remote !== 'object') return local;
  const merged: RhythmChecksMap = { ...local };
  for (const [key, val] of Object.entries(remote)) {
    merged[key] = Boolean(local[key]) || Boolean(val);
  }
  return merged;
}

export async function fetchDityaHubCloudState(client: SupabaseClient): Promise<{
  status: CloudSyncStatus;
  data: DityaHubCloudState | null;
  errorMessage?: string;
}> {
  const {
    data: { session },
    error: sessionErr,
  } = await client.auth.getSession();

  if (sessionErr) {
    return { status: 'error', data: null, errorMessage: sessionErr.message };
  }
  if (!session?.user) {
    return { status: 'needs_login', data: null };
  }

  const { data, error } = await client
    .from('ditya_hub_state')
    .select('quran_checks, rhythm_checks, custom_schedule, reminders_enabled, updated_at')
    .eq('user_id', session.user.id)
    .maybeSingle();

  if (error) {
    if (isMissingSyncTableError(error)) {
      return { status: 'table_missing', data: null };
    }
    return { status: 'error', data: null, errorMessage: error.message };
  }

  if (!data) {
    return {
      status: 'synced',
      data: {
        quranChecks: {},
        rhythmChecks: {},
        customSchedule: null,
        remindersEnabled: false,
        updatedAt: '',
      },
    };
  }

  const rawSchedule = data.custom_schedule as ScheduleDataset | null;
  const validSchedule =
    rawSchedule && Array.isArray(rawSchedule.dates) && Array.isArray(rawSchedule.people)
      ? rawSchedule
      : null;

  return {
    status: 'synced',
    data: {
      quranChecks: (data.quran_checks as QuranChecksMap) || {},
      rhythmChecks: (data.rhythm_checks as RhythmChecksMap) || {},
      customSchedule: validSchedule,
      remindersEnabled: Boolean(data.reminders_enabled),
      updatedAt: String(data.updated_at || ''),
    },
  };
}

export async function upsertDityaHubCloudState(
  client: SupabaseClient,
  payload: {
    quranChecks: QuranChecksMap;
    rhythmChecks: RhythmChecksMap;
    customSchedule: ScheduleDataset | null;
    remindersEnabled: boolean;
  }
): Promise<{ status: CloudSyncStatus; updatedAt?: string; errorMessage?: string }> {
  const {
    data: { session },
    error: sessionErr,
  } = await client.auth.getSession();

  if (sessionErr) {
    return { status: 'error', errorMessage: sessionErr.message };
  }
  if (!session?.user) {
    return { status: 'needs_login' };
  }

  const updatedAt = new Date().toISOString();
  const { error } = await client.from('ditya_hub_state').upsert(
    {
      user_id: session.user.id,
      quran_checks: payload.quranChecks,
      rhythm_checks: payload.rhythmChecks,
      custom_schedule: payload.customSchedule,
      reminders_enabled: payload.remindersEnabled,
      updated_at: updatedAt,
    },
    { onConflict: 'user_id' }
  );

  if (error) {
    if (isMissingSyncTableError(error)) {
      return { status: 'table_missing' };
    }
    return { status: 'error', errorMessage: error.message };
  }

  return { status: 'synced', updatedAt };
}

export const QURAN_SYNC_API_URL = '/api/quran-sync';

export async function fetchSharedQuranChecks(): Promise<QuranChecksMap | null> {
  if (typeof fetch !== 'function') return null;
  try {
    const res = await fetch(QURAN_SYNC_API_URL, {
      method: 'GET',
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { checks?: QuranChecksMap };
    if (data && data.checks && typeof data.checks === 'object') {
      return data.checks;
    }
  } catch {
    // Offline or worker API unavailable
  }
  return null;
}

export async function postSharedQuranToggle(
  dateIso: string,
  routineId: QuranRoutineItem['id'],
  completed: boolean
): Promise<QuranChecksMap | null> {
  if (typeof fetch !== 'function') return null;
  try {
    const res = await fetch(QURAN_SYNC_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      cache: 'no-store',
      body: JSON.stringify({
        mode: 'set',
        date: dateIso,
        routineId,
        completed,
      }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { checks?: QuranChecksMap };
    if (data && data.checks && typeof data.checks === 'object') {
      return data.checks;
    }
  } catch {
    // Keep optimistic local toggle when offline
  }
  return null;
}

export async function postSharedQuranMerge(
  checks: QuranChecksMap
): Promise<QuranChecksMap | null> {
  if (typeof fetch !== 'function') return null;
  try {
    const res = await fetch(QURAN_SYNC_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      cache: 'no-store',
      body: JSON.stringify({
        mode: 'merge',
        checks,
      }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { checks?: QuranChecksMap };
    if (data && data.checks && typeof data.checks === 'object') {
      return data.checks;
    }
  } catch {
    // Offline or worker API unavailable
  }
  return null;
}

export const DITYA_DROP_API_URL = '/api/drop';
export const DITYA_DROP_FILE_API_URL = '/api/drop-file';

export type DropTtlMode = '24h' | '3d' | 'pinned';
export type DropFileCategory = 'image' | 'pdf' | 'spreadsheet' | 'document' | 'archive';

export interface DityaDropItem {
  id: string;
  label: string;
  content: string;
  createdAt: string;
  expiresAt: number;
  source?: 'web' | 'telegram';
  ttlMode?: DropTtlMode;
  pinned?: boolean;
  hasImage?: boolean;
  imageName?: string;
  imageMime?: string;
  imageSize?: number;
  imageUrl?: string;
  hasFile?: boolean;
  fileCategory?: DropFileCategory;
  fileName?: string;
  fileMime?: string;
  fileSize?: number;
  fileUrl?: string;
}

export interface DropImageAttachment {
  dataUrl: string;
  name: string;
  mime: string;
}

export function extractFirstHttpUrl(text: string): string | null {
  const match = text.match(/https?:\/\/[^\s<>"'`]+/i);
  return match ? match[0] : null;
}

/**
 * Safely parses a Fetch JSON response and throws a clear Indonesian error
 * when a server or static preview responds with HTML instead of JSON.
 */
export async function parseJsonResponseSafe<T>(
  res: Response,
  fallbackMessage: string
): Promise<T> {
  const contentType = res.headers.get('content-type') || '';
  const text = await res.text();
  if (!text.trim()) {
    if (!res.ok) throw new Error(`${fallbackMessage} (${res.status}).`);
    return {} as T;
  }
  const looksLikeHtml = /^\s*<!doctype|^\s*<html/i.test(text);
  if (looksLikeHtml || (contentType && !contentType.toLowerCase().includes('json'))) {
    throw new Error(`${fallbackMessage} (layanan API sedang offline atau mengembalikan HTML).`);
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error(`${fallbackMessage} (respons server tidak valid).`);
  }
}

export async function fetchDropItems(): Promise<DityaDropItem[]> {
  const res = await fetch(DITYA_DROP_API_URL, {
    method: 'GET',
    cache: 'no-store',
  });
  const data = await parseJsonResponseSafe<{ items?: DityaDropItem[]; error?: string }>(
    res,
    'Gagal memuat Ditya Drop'
  );
  if (!res.ok) {
    throw new Error(data?.error || `Gagal memuat Ditya Drop (status ${res.status}).`);
  }
  return Array.isArray(data?.items) ? data.items : [];
}

export async function createDropItem(
  content: string,
  label = '',
  image?: DropImageAttachment | null,
  ttlMode: DropTtlMode = '24h'
): Promise<DityaDropItem[]> {
  const res = await fetch(DITYA_DROP_API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    cache: 'no-store',
    body: JSON.stringify({
      content,
      label,
      ttlMode,
      ...(image
        ? {
            imageDataUrl: image.dataUrl,
            imageName: image.name,
            imageMime: image.mime,
          }
        : {}),
    }),
  });
  const data = await parseJsonResponseSafe<{ items?: DityaDropItem[]; error?: string }>(
    res,
    'Gagal menyimpan item ke Ditya Drop'
  );
  if (!res.ok) {
    throw new Error(data?.error || `Gagal menyimpan item ke Ditya Drop (${res.status}).`);
  }
  return Array.isArray(data?.items) ? data.items : [];
}

export function uploadDropBinaryFile(input: {
  file: Blob;
  fileName: string;
  mime: string;
  label?: string;
  note?: string;
  ttlMode: DropTtlMode;
  onProgress?: (loaded: number, total: number) => void;
}): Promise<DityaDropItem[]> {
  return new Promise((resolve, reject) => {
    const params = new URLSearchParams({
      name: input.fileName,
      ttl: input.ttlMode,
      ...(input.label?.trim() ? { label: input.label.trim().slice(0, 60) } : {}),
      ...(input.note?.trim() ? { note: input.note.trim().slice(0, 4000) } : {}),
    });
    const url = `${DITYA_DROP_FILE_API_URL}?${params.toString()}`;
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url, true);
    xhr.setRequestHeader('Content-Type', input.mime || 'application/octet-stream');

    xhr.upload.onprogress = (ev) => {
      if (input.onProgress && ev.lengthComputable && ev.total > 0) {
        input.onProgress(ev.loaded, ev.total);
      }
    };

    xhr.onload = () => {
      let data: { items?: DityaDropItem[]; error?: string } = {};
      try {
        data = JSON.parse(xhr.responseText || '{}') as {
          items?: DityaDropItem[];
          error?: string;
        };
      } catch {
        data = {};
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(Array.isArray(data.items) ? data.items : []);
      } else {
        reject(new Error(data?.error || `Gagal mengunggah file (${xhr.status}).`));
      }
    };

    xhr.onerror = () => {
      reject(new Error('Koneksi terputus saat mengunggah file ke Ditya AirDrop Pro.'));
    };

    xhr.send(input.file);
  });
}

export async function togglePinDropItem(
  id: string,
  pinned: boolean,
  ttlMode: DropTtlMode = pinned ? 'pinned' : '24h'
): Promise<DityaDropItem[]> {
  const res = await fetch(DITYA_DROP_API_URL, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    cache: 'no-store',
    body: JSON.stringify({ id, pinned, ttlMode }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    items?: DityaDropItem[];
    error?: string;
  };
  if (!res.ok) {
    throw new Error(data?.error || `Gagal mengubah status pin item (${res.status}).`);
  }
  return Array.isArray(data?.items) ? data.items : [];
}

export async function deleteDropItem(id: string): Promise<DityaDropItem[]> {
  const res = await fetch(`${DITYA_DROP_API_URL}?id=${encodeURIComponent(id)}`, {
    method: 'DELETE',
    cache: 'no-store',
  });
  const data = await parseJsonResponseSafe<{ items?: DityaDropItem[]; error?: string }>(
    res,
    'Gagal menghapus item'
  );
  if (!res.ok) {
    throw new Error(data?.error || `Gagal menghapus item (${res.status}).`);
  }
  return Array.isArray(data?.items) ? data.items : [];
}

export async function clearTemporaryDropItems(): Promise<DityaDropItem[]> {
  const res = await fetch(`${DITYA_DROP_API_URL}?unpinned=1`, {
    method: 'DELETE',
    cache: 'no-store',
  });
  const data = await parseJsonResponseSafe<{ items?: DityaDropItem[]; error?: string }>(
    res,
    'Gagal membersihkan file sementara'
  );
  if (!res.ok) {
    throw new Error(data?.error || `Gagal membersihkan file sementara (${res.status}).`);
  }
  return Array.isArray(data?.items) ? data.items : [];
}

export async function clearAllDropItems(): Promise<DityaDropItem[]> {
  const res = await fetch(`${DITYA_DROP_API_URL}?all=1`, {
    method: 'DELETE',
    cache: 'no-store',
  });
  const data = await parseJsonResponseSafe<{ items?: DityaDropItem[]; error?: string }>(
    res,
    'Gagal membersihkan Ditya Drop'
  );
  if (!res.ok) {
    throw new Error(data?.error || `Gagal membersihkan Ditya Drop (${res.status}).`);
  }
  return Array.isArray(data?.items) ? data.items : [];
}

export const DITYA_SHORTCUTS_API_URL = '/api/shortcuts';
export const DITYA_TELEGRAM_API_URL = '/api/telegram-briefing';

export type QuickLinkCategory = 'Kerja' | 'Kuliah' | 'Bisnis' | 'Lainnya';

export interface QuickLinkItem {
  id: string;
  title: string;
  url: string;
  category: QuickLinkCategory;
}

export async function fetchQuickLinks(): Promise<QuickLinkItem[]> {
  const res = await fetch(DITYA_SHORTCUTS_API_URL, {
    method: 'GET',
    cache: 'no-store',
  });
  const data = await parseJsonResponseSafe<{ items?: QuickLinkItem[]; error?: string }>(
    res,
    'Gagal memuat pintasan'
  );
  if (!res.ok) {
    throw new Error(data?.error || `Gagal memuat pintasan (${res.status}).`);
  }
  return Array.isArray(data?.items) ? data.items : [];
}

export async function createQuickLink(input: {
  title: string;
  url: string;
  category: QuickLinkCategory;
}): Promise<QuickLinkItem[]> {
  const res = await fetch(DITYA_SHORTCUTS_API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    cache: 'no-store',
    body: JSON.stringify(input),
  });
  const data = await parseJsonResponseSafe<{ items?: QuickLinkItem[]; error?: string }>(
    res,
    'Gagal menyimpan pintasan'
  );
  if (!res.ok) {
    throw new Error(data?.error || `Gagal menyimpan pintasan (${res.status}).`);
  }
  return Array.isArray(data?.items) ? data.items : [];
}

export async function deleteQuickLink(id: string): Promise<QuickLinkItem[]> {
  const res = await fetch(`${DITYA_SHORTCUTS_API_URL}?id=${encodeURIComponent(id)}`, {
    method: 'DELETE',
    cache: 'no-store',
  });
  const data = await parseJsonResponseSafe<{ items?: QuickLinkItem[]; error?: string }>(
    res,
    'Gagal menghapus pintasan'
  );
  if (!res.ok) {
    throw new Error(data?.error || `Gagal menghapus pintasan (${res.status}).`);
  }
  return Array.isArray(data?.items) ? data.items : [];
}

export async function triggerTelegramBriefing(
  mode: 'morning' | 'evening' | 'auto' | 'finance_recap' | 'weekly_wrapped' = 'auto'
): Promise<{ ok: boolean; mode: string; preview: string }> {
  const res = await fetch(DITYA_TELEGRAM_API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    cache: 'no-store',
    body: JSON.stringify({ mode }),
  });
  const data = await parseJsonResponseSafe<{
    ok?: boolean;
    mode?: string;
    preview?: string;
    error?: string;
  }>(res, 'Gagal mengirim briefing Telegram');
  if (!res.ok || !data?.ok) {
    throw new Error(data?.error || `Gagal mengirim briefing Telegram (${res.status}).`);
  }
  return {
    ok: true,
    mode: data.mode || mode,
    preview: data.preview || '',
  };
}

export const DITYA_HANDOFF_API_URL = '/api/handoff';

export type HandoffDevice = 'HP' | 'Laptop';
export type HandoffStatus = 'unread' | 'done';

export interface HandoffItem {
  id: string;
  url: string;
  title: string;
  note: string;
  fromDevice: HandoffDevice;
  status: HandoffStatus;
  createdAt: string;
}

export function detectCurrentDeviceType(): HandoffDevice {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return 'Laptop';
  const ua = navigator.userAgent || '';
  if (/Android|iPhone|iPad|iPod|Mobile/i.test(ua)) return 'HP';
  if (window.innerWidth > 0 && window.innerWidth < 768) return 'HP';
  return 'Laptop';
}

export async function fetchHandoffItems(): Promise<HandoffItem[]> {
  const res = await fetch(DITYA_HANDOFF_API_URL, {
    method: 'GET',
    cache: 'no-store',
  });
  const data = await parseJsonResponseSafe<{ items?: HandoffItem[]; error?: string }>(
    res,
    'Gagal memuat antrean Handoff'
  );
  if (!res.ok) {
    throw new Error(data?.error || `Gagal memuat antrean Handoff (${res.status}).`);
  }
  return Array.isArray(data?.items) ? data.items : [];
}

export async function createHandoffItem(input: {
  url: string;
  title?: string;
  note?: string;
  fromDevice: HandoffDevice;
}): Promise<HandoffItem[]> {
  const res = await fetch(DITYA_HANDOFF_API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    cache: 'no-store',
    body: JSON.stringify(input),
  });
  const data = await parseJsonResponseSafe<{ items?: HandoffItem[]; error?: string }>(
    res,
    'Gagal mengirim ke antrean Handoff'
  );
  if (!res.ok) {
    throw new Error(data?.error || `Gagal mengirim ke antrean Handoff (${res.status}).`);
  }
  return Array.isArray(data?.items) ? data.items : [];
}

export async function toggleHandoffItemStatus(
  id: string,
  status: HandoffStatus
): Promise<HandoffItem[]> {
  const res = await fetch(DITYA_HANDOFF_API_URL, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    cache: 'no-store',
    body: JSON.stringify({ id, status }),
  });
  const data = await parseJsonResponseSafe<{ items?: HandoffItem[]; error?: string }>(
    res,
    'Gagal memperbarui status Handoff'
  );
  if (!res.ok) {
    throw new Error(data?.error || `Gagal memperbarui status Handoff (${res.status}).`);
  }
  return Array.isArray(data?.items) ? data.items : [];
}

export async function deleteHandoffItem(id: string): Promise<HandoffItem[]> {
  const res = await fetch(`${DITYA_HANDOFF_API_URL}?id=${encodeURIComponent(id)}`, {
    method: 'DELETE',
    cache: 'no-store',
  });
  const data = await parseJsonResponseSafe<{ items?: HandoffItem[]; error?: string }>(
    res,
    'Gagal menghapus item Handoff'
  );
  if (!res.ok) {
    throw new Error(data?.error || `Gagal menghapus item Handoff (${res.status}).`);
  }
  return Array.isArray(data?.items) ? data.items : [];
}

export async function clearDoneHandoffItems(): Promise<HandoffItem[]> {
  const res = await fetch(`${DITYA_HANDOFF_API_URL}?done=1`, {
    method: 'DELETE',
    cache: 'no-store',
  });
  const data = await parseJsonResponseSafe<{ items?: HandoffItem[]; error?: string }>(
    res,
    'Gagal membersihkan antrean selesai'
  );
  if (!res.ok) {
    throw new Error(data?.error || `Gagal membersihkan antrean selesai (${res.status}).`);
  }
  return Array.isArray(data?.items) ? data.items : [];
}

export const DITYA_UPTIME_API_URL = '/api/uptime';

export interface UptimeSample {
  t: string;
  ok: boolean;
  status: number;
  ms: number;
  error?: string;
}

export interface UptimeMonitorItem {
  id: string;
  name: string;
  url: string;
  latest: UptimeSample | null;
  uptimePct: number | null;
  avgMs: number | null;
  samples: UptimeSample[];
}

export async function fetchUptimeStatus(): Promise<{
  items: UptimeMonitorItem[];
  lastCheckedAt: string;
}> {
  const res = await fetch(DITYA_UPTIME_API_URL, {
    method: 'GET',
    cache: 'no-store',
  });
  const data = await parseJsonResponseSafe<{
    items?: UptimeMonitorItem[];
    lastCheckedAt?: string;
    error?: string;
  }>(res, 'Gagal memuat status monitor web');
  if (!res.ok) {
    throw new Error(data?.error || `Gagal memuat status monitor web (${res.status}).`);
  }
  return {
    items: Array.isArray(data?.items) ? data.items : [],
    lastCheckedAt: typeof data?.lastCheckedAt === 'string' ? data.lastCheckedAt : '',
  };
}

export async function triggerUptimeCheck(): Promise<{
  items: UptimeMonitorItem[];
  lastCheckedAt: string;
}> {
  const res = await fetch(DITYA_UPTIME_API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    cache: 'no-store',
    body: JSON.stringify({ action: 'check' }),
  });
  const data = await parseJsonResponseSafe<{
    items?: UptimeMonitorItem[];
    lastCheckedAt?: string;
    error?: string;
  }>(res, 'Gagal menjalankan cek website');
  if (!res.ok) {
    throw new Error(data?.error || `Gagal menjalankan cek website (${res.status}).`);
  }
  return {
    items: Array.isArray(data?.items) ? data.items : [],
    lastCheckedAt: typeof data?.lastCheckedAt === 'string' ? data.lastCheckedAt : '',
  };
}

export async function addUptimeTarget(input: {
  name: string;
  url: string;
}): Promise<{ items: UptimeMonitorItem[]; lastCheckedAt: string }> {
  const res = await fetch(DITYA_UPTIME_API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    cache: 'no-store',
    body: JSON.stringify(input),
  });
  const data = await parseJsonResponseSafe<{
    items?: UptimeMonitorItem[];
    lastCheckedAt?: string;
    error?: string;
  }>(res, 'Gagal menambah monitor website');
  if (!res.ok) {
    throw new Error(data?.error || `Gagal menambah monitor website (${res.status}).`);
  }
  return {
    items: Array.isArray(data?.items) ? data.items : [],
    lastCheckedAt: typeof data?.lastCheckedAt === 'string' ? data.lastCheckedAt : '',
  };
}

export async function deleteUptimeTarget(id: string): Promise<UptimeMonitorItem[]> {
  const res = await fetch(`${DITYA_UPTIME_API_URL}?id=${encodeURIComponent(id)}`, {
    method: 'DELETE',
    cache: 'no-store',
  });
  const data = await parseJsonResponseSafe<{ items?: UptimeMonitorItem[]; error?: string }>(
    res,
    'Gagal menghapus monitor website'
  );
  if (!res.ok) {
    throw new Error(data?.error || `Gagal menghapus monitor website (${res.status}).`);
  }
  return Array.isArray(data?.items) ? data.items : [];
}

export const DITYA_TELEGRAM_WEBHOOK_SETUP_URL = '/api/telegram-webhook/setup';

export interface TelegramBotCommandItem {
  command: string;
  description: string;
}

export interface TelegramWebhookStatus {
  configured: boolean;
  active: boolean;
  callbackEnabled?: boolean;
  url: string;
  pendingUpdateCount: number;
  lastErrorMessage: string;
  commands: TelegramBotCommandItem[];
  error?: string;
}

export async function fetchTelegramWebhookStatus(): Promise<TelegramWebhookStatus> {
  const res = await fetch(DITYA_TELEGRAM_WEBHOOK_SETUP_URL, {
    method: 'GET',
    cache: 'no-store',
  });
  const data = (await res.json().catch(() => ({}))) as Partial<TelegramWebhookStatus> & {
    error?: string;
  };
  if (!res.ok) {
    throw new Error(data?.error || `Gagal memuat status webhook Telegram (${res.status}).`);
  }
  return {
    configured: Boolean(data.configured),
    active: Boolean(data.active),
    ...(typeof data.callbackEnabled === 'boolean'
      ? { callbackEnabled: data.callbackEnabled }
      : {}),
    url: typeof data.url === 'string' ? data.url : '',
    pendingUpdateCount: Number(data.pendingUpdateCount || 0),
    lastErrorMessage: typeof data.lastErrorMessage === 'string' ? data.lastErrorMessage : '',
    commands: Array.isArray(data.commands) ? data.commands : [],
    ...(data.error ? { error: data.error } : {}),
  };
}

export async function activateTelegramWebhook(): Promise<{
  ok: boolean;
  active: boolean;
  url: string;
  commandsCount: number;
  commands: TelegramBotCommandItem[];
}> {
  const res = await fetch(DITYA_TELEGRAM_WEBHOOK_SETUP_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    cache: 'no-store',
  });
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    active?: boolean;
    url?: string;
    commandsCount?: number;
    commands?: TelegramBotCommandItem[];
    error?: string;
  };
  if (!res.ok) {
    throw new Error(data?.error || `Gagal mengaktifkan webhook Telegram (${res.status}).`);
  }
  return {
    ok: Boolean(data.ok),
    active: Boolean(data.active),
    url: typeof data.url === 'string' ? data.url : '',
    commandsCount: Number(data.commandsCount || 0),
    commands: Array.isArray(data.commands) ? data.commands : [],
  };
}

export const DITYA_FINANCE_BUDGET_API_URL = '/api/finance-budget-config';
export const DITYA_FINANCE_QUEUE_API_URL = '/api/finance-quick-queue';

export interface CreateFinanceTransactionInput {
  type: QuickTxType;
  amount: number;
  dateIso: string;
  description: string;
  categoryId: number;
  walletId: string;
  walletName: string;
  timeWib?: string;
  sourceTag?: string;
  extraTags?: string[];
}

export interface PendingQuickTransactionItem {
  queueId: string;
  type: QuickTxType;
  amount: number;
  description: string;
  walletHint: string;
  categoryHint: string;
  categoryId?: number | null;
  billId?: number | string | null;
  sourceTag?: string;
  dateIso: string;
  timeWib: string;
  createdAt: string;
}

function normalizeTimeTagHhMm(raw?: string): string {
  const cleaned = String(raw || '').trim();
  const match = cleaned.match(/^([01]?\d|2[0-3])[:.]([0-5]\d)/);
  if (match) {
    return `${match[1].padStart(2, '0')}:${match[2]}`;
  }
  return new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'Asia/Jakarta',
  }).format(new Date());
}

export async function createFinanceTransaction(
  client: SupabaseClient,
  input: CreateFinanceTransactionInput
): Promise<{ id: number | string; createdAt: string }> {
  const {
    data: { session },
    error: sessionErr,
  } = await client.auth.getSession();

  if (sessionErr) throw new Error(sessionErr.message);
  if (!session?.user) {
    throw new Error('Sesi Lar Finance belum aktif. Silakan masuk terlebih dahulu.');
  }

  const roundedAmount = Math.round(Number(input.amount));
  if (!Number.isFinite(roundedAmount) || roundedAmount <= 0) {
    throw new Error('Nominal transaksi harus lebih dari Rp 0.');
  }

  const hhmm = normalizeTimeTagHhMm(input.timeWib);
  const safeDesc =
    (input.description || '').trim().slice(0, 180) ||
    (input.type === 'income' ? 'Pemasukan' : 'Pengeluaran');
  const safeWalletName = (input.walletName || 'Manual').trim() || 'Manual';
  const tags = [
    `time:${hhmm}`,
    (input.sourceTag || 'ditya-hub').trim(),
    ...(Array.isArray(input.extraTags) ? input.extraTags.filter(Boolean) : []),
  ];

  const { data, error } = await client
    .from('transactions')
    .insert({
      user_id: session.user.id,
      amount: roundedAmount,
      transaction_date: input.dateIso,
      description: safeDesc,
      category_id: Number(input.categoryId),
      wallet_id: input.walletId,
      payment_method: safeWalletName,
      tags,
    })
    .select('id, created_at')
    .single();

  if (error) {
    throw new Error(`Gagal menyimpan transaksi ke Lar Finance: ${error.message}`);
  }

  return {
    id: data.id,
    createdAt: String(data.created_at || new Date().toISOString()),
  };
}

export async function deleteFinanceTransactionById(
  client: SupabaseClient,
  txId: number | string
): Promise<void> {
  const {
    data: { session },
    error: sessionErr,
  } = await client.auth.getSession();

  if (sessionErr) throw new Error(sessionErr.message);
  if (!session?.user) {
    throw new Error('Sesi Lar Finance belum aktif.');
  }

  const { error } = await client
    .from('transactions')
    .delete()
    .eq('id', txId)
    .eq('user_id', session.user.id);

  if (error) {
    throw new Error(`Gagal membatalkan transaksi: ${error.message}`);
  }
}

export async function fetchSafeToSpendConfigFromWorker(): Promise<SafeToSpendConfig | null> {
  if (typeof fetch !== 'function') return null;
  try {
    const res = await fetch(DITYA_FINANCE_BUDGET_API_URL, {
      method: 'GET',
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = (await res.json().catch(() => null)) as { config?: unknown } | null;
    if (!data?.config) return null;
    return normalizeSafeToSpendConfig(data.config);
  } catch {
    return null;
  }
}

export async function saveSafeToSpendConfigToWorker(
  config: SafeToSpendConfig
): Promise<SafeToSpendConfig> {
  const normalized = normalizeSafeToSpendConfig(config);
  const res = await fetch(DITYA_FINANCE_BUDGET_API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    cache: 'no-store',
    body: JSON.stringify(normalized),
  });
  const data = (await res.json().catch(() => ({}))) as {
    config?: unknown;
    error?: string;
  };
  if (!res.ok) {
    throw new Error(data?.error || `Gagal menyimpan pengaturan jatah harian (${res.status}).`);
  }
  return normalizeSafeToSpendConfig(data?.config || normalized);
}

export async function fetchPendingQuickTransactions(): Promise<PendingQuickTransactionItem[]> {
  if (typeof fetch !== 'function') return [];
  try {
    const claimRes = await fetch(DITYA_FINANCE_QUEUE_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      cache: 'no-store',
      body: JSON.stringify({ action: 'claim', leaseMs: 45000 }),
    });
    if (claimRes.ok) {
      const claimData = (await claimRes.json().catch(() => null)) as {
        items?: PendingQuickTransactionItem[];
      } | null;
      return Array.isArray(claimData?.items) ? claimData.items : [];
    }
    if (claimRes.status !== 400 && claimRes.status !== 405) {
      return [];
    }
  } catch {
    // Fall through to GET fallback below
  }
  try {
    const res = await fetch(DITYA_FINANCE_QUEUE_API_URL, {
      method: 'GET',
      cache: 'no-store',
    });
    if (!res.ok) return [];
    const data = (await res.json().catch(() => null)) as {
      items?: PendingQuickTransactionItem[];
    } | null;
    return Array.isArray(data?.items) ? data.items : [];
  } catch {
    return [];
  }
}

export async function ackPendingQuickTransactions(ids: string[]): Promise<void> {
  if (!Array.isArray(ids) || ids.length === 0 || typeof fetch !== 'function') return;
  try {
    await fetch(DITYA_FINANCE_QUEUE_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      cache: 'no-store',
      body: JSON.stringify({ action: 'ack', ids }),
    });
  } catch {
    // Retry next refresh if worker unreachable
  }
}

const FLUSHED_QUEUE_IDS_STORAGE_KEY = 'ditya-hub-flushed-qids-v1';
let flushQueueInFlight: Promise<{ flushedCount: number }> | null = null;
const flushedQueueIdsMem = new Set<string>();

function loadFlushedQueueIds(): Set<string> {
  const merged = new Set<string>(flushedQueueIdsMem);
  if (typeof localStorage !== 'undefined') {
    try {
      const raw = localStorage.getItem(FLUSHED_QUEUE_IDS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          for (const id of parsed) {
            if (typeof id === 'string' && id) {
              merged.add(id);
              flushedQueueIdsMem.add(id);
            }
          }
        }
      }
    } catch {
      // Ignore storage read failure
    }
  }
  return merged;
}

function markQueueIdFlushed(queueId: string): void {
  if (!queueId) return;
  flushedQueueIdsMem.add(queueId);
  if (typeof localStorage !== 'undefined') {
    try {
      const existing = Array.from(loadFlushedQueueIds()).slice(-120);
      localStorage.setItem(FLUSHED_QUEUE_IDS_STORAGE_KEY, JSON.stringify(existing));
    } catch {
      // Ignore storage write failure
    }
  }
}

export async function flushPendingTelegramTransactions(
  client: SupabaseClient,
  summary: FinanceLiveSummary
): Promise<{ flushedCount: number }> {
  if (flushQueueInFlight) {
    return flushQueueInFlight;
  }

  flushQueueInFlight = (async () => {
    const wallets = summary.wallets || [];
    const categories = summary.categories || [];
    if (wallets.length === 0 || categories.length === 0) {
      return { flushedCount: 0 };
    }

    const queue = await fetchPendingQuickTransactions();
    if (queue.length === 0) {
      return { flushedCount: 0 };
    }

    const alreadyFlushed = loadFlushedQueueIds();
    const succeededIds: string[] = [];
    let insertedCount = 0;

    for (const item of queue) {
      if (alreadyFlushed.has(item.queueId)) {
        succeededIds.push(item.queueId);
        continue;
      }

      const wallet = resolveWalletMatch(wallets, item.walletHint);
      const directCat =
        item.categoryId != null
          ? categories.find((c) => Number(c.id) === Number(item.categoryId)) || null
          : null;
      const category =
        directCat ||
        resolveCategoryMatch(
          categories,
          item.type,
          item.description,
          item.categoryHint,
          summary.categoryRules || []
        );
      if (!wallet || !category) continue;

      const hhmm = normalizeTimeTagHhMm(item.timeWib);
      const expectedTimeTag = `time:${hhmm}`;
      const safeDesc =
        (item.description || '').trim().slice(0, 180) ||
        (item.type === 'income' ? 'Pemasukan' : 'Pengeluaran');
      const roundedAmount = Math.round(Number(item.amount));

      try {
        // Cross-device duplicate check using existing visible-clean time:HH:MM & bill:<id> tags
        const { data: dupRows } = await client
          .from('transactions')
          .select('id, tags')
          .eq('transaction_date', item.dateIso)
          .eq('amount', roundedAmount)
          .eq('description', safeDesc)
          .eq('wallet_id', wallet.id)
          .limit(5);

        const alreadyInDb =
          Array.isArray(dupRows) &&
          dupRows.some((row: { tags?: unknown }) => {
            const tags = Array.isArray(row?.tags)
              ? row.tags.map((t) => String(t || '').toLowerCase())
              : [];
            if (item.billId != null && tags.includes(`bill:${String(item.billId).toLowerCase()}`)) {
              return true;
            }
            return tags.includes(expectedTimeTag.toLowerCase());
          });

        if (alreadyInDb) {
          markQueueIdFlushed(item.queueId);
          alreadyFlushed.add(item.queueId);
          succeededIds.push(item.queueId);
          continue;
        }
      } catch {
        // Continue to insert if duplicate lookup query is unsupported or unavailable
      }

      try {
        await createFinanceTransaction(client, {
          type: item.type,
          amount: roundedAmount,
          dateIso: item.dateIso,
          description: safeDesc,
          categoryId: category.id,
          walletId: wallet.id,
          walletName: wallet.name,
          timeWib: item.timeWib,
          sourceTag: (item.sourceTag || 'telegram').trim(),
          extraTags: item.billId != null ? [`bill:${item.billId}`, 'tagihan-rutin'] : undefined,
        });
        markQueueIdFlushed(item.queueId);
        alreadyFlushed.add(item.queueId);
        succeededIds.push(item.queueId);
        insertedCount += 1;
      } catch {
        // Leave failed item in queue for next sync
      }
    }

    if (succeededIds.length > 0) {
      await ackPendingQuickTransactions(succeededIds);
    }

    return { flushedCount: insertedCount };
  })().finally(() => {
    flushQueueInFlight = null;
  });

  return flushQueueInFlight;
}

export async function payFinanceSubscription(
  client: SupabaseClient,
  input: {
    subscription: FinanceSubscriptionItem;
    walletId: string;
    walletName: string;
    dateIso: string;
    timeWib?: string;
    fallbackCategoryId?: number | null;
  }
): Promise<{ id: number | string; createdAt: string }> {
  const catId = input.subscription.categoryId ?? input.fallbackCategoryId;
  if (catId == null || !Number.isFinite(Number(catId))) {
    throw new Error('Kategori tagihan belum tersedia. Atur kategori di Lar Finance.');
  }
  return createFinanceTransaction(client, {
    type: 'expense',
    amount: Math.round(input.subscription.amount),
    dateIso: input.dateIso,
    description: input.subscription.name,
    categoryId: Number(catId),
    walletId: input.walletId,
    walletName: input.walletName,
    timeWib: input.timeWib,
    sourceTag: 'ditya-hub',
    extraTags: [`bill:${input.subscription.id}`, 'tagihan-rutin'],
  });
}

export const DITYA_SHORTCUT_CONFIG_API_URL = '/api/shortcut-config';
export const DITYA_SHORTCUT_API_URL = '/api/shortcut';

export interface ShortcutBridgeStatus {
  configured: boolean;
  tokenPreview: string;
  createdAt: string;
  lastUsedAt: string;
  lastAction: string;
  hasEnvToken?: boolean;
}

export async function fetchShortcutBridgeStatus(): Promise<ShortcutBridgeStatus> {
  const res = await fetch(DITYA_SHORTCUT_CONFIG_API_URL, {
    method: 'GET',
    cache: 'no-store',
  });
  const data = (await res.json().catch(() => ({}))) as Partial<ShortcutBridgeStatus> & {
    error?: string;
  };
  if (!res.ok) {
    throw new Error(data?.error || `Gagal memuat status Apple Shortcuts (${res.status}).`);
  }
  return {
    configured: Boolean(data.configured),
    tokenPreview: typeof data.tokenPreview === 'string' ? data.tokenPreview : '',
    createdAt: typeof data.createdAt === 'string' ? data.createdAt : '',
    lastUsedAt: typeof data.lastUsedAt === 'string' ? data.lastUsedAt : '',
    lastAction: typeof data.lastAction === 'string' ? data.lastAction : '',
    ...(typeof data.hasEnvToken === 'boolean' ? { hasEnvToken: data.hasEnvToken } : {}),
  };
}

export async function rotateShortcutBridgeToken(): Promise<{
  ok: boolean;
  token: string;
  status: ShortcutBridgeStatus;
}> {
  const res = await fetch(DITYA_SHORTCUT_CONFIG_API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    cache: 'no-store',
  });
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    token?: string;
    status?: ShortcutBridgeStatus;
    error?: string;
  };
  if (!res.ok || !data?.token) {
    throw new Error(data?.error || `Gagal membuat token Apple Shortcuts (${res.status}).`);
  }
  return {
    ok: Boolean(data.ok),
    token: data.token,
    status: data.status || {
      configured: true,
      tokenPreview: `${data.token.slice(0, 8)}...${data.token.slice(-4)}`,
      createdAt: new Date().toISOString(),
      lastUsedAt: '',
      lastAction: '',
    },
  };
}

export async function testShortcutBridgeCall(
  token: string,
  action: 'shift' | 'sholat' | 'tagihan' | 'ask',
  queryText?: string
): Promise<{ ok: boolean; speech: string }> {
  const qs = new URLSearchParams({ action, day: 'today' });
  if (queryText && queryText.trim()) {
    qs.set('q', queryText.trim());
  }
  const url = `${DITYA_SHORTCUT_API_URL}?${qs.toString()}`;
  const res = await fetch(url, {
    method: 'GET',
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  });
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    speech?: string;
    error?: string;
  };
  if (!res.ok) {
    throw new Error(data?.error || `Uji respon gagal (${res.status}).`);
  }
  return {
    ok: Boolean(data.ok),
    speech: String(data.speech || ''),
  };
}

export const DITYA_FINANCE_WORKER_AUTH_API_URL = '/api/finance-worker-auth';

export interface FinanceWorkerAuthStatus {
  configured: boolean;
  source: 'env' | 'kv_session' | 'none';
  emailMasked: string;
  updatedAt: string;
  hasEnvCredentials?: boolean;
}

export async function fetchFinanceWorkerAuthStatus(): Promise<FinanceWorkerAuthStatus> {
  const res = await fetch(DITYA_FINANCE_WORKER_AUTH_API_URL, {
    method: 'GET',
    cache: 'no-store',
  });
  const data = (await res.json().catch(() => ({}))) as Partial<FinanceWorkerAuthStatus> & {
    error?: string;
  };
  if (!res.ok) {
    throw new Error(data?.error || `Gagal memuat status koneksi database (${res.status}).`);
  }
  const src =
    data.source === 'env' || data.source === 'kv_session' ? data.source : 'none';
  return {
    configured: Boolean(data.configured),
    source: src,
    emailMasked: typeof data.emailMasked === 'string' ? data.emailMasked : '',
    updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : '',
    ...(typeof data.hasEnvCredentials === 'boolean'
      ? { hasEnvCredentials: data.hasEnvCredentials }
      : {}),
  };
}

export async function connectFinanceWorkerAuth(input: {
  supabaseUrl: string;
  supabaseAnonKey: string;
  email: string;
  password: string;
}): Promise<FinanceWorkerAuthStatus> {
  const res = await fetch(DITYA_FINANCE_WORKER_AUTH_API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    cache: 'no-store',
    body: JSON.stringify(input),
  });
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    status?: Partial<FinanceWorkerAuthStatus>;
    error?: string;
  };
  if (!res.ok || !data?.status) {
    throw new Error(data?.error || `Gagal mengaktifkan simpan langsung (${res.status}).`);
  }
  const src =
    data.status.source === 'env' || data.status.source === 'kv_session'
      ? data.status.source
      : 'none';
  return {
    configured: Boolean(data.status.configured),
    source: src,
    emailMasked: typeof data.status.emailMasked === 'string' ? data.status.emailMasked : '',
    updatedAt: typeof data.status.updatedAt === 'string' ? data.status.updatedAt : '',
    ...(typeof data.status.hasEnvCredentials === 'boolean'
      ? { hasEnvCredentials: data.status.hasEnvCredentials }
      : {}),
  };
}

export async function disconnectFinanceWorkerAuth(): Promise<FinanceWorkerAuthStatus> {
  const res = await fetch(DITYA_FINANCE_WORKER_AUTH_API_URL, {
    method: 'DELETE',
    cache: 'no-store',
  });
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    status?: Partial<FinanceWorkerAuthStatus>;
    error?: string;
  };
  if (!res.ok || !data?.status) {
    throw new Error(data?.error || `Gagal memutuskan sesi database (${res.status}).`);
  }
  const src =
    data.status.source === 'env' || data.status.source === 'kv_session'
      ? data.status.source
      : 'none';
  return {
    configured: Boolean(data.status.configured),
    source: src,
    emailMasked: typeof data.status.emailMasked === 'string' ? data.status.emailMasked : '',
    updatedAt: typeof data.status.updatedAt === 'string' ? data.status.updatedAt : '',
    ...(typeof data.status.hasEnvCredentials === 'boolean'
      ? { hasEnvCredentials: data.status.hasEnvCredentials }
      : {}),
  };
}
