const ALLOWED_ORIGINS = new Set([
  'https://alquranpwa.wahidityagilar6.workers.dev',
  'https://ditya-hub.wahidityagilar6.workers.dev',
]);

const KV_KEY = 'quran_checks_v1';
const DROP_KV_KEY = 'ditya_drop_items_v1';
const DROP_IMG_KV_PREFIX = 'ditya_drop_img_';
const SHORTCUTS_KV_KEY = 'ditya_quick_links_v1';
const MAX_SHORTCUTS = 24;
const VALID_SHORTCUT_CATEGORIES = new Set(['Kerja', 'Kuliah', 'Bisnis', 'Lainnya']);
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

const GROUP_C_ANCHOR_UTC_DAY = Math.floor(Date.UTC(2026, 11, 4) / 86_400_000);
const GROUP_C_24_CYCLE = [
  '2', '2', '2', '2', '2', '2',
  'OFF', 'OFF',
  '1', '1', '1', '1', '1', '1',
  'OFF', 'OFF',
  '3', '3', '3', '3', '3', '3',
  'OFF', 'OFF',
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
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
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
  const [y, m, d] = isoDate.split('-').map(Number);
  const targetDay = Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
  const diff = targetDay - GROUP_C_ANCHOR_UTC_DAY;
  const idx = ((diff % GROUP_C_24_CYCLE.length) + GROUP_C_24_CYCLE.length) % GROUP_C_24_CYCLE.length;
  return GROUP_C_24_CYCLE[idx];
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

function getJakartaBriefingClock(nowMs = Date.now()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(nowMs));
  const map = {};
  for (const p of parts) {
    if (p.type !== 'literal') map[p.type] = p.value;
  }
  const todayIso = `${map.year}-${map.month}-${map.day}`;
  const tomorrowIso = addDaysUtcIso(todayIso, 1);
  return {
    todayIso,
    tomorrowIso,
    hourWib: Number(map.hour || 0),
    todayLabel: formatShortWibDate(todayIso),
    tomorrowLabel: formatShortWibDate(tomorrowIso),
  };
}

function describeBriefingShift(code) {
  if (code === '1') return 'Shift 1 Pagi (06:00 - 14:00 WIB, berangkat 05:00 WIB)';
  if (code === '2') return 'Shift 2 Siang (14:00 - 22:00 WIB, berangkat 13:00 WIB)';
  if (code === '3') return 'Shift 3 Malam (22:00 - 06:00 WIB, berangkat 21:00 WIB)';
  return 'OFF (Hari Libur, target belajar UT 2 jam)';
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

async function fetchPilangsariBriefingWeather(targetIso, shiftCode, fetchImpl = fetch) {
  try {
    const url =
      'https://api.open-meteo.com/v1/forecast?latitude=-6.715&longitude=108.235' +
      '&hourly=temperature_2m,precipitation_probability,weather_code' +
      '&timezone=Asia%2FJakarta&forecast_days=3';
    const res = await fetchImpl(url);
    if (!res.ok) return null;
    const json = await res.json();
    const hourly = json?.hourly;
    if (!hourly || !Array.isArray(hourly.time)) return null;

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

    const summary = [];
    let needsRaincoat = false;
    for (const s of slots) {
      const idx = hourly.time.indexOf(s.key);
      if (idx === -1) continue;
      const temp = Math.round(Number(hourly.temperature_2m?.[idx] ?? 0));
      const rain = Math.round(Number(hourly.precipitation_probability?.[idx] ?? 0));
      const code = Number(hourly.weather_code?.[idx] ?? 3);
      if (rain >= 45 || code >= 51) needsRaincoat = true;
      summary.push(`${s.label} (${s.key.slice(11, 16)}): ${temp}C, ${describeSimpleWmo(code)} (${rain}% hujan)`);
    }
    if (summary.length === 0) return null;
    return {
      lines: summary,
      needsRaincoat,
    };
  } catch {
    return null;
  }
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

async function sendTelegramBriefing(env, requestedMode = 'auto', fetchImpl = fetch) {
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
  const mode =
    requestedMode === 'morning' || requestedMode === 'evening'
      ? requestedMode
      : clock.hourWib >= 15
      ? 'evening'
      : 'morning';

  const todayCode = resolveGroupCShiftForIso(clock.todayIso);
  const tomorrowCode = resolveGroupCShiftForIso(clock.tomorrowIso);
  const focusIso = mode === 'evening' ? clock.tomorrowIso : clock.todayIso;
  const focusCode = mode === 'evening' ? tomorrowCode : todayCode;

  let quranDoneCount = 0;
  if (env?.DITYA_SYNC_KV) {
    try {
      const quranState = await env.DITYA_SYNC_KV.get(KV_KEY, 'json');
      const dayRecord = quranState?.checks?.[clock.todayIso];
      if (dayRecord && typeof dayRecord === 'object') {
        for (const rId of VALID_ROUTINES) {
          if (dayRecord[rId]) quranDoneCount += 1;
        }
      }
    } catch {
      // Ignore KV read issue on optional quran count
    }
  }

  const weather = await fetchPilangsariBriefingWeather(focusIso, focusCode, fetchImpl);
  const text = buildTelegramBriefingText({
    mode,
    todayLabel: clock.todayLabel,
    tomorrowLabel: clock.tomorrowLabel,
    todayCode,
    tomorrowCode,
    weather,
    quranDoneCount,
  });

  try {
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
    return {
      ok: true,
      status: 200,
      mode,
      preview: text,
    };
  } catch (err) {
    return {
      ok: false,
      status: 502,
      error: err instanceof Error ? err.message : 'Gagal menghubungi Telegram API.',
    };
  }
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
        schedules: ['04:30 WIB (Briefing Pagi)', '20:00 WIB (Briefing Malam)'],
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
    const mode = body?.mode === 'morning' || body?.mode === 'evening' ? body.mode : 'auto';
    const result = await sendTelegramBriefing(env, mode, fetchImpl);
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
    if (url.pathname === '/api/telegram-briefing') {
      return handleTelegramBriefingRequest(request, env);
    }
    if (env && env.ASSETS && typeof env.ASSETS.fetch === 'function') {
      return env.ASSETS.fetch(request);
    }
    return new Response('Not found', { status: 404 });
  },
  async scheduled(event, env, ctx) {
    const mode = event?.cron === '30 21 * * *' ? 'morning' : 'evening';
    ctx.waitUntil(sendTelegramBriefing(env, mode));
  },
};
