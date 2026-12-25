import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  createFinanceTransaction,
  deleteFinanceTransactionById,
  formatRupiah,
  getFinanceSupabaseClient,
  type FinanceConnectionConfig,
  type FinanceLiveSummary,
} from '../lib/ecosystemData';
import {
  LAST_WALLET_STORAGE_KEY,
  formatCompactRupiah,
  parseQuickTransactionInput,
  resolveCategoryMatch,
  resolveWalletMatch,
  type QuickTxType,
  type SafeToSpendSummary,
} from '../lib/quickFinanceEngine';
import type { TapticKind } from '../lib/tapticEngine';
import { NativeDialog } from './NativeDialog';

interface QuickTransactionDialogProps {
  open: boolean;
  onClose: () => void;
  initialDraftText?: string;
  financeConfig: FinanceConnectionConfig | null;
  financeSummary: FinanceLiveSummary | null;
  safeToSpend: SafeToSpendSummary | null;
  isStealth: boolean;
  todayIso: string;
  jakartaTimeLabel: string;
  onOpenConnectFinance: () => void;
  onTransactionSaved: () => Promise<void>;
  onTriggerTaptic: (kind: TapticKind) => void;
}

interface SavedReceiptState {
  id: number | string;
  type: QuickTxType;
  amount: number;
  description: string;
  walletName: string;
  categoryName: string;
  dateIso: string;
}

const QUICK_ADD_AMOUNTS = [
  { label: '+10rb', value: 10000 },
  { label: '+20rb', value: 20000 },
  { label: '+50rb', value: 50000 },
  { label: '+100rb', value: 100000 },
] as const;

function extractHhMm(raw: string): string {
  const match = String(raw || '').match(/([01]?\d|2[0-3])[:.]([0-5]\d)/);
  if (match) return `${match[1].padStart(2, '0')}:${match[2]}`;
  return '12:00';
}

