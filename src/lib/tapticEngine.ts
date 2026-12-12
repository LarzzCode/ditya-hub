export const TAPTIC_STORAGE_KEY = 'ditya-hub-taptic-v1';

export type TapticKind = 'tap' | 'toggle' | 'success' | 'lock' | 'error';

let sharedAudioCtx: AudioContext | null = null;

export function loadTapticEnabled(): boolean {
  try {
    const saved = localStorage.getItem(TAPTIC_STORAGE_KEY);
    if (saved === '0') return false;
    return true;
  } catch {
    return true;
  }
}

export function saveTapticEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(TAPTIC_STORAGE_KEY, enabled ? '1' : '0');
  } catch {
    // Ignore storage error
  }
}

export function getHapticPattern(kind: TapticKind): number | number[] {
  switch (kind) {
    case 'tap':
      return 10;
    case 'toggle':
      return 14;
    case 'success':
      return [12, 30, 18];
    case 'lock':
      return [20, 25, 12];
    case 'error':
      return [30, 40, 30];
  }
}

function getOrCreateAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctor();
  }
  if (sharedAudioCtx.state === 'suspended') {
    void sharedAudioCtx.resume().catch(() => undefined);
  }
  return sharedAudioCtx;
}

function playTone(
  ctx: AudioContext,
  startTime: number,
  durationSec: number,
  startFreq: number,
  endFreq: number,
  peakGain: number,
  type: OscillatorType = 'sine'
): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(startFreq, startTime);
  osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), startTime + durationSec);

  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.linearRampToValueAtTime(peakGain, startTime + Math.min(0.004, durationSec * 0.25));
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(startTime);
  osc.stop(startTime + durationSec + 0.005);
}

export function triggerTaptic(kind: TapticKind, enabled: boolean): void {
  if (!enabled || typeof window === 'undefined') return;

  const prefersReduced = Boolean(
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  );

  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(prefersReduced ? 6 : getHapticPattern(kind));
    }
  } catch {
    // Ignore vibration errors on unsupported browsers
  }

  try {
    const ctx = getOrCreateAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (kind === 'tap') {
      playTone(ctx, now, 0.02, 880, 320, 0.045, 'triangle');
    } else if (kind === 'toggle') {
      playTone(ctx, now, 0.026, 520, 780, 0.05, 'sine');
    } else if (kind === 'success') {
      playTone(ctx, now, 0.05, 1046.5, 1174.66, 0.05, 'sine');
      playTone(ctx, now + 0.045, 0.065, 1567.98, 1567.98, 0.048, 'sine');
    } else if (kind === 'lock') {
      playTone(ctx, now, 0.05, 420, 185, 0.055, 'triangle');
    } else if (kind === 'error') {
      playTone(ctx, now, 0.042, 210, 160, 0.05, 'triangle');
      playTone(ctx, now + 0.065, 0.045, 190, 140, 0.05, 'triangle');
    }
  } catch {
    // Ignore audio context autoplay restrictions cleanly
  }
}
