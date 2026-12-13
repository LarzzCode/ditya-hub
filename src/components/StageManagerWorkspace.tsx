import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  fetchDropItems,
  formatRupiah,
  type DityaDropItem,
  type FinanceLiveSummary,
} from '../lib/ecosystemData';
import {
  buildEcosystemStageApps,
  buildStageSubRoutes,
  openFloatingPopoutWindow,
  type StageAppDescriptor,
  type StageAppId,
  type StageExpandedMode,
  type StageWindowMode,
} from '../lib/stageManager';
import type { TapticKind } from '../lib/tapticEngine';

interface StageManagerWorkspaceProps {
  mode: StageWindowMode;
  previousExpandedMode: StageExpandedMode;
  activeApp: StageAppDescriptor;
  externalQuranUrl: string;
  financeSummary: FinanceLiveSummary | null;
  isStealth: boolean;
  onToggleStealth: () => void;
  onRefreshFinance?: () => void;
  onSelectApp: (appId: 'quran' | 'tools' | 'finance') => void;
  onSelectSubRoute: (url: string, label: string) => void;
  onSwitchMode: (mode: StageExpandedMode) => void;
  onMinimize: () => void;
  onRestore: () => void;
  onClose: () => void;
  onOpenFullDrop: () => void;
  onTriggerTaptic?: (kind: TapticKind) => void;
}

function getHostname(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname.replace(/^www\./, '');
  } catch {
    return rawUrl;
  }
}