function loadPreferredWalletId(): string {
  try {
    if (typeof localStorage === 'undefined') return '';
    return localStorage.getItem(LAST_WALLET_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

function savePreferredWalletId(walletId: string): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(LAST_WALLET_STORAGE_KEY, walletId);
  } catch {
    // Ignore storage quota errors
  }
}

export const QuickTransactionDialog: React.FC<QuickTransactionDialogProps> = ({
  open,
  onClose,
  initialDraftText = '',
  financeConfig,
  financeSummary,
  safeToSpend,
  isStealth,
  todayIso,
  jakartaTimeLabel,
  onOpenConnectFinance,
  onTransactionSaved,
  onTriggerTaptic,
}) => {
  const shorthandId = useId();
  const amountId = useId();
  const descId = useId();
  const catId = useId();
  const dateId = useId();
  const timeId = useId();
  const shorthandRef = useRef<HTMLInputElement | null>(null);

  const wallets = financeSummary?.wallets || [];
  const categories = financeSummary?.categories || [];
  const rules = financeSummary?.categoryRules || [];

  const [shorthand, setShorthand] = useState('');
  const [txType, setTxType] = useState<QuickTxType>('expense');
  const [amountText, setAmountText] = useState('');
  const [description, setDescription] = useState('');
  const [walletId, setWalletId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [dateIso, setDateIso] = useState(todayIso);
  const [timeWib, setTimeWib] = useState(() => extractHhMm(jakartaTimeLabel));
  const [saving, setSaving] = useState(false);
  const [undoing, setUndoing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedReceipt, setSavedReceipt] = useState<SavedReceiptState | null>(null);

  const filteredCategories = useMemo(
    () => categories.filter((c) => c.type === txType),
    [categories, txType]
  );

  const numericAmount = useMemo(() => {
    const digits = amountText.replace(/[^\d]/g, '');
    const parsed = parseInt(digits, 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  }, [amountText]);

  const applyParsedDraft = (text: string) => {
    const walletNames = wallets.map((w) => w.name);
    const parsed = parseQuickTransactionInput(text, walletNames);
    if (!parsed) return false;

    setTxType(parsed.type);
    setAmountText(String(parsed.amount));
    setDescription(parsed.description);
    if (parsed.dateIso) {
      setDateIso(parsed.dateIso);
    }

    const prefWallet = loadPreferredWalletId();
    const matchedWallet = resolveWalletMatch(wallets, parsed.walletHint, prefWallet);
    if (matchedWallet) {
      setWalletId(matchedWallet.id);
    }

    const matchedCat = resolveCategoryMatch(
      categories,
      parsed.type,
      parsed.description,
      parsed.categoryHint,
      rules
    );
    if (matchedCat) {
      setCategoryId(String(matchedCat.id));
    }
    return true;
  };

  useEffect(() => {
    if (!open) {
      setErrorMsg(null);
      return;
    }

    setErrorMsg(null);
    setSavedReceipt(null);
    setDateIso(todayIso);
    setTimeWib(extractHhMm(jakartaTimeLabel));

    const prefWallet = loadPreferredWalletId();
    const defaultWallet = resolveWalletMatch(wallets, '', prefWallet);
    if (defaultWallet) setWalletId(defaultWallet.id);

    const defaultCat = resolveCategoryMatch(categories, 'expense', '', '', rules);
    if (defaultCat) setCategoryId(String(defaultCat.id));

    if (initialDraftText.trim()) {
      setShorthand(initialDraftText.trim());
      applyParsedDraft(initialDraftText.trim());
    } else {
      setShorthand('');
      setTxType('expense');
      setAmountText('');
      setDescription('');
    }

    const timer = window.setTimeout(() => {
      shorthandRef.current?.focus();
    }, 50);
    return () => window.clearTimeout(timer);
    // Re-initialize only when dialog opens or draft changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialDraftText]);

  const handleShorthandChange = (val: string) => {
    setShorthand(val);
    setErrorMsg(null);
    if (val.trim()) {
      applyParsedDraft(val);
    }
  };

  const handleTypeChange = (nextType: QuickTxType) => {
    onTriggerTaptic('toggle');
    setTxType(nextType);
    const matchedCat = resolveCategoryMatch(categories, nextType, description, '', rules);
    setCategoryId(matchedCat ? String(matchedCat.id) : '');
  };

  const handleQuickAdd = (delta: number) => {
    onTriggerTaptic('tap');
    const next = Math.min(1000000000, numericAmount + delta);
    setAmountText(String(next));
    setErrorMsg(null);
  };

  const handleResetForNext = () => {
    onTriggerTaptic('tap');
    setSavedReceipt(null);
    setShorthand('');
    setAmountText('');
    setDescription('');
    setDateIso(todayIso);
    setTimeWib(extractHhMm(jakartaTimeLabel));
    setErrorMsg(null);
    const defaultCat = resolveCategoryMatch(categories, txType, '', '', rules);
    if (defaultCat) setCategoryId(String(defaultCat.id));
    window.setTimeout(() => shorthandRef.current?.focus(), 40);
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!financeConfig || !financeSummary || saving) return;

    setErrorMsg(null);
    if (numericAmount <= 0) {
      onTriggerTaptic('error');
      setErrorMsg('Masukkan nominal transaksi lebih dari Rp 0.');
      return;
    }

    const chosenWallet =
      wallets.find((w) => String(w.id) === String(walletId)) ||
      resolveWalletMatch(wallets, '', loadPreferredWalletId());
    if (!chosenWallet) {
      onTriggerTaptic('error');
      setErrorMsg('Belum ada dompet tersedia di Lar Finance.');
      return;
    }

    const chosenCat =
      filteredCategories.find((c) => String(c.id) === String(categoryId)) ||
      resolveCategoryMatch(categories, txType, description, '', rules);
    if (!chosenCat) {
      onTriggerTaptic('error');
      setErrorMsg('Pilih kategori transaksi terlebih dahulu.');
      return;
    }

    setSaving(true);
    try {
      const client = getFinanceSupabaseClient(financeConfig);
      const safeDesc =
        description.trim() || (txType === 'income' ? 'Pemasukan' : 'Pengeluaran');
      const created = await createFinanceTransaction(client, {
        type: txType,
        amount: numericAmount,
        dateIso: dateIso || todayIso,
        description: safeDesc,
        categoryId: chosenCat.id,
        walletId: chosenWallet.id,
        walletName: chosenWallet.name,
        timeWib,
        sourceTag: 'ditya-hub',
      });

      savePreferredWalletId(chosenWallet.id);
      onTriggerTaptic('success');
      setSavedReceipt({
        id: created.id,
        type: txType,
        amount: numericAmount,
        description: safeDesc,
        walletName: chosenWallet.name,
        categoryName: chosenCat.name,
        dateIso: dateIso || todayIso,
      });
      await onTransactionSaved();
    } catch (err) {
      onTriggerTaptic('error');
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal menyimpan transaksi ke Lar Finance.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleUndo = async () => {
    if (!financeConfig || !savedReceipt || undoing) return;
    setUndoing(true);
    setErrorMsg(null);
    try {
      const client = getFinanceSupabaseClient(financeConfig);
      await deleteFinanceTransactionById(client, savedReceipt.id);
      onTriggerTaptic('toggle');
      setSavedReceipt(null);
      await onTransactionSaved();
    } catch (err) {
      onTriggerTaptic('error');
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal membatalkan transaksi.'
      );
    } finally {
      setUndoing(false);
    }
  };

  const projectedRemainingToday =
    safeToSpend && txType === 'expense' && dateIso === todayIso && numericAmount > 0
      ? safeToSpend.remainingToday - numericAmount
      : null;

  return (
    <NativeDialog
      open={open}
      onClose={onClose}
      title="Catat Transaksi Cepat"
      subtitle="Input 3 detik langsung tersimpan ke akun Lar Finance Anda."
    >
      {!financeConfig || !financeSummary ? (
        <div className="dh-state-box" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <p style={{ fontSize: '0.9rem', margin: 0 }}>
            Hubungkan dan masuk ke akun Supabase Lar Finance terlebih dahulu agar transaksi cepat dapat langsung tersimpan ke dompet Anda.
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
            <button
              type="button"
              className="dh-btn dh-btn-primary"
              onClick={() => {
                onTriggerTaptic('tap');
                onClose();
                onOpenConnectFinance();
              }}
            >
              Masuk Lar Finance
            </button>
            <button type="button" className="dh-btn" onClick={onClose}>
              Tutup
            </button>
          </div>
        </div>
      ) : savedReceipt ? (
        <div className="dh-quick-tx-success" role="status" aria-live="polite">
          <div className="dh-quick-tx-success-head">
            <span className="badge badge-emerald">Tersimpan</span>
            <span className="tabular dh-quick-tx-success-amt">
              {savedReceipt.type === 'income' ? '+' : '-'}
              {formatRupiah(savedReceipt.amount, isStealth)}
            </span>
          </div>
          <p className="dh-quick-tx-success-desc">
            <strong>{savedReceipt.description}</strong>
          </p>
          <p className="dh-person-sub" style={{ margin: 0 }}>
            {savedReceipt.categoryName} · {savedReceipt.walletName} · {savedReceipt.dateIso}
          </p>
          {errorMsg ? (
            <p className="dh-person-sub" role="alert" style={{ color: 'var(--danger-tint-text)', margin: 0 }}>
              {errorMsg}
            </p>
          ) : null}
          <div className="dh-quick-tx-actions">
            <button
              type="button"
              className="dh-btn dh-btn-primary"
              onClick={handleResetForNext}
            >
              Catat Lagi
            </button>
            <button
              type="button"
              className="dh-btn"
              disabled={undoing}
              onClick={() => void handleUndo()}
            >
              {undoing ? 'Membatalkan...' : 'Batalkan (Undo)'}
            </button>
            <button type="button" className="dh-btn" onClick={onClose}>
              Selesai
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={(e) => void handleSubmit(e)} className="dh-quick-tx-form">
          <div className="dh-quick-tx-field">
            <label htmlFor={shorthandId} className="dh-stat-label">
              Ketik Cepat (Opsional)
            </label>
            <input
              ref={shorthandRef}
              id={shorthandId}
              type="text"
              value={shorthand}
              onChange={(e) => handleShorthandChange(e.target.value)}
              placeholder="Cepat: -25k kopi bca atau +150k omzet tunai"
              className="dh-input dh-quick-tx-input"
              autoComplete="off"
            />
          </div>

          <div className="dh-quick-tx-type-seg" role="group" aria-label="Jenis transaksi">
            <button
              type="button"
              className="dh-quick-tx-seg-btn"
              aria-pressed={txType === 'expense'}
              data-type="expense"
              onClick={() => handleTypeChange('expense')}
            >
              Pengeluaran
            </button>
            <button
              type="button"
              className="dh-quick-tx-seg-btn"
              aria-pressed={txType === 'income'}
              data-type="income"
              onClick={() => handleTypeChange('income')}
            >
              Pemasukan
            </button>
          </div>

          <div className="dh-quick-tx-field">
            <label htmlFor={amountId} className="dh-stat-label">
              Nominal (Rp)
            </label>
            <input
              id={amountId}
              type="text"
              inputMode="numeric"
              value={amountText}
              onChange={(e) => {
                setAmountText(e.target.value.replace(/[^\d]/g, ''));
                setErrorMsg(null);
              }}
              placeholder="25000"
              className="dh-input dh-quick-tx-input tabular"
              required
            />
            <div className="dh-quick-tx-chips">
              {QUICK_ADD_AMOUNTS.map((preset) => (
                <button
                  key={preset.value}
                  type="button"
                  className="dh-quick-tx-chip"
                  onClick={() => handleQuickAdd(preset.value)}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div className="dh-quick-tx-field">
            <label htmlFor={descId} className="dh-stat-label">
              Deskripsi
            </label>
            <input
              id={descId}
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Kopi, makan siang, bensin, omzet..."
              className="dh-input dh-quick-tx-input"
              maxLength={180}
            />
          </div>

          <div className="dh-quick-tx-field">
            <span className="dh-stat-label">Dompet</span>
            <div className="dh-quick-tx-wallet-row" role="group" aria-label="Pilih dompet">
              {wallets.map((w) => {
                const selected = String(w.id) === String(walletId);
                return (
                  <button
                    key={w.id}
                    type="button"
                    aria-pressed={selected}
                    className="dh-quick-tx-wallet-chip"
                    onClick={() => {
                      onTriggerTaptic('tap');
                      setWalletId(w.id);
                      savePreferredWalletId(w.id);
                    }}
                  >
                    <span className="dh-quick-tx-wallet-name">{w.name}</span>
                    {typeof w.balance === 'number' ? (
                      <span className="dh-quick-tx-wallet-bal tabular">
                        {formatCompactRupiah(w.balance, isStealth)}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="dh-quick-tx-field">
            <label htmlFor={catId} className="dh-stat-label">
              Kategori
            </label>
            <select
              id={catId}
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="dh-input dh-quick-tx-input"
            >
              {filteredCategories.map((c) => (
                <option key={c.id} value={String(c.id)}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="dh-quick-tx-datetime-grid">
            <div className="dh-quick-tx-field">
              <label htmlFor={dateId} className="dh-stat-label">
                Tanggal
              </label>
              <input
                id={dateId}
                type="date"
                value={dateIso}
                onChange={(e) => setDateIso(e.target.value)}
                className="dh-input dh-quick-tx-input tabular"
              />
            </div>
            <div className="dh-quick-tx-field">
              <label htmlFor={timeId} className="dh-stat-label">
                Jam (WIB)
              </label>
              <input
                id={timeId}
                type="time"
                value={timeWib}
                onChange={(e) => setTimeWib(e.target.value)}
                className="dh-input dh-quick-tx-input tabular"
              />
            </div>
          </div>

          {projectedRemainingToday !== null && safeToSpend ? (
            <div
              className="dh-quick-tx-preview"
              data-pace={
                projectedRemainingToday < 0
                  ? 'over'
                  : projectedRemainingToday <= safeToSpend.dailyAllowance * 0.25
                  ? 'caution'
                  : 'safe'
              }
            >
              <span>Estimasi sisa jatah hari ini:</span>
              <strong className="tabular">
                {projectedRemainingToday < 0
                  ? `Lebih ${formatRupiah(Math.abs(projectedRemainingToday), isStealth)}`
                  : formatRupiah(projectedRemainingToday, isStealth)}
              </strong>
            </div>
          ) : null}

          {errorMsg ? (
            <div className="dh-state-box dh-state-error" role="alert" style={{ padding: '0.68rem 0.85rem', fontSize: '0.84rem' }}>
              {errorMsg}
            </div>
          ) : null}

          <div className="dh-quick-tx-actions">
            <button
              type="submit"
              disabled={saving}
              className="dh-btn dh-btn-primary"
              style={{ flex: '1 1 auto' }}
            >
              {saving ? 'Menyimpan...' : 'Simpan ke Lar Finance'}
            </button>
            <button type="button" className="dh-btn" onClick={onClose}>
              Tutup
            </button>
          </div>
        </form>
      )}
    </NativeDialog>
  );
};
