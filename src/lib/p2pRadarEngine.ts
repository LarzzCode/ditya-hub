export type P2pDeviceType = 'iphone' | 'ipad' | 'android' | 'windows' | 'mac' | 'other';

export interface P2pPeerInfo {
  id: string;
  name: string;
  deviceType: P2pDeviceType;
  lastSeen: number;
}

export interface P2pSignalEnvelope {
  id: string;
  from: string;
  to: string;
  kind: 'offer' | 'answer' | 'hangup';
  payload: unknown;
  createdAt: number;
}

export type P2pControlMessage =
  | {
      type: 'file_offer';
      transferId: string;
      name: string;
      size: number;
      mime: string;
    }
  | {
      type: 'file_accept';
      transferId: string;
    }
  | {
      type: 'file_reject';
      transferId: string;
    }
  | {
      type: 'file_complete';
      transferId: string;
    }
  | {
      type: 'file_cancel';
      transferId: string;
    };

export interface P2pTransferMetrics {
  pct: number;
  speedBps: number;
  speedLabel: string;
  etaSeconds: number | null;
  etaLabel: string;
}

export interface RadarPeerPosition {
  peer: P2pPeerInfo;
  xPct: number;
  yPct: number;
}

export const P2P_DEFAULT_ROOM = 'ditya-personal';
export const P2P_DEVICE_NAME_STORAGE_KEY = 'ditya-p2p-device-name-v1';
export const P2P_ROOM_STORAGE_KEY = 'ditya-p2p-room-v1';
export const P2P_CHUNK_SIZE = 64 * 1024;
export const P2P_BUFFER_HIGH_WATER = 512 * 1024;
export const P2P_BUFFER_LOW_THRESHOLD = 128 * 1024;
export const P2P_RING_RADIUS = 38;
export const P2P_RING_CIRCUMFERENCE = 2 * Math.PI * P2P_RING_RADIUS;

export const P2P_ICE_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
];

export function normalizeRoomCode(raw: string): string {
  const cleaned = String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 24);
  return cleaned || P2P_DEFAULT_ROOM;
}

export function detectFriendlyDeviceProfile(ua: string): {
  deviceType: P2pDeviceType;
  defaultName: string;
} {
  const agent = String(ua || '');
  if (/iPhone/i.test(agent)) {
    return { deviceType: 'iphone', defaultName: 'iPhone Gilar' };
  }
  if (/iPad/i.test(agent)) {
    return { deviceType: 'ipad', defaultName: 'iPad Gilar' };
  }
  if (/Android/i.test(agent)) {
    return { deviceType: 'android', defaultName: 'HP Android' };
  }
  if (/Windows NT/i.test(agent)) {
    return { deviceType: 'windows', defaultName: 'Laptop Windows' };
  }
  if (/Macintosh|Mac OS X/i.test(agent)) {
    return { deviceType: 'mac', defaultName: 'MacBook' };
  }
  return { deviceType: 'other', defaultName: 'Perangkat Ditya' };
}

/**
 * Distributes detected peers around the concentric radar ring in percentage
 * coordinates so nodes never overlap the center hub or clip stage borders.
 */
export function buildPeerRadarPositions(peers: P2pPeerInfo[]): RadarPeerPosition[] {
  const list = peers.slice(0, 8);
  if (list.length === 0) return [];
  if (list.length === 1) {
    return [{ peer: list[0], xPct: 50, yPct: 22 }];
  }
  if (list.length === 2) {
    return [
      { peer: list[0], xPct: 26, yPct: 28 },
      { peer: list[1], xPct: 74, yPct: 28 },
    ];
  }

  return list.map((peer, idx) => {
    const angle = (-Math.PI / 2) + (idx * 2 * Math.PI) / list.length;
    const xPct = Math.round((50 + Math.cos(angle) * 32) * 10) / 10;
    const yPct = Math.round((50 + Math.sin(angle) * 30) * 10) / 10;
    return { peer, xPct, yPct };
  });
}

export function formatTransferSpeed(bytesPerSec: number): string {
  if (!Number.isFinite(bytesPerSec) || bytesPerSec <= 0) return '0 KB/s';
  if (bytesPerSec >= 1024 * 1024) {
    return `${(bytesPerSec / (1024 * 1024)).toFixed(1)} MB/s`;
  }
  return `${Math.max(1, Math.round(bytesPerSec / 1024))} KB/s`;
}

export function calculateTransferMetrics(
  bytesTransferred: number,
  totalBytes: number,
  elapsedMs: number
): P2pTransferMetrics {
  const safeTotal = Math.max(1, Number(totalBytes) || 1);
  const safeDone = Math.max(0, Math.min(safeTotal, Number(bytesTransferred) || 0));
  const pct = Math.min(100, Math.max(0, Math.round((safeDone / safeTotal) * 100)));
  const elapsedSec = Math.max(0.15, (Number(elapsedMs) || 0) / 1000);
  const speedBps = safeDone / elapsedSec;
  const remainingBytes = Math.max(0, safeTotal - safeDone);
  const etaSeconds = speedBps > 0 && remainingBytes > 0 ? Math.ceil(remainingBytes / speedBps) : null;

  let etaLabel = 'Hitung...';
  if (safeDone >= safeTotal) {
    etaLabel = 'Selesai';
  } else if (etaSeconds !== null) {
    if (etaSeconds >= 60) {
      const m = Math.floor(etaSeconds / 60);
      const s = etaSeconds % 60;
      etaLabel = `${m}m ${s}d lagi`;
    } else {
      etaLabel = `${etaSeconds} dtk lagi`;
    }
  }

  return {
    pct,
    speedBps,
    speedLabel: formatTransferSpeed(speedBps),
    etaSeconds,
    etaLabel,
  };
}

