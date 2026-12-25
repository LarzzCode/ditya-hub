export const SAFE_TO_SPEND_STORAGE_KEY = 'ditya-hub-safe-to-spend-v1';
export const LAST_WALLET_STORAGE_KEY = 'ditya-hub-last-wallet-v1';

export type QuickTxType = 'expense' | 'income';

export interface ParsedQuickTransaction {
  type: QuickTxType;
  amount: number;
  description: string;
  walletHint: string;
  categoryHint: string;
  dateIso?: string;
  rawText: string;
}

export interface FinanceWalletOption {
  id: string;
  name: string;
  balance?: number;
}

export interface FinanceCategoryOption {
  id: number;
  name: string;
  type: QuickTxType;
  icon?: string;
}

export interface FinanceCategoryRuleOption {
  transactionType: QuickTxType;
  matchOperator: 'contains' | 'equals' | 'starts_with';
  matchValue: string;
  categoryId: number;
  walletId: string | null;
  priority: number;
}

export interface SafeToSpendConfig {
  paydayDay: number;
  protectedReserve: number;
  monthlyBudgetCap: number;
  autoLockBills?: boolean;
  updatedAt?: string;
}

export type SafeToSpendPace = 'safe' | 'caution' | 'over';

export interface SafeToSpendSummary {
  dailyAllowance: number;
  remainingToday: number;
  todayExpense: number;
  spendablePool: number;
  lockedBillsAmount: number;
  daysRemaining: number;
  nextPaydayIso: string;
  usedPercent: number;
  paceStatus: SafeToSpendPace;
  config: SafeToSpendConfig;
}

export type BillDueStatus = 'paid' | 'overdue' | 'due_today' | 'due_soon' | 'upcoming';

export interface FinanceSubscriptionItem {
  id: number | string;
  name: string;
  amount: number;
  dueDate: number;
  categoryId: number | null;
  categoryName: string;
  paymentMethod: string;
  isPaid: boolean;
  daysUntilDue: number;
  dueStatus: BillDueStatus;
}

export const DEFAULT_SAFE_TO_SPEND_CONFIG: SafeToSpendConfig = {
  paydayDay: 25,
  protectedReserve: 0,
  monthlyBudgetCap: 0,
  autoLockBills: true,
};

const COMMON_WALLET_TOKENS = new Set([
  'bca',
  'bri',
  'bni',
  'mandiri',
  'seabank',
  'jago',
  'gopay',
  'ovo',
  'dana',
  'shopeepay',
  'cash',
  'tunai',
  'qris',
  'dompet',
]);

const INCOME_KEYWORDS = new Set(['masuk', 'income', 'pemasukan', 'in']);
const EXPENSE_KEYWORDS = new Set(['keluar', 'expense', 'pengeluaran', 'out']);

const CATEGORY_KEYWORD_GROUPS: Array<{
  type?: QuickTxType;
  keywords: string[];
  categoryTerms: string[];
}> = [
  {
    keywords: ['makan', 'kopi', 'es', 'warteg', 'jajan', 'galon', 'indomaret', 'alfamart', 'minum', 'roti', 'nasi', 'bakso', 'mie', 'snack', 'sarapan'],
    categoryTerms: ['makan', 'minum', 'food', 'konsumsi', 'kuliner'],
  },
  {
    keywords: ['bensin', 'pertalite', 'pertamax', 'parkir', 'tol', 'ojek', 'grab', 'gojek', 'servis', 'oli', 'tambal', 'motor', 'transport'],
    categoryTerms: ['transport', 'kendaraan', 'bensin', 'mobilitas'],
  },
  {
    keywords: ['pulsa', 'kuota', 'listrik', 'token', 'wifi', 'internet', 'tagihan', 'kost', 'kos', 'pdam', 'air', 'bpjs'],
    categoryTerms: ['tagihan', 'utilitas', 'pulsa', 'rutin', 'langganan'],
  },
  {
    keywords: ['belanja', 'sabun', 'laundry', 'shopee', 'tokped', 'tokopedia', 'kebutuhan', 'baju', 'sepatu', 'paket'],
    categoryTerms: ['belanja', 'kebutuhan', 'shopping'],
  },
  {
    keywords: ['obat', 'apotek', 'dokter', 'vitamin', 'klinik', 'rs', 'sehat'],
    categoryTerms: ['kesehatan', 'health', 'medis'],
  },
  {
    keywords: ['modal', 'stok', 'restock', 'ongkir', 'omzet', 'jualan', 'usaha', 'bisnis', 'order', 'packing'],
    categoryTerms: ['usaha', 'bisnis', 'modal', 'side'],
  },
  {
    type: 'income',
    keywords: ['gaji', 'lembur', 'bonus', 'thr', 'insentif', 'salary', 'upah'],
    categoryTerms: ['gaji', 'salary', 'utama'],
  },
];

