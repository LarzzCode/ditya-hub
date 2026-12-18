import React, { useCallback, useEffect, useRef } from 'react';
import {
  computePointerTilt,
  type HomeWidgetId,
  type HomeWidgetSize,
  type SpatialTiltVector,
} from '../lib/homeLayoutEngine';
import type { TapticKind } from '../lib/tapticEngine';

interface SpatialTiltCardProps {
  widgetId: HomeWidgetId;
  title: string;
  size: HomeWidgetSize;
  index: number;
  totalVisible: number;
  jiggleMode: boolean;
  tiltEnabled: boolean;
  gyroTilt: SpatialTiltVector | null;
  isDragged: boolean;
  isDragOver: boolean;
  onDragStart: (id: HomeWidgetId) => void;
  onDragOver: (id: HomeWidgetId) => void;
  onDragLeave: (id: HomeWidgetId) => void;
  onDrop: (targetId: HomeWidgetId) => void;
  onDragEnd: () => void;
  onMoveStep: (id: HomeWidgetId, delta: -1 | 1) => void;
  onToggleSize: (id: HomeWidgetId) => void;
  onHideWidget: (id: HomeWidgetId) => void;
  onRequestJiggleMode: () => void;
  onTriggerTaptic?: (kind: TapticKind) => void;
  children: React.ReactNode;
}

/**
 * Spatial 3D card wrapper providing VisionOS pointer/gyroscope depth tilt
 * and iPhone-style long-press Jiggle Mode drag/reorder/resize/hide controls.
 */
