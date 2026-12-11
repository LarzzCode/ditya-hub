import {
  findTeammatesForShift,
  resolveGroupCShiftCycle,
  resolveOwnerShiftFromRosterOrCycle,
  searchPersonnelRoster,
} from './rosterData.js';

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
const MAX_DROPS = 12;
const MAX_DROP_CHARS = 4000;
const MAX_DROP_IMAGE_BYTES = 2 * 1024 * 1024;
const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);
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
    'Access-Control-Allow-Headers': 'Content-Type',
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
  const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
  const fallback = `lampiran.${ext}`;
  if (typeof name !== 'string') return fallback;
  const cleaned = name
    .trim()
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  if (!cleaned) return fallback;
  if (/\.(jpe?g|png|webp)$/i.test(cleaned)) return cleaned;
  return `${cleaned}.${ext}`;
}

function parseImageDataUrl(dataUrl, fallbackName) {
  if (typeof dataUrl !== 'string') {
    return { error: 'Format gambar tidak valid' };
  }
  const match = dataUrl.match(/^data:([^;]+);base64,([A-Za-z0-9+/=]+)$/);
  if (!match) {
    return { error: 'Data gambar harus berupa data URL base64 yang valid' };
  }
  const mime = match[1].toLowerCase();
  if (!ALLOWED_IMAGE_MIMES.has(mime)) {
    return { error: 'Format gambar harus JPEG, PNG, atau WebP' };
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

function pruneExpiredDrops(items, nowMs = Date.now()) {
  if (!Array.isArray(items)) return [];
  return items
    .filter(
      (item) =>
        item &&
        typeof item === 'object' &&
        typeof item.id === 'string' &&
        (typeof item.content === 'string' || item.hasImage === true) &&
        ((typeof item.content === 'string' && item.content.length > 0) || item.hasImage === true) &&
        Number(item.expiresAt) > nowMs
    )
    .slice(0, MAX_DROPS);
}

async function deleteDropImagesFromKv(env, items) {
  if (!env?.DITYA_SYNC_KV || typeof env.DITYA_SYNC_KV.delete !== 'function') return;
  for (const item of items) {
    if (item && item.hasImage && typeof item.id === 'string') {
      await env.DITYA_SYNC_KV.delete(`${DROP_IMG_KV_PREFIX}${item.id}`);
    }
  }
}

export async function handleDropRequest(request, env) {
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

  const nowMs = Date.now();
  const rawStored = await env.DITYA_SYNC_KV.get(DROP_KV_KEY, 'json');
  const activeItems = pruneExpiredDrops(rawStored, nowMs);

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

    const content = rawContent.slice(0, MAX_DROP_CHARS);
    const label = typeof body?.label === 'string' ? body.label.trim().slice(0, 60) : '';
    const itemId = `drop_${nowMs}_${Math.random().toString(36).slice(2, 8)}`;

    let imageMeta = { hasImage: false };
    if (rawImageDataUrl) {
      const parsed = parseImageDataUrl(rawImageDataUrl, body?.imageName);
      if (parsed.error) {
        return jsonResponse({ error: parsed.error }, 400, request);
      }
      await env.DITYA_SYNC_KV.put(`${DROP_IMG_KV_PREFIX}${itemId}`, parsed.bytes, {
        expirationTtl: 86400,
        metadata: {
          contentType: parsed.mime,
          fileName: parsed.fileName,
        },
      });
      imageMeta = {
        hasImage: true,
        imageName: parsed.fileName,
        imageMime: parsed.mime,
        imageSize: parsed.bytes.byteLength,
        imageUrl: `/api/drop-image?id=${encodeURIComponent(itemId)}`,
      };
    }

    const newItem = {
      id: itemId,
      label,
      content,
      createdAt: new Date(nowMs).toISOString(),
      expiresAt: nowMs + DROP_TTL_MS,
      ...imageMeta,
    };

    const combined = [newItem, ...activeItems];
    const nextItems = combined.slice(0, MAX_DROPS);
    const evictedItems = combined.slice(MAX_DROPS);
    await deleteDropImagesFromKv(env, evictedItems);

    await env.DITYA_SYNC_KV.put(DROP_KV_KEY, JSON.stringify(nextItems), {
      expirationTtl: 86400,
    });

    return jsonResponse({ item: newItem, items: nextItems }, 201, request);
  }

  if (request.method === 'DELETE') {
    const url = new URL(request.url);
    const deleteAll = url.searchParams.get('all') === '1';
    const targetId = url.searchParams.get('id') || '';

    const removedItems = deleteAll
      ? activeItems
      : activeItems.filter((item) => item.id === targetId);
    const nextItems = deleteAll
      ? []
      : activeItems.filter((item) => item.id !== targetId);

    await deleteDropImagesFromKv(env, removedItems);
    await env.DITYA_SYNC_KV.put(DROP_KV_KEY, JSON.stringify(nextItems), {
      expirationTtl: 86400,
    });

    return jsonResponse({ items: nextItems }, 200, request);
  }

  return jsonResponse({ error: 'Method not allowed' }, 405, request);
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
    return jsonResponse({ error: 'Invalid image id' }, 400, request);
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
    return jsonResponse({ error: 'Foto tidak ditemukan atau sudah kedaluwarsa' }, 404, request);
  }

  const mime = ALLOWED_IMAGE_MIMES.has(metadata?.contentType) ? metadata.contentType : 'image/jpeg';
  const fileName = sanitizeImageName(metadata?.fileName, mime);
  const isDownload = url.searchParams.get('download') === '1';

  return new Response(value, {
    status: 200,
    headers: {
      'Content-Type': mime,
      'Content-Disposition': `${isDownload ? 'attachment' : 'inline'}; filename="${fileName}"`,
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
      'https://api.open-meteo.com/v1/forecast?latitude=-6.715&longitude=108.235' +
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
        `${s.label} (${s.key.slice(11, 16)} WIB): ${temp}C, ${describeSimpleWmo(code)} (peluang hujan ${rain}%, angin ${wind} km/j)`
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

  return due;
}

export function buildScheduledTelegramMessage({
  type,
  todayLabel,
  shiftCode,
  teammates = null,
  weather = null,
  quranToday = {},
}) {
  if (type === 'daily_status') {
    const lines = [
      `Ditya Hub - Info Shift Hari Ini (${todayLabel})`,
      '',
      `Jadwal hari ini: ${describeBriefingShift(shiftCode)}`,
    ];
    if (shiftCode === 'OFF') {
      lines.push(
        'Status: Hari Libur (OFF). Tidak ada pengingat berangkat kerja hari ini. Manfaatkan untuk istirahat, wirid harian, dan belajar UT.'
      );
    } else if (shiftCode === '1') {
      lines.push('Pengingat berangkat ke WH-A sudah berjalan (06:00 WIB) dan pengingat pulang akan masuk pukul 13:00 WIB.');
    } else if (shiftCode === '2') {
      lines.push('Pengingat persiapan berangkat kerja akan dikirim pukul 12:30 WIB (1,5 jam sebelum masuk).');
    } else if (shiftCode === '3') {
      lines.push('Pengingat persiapan berangkat Shift 3 akan dikirim pukul 20:30 WIB (1,5 jam sebelum masuk).');
    }
    lines.push('');
    lines.push('Buka Ditya Hub: https://ditya-hub.wahidityagilar6.workers.dev');
    return lines.join('\n');
  }

  if (type === 'pre_depart') {
    const times = getShiftStartEndTimes(shiftCode) || { start: '06:00', end: '14:00' };
    const lines = [
      `Ditya Hub - Persiapan Berangkat Shift ${shiftCode} (${todayLabel})`,
      '',
      `Masuk pukul ${times.start} - ${times.end} WIB (berangkat 1,5 jam lagi).`,
    ];

    if (teammates) {
      if (Array.isArray(teammates.groupCTeammates) && teammates.groupCTeammates.length > 0) {
        lines.push('');
        lines.push(`Tim Group C WH-A yang masuk Shift ${shiftCode}:`);
        lines.push(`- ${teammates.groupCTeammates.join(', ')}`);
      }
      const leadParts = [];
      if (Array.isArray(teammates.supervisors) && teammates.supervisors.length > 0) {
        leadParts.push(`SPV: ${teammates.supervisors.join(', ')}`);
      }
      if (Array.isArray(teammates.leaders) && teammates.leaders.length > 0) {
        leadParts.push(`Leader: ${teammates.leaders.join(', ')}`);
      }
      if (leadParts.length > 0) {
        lines.push(`Pengawas Shift ${shiftCode}: ${leadParts.join(' | ')}`);
      }
    }

    if (weather && Array.isArray(weather.lines) && weather.lines.length > 0) {
      lines.push('');
      lines.push('Cuaca Rute Pilangsari <-> WH-A:');
      for (const wLine of weather.lines) {
        lines.push(`- ${wLine}`);
      }
      lines.push(
        weather.needsRaincoat
          ? 'Peringatan: Kemungkinan hujan di rute berangkat, siapkan jas hujan!'
          : 'Info jalan: Cuaca berangkat relatif kondusif.'
      );
    }

    lines.push('');
    lines.push('Jangan lupa ID card, bekal, dan cek kembali kondisi motor sebelum jalan.');
    return lines.join('\n');
  }

  if (type === 'pre_return') {
    const times = getShiftStartEndTimes(shiftCode) || { end: '14:00' };
    const lines = [
      `Ditya Hub - 1 Jam Menjelang Pulang Shift ${shiftCode} (${todayLabel})`,
      '',
      `Shift ${shiftCode} selesai pukul ${times.end} WIB (sekitar 1 jam lagi).`,
      'Segera rapikan pekerjaan akhir shift dan serah terima admin sebelum pulang.',
    ];

    if (weather && Array.isArray(weather.lines) && weather.lines.length > 0) {
      lines.push('');
      lines.push('Cuaca Perjalanan Pulang (WH-A -> Pilangsari):');
      for (const wLine of weather.lines) {
        lines.push(`- ${wLine}`);
      }
      lines.push(
        weather.needsRaincoat
          ? 'Peringatan: Siapkan jas hujan saat keluar gudang nanti.'
          : 'Info jalan: Cuaca perjalanan pulang relatif aman dari hujan.'
      );
    }

    lines.push('');
    lines.push('Hati-hati di jalan pulang menuju Pilangsari.');
    return lines.join('\n');
  }

  if (type === 'quran_morning') {
    return [
      `AlQuran PWA - Pengingat Wirid Pagi (${todayLabel})`,
      '',
      "Waktunya membaca Surat Al-Waqi'ah (QS. 56) di pagi hari.",
      "Setelah selesai, jangan lupa centang agar tersinkron otomatis ke Ditya Hub.",
      '',
      "Baca Al-Waqi'ah: https://alquranpwa.wahidityagilar6.workers.dev/?read=waqiah",
    ].join('\n');
  }

  if (type === 'quran_night') {
    const pending = [];
    if (!quranToday?.mulk) pending.push('Surat Al-Mulk (QS. 67)');
    if (!quranToday?.baqarah_last3) pending.push('3 Ayat Terakhir Al-Baqarah (284 - 286)');
    return [
      `AlQuran PWA - Pengingat Wirid Malam (${todayLabel})`,
      '',
      `Bacaan malam yang belum tercentang hari ini: ${pending.join(' & ')}.`,
      'Centang setelah selesai membaca agar progres harian di Ditya Hub tetap terjaga.',
      '',
      'Buka AlQuran PWA: https://alquranpwa.wahidityagilar6.workers.dev/?read=mulk',
    ].join('\n');
  }

  if (type === 'finance_daily') {
    return [
      `Lar Finance - Pengingat Catat Keuangan Harian (${todayLabel})`,
      '',
      'Sudahkah mencatat semua pemasukan dan pengeluaran hari ini di Lar Finance?',
      'Luangkan 1 menit sebelum istirahat agar sisa saldo modal usaha selalu akurat.',
      '',
      'Buka Lar Finance: https://lar-finance.wahidityagilar6.workers.dev',
    ].join('\n');
  }

  return `Ditya Hub (${todayLabel})`;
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
    ? `Ditya Hub - Briefing Malam (${todayLabel})`
    : `Ditya Hub - Briefing Pagi (${todayLabel})`;

  const lines = [
    header,
    '',
    `Jadwal Hari Ini (${todayLabel}): ${describeBriefingShift(todayCode)}`,
    `Jadwal Besok (${tomorrowLabel}): ${describeBriefingShift(tomorrowCode)}`,
  ];

  if (weather && Array.isArray(weather.lines) && weather.lines.length > 0) {
    lines.push('');
    lines.push(
      isEvening
        ? `Prakiraan Cuaca Besok (${tomorrowLabel}, Pilangsari <-> WH-A):`
        : 'Cuaca Rute Pilangsari <-> WH-A:'
    );
    for (const wLine of weather.lines) {
      lines.push(`- ${wLine}`);
    }
    lines.push(
      weather.needsRaincoat
        ? 'Catatan: Siapkan jas hujan sebelum berangkat.'
        : 'Catatan: Rute relatif aman dari hujan lebat.'
    );
  }

  lines.push('');
  lines.push(
    isEvening
      ? `Wirid Malam: Al-Mulk + 3 Ayat Terakhir Al-Baqarah (Progres hari ini: ${quranDoneCount}/3).`
      : `Wirid Pagi: Jangan lupa Al-Waqi'ah sebelum aktivitas (Progres hari ini: ${quranDoneCount}/3).`
  );
  lines.push('Buka Hub: https://ditya-hub.wahidityagilar6.workers.dev');
  return lines.join('\n');
}

async function postTelegramText(token, chatId, text, fetchImpl = fetch) {
  const tgRes = await fetchImpl(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: chatId,
      text,
      disable_web_page_preview: true,
    }),
  });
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

async function buildPayloadForNotificationItem(item, todayLabel, quranToday, fetchImpl = fetch) {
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
  if (!token || !chatId) {
    return { sentCount: 0, skipped: 'secrets_missing' };
  }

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

  for (const item of dueItems) {
    const dedupKey = `${TG_DEDUP_KV_PREFIX}${clock.todayIso}_${bucketHhmm}_${item.type}`;
    if (env?.DITYA_SYNC_KV) {
      const alreadySent = await env.DITYA_SYNC_KV.get(dedupKey);
      if (alreadySent) continue;
    }

    const text = await buildPayloadForNotificationItem(item, clock.todayLabel, quranToday, fetchImpl);
    const sendRes = await postTelegramText(token, chatId, text, fetchImpl);
    if (sendRes.ok) {
      sentCount += 1;
      if (env?.DITYA_SYNC_KV) {
        await env.DITYA_SYNC_KV.put(dedupKey, '1', { expirationTtl: 86400 });
      }
    }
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
      fetchImpl
    );
    const res = await postTelegramText(token, chatId, text, fetchImpl);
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
    if (teammates.groupCTeammates.length > 0) {
      text += `\n\nTim Group C (Shift ${focusCode}): ${teammates.groupCTeammates.join(', ')}`;
    }
  }

  const res = await postTelegramText(token, chatId, text, fetchImpl);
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
      if (canAlert && (!prevAlert.isDown || dueForRepeat)) {
        const alertMsg = [
          `Ditya Hub - ALERT WEB DOWN: ${target.name}`,
          '',
          `URL: ${target.url}`,
          `Status: ${sample.status > 0 ? `HTTP ${sample.status}` : sample.error || 'Tidak merespons'} (${sample.ms} ms)`,
          'Segera periksa layanan Cloudflare / Vercel / Supabase terkait.',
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
      if (canAlert && prevAlert.isDown) {
        const recoverMsg = [
          `Ditya Hub - WEB PULIH: ${target.name}`,
          '',
          `URL: ${target.url}`,
          `Kembali online (HTTP ${sample.status}, ${sample.ms} ms).`,
        ].join('\n');
        await postTelegramText(token, chatId, recoverMsg, fetchImpl).catch(() => undefined);
      }
      alertsMap[target.id] = { isDown: false, lastAlertAt: 0 };
    }
  }

  const checkedAt = new Date(nowMs).toISOString();
  await env.DITYA_SYNC_KV.put(UPTIME_HISTORY_KV_KEY, JSON.stringify(historyMap));
  await env.DITYA_SYNC_KV.put(UPTIME_ALERTS_KV_KEY, JSON.stringify(alertsMap));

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
  { command: 'hariini', description: 'Shift hari ini, rekan WH-A, cuaca, dan wirid' },
  { command: 'besok', description: 'Shift besok, rekan WH-A, dan prakiraan cuaca' },
  { command: 'jadwal', description: 'Jadwal 7 hari ke depan atau tanggal tertentu (/jadwal 18)' },
  { command: 'cari', description: 'Cari jadwal personel gudang (/cari Ajeng)' },
  { command: 'cuaca', description: 'Cuaca rute Pilangsari menuju PT Nabati hari ini' },
  { command: 'status', description: 'Cek online dan kecepatan 4 web Ditya Hub' },
  { command: 'drop', description: 'Simpan teks cepat ke Ditya Drop (/drop catatan)' },
  { command: 'handoff', description: 'Lempar link ke antrean baca laptop (/handoff https://...)' },
  { command: 'quran', description: 'Progres wirid Al-Waqiah, Al-Mulk, dan Al-Baqarah' },
  { command: 'ceklis', description: 'Centang wirid harian (/ceklis waqiah)' },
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
    'Ditya Hub Assistant (@DityaHermesbot)',
    '',
    'Perintah yang tersedia:',
    '/hariini - Shift hari ini, rekan WH-A, cuaca & progres wirid',
    '/besok - Shift besok, rekan WH-A & prakiraan cuaca',
    '/jadwal - Jadwal 7 hari ke depan (atau /jadwal 18)',
    '/cari <nama> - Cari jadwal personel gudang (contoh: /cari Ajeng)',
    '/cuaca - Cuaca rute Pilangsari <-> PT Nabati',
    '/status - Cek online & latency 4 web Ditya Hub',
    '/drop <teks> - Simpan catatan instan ke Ditya Drop',
    '/handoff <url> [judul] - Lempar link ke antrean laptop',
    '/quran - Lihat progres Al-Waqiah, Al-Mulk, Al-Baqarah',
    '/ceklis <waqiah|mulk|baqarah|semua> - Centang wirid hari ini',
    '',
    'Tips: Kirim URL langsung tanpa slash juga otomatis masuk ke antrean Handoff.',
  ].join('\n');
}

