import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  DEFAULT_GRAVITY_Y,
  DONE_ZONE_HEIGHT,
  computeGravityFromGyro,
  createGravityBodies,
  hitTestGravityBody,
  isPointInDoneZone,
  shakeGravityBodies,
  spawnCompletionParticles,
  stepGravityParticles,
  stepGravityWorld,
  syncGravityBodiesWithHabits,
  type GravityBody,
  type GravityParticle,
  type GravityVector,
} from '../lib/gravityPhysicsEngine';
import { normalizeScreenAngle } from '../lib/homeLayoutEngine';
import type { ProductivityHabit, ProductivityTone } from '../lib/productivityEngine';
import type { TapticKind } from '../lib/tapticEngine';

interface ProductivityGravityArenaProps {
  habits: readonly ProductivityHabit[];
  doneSet: ReadonlySet<string>;
  selectedDate: string;
  onToggleHabit: (isoDate: string, habitId: string) => void;
  onTriggerTaptic?: (kind: TapticKind) => void;
}

const TONE_HEX: Record<ProductivityTone, string> = {
  cobalt: '#2563EB',
  indigo: '#4F46E5',
  violet: '#6D28D9',
  emerald: '#059669',
  amber: '#D97706',
};

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function fitTextEllipsis(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let trimmed = text;
  while (trimmed.length > 3 && ctx.measureText(`${trimmed}...`).width > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  return `${trimmed}...`;
}

function detectDarkMode(): boolean {
  if (typeof document === 'undefined') return true;
  const meta = document.querySelector('meta[name="color-scheme"]')?.getAttribute('content');
  if (meta === 'light') return false;
  if (meta === 'dark') return true;
  return Boolean(window.matchMedia?.('(prefers-color-scheme: dark)').matches);
}

export const ProductivityGravityArena: React.FC<ProductivityGravityArenaProps> = ({
  habits,
  doneSet,
  selectedDate,
  onToggleHabit,
  onTriggerTaptic,
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const bodiesRef = useRef<GravityBody[]>([]);
  const particlesRef = useRef<GravityParticle[]>([]);
  const gravityRef = useRef<GravityVector>({ gx: 0, gy: DEFAULT_GRAVITY_Y });
  const sizeRef = useRef<{ width: number; height: number }>({ width: 320, height: 340 });

  const dragRef = useRef<{
    id: string;
    pointerId: number;
    offsetX: number;
    offsetY: number;
    startX: number;
    startY: number;
    startTime: number;
    lastX: number;
    lastY: number;
    lastTime: number;
    vx: number;
    vy: number;
  } | null>(null);
  const hoverDoneZoneRef = useRef(false);

  const [gyroState, setGyroState] = useState<'idle' | 'active' | 'needs_permission' | 'unsupported'>(() => {
    if (typeof window === 'undefined' || typeof DeviceOrientationEvent === 'undefined') {
      return 'unsupported';
    }
    const devOri = DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<string>;
    };
    return typeof devOri.requestPermission === 'function' ? 'needs_permission' : 'idle';
  });
  const [hintText, setHintText] = useState('Ketuk kapsul atau lempar ke Zona Tuntas di bawah.');

  const doneSetRef = useRef(doneSet);
  doneSetRef.current = doneSet;
  const habitsRef = useRef(habits);
  habitsRef.current = habits;
  const selectedDateRef = useRef(selectedDate);
  selectedDateRef.current = selectedDate;
  const onToggleRef = useRef(onToggleHabit);
  onToggleRef.current = onToggleHabit;
  const onTapticRef = useRef(onTriggerTaptic);
  onTapticRef.current = onTriggerTaptic;

  const drawFrame = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { width, height } = sizeRef.current;
    const isLite =
      typeof document !== 'undefined' &&
      document.documentElement?.getAttribute('data-perf') === 'lite';
    const dpr = isLite ? 1 : Math.min(2, window.devicePixelRatio || 1);
    const targetW = Math.round(width * dpr);
    const targetH = Math.round(height * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const isDark = detectDarkMode();

    // Subtle arena background tint
    const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
    if (isDark) {
      bgGrad.addColorStop(0, 'rgba(19, 27, 49, 0.72)');
      bgGrad.addColorStop(1, 'rgba(11, 17, 33, 0.92)');
    } else {
      bgGrad.addColorStop(0, 'rgba(241, 245, 255, 0.92)');
      bgGrad.addColorStop(1, 'rgba(226, 234, 248, 0.96)');
    }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // Bottom "Zona Tuntas" drop zone
    const zoneY = height - DONE_ZONE_HEIGHT;
    const zoneHighlight = hoverDoneZoneRef.current;
    ctx.save();
    drawRoundedRect(ctx, 8, zoneY + 4, width - 16, DONE_ZONE_HEIGHT - 12, 16);
    ctx.fillStyle = zoneHighlight
      ? isDark
        ? 'rgba(16, 185, 129, 0.28)'
        : 'rgba(16, 185, 129, 0.22)'
      : isDark
      ? 'rgba(6, 78, 59, 0.34)'
      : 'rgba(209, 250, 229, 0.72)';
    ctx.fill();
    ctx.setLineDash([6, 5]);
    ctx.lineWidth = zoneHighlight ? 2 : 1.4;
    ctx.strokeStyle = zoneHighlight
      ? '#34D399'
      : isDark
      ? 'rgba(52, 211, 153, 0.52)'
      : 'rgba(5, 150, 105, 0.55)';
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = isDark ? '#A7F3D0' : '#065F46';
    ctx.font = '700 11px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      zoneHighlight ? 'Lepas di sini untuk menuntaskan' : 'Zona Tuntas',
      width / 2,
      height - 19
    );
    ctx.restore();

    // Draw habit capsules
    const bodies = bodiesRef.current;
    for (const body of bodies) {
      ctx.save();
      ctx.translate(body.x, body.y);
      ctx.rotate(body.angle);

      const hw = body.width / 2;
      const hh = body.height / 2;
      const accent = TONE_HEX[body.tone] || '#2563EB';

      // Elevation shadow
      ctx.shadowColor = body.dragged
        ? 'rgba(0, 0, 0, 0.34)'
        : isDark
        ? 'rgba(0, 0, 0, 0.28)'
        : 'rgba(15, 23, 42, 0.14)';
      ctx.shadowBlur = body.dragged ? 16 : 8;
      ctx.shadowOffsetY = body.dragged ? 8 : 4;

      drawRoundedRect(ctx, -hw, -hh, body.width, body.height, hh);
      if (body.done) {
        ctx.fillStyle = isDark ? '#064E3B' : '#D1FAE5';
      } else {
        ctx.fillStyle = accent;
      }
      ctx.fill();

      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      // Specular top border
      ctx.lineWidth = body.done ? 1.8 : 1.2;
      ctx.strokeStyle = body.done
        ? isDark
          ? '#34D399'
          : '#059669'
        : 'rgba(255, 255, 255, 0.28)';
      ctx.stroke();

      // Check circle on the left side
      const cx = -hw + 20;
      ctx.beginPath();
      ctx.arc(cx, 0, 9.5, 0, Math.PI * 2);
      if (body.done) {
        ctx.fillStyle = '#059669';
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(cx - 4, 0.2);
        ctx.lineTo(cx - 1.1, 3.2);
        ctx.lineTo(cx + 4.4, -3);
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2.1;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.stroke();
      } else {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }

      // Label text
      ctx.fillStyle = body.done ? (isDark ? '#A7F3D0' : '#065F46') : '#FFFFFF';
      ctx.font = '700 12.5px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      const label = fitTextEllipsis(ctx, body.title, body.width - 48);
      ctx.fillText(label, -hw + 36, 0.5);

      ctx.restore();
    }

    // Draw completion burst particles
    for (const p of particlesRef.current) {
      const alpha = Math.max(0, 1 - p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }, []);

  // Sync stage size and initialize/reconcile bodies cleanly.
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;

    const measure = () => {
      const rect = stage.getBoundingClientRect();
      const width = Math.max(260, Math.round(rect.width || 320));
      const height = Math.max(300, width >= 540 ? 320 : 360);
      sizeRef.current = { width, height };
      if (canvasRef.current) {
        canvasRef.current.style.width = `${width}px`;
        canvasRef.current.style.height = `${height}px`;
      }
      if (bodiesRef.current.length === 0) {
        bodiesRef.current = createGravityBodies(habitsRef.current, doneSetRef.current, width, height);
      } else {
        bodiesRef.current = syncGravityBodiesWithHabits(
          bodiesRef.current,
          habitsRef.current,
          doneSetRef.current,
          width,
          height
        );
      }
      drawFrame();
    };

    let roRaf = 0;
    measure();
    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            if (roRaf) window.cancelAnimationFrame(roRaf);
            roRaf = window.requestAnimationFrame(() => {
              roRaf = 0;
              measure();
            });
          })
        : null;
    ro?.observe(stage);
    return () => {
      if (roRaf) window.cancelAnimationFrame(roRaf);
      ro?.disconnect();
    };
  }, [drawFrame]);

  const wakeLoopRef = useRef<(() => void) | null>(null);

  // Reconcile bodies whenever habits or completion states change.
  useEffect(() => {
    const { width, height } = sizeRef.current;
    if (bodiesRef.current.length === 0) {
      bodiesRef.current = createGravityBodies(habits, doneSet, width, height);
    } else {
      bodiesRef.current = syncGravityBodiesWithHabits(
        bodiesRef.current,
        habits,
        doneSet,
        width,
        height
      );
    }
    drawFrame();
    wakeLoopRef.current?.();
  }, [doneSet, drawFrame, habits]);

  // 60fps physics loop (respects prefers-reduced-motion: reduce; auto-sleeps in lite mode).
  useEffect(() => {
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      drawFrame();
      wakeLoopRef.current = null;
      return;
    }

    let rafId = 0;
    let lastTs = performance.now();
    let frameCount = 0;
    let running = false;

    const tick = (now: number) => {
      const dt = Math.min(0.032, Math.max(0.004, (now - lastTs) / 1000));
      lastTs = now;
      frameCount += 1;
      const { width, height } = sizeRef.current;
      stepGravityWorld(bodiesRef.current, gravityRef.current, width, height, dt);
      if (particlesRef.current.length > 0) {
        particlesRef.current = stepGravityParticles(particlesRef.current, dt);
      }
      drawFrame();

      const isLite =
        typeof document !== 'undefined' &&
        document.documentElement?.getAttribute('data-perf') === 'lite';
      if (isLite && frameCount >= 45 && !dragRef.current && particlesRef.current.length === 0) {
        let maxSpeed = 0;
        for (const b of bodiesRef.current) {
          const sp = Math.hypot(b.vx, b.vy);
          if (sp > maxSpeed) maxSpeed = sp;
        }
        if (maxSpeed < 6) {
          running = false;
          rafId = 0;
          return;
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    const wake = () => {
      frameCount = 0;
      if (running) return;
      running = true;
      lastTs = performance.now();
      rafId = window.requestAnimationFrame(tick);
    };

    wakeLoopRef.current = wake;
    wake();
    return () => {
      running = false;
      wakeLoopRef.current = null;
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [drawFrame]);

  // Mobile gyroscope gravity listener (disabled in lite mode to save CPU/GPU).
  useEffect(() => {
    const isLite =
      typeof document !== 'undefined' &&
      document.documentElement?.getAttribute('data-perf') === 'lite';
    if (
      typeof window === 'undefined' ||
      isLite ||
      gyroState === 'needs_permission' ||
      gyroState === 'unsupported'
    ) {
      gravityRef.current = { gx: 0, gy: DEFAULT_GRAVITY_Y };
      return;
    }
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return;
    }

    const onOrientation = (event: DeviceOrientationEvent) => {
      if (event.beta === null && event.gamma === null) return;
      const rawAngle =
        window.screen?.orientation?.angle ??
        (window as Window & { orientation?: number }).orientation ??
        0;
      const screenAngle = normalizeScreenAngle(rawAngle);
      gravityRef.current = computeGravityFromGyro(event.beta, event.gamma, screenAngle);
      if (gyroState !== 'active') setGyroState('active');
    };

    window.addEventListener('deviceorientation', onOrientation, { passive: true });
    return () => {
      window.removeEventListener('deviceorientation', onOrientation);
      gravityRef.current = { gx: 0, gy: DEFAULT_GRAVITY_Y };
    };
  }, [gyroState]);

  const handleRequestGyro = async () => {
    const devOri = DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<string>;
    };
    if (typeof devOri.requestPermission !== 'function') return;
    try {
      const state = await devOri.requestPermission();
      if (state === 'granted') {
        setGyroState('active');
        setHintText('Sensor aktif. Miringkan iPhone untuk menggeser kapsul.');
        onTapticRef.current?.('success');
      } else {
        setHintText('Izin sensor ditolak. Tarik atau ketuk kapsul secara manual.');
      }
    } catch {
      setHintText('Sensor tidak tersedia pada browser ini.');
    }
  };

  const handleShake = () => {
    onTapticRef.current?.('toggle');
    shakeGravityBodies(bodiesRef.current);
    const { width, height } = sizeRef.current;
    particlesRef.current = [
      ...particlesRef.current,
      ...spawnCompletionParticles(width / 2, height * 0.45, '#60A5FA', 10),
    ];
    drawFrame();
    wakeLoopRef.current?.();
  };

  const getLocalPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const toggleHabitWithBurst = (body: GravityBody) => {
    const willComplete = !body.done;
    onTapticRef.current?.(willComplete ? 'success' : 'tap');
    onToggleRef.current(selectedDateRef.current, body.id);
    particlesRef.current = [
      ...particlesRef.current,
      ...spawnCompletionParticles(body.x, body.y, willComplete ? '#10B981' : '#60A5FA', 14),
    ];
    wakeLoopRef.current?.();
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const { x, y } = getLocalPoint(e);
    const hit = hitTestGravityBody(bodiesRef.current, x, y);
    if (!hit) return;

    e.currentTarget.setPointerCapture?.(e.pointerId);
    hit.dragged = true;
    hit.vx = 0;
    hit.vy = 0;
    hit.omega = 0;
    const now = performance.now();
    dragRef.current = {
      id: hit.id,
      pointerId: e.pointerId,
      offsetX: x - hit.x,
      offsetY: y - hit.y,
      startX: x,
      startY: y,
      startTime: now,
      lastX: x,
      lastY: y,
      lastTime: now,
      vx: 0,
      vy: 0,
    };
    hoverDoneZoneRef.current = !hit.done && isPointInDoneZone(y, sizeRef.current.height);
    onTapticRef.current?.('tap');
    wakeLoopRef.current?.();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const body = bodiesRef.current.find((b) => b.id === drag.id);
    if (!body) return;

    const { x, y } = getLocalPoint(e);
    const now = performance.now();
    const dt = Math.max(0.008, (now - drag.lastTime) / 1000);
    drag.vx = (x - drag.lastX) / dt;
    drag.vy = (y - drag.lastY) / dt;
    drag.lastX = x;
    drag.lastY = y;
    drag.lastTime = now;

    const { width, height } = sizeRef.current;
    const halfW = body.width / 2;
    const halfH = body.height / 2;
    body.x = Math.min(width - halfW - 8, Math.max(halfW + 8, x - drag.offsetX));
    body.y = Math.min(height - halfH - 8, Math.max(halfH + 8, y - drag.offsetY));
    hoverDoneZoneRef.current = !body.done && isPointInDoneZone(body.y, height);
    drawFrame();
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    dragRef.current = null;
    hoverDoneZoneRef.current = false;

    const body = bodiesRef.current.find((b) => b.id === drag.id);
    if (!body) return;
    body.dragged = false;

    const { x, y } = getLocalPoint(e);
    const dist = Math.hypot(x - drag.startX, y - drag.startY);
    const elapsed = performance.now() - drag.startTime;

    if (dist < 10 && elapsed < 320) {
      toggleHabitWithBurst(body);
      return;
    }

    const droppedInDoneZone = isPointInDoneZone(body.y, sizeRef.current.height);
    if (!body.done && droppedInDoneZone) {
      toggleHabitWithBurst(body);
    } else if (body.done && !droppedInDoneZone && body.y < sizeRef.current.height - DONE_ZONE_HEIGHT - 30) {
      toggleHabitWithBurst(body);
    }

    body.vx = Math.max(-720, Math.min(720, drag.vx * 0.65));
    body.vy = Math.max(-720, Math.min(720, drag.vy * 0.65));
    body.omega = (drag.vx / 500) * 1.1;
    drawFrame();
  };

  return (
    <div className="ios-grav-wrap">
      <div className="ios-grav-toolbar">
        <span className="ios-grav-hint">{hintText}</span>
        <div className="ios-grav-toolbar-actions">
          {gyroState === 'needs_permission' ? (
            <button type="button" className="dh-btn ios-grav-btn" onClick={() => void handleRequestGyro()}>
              Aktifkan Sensor
            </button>
          ) : null}
          <button type="button" className="dh-btn ios-grav-btn" onClick={handleShake}>
            Kocok Ulang
          </button>
        </div>
      </div>

      <div ref={stageRef} className="ios-grav-stage" data-no-tab-swipe="true">
        <canvas
          ref={canvasRef}
          className="ios-grav-canvas"
          role="img"
          aria-label="Arena gravitasi target produktivitas harian. Ketuk kapsul atau seret ke Zona Tuntas."
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        />
      </div>
    </div>
  );
};