interface ParsedAmountToken {
  amount: number;
  explicitSign: '+' | '-' | null;
  hasSuffixOrSign: boolean;
}

export function parseIndonesianAmountToken(token: string): ParsedAmountToken | null {
  const cleaned = String(token || '').trim().toLowerCase();
  if (!cleaned) return null;

  const match = cleaned.match(/^([+-])?(?:rp\.?)?(\d+(?:[.,]\d+)*)(k|rb|ribu|jt|juta|m)?$/i);
  if (!match) return null;

  const signChar = (match[1] as '+' | '-' | undefined) || null;
  const numRaw = match[2];
  const suffixRaw = (match[3] || '').toLowerCase();

  let multiplier = 1;
  if (suffixRaw === 'k' || suffixRaw === 'rb' || suffixRaw === 'ribu') {
    multiplier = 1000;
  } else if (suffixRaw === 'jt' || suffixRaw === 'juta' || suffixRaw === 'm') {
    multiplier = 1000000;
  }

  let numericValue = 0;
  if (multiplier > 1) {
    // Allow decimal comma or dot with suffixes (e.g. 12,5k -> 12500, 1.5jt -> 1500000)
    const normalizedDecimal = numRaw.replace(/,/g, '.');
    const dotCount = (normalizedDecimal.match(/\./g) || []).length;
    if (dotCount > 1) return null;
    numericValue = parseFloat(normalizedDecimal) * multiplier;
  } else {
    // Thousand separator format (e.g. 18.500 or 18,500 -> 18500)
    if (/^\d{1,3}([.,]\d{3})+$/.test(numRaw)) {
      numericValue = parseInt(numRaw.replace(/[.,]/g, ''), 10);
    } else if (/^\d+$/.test(numRaw)) {
      numericValue = parseInt(numRaw, 10);
    } else {
      return null;
    }
  }

  if (!Number.isFinite(numericValue) || numericValue <= 0) return null;
  const rounded = Math.round(numericValue);
  if (rounded <= 0 || rounded > 1000000000) return null;

  const hasSuffixOrSign = Boolean(signChar || suffixRaw || /^rp\.?/i.test(cleaned.replace(/^[+-]/, '')));
  if (!hasSuffixOrSign && rounded < 100) {
    return null;
  }

  return {
    amount: rounded,
    explicitSign: signChar,
    hasSuffixOrSign,
  };
}

