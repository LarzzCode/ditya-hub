import React, { memo, useMemo } from 'react';
import {
  detectCurrentDeviceType,
  type HandoffDevice,
  type HandoffItem,
  type HandoffStatus,
  type QuickLinkCategory,
  type QuickLinkItem,
  type UptimeMonitorItem,
} from '../lib/ecosystemData';
import type { ShiftCode } from '../lib/shiftEngine';
import { HandoffPanel } from './HandoffPanel';
import { QuickLinksPanel } from './QuickLinksPanel';
import { UptimeMonitorPanel } from './UptimeMonitorPanel';

export type UtilityDeckTab = 'uptime' | 'handoff' | 'quicklinks';

export interface WeekShiftPulseItem {
  isoDate: string;
  dayShort: string;
  dateNum: string;
  shiftCode: ShiftCode;
  isToday: boolean;
}

interface WorkspaceUtilityDeckProps {
  activeTab: UtilityDeckTab;
  onTabChange: (tab: UtilityDeckTab) => void;
  weekShifts: WeekShiftPulseItem[];
  onJumpToShiftDate: (isoDate: string) => void;

  // Uptime Monitor props
  uptimeItems: UptimeMonitorItem[];
  uptimeLastChecked: string;
  uptimeLoading: boolean;
  uptimeChecking: boolean;
  uptimeError: string | null;
  onRetryUptime: () => void;
  onRunUptimeCheck: () => Promise<void>;
  onAddUptimeTarget: (input: { name: string; url: string }) => Promise<void>;
  onDeleteUptimeTarget: (id: string) => Promise<void>;

  // Handoff props
  handoffItems: HandoffItem[];
  handoffLoading: boolean;
  handoffError: string | null;
  onRetryHandoff: () => void;
  onCreateHandoff: (input: {
    url: string;
    title?: string;
    note?: string;
    fromDevice: HandoffDevice;
  }) => Promise<void>;
  onToggleHandoffStatus: (id: string, status: HandoffStatus) => Promise<void>;
  onDeleteHandoff: (id: string) => Promise<void>;
  onClearDoneHandoff: () => Promise<void>;

  // Quick Links props
  quickLinks: QuickLinkItem[];
  quickLinksLoading: boolean;
  quickLinksError: string | null;
  onRetryQuickLinks: () => void;
  onCreateQuickLink: (input: {
    title: string;
    url: string;
    category: QuickLinkCategory;
  }) => Promise<void>;
  onDeleteQuickLink: (id: string) => Promise<void>;
  onOpenInStage?: (title: string, url: string) => void;
}

function shortShiftLabel(code: ShiftCode): string {
  if (code === '1') return 'S1';
  if (code === '2') return 'S2';
  if (code === '3') return 'S3';
  if (code === 'MID') return 'MID';
  return 'OFF';
}

function shiftToneAttr(code: ShiftCode): string {
  if (code === '1') return 's1';
  if (code === '2') return 's2';
  if (code === '3') return 's3';
  if (code === 'MID') return 'mid';
  return 'off';
}