function appendTeamSummaryLines(lines, shiftCode, teammates) {
  if (shiftCode !== '1' && shiftCode !== '2' && shiftCode !== '3') return;
  if (!teammates) return;
  if (Array.isArray(teammates.groupCTeammates) && teammates.groupCTeammates.length > 0) {
    lines.push('');
    lines.push(`Tim Group C WH-A (Shift ${shiftCode}):`);
    lines.push(`- ${teammates.groupCTeammates.join(', ')}`);
  }
  const leadParts = [];
  if (Array.isArray(teammates.supervisors) && teammates.supervisors.length > 0) {
    leadParts.push(`SPV: ${teammates.supervisors.join(', ')}`);
  }
  if (Array.isArray(teammates.leaders) && teammates.leaders.length > 0) {
    leadParts.push(`Leader: ${teammates.leaders.join(', ')}`);
  }
  if (leadParts.length > 0) {
    lines.push(`Pengawas: ${leadParts.join(' | ')}`);
  }
}

function appendWeatherLines(lines, label, weather) {
  if (!weather || !Array.isArray(weather.lines) || weather.lines.length === 0) return;
  lines.push('');
  lines.push(`${label}:`);
  for (const wLine of weather.lines) {
    lines.push(`- ${wLine}`);
  }
  lines.push(
    weather.needsRaincoat
      ? 'Catatan jalan: Kemungkinan hujan, siapkan jas hujan!'
      : 'Catatan jalan: Cuaca relatif kondusif.'
  );
}

