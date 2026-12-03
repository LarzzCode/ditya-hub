import React, { useId, useState } from 'react';
import { NativeDialog } from './NativeDialog';
import {
  getFinanceSupabaseClient,
  type FinanceConnectionConfig,
} from '../lib/ecosystemData';

interface FinanceConnectDialogProps {
  open: boolean;
  onClose: () => void;
  initialConfig: FinanceConnectionConfig | null;
  hasBuiltInEnvConfig: boolean;
  connectedEmail: string | null;
  onConnected: (config: FinanceConnectionConfig) => void;
  onDisconnect: () => void;
}

export const FinanceConnectDialog: React.FC<FinanceConnectDialogProps> = ({
  open,
  onClose,
  initialConfig,
  hasBuiltInEnvConfig,
  connectedEmail,
  onConnected,
  onDisconnect,
}) => {
  const urlId = useId();
  const keyId = useId();
  const emailId = useId();
  const passId = useId();

  const [supabaseUrl, setSupabaseUrl] = useState(initialConfig?.supabaseUrl || '');
  const [supabaseAnonKey, setSupabaseAnonKey] = useState(initialConfig?.supabaseAnonKey || '');
  const [showAdvanced, setShowAdvanced] = useState(!hasBuiltInEnvConfig && !initialConfig);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const effectiveUrl = (supabaseUrl || initialConfig?.supabaseUrl || '').trim();
  const effectiveKey = (supabaseAnonKey || initialConfig?.supabaseAnonKey || '').trim();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!effectiveUrl.startsWith('https://') || !effectiveKey) {
      setShowAdvanced(true);
      setErrorMsg('Project URL dan Anon Key Supabase Lar Finance belum terisi.');
      return;
    }

    setBusy(true);
    setErrorMsg(null);
    try {
      const client = getFinanceSupabaseClient({
        supabaseUrl: effectiveUrl,
        supabaseAnonKey: effectiveKey,
      });

      if (email.trim() && password) {
        const { error } = await client.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw new Error(error.message);
      } else {
        const { data, error } = await client.auth.getSession();
        if (error) throw new Error(error.message);
        if (!data.session) {
          throw new Error(
            'Isi email dan kata sandi akun Lar Finance Anda untuk mengaktifkan sinkronisasi kas.'
          );
        }
      }

      onConnected({ supabaseUrl: effectiveUrl, supabaseAnonKey: effectiveKey });
      setPassword('');
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal masuk ke akun Supabase Lar Finance.');
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    try {
      if (effectiveUrl && effectiveKey) {
        const client = getFinanceSupabaseClient({
          supabaseUrl: effectiveUrl,
          supabaseAnonKey: effectiveKey,
        });
        await client.auth.signOut();
      }
    } catch {
      // Proceed clearing local state even if offline
    }
    onDisconnect();
    onClose();
  };

  return (
    <NativeDialog
      open={open}
      onClose={onClose}
      title="Masuk Akun Lar Finance"
      subtitle="Server Supabase Lar Finance sudah terhubung otomatis. Login sekali pakai email & kata sandi akun Lar Finance Anda (mode baca-saja, transaksi asli 100% aman)."
    >
      <form onSubmit={handleSubmit} className="dh-dialog-body">
        <div className="dh-field">
          <label htmlFor={emailId} className="dh-label">
            Email Akun Lar Finance
          </label>
          <input
            id={emailId}
            type="email"
            required
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={connectedEmail || 'wahidityagilar6@gmail.com'}
            className="dh-input"
          />
        </div>

        <div className="dh-field">
          <label htmlFor={passId} className="dh-label">
            Kata Sandi Akun Lar Finance
          </label>
          <input
            id={passId}
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Masukkan kata sandi akun Lar Finance"
            className="dh-input"
          />
        </div>

        <div>
          <button
            type="button"
            onClick={() => setShowAdvanced((v) => !v)}
            className="dh-btn"
            style={{ fontSize: '0.8rem', minHeight: '44px' }}
          >
            {showAdvanced ? 'Sembunyikan Konfigurasi Server' : 'Pengaturan Server Supabase (Opsional)'}
          </button>
        </div>

        {showAdvanced ? (
          <>
            <div className="dh-field">
              <label htmlFor={urlId} className="dh-label">
                Supabase Project URL (VITE_SUPABASE_URL)
              </label>
              <input
                id={urlId}
                type="url"
                value={supabaseUrl}
                onChange={(e) => setSupabaseUrl(e.target.value)}
                placeholder="https://xxxx.supabase.co"
                className="dh-input"
              />
            </div>

            <div className="dh-field">
              <label htmlFor={keyId} className="dh-label">
                Supabase Publishable / Anon Key (VITE_SUPABASE_KEY)
              </label>
              <input
                id={keyId}
                type="password"
                value={supabaseAnonKey}
                onChange={(e) => setSupabaseAnonKey(e.target.value)}
                placeholder="eyJhbGciOiJIUzI1NiIs..."
                className="dh-input"
              />
            </div>
          </>
        ) : null}

        {errorMsg ? (
          <div className="dh-state-box dh-state-error" role="alert">
            {errorMsg}
          </div>
        ) : null}

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
          <button type="submit" className="dh-btn dh-btn-primary" disabled={busy}>
            {busy ? 'Menghubungkan...' : 'Masuk & Sinkronkan Kas'}
          </button>
          {connectedEmail ? (
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="dh-btn"
            >
              Keluar Sesi
            </button>
          ) : null}
        </div>
      </form>
    </NativeDialog>
  );
};
