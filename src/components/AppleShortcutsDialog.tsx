import React, { useCallback, useEffect, useState } from 'react';
import {
  connectFinanceWorkerAuth,
  disconnectFinanceWorkerAuth,
  fetchFinanceWorkerAuthStatus,
  fetchShortcutBridgeStatus,
  rotateShortcutBridgeToken,
  testShortcutBridgeCall,
  type FinanceConnectionConfig,
  type FinanceWorkerAuthStatus,
  type ShortcutBridgeStatus,
} from '../lib/ecosystemData';
import type { TapticKind } from '../lib/tapticEngine';
import { NativeDialog } from './NativeDialog';

interface AppleShortcutsDialogProps {
  open: boolean;
  onClose: () => void;
  onTriggerTaptic: (kind: TapticKind) => void;
  financeConfig?: FinanceConnectionConfig | null;
  defaultEmail?: string;
}

type ShortcutsTab = 'instant' | 'siri';

interface InstantLinkItem {
  id: string;
  title: string;
  note: string;
  url: string;
}

const SHORT_MONTHS_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

function formatShortTimestamp(iso: string): string {
  if (!iso) return '-';
  const parsed = Date.parse(iso);
  if (Number.isNaN(parsed)) return iso;
  const wib = new Date(parsed + 7 * 60 * 60 * 1000);
  const d = wib.getUTCDate();
  const m = SHORT_MONTHS_ID[wib.getUTCMonth()] || 'Jan';
  const hh = String(wib.getUTCHours()).padStart(2, '0');
  const mm = String(wib.getUTCMinutes()).padStart(2, '0');
  return `${d} ${m}, ${hh}:${mm} WIB`;
}

