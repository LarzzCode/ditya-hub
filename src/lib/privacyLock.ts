export const PRIVACY_LOCK_STORAGE_KEY = 'ditya-hub-privacy-lock-v1';

export type AutoLockMinutes = 0 | 1 | 5 | 15;

export interface PrivacyLockConfig {
  enabled: boolean;
  pinHash: string;
  pinSalt: string;
  pinLength: number;
  biometricCredentialId: string | null;
  biometricLabel: string;
  autoLockMinutes: AutoLockMinutes;
  lockOnStartup: boolean;
}

export function isValidPinFormat(pin: string): boolean {
  return /^\d{4,6}$/.test(pin);
}

export function generateRandomHex(bytes = 16): string {
  const buf = new Uint8Array(bytes);
  crypto.getRandomValues(buf);
  return Array.from(buf, (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function hashPinWithSalt(pin: string, salt: string): Promise<string> {
  const payload = new TextEncoder().encode(`${salt}:${pin}`);
  const digest = await crypto.subtle.digest('SHA-256', payload);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function verifyPinAgainstConfig(
  pin: string,
  config: PrivacyLockConfig
): Promise<boolean> {
  if (!config?.enabled || !config.pinHash || !config.pinSalt) return false;
  if (!isValidPinFormat(pin)) return false;
  const candidate = await hashPinWithSalt(pin, config.pinSalt);
  return candidate === config.pinHash;
}

export function shouldAutoLock(
  lastActiveMs: number,
  nowMs: number,
  autoLockMinutes: AutoLockMinutes
): boolean {
  if (!autoLockMinutes || autoLockMinutes <= 0) return false;
  if (!Number.isFinite(lastActiveMs) || lastActiveMs <= 0) return false;
  return nowMs - lastActiveMs >= autoLockMinutes * 60_000;
}

export function loadPrivacyLockConfig(): PrivacyLockConfig | null {
  try {
    const raw = localStorage.getItem(PRIVACY_LOCK_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PrivacyLockConfig>;
    if (!parsed || typeof parsed !== 'object' || !parsed.enabled || !parsed.pinHash || !parsed.pinSalt) {
      return null;
    }
    const autoLock =
      parsed.autoLockMinutes === 0 ||
      parsed.autoLockMinutes === 1 ||
      parsed.autoLockMinutes === 5 ||
      parsed.autoLockMinutes === 15
        ? parsed.autoLockMinutes
        : 5;
    return {
      enabled: true,
      pinHash: String(parsed.pinHash),
      pinSalt: String(parsed.pinSalt),
      pinLength: Math.min(6, Math.max(4, Number(parsed.pinLength || 4))),
      biometricCredentialId:
        typeof parsed.biometricCredentialId === 'string' && parsed.biometricCredentialId
          ? parsed.biometricCredentialId
          : null,
      biometricLabel:
        typeof parsed.biometricLabel === 'string' && parsed.biometricLabel
          ? parsed.biometricLabel
          : 'Sidik Jari / Windows Hello',
      autoLockMinutes: autoLock,
      lockOnStartup: parsed.lockOnStartup !== false,
    };
  } catch {
    return null;
  }
}

export function savePrivacyLockConfig(cfg: PrivacyLockConfig | null): void {
  try {
    if (!cfg || !cfg.enabled) {
      localStorage.removeItem(PRIVACY_LOCK_STORAGE_KEY);
      return;
    }
    localStorage.setItem(PRIVACY_LOCK_STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // Ignore storage error
  }
}

function uint8ToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToUint8(b64u: string): Uint8Array {
  const padded = b64u.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64u.length + 3) % 4);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export async function isBiometricHardwareAvailable(): Promise<boolean> {
  if (typeof window === 'undefined' || !window.PublicKeyCredential) return false;
  if (typeof window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable !== 'function') {
    return false;
  }
  try {
    return await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

export async function registerBiometricPasskey(): Promise<{ credentialId: string }> {
  if (typeof window === 'undefined' || !navigator.credentials?.create) {
    throw new Error('Browser ini belum mendukung pendaftaran biometrik perangkat.');
  }

  const challenge = new Uint8Array(32);
  crypto.getRandomValues(challenge);
  const userId = new Uint8Array(16);
  crypto.getRandomValues(userId);

  const rpId = window.location.hostname || 'localhost';
  const cred = (await navigator.credentials.create({
    publicKey: {
      challenge,
      rp: {
        name: 'Ditya Hub',
        id: rpId,
      },
      user: {
        id: userId,
        name: 'gilar@ditya-hub',
        displayName: 'Gilar Wahiditya',
      },
      pubKeyCredParams: [
        { alg: -7, type: 'public-key' },
        { alg: -257, type: 'public-key' },
      ],
      authenticatorSelection: {
        authenticatorAttachment: 'platform',
        userVerification: 'required',
        residentKey: 'preferred',
      },
      timeout: 60000,
    },
  })) as PublicKeyCredential | null;

  if (!cred || !cred.rawId) {
    throw new Error('Pendaftaran biometrik dibatalkan.');
  }

  return {
    credentialId: uint8ToBase64Url(new Uint8Array(cred.rawId)),
  };
}

export async function verifyBiometricPasskey(credentialId: string): Promise<boolean> {
  if (typeof window === 'undefined' || !navigator.credentials?.get) {
    throw new Error('Browser ini belum mendukung verifikasi biometrik perangkat.');
  }

  const challenge = new Uint8Array(32);
  crypto.getRandomValues(challenge);

  const rpId = window.location.hostname || 'localhost';
  const allowId = base64UrlToUint8(credentialId);

  const assertion = (await navigator.credentials.get({
    publicKey: {
      challenge,
      rpId,
      allowCredentials: [
        {
          id: allowId.buffer as ArrayBuffer,
          type: 'public-key',
          transports: ['internal'],
        },
      ],
      userVerification: 'required',
      timeout: 60000,
    },
  })) as PublicKeyCredential | null;

  return Boolean(assertion && assertion.rawId);
}