export function createFileOfferMessage(meta: {
  transferId: string;
  name: string;
  size: number;
  mime: string;
}): P2pControlMessage {
  return {
    type: 'file_offer',
    transferId: meta.transferId,
    name: meta.name || 'file-tanpa-nama',
    size: Math.max(0, Math.floor(Number(meta.size) || 0)),
    mime: meta.mime || 'application/octet-stream',
  };
}

export function parseP2pControlMessage(raw: string): P2pControlMessage | null {
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return null;
    const type = parsed.type;
    const transferId = typeof parsed.transferId === 'string' ? parsed.transferId : '';
    if (!transferId) return null;

    if (type === 'file_offer') {
      const name = typeof parsed.name === 'string' ? parsed.name : 'file';
      const size = Number(parsed.size);
      const mime = typeof parsed.mime === 'string' ? parsed.mime : 'application/octet-stream';
      if (!Number.isFinite(size) || size < 0) return null;
      return { type, transferId, name, size, mime };
    }
    if (
      type === 'file_accept' ||
      type === 'file_reject' ||
      type === 'file_complete' ||
      type === 'file_cancel'
    ) {
      return { type, transferId };
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Waits for vanilla-ICE candidate gathering so the full SDP offer/answer
 * ships inside a single KV write for fast, reliable iOS Safari pairing.
 */
export async function waitForIceGatheringComplete(
  pc: RTCPeerConnection,
  timeoutMs = 1500
): Promise<void> {
  if (pc.iceGatheringState === 'complete') return;
  await new Promise<void>((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      pc.removeEventListener('icegatheringstatechange', onState);
      window.clearTimeout(timer);
      resolve();
    };
    const onState = () => {
      if (pc.iceGatheringState === 'complete') finish();
    };
    const timer = window.setTimeout(finish, timeoutMs);
    pc.addEventListener('icegatheringstatechange', onState);
  });
}

export function createSessionPeerId(): string {
  return `peer_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function loadStoredP2pDeviceName(): string {
  try {
    if (typeof localStorage !== 'undefined') {
      const saved = localStorage.getItem(P2P_DEVICE_NAME_STORAGE_KEY)?.trim();
      if (saved) return saved.slice(0, 36);
    }
  } catch {
    // Ignore storage error
  }
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  return detectFriendlyDeviceProfile(ua).defaultName;
}

export function saveStoredP2pDeviceName(name: string): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(P2P_DEVICE_NAME_STORAGE_KEY, name.trim().slice(0, 36));
    }
  } catch {
    // Ignore storage error
  }
}

export function loadStoredP2pRoom(): string {
  try {
    if (typeof localStorage !== 'undefined') {
      return normalizeRoomCode(localStorage.getItem(P2P_ROOM_STORAGE_KEY) || '');
    }
  } catch {
    // Ignore storage error
  }
  return P2P_DEFAULT_ROOM;
}

export function saveStoredP2pRoom(room: string): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(P2P_ROOM_STORAGE_KEY, normalizeRoomCode(room));
    }
  } catch {
    // Ignore storage error
  }
}

export async function announceP2pPeer(input: {
  room: string;
  peerId: string;
  name: string;
  deviceType: P2pDeviceType;
}): Promise<{ peers: P2pPeerInfo[]; signals: P2pSignalEnvelope[] } | null> {
  try {
    const res = await fetch('/api/p2p-signal', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'announce', ...input }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      peers?: P2pPeerInfo[];
      signals?: P2pSignalEnvelope[];
    };
    return {
      peers: Array.isArray(data.peers) ? data.peers : [],
      signals: Array.isArray(data.signals) ? data.signals : [],
    };
  } catch {
    return null;
  }
}

export async function pollP2pRoom(
  room: string,
  peerId: string
): Promise<{ peers: P2pPeerInfo[]; signals: P2pSignalEnvelope[] } | null> {
  try {
    const qs = new URLSearchParams({ room, peerId }).toString();
    const res = await fetch(`/api/p2p-signal?${qs}`, {
      method: 'GET',
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      peers?: P2pPeerInfo[];
      signals?: P2pSignalEnvelope[];
    };
    return {
      peers: Array.isArray(data.peers) ? data.peers : [],
      signals: Array.isArray(data.signals) ? data.signals : [],
    };
  } catch {
    return null;
  }
}

export async function sendP2pSignal(input: {
  room: string;
  from: string;
  to: string;
  kind: 'offer' | 'answer' | 'hangup';
  payload: unknown;
}): Promise<boolean> {
  try {
    const res = await fetch('/api/p2p-signal', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'signal', ...input }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function ackP2pSignals(
  room: string,
  peerId: string,
  signalIds: string[]
): Promise<void> {
  if (signalIds.length === 0) return;
  try {
    await fetch('/api/p2p-signal', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'ack', room, peerId, signalIds }),
    });
  } catch {
    // Ignore transient ack failures; signals expire via TTL.
  }
}

export async function leaveP2pRoom(room: string, peerId: string): Promise<void> {
  try {
    await fetch('/api/p2p-signal', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'leave', room, peerId }),
      keepalive: true,
    });
  } catch {
    // Ignore unload failures.
  }
}
