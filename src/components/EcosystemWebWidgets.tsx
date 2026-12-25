import React, { useMemo } from 'react';
import {
  DEFAULT_QURAN_WEB_URL,
  DITYA_TOOLS_WEB_URL,
  DITYA_TOOL_SHORTCUTS,
  LAR_FINANCE_WEB_URL,
  formatRupiah,
  type FinanceLiveSummary,
  type UptimeMonitorItem,
} from '../lib/ecosystemData';
import {
  WEB_WIDGET_RING_RADIUS,
  buildQuranWidgetProgress,
  pickFeaturedDityaTools,
  resolveWebHealthBadge,
} from '../lib/iosWebWidgets';
import type { SafeToSpendSummary } from '../lib/quickFinanceEngine';
import type { TapticKind } from '../lib/tapticEngine';

interface EcosystemWebWidgetsProps {
  financeSummary: FinanceLiveSummary | null;
  hasFinanceConfig: boolean;
  isStealth: boolean;
  safeToSpend?: SafeToSpendSummary | null;
  onOpenQuickTransaction?: () => void;
  todayQuranRecord: Record<string, boolean>;
  quranStreakDays: number;
  externalQuranUrl: string;
  uptimeItems: UptimeMonitorItem[];
  onOpenHubView: (view: 'finance' | 'quran' | 'tools') => void;
  onTriggerTaptic?: (kind: TapticKind) => void;
}

export interface EcosystemSingleWidgetProps extends EcosystemWebWidgetsProps {
  widgetId: 'finance' | 'quran' | 'tools';
  size?: 'compact' | 'wide';
}

