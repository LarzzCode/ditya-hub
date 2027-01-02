import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  NEUTRAL_TILT_VECTOR,
  computePointerTilt,
  stepTiltSpring,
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
  gyroTargetRef: React.RefObject<SpatialTiltVector | null>;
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
 * Spatial 3D card wrapper powered by a 120Hz exponential spring LERP loop,
 * Haptic Touch press anticipation, and zero-shift floating iPhone Jiggle controls.
 */
export const SpatialTiltCard: React.FC<SpatialTiltCardProps> = ({
  widgetId,
  title,
  size,
  index,
  totalVisible,
  jiggleMode,
  tiltEnabled,
  gyroTargetRef,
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
  const loopRafRef = useRef<number | null>(null);
  const pointerHoveringRef = useRef(false);
  const pointerTargetRef = useRef<SpatialTiltVector>(NEUTRAL_TILT_VECTOR);
  const currentTiltRef = useRef<SpatialTiltVector>(NEUTRAL_TILT_VECTOR);
  const currentActiveRef = useRef(0);
  const currentScaleRef = useRef(1);

  const pressAnticipationTimerRef = useRef<number | null>(null);
  const pressTriggerTimerRef = useRef<number | null>(null);
  const pressOriginRef = useRef<{ x: number; y: number } | null>(null);
  const [isPressing, setIsPressing] = useState(false);

  const writeSurfaceVars = useCallback(
    (vec: SpatialTiltVector, active: number, scale: number, tilting: boolean) => {
      const el = surfaceRef.current;
      if (!el) return;
      el.setAttribute('data-tilting', tilting ? 'true' : 'false');
      el.style.setProperty('--tilt-rx', `${vec.rotateX}deg`);
      el.style.setProperty('--tilt-ry', `${vec.rotateY}deg`);
      el.style.setProperty('--glare-x', `${vec.glareX}%`);
      el.style.setProperty('--glare-y', `${vec.glareY}%`);
      el.style.setProperty('--tilt-active', active.toFixed(3));
      el.style.setProperty('--tilt-scale', scale.toFixed(4));
      el.style.setProperty('--shadow-x', `${(-vec.rotateY * 1.4).toFixed(2)}`);
      el.style.setProperty('--shadow-y', `${(vec.rotateX * 1.4).toFixed(2)}`);
    },
    []
  );

  const startSpringLoop = useCallback(() => {
    if (loopRafRef.current !== null) return;
    const isLite =
      typeof document !== 'undefined' &&
      document.documentElement?.getAttribute('data-perf') === 'lite';
    if (isLite) return;

    const tick = () => {
      const reducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      const liteNow =
        typeof document !== 'undefined' &&
        document.documentElement?.getAttribute('data-perf') === 'lite';

      if (!tiltEnabled || jiggleMode || reducedMotion || liteNow) {
        currentTiltRef.current = NEUTRAL_TILT_VECTOR;
        currentActiveRef.current = 0;
        currentScaleRef.current = 1;
        writeSurfaceVars(NEUTRAL_TILT_VECTOR, 0, 1, false);
        loopRafRef.current = null;
        return;
      }

      const gyro = gyroTargetRef.current;
      const isHovering = pointerHoveringRef.current;
      const targetVec = isHovering
        ? pointerTargetRef.current
        : gyro || NEUTRAL_TILT_VECTOR;
      const targetActive = isHovering ? 1 : gyro ? 0.68 : 0;
      const targetScale = isHovering ? 1.012 : 1;

      const { next, settled } = stepTiltSpring(currentTiltRef.current, targetVec, 0.16);
      const nextActive = currentActiveRef.current + (targetActive - currentActiveRef.current) * 0.16;
      const nextScale = currentScaleRef.current + (targetScale - currentScaleRef.current) * 0.18;

      currentTiltRef.current = next;
      currentActiveRef.current = nextActive;
      currentScaleRef.current = nextScale;

      const activeSettled = Math.abs(targetActive - nextActive) < 0.015;
      const scaleSettled = Math.abs(targetScale - nextScale) < 0.001;

      if (settled && activeSettled && scaleSettled && !isHovering && !gyro) {
        currentActiveRef.current = targetActive;
        currentScaleRef.current = targetScale;
        writeSurfaceVars(next, targetActive, targetScale, false);
        loopRafRef.current = null;
        return;
      }

      writeSurfaceVars(next, nextActive, nextScale, true);
      loopRafRef.current = window.requestAnimationFrame(tick);
    };

    loopRafRef.current = window.requestAnimationFrame(tick);
  }, [gyroTargetRef, jiggleMode, tiltEnabled, writeSurfaceVars]);

  useEffect(() => {
    const isLite =
      typeof document !== 'undefined' &&
      document.documentElement?.getAttribute('data-perf') === 'lite';
    if (!tiltEnabled || jiggleMode || isLite) {
      pointerHoveringRef.current = false;
      currentTiltRef.current = NEUTRAL_TILT_VECTOR;
      currentActiveRef.current = 0;
      currentScaleRef.current = 1;
      if (loopRafRef.current !== null) {
        window.cancelAnimationFrame(loopRafRef.current);
        loopRafRef.current = null;
      }
      writeSurfaceVars(NEUTRAL_TILT_VECTOR, 0, 1, false);
      return;
    }

    if (gyroTargetRef.current) {
      startSpringLoop();
    }
  }, [gyroTargetRef, jiggleMode, startSpringLoop, tiltEnabled, writeSurfaceVars]);

  // Listen passively for gyroscope activity changes to wake the spring loop on mobile.
  useEffect(() => {
    if (!tiltEnabled || jiggleMode || typeof window === 'undefined') return;
    if (document.documentElement?.getAttribute('data-perf') === 'lite') return;
    const onOrientationWake = () => {
      if (document.documentElement?.getAttribute('data-perf') === 'lite') return;
      if (gyroTargetRef.current) startSpringLoop();
    };
    window.addEventListener('deviceorientation', onOrientationWake, { passive: true });
    return () => window.removeEventListener('deviceorientation', onOrientationWake);
  }, [gyroTargetRef, jiggleMode, startSpringLoop, tiltEnabled]);

  useEffect(() => {
    return () => {
      if (loopRafRef.current !== null) window.cancelAnimationFrame(loopRafRef.current);
      if (pressAnticipationTimerRef.current) window.clearTimeout(pressAnticipationTimerRef.current);
      if (pressTriggerTimerRef.current) window.clearTimeout(pressTriggerTimerRef.current);
    };
  }, []);

  const clearLongPress = useCallback(() => {
    if (pressAnticipationTimerRef.current) {
      window.clearTimeout(pressAnticipationTimerRef.current);
      pressAnticipationTimerRef.current = null;
    }
    if (pressTriggerTimerRef.current) {
      window.clearTimeout(pressTriggerTimerRef.current);
      pressTriggerTimerRef.current = null;
    }
    pressOriginRef.current = null;
    setIsPressing(false);
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (jiggleMode) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('input, textarea, select, [data-no-jiggle="true"]')) return;

    clearLongPress();
    pressOriginRef.current = { x: e.clientX, y: e.clientY };
    pressAnticipationTimerRef.current = window.setTimeout(() => {
      setIsPressing(true);
    }, 120);
    pressTriggerTimerRef.current = window.setTimeout(() => {
      clearLongPress();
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

    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const normX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const normY = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    const maxDeg = size === 'wide' ? 3.8 : 5.5;
    pointerHoveringRef.current = true;
    pointerTargetRef.current = computePointerTilt(normX, normY, maxDeg);
    startSpringLoop();
  };

  const handlePointerLeave = () => {
    clearLongPress();
    pointerHoveringRef.current = false;
    pointerTargetRef.current = NEUTRAL_TILT_VECTOR;
    startSpringLoop();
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
      data-pressing={isPressing ? 'true' : 'false'}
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
      <div ref={surfaceRef} className="ios-spatial-card-surface" data-tilting="false">
        {jiggleMode ? (
          <>
            <button
              type="button"
              className="ios-jiggle-hide-badge"
              disabled={!canHide}
              onClick={() => {
                onTriggerTaptic?.('tap');
                onHideWidget(widgetId);
              }}
              aria-label={`Sembunyikan widget ${title}`}
              title={canHide ? 'Sembunyikan widget' : 'Minimal 1 widget harus tampil'}
            >
              <span className="ios-jiggle-hide-circle" aria-hidden="true">
                <svg width="13" height="13" viewBox="0 0 16 16" fill="none">
                  <path d="M3.5 8H12.5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
                </svg>
              </span>
            </button>

            <div className="ios-jiggle-float-pill" role="toolbar" aria-label={`Atur widget ${title}`}>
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
          </>
        ) : null}

        <div className={`ios-spatial-content ${jiggleMode ? 'ios-spatial-content-locked' : ''}`}>
          {children}
        </div>

        <div className="ios-spatial-glare" aria-hidden="true" />
      </div>
    </div>
  );
};
