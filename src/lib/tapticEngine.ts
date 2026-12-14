export const TAPTIC_STORAGE_KEY = 'ditya-hub-taptic-v1';
export const TAPTIC_MODE_STORAGE_KEY = 'ditya-hub-taptic-mode-v1';

export type TapticMode = 'all' | 'haptic_only' | 'off';
export type TapticKind = 'tap' | 'toggle' | 'success' | 'error' | 'lock' | 'timer_done';

export const FOCUS_TIMER_PRESETS = [15, 25, 45, 60] as const;
export const FOCUS_LABEL_OPTIONS = [
  'Fokus Kuliah UT',
  'Rekap Gudang WH',
  'Evaluasi Bisnis',
] as const;

export interface FocusTimerState {
  active: boolean;
  running: boolean;
  label: string;
  durationSec: number;
  remainingSec: number;
}

let sharedAudioCtx: AudioContext | null = null;
let iosActuatorLabel: HTMLLabelElement | null = null;
let iosActuatorInput: HTMLInputElement | null = null;

export function normalizeTapticMode(raw: string | null | undefined): TapticMode {
  if (raw === 'haptic_only' || raw === 'off' || raw === 'all') {
    return raw;
  }
  return 'all';
}

export function loadTapticMode(): TapticMode {
  try {
    if (typeof localStorage === 'undefined') return 'all';
    const modeRaw = localStorage.getItem(TAPTIC_MODE_STORAGE_KEY);
    if (modeRaw === 'all' || modeRaw === 'haptic_only' || modeRaw === 'off') {
      return modeRaw;
    }
    const legacyRaw = localStorage.getItem(TAPTIC_STORAGE_KEY);
    if (legacyRaw === '0') return 'off';
    return 'all';
  } catch {
    return 'all';
  }
}

export function saveTapticMode(mode: TapticMode): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(TAPTIC_MODE_STORAGE_KEY, mode);
    localStorage.setItem(TAPTIC_STORAGE_KEY, mode === 'off' ? '0' : '1');
  } catch {
    // Ignore storage quota errors
  }
}

export function loadTapticEnabled(): boolean {
  return loadTapticMode() !== 'off';
}

export function saveTapticEnabled(enabled: boolean): void {
  saveTapticMode(enabled ? 'all' : 'off');
}

export function formatFocusCountdown(remainingSec: number): string {
  const safe = Math.max(0, Math.floor(Number(remainingSec) || 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctor();
  }
  if (sharedAudioCtx.state === 'suspended') {
    void sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

export function getHapticPattern(kind: TapticKind): number | number[] {
  switch (kind) {
    case 'tap':
      return 10;
    case 'toggle':
      return [12, 24, 16];
    case 'success':
      return [14, 30, 22];
    case 'error':
      return [28, 35, 28, 35, 36];
    case 'lock':
      return [18, 22, 32];
    case 'timer_done':
      return [26, 40, 26, 40, 48];
  }
}

/**
 * Triggers iOS Safari's hardware Taptic Engine using a hidden native `<input type="checkbox" switch>`
 * when `navigator.vibrate` is unavailable (iOS WebKit).
 */
function triggerIosSwitchActuator(): boolean {
  if (typeof document === 'undefined' || typeof HTMLInputElement === 'undefined') {
    return false;
  }
  if (!('switch' in HTMLInputElement.prototype)) {
    return false;
  }
  try {
    if (!iosActuatorLabel || !iosActuatorInput || !iosActuatorLabel.isConnected) {
      const label = document.createElement('label');
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.setAttribute('switch', '');
      input.tabIndex = -1;
      input.setAttribute('aria-hidden', 'true');
      label.setAttribute('aria-hidden', 'true');
      label.style.position = 'fixed';
      label.style.insetInlineStart = '-9999px';
      label.style.insetBlockStart = '-9999px';
      label.style.inlineSize = '1px';
      label.style.blockSize = '1px';
      label.style.opacity = '0';
      label.style.pointerEvents = 'none';
      label.appendChild(input);
      document.body?.appendChild(label);
      iosActuatorLabel = label;
      iosActuatorInput = input;
    }
    iosActuatorLabel.click();
    return true;
  } catch {
    return false;
  }
}

function playTapticSound(kind: TapticKind): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const playTone = (
    freqStart: number,
    freqEnd: number,
    offsetSec: number,
    durationSec: number,
    gainPeak: number
  ) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freqStart, now + offsetSec);
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(40, freqEnd),
      now + offsetSec + durationSec
    );

    gain.gain.setValueAtTime(0.0001, now + offsetSec);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + offsetSec + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + offsetSec + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + offsetSec);
    osc.stop(now + offsetSec + durationSec + 0.01);
  };

  if (kind === 'tap') {
    playTone(540, 260, 0, 0.028, 0.032);
  } else if (kind === 'toggle') {
    playTone(460, 620, 0, 0.04, 0.036);
  } else if (kind === 'success') {
    playTone(520, 660, 0, 0.05, 0.038);
    playTone(680, 920, 0.055, 0.075, 0.042);
  } else if (kind === 'error') {
    playTone(230, 145, 0, 0.07, 0.048);
    playTone(190, 120, 0.085, 0.09, 0.048);
  } else if (kind === 'lock') {
    playTone(380, 240, 0, 0.06, 0.042);
  } else if (kind === 'timer_done') {
    playTone(659, 659, 0, 0.09, 0.05);
    playTone(880, 880, 0.11, 0.09, 0.05);
    playTone(1046, 1046, 0.22, 0.16, 0.055);
  }
}

export function triggerTaptic(kind: TapticKind, modeOrEnabled?: TapticMode | boolean): void {
  const mode: TapticMode =
    typeof modeOrEnabled === 'boolean'
      ? modeOrEnabled
        ? 'all'
        : 'off'
      : modeOrEnabled ?? loadTapticMode();

  if (mode === 'off') return;

  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(getHapticPattern(kind));
    } else {
      triggerIosSwitchActuator();
    }
  } catch {
    // Ignore hardware vibration restrictions
  }

  if (mode === 'all') {
    try {
      playTapticSound(kind);
    } catch {
      // Ignore Web Audio gesture blocks
    }
  }
}
