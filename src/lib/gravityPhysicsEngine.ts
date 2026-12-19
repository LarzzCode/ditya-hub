import { normalizeScreenAngle, remapGyroToScreen } from './homeLayoutEngine';
import type { ProductivityHabit, ProductivityTone } from './productivityEngine';

export const DONE_ZONE_HEIGHT = 68;
export const DEFAULT_GRAVITY_Y = 980;
export const GRAVITY_MODE_STORAGE_KEY = 'ditya-hub-prod-mode-v1';

export interface GravityVector {
  gx: number;
  gy: number;
}

export interface GravityBody {
  id: string;
  title: string;
  category: string;
  tone: ProductivityTone;
  done: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  width: number;
  height: number;
  angle: number;
  omega: number;
  dragged: boolean;
}

export interface GravityParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  life: number;
  maxLife: number;
}

function clamp(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.min(max, Math.max(min, val));
}

function estimatePillSize(
  title: string,
  arenaWidth: number
): { width: number; height: number } {
  const safeArenaW = Math.max(260, arenaWidth);
  const compact = safeArenaW < 420;
  const maxW = Math.min(compact ? safeArenaW - 38 : 268, safeArenaW * 0.82);
  const minW = compact ? 132 : 148;
  const charW = compact ? 6.9 : 7.6;
  const width = Math.round(clamp(title.length * charW + 52, minW, maxW));
  const height = compact ? 44 : 46;
  return { width, height };
}

/**
 * Spawns all productivity habits as rigid-body capsules near the top of the
 * arena so they drop, bounce, and stack naturally on first reveal.
 */
export function createGravityBodies(
  habits: readonly ProductivityHabit[],
  doneSet: ReadonlySet<string>,
  arenaWidth: number,
  arenaHeight: number
): GravityBody[] {
  const safeW = Math.max(260, arenaWidth);
  const safeH = Math.max(280, arenaHeight);
  const activeTopMax = Math.max(120, safeH - DONE_ZONE_HEIGHT - 36);

  return habits.map((habit, idx) => {
    const { width, height } = estimatePillSize(habit.title, safeW);
    const done = doneSet.has(habit.id);
    const cols = safeW >= 540 ? 2 : 1;
    const colIdx = cols === 2 ? idx % 2 : 0;
    const rowIdx = cols === 2 ? Math.floor(idx / 2) : idx;

    const baseX =
      cols === 2
        ? colIdx === 0
          ? safeW * 0.3
          : safeW * 0.7
        : safeW * 0.5 + ((idx % 2 === 0 ? -1 : 1) * Math.min(34, safeW * 0.08));
    const minX = width / 2 + 12;
    const maxX = Math.max(minX, safeW - width / 2 - 12);
    const x = clamp(baseX, minX, maxX);

    const y = done
      ? clamp(safeH - DONE_ZONE_HEIGHT / 2 + (idx % 2 === 0 ? -4 : 4), height / 2 + 10, safeH - height / 2 - 8)
      : clamp(44 + rowIdx * 54, height / 2 + 10, activeTopMax);

    const jitterSign = idx % 2 === 0 ? 1 : -1;
    return {
      id: habit.id,
      title: habit.title,
      category: habit.category,
      tone: habit.tone,
      done,
      x,
      y,
      vx: done ? 0 : jitterSign * (18 + (idx % 3) * 14),
      vy: done ? 0 : 12 * idx,
      width,
      height,
      angle: done ? jitterSign * 0.03 : jitterSign * 0.08,
      omega: done ? 0 : jitterSign * 0.35,
      dragged: false,
    };
  });
}

/**
 * Reconciles live bodies with updated habits/checkmarks without resetting
 * physics motion of existing capsules.
 */
export function syncGravityBodiesWithHabits(
  prevBodies: readonly GravityBody[],
  habits: readonly ProductivityHabit[],
  doneSet: ReadonlySet<string>,
  arenaWidth: number,
  arenaHeight: number
): GravityBody[] {
  const safeW = Math.max(260, arenaWidth);
  const safeH = Math.max(280, arenaHeight);
  const prevMap = new Map(prevBodies.map((b) => [b.id, b]));

  return habits.map((habit, idx) => {
    const existing = prevMap.get(habit.id);
    const { width, height } = estimatePillSize(habit.title, safeW);
    const done = doneSet.has(habit.id);

    if (existing) {
      const minX = width / 2 + 10;
      const maxX = Math.max(minX, safeW - width / 2 - 10);
      const minY = height / 2 + 10;
      const maxY = Math.max(minY, safeH - height / 2 - 8);
      const justCompleted = !existing.done && done;
      const justUnchecked = existing.done && !done;
      return {
        ...existing,
        title: habit.title,
        category: habit.category,
        tone: habit.tone,
        done,
        width,
        height,
        x: clamp(existing.x, minX, maxX),
        y: clamp(existing.y, minY, maxY),
        vy: justUnchecked ? Math.min(existing.vy, -320) : justCompleted ? Math.max(existing.vy, 160) : existing.vy,
        omega: justUnchecked ? (idx % 2 === 0 ? 1.2 : -1.2) : existing.omega,
      };
    }

    const minX = width / 2 + 12;
    const maxX = Math.max(minX, safeW - width / 2 - 12);
    return {
      id: habit.id,
      title: habit.title,
      category: habit.category,
      tone: habit.tone,
      done,
      x: clamp(safeW * 0.5, minX, maxX),
      y: height / 2 + 14,
      vx: (idx % 2 === 0 ? 1 : -1) * 32,
      vy: 40,
      width,
      height,
      angle: 0.05,
      omega: 0.2,
      dragged: false,
    };
  });
}