export const StageManagerWorkspace: React.FC<StageManagerWorkspaceProps> = ({
  mode,
  previousExpandedMode,
  activeApp,
  externalQuranUrl,
  financeSummary,
  isStealth,
  onToggleStealth,
  onRefreshFinance,
  onSelectApp,
  onSelectSubRoute,
  onSwitchMode,
  onMinimize,
  onRestore,
  onClose,
  onOpenFullDrop,
  onTriggerTaptic,
}) => {
  const [reloadNonce, setReloadNonce] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [dropDrawerOpen, setDropDrawerOpen] = useState(false);
  const [dropItems, setDropItems] = useState<DityaDropItem[]>([]);
  const [dropLoading, setDropLoading] = useState(false);
  const [dropError, setDropError] = useState<string | null>(null);
  const [copiedDropId, setCopiedDropId] = useState<string | null>(null);

  const ecosystemApps = useMemo(
    () => buildEcosystemStageApps(externalQuranUrl),
    [externalQuranUrl]
  );

  const subRoutes = useMemo(
    () => buildStageSubRoutes(activeApp.id, externalQuranUrl),
    [activeApp.id, externalQuranUrl]
  );

  useEffect(() => {
    if (mode === 'closed' || activeApp.embedPolicy !== 'iframe_ready') {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    const timer = window.setTimeout(() => {
      setIsLoading(false);
    }, 2500);
    return () => window.clearTimeout(timer);
  }, [activeApp.embedPolicy, activeApp.url, mode, reloadNonce]);

  const loadDropDrawerItems = useCallback(async () => {
    setDropLoading(true);
    setDropError(null);
    try {
      const list = await fetchDropItems();
      setDropItems(list.slice(0, 6));
    } catch (err) {
      setDropError(err instanceof Error ? err.message : 'Gagal memuat Ditya Drop.');
    } finally {
      setDropLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!dropDrawerOpen || mode === 'closed') return;
    void loadDropDrawerItems();
  }, [dropDrawerOpen, loadDropDrawerItems, mode]);

  const handleCopyDropItem = async (item: DityaDropItem) => {
    const text = item.content || item.imageUrl || item.label || '';
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      onTriggerTaptic?.('success');
      setCopiedDropId(item.id);
      window.setTimeout(() => {
        setCopiedDropId((curr) => (curr === item.id ? null : curr));
      }, 1500);
    } catch {
      onTriggerTaptic?.('error');
    }
  };

  if (mode === 'closed') return null;

  const isMinimized = mode === 'minimized';
  const nextExpandedMode: StageExpandedMode =
    mode === 'split_view' ? 'slide_over' : 'split_view';
  const appHost = getHostname(activeApp.url);

  const switcherItems: Array<{ id: StageAppId; label: string }> = [
    { id: 'quran', label: ecosystemApps.quran.title },
    { id: 'tools', label: ecosystemApps.tools.title },
    { id: 'finance', label: ecosystemApps.finance.title },
  ];

  return (
    <>
      <aside
        className="dh-stage-window"
        data-mode={mode}
        aria-label={`Stage Manager: ${activeApp.title}`}
        aria-hidden={isMinimized}
      >
        <div className="dh-stage-header">
          <div className="dh-stage-grabber" aria-hidden="true" />

          <div className="dh-stage-top-bar">
            <div className="dh-stage-app-rail dh-chip-rail" role="tablist" aria-label="Pilih aplikasi di Stage Manager">
              {switcherItems.map((item) => {
                const selected = activeApp.id === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    tabIndex={isMinimized ? -1 : 0}
                    aria-selected={selected}
                    onClick={() => {
                      onTriggerTaptic?.('tap');
                      onSelectApp(item.id as 'quran' | 'tools' | 'finance');
                    }}
                    className="dh-stage-app-chip"
                  >
                    {item.label}
                  </button>
                );
              })}
              {activeApp.id === 'custom' ? (
                <span className="dh-stage-app-chip dh-stage-app-chip-custom" aria-current="true">
                  {activeApp.badge}: {activeApp.title}
                </span>
              ) : null}
            </div>

            <div className="dh-stage-win-controls">
              <button
                type="button"
                tabIndex={isMinimized ? -1 : 0}
                aria-pressed={mode === 'split_view'}
                aria-label={
                  mode === 'split_view'
                    ? 'Pindah ke mode Slide-Over melayang'
                    : 'Pindah ke mode Split View layar belah'
                }
                title={mode === 'split_view' ? 'Mode Slide-Over' : 'Mode Split View (Layar Belah)'}
                onClick={() => {
                  onTriggerTaptic?.('toggle');
                  onSwitchMode(nextExpandedMode);
                }}
                className="dh-stage-ctrl-btn"
              >
                <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                  <rect x="2.8" y="4" width="14.4" height="12" rx="2.4" stroke="currentColor" strokeWidth="1.6" />
                  <path d="M10 4.5V15.5" stroke="currentColor" strokeWidth="1.6" />
                </svg>
              </button>

              <button
                type="button"
                tabIndex={isMinimized ? -1 : 0}
                aria-pressed={dropDrawerOpen}
                aria-label="Toggle Papan Klip Ditya Drop di Stage Manager"
                title="Ambil catatan cepat dari Ditya Drop"
                onClick={() => {
                  onTriggerTaptic?.('tap');
                  setDropDrawerOpen((prev) => !prev);
                }}
                className="dh-stage-ctrl-btn"
              >
                <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                  <rect x="4.5" y="4.5" width="11" height="12.5" rx="2.2" stroke="currentColor" strokeWidth="1.6" />
                  <path d="M7.5 3.2H12.5V5.2H7.5V3.2Z" stroke="currentColor" strokeWidth="1.5" />
                  <path d="M7.5 9.2H12.5M7.5 12.2H10.8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                </svg>
              </button>

              <button
                type="button"
                tabIndex={isMinimized ? -1 : 0}
                aria-label="Muat ulang halaman Stage Manager"
                title="Muat ulang"
                onClick={() => {
                  onTriggerTaptic?.('tap');
                  setReloadNonce((n) => n + 1);
                }}
                className="dh-stage-ctrl-btn"
              >
                <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                  <path
                    d="M15.8 8.2A6.2 6.2 0 004.5 6.8M4.2 11.8A6.2 6.2 0 0015.5 13.2"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                  />
                  <path
                    d="M16 4.2V8.4H11.8M4 15.8V11.6H8.2"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>

              <a
                href={activeApp.url}
                target="_blank"
                rel="noopener noreferrer"
                tabIndex={isMinimized ? -1 : 0}
                aria-label={`Buka ${activeApp.title} di tab baru`}
                title="Buka di Tab Baru"
                className="dh-stage-ctrl-btn"
              >
                <svg width="15" height="15" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                  <path
                    d="M11 4H16V9M16 4L9.2 10.8M8 5H5.4C4.6 5 4 5.6 4 6.4V14.6C4 15.4 4.6 16 5.4 16H13.6C14.4 16 15 15.4 15 14.6V12"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </a>

              <button
                type="button"
                tabIndex={isMinimized ? -1 : 0}
                aria-label="Kecilkan Stage Manager ke kapsul mengambang"
                title="Kecilkan (state tetap terjaga)"
                onClick={() => {
                  onTriggerTaptic?.('tap');
                  onMinimize();
                }}
                className="dh-stage-ctrl-btn"
              >
                <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                  <path d="M5 13.5H15" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                </svg>
              </button>

              <button
                type="button"
                tabIndex={isMinimized ? -1 : 0}
                aria-label="Tutup Stage Manager"
                title="Tutup Stage Manager"
                onClick={() => {
                  onTriggerTaptic?.('tap');
                  setDropDrawerOpen(false);
                  onClose();
                }}
                className="dh-stage-ctrl-btn dh-stage-ctrl-close"
              >
                <svg width="15" height="15" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                  <path
                    d="M5.5 5.5L14.5 14.5M14.5 5.5L5.5 14.5"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />
                </svg>
              </button>
            </div>
          </div>

          {subRoutes.length > 0 ? (
            <div className="dh-stage-subrail dh-chip-rail" aria-label={`Pintasan sub-halaman ${activeApp.title}`}>
              {subRoutes.map((route) => {
                const isCurrent = activeApp.url.replace(/\/+$/, '') === route.url.replace(/\/+$/, '');
                return (
                  <button
                    key={route.id}
                    type="button"
                    tabIndex={isMinimized ? -1 : 0}
                    aria-pressed={isCurrent}
                    onClick={() => {
                      onTriggerTaptic?.('tap');
                      onSelectSubRoute(
                        route.url,
                        activeApp.id === 'tools'
                          ? `Ditya Tools • ${route.label}`
                          : activeApp.id === 'quran'
                          ? `AlQuran PWA • ${route.label}`
                          : route.label
                      );
                    }}
                    className="dh-stage-subchip"
                  >
                    {route.label}
                  </button>
                );
              })}
            </div>
          ) : null}

          {dropDrawerOpen ? (
            <div className="dh-stage-drop-drawer" aria-label="Papan Klip Ditya Drop">
              <div className="dh-stage-drop-head">
                <span className="dh-stage-drop-title">Papan Klip Ditya Drop</span>
                <div style={{ display: 'flex', gap: '0.35rem' }}>
                  <button
                    type="button"
                    tabIndex={isMinimized ? -1 : 0}
                    onClick={() => void loadDropDrawerItems()}
                    className="dh-stage-mini-btn"
                  >
                    Segarkan
                  </button>
                  <button
                    type="button"
                    tabIndex={isMinimized ? -1 : 0}
                    onClick={() => {
                      onTriggerTaptic?.('tap');
                      onOpenFullDrop();
                    }}
                    className="dh-stage-mini-btn dh-stage-mini-btn-primary"
                  >
                    Buka Drop Penuh
                  </button>
                </div>
              </div>

              {dropError ? (
                <div className="dh-person-sub" style={{ color: 'var(--danger-tint-text)' }}>
                  {dropError}
                </div>
              ) : dropLoading && dropItems.length === 0 ? (
                <div className="dh-person-sub">Memuat isi papan klip...</div>
              ) : dropItems.length === 0 ? (
                <div className="dh-person-sub">
                  Belum ada item di Ditya Drop. Buka Drop Penuh untuk menempel teks atau gambar baru.
                </div>
              ) : (
                <div className="dh-stage-drop-list">
                  {dropItems.map((item) => (
                    <div key={item.id} className="dh-stage-drop-item">
                      <div style={{ minInlineSize: 0, flex: '1 1 160px' }}>
                        <div className="dh-stage-drop-item-label">
                          {item.label || (item.hasImage ? item.imageName || 'Gambar' : 'Catatan')}
                        </div>
                        <div className="dh-stage-drop-item-val">
                          {item.content || (item.hasImage ? 'Lampiran gambar tersedia' : '-')}
                        </div>
                      </div>
                      <button
                        type="button"
                        tabIndex={isMinimized ? -1 : 0}
                        onClick={() => void handleCopyDropItem(item)}
                        className="dh-stage-mini-btn"
                      >
                        {copiedDropId === item.id ? 'Tersalin' : 'Salin'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : null}
        </div>

        <div className="dh-stage-viewport">
          {activeApp.embedPolicy === 'iframe_ready' ? (
            <>
              {isLoading ? <div className="dh-stage-loading-bar" aria-hidden="true" /> : null}
              <iframe
                key={`${activeApp.id}-${reloadNonce}`}
                src={activeApp.url}
                title={`Stage Manager: ${activeApp.title}`}
                className="dh-stage-iframe"
                allow="clipboard-read; clipboard-write; fullscreen"
                onLoad={() => setIsLoading(false)}
              />
              <div className="dh-stage-footer">
                <span className="dh-stage-host">{appHost}</span>
                <button
                  type="button"
                  tabIndex={isMinimized ? -1 : 0}
                  onClick={() => {
                    onTriggerTaptic?.('tap');
                    openFloatingPopoutWindow(activeApp.url);
                  }}
                  className="dh-stage-mini-btn"
                >
                  Jika halaman lambat, buka Jendela Pop-Out
                </button>
              </div>
            </>
          ) : activeApp.id === 'finance' ? (
            <div className="dh-stage-protected-card">
              <span className="badge badge-cobalt">Proteksi Anti-Embed Aktif</span>
              <div>
                <h3 className="dh-stage-protected-title">Kokpit Kas Lar Finance</h3>
                <p className="dh-stage-protected-copy">
                  Lar Finance mengaktifkan proteksi keamanan finansial X-Frame-Options sehingga tidak dimuat di dalam iframe. Saldo real-time tetap bisa dipantau dari sini atau dibuka lewat Jendela Melayang (Pop-Out).
                </p>
              </div>

              {financeSummary ? (
                <div className="dh-finance-grid" style={{ inlineSize: '100%' }}>
                  <div className="dh-stat-cell">
                    <div className="dh-stat-label">Sisa Keseluruhan Saldo</div>
                    <div className="dh-stat-val tabular">
                      {formatRupiah(financeSummary.totalBalance, isStealth)}
                    </div>
                  </div>
                  <div className="dh-stat-cell">
                    <div className="dh-stat-label">Pengeluaran Hari Ini</div>
                    <div className="dh-stat-val tabular">
                      {formatRupiah(financeSummary.todayExpense, isStealth)}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="dh-state-box">
                  <p className="dh-person-sub">
                    Ringkasan kas siap dimuat begitu akun Supabase Lar Finance masuk di tab Finance.
                  </p>
                </div>
              )}

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', inlineSize: '100%' }}>
                <button
                  type="button"
                  tabIndex={isMinimized ? -1 : 0}
                  onClick={() => {
                    onTriggerTaptic?.('tap');
                    openFloatingPopoutWindow(activeApp.url);
                  }}
                  className="dh-btn dh-btn-primary"
                >
                  Buka Jendela Melayang (Pop-Out)
                </button>
                <a
                  href={activeApp.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  tabIndex={isMinimized ? -1 : 0}
                  className="dh-btn"
                >
                  Buka Tab Penuh
                </a>
                <button
                  type="button"
                  tabIndex={isMinimized ? -1 : 0}
                  onClick={onToggleStealth}
                  className="dh-btn"
                >
                  {isStealth ? 'Tampilkan Saldo' : 'Sensor Saldo'}
                </button>
                {onRefreshFinance ? (
                  <button
                    type="button"
                    tabIndex={isMinimized ? -1 : 0}
                    onClick={() => {
                      onTriggerTaptic?.('tap');
                      onRefreshFinance();
                    }}
                    className="dh-btn"
                  >
                    Segarkan Kas
                  </button>
                ) : null}
              </div>
            </div>
          ) : (
            <div className="dh-stage-protected-card">
              <span className="badge badge-violet">Situs Terproteksi Anti-Embed</span>
              <div>
                <h3 className="dh-stage-protected-title">{activeApp.title}</h3>
                <p className="dh-stage-protected-copy">
                  Domain <strong>{appHost}</strong> membatasi tampilan di dalam iframe demi keamanan akun. Gunakan Jendela Melayang (Pop-Out) agar tetap berdampingan dengan Ditya Hub.
                </p>
              </div>
              <div className="dh-state-box" style={{ wordBreak: 'break-all', fontSize: '0.8rem' }}>
                {activeApp.url}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                <button
                  type="button"
                  tabIndex={isMinimized ? -1 : 0}
                  onClick={() => {
                    onTriggerTaptic?.('tap');
                    openFloatingPopoutWindow(activeApp.url);
                  }}
                  className="dh-btn dh-btn-primary"
                >
                  Buka Jendela Melayang (Pop-Out)
                </button>
                <a
                  href={activeApp.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  tabIndex={isMinimized ? -1 : 0}
                  className="dh-btn"
                >
                  Buka Tab Penuh
                </a>
              </div>
            </div>
          )}
        </div>
      </aside>

      {isMinimized ? (
        <div className="dh-stage-capsule" role="region" aria-label="Stage Manager dikecilkan">
          <button
            type="button"
            onClick={() => {
              onTriggerTaptic?.('tap');
              onRestore();
            }}
            className="dh-stage-capsule-main"
            aria-label={`Pulihkan Stage Manager: ${activeApp.title} ke mode ${
              previousExpandedMode === 'split_view' ? 'Split View' : 'Slide-Over'
            }`}
          >
            <span className="dh-stage-capsule-badge">{activeApp.badge}</span>
            <span className="dh-stage-capsule-title">{activeApp.title}</span>
            <span className="dh-stage-capsule-cue">Pulihkan</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onTriggerTaptic?.('tap');
              onClose();
            }}
            aria-label="Tutup jendela Stage Manager yang dikecilkan"
            className="dh-stage-capsule-close"
          >
            <svg width="13" height="13" viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <path
                d="M5.5 5.5L14.5 14.5M14.5 5.5L5.5 14.5"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>
      ) : null}
    </>
  );
};