function normalizeWalletAlias(value: string): string {
  const clean = String(value || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
  if (clean === 'tunai' || clean === 'dompet') return 'cash';
  return clean;
}

function isValidIsoDate(iso: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const [y, m, d] = iso.split('-').map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return !Number.isNaN(dt.getTime()) && dt.toISOString().slice(0, 10) === iso;
}

export function parseQuickTransactionInput(
  rawText: string,
  knownWalletNames: string[] = []
): ParsedQuickTransaction | null {
  const original = String(rawText || '').trim();
  if (!original) return null;

  // Strip optional leading /catat or catat prefix
  let body = original.replace(/^\/catat(?:@[a-z0-9_]+)?\s+/i, '');
  if (body === original) {
    body = original.replace(/^catat\s+/i, '');
  }
  body = body.trim();
  if (!body) return null;

  // Combine standalone "rp" + next token (e.g. "rp 25k" -> "rp25k", "+ rp 15.000" -> "+rp15.000")
  body = body
    .replace(/(^|\s)([+-])\s+(rp\.?\s*)?(\d)/gi, '$1$2$3$4')
    .replace(/(^|\s)([+-]?rp\.?)\s+(\d)/gi, '$1$2$3');

  const rawTokens = body.split(/\s+/).filter(Boolean);
  if (rawTokens.length === 0) return null;

  let categoryHint = '';
  let walletHint = '';
  let dateIso: string | undefined;
  let directionFromWord: QuickTxType | null = null;
  const workingTokens: string[] = [];

  for (let i = 0; i < rawTokens.length; i += 1) {
    const tok = rawTokens[i];
    if (tok.startsWith('#') && tok.length > 1 && !categoryHint) {
      categoryHint = tok.slice(1).replace(/[,.;:]+$/g, '').trim();
      continue;
    }
    if (tok.startsWith('@') && tok.length > 1 && !walletHint) {
      walletHint = tok.slice(1).replace(/[,.;:]+$/g, '').trim();
      continue;
    }
    if (isValidIsoDate(tok) && !dateIso) {
      dateIso = tok;
      continue;
    }
    const lower = tok.toLowerCase();
    if (workingTokens.length === 0 && !directionFromWord) {
      if (INCOME_KEYWORDS.has(lower)) {
        directionFromWord = 'income';
        continue;
      }
      if (EXPENSE_KEYWORDS.has(lower)) {
        directionFromWord = 'expense';
        continue;
      }
    }
    workingTokens.push(tok);
  }

  // Prefer signed/suffixed amount token first, then plain integer >= 100
  let amountIdx = -1;
  let parsedAmount: ParsedAmountToken | null = null;

  for (let i = 0; i < workingTokens.length; i += 1) {
    const candidate = parseIndonesianAmountToken(workingTokens[i]);
    if (candidate && candidate.hasSuffixOrSign) {
      amountIdx = i;
      parsedAmount = candidate;
      break;
    }
  }

  if (!parsedAmount) {
    for (let i = 0; i < workingTokens.length; i += 1) {
      const candidate = parseIndonesianAmountToken(workingTokens[i]);
      if (candidate) {
        amountIdx = i;
        parsedAmount = candidate;
        break;
      }
    }
  }

  if (!parsedAmount || amountIdx === -1) return null;

  const remaining = workingTokens.filter((_, idx) => idx !== amountIdx);

  // Determine transaction type: explicit sign overrides direction keyword, default expense
  let type: QuickTxType = 'expense';
  if (parsedAmount.explicitSign === '+') {
    type = 'income';
  } else if (parsedAmount.explicitSign === '-') {
    type = 'expense';
  } else if (directionFromWord) {
    type = directionFromWord;
  }

  // Trailing wallet inference when @wallet was not specified
  if (!walletHint && remaining.length >= 2) {
    const lastToken = remaining[remaining.length - 1];
    const lastNorm = lastToken.toLowerCase().replace(/[^a-z0-9]/g, '');
    const normalizedKnown = new Set(
      knownWalletNames.map((n) => n.toLowerCase().replace(/[^a-z0-9]/g, '')).filter(Boolean)
    );
    const knownMatch =
      normalizedKnown.has(lastNorm) ||
      normalizedKnown.has(normalizeWalletAlias(lastNorm)) ||
      (lastNorm === 'cash' && normalizedKnown.has('tunai')) ||
      (lastNorm === 'tunai' && normalizedKnown.has('cash'));
    if (lastNorm && (knownMatch || COMMON_WALLET_TOKENS.has(lastNorm))) {
      walletHint = lastToken.replace(/[,.;:]+$/g, '');
      remaining.pop();
    }
  }

  const description =
    remaining.join(' ').trim().slice(0, 180) || (type === 'income' ? 'Pemasukan' : 'Pengeluaran');

  return {
    type,
    amount: parsedAmount.amount,
    description,
    walletHint,
    categoryHint,
    ...(dateIso ? { dateIso } : {}),
    rawText: original,
  };
}

export function resolveWalletMatch(
  wallets: FinanceWalletOption[],
  walletHint: string,
  preferredWalletId?: string | null
): FinanceWalletOption | null {
  if (!Array.isArray(wallets) || wallets.length === 0) return null;

  const hintRaw = String(walletHint || '').trim().toLowerCase();
  if (hintRaw) {
    const hintAlias = normalizeWalletAlias(hintRaw);
    const exact = wallets.find((w) => {
      const nameLower = w.name.trim().toLowerCase();
      return nameLower === hintRaw || normalizeWalletAlias(nameLower) === hintAlias;
    });
    if (exact) return exact;

    const starts = wallets.find((w) => {
      const nameLower = w.name.trim().toLowerCase();
      return nameLower.startsWith(hintRaw) || normalizeWalletAlias(nameLower).startsWith(hintAlias);
    });
    if (starts) return starts;

    const includes = wallets.find((w) => {
      const nameLower = w.name.trim().toLowerCase();
      return nameLower.includes(hintRaw) || normalizeWalletAlias(nameLower).includes(hintAlias);
    });
    if (includes) return includes;
  }

  if (preferredWalletId) {
    const preferred = wallets.find((w) => String(w.id) === String(preferredWalletId));
    if (preferred) return preferred;
  }

  return wallets[0] || null;
}

export function resolveCategoryMatch(
  categories: FinanceCategoryOption[],
  type: QuickTxType,
  description: string,
  categoryHint = '',
  rules: FinanceCategoryRuleOption[] = []
): FinanceCategoryOption | null {
  const filtered = (Array.isArray(categories) ? categories : []).filter((c) => c.type === type);
  if (filtered.length === 0) return null;

  const hintLower = String(categoryHint || '').trim().toLowerCase();
  if (hintLower) {
    const exact = filtered.find((c) => c.name.trim().toLowerCase() === hintLower);
    if (exact) return exact;
    const starts = filtered.find((c) => c.name.trim().toLowerCase().startsWith(hintLower));
    if (starts) return starts;
    const includes = filtered.find((c) => c.name.trim().toLowerCase().includes(hintLower));
    if (includes) return includes;
  }

  const descLower = String(description || '').trim().toLowerCase();

  if (descLower && Array.isArray(rules) && rules.length > 0) {
    const sortedRules = rules
      .filter((r) => r.transactionType === type && r.matchValue)
      .slice()
      .sort((a, b) => (a.priority ?? 100) - (b.priority ?? 100));

    for (const rule of sortedRules) {
      const target = String(rule.matchValue || '').trim().toLowerCase();
      if (!target) continue;
      let matched = false;
      if (rule.matchOperator === 'equals') {
        matched = descLower === target;
      } else if (rule.matchOperator === 'starts_with') {
        matched = descLower.startsWith(target);
      } else {
        matched = descLower.includes(target);
      }
      if (matched) {
        const hitCat = filtered.find((c) => Number(c.id) === Number(rule.categoryId));
        if (hitCat) return hitCat;
      }
    }
  }

  if (descLower) {
    const descWords = descLower.split(/[^a-z0-9]+/).filter(Boolean);
    for (const group of CATEGORY_KEYWORD_GROUPS) {
      if (group.type && group.type !== type) continue;
      const kwHit = group.keywords.some(
        (kw) => descWords.includes(kw) || (kw.length >= 4 && descLower.includes(kw))
      );
      if (!kwHit) continue;
      const catHit = filtered.find((c) => {
        const nameLower = c.name.trim().toLowerCase();
        return group.categoryTerms.some((term) => nameLower.includes(term));
      });
      if (catHit) return catHit;
    }
  }

  const fallbackOther = filtered.find((c) =>
    /(lainnya|other|umum)/i.test(c.name.trim())
  );
  return fallbackOther || filtered[0] || null;
}

export function normalizeSafeToSpendConfig(raw: unknown): SafeToSpendConfig {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const rawPayday = Math.round(Number(obj.paydayDay));
  const paydayDay = Number.isFinite(rawPayday) ? Math.min(31, Math.max(1, rawPayday)) : 25;

  const rawReserve = Math.round(Number(obj.protectedReserve));
  const protectedReserve =
    Number.isFinite(rawReserve) && rawReserve > 0 ? Math.min(10000000000, rawReserve) : 0;

  const rawCap = Math.round(Number(obj.monthlyBudgetCap));
  const monthlyBudgetCap =
    Number.isFinite(rawCap) && rawCap > 0 ? Math.min(10000000000, rawCap) : 0;

  const updatedAt = typeof obj.updatedAt === 'string' ? obj.updatedAt.trim() : undefined;
  const autoLockBills = obj.autoLockBills !== false;

  return {
    paydayDay,
    protectedReserve,
    monthlyBudgetCap,
    autoLockBills,
    ...(updatedAt ? { updatedAt } : {}),
  };
}

export function loadLocalSafeToSpendConfig(): SafeToSpendConfig {
  try {
    if (typeof localStorage === 'undefined') return { ...DEFAULT_SAFE_TO_SPEND_CONFIG };
    const raw = localStorage.getItem(SAFE_TO_SPEND_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SAFE_TO_SPEND_CONFIG };
    return normalizeSafeToSpendConfig(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_SAFE_TO_SPEND_CONFIG };
  }
}

export function saveLocalSafeToSpendConfig(config: SafeToSpendConfig): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(
      SAFE_TO_SPEND_STORAGE_KEY,
      JSON.stringify(normalizeSafeToSpendConfig(config))
    );
  } catch {
    // Ignore storage quota or private mode errors
  }
}