async function saveTelegramDropItem(env, rawContent, nowMs) {
  if (!env?.DITYA_SYNC_KV) {
    return { ok: false, error: 'Penyimpanan Ditya Drop (KV) belum tersedia.' };
  }
  const content = rawContent.trim().slice(0, MAX_DROP_CHARS);
  if (!content) {
    return { ok: false, error: 'Teks kosong.' };
  }
  const rawStored = await env.DITYA_SYNC_KV.get(DROP_KV_KEY, 'json');
  const activeItems = pruneExpiredDrops(rawStored, nowMs);
  const newItem = {
    id: `drop_${nowMs}_${Math.random().toString(36).slice(2, 8)}`,
    label: 'Dari Telegram',
    content,
    createdAt: new Date(nowMs).toISOString(),
    expiresAt: nowMs + DROP_TTL_MS,
    hasImage: false,
  };
  const nextItems = [newItem, ...activeItems].slice(0, MAX_DROPS);
  await env.DITYA_SYNC_KV.put(DROP_KV_KEY, JSON.stringify(nextItems), {
    expirationTtl: 86400,
  });
  return { ok: true, count: nextItems.length };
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
      error: 'Format: /handoff https://contoh.com Judul Opsional',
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
  return { ok: true, item: newItem };
}

export async function executeTelegramBotCommand(
  rawText,
  env,
  { nowMs = Date.now(), fetchImpl = fetch } = {}
) {
  const trimmed = typeof rawText === 'string' ? rawText.trim() : '';
  if (!trimmed) {
    return formatTelegramHelpText();
  }

  // Shortcut: plain URL sent without slash saves directly to Handoff
  if (!trimmed.startsWith('/')) {
    if (/^https?:\/\/[^\s]+/i.test(trimmed)) {
      const saved = await saveTelegramHandoffItem(env, trimmed, nowMs);
      if (!saved.ok) return `Gagal menyimpan tautan: ${saved.error}`;
      return [
        'Tersimpan ke Antrean Handoff Ditya Hub!',
        `Judul: ${saved.item.title}`,
        `URL: ${saved.item.url}`,
        'Buka tab Handoff di laptop untuk melanjutkan membaca.',
      ].join('\n');
    }
    return 'Perintah tidak dikenali. Ketik /help untuk melihat semua perintah asisten Ditya Hub.';
  }

  const spaceIdx = trimmed.search(/\s/);
  const head = (spaceIdx === -1 ? trimmed : trimmed.slice(0, spaceIdx)).toLowerCase();
  const cmd = head.slice(1).split('@')[0];
  const arg = spaceIdx === -1 ? '' : trimmed.slice(spaceIdx + 1).trim();

  const clock = getJakartaBriefingClock(nowMs);
  const todayCode = resolveOwnerShiftFromRosterOrCycle(clock.todayIso);
  const tomorrowCode = resolveOwnerShiftFromRosterOrCycle(clock.tomorrowIso);

  if (cmd === 'start' || cmd === 'help') {
    return formatTelegramHelpText();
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
      `Ditya Hub - Info Hari Ini (${clock.todayLabel})`,
      '',
      `Shift Anda: ${describeBriefingShift(todayCode)}`,
      `Besok (${clock.tomorrowLabel}): ${describeBriefingShift(tomorrowCode)}`,
      `Progres Wirid: ${quranDoneCount}/3 surat`,
    ];
    appendTeamSummaryLines(lines, todayCode, teammates);
    appendWeatherLines(lines, 'Cuaca Rute Pilangsari <-> WH-A', weather);
    lines.push('');
    lines.push('Buka Ditya Hub: https://ditya-hub.wahidityagilar6.workers.dev');
    return lines.join('\n');
  }

  if (cmd === 'besok') {
    const teammates = findTeammatesForShift(clock.tomorrowIso, tomorrowCode);
    const weather = await fetchPilangsariBriefingWeather(clock.tomorrowIso, tomorrowCode, fetchImpl);
    const lines = [
      `Ditya Hub - Info Besok (${clock.tomorrowLabel})`,
      '',
      `Shift Besok: ${describeBriefingShift(tomorrowCode)}`,
    ];
    appendTeamSummaryLines(lines, tomorrowCode, teammates);
    appendWeatherLines(lines, `Prakiraan Cuaca (${clock.tomorrowLabel})`, weather);
    return lines.join('\n');
  }

  if (cmd === 'jadwal') {
    if (!arg) {
      const lines = [`Ditya Hub - Ritme 7 Hari Kedepan (Mulai ${clock.todayLabel})`, ''];
      for (let i = 0; i < 7; i += 1) {
        const iso = addDaysUtcIso(clock.todayIso, i);
        const code = resolveOwnerShiftFromRosterOrCycle(iso);
        const label = formatShortWibDate(iso);
        const tag = i === 0 ? ' [Hari Ini]' : i === 1 ? ' [Besok]' : '';
        const shiftText =
          code === 'OFF' ? 'OFF (Libur)' : `Shift ${code} (${getShiftStartEndTimes(code)?.start || '-'})`;
        lines.push(`- ${label}${tag}: ${shiftText}`);
      }
      lines.push('');
      lines.push('Ketik /jadwal <tanggal> (contoh: /jadwal 18) untuk detail rekan satu shift.');
      return lines.join('\n');
    }

    const targetIso = resolveTelegramDateArg(arg, clock.todayIso);
    if (!targetIso) {
      return 'Format tanggal tidak valid. Gunakan /jadwal 18, /jadwal 18/12, atau /jadwal 2026-12-18.';
    }
    const targetCode = resolveOwnerShiftFromRosterOrCycle(targetIso);
    const targetLabel = formatShortWibDate(targetIso);
    const teammates = findTeammatesForShift(targetIso, targetCode);

    const lines = [
      `Ditya Hub - Jadwal ${targetLabel} (${targetIso})`,
      '',
      `Status Shift: ${describeBriefingShift(targetCode)}`,
    ];
    appendTeamSummaryLines(lines, targetCode, teammates);

    const dayAfterTomorrowIso = addDaysUtcIso(clock.todayIso, 2);
    if (targetIso >= clock.todayIso && targetIso <= dayAfterTomorrowIso) {
      const weather = await fetchPilangsariBriefingWeather(targetIso, targetCode, fetchImpl);
      appendWeatherLines(lines, `Prakiraan Cuaca (${targetLabel})`, weather);
    }
    return lines.join('\n');
  }

  if (cmd === 'cari') {
    if (arg.length < 2) {
      return 'Masukkan minimal 2 huruf nama atau divisi. Contoh: /cari Ajeng atau /cari Picker';
    }
    const dayAfterIso = addDaysUtcIso(clock.todayIso, 2);
    const matches = searchPersonnelRoster(arg, [clock.todayIso, clock.tomorrowIso, dayAfterIso]);
    if (matches.length === 0) {
      return `Personel dengan kata kunci "${arg}" tidak ditemukan di data roster WH.`;
    }
    const lines = [`Hasil Pencarian Roster "${arg}" (${matches.length} cocok):`, ''];
    for (const p of matches) {
      const sToday = p.shifts[clock.todayIso];
      const sTomorrow = p.shifts[clock.tomorrowIso];
      const sDayAfter = p.shifts[dayAfterIso];
      const fmtCode = (c) => (c === '1' || c === '2' || c === '3' ? `S${c}` : c || '-');
      lines.push(`- ${p.name} (${p.position} | ${p.warehouse} ${p.group})`);
      lines.push(
        `  Hari Ini (${clock.todayLabel}): ${fmtCode(sToday)} | Besok: ${fmtCode(sTomorrow)} | Lusa: ${fmtCode(sDayAfter)}`
      );
    }
    return lines.join('\n');
  }

  if (cmd === 'cuaca') {
    const weather = await fetchPilangsariBriefingWeather(clock.todayIso, todayCode, fetchImpl);
    if (!weather) {
      return 'Data prakiraan cuaca Pilangsari <-> WH-A sedang tidak dapat diakses. Coba sebentar lagi.';
    }
    const lines = [
      `Cuaca Pilangsari <-> PT Nabati (${clock.todayLabel})`,
      `Konteks Shift: ${describeBriefingShift(todayCode)}`,
    ];
    appendWeatherLines(lines, 'Slot Prakiraan Hari Ini', weather);
    return lines.join('\n');
  }

  if (cmd === 'status') {
    const checked = await runUptimeChecks(env, { sendAlerts: false }, fetchImpl);
    const items = checked.items || [];
    if (items.length === 0) {
      return 'Monitor web belum memiliki daftar situs aktif.';
    }
    const onlineCount = items.filter((item) => item.latest?.ok).length;
    const lines = [
      `Status Ekosistem Web Ditya Hub (${onlineCount}/${items.length} Online)`,
      '',
    ];
    for (const item of items) {
      const latest = item.latest;
      const statusText = !latest
        ? 'Belum dicek'
        : latest.ok
        ? `Online (${latest.ms} ms)`
        : `${latest.status > 0 ? `HTTP ${latest.status}` : latest.error || 'Down'} (${latest.ms} ms)`;
      lines.push(`- ${item.name}: ${statusText} | Uptime ${item.uptimePct ?? '-'}%`);
    }
    lines.push('');
    lines.push(`Dicek pada ${clock.hhmm} WIB.`);
    return lines.join('\n');
  }

  if (cmd === 'drop') {
    if (!arg) {
      return 'Ketik teks setelah perintah. Contoh: /drop Nomor resi pengiriman 12345';
    }
    const saved = await saveTelegramDropItem(env, arg, nowMs);
    if (!saved.ok) return `Gagal menyimpan ke Ditya Drop: ${saved.error}`;
    return [
      'Tersimpan ke Ditya Drop (berlaku 24 jam)!',
      `Isi: "${arg.slice(0, 120)}${arg.length > 120 ? '...' : ''}"`,
      'Ketuk ikon Clipboard di Ditya Hub untuk menyalin atau melihat QR Code-nya.',
    ].join('\n');
  }

  if (cmd === 'handoff') {
    if (!arg) {
      return 'Format: /handoff https://elearning.ut.ac.id Modul Sesi 3';
    }
    const saved = await saveTelegramHandoffItem(env, arg, nowMs);
    if (!saved.ok) return `Gagal menyimpan Handoff: ${saved.error}`;
    return [
      'Berhasil masuk Antrean Handoff!',
      `Judul: ${saved.item.title}`,
      `URL: ${saved.item.url}`,
    ].join('\n');
  }

  if (cmd === 'quran') {
    const quranToday = await readTodayQuranRecord(env, clock.todayIso);
    const mark = (done) => (done ? '[Sudah]' : '[Belum]');
    const doneCount =
      (quranToday.waqiah ? 1 : 0) +
      (quranToday.mulk ? 1 : 0) +
      (quranToday.baqarah_last3 ? 1 : 0);
    return [
      `AlQuran PWA - Progres Wirid (${clock.todayLabel}: ${doneCount}/3)`,
      '',
      `${mark(quranToday.waqiah)} Al-Waqi'ah (Pagi)`,
      `${mark(quranToday.mulk)} Al-Mulk (Malam)`,
      `${mark(quranToday.baqarah_last3)} 3 Ayat Terakhir Al-Baqarah (Malam)`,
      '',
      'Ketik /ceklis waqiah, /ceklis mulk, /ceklis baqarah, atau /ceklis semua untuk menandai selesai.',
    ].join('\n');
  }

  if (cmd === 'ceklis') {
    if (!env?.DITYA_SYNC_KV) {
      return 'Penyimpanan sinkronisasi AlQuran PWA (KV) belum terhubung.';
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
      return 'Pilih surat: /ceklis waqiah, /ceklis mulk, /ceklis baqarah, atau /ceklis semua';
    }

    const rawStored = await env.DITYA_SYNC_KV.get(KV_KEY, 'json');
    const currentState =
      rawStored && typeof rawStored === 'object' && rawStored.checks
        ? rawStored
        : { checks: {}, updatedAt: '' };
    const nextChecks = { ...(currentState.checks || {}) };
    const dayRecord = { ...(nextChecks[clock.todayIso] || {}) };
    for (const rId of targetIds) {
      dayRecord[rId] = true;
    }
    nextChecks[clock.todayIso] = dayRecord;
    const prunedChecks = pruneLast400Days(nextChecks);
    await env.DITYA_SYNC_KV.put(
      KV_KEY,
      JSON.stringify({ checks: prunedChecks, updatedAt: new Date(nowMs).toISOString() })
    );

    const savedDay = prunedChecks[clock.todayIso] || {};
    const doneCount =
      (savedDay.waqiah ? 1 : 0) +
      (savedDay.mulk ? 1 : 0) +
      (savedDay.baqarah_last3 ? 1 : 0);

    return [
      `Wirid ${clock.todayLabel} berhasil dicentang!`,
      `Progres Hari Ini: ${doneCount}/3 Tuntas`,
      'Otomatis tersinkron ke Ditya Hub & AlQuran PWA.',
    ].join('\n');
  }

  return `Perintah /${cmd} tidak dikenali. Ketik /help untuk melihat daftar perintah.`;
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

  const msg = update?.message || update?.edited_message;
  if (!msg || typeof msg.text !== 'string') {
    return jsonResponse({ ok: true, ignored: true }, 200, request);
  }

  if (String(msg.chat?.id || '') !== String(chatId)) {
    return jsonResponse({ ok: true, ignored: true }, 200, request);
  }

  const replyText = await executeTelegramBotCommand(msg.text, env, { fetchImpl });
  const sendRes = await postTelegramText(token, chatId, replyText, fetchImpl);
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
      return jsonResponse(
        {
          configured: true,
          active: activeUrl === PUBLIC_WEBHOOK_URL,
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
    const secretToken = await deriveTelegramWebhookSecret(token);

    const setWhRes = await fetchImpl(`https://api.telegram.org/bot${token}/setWebhook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        url: PUBLIC_WEBHOOK_URL,
        secret_token: secretToken,
        allowed_updates: ['message'],
        drop_pending_updates: false,
      }),
    });
    const setWhJson = await setWhRes.json().catch(() => ({}));
    if (!setWhRes.ok || !setWhJson?.ok) {
      return jsonResponse(
        {
          error: `Gagal mendaftarkan webhook Telegram: ${setWhJson?.description || setWhRes.status}`,
        },
        502,
        request
      );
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
      return jsonResponse(
        {
          error: `Webhook aktif, namun gagal menyinkronkan menu perintah: ${setCmdJson?.description || setCmdRes.status}`,
        },
        502,
        request
      );
    }

    return jsonResponse(
      {
        ok: true,
        configured: true,
        active: true,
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
    if (url.pathname === '/api/shortcuts') {
      return handleShortcutsRequest(request, env);
    }
    if (url.pathname === '/api/handoff') {
      return handleHandoffRequest(request, env);
    }
    if (url.pathname === '/api/uptime') {
      return handleUptimeRequest(request, env);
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
    ctx.waitUntil(
      Promise.allSettled([
        runScheduledTelegramChecks(env, ts),
        runUptimeChecks(env, { sendAlerts: true }),
      ])
    );
  },
};
