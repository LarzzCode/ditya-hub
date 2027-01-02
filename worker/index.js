import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from '@simplewebauthn/server';
import {
  findTeammatesForShift,
  resolveGroupCShiftCycle,
  resolveOwnerShiftFromRosterOrCycle,
  searchPersonnelRoster,
} from './rosterData.js';

export const PILANGSARI_HOME_LAT = -6.6150747;
export const PILANGSARI_HOME_LON = 108.2124651;

const ALLOWED_ORIGINS = new Set([
  'https://alquranpwa.wahidityagilar6.workers.dev',
  'https://ditya-hub.wahidityagilar6.workers.dev',
]);

const KV_KEY = 'quran_checks_v1';
const DROP_KV_KEY = 'ditya_drop_items_v1';
const DROP_IMG_KV_PREFIX = 'ditya_drop_img_';
const SHORTCUTS_KV_KEY = 'ditya_quick_links_v1';
const HANDOFF_KV_KEY = 'ditya_handoff_items_v1';
const UPTIME_TARGETS_KV_KEY = 'ditya_uptime_targets_v1';
const UPTIME_HISTORY_KV_KEY = 'ditya_uptime_history_v2';
const UPTIME_ALERTS_KV_KEY = 'ditya_uptime_alerts_v2';
const PRIVACY_LOCK_KV_KEY = 'ditya_privacy_lock_v1';
const PRIVACY_LOCK_PASSKEYS_KV_KEY = 'ditya_privacy_passkeys_v1';
const PRIVACY_SENTINEL_KV_KEY = 'ditya_privacy_sentinel_v1';
const SENTINEL_ALERT_CD_KV_PREFIX = 'ditya_sec_cd_';
const PASSKEY_CHALLENGE_KV_PREFIX = 'ditya_pk_chal_';
const MAX_STORED_PASSKEYS = 8;
const MAX_SENTINEL_EVENTS = 25;
const AGENDAS_KV_KEY = 'ditya_calendar_agendas_v1';
const FINANCE_DAILY_KV_PREFIX = 'ditya_finance_daily:';
const FINANCE_DAILY_LATEST_BAL_KV_KEY = 'ditya_finance_latest_balance_v1';
const FINANCE_BUDGET_CONFIG_KV_KEY = 'ditya_finance_budget_config_v1';
const FINANCE_PENDING_QUEUE_KV_KEY = 'ditya_finance_pending_tx_v1';
const FINANCE_TX_DEDUP_KV_KEY = 'ditya_finance_last_tx_sig_v1';
const FINANCE_WORKER_SESSION_KV_KEY = 'ditya_finance_worker_session_v1';
const FINANCE_BILLS_KV_KEY = 'ditya_finance_bills_v1';
const SHORTCUT_BRIDGE_KV_KEY = 'ditya_shortcut_bridge_v1';
const MAX_FINANCE_PENDING_QUEUE = 30;
const PUBLIC_ROSTER_KV_KEY = 'ditya_public_roster_v1';
const WH_ATTENDANCE_CONFIG_KV_KEY = 'ditya_wh_attendance_config_v1';
const WH_ATTENDANCE_MONTH_KV_PREFIX = 'ditya_wh_attendance_month_v1:';
const VALID_ATTENDANCE_SHIFTS = new Set(['1', '2', '3', 'NON']);
const VALID_ATTENDANCE_STATUSES = new Set(['H', 'T', 'I', 'S', 'C', 'A']);
const WH_ATTENDANCE_SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const WH_MASTER_ADMIN_USERNAME = 'Gilarwdy';
const WH_MASTER_ADMIN_PASSWORD_FALLBACK = 'GilarGanteng911';
const VALID_PUBLIC_SHIFT_CODES = new Set(['1', '2', '3', 'OFF', 'MID', 'BACKUP', 'NON', '5JK', '']);
const VALID_PUBLIC_WAREHOUSES = new Set(['WH-A', 'WH-CE', 'All']);
const VALID_PUBLIC_ROLE_GROUPS = new Set(['Manajemen', 'Admin WH', 'Checker', 'Picker', 'Operator']);
const HOME_LAYOUT_KV_KEY = 'ditya_home_layout_v1';
const PRODUCTIVITY_KV_KEY = 'ditya_productivity_v1';
const REALTIME_FEED_KV_KEY = 'ditya_realtime_feed_v1';
const REALTIME_FEED_MAX_ITEMS = 40;
let realtimeFeedMemCache = { kvRef: null, ts: 0, payload: null };
const DEFAULT_PRODUCTIVITY_IDS = [
  'read-15m',
  'podcast-1',
  'english',
  'lar-finance',
  'stretch-15m',
];
const VALID_PRODUCTIVITY_TONES = new Set(['cobalt', 'indigo', 'violet', 'emerald', 'amber']);
const MAX_CUSTOM_PRODUCTIVITY_HABITS = 7;
const MAX_PRODUCTIVITY_HISTORY_DAYS = 180;
const VALID_HOME_WIDGET_IDS = ['shift', 'finance', 'quran', 'tools', 'utility'];
const DEFAULT_HOME_WIDGET_SIZES = {
  shift: 'wide',
  finance: 'compact',
  quran: 'compact',
  tools: 'wide',
  utility: 'wide',
};
const VALID_HOME_WIDGET_SIZES = new Set(['compact', 'wide']);
const P2P_ROOM_KV_PREFIX = 'ditya_p2p_room_';
const P2P_PEER_TTL_MS = 35 * 1000;
const P2P_SIGNAL_TTL_MS = 45 * 1000;
const MAX_P2P_PEERS = 8;
const MAX_P2P_SIGNALS = 24;
const VALID_P2P_DEVICE_TYPES = new Set(['iphone', 'ipad', 'android', 'windows', 'mac', 'other']);
const VALID_P2P_SIGNAL_KINDS = new Set(['offer', 'answer', 'hangup']);
const TG_WEBHOOK_SCHEMA_KV_KEY = 'ditya_tg_wh_schema_v2';
const MAX_CALENDAR_AGENDAS = 60;
const VALID_AGENDA_CATEGORIES = new Set(['Kuliah UT', 'Kerja WH', 'Keuangan', 'Pribadi']);
const VALID_AUTO_LOCK_MINUTES = new Set([-1, 0, 1, 5, 15]);
const TG_DEDUP_KV_PREFIX = 'tg_dedup_';
const MAX_SHORTCUTS = 24;
const MAX_HANDOFF_ITEMS = 30;
const MAX_UPTIME_TARGETS = 12;
const MAX_UPTIME_SAMPLES = 48;
const UPTIME_ALERT_COOLDOWN_MS = 2 * 60 * 60 * 1000;
const VALID_SHORTCUT_CATEGORIES = new Set(['Kerja', 'Kuliah', 'Bisnis', 'Lainnya']);

const DEFAULT_UPTIME_TARGETS = [
  {
    id: 'up_ditya_hub',
    name: 'Ditya Hub',
    url: 'https://ditya-hub.wahidityagilar6.workers.dev/manifest.webmanifest',
  },
  {
    id: 'up_lar_finance',
    name: 'Lar Finance',
    url: 'https://lar-finance.wahidityagilar6.workers.dev',
  },
  {
    id: 'up_quran_pwa',
    name: 'AlQuran PWA',
    url: 'https://alquranpwa.wahidityagilar6.workers.dev',
  },
  {
    id: 'up_ditya_tools',
    name: 'Ditya Tools',
    url: 'https://ditya-tools.vercel.app',
  },
];
const DROP_TTL_MS = 24 * 60 * 60 * 1000;
const DROP_TTL_3D_MS = 3 * 24 * 60 * 60 * 1000;
const VALID_DROP_TTL_MODES = new Set(['24h', '3d', 'pinned']);
const MAX_DROPS = 24;
const MAX_DROP_CHARS = 4000;
const MAX_DROP_IMAGE_BYTES = 2 * 1024 * 1024;
const MAX_DROP_FILE_BYTES = 10 * 1024 * 1024;
const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
const DANGEROUS_DROP_EXTS = new Set([
  'html',
  'htm',
  'svg',
  'xml',
  'js',
  'mjs',
  'cjs',
  'ts',
  'jsx',
  'tsx',
  'exe',
  'bat',
  'cmd',
  'ps1',
  'sh',
  'php',
  'phtml',
  'vbs',
  'jar',
  'msi',
  'dll',
]);
const DANGEROUS_DROP_MIMES = new Set([
  'image/svg+xml',
  'text/html',
  'application/xhtml+xml',
  'application/javascript',
  'text/javascript',
  'application/x-msdownload',
  'application/x-sh',
  'text/xml',
  'application/xml',
]);
const ALLOWED_DROP_EXT_MAP = {
  jpg: { mime: 'image/jpeg', category: 'image' },
  jpeg: { mime: 'image/jpeg', category: 'image' },
  png: { mime: 'image/png', category: 'image' },
  webp: { mime: 'image/webp', category: 'image' },
  gif: { mime: 'image/gif', category: 'image' },
  pdf: { mime: 'application/pdf', category: 'pdf' },
  xlsx: {
    mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    category: 'spreadsheet',
  },
  xls: { mime: 'application/vnd.ms-excel', category: 'spreadsheet' },
  csv: { mime: 'text/csv; charset=utf-8', category: 'spreadsheet' },
  docx: {
    mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    category: 'document',
  },
  doc: { mime: 'application/msword', category: 'document' },
  pptx: {
    mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    category: 'document',
  },
  txt: { mime: 'text/plain; charset=utf-8', category: 'document' },
  md: { mime: 'text/markdown; charset=utf-8', category: 'document' },
  json: { mime: 'application/json; charset=utf-8', category: 'document' },
  zip: { mime: 'application/zip', category: 'archive' },
};
const ALLOWED_DROP_MIME_TO_EXT = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'application/pdf': 'pdf',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
  'application/vnd.ms-excel': 'xls',
  'text/csv': 'csv',
  'application/csv': 'csv',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'application/msword': 'doc',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'pptx',
  'text/plain': 'txt',
  'text/markdown': 'md',
  'application/json': 'json',
  'application/zip': 'zip',
  'application/x-zip-compressed': 'zip',
};
const VALID_ROUTINES = new Set(['waqiah', 'mulk', 'baqarah_last3']);

const DEFAULT_QUICK_LINKS = [
  {
    id: 'ql_elearning_ut',
    title: 'E-Learning UT (Tuton)',
    url: 'https://elearning.ut.ac.id',
    category: 'Kuliah',
  },
  {
    id: 'ql_myut_sia',
    title: 'MyUT / SIA Akademik',
    url: 'https://myut.ut.ac.id',
    category: 'Kuliah',
  },
  {
    id: 'ql_lar_finance',
    title: 'Lar Finance',
    url: 'https://lar-finance.wahidityagilar6.workers.dev',
    category: 'Bisnis',
  },
  {
    id: 'ql_quran_pwa',
    title: 'AlQuran PWA',
    url: 'https://alquranpwa.wahidityagilar6.workers.dev',
    category: 'Lainnya',
  },
  {
    id: 'ql_ditya_tools',
    title: 'Ditya Tools',
    url: 'https://ditya-tools.vercel.app',
    category: 'Kerja',
  },
];

const BRIEFING_DAYS_ID = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const BRIEFING_MONTHS_ID = [
  'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
  'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
];

function isOriginAllowed(origin) {
  if (!origin) return true;
  if (ALLOWED_ORIGINS.has(origin)) return true;
  return (
    origin.startsWith('http://localhost:') ||
    origin.startsWith('http://127.0.0.1:')
  );
}

function buildCorsHeaders(request) {
  const origin = request.headers.get('Origin') || '';
  const allowOrigin =
    origin && isOriginAllowed(origin)
      ? origin
      : 'https://ditya-hub.wahidityagilar6.workers.dev';

  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

function jsonResponse(payload, status, request) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...buildCorsHeaders(request),
    },
  });
}

function isIsoDate(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function pruneLast400Days(checks) {
  const sortedDates = Object.keys(checks).filter(isIsoDate).sort();
  const keepDates =
    sortedDates.length > 400
      ? sortedDates.slice(sortedDates.length - 400)
      : sortedDates;
  const pruned = {};
  for (const dateKey of keepDates) {
    const dayObj = checks[dateKey];
    if (!dayObj || typeof dayObj !== 'object') continue;
    const cleanDay = {};
    for (const rId of VALID_ROUTINES) {
      if (dayObj[rId]) cleanDay[rId] = true;
    }
    if (Object.keys(cleanDay).length > 0) {
      pruned[dateKey] = cleanDay;
    }
  }
  return pruned;
}

export async function handleQuranSyncRequest(request, env) {
  const origin = request.headers.get('Origin') || '';
  if (origin && !isOriginAllowed(origin)) {
    return jsonResponse({ error: 'Origin not allowed' }, 403, request);
  }

  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: buildCorsHeaders(request),
    });
  }

  if (!env || !env.DITYA_SYNC_KV) {
    return jsonResponse({ error: 'KV namespace DITYA_SYNC_KV is not bound' }, 500, request);
  }

  const rawStored = await env.DITYA_SYNC_KV.get(KV_KEY, 'json');
  const currentState =
    rawStored && typeof rawStored === 'object' && rawStored.checks
      ? rawStored
      : { checks: {}, updatedAt: '' };

  if (request.method === 'GET') {
    return jsonResponse(
      {
        checks: pruneLast400Days(currentState.checks || {}),
        updatedAt: currentState.updatedAt || '',
      },
      200,
      request
    );
  }

  if (request.method === 'POST') {
    let body;
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ error: 'Invalid JSON body' }, 400, request);
    }

    const nextChecks = { ...(currentState.checks || {}) };

    if (body && body.mode === 'set') {
      if (!isIsoDate(body.date) || !VALID_ROUTINES.has(body.routineId)) {
        return jsonResponse({ error: 'Invalid date or routineId' }, 400, request);
      }
      const dayRecord = { ...(nextChecks[body.date] || {}) };
      if (body.completed) {
        dayRecord[body.routineId] = true;
      } else {
        delete dayRecord[body.routineId];
      }
      if (Object.keys(dayRecord).length > 0) {
        nextChecks[body.date] = dayRecord;
      } else {
        delete nextChecks[body.date];
      }
    } else if (body && body.mode === 'merge' && body.checks && typeof body.checks === 'object') {
      for (const [dateKey, dayVal] of Object.entries(body.checks)) {
        if (!isIsoDate(dateKey) || !dayVal || typeof dayVal !== 'object') continue;
        const mergedDay = { ...(nextChecks[dateKey] || {}) };
        for (const rId of VALID_ROUTINES) {
          if (dayVal[rId]) mergedDay[rId] = true;
        }
        if (Object.keys(mergedDay).length > 0) {
          nextChecks[dateKey] = mergedDay;
        }
      }
    } else {
      return jsonResponse({ error: 'Unsupported mode' }, 400, request);
    }

    const prunedChecks = pruneLast400Days(nextChecks);
    const updatedAt = new Date().toISOString();
    const savedPayload = { checks: prunedChecks, updatedAt };
    await env.DITYA_SYNC_KV.put(KV_KEY, JSON.stringify(savedPayload));

    return jsonResponse(savedPayload, 200, request);
  }

  return jsonResponse({ error: 'Method not allowed' }, 405, request);
}

function decodeBase64ToUint8Array(b64) {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function sanitizeImageName(name, mime) {
  const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : mime === 'image/gif' ? 'gif' : 'jpg';
  const fallback = `lampiran.${ext}`;
  if (typeof name !== 'string') return fallback;
  const cleaned = name
    .trim()
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  if (!cleaned) return fallback;
  if (/\.(jpe?g|png|webp|gif)$/i.test(cleaned)) return cleaned;
  return `${cleaned}.${ext}`;
}

export function resolveAllowedDropFile(rawName, rawMime) {
  const cleanMime = typeof rawMime === 'string' ? rawMime.split(';')[0].trim().toLowerCase() : '';
  if (cleanMime && DANGEROUS_DROP_MIMES.has(cleanMime)) {
    return { error: 'Format file berbahaya tidak diizinkan (HTML/SVG/Script).' };
  }

  const trimmedName = typeof rawName === 'string' ? rawName.trim() : '';
  const dotIdx = trimmedName.lastIndexOf('.');
  const extFromName =
    dotIdx > 0 && dotIdx < trimmedName.length - 1
      ? trimmedName.slice(dotIdx + 1).toLowerCase()
      : '';

  if (extFromName && DANGEROUS_DROP_EXTS.has(extFromName)) {
    return { error: `Ekstensi .${extFromName} tidak diizinkan demi keamanan.` };
  }

  let ext = extFromName;
  if (!ext || !ALLOWED_DROP_EXT_MAP[ext]) {
    if (cleanMime && ALLOWED_DROP_MIME_TO_EXT[cleanMime]) {
      ext = ALLOWED_DROP_MIME_TO_EXT[cleanMime];
    } else if (extFromName) {
      return {
        error: `Ekstensi .${extFromName} belum didukung. Gunakan PDF, Excel, CSV, Word, PPTX, TXT, ZIP, atau gambar.`,
      };
    } else {
      return {
        error: 'Tipe file belum didukung. Gunakan PDF, Excel, CSV, Word, PPTX, TXT, ZIP, atau gambar.',
      };
    }
  }

  const spec = ALLOWED_DROP_EXT_MAP[ext];
  const rawBase =
    dotIdx > 0 ? trimmedName.slice(0, dotIdx) : trimmedName || `file-drop`;
  const safeBase = rawBase
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 84) || 'file-drop';

  return {
    ok: true,
    ext,
    mime: spec.mime,
    category: spec.category,
    fileName: `${safeBase}.${ext}`,
  };
}

export function resolveDropRetention(ttlRaw, nowMs = Date.now()) {
  const mode = VALID_DROP_TTL_MODES.has(ttlRaw) ? ttlRaw : '24h';
  if (mode === 'pinned') {
    return {
      ttlMode: 'pinned',
      pinned: true,
      expiresAt: 0,
      kvTtlSeconds: null,
    };
  }
  if (mode === '3d') {
    return {
      ttlMode: '3d',
      pinned: false,
      expiresAt: nowMs + DROP_TTL_3D_MS,
      kvTtlSeconds: 259200,
    };
  }
  return {
    ttlMode: '24h',
    pinned: false,
    expiresAt: nowMs + DROP_TTL_MS,
    kvTtlSeconds: 86400,
  };
}

export function parseImageDataUrl(dataUrl, fallbackName) {
  if (typeof dataUrl !== 'string') {
    return { error: 'Format gambar tidak valid' };
  }
  const match = dataUrl.match(/^data:([^;]+);base64,([A-Za-z0-9+/=]+)$/);
  if (!match) {
    return { error: 'Data gambar harus berupa data URL base64 yang valid' };
  }
  const mime = match[1].toLowerCase();
  if (!ALLOWED_IMAGE_MIMES.has(mime)) {
    return { error: 'Format gambar harus JPEG, PNG, WebP, atau GIF' };
  }
  let bytes;
  try {
    bytes = decodeBase64ToUint8Array(match[2]);
  } catch {
    return { error: 'Data base64 gambar rusak' };
  }
  if (!bytes || bytes.byteLength <= 0 || bytes.byteLength > MAX_DROP_IMAGE_BYTES) {
    return { error: 'Ukuran gambar maksimal 2 MB setelah kompresi' };
  }
  return {
    bytes,
    mime,
    fileName: sanitizeImageName(fallbackName, mime),
  };
}

export function partitionDropItems(items, nowMs = Date.now()) {
  if (!Array.isArray(items)) return { active: [], expired: [] };
  const active = [];
  const expired = [];
  for (const item of items) {
    if (!item || typeof item !== 'object' || typeof item.id !== 'string') continue;
    const hasContent =
      (typeof item.content === 'string' && item.content.length > 0) ||
      item.hasImage === true ||
      item.hasFile === true;
    if (!hasContent) continue;
    if (item.pinned === true || Number(item.expiresAt) > nowMs) {
      active.push(item);
    } else {
      expired.push(item);
    }
  }
  return { active: active.slice(0, MAX_DROPS), expired };
}

export function pruneExpiredDrops(items, nowMs = Date.now()) {
  return partitionDropItems(items, nowMs).active;
}

function capDropItemsPreservingPinned(items, maxCount = MAX_DROPS) {
  if (items.length <= maxCount) {
    return { kept: items, evicted: [] };
  }
  const kept = [];
  const evicted = [];
  // Keep newest items first while protecting pinned items when capacity is tight
  const pinnedCountTotal = items.filter((i) => i.pinned === true).length;
  let remainingUnpinnedSlots = Math.max(0, maxCount - pinnedCountTotal);

  for (const item of items) {
    if (kept.length >= maxCount) {
      evicted.push(item);
      continue;
    }
    if (item.pinned === true) {
      kept.push(item);
    } else if (remainingUnpinnedSlots > 0) {
      kept.push(item);
      remainingUnpinnedSlots -= 1;
    } else {
      evicted.push(item);
    }
  }
  return { kept, evicted };
}

async function deleteDropImagesFromKv(env, items) {
  if (!env?.DITYA_SYNC_KV || typeof env.DITYA_SYNC_KV.delete !== 'function') return;
  for (const item of items) {
    if (item && (item.hasImage || item.hasFile) && typeof item.id === 'string') {
      await env.DITYA_SYNC_KV.delete(`${DROP_IMG_KV_PREFIX}${item.id}`);
    }
  }
}

function putDropBlobToKv(env, kvKey, bytes, metadata, kvTtlSeconds) {
  const opts = kvTtlSeconds ? { expirationTtl: kvTtlSeconds, metadata } : { metadata };
  return env.DITYA_SYNC_KV.put(kvKey, bytes, opts);
}

export async function handleDropRequest(request, env, nowMs = Date.now()) {
  const origin = request.headers.get('Origin') || '';
  if (origin && !isOriginAllowed(origin)) {
    return jsonResponse({ error: 'Origin not allowed' }, 403, request);
  }

  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: buildCorsHeaders(request),
    });
  }

  if (!env || !env.DITYA_SYNC_KV) {
    return jsonResponse({ error: 'KV namespace DITYA_SYNC_KV is not bound' }, 500, request);
  }

  const rawStored = await env.DITYA_SYNC_KV.get(DROP_KV_KEY, 'json');
  const { active: activeItems, expired: expiredItems } = partitionDropItems(rawStored, nowMs);
  if (expiredItems.length > 0) {
    await deleteDropImagesFromKv(env, expiredItems);
    await env.DITYA_SYNC_KV.put(DROP_KV_KEY, JSON.stringify(activeItems));
  }

  if (request.method === 'GET') {
    return jsonResponse(
      {
        items: activeItems,
        serverTime: nowMs,
      },
      200,
      request
    );
  }

  if (request.method === 'POST') {
    let body;
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ error: 'Invalid JSON body' }, 400, request);
    }

    const rawContent = typeof body?.content === 'string' ? body.content.trim() : '';
    const rawImageDataUrl = typeof body?.imageDataUrl === 'string' ? body.imageDataUrl.trim() : '';
    if (!rawContent && !rawImageDataUrl) {
      return jsonResponse({ error: 'Teks atau foto wajib diisi' }, 400, request);
    }

    const retention = resolveDropRetention(body?.ttlMode, nowMs);
    const content = rawContent.slice(0, MAX_DROP_CHARS);
    const label = typeof body?.label === 'string' ? body.label.trim().slice(0, 60) : '';
    const itemId = `drop_${nowMs}_${Math.random().toString(36).slice(2, 8)}`;

    let fileMeta = { hasImage: false, hasFile: false };
    if (rawImageDataUrl) {
      const parsed = parseImageDataUrl(rawImageDataUrl, body?.imageName);
      if (parsed.error) {
        return jsonResponse({ error: parsed.error }, 400, request);
      }
      await putDropBlobToKv(
        env,
        `${DROP_IMG_KV_PREFIX}${itemId}`,
        parsed.bytes,
        {
          contentType: parsed.mime,
          fileName: parsed.fileName,
          category: 'image',
        },
        retention.kvTtlSeconds
      );
      const blobUrl = `/api/drop-image?id=${encodeURIComponent(itemId)}`;
      fileMeta = {
        hasImage: true,
        imageName: parsed.fileName,
        imageMime: parsed.mime,
        imageSize: parsed.bytes.byteLength,
        imageUrl: blobUrl,
        hasFile: true,
        fileCategory: 'image',
        fileName: parsed.fileName,
        fileMime: parsed.mime,
        fileSize: parsed.bytes.byteLength,
        fileUrl: blobUrl,
      };
    }

    const newItem = {
      id: itemId,
      label,
      content,
      ttlMode: retention.ttlMode,
      pinned: retention.pinned,
      createdAt: new Date(nowMs).toISOString(),
      expiresAt: retention.expiresAt,
      ...fileMeta,
    };

    const { kept: nextItems, evicted: evictedItems } = capDropItemsPreservingPinned(
      [newItem, ...activeItems],
      MAX_DROPS
    );
    await deleteDropImagesFromKv(env, evictedItems);
    await env.DITYA_SYNC_KV.put(DROP_KV_KEY, JSON.stringify(nextItems));
    await appendRealtimeFeedEvent(
      env,
      {
        id: `drop:${newItem.id}`,
        category: 'drop',
        priority: 'high',
        title: `Ditya Drop Baru: ${newItem.label || 'Catatan'}`,
        body: newItem.hasImage
          ? newItem.content || 'Gambar baru dikirim ke Ditya Drop.'
          : newItem.content || 'Catatan baru dikirim ke Ditya Drop.',
        targetPath: '/?open=drop',
      },
      nowMs
    );

    return jsonResponse({ item: newItem, items: nextItems }, 201, request);
  }

  if (request.method === 'PATCH') {
    let body;
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ error: 'Invalid JSON body' }, 400, request);
    }

    const targetId = typeof body?.id === 'string' ? body.id.trim() : '';
    const existing = activeItems.find((item) => item.id === targetId);
    if (!existing) {
      return jsonResponse({ error: 'Item Ditya Drop tidak ditemukan.' }, 404, request);
    }

    const nextPinned =
      typeof body?.pinned === 'boolean' ? body.pinned : existing.pinned !== true;
    const requestedTtl = nextPinned
      ? 'pinned'
      : body?.ttlMode === '3d'
        ? '3d'
        : '24h';
    const retention = resolveDropRetention(requestedTtl, nowMs);
    const updatedItem = {
      ...existing,
      pinned: retention.pinned,
      ttlMode: retention.ttlMode,
      expiresAt: retention.expiresAt,
      ...(typeof body?.label === 'string' ? { label: body.label.trim().slice(0, 60) } : {}),
    };

    if ((existing.hasImage || existing.hasFile) && typeof env.DITYA_SYNC_KV.getWithMetadata === 'function') {
      const kvKey = `${DROP_IMG_KV_PREFIX}${existing.id}`;
      const existingBlob = await env.DITYA_SYNC_KV.getWithMetadata(kvKey, 'arrayBuffer');
      if (existingBlob?.value) {
        await putDropBlobToKv(
          env,
          kvKey,
          new Uint8Array(existingBlob.value),
          existingBlob.metadata || {
            contentType: existing.fileMime || existing.imageMime || 'application/octet-stream',
            fileName: existing.fileName || existing.imageName || 'lampiran',
            category: existing.fileCategory || 'image',
          },
          retention.kvTtlSeconds
        );
      }
    }

    const nextItems = activeItems.map((item) => (item.id === targetId ? updatedItem : item));
    await env.DITYA_SYNC_KV.put(DROP_KV_KEY, JSON.stringify(nextItems));
    return jsonResponse({ item: updatedItem, items: nextItems }, 200, request);
  }

  if (request.method === 'DELETE') {
    const url = new URL(request.url);
    const deleteAll = url.searchParams.get('all') === '1';
    const deleteUnpinned = url.searchParams.get('unpinned') === '1';
    const targetId = url.searchParams.get('id') || '';

    let removedItems = [];
    let nextItems = activeItems;

    if (deleteAll) {
      removedItems = activeItems;
      nextItems = [];
    } else if (deleteUnpinned) {
      removedItems = activeItems.filter((item) => item.pinned !== true);
      nextItems = activeItems.filter((item) => item.pinned === true);
    } else {
      removedItems = activeItems.filter((item) => item.id === targetId);
      nextItems = activeItems.filter((item) => item.id !== targetId);
    }

    await deleteDropImagesFromKv(env, removedItems);
    await env.DITYA_SYNC_KV.put(DROP_KV_KEY, JSON.stringify(nextItems));

    return jsonResponse({ items: nextItems }, 200, request);
  }

  return jsonResponse({ error: 'Method not allowed' }, 405, request);
}

export async function handleDropFileUploadRequest(request, env, nowMs = Date.now()) {
  const origin = request.headers.get('Origin') || '';
  if (origin && !isOriginAllowed(origin)) {
    return jsonResponse({ error: 'Origin not allowed' }, 403, request);
  }

  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: buildCorsHeaders(request),
    });
  }

  if (request.method === 'GET') {
    return handleDropImageRequest(request, env);
  }

  if (request.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405, request);
  }

  if (!env || !env.DITYA_SYNC_KV) {
    return jsonResponse({ error: 'KV namespace DITYA_SYNC_KV is not bound' }, 500, request);
  }

  const url = new URL(request.url);
  const rawName = url.searchParams.get('name') || request.headers.get('X-File-Name') || '';
  const rawMime = request.headers.get('Content-Type') || '';
  const resolved = resolveAllowedDropFile(rawName, rawMime);
  if (resolved.error) {
    return jsonResponse({ error: resolved.error }, 400, request);
  }

  let arrBuf;
  try {
    arrBuf = await request.arrayBuffer();
  } catch {
    return jsonResponse({ error: 'Gagal membaca isi file unggahan.' }, 400, request);
  }

  const bytes = new Uint8Array(arrBuf || new ArrayBuffer(0));
  if (!bytes.byteLength || bytes.byteLength > MAX_DROP_FILE_BYTES) {
    return jsonResponse({ error: 'Ukuran file harus antara 1 byte sampai 10 MB.' }, 400, request);
  }

  const retention = resolveDropRetention(
    url.searchParams.get('ttl') || request.headers.get('X-Drop-TTL') || '24h',
    nowMs
  );
  const label = (url.searchParams.get('label') || '').trim().slice(0, 60);
  const content = (url.searchParams.get('note') || '').trim().slice(0, MAX_DROP_CHARS);

  const itemId = `drop_${nowMs}_${Math.random().toString(36).slice(2, 8)}`;
  const blobKey = `${DROP_IMG_KV_PREFIX}${itemId}`;
  await putDropBlobToKv(
    env,
    blobKey,
    bytes,
    {
      contentType: resolved.mime,
      fileName: resolved.fileName,
      category: resolved.category,
    },
    retention.kvTtlSeconds
  );

  const rawStored = await env.DITYA_SYNC_KV.get(DROP_KV_KEY, 'json');
  const { active: activeItems, expired: expiredItems } = partitionDropItems(rawStored, nowMs);
  if (expiredItems.length > 0) {
    await deleteDropImagesFromKv(env, expiredItems);
  }

  const fileUrl = `/api/drop-image?id=${encodeURIComponent(itemId)}`;
  const isImage = resolved.category === 'image';
  const newItem = {
    id: itemId,
    label: label || resolved.fileName.slice(0, 60),
    content,
    source: 'web',
    ttlMode: retention.ttlMode,
    pinned: retention.pinned,
    createdAt: new Date(nowMs).toISOString(),
    expiresAt: retention.expiresAt,
    hasFile: true,
    fileCategory: resolved.category,
    fileName: resolved.fileName,
    fileMime: resolved.mime,
    fileSize: bytes.byteLength,
    fileUrl,
    ...(isImage
      ? {
          hasImage: true,
          imageName: resolved.fileName,
          imageMime: resolved.mime,
          imageSize: bytes.byteLength,
          imageUrl: fileUrl,
        }
      : { hasImage: false }),
  };

  const { kept: nextItems, evicted: evictedItems } = capDropItemsPreservingPinned(
    [newItem, ...activeItems],
    MAX_DROPS
  );
  await deleteDropImagesFromKv(env, evictedItems);
  await env.DITYA_SYNC_KV.put(DROP_KV_KEY, JSON.stringify(nextItems));
  await appendRealtimeFeedEvent(
    env,
    {
      id: `drop:${newItem.id}`,
      category: 'drop',
      priority: 'high',
      title: `Ditya Drop File: ${newItem.label || resolved.fileName}`,
      body: newItem.content || `Berkas ${resolved.fileName} berhasil dikirim ke Ditya Drop.`,
      targetPath: '/?open=drop',
    },
    nowMs
  );

  return jsonResponse({ item: newItem, items: nextItems }, 201, request);
}

export async function handleDropImageRequest(request, env) {
  const origin = request.headers.get('Origin') || '';
  if (origin && !isOriginAllowed(origin)) {
    return jsonResponse({ error: 'Origin not allowed' }, 403, request);
  }

  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: buildCorsHeaders(request),
    });
  }

  if (request.method !== 'GET') {
    return jsonResponse({ error: 'Method not allowed' }, 405, request);
  }

  if (!env || !env.DITYA_SYNC_KV) {
    return jsonResponse({ error: 'KV namespace DITYA_SYNC_KV is not bound' }, 500, request);
  }

  const url = new URL(request.url);
  const id = url.searchParams.get('id') || '';
  if (!/^drop_[a-zA-Z0-9_]+$/.test(id)) {
    return jsonResponse({ error: 'Invalid file id' }, 400, request);
  }

  const kvKey = `${DROP_IMG_KV_PREFIX}${id}`;
  let value = null;
  let metadata = null;
  if (typeof env.DITYA_SYNC_KV.getWithMetadata === 'function') {
    const res = await env.DITYA_SYNC_KV.getWithMetadata(kvKey, 'arrayBuffer');
    value = res?.value ?? null;
    metadata = res?.metadata ?? null;
  } else {
    value = await env.DITYA_SYNC_KV.get(kvKey, 'arrayBuffer');
  }

  if (!value) {
    return jsonResponse({ error: 'File tidak ditemukan atau sudah kedaluwarsa' }, 404, request);
  }

  const resolvedMeta = metadata?.fileName || metadata?.contentType
    ? resolveAllowedDropFile(metadata?.fileName || '', metadata?.contentType || '')
    : null;
  const fallbackMime = ALLOWED_IMAGE_MIMES.has(metadata?.contentType)
    ? metadata.contentType
    : 'image/jpeg';
  const mime = resolvedMeta?.ok ? resolvedMeta.mime : fallbackMime;
  const category = resolvedMeta?.ok ? resolvedMeta.category : 'image';
  const fileName = resolvedMeta?.ok
    ? resolvedMeta.fileName
    : sanitizeImageName(metadata?.fileName, fallbackMime);

  const isDownload = url.searchParams.get('download') === '1';
  const allowInline = !isDownload && (category === 'image' || category === 'pdf');

  return new Response(value, {
    status: 200,
    headers: {
      'Content-Type': mime,
      'Content-Disposition': `${allowInline ? 'inline' : 'attachment'}; filename="${fileName}"`,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, max-age=3600',
      ...buildCorsHeaders(request),
    },
  });
}

export async function handleShortcutsRequest(request, env) {
  const origin = request.headers.get('Origin') || '';
  if (origin && !isOriginAllowed(origin)) {
    return jsonResponse({ error: 'Origin not allowed' }, 403, request);
  }

  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: buildCorsHeaders(request),
    });
  }

  if (!env || !env.DITYA_SYNC_KV) {
    return jsonResponse({ error: 'KV namespace DITYA_SYNC_KV is not bound' }, 500, request);
  }

  const rawStored = await env.DITYA_SYNC_KV.get(SHORTCUTS_KV_KEY, 'json');
  const currentLinks =
    Array.isArray(rawStored) && rawStored.every((item) => item && typeof item.id === 'string')
      ? rawStored
      : DEFAULT_QUICK_LINKS;

  if (request.method === 'GET') {
    return jsonResponse({ items: currentLinks }, 200, request);
  }

  if (request.method === 'POST') {
    let body;
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ error: 'Invalid JSON body' }, 400, request);
    }

    const title = typeof body?.title === 'string' ? body.title.trim().slice(0, 48) : '';
    const rawUrl = typeof body?.url === 'string' ? body.url.trim() : '';
    const category = VALID_SHORTCUT_CATEGORIES.has(body?.category) ? body.category : 'Kerja';

    if (!title) {
      return jsonResponse({ error: 'Judul link wajib diisi' }, 400, request);
    }
    if (!/^https?:\/\/[^\s]+$/i.test(rawUrl)) {
      return jsonResponse({ error: 'URL harus diawali http:// atau https://' }, 400, request);
    }

    const newItem = {
      id: `ql_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      title,
      url: rawUrl.slice(0, 500),
      category,
    };

    const nextLinks = [newItem, ...currentLinks].slice(0, MAX_SHORTCUTS);
    await env.DITYA_SYNC_KV.put(SHORTCUTS_KV_KEY, JSON.stringify(nextLinks));
    return jsonResponse({ item: newItem, items: nextLinks }, 201, request);
  }

  if (request.method === 'DELETE') {
    const url = new URL(request.url);
    const targetId = url.searchParams.get('id') || '';
    if (!targetId) {
      return jsonResponse({ error: 'Parameter id wajib diisi' }, 400, request);
    }
    const nextLinks = currentLinks.filter((item) => item.id !== targetId);
    await env.DITYA_SYNC_KV.put(SHORTCUTS_KV_KEY, JSON.stringify(nextLinks));
    return jsonResponse({ items: nextLinks }, 200, request);
  }

  return jsonResponse({ error: 'Method not allowed' }, 405, request);
}

export function resolveGroupCShiftForIso(isoDate) {
  return resolveGroupCShiftCycle(isoDate);
}

function formatShortWibDate(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return `${BRIEFING_DAYS_ID[dt.getUTCDay()]}, ${d} ${BRIEFING_MONTHS_ID[m - 1]}`;
}

function addDaysUtcIso(isoDate, delta) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  return dt.toISOString().slice(0, 10);
}

function getWibDayOfWeek(isoDate) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(isoDate || ''))) return -1;
  const [y, m, d] = String(isoDate).split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function getJakartaBriefingClock(nowMs = Date.now()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(nowMs));
  const map = {};
  for (const p of parts) {
    if (p.type !== 'literal') map[p.type] = p.value;
  }
  const todayIso = `${map.year}-${map.month}-${map.day}`;
  const yesterdayIso = addDaysUtcIso(todayIso, -1);
  const tomorrowIso = addDaysUtcIso(todayIso, 1);
  const hourWib = Number(map.hour || 0);
  const minuteWib = Number(map.minute || 0);
  const hhmm = `${String(hourWib).padStart(2, '0')}:${String(minuteWib).padStart(2, '0')}`;
  return {
    todayIso,
    yesterdayIso,
    tomorrowIso,
    hourWib,
    minuteWib,
    hhmm,
    todayLabel: formatShortWibDate(todayIso),
    yesterdayLabel: formatShortWibDate(yesterdayIso),
    tomorrowLabel: formatShortWibDate(tomorrowIso),
  };
}

function describeBriefingShift(code) {
  if (code === '1') return 'Shift 1 Pagi (06:00 - 14:00 WIB)';
  if (code === '2') return 'Shift 2 Siang (14:00 - 22:00 WIB)';
  if (code === '3') return 'Shift 3 Malam (22:00 - 06:00 WIB)';
  return 'OFF (Hari Libur, istirahat dan fokus belajar UT)';
}

function getShiftStartEndTimes(code) {
  if (code === '1') return { start: '06:00', end: '14:00', departHour: '05', returnHour: '14' };
  if (code === '2') return { start: '14:00', end: '22:00', departHour: '13', returnHour: '22' };
  if (code === '3') return { start: '22:00', end: '06:00', departHour: '21', returnHour: '06' };
  return null;
}

function describeSimpleWmo(code) {
  if (code === 0) return 'Cerah';
  if (code === 1 || code === 2) return 'Cerah berawan';
  if (code === 3) return 'Mendung';
  if (code === 45 || code === 48) return 'Berkabut';
  if (code >= 51 && code <= 57) return 'Gerimis';
  if (code >= 95 && code <= 99) return 'Hujan petir';
  if (code >= 61 && code <= 86) return 'Hujan';
  return 'Berawan';
}

async function fetchWeatherAtSlots(slotDefs, fetchImpl = fetch) {
  if (!Array.isArray(slotDefs) || slotDefs.length === 0) return null;
  try {
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${PILANGSARI_HOME_LAT}&longitude=${PILANGSARI_HOME_LON}` +
      '&hourly=temperature_2m,precipitation_probability,weather_code,wind_speed_10m' +
      '&timezone=Asia%2FJakarta&forecast_days=3';
    const res = await fetchImpl(url);
    if (!res.ok) return null;
    const json = await res.json();
    const hourly = json?.hourly;
    if (!hourly || !Array.isArray(hourly.time)) return null;

    const lines = [];
    let needsRaincoat = false;
    for (const s of slotDefs) {
      const idx = hourly.time.indexOf(s.key);
      if (idx === -1) continue;
      const temp = Math.round(Number(hourly.temperature_2m?.[idx] ?? 0));
      const rain = Math.round(Number(hourly.precipitation_probability?.[idx] ?? 0));
      const code = Number(hourly.weather_code?.[idx] ?? 3);
      const wind = Math.round(Number(hourly.wind_speed_10m?.[idx] ?? 0));
      if (rain >= 45 || code >= 51) needsRaincoat = true;
      lines.push(
        `${s.label} (${s.key.slice(11, 16)} WIB): ${temp}°C, ${describeSimpleWmo(code)} (peluang hujan ${rain}%, angin ${wind} km/j)`
      );
    }
    if (lines.length === 0) return null;
    return { lines, needsRaincoat };
  } catch {
    return null;
  }
}

async function fetchPilangsariBriefingWeather(targetIso, shiftCode, fetchImpl = fetch) {
  const slots =
    shiftCode === '1'
      ? [
          { label: 'Berangkat', key: `${targetIso}T05:00` },
          { label: 'Pulang', key: `${targetIso}T14:00` },
        ]
      : shiftCode === '2'
      ? [
          { label: 'Berangkat', key: `${targetIso}T13:00` },
          { label: 'Pulang', key: `${targetIso}T22:00` },
        ]
      : shiftCode === '3'
      ? [
          { label: 'Berangkat', key: `${targetIso}T21:00` },
          { label: 'Pulang', key: `${addDaysUtcIso(targetIso, 1)}T06:00` },
        ]
      : [
          { label: 'Pagi', key: `${targetIso}T09:00` },
          { label: 'Sore', key: `${targetIso}T16:00` },
        ];
  return fetchWeatherAtSlots(slots, fetchImpl);
}

/**
 * Determine which automated Telegram notifications are due at a given WIB clock tick (:00 or :30).
 */
export function determineDueTelegramNotifications({
  todayIso,
  yesterdayIso,
  hourWib,
  minuteWib,
  todayCode,
  yesterdayCode,
  quranToday = {},
}) {
  const bucketMinute = minuteWib < 30 ? 0 : 30;
  const totalMinutes = hourWib * 60 + bucketMinute;
  const due = [];

  // 1. Every day at 05:00 WIB: announce today's shift or OFF status
  if (totalMinutes === 5 * 60) {
    due.push({
      type: 'daily_status',
      shiftCode: todayCode,
      focusIso: todayIso,
      weatherKind: null,
    });
  }

  // 2. 1 hour 30 minutes before shift start (ONLY when working S1/S2/S3, never on OFF)
  if (
    (todayCode === '1' && totalMinutes === 4 * 60 + 30) ||
    (todayCode === '2' && totalMinutes === 12 * 60 + 30) ||
    (todayCode === '3' && totalMinutes === 20 * 60 + 30)
  ) {
    due.push({
      type: 'pre_depart',
      shiftCode: todayCode,
      focusIso: todayIso,
      weatherKind: 'depart',
    });
  }

  // 3. 1 hour before shift ends (ONLY when working S1/S2 today or S3 started yesterday night)
  if (
    (todayCode === '1' && totalMinutes === 13 * 60) ||
    (todayCode === '2' && totalMinutes === 21 * 60)
  ) {
    due.push({
      type: 'pre_return',
      shiftCode: todayCode,
      focusIso: todayIso,
      weatherKind: 'return',
    });
  } else if (yesterdayCode === '3' && totalMinutes === 5 * 60) {
    due.push({
      type: 'pre_return',
      shiftCode: '3',
      focusIso: yesterdayIso,
      weatherKind: 'return',
    });
  }

  // 4. AlQuran PWA Morning Reminder (06:00 WIB) if Al-Waqiah is not yet checked
  if (totalMinutes === 6 * 60 && !quranToday?.waqiah) {
    due.push({
      type: 'quran_morning',
      shiftCode: todayCode,
      focusIso: todayIso,
      weatherKind: null,
    });
  }

  // 5. AlQuran PWA Night Reminder (20:30 WIB) if Al-Mulk or 3 Ayat Al-Baqarah not yet checked
  if (totalMinutes === 20 * 60 + 30 && (!quranToday?.mulk || !quranToday?.baqarah_last3)) {
    due.push({
      type: 'quran_night',
      shiftCode: todayCode,
      focusIso: todayIso,
      weatherKind: null,
    });
  }

  // 6. Lar Finance Daily Log Reminder (20:30 WIB every day)
  if (totalMinutes === 20 * 60 + 30) {
    due.push({
      type: 'finance_daily',
      shiftCode: todayCode,
      focusIso: todayIso,
      weatherKind: null,
    });
  }

  // 7. Lar Finance Daily Transaction Detail Recap (21:00 WIB every day)
  if (totalMinutes === 21 * 60) {
    due.push({
      type: 'finance_recap',
      shiftCode: todayCode,
      focusIso: todayIso,
      weatherKind: null,
    });
  }

  // 8. Sunday Wrapped Weekly Recap (Sunday 20:00 WIB)
  if (getWibDayOfWeek(todayIso) === 0 && totalMinutes === 20 * 60) {
    due.push({
      type: 'weekly_wrapped',
      shiftCode: todayCode,
      focusIso: todayIso,
      weatherKind: null,
    });
  }

  return due;
}

function escapeTgHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function stripTgHtml(html) {
  return String(html ?? '')
    .replace(/<\/?b>/gi, '')
    .replace(/<\/?i>/gi, '')
    .replace(/<\/?code>/gi, '')
    .replace(/<\/?blockquote>/gi, '')
    .replace(/<a\s+href="([^"]+)"[^>]*>([^<]+)<\/a>/gi, '$2 ($1)')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

function formatTelegramLink(url, label) {
  return `<a href="${escapeTgHtml(url)}">${escapeTgHtml(label)}</a>`;
}

export function buildScheduledTelegramMessage({
  type,
  todayLabel,
  shiftCode,
  teammates = null,
  weather = null,
  quranToday = {},
}) {
  const safeDate = escapeTgHtml(todayLabel);

  if (type === 'daily_status') {
    const lines = [
      `<b>Ditya Hub · Info Shift Hari Ini</b>`,
      `<i>${safeDate}</i>`,
      '',
      `<blockquote><b>Jadwal:</b> ${escapeTgHtml(describeBriefingShift(shiftCode))}</blockquote>`,
    ];
    if (shiftCode === 'OFF') {
      lines.push(
        'Status libur. Tidak ada pengingat berangkat kerja hari ini. Manfaatkan untuk istirahat, wirid harian, dan belajar UT.'
      );
    } else if (shiftCode === '1') {
      lines.push(
        'Pengingat masuk WH-A sudah berjalan (<code>06:00 WIB</code>) dan pengingat pulang masuk pukul <code>13:00 WIB</code>.'
      );
    } else if (shiftCode === '2') {
      lines.push(
        'Pengingat persiapan berangkat kerja akan dikirim pukul <code>12:30 WIB</code> (1,5 jam sebelum masuk).'
      );
    } else if (shiftCode === '3') {
      lines.push(
        'Pengingat persiapan berangkat Shift 3 akan dikirim pukul <code>20:30 WIB</code> (1,5 jam sebelum masuk).'
      );
    }
    lines.push('');
    lines.push(formatTelegramLink('https://ditya-hub.wahidityagilar6.workers.dev', 'Buka Ditya Hub'));
    return lines.join('\n');
  }

  if (type === 'pre_depart') {
    const times = getShiftStartEndTimes(shiftCode) || { start: '06:00', end: '14:00' };
    const lines = [
      `<b>Persiapan Berangkat Shift ${escapeTgHtml(shiftCode)}</b>`,
      `<i>${safeDate}</i>`,
      '',
      `<blockquote><b>Jam Kerja:</b> <code>${escapeTgHtml(times.start)} - ${escapeTgHtml(times.end)} WIB</code>\n<i>Berangkat sekitar 1,5 jam lagi menuju PT Kaldu Sari Nabati.</i></blockquote>`,
    ];

    appendTeamSummaryLines(lines, shiftCode, teammates);
    appendWeatherLines(lines, 'Cuaca Rute Pilangsari ⇄ PT Nabati', weather);

    lines.push('');
    lines.push('<i>Pastikan ID card, bekal, dan kondisi motor siap sebelum jalan.</i>');
    return lines.join('\n');
  }

  if (type === 'pre_return') {
    const times = getShiftStartEndTimes(shiftCode) || { end: '14:00' };
    const lines = [
      `<b>1 Jam Menjelang Pulang Shift ${escapeTgHtml(shiftCode)}</b>`,
      `<i>${safeDate}</i>`,
      '',
      `<blockquote><b>Selesai Shift:</b> <code>${escapeTgHtml(times.end)} WIB</code>\nSegera rapikan pekerjaan akhir shift dan serah terima admin sebelum pulang.</blockquote>`,
    ];

    appendWeatherLines(lines, 'Cuaca Perjalanan Pulang (WH-A → Pilangsari)', weather);

    lines.push('');
    lines.push('<i>Hati-hati di jalan pulang menuju Pilangsari.</i>');
    return lines.join('\n');
  }

  if (type === 'quran_morning') {
    return [
      `<b>AlQuran PWA · Pengingat Wirid Pagi</b>`,
      `<i>${safeDate}</i>`,
      '',
      `<blockquote>Waktunya membaca <b>Surat Al-Waqi'ah (QS. 56)</b>.\nSetelah selesai, centang di web atau balas <code>/ceklis waqiah</code> agar langsung tersinkron ke Ditya Hub.</blockquote>`,
      '',
      formatTelegramLink(
        'https://alquranpwa.wahidityagilar6.workers.dev/?read=waqiah',
        "Baca Al-Waqi'ah di AlQuran PWA"
      ),
    ].join('\n');
  }

  if (type === 'quran_night') {
    const pending = [];
    if (!quranToday?.mulk) pending.push('• <b>Surat Al-Mulk</b> (QS. 67)');
    if (!quranToday?.baqarah_last3) pending.push('• <b>3 Ayat Terakhir Al-Baqarah</b> (284 - 286)');
    return [
      `<b>AlQuran PWA · Pengingat Wirid Malam</b>`,
      `<i>${safeDate}</i>`,
      '',
      `<blockquote>Bacaan malam yang belum tercentang hari ini:\n${pending.join('\n')}</blockquote>`,
      '',
      `Balas <code>/ceklis mulk</code>, <code>/ceklis baqarah</code>, atau buka:`,
      formatTelegramLink(
        'https://alquranpwa.wahidityagilar6.workers.dev/?read=mulk',
        'Buka AlQuran PWA'
      ),
    ].join('\n');
  }

  if (type === 'finance_daily') {
    return [
      `<b>Lar Finance · Pengingat Catat Keuangan</b>`,
      `<i>${safeDate}</i>`,
      '',
      `<blockquote>Sudahkah mencatat seluruh pemasukan dan pengeluaran hari ini?\nLuangkan 1 menit sebelum istirahat agar sisa saldo modal usaha tetap akurat.</blockquote>`,
      '',
      `<i>Tips cepat: Ketik langsung <code>/catat -25k kopi bca</code> atau <code>+150k omzet tunai</code> di chat ini.</i>`,
      '',
      formatTelegramLink('https://lar-finance.wahidityagilar6.workers.dev', 'Buka Lar Finance'),
    ].join('\n');
  }

  return `<b>Ditya Hub</b> · <i>${safeDate}</i>`;
}

export function buildTelegramBriefingText({
  mode,
  todayLabel,
  tomorrowLabel,
  todayCode,
  tomorrowCode,
  weather,
  quranDoneCount,
}) {
  const isEvening = mode === 'evening';
  const header = isEvening
    ? `<b>Ditya Hub · Briefing Malam</b>`
    : `<b>Ditya Hub · Briefing Pagi</b>`;

  const lines = [
    header,
    `<i>${escapeTgHtml(todayLabel)}</i>`,
    '',
    `<blockquote>• <b>Hari Ini (${escapeTgHtml(todayLabel)}):</b> ${escapeTgHtml(describeBriefingShift(todayCode))}\n• <b>Besok (${escapeTgHtml(tomorrowLabel)}):</b> ${escapeTgHtml(describeBriefingShift(tomorrowCode))}\n• <b>Progres Wirid:</b> <code>${quranDoneCount}/3</code> surat</blockquote>`,
  ];

  appendWeatherLines(
    lines,
    isEvening
      ? `Prakiraan Cuaca Besok (${tomorrowLabel}, Pilangsari ⇄ PT Nabati)`
      : 'Cuaca Rute Pilangsari ⇄ PT Nabati',
    weather
  );

  lines.push('');
  lines.push(
    isEvening
      ? `<i>Wirid malam: Al-Mulk & 3 Ayat Terakhir Al-Baqarah. Ketik <code>/quran</code> untuk ceklis cepat.</i>`
      : `<i>Wirid pagi: Al-Waqi'ah sebelum aktivitas. Ketik <code>/quran</code> untuk ceklis cepat.</i>`
  );
  lines.push(formatTelegramLink('https://ditya-hub.wahidityagilar6.workers.dev', 'Buka Ditya Hub'));
  return lines.join('\n');
}

export function buildTelegramInlineKeyboard(kind, context = {}) {
  if (kind === 'quran_morning') {
    return {
      inline_keyboard: [
        [{ text: "✓ Tandai Al-Waqi'ah Selesai", callback_data: 'q:waqiah' }],
        [
          {
            text: "Baca Al-Waqi'ah di AlQuran PWA",
            url: 'https://alquranpwa.wahidityagilar6.workers.dev/?read=waqiah',
          },
        ],
      ],
    };
  }

  if (kind === 'quran_night') {
    const quranToday = context.quranToday || {};
    const pendingButtons = [];
    if (!quranToday.mulk) {
      pendingButtons.push({ text: '✓ Al-Mulk', callback_data: 'q:mulk' });
    }
    if (!quranToday.baqarah_last3) {
      pendingButtons.push({ text: '✓ Al-Baqarah', callback_data: 'q:baqarah' });
    }
    const rows = [];
    if (pendingButtons.length > 0) rows.push(pendingButtons);
    rows.push([{ text: '✓ Tandai Semua Malam Selesai', callback_data: 'q:night' }]);
    rows.push([
      {
        text: 'Buka AlQuran PWA',
        url: 'https://alquranpwa.wahidityagilar6.workers.dev/?read=mulk',
      },
    ]);
    return { inline_keyboard: rows };
  }

  if (kind === 'quran_panel') {
    const quranToday = context.quranToday || {};
    const doneCount =
      (quranToday.waqiah ? 1 : 0) +
      (quranToday.mulk ? 1 : 0) +
      (quranToday.baqarah_last3 ? 1 : 0);
    const rows = [
      [
        {
          text: quranToday.waqiah ? "✓ Al-Waqi'ah (Sudah)" : "○ Ceklis Al-Waqi'ah",
          callback_data: 'qt:waqiah',
        },
      ],
      [
        {
          text: quranToday.mulk ? '✓ Al-Mulk' : '○ Ceklis Al-Mulk',
          callback_data: 'qt:mulk',
        },
        {
          text: quranToday.baqarah_last3 ? '✓ Al-Baqarah' : '○ Ceklis Al-Baqarah',
          callback_data: 'qt:baqarah',
        },
      ],
    ];
    if (doneCount < 3) {
      rows.push([{ text: '✓ Tandai Semua Tuntas (3/3)', callback_data: 'q:all' }]);
    }
    rows.push([{ text: '← Panel Utama', callback_data: 'v:panel' }]);
    return { inline_keyboard: rows };
  }

  if (kind === 'control_panel') {
    return {
      inline_keyboard: [
        [
          { text: 'Cuaca Rute', callback_data: 'v:cuaca' },
          { text: 'Rekan Shift', callback_data: 'v:tim' },
        ],
        [
          { text: 'Progres Wirid', callback_data: 'v:quran' },
          { text: 'Shift Besok', callback_data: 'v:besok' },
        ],
        [
          { text: 'Status 4 Web', callback_data: 'v:status' },
          { text: 'Agenda Terdekat', callback_data: 'v:agenda' },
        ],
      ],
    };
  }

  if (kind === 'pre_commute') {
    return {
      inline_keyboard: [
        [
          { text: 'Cuaca Rute Terkini', callback_data: 'v:cuaca' },
          { text: 'Progres Wirid', callback_data: 'v:quran' },
        ],
      ],
    };
  }

  if (kind === 'subview_back') {
    return {
      inline_keyboard: [
        [
          { text: '← Kembali ke Panel', callback_data: 'v:panel' },
          { text: 'Buka Ditya Hub', url: 'https://ditya-hub.wahidityagilar6.workers.dev' },
        ],
      ],
    };
  }

  if (kind === 'drop_item' && context.itemId) {
    return {
      inline_keyboard: [
        [{ text: 'Hapus dari Drop', callback_data: `dd:${String(context.itemId).slice(0, 56)}` }],
        [{ text: 'Buka Ditya Hub', url: 'https://ditya-hub.wahidityagilar6.workers.dev' }],
      ],
    };
  }

  if (kind === 'finance_recap') {
    const targetIso =
      typeof context.dateIso === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(context.dateIso)
        ? context.dateIso
        : '';
    const row = [
      { text: 'Buka Lar Finance', url: 'https://lar-finance.wahidityagilar6.workers.dev' },
    ];
    if (targetIso) {
      row.push({ text: 'Refresh Transaksi', callback_data: `fin:refresh:${targetIso}` });
    }
    return {
      inline_keyboard: [row],
    };
  }

  if (kind === 'weekly_wrapped') {
    const targetIso =
      typeof context.dateIso === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(context.dateIso)
        ? context.dateIso
        : '';
    const topRow = [
      { text: 'Buka Ditya Hub', url: 'https://ditya-hub.wahidityagilar6.workers.dev' },
      { text: 'Lar Finance', url: 'https://lar-finance.wahidityagilar6.workers.dev' },
    ];
    const rows = [topRow];
    if (targetIso) {
      rows.push([{ text: 'Refresh Wrapped', callback_data: `wrap:refresh:${targetIso}` }]);
    }
    return {
      inline_keyboard: rows,
    };
  }

  return null;
}

function getInlineMarkupForScheduledType(type, quranToday = {}, context = {}) {
  if (type === 'daily_status') return buildTelegramInlineKeyboard('control_panel');
  if (type === 'pre_depart' || type === 'pre_return') {
    return buildTelegramInlineKeyboard('pre_commute');
  }
  if (type === 'quran_morning') return buildTelegramInlineKeyboard('quran_morning');
  if (type === 'quran_night') return buildTelegramInlineKeyboard('quran_night', { quranToday });
  if (type === 'finance_daily') return buildTelegramInlineKeyboard('finance_recap', context);
  if (type === 'finance_recap') return buildTelegramInlineKeyboard('finance_recap', context);
  if (type === 'weekly_wrapped') return buildTelegramInlineKeyboard('weekly_wrapped', context);
  return null;
}

async function postTelegramText(token, chatId, text, fetchImpl = fetch, replyMarkup = null) {
  const sendWithMode = (payload) =>
    fetchImpl(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        disable_web_page_preview: true,
        ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
        ...payload,
      }),
    });

  let tgRes = await sendWithMode({ text, parse_mode: 'HTML' });
  if (!tgRes.ok && tgRes.status === 400) {
    tgRes = await sendWithMode({ text: stripTgHtml(text) });
  }

  if (!tgRes.ok) {
    const errBody = await tgRes.text().catch(() => '');
    return {
      ok: false,
      status: 502,
      error: `Telegram API mengembalikan status ${tgRes.status}: ${errBody.slice(0, 140)}`,
    };
  }
  return { ok: true, status: 200 };
}

async function editTelegramMessage(
  token,
  chatId,
  messageId,
  text,
  replyMarkup = null,
  fetchImpl = fetch
) {
  if (!messageId) return { ok: false, status: 400 };
  const editWithMode = (payload) =>
    fetchImpl(`https://api.telegram.org/bot${token}/editMessageText`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        message_id: messageId,
        disable_web_page_preview: true,
        ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
        ...payload,
      }),
    });

  let tgRes = await editWithMode({ text, parse_mode: 'HTML' });
  if (!tgRes.ok && tgRes.status === 400) {
    const errBody = await tgRes.text().catch(() => '');
    if (/message is not modified/i.test(errBody)) {
      return { ok: true, status: 200 };
    }
    tgRes = await editWithMode({ text: stripTgHtml(text) });
  }
  return { ok: tgRes.ok, status: tgRes.status };
}

async function answerTelegramCallback(
  token,
  callbackQueryId,
  text = '',
  showAlert = false,
  fetchImpl = fetch
) {
  if (!callbackQueryId) return;
  await fetchImpl(`https://api.telegram.org/bot${token}/answerCallbackQuery`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      callback_query_id: callbackQueryId,
      ...(text ? { text: String(text).slice(0, 180) } : {}),
      ...(showAlert ? { show_alert: true } : {}),
    }),
  }).catch(() => undefined);
}

async function readTodayQuranRecord(env, todayIso) {
  if (!env?.DITYA_SYNC_KV) return {};
  try {
    const quranState = await env.DITYA_SYNC_KV.get(KV_KEY, 'json');
    const dayRecord = quranState?.checks?.[todayIso];
    return dayRecord && typeof dayRecord === 'object' ? dayRecord : {};
  } catch {
    return {};
  }
}

function formatRupiahWorker(amount) {
  const num = Math.round(Math.abs(Number(amount) || 0));
  return `Rp ${num.toLocaleString('id-ID')}`;
}

function formatWibTimeFromIso(rawIso) {
  if (!rawIso) return '';
  const text = String(rawIso).trim();
  const normalized =
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/.test(text) ? `${text}Z` : text;
  const ts = Date.parse(normalized);
  if (!Number.isFinite(ts)) return '';
  try {
    return `${new Intl.DateTimeFormat('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone: 'Asia/Jakarta',
    })
      .format(new Date(ts))
      .replace('.', ':')} WIB`;
  } catch {
    return '';
  }
}

function extractTimeTagWib(tags) {
  if (!Array.isArray(tags)) return '';
  const hit = tags.find((t) => String(t || '').toLowerCase().startsWith('time:'));
  if (!hit) return '';
  const raw = String(hit).slice('time:'.length).trim();
  const match = raw.match(/^([01]?\d|2[0-3])[:.]([0-5]\d)(?:[:.][0-5]\d)?$/);
  if (!match) return '';
  return `${match[1].padStart(2, '0')}:${match[2]} WIB`;
}

function sanitizeFinanceTransferItem(raw, fallbackIndex = 0) {
  if (!raw || typeof raw !== 'object') return null;
  const amount = Number(raw.amount);
  if (!Number.isFinite(amount) || amount <= 0) return null;
  const fromWallet = String(raw.fromWallet || raw.from_wallet || '').trim().slice(0, 48) || 'Dompet';
  const toWallet = String(raw.toWallet || raw.to_wallet || '').trim().slice(0, 48) || 'Dompet';
  const transferDate = String(raw.transferDate || raw.transfer_date || '').trim().slice(0, 10);
  const createdAt = String(raw.createdAt || raw.created_at || '').trim().slice(0, 40);
  const timeWib = String(raw.timeWib || '').trim().slice(0, 20) || formatWibTimeFromIso(createdAt);
  return {
    id: String(raw.id ?? `tr_${fallbackIndex}`).slice(0, 64),
    amount: Math.round(amount),
    fromWallet,
    toWallet,
    transferDate,
    createdAt,
    timeWib,
  };
}

function formatIsoDateLabelWib(isoDate) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(isoDate || ''))) return String(isoDate || '');
  const [y, m, d] = isoDate.split('-').map(Number);
  try {
    return new Intl.DateTimeFormat('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'Asia/Jakarta',
    }).format(new Date(Date.UTC(y, m - 1, d, 5, 0, 0)));
  } catch {
    return isoDate;
  }
}

function sanitizeFinanceDailyItem(raw, fallbackIndex = 0) {
  if (!raw || typeof raw !== 'object') return null;
  const amount = Number(raw.amount);
  if (!Number.isFinite(amount) || amount <= 0) return null;
  const type = raw.type === 'income' ? 'income' : 'expense';
  const category =
    String(raw.category || '')
      .trim()
      .slice(0, 60) || (type === 'income' ? 'Pemasukan' : 'Pengeluaran');
  const wallet = String(raw.wallet || '').trim().slice(0, 48);
  const description = String(raw.description || '').trim().slice(0, 120);
  const createdAt = String(raw.createdAt || raw.created_at || '').trim().slice(0, 40);
  const timeWib = String(raw.timeWib || '').trim().slice(0, 20) || formatWibTimeFromIso(createdAt);
  return {
    id: String(raw.id ?? `tx_${fallbackIndex}`).slice(0, 64),
    type,
    amount: Math.round(amount),
    category,
    wallet,
    description,
    createdAt,
    timeWib,
  };
}

export async function handleFinanceDailySyncRequest(request, env) {
  const origin = request.headers.get('Origin') || '';
  if (origin && !isOriginAllowed(origin)) {
    return jsonResponse({ error: 'Origin not allowed' }, 403, request);
  }

  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: buildCorsHeaders(request),
    });
  }

  if (!env?.DITYA_SYNC_KV) {
    return jsonResponse({ error: 'KV DITYA_SYNC_KV belum terkonfigurasi.' }, 503, request);
  }

  if (request.method === 'GET') {
    const url = new URL(request.url);
    const clock = getJakartaBriefingClock();
    const rawDate = (url.searchParams.get('date') || '').trim();
    const targetIso = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : clock.todayIso;
    const saved = await env.DITYA_SYNC_KV.get(`${FINANCE_DAILY_KV_PREFIX}${targetIso}`, 'json');
    return jsonResponse({ dateIso: targetIso, snapshot: saved || null }, 200, request);
  }

  if (request.method === 'POST') {
    let body = {};
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ error: 'JSON tidak valid.' }, 400, request);
    }

    const clock = getJakartaBriefingClock();
    const dateIso =
      typeof body?.dateIso === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.dateIso.trim())
        ? body.dateIso.trim()
        : clock.todayIso;

    const buildNormalizedSnapshot = (entry, fallbackDate, fallbackBalance) => {
      const targetDate =
        typeof entry?.dateIso === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(entry.dateIso.trim())
          ? entry.dateIso.trim()
          : fallbackDate;
      const rawItems = Array.isArray(entry?.transactions) ? entry.transactions.slice(0, 80) : [];
      const items = [];
      for (let i = 0; i < rawItems.length; i += 1) {
        const clean = sanitizeFinanceDailyItem(rawItems[i], i);
        if (clean) items.push(clean);
      }
      const rawTransfers = Array.isArray(entry?.transfers) ? entry.transfers.slice(0, 40) : [];
      const transfers = [];
      for (let i = 0; i < rawTransfers.length; i += 1) {
        const cleanTr = sanitizeFinanceTransferItem(rawTransfers[i], i);
        if (cleanTr) transfers.push(cleanTr);
      }
      let computedIncome = 0;
      let computedExpense = 0;
      for (const item of items) {
        if (item.type === 'income') computedIncome += item.amount;
        else computedExpense += item.amount;
      }
      const totalIncome = Number.isFinite(Number(entry?.todayIncome))
        ? Math.max(0, Math.round(Number(entry.todayIncome)))
        : computedIncome;
      const totalExpense = Number.isFinite(Number(entry?.todayExpense))
        ? Math.max(0, Math.round(Number(entry.todayExpense)))
        : computedExpense;
      const balVal =
        entry?.totalBalance !== null &&
        entry?.totalBalance !== undefined &&
        Number.isFinite(Number(entry.totalBalance))
          ? Math.round(Number(entry.totalBalance))
          : fallbackBalance;
      return {
        dateIso: targetDate,
        totalIncome,
        totalExpense,
        netFlow: totalIncome - totalExpense,
        totalBalance: balVal,
        items,
        transfers,
        updatedAt: new Date().toISOString(),
      };
    };

    const primaryBalance =
      body?.totalBalance !== null &&
      body?.totalBalance !== undefined &&
      Number.isFinite(Number(body.totalBalance))
        ? Math.round(Number(body.totalBalance))
        : null;

    const isFinanceDaySnapshotEquivalent = (prev, next) => {
      if (!prev || !next) return false;
      return (
        prev.dateIso === next.dateIso &&
        prev.totalIncome === next.totalIncome &&
        prev.totalExpense === next.totalExpense &&
        prev.netFlow === next.netFlow &&
        prev.totalBalance === next.totalBalance &&
        JSON.stringify(prev.items || []) === JSON.stringify(next.items || []) &&
        JSON.stringify(prev.transfers || []) === JSON.stringify(next.transfers || [])
      );
    };

    const snapshot = buildNormalizedSnapshot(body, dateIso, primaryBalance);
    let syncedDays = 1;
    let kvWrites = 0;

    const todayKey = `${FINANCE_DAILY_KV_PREFIX}${snapshot.dateIso}`;
    const existingToday = await env.DITYA_SYNC_KV.get(todayKey, 'json').catch(() => null);
    if (!isFinanceDaySnapshotEquivalent(existingToday, snapshot)) {
      await env.DITYA_SYNC_KV.put(todayKey, JSON.stringify(snapshot), {
        expirationTtl: 7 * 86400,
      });
      kvWrites += 1;
    }

    if (Array.isArray(body?.recentDays)) {
      const seenDates = new Set([snapshot.dateIso]);
      for (const dayEntry of body.recentDays.slice(0, 7)) {
        const dayIso =
          typeof dayEntry?.dateIso === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dayEntry.dateIso.trim())
            ? dayEntry.dateIso.trim()
            : '';
        if (!dayIso || seenDates.has(dayIso)) continue;
        seenDates.add(dayIso);
        const daySnap = buildNormalizedSnapshot(dayEntry, dayIso, null);
        const dayKey = `${FINANCE_DAILY_KV_PREFIX}${dayIso}`;
        const existingDay = await env.DITYA_SYNC_KV.get(dayKey, 'json').catch(() => null);
        if (!isFinanceDaySnapshotEquivalent(existingDay, daySnap)) {
          await env.DITYA_SYNC_KV.put(dayKey, JSON.stringify(daySnap), {
            expirationTtl: 7 * 86400,
          });
          kvWrites += 1;
        }
        syncedDays += 1;
      }
    }

    if (primaryBalance !== null) {
      const existingBal = await env.DITYA_SYNC_KV.get(FINANCE_DAILY_LATEST_BAL_KV_KEY, 'json').catch(() => null);
      if (
        !existingBal ||
        existingBal.totalBalance !== primaryBalance ||
        existingBal.dateIso !== snapshot.dateIso
      ) {
        await env.DITYA_SYNC_KV.put(
          FINANCE_DAILY_LATEST_BAL_KV_KEY,
          JSON.stringify({ totalBalance: primaryBalance, dateIso: snapshot.dateIso, updatedAt: snapshot.updatedAt }),
          { expirationTtl: 30 * 86400 }
        );
        kvWrites += 1;
      }
    }

    let billCount = 0;
    if (Array.isArray(body?.subscriptions)) {
      const cleanBills = body.subscriptions
        .slice(0, 40)
        .filter((b) => b && b.id != null && String(b.name || '').trim())
        .map((b) => ({
          id: b.id,
          name: String(b.name || '').trim().slice(0, 80),
          amount: Math.max(0, Math.round(Number(b.amount || 0))),
          dueDate: Math.min(31, Math.max(1, Math.round(Number(b.dueDate ?? b.due_date ?? 1)) || 1)),
          categoryId:
            b.categoryId != null && Number.isFinite(Number(b.categoryId))
              ? Number(b.categoryId)
              : null,
          categoryName: String(b.categoryName || '').trim().slice(0, 50) || 'Tagihan Rutin',
          paymentMethod: String(b.paymentMethod || '').trim().slice(0, 40) || 'Rutin',
          isPaid: Boolean(b.isPaid),
        }));
      billCount = cleanBills.length;
      const monthKey = snapshot.dateIso.slice(0, 7);
      const existingBills = await env.DITYA_SYNC_KV.get(FINANCE_BILLS_KV_KEY, 'json').catch(() => null);
      if (
        !existingBills ||
        existingBills.monthKey !== monthKey ||
        JSON.stringify(existingBills.bills || []) !== JSON.stringify(cleanBills)
      ) {
        await env.DITYA_SYNC_KV.put(
          FINANCE_BILLS_KV_KEY,
          JSON.stringify({
            monthKey,
            bills: cleanBills,
            updatedAt: snapshot.updatedAt,
          }),
          { expirationTtl: 30 * 86400 }
        );
        kvWrites += 1;
      }
    }

    return jsonResponse(
      { ok: true, dateIso: snapshot.dateIso, count: snapshot.items.length, transferCount: snapshot.transfers.length, billCount, syncedDays, kvWrites },
      200,
      request
    );
  }

  return jsonResponse({ error: 'Method not allowed' }, 405, request);
}

const QUICK_FINANCE_COMMON_WALLETS = new Set([
  'bca', 'bri', 'bni', 'mandiri', 'seabank', 'jago', 'gopay', 'ovo', 'dana', 'shopeepay', 'cash', 'tunai', 'qris', 'dompet',
]);
const QUICK_FINANCE_INCOME_WORDS = new Set(['masuk', 'income', 'pemasukan', 'in']);
const QUICK_FINANCE_EXPENSE_WORDS = new Set(['keluar', 'expense', 'pengeluaran', 'out']);
const QUICK_FINANCE_CATEGORY_GROUPS = [
  {
    keywords: ['makan', 'kopi', 'es', 'warteg', 'jajan', 'galon', 'indomaret', 'alfamart', 'minum', 'roti', 'nasi', 'bakso', 'mie', 'snack', 'sarapan'],
    categoryTerms: ['makan', 'minum', 'food', 'konsumsi', 'kuliner'],
  },
  {
    keywords: ['bensin', 'pertalite', 'pertamax', 'parkir', 'tol', 'ojek', 'grab', 'gojek', 'servis', 'oli', 'tambal', 'motor', 'transport'],
    categoryTerms: ['transport', 'kendaraan', 'bensin', 'mobilitas'],
  },
  {
    keywords: ['pulsa', 'kuota', 'listrik', 'token', 'wifi', 'internet', 'tagihan', 'kost', 'kos', 'pdam', 'air', 'bpjs'],
    categoryTerms: ['tagihan', 'utilitas', 'pulsa', 'rutin', 'langganan'],
  },
  {
    keywords: ['belanja', 'sabun', 'laundry', 'shopee', 'tokped', 'tokopedia', 'kebutuhan', 'baju', 'sepatu', 'paket'],
    categoryTerms: ['belanja', 'kebutuhan', 'shopping'],
  },
  {
    keywords: ['obat', 'apotek', 'dokter', 'vitamin', 'klinik', 'rs', 'sehat'],
    categoryTerms: ['kesehatan', 'health', 'medis'],
  },
  {
    keywords: ['modal', 'stok', 'restock', 'ongkir', 'omzet', 'jualan', 'usaha', 'bisnis', 'order', 'packing'],
    categoryTerms: ['usaha', 'bisnis', 'modal', 'side'],
  },
  {
    type: 'income',
    keywords: ['gaji', 'lembur', 'bonus', 'thr', 'insentif', 'salary', 'upah'],
    categoryTerms: ['gaji', 'salary', 'utama'],
  },
];

function parseAmountTokenWorker(token) {
  const cleaned = String(token || '').trim().toLowerCase();
  if (!cleaned) return null;
  const match = cleaned.match(/^([+-])?(?:rp\.?)?(\d+(?:[.,]\d+)*)(k|rb|ribu|jt|juta|m)?$/i);
  if (!match) return null;

  const signChar = match[1] || null;
  const numRaw = match[2];
  const suffixRaw = (match[3] || '').toLowerCase();

  let multiplier = 1;
  if (suffixRaw === 'k' || suffixRaw === 'rb' || suffixRaw === 'ribu') multiplier = 1000;
  else if (suffixRaw === 'jt' || suffixRaw === 'juta' || suffixRaw === 'm') multiplier = 1000000;

  let numericValue = 0;
  if (multiplier > 1) {
    const normalizedDecimal = numRaw.replace(/,/g, '.');
    if ((normalizedDecimal.match(/\./g) || []).length > 1) return null;
    numericValue = parseFloat(normalizedDecimal) * multiplier;
  } else if (/^\d{1,3}([.,]\d{3})+$/.test(numRaw)) {
    numericValue = parseInt(numRaw.replace(/[.,]/g, ''), 10);
  } else if (/^\d+$/.test(numRaw)) {
    numericValue = parseInt(numRaw, 10);
  } else {
    return null;
  }

  if (!Number.isFinite(numericValue) || numericValue <= 0) return null;
  const rounded = Math.round(numericValue);
  if (rounded <= 0 || rounded > 1000000000) return null;

  const hasSuffixOrSign = Boolean(signChar || suffixRaw || /^rp\.?/i.test(cleaned.replace(/^[+-]/, '')));
  if (!hasSuffixOrSign && rounded < 100) return null;

  return { amount: rounded, explicitSign: signChar, hasSuffixOrSign };
}

function normalizeWalletAliasWorker(val) {
  const clean = String(val || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
  if (clean === 'tunai' || clean === 'dompet') return 'cash';
  return clean;
}

export function parseQuickFinanceCommand(rawText, knownWalletNames = []) {
  const original = String(rawText || '').trim();
  if (!original) return null;
  let body = original.replace(/^\/catat(?:@[a-z0-9_]+)?\s+/i, '');
  if (body === original) body = original.replace(/^catat\s+/i, '');
  body = body.trim();
  if (!body) return null;

  body = body
    .replace(/(^|\s)([+-])\s+(rp\.?\s*)?(\d)/gi, '$1$2$3$4')
    .replace(/(^|\s)([+-]?rp\.?)\s+(\d)/gi, '$1$2$3');

  const rawTokens = body.split(/\s+/).filter(Boolean);
  if (rawTokens.length === 0) return null;

  let categoryHint = '';
  let walletHint = '';
  let dateIso = undefined;
  let directionFromWord = null;
  const workingTokens = [];

  for (const tok of rawTokens) {
    if (tok.startsWith('#') && tok.length > 1 && !categoryHint) {
      categoryHint = tok.slice(1).replace(/[,.;:]+$/g, '').trim();
      continue;
    }
    if (tok.startsWith('@') && tok.length > 1 && !walletHint) {
      walletHint = tok.slice(1).replace(/[,.;:]+$/g, '').trim();
      continue;
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(tok) && isIsoDate(tok) && !dateIso) {
      dateIso = tok;
      continue;
    }
    const lower = tok.toLowerCase();
    if (workingTokens.length === 0 && !directionFromWord) {
      if (QUICK_FINANCE_INCOME_WORDS.has(lower)) {
        directionFromWord = 'income';
        continue;
      }
      if (QUICK_FINANCE_EXPENSE_WORDS.has(lower)) {
        directionFromWord = 'expense';
        continue;
      }
    }
    workingTokens.push(tok);
  }

  let amountIdx = -1;
  let parsedAmount = null;
  for (let i = 0; i < workingTokens.length; i += 1) {
    const candidate = parseAmountTokenWorker(workingTokens[i]);
    if (candidate && candidate.hasSuffixOrSign) {
      amountIdx = i;
      parsedAmount = candidate;
      break;
    }
  }
  if (!parsedAmount) {
    for (let i = 0; i < workingTokens.length; i += 1) {
      const candidate = parseAmountTokenWorker(workingTokens[i]);
      if (candidate) {
        amountIdx = i;
        parsedAmount = candidate;
        break;
      }
    }
  }
  if (!parsedAmount || amountIdx === -1) return null;

  const remaining = workingTokens.filter((_, idx) => idx !== amountIdx);
  let type = 'expense';
  if (parsedAmount.explicitSign === '+') type = 'income';
  else if (parsedAmount.explicitSign === '-') type = 'expense';
  else if (directionFromWord) type = directionFromWord;

  if (!walletHint && remaining.length >= 2) {
    const lastToken = remaining[remaining.length - 1];
    const lastNorm = lastToken.toLowerCase().replace(/[^a-z0-9]/g, '');
    const knownNorm = new Set(
      knownWalletNames.map((n) => String(n || '').toLowerCase().replace(/[^a-z0-9]/g, '')).filter(Boolean)
    );
    const knownHit =
      knownNorm.has(lastNorm) ||
      knownNorm.has(normalizeWalletAliasWorker(lastNorm)) ||
      (lastNorm === 'cash' && knownNorm.has('tunai')) ||
      (lastNorm === 'tunai' && knownNorm.has('cash'));
    if (lastNorm && (knownHit || QUICK_FINANCE_COMMON_WALLETS.has(lastNorm))) {
      walletHint = lastToken.replace(/[,.;:]+$/g, '');
      remaining.pop();
    }
  }

  const description =
    remaining.join(' ').trim().slice(0, 180) || (type === 'income' ? 'Pemasukan' : 'Pengeluaran');

  return {
    type,
    amount: parsedAmount.amount,
    description,
    walletHint,
    categoryHint,
    ...(dateIso ? { dateIso } : {}),
    rawText: original,
  };
}

export function normalizeSafeToSpendConfigWorker(raw) {
  const obj = raw && typeof raw === 'object' ? raw : {};
  const rawPayday = Math.round(Number(obj.paydayDay));
  const paydayDay = Number.isFinite(rawPayday) ? Math.min(31, Math.max(1, rawPayday)) : 25;
  const rawReserve = Math.round(Number(obj.protectedReserve));
  const protectedReserve = Number.isFinite(rawReserve) && rawReserve > 0 ? Math.min(10000000000, rawReserve) : 0;
  const rawCap = Math.round(Number(obj.monthlyBudgetCap));
  const monthlyBudgetCap = Number.isFinite(rawCap) && rawCap > 0 ? Math.min(10000000000, rawCap) : 0;
  const autoLockBills = obj.autoLockBills !== false;
  const updatedAt = typeof obj.updatedAt === 'string' ? obj.updatedAt.trim().slice(0, 40) : '';
  return {
    paydayDay,
    protectedReserve,
    monthlyBudgetCap,
    autoLockBills,
    ...(updatedAt ? { updatedAt } : {}),
  };
}

function makeClampedDateWorker(year, monthIndex0, targetDay) {
  const dt = new Date(Date.UTC(year, monthIndex0, 1));
  const y = dt.getUTCFullYear();
  const m = dt.getUTCMonth();
  const maxDay = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  const clamped = Math.min(Math.max(1, targetDay), maxDay);
  return `${y}-${String(m + 1).padStart(2, '0')}-${String(clamped).padStart(2, '0')}`;
}

export function computeSafeToSpendWorker({
  todayIso,
  totalBalance,
  todayExpense = 0,
  unpaidBillsTotal = 0,
  config = null,
}) {
  const cfg = normalizeSafeToSpendConfigWorker(config);
  const safeToday = isIsoDate(todayIso) ? todayIso : getJakartaBriefingClock().todayIso;
  const [y, m1, d] = safeToday.split('-').map(Number);
  const monthIdx0 = m1 - 1;
  const maxThisMonth = new Date(Date.UTC(y, monthIdx0 + 1, 0)).getUTCDate();
  const paydayThisMonth = Math.min(cfg.paydayDay, maxThisMonth);
  const nextPaydayIso =
    d < paydayThisMonth
      ? makeClampedDateWorker(y, monthIdx0, cfg.paydayDay)
      : makeClampedDateWorker(y, monthIdx0 + 1, cfg.paydayDay);

  const [ny, nm, nd] = nextPaydayIso.split('-').map(Number);
  const daysRemaining = Math.max(
    1,
    Math.floor((Date.UTC(ny, nm - 1, nd) - Date.UTC(y, monthIdx0, d)) / 86400000)
  );
  const safeBal = Number.isFinite(Number(totalBalance)) ? Number(totalBalance) : 0;
  const safeExp = Math.max(0, Number.isFinite(Number(todayExpense)) ? Math.round(Number(todayExpense)) : 0);
  const lockedBillsAmount =
    cfg.autoLockBills !== false
      ? Math.max(0, Number.isFinite(Number(unpaidBillsTotal)) ? Math.round(Number(unpaidBillsTotal)) : 0)
      : 0;
  const startOfDayLiquid = Math.max(0, Math.round(safeBal + safeExp - cfg.protectedReserve - lockedBillsAmount));
  const spendablePool = startOfDayLiquid;
  const dailyAllowance = Math.floor(spendablePool / daysRemaining);
  const remainingToday = dailyAllowance - safeExp;
  const usedPercent =
    dailyAllowance > 0
      ? Math.min(100, Math.round((safeExp / dailyAllowance) * 100))
      : safeExp > 0
      ? 100
      : 0;
  let paceStatus = 'safe';
  if (remainingToday < 0) paceStatus = 'over';
  else if (
    (dailyAllowance > 0 && safeExp >= dailyAllowance * 0.75) ||
    (dailyAllowance === 0 && safeExp === 0 && cfg.protectedReserve + lockedBillsAmount > 0)
  ) {
    paceStatus = 'caution';
  }
  return {
    dailyAllowance,
    remainingToday,
    todayExpense: safeExp,
    spendablePool,
    lockedBillsAmount,
    daysRemaining,
    nextPaydayIso,
    usedPercent,
    paceStatus,
    config: cfg,
  };
}

// =========================================================================
// v52 Feature #1: Offline Majalengka Prayer Times (Kemenag RI)
// =========================================================================
const W_DEG2RAD = Math.PI / 180;
const W_RAD2DEG = 180 / Math.PI;
const wSinD = (deg) => Math.sin(deg * W_DEG2RAD);
const wCosD = (deg) => Math.cos(deg * W_DEG2RAD);
const wTanD = (deg) => Math.tan(deg * W_DEG2RAD);
const wAsinD = (val) => Math.asin(Math.max(-1, Math.min(1, val))) * W_RAD2DEG;
const wAcosD = (val) => Math.acos(Math.max(-1, Math.min(1, val))) * W_RAD2DEG;
const wAtanD = (val) => Math.atan(val) * W_RAD2DEG;
const wAtan2D = (y, x) => Math.atan2(y, x) * W_RAD2DEG;
const wFixAngle = (a) => {
  const r = a % 360;
  return r < 0 ? r + 360 : r;
};
const wFixHour = (h) => {
  const r = h % 24;
  return r < 0 ? r + 24 : r;
};

function wFormatClock(minOfDay) {
  const safe = ((Math.round(minOfDay) % 1440) + 1440) % 1440;
  return `${String(Math.floor(safe / 60)).padStart(2, '0')}:${String(safe % 60).padStart(2, '0')}`;
}

function wHourAngle(altDeg, latDeg, declDeg) {
  const denom = wCosD(latDeg) * wCosD(declDeg);
  if (Math.abs(denom) < 1e-8) return 0;
  const cosH = (wSinD(altDeg) - wSinD(latDeg) * wSinD(declDeg)) / denom;
  return wAcosD(Math.max(-1, Math.min(1, cosH))) / 15;
}

export function computeMajalengkaPrayerTimesWorker(dateIso) {
  const safeIso = isIsoDate(dateIso) ? dateIso : getJakartaBriefingClock().todayIso;
  let [y, m, d] = safeIso.split('-').map(Number);
  if (m <= 2) {
    y -= 1;
    m += 12;
  }
  const a = Math.floor(y / 100);
  const b = 2 - a + Math.floor(a / 4);
  const jd = Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + 5 / 24 + b - 1524.5;
  const days = jd - 2451545.0;

  const g = wFixAngle(357.529 + 0.98560028 * days);
  const q = wFixAngle(280.459 + 0.98564736 * days);
  const lSun = wFixAngle(q + 1.915 * wSinD(g) + 0.02 * wSinD(2 * g));
  const e = 23.439 - 0.00000036 * days;
  const raHours = wAtan2D(wCosD(e) * wSinD(lSun), wCosD(lSun)) / 15;
  let eqt = q / 15 - wFixHour(raHours);
  if (eqt > 12) eqt -= 24;
  if (eqt < -12) eqt += 24;
  const decl = wAsinD(wSinD(e) * wSinD(lSun));
  const noon = 12 + 7 - PILANGSARI_HOME_LON / 15 - eqt;

  const subuhMin = Math.round((noon - wHourAngle(-20, PILANGSARI_HOME_LAT, decl)) * 60) + 2;
  const syuruqMin = Math.round((noon - wHourAngle(-0.833, PILANGSARI_HOME_LAT, decl)) * 60) - 2;
  const dzuhurMin = Math.round(noon * 60) + 2;
  const asrAlt = wAtanD(1 / (1 + wTanD(Math.abs(PILANGSARI_HOME_LAT - decl))));
  const asharMin = Math.round((noon + wHourAngle(asrAlt, PILANGSARI_HOME_LAT, decl)) * 60) + 2;
  const maghribMin = Math.round((noon + wHourAngle(-0.833, PILANGSARI_HOME_LAT, decl)) * 60) + 2;
  const isyaMin = Math.round((noon + wHourAngle(-18, PILANGSARI_HOME_LAT, decl)) * 60) + 2;
  const imsakMin = subuhMin - 10;

  return {
    dateIso: safeIso,
    locationLabel: 'Pilangsari, Majalengka',
    imsakMin,
    imsakLabel: wFormatClock(imsakMin),
    syuruqMin,
    syuruqLabel: wFormatClock(syuruqMin),
    prayers: [
      { key: 'subuh', label: 'Subuh', minuteOfDay: subuhMin, timeLabel: wFormatClock(subuhMin) },
      { key: 'dzuhur', label: 'Dzuhur', minuteOfDay: dzuhurMin, timeLabel: wFormatClock(dzuhurMin) },
      { key: 'ashar', label: 'Ashar', minuteOfDay: asharMin, timeLabel: wFormatClock(asharMin) },
      { key: 'maghrib', label: 'Maghrib', minuteOfDay: maghribMin, timeLabel: wFormatClock(maghribMin) },
      { key: 'isya', label: 'Isya', minuteOfDay: isyaMin, timeLabel: wFormatClock(isyaMin) },
    ],
  };
}

export function getMajalengkaPrayerStatusWorker(todayIso, minuteOfDay, tomorrowIso = '') {
  const schedule = computeMajalengkaPrayerTimesWorker(todayIso);
  const safeMin = ((Math.floor(minuteOfDay) % 1440) + 1440) % 1440;
  let nextPrayer = schedule.prayers.find((p) => safeMin < p.minuteOfDay) || null;
  let isTomorrowNext = false;
  let minutesUntilNext = 0;

  if (nextPrayer) {
    minutesUntilNext = Math.max(0, nextPrayer.minuteOfDay - safeMin);
  } else {
    const nextDate = isIsoDate(tomorrowIso) ? tomorrowIso : addDaysUtcIso(schedule.dateIso, 1);
    const tomorrowSchedule = computeMajalengkaPrayerTimesWorker(nextDate);
    nextPrayer = tomorrowSchedule.prayers[0];
    isTomorrowNext = true;
    minutesUntilNext = Math.max(0, 1440 - safeMin + nextPrayer.minuteOfDay);
  }

  return { schedule, nextPrayer, minutesUntilNext, isTomorrowNext };
}

function buildPrayerTimesTelegramHtml({ dateLabel, clockHhmm, prayerInfo }) {
  const { schedule, nextPrayer, minutesUntilNext, isTomorrowNext } = prayerInfo;
  const hrs = Math.floor(minutesUntilNext / 60);
  const mins = minutesUntilNext % 60;
  const countdownText = hrs > 0 ? `${hrs} jam ${mins} menit` : `${mins} menit`;
  const lines = [
    `<b>Jadwal Sholat · ${escapeTgHtml(schedule.locationLabel)}</b>`,
    `<i>${escapeTgHtml(dateLabel)} · ${escapeTgHtml(clockHhmm)} WIB (Kemenag RI)</i>`,
    '',
    `<blockquote>• <b>Imsak:</b> <code>${schedule.imsakLabel}</code>\n${schedule.prayers
      .map((p) => {
        const mark = !isTomorrowNext && p.key === nextPrayer.key ? ' (Berikutnya)' : '';
        return `• <b>${p.label}:</b> <code>${p.timeLabel}</code>${mark}`;
      })
      .join('\n')}\n• <b>Syuruq:</b> <code>${schedule.syuruqLabel}</code></blockquote>`,
    '',
    `<b>Menuju ${escapeTgHtml(nextPrayer.label)}${isTomorrowNext ? ' (besok)' : ''}:</b> <code>${nextPrayer.timeLabel} WIB</code> <i>(${countdownText} lagi)</i>`,
  ];
  return lines.join('\n');
}

// =========================================================================
// v52 Feature #2: Subscriptions / Bill Sentinel & Auto-Lock Safe-to-Spend
// =========================================================================
function normBillLabel(val) {
  return String(val || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function evaluateBillsListWorker(rawBills, todayIso, monthTransactions = null) {
  const safeToday = isIsoDate(todayIso) ? todayIso : getJakartaBriefingClock().todayIso;
  const [y, m1, d] = safeToday.split('-').map(Number);
  const maxDay = new Date(Date.UTC(y, m1, 0)).getUTCDate();
  const list = Array.isArray(rawBills) ? rawBills : [];
  const txs = Array.isArray(monthTransactions) ? monthTransactions : null;

  const evaluated = list
    .filter((sub) => sub && sub.id != null && String(sub.name || '').trim())
    .map((sub) => {
      const id = sub.id;
      const name = String(sub.name || '').trim().slice(0, 80);
      const amount = Math.max(0, Math.round(Number(sub.amount || 0)));
      const dueDate = Math.min(31, Math.max(1, Math.round(Number(sub.due_date ?? sub.dueDate ?? 1)) || 1));
      const rawCatId = sub.category_id ?? sub.categoryId;
      const categoryId = rawCatId != null && Number.isFinite(Number(rawCatId)) ? Number(rawCatId) : null;
      const catRel = Array.isArray(sub.categories) ? sub.categories[0] : sub.categories;
      const categoryName = String(sub.categoryName || catRel?.name || '').trim() || 'Tagihan Rutin';
      const paymentMethod = String(sub.payment_method ?? sub.paymentMethod ?? 'Rutin').trim() || 'Rutin';

      let isPaid = Boolean(sub.isPaid);
      if (txs) {
        const billTag = `bill:${String(id).toLowerCase()}`;
        isPaid = txs.some((tx) => {
          const hasTag =
            Array.isArray(tx?.tags) &&
            tx.tags.some((t) => String(t || '').trim().toLowerCase() === billTag);
          if (hasTag) return true;
          return (
            normBillLabel(tx?.description) === normBillLabel(name) &&
            Math.round(Number(tx?.amount || 0)) === amount &&
            String(tx?.category_id ?? '') === String(categoryId ?? '')
          );
        });
      }

      const clampedDue = Math.min(dueDate, maxDay);
      const daysUntilDue = clampedDue - d;
      let dueStatus = 'upcoming';
      if (isPaid) dueStatus = 'paid';
      else if (daysUntilDue < 0) dueStatus = 'overdue';
      else if (daysUntilDue === 0) dueStatus = 'due_today';
      else if (daysUntilDue <= 3) dueStatus = 'due_soon';

      return {
        id,
        name,
        amount,
        dueDate,
        categoryId,
        categoryName,
        paymentMethod,
        isPaid,
        daysUntilDue,
        dueStatus,
      };
    })
    .sort((a, b) => {
      if (a.isPaid !== b.isPaid) return a.isPaid ? 1 : -1;
      return a.dueDate - b.dueDate;
    });

  let unpaidBillsTotal = 0;
  for (const b of evaluated) {
    if (!b.isPaid) unpaidBillsTotal += b.amount;
  }

  return { bills: evaluated, unpaidBillsTotal };
}

export async function fetchFinanceBillsForWorker(env, todayIso, fetchImpl = fetch) {
  const safeToday = isIsoDate(todayIso) ? todayIso : getJakartaBriefingClock().todayIso;
  const monthKey = safeToday.slice(0, 7);
  const [y, m1] = safeToday.split('-').map(Number);
  const maxDay = new Date(Date.UTC(y, m1, 0)).getUTCDate();
  const monthStart = `${monthKey}-01`;
  const monthEnd = `${monthKey}-${String(maxDay).padStart(2, '0')}`;

  try {
    const auth = await resolveWorkerSupabaseAuth(env, fetchImpl);
    if (auth) {
      const headers = {
        apikey: auth.apiKey,
        Authorization: `Bearer ${auth.bearer}`,
        Accept: 'application/json',
      };
      const subParams = ['select=id,name,amount,category_id,payment_method,due_date,categories(name)', 'order=due_date.asc'];
      if (auth.userId) subParams.push(`user_id=eq.${encodeURIComponent(auth.userId)}`);
      const txParams = [
        'select=id,description,amount,category_id,transaction_date,tags',
        `transaction_date=gte.${monthStart}`,
        `transaction_date=lte.${monthEnd}`,
      ];
      if (auth.userId) txParams.push(`user_id=eq.${encodeURIComponent(auth.userId)}`);

      const [subRes, txRes] = await Promise.all([
        fetchImpl(`${auth.supabaseUrl}/rest/v1/subscriptions?${subParams.join('&')}`, { method: 'GET', headers }),
        fetchImpl(`${auth.supabaseUrl}/rest/v1/transactions?${txParams.join('&')}`, { method: 'GET', headers }),
      ]);
      if (subRes.ok && txRes.ok) {
        const rawSubs = (await subRes.json().catch(() => [])) || [];
        const rawTxs = (await txRes.json().catch(() => [])) || [];
        const evaluated = evaluateBillsListWorker(rawSubs, safeToday, rawTxs);
        return { source: 'supabase_live', ...evaluated };
      }
    }
  } catch {
    // Fall through to KV bills cache
  }

  if (env?.DITYA_SYNC_KV) {
    try {
      const saved = await env.DITYA_SYNC_KV.get(FINANCE_BILLS_KV_KEY, 'json');
      if (saved && Array.isArray(saved.bills)) {
        const billsInMonth = saved.monthKey === monthKey
          ? saved.bills
          : saved.bills.map((b) => ({ ...b, isPaid: false }));
        const evaluated = evaluateBillsListWorker(billsInMonth, safeToday, null);
        return { source: 'kv_snapshot', ...evaluated };
      }
    } catch {
      // Ignore KV read error
    }
  }

  return { source: 'unconfigured', bills: [], unpaidBillsTotal: 0 };
}

export function buildBillsTelegramHtml({ dateLabel, bills = [], unpaidTotal = 0, heading = 'Tagihan Rutin Bulan Ini' }) {
  const safeDate = escapeTgHtml(dateLabel);
  const linkLine = formatTelegramLink('https://lar-finance.wahidityagilar6.workers.dev', 'Buka Lar Finance');
  if (!Array.isArray(bills) || bills.length === 0) {
    return [
      `<b>Lar Finance · ${escapeTgHtml(heading)}</b>`,
      `<i>${safeDate}</i>`,
      '',
      `<blockquote>Belum ada tagihan rutin yang tersinkron. Tambahkan tagihan di Lar Finance lalu buka Ditya Hub sekali untuk sinkron otomatis.</blockquote>`,
      '',
      linkLine,
    ].join('\n');
  }

  const lines = [
    `<b>Lar Finance · ${escapeTgHtml(heading)}</b>`,
    `<i>${safeDate}</i>`,
    '',
    `<blockquote><b>Total Belum Lunas:</b> <code>${formatRupiahWorker(unpaidTotal)}</code></blockquote>`,
    '',
  ];

  for (const bill of bills.slice(0, 12)) {
    let statusTag = `Tgl ${bill.dueDate}`;
    if (bill.isPaid) statusTag = 'Lunas';
    else if (bill.dueStatus === 'overdue') statusTag = `Telat ${Math.abs(bill.daysUntilDue)} hari`;
    else if (bill.dueStatus === 'due_today') statusTag = 'Jatuh tempo HARI INI';
    else if (bill.dueStatus === 'due_soon') statusTag = `H-${bill.daysUntilDue}`;
    else statusTag = `Tgl ${bill.dueDate} (H-${bill.daysUntilDue})`;

    lines.push(
      `• <b>${escapeTgHtml(bill.name)}</b>: <code>${formatRupiahWorker(bill.amount)}</code> <i>(${escapeTgHtml(statusTag)})</i>`
    );
  }

  const unpaidCount = bills.filter((b) => !b.isPaid).length;
  if (unpaidCount > 0) {
    lines.push('');
    lines.push('<i>Ketuk tombol di bawah setelah membayar agar langsung tercatat sebagai Lunas.</i>');
  }
  lines.push('');
  lines.push(linkLine);
  return lines.join('\n');
}

export function buildBillsInlineKeyboard(bills = []) {
  const unpaid = (Array.isArray(bills) ? bills : []).filter((b) => !b.isPaid).slice(0, 4);
  const rows = unpaid.map((b) => [
    {
      text: `Sudah Bayar: ${String(b.name || '').slice(0, 24)}`,
      callback_data: `bill:pay:${String(b.id).slice(0, 48)}`,
    },
  ]);
  rows.push([{ text: 'Buka Lar Finance', url: 'https://lar-finance.wahidityagilar6.workers.dev' }]);
  return { inline_keyboard: rows };
}

export async function paySubscriptionFromWorker(
  env,
  subId,
  { nowMs = Date.now(), fetchImpl = fetch } = {}
) {
  const clock = getJakartaBriefingClock(nowMs);
  const billRes = await fetchFinanceBillsForWorker(env, clock.todayIso, fetchImpl);
  const targetBill = billRes.bills.find((b) => String(b.id) === String(subId));
  if (!targetBill) {
    return { ok: false, error: 'Tagihan tidak ditemukan.' };
  }
  if (targetBill.isPaid) {
    return { ok: true, alreadyPaid: true, bill: targetBill, bills: billRes.bills, unpaidBillsTotal: billRes.unpaidBillsTotal };
  }

  const timeTag = `time:${clock.hhmm}`;
  const timeWib = `${clock.hhmm} WIB`;
  const billTag = `bill:${targetBill.id}`;
  let mode = 'kv_queued';
  let txId = '';

  let auth = null;
  try {
    auth = await resolveWorkerSupabaseAuth(env, fetchImpl);
  } catch {
    auth = null;
  }

  if (auth) {
    const headers = {
      apikey: auth.apiKey,
      Authorization: `Bearer ${auth.bearer}`,
      Accept: 'application/json',
    };
    const wParams = ['select=id,name,user_id', 'order=created_at.asc', 'limit=1'];
    if (auth.userId) wParams.push(`user_id=eq.${encodeURIComponent(auth.userId)}`);
    const wRes = await fetchImpl(`${auth.supabaseUrl}/rest/v1/wallets?${wParams.join('&')}`, { method: 'GET', headers });
    if (wRes.ok) {
      const wRows = (await wRes.json().catch(() => [])) || [];
      const wallet = wRows[0] || null;
      const userId = auth.userId || String(wallet?.user_id || '').trim();
      if (wallet && userId && targetBill.categoryId != null) {
        const insRes = await fetchImpl(`${auth.supabaseUrl}/rest/v1/transactions`, {
          method: 'POST',
          headers: {
            ...headers,
            'Content-Type': 'application/json',
            Prefer: 'return=representation',
          },
          body: JSON.stringify({
            user_id: userId,
            amount: targetBill.amount,
            transaction_date: clock.todayIso,
            description: targetBill.name,
            category_id: Number(targetBill.categoryId),
            wallet_id: wallet.id,
            payment_method: String(wallet.name || 'Rutin').trim() || 'Rutin',
            tags: [billTag, 'tagihan-rutin', timeTag, 'telegram'],
          }),
        });
        if (insRes.ok) {
          const rows = await insRes.json().catch(() => []);
          txId = String((Array.isArray(rows) ? rows[0] : rows)?.id || `bill_${nowMs}`);
          mode = 'supabase_live';
          const item = sanitizeFinanceDailyItem(
            {
              id: txId,
              type: 'expense',
              amount: targetBill.amount,
              category: targetBill.categoryName,
              wallet: String(wallet.name || 'Dompet'),
              description: targetBill.name,
              createdAt: new Date(nowMs).toISOString(),
              timeWib,
            },
            0
          );
          await applyDeltaToFinanceKvSnapshot(env, clock.todayIso, item, 'add');
        }
      }
    }
  }

  if (mode === 'kv_queued' && env?.DITYA_SYNC_KV) {
    const queueId = `q_${nowMs.toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    let existingQueue = [];
    try {
      const savedQ = await env.DITYA_SYNC_KV.get(FINANCE_PENDING_QUEUE_KV_KEY, 'json');
      if (Array.isArray(savedQ)) existingQueue = savedQ;
    } catch {
      existingQueue = [];
    }
    existingQueue.push({
      queueId,
      type: 'expense',
      amount: targetBill.amount,
      description: targetBill.name,
      walletHint: '',
      categoryHint: targetBill.categoryName,
      categoryId: targetBill.categoryId,
      billId: targetBill.id,
      dateIso: clock.todayIso,
      timeWib,
      createdAt: new Date(nowMs).toISOString(),
    });
    await env.DITYA_SYNC_KV.put(
      FINANCE_PENDING_QUEUE_KV_KEY,
      JSON.stringify(existingQueue.slice(-MAX_FINANCE_PENDING_QUEUE)),
      { expirationTtl: 14 * 86400 }
    );
    const item = sanitizeFinanceDailyItem(
      {
        id: queueId,
        type: 'expense',
        amount: targetBill.amount,
        category: targetBill.categoryName,
        wallet: 'Auto',
        description: targetBill.name,
        createdAt: new Date(nowMs).toISOString(),
        timeWib,
      },
      0
    );
    await applyDeltaToFinanceKvSnapshot(env, clock.todayIso, item, 'add');
  }

  // Update cached bills snapshot in KV immediately
  const updatedBills = billRes.bills.map((b) =>
    String(b.id) === String(targetBill.id) ? { ...b, isPaid: true, dueStatus: 'paid' } : b
  );
  if (env?.DITYA_SYNC_KV) {
    await env.DITYA_SYNC_KV.put(
      FINANCE_BILLS_KV_KEY,
      JSON.stringify({
        monthKey: clock.todayIso.slice(0, 7),
        bills: updatedBills,
        updatedAt: new Date(nowMs).toISOString(),
      }),
      { expirationTtl: 30 * 86400 }
    );
  }

  const nextUnpaid = updatedBills.filter((b) => !b.isPaid).reduce((acc, b) => acc + b.amount, 0);
  await appendRealtimeFeedEvent(
    env,
    {
      id: `fin:${txId || targetBill.id}:${Math.floor(nowMs / 1000)}`,
      category: 'finance',
      priority: 'high',
      title: `Tagihan Dibayar: ${targetBill.name}`,
      body: `Nominal ${formatRupiahWorker(targetBill.amount)} telah dicatat ke Lar Finance.`,
      targetPath: '/#finance',
    },
    nowMs
  );
  return {
    ok: true,
    mode,
    bill: { ...targetBill, isPaid: true },
    bills: updatedBills,
    unpaidBillsTotal: nextUnpaid,
    txId,
  };
}

// =========================================================================
// v52 Feature #3: Apple Shortcuts / Siri & Back Tap Bridge
// =========================================================================
export async function sha256HexWorker(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(text || '')));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
}

function generateShortcutToken() {
  const bytes = new Uint8Array(14);
  crypto.getRandomValues(bytes);
  return `dhsc_${Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')}`;
}

export async function handleShortcutConfigRequest(request, env) {
  const origin = request.headers.get('Origin') || '';
  if (origin && !isOriginAllowed(origin)) {
    return jsonResponse({ error: 'Origin not allowed' }, 403, request);
  }
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: buildCorsHeaders(request) });
  }
  if (!env?.DITYA_SYNC_KV) {
    return jsonResponse({ error: 'KV DITYA_SYNC_KV belum terkonfigurasi.' }, 503, request);
  }

  const hasEnvToken = Boolean(String(env?.SHORTCUT_API_TOKEN || '').trim());

  if (request.method === 'GET') {
    const saved = await env.DITYA_SYNC_KV.get(SHORTCUT_BRIDGE_KV_KEY, 'json').catch(() => null);
    return jsonResponse(
      {
        configured: Boolean(saved?.tokenHash) || hasEnvToken,
        tokenPreview: typeof saved?.tokenPreview === 'string' ? saved.tokenPreview : '',
        createdAt: typeof saved?.createdAt === 'string' ? saved.createdAt : '',
        lastUsedAt: typeof saved?.lastUsedAt === 'string' ? saved.lastUsedAt : '',
        lastAction: typeof saved?.lastAction === 'string' ? saved.lastAction : '',
        hasEnvToken,
      },
      200,
      request
    );
  }

  if (request.method === 'POST') {
    const rawToken = generateShortcutToken();
    const tokenHash = await sha256HexWorker(rawToken);
    const tokenPreview = `${rawToken.slice(0, 9)}...${rawToken.slice(-4)}`;
    const createdAt = new Date().toISOString();
    await env.DITYA_SYNC_KV.put(
      SHORTCUT_BRIDGE_KV_KEY,
      JSON.stringify({ tokenHash, tokenPreview, createdAt, lastUsedAt: '', lastAction: '' })
    );
    return jsonResponse(
      {
        ok: true,
        token: rawToken,
        status: {
          configured: true,
          tokenPreview,
          createdAt,
          lastUsedAt: '',
          lastAction: '',
          hasEnvToken,
        },
      },
      200,
      request
    );
  }

  return jsonResponse({ error: 'Method not allowed' }, 405, request);
}

function maskEmailWorker(email) {
  const raw = String(email || '').trim();
  const at = raw.indexOf('@');
  if (at <= 1) return raw ? '***' : '';
  const name = raw.slice(0, at);
  const domain = raw.slice(at);
  return `${name.slice(0, Math.min(2, name.length))}***${domain}`;
}

export async function handleFinanceWorkerAuthRequest(
  request,
  env,
  { fetchImpl = fetch, nowMs = Date.now() } = {}
) {
  const origin = request.headers.get('Origin') || '';
  if (origin && !isOriginAllowed(origin)) {
    return jsonResponse({ error: 'Origin not allowed' }, 403, request);
  }
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: buildCorsHeaders(request) });
  }
  if (!env?.DITYA_SYNC_KV) {
    return jsonResponse({ error: 'KV DITYA_SYNC_KV belum terkonfigurasi.' }, 503, request);
  }

  const envUrl = String(env?.SUPABASE_URL || env?.VITE_SUPABASE_URL || '').trim();
  const envAnon = String(env?.SUPABASE_ANON_KEY || env?.VITE_SUPABASE_KEY || '').trim();
  const hasEnvCredentials = Boolean(
    envUrl &&
      (String(env?.SUPABASE_SERVICE_ROLE_KEY || '').trim() ||
        (envAnon &&
          String(env?.SUPABASE_EMAIL || '').trim() &&
          String(env?.SUPABASE_PASSWORD || '').trim()))
  );

  if (request.method === 'GET') {
    const saved = await env.DITYA_SYNC_KV.get(FINANCE_WORKER_SESSION_KV_KEY, 'json').catch(() => null);
    const hasKvSession = Boolean(saved && (saved.refreshToken || saved.accessToken));
    const source = hasEnvCredentials ? 'env' : hasKvSession ? 'kv_session' : 'none';
    return jsonResponse(
      {
        configured: source !== 'none',
        source,
        emailMasked: typeof saved?.emailMasked === 'string' ? saved.emailMasked : '',
        updatedAt: typeof saved?.updatedAt === 'string' ? saved.updatedAt : '',
        hasEnvCredentials,
      },
      200,
      request
    );
  }

  if (request.method === 'POST') {
    const body = (await request.json().catch(() => null)) || {};
    const cleanUrl = String(body.supabaseUrl || envUrl || '').trim().replace(/\/+$/, '');
    const cleanAnon = String(body.supabaseAnonKey || envAnon || '').trim();
    const cleanEmail = String(body.email || '').trim();
    const rawPassword = String(body.password || '');

    if (!cleanUrl.startsWith('https://') || !cleanAnon || !cleanEmail || !rawPassword) {
      return jsonResponse(
        { error: 'URL Supabase HTTPS, anon key, email, dan kata sandi wajib diisi.' },
        400,
        request
      );
    }

    let authRes;
    try {
      authRes = await fetchImpl(`${cleanUrl}/auth/v1/token?grant_type=password`, {
        method: 'POST',
        headers: {
          apikey: cleanAnon,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email: cleanEmail, password: rawPassword }),
      });
    } catch {
      return jsonResponse({ error: 'Tidak dapat terhubung ke server Supabase.' }, 502, request);
    }

    if (!authRes.ok) {
      return jsonResponse(
        { error: 'Email atau kata sandi Lar Finance tidak cocok.' },
        401,
        request
      );
    }

    const authJson = await authRes.json().catch(() => null);
    if (!authJson?.access_token || !authJson?.refresh_token) {
      return jsonResponse(
        { error: 'Respon autentikasi Supabase tidak lengkap.' },
        502,
        request
      );
    }

    const expiresAtMs = nowMs + Math.max(60, Number(authJson.expires_in || 3600)) * 1000;
    const emailMasked = maskEmailWorker(cleanEmail);
    const updatedAt = new Date(nowMs).toISOString();
    const userId = String(authJson?.user?.id || '').trim();

    await env.DITYA_SYNC_KV.put(
      FINANCE_WORKER_SESSION_KV_KEY,
      JSON.stringify({
        supabaseUrl: cleanUrl,
        anonKey: cleanAnon,
        accessToken: authJson.access_token,
        refreshToken: authJson.refresh_token,
        expiresAtMs,
        userId,
        emailMasked,
        updatedAt,
      }),
      { expirationTtl: 90 * 86400 }
    );

    return jsonResponse(
      {
        ok: true,
        status: {
          configured: true,
          source: 'kv_session',
          emailMasked,
          updatedAt,
          hasEnvCredentials,
        },
      },
      200,
      request
    );
  }

  if (request.method === 'DELETE') {
    await env.DITYA_SYNC_KV.delete(FINANCE_WORKER_SESSION_KV_KEY);
    return jsonResponse(
      {
        ok: true,
        status: {
          configured: hasEnvCredentials,
          source: hasEnvCredentials ? 'env' : 'none',
          emailMasked: '',
          updatedAt: '',
          hasEnvCredentials,
        },
      },
      200,
      request
    );
  }

  return jsonResponse({ error: 'Method not allowed' }, 405, request);
}

function parseStructuredShortcutTransaction(searchParams, body = {}) {
  const safeBody = body && typeof body === 'object' ? body : {};
  const rawAmount = String(
    safeBody.amount ??
      safeBody.nominal ??
      searchParams.get('amount') ??
      searchParams.get('nominal') ??
      ''
  ).trim();
  if (!rawAmount) return null;

  const compactAmount = rawAmount
    .replace(/\s+/g, '')
    .replace(/^([+-])?rp\.?/i, '$1');
  let parsedAmount = parseAmountTokenWorker(compactAmount);
  if (!parsedAmount) {
    const digitsOnly = compactAmount.replace(/^[+-]/, '').replace(/[.,]/g, '');
    if (/^\d+$/.test(digitsOnly)) {
      const numeric = parseInt(digitsOnly, 10);
      if (Number.isFinite(numeric) && numeric > 0 && numeric <= 1000000000) {
        parsedAmount = {
          amount: numeric,
          explicitSign: compactAmount.startsWith('+')
            ? '+'
            : compactAmount.startsWith('-')
            ? '-'
            : null,
          hasSuffixOrSign: true,
        };
      }
    }
  }
  if (!parsedAmount || parsedAmount.amount <= 0) {
    return {
      invalid: true,
      error: 'Nominal transaksi tidak valid. Contoh: 25000 atau 25k.',
    };
  }

  const rawType = String(
    safeBody.type ??
      safeBody.jenis ??
      searchParams.get('type') ??
      searchParams.get('jenis') ??
      ''
  )
    .trim()
    .toLowerCase();

  let type = 'expense';
  if (/^(income|in|masuk|pemasukan|omzet|gaji|bonus|\+)$/.test(rawType)) {
    type = 'income';
  } else if (/^(expense|out|keluar|pengeluaran|beli|bayar|-)$/.test(rawType)) {
    type = 'expense';
  } else if (parsedAmount.explicitSign === '+') {
    type = 'income';
  }

  const rawDescription = String(
    safeBody.description ??
      safeBody.desc ??
      safeBody.deskripsi ??
      safeBody.note ??
      safeBody.catatan ??
      searchParams.get('description') ??
      searchParams.get('desc') ??
      searchParams.get('deskripsi') ??
      ''
  )
    .trim()
    .replace(/\s+/g, ' ')
    .slice(0, 180);
  const description = rawDescription || (type === 'income' ? 'Pemasukan' : 'Pengeluaran');

  const walletHint = String(
    safeBody.wallet ??
      safeBody.dompet ??
      searchParams.get('wallet') ??
      searchParams.get('dompet') ??
      ''
  )
    .trim()
    .replace(/\s+/g, ' ')
    .slice(0, 60);

  const categoryHint = String(
    safeBody.category ??
      safeBody.kategori ??
      searchParams.get('category') ??
      searchParams.get('kategori') ??
      ''
  )
    .trim()
    .replace(/\s+/g, ' ')
    .slice(0, 60);

  const rawDate = String(
    safeBody.date ?? safeBody.dateIso ?? searchParams.get('date') ?? ''
  ).trim();

  return {
    type,
    amount: parsedAmount.amount,
    description,
    walletHint,
    categoryHint,
    ...(isIsoDate(rawDate) ? { dateIso: rawDate } : {}),
    rawText: `${type === 'income' ? '+' : '-'}${parsedAmount.amount} ${description}`,
  };
}

export async function handleShortcutBridgeRequest(
  request,
  env,
  { nowMs = Date.now(), fetchImpl = fetch } = {}
) {
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: buildCorsHeaders(request) });
  }
  if (request.method !== 'GET' && request.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405, request);
  }

  const url = new URL(request.url);
  let body = {};
  if (request.method === 'POST') {
    const cType = (request.headers.get('Content-Type') || '').toLowerCase();
    if (cType.includes('application/json')) {
      body = (await request.json().catch(() => ({}))) || {};
    } else if (cType.includes('application/x-www-form-urlencoded')) {
      const formText = await request.text().catch(() => '');
      body = Object.fromEntries(new URLSearchParams(formText));
    } else if (cType.includes('multipart/form-data')) {
      const formData = await request.formData().catch(() => null);
      if (formData) {
        for (const [key, value] of formData.entries()) {
          if (typeof value === 'string') {
            body[key] = value;
          }
        }
      }
    } else {
      const plain = await request.text().catch(() => '');
      if (plain.trim()) body = { text: plain.trim() };
    }
  }

  const authHeader = request.headers.get('Authorization') || '';
  const bearerToken = authHeader.toLowerCase().startsWith('bearer ')
    ? authHeader.slice(7).trim()
    : '';
  const providedToken = String(
    bearerToken ||
      request.headers.get('X-Ditya-Token') ||
      url.searchParams.get('token') ||
      body.token ||
      ''
  ).trim();

  if (!providedToken) {
    return jsonResponse({ error: 'Token Apple Shortcuts wajib disertakan.' }, 401, request);
  }

  const envToken = String(env?.SHORTCUT_API_TOKEN || '').trim();
  let authorized = false;
  let storedRec = null;
  let usedKvToken = false;

  if (envToken && providedToken === envToken) {
    authorized = true;
  } else if (env?.DITYA_SYNC_KV) {
    storedRec = await env.DITYA_SYNC_KV.get(SHORTCUT_BRIDGE_KV_KEY, 'json').catch(() => null);
    if (storedRec?.tokenHash) {
      const providedHash = await sha256HexWorker(providedToken);
      if (providedHash === storedRec.tokenHash) {
        authorized = true;
        usedKvToken = true;
      }
    }
  }

  if (!authorized) {
    return jsonResponse({ error: 'Token Apple Shortcuts tidak valid.' }, 401, request);
  }

  const rawAction = String(url.searchParams.get('action') || body.action || 'shift').trim().toLowerCase();
  let action = rawAction;
  let day = String(url.searchParams.get('day') || body.day || 'today').trim().toLowerCase();
  let textArg = String(url.searchParams.get('text') || url.searchParams.get('q') || body.text || body.q || '').trim();
  const format = String(url.searchParams.get('format') || body.format || 'json').trim().toLowerCase();
  const clock = getJakartaBriefingClock(nowMs);

  // All-in-One Siri router: dispatches natural voice command text to the matching action
  if (action === 'ask') {
    const hasStructuredAmount = Boolean(
      String(
        body.amount ??
          body.nominal ??
          url.searchParams.get('amount') ??
          url.searchParams.get('nominal') ??
          ''
      ).trim()
    );
    if (hasStructuredAmount) {
      action = 'catat';
    } else if (
      /^[+-]\s*(?:rp\.?\s*)?\d/i.test(textArg) ||
      /^(?:\/?catat|keluar|masuk|pengeluaran|pemasukan|beli|bayar|jajan)\b/i.test(textArg)
    ) {
      action = 'catat';
    } else if (/^(?:\/?drop|kirim(?:\s+ke)?\s+drop|simpan\s+catatan)\b/i.test(textArg)) {
      action = 'drop';
      textArg = textArg
        .replace(/^(?:\/?drop|kirim(?:\s+ke)?\s+drop|simpan\s+catatan)\s*/i, '')
        .trim();
    } else if (/\b(sholat|salat|adzan|azan|imsak|subuh|dzuhur|ashar|maghrib|isya)\b/i.test(textArg)) {
      action = 'sholat';
    } else if (/\b(tagihan|bill|langganan|cicilan)\b/i.test(textArg)) {
      action = 'tagihan';
    } else if (/\b(kunci|lock)\b/i.test(textArg)) {
      action = 'lock';
    } else {
      action = 'shift';
      day = /\b(besok|tomorrow)\b/i.test(textArg) ? 'tomorrow' : 'today';
    }
  }

  let speech = '';
  let data = {};

  if (action === 'shift') {
    const isTomorrow = day === 'tomorrow' || day === 'besok';
    const targetIso = isTomorrow ? clock.tomorrowIso : clock.todayIso;
    const dayWord = isTomorrow ? 'besok' : 'hari ini';
    const code = resolveOwnerShiftFromRosterOrCycle(targetIso);
    const shiftDesc = describeBriefingShift(code);
    const weather = await fetchPilangsariBriefingWeather(targetIso, code, fetchImpl).catch(() => null);
    let weatherSpeech = '';
    if (weather?.slots?.length) {
      const rainSlot = weather.needsRaincoat ? ' Kemungkinan hujan, siapkan jas hujan.' : '';
      weatherSpeech = ` Cuaca rute Pilangsari ${weather.slots[0].tempC} derajat, ${weather.slots[0].condition}.${rainSlot}`;
    }
    speech = `Jadwal ${dayWord} (${targetIso}): ${shiftDesc}.${weatherSpeech}`;
    data = { dateIso: targetIso, shiftCode: code, shiftDesc, weather };
  } else if (action === 'sholat') {
    const prayerInfo = getMajalengkaPrayerStatusWorker(clock.todayIso, clock.hourWib * 60 + clock.minuteWib, clock.tomorrowIso);
    const hrs = Math.floor(prayerInfo.minutesUntilNext / 60);
    const mins = prayerInfo.minutesUntilNext % 60;
    const dur = hrs > 0 ? `${hrs} jam ${mins} menit` : `${mins} menit`;
    speech = `Sholat berikutnya${prayerInfo.isTomorrowNext ? ' besok' : ''}: ${prayerInfo.nextPrayer.label} pukul ${prayerInfo.nextPrayer.timeLabel} WIB, ${dur} lagi.`;
    data = prayerInfo;
  } else if (action === 'tagihan') {
    const billsRes = await fetchFinanceBillsForWorker(env, clock.todayIso, fetchImpl);
    const unpaid = billsRes.bills.filter((b) => !b.isPaid);
    if (unpaid.length === 0) {
      speech =
        billsRes.bills.length > 0
          ? 'Semua tagihan rutin bulan ini sudah lunas.'
          : 'Belum ada data tagihan rutin yang tersinkron di Ditya Hub.';
    } else {
      const preview = unpaid
        .slice(0, 3)
        .map((b) => `${b.name} ${formatRupiahWorker(b.amount)}`)
        .join(', ');
      speech = `Ada ${unpaid.length} tagihan belum lunas bulan ini dengan total ${formatRupiahWorker(billsRes.unpaidBillsTotal)}: ${preview}.`;
    }
    data = {
      unpaidCount: unpaid.length,
      unpaidBillsTotal: billsRes.unpaidBillsTotal,
      bills: billsRes.bills,
    };
  } else if (action === 'catat') {
    const structured = parseStructuredShortcutTransaction(url.searchParams, body);
    if (structured?.invalid) {
      return jsonResponse({ ok: false, action, error: structured.error, speech: structured.error }, 400, request);
    }
    if (!structured && !textArg) {
      return jsonResponse(
        { error: 'Isi nominal (amount) atau parameter text untuk mencatat transaksi.' },
        400,
        request
      );
    }
    const res = structured
      ? await recordQuickTransactionFromWorker(env, structured.rawText, {
          nowMs,
          fetchImpl,
          parsedOverride: structured,
          sourceTag: 'apple-shortcut',
        })
      : await recordQuickTransactionFromWorker(env, textArg, {
          nowMs,
          fetchImpl,
          sourceTag: 'apple-shortcut',
        });
    if (!res.ok) {
      return jsonResponse({ ok: false, action, error: res.error, speech: res.error }, 400, request);
    }
    const walletLabel = res.item?.wallet && res.item.wallet !== 'Auto' ? ` via ${res.item.wallet}` : '';
    const stsText =
      res.safeToSpend && typeof res.safeToSpend.remainingToday === 'number'
        ? res.safeToSpend.remainingToday < 0
          ? ` Perhatian, jatah harian terlewati ${formatRupiahWorker(Math.abs(res.safeToSpend.remainingToday))}.`
          : ` Sisa jatah aman hari ini ${formatRupiahWorker(res.safeToSpend.remainingToday)}.`
        : '';
    speech = `Tercatat ${res.item.type === 'income' ? 'pemasukan' : 'pengeluaran'} ${formatRupiahWorker(res.item.amount)} untuk ${res.item.description}${walletLabel}.${stsText}`;
    data = { mode: res.mode, item: res.item, safeToSpend: res.safeToSpend };
  } else if (action === 'drop') {
    if (!textArg) {
      return jsonResponse({ error: 'Parameter text wajib diisi untuk action=drop.' }, 400, request);
    }
    const saved = await saveTelegramDropItem(env, textArg, nowMs);
    if (!saved.ok) {
      return jsonResponse({ ok: false, action, error: saved.error, speech: saved.error }, 400, request);
    }
    speech = 'Berhasil dikirim ke Ditya Drop.';
    data = { item: saved.item };
  } else if (action === 'lock') {
    if (!env?.DITYA_SYNC_KV) {
      return jsonResponse({ error: 'KV DITYA_SYNC_KV belum terkonfigurasi.' }, 503, request);
    }
    const lockRes = await triggerWorkerRemoteLock(env, nowMs, {
      source: 'apple_shortcut',
      deviceLabel: 'iPhone Siri / Back Tap',
    });
    speech = 'Semua sesi Ditya Hub telah dikunci dari jarak jauh.';
    data = lockRes;
  } else {
    return jsonResponse({ error: `Aksi "${action}" tidak dikenali.` }, 400, request);
  }

  if (usedKvToken && storedRec && env?.DITYA_SYNC_KV) {
    const lastUsedMs = storedRec.lastUsedAt ? Date.parse(storedRec.lastUsedAt) : 0;
    const sameActionRecent =
      storedRec.lastAction === action &&
      Number.isFinite(lastUsedMs) &&
      lastUsedMs > 0 &&
      Math.abs(nowMs - lastUsedMs) < 30 * 60 * 1000;
    if (!sameActionRecent) {
      await env.DITYA_SYNC_KV.put(
        SHORTCUT_BRIDGE_KV_KEY,
        JSON.stringify({
          ...storedRec,
          lastUsedAt: new Date(nowMs).toISOString(),
          lastAction: action,
        })
      );
    }
  }

  if (format === 'text') {
    return new Response(speech, {
      status: 200,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        ...buildCorsHeaders(request),
      },
    });
  }

  return jsonResponse({ ok: true, action, speech, data }, 200, request);
}

export function matchFinanceWalletAndCategory(parsed, wallets = [], categories = [], rules = []) {
  let wallet = null;
  if (Array.isArray(wallets) && wallets.length > 0) {
    const hint = String(parsed?.walletHint || '').trim().toLowerCase();
    if (hint) {
      const hintAlias = normalizeWalletAliasWorker(hint);
      wallet =
        wallets.find((w) => {
          const n = String(w?.name || '').trim().toLowerCase();
          return n === hint || normalizeWalletAliasWorker(n) === hintAlias;
        }) ||
        wallets.find((w) => {
          const n = String(w?.name || '').trim().toLowerCase();
          return n.startsWith(hint) || normalizeWalletAliasWorker(n).startsWith(hintAlias);
        }) ||
        wallets.find((w) => {
          const n = String(w?.name || '').trim().toLowerCase();
          return n.includes(hint) || normalizeWalletAliasWorker(n).includes(hintAlias);
        }) ||
        null;
    }
    if (!wallet) wallet = wallets[0];
  }

  let category = null;
  const targetType = parsed?.type === 'income' ? 'income' : 'expense';
  const filteredCats = (Array.isArray(categories) ? categories : []).filter((c) => c?.type === targetType);
  if (filteredCats.length > 0) {
    const catHint = String(parsed?.categoryHint || '').trim().toLowerCase();
    if (catHint) {
      category =
        filteredCats.find((c) => String(c.name || '').trim().toLowerCase() === catHint) ||
        filteredCats.find((c) => String(c.name || '').trim().toLowerCase().startsWith(catHint)) ||
        filteredCats.find((c) => String(c.name || '').trim().toLowerCase().includes(catHint)) ||
        null;
    }
    const descLower = String(parsed?.description || '').trim().toLowerCase();
    if (!category && descLower && Array.isArray(rules) && rules.length > 0) {
      const sortedRules = rules
        .filter((r) => (r.transaction_type || r.transactionType) === targetType && (r.match_value || r.matchValue))
        .slice()
        .sort((a, b) => (Number(a.priority) || 100) - (Number(b.priority) || 100));
      for (const rule of sortedRules) {
        const op = rule.match_operator || rule.matchOperator || 'contains';
        const target = String(rule.match_value || rule.matchValue || '').trim().toLowerCase();
        if (!target) continue;
        const hit =
          op === 'equals' ? descLower === target : op === 'starts_with' ? descLower.startsWith(target) : descLower.includes(target);
        if (hit) {
          const catId = Number(rule.category_id ?? rule.categoryId);
          const matchedCat = filteredCats.find((c) => Number(c.id) === catId);
          if (matchedCat) {
            category = matchedCat;
            break;
          }
        }
      }
    }
    if (!category && descLower) {
      const words = descLower.split(/[^a-z0-9]+/).filter(Boolean);
      for (const group of QUICK_FINANCE_CATEGORY_GROUPS) {
        if (group.type && group.type !== targetType) continue;
        const kwHit = group.keywords.some((kw) => words.includes(kw) || (kw.length >= 4 && descLower.includes(kw)));
        if (!kwHit) continue;
        const catHit = filteredCats.find((c) => {
          const n = String(c.name || '').trim().toLowerCase();
          return group.categoryTerms.some((term) => n.includes(term));
        });
        if (catHit) {
          category = catHit;
          break;
        }
      }
    }
    if (!category) {
      category =
        filteredCats.find((c) => /(lainnya|other|umum)/i.test(String(c.name || '').trim())) ||
        filteredCats[0];
    }
  }

  return { wallet, category };
}

async function resolveWorkerSupabaseAuth(env, fetchImpl = fetch) {
  const supabaseUrl = String(env?.SUPABASE_URL || env?.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const serviceKey = String(env?.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const anonKey = String(env?.SUPABASE_ANON_KEY || env?.VITE_SUPABASE_KEY || '').trim();
  const email = String(env?.SUPABASE_EMAIL || '').trim();
  const password = String(env?.SUPABASE_PASSWORD || '').trim();
  const userIdFilter = String(env?.SUPABASE_USER_ID || '').trim();

  if (supabaseUrl.startsWith('https://')) {
    if (serviceKey) {
      return {
        supabaseUrl,
        apiKey: serviceKey,
        bearer: serviceKey,
        userId: userIdFilter,
      };
    }

    if (anonKey && email && password) {
      const authRes = await fetchImpl(`${supabaseUrl}/auth/v1/token?grant_type=password`, {
        method: 'POST',
        headers: {
          apikey: anonKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, password }),
      });
      if (!authRes.ok) {
        throw new Error(`Supabase auth ${authRes.status}`);
      }
      const authJson = await authRes.json();
      if (!authJson?.access_token) {
        throw new Error('Missing access_token');
      }
      return {
        supabaseUrl,
        apiKey: anonKey,
        bearer: authJson.access_token,
        userId: userIdFilter || String(authJson?.user?.id || '').trim(),
      };
    }
  }

  // Priority 3: Dedicated KV Worker session (auto-refreshes without touching browser sessions)
  if (env?.DITYA_SYNC_KV) {
    try {
      const saved = await env.DITYA_SYNC_KV.get(FINANCE_WORKER_SESSION_KV_KEY, 'json');
      if (
        saved &&
        typeof saved.supabaseUrl === 'string' &&
        saved.supabaseUrl.startsWith('https://') &&
        saved.anonKey &&
        (saved.accessToken || saved.refreshToken)
      ) {
        const nowMs = Date.now();
        if (saved.accessToken && Number(saved.expiresAtMs || 0) - nowMs > 180000) {
          return {
            supabaseUrl: saved.supabaseUrl,
            apiKey: saved.anonKey,
            bearer: saved.accessToken,
            userId: String(saved.userId || '').trim(),
          };
        }
        if (saved.refreshToken) {
          const refRes = await fetchImpl(
            `${saved.supabaseUrl}/auth/v1/token?grant_type=refresh_token`,
            {
              method: 'POST',
              headers: {
                apikey: saved.anonKey,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({ refresh_token: saved.refreshToken }),
            }
          );
          if (refRes.ok) {
            const refJson = await refRes.json().catch(() => null);
            if (refJson?.access_token) {
              const nextRefresh = String(refJson.refresh_token || saved.refreshToken);
              const nextExpiresAtMs =
                nowMs + Math.max(60, Number(refJson.expires_in || 3600)) * 1000;
              const nextUserId = String(refJson?.user?.id || saved.userId || '').trim();
              await env.DITYA_SYNC_KV.put(
                FINANCE_WORKER_SESSION_KV_KEY,
                JSON.stringify({
                  ...saved,
                  accessToken: refJson.access_token,
                  refreshToken: nextRefresh,
                  expiresAtMs: nextExpiresAtMs,
                  userId: nextUserId,
                  updatedAt: new Date(nowMs).toISOString(),
                }),
                { expirationTtl: 90 * 86400 }
              );
              return {
                supabaseUrl: saved.supabaseUrl,
                apiKey: saved.anonKey,
                bearer: refJson.access_token,
                userId: nextUserId,
              };
            }
          }
        }
      }
    } catch {
      return null;
    }
  }

  return null;
}

async function applyDeltaToFinanceKvSnapshot(env, dateIso, item, mode = 'add') {
  if (!env?.DITYA_SYNC_KV || !item) return { updatedBalance: null, todayExpense: item?.type === 'expense' ? item.amount : 0 };

  let snap = null;
  try {
    snap = await env.DITYA_SYNC_KV.get(`${FINANCE_DAILY_KV_PREFIX}${dateIso}`, 'json');
  } catch {
    snap = null;
  }

  const baseSnap =
    snap && typeof snap === 'object'
      ? { ...snap, items: Array.isArray(snap.items) ? [...snap.items] : [], transfers: Array.isArray(snap.transfers) ? [...snap.transfers] : [] }
      : {
          dateIso,
          totalIncome: 0,
          totalExpense: 0,
          netFlow: 0,
          totalBalance: null,
          items: [],
          transfers: [],
          updatedAt: new Date().toISOString(),
        };

  let deltaBal = 0;
  let removed = null;
  if (mode === 'add') {
    baseSnap.items.push(item);
    if (item.type === 'income') {
      baseSnap.totalIncome = Number(baseSnap.totalIncome || 0) + item.amount;
      deltaBal = item.amount;
    } else {
      baseSnap.totalExpense = Number(baseSnap.totalExpense || 0) + item.amount;
      deltaBal = -item.amount;
    }
  } else {
    const targetId = String(item.id || '');
    const idx = baseSnap.items.findIndex((it) => String(it?.id || '') === targetId);
    if (idx !== -1) {
      removed = baseSnap.items[idx];
      baseSnap.items.splice(idx, 1);
      if (removed.type === 'income') {
        baseSnap.totalIncome = Math.max(0, Number(baseSnap.totalIncome || 0) - Number(removed.amount || 0));
        deltaBal = -Number(removed.amount || 0);
      } else {
        baseSnap.totalExpense = Math.max(0, Number(baseSnap.totalExpense || 0) - Number(removed.amount || 0));
        deltaBal = Number(removed.amount || 0);
      }
    }
  }

  baseSnap.netFlow = Number(baseSnap.totalIncome || 0) - Number(baseSnap.totalExpense || 0);
  baseSnap.updatedAt = new Date().toISOString();

  let updatedBalance = null;
  try {
    const balRec = await env.DITYA_SYNC_KV.get(FINANCE_DAILY_LATEST_BAL_KV_KEY, 'json');
    if (balRec && typeof balRec.totalBalance === 'number' && Number.isFinite(balRec.totalBalance)) {
      updatedBalance = Math.round(balRec.totalBalance + deltaBal);
      await env.DITYA_SYNC_KV.put(
        FINANCE_DAILY_LATEST_BAL_KV_KEY,
        JSON.stringify({ ...balRec, totalBalance: updatedBalance, updatedAt: baseSnap.updatedAt }),
        { expirationTtl: 30 * 86400 }
      );
    } else if (typeof baseSnap.totalBalance === 'number' && Number.isFinite(baseSnap.totalBalance)) {
      updatedBalance = Math.round(baseSnap.totalBalance + deltaBal);
    }
  } catch {
    updatedBalance = null;
  }

  if (updatedBalance !== null) {
    baseSnap.totalBalance = updatedBalance;
  }

  await env.DITYA_SYNC_KV.put(`${FINANCE_DAILY_KV_PREFIX}${dateIso}`, JSON.stringify(baseSnap), {
    expirationTtl: 7 * 86400,
  });

  return {
    updatedBalance,
    todayExpense: Number(baseSnap.totalExpense || 0),
    removedItem: removed,
  };
}

export async function recordQuickTransactionFromWorker(
  env,
  rawText,
  { nowMs = Date.now(), fetchImpl = fetch, parsedOverride = null, sourceTag = 'telegram' } = {}
) {
  const parsed = parsedOverride || parseQuickFinanceCommand(rawText);
  if (!parsed) {
    return {
      ok: false,
      error: 'Format nominal tidak dikenali. Contoh: /catat -25k kopi bca atau +150k omzet tunai',
    };
  }

  const clock = getJakartaBriefingClock(nowMs);
  const dateIso = parsed.dateIso || clock.todayIso;
  const timeWib = `${clock.hhmm} WIB`;
  const timeTag = `time:${clock.hhmm}`;

  const txDedupSig = [
    String(sourceTag || 'telegram'),
    parsed.type,
    parsed.amount,
    String(parsed.description || '').trim().toLowerCase(),
    String(parsed.walletHint || '').trim().toLowerCase(),
    dateIso,
  ].join('|');
  if (env?.DITYA_SYNC_KV) {
    try {
      const lastTx = await env.DITYA_SYNC_KV.get(FINANCE_TX_DEDUP_KV_KEY, 'json');
      if (
        lastTx &&
        lastTx.sig === txDedupSig &&
        Math.abs(nowMs - Number(lastTx.tsMs || 0)) < 15000 &&
        lastTx.response?.ok
      ) {
        return { ...lastTx.response, deduplicated: true };
      }
    } catch {
      // Ignore dedup read failure
    }
  }

  let budgetConfig = null;
  let unpaidBillsTotal = 0;
  if (env?.DITYA_SYNC_KV) {
    try {
      budgetConfig = await env.DITYA_SYNC_KV.get(FINANCE_BUDGET_CONFIG_KV_KEY, 'json');
      const savedBills = await env.DITYA_SYNC_KV.get(FINANCE_BILLS_KV_KEY, 'json').catch(() => null);
      if (savedBills && Array.isArray(savedBills.bills)) {
        const evalBills = evaluateBillsListWorker(
          savedBills.monthKey === clock.todayIso.slice(0, 7)
            ? savedBills.bills
            : savedBills.bills.map((b) => ({ ...b, isPaid: false })),
          clock.todayIso,
          null
        );
        unpaidBillsTotal = evalBills.unpaidBillsTotal;
      }
    } catch {
      budgetConfig = null;
    }
  }

  let auth = null;
  try {
    auth = await resolveWorkerSupabaseAuth(env, fetchImpl);
  } catch (err) {
    return { ok: false, error: `Gagal autentikasi Supabase: ${err?.message || 'error'}` };
  }

  if (auth) {
    const headers = {
      apikey: auth.apiKey,
      Authorization: `Bearer ${auth.bearer}`,
      Accept: 'application/json',
    };

    const walletParams = ['select=id,name,user_id', 'order=created_at.asc'];
    if (auth.userId) walletParams.push(`user_id=eq.${encodeURIComponent(auth.userId)}`);

    const catParams = ['select=id,name,type', 'order=name.asc'];
    if (auth.userId) catParams.push(`or=(user_id.is.null,user_id.eq.${encodeURIComponent(auth.userId)})`);

    const ruleParams = ['select=transaction_type,match_operator,match_value,category_id,wallet_id,priority,is_active', 'is_active=eq.true', 'order=priority.asc'];
    if (auth.userId) ruleParams.push(`user_id=eq.${encodeURIComponent(auth.userId)}`);

    const [walletsRes, catsRes, rulesRes] = await Promise.all([
      fetchImpl(`${auth.supabaseUrl}/rest/v1/wallets?${walletParams.join('&')}`, { method: 'GET', headers }),
      fetchImpl(`${auth.supabaseUrl}/rest/v1/categories?${catParams.join('&')}`, { method: 'GET', headers }),
      fetchImpl(`${auth.supabaseUrl}/rest/v1/category_rules?${ruleParams.join('&')}`, { method: 'GET', headers }).catch(() => null),
    ]);

    if (!walletsRes.ok) {
      return { ok: false, error: `Gagal membaca dompet Lar Finance (${walletsRes.status}).` };
    }
    if (!catsRes.ok) {
      return { ok: false, error: `Gagal membaca kategori Lar Finance (${catsRes.status}).` };
    }

    const wallets = (await walletsRes.json().catch(() => [])) || [];
    const categories = (await catsRes.json().catch(() => [])) || [];
    const rules = rulesRes && rulesRes.ok ? ((await rulesRes.json().catch(() => [])) || []) : [];

    const refinedParsed =
      parsedOverride ||
      parseQuickFinanceCommand(
        rawText,
        wallets.map((w) => String(w?.name || ''))
      ) ||
      parsed;
    const { wallet, category } = matchFinanceWalletAndCategory(refinedParsed, wallets, categories, rules);

    if (!wallet) {
      return { ok: false, error: 'Belum ada dompet yang ditemukan di akun Lar Finance.' };
    }
    if (!category) {
      return { ok: false, error: `Kategori untuk transaksi ${refinedParsed.type === 'income' ? 'pemasukan' : 'pengeluaran'} belum tersedia.` };
    }

    const resolvedUserId = auth.userId || String(wallet.user_id || '').trim();
    if (!resolvedUserId) {
      return { ok: false, error: 'ID pengguna Supabase (SUPABASE_USER_ID) belum tersedia untuk mencatat transaksi.' };
    }

    const insertRes = await fetchImpl(`${auth.supabaseUrl}/rest/v1/transactions`, {
      method: 'POST',
      headers: {
        ...headers,
        'Content-Type': 'application/json',
        Prefer: 'return=representation',
      },
      body: JSON.stringify({
        user_id: resolvedUserId,
        amount: refinedParsed.amount,
        transaction_date: dateIso,
        description: refinedParsed.description,
        category_id: Number(category.id),
        wallet_id: wallet.id,
        payment_method: String(wallet.name || 'Manual').trim() || 'Manual',
        tags: [timeTag, String(sourceTag || 'telegram')],
      }),
    });

    if (!insertRes.ok) {
      const errText = await insertRes.text().catch(() => '');
      return {
        ok: false,
        error: `Gagal menyimpan ke Supabase (${insertRes.status})${errText ? `: ${errText.slice(0, 100)}` : ''}`,
      };
    }

    const insertedRows = await insertRes.json().catch(() => []);
    const createdRow = Array.isArray(insertedRows) ? insertedRows[0] : insertedRows;
    const txId = String(createdRow?.id ?? `tg_${nowMs}`);
    const item = sanitizeFinanceDailyItem(
      {
        id: txId,
        type: refinedParsed.type,
        amount: refinedParsed.amount,
        category: String(category.name || ''),
        wallet: String(wallet.name || 'Dompet'),
        description: refinedParsed.description,
        createdAt: String(createdRow?.created_at || new Date(nowMs).toISOString()),
        timeWib,
      },
      0
    );

    const kvRes = await applyDeltaToFinanceKvSnapshot(env, dateIso, item, 'add');
    const safeToSpend =
      kvRes.updatedBalance !== null && dateIso === clock.todayIso
        ? computeSafeToSpendWorker({
            todayIso: clock.todayIso,
            totalBalance: kvRes.updatedBalance,
            todayExpense: kvRes.todayExpense,
            unpaidBillsTotal,
            config: budgetConfig,
          })
        : null;

    const liveResult = {
      ok: true,
      mode: 'supabase_live',
      undoRef: `sb:${txId}`,
      txId,
      dateIso,
      item,
      safeToSpend,
      updatedBalance: kvRes.updatedBalance,
    };
    if (env?.DITYA_SYNC_KV) {
      await env.DITYA_SYNC_KV.put(
        FINANCE_TX_DEDUP_KV_KEY,
        JSON.stringify({ sig: txDedupSig, tsMs: nowMs, response: liveResult }),
        { expirationTtl: 60 }
      ).catch(() => undefined);
    }
    await appendRealtimeFeedEvent(
      env,
      {
        id: `fin:${txId}`,
        category: 'finance',
        priority: 'high',
        title:
          item.type === 'income'
            ? `Pemasukan: +${formatRupiahWorker(item.amount)}`
            : `Pengeluaran: -${formatRupiahWorker(item.amount)}`,
        body: `${item.description || item.category} (${sourceTag || 'cepat'})`,
        targetPath: '/#finance',
      },
      nowMs
    );
    return liveResult;
  }

  // Fallback Mode B: Queue in KV until Ditya Hub syncs with Supabase
  if (!env?.DITYA_SYNC_KV) {
    return {
      ok: false,
      error: 'Penyimpanan KV dan secret Supabase belum terkonfigurasi pada Worker.',
    };
  }

  const queueId = `q_${nowMs.toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const queueEntry = {
    queueId,
    type: parsed.type,
    amount: parsed.amount,
    description: parsed.description,
    walletHint: parsed.walletHint,
    categoryHint: parsed.categoryHint,
    sourceTag: String(sourceTag || 'telegram'),
    dateIso,
    timeWib,
    createdAt: new Date(nowMs).toISOString(),
  };

  let existingQueue = [];
  try {
    const saved = await env.DITYA_SYNC_KV.get(FINANCE_PENDING_QUEUE_KV_KEY, 'json');
    if (Array.isArray(saved)) existingQueue = saved;
  } catch {
    existingQueue = [];
  }
  const nextQueue = [...existingQueue, queueEntry].slice(-MAX_FINANCE_PENDING_QUEUE);
  await env.DITYA_SYNC_KV.put(FINANCE_PENDING_QUEUE_KV_KEY, JSON.stringify(nextQueue), {
    expirationTtl: 14 * 86400,
  });

  const item = sanitizeFinanceDailyItem(
    {
      id: queueId,
      type: parsed.type,
      amount: parsed.amount,
      category: parsed.categoryHint || (parsed.type === 'income' ? 'Pemasukan (Antre)' : 'Pengeluaran (Antre)'),
      wallet: parsed.walletHint || 'Auto',
      description: parsed.description,
      createdAt: queueEntry.createdAt,
      timeWib,
    },
    0
  );

  const kvRes = await applyDeltaToFinanceKvSnapshot(env, dateIso, item, 'add');
  const safeToSpend =
    kvRes.updatedBalance !== null && dateIso === clock.todayIso
      ? computeSafeToSpendWorker({
          todayIso: clock.todayIso,
          totalBalance: kvRes.updatedBalance,
          todayExpense: kvRes.todayExpense,
          unpaidBillsTotal,
          config: budgetConfig,
        })
      : null;

  const queuedResult = {
    ok: true,
    mode: 'kv_queued',
    undoRef: `q:${queueId}`,
    queueId,
    dateIso,
    item,
    safeToSpend,
    updatedBalance: kvRes.updatedBalance,
  };
  await env.DITYA_SYNC_KV.put(
    FINANCE_TX_DEDUP_KV_KEY,
    JSON.stringify({ sig: txDedupSig, tsMs: nowMs, response: queuedResult }),
    { expirationTtl: 60 }
  ).catch(() => undefined);
  await appendRealtimeFeedEvent(
    env,
    {
      id: `fin:${queueId}`,
      category: 'finance',
      priority: 'high',
      title:
        item.type === 'income'
          ? `Pemasukan (Antre): +${formatRupiahWorker(item.amount)}`
          : `Pengeluaran (Antre): -${formatRupiahWorker(item.amount)}`,
      body: `${item.description || item.category} (${sourceTag || 'cepat'})`,
      targetPath: '/#finance',
    },
    nowMs
  );
  return queuedResult;
}

export async function undoQuickTransactionFromWorker(
  env,
  kind,
  refId,
  dateIso,
  { fetchImpl = fetch } = {}
) {
  const safeRef = String(refId || '').trim();
  const safeDate = isIsoDate(dateIso) ? dateIso : getJakartaBriefingClock().todayIso;
  if (!safeRef) return { ok: false, error: 'Referensi transaksi tidak valid.' };

  if (kind === 'sb') {
    let auth = null;
    try {
      auth = await resolveWorkerSupabaseAuth(env, fetchImpl);
    } catch (err) {
      return { ok: false, error: `Gagal autentikasi Supabase: ${err?.message || 'error'}` };
    }
    if (!auth) {
      return { ok: false, error: 'Secret Supabase tidak tersedia untuk menghapus transaksi.' };
    }
    const params = [`id=eq.${encodeURIComponent(safeRef)}`];
    if (auth.userId) params.push(`user_id=eq.${encodeURIComponent(auth.userId)}`);
    const delRes = await fetchImpl(`${auth.supabaseUrl}/rest/v1/transactions?${params.join('&')}`, {
      method: 'DELETE',
      headers: {
        apikey: auth.apiKey,
        Authorization: `Bearer ${auth.bearer}`,
      },
    });
    if (!delRes.ok) {
      return { ok: false, error: `Gagal menghapus transaksi di Supabase (${delRes.status}).` };
    }
    const kvRes = await applyDeltaToFinanceKvSnapshot(env, safeDate, { id: safeRef }, 'remove');
    return { ok: true, removedItem: kvRes.removedItem };
  }

  if (kind === 'q') {
    if (!env?.DITYA_SYNC_KV) {
      return { ok: false, error: 'Penyimpanan KV belum tersedia.' };
    }
    let existingQueue = [];
    try {
      const saved = await env.DITYA_SYNC_KV.get(FINANCE_PENDING_QUEUE_KV_KEY, 'json');
      if (Array.isArray(saved)) existingQueue = saved;
    } catch {
      existingQueue = [];
    }
    const nextQueue = existingQueue.filter((entry) => String(entry?.queueId || '') !== safeRef);
    await env.DITYA_SYNC_KV.put(FINANCE_PENDING_QUEUE_KV_KEY, JSON.stringify(nextQueue), {
      expirationTtl: 14 * 86400,
    });
    const kvRes = await applyDeltaToFinanceKvSnapshot(env, safeDate, { id: safeRef }, 'remove');
    return { ok: true, removedItem: kvRes.removedItem };
  }

  return { ok: false, error: 'Jenis referensi pembatalan tidak dikenali.' };
}

export async function handleFinanceBudgetConfigRequest(request, env) {
  const origin = request.headers.get('Origin') || '';
  if (origin && !isOriginAllowed(origin)) {
    return jsonResponse({ error: 'Origin not allowed' }, 403, request);
  }
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: buildCorsHeaders(request) });
  }
  if (!env?.DITYA_SYNC_KV) {
    return jsonResponse({ error: 'KV DITYA_SYNC_KV belum terkonfigurasi.' }, 503, request);
  }
  if (request.method === 'GET') {
    const saved = await env.DITYA_SYNC_KV.get(FINANCE_BUDGET_CONFIG_KV_KEY, 'json').catch(() => null);
    return jsonResponse({ config: normalizeSafeToSpendConfigWorker(saved) }, 200, request);
  }
  if (request.method === 'POST') {
    let body = {};
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ error: 'JSON tidak valid.' }, 400, request);
    }
    const normalized = normalizeSafeToSpendConfigWorker({
      ...body,
      updatedAt: new Date().toISOString(),
    });
    await env.DITYA_SYNC_KV.put(FINANCE_BUDGET_CONFIG_KV_KEY, JSON.stringify(normalized));
    return jsonResponse({ ok: true, config: normalized }, 200, request);
  }
  return jsonResponse({ error: 'Method not allowed' }, 405, request);
}

export async function handleFinanceQuickQueueRequest(request, env) {
  const origin = request.headers.get('Origin') || '';
  if (origin && !isOriginAllowed(origin)) {
    return jsonResponse({ error: 'Origin not allowed' }, 403, request);
  }
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: buildCorsHeaders(request) });
  }
  if (!env?.DITYA_SYNC_KV) {
    return jsonResponse({ error: 'KV DITYA_SYNC_KV belum terkonfigurasi.' }, 503, request);
  }
  if (request.method === 'GET') {
    const saved = await env.DITYA_SYNC_KV.get(FINANCE_PENDING_QUEUE_KV_KEY, 'json').catch(() => null);
    return jsonResponse({ items: Array.isArray(saved) ? saved : [] }, 200, request);
  }
  if (request.method === 'POST') {
    let body = {};
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ error: 'JSON tidak valid.' }, 400, request);
    }
    if (body?.action === 'claim') {
      const nowMs = Date.now();
      const leaseMs = Math.min(120000, Math.max(10000, Number(body?.leaseMs) || 45000));
      const saved = await env.DITYA_SYNC_KV.get(FINANCE_PENDING_QUEUE_KV_KEY, 'json').catch(() => null);
      const list = Array.isArray(saved) ? saved : [];
      const claimed = [];
      const updated = list.map((entry) => {
        if (!entry || typeof entry !== 'object') return entry;
        const leasedUntil = Number(entry.claimedUntil || 0);
        if (Number.isFinite(leasedUntil) && leasedUntil > nowMs) {
          return entry;
        }
        const nextEntry = { ...entry, claimedUntil: nowMs + leaseMs };
        claimed.push(nextEntry);
        return nextEntry;
      });
      if (claimed.length > 0) {
        await env.DITYA_SYNC_KV.put(FINANCE_PENDING_QUEUE_KV_KEY, JSON.stringify(updated), {
          expirationTtl: 14 * 86400,
        });
      }
      return jsonResponse({ ok: true, items: claimed }, 200, request);
    }
    if (body?.action === 'ack' && Array.isArray(body?.ids)) {
      const idSet = new Set(body.ids.map((v) => String(v || '')));
      const saved = await env.DITYA_SYNC_KV.get(FINANCE_PENDING_QUEUE_KV_KEY, 'json').catch(() => null);
      const list = Array.isArray(saved) ? saved : [];
      const next = list.filter((entry) => !idSet.has(String(entry?.queueId || '')));
      await env.DITYA_SYNC_KV.put(FINANCE_PENDING_QUEUE_KV_KEY, JSON.stringify(next), {
        expirationTtl: 14 * 86400,
      });
      return jsonResponse({ ok: true, remaining: next.length }, 200, request);
    }
    return jsonResponse({ error: 'Aksi antrean tidak dikenali.' }, 400, request);
  }
  return jsonResponse({ error: 'Method not allowed' }, 405, request);
}

export async function fetchDailyFinanceRecap(env, targetIso, fetchImpl = fetch) {
  const clockTodayIso = getJakartaBriefingClock().todayIso;
  const safeIso = /^\d{4}-\d{2}-\d{2}$/.test(String(targetIso || ''))
    ? String(targetIso)
    : clockTodayIso;

  let cachedSnapshot = null;
  let latestBalance = null;
  let budgetConfig = null;
  let unpaidBillsTotal = 0;
  if (env?.DITYA_SYNC_KV) {
    try {
      cachedSnapshot = await env.DITYA_SYNC_KV.get(`${FINANCE_DAILY_KV_PREFIX}${safeIso}`, 'json');
      if (
        cachedSnapshot &&
        typeof cachedSnapshot.totalBalance === 'number' &&
        Number.isFinite(cachedSnapshot.totalBalance)
      ) {
        latestBalance = cachedSnapshot.totalBalance;
      } else {
        const balRec = await env.DITYA_SYNC_KV.get(FINANCE_DAILY_LATEST_BAL_KV_KEY, 'json');
        if (balRec && typeof balRec.totalBalance === 'number' && Number.isFinite(balRec.totalBalance)) {
          latestBalance = balRec.totalBalance;
        }
      }
      budgetConfig = await env.DITYA_SYNC_KV.get(FINANCE_BUDGET_CONFIG_KV_KEY, 'json').catch(() => null);
      const savedBills = await env.DITYA_SYNC_KV.get(FINANCE_BILLS_KV_KEY, 'json').catch(() => null);
      if (savedBills && Array.isArray(savedBills.bills)) {
        const evalBills = evaluateBillsListWorker(
          savedBills.monthKey === safeIso.slice(0, 7)
            ? savedBills.bills
            : savedBills.bills.map((b) => ({ ...b, isPaid: false })),
          safeIso,
          null
        );
        unpaidBillsTotal = evalBills.unpaidBillsTotal;
      }
    } catch {
      cachedSnapshot = null;
    }
  }

  const auth = await resolveWorkerSupabaseAuth(env, fetchImpl).catch(() => null);
  if (auth) {
    try {
      const { supabaseUrl, apiKey, bearer, userId: userIdFilter } = auth;

      const params = [
        'select=id,amount,transaction_date,description,payment_method,created_at,tags,categories(name,type),wallets(name)',
        `transaction_date=eq.${encodeURIComponent(safeIso)}`,
        'order=created_at.asc',
      ];
      if (userIdFilter) {
        params.push(`user_id=eq.${encodeURIComponent(userIdFilter)}`);
      }
      const restUrl = `${supabaseUrl}/rest/v1/transactions?${params.join('&')}`;
      const txRes = await fetchImpl(restUrl, {
        method: 'GET',
        headers: {
          apikey: apiKey,
          Authorization: `Bearer ${bearer}`,
          Accept: 'application/json',
        },
      });
      if (!txRes.ok) {
        throw new Error(`Supabase REST ${txRes.status}`);
      }
      const rows = await txRes.json();
      let liveTransfers = [];
      try {
        const trParams = [
          'select=id,amount,transfer_date,created_at,from_wallet:wallets!from_wallet_id(name),to_wallet:wallets!to_wallet_id(name)',
          `transfer_date=eq.${encodeURIComponent(safeIso)}`,
          'order=created_at.asc',
        ];
        if (userIdFilter) {
          trParams.push(`user_id=eq.${encodeURIComponent(userIdFilter)}`);
        }
        const trRes = await fetchImpl(`${supabaseUrl}/rest/v1/transfers?${trParams.join('&')}`, {
          method: 'GET',
          headers: { apikey: apiKey, Authorization: `Bearer ${bearer}`, Accept: 'application/json' },
        });
        if (trRes.ok) {
          const trRows = await trRes.json();
          if (Array.isArray(trRows)) {
            liveTransfers = trRows
              .map((tr, idx) =>
                sanitizeFinanceTransferItem(
                  {
                    id: tr?.id,
                    amount: tr?.amount,
                    fromWallet: Array.isArray(tr?.from_wallet) ? tr.from_wallet[0]?.name : tr?.from_wallet?.name,
                    toWallet: Array.isArray(tr?.to_wallet) ? tr.to_wallet[0]?.name : tr?.to_wallet?.name,
                    transferDate: tr?.transfer_date,
                    createdAt: tr?.created_at,
                  },
                  idx
                )
              )
              .filter(Boolean);
          }
        }
      } catch {
        liveTransfers = [];
      }
      if (Array.isArray(rows)) {
        const items = [];
        let totalIncome = 0;
        let totalExpense = 0;
        for (let i = 0; i < rows.length; i += 1) {
          const row = rows[i];
          const catRel = Array.isArray(row?.categories) ? row.categories[0] : row?.categories;
          const walletRel = Array.isArray(row?.wallets) ? row.wallets[0] : row?.wallets;
          const type = catRel?.type === 'income' ? 'income' : 'expense';
          const tagTimeWib = extractTimeTagWib(row?.tags);
          const clean = sanitizeFinanceDailyItem(
            {
              id: row?.id,
              type,
              amount: row?.amount,
              category: catRel?.name || '',
              wallet: walletRel?.name || row?.payment_method || '',
              description: row?.description || '',
              createdAt: row?.created_at || '',
              ...(tagTimeWib ? { timeWib: tagTimeWib } : {}),
            },
            i
          );
          if (!clean) continue;
          items.push(clean);
          if (clean.type === 'income') totalIncome += clean.amount;
          else totalExpense += clean.amount;
        }
        const safeToSpendLive =
          latestBalance !== null && safeIso === clockTodayIso
            ? computeSafeToSpendWorker({
                todayIso: safeIso,
                totalBalance: latestBalance,
                todayExpense: totalExpense,
                unpaidBillsTotal,
            config: budgetConfig,
              })
            : null;
        return {
          source: 'supabase_live',
          dateIso: safeIso,
          totalIncome,
          totalExpense,
          netFlow: totalIncome - totalExpense,
          totalBalance: latestBalance,
          items,
          transfers: liveTransfers,
          ...(safeToSpendLive ? { safeToSpend: safeToSpendLive } : {}),
        };
      }
    } catch {
      // Fall through to KV snapshot if live Supabase fetch fails
    }
  }

  if (cachedSnapshot && Array.isArray(cachedSnapshot.items)) {
    const items = [];
    for (let i = 0; i < cachedSnapshot.items.length; i += 1) {
      const clean = sanitizeFinanceDailyItem(cachedSnapshot.items[i], i);
      if (clean) items.push(clean);
    }
    const transfers = Array.isArray(cachedSnapshot.transfers)
      ? cachedSnapshot.transfers.map((tr, i) => sanitizeFinanceTransferItem(tr, i)).filter(Boolean)
      : [];
    const totalIncome = Number.isFinite(Number(cachedSnapshot.totalIncome))
      ? Math.max(0, Math.round(Number(cachedSnapshot.totalIncome)))
      : items.filter((it) => it.type === 'income').reduce((acc, it) => acc + it.amount, 0);
    const totalExpense = Number.isFinite(Number(cachedSnapshot.totalExpense))
      ? Math.max(0, Math.round(Number(cachedSnapshot.totalExpense)))
      : items.filter((it) => it.type === 'expense').reduce((acc, it) => acc + it.amount, 0);
    const safeToSpendKv =
      latestBalance !== null && safeIso === clockTodayIso
        ? computeSafeToSpendWorker({
            todayIso: safeIso,
            totalBalance: latestBalance,
            todayExpense: totalExpense,
            unpaidBillsTotal,
            config: budgetConfig,
          })
        : null;
    return {
      source: 'kv_snapshot',
      dateIso: safeIso,
      totalIncome,
      totalExpense,
      netFlow: totalIncome - totalExpense,
      totalBalance: latestBalance,
      items,
      transfers,
      updatedAt: cachedSnapshot.updatedAt || '',
      ...(safeToSpendKv ? { safeToSpend: safeToSpendKv } : {}),
    };
  }

  return {
    source: 'unconfigured',
    dateIso: safeIso,
    totalIncome: 0,
    totalExpense: 0,
    netFlow: 0,
    totalBalance: latestBalance,
    items: [],
    transfers: [],
  };
}

export function buildFinanceRecapTelegramHtml({
  dateLabel,
  recap,
  timeLabel = '21:00 WIB',
}) {
  const safeDate = escapeTgHtml(dateLabel);
  const safeTime = escapeTgHtml(timeLabel);
  const linkLine = formatTelegramLink(
    'https://lar-finance.wahidityagilar6.workers.dev',
    'Buka Lar Finance'
  );

  if (!recap || recap.source === 'unconfigured') {
    return [
      `<b>Lar Finance · Detail Transaksi Harian</b>`,
      `<i>${safeDate} · ${safeTime}</i>`,
      '',
      `<blockquote>Data transaksi harian belum tersinkron ke bot untuk tanggal ini.</blockquote>`,
      '<i>Buka Ditya Hub sekali hari ini agar snapshot otomatis tersimpan, atau pasang secret <code>SUPABASE_URL</code> dan <code>SUPABASE_SERVICE_ROLE_KEY</code> di Cloudflare Worker agar bot membaca langsung dari Supabase 24/7.</i>',
      '',
      linkLine,
    ].join('\n');
  }

  const items = Array.isArray(recap.items) ? recap.items : [];
  const totalIncome = Number(recap.totalIncome || 0);
  const totalExpense = Number(recap.totalExpense || 0);
  const netFlow = totalIncome - totalExpense;
  const netSign = netFlow > 0 ? '+' : netFlow < 0 ? '-' : '';
  const netFormatted = `${netSign}${formatRupiahWorker(netFlow)}`;

  const summaryLines = [
    `<b>Pemasukan:</b> <code>+${formatRupiahWorker(totalIncome)}</code>`,
    `<b>Pengeluaran:</b> <code>-${formatRupiahWorker(totalExpense)}</code>`,
    `<b>Arus Kas Bersih:</b> <code>${netFormatted}</code>`,
    `<b>Total Transaksi:</b> <code>${items.length} transaksi</code>`,
  ];
  if (typeof recap.totalBalance === 'number' && Number.isFinite(recap.totalBalance)) {
    summaryLines.push(`<b>Estimasi Saldo:</b> <code>${formatRupiahWorker(recap.totalBalance)}</code>`);
  }
  if (recap.safeToSpend && typeof recap.safeToSpend.dailyAllowance === 'number') {
    const sts = recap.safeToSpend;
    const remLabel =
      sts.remainingToday < 0
        ? `Lebih ${formatRupiahWorker(Math.abs(sts.remainingToday))}`
        : `Sisa ${formatRupiahWorker(sts.remainingToday)}`;
    summaryLines.push(
      `<b>Jatah Aman Hari Ini:</b> <code>${remLabel}</code> <i>(dari ${formatRupiahWorker(sts.dailyAllowance)}/hari · H-${sts.daysRemaining} gajian)</i>`
    );
  }

  const lines = [
    `<b>Lar Finance · Detail Transaksi Harian</b>`,
    `<i>${safeDate} · ${safeTime}</i>`,
    '',
    `<blockquote>${summaryLines.join('\n')}</blockquote>`,
  ];

  const transfers = Array.isArray(recap.transfers) ? recap.transfers : [];

  if (items.length === 0 && transfers.length === 0) {
    lines.push('');
    lines.push('<i>Belum ada transaksi masuk maupun keluar yang tercatat pada tanggal ini.</i>');
  } else {
    const expenses = items.filter((it) => it.type === 'expense');
    const incomes = items.filter((it) => it.type === 'income');
    const maxTotalShown = 15;
    let shownCount = 0;

    const pushGroup = (title, list, sign) => {
      if (list.length === 0 || shownCount >= maxTotalShown) return;
      lines.push('');
      lines.push(`<b>${escapeTgHtml(title)} (${list.length})</b>`);
      for (const tx of list) {
        if (shownCount >= maxTotalShown) break;
        const metaParts = [tx.description, tx.wallet, tx.timeWib].filter(Boolean);
        lines.push(`• <b>${escapeTgHtml(tx.category)}</b>: <code>${sign}${formatRupiahWorker(tx.amount)}</code>`);
        if (metaParts.length > 0) {
          lines.push(`  <i>${escapeTgHtml(metaParts.join(' · '))}</i>`);
        }
        shownCount += 1;
      }
    };

    pushGroup('Rincian Pengeluaran', expenses, '-');
    pushGroup('Rincian Pemasukan', incomes, '+');

    const hiddenCount = items.length - shownCount;
    if (hiddenCount > 0) {
      lines.push('');
      lines.push(`<i>...dan ${hiddenCount} transaksi lainnya tersedia lengkap di Lar Finance.</i>`);
    }

    if (transfers.length > 0) {
      lines.push('');
      lines.push(`<b>Transfer Antar Dompet (${transfers.length})</b>`);
      for (const tr of transfers.slice(0, 6)) {
        const meta = tr.timeWib ? ` · ${tr.timeWib}` : '';
        lines.push(
          `• <b>${escapeTgHtml(tr.fromWallet)} → ${escapeTgHtml(tr.toWallet)}</b>: <code>${formatRupiahWorker(tr.amount)}</code>${meta ? ` <i>${escapeTgHtml(meta)}</i>` : ''}`
        );
      }
    }
  }

  if (recap.source === 'kv_snapshot') {
    const snapTime = formatWibTimeFromIso(recap.updatedAt);
    lines.push('');
    lines.push(
      `<i>Sumber: Snapshot Ditya Hub${snapTime ? ` (sync ${escapeTgHtml(snapTime)})` : ''}</i>`
    );
  }

  lines.push('');
  lines.push(linkLine);
  return lines.join('\n');
}

export async function fetchWeeklyWrappedData(env, endIso, fetchImpl = fetch) {
  const safeEndIso = /^\d{4}-\d{2}-\d{2}$/.test(String(endIso || ''))
    ? String(endIso)
    : getJakartaBriefingClock().todayIso;
  const startIso = addDaysUtcIso(safeEndIso, -6);
  const dates = [];
  for (let i = -6; i <= 0; i += 1) {
    dates.push(addDaysUtcIso(safeEndIso, i));
  }

  // 1. Finance 7-day rollup (Live Supabase REST preferred, KV snapshots fallback)
  let financeSource = 'unconfigured';
  let totalIncome = 0;
  let totalExpense = 0;
  let txCount = 0;
  let latestBalance = null;
  const categoryTotals = new Map();

  if (env?.DITYA_SYNC_KV) {
    try {
      const balRec = await env.DITYA_SYNC_KV.get(FINANCE_DAILY_LATEST_BAL_KV_KEY, 'json');
      if (balRec && typeof balRec.totalBalance === 'number' && Number.isFinite(balRec.totalBalance)) {
        latestBalance = balRec.totalBalance;
      }
    } catch {
      latestBalance = null;
    }
  }

  const auth = await resolveWorkerSupabaseAuth(env, fetchImpl).catch(() => null);
  if (auth) {
    try {
      const { supabaseUrl, apiKey, bearer, userId: userIdFilter } = auth;
      const params = [
        'select=id,amount,transaction_date,categories(name,type)',
        `transaction_date=gte.${encodeURIComponent(startIso)}`,
        `transaction_date=lte.${encodeURIComponent(safeEndIso)}`,
      ];
      if (userIdFilter) params.push(`user_id=eq.${encodeURIComponent(userIdFilter)}`);
      const res = await fetchImpl(`${supabaseUrl}/rest/v1/transactions?${params.join('&')}`, {
        method: 'GET',
        headers: { apikey: apiKey, Authorization: `Bearer ${bearer}`, Accept: 'application/json' },
      });
      if (!res.ok) throw new Error(`rest ${res.status}`);
      const rows = await res.json();
      if (Array.isArray(rows)) {
        financeSource = 'supabase_live';
        for (const row of rows) {
          const amount = Number(row?.amount || 0);
          if (!Number.isFinite(amount) || amount <= 0) continue;
          const catRel = Array.isArray(row?.categories) ? row.categories[0] : row?.categories;
          const type = catRel?.type === 'income' ? 'income' : 'expense';
          txCount += 1;
          if (type === 'income') {
            totalIncome += Math.round(amount);
          } else {
            const rounded = Math.round(amount);
            totalExpense += rounded;
            const catName = String(catRel?.name || '').trim() || 'Lainnya';
            categoryTotals.set(catName, (categoryTotals.get(catName) || 0) + rounded);
          }
        }
      }
    } catch {
      financeSource = 'unconfigured';
    }
  }

  if (financeSource === 'unconfigured' && env?.DITYA_SYNC_KV) {
    let foundAnySnapshot = false;
    for (const dIso of dates) {
      try {
        const snap = await env.DITYA_SYNC_KV.get(`${FINANCE_DAILY_KV_PREFIX}${dIso}`, 'json');
        if (!snap || typeof snap !== 'object') continue;
        foundAnySnapshot = true;
        if (typeof snap.totalBalance === 'number' && Number.isFinite(snap.totalBalance)) {
          latestBalance = snap.totalBalance;
        }
        const snapItems = Array.isArray(snap.items) ? snap.items : [];
        if (snapItems.length > 0) {
          for (const it of snapItems) {
            const amount = Math.round(Number(it?.amount || 0));
            if (!Number.isFinite(amount) || amount <= 0) continue;
            txCount += 1;
            if (it.type === 'income') {
              totalIncome += amount;
            } else {
              totalExpense += amount;
              const catName = String(it?.category || '').trim() || 'Lainnya';
              categoryTotals.set(catName, (categoryTotals.get(catName) || 0) + amount);
            }
          }
        } else {
          totalIncome += Math.max(0, Math.round(Number(snap.totalIncome || 0)));
          totalExpense += Math.max(0, Math.round(Number(snap.totalExpense || 0)));
        }
      } catch {
        // Ignore single day snapshot read failure
      }
    }
    if (foundAnySnapshot) {
      financeSource = 'kv_snapshot';
    }
  }

  let topExpenseCategory = null;
  for (const [name, amount] of categoryTotals.entries()) {
    if (!topExpenseCategory || amount > topExpenseCategory.amount) {
      topExpenseCategory = { name, amount };
    }
  }

  // 2. Productivity 7-day rollup
  let prodTotalChecks = 0;
  let prodActiveDays = 0;
  let prodTopHabit = null;
  if (env?.DITYA_SYNC_KV) {
    try {
      const prodRaw = await env.DITYA_SYNC_KV.get(PRODUCTIVITY_KV_KEY, 'json');
      const habits = Array.isArray(prodRaw?.habits)
        ? prodRaw.habits
        : DEFAULT_PRODUCTIVITY_HABITS_WORKER;
      const habitTitleById = new Map(habits.map((h) => [String(h.id), String(h.title || h.id)]));
      const completions =
        prodRaw && typeof prodRaw.completions === 'object' ? prodRaw.completions : {};
      const habitCounts = new Map();
      for (const dIso of dates) {
        const list = Array.isArray(completions[dIso]) ? completions[dIso] : [];
        if (list.length > 0) prodActiveDays += 1;
        for (const hId of list) {
          const key = String(hId);
          prodTotalChecks += 1;
          habitCounts.set(key, (habitCounts.get(key) || 0) + 1);
        }
      }
      for (const [hId, count] of habitCounts.entries()) {
        if (!prodTopHabit || count > prodTopHabit.count) {
          prodTopHabit = {
            title: habitTitleById.get(hId) || hId,
            count,
          };
        }
      }
    } catch {
      // Leave productivity zeros if unreadable
    }
  }

  // 3. AlQuran Wirid 7-day rollup (7 * 3 = 21 target checks)
  let quranDone = 0;
  let quranActiveDays = 0;
  const quranTarget = 21;
  if (env?.DITYA_SYNC_KV) {
    try {
      const quranState = await env.DITYA_SYNC_KV.get(KV_KEY, 'json');
      const checks = quranState && typeof quranState.checks === 'object' ? quranState.checks : {};
      for (const dIso of dates) {
        const day = checks[dIso];
        if (!day || typeof day !== 'object') continue;
        let dayCount = 0;
        for (const rId of VALID_ROUTINES) {
          if (day[rId]) dayCount += 1;
        }
        quranDone += dayCount;
        if (dayCount > 0) quranActiveDays += 1;
      }
    } catch {
      // Leave quran zeros if unreadable
    }
  }

  return {
    startIso,
    endIso: safeEndIso,
    finance: {
      source: financeSource,
      totalIncome,
      totalExpense,
      netFlow: totalIncome - totalExpense,
      txCount,
      topExpenseCategory,
      latestBalance,
    },
    productivity: {
      totalChecks: prodTotalChecks,
      activeDays: prodActiveDays,
      topHabit: prodTopHabit,
    },
    quran: {
      done: quranDone,
      target: quranTarget,
      percent: Math.round((quranDone / quranTarget) * 100),
      activeDays: quranActiveDays,
    },
  };
}

export function buildWeeklyWrappedTelegramHtml({ startIso, endIso, data }) {
  const safeRange = `${escapeTgHtml(formatShortWibDate(startIso))} s/d ${escapeTgHtml(
    formatShortWibDate(endIso)
  )}`;
  const fin = data?.finance || {};
  const prod = data?.productivity || {};
  const quran = data?.quran || {};

  const lines = [
    `<b>Ditya Hub · Sunday Wrapped (Rapor 7 Hari)</b>`,
    `<i>${safeRange}</i>`,
  ];

  // Finance Block
  lines.push('');
  if (fin.source === 'unconfigured') {
    lines.push(
      `<blockquote><b>Keuangan (Lar Finance)</b>\n<i>Belum ada snapshot transaksi minggu ini. Buka Ditya Hub atau pasang secret Supabase agar rekap 7 hari terisi otomatis.</i></blockquote>`
    );
  } else {
    const net = Number(fin.netFlow || 0);
    const netSign = net > 0 ? '+' : net < 0 ? '-' : '';
    const finRows = [
      `<b>Keuangan (Lar Finance)</b>`,
      `• Pemasukan: <code>+${formatRupiahWorker(fin.totalIncome)}</code>`,
      `• Pengeluaran: <code>-${formatRupiahWorker(fin.totalExpense)}</code>`,
      `• Arus Kas Bersih: <code>${netSign}${formatRupiahWorker(net)}</code>`,
    ];
    if (fin.txCount > 0) {
      finRows.push(`• Volume: <code>${fin.txCount} transaksi</code>`);
    }
    if (fin.topExpenseCategory) {
      finRows.push(
        `• Pengeluaran Terbesar: <b>${escapeTgHtml(fin.topExpenseCategory.name)}</b> (<code>${formatRupiahWorker(fin.topExpenseCategory.amount)}</code>)`
      );
    }
    if (typeof fin.latestBalance === 'number' && Number.isFinite(fin.latestBalance)) {
      finRows.push(`• Estimasi Saldo: <code>${formatRupiahWorker(fin.latestBalance)}</code>`);
    }
    lines.push(`<blockquote>${finRows.join('\n')}</blockquote>`);
  }

  // Productivity & Wirid Block
  const habitRows = [
    `<b>Produktivitas &amp; Wirid Harian</b>`,
    `• Checklist Selesai: <code>${prod.totalChecks || 0} aktivitas</code> (${prod.activeDays || 0}/7 hari aktif)`,
  ];
  if (prod.topHabit) {
    habitRows.push(
      `• Kebiasaan Konsisten: <b>${escapeTgHtml(prod.topHabit.title)}</b> (${prod.topHabit.count}x)`
    );
  }
  habitRows.push(
    `• Wirid Quran: <code>${quran.done || 0}/${quran.target || 21}</code> (<b>${quran.percent || 0}%</b> · ${quran.activeDays || 0}/7 hari)`
  );
  lines.push('');
  lines.push(`<blockquote>${habitRows.join('\n')}</blockquote>`);

  lines.push('');
  lines.push(
    '<i>Evaluasi singkat malam ini, lalu masuk minggu baru dengan ritme lebih rapi dan fokus modal usaha.</i>'
  );
  lines.push(
    `${formatTelegramLink('https://ditya-hub.wahidityagilar6.workers.dev', 'Buka Ditya Hub')} · ${formatTelegramLink('https://lar-finance.wahidityagilar6.workers.dev', 'Lar Finance')}`
  );
  return lines.join('\n');
}

async function buildPayloadForNotificationItem(
  item,
  todayLabel,
  quranToday,
  fetchImpl = fetch,
  env = null
) {
  if (item.type === 'finance_recap') {
    const recap = await fetchDailyFinanceRecap(env, item.focusIso, fetchImpl);
    return buildFinanceRecapTelegramHtml({
      dateLabel: todayLabel,
      recap,
      timeLabel: '21:00 WIB',
    });
  }

  if (item.type === 'weekly_wrapped') {
    const data = await fetchWeeklyWrappedData(env, item.focusIso, fetchImpl);
    return buildWeeklyWrappedTelegramHtml({
      startIso: data.startIso,
      endIso: data.endIso,
      data,
    });
  }

  let teammates = null;
  let weather = null;

  if (item.type === 'pre_depart') {
    teammates = findTeammatesForShift(item.focusIso, item.shiftCode);
    const times = getShiftStartEndTimes(item.shiftCode);
    if (times) {
      weather = await fetchWeatherAtSlots(
        [{ label: 'Jam Berangkat', key: `${item.focusIso}T${times.departHour}:00` }],
        fetchImpl
      );
    }
  } else if (item.type === 'pre_return') {
    const times = getShiftStartEndTimes(item.shiftCode);
    if (times) {
      const returnIso =
        item.shiftCode === '3' ? addDaysUtcIso(item.focusIso, 1) : item.focusIso;
      weather = await fetchWeatherAtSlots(
        [{ label: 'Jam Pulang', key: `${returnIso}T${times.returnHour}:00` }],
        fetchImpl
      );
    }
  }

  return buildScheduledTelegramMessage({
    type: item.type,
    todayLabel,
    shiftCode: item.shiftCode,
    teammates,
    weather,
    quranToday,
  });
}

export async function runScheduledTelegramChecks(env, nowMs = Date.now(), fetchImpl = fetch) {
  const token = env?.TELEGRAM_BOT_TOKEN;
  const chatId = env?.TELEGRAM_CHAT_ID;
  const hasTelegram = Boolean(token && chatId);

  const clock = getJakartaBriefingClock(nowMs);
  const todayCode = resolveOwnerShiftFromRosterOrCycle(clock.todayIso);
  const yesterdayCode = resolveOwnerShiftFromRosterOrCycle(clock.yesterdayIso);
  const quranToday = await readTodayQuranRecord(env, clock.todayIso);

  const dueItems = determineDueTelegramNotifications({
    todayIso: clock.todayIso,
    yesterdayIso: clock.yesterdayIso,
    hourWib: clock.hourWib,
    minuteWib: clock.minuteWib,
    todayCode,
    yesterdayCode,
    quranToday,
  });

  const bucketHhmm = `${String(clock.hourWib).padStart(2, '0')}${clock.minuteWib < 30 ? '00' : '30'}`;
  let sentCount = 0;

  const describeScheduledAlert = (item) => {
    switch (item.type) {
      case 'daily_status':
        return { title: `Briefing Harian (${clock.todayLabel})`, body: `Shift hari ini: ${describeBriefingShift(item.shiftCode)}.`, targetPath: '/#home' };
      case 'pre_depart':
        return { title: 'Persiapan Berangkat Kerja', body: `Shift ${describeBriefingShift(item.shiftCode)} segera dimulai.`, targetPath: '/#schedule' };
      case 'pre_return':
        return { title: 'Persiapan Pulang Kerja', body: `Cek kondisi cuaca rute pulang setelah shift ${item.shiftCode}.`, targetPath: '/#schedule' };
      case 'quran_morning':
        return { title: "Wirid Pagi: Al-Waqi'ah", body: 'Sempatkan membaca Surat Al-Waqi\'ah sebelum beraktivitas.', targetPath: '/#quran' };
      case 'quran_night':
        return { title: 'Wirid Malam: Al-Mulk & Al-Baqarah', body: 'Waktunya wirid malam sebelum beristirahat.', targetPath: '/#quran' };
      case 'finance_recap':
        return { title: 'Rekap Keuangan Harian (21:00 WIB)', body: 'Tinjau pemasukan dan pengeluaran hari ini di Lar Finance.', targetPath: '/#finance' };
      case 'weekly_wrapped':
        return { title: 'Sunday Wrapped (Rapor 7 Hari)', body: 'Rangkuman keuangan, produktivitas, dan wirid minggu ini siap dilihat.', targetPath: '/#home' };
      default:
        return { title: 'Pengingat Ditya Hub', body: `Jadwal ${item.type} pukul ${clock.hhmm} WIB.`, targetPath: '/#home' };
    }
  };

  for (const item of dueItems) {
    const rtInfo = describeScheduledAlert(item);
    await appendRealtimeFeedEvent(
      env,
      {
        id: `sched:${clock.todayIso}:${bucketHhmm}:${item.type}`,
        category: item.type.startsWith('quran') ? 'quran' : item.type.startsWith('finance') ? 'finance' : 'schedule',
        priority: 'high',
        title: rtInfo.title,
        body: rtInfo.body,
        targetPath: rtInfo.targetPath,
      },
      nowMs
    );

    if (!hasTelegram) continue;
    const dedupKey = `${TG_DEDUP_KV_PREFIX}${clock.todayIso}_${bucketHhmm}_${item.type}`;
    if (env?.DITYA_SYNC_KV) {
      const alreadySent = await env.DITYA_SYNC_KV.get(dedupKey);
      if (alreadySent) continue;
    }

    const text = await buildPayloadForNotificationItem(
      item,
      clock.todayLabel,
      quranToday,
      fetchImpl,
      env
    );
    const replyMarkup = getInlineMarkupForScheduledType(item.type, quranToday, {
      dateIso: item.focusIso,
    });
    const sendRes = await postTelegramText(token, chatId, text, fetchImpl, replyMarkup);
    if (sendRes.ok) {
      sentCount += 1;
      if (env?.DITYA_SYNC_KV) {
        await env.DITYA_SYNC_KV.put(dedupKey, '1', { expirationTtl: 86400 });
      }
    }
  }

  // Calendar pinned agenda reminders: H-1 evening (20:00 WIB) & Hari-H morning (05:00 WIB)
  const agendaWindowKind =
    clock.hourWib === 20 && clock.minuteWib < 30
      ? 'h1'
      : clock.hourWib === 5 && clock.minuteWib < 30
      ? 'today'
      : null;

  if (agendaWindowKind && env?.DITYA_SYNC_KV) {
    const agendaDedupKey = `${TG_DEDUP_KV_PREFIX}${clock.todayIso}_${bucketHhmm}_agenda_${agendaWindowKind}`;
    const alreadySentAgenda = hasTelegram ? await env.DITYA_SYNC_KV.get(agendaDedupKey) : null;
    const targetIso = agendaWindowKind === 'h1' ? clock.tomorrowIso : clock.todayIso;
    const targetLabel = agendaWindowKind === 'h1' ? clock.tomorrowLabel : clock.todayLabel;
    const targetShiftCode = resolveOwnerShiftFromRosterOrCycle(targetIso);
    const rawAgendas = await env.DITYA_SYNC_KV.get(AGENDAS_KV_KEY, 'json');
    const dueAgendas = normalizeStoredAgendas(rawAgendas, clock.todayIso).filter(
      (item) => item.notifyTelegram !== false && item.dateIso === targetIso
    );
    if (dueAgendas.length > 0) {
      await appendRealtimeFeedEvent(
        env,
        {
          id: `sched:${clock.todayIso}:${bucketHhmm}:agenda_${agendaWindowKind}`,
          category: 'agenda',
          priority: 'high',
          title: agendaWindowKind === 'h1' ? `Agenda Besok (${targetLabel})` : `Agenda Hari Ini (${targetLabel})`,
          body: dueAgendas.map((a) => a.title).join(', '),
          targetPath: '/#schedule',
        },
        nowMs
      );
      if (hasTelegram && !alreadySentAgenda) {
        const agendaHtml = buildAgendaTelegramReminderHtml({
          kind: agendaWindowKind,
          dateLabel: targetLabel,
          shiftCode: targetShiftCode,
          agendas: dueAgendas,
        });
        const agendaSendRes = await postTelegramText(token, chatId, agendaHtml, fetchImpl);
        if (agendaSendRes.ok) {
          sentCount += 1;
          await env.DITYA_SYNC_KV.put(agendaDedupKey, '1', { expirationTtl: 86400 });
        }
      }
    }
  }

  // 07:00 WIB Bill Sentinel: notify unpaid bills due within 3 days (or overdue)
  if (clock.hourWib === 7 && clock.minuteWib < 30 && env?.DITYA_SYNC_KV) {
    const billsDedupKey = `${TG_DEDUP_KV_PREFIX}${clock.todayIso}_0700_bills_due`;
    const alreadySentBills = hasTelegram ? await env.DITYA_SYNC_KV.get(billsDedupKey) : null;
    const billsRes = await fetchFinanceBillsForWorker(env, clock.todayIso, fetchImpl);
    const dueSoonBills = billsRes.bills.filter((b) => !b.isPaid && b.daysUntilDue <= 3);
    if (dueSoonBills.length > 0) {
      const dueTotal = dueSoonBills.reduce((acc, b) => acc + b.amount, 0);
      await appendRealtimeFeedEvent(
        env,
        {
          id: `sched:${clock.todayIso}:0700:bills_due`,
          category: 'finance',
          priority: 'high',
          title: `Tagihan Jatuh Tempo (${dueSoonBills.length})`,
          body: `Total ${formatRupiahWorker(dueTotal)}: ${dueSoonBills.map((b) => b.name).join(', ')}.`,
          targetPath: '/#finance',
        },
        nowMs
      );
      if (hasTelegram && !alreadySentBills) {
        const billsHtml = buildBillsTelegramHtml({
          dateLabel: clock.todayLabel,
          bills: dueSoonBills,
          unpaidTotal: dueTotal,
          heading: 'Pengingat Tagihan Jatuh Tempo',
        });
        const billsSendRes = await postTelegramText(
          token,
          chatId,
          billsHtml,
          fetchImpl,
          buildBillsInlineKeyboard(dueSoonBills)
        );
        if (billsSendRes.ok) {
          sentCount += 1;
          await env.DITYA_SYNC_KV.put(billsDedupKey, '1', { expirationTtl: 86400 });
        }
      }
    }
  }

  if (!hasTelegram) {
    return { sentCount: 0, skipped: 'secrets_missing' };
  }

  return { sentCount, dueCount: dueItems.length, hhmm: clock.hhmm };
}

async function sendTelegramBriefing(env, requestedType = 'auto', fetchImpl = fetch) {
  const token = env?.TELEGRAM_BOT_TOKEN;
  const chatId = env?.TELEGRAM_CHAT_ID;
  if (!token || !chatId) {
    return {
      ok: false,
      status: 503,
      error: 'Secret TELEGRAM_BOT_TOKEN atau TELEGRAM_CHAT_ID belum dikonfigurasi di Cloudflare.',
    };
  }

  const clock = getJakartaBriefingClock();
  const todayCode = resolveOwnerShiftFromRosterOrCycle(clock.todayIso);
  const tomorrowCode = resolveOwnerShiftFromRosterOrCycle(clock.tomorrowIso);
  const quranToday = await readTodayQuranRecord(env, clock.todayIso);

  const explicitTypes = new Set([
    'daily_status',
    'pre_depart',
    'pre_return',
    'quran_morning',
    'quran_night',
    'finance_daily',
    'finance_recap',
    'weekly_wrapped',
  ]);

  if (explicitTypes.has(requestedType)) {
    const targetShift =
      requestedType === 'pre_depart' || requestedType === 'pre_return'
        ? todayCode === 'OFF'
          ? '2'
          : todayCode
        : todayCode;
    const text = await buildPayloadForNotificationItem(
      { type: requestedType, shiftCode: targetShift, focusIso: clock.todayIso },
      clock.todayLabel,
      quranToday,
      fetchImpl,
      env
    );
    const explicitMarkup = getInlineMarkupForScheduledType(requestedType, quranToday, {
      dateIso: clock.todayIso,
    });
    const res = await postTelegramText(token, chatId, text, fetchImpl, explicitMarkup);
    if (!res.ok) return res;
    return { ok: true, status: 200, mode: requestedType, preview: text };
  }

  const mode =
    requestedType === 'morning' || requestedType === 'evening'
      ? requestedType
      : clock.hourWib >= 15
      ? 'evening'
      : 'morning';

  const focusIso = mode === 'evening' ? clock.tomorrowIso : clock.todayIso;
  const focusCode = mode === 'evening' ? tomorrowCode : todayCode;

  let quranDoneCount = 0;
  for (const rId of VALID_ROUTINES) {
    if (quranToday[rId]) quranDoneCount += 1;
  }

  const weather = await fetchPilangsariBriefingWeather(focusIso, focusCode, fetchImpl);
  let text = buildTelegramBriefingText({
    mode,
    todayLabel: clock.todayLabel,
    tomorrowLabel: clock.tomorrowLabel,
    todayCode,
    tomorrowCode,
    weather,
    quranDoneCount,
  });

  if (focusCode === '1' || focusCode === '2' || focusCode === '3') {
    const teammates = findTeammatesForShift(focusIso, focusCode);
    const extraLines = [text];
    appendTeamSummaryLines(extraLines, focusCode, teammates);
    text = extraLines.join('\n');
  }

  const panelMarkup = buildTelegramInlineKeyboard('control_panel');
  const res = await postTelegramText(token, chatId, text, fetchImpl, panelMarkup);
  if (!res.ok) return res;
  return {
    ok: true,
    status: 200,
    mode,
    preview: text,
  };
}

export async function handleTelegramBriefingRequest(request, env, fetchImpl = fetch) {
  const origin = request.headers.get('Origin') || '';
  if (origin && !isOriginAllowed(origin)) {
    return jsonResponse({ error: 'Origin not allowed' }, 403, request);
  }

  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: buildCorsHeaders(request),
    });
  }

  if (request.method === 'GET') {
    return jsonResponse(
      {
        configured: Boolean(env?.TELEGRAM_BOT_TOKEN && env?.TELEGRAM_CHAT_ID),
        schedules: [
          '05:00 WIB: Status Shift / OFF hari ini',
          '1,5 jam sebelum masuk (kecuali OFF): Jadwal, rekan se-shift & cuaca berangkat',
          '1 jam sebelum pulang (kecuali OFF): Pengingat pulang & cuaca pulang',
          '06:00 & 20:30 WIB: Pengingat AlQuran PWA (Al-Waqiah, Al-Mulk, Al-Baqarah 284-286)',
          '20:30 WIB: Pengingat catat transaksi harian Lar Finance',
          '21:00 WIB: Detail transaksi harian Lar Finance (pemasukan, pengeluaran & rincian item)',
          'Minggu 20:00 WIB: Sunday Wrapped (rapor 7 hari keuangan, produktivitas & wirid)',
        ],
      },
      200,
      request
    );
  }

  if (request.method === 'POST') {
    let body = {};
    try {
      body = await request.json();
    } catch {
      body = {};
    }
    const requested = typeof body?.type === 'string' ? body.type : body?.mode;
    const result = await sendTelegramBriefing(env, requested || 'auto', fetchImpl);
    if (!result.ok) {
      return jsonResponse({ error: result.error }, result.status || 500, request);
    }
    return jsonResponse(
      { ok: true, mode: result.mode, preview: result.preview },
      200,
      request
    );
  }

  return jsonResponse({ error: 'Method not allowed' }, 405, request);
}

export async function handleHandoffRequest(request, env) {
  const origin = request.headers.get('Origin') || '';
  if (origin && !isOriginAllowed(origin)) {
    return jsonResponse({ error: 'Origin not allowed' }, 403, request);
  }

  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: buildCorsHeaders(request),
    });
  }

  if (!env || !env.DITYA_SYNC_KV) {
    return jsonResponse({ error: 'KV namespace DITYA_SYNC_KV is not bound' }, 500, request);
  }

  const rawStored = await env.DITYA_SYNC_KV.get(HANDOFF_KV_KEY, 'json');
  const currentItems = Array.isArray(rawStored)
    ? rawStored.filter((item) => item && typeof item.id === 'string' && typeof item.url === 'string')
    : [];

  if (request.method === 'GET') {
    return jsonResponse({ items: currentItems }, 200, request);
  }

  if (request.method === 'POST') {
    let body;
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ error: 'Invalid JSON body' }, 400, request);
    }

    const rawUrl = typeof body?.url === 'string' ? body.url.trim() : '';
    if (!/^https?:\/\/[^\s]+$/i.test(rawUrl)) {
      return jsonResponse({ error: 'URL harus diawali http:// atau https://' }, 400, request);
    }

    let fallbackHost = 'Tautan';
    try {
      fallbackHost = new URL(rawUrl).hostname.replace(/^www\./, '') || 'Tautan';
    } catch {
      fallbackHost = 'Tautan';
    }

    const title =
      typeof body?.title === 'string' && body.title.trim()
        ? body.title.trim().slice(0, 80)
        : fallbackHost.slice(0, 80);
    const note = typeof body?.note === 'string' ? body.note.trim().slice(0, 140) : '';
    const fromDevice = body?.fromDevice === 'Laptop' ? 'Laptop' : 'HP';

    const newItem = {
      id: `ho_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      url: rawUrl.slice(0, 600),
      title,
      note,
      fromDevice,
      status: 'unread',
      createdAt: new Date().toISOString(),
    };

    const nextItems = [newItem, ...currentItems].slice(0, MAX_HANDOFF_ITEMS);
    await env.DITYA_SYNC_KV.put(HANDOFF_KV_KEY, JSON.stringify(nextItems));
    await appendRealtimeFeedEvent(env, {
      id: `handoff:${newItem.id}`,
      category: 'handoff',
      priority: 'high',
      title: `Handoff Baru: ${newItem.title}`,
      body: newItem.note || `Tautan dari ${newItem.fromDevice}: ${newItem.url}`,
      targetPath: '/#tools',
    });
    return jsonResponse({ item: newItem, items: nextItems }, 201, request);
  }

  if (request.method === 'PATCH') {
    let body;
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ error: 'Invalid JSON body' }, 400, request);
    }

    const targetId = typeof body?.id === 'string' ? body.id : '';
    const nextStatus = body?.status === 'done' ? 'done' : body?.status === 'unread' ? 'unread' : null;
    if (!targetId || !nextStatus) {
      return jsonResponse({ error: 'Parameter id dan status wajib valid' }, 400, request);
    }

    const nextItems = currentItems.map((item) =>
      item.id === targetId ? { ...item, status: nextStatus } : item
    );
    await env.DITYA_SYNC_KV.put(HANDOFF_KV_KEY, JSON.stringify(nextItems));
    return jsonResponse({ items: nextItems }, 200, request);
  }

  if (request.method === 'DELETE') {
    const url = new URL(request.url);
    const clearDone = url.searchParams.get('done') === '1';
    const targetId = url.searchParams.get('id') || '';

    const nextItems = clearDone
      ? currentItems.filter((item) => item.status !== 'done')
      : currentItems.filter((item) => item.id !== targetId);

    await env.DITYA_SYNC_KV.put(HANDOFF_KV_KEY, JSON.stringify(nextItems));
    return jsonResponse({ items: nextItems }, 200, request);
  }

  return jsonResponse({ error: 'Method not allowed' }, 405, request);
}

async function pingUptimeTarget(target, env, fetchImpl = fetch) {
  const startMs = Date.now();
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeoutId = controller
    ? setTimeout(() => controller.abort(), 8000)
    : null;

  try {
    let res;
    if (
      fetchImpl === fetch &&
      target.url.startsWith('https://ditya-hub.wahidityagilar6.workers.dev') &&
      env?.ASSETS &&
      typeof env.ASSETS.fetch === 'function'
    ) {
      res = await env.ASSETS.fetch(new Request(target.url));
    } else if (
      fetchImpl === fetch &&
      target.url.startsWith('https://lar-finance.wahidityagilar6.workers.dev') &&
      env?.LAR_FINANCE_SVC &&
      typeof env.LAR_FINANCE_SVC.fetch === 'function'
    ) {
      res = await env.LAR_FINANCE_SVC.fetch(new Request(target.url));
    } else if (
      fetchImpl === fetch &&
      target.url.startsWith('https://alquranpwa.wahidityagilar6.workers.dev') &&
      env?.QURAN_PWA_SVC &&
      typeof env.QURAN_PWA_SVC.fetch === 'function'
    ) {
      res = await env.QURAN_PWA_SVC.fetch(new Request(target.url));
    } else {
      res = await fetchImpl(target.url, {
        method: 'GET',
        redirect: 'follow',
        headers: { 'User-Agent': 'DityaHubMonitor/1.0' },
        ...(controller ? { signal: controller.signal } : {}),
      });
    }
    const elapsedMs = Math.max(1, Date.now() - startMs);
    const ok = res.status >= 200 && res.status < 400;
    return {
      t: new Date().toISOString(),
      ok,
      status: res.status,
      ms: elapsedMs,
      error: ok ? '' : `HTTP ${res.status}`,
    };
  } catch (err) {
    const elapsedMs = Math.max(1, Date.now() - startMs);
    return {
      t: new Date().toISOString(),
      ok: false,
      status: 0,
      ms: elapsedMs,
      error: err instanceof Error ? err.message.slice(0, 80) : 'Timeout / Jaringan gagal',
    };
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
}

function summarizeUptimeItems(targets, historyMap) {
  return targets.map((target) => {
    const samples = Array.isArray(historyMap?.[target.id]) ? historyMap[target.id] : [];
    const latest = samples.length > 0 ? samples[samples.length - 1] : null;
    const upCount = samples.filter((s) => s && s.ok).length;
    const uptimePct =
      samples.length > 0 ? Math.round((upCount / samples.length) * 1000) / 10 : null;
    const okSamples = samples.filter((s) => s && s.ok && Number.isFinite(s.ms));
    const avgMs =
      okSamples.length > 0
        ? Math.round(okSamples.reduce((acc, s) => acc + Number(s.ms), 0) / okSamples.length)
        : null;

    return {
      ...target,
      latest,
      uptimePct,
      avgMs,
      samples,
    };
  });
}

export async function runUptimeChecks(
  env,
  options = { sendAlerts: true },
  fetchImpl = fetch
) {
  if (!env || !env.DITYA_SYNC_KV) {
    return { checkedAt: new Date().toISOString(), items: [] };
  }

  const storedTargets = await env.DITYA_SYNC_KV.get(UPTIME_TARGETS_KV_KEY, 'json');
  const targets =
    Array.isArray(storedTargets) &&
    storedTargets.length > 0 &&
    storedTargets.every((item) => item && typeof item.id === 'string' && typeof item.url === 'string')
      ? storedTargets
      : DEFAULT_UPTIME_TARGETS;

  const storedHistory = await env.DITYA_SYNC_KV.get(UPTIME_HISTORY_KV_KEY, 'json');
  const historyMap =
    storedHistory && typeof storedHistory === 'object' ? { ...storedHistory } : {};

  const storedAlerts = await env.DITYA_SYNC_KV.get(UPTIME_ALERTS_KV_KEY, 'json');
  const alertsMap =
    storedAlerts && typeof storedAlerts === 'object' ? { ...storedAlerts } : {};
  const prevAlertsJson = JSON.stringify(alertsMap);

  const results = await Promise.all(
    targets.map((target) => pingUptimeTarget(target, env, fetchImpl))
  );

  const nowMs = Date.now();
  const token = env?.TELEGRAM_BOT_TOKEN;
  const chatId = env?.TELEGRAM_CHAT_ID;
  const canAlert = Boolean(options?.sendAlerts && token && chatId);

  for (let i = 0; i < targets.length; i += 1) {
    const target = targets[i];
    const sample = results[i];
    const prevList = Array.isArray(historyMap[target.id]) ? historyMap[target.id] : [];
    historyMap[target.id] = [...prevList, sample].slice(-MAX_UPTIME_SAMPLES);

    const prevAlert = alertsMap[target.id] || { isDown: false, lastAlertAt: 0 };

    if (!sample.ok) {
      const dueForRepeat = nowMs - Number(prevAlert.lastAlertAt || 0) >= UPTIME_ALERT_COOLDOWN_MS;
      const errDetail =
        sample.status > 0 ? `HTTP ${sample.status}` : sample.error || 'Tidak merespons';
      if (options?.sendAlerts && !prevAlert.isDown) {
        await appendRealtimeFeedEvent(
          env,
          {
            id: `uptime:${target.id}:down:${Math.floor(nowMs / 60000)}`,
            category: 'uptime',
            priority: 'high',
            title: `Web Down: ${target.name}`,
            body: `${errDetail} (${sample.ms} ms) pada ${target.url}.`,
            targetPath: '/#tools',
          },
          nowMs
        );
      }
      if (canAlert && (!prevAlert.isDown || dueForRepeat)) {
        const alertMsg = [
          `<b>Ditya Hub · ALERT WEB DOWN: ${escapeTgHtml(target.name)}</b>`,
          '',
          `<blockquote>• <b>URL:</b> ${formatTelegramLink(target.url, target.url)}\n• <b>Status:</b> <code>${escapeTgHtml(errDetail)}</code> (<code>${sample.ms} ms</code>)</blockquote>`,
          '',
          '<i>Segera periksa layanan Cloudflare, Vercel, atau Supabase terkait.</i>',
        ].join('\n');
        await postTelegramText(token, chatId, alertMsg, fetchImpl).catch(() => undefined);
        alertsMap[target.id] = { isDown: true, lastAlertAt: nowMs };
      } else {
        alertsMap[target.id] = {
          isDown: true,
          lastAlertAt: prevAlert.lastAlertAt || nowMs,
        };
      }
    } else {
      if (options?.sendAlerts && prevAlert.isDown) {
        await appendRealtimeFeedEvent(
          env,
          {
            id: `uptime:${target.id}:up:${Math.floor(nowMs / 60000)}`,
            category: 'uptime',
            priority: 'high',
            title: `Web Pulih: ${target.name}`,
            body: `Kembali online (HTTP ${sample.status}, ${sample.ms} ms).`,
            targetPath: '/#tools',
          },
          nowMs
        );
      }
      if (canAlert && prevAlert.isDown) {
        const recoverMsg = [
          `<b>Ditya Hub · WEB PULIH: ${escapeTgHtml(target.name)}</b>`,
          '',
          `<blockquote>• <b>URL:</b> ${formatTelegramLink(target.url, target.url)}\n• <b>Status:</b> Kembali online (<code>HTTP ${sample.status}</code>, <code>${sample.ms} ms</code>)</blockquote>`,
        ].join('\n');
        await postTelegramText(token, chatId, recoverMsg, fetchImpl).catch(() => undefined);
      }
      alertsMap[target.id] = { isDown: false, lastAlertAt: 0 };
    }
  }

  const checkedAt = new Date(nowMs).toISOString();
  await env.DITYA_SYNC_KV.put(UPTIME_HISTORY_KV_KEY, JSON.stringify(historyMap));
  const nextAlertsJson = JSON.stringify(alertsMap);
  if (nextAlertsJson !== prevAlertsJson) {
    await env.DITYA_SYNC_KV.put(UPTIME_ALERTS_KV_KEY, nextAlertsJson);
  }

  return {
    checkedAt,
    items: summarizeUptimeItems(targets, historyMap),
  };
}

export async function handleUptimeRequest(request, env, fetchImpl = fetch) {
  const origin = request.headers.get('Origin') || '';
  if (origin && !isOriginAllowed(origin)) {
    return jsonResponse({ error: 'Origin not allowed' }, 403, request);
  }

  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: buildCorsHeaders(request),
    });
  }

  if (!env || !env.DITYA_SYNC_KV) {
    return jsonResponse({ error: 'KV namespace DITYA_SYNC_KV is not bound' }, 500, request);
  }

  const storedTargets = await env.DITYA_SYNC_KV.get(UPTIME_TARGETS_KV_KEY, 'json');
  const currentTargets =
    Array.isArray(storedTargets) &&
    storedTargets.length > 0 &&
    storedTargets.every((item) => item && typeof item.id === 'string' && typeof item.url === 'string')
      ? storedTargets
      : DEFAULT_UPTIME_TARGETS;

  const storedHistory = await env.DITYA_SYNC_KV.get(UPTIME_HISTORY_KV_KEY, 'json');
  const historyMap =
    storedHistory && typeof storedHistory === 'object' ? { ...storedHistory } : {};

  if (request.method === 'GET') {
    const items = summarizeUptimeItems(currentTargets, historyMap);
    const latestTimes = items
      .map((item) => item.latest?.t)
      .filter((t) => typeof t === 'string')
      .sort();
    return jsonResponse(
      {
        items,
        lastCheckedAt: latestTimes.length > 0 ? latestTimes[latestTimes.length - 1] : '',
      },
      200,
      request
    );
  }

  if (request.method === 'POST') {
    let body = {};
    try {
      body = await request.json();
    } catch {
      body = {};
    }

    if (body?.action === 'check') {
      const checked = await runUptimeChecks(env, { sendAlerts: false }, fetchImpl);
      return jsonResponse(
        { items: checked.items, lastCheckedAt: checked.checkedAt },
        200,
        request
      );
    }

    const name = typeof body?.name === 'string' ? body.name.trim().slice(0, 48) : '';
    const rawUrl = typeof body?.url === 'string' ? body.url.trim() : '';
    if (!name) {
      return jsonResponse({ error: 'Nama website wajib diisi' }, 400, request);
    }
    if (!/^https?:\/\/[^\s]+$/i.test(rawUrl)) {
      return jsonResponse({ error: 'URL harus diawali http:// atau https://' }, 400, request);
    }

    const newTarget = {
      id: `up_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name,
      url: rawUrl.slice(0, 500),
    };

    const nextTargets = [...currentTargets, newTarget].slice(0, MAX_UPTIME_TARGETS);
    const firstPing = await pingUptimeTarget(newTarget, env, fetchImpl);
    historyMap[newTarget.id] = [firstPing];

    await env.DITYA_SYNC_KV.put(UPTIME_TARGETS_KV_KEY, JSON.stringify(nextTargets));
    await env.DITYA_SYNC_KV.put(UPTIME_HISTORY_KV_KEY, JSON.stringify(historyMap));

    return jsonResponse(
      {
        item: { ...newTarget, latest: firstPing },
        items: summarizeUptimeItems(nextTargets, historyMap),
        lastCheckedAt: firstPing.t,
      },
      201,
      request
    );
  }

  if (request.method === 'DELETE') {
    const url = new URL(request.url);
    const targetId = url.searchParams.get('id') || '';
    if (!targetId) {
      return jsonResponse({ error: 'Parameter id wajib diisi' }, 400, request);
    }

    const nextTargets = currentTargets.filter((item) => item.id !== targetId);
    delete historyMap[targetId];

    const storedAlerts = await env.DITYA_SYNC_KV.get(UPTIME_ALERTS_KV_KEY, 'json');
    const alertsMap =
      storedAlerts && typeof storedAlerts === 'object' ? { ...storedAlerts } : {};
    delete alertsMap[targetId];

    await env.DITYA_SYNC_KV.put(UPTIME_TARGETS_KV_KEY, JSON.stringify(nextTargets));
    await env.DITYA_SYNC_KV.put(UPTIME_HISTORY_KV_KEY, JSON.stringify(historyMap));
    await env.DITYA_SYNC_KV.put(UPTIME_ALERTS_KV_KEY, JSON.stringify(alertsMap));

    return jsonResponse(
      { items: summarizeUptimeItems(nextTargets, historyMap) },
      200,
      request
    );
  }

  return jsonResponse({ error: 'Method not allowed' }, 405, request);
}

export const TELEGRAM_BOT_COMMANDS = [
  { command: 'panel', description: 'Buka panel tombol interaktif Ditya Hub' },
  { command: 'hariini', description: 'Shift hari ini, rekan WH-A, cuaca, dan wirid' },
  { command: 'besok', description: 'Shift besok, rekan WH-A, dan prakiraan cuaca' },
  { command: 'jadwal', description: 'Jadwal 7 hari ke depan atau tanggal tertentu (/jadwal 18)' },
  { command: 'cari', description: 'Cari jadwal personel gudang (/cari Ajeng)' },
  { command: 'cuaca', description: 'Cuaca rute Pilangsari menuju PT Nabati hari ini' },
  { command: 'status', description: 'Cek online dan kecepatan 4 web Ditya Hub' },
  { command: 'agenda', description: 'Agenda kalender shift terdekat' },
  { command: 'drop', description: 'Simpan teks cepat ke Ditya Drop (/drop catatan)' },
  { command: 'handoff', description: 'Lempar link ke antrean baca laptop (/handoff https://...)' },
  { command: 'quran', description: 'Progres wirid Al-Waqiah, Al-Mulk, dan Al-Baqarah' },
  { command: 'ceklis', description: 'Centang wirid harian (/ceklis waqiah)' },
  { command: 'sholat', description: 'Jadwal sholat 5 waktu Majalengka hari ini' },
  { command: 'catat', description: 'Catat cepat ke Lar Finance (/catat -25k kopi bca)' },
  { command: 'tagihan', description: 'Daftar tagihan rutin & tombol bayar cepat' },
  { command: 'transaksi', description: 'Detail transaksi harian Lar Finance (/transaksi 24)' },
  { command: 'wrapped', description: 'Rapor mingguan 7 hari (keuangan, produktivitas & wirid)' },
  { command: 'lock', description: 'Kunci paksa semua sesi Ditya Hub dari jarak jauh' },
  { command: 'help', description: 'Tampilkan daftar perintah asisten Ditya Hub' },
];

const PUBLIC_WEBHOOK_URL = 'https://ditya-hub.wahidityagilar6.workers.dev/api/telegram-webhook';

export async function deriveTelegramWebhookSecret(token) {
  const raw = new TextEncoder().encode(`ditya-hub-tg-wh-v1:${String(token || '')}`);
  const digest = await crypto.subtle.digest('SHA-256', raw);
  const hex = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
  return hex.slice(0, 48);
}

export function resolveTelegramDateArg(arg, todayIso) {
  const clean = typeof arg === 'string' ? arg.trim() : '';
  if (!clean) return null;

  if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
    const dt = new Date(`${clean}T12:00:00Z`);
    return Number.isNaN(dt.getTime()) || dt.toISOString().slice(0, 10) !== clean ? null : clean;
  }

  if (/^\d{1,2}$/.test(clean)) {
    const day = Number(clean);
    if (day < 1 || day > 31) return null;
    const candidate = `${todayIso.slice(0, 7)}-${String(day).padStart(2, '0')}`;
    const dt = new Date(`${candidate}T12:00:00Z`);
    return Number.isNaN(dt.getTime()) || dt.toISOString().slice(0, 10) !== candidate ? null : candidate;
  }

  const dmMatch = clean.match(/^(\d{1,2})[-/](\d{1,2})$/);
  if (dmMatch) {
    const day = Number(dmMatch[1]);
    const month = Number(dmMatch[2]);
    if (day < 1 || day > 31 || month < 1 || month > 12) return null;
    const candidate = `${todayIso.slice(0, 4)}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const dt = new Date(`${candidate}T12:00:00Z`);
    return Number.isNaN(dt.getTime()) || dt.toISOString().slice(0, 10) !== candidate ? null : candidate;
  }

  return null;
}

function formatTelegramHelpText() {
  return [
    '<b>Ditya Hub Assistant</b> · <i>@DityaHub_Bot</i>',
    'Pilih perintah langsung dari menu atau ketik:',
    '',
    '<b>Jadwal &amp; Cuaca</b>',
    '<blockquote>• <code>/panel</code> : Panel tombol cepat interaktif\n• <code>/hariini</code> : Shift hari ini, rekan WH-A &amp; cuaca\n• <code>/besok</code> : Shift besok &amp; prakiraan cuaca\n• <code>/jadwal</code> : Ritme 7 hari (atau <code>/jadwal 18</code>)\n• <code>/cari Ajeng</code> : Cari jadwal personel gudang\n• <code>/cuaca</code> : Prakiraan Pilangsari ⇄ PT Nabati\n• <code>/sholat</code> : Jadwal sholat Pilangsari, Majalengka (Kemenag RI)</blockquote>',
    '',
    '<b>Produktivitas &amp; Sync</b>',
    '<blockquote>• <code>/drop catatan</code> : Simpan teks ke AirDrop Pro (tambah <code>#pin</code> / <code>#3d</code>)\n• <b>Kirim Foto / PDF / Excel / Word / ZIP</b> : Langsung masuk ke Ditya AirDrop Pro (maks. 10 MB)\n• <code>/handoff url judul</code> : Lempar link ke laptop\n• <code>/quran</code> : Lihat progres wirid &amp; tombol ceklis cepat\n• <code>/ceklis waqiah</code> : Centang wirid (waqiah / mulk / baqarah / semua)</blockquote>',
    '',
    '<b>Keuangan (Lar Finance)</b>',
    '<blockquote>• <code>/catat -25k kopi bca</code> : Catat cepat pengeluaran/pemasukan (atau ketik langsung <code>-25k ...</code> / <code>+150k ...</code>)\n• <code>/transaksi</code> : Detail transaksi &amp; jatah aman hari ini\n• <code>/tagihan</code> : Daftar tagihan rutin &amp; tombol Sudah Bayar\n• <code>/wrapped</code> : Rapor mingguan 7 hari keuangan, habit &amp; wirid</blockquote>',
    '',
    '<b>Monitor Ekosistem &amp; Keamanan</b>',
    '<blockquote>• <code>/status</code> : Cek online &amp; kecepatan 4 web\n• <code>/agenda</code> : Lihat agenda kalender shift terdekat\n• <code>/lock</code> : Kunci paksa semua sesi Ditya Hub jarak jauh</blockquote>',
    '',
    '<i>Tips: Ketuk tombol interaktif di bawah notifikasi atau kirim URL langsung untuk Handoff.</i>',
    formatTelegramLink('https://ditya-hub.wahidityagilar6.workers.dev', 'Buka Ditya Hub'),
  ].join('\n');
}

function normalizeStoredAgendas(raw, minTodayIso = null) {
  if (!Array.isArray(raw)) return [];
  const cutoffIso = minTodayIso ? addDaysUtcIso(minTodayIso, -90) : null;
  return raw
    .filter(
      (item) =>
        item &&
        typeof item === 'object' &&
        typeof item.id === 'string' &&
        isIsoDate(item.dateIso) &&
        typeof item.title === 'string' &&
        item.title.trim().length > 0 &&
        (!cutoffIso || item.dateIso >= cutoffIso)
    )
    .map((item) => ({
      id: item.id,
      dateIso: item.dateIso,
      title: String(item.title).trim().slice(0, 80),
      category: VALID_AGENDA_CATEGORIES.has(item.category) ? item.category : 'Pribadi',
      note: typeof item.note === 'string' ? item.note.trim().slice(0, 160) : '',
      notifyTelegram: item.notifyTelegram !== false,
      createdAt: typeof item.createdAt === 'string' ? item.createdAt : new Date().toISOString(),
    }))
    .sort((a, b) => a.dateIso.localeCompare(b.dateIso))
    .slice(0, MAX_CALENDAR_AGENDAS);
}

export function buildAgendaTelegramReminderHtml({
  kind,
  dateLabel,
  shiftCode,
  agendas,
}) {
  const safeDate = escapeTgHtml(dateLabel);
  const titleLine =
    kind === 'h1'
      ? '<b>Ditya Hub · Pengingat Agenda Besok (H-1)</b>'
      : '<b>Ditya Hub · Agenda Penting Hari Ini</b>';
  const rows = agendas.map((item) => {
    const notePart = item.note ? ` <i>(${escapeTgHtml(item.note)})</i>` : '';
    return `• <b>[${escapeTgHtml(item.category)}]</b> ${escapeTgHtml(item.title)}${notePart}`;
  });
  return [
    titleLine,
    `<i>${safeDate}</i>`,
    '',
    `<blockquote>${rows.join('\n')}\n\n<b>Jadwal Shift:</b> ${escapeTgHtml(describeBriefingShift(shiftCode))}</blockquote>`,
    '',
    formatTelegramLink('https://ditya-hub.wahidityagilar6.workers.dev/#shift', 'Buka Kalender Shift'),
  ].join('\n');
}

export async function handleAgendasRequest(request, env, nowMs = Date.now()) {
  const origin = request.headers.get('Origin') || '';
  if (origin && !isOriginAllowed(origin)) {
    return jsonResponse({ error: 'Origin not allowed' }, 403, request);
  }

  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: buildCorsHeaders(request),
    });
  }

  if (!env || !env.DITYA_SYNC_KV) {
    return jsonResponse({ error: 'KV namespace DITYA_SYNC_KV is not bound' }, 500, request);
  }

  const clock = getJakartaBriefingClock(nowMs);
  const rawStored = await env.DITYA_SYNC_KV.get(AGENDAS_KV_KEY, 'json');
  const agendas = normalizeStoredAgendas(rawStored, clock.todayIso);

  if (request.method === 'GET') {
    return jsonResponse({ agendas }, 200, request);
  }

  if (request.method === 'POST') {
    let body;
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ error: 'Invalid JSON body' }, 400, request);
    }

    const dateIso = typeof body?.dateIso === 'string' ? body.dateIso.trim() : '';
    const title = typeof body?.title === 'string' ? body.title.trim().slice(0, 80) : '';
    const category = VALID_AGENDA_CATEGORIES.has(body?.category) ? body.category : 'Pribadi';
    const note = typeof body?.note === 'string' ? body.note.trim().slice(0, 160) : '';
    const notifyTelegram = body?.notifyTelegram !== false;

    if (!isIsoDate(dateIso)) {
      return jsonResponse({ error: 'Tanggal agenda (YYYY-MM-DD) tidak valid' }, 400, request);
    }
    if (!title) {
      return jsonResponse({ error: 'Judul agenda wajib diisi' }, 400, request);
    }

    const newItem = {
      id: `ag_${nowMs}_${Math.random().toString(36).slice(2, 7)}`,
      dateIso,
      title,
      category,
      note,
      notifyTelegram,
      createdAt: new Date(nowMs).toISOString(),
    };

    const nextAgendas = normalizeStoredAgendas([newItem, ...agendas], clock.todayIso);
    await env.DITYA_SYNC_KV.put(AGENDAS_KV_KEY, JSON.stringify(nextAgendas));
    await appendRealtimeFeedEvent(
      env,
      {
        id: `agenda:${newItem.id}`,
        category: 'agenda',
        priority: 'high',
        title: `Agenda Baru: ${newItem.title}`,
        body: `${newItem.dateIso}${newItem.note ? ` · ${newItem.note}` : ''}`,
        targetPath: '/#schedule',
      },
      nowMs
    );
    return jsonResponse({ ok: true, item: newItem, agendas: nextAgendas }, 201, request);
  }

  if (request.method === 'DELETE') {
    const reqUrl = new URL(request.url);
    const id = reqUrl.searchParams.get('id') || '';
    if (!id) {
      return jsonResponse({ error: 'ID agenda wajib diisi' }, 400, request);
    }
    const nextAgendas = agendas.filter((item) => item.id !== id);
    await env.DITYA_SYNC_KV.put(AGENDAS_KV_KEY, JSON.stringify(nextAgendas));
    return jsonResponse({ ok: true, agendas: nextAgendas }, 200, request);
  }

  return jsonResponse({ error: 'Method not allowed' }, 405, request);
}

export function sanitizePublicRosterPayload(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;

  const rawDates = Array.isArray(raw.dates) ? raw.dates : [];
  const cleanDatesSet = new Set();
  for (const entry of rawDates) {
    if (typeof entry !== 'string') continue;
    const trimmed = entry.trim();
    if (isIsoDate(trimmed)) cleanDatesSet.add(trimmed);
  }
  const dates = Array.from(cleanDatesSet).sort();
  if (dates.length === 0 || dates.length > 95) return null;

  const rawPeople = Array.isArray(raw.people) ? raw.people : [];
  if (rawPeople.length === 0 || rawPeople.length > 250) return null;

  const labelRaw = typeof raw.label === 'string' ? raw.label.trim().slice(0, 80) : '';
  const label = labelRaw || 'Jadwal WH Linc Group';

  const people = [];
  const seenIds = new Set();
  for (let i = 0; i < rawPeople.length; i += 1) {
    const item = rawPeople[i];
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const name = typeof item.name === 'string' ? item.name.trim().slice(0, 80) : '';
    if (!name) continue;

    let id =
      typeof item.id === 'string' && item.id.trim()
        ? item.id.trim().replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 80)
        : `p-${i + 1}`;
    if (!id) id = `p-${i + 1}`;
    if (seenIds.has(id)) {
      id = `${id.slice(0, 70)}-${i + 1}`;
    }
    seenIds.add(id);

    const noNum = Number.parseInt(String(item.no ?? i + 1), 10);
    const no =
      Number.isFinite(noNum) && noNum >= 1 && noNum <= 999 ? String(noNum) : String(i + 1);
    const position =
      typeof item.position === 'string' && item.position.trim()
        ? item.position.trim().slice(0, 48)
        : 'Staff WH';
    const roleGroup = VALID_PUBLIC_ROLE_GROUPS.has(item.roleGroup) ? item.roleGroup : 'Operator';
    const source = typeof item.source === 'string' ? item.source.trim().slice(0, 60) : '';
    const company = typeof item.company === 'string' ? item.company.trim().slice(0, 60) : '';
    const warehouse = VALID_PUBLIC_WAREHOUSES.has(item.warehouse) ? item.warehouse : 'WH-A';
    const group =
      typeof item.group === 'string' && item.group.trim()
        ? item.group.trim().slice(0, 24)
        : 'Non';

    const rawShifts = item.shifts && typeof item.shifts === 'object' ? item.shifts : {};
    const shifts = {};
    for (const iso of dates) {
      const candidate = typeof rawShifts[iso] === 'string' ? rawShifts[iso].trim().toUpperCase() : '';
      const normalized =
        candidate === 'S1' || candidate === 'SHIFT 1'
          ? '1'
          : candidate === 'S2' || candidate === 'SHIFT 2'
            ? '2'
            : candidate === 'S3' || candidate === 'SHIFT 3'
              ? '3'
              : candidate === 'LIBUR' || candidate === 'L' || candidate === 'CT' || candidate === 'CUTI'
                ? 'OFF'
                : candidate === 'NON SHIFT' || candidate === 'NS' || candidate === 'REGULER'
                  ? 'NON'
                  : candidate === 'SJK' || candidate === '5 JAM'
                    ? '5JK'
                    : candidate;
      if (VALID_PUBLIC_SHIFT_CODES.has(normalized) && normalized) {
        shifts[iso] = normalized;
      }
    }

    people.push({
      id,
      no,
      position,
      roleGroup,
      name,
      source,
      company,
      warehouse,
      group,
      shifts,
    });
  }

  if (people.length === 0) return null;

  const updatedAt =
    typeof raw.updatedAt === 'string' && raw.updatedAt.trim()
      ? raw.updatedAt.trim().slice(0, 40)
      : '';
  const updatedBy =
    typeof raw.updatedBy === 'string' && raw.updatedBy.trim()
      ? raw.updatedBy.trim().slice(0, 80)
      : '';

  return {
    label,
    dates,
    people,
    ...(updatedAt ? { updatedAt } : {}),
    ...(updatedBy ? { updatedBy } : {}),
  };
}

export async function handlePublicRosterRequest(request, env, nowMs = Date.now()) {
  const origin = request.headers.get('Origin') || '';
  if (origin && !isOriginAllowed(origin)) {
    return jsonResponse({ error: 'Origin not allowed' }, 403, request);
  }

  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: buildCorsHeaders(request),
    });
  }

  if (!env || !env.DITYA_SYNC_KV) {
    return jsonResponse({ error: 'KV namespace DITYA_SYNC_KV is not bound' }, 500, request);
  }

  if (request.method === 'GET') {
    const rawStored = await env.DITYA_SYNC_KV.get(PUBLIC_ROSTER_KV_KEY, 'json');
    const dataset = sanitizePublicRosterPayload(rawStored);
    return jsonResponse({ dataset }, 200, request);
  }

  if (request.method === 'POST') {
    let body;
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ error: 'Invalid JSON body' }, 400, request);
    }

    const bearer = extractBearerToken(request);
    let updatedBy = '';
    if (bearer) {
      const attAuth = await authenticateAttendanceRequest(request, env, nowMs);
      if (!attAuth.ok) return attAuth.response;
      updatedBy = String(attAuth.session.officerName || body?.officerName || 'SPV / Leader')
        .trim()
        .slice(0, 80);
    } else {
      const storedLock = await env.DITYA_SYNC_KV.get(PRIVACY_LOCK_KV_KEY, 'json');
      if (storedLock && storedLock.enabled === true) {
        const authorized = await verifyServerPinAuthorization(body?.pin, storedLock);
        if (!authorized) {
          return jsonResponse(
            { error: 'PIN Privasi tidak valid untuk memperbarui Portal Publik.' },
            401,
            request
          );
        }
      }
    }

    const sanitized = sanitizePublicRosterPayload(body?.dataset);
    if (!sanitized) {
      return jsonResponse({ error: 'Format dataset jadwal tidak valid.' }, 400, request);
    }

    const existingRaw = await env.DITYA_SYNC_KV.get(PUBLIC_ROSTER_KV_KEY, 'json').catch(() => null);
    const existingClean = sanitizePublicRosterPayload(existingRaw);
    const nextSig = JSON.stringify({
      label: sanitized.label,
      dates: sanitized.dates,
      people: sanitized.people,
    });
    const prevSig = existingClean
      ? JSON.stringify({
          label: existingClean.label,
          dates: existingClean.dates,
          people: existingClean.people,
        })
      : '';
    if (existingClean && nextSig === prevSig) {
      return jsonResponse({ ok: true, dataset: existingClean, skippedKvWrite: true }, 200, request);
    }

    const saved = {
      ...sanitized,
      updatedAt: new Date(nowMs).toISOString(),
      ...(updatedBy ? { updatedBy } : {}),
    };
    await env.DITYA_SYNC_KV.put(PUBLIC_ROSTER_KV_KEY, JSON.stringify(saved));
    await appendRealtimeFeedEvent(
      env,
      {
        id: `wh_roster:${nowMs}`,
        category: 'wh_roster',
        priority: 'normal',
        title: 'Jadwal WH Diperbarui',
        body: `${saved.label} (${saved.people.length} personel, ${saved.dates.length} hari)${updatedBy ? ` oleh ${updatedBy}` : ''}.`,
        targetPath: '/jadwal-wh',
      },
      nowMs
    );
    return jsonResponse({ ok: true, dataset: saved, skippedKvWrite: false }, 200, request);
  }

  if (request.method === 'DELETE') {
    const body = await request.json().catch(() => ({}));
    const bearer = extractBearerToken(request);
    let updatedBy = '';
    if (bearer) {
      const attAuth = await authenticateAttendanceRequest(request, env, nowMs);
      if (!attAuth.ok) return attAuth.response;
      updatedBy = String(attAuth.session.officerName || body?.officerName || 'SPV / Leader')
        .trim()
        .slice(0, 80);
    } else {
      const storedLock = await env.DITYA_SYNC_KV.get(PRIVACY_LOCK_KV_KEY, 'json');
      if (storedLock && storedLock.enabled === true) {
        const authorized = await verifyServerPinAuthorization(body?.pin, storedLock);
        if (!authorized) {
          return jsonResponse(
            { error: 'PIN Privasi tidak valid untuk mereset Portal Publik.' },
            401,
            request
          );
        }
      }
    }

    if (typeof env.DITYA_SYNC_KV.delete === 'function') {
      await env.DITYA_SYNC_KV.delete(PUBLIC_ROSTER_KV_KEY);
    } else {
      await env.DITYA_SYNC_KV.put(PUBLIC_ROSTER_KV_KEY, JSON.stringify(null));
    }
    await appendRealtimeFeedEvent(
      env,
      {
        id: `wh_roster:reset:${nowMs}`,
        category: 'wh_roster',
        priority: 'normal',
        title: 'Jadwal WH Direset ke Default',
        body: updatedBy
          ? `Portal Jadwal WH dikembalikan ke jadwal bawaan oleh ${updatedBy}.`
          : 'Portal Jadwal WH kembali menggunakan jadwal bawaan terbaru.',
        targetPath: '/jadwal-wh',
      },
      nowMs
    );
    return jsonResponse({ ok: true, dataset: null }, 200, request);
  }

  return jsonResponse({ error: 'Method not allowed' }, 405, request);
}

// =========================================================================
// v55: Public Warehouse Portal SPV/Leader Attendance & TKBM Headcount API
// =========================================================================
function randomHexWorker(byteLength = 16) {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function constantTimeEqualStr(a, b) {
  const sA = String(a || '');
  const sB = String(b || '');
  if (!sA || sA.length !== sB.length) return false;
  let diff = 0;
  for (let i = 0; i < sA.length; i += 1) {
    diff |= sA.charCodeAt(i) ^ sB.charCodeAt(i);
  }
  return diff === 0;
}

function base64UrlEncodeStr(text) {
  const bytes = new TextEncoder().encode(String(text || ''));
  let bin = '';
  for (let i = 0; i < bytes.length; i += 1) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlDecodeStr(b64Url) {
  const norm = String(b64Url || '').replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (norm.length % 4)) % 4;
  const bin = atob(norm + '='.repeat(padLen));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    bytes[i] = bin.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

async function hmacSha256Base64Url(message, secret) {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(String(secret || '')),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(String(message || '')));
  const bytes = new Uint8Array(sig);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 1) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

async function hashAttendancePassword(password, salt) {
  return sha256HexWorker(`${salt}:${password}`);
}

async function signAttendanceSessionToken(payloadObj, secret) {
  const encoded = base64UrlEncodeStr(JSON.stringify(payloadObj));
  const sig = await hmacSha256Base64Url(`v1.${encoded}`, secret);
  return `v1.${encoded}.${sig}`;
}

async function verifyAttendanceSessionToken(rawToken, secret, expectedVersion, nowMs = Date.now()) {
  if (!rawToken || !secret) return null;
  const parts = String(rawToken).trim().split('.');
  if (parts.length !== 3 || parts[0] !== 'v1') return null;
  const expectedSig = await hmacSha256Base64Url(`v1.${parts[1]}`, secret);
  if (!constantTimeEqualStr(parts[2], expectedSig)) return null;
  try {
    const payload = JSON.parse(base64UrlDecodeStr(parts[1]));
    if (!payload || typeof payload !== 'object') return null;
    const role = payload.role === 'master' ? 'master' : 'spv';
    if (role !== 'master' && Number(payload.ver) !== Number(expectedVersion)) return null;
    if (typeof payload.exp !== 'number' || payload.exp <= nowMs) return null;
    return {
      officerName: typeof payload.officerName === 'string' ? payload.officerName.slice(0, 80) : '',
      role,
      ver: Number(payload.ver || 1),
      iat: Number(payload.iat || 0),
      exp: payload.exp,
    };
  } catch {
    return null;
  }
}

export function isAllowedSheetsWebhookUrl(rawUrl) {
  const clean = typeof rawUrl === 'string' ? rawUrl.trim() : '';
  if (!clean) return false;
  try {
    const parsed = new URL(clean);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (host === 'script.google.com') {
      return parsed.pathname.startsWith('/macros/s/');
    }
    if (host === 'script.googleusercontent.com') {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

function maskSheetsWebhookUrl(rawUrl) {
  const clean = typeof rawUrl === 'string' ? rawUrl.trim() : '';
  if (!clean) return '';
  if (clean.length <= 44) return clean;
  return `${clean.slice(0, 36)}...${clean.slice(-8)}`;
}

function resolveMasterAdminCredentials(env) {
  const username = String(env?.WH_MASTER_ADMIN_USER || WH_MASTER_ADMIN_USERNAME).trim();
  const password = String(env?.WH_MASTER_ADMIN_PASSWORD || WH_MASTER_ADMIN_PASSWORD_FALLBACK);
  return { username, password };
}

function isMasterAdminCredentialsMatch(rawUsername, rawPassword, env) {
  const cleanUser = String(rawUsername || '').trim().toLowerCase();
  const cleanPwd = typeof rawPassword === 'string' ? rawPassword : '';
  if (!cleanUser || !cleanPwd) return false;
  const master = resolveMasterAdminCredentials(env);
  if (!constantTimeEqualStr(cleanUser, master.username.toLowerCase())) return false;
  return constantTimeEqualStr(cleanPwd, master.password);
}

async function resolveAttendanceConfig(env) {
  const stored = env?.DITYA_SYNC_KV
    ? await env.DITYA_SYNC_KV.get(WH_ATTENDANCE_CONFIG_KV_KEY, 'json').catch(() => null)
    : null;
  const envPassword = String(env?.WH_ABSEN_PASSWORD || '').trim();
  const envSheetsUrl = String(env?.WH_ABSEN_SHEETS_WEBHOOK_URL || '').trim();
  const envSheetsSecret = String(env?.WH_ABSEN_SHEETS_SECRET || '').trim();
  const master = resolveMasterAdminCredentials(env);

  const hasEnvPassword = Boolean(envPassword);
  const hasKvPassword = Boolean(stored?.passwordHash && stored?.passwordSalt);
  const configured = hasEnvPassword || hasKvPassword;
  const tokenVersion = Number(stored?.tokenVersion || 1);

  let sessionSecret = typeof stored?.sessionSecret === 'string' ? stored.sessionSecret : '';
  if (!sessionSecret) {
    sessionSecret = await sha256HexWorker(
      `wh_absen_sess:${envPassword || master.password}:${String(env?.TELEGRAM_BOT_TOKEN || 'ditya')}`
    );
  }

  const hasEnvSheets = isAllowedSheetsWebhookUrl(envSheetsUrl);
  const sheetsWebhookUrl = hasEnvSheets
    ? envSheetsUrl
    : isAllowedSheetsWebhookUrl(stored?.sheetsWebhookUrl)
      ? String(stored.sheetsWebhookUrl).trim()
      : '';
  const sheetsSecret =
    (hasEnvSheets && envSheetsSecret) ||
    (typeof stored?.sheetsSecret === 'string' && stored.sheetsSecret) ||
    '';

  const rawAutoLock = Number(stored?.autoLockHours);
  const autoLockHours =
    Number.isFinite(rawAutoLock) && [0, 12, 24, 48, 72].includes(Math.round(rawAutoLock))
      ? Math.round(rawAutoLock)
      : 24;

  const appStatus = stored?.appStatus === 'live' ? 'live' : 'testing';

  return {
    stored: stored && typeof stored === 'object' ? stored : null,
    configured,
    hasEnvPassword,
    envPassword,
    masterPassword: master.password,
    hasEnvSheets,
    sessionSecret,
    tokenVersion,
    autoLockHours,
    appStatus,
    sheetsConnected: Boolean(sheetsWebhookUrl),
    sheetsWebhookUrl,
    sheetsSecret,
    sheetsUrlPreview: maskSheetsWebhookUrl(sheetsWebhookUrl),
    updatedAt: typeof stored?.updatedAt === 'string' ? stored.updatedAt : '',
  };
}

async function verifyAttendanceRawPassword(candidate, config) {
  const pwd = typeof candidate === 'string' ? candidate : '';
  if (!pwd || !config) return false;
  if (config.masterPassword && constantTimeEqualStr(pwd, config.masterPassword)) {
    return true;
  }
  if (config.hasEnvPassword) {
    return constantTimeEqualStr(pwd, config.envPassword);
  }
  if (config.stored?.passwordHash && config.stored?.passwordSalt) {
    const candidateHash = await hashAttendancePassword(pwd, config.stored.passwordSalt);
    return constantTimeEqualStr(candidateHash, config.stored.passwordHash);
  }
  return false;
}

function isAttendanceRecordLockedWorker(existing, autoLockHours, nowMs = Date.now()) {
  if (!existing || typeof existing !== 'object') return false;
  if (existing.manualLocked === true) return true;
  const limitHours = Number(autoLockHours);
  if (Number.isFinite(limitHours) && limitHours > 0) {
    const baseMs = Date.parse(existing.createdAt || existing.updatedAt || '');
    if (Number.isFinite(baseMs) && nowMs - baseMs >= limitHours * 3600 * 1000) {
      return true;
    }
  }
  return false;
}

function clampTkbmInt(val) {
  const parsed = Math.round(Number(val ?? 0));
  return Number.isFinite(parsed) ? Math.max(0, Math.min(999, parsed)) : 0;
}

function buildAttendanceAuditEntry(existing, sanitized, actorName, wasLocked, nowMs = Date.now()) {
  const at = new Date(nowMs).toISOString();
  const atWib = `${formatWibTimestampWorker(at)} WIB`;
  const revision = existing ? (Number(existing.revision) || 1) + 1 : 1;
  const action = !existing ? 'created' : wasLocked ? 'unlocked_edit' : 'updated';
  const sum = sanitized.summary || { total: 0, H: 0 };
  let summaryText = '';

  if (!existing) {
    const splitPart =
      sanitized.tkbmWhA > 0 || sanitized.tkbmWhCe > 0
        ? ` (WH-A ${sanitized.tkbmWhA}, WH-CE ${sanitized.tkbmWhCe})`
        : '';
    summaryText = `Input awal: Hadir ${sum.H}/${sum.total}, TKBM ${sanitized.tkbmCount}${splitPart}`;
  } else {
    const parts = [];
    const prevById = new Map();
    if (Array.isArray(existing.entries)) {
      for (const e of existing.entries) {
        if (e && e.personId) prevById.set(e.personId, e);
      }
    }
    const statusChanges = [];
    let backupDelta = 0;
    for (const e of sanitized.entries) {
      const prev = prevById.get(e.personId);
      if (!prev) {
        if (e.isBackup) backupDelta += 1;
        if (e.status) statusChanges.push(`${e.name}: ->${e.status}`);
      } else if (prev.status !== e.status) {
        statusChanges.push(`${e.name}: ${prev.status || '-' }->${e.status || '-'}`);
      }
    }
    if (statusChanges.length > 0) {
      const preview = statusChanges.slice(0, 2).join(', ');
      parts.push(
        statusChanges.length > 2
          ? `${statusChanges.length} status diubah (${preview}, +${statusChanges.length - 2})`
          : preview
      );
    }
    if (backupDelta > 0) {
      parts.push(`+${backupDelta} backup`);
    }
    const prevTkbm = Number(existing.tkbmCount || 0);
    const prevA = Number(existing.tkbmWhA || 0);
    const prevCe = Number(existing.tkbmWhCe || 0);
    if (
      prevTkbm !== sanitized.tkbmCount ||
      prevA !== sanitized.tkbmWhA ||
      prevCe !== sanitized.tkbmWhCe
    ) {
      const areaNote =
        sanitized.tkbmWhA > 0 || sanitized.tkbmWhCe > 0
          ? ` (A:${sanitized.tkbmWhA} CE:${sanitized.tkbmWhCe})`
          : '';
      parts.push(`TKBM ${prevTkbm}->${sanitized.tkbmCount}${areaNote}`);
    }
    if (Boolean(existing.manualLocked) !== Boolean(sanitized.manualLocked)) {
      parts.push(sanitized.manualLocked ? 'Shift dikunci final' : 'Kunci final dibuka');
    }
    if (wasLocked) {
      parts.unshift('Edit setelah terkunci');
    }
    summaryText = parts.length > 0 ? parts.join(' · ') : 'Data absensi diperbarui';
  }

  return {
    revision,
    actor: String(actorName || 'SPV / Leader').trim().slice(0, 80),
    at,
    atWib,
    action,
    summaryText: String(summaryText).replace(/\u2014/g, '-').slice(0, 180),
  };
}

function extractBearerToken(request) {
  const authHeader = request.headers.get('Authorization') || '';
  if (!authHeader.toLowerCase().startsWith('bearer ')) return '';
  return authHeader.slice(7).trim();
}

async function authenticateAttendanceRequest(request, env, nowMs = Date.now()) {
  const config = await resolveAttendanceConfig(env);
  if (!config.sessionSecret) {
    return {
      ok: false,
      config,
      response: jsonResponse(
        { error: 'Password Tab Absen SPV / Leader belum diaktifkan.' },
        401,
        request
      ),
    };
  }
  const token = extractBearerToken(request);
  const session = await verifyAttendanceSessionToken(
    token,
    config.sessionSecret,
    config.tokenVersion,
    nowMs
  );
  if (!session) {
    return {
      ok: false,
      config,
      response: jsonResponse(
        {
          error: !config.configured
            ? 'Password Tab Absen SPV / Leader belum diaktifkan.'
            : 'Sesi Absen tidak valid atau sudah berakhir. Silakan login kembali.',
        },
        401,
        request
      ),
    };
  }
  if (!config.configured && session.role !== 'master') {
    return {
      ok: false,
      config,
      response: jsonResponse(
        { error: 'Password Tab Absen SPV / Leader belum diaktifkan.' },
        401,
        request
      ),
    };
  }
  return { ok: true, config, session };
}

function composeCombinedTkbmNote(tkbmNoteWhA, tkbmNoteWhCe, tkbmNote) {
  const parts = [];
  if (tkbmNoteWhA) parts.push(`WH-A: ${tkbmNoteWhA}`);
  if (tkbmNoteWhCe) parts.push(`WH-CE: ${tkbmNoteWhCe}`);
  if (tkbmNote) parts.push(tkbmNote);
  return parts.join(' | ').slice(0, 260);
}

function sanitizeShiftAttendancePayload(raw, nowMs = Date.now()) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const dateIso = typeof raw.dateIso === 'string' ? raw.dateIso.trim() : '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateIso)) return null;

  const shiftCode = typeof raw.shiftCode === 'string' ? raw.shiftCode.trim().toUpperCase() : '';
  if (!VALID_ATTENDANCE_SHIFTS.has(shiftCode)) return null;

  const submittedBy = String(raw.submittedBy || '').trim().slice(0, 80);
  const hasAreaFields = raw.tkbmWhA !== undefined || raw.tkbmWhCe !== undefined;
  const tkbmWhA = clampTkbmInt(raw.tkbmWhA);
  const tkbmWhCe = clampTkbmInt(raw.tkbmWhCe);
  const rawTotal = clampTkbmInt(raw.tkbmCount);
  const tkbmCount = hasAreaFields
    ? tkbmWhA + tkbmWhCe > 0
      ? Math.min(1998, tkbmWhA + tkbmWhCe)
      : rawTotal
    : rawTotal;
  const tkbmNoteWhA = String(raw.tkbmNoteWhA || '').trim().slice(0, 140);
  const tkbmNoteWhCe = String(raw.tkbmNoteWhCe || '').trim().slice(0, 140);
  const tkbmNote = String(raw.tkbmNote || '').trim().slice(0, 160);
  const manualLocked = Boolean(raw.manualLocked);

  const rawEntries = Array.isArray(raw.entries) ? raw.entries.slice(0, 150) : [];
  const entries = [];
  const seenIds = new Set();
  const summary = { total: 0, H: 0, T: 0, I: 0, S: 0, C: 0, A: 0, unmarked: 0 };

  for (const item of rawEntries) {
    if (!item || typeof item !== 'object') continue;
    const name = String(item.name || '').trim().slice(0, 80);
    if (!name) continue;
    const personId = String(item.personId || `${name}-${entries.length}`).trim().slice(0, 80);
    if (seenIds.has(personId)) continue;
    seenIds.add(personId);

    const rawStatus = String(item.status || '').trim().toUpperCase();
    const status = VALID_ATTENDANCE_STATUSES.has(rawStatus) ? rawStatus : '';

    summary.total += 1;
    if (status === 'H') summary.H += 1;
    else if (status === 'T') summary.T += 1;
    else if (status === 'I') summary.I += 1;
    else if (status === 'S') summary.S += 1;
    else if (status === 'C') summary.C += 1;
    else if (status === 'A') summary.A += 1;
    else summary.unmarked += 1;

    entries.push({
      personId,
      no: String(item.no || '').trim().slice(0, 16),
      name,
      position: String(item.position || '').trim().slice(0, 60),
      warehouse: String(item.warehouse || 'All').trim().slice(0, 24),
      group: String(item.group || 'Non').trim().slice(0, 32),
      status,
      note: String(item.note || '').trim().slice(0, 140),
      isBackup: Boolean(item.isBackup),
    });
  }

  return {
    recordKey: `${dateIso}|${shiftCode}`,
    monthKey: dateIso.slice(0, 7),
    dateIso,
    shiftCode,
    submittedBy,
    tkbmCount,
    tkbmWhA,
    tkbmWhCe,
    tkbmNoteWhA,
    tkbmNoteWhCe,
    tkbmNote,
    manualLocked,
    entries,
    summary,
    updatedAt: new Date(nowMs).toISOString(),
    sheetsSyncStatus: 'unconfigured',
    sheetsSyncedAt: '',
    sheetsSyncError: '',
  };
}

function attendanceContentSignature(record) {
  if (!record || typeof record !== 'object') return '';
  return JSON.stringify({
    dateIso: record.dateIso,
    shiftCode: record.shiftCode,
    submittedBy: record.submittedBy,
    tkbmCount: Number(record.tkbmCount || 0),
    tkbmWhA: Number(record.tkbmWhA || 0),
    tkbmWhCe: Number(record.tkbmWhCe || 0),
    tkbmNoteWhA: String(record.tkbmNoteWhA || ''),
    tkbmNoteWhCe: String(record.tkbmNoteWhCe || ''),
    tkbmNote: record.tkbmNote,
    manualLocked: Boolean(record.manualLocked),
    entries: Array.isArray(record.entries)
      ? record.entries.map((e) => ({
          personId: e.personId,
          status: e.status,
          note: e.note,
          isBackup: Boolean(e.isBackup),
        }))
      : [],
  });
}

function formatWibTimestampWorker(isoString) {
  try {
    const dt = new Date(isoString);
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Jakarta',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    })
      .format(dt)
      .replace(',', '');
  } catch {
    return String(isoString || '');
  }
}

function buildSheetsSyncPayload(record, sheetsSecret) {
  const shiftLabel = record.shiftCode === 'NON' ? 'Non-Shift' : `Shift ${record.shiftCode}`;
  const shiftOrder =
    record.shiftCode === '1'
      ? 1
      : record.shiftCode === '2'
        ? 2
        : record.shiftCode === '3'
          ? 3
          : 4;
  const timestampWib = formatWibTimestampWorker(record.updatedAt);
  const sum = record.summary || { total: 0, H: 0, T: 0, I: 0, S: 0, C: 0, A: 0 };
  const statusLabelMap = {
    H: 'Hadir',
    T: 'Telat',
    I: 'Izin',
    S: 'Sakit',
    C: 'Cuti',
    A: 'Alpha',
  };

  const tkbmWhA = Number(record.tkbmWhA || 0);
  const tkbmWhCe = Number(record.tkbmWhCe || 0);
  const tkbmTotal = Number(record.tkbmCount || 0);
  const noteWhA = String(record.tkbmNoteWhA || '').trim();
  const noteWhCe = String(record.tkbmNoteWhCe || '').trim();
  const rawNote = composeCombinedTkbmNote(noteWhA, noteWhCe, String(record.tkbmNote || '').trim());
  const splitPrefix = tkbmWhA > 0 || tkbmWhCe > 0 ? `[WH-A: ${tkbmWhA}, WH-CE: ${tkbmWhCe}]` : '';
  const legacyTkbmNote =
    splitPrefix && !rawNote.includes('WH-A:')
      ? rawNote
        ? `${splitPrefix} ${rawNote}`
        : splitPrefix
      : rawNote;
  const entries = Array.isArray(record.entries) ? record.entries : [];
  const officerName = record.submittedBy || '-';
  const revisionLabel = `Rev #${Number(record.revision || 1)}`;

  return {
    type: 'upsert_shift_attendance',
    secret: sheetsSecret,
    shiftKey: record.recordKey,
    timestampWib,
    // Keep legacy top-level 14-column tkbmRow and 13-column employeeRows for v55 Code.gs safety.
    tkbmRow: [
      record.recordKey,
      timestampWib,
      record.dateIso,
      shiftLabel,
      tkbmTotal,
      legacyTkbmNote,
      sum.total,
      sum.H,
      sum.T,
      sum.I,
      sum.S,
      sum.C,
      sum.A,
      record.submittedBy,
    ],
    employeeRows: entries.map((entry) => [
      record.recordKey,
      timestampWib,
      record.dateIso,
      shiftLabel,
      entry.no,
      entry.name,
      entry.position,
      entry.warehouse,
      entry.group,
      entry.isBackup ? 'Ya' : 'Tidak',
      statusLabelMap[entry.status] || 'Belum Ditandai',
      entry.note,
      record.submittedBy,
    ]),
    v2: {
      schemaVersion: 2,
      shiftOrder,
      noteWhA,
      noteWhCe,
      empRows: entries.map((entry) => [
        record.recordKey,
        record.dateIso,
        shiftLabel,
        entry.no,
        entry.name,
        entry.position,
        entry.warehouse,
        entry.group,
        entry.isBackup ? 'Backup' : 'Terjadwal',
        statusLabelMap[entry.status] || 'Belum Ditandai',
        entry.note,
        officerName,
        timestampWib,
      ]),
      tkbmRow: [
        record.recordKey,
        record.dateIso,
        shiftLabel,
        tkbmWhA,
        tkbmWhCe,
        tkbmTotal,
        rawNote,
        officerName,
        revisionLabel,
        timestampWib,
      ],
    },
  };
}

async function sendSheetsControlWebhook(webhookUrl, sheetsSecret, payloadObj, fetchImpl = fetch) {
  if (!isAllowedSheetsWebhookUrl(webhookUrl)) {
    return { ok: true, status: 'unconfigured', message: '' };
  }
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), 15000) : null;
  try {
    const res = await fetchImpl(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      redirect: 'follow',
      body: JSON.stringify({ ...payloadObj, secret: sheetsSecret }),
      ...(controller ? { signal: controller.signal } : {}),
    });
    const text = await res.text().catch(() => '');
    let parsed = null;
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = null;
    }
    if (!res.ok) {
      return { ok: false, status: 'failed', error: `HTTP ${res.status}` };
    }
    if (parsed && parsed.ok === false) {
      return { ok: false, status: 'failed', error: String(parsed.error || 'Respons Sheets menolak aksi').slice(0, 140) };
    }
    return { ok: true, status: 'synced', message: parsed?.message || '' };
  } catch (err) {
    return { ok: false, status: 'failed', error: String(err?.message || 'Gagal menghubungi Google Sheets').slice(0, 140) };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function pushAttendanceToSheetsWebhook(webhookUrl, sheetsSecret, record, fetchImpl = fetch) {
  if (!isAllowedSheetsWebhookUrl(webhookUrl)) {
    return { status: 'unconfigured', syncedAt: '', error: '' };
  }
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), 15000) : null;
  try {
    const res = await fetchImpl(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      redirect: 'follow',
      body: JSON.stringify(buildSheetsSyncPayload(record, sheetsSecret)),
      ...(controller ? { signal: controller.signal } : {}),
    });
    const text = await res.text().catch(() => '');
    let parsed = null;
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = null;
    }
    if (!res.ok) {
      return { status: 'failed', syncedAt: '', error: `HTTP ${res.status}` };
    }
    if (parsed && parsed.ok === false) {
      const rawErr = String(parsed.error || 'Respons Sheets menolak payload');
      if (rawErr.toLowerCase().includes('number of columns in the data does not match')) {
        return {
          status: 'failed',
          syncedAt: '',
          error:
            'Script Code.gs di Google Sheets masih versi lama. Buka Pengaturan & Sheets -> salin Code.gs terbaru -> Deploy versi baru, lalu klik Sync Sheets.',
        };
      }
      return {
        status: 'failed',
        syncedAt: '',
        error: rawErr.slice(0, 140),
      };
    }
    return { status: 'synced', syncedAt: new Date().toISOString(), error: '' };
  } catch (err) {
    return {
      status: 'failed',
      syncedAt: '',
      error: String(err?.message || 'Timeout atau gagal terhubung ke Google Sheets').slice(0, 140),
    };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function handleWhAttendanceAuthRequest(request, env, nowMs = Date.now()) {
  const origin = request.headers.get('Origin') || '';
  if (origin && !isOriginAllowed(origin)) {
    return jsonResponse({ error: 'Origin not allowed' }, 403, request);
  }
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: buildCorsHeaders(request) });
  }
  if (!env || !env.DITYA_SYNC_KV) {
    return jsonResponse({ error: 'KV namespace DITYA_SYNC_KV is not bound' }, 500, request);
  }

  const config = await resolveAttendanceConfig(env);

  if (request.method === 'GET') {
    const storedLock = !config.configured
      ? await env.DITYA_SYNC_KV.get(PRIVACY_LOCK_KV_KEY, 'json').catch(() => null)
      : null;
    return jsonResponse(
      {
        configured: config.configured,
        hasEnvPassword: config.hasEnvPassword,
        requiresAdminPin: Boolean(!config.configured && storedLock && storedLock.enabled === true),
        sheetsConnected: config.sheetsConnected,
        appStatus: config.appStatus,
        updatedAt: config.updatedAt,
      },
      200,
      request
    );
  }

  if (request.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405, request);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON body' }, 400, request);
  }

  const action = String(body?.action || '').trim().toLowerCase();

  if (action === 'setup') {
    if (config.configured) {
      return jsonResponse({ error: 'Password Tab Absen sudah diaktifkan.' }, 409, request);
    }
    const rawUsername = String(body?.username || body?.officerName || '').trim();
    const password = typeof body?.password === 'string' ? body.password : '';
    const confirmPassword = typeof body?.confirmPassword === 'string' ? body.confirmPassword : '';
    const isMasterSetup = isMasterAdminCredentialsMatch(rawUsername, body?.masterPassword || body?.adminPin || password, env);

    const storedLock = await env.DITYA_SYNC_KV.get(PRIVACY_LOCK_KV_KEY, 'json').catch(() => null);
    if (storedLock && storedLock.enabled === true && !isMasterSetup) {
      const pinOk = await verifyServerPinAuthorization(body?.adminPin, storedLock);
      if (!pinOk) {
        return jsonResponse(
          { error: 'PIN Aktivasi Admin tidak sesuai.' },
          401,
          request
        );
      }
    }

    const officerName = String(body?.officerName || '').trim().slice(0, 80);
    if (password.trim().length < 6 || password.length > 64) {
      return jsonResponse({ error: 'Password harus terdiri dari 6 sampai 64 karakter.' }, 400, request);
    }
    if (password !== confirmPassword) {
      return jsonResponse({ error: 'Konfirmasi password tidak sama.' }, 400, request);
    }

    const passwordSalt = randomHexWorker(16);
    const passwordHash = await hashAttendancePassword(password, passwordSalt);
    const sessionSecret = config.stored?.sessionSecret || config.sessionSecret || randomHexWorker(32);
    const sheetsSecret = config.stored?.sheetsSecret || randomHexWorker(16);
    const nextConfig = {
      ...(config.stored || {}),
      passwordHash,
      passwordSalt,
      sessionSecret,
      tokenVersion: 1,
      sheetsWebhookUrl: config.stored?.sheetsWebhookUrl || '',
      sheetsSecret,
      appStatus: config.stored?.appStatus === 'live' ? 'live' : 'testing',
      updatedAt: new Date(nowMs).toISOString(),
    };
    await env.DITYA_SYNC_KV.put(WH_ATTENDANCE_CONFIG_KV_KEY, JSON.stringify(nextConfig));

    const role = isMasterAdminCredentialsMatch(rawUsername, password, env) ? 'master' : 'spv';
    const finalOfficer = role === 'master' ? resolveMasterAdminCredentials(env).username : officerName;
    const expMs = nowMs + WH_ATTENDANCE_SESSION_TTL_MS;
    const token = await signAttendanceSessionToken(
      { officerName: finalOfficer, role, ver: 1, iat: nowMs, exp: expMs },
      sessionSecret
    );
    return jsonResponse(
      {
        ok: true,
        token,
        expiresAt: new Date(expMs).toISOString(),
        officerName: finalOfficer,
        role,
        appStatus: nextConfig.appStatus,
        sheetsConnected: Boolean(nextConfig.sheetsWebhookUrl),
      },
      200,
      request
    );
  }

  if (action === 'login') {
    const candidate = typeof body?.password === 'string' ? body.password : '';
    const rawUsername = String(body?.username || body?.officerName || '').trim();
    const isMasterLogin = isMasterAdminCredentialsMatch(rawUsername, candidate, env);

    if (isMasterLogin) {
      const master = resolveMasterAdminCredentials(env);
      const expMs = nowMs + WH_ATTENDANCE_SESSION_TTL_MS;
      const token = await signAttendanceSessionToken(
        { officerName: master.username, role: 'master', ver: config.tokenVersion, iat: nowMs, exp: expMs },
        config.sessionSecret
      );
      return jsonResponse(
        {
          ok: true,
          token,
          expiresAt: new Date(expMs).toISOString(),
          officerName: master.username,
          role: 'master',
          appStatus: config.appStatus,
          sheetsConnected: config.sheetsConnected,
          sheetsUrlPreview: config.sheetsUrlPreview,
        },
        200,
        request
      );
    }

    if (!config.configured) {
      return jsonResponse({ error: 'Password Tab Absen belum diaktifkan.' }, 400, request);
    }
    const officerName = String(body?.officerName || body?.username || '').trim().slice(0, 80);

    let passwordMatch = false;
    if (config.hasEnvPassword) {
      passwordMatch = constantTimeEqualStr(candidate, config.envPassword);
    } else if (config.stored?.passwordHash && config.stored?.passwordSalt) {
      const candidateHash = await hashAttendancePassword(candidate, config.stored.passwordSalt);
      passwordMatch = constantTimeEqualStr(candidateHash, config.stored.passwordHash);
    }

    if (!passwordMatch) {
      return jsonResponse({ error: 'Username atau Password tidak sesuai.' }, 401, request);
    }

    const expMs = nowMs + WH_ATTENDANCE_SESSION_TTL_MS;
    const token = await signAttendanceSessionToken(
      { officerName, role: 'spv', ver: config.tokenVersion, iat: nowMs, exp: expMs },
      config.sessionSecret
    );
    return jsonResponse(
      {
        ok: true,
        token,
        expiresAt: new Date(expMs).toISOString(),
        officerName,
        role: 'spv',
        appStatus: config.appStatus,
        sheetsConnected: config.sheetsConnected,
      },
      200,
      request
    );
  }

  if (action === 'verify') {
    const auth = await authenticateAttendanceRequest(request, env, nowMs);
    if (!auth.ok) {
      return jsonResponse({ ok: false, valid: false }, 401, request);
    }
    const isMaster = auth.session.role === 'master';
    return jsonResponse(
      {
        ok: true,
        valid: true,
        officerName: auth.session.officerName,
        role: auth.session.role,
        appStatus: auth.config.appStatus,
        expiresAt: new Date(auth.session.exp).toISOString(),
        sheetsConnected: auth.config.sheetsConnected,
        ...(isMaster ? { sheetsUrlPreview: auth.config.sheetsUrlPreview } : {}),
      },
      200,
      request
    );
  }

  return jsonResponse({ error: 'Aksi autentikasi tidak dikenal.' }, 400, request);
}

export async function handleWhAttendanceConfigRequest(
  request,
  env,
  nowMs = Date.now(),
  fetchImpl = fetch
) {
  const origin = request.headers.get('Origin') || '';
  if (origin && !isOriginAllowed(origin)) {
    return jsonResponse({ error: 'Origin not allowed' }, 403, request);
  }
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: buildCorsHeaders(request) });
  }
  if (!env || !env.DITYA_SYNC_KV) {
    return jsonResponse({ error: 'KV namespace DITYA_SYNC_KV is not bound' }, 500, request);
  }

  const auth = await authenticateAttendanceRequest(request, env, nowMs);
  if (!auth.ok) return auth.response;

  const { config, session } = auth;
  const isMaster = session.role === 'master';

  if (request.method === 'GET') {
    if (!isMaster) {
      return jsonResponse(
        {
          role: 'spv',
          appStatus: config.appStatus,
          sheetsConnected: config.sheetsConnected,
          hasEnvPassword: config.hasEnvPassword,
          hasEnvSheets: config.hasEnvSheets,
          autoLockHours: config.autoLockHours,
          updatedAt: config.updatedAt,
        },
        200,
        request
      );
    }
    return jsonResponse(
      {
        role: 'master',
        appStatus: config.appStatus,
        spvConfigured: config.configured,
        sheetsConnected: config.sheetsConnected,
        sheetsWebhookUrl: config.sheetsWebhookUrl,
        sheetsUrlPreview: config.sheetsUrlPreview,
        sheetsSecret: config.sheetsSecret,
        hasEnvPassword: config.hasEnvPassword,
        hasEnvSheets: config.hasEnvSheets,
        autoLockHours: config.autoLockHours,
        updatedAt: config.updatedAt,
      },
      200,
      request
    );
  }

  if (request.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405, request);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON body' }, 400, request);
  }

  const action = String(body?.action || '').trim().toLowerCase();

  // Master-only actions when SPV password is already configured:
  const masterRestrictedActions = new Set([
    'update-sheets',
    'test-sheets',
    'update-policy',
    'set-app-status',
    'clear-testing-data',
    'set-spv-password',
  ]);
  if (masterRestrictedActions.has(action) && !isMaster) {
    return jsonResponse(
      { error: 'Akses ditolak. Pengaturan Google Sheets dan Sistem hanya dapat dikelola oleh Admin Utama.' },
      403,
      request
    );
  }

  if (action === 'update-sheets') {
    if (config.hasEnvSheets) {
      return jsonResponse(
        { error: 'URL Google Sheets dikelola via environment variable WH_ABSEN_SHEETS_WEBHOOK_URL.' },
        400,
        request
      );
    }
    const rawUrl = typeof body?.webhookUrl === 'string' ? body.webhookUrl.trim() : '';
    if (rawUrl && !isAllowedSheetsWebhookUrl(rawUrl)) {
      return jsonResponse(
        { error: 'URL harus berupa Web App Google Apps Script resmi (https://script.google.com/macros/s/...).' },
        400,
        request
      );
    }

    const baseStored = config.stored ? { ...config.stored } : {};
    const nextSecret = body?.rotateSecret
      ? randomHexWorker(16)
      : baseStored.sheetsSecret || randomHexWorker(16);

    const updatedConfig = {
      ...baseStored,
      sessionSecret: baseStored.sessionSecret || config.sessionSecret,
      sheetsWebhookUrl: rawUrl,
      sheetsSecret: nextSecret,
      updatedAt: new Date(nowMs).toISOString(),
    };
    await env.DITYA_SYNC_KV.put(WH_ATTENDANCE_CONFIG_KV_KEY, JSON.stringify(updatedConfig));

    return jsonResponse(
      {
        ok: true,
        role: 'master',
        appStatus: config.appStatus,
        sheetsConnected: Boolean(rawUrl),
        sheetsWebhookUrl: rawUrl,
        sheetsUrlPreview: maskSheetsWebhookUrl(rawUrl),
        sheetsSecret: nextSecret,
        hasEnvPassword: config.hasEnvPassword,
        hasEnvSheets: config.hasEnvSheets,
        updatedAt: updatedConfig.updatedAt,
      },
      200,
      request
    );
  }

  if (action === 'test-sheets') {
    if (!config.sheetsConnected) {
      return jsonResponse({ ok: false, error: 'URL Google Sheets belum dihubungkan.' }, 400, request);
    }
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 15000) : null;
    try {
      const res = await fetchImpl(config.sheetsWebhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        redirect: 'follow',
        body: JSON.stringify({ type: 'ping', secret: config.sheetsSecret }),
        ...(controller ? { signal: controller.signal } : {}),
      });
      const text = await res.text().catch(() => '');
      let parsed = null;
      try {
        parsed = JSON.parse(text);
      } catch {
        parsed = null;
      }
      if (!res.ok) {
        return jsonResponse({ ok: false, error: `Google Sheets membalas HTTP ${res.status}.` }, 502, request);
      }
      if (parsed && parsed.ok === false) {
        return jsonResponse(
          { ok: false, error: String(parsed.error || 'Secret Google Sheets tidak cocok.') },
          400,
          request
        );
      }
      return jsonResponse(
        {
          ok: true,
          message: parsed?.message || 'Koneksi Google Sheets aktif.',
          schemaVersion: Number(parsed?.schemaVersion || 1),
          sheets: Array.isArray(parsed?.sheets) ? parsed.sheets : [],
        },
        200,
        request
      );
    } catch (err) {
      return jsonResponse(
        { ok: false, error: String(err?.message || 'Gagal menghubungi Google Apps Script.') },
        502,
        request
      );
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  if (action === 'set-app-status') {
    const nextStatus = String(body?.appStatus || '').trim().toLowerCase();
    if (nextStatus !== 'testing' && nextStatus !== 'live') {
      return jsonResponse({ error: 'Status aplikasi harus testing atau live.' }, 400, request);
    }
    const baseStored = config.stored ? { ...config.stored } : {};
    const updatedConfig = {
      ...baseStored,
      sessionSecret: baseStored.sessionSecret || config.sessionSecret,
      appStatus: nextStatus,
      updatedAt: new Date(nowMs).toISOString(),
    };
    await env.DITYA_SYNC_KV.put(WH_ATTENDANCE_CONFIG_KV_KEY, JSON.stringify(updatedConfig));
    return jsonResponse(
      {
        ok: true,
        appStatus: nextStatus,
        updatedAt: updatedConfig.updatedAt,
      },
      200,
      request
    );
  }

  if (action === 'clear-testing-data') {
    if (config.appStatus === 'live') {
      return jsonResponse(
        { error: 'Hapus semua data & sheets diblokir karena status aplikasi sudah LIVE. Ubah ke TESTING terlebih dahulu bila benar-benar ingin mereset.' },
        409,
        request
      );
    }
    const scope = String(body?.scope || 'all').trim().toLowerCase();
    const targetMonth = typeof body?.monthKey === 'string' && /^\d{4}-\d{2}$/.test(body.monthKey.trim())
      ? body.monthKey.trim()
      : '';

    let deletedMonths = 0;
    if (scope === 'month' && targetMonth) {
      const kvKey = `${WH_ATTENDANCE_MONTH_KV_PREFIX}${targetMonth}`;
      if (typeof env.DITYA_SYNC_KV.delete === 'function') {
        await env.DITYA_SYNC_KV.delete(kvKey);
      } else {
        await env.DITYA_SYNC_KV.put(kvKey, JSON.stringify({ monthKey: targetMonth, records: {} }));
      }
      deletedMonths = 1;
    } else if (typeof env.DITYA_SYNC_KV.list === 'function') {
      const listed = await env.DITYA_SYNC_KV.list({ prefix: WH_ATTENDANCE_MONTH_KV_PREFIX });
      const keys = Array.isArray(listed?.keys) ? listed.keys : [];
      for (const k of keys) {
        const keyName = typeof k === 'string' ? k : k?.name;
        if (!keyName) continue;
        if (typeof env.DITYA_SYNC_KV.delete === 'function') {
          await env.DITYA_SYNC_KV.delete(keyName);
        } else {
          await env.DITYA_SYNC_KV.put(keyName, JSON.stringify({ records: {} }));
        }
        deletedMonths += 1;
      }
    } else if (targetMonth) {
      const kvKey = `${WH_ATTENDANCE_MONTH_KV_PREFIX}${targetMonth}`;
      if (typeof env.DITYA_SYNC_KV.delete === 'function') {
        await env.DITYA_SYNC_KV.delete(kvKey);
      } else {
        await env.DITYA_SYNC_KV.put(kvKey, JSON.stringify({ monthKey: targetMonth, records: {} }));
      }
      deletedMonths = 1;
    }

    let sheetsClear = { ok: true, status: 'unconfigured', message: '' };
    if (config.sheetsConnected && body?.clearGoogleSheets !== false) {
      sheetsClear = await sendSheetsControlWebhook(
        config.sheetsWebhookUrl,
        config.sheetsSecret,
        {
          type: 'clear_all_sheets',
          monthKey: scope === 'month' ? targetMonth : '',
          timestampWib: formatWibTimestampWorker(new Date(nowMs).toISOString()),
        },
        fetchImpl
      );
    }

    return jsonResponse(
      {
        ok: true,
        deletedMonths,
        sheetsClear,
      },
      200,
      request
    );
  }

  if (action === 'set-spv-password') {
    if (config.hasEnvPassword) {
      return jsonResponse(
        { error: 'Password SPV dikelola lewat environment variable WH_ABSEN_PASSWORD di Cloudflare Worker.' },
        400,
        request
      );
    }
    const newPassword = typeof body?.newPassword === 'string' ? body.newPassword : '';
    const confirmPassword = typeof body?.confirmPassword === 'string' ? body.confirmPassword : '';
    if (newPassword.trim().length < 6 || newPassword.length > 64) {
      return jsonResponse({ error: 'Password SPV baru harus 6 sampai 64 karakter.' }, 400, request);
    }
    if (newPassword !== confirmPassword) {
      return jsonResponse({ error: 'Konfirmasi password SPV baru tidak sama.' }, 400, request);
    }
    const nextSalt = randomHexWorker(16);
    const nextHash = await hashAttendancePassword(newPassword, nextSalt);
    const nextVersion = Number(config.tokenVersion || 1) + 1;
    const nextConfig = {
      ...(config.stored || {}),
      sessionSecret: config.stored?.sessionSecret || config.sessionSecret,
      sheetsSecret: config.stored?.sheetsSecret || config.sheetsSecret || randomHexWorker(16),
      passwordHash: nextHash,
      passwordSalt: nextSalt,
      tokenVersion: nextVersion,
      updatedAt: new Date(nowMs).toISOString(),
    };
    await env.DITYA_SYNC_KV.put(WH_ATTENDANCE_CONFIG_KV_KEY, JSON.stringify(nextConfig));
    return jsonResponse({ ok: true, spvConfigured: true, updatedAt: nextConfig.updatedAt }, 200, request);
  }

  if (action === 'change-password') {
    if (config.hasEnvPassword) {
      return jsonResponse(
        { error: 'Password dikelola lewat environment variable WH_ABSEN_PASSWORD di Cloudflare Worker.' },
        400,
        request
      );
    }
    const currentPassword = typeof body?.currentPassword === 'string' ? body.currentPassword : '';
    const newPassword = typeof body?.newPassword === 'string' ? body.newPassword : '';
    const confirmPassword = typeof body?.confirmPassword === 'string' ? body.confirmPassword : '';

    if (!isMaster) {
      if (!config.stored?.passwordHash || !config.stored?.passwordSalt) {
        return jsonResponse({ error: 'Password belum diinisialisasi.' }, 400, request);
      }
      const currentHash = await hashAttendancePassword(currentPassword, config.stored.passwordSalt);
      if (!constantTimeEqualStr(currentHash, config.stored.passwordHash)) {
        return jsonResponse({ error: 'Password saat ini tidak sesuai.' }, 400, request);
      }
    }
    if (newPassword.trim().length < 6 || newPassword.length > 64) {
      return jsonResponse({ error: 'Password baru harus 6 sampai 64 karakter.' }, 400, request);
    }
    if (newPassword !== confirmPassword) {
      return jsonResponse({ error: 'Konfirmasi password baru tidak sama.' }, 400, request);
    }

    const nextSalt = randomHexWorker(16);
    const nextHash = await hashAttendancePassword(newPassword, nextSalt);
    const nextVersion = Number(config.tokenVersion || 1) + 1;
    const nextConfig = {
      ...(config.stored || {}),
      sessionSecret: config.stored?.sessionSecret || config.sessionSecret,
      passwordHash: nextHash,
      passwordSalt: nextSalt,
      tokenVersion: nextVersion,
      updatedAt: new Date(nowMs).toISOString(),
    };
    await env.DITYA_SYNC_KV.put(WH_ATTENDANCE_CONFIG_KV_KEY, JSON.stringify(nextConfig));

    const officerName = String(body?.officerName || session.officerName || '').trim().slice(0, 80);
    const expMs = nowMs + WH_ATTENDANCE_SESSION_TTL_MS;
    const nextToken = await signAttendanceSessionToken(
      { officerName, role: session.role, ver: nextVersion, iat: nowMs, exp: expMs },
      nextConfig.sessionSecret
    );
    return jsonResponse(
      {
        ok: true,
        token: nextToken,
        expiresAt: new Date(expMs).toISOString(),
        officerName,
        role: session.role,
      },
      200,
      request
    );
  }

  if (action === 'update-policy') {
    const rawHours = Math.round(Number(body?.autoLockHours));
    if (!Number.isFinite(rawHours) || ![0, 12, 24, 48, 72].includes(rawHours)) {
      return jsonResponse(
        { error: 'Pilihan kunci otomatis harus 0 (Nonaktif), 12, 24, 48, atau 72 jam.' },
        400,
        request
      );
    }
    const baseStored = config.stored ? { ...config.stored } : {};
    const updatedConfig = {
      ...baseStored,
      sessionSecret: baseStored.sessionSecret || config.sessionSecret,
      autoLockHours: rawHours,
      updatedAt: new Date(nowMs).toISOString(),
    };
    await env.DITYA_SYNC_KV.put(WH_ATTENDANCE_CONFIG_KV_KEY, JSON.stringify(updatedConfig));
    return jsonResponse(
      {
        ok: true,
        autoLockHours: rawHours,
        updatedAt: updatedConfig.updatedAt,
      },
      200,
      request
    );
  }

  return jsonResponse({ error: 'Aksi pengaturan tidak dikenal.' }, 400, request);
}

export async function handleWhAttendanceRequest(
  request,
  env,
  nowMs = Date.now(),
  fetchImpl = fetch
) {
  const origin = request.headers.get('Origin') || '';
  if (origin && !isOriginAllowed(origin)) {
    return jsonResponse({ error: 'Origin not allowed' }, 403, request);
  }
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: buildCorsHeaders(request) });
  }
  if (!env || !env.DITYA_SYNC_KV) {
    return jsonResponse({ error: 'KV namespace DITYA_SYNC_KV is not bound' }, 500, request);
  }

  const auth = await authenticateAttendanceRequest(request, env, nowMs);
  if (!auth.ok) return auth.response;

  const { config, session } = auth;
  const isMaster = session.role === 'master';
  const url = new URL(request.url);

  if (request.method === 'GET') {
    const rawMonth = url.searchParams.get('month') || '';
    const dateParam = url.searchParams.get('date') || '';
    const shiftParam = String(url.searchParams.get('shift') || '').trim().toUpperCase();
    const fallbackMonth = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Jakarta',
      year: 'numeric',
      month: '2-digit',
    }).format(new Date(nowMs)).slice(0, 7);
    const monthKey = /^\d{4}-\d{2}$/.test(rawMonth)
      ? rawMonth
      : /^\d{4}-\d{2}-\d{2}$/.test(dateParam)
        ? dateParam.slice(0, 7)
        : fallbackMonth;

    const stored = await env.DITYA_SYNC_KV.get(
      `${WH_ATTENDANCE_MONTH_KV_PREFIX}${monthKey}`,
      'json'
    ).catch(() => null);
    const mapObj = stored && typeof stored === 'object' && stored.records && typeof stored.records === 'object'
      ? stored.records
      : {};
    const records = Object.values(mapObj);
    const record =
      /^\d{4}-\d{2}-\d{2}$/.test(dateParam) && VALID_ATTENDANCE_SHIFTS.has(shiftParam)
        ? mapObj[`${dateParam}|${shiftParam}`] || null
        : null;

    return jsonResponse(
      {
        ok: true,
        monthKey,
        records,
        record,
        role: session.role,
        appStatus: config.appStatus,
        sheetsConnected: config.sheetsConnected,
        autoLockHours: config.autoLockHours,
      },
      200,
      request
    );
  }

  if (request.method === 'POST') {
    let body;
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ error: 'Invalid JSON body' }, 400, request);
    }

    if (String(body?.action || '').trim().toLowerCase() === 'resync-sheets') {
      const recordKey = String(body?.recordKey || '').trim();
      const match = recordKey.match(/^(\d{4}-\d{2})-\d{2}\|(1|2|3|NON)$/);
      if (!match) {
        return jsonResponse({ error: 'Format recordKey tidak valid.' }, 400, request);
      }
      const monthKey = match[1];
      const kvKey = `${WH_ATTENDANCE_MONTH_KV_PREFIX}${monthKey}`;
      const stored = await env.DITYA_SYNC_KV.get(kvKey, 'json').catch(() => null);
      const mapObj = stored?.records && typeof stored.records === 'object' ? { ...stored.records } : {};
      const existing = mapObj[recordKey];
      if (!existing) {
        return jsonResponse({ error: 'Data absensi tidak ditemukan.' }, 404, request);
      }
      const sync = await pushAttendanceToSheetsWebhook(
        config.sheetsWebhookUrl,
        config.sheetsSecret,
        existing,
        fetchImpl
      );
      const updated = {
        ...existing,
        sheetsSyncStatus: sync.status,
        sheetsSyncedAt: sync.syncedAt,
        sheetsSyncError: sync.error,
      };
      mapObj[recordKey] = updated;
      await env.DITYA_SYNC_KV.put(kvKey, JSON.stringify({ monthKey, records: mapObj }));
      return jsonResponse({ ok: true, record: updated, sync }, 200, request);
    }

    const sanitized = sanitizeShiftAttendancePayload(body, nowMs);
    if (!sanitized) {
      return jsonResponse({ error: 'Data absensi shift tidak valid.' }, 400, request);
    }

    const kvKey = `${WH_ATTENDANCE_MONTH_KV_PREFIX}${sanitized.monthKey}`;
    const stored = await env.DITYA_SYNC_KV.get(kvKey, 'json').catch(() => null);
    const mapObj = stored?.records && typeof stored.records === 'object' ? { ...stored.records } : {};
    const existing = mapObj[sanitized.recordKey];

    if (
      existing &&
      attendanceContentSignature(existing) === attendanceContentSignature(sanitized) &&
      (!config.sheetsConnected || existing.sheetsSyncStatus === 'synced')
    ) {
      return jsonResponse(
        {
          ok: true,
          record: existing,
          sync: {
            status: existing.sheetsSyncStatus || 'unconfigured',
            syncedAt: existing.sheetsSyncedAt || '',
            error: '',
          },
          skippedKvWrite: true,
        },
        200,
        request
      );
    }

    const wasLocked = isAttendanceRecordLockedWorker(existing, config.autoLockHours, nowMs);
    if (wasLocked && !isMaster) {
      const unlockOk = await verifyAttendanceRawPassword(body?.unlockPassword, config);
      if (!unlockOk) {
        return jsonResponse(
          {
            error:
              existing?.manualLocked === true
                ? 'Absensi shift ini telah dikunci final. Masukkan password SPV / Leader untuk membuka kunci edit.'
                : 'Absensi shift ini sudah terkunci otomatis. Masukkan password SPV / Leader untuk membuka kunci edit.',
            locked: true,
          },
          423,
          request
        );
      }
    }

    const actorName = sanitized.submittedBy || auth.session.officerName || 'SPV / Leader';
    const auditEntry = buildAttendanceAuditEntry(existing, sanitized, actorName, wasLocked, nowMs);
    const prevAudit = Array.isArray(existing?.auditLog) ? existing.auditLog : [];
    const nextAudit = [auditEntry, ...prevAudit].slice(0, 12);
    const enrichedRecord = {
      ...sanitized,
      createdAt: existing?.createdAt || existing?.updatedAt || sanitized.updatedAt,
      createdBy: existing?.createdBy || existing?.submittedBy || actorName,
      updatedBy: actorName,
      revision: auditEntry.revision,
      auditLog: nextAudit,
    };

    const sync = await pushAttendanceToSheetsWebhook(
      config.sheetsWebhookUrl,
      config.sheetsSecret,
      enrichedRecord,
      fetchImpl
    );
    const savedRecord = {
      ...enrichedRecord,
      sheetsSyncStatus: sync.status,
      sheetsSyncedAt: sync.syncedAt,
      sheetsSyncError: sync.error,
    };
    mapObj[sanitized.recordKey] = savedRecord;
    await env.DITYA_SYNC_KV.put(kvKey, JSON.stringify({ monthKey: sanitized.monthKey, records: mapObj }));
    const tkbmSplitLabel =
      savedRecord.tkbmWhA > 0 || savedRecord.tkbmWhCe > 0
        ? `${savedRecord.tkbmCount} (A:${savedRecord.tkbmWhA} CE:${savedRecord.tkbmWhCe})`
        : `${savedRecord.tkbmCount ?? 0}`;
    await appendRealtimeFeedEvent(
      env,
      {
        id: `wh_att:${savedRecord.recordKey}:${savedRecord.updatedAt || nowMs}`,
        category: 'wh_attendance',
        priority: 'normal',
        title: `Absen WH Shift ${savedRecord.shiftCode} (${savedRecord.dateIso})`,
        body: `Oleh ${savedRecord.updatedBy || 'SPV/Leader'} · Rev #${savedRecord.revision} · Hadir ${savedRecord.summary?.H ?? 0}, TKBM ${tkbmSplitLabel}.`,
        targetPath: '/jadwal-wh',
      },
      nowMs
    );

    return jsonResponse(
      {
        ok: true,
        record: savedRecord,
        sync,
        skippedKvWrite: false,
      },
      200,
      request
    );
  }

  if (request.method === 'DELETE') {
    if (!isMaster) {
      return jsonResponse(
        { error: 'Hanya Admin Utama yang dapat menghapus riwayat absensi & data Google Sheets.' },
        403,
        request
      );
    }
    const body = await request.json().catch(() => ({}));
    const recordKey = String(body?.recordKey || '').trim();
    const match = recordKey.match(/^(\d{4}-\d{2})-\d{2}\|(1|2|3|NON)$/);
    if (!match) {
      return jsonResponse({ error: 'Format recordKey tidak valid.' }, 400, request);
    }
    const monthKey = match[1];
    const kvKey = `${WH_ATTENDANCE_MONTH_KV_PREFIX}${monthKey}`;
    const stored = await env.DITYA_SYNC_KV.get(kvKey, 'json').catch(() => null);
    if (stored?.records && typeof stored.records === 'object' && stored.records[recordKey]) {
      const mapObj = { ...stored.records };
      delete mapObj[recordKey];
      await env.DITYA_SYNC_KV.put(kvKey, JSON.stringify({ monthKey, records: mapObj }));
    }
    let sheetsDelete = { ok: true, status: 'unconfigured', message: '' };
    if (config.sheetsConnected && body?.deleteFromSheets !== false) {
      sheetsDelete = await sendSheetsControlWebhook(
        config.sheetsWebhookUrl,
        config.sheetsSecret,
        {
          type: 'delete_shift_attendance',
          shiftKey: recordKey,
          timestampWib: formatWibTimestampWorker(new Date(nowMs).toISOString()),
        },
        fetchImpl
      );
    }
    return jsonResponse({ ok: true, deleted: true, recordKey, sheetsDelete }, 200, request);
  }

  return jsonResponse({ error: 'Method not allowed' }, 405, request);
}

// =========================================================================
// Unified Realtime Notification Feed (KV-frugal ring buffer, 0 writes on GET)
// =========================================================================
function sanitizeRealtimeText(value, maxLen = 200) {
  return String(value || '')
    .replace(/\u2014/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

async function readRealtimeFeedState(env, nowMs = Date.now()) {
  if (!env?.DITYA_SYNC_KV) return { lastSeq: 0, events: [] };
  if (
    realtimeFeedMemCache.kvRef === env.DITYA_SYNC_KV &&
    realtimeFeedMemCache.payload &&
    nowMs - realtimeFeedMemCache.ts < 8000
  ) {
    return realtimeFeedMemCache.payload;
  }
  const raw = await env.DITYA_SYNC_KV.get(REALTIME_FEED_KV_KEY, 'json').catch(() => null);
  const events = Array.isArray(raw?.events) ? raw.events.filter((e) => e && typeof e === 'object') : [];
  const lastSeq = Number(raw?.lastSeq) || (events.length > 0 ? Math.max(...events.map((e) => Number(e.seq) || 0)) : 0);
  const payload = { lastSeq, events };
  realtimeFeedMemCache = { kvRef: env.DITYA_SYNC_KV, ts: nowMs, payload };
  return payload;
}

export async function appendRealtimeFeedEvent(env, eventInput, nowMs = Date.now()) {
  try {
    if (!env?.DITYA_SYNC_KV || !eventInput || typeof eventInput !== 'object') return null;
    const cleanId = sanitizeRealtimeText(eventInput.id || `evt_${nowMs}_${Math.random().toString(36).slice(2, 7)}`, 140);
    const current = await readRealtimeFeedState(env, nowMs);
    const existing = current.events.find((e) => e && e.id === cleanId);
    if (existing) {
      return existing;
    }

    const seq = Math.max((Number(current.lastSeq) || 0) + 1, Math.floor(nowMs));
    const safeTarget =
      typeof eventInput.targetPath === 'string' && eventInput.targetPath.startsWith('/')
        ? eventInput.targetPath.slice(0, 120)
        : '/#home';
    const newEvent = {
      seq,
      id: cleanId,
      category: sanitizeRealtimeText(eventInput.category || 'system', 32) || 'system',
      priority: eventInput.priority === 'normal' ? 'normal' : 'high',
      title: sanitizeRealtimeText(eventInput.title || 'Notifikasi Ditya Hub', 100),
      body: sanitizeRealtimeText(eventInput.body || '', 260),
      targetPath: safeTarget,
      createdAt: new Date(nowMs).toISOString(),
      createdAtMs: Math.floor(nowMs),
    };

    const nextEvents = [...current.events, newEvent].slice(-REALTIME_FEED_MAX_ITEMS);
    const nextState = { lastSeq: seq, events: nextEvents };
    await env.DITYA_SYNC_KV.put(REALTIME_FEED_KV_KEY, JSON.stringify(nextState));
    realtimeFeedMemCache = { kvRef: env.DITYA_SYNC_KV, ts: nowMs, payload: nextState };
    return newEvent;
  } catch {
    return null;
  }
}

export async function handleRealtimeFeedRequest(request, env, nowMs = Date.now()) {
  const origin = request.headers.get('Origin') || '';
  if (origin && !isOriginAllowed(origin)) {
    return jsonResponse({ error: 'Origin not allowed' }, 403, request);
  }

  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: buildCorsHeaders(request),
    });
  }

  if (!env?.DITYA_SYNC_KV) {
    return jsonResponse({ error: 'KV DITYA_SYNC_KV belum terkonfigurasi.' }, 503, request);
  }

  if (request.method === 'GET') {
    const url = new URL(request.url);
    const sinceRaw = Number(url.searchParams.get('since') || '0');
    const since = Number.isFinite(sinceRaw) && sinceRaw > 0 ? Math.floor(sinceRaw) : 0;
    const bootstrap = url.searchParams.get('bootstrap') === '1';
    const includeRecent = url.searchParams.get('includeRecent') === '1';

    const state = await readRealtimeFeedState(env, nowMs);
    const filteredEvents =
      since > 0
        ? state.events.filter((e) => Number(e.seq) > since)
        : includeRecent
          ? state.events
          : state.events.filter((e) => Number(e.createdAtMs) >= nowMs - 10 * 60 * 1000);

    let schedule;
    if (bootstrap) {
      const clock = getJakartaBriefingClock(nowMs);
      const quranToday = await readTodayQuranRecord(env, clock.todayIso).catch(() => ({}));
      schedule = {
        todayIso: clock.todayIso,
        tomorrowIso: clock.tomorrowIso,
        todayShift: resolveOwnerShiftFromRosterOrCycle(clock.todayIso),
        tomorrowShift: resolveOwnerShiftFromRosterOrCycle(clock.tomorrowIso),
        quranToday,
        serverTimeMs: Math.floor(nowMs),
      };
    }

    return jsonResponse(
      {
        ok: true,
        lastSeq: state.lastSeq,
        events: filteredEvents,
        ...(schedule ? { schedule } : {}),
      },
      200,
      request
    );
  }

  if (request.method === 'POST') {
    let body = {};
    try {
      body = await request.json();
    } catch {
      body = {};
    }
    if (body?.action === 'ping_test') {
      const ev = await appendRealtimeFeedEvent(
        env,
        {
          id: `ping:${nowMs}`,
          category: 'system',
          priority: 'high',
          title: sanitizeRealtimeText(body?.title || 'Tes Notifikasi Realtime Ditya Hub', 100),
          body: sanitizeRealtimeText(
            body?.body || 'Servis latar belakang aktif dan siap menerima semua notifikasi realtime.',
            260
          ),
          targetPath: '/#home',
        },
        nowMs
      );
      return jsonResponse({ ok: true, event: ev }, 200, request);
    }
    return jsonResponse({ error: 'Aksi realtime-feed tidak dikenali.' }, 400, request);
  }

  return jsonResponse({ error: 'Method not allowed' }, 405, request);
}

export function sanitizeHomeLayoutPayload(raw) {
  const input = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const validSet = new Set(VALID_HOME_WIDGET_IDS);

  const order = [];
  const seenOrder = new Set();
  if (Array.isArray(input.order)) {
    for (const id of input.order) {
      if (typeof id === 'string' && validSet.has(id) && !seenOrder.has(id)) {
        seenOrder.add(id);
        order.push(id);
      }
    }
  }
  for (const fallbackId of VALID_HOME_WIDGET_IDS) {
    if (!seenOrder.has(fallbackId)) {
      seenOrder.add(fallbackId);
      order.push(fallbackId);
    }
  }

  const rawSizes = input.sizes && typeof input.sizes === 'object' ? input.sizes : {};
  const sizes = {};
  for (const id of VALID_HOME_WIDGET_IDS) {
    sizes[id] = VALID_HOME_WIDGET_SIZES.has(rawSizes[id])
      ? rawSizes[id]
      : DEFAULT_HOME_WIDGET_SIZES[id];
  }

  const hidden = [];
  const seenHidden = new Set();
  if (Array.isArray(input.hidden)) {
    for (const id of input.hidden) {
      if (typeof id === 'string' && validSet.has(id) && !seenHidden.has(id)) {
        seenHidden.add(id);
        hidden.push(id);
      }
    }
  }
  if (hidden.length >= VALID_HOME_WIDGET_IDS.length) {
    hidden.length = 0;
  }

  const spatialTiltEnabled = input.spatialTiltEnabled !== false;
  const updatedAt =
    typeof input.updatedAt === 'string' && input.updatedAt.trim()
      ? input.updatedAt.trim().slice(0, 40)
      : '';

  return {
    order,
    sizes,
    hidden,
    spatialTiltEnabled,
    ...(updatedAt ? { updatedAt } : {}),
  };
}

export async function handleHomeLayoutRequest(request, env, nowMs = Date.now()) {
  const origin = request.headers.get('Origin') || '';
  if (origin && !isOriginAllowed(origin)) {
    return jsonResponse({ error: 'Origin not allowed' }, 403, request);
  }

  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: buildCorsHeaders(request),
    });
  }

  if (!env || !env.DITYA_SYNC_KV) {
    return jsonResponse({ error: 'KV namespace DITYA_SYNC_KV is not bound' }, 500, request);
  }

  if (request.method === 'GET') {
    const rawStored = await env.DITYA_SYNC_KV.get(HOME_LAYOUT_KV_KEY, 'json');
    const layout =
      rawStored && typeof rawStored === 'object' ? sanitizeHomeLayoutPayload(rawStored) : null;
    return jsonResponse({ layout }, 200, request);
  }

  if (request.method === 'POST') {
    let body;
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ error: 'Invalid JSON body' }, 400, request);
    }

    const sanitized = sanitizeHomeLayoutPayload(body);
    const saved = {
      ...sanitized,
      updatedAt: new Date(nowMs).toISOString(),
    };
    await env.DITYA_SYNC_KV.put(HOME_LAYOUT_KV_KEY, JSON.stringify(saved));
    return jsonResponse({ ok: true, layout: saved }, 200, request);
  }

  if (request.method === 'DELETE') {
    if (typeof env.DITYA_SYNC_KV.delete === 'function') {
      await env.DITYA_SYNC_KV.delete(HOME_LAYOUT_KV_KEY);
    } else {
      await env.DITYA_SYNC_KV.put(HOME_LAYOUT_KV_KEY, JSON.stringify(null));
    }
    return jsonResponse({ ok: true, layout: null }, 200, request);
  }

  return jsonResponse({ error: 'Method not allowed' }, 405, request);
}

const DEFAULT_PRODUCTIVITY_HABITS_WORKER = [
  {
    id: 'read-15m',
    title: 'Membaca 15 menit',
    detail: 'Buku, artikel bisnis, atau pengembangan diri',
    category: 'Wawasan',
    tone: 'cobalt',
    isDefault: true,
  },
  {
    id: 'podcast-1',
    title: 'Menonton 1 Podcast',
    detail: 'Minimal 1 episode topik bisnis, finansial, atau edukasi',
    category: 'Wawasan',
    tone: 'indigo',
    isDefault: true,
  },
  {
    id: 'english',
    title: 'Belajar Bahasa Inggris',
    detail: 'Kosakata, listening, atau latihan speaking harian',
    category: 'Skill',
    tone: 'violet',
    isDefault: true,
  },
  {
    id: 'lar-finance',
    title: 'Catat Pengeluaran di Lar Finance',
    detail: 'Catat transaksi harian agar arus kas modal usaha rapi',
    category: 'Keuangan',
    tone: 'emerald',
    isDefault: true,
  },
  {
    id: 'stretch-15m',
    title: 'Olahraga Ringan / Stretching 15 menit',
    detail: 'Peregangan dan gerak aktif setelah kerja shift atau perjalanan',
    category: 'Fisik',
    tone: 'amber',
    isDefault: true,
  },
];

function isIsoDateKey(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function sanitizeProductivityPayload(raw, nowMs = Date.now()) {
  const defaultIdSet = new Set(DEFAULT_PRODUCTIVITY_IDS);
  const seenIds = new Set(DEFAULT_PRODUCTIVITY_IDS);
  const customHabits = [];

  if (raw && typeof raw === 'object' && Array.isArray(raw.habits)) {
    for (const entry of raw.habits) {
      if (customHabits.length >= MAX_CUSTOM_PRODUCTIVITY_HABITS) break;
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
      const cleanId = String(entry.id || '')
        .trim()
        .replace(/[^a-zA-Z0-9_-]/g, '')
        .slice(0, 48);
      if (!cleanId || seenIds.has(cleanId) || defaultIdSet.has(cleanId)) continue;
      const title = String(entry.title || '').replace(/\s+/g, ' ').trim().slice(0, 64);
      if (!title) continue;
      const detail =
        String(entry.detail || '').replace(/\s+/g, ' ').trim().slice(0, 120) ||
        'Target produktivitas pribadi';
      const category =
        String(entry.category || '').replace(/\s+/g, ' ').trim().slice(0, 24) || 'Custom';
      const tone = VALID_PRODUCTIVITY_TONES.has(entry.tone) ? entry.tone : 'cobalt';
      seenIds.add(cleanId);
      customHabits.push({
        id: cleanId,
        title,
        detail,
        category,
        tone,
        isDefault: false,
      });
    }
  }

  const habits = [...DEFAULT_PRODUCTIVITY_HABITS_WORKER, ...customHabits];
  const validHabitIds = new Set(habits.map((h) => h.id));
  const minEpochDay = Math.floor(nowMs / 86_400_000) - MAX_PRODUCTIVITY_HISTORY_DAYS;
  const completions = {};

  if (raw && typeof raw === 'object' && raw.completions && typeof raw.completions === 'object') {
    const entries = Object.entries(raw.completions).sort((a, b) => a[0].localeCompare(b[0]));
    for (const [dateKey, list] of entries) {
      if (!isIsoDateKey(dateKey) || !Array.isArray(list)) continue;
      const [y, m, d] = dateKey.split('-').map(Number);
      const epochDay = Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
      if (epochDay < minEpochDay) continue;
      const uniqueIds = [];
      const seenDone = new Set();
      for (const candidate of list) {
        if (typeof candidate !== 'string') continue;
        if (!validHabitIds.has(candidate) || seenDone.has(candidate)) continue;
        seenDone.add(candidate);
        uniqueIds.push(candidate);
      }
      if (uniqueIds.length > 0) {
        completions[dateKey] = uniqueIds;
      }
    }
  }

  return {
    habits,
    completions,
    updatedAt:
      raw && typeof raw === 'object' && typeof raw.updatedAt === 'string' ? raw.updatedAt : '',
  };
}

export async function handleProductivityRequest(request, env, nowMs = Date.now()) {
  const origin = request.headers.get('Origin') || '';
  if (origin && !isOriginAllowed(origin)) {
    return jsonResponse({ error: 'Origin not allowed' }, 403, request);
  }

  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: buildCorsHeaders(request),
    });
  }

  if (!env || !env.DITYA_SYNC_KV) {
    return jsonResponse({ error: 'KV namespace DITYA_SYNC_KV is not bound' }, 500, request);
  }

  if (request.method === 'GET') {
    const rawStored = await env.DITYA_SYNC_KV.get(PRODUCTIVITY_KV_KEY, 'json');
    const store =
      rawStored && typeof rawStored === 'object'
        ? sanitizeProductivityPayload(rawStored, nowMs)
        : null;
    return jsonResponse({ store }, 200, request);
  }

  if (request.method === 'POST') {
    let body;
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ error: 'Invalid JSON body' }, 400, request);
    }

    const sanitized = sanitizeProductivityPayload(body, nowMs);
    const saved = {
      ...sanitized,
      updatedAt: new Date(nowMs).toISOString(),
    };
    await env.DITYA_SYNC_KV.put(PRODUCTIVITY_KV_KEY, JSON.stringify(saved));
    return jsonResponse({ ok: true, store: saved }, 200, request);
  }

  return jsonResponse({ error: 'Method not allowed' }, 405, request);
}

export function normalizeP2pRoomCode(raw) {
  const cleaned = String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 24);
  return cleaned || 'ditya-personal';
}

function pruneP2pRoomState(raw, nowMs) {
  const input = raw && typeof raw === 'object' ? raw : {};
  const peers = Array.isArray(input.peers)
    ? input.peers.filter(
        (p) =>
          p &&
          typeof p.id === 'string' &&
          p.id &&
          Number.isFinite(p.lastSeen) &&
          nowMs - p.lastSeen <= P2P_PEER_TTL_MS
      )
    : [];
  const signals = Array.isArray(input.signals)
    ? input.signals.filter(
        (s) =>
          s &&
          typeof s.id === 'string' &&
          typeof s.from === 'string' &&
          typeof s.to === 'string' &&
          VALID_P2P_SIGNAL_KINDS.has(s.kind) &&
          Number.isFinite(s.createdAt) &&
          nowMs - s.createdAt <= P2P_SIGNAL_TTL_MS
      )
    : [];
  return {
    peers: peers.slice(-MAX_P2P_PEERS),
    signals: signals.slice(-MAX_P2P_SIGNALS),
  };
}

export async function handleP2pSignalRequest(request, env, nowMs = Date.now()) {
  const origin = request.headers.get('Origin') || '';
  if (origin && !isOriginAllowed(origin)) {
    return jsonResponse({ error: 'Origin not allowed' }, 403, request);
  }

  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: buildCorsHeaders(request),
    });
  }

  if (!env || !env.DITYA_SYNC_KV) {
    return jsonResponse({ error: 'KV namespace DITYA_SYNC_KV is not bound' }, 500, request);
  }

  if (request.method === 'GET') {
    const reqUrl = new URL(request.url);
    const room = normalizeP2pRoomCode(reqUrl.searchParams.get('room'));
    const peerId = String(reqUrl.searchParams.get('peerId') || '').trim().slice(0, 64);
    const kvKey = `${P2P_ROOM_KV_PREFIX}${room}`;
    const rawState = await env.DITYA_SYNC_KV.get(kvKey, 'json');
    const state = pruneP2pRoomState(rawState, nowMs);

    return jsonResponse(
      {
        room,
        peers: state.peers.filter((p) => p.id !== peerId),
        signals: peerId ? state.signals.filter((s) => s.to === peerId) : [],
        serverNow: nowMs,
      },
      200,
      request
    );
  }

  if (request.method === 'POST') {
    let body;
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ error: 'Invalid JSON body' }, 400, request);
    }

    const action = typeof body?.action === 'string' ? body.action.trim() : '';
    const room = normalizeP2pRoomCode(body?.room);
    const kvKey = `${P2P_ROOM_KV_PREFIX}${room}`;
    const rawState = await env.DITYA_SYNC_KV.get(kvKey, 'json');
    const state = pruneP2pRoomState(rawState, nowMs);

    if (action === 'announce') {
      const peerId = typeof body?.peerId === 'string' ? body.peerId.trim().slice(0, 64) : '';
      if (!peerId) {
        return jsonResponse({ error: 'peerId wajib diisi' }, 400, request);
      }
      const nameRaw = typeof body?.name === 'string' ? body.name.trim().slice(0, 36) : '';
      const name = nameRaw || 'Perangkat Ditya';
      const deviceType = VALID_P2P_DEVICE_TYPES.has(body?.deviceType) ? body.deviceType : 'other';

      const others = state.peers.filter((p) => p.id !== peerId);
      const nextPeers = [...others, { id: peerId, name, deviceType, lastSeen: nowMs }].slice(
        -MAX_P2P_PEERS
      );
      const nextState = { peers: nextPeers, signals: state.signals };
      await env.DITYA_SYNC_KV.put(kvKey, JSON.stringify(nextState), { expirationTtl: 120 });

      return jsonResponse(
        {
          ok: true,
          room,
          peers: nextPeers.filter((p) => p.id !== peerId),
          signals: state.signals.filter((s) => s.to === peerId),
        },
        200,
        request
      );
    }

    if (action === 'signal') {
      const from = typeof body?.from === 'string' ? body.from.trim().slice(0, 64) : '';
      const to = typeof body?.to === 'string' ? body.to.trim().slice(0, 64) : '';
      const kind = typeof body?.kind === 'string' ? body.kind.trim() : '';
      if (!from || !to || !VALID_P2P_SIGNAL_KINDS.has(kind)) {
        return jsonResponse({ error: 'Parameter sinyal WebRTC tidak valid' }, 400, request);
      }
      const serialized = JSON.stringify(body?.payload ?? null);
      if (serialized.length > 32768) {
        return jsonResponse({ error: 'Payload SDP melebihi batas aman 32 KB' }, 400, request);
      }

      const signalId = `sig_${nowMs}_${Math.random().toString(36).slice(2, 8)}`;
      const entry = {
        id: signalId,
        from,
        to,
        kind,
        payload: body?.payload ?? null,
        createdAt: nowMs,
      };
      const nextSignals = [...state.signals, entry].slice(-MAX_P2P_SIGNALS);
      const nextState = { peers: state.peers, signals: nextSignals };
      await env.DITYA_SYNC_KV.put(kvKey, JSON.stringify(nextState), { expirationTtl: 120 });

      return jsonResponse({ ok: true, signalId }, 200, request);
    }

    if (action === 'ack') {
      const peerId = typeof body?.peerId === 'string' ? body.peerId.trim().slice(0, 64) : '';
      const ids = Array.isArray(body?.signalIds)
        ? new Set(body.signalIds.filter((v) => typeof v === 'string'))
        : new Set();
      if (!peerId || ids.size === 0) {
        return jsonResponse({ ok: true }, 200, request);
      }

      const nextSignals = state.signals.filter((s) => !(s.to === peerId && ids.has(s.id)));
      if (nextSignals.length !== state.signals.length) {
        await env.DITYA_SYNC_KV.put(
          kvKey,
          JSON.stringify({ peers: state.peers, signals: nextSignals }),
          { expirationTtl: 120 }
        );
      }
      return jsonResponse({ ok: true }, 200, request);
    }

    if (action === 'leave') {
      const peerId = typeof body?.peerId === 'string' ? body.peerId.trim().slice(0, 64) : '';
      if (!peerId) {
        return jsonResponse({ ok: true }, 200, request);
      }
      const nextPeers = state.peers.filter((p) => p.id !== peerId);
      const nextSignals = state.signals.filter((s) => s.from !== peerId && s.to !== peerId);
      if (nextPeers.length !== state.peers.length || nextSignals.length !== state.signals.length) {
        await env.DITYA_SYNC_KV.put(
          kvKey,
          JSON.stringify({ peers: nextPeers, signals: nextSignals }),
          { expirationTtl: 120 }
        );
      }
      return jsonResponse({ ok: true }, 200, request);
    }

    return jsonResponse({ error: 'Aksi signaling P2P tidak dikenali' }, 400, request);
  }

  return jsonResponse({ error: 'Method not allowed' }, 405, request);
}

function appendTeamSummaryLines(lines, shiftCode, teammates) {
  if (shiftCode !== '1' && shiftCode !== '2' && shiftCode !== '3') return;
  if (!teammates) return;
  const groupList = Array.isArray(teammates.groupCTeammates) ? teammates.groupCTeammates : [];
  const leadParts = [];
  if (Array.isArray(teammates.supervisors) && teammates.supervisors.length > 0) {
    leadParts.push(`<b>SPV:</b> ${escapeTgHtml(teammates.supervisors.join(', '))}`);
  }
  if (Array.isArray(teammates.leaders) && teammates.leaders.length > 0) {
    leadParts.push(`<b>Leader:</b> ${escapeTgHtml(teammates.leaders.join(', '))}`);
  }

  if (groupList.length === 0 && leadParts.length === 0) return;

  lines.push('');
  lines.push(`<b>Tim WH-A Shift ${escapeTgHtml(shiftCode)}</b>`);
  const blockLines = [];
  for (const member of groupList) {
    blockLines.push(`• ${escapeTgHtml(member)}`);
  }
  if (leadParts.length > 0) {
    if (blockLines.length > 0) blockLines.push('');
    blockLines.push(...leadParts);
  }
  lines.push(`<blockquote>${blockLines.join('\n')}</blockquote>`);
}

function appendWeatherLines(lines, label, weather) {
  if (!weather || !Array.isArray(weather.lines) || weather.lines.length === 0) return;
  lines.push('');
  lines.push(`<b>${escapeTgHtml(label)}</b>`);
  const blockLines = weather.lines.map((wLine) => `• ${escapeTgHtml(wLine)}`);
  blockLines.push(
    weather.needsRaincoat
      ? '<b>Peringatan:</b> Kemungkinan hujan, siapkan jas hujan!'
      : '<i>Info jalan: Cuaca relatif kondusif.</i>'
  );
  lines.push(`<blockquote>${blockLines.join('\n')}</blockquote>`);
}

function extractTelegramDropRetentionTag(rawText) {
  const clean = typeof rawText === 'string' ? rawText.trim() : '';
  let ttlMode = '24h';
  if (/(?:^|\s)#pin(?:\s|$)/i.test(clean)) {
    ttlMode = 'pinned';
  } else if (/(?:^|\s)#3(?:d|h|hari)(?:\s|$)/i.test(clean)) {
    ttlMode = '3d';
  }
  const stripped = clean
    .replace(/(?:^|\s)#(?:pin|3d|3h|3hari)(?=\s|$)/gi, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
  return { ttlMode, text: stripped };
}

async function saveTelegramDropItem(env, rawContent, nowMs) {
  if (!env?.DITYA_SYNC_KV) {
    return { ok: false, error: 'Penyimpanan Ditya Drop (KV) belum tersedia.' };
  }
  const parsedTag = extractTelegramDropRetentionTag(rawContent);
  const content = (parsedTag.text || rawContent.trim()).slice(0, MAX_DROP_CHARS);
  if (!content) {
    return { ok: false, error: 'Teks kosong.' };
  }
  const retention = resolveDropRetention(parsedTag.ttlMode, nowMs);
  const rawStored = await env.DITYA_SYNC_KV.get(DROP_KV_KEY, 'json');
  const { active: activeItems, expired: expiredItems } = partitionDropItems(rawStored, nowMs);
  if (expiredItems.length > 0) {
    await deleteDropImagesFromKv(env, expiredItems);
  }
  const newItem = {
    id: `drop_${nowMs}_${Math.random().toString(36).slice(2, 8)}`,
    label: 'Dari Telegram',
    content,
    source: 'telegram',
    ttlMode: retention.ttlMode,
    pinned: retention.pinned,
    createdAt: new Date(nowMs).toISOString(),
    expiresAt: retention.expiresAt,
    hasImage: false,
    hasFile: false,
  };
  const { kept: nextItems, evicted: evictedItems } = capDropItemsPreservingPinned(
    [newItem, ...activeItems],
    MAX_DROPS
  );
  await deleteDropImagesFromKv(env, evictedItems);
  await env.DITYA_SYNC_KV.put(DROP_KV_KEY, JSON.stringify(nextItems));
  await appendRealtimeFeedEvent(
    env,
    {
      id: `drop:${newItem.id}`,
      category: 'drop',
      priority: 'high',
      title: 'Ditya Drop dari Telegram',
      body: newItem.content,
      targetPath: '/?open=drop',
    },
    nowMs
  );
  return { ok: true, item: newItem, count: nextItems.length };
}

export async function saveTelegramPhotoDrop(
  env,
  msg,
  nowMs,
  token,
  fetchImpl = fetch
) {
  if (!env?.DITYA_SYNC_KV) {
    return { ok: false, error: 'Penyimpanan Ditya Drop (KV) belum tersedia.' };
  }

  let fileId = '';
  let explicitMime = '';
  let explicitFileName = '';
  let isDocUpload = false;

  if (Array.isArray(msg?.photo) && msg.photo.length > 0) {
    const withinLimit = msg.photo.filter(
      (p) => p && typeof p.file_id === 'string' && (!p.file_size || p.file_size <= MAX_DROP_FILE_BYTES)
    );
    const chosen = withinLimit[withinLimit.length - 1] || msg.photo[msg.photo.length - 1];
    if (!chosen || typeof chosen.file_id !== 'string') {
      return { ok: false, error: 'Foto dari Telegram tidak memiliki file_id yang valid.' };
    }
    if (chosen.file_size && chosen.file_size > MAX_DROP_FILE_BYTES) {
      return { ok: false, error: 'Ukuran foto Telegram melebihi batas maksimal 10 MB.' };
    }
    fileId = chosen.file_id;
  } else if (msg?.document && typeof msg.document.file_id === 'string') {
    isDocUpload = true;
    const docMime = String(msg.document.mime_type || '').toLowerCase();
    const docName = typeof msg.document.file_name === 'string' ? msg.document.file_name : '';
    const preCheck = resolveAllowedDropFile(docName, docMime);
    if (preCheck.error) {
      return { ok: false, error: preCheck.error };
    }
    if (msg.document.file_size && Number(msg.document.file_size) > MAX_DROP_FILE_BYTES) {
      return { ok: false, error: 'Ukuran file Telegram melebihi batas maksimal 10 MB.' };
    }
    fileId = msg.document.file_id;
    explicitMime = docMime;
    explicitFileName = docName;
  } else {
    return { ok: false, error: 'Lampiran file atau foto tidak ditemukan pada pesan.' };
  }

  const getFileRes = await fetchImpl(
    `https://api.telegram.org/bot${token}/getFile?file_id=${encodeURIComponent(fileId)}`
  );
  const getFileJson = await getFileRes.json().catch(() => ({}));
  const filePath = getFileJson?.result?.file_path;
  if (!getFileRes.ok || !getFileJson?.ok || typeof filePath !== 'string' || !filePath) {
    return { ok: false, error: 'Gagal mengambil lokasi file dari server Telegram.' };
  }

  const fileRes = await fetchImpl(`https://api.telegram.org/file/bot${token}/${filePath}`);
  if (!fileRes.ok) {
    return { ok: false, error: `Gagal mengunduh file dari Telegram (HTTP ${fileRes.status}).` };
  }

  const arrBuf = await fileRes.arrayBuffer();
  const bytes = new Uint8Array(arrBuf);
  if (!bytes || bytes.byteLength <= 0 || bytes.byteLength > MAX_DROP_FILE_BYTES) {
    return { ok: false, error: 'Ukuran file setelah diunduh tidak valid atau melebihi 10 MB.' };
  }

  const fallbackName = explicitFileName || filePath.split('/').pop() || (isDocUpload ? 'dokumen-telegram' : 'telegram-photo.jpg');
  const resolved = resolveAllowedDropFile(fallbackName, explicitMime);
  if (resolved.error) {
    return { ok: false, error: resolved.error };
  }

  const rawCaption = typeof msg?.caption === 'string' ? msg.caption.trim() : '';
  const cleanedWithoutCmd = rawCaption.replace(/^\/drop(?:@[a-z0-9_]+)?\s*/i, '').trim();
  const parsedTag = extractTelegramDropRetentionTag(cleanedWithoutCmd);
  const retention = resolveDropRetention(parsedTag.ttlMode, nowMs);
  const cleanedCaption = parsedTag.text;
  const label = cleanedCaption
    ? cleanedCaption.slice(0, 60)
    : resolved.category === 'image'
      ? 'Foto dari Telegram'
      : resolved.fileName.slice(0, 60);
  const content = cleanedCaption.slice(0, MAX_DROP_CHARS);

  const itemId = `drop_${nowMs}_${Math.random().toString(36).slice(2, 8)}`;
  await putDropBlobToKv(
    env,
    `${DROP_IMG_KV_PREFIX}${itemId}`,
    bytes,
    {
      contentType: resolved.mime,
      fileName: resolved.fileName,
      category: resolved.category,
    },
    retention.kvTtlSeconds
  );

  const rawStored = await env.DITYA_SYNC_KV.get(DROP_KV_KEY, 'json');
  const { active: activeItems, expired: expiredItems } = partitionDropItems(rawStored, nowMs);
  if (expiredItems.length > 0) {
    await deleteDropImagesFromKv(env, expiredItems);
  }
  const fileUrl = `/api/drop-image?id=${encodeURIComponent(itemId)}`;
  const isImage = resolved.category === 'image';
  const newItem = {
    id: itemId,
    label,
    content,
    source: 'telegram',
    ttlMode: retention.ttlMode,
    pinned: retention.pinned,
    createdAt: new Date(nowMs).toISOString(),
    expiresAt: retention.expiresAt,
    hasFile: true,
    fileCategory: resolved.category,
    fileName: resolved.fileName,
    fileMime: resolved.mime,
    fileSize: bytes.byteLength,
    fileUrl,
    ...(isImage
      ? {
          hasImage: true,
          imageName: resolved.fileName,
          imageMime: resolved.mime,
          imageSize: bytes.byteLength,
          imageUrl: fileUrl,
        }
      : { hasImage: false }),
  };

  const { kept: nextItems, evicted: evictedItems } = capDropItemsPreservingPinned(
    [newItem, ...activeItems],
    MAX_DROPS
  );
  await deleteDropImagesFromKv(env, evictedItems);
  await env.DITYA_SYNC_KV.put(DROP_KV_KEY, JSON.stringify(nextItems));
  await appendRealtimeFeedEvent(
    env,
    {
      id: `drop:${newItem.id}`,
      category: 'drop',
      priority: 'high',
      title: `Ditya Drop Telegram: ${newItem.label}`,
      body: newItem.content || `Lampiran ${resolved.fileName} masuk ke Ditya Drop.`,
      targetPath: '/?open=drop',
    },
    nowMs
  );

  return { ok: true, item: newItem, count: nextItems.length };
}

function formatQuranStatusCardHtml(todayLabel, quranToday = {}) {
  const row = (done, title, timeLabel) =>
    `${done ? '✓' : '○'} <b>${title}</b> · ${timeLabel} <i>(${done ? 'Sudah' : 'Belum'})</i>`;
  const doneCount =
    (quranToday.waqiah ? 1 : 0) +
    (quranToday.mulk ? 1 : 0) +
    (quranToday.baqarah_last3 ? 1 : 0);
  return [
    `<b>AlQuran PWA · Progres Wirid (${doneCount}/3)</b>`,
    `<i>${escapeTgHtml(todayLabel)}</i>`,
    '',
    `<blockquote>${row(quranToday.waqiah, "Al-Waqi'ah", 'Pagi')}\n${row(quranToday.mulk, 'Al-Mulk', 'Malam')}\n${row(quranToday.baqarah_last3, '3 Ayat Terakhir Al-Baqarah', 'Malam')}</blockquote>`,
    '',
    '<i>Ketuk tombol di bawah untuk ceklis atau sinkron instan ke Ditya Hub &amp; AlQuran PWA.</i>',
  ].join('\n');
}

async function applyTelegramQuranMutation(env, targetIds, mode, todayIso, nowMs) {
  if (!env?.DITYA_SYNC_KV) return null;
  const rawStored = await env.DITYA_SYNC_KV.get(KV_KEY, 'json');
  const currentState =
    rawStored && typeof rawStored === 'object' && rawStored.checks
      ? rawStored
      : { checks: {}, updatedAt: '' };
  const nextChecks = { ...(currentState.checks || {}) };
  const dayRecord = { ...(nextChecks[todayIso] || {}) };
  for (const rId of targetIds) {
    if (!VALID_ROUTINES.has(rId)) continue;
    if (mode === 'toggle') {
      if (dayRecord[rId]) {
        delete dayRecord[rId];
      } else {
        dayRecord[rId] = true;
      }
    } else {
      dayRecord[rId] = true;
    }
  }
  if (Object.keys(dayRecord).length > 0) {
    nextChecks[todayIso] = dayRecord;
  } else {
    delete nextChecks[todayIso];
  }
  const prunedChecks = pruneLast400Days(nextChecks);
  await env.DITYA_SYNC_KV.put(
    KV_KEY,
    JSON.stringify({ checks: prunedChecks, updatedAt: new Date(nowMs).toISOString() })
  );
  return prunedChecks[todayIso] || {};
}

async function saveTelegramHandoffItem(env, argText, nowMs) {
  if (!env?.DITYA_SYNC_KV) {
    return { ok: false, error: 'Penyimpanan Handoff (KV) belum tersedia.' };
  }
  const tokens = argText.trim().split(/\s+/).filter(Boolean);
  const urlToken = tokens.find((t) => /^https?:\/\/[^\s]+$/i.test(t));
  if (!urlToken) {
    return {
      ok: false,
      error: 'Format: <code>/handoff https://contoh.com Judul Opsional</code>',
    };
  }
  let fallbackHost = 'Tautan';
  try {
    fallbackHost = new URL(urlToken).hostname.replace(/^www\./, '') || 'Tautan';
  } catch {
    fallbackHost = 'Tautan';
  }
  const titleText = tokens
    .filter((t) => t !== urlToken)
    .join(' ')
    .trim()
    .slice(0, 80);

  const rawStored = await env.DITYA_SYNC_KV.get(HANDOFF_KV_KEY, 'json');
  const currentItems = Array.isArray(rawStored)
    ? rawStored.filter((item) => item && typeof item.id === 'string' && typeof item.url === 'string')
    : [];

  const newItem = {
    id: `ho_${nowMs}_${Math.random().toString(36).slice(2, 7)}`,
    url: urlToken.slice(0, 600),
    title: titleText || fallbackHost.slice(0, 80),
    note: 'Dikirim dari Telegram',
    fromDevice: 'HP',
    status: 'unread',
    createdAt: new Date(nowMs).toISOString(),
  };

  const nextItems = [newItem, ...currentItems].slice(0, MAX_HANDOFF_ITEMS);
  await env.DITYA_SYNC_KV.put(HANDOFF_KV_KEY, JSON.stringify(nextItems));
  await appendRealtimeFeedEvent(
    env,
    {
      id: `handoff:${newItem.id}`,
      category: 'handoff',
      priority: 'high',
      title: `Handoff dari Telegram: ${newItem.title}`,
      body: newItem.url,
      targetPath: '/#tools',
    },
    nowMs
  );
  return { ok: true, item: newItem };
}

async function buildTelegramPanelPayload(env, clock) {
  const todayCode = resolveOwnerShiftFromRosterOrCycle(clock.todayIso);
  const tomorrowCode = resolveOwnerShiftFromRosterOrCycle(clock.tomorrowIso);
  const quranToday = await readTodayQuranRecord(env, clock.todayIso);
  const quranDoneCount =
    (quranToday.waqiah ? 1 : 0) +
    (quranToday.mulk ? 1 : 0) +
    (quranToday.baqarah_last3 ? 1 : 0);

  const text = [
    `<b>Ditya Hub · Panel Kendali Cepat</b>`,
    `<i>${escapeTgHtml(clock.todayLabel)} · ${escapeTgHtml(clock.hhmm)} WIB</i>`,
    '',
    `<blockquote>• <b>Hari Ini:</b> ${escapeTgHtml(describeBriefingShift(todayCode))}\n• <b>Besok:</b> ${escapeTgHtml(describeBriefingShift(tomorrowCode))}\n• <b>Progres Wirid:</b> <code>${quranDoneCount}/3</code> surat</blockquote>`,
    '',
    '<i>Pilih tombol di bawah untuk lihat detail atau ceklis wirid instan.</i>',
  ].join('\n');

  return {
    text,
    replyMarkup: buildTelegramInlineKeyboard('control_panel'),
  };
}

function buildQuickCatatTelegramResponse(res) {
  if (!res || !res.ok) {
    return {
      text: [
        '<b>Gagal Mencatat Transaksi</b>',
        '',
        `<blockquote>${escapeTgHtml(res?.error || 'Terjadi kendala saat menyimpan transaksi.')}</blockquote>`,
      ].join('\n'),
      replyMarkup: null,
    };
  }
  const it = res.item;
  const sign = it.type === 'income' ? '+' : '-';
  const typeLabel = it.type === 'income' ? 'Pemasukan' : 'Pengeluaran';
  const modeNote =
    res.mode === 'supabase_live'
      ? '<i>Tersimpan langsung ke database Supabase Lar Finance.</i>'
      : '<i>Masuk antrean Ditya Hub dan akan tersinkron otomatis ke Lar Finance saat aplikasi dibuka.</i>';

  const lines = [
    `<b>Tercatat · ${typeLabel}</b>`,
    `<i>${escapeTgHtml(res.dateIso)}${it.timeWib ? ` · ${escapeTgHtml(it.timeWib)}` : ''}</i>`,
    '',
    `<blockquote>• <b>Nominal:</b> <code>${sign}${formatRupiahWorker(it.amount)}</code>\n• <b>Deskripsi:</b> ${escapeTgHtml(it.description)}\n• <b>Kategori:</b> ${escapeTgHtml(it.category)}\n• <b>Dompet:</b> ${escapeTgHtml(it.wallet)}</blockquote>`,
  ];

  if (res.safeToSpend && typeof res.safeToSpend.dailyAllowance === 'number') {
    const sts = res.safeToSpend;
    const remLabel =
      sts.remainingToday < 0
        ? `Lebih ${formatRupiahWorker(Math.abs(sts.remainingToday))}`
        : `Sisa ${formatRupiahWorker(sts.remainingToday)}`;
    lines.push('');
    lines.push(
      `<b>Jatah Aman Hari Ini:</b> <code>${remLabel}</code> <i>(dari ${formatRupiahWorker(sts.dailyAllowance)}/hari · H-${sts.daysRemaining} gajian)</i>`
    );
  }

  lines.push('');
  lines.push(modeNote);

  return {
    text: lines.join('\n'),
    replyMarkup: {
      inline_keyboard: [
        [
          { text: 'Batal / Hapus', callback_data: `fin:undo:${res.undoRef}:${res.dateIso}` },
          { text: 'Rekap Hari Ini', callback_data: `fin:refresh:${res.dateIso}` },
        ],
        [{ text: 'Buka Lar Finance', url: 'https://lar-finance.wahidityagilar6.workers.dev' }],
      ],
    },
  };
}

export async function executeTelegramBotCommandWithMarkup(
  rawText,
  env,
  { nowMs = Date.now(), fetchImpl = fetch } = {}
) {
  const trimmed = typeof rawText === 'string' ? rawText.trim() : '';
  if (!trimmed) {
    return {
      text: formatTelegramHelpText(),
      replyMarkup: buildTelegramInlineKeyboard('control_panel'),
    };
  }

  // Shortcut: plain URL sent without slash saves directly to Handoff
  if (!trimmed.startsWith('/')) {
    if (/^https?:\/\/[^\s]+/i.test(trimmed)) {
      const saved = await saveTelegramHandoffItem(env, trimmed, nowMs);
      if (!saved.ok) return { text: `Gagal menyimpan tautan: ${saved.error}`, replyMarkup: null };
      return {
        text: [
          '<b>Tersimpan ke Antrean Handoff</b>',
          '',
          `<blockquote>• <b>Judul:</b> ${escapeTgHtml(saved.item.title)}\n• <b>URL:</b> ${formatTelegramLink(saved.item.url, saved.item.url)}</blockquote>`,
          '',
          '<i>Buka tab Handoff di Ditya Hub untuk melanjutkan di laptop.</i>',
        ].join('\n'),
        replyMarkup: null,
      };
    }
    if (/^[+-]\s*(?:rp\.?\s*)?\d/i.test(trimmed)) {
      const res = await recordQuickTransactionFromWorker(env, trimmed, { nowMs, fetchImpl });
      return buildQuickCatatTelegramResponse(res);
    }
    return {
      text: 'Perintah tidak dikenali. Ketik <code>/help</code> atau <code>/panel</code> untuk asisten Ditya Hub.',
      replyMarkup: null,
    };
  }

  const spaceIdx = trimmed.search(/\s/);
  const head = (spaceIdx === -1 ? trimmed : trimmed.slice(0, spaceIdx)).toLowerCase();
  const cmd = head.slice(1).split('@')[0];
  const arg = spaceIdx === -1 ? '' : trimmed.slice(spaceIdx + 1).trim();

  const clock = getJakartaBriefingClock(nowMs);
  const todayCode = resolveOwnerShiftFromRosterOrCycle(clock.todayIso);
  const tomorrowCode = resolveOwnerShiftFromRosterOrCycle(clock.tomorrowIso);

  if (cmd === 'start' || cmd === 'help') {
    return {
      text: formatTelegramHelpText(),
      replyMarkup: buildTelegramInlineKeyboard('control_panel'),
    };
  }

  if (cmd === 'panel') {
    return buildTelegramPanelPayload(env, clock);
  }

  if (cmd === 'hariini') {
    const quranToday = await readTodayQuranRecord(env, clock.todayIso);
    let quranDoneCount = 0;
    for (const rId of VALID_ROUTINES) {
      if (quranToday[rId]) quranDoneCount += 1;
    }
    const teammates = findTeammatesForShift(clock.todayIso, todayCode);
    const weather = await fetchPilangsariBriefingWeather(clock.todayIso, todayCode, fetchImpl);

    const lines = [
      `<b>Ditya Hub · Info Hari Ini</b>`,
      `<i>${escapeTgHtml(clock.todayLabel)}</i>`,
      '',
      `<blockquote>• <b>Shift Hari Ini:</b> ${escapeTgHtml(describeBriefingShift(todayCode))}\n• <b>Besok (${escapeTgHtml(clock.tomorrowLabel)}):</b> ${escapeTgHtml(describeBriefingShift(tomorrowCode))}\n• <b>Progres Wirid:</b> <code>${quranDoneCount}/3</code> surat</blockquote>`,
    ];
    appendTeamSummaryLines(lines, todayCode, teammates);
    appendWeatherLines(lines, 'Cuaca Rute Pilangsari ⇄ PT Nabati', weather);
    lines.push('');
    lines.push('<i>Ketik <code>/jadwal</code> untuk ritme 7 hari atau pakai tombol cepat di bawah.</i>');
    lines.push(formatTelegramLink('https://ditya-hub.wahidityagilar6.workers.dev', 'Buka Ditya Hub'));
    return {
      text: lines.join('\n'),
      replyMarkup: buildTelegramInlineKeyboard('control_panel'),
    };
  }

  if (cmd === 'besok') {
    const teammates = findTeammatesForShift(clock.tomorrowIso, tomorrowCode);
    const weather = await fetchPilangsariBriefingWeather(clock.tomorrowIso, tomorrowCode, fetchImpl);
    const lines = [
      `<b>Ditya Hub · Info Besok</b>`,
      `<i>${escapeTgHtml(clock.tomorrowLabel)}</i>`,
      '',
      `<blockquote><b>Shift Besok:</b> ${escapeTgHtml(describeBriefingShift(tomorrowCode))}</blockquote>`,
    ];
    appendTeamSummaryLines(lines, tomorrowCode, teammates);
    appendWeatherLines(lines, `Prakiraan Cuaca (${clock.tomorrowLabel})`, weather);
    return {
      text: lines.join('\n'),
      replyMarkup: buildTelegramInlineKeyboard('subview_back'),
    };
  }

  if (cmd === 'jadwal') {
    if (!arg) {
      const rows = [];
      for (let i = 0; i < 7; i += 1) {
        const iso = addDaysUtcIso(clock.todayIso, i);
        const code = resolveOwnerShiftFromRosterOrCycle(iso);
        const label = formatShortWibDate(iso);
        const dayTag = i === 0 ? ' <b>(Hari Ini)</b>' : i === 1 ? ' <i>(Besok)</i>' : '';
        const shiftPill =
          code === 'OFF'
            ? '<code>OFF</code> Libur'
            : `<code>S${escapeTgHtml(code)}</code> · ${escapeTgHtml(getShiftStartEndTimes(code)?.start || '-')} WIB`;
        rows.push(`• <b>${escapeTgHtml(label)}</b>${dayTag}: ${shiftPill}`);
      }
      return {
        text: [
          `<b>Ritme 7 Hari Kedepan</b>`,
          `<i>Mulai ${escapeTgHtml(clock.todayLabel)}</i>`,
          '',
          `<blockquote>${rows.join('\n')}</blockquote>`,
          '',
          '<i>Ketik <code>/jadwal 18</code> untuk lihat detail rekan satu shift di tanggal tersebut.</i>',
        ].join('\n'),
        replyMarkup: null,
      };
    }

    const targetIso = resolveTelegramDateArg(arg, clock.todayIso);
    if (!targetIso) {
      return {
        text: 'Format tanggal tidak valid. Gunakan <code>/jadwal 18</code>, <code>/jadwal 18/12</code>, atau <code>/jadwal 2026-12-18</code>.',
        replyMarkup: null,
      };
    }
    const targetCode = resolveOwnerShiftFromRosterOrCycle(targetIso);
    const targetLabel = formatShortWibDate(targetIso);
    const teammates = findTeammatesForShift(targetIso, targetCode);

    const lines = [
      `<b>Ditya Hub · Jadwal ${escapeTgHtml(targetLabel)}</b>`,
      `<i>${escapeTgHtml(targetIso)}</i>`,
      '',
      `<blockquote><b>Status Shift:</b> ${escapeTgHtml(describeBriefingShift(targetCode))}</blockquote>`,
    ];
    appendTeamSummaryLines(lines, targetCode, teammates);

    const dayAfterTomorrowIso = addDaysUtcIso(clock.todayIso, 2);
    if (targetIso >= clock.todayIso && targetIso <= dayAfterTomorrowIso) {
      const weather = await fetchPilangsariBriefingWeather(targetIso, targetCode, fetchImpl);
      appendWeatherLines(lines, `Prakiraan Cuaca (${targetLabel})`, weather);
    }
    return { text: lines.join('\n'), replyMarkup: null };
  }

  if (cmd === 'cari') {
    if (arg.length < 2) {
      return {
        text: 'Masukkan minimal 2 huruf nama atau divisi. Contoh: <code>/cari Ajeng</code> atau <code>/cari Picker</code>',
        replyMarkup: null,
      };
    }
    const dayAfterIso = addDaysUtcIso(clock.todayIso, 2);
    const matches = searchPersonnelRoster(arg, [clock.todayIso, clock.tomorrowIso, dayAfterIso]);
    if (matches.length === 0) {
      return {
        text: `Personel dengan kata kunci <b>"${escapeTgHtml(arg)}"</b> tidak ditemukan di roster WH.`,
        replyMarkup: null,
      };
    }
    const fmtCode = (c) => (c === '1' || c === '2' || c === '3' ? `S${c}` : c || '-');
    const blocks = matches.map((p) => {
      const sToday = fmtCode(p.shifts[clock.todayIso]);
      const sTomorrow = fmtCode(p.shifts[clock.tomorrowIso]);
      const sDayAfter = fmtCode(p.shifts[dayAfterIso]);
      return [
        `<b>${escapeTgHtml(p.name)}</b>`,
        `<i>${escapeTgHtml(p.position)} · ${escapeTgHtml(p.warehouse)} ${escapeTgHtml(p.group)}</i>`,
        `Hari Ini: <code>${escapeTgHtml(sToday)}</code> · Besok: <code>${escapeTgHtml(sTomorrow)}</code> · Lusa: <code>${escapeTgHtml(sDayAfter)}</code>`,
      ].join('\n');
    });
    return {
      text: [
        `<b>Hasil Pencarian Roster "${escapeTgHtml(arg)}"</b> (${matches.length} cocok)`,
        '',
        `<blockquote>${blocks.join('\n\n')}</blockquote>`,
      ].join('\n'),
      replyMarkup: null,
    };
  }

  if (cmd === 'cuaca') {
    const weather = await fetchPilangsariBriefingWeather(clock.todayIso, todayCode, fetchImpl);
    if (!weather) {
      return {
        text: 'Data prakiraan cuaca Pilangsari ⇄ PT Nabati sedang tidak dapat diakses. Coba sebentar lagi.',
        replyMarkup: buildTelegramInlineKeyboard('subview_back'),
      };
    }
    const lines = [
      `<b>Cuaca Pilangsari ⇄ PT Nabati</b>`,
      `<i>${escapeTgHtml(clock.todayLabel)} · ${escapeTgHtml(describeBriefingShift(todayCode))}</i>`,
    ];
    appendWeatherLines(lines, 'Slot Prakiraan Hari Ini', weather);
    return {
      text: lines.join('\n'),
      replyMarkup: buildTelegramInlineKeyboard('subview_back'),
    };
  }

  if (cmd === 'status') {
    const checked = await runUptimeChecks(env, { sendAlerts: false }, fetchImpl);
    const items = checked.items || [];
    if (items.length === 0) {
      return {
        text: 'Monitor web belum memiliki daftar situs aktif.',
        replyMarkup: buildTelegramInlineKeyboard('subview_back'),
      };
    }
    const onlineCount = items.filter((item) => item.latest?.ok).length;
    const rows = items.map((item) => {
      const latest = item.latest;
      if (!latest) {
        return `○ <b>${escapeTgHtml(item.name)}</b> · Belum dicek`;
      }
      if (latest.ok) {
        return `✓ <b>${escapeTgHtml(item.name)}</b> · <code>${latest.ms} ms</code> · Uptime <code>${item.uptimePct ?? '-'}%</code>`;
      }
      const errLabel = latest.status > 0 ? `HTTP ${latest.status}` : latest.error || 'Down';
      return `✕ <b>${escapeTgHtml(item.name)}</b> · <code>${escapeTgHtml(errLabel)}</code> (<code>${latest.ms} ms</code>)`;
    });
    return {
      text: [
        `<b>Monitor Ekosistem Web · ${onlineCount}/${items.length} Online</b>`,
        `<i>Dicek pukul ${escapeTgHtml(clock.hhmm)} WIB</i>`,
        '',
        `<blockquote>${rows.join('\n')}</blockquote>`,
        '',
        formatTelegramLink('https://ditya-hub.wahidityagilar6.workers.dev', 'Lihat Grafik di Ditya Hub'),
      ].join('\n'),
      replyMarkup: buildTelegramInlineKeyboard('subview_back'),
    };
  }

  if (cmd === 'agenda') {
    if (!env?.DITYA_SYNC_KV) {
      return { text: 'Penyimpanan agenda kalender (KV) belum terhubung.', replyMarkup: null };
    }
    const rawAgendas = await env.DITYA_SYNC_KV.get(AGENDAS_KV_KEY, 'json');
    const upcoming = normalizeStoredAgendas(rawAgendas, clock.todayIso)
      .filter((item) => item.dateIso >= clock.todayIso)
      .slice(0, 8);
    if (upcoming.length === 0) {
      return {
        text: [
          '<b>Agenda Kalender Shift Ditya Hub</b>',
          '',
          '<blockquote>Belum ada agenda terdekat yang disematkan. Tambahkan lewat menu <b>Jadwal -> Kalender Bulanan</b> di Ditya Hub.</blockquote>',
        ].join('\n'),
        replyMarkup: buildTelegramInlineKeyboard('subview_back'),
      };
    }
    const lines = upcoming.map((item) => {
      const sCode = resolveOwnerShiftFromRosterOrCycle(item.dateIso);
      const noteText = item.note ? ` <i>(${escapeTgHtml(item.note)})</i>` : '';
      return `• <code>${escapeTgHtml(formatBriefingDateLabel(item.dateIso))}</code> · <b>[${escapeTgHtml(item.category)}]</b> ${escapeTgHtml(item.title)} (S${escapeTgHtml(sCode)})${noteText}`;
    });
    return {
      text: [
        `<b>Agenda Kalender Shift Terdekat (${upcoming.length})</b>`,
        '',
        `<blockquote>${lines.join('\n')}</blockquote>`,
        '',
        formatTelegramLink('https://ditya-hub.wahidityagilar6.workers.dev/#shift', 'Kelola Kalender di Ditya Hub'),
      ].join('\n'),
      replyMarkup: buildTelegramInlineKeyboard('subview_back'),
    };
  }

  if (cmd === 'drop') {
    if (!arg) {
      return {
        text: 'Ketik teks setelah perintah atau kirim foto langsung ke chat. Contoh: <code>/drop Nomor resi pengiriman 12345</code>',
        replyMarkup: null,
      };
    }
    const saved = await saveTelegramDropItem(env, arg, nowMs);
    if (!saved.ok) {
      return { text: `Gagal menyimpan ke Ditya Drop: ${escapeTgHtml(saved.error)}`, replyMarkup: null };
    }
    const preview = `${arg.slice(0, 120)}${arg.length > 120 ? '...' : ''}`;
    return {
      text: [
        '<b>Tersimpan ke Ditya Drop</b> <i>(berlaku 24 jam)</i>',
        '',
        `<blockquote>${escapeTgHtml(preview)}</blockquote>`,
        '',
        '<i>Ketuk ikon Clipboard di Ditya Hub untuk menyalin atau melihat QR Code-nya.</i>',
      ].join('\n'),
      replyMarkup: buildTelegramInlineKeyboard('drop_item', { itemId: saved.item.id }),
    };
  }

  if (cmd === 'handoff') {
    if (!arg) {
      return {
        text: 'Format: <code>/handoff https://elearning.ut.ac.id Modul Sesi 3</code>',
        replyMarkup: null,
      };
    }
    const saved = await saveTelegramHandoffItem(env, arg, nowMs);
    if (!saved.ok) return { text: `Gagal menyimpan Handoff: ${saved.error}`, replyMarkup: null };
    return {
      text: [
        '<b>Berhasil Masuk Antrean Handoff</b>',
        '',
        `<blockquote>• <b>Judul:</b> ${escapeTgHtml(saved.item.title)}\n• <b>URL:</b> ${formatTelegramLink(saved.item.url, saved.item.url)}</blockquote>`,
        '',
        '<i>Siap dilanjutkan kapan saja dari layar laptop di Ditya Hub.</i>',
      ].join('\n'),
      replyMarkup: null,
    };
  }

  if (cmd === 'quran') {
    const quranToday = await readTodayQuranRecord(env, clock.todayIso);
    return {
      text: formatQuranStatusCardHtml(clock.todayLabel, quranToday),
      replyMarkup: buildTelegramInlineKeyboard('quran_panel', { quranToday }),
    };
  }

  if (cmd === 'ceklis') {
    if (!env?.DITYA_SYNC_KV) {
      return {
        text: 'Penyimpanan sinkronisasi AlQuran PWA (KV) belum terhubung.',
        replyMarkup: null,
      };
    }
    const keyArg = arg.toLowerCase().replace(/[^a-z0-9]/g, '');
    let targetIds = [];
    if (keyArg === 'waqiah' || keyArg === 'alwaqiah') {
      targetIds = ['waqiah'];
    } else if (keyArg === 'mulk' || keyArg === 'almulk') {
      targetIds = ['mulk'];
    } else if (keyArg === 'baqarah' || keyArg === 'albaqarah' || keyArg === '3ayat' || keyArg === 'baqarahlast3') {
      targetIds = ['baqarah_last3'];
    } else if (keyArg === 'semua' || keyArg === 'all') {
      targetIds = ['waqiah', 'mulk', 'baqarah_last3'];
    } else {
      return {
        text: 'Pilih surat: <code>/ceklis waqiah</code>, <code>/ceklis mulk</code>, <code>/ceklis baqarah</code>, atau <code>/ceklis semua</code>',
        replyMarkup: null,
      };
    }

    const savedDay = (await applyTelegramQuranMutation(env, targetIds, 'set', clock.todayIso, nowMs)) || {};
    const doneCount =
      (savedDay.waqiah ? 1 : 0) +
      (savedDay.mulk ? 1 : 0) +
      (savedDay.baqarah_last3 ? 1 : 0);

    return {
      text: [
        `<b>Wirid ${escapeTgHtml(clock.todayLabel)} Tercatat!</b>`,
        '',
        `<blockquote><b>Progres Hari Ini:</b> <code>${doneCount}/3 Tuntas</code>\nOtomatis tersinkron ke Ditya Hub &amp; AlQuran PWA.</blockquote>`,
      ].join('\n'),
      replyMarkup: buildTelegramInlineKeyboard('quran_panel', { quranToday: savedDay }),
    };
  }

  if (cmd === 'lock') {
    if (!env?.DITYA_SYNC_KV) {
      return {
        text: 'Penyimpanan sinkronisasi keamanan (KV) belum terhubung.',
        replyMarkup: null,
      };
    }
    const { forceLockAt } = await triggerWorkerRemoteLock(env, nowMs, {
      source: 'telegram_command',
      deviceLabel: 'Telegram Bot (@DityaHub_Bot)',
    });
    const wibClock = getJakartaBriefingClock(nowMs);
    return {
      text: [
        '<b>Kunci Paksa Jarak Jauh Aktif</b>',
        '',
        `<blockquote>Semua sesi Ditya Hub di HP maupun laptop diperintahkan mengunci ulang otomatis.\n<b>Waktu Perintah:</b> <code>${escapeTgHtml(wibClock.todayLabel)} • ${escapeTgHtml(wibClock.hhmm)} WIB</code>\n<b>Stamp:</b> <code>${escapeTgHtml(forceLockAt)}</code></blockquote>`,
        '<i>Buka kembali memakai Face ID / Passkey atau PIN Privasi 6 digit Anda.</i>',
      ].join('\n'),
      replyMarkup: {
        inline_keyboard: [[{ text: 'Log Keamanan', callback_data: 'sec:log' }]],
      },
    };
  }

  if (cmd === 'catat') {
    const cleanArg = String(arg || '').trim();
    if (!cleanArg) {
      return {
        text: [
          '<b>Catat Cepat Lar Finance</b>',
          '',
          '<blockquote><b>Contoh Penggunaan:</b>\n• <code>/catat -25k kopi bca</code>\n• <code>/catat +150k omzet tunai</code>\n• <code>/catat keluar 18.500 bensin @cash #transport</code>\n• <code>/catat masuk 1.5jt gaji seabank</code>\n\n<i>Atau ketik langsung tanpa /catat, misalnya: <code>-25k makan siang bca</code></i></blockquote>',
        ].join('\n'),
        replyMarkup: null,
      };
    }
    const res = await recordQuickTransactionFromWorker(env, cleanArg, { nowMs, fetchImpl });
    return buildQuickCatatTelegramResponse(res);
  }

  if (cmd === 'transaksi') {
    const cleanArg = String(arg || '').trim();
    let targetIso = clock.todayIso;
    if (/^\d{4}-\d{2}-\d{2}$/.test(cleanArg)) {
      targetIso = cleanArg;
    } else if (/^\d{1,2}$/.test(cleanArg)) {
      const dayNum = Number(cleanArg);
      if (dayNum >= 1 && dayNum <= 31) {
        targetIso = `${clock.todayIso.slice(0, 8)}${String(dayNum).padStart(2, '0')}`;
      }
    }
    const recap = await fetchDailyFinanceRecap(env, targetIso, fetchImpl);
    const label = targetIso === clock.todayIso ? clock.todayLabel : formatIsoDateLabelWib(targetIso);
    const timeLabel = targetIso === clock.todayIso ? `${clock.hhmm} WIB` : 'Rekap Harian';
    return {
      text: buildFinanceRecapTelegramHtml({ dateLabel: label, recap, timeLabel }),
      replyMarkup: buildTelegramInlineKeyboard('finance_recap', { dateIso: targetIso }),
    };
  }

  if (cmd === 'wrapped') {
    const cleanArg = String(arg || '').trim();
    const targetIso = /^\d{4}-\d{2}-\d{2}$/.test(cleanArg) ? cleanArg : clock.todayIso;
    const data = await fetchWeeklyWrappedData(env, targetIso, fetchImpl);
    return {
      text: buildWeeklyWrappedTelegramHtml({
        startIso: data.startIso,
        endIso: data.endIso,
        data,
      }),
      replyMarkup: buildTelegramInlineKeyboard('weekly_wrapped', { dateIso: targetIso }),
    };
  }

  if (cmd === 'sholat') {
    const prayerInfo = getMajalengkaPrayerStatusWorker(
      clock.todayIso,
      clock.hourWib * 60 + clock.minuteWib,
      clock.tomorrowIso
    );
    return {
      text: buildPrayerTimesTelegramHtml({
        dateLabel: clock.todayLabel,
        clockHhmm: clock.hhmm,
        prayerInfo,
      }),
      replyMarkup: buildTelegramInlineKeyboard('subview_back'),
    };
  }

  if (cmd === 'tagihan') {
    const billsRes = await fetchFinanceBillsForWorker(env, clock.todayIso, fetchImpl);
    return {
      text: buildBillsTelegramHtml({
        dateLabel: clock.todayLabel,
        bills: billsRes.bills,
        unpaidTotal: billsRes.unpaidBillsTotal,
      }),
      replyMarkup: buildBillsInlineKeyboard(billsRes.bills),
    };
  }

  return {
    text: `Perintah <code>/${escapeTgHtml(cmd)}</code> tidak dikenali. Ketik <code>/help</code> atau <code>/panel</code> untuk melihat daftar perintah.`,
    replyMarkup: null,
  };
}

export async function executeTelegramBotCommand(
  rawText,
  env,
  options = {}
) {
  const result = await executeTelegramBotCommandWithMarkup(rawText, env, options);
  return result.text;
}

export async function handleTelegramCallbackQuery(
  cbQuery,
  env,
  { nowMs = Date.now(), fetchImpl = fetch } = {}
) {
  const token = env?.TELEGRAM_BOT_TOKEN;
  const chatId = env?.TELEGRAM_CHAT_ID;
  const msgChatId = cbQuery?.message?.chat?.id ?? cbQuery?.from?.id;
  if (!token || !chatId || String(msgChatId || '') !== String(chatId)) {
    if (token && cbQuery?.id) {
      await answerTelegramCallback(token, cbQuery.id, 'Akses ditolak.', true, fetchImpl);
    }
    return { handled: false, ignored: true };
  }

  const data = typeof cbQuery?.data === 'string' ? cbQuery.data.trim() : '';
  const messageId = cbQuery?.message?.message_id;
  const clock = getJakartaBriefingClock(nowMs);
  const todayCode = resolveOwnerShiftFromRosterOrCycle(clock.todayIso);

  if (data.startsWith('q:') || data.startsWith('qt:')) {
    const isToggle = data.startsWith('qt:');
    const target = data.slice(isToggle ? 3 : 2);
    let targetIds = [];
    if (target === 'waqiah') targetIds = ['waqiah'];
    else if (target === 'mulk') targetIds = ['mulk'];
    else if (target === 'baqarah') targetIds = ['baqarah_last3'];
    else if (target === 'night') targetIds = ['mulk', 'baqarah_last3'];
    else if (target === 'all') targetIds = ['waqiah', 'mulk', 'baqarah_last3'];

    if (!env?.DITYA_SYNC_KV || targetIds.length === 0) {
      await answerTelegramCallback(token, cbQuery.id, 'Data sinkron wirid tidak tersedia.', true, fetchImpl);
      return { handled: true };
    }

    const updatedDay =
      (await applyTelegramQuranMutation(
        env,
        targetIds,
        isToggle ? 'toggle' : 'set',
        clock.todayIso,
        nowMs
      )) || {};
    const html = formatQuranStatusCardHtml(clock.todayLabel, updatedDay);
    const markup = buildTelegramInlineKeyboard('quran_panel', { quranToday: updatedDay });

    await answerTelegramCallback(
      token,
      cbQuery.id,
      'Tersinkron ke Ditya Hub & AlQuran PWA',
      false,
      fetchImpl
    );
    if (messageId) {
      await editTelegramMessage(token, chatId, messageId, html, markup, fetchImpl);
    }
    return { handled: true, action: data };
  }

  if (data.startsWith('dd:')) {
    const targetId = data.slice(3);
    if (!env?.DITYA_SYNC_KV || !/^drop_[a-zA-Z0-9_]+$/.test(targetId)) {
      await answerTelegramCallback(token, cbQuery.id, 'Item Drop tidak ditemukan.', false, fetchImpl);
      return { handled: true };
    }

    const rawStored = await env.DITYA_SYNC_KV.get(DROP_KV_KEY, 'json');
    const activeItems = pruneExpiredDrops(rawStored, nowMs);
    const removedItems = activeItems.filter((item) => item.id === targetId);
    const nextItems = activeItems.filter((item) => item.id !== targetId);
    await deleteDropImagesFromKv(env, removedItems);
    await env.DITYA_SYNC_KV.put(DROP_KV_KEY, JSON.stringify(nextItems));

    await answerTelegramCallback(token, cbQuery.id, 'Dihapus dari Ditya Drop', false, fetchImpl);
    if (messageId) {
      await editTelegramMessage(
        token,
        chatId,
        messageId,
        '<b>Item Ditya Drop Dihapus</b>\n<i>Foto atau catatan telah dibersihkan dari antrean 24 jam.</i>',
        { inline_keyboard: [] },
        fetchImpl
      );
    }
    return { handled: true, action: 'delete_drop', deletedId: targetId };
  }

  if (data.startsWith('v:')) {
    const viewName = data.slice(2);
    let payload = null;
    if (viewName === 'panel') {
      payload = await buildTelegramPanelPayload(env, clock);
    } else if (viewName === 'tim') {
      const teammates = findTeammatesForShift(clock.todayIso, todayCode);
      const lines = [
        `<b>Tim WH-A Hari Ini (${escapeTgHtml(clock.todayLabel)})</b>`,
        `<blockquote><b>Shift:</b> ${escapeTgHtml(describeBriefingShift(todayCode))}</blockquote>`,
      ];
      appendTeamSummaryLines(lines, todayCode, teammates);
      if (todayCode === 'OFF') {
        lines.push('<i>Status hari ini OFF. Tidak ada rekan dinas WH-A untuk Anda hari ini.</i>');
      }
      payload = {
        text: lines.join('\n'),
        replyMarkup: buildTelegramInlineKeyboard('subview_back'),
      };
    } else if (
      viewName === 'cuaca' ||
      viewName === 'quran' ||
      viewName === 'besok' ||
      viewName === 'status' ||
      viewName === 'agenda'
    ) {
      payload = await executeTelegramBotCommandWithMarkup(`/${viewName}`, env, { nowMs, fetchImpl });
    }

    await answerTelegramCallback(token, cbQuery.id, '', false, fetchImpl);
    if (payload && messageId) {
      await editTelegramMessage(token, chatId, messageId, payload.text, payload.replyMarkup, fetchImpl);
    }
    return { handled: true, action: data };
  }

  if (data.startsWith('bill:pay:')) {
    const subId = data.slice(9).trim();
    const payRes = await paySubscriptionFromWorker(env, subId, { nowMs, fetchImpl });
    if (!payRes.ok) {
      await answerTelegramCallback(
        token,
        cbQuery.id,
        payRes.error || 'Gagal mencatat pembayaran tagihan.',
        true,
        fetchImpl
      );
      return { handled: true, action: 'bill_pay_error' };
    }
    const toastMsg = payRes.alreadyPaid
      ? 'Tagihan ini sudah lunas bulan ini.'
      : `${payRes.bill.name} dicatat lunas (${payRes.mode === 'supabase_live' ? 'Supabase' : 'Antrean'}).`;
    await answerTelegramCallback(token, cbQuery.id, toastMsg, false, fetchImpl);
    if (messageId) {
      await editTelegramMessage(
        token,
        chatId,
        messageId,
        buildBillsTelegramHtml({
          dateLabel: clock.todayLabel,
          bills: payRes.bills,
          unpaidTotal: payRes.unpaidBillsTotal,
        }),
        buildBillsInlineKeyboard(payRes.bills),
        fetchImpl
      );
    }
    return {
      handled: true,
      action: 'bill_pay',
      subId,
      mode: payRes.mode,
      alreadyPaid: Boolean(payRes.alreadyPaid),
    };
  }

  if (data === 'sec:lock') {
    const { forceLockAt } = await triggerWorkerRemoteLock(env, nowMs, {
      source: 'telegram_alert_btn',
      deviceLabel: 'Telegram Alert Button',
    });
    const wibClock = getJakartaBriefingClock(nowMs);
    await answerTelegramCallback(token, cbQuery.id, 'Semua sesi Ditya Hub dikunci paksa.', false, fetchImpl);
    if (messageId) {
      await editTelegramMessage(
        token,
        chatId,
        messageId,
        [
          '<b>Kunci Paksa Ditya Hub Diterapkan</b>',
          '',
          `<blockquote>Semua tab &amp; PWA aktif akan terkunci ulang saat menyinkronkan status.\n<b>Waktu:</b> <code>${escapeTgHtml(wibClock.todayLabel)} • ${escapeTgHtml(wibClock.hhmm)} WIB</code>\n<b>Stamp:</b> <code>${escapeTgHtml(forceLockAt)}</code></blockquote>`,
        ].join('\n'),
        { inline_keyboard: [[{ text: 'Log Keamanan', callback_data: 'sec:log' }]] },
        fetchImpl
      );
    }
    return { handled: true, action: 'sec_lock', forceLockAt };
  }

  if (data === 'sec:log') {
    const sentinel = await readSentinelState(env);
    const lines = [
      '<b>Security Sentinel Log Ditya Hub</b>',
      '',
      `<blockquote><b>Total Buka:</b> <code>${sentinel.unlockTotal}</code> · <b>Gagal PIN:</b> <code>${sentinel.failedTotal}</code> · <b>Intrusi (3x):</b> <code>${sentinel.intrusionTotal}</code></blockquote>`,
    ];
    const recent = sentinel.events.slice(0, 6);
    if (recent.length === 0) {
      lines.push('<i>Belum ada aktivitas keamanan tercatat.</i>');
    } else {
      lines.push('');
      for (const ev of recent) {
        const typeLabel =
          ev.type === 'pin_intrusion'
            ? `Peringatan ${ev.attempts || 3}x PIN salah`
            : ev.type === 'remote_lock'
              ? 'Kunci paksa jarak jauh'
              : ev.method === 'passkey'
                ? 'Terbuka (Face ID / Passkey)'
                : 'Terbuka (PIN Privasi)';
        const detail = [ev.deviceLabel, ev.ipHint].filter(Boolean).join(' • ');
        lines.push(`• <b>${escapeTgHtml(typeLabel)}</b> (${escapeTgHtml(ev.atWib || ev.at)}) · <code>${escapeTgHtml(detail)}</code>`);
      }
    }
    await answerTelegramCallback(token, cbQuery.id, '', false, fetchImpl);
    if (messageId) {
      await editTelegramMessage(
        token,
        chatId,
        messageId,
        lines.join('\n'),
        buildTelegramInlineKeyboard('subview_back'),
        fetchImpl
      );
    }
    return { handled: true, action: 'sec_log', count: recent.length };
  }

  if (data.startsWith('fin:refresh:')) {
    const rawDate = data.slice('fin:refresh:'.length).trim();
    const targetIso = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : clock.todayIso;
    const recap = await fetchDailyFinanceRecap(env, targetIso, fetchImpl);
    const label = targetIso === clock.todayIso ? clock.todayLabel : formatIsoDateLabelWib(targetIso);
    const timeLabel = targetIso === clock.todayIso ? `${clock.hhmm} WIB` : 'Rekap Harian';
    const html = buildFinanceRecapTelegramHtml({ dateLabel: label, recap, timeLabel });
    const markup = buildTelegramInlineKeyboard('finance_recap', { dateIso: targetIso });
    await answerTelegramCallback(token, cbQuery.id, 'Data transaksi diperbarui', false, fetchImpl);
    if (messageId) {
      await editTelegramMessage(token, chatId, messageId, html, markup, fetchImpl);
    }
    return { handled: true, action: 'fin_refresh', dateIso: targetIso };
  }

  if (data.startsWith('wrap:refresh:')) {
    const rawDate = data.slice('wrap:refresh:'.length).trim();
    const targetIso = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : clock.todayIso;
    const wrappedData = await fetchWeeklyWrappedData(env, targetIso, fetchImpl);
    const html = buildWeeklyWrappedTelegramHtml({
      startIso: wrappedData.startIso,
      endIso: wrappedData.endIso,
      data: wrappedData,
    });
    const markup = buildTelegramInlineKeyboard('weekly_wrapped', { dateIso: targetIso });
    await answerTelegramCallback(token, cbQuery.id, 'Rapor mingguan diperbarui', false, fetchImpl);
    if (messageId) {
      await editTelegramMessage(token, chatId, messageId, html, markup, fetchImpl);
    }
    return { handled: true, action: 'wrap_refresh', dateIso: targetIso };
  }

  if (data.startsWith('fin:undo:')) {
    const rest = data.slice('fin:undo:'.length);
    const parts = rest.split(':');
    const kind = parts[0] || '';
    const refId = parts[1] || '';
    const dateIso = parts[2] || clock.todayIso;
    const undoRes = await undoQuickTransactionFromWorker(env, kind, refId, dateIso, { fetchImpl });
    if (!undoRes.ok) {
      await answerTelegramCallback(token, cbQuery.id, undoRes.error || 'Gagal membatalkan', true, fetchImpl);
      return { handled: true, action: 'fin_undo_error', error: undoRes.error };
    }
    const removedLabel = undoRes.removedItem
      ? `${undoRes.removedItem.description} (${formatRupiahWorker(undoRes.removedItem.amount)})`
      : `ID ${refId}`;
    await answerTelegramCallback(token, cbQuery.id, 'Transaksi dibatalkan & dihapus', false, fetchImpl);
    if (messageId) {
      await editTelegramMessage(
        token,
        chatId,
        messageId,
        [
          '<b>Transaksi Dibatalkan</b>',
          '',
          `<blockquote>Catatan <b>${escapeTgHtml(removedLabel)}</b> telah dihapus dari ${kind === 'sb' ? 'Supabase Lar Finance' : 'antrean Ditya Hub'}.</blockquote>`,
        ].join('\n'),
        buildTelegramInlineKeyboard('finance_recap', { dateIso }),
        fetchImpl
      );
    }
    return { handled: true, action: 'fin_undo', kind, refId, dateIso };
  }

  await answerTelegramCallback(token, cbQuery.id, 'Aksi tidak dikenali.', false, fetchImpl);
  return { handled: false };
}

async function registerTelegramWebhookV2(token, env, fetchImpl = fetch) {
  const secretToken = await deriveTelegramWebhookSecret(token);

  const setWhRes = await fetchImpl(`https://api.telegram.org/bot${token}/setWebhook`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      url: PUBLIC_WEBHOOK_URL,
      secret_token: secretToken,
      allowed_updates: ['message', 'callback_query'],
      drop_pending_updates: false,
    }),
  });
  const setWhJson = await setWhRes.json().catch(() => ({}));
  if (!setWhRes.ok || !setWhJson?.ok) {
    return {
      ok: false,
      error: `Gagal mendaftarkan webhook Telegram: ${setWhJson?.description || setWhRes.status}`,
    };
  }

  const setCmdRes = await fetchImpl(`https://api.telegram.org/bot${token}/setMyCommands`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      commands: TELEGRAM_BOT_COMMANDS,
    }),
  });
  const setCmdJson = await setCmdRes.json().catch(() => ({}));
  if (!setCmdRes.ok || !setCmdJson?.ok) {
    return {
      ok: false,
      error: `Webhook aktif, namun gagal menyinkronkan menu perintah: ${setCmdJson?.description || setCmdRes.status}`,
    };
  }

  if (env?.DITYA_SYNC_KV && typeof env.DITYA_SYNC_KV.put === 'function') {
    await env.DITYA_SYNC_KV.put(TG_WEBHOOK_SCHEMA_KV_KEY, '2').catch(() => undefined);
  }
  return { ok: true };
}

export async function handleTelegramWebhookRequest(request, env, fetchImpl = fetch) {
  if (request.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405, request);
  }

  const token = env?.TELEGRAM_BOT_TOKEN;
  const chatId = env?.TELEGRAM_CHAT_ID;
  if (!token || !chatId) {
    return jsonResponse({ error: 'Telegram secrets are not configured' }, 503, request);
  }

  const expectedSecret = await deriveTelegramWebhookSecret(token);
  const providedSecret = request.headers.get('X-Telegram-Bot-Api-Secret-Token') || '';
  if (!providedSecret || providedSecret !== expectedSecret) {
    return jsonResponse({ error: 'Forbidden' }, 403, request);
  }

  let update;
  try {
    update = await request.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON' }, 400, request);
  }

  if (update?.callback_query) {
    const cbRes = await handleTelegramCallbackQuery(update.callback_query, env, { fetchImpl });
    return jsonResponse({ ok: true, callback: cbRes }, 200, request);
  }

  const msg = update?.message || update?.edited_message;
  if (!msg) {
    return jsonResponse({ ok: true, ignored: true }, 200, request);
  }

  if (String(msg.chat?.id || '') !== String(chatId)) {
    return jsonResponse({ ok: true, ignored: true }, 200, request);
  }

  const hasPhoto = Array.isArray(msg.photo) && msg.photo.length > 0;
  const hasDocument = Boolean(msg.document);

  if (hasPhoto || hasDocument) {
    const saved = await saveTelegramPhotoDrop(env, msg, Date.now(), token, fetchImpl);
    if (!saved.ok) {
      const failText = `<b>Gagal Menyimpan File ke Ditya AirDrop Pro</b>\n<i>${escapeTgHtml(saved.error || 'Terjadi kesalahan.')}</i>`;
      const failRes = await postTelegramText(token, chatId, failText, fetchImpl);
      return jsonResponse({ ok: true, photoDrop: false, replied: failRes.ok }, 200, request);
    }
    const rawBytes = saved.item.fileSize || saved.item.imageSize || 0;
    const sizeLabel =
      rawBytes >= 1024 * 1024
        ? `${(rawBytes / (1024 * 1024)).toFixed(2)} MB`
        : `${Math.max(1, Math.round(rawBytes / 1024))} KB`;
    const ttlLabel =
      saved.item.pinned || saved.item.ttlMode === 'pinned'
        ? 'Pin Permanen'
        : saved.item.ttlMode === '3d'
          ? 'berlaku 3 hari'
          : 'berlaku 24 jam';
    const fileLabel = saved.item.fileName || saved.item.imageName || 'lampiran';
    const captionLine = saved.item.content
      ? `\n• <b>Catatan:</b> ${escapeTgHtml(saved.item.content.slice(0, 100))}`
      : '';
    const replyHtml = [
      `<b>${saved.item.fileCategory === 'image' ? 'Foto' : 'File'} Masuk ke Ditya AirDrop Pro</b> <i>(${ttlLabel})</i>`,
      '',
      `<blockquote>• <b>File:</b> <code>${escapeTgHtml(fileLabel)}</code> (${sizeLabel})${captionLine}\n• <b>Antrean:</b> ${saved.count} item aktif</blockquote>`,
      '',
      '<i>Buka Ditya AirDrop Pro di laptop untuk unduh, pratinjau PDF, pin permanen, atau pindai QR Code.</i>',
    ].join('\n');
    const sendRes = await postTelegramText(
      token,
      chatId,
      replyHtml,
      fetchImpl,
      buildTelegramInlineKeyboard('drop_item', { itemId: saved.item.id })
    );
    return jsonResponse({ ok: true, photoDrop: true, itemId: saved.item.id, replied: sendRes.ok }, 200, request);
  }

  if (typeof msg.text !== 'string') {
    return jsonResponse({ ok: true, ignored: true }, 200, request);
  }

  const result = await executeTelegramBotCommandWithMarkup(msg.text, env, { fetchImpl });
  const sendRes = await postTelegramText(token, chatId, result.text, fetchImpl, result.replyMarkup);
  return jsonResponse({ ok: true, replied: sendRes.ok }, 200, request);
}

export async function handleTelegramWebhookSetupRequest(request, env, fetchImpl = fetch) {
  const origin = request.headers.get('Origin') || '';
  if (origin && !isOriginAllowed(origin)) {
    return jsonResponse({ error: 'Origin not allowed' }, 403, request);
  }

  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: buildCorsHeaders(request),
    });
  }

  const token = env?.TELEGRAM_BOT_TOKEN;
  const chatId = env?.TELEGRAM_CHAT_ID;
  if (!token || !chatId) {
    return jsonResponse(
      {
        configured: false,
        active: false,
        callbackEnabled: false,
        error: 'Secret TELEGRAM_BOT_TOKEN atau TELEGRAM_CHAT_ID belum dikonfigurasi.',
        commands: TELEGRAM_BOT_COMMANDS,
      },
      request.method === 'GET' ? 200 : 503,
      request
    );
  }

  if (request.method === 'GET') {
    try {
      const infoRes = await fetchImpl(`https://api.telegram.org/bot${token}/getWebhookInfo`);
      const infoJson = await infoRes.json().catch(() => ({}));
      const result = infoJson?.result || {};
      const activeUrl = typeof result.url === 'string' ? result.url : '';
      let callbackEnabled =
        Array.isArray(result.allowed_updates) && result.allowed_updates.includes('callback_query');

      // Seamlessly upgrade live webhook to accept callback_query & new /panel command
      if (activeUrl === PUBLIC_WEBHOOK_URL && !callbackEnabled) {
        const upgraded = await registerTelegramWebhookV2(token, env, fetchImpl).catch(() => ({ ok: false }));
        if (upgraded.ok) {
          callbackEnabled = true;
        }
      }

      return jsonResponse(
        {
          configured: true,
          active: activeUrl === PUBLIC_WEBHOOK_URL,
          callbackEnabled,
          url: activeUrl,
          pendingUpdateCount: Number(result.pending_update_count || 0),
          lastErrorMessage: typeof result.last_error_message === 'string' ? result.last_error_message : '',
          commands: TELEGRAM_BOT_COMMANDS,
        },
        200,
        request
      );
    } catch (err) {
      return jsonResponse(
        {
          configured: true,
          active: false,
          callbackEnabled: false,
          url: '',
          pendingUpdateCount: 0,
          lastErrorMessage: err instanceof Error ? err.message : 'Gagal menghubungi Telegram API.',
          commands: TELEGRAM_BOT_COMMANDS,
        },
        200,
        request
      );
    }
  }

  if (request.method === 'POST') {
    const reg = await registerTelegramWebhookV2(token, env, fetchImpl);
    if (!reg.ok) {
      return jsonResponse({ error: reg.error }, 502, request);
    }

    return jsonResponse(
      {
        ok: true,
        configured: true,
        active: true,
        callbackEnabled: true,
        url: PUBLIC_WEBHOOK_URL,
        commandsCount: TELEGRAM_BOT_COMMANDS.length,
        commands: TELEGRAM_BOT_COMMANDS,
      },
      200,
      request
    );
  }

  return jsonResponse({ error: 'Method not allowed' }, 405, request);
}

function uint8ToBase64UrlWorker(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToUint8Worker(b64u) {
  const clean = String(b64u || '');
  const padded = clean.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((clean.length + 3) % 4);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function resolveWebAuthnRpConfig(request) {
  const reqUrl = new URL(request.url);
  const originHeader = request.headers.get('Origin') || '';
  const isLocal = reqUrl.hostname === 'localhost' || reqUrl.hostname === '127.0.0.1';
  if (isLocal) {
    const validLocalOrigin =
      originHeader.startsWith('http://localhost:') || originHeader.startsWith('http://127.0.0.1:')
        ? originHeader
        : reqUrl.origin;
    return {
      rpID: reqUrl.hostname === '127.0.0.1' ? '127.0.0.1' : 'localhost',
      rpName: 'Ditya Hub',
      expectedOrigin: validLocalOrigin,
    };
  }
  return {
    rpID: 'ditya-hub.wahidityagilar6.workers.dev',
    rpName: 'Ditya Hub',
    expectedOrigin: 'https://ditya-hub.wahidityagilar6.workers.dev',
  };
}

function normalizeStoredPasskeys(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (item) =>
        item &&
        typeof item === 'object' &&
        typeof item.id === 'string' &&
        typeof item.publicKey === 'string'
    )
    .slice(0, MAX_STORED_PASSKEYS);
}

function sanitizeStoredPasskeys(passkeys) {
  return normalizeStoredPasskeys(passkeys).map((item) => ({
    id: item.id,
    label: typeof item.label === 'string' && item.label.trim() ? item.label.trim() : 'Perangkat',
    deviceType: item.deviceType === 'multiDevice' ? 'multiDevice' : 'singleDevice',
    backedUp: Boolean(item.backedUp),
    transports: Array.isArray(item.transports) ? item.transports : ['internal'],
    createdAt: typeof item.createdAt === 'string' ? item.createdAt : '',
    ...(typeof item.lastUsedAt === 'string' && item.lastUsedAt ? { lastUsedAt: item.lastUsedAt } : {}),
  }));
}

async function verifyServerPinAuthorization(rawPin, storedLock) {
  const pinStr = typeof rawPin === 'string' ? rawPin.trim() : '';
  if (!/^\d{4,6}$/.test(pinStr)) return false;
  if (!storedLock || storedLock.enabled !== true || !storedLock.pinSalt || !storedLock.pinHash) {
    return false;
  }
  const encoded = new TextEncoder().encode(`${storedLock.pinSalt}:${pinStr}`);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  const candidateHex = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
  return candidateHex === String(storedLock.pinHash).toLowerCase();
}

function maskClientIp(rawIp) {
  const clean = typeof rawIp === 'string' ? rawIp.split(',')[0].trim() : '';
  if (!clean) return 'local';
  if (clean.includes('.')) {
    const parts = clean.split('.');
    if (parts.length === 4) {
      return `${parts[0]}.${parts[1]}.x.x`;
    }
  }
  if (clean.includes(':')) {
    const hextets = clean.split(':').filter(Boolean);
    if (hextets.length >= 2) {
      return `${hextets[0]}:${hextets[1]}::x`;
    }
  }
  return 'masked';
}

function summarizeUserAgentDevice(rawUa) {
  const ua = typeof rawUa === 'string' ? rawUa : '';
  let os = 'Perangkat';
  if (/iPhone/i.test(ua)) os = 'iPhone';
  else if (/iPad/i.test(ua)) os = 'iPad';
  else if (/Android/i.test(ua)) os = 'Android';
  else if (/Windows NT/i.test(ua)) os = 'Windows';
  else if (/Macintosh|Mac OS X/i.test(ua)) os = 'Mac';
  else if (/Linux/i.test(ua)) os = 'Linux';

  let browser = '';
  if (/Edg\//i.test(ua)) browser = 'Edge';
  else if (/CriOS|Chrome\//i.test(ua)) browser = 'Chrome';
  else if (/FxiOS|Firefox\//i.test(ua)) browser = 'Firefox';
  else if (/Safari\//i.test(ua)) browser = 'Safari';

  return browser ? `${os} (${browser})` : os;
}

export function extractRequestSecurityContext(request) {
  const rawIp =
    request?.headers?.get('CF-Connecting-IP') ||
    request?.headers?.get('X-Forwarded-For') ||
    '';
  const ua = request?.headers?.get('User-Agent') || '';
  const city = typeof request?.cf?.city === 'string' ? request.cf.city.trim() : '';
  const country = typeof request?.cf?.country === 'string' ? request.cf.country.trim() : '';
  const location = [city, country].filter(Boolean).join(', ');
  return {
    ipHint: maskClientIp(rawIp),
    deviceLabel: summarizeUserAgentDevice(ua),
    ...(location ? { location } : {}),
  };
}

function normalizeSentinelState(raw) {
  const events = Array.isArray(raw?.events)
    ? raw.events
        .filter((item) => item && typeof item === 'object' && typeof item.id === 'string')
        .slice(0, MAX_SENTINEL_EVENTS)
    : [];
  return {
    failedTotal: Number.isFinite(Number(raw?.failedTotal)) ? Number(raw.failedTotal) : 0,
    intrusionTotal: Number.isFinite(Number(raw?.intrusionTotal)) ? Number(raw.intrusionTotal) : 0,
    unlockTotal: Number.isFinite(Number(raw?.unlockTotal)) ? Number(raw.unlockTotal) : 0,
    forceLockAt: typeof raw?.forceLockAt === 'string' ? raw.forceLockAt : '',
    events,
  };
}

export async function readSentinelState(env) {
  if (!env?.DITYA_SYNC_KV) {
    return normalizeSentinelState(null);
  }
  const raw = await env.DITYA_SYNC_KV.get(PRIVACY_SENTINEL_KV_KEY, 'json');
  return normalizeSentinelState(raw);
}

export async function appendSentinelEvent(env, eventInput, nowMs = Date.now()) {
  if (!env?.DITYA_SYNC_KV) return normalizeSentinelState(null);
  const current = await readSentinelState(env);
  const wibClock = getJakartaBriefingClock(nowMs);
  const atIso = new Date(nowMs).toISOString();
  const attemptsCount = Math.max(1, Number(eventInput?.attempts || 1));

  const entry = {
    id: `sec_${nowMs}_${Math.random().toString(36).slice(2, 8)}`,
    type: String(eventInput?.type || 'unlock_success'),
    method: String(eventInput?.method || 'pin'),
    label: typeof eventInput?.label === 'string' ? eventInput.label.slice(0, 60) : '',
    deviceLabel: typeof eventInput?.deviceLabel === 'string' ? eventInput.deviceLabel.slice(0, 48) : 'Perangkat',
    ipHint: typeof eventInput?.ipHint === 'string' ? eventInput.ipHint.slice(0, 32) : 'local',
    ...(typeof eventInput?.location === 'string' && eventInput.location
      ? { location: eventInput.location.slice(0, 48) }
      : {}),
    ...(eventInput?.type === 'pin_intrusion' ? { attempts: attemptsCount } : {}),
    at: atIso,
    atWib: `${wibClock.todayLabel} • ${wibClock.hhmm} WIB`,
  };

  const nextState = {
    failedTotal:
      current.failedTotal + (entry.type === 'pin_intrusion' ? attemptsCount : 0),
    intrusionTotal:
      current.intrusionTotal + (entry.type === 'pin_intrusion' ? 1 : 0),
    unlockTotal:
      current.unlockTotal + (entry.type === 'unlock_success' ? 1 : 0),
    forceLockAt:
      typeof eventInput?.forceLockAt === 'string' && eventInput.forceLockAt
        ? eventInput.forceLockAt
        : current.forceLockAt,
    events: [entry, ...current.events].slice(0, MAX_SENTINEL_EVENTS),
  };

  await env.DITYA_SYNC_KV.put(PRIVACY_SENTINEL_KV_KEY, JSON.stringify(nextState));
  if (entry.type === 'pin_intrusion' || entry.type === 'remote_lock') {
    await appendRealtimeFeedEvent(
      env,
      {
        id: `sec:${entry.id}`,
        category: 'security',
        priority: 'high',
        title:
          entry.type === 'pin_intrusion'
            ? 'Peringatan Keamanan: PIN Privasi Salah'
            : 'Kunci Jarak Jauh Diaktifkan',
        body:
          entry.type === 'pin_intrusion'
            ? `${attemptsCount} percobaan salah dari ${entry.deviceLabel} (${entry.atWib}).`
            : `Ditya Hub dikunci jarak jauh dari ${entry.deviceLabel} (${entry.atWib}).`,
        targetPath: '/#home',
      },
      nowMs
    );
  }
  return nextState;
}

export async function triggerWorkerRemoteLock(env, nowMs = Date.now(), meta = {}) {
  const forceLockAt = new Date(nowMs).toISOString();
  const rawStored = await env.DITYA_SYNC_KV.get(PRIVACY_LOCK_KV_KEY, 'json');
  if (rawStored && typeof rawStored === 'object' && rawStored.enabled === true) {
    await env.DITYA_SYNC_KV.put(
      PRIVACY_LOCK_KV_KEY,
      JSON.stringify({
        ...rawStored,
        forceLockAt,
        updatedAt: forceLockAt,
      })
    );
  }
  const sentinel = await appendSentinelEvent(
    env,
    {
      type: 'remote_lock',
      method: meta.source || 'remote',
      deviceLabel: meta.deviceLabel || 'Remote Lock',
      ipHint: meta.ipHint || 'control',
      location: meta.location || '',
      forceLockAt,
    },
    nowMs
  );
  return { forceLockAt, sentinel };
}

async function buildPreIssuedPasskeyAuth(request, env, storedPasskeys, nowMs = Date.now()) {
  if (!Array.isArray(storedPasskeys) || storedPasskeys.length === 0) {
    return null;
  }
  try {
    const { rpID, expectedOrigin } = resolveWebAuthnRpConfig(request);
    const options = await generateAuthenticationOptions({
      rpID,
      userVerification: 'required',
      allowCredentials: storedPasskeys.map((cred) => ({
        id: cred.id,
        transports: cred.transports,
      })),
    });
    const challengeToken = `pka_${nowMs}_${Math.random().toString(36).slice(2, 10)}`;
    await env.DITYA_SYNC_KV.put(
      `${PASSKEY_CHALLENGE_KV_PREFIX}${challengeToken}`,
      JSON.stringify({
        kind: 'auth',
        challenge: options.challenge,
        rpID,
        expectedOrigin,
      }),
      { expirationTtl: 300 }
    );
    return {
      options,
      challengeToken,
      issuedAt: new Date(nowMs).toISOString(),
    };
  } catch {
    return null;
  }
}

export async function handlePrivacySentinelRequest(
  request,
  env,
  nowMs = Date.now(),
  fetchImpl = fetch
) {
  const origin = request.headers.get('Origin') || '';
  if (origin && !isOriginAllowed(origin)) {
    return jsonResponse({ error: 'Origin not allowed' }, 403, request);
  }

  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: buildCorsHeaders(request),
    });
  }

  if (!env || !env.DITYA_SYNC_KV) {
    return jsonResponse({ error: 'KV namespace DITYA_SYNC_KV is not bound' }, 500, request);
  }

  if (request.method === 'GET') {
    const sentinel = await readSentinelState(env);
    return jsonResponse({ sentinel }, 200, request);
  }

  if (request.method === 'POST') {
    let body = {};
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ error: 'Invalid JSON body' }, 400, request);
    }

    const action = typeof body?.action === 'string' ? body.action.trim() : '';
    const ctx = extractRequestSecurityContext(request);
    const storedLock = await env.DITYA_SYNC_KV.get(PRIVACY_LOCK_KV_KEY, 'json');

    if (action === 'intrusion') {
      const attempts = Math.max(1, Math.min(20, Number(body?.attempts || 3)));
      const sentinel = await appendSentinelEvent(
        env,
        {
          type: 'pin_intrusion',
          method: 'pin',
          attempts,
          ...ctx,
        },
        nowMs
      );

      let telegramAlertSent = false;
      const cdKey = `${SENTINEL_ALERT_CD_KV_PREFIX}${ctx.ipHint}`;
      const existingCooldown = await env.DITYA_SYNC_KV.get(cdKey);
      if (!existingCooldown && env?.TELEGRAM_BOT_TOKEN && env?.TELEGRAM_CHAT_ID) {
        const wibClock = getJakartaBriefingClock(nowMs);
        const locationText = ctx.location ? `\n<b>Lokasi Perkiraan:</b> <code>${escapeTgHtml(ctx.location)}</code>` : '';
        const alertHtml = [
          '<b>PERINGATAN KEAMANAN DITYA HUB</b>',
          '',
          `<blockquote>Terdeteksi <b>${attempts}x percobaan PIN gagal</b> pada layar kunci Ditya Hub.\n<b>Perangkat:</b> <code>${escapeTgHtml(ctx.deviceLabel)}</code>\n<b>Jaringan:</b> <code>${escapeTgHtml(ctx.ipHint)}</code>${locationText}\n<b>Waktu:</b> <code>${escapeTgHtml(wibClock.todayLabel)} • ${escapeTgHtml(wibClock.hhmm)} WIB</code></blockquote>`,
          '<i>Jika ini bukan Anda, tekan tombol Kunci Semua Sesi di bawah sekarang.</i>',
        ].join('\n');

        const sendRes = await postTelegramText(
          env.TELEGRAM_BOT_TOKEN,
          env.TELEGRAM_CHAT_ID,
          alertHtml,
          fetchImpl,
          {
            inline_keyboard: [
              [
                { text: 'Kunci Semua Sesi', callback_data: 'sec:lock' },
                { text: 'Log Keamanan', callback_data: 'sec:log' },
              ],
            ],
          }
        );
        telegramAlertSent = Boolean(sendRes?.ok);
        if (telegramAlertSent) {
          await env.DITYA_SYNC_KV.put(cdKey, String(nowMs), { expirationTtl: 60 });
        }
      }

      return jsonResponse({ ok: true, sentinel, telegramAlertSent }, 200, request);
    }

    if (action === 'log-unlock') {
      const method = body?.method === 'passkey' ? 'passkey' : 'pin';
      const label = typeof body?.label === 'string' ? body.label.trim() : '';
      const sentinel = await appendSentinelEvent(
        env,
        {
          type: 'unlock_success',
          method,
          label,
          ...ctx,
        },
        nowMs
      );
      return jsonResponse({ ok: true, sentinel }, 200, request);
    }

    if (action === 'remote-lock') {
      const pinValid = await verifyServerPinAuthorization(body?.pin, storedLock);
      if (!pinValid) {
        return jsonResponse(
          { error: 'PIN saat ini diperlukan untuk mengunci paksa seluruh perangkat.' },
          401,
          request
        );
      }
      const { forceLockAt, sentinel } = await triggerWorkerRemoteLock(env, nowMs, {
        source: 'web_control',
        deviceLabel: ctx.deviceLabel,
        ipHint: ctx.ipHint,
        location: ctx.location,
      });
      return jsonResponse({ ok: true, forceLockAt, sentinel }, 200, request);
    }

    return jsonResponse({ error: 'Aksi Security Sentinel tidak dikenali.' }, 400, request);
  }

  return jsonResponse({ error: 'Method not allowed' }, 405, request);
}

export async function handlePrivacyLockRequest(request, env, nowMs = Date.now()) {
  const origin = request.headers.get('Origin') || '';
  if (origin && !isOriginAllowed(origin)) {
    return jsonResponse({ error: 'Origin not allowed' }, 403, request);
  }

  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: buildCorsHeaders(request),
    });
  }

  if (!env || !env.DITYA_SYNC_KV) {
    return jsonResponse({ error: 'KV namespace DITYA_SYNC_KV is not bound' }, 500, request);
  }

  if (request.method === 'GET') {
    const [rawStored, rawPasskeys] = await Promise.all([
      env.DITYA_SYNC_KV.get(PRIVACY_LOCK_KV_KEY, 'json'),
      env.DITYA_SYNC_KV.get(PRIVACY_LOCK_PASSKEYS_KV_KEY, 'json'),
    ]);
    const normalizedPasskeys = normalizeStoredPasskeys(rawPasskeys);
    let config = null;
    if (
      rawStored &&
      typeof rawStored === 'object' &&
      rawStored.enabled === true &&
      typeof rawStored.pinHash === 'string' &&
      typeof rawStored.pinSalt === 'string'
    ) {
      const sanitizedPasskeys = sanitizeStoredPasskeys(normalizedPasskeys);
      const preIssuedPasskeyAuth =
        sanitizedPasskeys.length > 0
          ? await buildPreIssuedPasskeyAuth(request, env, normalizedPasskeys, nowMs)
          : null;
      config = {
        ...rawStored,
        autoPromptBiometric: rawStored.autoPromptBiometric !== false,
        ...(typeof rawStored.forceLockAt === 'string' && rawStored.forceLockAt
          ? { forceLockAt: rawStored.forceLockAt }
          : {}),
        passkeys: sanitizedPasskeys,
        ...(preIssuedPasskeyAuth ? { passkeyAuth: preIssuedPasskeyAuth } : {}),
      };
    }
    return jsonResponse({ config }, 200, request);
  }

  if (request.method === 'POST') {
    let body;
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ error: 'Invalid JSON body' }, 400, request);
    }

    const pinHash = typeof body?.pinHash === 'string' ? body.pinHash.trim().toLowerCase() : '';
    const pinSalt = typeof body?.pinSalt === 'string' ? body.pinSalt.trim().toLowerCase() : '';
    const pinLength = Number(body?.pinLength);
    const autoLockRaw = Number(body?.autoLockMinutes);
    const autoLockMinutes = VALID_AUTO_LOCK_MINUTES.has(autoLockRaw) ? autoLockRaw : -1;
    const lockOnStartup = body?.lockOnStartup !== false;
    const autoPromptBiometric = body?.autoPromptBiometric !== false;

    if (!/^[0-9a-f]{64}$/.test(pinHash) || !/^[0-9a-f]{16,64}$/.test(pinSalt)) {
      return jsonResponse({ error: 'Format hash atau salt PIN tidak valid' }, 400, request);
    }
    if (!Number.isInteger(pinLength) || pinLength < 4 || pinLength > 6) {
      return jsonResponse({ error: 'Panjang PIN harus antara 4 sampai 6 angka' }, 400, request);
    }

    const existingStored = await env.DITYA_SYNC_KV.get(PRIVACY_LOCK_KV_KEY, 'json');
    const savedConfig = {
      enabled: true,
      pinHash,
      pinSalt,
      pinLength,
      autoLockMinutes,
      lockOnStartup,
      autoPromptBiometric,
      ...(typeof existingStored?.forceLockAt === 'string' && existingStored.forceLockAt
        ? { forceLockAt: existingStored.forceLockAt }
        : {}),
      updatedAt: new Date(nowMs).toISOString(),
    };
    await env.DITYA_SYNC_KV.put(PRIVACY_LOCK_KV_KEY, JSON.stringify(savedConfig));
    const rawPasskeys = await env.DITYA_SYNC_KV.get(PRIVACY_LOCK_PASSKEYS_KV_KEY, 'json');
    return jsonResponse(
      { ok: true, config: { ...savedConfig, passkeys: sanitizeStoredPasskeys(rawPasskeys) } },
      200,
      request
    );
  }

  if (request.method === 'DELETE') {
    if (typeof env.DITYA_SYNC_KV.delete === 'function') {
      await env.DITYA_SYNC_KV.delete(PRIVACY_LOCK_KV_KEY);
      await env.DITYA_SYNC_KV.delete(PRIVACY_LOCK_PASSKEYS_KV_KEY);
    } else {
      await env.DITYA_SYNC_KV.put(
        PRIVACY_LOCK_KV_KEY,
        JSON.stringify({ enabled: false, updatedAt: new Date().toISOString() })
      );
      await env.DITYA_SYNC_KV.put(PRIVACY_LOCK_PASSKEYS_KV_KEY, JSON.stringify([]));
    }
    return jsonResponse({ ok: true, config: null }, 200, request);
  }

  return jsonResponse({ error: 'Method not allowed' }, 405, request);
}

export async function handlePrivacyLockPasskeyRequest(request, env, nowMs = Date.now()) {
  const origin = request.headers.get('Origin') || '';
  if (origin && !isOriginAllowed(origin)) {
    return jsonResponse({ error: 'Origin not allowed' }, 403, request);
  }

  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: buildCorsHeaders(request),
    });
  }

  if (!env || !env.DITYA_SYNC_KV) {
    return jsonResponse({ error: 'KV namespace DITYA_SYNC_KV is not bound' }, 500, request);
  }

  const storedLock = await env.DITYA_SYNC_KV.get(PRIVACY_LOCK_KV_KEY, 'json');
  if (!storedLock || storedLock.enabled !== true) {
    return jsonResponse(
      { error: 'Aktifkan PIN Privasi terlebih dahulu sebelum mengelola Passkey.' },
      400,
      request
    );
  }

  const { rpID, rpName, expectedOrigin } = resolveWebAuthnRpConfig(request);
  const storedPasskeys = normalizeStoredPasskeys(
    await env.DITYA_SYNC_KV.get(PRIVACY_LOCK_PASSKEYS_KV_KEY, 'json')
  );

  if (request.method === 'DELETE') {
    const reqUrl = new URL(request.url);
    const credId = reqUrl.searchParams.get('id') || '';
    let body = {};
    try {
      body = await request.json();
    } catch {
      body = {};
    }
    const pinValid = await verifyServerPinAuthorization(body?.pin, storedLock);
    if (!pinValid) {
      return jsonResponse({ error: 'PIN saat ini tidak sesuai untuk menghapus Passkey.' }, 401, request);
    }
    if (!credId) {
      return jsonResponse({ error: 'ID Passkey wajib diisi.' }, 400, request);
    }
    const nextList = storedPasskeys.filter((item) => item.id !== credId);
    await env.DITYA_SYNC_KV.put(PRIVACY_LOCK_PASSKEYS_KV_KEY, JSON.stringify(nextList));
    return jsonResponse({ ok: true, passkeys: sanitizeStoredPasskeys(nextList) }, 200, request);
  }

  if (request.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405, request);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON body' }, 400, request);
  }

  const action = typeof body?.action === 'string' ? body.action.trim() : '';

  if (action === 'register-options') {
    const pinValid = await verifyServerPinAuthorization(body?.pin, storedLock);
    if (!pinValid) {
      return jsonResponse({ error: 'PIN saat ini tidak sesuai.' }, 401, request);
    }
    if (storedPasskeys.length >= MAX_STORED_PASSKEYS) {
      return jsonResponse(
        { error: `Maksimal ${MAX_STORED_PASSKEYS} Passkey perangkat tersimpan. Hapus perangkat lama terlebih dahulu.` },
        400,
        request
      );
    }

    const label =
      typeof body?.label === 'string' && body.label.trim()
        ? body.label.trim().slice(0, 40)
        : 'Perangkat Ini';

    const options = await generateRegistrationOptions({
      rpName,
      rpID,
      userName: 'gilar@ditya-hub',
      userDisplayName: 'Gilar Wahiditya',
      attestationType: 'none',
      excludeCredentials: storedPasskeys.map((cred) => ({
        id: cred.id,
        transports: cred.transports,
      })),
      authenticatorSelection: {
        residentKey: 'preferred',
        userVerification: 'required',
        authenticatorAttachment: 'platform',
      },
    });

    const challengeToken = `pkc_${nowMs}_${Math.random().toString(36).slice(2, 10)}`;
    await env.DITYA_SYNC_KV.put(
      `${PASSKEY_CHALLENGE_KV_PREFIX}${challengeToken}`,
      JSON.stringify({
        kind: 'register',
        challenge: options.challenge,
        rpID,
        expectedOrigin,
        label,
      }),
      { expirationTtl: 300 }
    );

    return jsonResponse({ options, challengeToken }, 200, request);
  }

  if (action === 'register-verify') {
    const challengeToken = typeof body?.challengeToken === 'string' ? body.challengeToken.trim() : '';
    const credResponse = body?.credential;
    if (!challengeToken || !credResponse || typeof credResponse !== 'object') {
      return jsonResponse({ error: 'Data verifikasi Passkey tidak lengkap.' }, 400, request);
    }

    const challengeKey = `${PASSKEY_CHALLENGE_KV_PREFIX}${challengeToken}`;
    const savedChallenge = await env.DITYA_SYNC_KV.get(challengeKey, 'json');
    if (typeof env.DITYA_SYNC_KV.delete === 'function') {
      await env.DITYA_SYNC_KV.delete(challengeKey);
    }

    if (!savedChallenge || savedChallenge.kind !== 'register' || !savedChallenge.challenge) {
      return jsonResponse({ error: 'Tantangan Passkey kedaluwarsa. Ulangi pendaftaran.' }, 400, request);
    }

    let verification;
    try {
      verification = await verifyRegistrationResponse({
        response: credResponse,
        expectedChallenge: savedChallenge.challenge,
        expectedOrigin: savedChallenge.expectedOrigin,
        expectedRPID: savedChallenge.rpID,
        requireUserVerification: false,
      });
    } catch (err) {
      return jsonResponse(
        { error: err instanceof Error ? err.message : 'Gagal memverifikasi kredensial Passkey.' },
        400,
        request
      );
    }

    if (!verification?.verified || !verification.registrationInfo?.credential) {
      return jsonResponse({ error: 'Pendaftaran Passkey belum terverifikasi.' }, 400, request);
    }

    const { credential, credentialDeviceType, credentialBackedUp } = verification.registrationInfo;
    const nowIso = new Date(nowMs).toISOString();
    const label =
      typeof body?.label === 'string' && body.label.trim()
        ? body.label.trim().slice(0, 40)
        : savedChallenge.label || 'Perangkat Ini';

    const newRecord = {
      id: credential.id,
      publicKey: uint8ToBase64UrlWorker(credential.publicKey),
      counter: Number(credential.counter || 0),
      transports: Array.isArray(credential.transports) && credential.transports.length > 0
        ? credential.transports
        : ['internal'],
      deviceType: credentialDeviceType === 'multiDevice' ? 'multiDevice' : 'singleDevice',
      backedUp: Boolean(credentialBackedUp),
      label,
      createdAt: nowIso,
      lastUsedAt: nowIso,
    };

    const nextList = [
      newRecord,
      ...storedPasskeys.filter((item) => item.id !== newRecord.id),
    ].slice(0, MAX_STORED_PASSKEYS);
    await env.DITYA_SYNC_KV.put(PRIVACY_LOCK_PASSKEYS_KV_KEY, JSON.stringify(nextList));
    return jsonResponse({ ok: true, passkeys: sanitizeStoredPasskeys(nextList) }, 201, request);
  }

  if (action === 'auth-options') {
    if (storedPasskeys.length === 0) {
      return jsonResponse({ error: 'Belum ada Passkey terdaftar.' }, 404, request);
    }

    const options = await generateAuthenticationOptions({
      rpID,
      userVerification: 'required',
      allowCredentials: storedPasskeys.map((cred) => ({
        id: cred.id,
        transports: cred.transports,
      })),
    });

    const challengeToken = `pka_${nowMs}_${Math.random().toString(36).slice(2, 10)}`;
    await env.DITYA_SYNC_KV.put(
      `${PASSKEY_CHALLENGE_KV_PREFIX}${challengeToken}`,
      JSON.stringify({
        kind: 'auth',
        challenge: options.challenge,
        rpID,
        expectedOrigin,
      }),
      { expirationTtl: 300 }
    );

    return jsonResponse({ options, challengeToken }, 200, request);
  }

  if (action === 'auth-verify') {
    const challengeToken = typeof body?.challengeToken === 'string' ? body.challengeToken.trim() : '';
    const credResponse = body?.credential;
    if (!challengeToken || !credResponse || typeof credResponse !== 'object') {
      return jsonResponse({ error: 'Data verifikasi Passkey tidak lengkap.' }, 400, request);
    }

    const challengeKey = `${PASSKEY_CHALLENGE_KV_PREFIX}${challengeToken}`;
    const savedChallenge = await env.DITYA_SYNC_KV.get(challengeKey, 'json');
    if (typeof env.DITYA_SYNC_KV.delete === 'function') {
      await env.DITYA_SYNC_KV.delete(challengeKey);
    }

    if (!savedChallenge || savedChallenge.kind !== 'auth' || !savedChallenge.challenge) {
      return jsonResponse({ error: 'Sesi verifikasi Passkey kedaluwarsa. Coba lagi.' }, 400, request);
    }

    const credId = typeof credResponse.id === 'string' ? credResponse.id : '';
    const matched = storedPasskeys.find((item) => item.id === credId);
    if (!matched) {
      return jsonResponse({ error: 'Passkey tidak terdaftar.' }, 404, request);
    }

    let verification;
    try {
      verification = await verifyAuthenticationResponse({
        response: credResponse,
        expectedChallenge: savedChallenge.challenge,
        expectedOrigin: savedChallenge.expectedOrigin,
        expectedRPID: savedChallenge.rpID,
        credential: {
          id: matched.id,
          publicKey: base64UrlToUint8Worker(matched.publicKey),
          counter: Number(matched.counter || 0),
          transports: matched.transports,
        },
        requireUserVerification: false,
      });
    } catch {
      return jsonResponse({ error: 'Verifikasi kriptografi biometrik gagal.' }, 401, request);
    }

    if (!verification?.verified) {
      return jsonResponse({ error: 'Verifikasi kriptografi biometrik gagal.' }, 401, request);
    }

    const nextList = storedPasskeys.map((item) =>
      item.id === matched.id
        ? {
            ...item,
            counter: Number(verification.authenticationInfo?.newCounter ?? item.counter),
            lastUsedAt: new Date(nowMs).toISOString(),
          }
        : item
    );
    await env.DITYA_SYNC_KV.put(PRIVACY_LOCK_PASSKEYS_KV_KEY, JSON.stringify(nextList));
    const secCtx = extractRequestSecurityContext(request);
    await appendSentinelEvent(
      env,
      {
        type: 'unlock_success',
        method: 'passkey',
        label: matched.label,
        ...secCtx,
      },
      nowMs
    );
    return jsonResponse(
      {
        ok: true,
        verified: true,
        matchedLabel: matched.label,
        passkeys: sanitizeStoredPasskeys(nextList),
      },
      200,
      request
    );
  }

  return jsonResponse({ error: 'Aksi Passkey tidak dikenali.' }, 400, request);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/api/quran-sync') {
      return handleQuranSyncRequest(request, env);
    }
    if (url.pathname === '/api/drop') {
      return handleDropRequest(request, env);
    }
    if (url.pathname === '/api/drop-image') {
      return handleDropImageRequest(request, env);
    }
    if (url.pathname === '/api/drop-file') {
      return handleDropFileUploadRequest(request, env);
    }
    if (url.pathname === '/api/shortcuts') {
      return handleShortcutsRequest(request, env);
    }
    if (url.pathname === '/api/handoff') {
      return handleHandoffRequest(request, env);
    }
    if (url.pathname === '/api/uptime') {
      return handleUptimeRequest(request, env);
    }
    if (url.pathname === '/api/privacy-lock') {
      return handlePrivacyLockRequest(request, env);
    }
    if (url.pathname === '/api/privacy-lock/passkey') {
      return handlePrivacyLockPasskeyRequest(request, env);
    }
    if (url.pathname === '/api/privacy-lock/sentinel') {
      return handlePrivacySentinelRequest(request, env);
    }
    if (url.pathname === '/api/agendas') {
      return handleAgendasRequest(request, env);
    }
    if (url.pathname === '/api/finance-daily-sync') {
      return handleFinanceDailySyncRequest(request, env);
    }
    if (url.pathname === '/api/finance-budget-config') {
      return handleFinanceBudgetConfigRequest(request, env);
    }
    if (url.pathname === '/api/finance-quick-queue') {
      return handleFinanceQuickQueueRequest(request, env);
    }
    if (url.pathname === '/api/finance-worker-auth') {
      return handleFinanceWorkerAuthRequest(request, env);
    }
    if (url.pathname === '/api/shortcut-config') {
      return handleShortcutConfigRequest(request, env);
    }
    if (url.pathname === '/api/shortcut') {
      return handleShortcutBridgeRequest(request, env);
    }
    if (url.pathname === '/api/public-roster') {
      return handlePublicRosterRequest(request, env);
    }
    if (url.pathname === '/api/wh-attendance-auth') {
      return handleWhAttendanceAuthRequest(request, env);
    }
    if (url.pathname === '/api/wh-attendance-config') {
      return handleWhAttendanceConfigRequest(request, env);
    }
    if (url.pathname === '/api/wh-attendance') {
      return handleWhAttendanceRequest(request, env);
    }
    if (url.pathname === '/api/realtime-feed') {
      return handleRealtimeFeedRequest(request, env);
    }
    if (url.pathname === '/api/home-layout') {
      return handleHomeLayoutRequest(request, env);
    }
    if (url.pathname === '/api/productivity') {
      return handleProductivityRequest(request, env);
    }
    if (url.pathname === '/api/p2p-signal') {
      return handleP2pSignalRequest(request, env);
    }
    if (url.pathname === '/api/telegram-briefing') {
      return handleTelegramBriefingRequest(request, env);
    }
    if (url.pathname === '/api/telegram-webhook') {
      return handleTelegramWebhookRequest(request, env);
    }
    if (url.pathname === '/api/telegram-webhook/setup') {
      return handleTelegramWebhookSetupRequest(request, env);
    }
    if (env && env.ASSETS && typeof env.ASSETS.fetch === 'function') {
      return env.ASSETS.fetch(request);
    }
    return new Response('Not found', { status: 404 });
  },
  async scheduled(event, env, ctx) {
    const ts = event?.scheduledTime || Date.now();
    const shouldCheckUptime = async () => {
      if (new Date(ts).getUTCMinutes() < 15) return true;
      if (!env?.DITYA_SYNC_KV) return false;
      const alerts = await env.DITYA_SYNC_KV.get(UPTIME_ALERTS_KV_KEY, 'json').catch(() => null);
      if (!alerts || typeof alerts !== 'object') return false;
      return Object.values(alerts).some((entry) => Boolean(entry?.isDown));
    };
    ctx.waitUntil(
      Promise.allSettled([
        runScheduledTelegramChecks(env, ts),
        shouldCheckUptime().then((runIt) =>
          runIt ? runUptimeChecks(env, { sendAlerts: true }) : null
        ),
      ])
    );
  },
};