const WorkspaceUtilityDeckInner: React.FC<WorkspaceUtilityDeckProps> = ({
  activeTab,
  onTabChange,
  weekShifts,
  onJumpToShiftDate,
  uptimeItems,
  uptimeLastChecked,
  uptimeLoading,
  uptimeChecking,
  uptimeError,
  onRetryUptime,
  onRunUptimeCheck,
  onAddUptimeTarget,
  onDeleteUptimeTarget,
  handoffItems,
  handoffLoading,
  handoffError,
  onRetryHandoff,
  onCreateHandoff,
  onToggleHandoffStatus,
  onDeleteHandoff,
  onClearDoneHandoff,
  quickLinks,
  quickLinksLoading,
  quickLinksError,
  onRetryQuickLinks,
  onCreateQuickLink,
  onDeleteQuickLink,
  onOpenInStage,
}) => {
  const currentDevice = useMemo(() => detectCurrentDeviceType(), []);
  const otherDevice: HandoffDevice = currentDevice === 'HP' ? 'Laptop' : 'HP';

  const onlineCount = useMemo(
    () => uptimeItems.filter((item) => item.latest?.ok).length,
    [uptimeItems]
  );

  const unreadHandoffs = useMemo(
    () => handoffItems.filter((item) => item.status === 'unread'),
    [handoffItems]
  );

  const peekHandoff = useMemo(() => {
    if (unreadHandoffs.length === 0) return null;
    const fromOther = unreadHandoffs.find((item) => item.fromDevice === otherDevice);
    return fromOther || unreadHandoffs[0];
  }, [otherDevice, unreadHandoffs]);

  const uptimeHealthy = uptimeItems.length > 0 && onlineCount === uptimeItems.length;

  return (
    <>
      {/* 7-Day Shift Pulse Strip */}
      {weekShifts.length > 0 ? (
        <section
          aria-labelledby="week-pulse-heading"
          className="dh-card dh-week-pulse stagger-in"
          style={{ '--i': 4 } as React.CSSProperties}
        >
          <div className="dh-week-pulse-head">
            <h2 id="week-pulse-heading" style={{ fontSize: '0.94rem', fontWeight: 760, margin: 0 }}>
              Ritme 7 Hari Kedepan
            </h2>
            <span className="dh-person-sub">Ketuk tanggal untuk lihat personel shift</span>
          </div>

          <div className="dh-week-pulse-grid">
            {weekShifts.map((day) => {
              const label = shortShiftLabel(day.shiftCode);
              return (
                <button
                  key={day.isoDate}
                  type="button"
                  onClick={() => onJumpToShiftDate(day.isoDate)}
                  data-today={day.isToday ? 'true' : 'false'}
                  aria-label={`${day.isToday ? 'Hari ini, ' : ''}${day.dayShort} tanggal ${day.dateNum}, ${
                    day.shiftCode === 'OFF' ? 'Libur OFF' : `Shift ${day.shiftCode}`
                  }`}
                  className="dh-week-day tabular"
                >
                  <span className="dh-week-day-name">{day.dayShort}</span>
                  <span className="dh-week-day-num">{day.dateNum}</span>
                  <span className="dh-week-shift" data-shift={shiftToneAttr(day.shiftCode)}>
                    {label}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* Unified Tabbed Utility Bento Deck */}
      <section
        id="utility-deck-section"
        aria-labelledby="utility-deck-heading"
        className="dh-card dh-utility-deck stagger-in"
        style={{ '--i': 5 } as React.CSSProperties}
      >
        <div className="dh-utility-deck-head">
          <div style={{ minInlineSize: 0 }}>
            <h2 id="utility-deck-heading" style={{ fontSize: '0.98rem', fontWeight: 760, margin: 0 }}>
              Pusat Utilitas &amp; Monitor
            </h2>
            <p className="dh-person-sub tabular" style={{ margin: '0.16rem 0 0' }}>
              {uptimeItems.length > 0
                ? `${onlineCount}/${uptimeItems.length} web aktif`
                : 'Monitor web siap'}
              {' • '}
              {unreadHandoffs.length} antrean baca
              {' • '}
              {quickLinks.length} pintasan
            </p>
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Pilih panel utilitas dashboard"
          className="dh-utility-tabs"
        >
          <button
            id="utility-tab-uptime"
            type="button"
            role="tab"
            aria-selected={activeTab === 'uptime'}
            aria-controls="utility-panel-uptime"
            onClick={() => onTabChange('uptime')}
            className="dh-utility-tab-btn"
          >
            {uptimeItems.length > 0 ? (
              <span
                className="dh-utility-dot"
                data-state={uptimeHealthy ? 'ok' : 'warn'}
                aria-hidden="true"
              />
            ) : null}
            <span>Monitor</span>
            {uptimeItems.length > 0 ? (
              <span className="dh-utility-count tabular">
                {onlineCount}/{uptimeItems.length}
              </span>
            ) : null}
          </button>

          <button
            id="utility-tab-handoff"
            type="button"
            role="tab"
            aria-selected={activeTab === 'handoff'}
            aria-controls="utility-panel-handoff"
            onClick={() => onTabChange('handoff')}
            className="dh-utility-tab-btn"
          >
            <span>Handoff</span>
            {unreadHandoffs.length > 0 ? (
              <span className="dh-utility-count tabular">{unreadHandoffs.length}</span>
            ) : null}
          </button>

          <button
            id="utility-tab-quicklinks"
            type="button"
            role="tab"
            aria-selected={activeTab === 'quicklinks'}
            aria-controls="utility-panel-quicklinks"
            onClick={() => onTabChange('quicklinks')}
            className="dh-utility-tab-btn"
          >
            <span>Pintasan</span>
            {quickLinks.length > 0 ? (
              <span className="dh-utility-count tabular">{quickLinks.length}</span>
            ) : null}
          </button>
        </div>

        {activeTab !== 'handoff' && peekHandoff ? (
          <div className="dh-handoff-peek">
            <div style={{ minInlineSize: 0, flex: '1 1 180px' }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.38rem' }}>
                <span className="badge badge-cobalt">Lanjutkan dari {peekHandoff.fromDevice}</span>
                <span className="dh-handoff-peek-title">{peekHandoff.title}</span>
              </div>
            </div>
            <div className="dh-utility-actions" style={{ flexShrink: 0 }}>
              {onOpenInStage ? (
                <button
                  type="button"
                  onClick={() => onOpenInStage(peekHandoff.title, peekHandoff.url)}
                  className="dh-btn dh-btn-primary"
                >
                  Stage
                </button>
              ) : null}
              <a
                href={peekHandoff.url}
                target="_blank"
                rel="noopener noreferrer"
                className={onOpenInStage ? 'dh-btn' : 'dh-btn dh-btn-primary'}
              >
                Buka
              </a>
              <button
                type="button"
                onClick={() => onTabChange('handoff')}
                className="dh-btn"
              >
                Lihat Antrean
              </button>
            </div>
          </div>
        ) : null}

        <div
          id={`utility-panel-${activeTab}`}
          role="tabpanel"
          aria-labelledby={`utility-tab-${activeTab}`}
          key={activeTab}
          className="dh-panel-swap"
        >
          {activeTab === 'uptime' ? (
            <UptimeMonitorPanel
              embedded
              items={uptimeItems}
              lastCheckedAt={uptimeLastChecked}
              loading={uptimeLoading}
              checking={uptimeChecking}
              errorMsg={uptimeError}
              onRetry={onRetryUptime}
              onRunCheck={onRunUptimeCheck}
              onAddTarget={onAddUptimeTarget}
              onDeleteTarget={onDeleteUptimeTarget}
            />
          ) : activeTab === 'handoff' ? (
            <HandoffPanel
              embedded
              items={handoffItems}
              loading={handoffLoading}
              errorMsg={handoffError}
              onRetry={onRetryHandoff}
              onCreate={onCreateHandoff}
              onToggleStatus={onToggleHandoffStatus}
              onDelete={onDeleteHandoff}
              onClearDone={onClearDoneHandoff}
              onOpenInStage={onOpenInStage}
            />
          ) : (
            <QuickLinksPanel
              embedded
              links={quickLinks}
              loading={quickLinksLoading}
              errorMsg={quickLinksError}
              onRetry={onRetryQuickLinks}
              onCreate={onCreateQuickLink}
              onDelete={onDeleteQuickLink}
              onOpenInStage={onOpenInStage}
            />
          )}
        </div>
      </section>
    </>
  );
};

export const WorkspaceUtilityDeck = memo(WorkspaceUtilityDeckInner);
