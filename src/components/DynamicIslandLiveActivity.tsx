import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import type {
  LiveActivityCtaTarget,
  LiveActivityItem,
  LiveActivityKind,
} from '../lib/liveActivity';
import type { TapticKind } from '../lib/tapticEngine';

interface DynamicIslandLiveActivityProps {
  activities: LiveActivityItem[];
  onAction: (target: LiveActivityCtaTarget) => void;
  onTriggerTaptic?: (kind: TapticKind) => void;
}

function renderActivityIcon(kind: LiveActivityKind): React.ReactNode {
  if (kind === 'rain_alert') {
    return (
      <svg width="15" height="15" viewBox="0 0 20 20" fill="none" aria-hidden="true">
        <path
          d="M5.5 13.5H14.5C16.1 13.5 17.3 12.3 17.3 10.8C17.3 9.4 16.2 8.2 14.8 8C14.2 5.6 12.1 4 9.6 4C6.8 4 4.5 6.3 4.5 9.1C3.5 9.5 2.8 10.4 2.8 11.4C2.8 12.6 3.9 13.5 5.5 13.5Z"
          stroke="currentColor"
          strokeWidth="1.65"
          strokeLinejoin="round"
        />
        <path
          d="M7.5 16L6.6 18M11 16L10.1 18M14.5 16L13.6 18"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (kind === 'quran_progress') {
    return (
      <svg width="15" height="15" viewBox="0 0 20 20" fill="none" aria-hidden="true">
        <path
          d="M3.5 5.8C3.5 4.8 4.3 4 5.3 4H9.2C9.8 4 10 4.4 10 5V16C10 15.4 9.6 15 9 15H5.3C4.3 15 3.5 14.2 3.5 13.2V5.8ZM16.5 5.8C16.5 4.8 15.7 4 14.7 4H10.8C10.2 4 10 4.4 10 5V16C10 15.4 10.4 15 11 15H14.7C15.7 15 16.5 14.2 16.5 13.2V5.8Z"
          stroke="currentColor"
          strokeWidth="1.6"
        />
      </svg>
    );
  }

  return (
    <svg width="15" height="15" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <circle cx="10" cy="10" r="6.8" stroke="currentColor" strokeWidth="1.65" />
      <path
        d="M10 6.2V10L12.7 11.6"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export const DynamicIslandLiveActivity: React.FC<DynamicIslandLiveActivityProps> = ({
  activities,
  onAction,
  onTriggerTaptic,
}) => {
  const panelId = useId();
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [selectedKind, setSelectedKind] = useState<LiveActivityKind | null>(null);

  const primaryActivity = activities[0];

  const activeActivity = useMemo(() => {
    if (activities.length === 0) return null;
    if (expanded && selectedKind) {
      return activities.find((item) => item.id === selectedKind) || primaryActivity;
    }
    return primaryActivity;
  }, [activities, expanded, primaryActivity, selectedKind]);

  useEffect(() => {
    if (!expanded) return;
    const onPointerDown = (e: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setExpanded(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setExpanded(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [expanded]);

  if (!activeActivity) return null;

  const scaleFactor = Math.max(0.03, Math.min(1, activeActivity.progressPercent / 100));

  return (
    <div ref={wrapRef} className="dh-island-wrap">
      <div
        className="dh-island-shell"
        data-expanded={expanded ? 'true' : 'false'}
        data-tone={activeActivity.tone}
      >
        <button
          type="button"
          className="dh-island-pill"
          aria-expanded={expanded}
          aria-controls={panelId}
          aria-label={`Live Activity: ${activeActivity.pillLabel}. Ketuk untuk ${expanded ? 'menutup' : 'melihat detail'}.`}
          onClick={() => {
            onTriggerTaptic?.('tap');
            setExpanded((prev) => {
              const next = !prev;
              if (next && !selectedKind) {
                setSelectedKind(activeActivity.id);
              }
              return next;
            });
          }}
        >
          <span className="dh-island-left">
            <span className="dh-island-dot" data-tone={activeActivity.tone} aria-hidden="true" />
            <span className="dh-island-icon" aria-hidden="true">
              {renderActivityIcon(activeActivity.id)}
            </span>
            <span className="dh-island-label tabular">{activeActivity.pillLabel}</span>
          </span>

          <span className="dh-island-right">
            <span className="dh-island-badge tabular" data-tone={activeActivity.tone}>
              {activeActivity.pillBadge}
            </span>
            <span className="dh-island-chevron" aria-hidden="true">
              <svg width="13" height="13" viewBox="0 0 20 20" fill="none">
                <path
                  d="M5.5 7.5L10 12L14.5 7.5"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
          </span>
        </button>

        <div id={panelId} className="dh-island-expanded" aria-hidden={!expanded}>
          <div className="dh-island-expanded-inner">
            <div className="dh-island-body">
              <div className="dh-island-tabs" role="tablist" aria-label="Pilih stream Live Activity">
                {activities.map((item) => {
                  const active = item.id === activeActivity.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      tabIndex={expanded ? 0 : -1}
                      onClick={() => {
                        onTriggerTaptic?.('tap');
                        setSelectedKind(item.id);
                      }}
                      className="dh-island-tab-btn"
                      data-tone={item.tone}
                    >
                      {item.shortTabLabel}
                    </button>
                  );
                })}
              </div>

              <div className="dh-island-detail-card">
                <div className="dh-island-detail-head">
                  <span className="dh-island-detail-title">{activeActivity.headline}</span>
                  <span className="dh-island-detail-pct tabular">{activeActivity.progressPercent}%</span>
                </div>
                <p className="dh-island-detail-copy">{activeActivity.detail}</p>
                <div className="dh-island-progress-track" aria-hidden="true">
                  <span
                    className="dh-island-progress-fill"
                    data-tone={activeActivity.tone}
                    style={{ transform: `scaleX(${scaleFactor})` }}
                  />
                </div>
              </div>

              <div className="dh-island-actions">
                <button
                  type="button"
                  tabIndex={expanded ? 0 : -1}
                  onClick={() => {
                    onTriggerTaptic?.('tap');
                    setExpanded(false);
                    onAction(activeActivity.ctaTarget);
                  }}
                  className="dh-btn dh-btn-primary dh-island-cta"
                >
                  {activeActivity.ctaLabel}
                </button>
                <button
                  type="button"
                  tabIndex={expanded ? 0 : -1}
                  onClick={() => {
                    onTriggerTaptic?.('tap');
                    setExpanded(false);
                  }}
                  className="dh-btn dh-island-close"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