function renderExternalGlyph(): React.ReactNode {
  return (
    <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M11.5 4.2H15.8V8.5M15.8 4.2L9.4 10.6M8.2 5.4H5.6C4.7 5.4 4 6.1 4 7V14.4C4 15.3 4.7 16 5.6 16H13C13.9 16 14.6 15.3 14.6 14.4V11.8"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function renderShortcutIcon(id: string): React.ReactNode {
  if (id === 'image-compressor') {
    return (
      <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
        <rect x="3.2" y="4.2" width="13.6" height="11.6" rx="2.6" stroke="currentColor" strokeWidth="1.6" />
        <path
          d="M5.5 13.2L8.4 10.3L10.8 12.6L13.1 10.1L15 12.2"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="7.2" cy="7.6" r="1.1" fill="currentColor" />
      </svg>
    );
  }
  if (id === 'pdf-merge') {
    return (
      <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
        <rect x="3.5" y="4.5" width="7.5" height="9.5" rx="1.8" stroke="currentColor" strokeWidth="1.6" />
        <rect x="9" y="6" width="7.5" height="9.5" rx="1.8" stroke="currentColor" strokeWidth="1.6" />
      </svg>
    );
  }
  return (
    <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M5.5 3.8H11.5L14.8 7.1V15.2C14.8 15.8 14.3 16.2 13.7 16.2H5.5C4.9 16.2 4.4 15.8 4.4 15.2V4.8C4.4 4.2 4.9 3.8 5.5 3.8Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M11.2 4V7.4H14.6M7.2 10.5H12M7.2 13H10.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export const EcosystemSingleWidget: React.FC<EcosystemSingleWidgetProps> = ({
  widgetId,
  size = 'compact',
  financeSummary,
  hasFinanceConfig,
  isStealth,
  safeToSpend,
  onOpenQuickTransaction,
  todayQuranRecord,
  quranStreakDays,
  externalQuranUrl,
  uptimeItems,
  onOpenHubView,
  onTriggerTaptic,
}) => {
  const quranHref = (externalQuranUrl || DEFAULT_QURAN_WEB_URL).trim() || DEFAULT_QURAN_WEB_URL;

  const financeHealth = useMemo(
    () => resolveWebHealthBadge(uptimeItems, LAR_FINANCE_WEB_URL, 'Arus Kas Supabase'),
    [uptimeItems]
  );

  const quranHealth = useMemo(
    () => resolveWebHealthBadge(uptimeItems, quranHref, 'Sinkron Cloud'),
    [quranHref, uptimeItems]
  );

  const toolsHealth = useMemo(
    () => resolveWebHealthBadge(uptimeItems, DITYA_TOOLS_WEB_URL, '7 utilitas bebas iklan'),
    [uptimeItems]
  );

  const quranProgress = useMemo(
    () => buildQuranWidgetProgress(todayQuranRecord, quranStreakDays),
    [quranStreakDays, todayQuranRecord]
  );

  const featuredTools = useMemo(
    () => pickFeaturedDityaTools(DITYA_TOOL_SHORTCUTS),
    []
  );

  const handleOpenView = (view: 'finance' | 'quran' | 'tools') => {
    onTriggerTaptic?.('tap');
    onOpenHubView(view);
  };

  if (widgetId === 'finance') {
    return (
      <article className="ios-web-widget ios-spatial-fill stagger-in" style={{ '--i': 2 } as React.CSSProperties}>
        <div className="ios-widget-header">
          <button
            type="button"
            onClick={() => handleOpenView('finance')}
            className="ios-widget-head-btn"
          >
            <span className="ios-app-squircle ios-app-squircle-cobalt" aria-hidden="true">
              <svg width="21" height="21" viewBox="0 0 24 24" fill="none">
                <rect x="3.5" y="6.2" width="17" height="12.2" rx="3.2" stroke="currentColor" strokeWidth="1.9" />
                <path d="M3.5 10.2H20.5M15.8 13.8H17.8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </span>
            <span className="ios-widget-head-text">
              <span className="ios-widget-app-name">Lar Finance</span>
              <span className="ios-widget-app-sub tabular" data-health={financeHealth.state}>
                {financeHealth.label}
              </span>
            </span>
          </button>

          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.32rem', flexShrink: 0 }}>
            {onOpenQuickTransaction ? (
              <button
                type="button"
                onClick={() => {
                  onTriggerTaptic?.('tap');
                  onOpenQuickTransaction();
                }}
                aria-label="Catat transaksi cepat ke Lar Finance"
                title="Catat Transaksi Cepat"
                className="ios-widget-ext-btn"
              >
                <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                  <path d="M10 4.5V15.5M4.5 10H15.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
              </button>
            ) : null}
            <a
              href={LAR_FINANCE_WEB_URL}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Buka aplikasi web Lar Finance di tab baru"
              title="Buka web Lar Finance"
              className="ios-widget-ext-btn"
            >
              {renderExternalGlyph()}
            </a>
          </div>
        </div>

        <button
          type="button"
          onClick={() => handleOpenView('finance')}
          className="ios-widget-body-btn"
        >
          <div>
            <div className="ios-widget-eyebrow">Sisa Keseluruhan Saldo</div>
            <div className="ios-widget-balance tabular">
              {financeSummary
                ? formatRupiah(financeSummary.totalBalance, isStealth)
                : hasFinanceConfig
                ? 'Ketuk untuk Masuk Kas'
                : 'Hubungkan Supabase'}
            </div>
          </div>

          <div className="ios-widget-inset-pair">
            <div className="ios-widget-inset-cell">
              <span className="ios-widget-cell-label">Keluar Hari Ini</span>
              <span className="ios-widget-cell-val tabular">
                {financeSummary ? formatRupiah(financeSummary.todayExpense, isStealth) : 'Rp 0'}
              </span>
            </div>
            <div className="ios-widget-inset-cell">
              <span className="ios-widget-cell-label">
                {financeSummary && safeToSpend ? 'Jatah Hari Ini' : 'Status Kas'}
              </span>
              <span
                className="ios-widget-cell-val tabular"
                data-pace={financeSummary && safeToSpend ? safeToSpend.paceStatus : undefined}
              >
                {financeSummary && safeToSpend
                  ? formatRupiah(safeToSpend.remainingToday, isStealth)
                  : financeSummary
                  ? financeSummary.walletCount > 0
                    ? `${financeSummary.walletCount} Dompet`
                    : 'Tersinkron'
                  : isStealth
                  ? 'Mode Sensor'
                  : 'Read-Only Aman'}
              </span>
            </div>
          </div>
        </button>
      </article>
    );
  }

  if (widgetId === 'quran') {
    return (
      <article className="ios-web-widget ios-spatial-fill stagger-in" style={{ '--i': 3 } as React.CSSProperties}>
        <div className="ios-widget-header">
          <button
            type="button"
            onClick={() => handleOpenView('quran')}
            className="ios-widget-head-btn"
          >
            <span className="ios-app-squircle ios-app-squircle-violet" aria-hidden="true">
              <svg width="21" height="21" viewBox="0 0 24 24" fill="none">
                <path
                  d="M4.5 6.8C4.5 5.8 5.3 5 6.3 5H11C11.7 5 12 5.4 12 6.1V18.8C12 18.1 11.5 17.6 10.8 17.6H6.3C5.3 17.6 4.5 16.8 4.5 15.8V6.8Z"
                  stroke="currentColor"
                  strokeWidth="1.85"
                />
                <path
                  d="M19.5 6.8C19.5 5.8 18.7 5 17.7 5H13C12.3 5 12 5.4 12 6.1V18.8C12 18.1 12.5 17.6 13.2 17.6H17.7C18.7 17.6 19.5 16.8 19.5 15.8V6.8Z"
                  stroke="currentColor"
                  strokeWidth="1.85"
                />
              </svg>
            </span>
            <span className="ios-widget-head-text">
              <span className="ios-widget-app-name">Quran PWA</span>
              <span className="ios-widget-app-sub tabular" data-health={quranHealth.state}>
                {quranProgress.streakLabel} • {quranHealth.label}
              </span>
            </span>
          </button>

          <a
            href={quranHref}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Buka aplikasi web Quran PWA di tab baru"
            title="Buka web Quran PWA"
            className="ios-widget-ext-btn"
          >
            {renderExternalGlyph()}
          </a>
        </div>

        <button
          type="button"
          onClick={() => handleOpenView('quran')}
          className="ios-widget-body-btn"
        >
          <div className="ios-quran-stage">
            <div className="ios-quran-ring" aria-hidden="true">
              <svg className="ios-quran-ring-svg" width="56" height="56" viewBox="0 0 56 56">
                <circle
                  className="ios-quran-ring-track"
                  cx="28"
                  cy="28"
                  r={WEB_WIDGET_RING_RADIUS}
                  fill="none"
                  strokeWidth="5.2"
                />
                <circle
                  className="ios-quran-ring-fill"
                  data-done={quranProgress.allDone ? 'true' : 'false'}
                  cx="28"
                  cy="28"
                  r={WEB_WIDGET_RING_RADIUS}
                  fill="none"
                  strokeWidth="5.2"
                  strokeLinecap="round"
                  strokeDasharray={quranProgress.ringCircumference}
                  strokeDashoffset={quranProgress.ringDashOffset}
                />
              </svg>
              <span className="ios-quran-ring-label tabular">{quranProgress.ratioLabel}</span>
            </div>

            <div className="ios-quran-rows">
              {quranProgress.rows.map((row) => (
                <div key={row.id} className="ios-quran-row" data-done={row.done ? 'true' : 'false'}>
                  <span className="ios-quran-check" aria-hidden="true">
                    {row.done ? (
                      <svg width="15" height="15" viewBox="0 0 20 20" fill="none">
                        <circle cx="10" cy="10" r="8" fill="currentColor" />
                        <path
                          d="M6.4 10.2L8.9 12.7L13.8 7.7"
                          stroke="#FFFFFF"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    ) : (
                      <svg width="15" height="15" viewBox="0 0 20 20" fill="none">
                        <circle cx="10" cy="10" r="7.2" stroke="currentColor" strokeWidth="1.8" />
                      </svg>
                    )}
                  </span>
                  <span className="ios-quran-row-title">{row.shortTitle}</span>
                </div>
              ))}
            </div>
          </div>
        </button>
      </article>
    );
  }

  return (
    <article
      className={`ios-web-widget ios-spatial-fill ${size === 'wide' ? 'ios-web-widget-wide' : ''} stagger-in`.trim()}
      style={{ '--i': 4 } as React.CSSProperties}
    >
      <div className="ios-widget-header">
        <button
          type="button"
          onClick={() => handleOpenView('tools')}
          className="ios-widget-head-btn"
        >
          <span className="ios-app-squircle ios-app-squircle-indigo" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
              <rect x="4" y="4" width="6.5" height="6.5" rx="1.8" stroke="currentColor" strokeWidth="1.9" />
              <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.8" stroke="currentColor" strokeWidth="1.9" />
              <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.8" stroke="currentColor" strokeWidth="1.9" />
              <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.8" stroke="currentColor" strokeWidth="1.9" />
            </svg>
          </span>
          <span className="ios-widget-head-text">
            <span className="ios-widget-app-name">Ditya Tools</span>
            <span className="ios-widget-app-sub tabular" data-health={toolsHealth.state}>
              {toolsHealth.label}
            </span>
          </span>
        </button>

        <a
          href={DITYA_TOOLS_WEB_URL}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Buka aplikasi web Ditya Tools di tab baru"
          title="Buka web Ditya Tools"
          className="ios-widget-ext-btn"
        >
          {renderExternalGlyph()}
        </a>
      </div>

      <div className="ios-shortcuts-grid">
        {featuredTools.map((tool) => (
          <a
            key={tool.id}
            href={tool.url}
            target="_blank"
            rel="noopener noreferrer"
            className="ios-shortcut-tile"
          >
            <span className="ios-shortcut-icon" aria-hidden="true">
              {renderShortcutIcon(tool.id)}
            </span>
            <span className="ios-shortcut-meta">
              <span className="ios-shortcut-title">{tool.shortLabel}</span>
              <span className="ios-shortcut-cat">{tool.category}</span>
            </span>
          </a>
        ))}

        <button
          type="button"
          onClick={() => handleOpenView('tools')}
          className="ios-shortcut-tile ios-shortcut-tile-more"
        >
          <span className="ios-shortcut-icon ios-shortcut-icon-more" aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 20 20" fill="none">
              <rect x="3.5" y="3.5" width="5.2" height="5.2" rx="1.2" stroke="currentColor" strokeWidth="1.6" />
              <rect x="11.3" y="3.5" width="5.2" height="5.2" rx="1.2" stroke="currentColor" strokeWidth="1.6" />
              <rect x="3.5" y="11.3" width="5.2" height="5.2" rx="1.2" stroke="currentColor" strokeWidth="1.6" />
              <rect x="11.3" y="11.3" width="5.2" height="5.2" rx="1.2" stroke="currentColor" strokeWidth="1.6" />
            </svg>
          </span>
          <span className="ios-shortcut-meta">
            <span className="ios-shortcut-title">Semua Tools</span>
            <span className="ios-shortcut-cat">Lihat {DITYA_TOOL_SHORTCUTS.length} utilitas</span>
          </span>
        </button>
      </div>
    </article>
  );
};

export const EcosystemWebWidgets: React.FC<EcosystemWebWidgetsProps> = (props) => {
  return (
    <div className="ios-widgets-stack">
      <div className="ios-widgets-duet">
        <EcosystemSingleWidget {...props} widgetId="finance" size="compact" />
        <EcosystemSingleWidget {...props} widgetId="quran" size="compact" />
      </div>
      <EcosystemSingleWidget {...props} widgetId="tools" size="wide" />
    </div>
  );
};