function daysInMonthUtc(year: number, monthIndex0: number): number {
  return new Date(Date.UTC(year, monthIndex0 + 1, 0)).getUTCDate();
}

function makeClampedIsoDate(year: number, monthIndex0: number, targetDay: number): string {
  const dt = new Date(Date.UTC(year, monthIndex0, 1));
  const y = dt.getUTCFullYear();
  const m = dt.getUTCMonth();
  const clampedDay = Math.min(Math.max(1, targetDay), daysInMonthUtc(y, m));
  return `${y}-${String(m + 1).padStart(2, '0')}-${String(clampedDay).padStart(2, '0')}`;
}

function isoToUtcDays(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
}

export function computeSafeToSpend(input: {
  todayIso: string;
  totalBalance: number;
  todayExpense: number;
  unpaidBillsTotal?: number;
  last31DaysExpenseByDate?: Record<string, number>;
  config?: SafeToSpendConfig | null;
}): SafeToSpendSummary {
  const config = normalizeSafeToSpendConfig(input.config ?? DEFAULT_SAFE_TO_SPEND_CONFIG);
  const safeTodayIso = isValidIsoDate(input.todayIso) ? input.todayIso : '2026-12-25';
  const [y, m1, d] = safeTodayIso.split('-').map(Number);
  const monthIdx0 = m1 - 1;

  const paydayThisMonth = Math.min(config.paydayDay, daysInMonthUtc(y, monthIdx0));
  let nextPaydayIso: string;
  let cycleStartIso: string;

  if (d < paydayThisMonth) {
    nextPaydayIso = makeClampedIsoDate(y, monthIdx0, config.paydayDay);
    cycleStartIso = makeClampedIsoDate(y, monthIdx0 - 1, config.paydayDay);
  } else {
    nextPaydayIso = makeClampedIsoDate(y, monthIdx0 + 1, config.paydayDay);
    cycleStartIso = makeClampedIsoDate(y, monthIdx0, config.paydayDay);
  }

  const daysRemaining = Math.max(1, isoToUtcDays(nextPaydayIso) - isoToUtcDays(safeTodayIso));
  const safeTotalBalance = Number.isFinite(Number(input.totalBalance)) ? Number(input.totalBalance) : 0;
  const safeTodayExpense = Math.max(
    0,
    Number.isFinite(Number(input.todayExpense)) ? Math.round(Number(input.todayExpense)) : 0
  );
  const lockedBillsAmount =
    config.autoLockBills !== false
      ? Math.max(0, Number.isFinite(Number(input.unpaidBillsTotal)) ? Math.round(Number(input.unpaidBillsTotal)) : 0)
      : 0;

  // Use start-of-day liquid balance minus protected reserve and auto-locked unpaid bills
  const startOfDayLiquid = Math.max(
    0,
    Math.round(safeTotalBalance + safeTodayExpense - config.protectedReserve - lockedBillsAmount)
  );

  let spendablePool = startOfDayLiquid;
  if (config.monthlyBudgetCap > 0) {
    let cycleExpenseBeforeToday = 0;
    const map = input.last31DaysExpenseByDate;
    if (map && typeof map === 'object') {
      for (const [dateKey, amt] of Object.entries(map)) {
        if (dateKey >= cycleStartIso && dateKey < safeTodayIso) {
          const val = Number(amt);
          if (Number.isFinite(val) && val > 0) {
            cycleExpenseBeforeToday += val;
          }
        }
      }
    }
    const remainingCapBeforeToday = Math.max(
      0,
      Math.round(config.monthlyBudgetCap - cycleExpenseBeforeToday)
    );
    spendablePool = Math.min(startOfDayLiquid, remainingCapBeforeToday);
  }

  const dailyAllowance = Math.floor(spendablePool / daysRemaining);
  const remainingToday = dailyAllowance - safeTodayExpense;
  const usedPercent =
    dailyAllowance > 0
      ? Math.min(100, Math.round((safeTodayExpense / dailyAllowance) * 100))
      : safeTodayExpense > 0
      ? 100
      : 0;

  let paceStatus: SafeToSpendPace = 'safe';
  if (remainingToday < 0) {
    paceStatus = 'over';
  } else if (
    (dailyAllowance > 0 && safeTodayExpense >= dailyAllowance * 0.75) ||
    (dailyAllowance === 0 && safeTodayExpense === 0 && config.protectedReserve + lockedBillsAmount > 0)
  ) {
    paceStatus = 'caution';
  }

  return {
    dailyAllowance,
    remainingToday,
    todayExpense: safeTodayExpense,
    spendablePool,
    lockedBillsAmount,
    daysRemaining,
    nextPaydayIso,
    usedPercent,
    paceStatus,
    config,
  };
}

