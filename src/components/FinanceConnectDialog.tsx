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
  connectedEmail: string | null;
  onConnected: (config: FinanceConnectionConfig) => void;
  onDisconnect: () => void;
}

export const FinanceConnectDialog: React.FC<FinanceConnectDialogProps> = ({
  open,
  onClose,
  initialConfig,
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
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUrl = supabaseUrl.trim();
    const cleanKey = supabaseAnonKey.trim();

    if (!cleanUrl.startsWith('https://') || !cleanKey) {
      setErrorMsg('Masukkan Project URL (https://...) dan Anon Key Supabase Lar Finance yang valid.');
      return;
    }

    setBusy(true);
    setErrorMsg(null);
    try {
      const client = getFinanceSupabaseClient({
        supabaseUrl: cleanUrl,
        supabaseAnonKey: cleanKey,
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
            'Sesi login belum aktif di perangkat ini. Isi email dan kata sandi akun Lar Finance lu di bawah.'
          );
        }
      }

      onConnected({ supabaseUrl: cleanUrl, supabaseAnonKey: cleanKey });
      setPassword('');
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menghubungkan ke Supabase.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <NativeDialog
      open={open}
      onClose={onClose}
      title="Sinkronisasi Kas Lar Finance"
      subtitle="Koneksi ini hanya membaca ringkasan saldo & budget (read-only), tidak mengubah transaksi asli."
    >
      <form onSubmit={handleSubmit} className="dh-dialog-body">
        <div className="dh-field">
          <label htmlFor={urlId} className="dh-label">
            Supabase Project URL (VITE_SUPABASE_URL)
          </label>
          <input
            id={urlId}
            type="url"
            required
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
            required
            value={supabaseAnonKey}
            onChange={(e) => setSupabaseAnonKey(e.target.value)}
            placeholder="eyJhbGciOiJIUzI1NiIs..."
            className="dh-input"
          />
        </div>

        <div className="dh-field">
          <label htmlFor={emailId} className="dh-label">
            Email Akun Lar Finance
          </label>
          <input
            id={emailId}
            type="email"
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={connectedEmail || 'email@contoh.com'}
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
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Masukkan kata sandi untuk login sesi"
            className="dh-input"
          />
        </div>

        {errorMsg ? (
          <div className="dh-state-box dh-state-error" role="alert">
            {errorMsg}
          </div>
        ) : null}

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
          <button type="submit" className="dh-btn dh-btn-primary" disabled={busy}>
            {busy ? 'Menghubungkan...' : 'Hubungkan & Tarik Ringkasan'}
          </button>
          {initialConfig ? (
            <button
              type="button"
              onClick={() => {
                onDisconnect();
                onClose();
              }}
              className="dh-btn"
            >
              Putuskan Koneksi
            </button>
          ) : null}
        </div>
      </form>
    </NativeDialog>
  );
};