/**
 * Converts mobile gyroscope beta/gamma angles into a screen-oriented 2D
 * gravity vector, handling portrait and landscape rotation cleanly.
 */
export function computeGravityFromGyro(
  beta: number | null,
  gamma: number | null,
  screenAngle = 0
): GravityVector {
  const angle = normalizeScreenAngle(screenAngle);
  const safeBeta = typeof beta === 'number' && Number.isFinite(beta) ? beta : 45;
  const safeGamma = typeof gamma === 'number' && Number.isFinite(gamma) ? gamma : 0;
  const { pitch, roll } = remapGyroToScreen(safeBeta, safeGamma, angle);

  const gx = clamp((roll / 45) * 920, -960, 960);
  const gy = clamp((pitch / 45) * 980, -680, 1180);
  return {
    gx: Math.round(gx),
    gy: Math.round(Math.abs(gy) < 120 ? 220 : gy),
  };
}

/**
 * Advances all physics bodies by dtSec with gravity, wall bounce, angular
 * damping, and pairwise non-overlapping capsule impulse resolution.
 */
export function stepGravityWorld(
  bodies: GravityBody[],
  gravity: GravityVector,
  arenaWidth: number,
  arenaHeight: number,
  dtSec: number
): void {
  const dt = clamp(dtSec, 0.001, 0.035);
  const safeW = Math.max(260, arenaWidth);
  const safeH = Math.max(280, arenaHeight);
  const floorRestitution = 0.42;
  const wallRestitution = 0.46;
  const floorFriction = 0.92;
  const linearDamping = Math.pow(0.985, dt * 60);
  const angularDamping = Math.pow(0.91, dt * 60);

  for (const body of bodies) {
    if (body.dragged) continue;

    // Gentle gravity pull downward for completed capsules so they settle cleanly inside the done zone.
    const gravScale = body.done ? 1.05 : 1;
    body.vx += gravity.gx * gravScale * dt;
    body.vy += gravity.gy * gravScale * dt;

    body.vx *= linearDamping;
    body.vy *= linearDamping;
    body.omega *= angularDamping;

    // Keep resting pills gently angled for effortless readability.
    body.angle += body.omega * dt;
    body.angle -= body.angle * Math.min(1, dt * 3.0);
    body.angle = clamp(body.angle, -0.28, 0.28);

    body.x += body.vx * dt;
    body.y += body.vy * dt;

    const halfW = body.width / 2;
    const halfH = body.height / 2;
    const padX = 8;
    const padTop = 8;
    const padBottom = 8;

    if (body.x - halfW < padX) {
      body.x = padX + halfW;
      body.vx = Math.abs(body.vx) * wallRestitution;
      body.omega += body.vy * 0.0012;
    } else if (body.x + halfW > safeW - padX) {
      body.x = safeW - padX - halfW;
      body.vx = -Math.abs(body.vx) * wallRestitution;
      body.omega -= body.vy * 0.0012;
    }

    if (body.y - halfH < padTop) {
      body.y = padTop + halfH;
      body.vy = Math.abs(body.vy) * floorRestitution;
    } else if (body.y + halfH > safeH - padBottom) {
      body.y = safeH - padBottom - halfH;
      if (Math.abs(body.vy) > 65) {
        body.vy = -Math.abs(body.vy) * floorRestitution;
      } else {
        body.vy = 0;
      }
      body.vx *= floorFriction;
      if (Math.abs(body.vx) < 4) body.vx = 0;
    }
  }

  // Pairwise AABB-padded separation & impulse bounce (6 iterations for crisp zero-overlap stacking).
  for (let iter = 0; iter < 6; iter += 1) {
    for (let i = 0; i < bodies.length; i += 1) {
      for (let j = i + 1; j < bodies.length; j += 1) {
        const a = bodies[i];
        const b = bodies[j];
        const gap = 6;
        const overlapX = (a.width + b.width) / 2 + gap - Math.abs(b.x - a.x);
        const overlapY = (a.height + b.height) / 2 + gap - Math.abs(b.y - a.y);
        if (overlapX <= 0 || overlapY <= 0) continue;

        const aStatic = a.dragged ? 1 : 0;
        const bStatic = b.dragged ? 1 : 0;
        if (aStatic && bStatic) continue;

        if (overlapX < overlapY) {
          const sign = b.x >= a.x ? 1 : -1;
          const push = overlapX;
          if (aStatic) {
            b.x += sign * push;
          } else if (bStatic) {
            a.x -= sign * push;
          } else {
            a.x -= sign * push * 0.5;
            b.x += sign * push * 0.5;
          }
          const rvx = b.vx - a.vx;
          if (rvx * sign < 0) {
            const impulse = -(1 + 0.32) * rvx * 0.5;
            if (!aStatic) a.vx -= impulse;
            if (!bStatic) b.vx += impulse;
          }
        } else {
          const sign = b.y >= a.y ? 1 : -1;
          const push = overlapY;
          if (aStatic) {
            b.y += sign * push;
          } else if (bStatic) {
            a.y -= sign * push;
          } else {
            a.y -= sign * push * 0.5;
            b.y += sign * push * 0.5;
          }
          const rvy = b.vy - a.vy;
          if (rvy * sign < 0) {
            const impulse = -(1 + 0.25) * rvy * 0.5;
            if (!aStatic) {
              a.vy -= impulse;
              a.vx *= 0.96;
            }
            if (!bStatic) {
              b.vy += impulse;
              b.vx *= 0.96;
            }
            const spin = ((b.x - a.x) / Math.max(40, a.width)) * 0.14;
            if (!aStatic) a.omega -= spin;
            if (!bStatic) b.omega += spin;
          }
        }
      }
    }

    // Re-clamp inside arena bounds after separation passes.
    for (const body of bodies) {
      const halfW = body.width / 2;
      const halfH = body.height / 2;
      body.x = clamp(body.x, 8 + halfW, Math.max(8 + halfW, safeW - 8 - halfW));
      body.y = clamp(body.y, 8 + halfH, Math.max(8 + halfH, safeH - 8 - halfH));
    }
  }
}

