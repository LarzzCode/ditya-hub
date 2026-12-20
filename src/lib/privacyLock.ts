export const PRIVACY_LOCK_STORAGE_KEY = 'ditya-hub-privacy-lock-v1';
export const DITYA_PRIVACY_LOCK_API_URL = '/api/privacy-lock';
export const DITYA_PASSKEY_API_URL = '/api/privacy-lock/passkey';
export const DITYA_PRIVACY_SENTINEL_API_URL = '/api/privacy-lock/sentinel';

export type AutoLockMinutes = -1 | 0 | 1 | 5 | 15;

export interface PasskeyCredentialSummary {
  id: string;
  label: string;
  deviceType: 'singleDevice' | 'multiDevice';
  backedUp: boolean;
  transports: string[];
  createdAt: string;
  lastUsedAt?: string;
}

export interface PreIssuedPasskeyAuth {
  options: Record<string, unknown>;
  challengeToken: string;
  issuedAt?: string;
}

export interface SecuritySentinelEvent {
  id: string;
  type: 'pin_intrusion' | 'unlock_success' | 'remote_lock' | string;
  method: string;
  label?: string;
  deviceLabel: string;
  ipHint: string;
  location?: string;
  attempts?: number;
  at: string;
  atWib?: string;
}

export interface SecuritySentinelState {
  failedTotal: number;
  intrusionTotal: number;
  unlockTotal: number;
  forceLockAt: string;
  events: SecuritySentinelEvent[];
}

export interface PrivacyLockConfig {
  enabled: boolean;
  pinHash: string;
  pinSalt: string;
  pinLength: number;
  biometricCredentialId: string | null;
  biometricLabel: string;
  passkeys: PasskeyCredentialSummary[];
  autoLockMinutes: AutoLockMinutes;
  lockOnStartup: boolean;
  autoPromptBiometric?: boolean;
  forceLockAt?: string;
  passkeyAuth?: PreIssuedPasskeyAuth | null;
}

export interface CloudPrivacyLockPayload {
  enabled: boolean;
  pinHash: string;
  pinSalt: string;
  pinLength: number;
  passkeys?: PasskeyCredentialSummary[];
  passkeyAuth?: PreIssuedPasskeyAuth | null;
  autoLockMinutes: AutoLockMinutes;
  lockOnStartup: boolean;
  autoPromptBiometric?: boolean;
  forceLockAt?: string;
  updatedAt?: string;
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
  if (autoLockMinutes === -1) return lastActiveMs > 0;
  if (!autoLockMinutes || autoLockMinutes <= 0) return false;
  if (!Number.isFinite(lastActiveMs) || lastActiveMs <= 0) return false;
  return nowMs - lastActiveMs >= autoLockMinutes * 60_000;
}

function normalizeAutoLockMinutes(value: unknown): AutoLockMinutes {
  if (value === -1 || value === 0 || value === 1 || value === 5 || value === 15) {
    return value;
  }
  return -1;
}

function normalizePasskeyList(raw: unknown): PasskeyCredentialSummary[] {
  if (!Array.isArray(raw)) return [];
  const out: PasskeyCredentialSummary[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Partial<PasskeyCredentialSummary>;
    if (typeof rec.id !== 'string' || !rec.id.trim()) continue;
    out.push({
      id: rec.id.trim(),
      label: typeof rec.label === 'string' && rec.label.trim() ? rec.label.trim() : 'Perangkat',
      deviceType: rec.deviceType === 'multiDevice' ? 'multiDevice' : 'singleDevice',
      backedUp: Boolean(rec.backedUp),
      transports: Array.isArray(rec.transports)
        ? rec.transports.filter((t): t is string => typeof t === 'string')
        : ['internal'],
      createdAt: typeof rec.createdAt === 'string' ? rec.createdAt : '',
      ...(typeof rec.lastUsedAt === 'string' && rec.lastUsedAt ? { lastUsedAt: rec.lastUsedAt } : {}),
    });
  }
  return out;
}