export const AppleShortcutsDialog: React.FC<AppleShortcutsDialogProps> = ({
  open,
  onClose,
  onTriggerTaptic,
  financeConfig = null,
  defaultEmail = '',
}) => {
  const [activeTab, setActiveTab] = useState<ShortcutsTab>('instant');
  const [status, setStatus] = useState<ShortcutBridgeStatus | null>(null);
  const [workerAuthStatus, setWorkerAuthStatus] = useState<FinanceWorkerAuthStatus | null>(null);
  const [workerAuthOpen, setWorkerAuthOpen] = useState(false);
  const [workerAuthEmail, setWorkerAuthEmail] = useState(defaultEmail);
  const [workerAuthPassword, setWorkerAuthPassword] = useState('');
  const [workerAuthBusy, setWorkerAuthBusy] = useState(false);
  const [workerAuthNotice, setWorkerAuthNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [rotating, setRotating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [freshToken, setFreshToken] = useState('');
  const [testTokenInput, setTestTokenInput] = useState('');
  const [testingAction, setTestingAction] = useState<'shift' | 'sholat' | 'tagihan' | null>(null);
  const [testResult, setTestResult] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const loadStatus = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [data, authData] = await Promise.all([
        fetchShortcutBridgeStatus(),
        fetchFinanceWorkerAuthStatus().catch(() => null),
      ]);
      setStatus(data);
      if (authData) setWorkerAuthStatus(authData);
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
    setWorkerAuthNotice(null);
    setWorkerAuthPassword('');
    if (defaultEmail) {
      setWorkerAuthEmail((prev) => prev || defaultEmail);
    }
    void loadStatus();
  }, [defaultEmail, loadStatus, open]);

  const handleConnectWorkerAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (workerAuthBusy) return;
    if (!financeConfig?.supabaseUrl || !financeConfig?.supabaseAnonKey) {
      setErrorMsg('Hubungkan Lar Finance di tab Finance terlebih dahulu.');
      return;
    }
    const cleanEmail = workerAuthEmail.trim();
    const rawPassword = workerAuthPassword;
    if (!cleanEmail || !rawPassword) {
      setErrorMsg('Email dan kata sandi Lar Finance wajib diisi.');
      return;
    }
    setWorkerAuthBusy(true);
    setErrorMsg(null);
    setWorkerAuthNotice(null);
    try {
      const nextStatus = await connectFinanceWorkerAuth({
        supabaseUrl: financeConfig.supabaseUrl,
        supabaseAnonKey: financeConfig.supabaseAnonKey,
        email: cleanEmail,
        password: rawPassword,
      });
      setWorkerAuthStatus(nextStatus);
      setWorkerAuthOpen(false);
      setWorkerAuthNotice('Simpan langsung 24/7 aktif. Transaksi kini masuk Supabase secara instan.');
      onTriggerTaptic('success');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal mengaktifkan simpan langsung.'
      );
    } finally {
      setWorkerAuthPassword('');
      setWorkerAuthBusy(false);
    }
  };

  const handleDisconnectWorkerAuth = async () => {
    if (workerAuthBusy) return;
    setWorkerAuthBusy(true);
    setErrorMsg(null);
    setWorkerAuthNotice(null);
    try {
      const nextStatus = await disconnectFinanceWorkerAuth();
      setWorkerAuthStatus(nextStatus);
      setWorkerAuthNotice('Sesi langsung Worker diputuskan. Transaksi beralih ke mode antrean.');
      onTriggerTaptic('toggle');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal memutuskan sesi database Worker.'
      );
    } finally {
      setWorkerAuthBusy(false);
    }
  };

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

  const handleTestCall = async (action: 'shift' | 'sholat' | 'tagihan') => {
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

  const instantLinks: InstantLinkItem[] = [
    {
      id: 'open-catat',
      title: 'Catat Keuangan Cepat',
      note: 'Langsung membuka modal catat transaksi Lar Finance.',
      url: `${origin}/?open=catat`,
    },
    {
      id: 'open-drop',
      title: 'Kirim ke Ditya Drop',
      note: 'Langsung membuka antrean Ditya Drop lintas perangkat.',
      url: `${origin}/?open=drop`,
    },
    {
      id: 'open-tasbih',
      title: 'Tasbih Haptic Digital',
      note: 'Langsung membuka penghitung dzikir 33/99 dengan Taptic.',
      url: `${origin}/?open=tasbih`,
    },
    {
      id: 'open-sholat',
      title: 'Jadwal Sholat Majalengka',
      note: 'Langsung membuka tab Quran dan jadwal sholat Kemenag RI.',
      url: `${origin}/?open=sholat`,
    },
    {
      id: 'open-standby',
      title: 'Mode StandBy Jam Meja',
      note: 'Langsung membuka jam meja layar penuh dan agenda shift.',
      url: `${origin}/?open=standby`,
    },
  ];

  const formCatatUrl = `${origin}/api/shortcut?action=catat&format=text&token=${tok}`;
  const askAllUrl = `${origin}/api/shortcut?action=ask&format=text&token=${tok}`;

  const extraRecipes = [
    {
      id: 'shift',
      title: 'Cek Shift & Hujan Besok',
      url: `${origin}/api/shortcut?action=shift&day=tomorrow&format=text&token=${tok}`,
      steps: '1. Get Contents of URL (GET). 2. Speak Text.',
    },
    {
      id: 'sholat',
      title: 'Cek Adzan Majalengka',
      url: `${origin}/api/shortcut?action=sholat&format=text&token=${tok}`,
      steps: '1. Get Contents of URL (GET). 2. Speak Text.',
    },
    {
      id: 'tagihan',
      title: 'Cek Tagihan Rutin Bulan Ini',
      url: `${origin}/api/shortcut?action=tagihan&format=text&token=${tok}`,
      steps: '1. Get Contents of URL (GET). 2. Speak Text.',
    },
    {
      id: 'drop',
      title: 'Back Tap 2x: Kirim Clipboard ke Drop',
      url: `${origin}/api/shortcut?action=drop&format=text&token=${tok}`,
      steps: '1. Get Clipboard. 2. Get Contents of URL (POST, Body: File -> Clipboard). 3. Show Notification.',
    },
  ];

  const isConfigured = Boolean(status?.configured);
  const workerDirectReady = Boolean(workerAuthStatus?.configured);

  return (
    <NativeDialog
      open={open}
      onClose={onClose}
      title="Apple Shortcuts, Siri & Back Tap"
      subtitle="Pilih jalur 1 blok tanpa token atau pop-up Siri bertahap untuk iPhone."
    >
      <div className="dh-shortcut-stack">
        <div className="dh-shortcut-tabs" role="tablist" aria-label="Pilih mode pintasan iPhone">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'instant'}
            className="dh-shortcut-tab"
            onClick={() => {
              onTriggerTaptic('tap');
              setActiveTab('instant');
            }}
          >
            Instan (1 Blok)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'siri'}
            className="dh-shortcut-tab"
            onClick={() => {
              onTriggerTaptic('tap');
              setActiveTab('siri');
            }}
          >
            Pop-up Siri
          </button>
        </div>

        {activeTab === 'instant' ? (
          <div className="dh-shortcut-recipes" role="tabpanel">
            <div className="dh-shortcut-status">
              <div className="dh-shortcut-status-title">Paling Praktis untuk Back Tap 2x &amp; Siri</div>
              <p className="dh-person-sub" style={{ margin: 0 }}>
                Tanpa token, tanpa URL Encode, dan tanpa pengaturan POST. Di aplikasi Shortcuts cukup tambahkan 1 aksi <strong>Open URLs</strong>, lalu tempel salah satu tautan di bawah.
              </p>
            </div>

            {instantLinks.map((item) => (
              <div key={item.id} className="dh-shortcut-recipe">
                <div className="dh-shortcut-recipe-head">
                  <div>
                    <div className="dh-shortcut-recipe-title">{item.title}</div>
                    <p className="dh-person-sub" style={{ margin: '0.16rem 0 0' }}>
                      {item.note}
                    </p>
                  </div>
                  <button
                    type="button"
                    className="dh-btn dh-btn-primary"
                    onClick={() => void handleCopy(item.id, item.url)}
                  >
                    {copiedId === item.id ? 'Tersalin' : 'Salin Link'}
                  </button>
                </div>
                <code className="dh-shortcut-code">{item.url}</code>
              </div>
            ))}
          </div>
        ) : (
          <div className="dh-shortcut-stack" role="tabpanel">
            <div className="dh-shortcut-status">
              <div className="dh-shortcut-status-head">
                <div>
                  <div className="dh-shortcut-status-title">Simpan Langsung ke Database 24/7</div>
                  <div className="dh-person-sub">
                    {workerAuthStatus?.source === 'env'
                      ? 'Aktif langsung ke Supabase melalui secret Cloudflare Worker.'
                      : workerAuthStatus?.source === 'kv_session'
                      ? `Aktif langsung ke Supabase (${workerAuthStatus.emailMasked || 'sesi aktif'}). Transaksi dari Siri, AssistiveTouch, dan Telegram langsung masuk database tanpa membuka Ditya Hub.`
                      : 'Aktifkan sekali agar transaksi dari Siri, AssistiveTouch, dan Telegram langsung masuk ke Lar Finance tanpa perlu membuka Ditya Hub.'}
                  </div>
                </div>
                <span className={`badge ${workerDirectReady ? 'badge-emerald' : 'badge-amber'}`}>
                  {workerDirectReady ? 'Langsung 24/7' : 'Mode Antrean'}
                </span>
              </div>

              {workerAuthNotice ? (
                <p className="dh-person-sub" role="status" style={{ margin: 0, color: 'var(--emerald-tint-text)', fontWeight: 650 }}>
                  {workerAuthNotice}
                </p>
              ) : null}

              {workerAuthStatus?.source === 'kv_session' ? (
                <div className="dh-shortcut-actions">
                  <button
                    type="button"
                    className="dh-btn"
                    disabled={workerAuthBusy}
                    onClick={() => void handleDisconnectWorkerAuth()}
                  >
                    {workerAuthBusy ? 'Memutuskan...' : 'Putuskan Sesi'}
                  </button>
                </div>
              ) : workerAuthStatus?.source !== 'env' ? (
                <div className="dh-shortcut-actions">
                  <button
                    type="button"
                    className="dh-btn dh-btn-primary"
                    disabled={workerAuthBusy}
                    onClick={() => {
                      onTriggerTaptic('tap');
                      setWorkerAuthOpen((prev) => !prev);
                    }}
                  >
                    {workerAuthOpen ? 'Tutup Form' : 'Aktifkan Simpan Langsung'}
                  </button>
                </div>
              ) : null}

              {workerAuthOpen && workerAuthStatus?.source !== 'env' ? (
                <form
                  onSubmit={(e) => void handleConnectWorkerAuth(e)}
                  style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', marginTop: '0.2rem' }}
                >
                  {!financeConfig?.supabaseUrl || !financeConfig?.supabaseAnonKey ? (
                    <p className="dh-person-sub" style={{ margin: 0 }}>
                      Hubungkan akun Lar Finance di tab Finance terlebih dahulu agar alamat database terbaca otomatis.
                    </p>
                  ) : (
                    <>
                      <label className="dh-quick-tx-field">
                        <span className="dh-stat-label">Email Lar Finance</span>
                        <input
                          type="email"
                          required
                          autoComplete="username"
                          value={workerAuthEmail}
                          onChange={(e) => setWorkerAuthEmail(e.target.value)}
                          placeholder="nama@email.com"
                          className="dh-input dh-shortcut-input"
                        />
                      </label>
                      <label className="dh-quick-tx-field">
                        <span className="dh-stat-label">Kata Sandi Lar Finance</span>
                        <input
                          type="password"
                          required
                          autoComplete="current-password"
                          value={workerAuthPassword}
                          onChange={(e) => setWorkerAuthPassword(e.target.value)}
                          placeholder="Masukkan kata sandi"
                          className="dh-input dh-shortcut-input"
                        />
                      </label>
                      <p className="dh-person-sub" style={{ margin: 0 }}>
                        Server membuat sesi login terpisah dan tidak menyimpan kata sandi Anda.
                      </p>
                      <div className="dh-shortcut-actions">
                        <button
                          type="submit"
                          className="dh-btn dh-btn-primary"
                          disabled={workerAuthBusy}
                        >
                          {workerAuthBusy ? 'Menghubungkan...' : 'Aktifkan Sekarang'}
                        </button>
                        <button
                          type="button"
                          className="dh-btn"
                          onClick={() => {
                            setWorkerAuthPassword('');
                            setWorkerAuthOpen(false);
                          }}
                        >
                          Batal
                        </button>
                      </div>
                    </>
                  )}
                </form>
              ) : null}
            </div>

            <div className="dh-shortcut-status">
              <div className="dh-shortcut-status-head">
                <div>
                  <div className="dh-shortcut-status-title">Status Token Siri</div>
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

            <div className="dh-shortcut-recipe">
              <div className="dh-shortcut-recipe-head">
                <div>
                  <div className="dh-shortcut-recipe-title">Pop-up Siri: Catat Keuangan Bertahap</div>
                  <p className="dh-person-sub" style={{ margin: '0.16rem 0 0' }}>
                    Menerima Form/JSON field terpisah tanpa URL Encode. Transaksi normal Ditya Hub dan Telegram tetap tidak berubah.
                  </p>
                </div>
                <button
                  type="button"
                  className="dh-btn"
                  onClick={() => void handleCopy('form-catat', formCatatUrl)}
                >
                  {copiedId === 'form-catat' ? 'Tersalin' : 'Salin URL'}
                </button>
              </div>
              <code className="dh-shortcut-code">{formCatatUrl}</code>
              <ol className="dh-shortcut-steps-list">
                <li><strong>Choose from List</strong>: isi <code>Pengeluaran</code> dan <code>Pemasukan</code>.</li>
                <li><strong>Ask for Input</strong> (Number): <code>Nominal berapa?</code></li>
                <li><strong>Ask for Input</strong> (Text): <code>Deskripsi transaksi?</code></li>
                <li><strong>Choose from List</strong>: <code>BCA</code>, <code>Cash</code>, <code>SeaBank</code> (opsional).</li>
                <li>
                  <strong>Get Contents of URL</strong>: tempel URL di atas, ubah Method menjadi <code>POST</code>, pilih Request Body <code>Form</code>, lalu isi kolom <code>type</code>, <code>amount</code>, <code>description</code>, dan <code>wallet</code> dari langkah 1 sampai 4.
                </li>
                <li><strong>Speak Text</strong>: pilih <code>Contents of URL</code>.</li>
              </ol>
              <p className="dh-person-sub" style={{ margin: 0 }}>
                Tip menu utama: untuk membuat 1 perintah &quot;Hey Siri, Ditya Hub&quot;, tambahkan aksi <strong>Choose from Menu</strong> (Catat Keuangan, Cek Shift, Cek Adzan, Cek Tagihan) di baris paling atas.
              </p>
            </div>

            <div className="dh-shortcut-recipe">
              <div className="dh-shortcut-recipe-head">
                <div>
                  <div className="dh-shortcut-recipe-title">1 Pintasan Siri All-in-One (action=ask)</div>
                  <p className="dh-person-sub" style={{ margin: '0.16rem 0 0' }}>
                    Cukup 1 pintasan untuk shift, adzan, tagihan, catat kas, drop, atau kunci jarak jauh.
                  </p>
                </div>
                <button
                  type="button"
                  className="dh-btn"
                  onClick={() => void handleCopy('ask-all', askAllUrl)}
                >
                  {copiedId === 'ask-all' ? 'Tersalin' : 'Salin URL'}
                </button>
              </div>
              <code className="dh-shortcut-code">{askAllUrl}</code>
              <ol className="dh-shortcut-steps-list">
                <li><strong>Ask for Input</strong> (Text): <code>Perintah apa?</code></li>
                <li>
                  <strong>Get Contents of URL</strong>: tempel URL di atas, Method <code>POST</code>, Request Body <code>Form</code>, key <code>q</code> diisi <code>Provided Input</code>.
                </li>
                <li><strong>Speak Text</strong>: pilih <code>Contents of URL</code>.</li>
              </ol>
            </div>

            <div className="dh-shortcut-test-box">
              <label className="dh-quick-tx-field">
                <span className="dh-stat-label">Token Uji Respon Baca-Saja (opsional)</span>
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
                  {testingAction === 'shift' ? 'Menguji...' : 'Uji Shift'}
                </button>
                <button
                  type="button"
                  className="dh-btn"
                  disabled={!activeToken || testingAction !== null}
                  onClick={() => void handleTestCall('sholat')}
                >
                  {testingAction === 'sholat' ? 'Menguji...' : 'Uji Sholat'}
                </button>
                <button
                  type="button"
                  className="dh-btn"
                  disabled={!activeToken || testingAction !== null}
                  onClick={() => void handleTestCall('tagihan')}
                >
                  {testingAction === 'tagihan' ? 'Menguji...' : 'Uji Tagihan'}
                </button>
              </div>
              {testResult ? (
                <div className="dh-shortcut-speech" role="status">
                  <span className="dh-stat-label">Respon Teks Siri</span>
                  <p>{testResult}</p>
                </div>
              ) : null}
            </div>

            <div className="dh-shortcut-recipes">
              <div className="dh-stat-label">Resep Cepat Lainnya</div>
              {extraRecipes.map((recipe) => (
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
        )}

        {errorMsg ? (
          <p className="dh-shortcut-error" role="alert">
            {errorMsg}
          </p>
        ) : null}
      </div>
    </NativeDialog>
  );
};
