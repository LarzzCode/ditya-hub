import React, { useCallback, useEffect, useState } from 'react';
import {
  fetchShortcutBridgeStatus,
  rotateShortcutBridgeToken,
  testShortcutBridgeCall,
  type ShortcutBridgeStatus,
} from '../lib/ecosystemData';
import type { TapticKind } from '../lib/tapticEngine';
import { NativeDialog } from './NativeDialog';

interface AppleShortcutsDialogProps {
  open: boolean;
  onClose: () => void;
  onTriggerTaptic: (kind: TapticKind) => void;
}

interface ShortcutRecipe {
  id: string;
  title: string;
  url: string;
  steps: string;
}

function formatShortTimestamp(iso: string): string {
  if (!iso) return '-';
  const parsed = Date.parse(iso);
  if (Number.isNaN(parsed)) return iso;
  try {
    return new Intl.DateTimeFormat('id-ID', {
      timeZone: 'Asia/Jakarta',
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).format(new Date(parsed)) + ' WIB';
  } catch {
    return iso;
  }
}

export const AppleShortcutsDialog: React.FC<AppleShortcutsDialogProps> = ({
  open,
  onClose,
  onTriggerTaptic,
}) => {
  const [status, setStatus] = useState<ShortcutBridgeStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const [rotating, setRotating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [freshToken, setFreshToken] = useState('');
  const [testTokenInput, setTestTokenInput] = useState('');
  const [testingAction, setTestingAction] = useState<'shift' | 'sholat' | null>(null);
  const [testResult, setTestResult] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const loadStatus = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await fetchShortcutBridgeStatus();
      setStatus(data);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal memuat status Apple Shortcuts.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    setTestResult(null);
    setCopiedId(null);
    void loadStatus();
  }, [loadStatus, open]);

  const handleRotateToken = async () => {
    if (rotating) return;
    setRotating(true);
    setErrorMsg(null);
    setTestResult(null);
    try {
      const res = await rotateShortcutBridgeToken();
      setFreshToken(res.token);
      setTestTokenInput(res.token);
      setStatus(res.status);
      onTriggerTaptic('success');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal membuat token pintasan baru.'
      );
    } finally {
      setRotating(false);
    }
  };

  const activeToken = testTokenInput.trim() || freshToken.trim();

  const handleTestCall = async (action: 'shift' | 'sholat') => {
    if (!activeToken || testingAction) return;
    setTestingAction(action);
    setErrorMsg(null);
    setTestResult(null);
    try {
      const res = await testShortcutBridgeCall(activeToken, action);
      setTestResult(res.speech || 'Respon berhasil diterima.');
      onTriggerTaptic('success');
      void loadStatus();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Uji respon Siri gagal.');
    } finally {
      setTestingAction(null);
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      onTriggerTaptic('tap');
      window.setTimeout(() => {
        setCopiedId((curr) => (curr === id ? null : curr));
      }, 1800);
    } catch {
      setErrorMsg('Gagal menyalin ke clipboard.');
    }
  };

  const origin =
    typeof window !== 'undefined' && window.location.origin
      ? window.location.origin
      : 'https://ditya-hub.wahidityagilar6.workers.dev';
  const tok = activeToken || 'TOKEN_ANDA';

  const recipes: ShortcutRecipe[] = [
    {
      id: 'shift',
      title: 'Siri: Jadwal & Hujan Besok',
      url: `${origin}/api/shortcut?action=shift&day=tomorrow&format=text&token=${tok}`,
      steps:
        '1. Tambah aksi Get Contents of URL (GET). 2. Tambah aksi Speak Text untuk membacakan hasil.',
    },
    {
      id: 'sholat',
      title: 'Siri: Cek Adzan Majalengka',
      url: `${origin}/api/shortcut?action=sholat&format=text&token=${tok}`,
      steps:
        '1. Tambah aksi Get Contents of URL (GET). 2. Tambah aksi Speak Text dan beri nama "Cek Adzan".',
    },
    {
      id: 'catat',
      title: 'Siri: Catat Kas Cepat',
      url: `${origin}/api/shortcut?action=catat&format=text&token=${tok}&text=`,
      steps:
        '1. Ask for Input (Text) -> URL Encode -> gabungkan ke belakang parameter text=. 2. Get Contents of URL lalu Speak Text.',
    },
    {
      id: 'drop',
      title: 'Back Tap 2x: Kirim Clipboard ke Drop',
      url: `${origin}/api/shortcut?action=drop&format=text&token=${tok}`,
      steps:
        '1. Get Clipboard -> Get Contents of URL (Method POST, Request Body: File -> Clipboard). 2. Pasang di Settings > Accessibility > Touch > Back Tap.',
    },
  ];

  const isConfigured = Boolean(status?.configured);

  return (
    <NativeDialog
      open={open}
      onClose={onClose}
      title="Apple Shortcuts, Siri & Back Tap"
      subtitle="Integrasi suara Siri dan ketuk belakang iPhone untuk Ditya Hub."
    >
      <div className="dh-shortcut-stack">
        <div className="dh-shortcut-status">
          <div className="dh-shortcut-status-head">
            <div>
              <div className="dh-shortcut-status-title">Status Jembatan Pintasan</div>
              <div className="dh-person-sub">
                {loading
                  ? 'Memeriksa status token di server...'
                  : isConfigured
                  ? `Token aktif: ${status?.tokenPreview || 'Tersimpan di environment'}`
                  : 'Belum ada token pribadi yang dibuat.'}
              </div>
              {status?.lastUsedAt ? (
                <div className="dh-person-sub tabular">
                  Terakhir dipakai: {status.lastAction || '-'} •{' '}
                  {formatShortTimestamp(status.lastUsedAt)}
                </div>
              ) : null}
            </div>
            <span className={`badge ${isConfigured ? 'badge-emerald' : 'badge-amber'}`}>
              {isConfigured ? 'Aktif' : 'Belum Aktif'}
            </span>
          </div>

          <div className="dh-shortcut-actions">
            <button
              type="button"
              className="dh-btn dh-btn-primary"
              disabled={rotating}
              onClick={() => void handleRotateToken()}
            >
              {rotating
                ? 'Membuat Token...'
                : isConfigured
                ? 'Putar Ulang Token'
                : 'Buat Token Pintasan'}
            </button>
            <button
              type="button"
              className="dh-btn"
              disabled={loading}
              onClick={() => void loadStatus()}
            >
              Muat Ulang
            </button>
          </div>
        </div>

        {freshToken ? (
          <div className="dh-shortcut-token-box">
            <div className="dh-shortcut-token-head">
              <span className="dh-stat-label">Token Baru (Salin Sekarang)</span>
              <button
                type="button"
                className="dh-btn"
                onClick={() => void handleCopy('token', freshToken)}
              >
                {copiedId === 'token' ? 'Tersalin' : 'Salin Token'}
              </button>
            </div>
            <code className="dh-shortcut-code">{freshToken}</code>
            <p className="dh-person-sub" style={{ margin: 0 }}>
              Token mentah hanya ditampilkan sekali. Server hanya menyimpan hash SHA-256.
            </p>
          </div>
        ) : null}

        <div className="dh-shortcut-test-box">
          <label className="dh-quick-tx-field">
            <span className="dh-stat-label">Token Uji Respon Langsung (opsional)</span>
            <input
              type="text"
              value={testTokenInput}
              onChange={(e) => setTestTokenInput(e.target.value)}
              placeholder="Tempel token dhsc_... untuk mengisi URL resep & uji Siri"
              className="dh-input dh-shortcut-input"
              autoComplete="off"
              spellCheck={false}
            />
          </label>
          <div className="dh-shortcut-test-row">
            <button
              type="button"
              className="dh-btn"
              disabled={!activeToken || testingAction !== null}
              onClick={() => void handleTestCall('shift')}
            >
              {testingAction === 'shift' ? 'Menguji...' : 'Uji Siri Shift'}
            </button>
            <button
              type="button"
              className="dh-btn"
              disabled={!activeToken || testingAction !== null}
              onClick={() => void handleTestCall('sholat')}
            >
              {testingAction === 'sholat' ? 'Menguji...' : 'Uji Siri Sholat'}
            </button>
          </div>
          {testResult ? (
            <div className="dh-shortcut-speech" role="status">
              <span className="dh-stat-label">Respon Teks Siri</span>
              <p>{testResult}</p>
            </div>
          ) : null}
        </div>

        {errorMsg ? (
          <p className="dh-shortcut-error" role="alert">
            {errorMsg}
          </p>
        ) : null}

        <div className="dh-shortcut-recipes">
          <div className="dh-stat-label">Resep Pintasan iPhone (4 Aksi Siap Pakai)</div>
          {recipes.map((recipe) => (
            <div key={recipe.id} className="dh-shortcut-recipe">
              <div className="dh-shortcut-recipe-head">
                <div className="dh-shortcut-recipe-title">{recipe.title}</div>
                <button
                  type="button"
                  className="dh-btn"
                  onClick={() => void handleCopy(recipe.id, recipe.url)}
                >
                  {copiedId === recipe.id ? 'Tersalin' : 'Salin URL'}
                </button>
              </div>
              <code className="dh-shortcut-code">{recipe.url}</code>
              <p className="dh-person-sub" style={{ margin: 0 }}>
                {recipe.steps}
              </p>
            </div>
          ))}
        </div>
      </div>
    </NativeDialog>
  );
};