export function loadPrivacyLockConfig(): PrivacyLockConfig | null {
  try {
    const raw = localStorage.getItem(PRIVACY_LOCK_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PrivacyLockConfig>;
    if (!parsed || typeof parsed !== 'object' || !parsed.enabled || !parsed.pinHash || !parsed.pinSalt) {
      return null;
    }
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
          : 'Sidik Jari / Face ID / Windows Hello',
      passkeys: normalizePasskeyList(parsed.passkeys),
      autoLockMinutes: normalizeAutoLockMinutes(parsed.autoLockMinutes),
      lockOnStartup: parsed.lockOnStartup !== false,
      autoPromptBiometric: parsed.autoPromptBiometric !== false,
      ...(typeof parsed.forceLockAt === 'string' && parsed.forceLockAt
        ? { forceLockAt: parsed.forceLockAt }
        : {}),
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
    const { passkeyAuth: _transientAuth, ...persistable } = cfg;
    localStorage.setItem(PRIVACY_LOCK_STORAGE_KEY, JSON.stringify(persistable));
  } catch {
    // Ignore storage error
  }
}

export function mergeCloudWithLocalPrivacyLock(
  cloud: CloudPrivacyLockPayload | null,
  local: PrivacyLockConfig | null
): PrivacyLockConfig | null {
  if (!cloud || !cloud.enabled || !cloud.pinHash || !cloud.pinSalt) {
    return null;
  }
  const cloudPasskeys = Array.isArray(cloud.passkeys)
    ? normalizePasskeyList(cloud.passkeys)
    : normalizePasskeyList(local?.passkeys);
  return {
    enabled: true,
    pinHash: cloud.pinHash,
    pinSalt: cloud.pinSalt,
    pinLength: Math.min(6, Math.max(4, Number(cloud.pinLength || 4))),
    biometricCredentialId: local?.biometricCredentialId ?? null,
    biometricLabel: local?.biometricLabel || 'Sidik Jari / Face ID / Windows Hello',
    passkeys: cloudPasskeys,
    autoLockMinutes: normalizeAutoLockMinutes(cloud.autoLockMinutes),
    lockOnStartup: cloud.lockOnStartup !== false,
    autoPromptBiometric: cloud.autoPromptBiometric !== false,
    ...(typeof cloud.forceLockAt === 'string' && cloud.forceLockAt
      ? { forceLockAt: cloud.forceLockAt }
      : {}),
    ...(cloud.passkeyAuth &&
    typeof cloud.passkeyAuth === 'object' &&
    cloud.passkeyAuth.options &&
    typeof cloud.passkeyAuth.challengeToken === 'string'
      ? { passkeyAuth: cloud.passkeyAuth }
      : {}),
  };
}

export async function fetchCloudPrivacyLockConfig(): Promise<{
  reachable: boolean;
  config: CloudPrivacyLockPayload | null;
}> {
  try {
    const res = await fetch(DITYA_PRIVACY_LOCK_API_URL, {
      method: 'GET',
      cache: 'no-store',
    });
    if (!res.ok) {
      return { reachable: false, config: null };
    }
    const data = (await res.json()) as { config?: CloudPrivacyLockPayload | null };
    return {
      reachable: true,
      config: data?.config && data.config.enabled ? data.config : null,
    };
  } catch {
    return { reachable: false, config: null };
  }
}

export async function pushCloudPrivacyLockConfig(cfg: PrivacyLockConfig): Promise<void> {
  const res = await fetch(DITYA_PRIVACY_LOCK_API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    cache: 'no-store',
    body: JSON.stringify({
      pinHash: cfg.pinHash,
      pinSalt: cfg.pinSalt,
      pinLength: cfg.pinLength,
      autoLockMinutes: cfg.autoLockMinutes,
      lockOnStartup: cfg.lockOnStartup,
      autoPromptBiometric: cfg.autoPromptBiometric !== false,
    }),
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(data?.error || `Gagal menyinkronkan kunci ke cloud (${res.status}).`);
  }
}

export async function deleteCloudPrivacyLockConfig(): Promise<void> {
  const res = await fetch(DITYA_PRIVACY_LOCK_API_URL, {
    method: 'DELETE',
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error(`Gagal menghapus kunci di cloud (${res.status}).`);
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

export interface PasskeyCapabilities {
  supported: boolean;
  platformAuthenticator: boolean;
}

function getPkStatic(): {
  getClientCapabilities?: () => Promise<Record<string, boolean | undefined>>;
  parseCreationOptionsFromJSON?: (options: unknown) => PublicKeyCredentialCreationOptions;
  parseRequestOptionsFromJSON?: (options: unknown) => PublicKeyCredentialRequestOptions;
  signalUnknownCredential?: (opts: { rpId: string; credentialId: string }) => Promise<void>;
  isUserVerifyingPlatformAuthenticatorAvailable?: () => Promise<boolean>;
} | null {
  if (typeof window === 'undefined' || typeof window.PublicKeyCredential === 'undefined') {
    return null;
  }
  return window.PublicKeyCredential as unknown as {
    getClientCapabilities?: () => Promise<Record<string, boolean | undefined>>;
    parseCreationOptionsFromJSON?: (options: unknown) => PublicKeyCredentialCreationOptions;
    parseRequestOptionsFromJSON?: (options: unknown) => PublicKeyCredentialRequestOptions;
    signalUnknownCredential?: (opts: { rpId: string; credentialId: string }) => Promise<void>;
    isUserVerifyingPlatformAuthenticatorAvailable?: () => Promise<boolean>;
  };
}

export async function detectPasskeyCapabilities(): Promise<PasskeyCapabilities> {
  const pk = getPkStatic();
  if (!pk) {
    return { supported: false, platformAuthenticator: false };
  }
  if (typeof pk.getClientCapabilities === 'function') {
    try {
      const caps = await pk.getClientCapabilities();
      const platform =
        caps?.passkeyPlatformAuthenticator !== undefined
          ? Boolean(caps.passkeyPlatformAuthenticator)
          : caps?.userVerifyingPlatformAuthenticator !== undefined
          ? Boolean(caps.userVerifyingPlatformAuthenticator)
          : await isBiometricHardwareAvailable();
      return {
        supported: true,
        platformAuthenticator: platform,
      };
    } catch {
      // Fallback to UVPAA check
    }
  }
  const avail = await isBiometricHardwareAvailable();
  return {
    supported: true,
    platformAuthenticator: avail,
  };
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

export type LockDeviceKind = 'ios' | 'android' | 'desktop';

export interface LockDeviceProfile {
  kind: LockDeviceKind;
  isMobile: boolean;
  prefersBiometricPrimary: boolean;
  biometricMethodLabel: string;
  deviceTag: string;
}

export function detectLockDeviceProfile(input?: {
  userAgent?: string;
  platform?: string;
  maxTouchPoints?: number;
  userAgentDataMobile?: boolean;
}): LockDeviceProfile {
  const nav =
    typeof navigator !== 'undefined'
      ? (navigator as Navigator & { userAgentData?: { mobile?: boolean } })
      : undefined;
  const ua = typeof input?.userAgent === 'string' ? input.userAgent : nav?.userAgent || '';
  const platform = typeof input?.platform === 'string' ? input.platform : nav?.platform || '';
  const maxTouchPoints =
    typeof input?.maxTouchPoints === 'number'
      ? input.maxTouchPoints
      : typeof nav?.maxTouchPoints === 'number'
        ? nav.maxTouchPoints
        : 0;
  const uaDataMobile =
    typeof input?.userAgentDataMobile === 'boolean'
      ? input.userAgentDataMobile
      : Boolean(nav?.userAgentData?.mobile);

  const isExplicitIpad = /iPad/i.test(ua);
  const isIpadDesktopSpoof =
    (/Macintosh|MacIntel/i.test(ua) || /MacIntel/i.test(platform)) && maxTouchPoints > 1;
  const isIpad = isExplicitIpad || isIpadDesktopSpoof;
  const isIphoneOrIpod = /iPhone|iPod/i.test(ua);

  if (isIphoneOrIpod || isIpad) {
    return {
      kind: 'ios',
      isMobile: true,
      prefersBiometricPrimary: true,
      biometricMethodLabel: isIpad ? 'Face ID / Touch ID' : 'Face ID',
      deviceTag: isIpad ? 'iPad' : 'iPhone',
    };
  }

  const isAndroid = /Android/i.test(ua);
  if (isAndroid || uaDataMobile || /Mobile|Phone|Mobi/i.test(ua)) {
    return {
      kind: 'android',
      isMobile: true,
      prefersBiometricPrimary: true,
      biometricMethodLabel: 'Biometrik HP',
      deviceTag: isAndroid ? 'Android' : 'Ponsel',
    };
  }

  return {
    kind: 'desktop',
    isMobile: false,
    prefersBiometricPrimary: false,
    biometricMethodLabel: 'Passkey / Windows Hello',
    deviceTag: /Macintosh|Mac OS X/i.test(ua) ? 'Mac Desktop' : 'Desktop',
  };
}

export function shouldAutoPromptBiometricForDevice(
  config: Pick<PrivacyLockConfig, 'autoPromptBiometric' | 'passkeys' | 'biometricCredentialId'>,
  profile: LockDeviceProfile
): boolean {
  if (!profile.prefersBiometricPrimary) return false;
  if (config.autoPromptBiometric === false) return false;
  const hasCloudPasskeys = Array.isArray(config.passkeys) && config.passkeys.length > 0;
  return hasCloudPasskeys || Boolean(config.biometricCredentialId);
}

export function detectDefaultDeviceLabel(): string {
  if (typeof navigator === 'undefined') return 'Perangkat Ini';
  const ua = navigator.userAgent || '';
  if (/iPhone/i.test(ua)) return 'iPhone (Face ID)';
  if (/iPad/i.test(ua)) return 'iPad (Face ID / Touch ID)';
  if (/Android/i.test(ua)) return 'HP Android (Sidik Jari)';
  if (/Windows/i.test(ua)) return 'Laptop Windows (Hello)';
  if (/Macintosh|Mac OS X/i.test(ua)) return 'Mac (Touch ID)';
  return 'Perangkat Ini';
}

function encodeCredentialForServer(cred: PublicKeyCredential): Record<string, unknown> {
  const maybeToJson = cred as PublicKeyCredential & { toJSON?: () => Record<string, unknown> };
  if (typeof maybeToJson.toJSON === 'function') {
    return maybeToJson.toJSON();
  }
  const resp = cred.response as AuthenticatorAttestationResponse &
    AuthenticatorAssertionResponse & { getTransports?: () => string[] };
  const base: Record<string, unknown> = {
    id: cred.id,
    rawId: uint8ToBase64Url(new Uint8Array(cred.rawId)),
    type: cred.type,
    authenticatorAttachment: cred.authenticatorAttachment ?? undefined,
    clientExtensionResults: cred.getClientExtensionResults?.() ?? {},
  };
  if ('attestationObject' in resp && resp.attestationObject) {
    base.response = {
      clientDataJSON: uint8ToBase64Url(new Uint8Array(resp.clientDataJSON)),
      attestationObject: uint8ToBase64Url(new Uint8Array(resp.attestationObject)),
      transports: typeof resp.getTransports === 'function' ? resp.getTransports() : ['internal'],
    };
  } else {
    base.response = {
      clientDataJSON: uint8ToBase64Url(new Uint8Array(resp.clientDataJSON)),
      authenticatorData: uint8ToBase64Url(new Uint8Array(resp.authenticatorData)),
      signature: uint8ToBase64Url(new Uint8Array(resp.signature)),
      userHandle: resp.userHandle ? uint8ToBase64Url(new Uint8Array(resp.userHandle)) : null,
    };
  }
  return base;
}

function isIosTouchDevice(userAgent?: string): boolean {
  const ua =
    typeof userAgent === 'string'
      ? userAgent
      : typeof navigator !== 'undefined'
        ? navigator.userAgent || ''
        : '';
  return /iPhone|iPad|iPod/i.test(ua);
}

/**
 * Strips 'hybrid' transport on iPhone/iPad when 'internal' is supported so iOS invokes
 * Face ID / Touch ID directly instead of offering an external QR device picker.
 */
export function normalizeAllowCredentialsForDevice(
  allowList: unknown,
  userAgent?: string
): Array<Record<string, unknown>> {
  if (!Array.isArray(allowList)) return [];
  const iosDevice = isIosTouchDevice(userAgent);
  return allowList
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => {
      const transports = Array.isArray(item.transports)
        ? item.transports.filter((t): t is string => typeof t === 'string')
        : [];
      if (iosDevice && transports.includes('internal')) {
        return { ...item, transports: ['internal'] };
      }
      return item;
    });
}

function parseCreationOptionsFallback(raw: Record<string, unknown>): PublicKeyCredentialCreationOptions {
  const pk = getPkStatic();
  if (pk && typeof pk.parseCreationOptionsFromJSON === 'function') {
    return pk.parseCreationOptionsFromJSON(raw);
  }
  const userObj = (raw.user || {}) as Record<string, unknown>;
  const excludeList = Array.isArray(raw.excludeCredentials)
    ? (raw.excludeCredentials as Array<Record<string, unknown>>)
    : [];
  return {
    ...(raw as unknown as PublicKeyCredentialCreationOptions),
    challenge: base64UrlToUint8(String(raw.challenge || '')) as unknown as BufferSource,
    user: {
      ...(userObj as unknown as PublicKeyCredentialUserEntity),
      id: base64UrlToUint8(String(userObj.id || '')) as unknown as BufferSource,
    },
    excludeCredentials: excludeList.map((c) => ({
      id: base64UrlToUint8(String(c.id || '')) as unknown as BufferSource,
      type: 'public-key' as const,
      ...(Array.isArray(c.transports) ? { transports: c.transports as AuthenticatorTransport[] } : {}),
    })),
  };
}

function parseRequestOptionsFallback(raw: Record<string, unknown>): PublicKeyCredentialRequestOptions {
  const normalizedAllow = normalizeAllowCredentialsForDevice(raw.allowCredentials);
  const normalizedRaw = {
    ...raw,
    allowCredentials: normalizedAllow,
  };
  const pk = getPkStatic();
  if (pk && typeof pk.parseRequestOptionsFromJSON === 'function') {
    return pk.parseRequestOptionsFromJSON(normalizedRaw);
  }
  return {
    ...(normalizedRaw as unknown as PublicKeyCredentialRequestOptions),
    challenge: base64UrlToUint8(String(raw.challenge || '')) as unknown as BufferSource,
    allowCredentials: normalizedAllow.map((c) => ({
      id: base64UrlToUint8(String(c.id || '')) as unknown as BufferSource,
      type: 'public-key' as const,
      ...(Array.isArray(c.transports) ? { transports: c.transports as AuthenticatorTransport[] } : {}),
    })),
  };
}

async function trySignalUnknownCredential(
  rpId: unknown,
  credentialId: string
): Promise<void> {
  if (typeof rpId !== 'string' || !rpId || !credentialId) return;
  const pk = getPkStatic();
  if (pk && typeof pk.signalUnknownCredential === 'function') {
    await pk.signalUnknownCredential({ rpId, credentialId }).catch(() => undefined);
  }
}

export async function registerCloudPasskey(
  pin: string,
  label: string
): Promise<{ passkeys: PasskeyCredentialSummary[]; createdId: string }> {
  if (typeof window === 'undefined' || !navigator.credentials?.create) {
    throw new Error('Browser ini belum mendukung pendaftaran Passkey biometrik.');
  }
  const caps = await detectPasskeyCapabilities();
  if (!caps.supported || !caps.platformAuthenticator) {
    throw new Error('Sensor Face ID / Sidik Jari / Windows Hello tidak tersedia di browser ini.');
  }

  const optRes = await fetch(DITYA_PASSKEY_API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    cache: 'no-store',
    body: JSON.stringify({
      action: 'register-options',
      pin,
      label: label.trim() || detectDefaultDeviceLabel(),
    }),
  });
  const optJson = (await optRes.json().catch(() => ({}))) as {
    options?: Record<string, unknown>;
    challengeToken?: string;
    error?: string;
  };
  if (!optRes.ok || !optJson.options || !optJson.challengeToken) {
    throw new Error(optJson?.error || `Gagal menyiapkan tantangan Passkey (${optRes.status}).`);
  }

  const serverRpId = (optJson.options.rp as { id?: string } | undefined)?.id;
  const publicKey = parseCreationOptionsFallback(optJson.options);

  let cred: PublicKeyCredential | null = null;
  try {
    cred = (await navigator.credentials.create({ publicKey })) as PublicKeyCredential | null;
  } catch (err) {
    const errName = err instanceof Error ? err.name : '';
    if (errName === 'InvalidStateError') {
      throw new Error('Perangkat ini sudah mendaftarkan Passkey pada akun ini.');
    }
    if (errName === 'NotAllowedError' || errName === 'AbortError') {
      throw new Error('Pendaftaran biometrik dibatalkan.');
    }
    if (errName === 'SecurityError') {
      throw new Error('Domain tidak diizinkan untuk pendaftaran WebAuthn.');
    }
    throw err instanceof Error ? err : new Error('Gagal memindai sensor biometrik.');
  }

  if (!cred || !cred.rawId) {
    throw new Error('Pendaftaran biometrik dibatalkan.');
  }

  const encoded = encodeCredentialForServer(cred);
  const credentialId = String(encoded.id || '');
  try {
    const verifyRes = await fetch(DITYA_PASSKEY_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      cache: 'no-store',
      body: JSON.stringify({
        action: 'register-verify',
        challengeToken: optJson.challengeToken,
        label: label.trim() || detectDefaultDeviceLabel(),
        credential: encoded,
      }),
    });
    const verifyJson = (await verifyRes.json().catch(() => ({}))) as {
      ok?: boolean;
      passkeys?: PasskeyCredentialSummary[];
      error?: string;
    };
    if (!verifyRes.ok || !verifyJson.ok) {
      await trySignalUnknownCredential(serverRpId, credentialId);
      throw new Error(verifyJson?.error || `Verifikasi Passkey gagal (${verifyRes.status}).`);
    }
    return {
      passkeys: normalizePasskeyList(verifyJson.passkeys),
      createdId: credentialId,
    };
  } catch (verifyErr) {
    if (!(verifyErr instanceof Error && /Verifikasi Passkey gagal/.test(verifyErr.message))) {
      await trySignalUnknownCredential(serverRpId, credentialId);
    }
    throw verifyErr;
  }
}

export interface PasskeyAuthOutcome {
  verified: boolean;
  cancelled?: boolean;
  consumedChallenge?: boolean;
  matchedLabel?: string;
  passkeys?: PasskeyCredentialSummary[];
  errorMessage?: string;
}

export async function prefetchCloudPasskeyAuth(): Promise<PreIssuedPasskeyAuth | null> {
  if (typeof window === 'undefined') return null;
  try {
    const optRes = await fetch(DITYA_PASSKEY_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      cache: 'no-store',
      body: JSON.stringify({ action: 'auth-options' }),
    });
    if (!optRes.ok) return null;
    const optJson = (await optRes.json().catch(() => ({}))) as {
      options?: Record<string, unknown>;
      challengeToken?: string;
    };
    if (!optJson?.options || !optJson?.challengeToken) return null;
    return {
      options: optJson.options,
      challengeToken: optJson.challengeToken,
      issuedAt: new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export async function authenticateWithCloudPasskey(
  signal?: AbortSignal,
  preIssuedAuth?: PreIssuedPasskeyAuth | null
): Promise<PasskeyAuthOutcome> {
  if (typeof window === 'undefined' || !navigator.credentials?.get) {
    return {
      verified: false,
      consumedChallenge: false,
      errorMessage: 'Browser ini belum mendukung WebAuthn Passkey.',
    };
  }

  let challengeToken = preIssuedAuth?.challengeToken || '';
  let rawOptions: Record<string, unknown> | undefined = preIssuedAuth?.options;

  if (!rawOptions || !challengeToken) {
    const optRes = await fetch(DITYA_PASSKEY_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      cache: 'no-store',
      body: JSON.stringify({ action: 'auth-options' }),
    });
    const optJson = (await optRes.json().catch(() => ({}))) as {
      options?: Record<string, unknown>;
      challengeToken?: string;
      error?: string;
    };
    if (!optRes.ok || !optJson.options || !optJson.challengeToken) {
      return {
        verified: false,
        consumedChallenge: false,
        errorMessage: optJson?.error || 'Belum ada Passkey cloud yang siap digunakan.',
      };
    }
    rawOptions = optJson.options;
    challengeToken = optJson.challengeToken;
  }

  const serverRpId = rawOptions.rpId;
  const publicKey = parseRequestOptionsFallback(rawOptions);

  let assertion: PublicKeyCredential | null = null;
  try {
    assertion = (await navigator.credentials.get({
      publicKey,
      ...(signal ? { signal } : {}),
    })) as PublicKeyCredential | null;
  } catch (err) {
    const errName = err instanceof Error ? err.name : '';
    if (errName === 'NotAllowedError' || errName === 'AbortError') {
      return {
        verified: false,
        cancelled: true,
        consumedChallenge: false,
        errorMessage: 'Ketuk Pindai Face ID atau masukkan PIN untuk membuka.',
      };
    }
    return {
      verified: false,
      consumedChallenge: false,
      errorMessage: 'Gagal mengakses sensor biometrik perangkat.',
    };
  }

  if (!assertion || !assertion.rawId) {
    return { verified: false, cancelled: true, consumedChallenge: false };
  }

  const encoded = encodeCredentialForServer(assertion);
  const credentialId = String(encoded.id || '');
  const verifyRes = await fetch(DITYA_PASSKEY_API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    cache: 'no-store',
    body: JSON.stringify({
      action: 'auth-verify',
      challengeToken,
      credential: encoded,
    }),
  });
  const verifyJson = (await verifyRes.json().catch(() => ({}))) as {
    ok?: boolean;
    verified?: boolean;
    matchedLabel?: string;
    passkeys?: PasskeyCredentialSummary[];
    error?: string;
  };

  if (verifyRes.status === 404) {
    await trySignalUnknownCredential(serverRpId, credentialId);
    return {
      verified: false,
      consumedChallenge: true,
      errorMessage: verifyJson?.error || 'Passkey ini sudah dihapus. Gunakan PIN cadangan.',
    };
  }

  if (!verifyRes.ok || !verifyJson.verified) {
    return {
      verified: false,
      consumedChallenge: true,
      errorMessage: verifyJson?.error || 'Verifikasi biometrik gagal. Gunakan PIN cadangan.',
    };
  }

  return {
    verified: true,
    consumedChallenge: true,
    matchedLabel: verifyJson.matchedLabel,
    passkeys: normalizePasskeyList(verifyJson.passkeys),
  };
}

export async function deleteCloudPasskey(
  credentialId: string,
  pin: string
): Promise<PasskeyCredentialSummary[]> {
  const res = await fetch(
    `${DITYA_PASSKEY_API_URL}?id=${encodeURIComponent(credentialId)}`,
    {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      cache: 'no-store',
      body: JSON.stringify({ pin }),
    }
  );
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    passkeys?: PasskeyCredentialSummary[];
    error?: string;
  };
  if (!res.ok || !data.ok) {
    throw new Error(data?.error || `Gagal menghapus Passkey (${res.status}).`);
  }
  return normalizePasskeyList(data.passkeys);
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
          id: allowId as unknown as BufferSource,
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

export async function fetchSecuritySentinelLog(): Promise<SecuritySentinelState | null> {
  if (typeof window === 'undefined') return null;
  try {
    const res = await fetch(DITYA_PRIVACY_SENTINEL_API_URL, {
      method: 'GET',
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = (await res.json().catch(() => ({}))) as { sentinel?: SecuritySentinelState | null };
    return data?.sentinel ?? null;
  } catch {
    return null;
  }
}

export async function reportPinIntrusionAttempt(attempts: number): Promise<void> {
  if (typeof window === 'undefined') return;
  try {
    await fetch(DITYA_PRIVACY_SENTINEL_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      cache: 'no-store',
      body: JSON.stringify({
        action: 'intrusion',
        attempts,
      }),
    });
  } catch {
    // Non-blocking audit call
  }
}

export async function recordPinUnlockAudit(
  method: 'pin' | 'passkey' = 'pin',
  label?: string
): Promise<void> {
  if (typeof window === 'undefined') return;
  try {
    await fetch(DITYA_PRIVACY_SENTINEL_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      cache: 'no-store',
      body: JSON.stringify({
        action: 'log-unlock',
        method,
        ...(label ? { label } : {}),
      }),
    });
  } catch {
    // Non-blocking audit call
  }
}

export async function triggerRemoteLockAllDevices(
  pin: string
): Promise<{ forceLockAt: string; sentinel: SecuritySentinelState | null }> {
  const res = await fetch(DITYA_PRIVACY_SENTINEL_API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    cache: 'no-store',
    body: JSON.stringify({
      action: 'remote-lock',
      pin,
    }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    forceLockAt?: string;
    sentinel?: SecuritySentinelState | null;
    error?: string;
  };
  if (!res.ok || !data.ok || !data.forceLockAt) {
    throw new Error(data?.error || `Gagal mengunci paksa sesi (${res.status}).`);
  }
  return {
    forceLockAt: data.forceLockAt,
    sentinel: data.sentinel ?? null,
  };
}