/**
 * Tosses every capsule upward with slight horizontal spread and spin.
 */
export function shakeGravityBodies(bodies: GravityBody[]): void {
  bodies.forEach((body, idx) => {
    if (body.dragged) return;
    const sign = idx % 2 === 0 ? 1 : -1;
    body.vy = -(430 + (idx % 3) * 85);
    body.vx += sign * (120 + (idx % 4) * 45);
    body.omega += sign * (2.1 + (idx % 3) * 0.6);
  });
}

/**
 * Checks topmost capsule under pointer coordinates (in local canvas CSS px).
 */
export function hitTestGravityBody(
  bodies: readonly GravityBody[],
  px: number,
  py: number
): GravityBody | null {
  for (let i = bodies.length - 1; i >= 0; i -= 1) {
    const b = bodies[i];
    const dx = px - b.x;
    const dy = py - b.y;
    const cos = Math.cos(-b.angle);
    const sin = Math.sin(-b.angle);
    const localX = dx * cos - dy * sin;
    const localY = dx * sin + dy * cos;
    if (Math.abs(localX) <= b.width / 2 + 4 && Math.abs(localY) <= b.height / 2 + 4) {
      return b;
    }
  }
  return null;
}

export function isPointInDoneZone(y: number, arenaHeight: number): boolean {
  return y >= arenaHeight - DONE_ZONE_HEIGHT;
}

export function spawnCompletionParticles(
  x: number,
  y: number,
  color: string,
  count = 14
): GravityParticle[] {
  const out: GravityParticle[] = [];
  for (let i = 0; i < count; i += 1) {
    const angle = (Math.PI * 2 * i) / count + (i % 2 === 0 ? 0.14 : -0.1);
    const speed = 110 + (i % 4) * 52;
    out.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 60,
      radius: 2.6 + (i % 3) * 1.1,
      color,
      life: 0,
      maxLife: 0.45 + (i % 3) * 0.12,
    });
  }
  return out;
}

export function stepGravityParticles(
  particles: GravityParticle[],
  dtSec: number
): GravityParticle[] {
  const dt = clamp(dtSec, 0.001, 0.04);
  const alive: GravityParticle[] = [];
  for (const p of particles) {
    const life = p.life + dt;
    if (life >= p.maxLife) continue;
    alive.push({
      ...p,
      x: p.x + p.vx * dt,
      y: p.y + p.vy * dt,
      vy: p.vy + 420 * dt,
      life,
    });
  }
  return alive;
}