function normLabel(value: unknown): string {
  return String(value || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

export function evaluateSubscriptionItems(
  rawSubs: Array<{
    id: number | string;
    name?: string | null;
    amount?: number | string | null;
    due_date?: number | string | null;
    dueDate?: number | string | null;
    category_id?: number | string | null;
    categoryId?: number | string | null;
    categoryName?: string | null;
    payment_method?: string | null;
    paymentMethod?: string | null;
    categories?: { name?: string | null } | { name?: string | null }[] | null;
  }>,
  monthTransactions: Array<{
    description?: string | null;
    amount?: number | string | null;
    category_id?: number | string | null;
    categoryId?: number | string | null;
    tags?: string[] | null;
  }>,
  todayIso: string
): {
  subscriptions: FinanceSubscriptionItem[];
  unpaidBillsTotal: number;
  unpaidCount: number;
  dueSoonCount: number;
} {
  const safeToday = isValidIsoDate(todayIso) ? todayIso : '2026-12-25';
  const [y, m1, d] = safeToday.split('-').map(Number);
  const maxDay = daysInMonthUtc(y, m1 - 1);
  const subs = Array.isArray(rawSubs) ? rawSubs : [];
  const txs = Array.isArray(monthTransactions) ? monthTransactions : [];

  const evaluated: FinanceSubscriptionItem[] = subs
    .filter((sub) => sub && sub.id != null && String(sub.name || '').trim())
    .map((sub) => {
      const id = sub.id;
      const name = String(sub.name || '').trim().slice(0, 80);
      const amount = Math.max(0, Math.round(Number(sub.amount || 0)));
      const rawDue = Math.round(Number(sub.due_date ?? sub.dueDate ?? 1));
      const dueDate = Number.isFinite(rawDue) ? Math.min(31, Math.max(1, rawDue)) : 1;
      const rawCatId = sub.category_id ?? sub.categoryId;
      const categoryId = rawCatId != null && Number.isFinite(Number(rawCatId)) ? Number(rawCatId) : null;
      const catRel = Array.isArray(sub.categories) ? sub.categories[0] : sub.categories;
      const categoryName = String(sub.categoryName || catRel?.name || '').trim() || 'Tagihan Rutin';
      const paymentMethod = String(sub.payment_method ?? sub.paymentMethod ?? 'Rutin').trim() || 'Rutin';

      const billTag = `bill:${String(id).toLowerCase()}`;
      const isPaid = txs.some((tx) => {
        const hasTag =
          Array.isArray(tx.tags) &&
          tx.tags.some((t) => String(t || '').trim().toLowerCase() === billTag);
        if (hasTag) return true;
        const txCatId = tx.category_id ?? tx.categoryId;
        return (
          normLabel(tx.description) === normLabel(name) &&
          Math.round(Number(tx.amount || 0)) === amount &&
          String(txCatId ?? '') === String(categoryId ?? '')
        );
      });

      const clampedDueDay = Math.min(dueDate, maxDay);
      const daysUntilDue = clampedDueDay - d;
      let dueStatus: BillDueStatus = 'upcoming';
      if (isPaid) dueStatus = 'paid';
      else if (daysUntilDue < 0) dueStatus = 'overdue';
      else if (daysUntilDue === 0) dueStatus = 'due_today';
      else if (daysUntilDue <= 3) dueStatus = 'due_soon';

      return {
        id,
        name,
        amount,
        dueDate,
        categoryId,
        categoryName,
        paymentMethod,
        isPaid,
        daysUntilDue,
        dueStatus,
      };
    })
    .sort((a, b) => {
      if (a.isPaid !== b.isPaid) return a.isPaid ? 1 : -1;
      return a.dueDate - b.dueDate;
    });

  let unpaidBillsTotal = 0;
  let unpaidCount = 0;
  let dueSoonCount = 0;
  for (const item of evaluated) {
    if (!item.isPaid) {
      unpaidBillsTotal += item.amount;
      unpaidCount += 1;
      if (item.daysUntilDue <= 3) dueSoonCount += 1;
    }
  }

  return {
    subscriptions: evaluated,
    unpaidBillsTotal,
    unpaidCount,
    dueSoonCount,
  };
}

export function formatCompactRupiah(amount: number, stealth: boolean): string {
  if (stealth) return 'Rp •••';
  const num = Number(amount) || 0;
  const sign = num < 0 ? '-' : '';
  const abs = Math.abs(Math.round(num));
  if (abs >= 1000000000) {
    const val = (abs / 1000000000).toFixed(1).replace(/\.0$/, '').replace('.', ',');
    return `${sign}Rp${val}M`;
  }
  if (abs >= 1000000) {
    const val = (abs / 1000000).toFixed(1).replace(/\.0$/, '').replace('.', ',');
    return `${sign}Rp${val}jt`;
  }
  if (abs >= 1000) {
    const val = (abs / 1000).toFixed(abs % 1000 === 0 ? 0 : 1).replace(/\.0$/, '').replace('.', ',');
    return `${sign}Rp${val}rb`;
  }
  return `${sign}Rp${abs}`;
}
