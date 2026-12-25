import React, { useEffect, useState } from 'react';
import type {
  LiveActivityCtaTarget,
  LiveActivityItem,
  LiveActivityKind,
} from '../lib/liveActivity';
import type { TapticKind } from '../lib/tapticEngine';

interface DynamicIslandLiveActivityProps {
  activities: ReadonlyArray<LiveActivityItem>;
  onAction: (target: LiveActivityCtaTarget) => void;
  onTriggerTaptic: (kind: TapticKind) => void;
  embedded?: boolean;
  expanded?: boolean;
  onClose?: () => void;
}

function renderKindIcon(kind: LiveActivityKind) {
  if (kind === 'commute_tracker') {
    return (
      <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
        <circle cx="5" cy="14.5" r="2.2" stroke="currentColor" strokeWidth="1.6" />
        <circle cx="15" cy="5.5" r="2.2" stroke="currentColor" strokeWidth="1.6" />
        <path
          d="M7.2 14.5H10.5C12.2 14.5 13 13.4 13 11.8V8.2C13 6.8 12.1 5.5 10.6 5.5H12.8"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (kind === 'focus_timer') {
    return (
      <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
        <circle cx="10" cy="11" r="6.5" stroke="currentColor" strokeWidth="1.6" />
        <path
          d="M10 7.5V11L12.5 12.5M7.5 2.5H12.5"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (kind === 'prayer_countdown') {
    return (
      <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
        <path
          d="M13.8 14.3A6.5 6.5 0 0 1 6.7 4.2a6.6 6.6 0 1 0 9.1 9.1c-.6.4-1.3.8-2 1Z"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (kind === 'cloud_inbox') {
    return (
      <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
        <path
          d="M3.5 12.2H6.8L8.2 14.5H11.8L13.2 12.2H16.5V16.2C16.5 16.9 15.9 17.5 15.2 17.5H4.8C4.1 17.5 3.5 16.9 3.5 16.2V12.2Z"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <path
          d="M10 2.5V9.5M7.2 6.8L10 9.8L12.8 6.8"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (kind === 'upcoming_agenda') {
    return (
      <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
        <rect
          x="3"
          y="4.2"
          width="14"
          height="12.8"
          rx="2.6"
          stroke="currentColor"
          strokeWidth="1.6"
        />
        <path
          d="M6.5 2.5V5.5M13.5 2.5V5.5M3 8.2H17"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  return (
    <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M2.5 10.5H5.5L7.6 5.2L10.4 15L12.7 8.5L14.5 10.5H17.5"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function mapCssTone(tone: LiveActivityItem['tone']): string {
  if (tone === 'focus') return 'violet';
  if (tone === 'danger') return 'danger';
  return tone;
}

export const DynamicIslandLiveActivity: React.FC<DynamicIslandLiveActivityProps> = ({
  activities: items,
  onAction,
  onTriggerTaptic,
  embedded = false,
  expanded: controlledExpanded,
  onClose,
}) => {
  const [internalExpanded, setInternalExpanded] = useState(false);
  const [selectedKind, setSelectedKind] = useState<LiveActivityKind | null>(null);

  const isExpanded = embedded ? Boolean(controlledExpanded) : internalExpanded;

  useEffect(() => {
    if (selectedKind && !items.some((item) => item.kind === selectedKind)) {
      setSelectedKind(null);
    }
  }, [items, selectedKind]);

  const handleClose = () => {
    onTriggerTaptic('tap');
    if (embedded) {
      onClose?.();
    } else {
      setInternalExpanded(false);
    }
  };

  if (embedded) {
    if (items.length === 0) {
      return (
        <div className="dh-island-body dh-island-body-embedded">
          <div className="dh-island-detail-card">
            <div className="dh-island-detail-head">
              <span className="dh-island-detail-title">Semua Layanan Ekosistem Prima</span>
              <span className="dh-island-badge" data-tone="emerald">Tenang</span>
            </div>
            <p className="dh-island-detail-copy">
              Tidak ada aktivitas mendesak atau peringatan aktif saat ini.
            </p>
          </div>
          <div className="dh-island-actions">
            <button
              type="button"
              tabIndex={isExpanded ? 0 : -1}
              className="dh-btn dh-island-close"
              onClick={handleClose}
            >
              Tutup
            </button>
          </div>
        </div>
      );
    }

    const active =
      (selectedKind ? items.find((item) => item.kind === selectedKind) : null) || items[0];
    const cssTone = mapCssTone(active.tone);

    return (
      <div className="dh-island-body dh-island-body-embedded">
        {items.length > 1 ? (
          <div className="dh-island-tabs" role="tablist" aria-label="Pilih aktivitas ekosistem">
            {items.map((item) => {
              const isSelected = item.kind === active.kind;
              const itemTone = mapCssTone(item.tone);
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  tabIndex={isExpanded ? 0 : -1}
                  aria-selected={isSelected}
                  data-tone={itemTone}
                  className="dh-island-tab-btn"
                  onClick={() => {
                    onTriggerTaptic('tap');
                    setSelectedKind(item.kind);
                  }}
                >
                  {item.badge}
                </button>
              );
            })}
          </div>
        ) : null}

        <div className="dh-island-detail-card">
          <div className="dh-island-detail-head">
            <span className="dh-island-detail-title">{active.expandedHeadline}</span>
            {typeof active.progressPercent === 'number' ? (
              <span className="dh-island-detail-pct tabular">
                {active.progressPercent}%
              </span>
            ) : null}
          </div>
          <p className="dh-island-detail-copy">{active.expandedDetail}</p>

          {typeof active.progressPercent === 'number' ? (
            <div
              className="dh-island-progress-track"
              role="progressbar"
              aria-valuenow={active.progressPercent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Progres sesi aktif"
            >
              <div
                className="dh-island-progress-fill"
                data-tone={cssTone}
                style={{
                  transform: `scaleX(${Math.max(0.03, active.progressPercent / 100)})`,
                }}
              />
            </div>
          ) : null}

          {active.stages && active.stages.length > 0 ? (
            <ol className="dh-island-stepper" aria-label="Tahapan perjalanan menuju WH-A">
              {active.stages.map((stage) => (
                <li
                  key={stage.label}
                  className="dh-island-step"
                  data-done={stage.done ? 'true' : 'false'}
                  data-active={stage.active ? 'true' : 'false'}
                >
                  <span className="dh-island-step-dot" aria-hidden="true" />
                  <span className="dh-island-step-label">{stage.label}</span>
                </li>
              ))}
            </ol>
          ) : null}
        </div>

        <div className="dh-island-actions">
          <button
            type="button"
            tabIndex={isExpanded ? 0 : -1}
            className="dh-btn dh-btn-primary dh-island-cta"
            onClick={() => {
              onTriggerTaptic('tap');
              onClose?.();
              onAction(active.ctaTarget);
            }}
          >
            {active.ctaLabel}
          </button>
          <button
            type="button"
            tabIndex={isExpanded ? 0 : -1}
            className="dh-btn dh-island-close"
            onClick={handleClose}
          >
            Tutup
          </button>
        </div>
      </div>
    );
  }

  if (items.length === 0) return null;
  const active =
    (selectedKind ? items.find((item) => item.kind === selectedKind) : null) || items[0];
  const cssTone = mapCssTone(active.tone);

  return (
    <section className="dh-island-wrap" aria-label="Dynamic Island Kontrol Ekosistem">
      <div
        className="dh-island-shell"
        data-expanded={isExpanded ? 'true' : 'false'}
        data-tone={cssTone}
      >
        <button
          type="button"
          className="dh-island-pill"
          aria-expanded={isExpanded}
          aria-label={`Dynamic Island: ${active.compactTitle} · ${active.compactSubtitle}`}
          onClick={() => {
            onTriggerTaptic('tap');
            setInternalExpanded((prev) => !prev);
          }}
        >
          <span className="dh-island-left">
            <span className="dh-island-dot" data-tone={cssTone} aria-hidden="true" />
            <span className="dh-island-icon" aria-hidden="true">
              {renderKindIcon(active.kind)}
            </span>
            <span className="dh-island-label">
              {active.compactTitle} · {active.compactSubtitle}
            </span>
          </span>

          <span className="dh-island-right">
            <span className="dh-island-badge" data-tone={cssTone}>
              {active.badge}
            </span>
            <span className="dh-island-chevron" aria-hidden="true">
              <svg width="14" height="14" viewBox="0 0 20 20" fill="none">
                <path
                  d="M6 8L10 12L14 8"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
          </span>
        </button>

        <div className="dh-island-expanded" aria-hidden={!isExpanded}>
          <div className="dh-island-expanded-inner">
            <div className="dh-island-body">
              {items.length > 1 ? (
                <div className="dh-island-tabs" role="tablist" aria-label="Pilih aktivitas ekosistem">
                  {items.map((item) => {
                    const isSelected = item.kind === active.kind;
                    const itemTone = mapCssTone(item.tone);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="tab"
                        tabIndex={isExpanded ? 0 : -1}
                        aria-selected={isSelected}
                        data-tone={itemTone}
                        className="dh-island-tab-btn"
                        onClick={() => {
                          onTriggerTaptic('tap');
                          setSelectedKind(item.kind);
                        }}
                      >
                        {item.badge}
                      </button>
                    );
                  })}
                </div>
              ) : null}

              <div className="dh-island-detail-card">
                <div className="dh-island-detail-head">
                  <span className="dh-island-detail-title">{active.expandedHeadline}</span>
                  {typeof active.progressPercent === 'number' ? (
                    <span className="dh-island-detail-pct tabular">
                      {active.progressPercent}%
                    </span>
                  ) : null}
                </div>
                <p className="dh-island-detail-copy">{active.expandedDetail}</p>

                {typeof active.progressPercent === 'number' ? (
                  <div
                    className="dh-island-progress-track"
                    role="progressbar"
                    aria-valuenow={active.progressPercent}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label="Progres sesi aktif"
                  >
                    <div
                      className="dh-island-progress-fill"
                      data-tone={cssTone}
                      style={{
                        transform: `scaleX(${Math.max(0.03, active.progressPercent / 100)})`,
                      }}
                    />
                  </div>
                ) : null}

                {active.stages && active.stages.length > 0 ? (
                  <ol className="dh-island-stepper" aria-label="Tahapan perjalanan menuju WH-A">
                    {active.stages.map((stage) => (
                      <li
                        key={stage.label}
                        className="dh-island-step"
                        data-done={stage.done ? 'true' : 'false'}
                        data-active={stage.active ? 'true' : 'false'}
                      >
                        <span className="dh-island-step-dot" aria-hidden="true" />
                        <span className="dh-island-step-label">{stage.label}</span>
                      </li>
                    ))}
                  </ol>
                ) : null}
              </div>

              <div className="dh-island-actions">
                <button
                  type="button"
                  tabIndex={isExpanded ? 0 : -1}
                  className="dh-btn dh-btn-primary dh-island-cta"
                  onClick={() => {
                    onTriggerTaptic('tap');
                    setInternalExpanded(false);
                    onAction(active.ctaTarget);
                  }}
                >
                  {active.ctaLabel}
                </button>
                <button
                  type="button"
                  tabIndex={isExpanded ? 0 : -1}
                  className="dh-btn dh-island-close"
                  onClick={handleClose}
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