export const SpatialTiltCard: React.FC<SpatialTiltCardProps> = ({
  widgetId,
  title,
  size,
  index,
  totalVisible,
  jiggleMode,
  tiltEnabled,
  gyroTilt,
  isDragged,
  isDragOver,
  onDragStart,
  onDragOver,
  onDragLeave,
  onDrop,
  onDragEnd,
  onMoveStep,
  onToggleSize,
  onHideWidget,
  onRequestJiggleMode,
  onTriggerTaptic,
  children,
}) => {
  const surfaceRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const pointerHoveringRef = useRef(false);
  const pressTimerRef = useRef<number | null>(null);
  const pressOriginRef = useRef<{ x: number; y: number } | null>(null);

  const applySurfaceVars = useCallback(
    (vars: { rx: string; ry: string; gx: string; gy: string; active: string; scale: string }) => {
      const el = surfaceRef.current;
      if (!el) return;
      el.style.setProperty('--tilt-rx', vars.rx);
      el.style.setProperty('--tilt-ry', vars.ry);
      el.style.setProperty('--glare-x', vars.gx);
      el.style.setProperty('--glare-y', vars.gy);
      el.style.setProperty('--tilt-active', vars.active);
      el.style.setProperty('--tilt-scale', vars.scale);
    },
    []
  );

  const resetSurfaceTilt = useCallback(() => {
    applySurfaceVars({
      rx: '0deg',
      ry: '0deg',
      gx: '50%',
      gy: '50%',
      active: '0',
      scale: '1',
    });
  }, [applySurfaceVars]);

  useEffect(() => {
    if (!tiltEnabled || jiggleMode) {
      pointerHoveringRef.current = false;
      resetSurfaceTilt();
      return;
    }
    if (!pointerHoveringRef.current && gyroTilt) {
      applySurfaceVars({
        rx: `${gyroTilt.rotateX}deg`,
        ry: `${gyroTilt.rotateY}deg`,
        gx: `${gyroTilt.glareX}%`,
        gy: `${gyroTilt.glareY}%`,
        active: '0.68',
        scale: '1',
      });
    } else if (!pointerHoveringRef.current && !gyroTilt) {
      resetSurfaceTilt();
    }
  }, [applySurfaceVars, gyroTilt, jiggleMode, resetSurfaceTilt, tiltEnabled]);

  useEffect(() => {
    return () => {
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
      if (pressTimerRef.current) window.clearTimeout(pressTimerRef.current);
    };
  }, []);

  const clearLongPress = useCallback(() => {
    if (pressTimerRef.current) {
      window.clearTimeout(pressTimerRef.current);
      pressTimerRef.current = null;
    }
    pressOriginRef.current = null;
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (jiggleMode) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('input, textarea, select, [data-no-jiggle="true"]')) return;

    clearLongPress();
    pressOriginRef.current = { x: e.clientX, y: e.clientY };
    pressTimerRef.current = window.setTimeout(() => {
      pressTimerRef.current = null;
      pressOriginRef.current = null;
      onTriggerTaptic?.('toggle');
      onRequestJiggleMode();
    }, 550);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pressOriginRef.current) {
      const dx = e.clientX - pressOriginRef.current.x;
      const dy = e.clientY - pressOriginRef.current.y;
      if (Math.hypot(dx, dy) > 10) {
        clearLongPress();
      }
    }

    if (!tiltEnabled || jiggleMode) return;
    if (e.pointerType === 'touch') return;
    const el = surfaceRef.current;
    if (!el) return;

    pointerHoveringRef.current = true;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const normX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const normY = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    const maxDeg = size === 'wide' ? 3.8 : 5.5;
    const vector = computePointerTilt(normX, normY, maxDeg);

    if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
    rafRef.current = window.requestAnimationFrame(() => {
      applySurfaceVars({
        rx: `${vector.rotateX}deg`,
        ry: `${vector.rotateY}deg`,
        gx: `${vector.glareX}%`,
        gy: `${vector.glareY}%`,
        active: '1',
        scale: '1.01',
      });
    });
  };

  const handlePointerLeave = () => {
    clearLongPress();
    pointerHoveringRef.current = false;
    if (rafRef.current) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (gyroTilt && tiltEnabled && !jiggleMode) {
      applySurfaceVars({
        rx: `${gyroTilt.rotateX}deg`,
        ry: `${gyroTilt.rotateY}deg`,
        gx: `${gyroTilt.glareX}%`,
        gy: `${gyroTilt.glareY}%`,
        active: '0.68',
        scale: '1',
      });
    } else {
      resetSurfaceTilt();
    }
  };

  const canMovePrev = index > 0;
  const canMoveNext = index < totalVisible - 1;
  const canHide = totalVisible > 1;

  return (
    <div
      className="ios-spatial-slot"
      data-widget-id={widgetId}
      data-size={size}
      data-jiggle={jiggleMode ? 'true' : 'false'}
      data-phase={index % 2 === 0 ? 'a' : 'b'}
      data-dragged={isDragged ? 'true' : 'false'}
      data-drag-over={isDragOver ? 'true' : 'false'}
      style={{ viewTransitionName: `ios-widget-${widgetId}` } as React.CSSProperties}
      draggable={jiggleMode}
      onDragStart={(e) => {
        if (!jiggleMode) return;
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', widgetId);
        onDragStart(widgetId);
      }}
      onDragOver={(e) => {
        if (!jiggleMode) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        onDragOver(widgetId);
      }}
      onDragLeave={() => {
        if (!jiggleMode) return;
        onDragLeave(widgetId);
      }}
      onDrop={(e) => {
        if (!jiggleMode) return;
        e.preventDefault();
        onDrop(widgetId);
      }}
      onDragEnd={onDragEnd}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={clearLongPress}
      onPointerCancel={clearLongPress}
      onPointerLeave={handlePointerLeave}
    >
      <div ref={surfaceRef} className="ios-spatial-card-surface">
        {jiggleMode ? (
          <div className="ios-jiggle-controls" role="toolbar" aria-label={`Atur widget ${title}`}>
            <button
              type="button"
              className="ios-jiggle-hide-btn"
              disabled={!canHide}
              onClick={() => {
                onTriggerTaptic?.('tap');
                onHideWidget(widgetId);
              }}
              aria-label={`Sembunyikan widget ${title}`}
              title={canHide ? 'Sembunyikan widget' : 'Minimal 1 widget harus tampil'}
            >
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path d="M3.5 8H12.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
              </svg>
            </button>

            <span className="ios-jiggle-name-tag">{title}</span>

            <div className="ios-jiggle-btn-group">
              <button
                type="button"
                className="ios-jiggle-pill-btn"
                onClick={() => {
                  onTriggerTaptic?.('tap');
                  onToggleSize(widgetId);
                }}
                aria-label={`Ubah ukuran ${title} ke ${size === 'wide' ? 'Ringkas' : 'Lebar'}`}
              >
                {size === 'wide' ? 'Ringkas' : 'Lebar'}
              </button>

              <button
                type="button"
                className="ios-jiggle-pill-btn ios-jiggle-step-btn"
                disabled={!canMovePrev}
                onClick={() => {
                  onTriggerTaptic?.('tap');
                  onMoveStep(widgetId, -1);
                }}
                aria-label={`Geser ${title} lebih awal`}
              >
                <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <path
                    d="M10 3.5L5.5 8L10 12.5"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>

              <button
                type="button"
                className="ios-jiggle-pill-btn ios-jiggle-step-btn"
                disabled={!canMoveNext}
                onClick={() => {
                  onTriggerTaptic?.('tap');
                  onMoveStep(widgetId, 1);
                }}
                aria-label={`Geser ${title} lebih akhir`}
              >
                <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <path
                    d="M6 3.5L10.5 8L6 12.5"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
            </div>
          </div>
        ) : null}

        <div className={`ios-spatial-content ${jiggleMode ? 'ios-spatial-content-locked' : ''}`}>
          {children}
        </div>

        <div className="ios-spatial-glare" aria-hidden="true" />
      </div>
    </div>
  );
};
