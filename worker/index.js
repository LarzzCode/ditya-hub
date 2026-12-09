const ALLOWED_ORIGINS = new Set([
  'https://alquranpwa.wahidityagilar6.workers.dev',
  'https://ditya-hub.wahidityagilar6.workers.dev',
]);

const KV_KEY = 'quran_checks_v1';
const DROP_KV_KEY = 'ditya_drop_items_v1';
const DROP_IMG_KV_PREFIX = 'ditya_drop_img_';
const DROP_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_DROPS = 12;
const MAX_DROP_CHARS = 4000;
const MAX_DROP_IMAGE_BYTES = 2 * 1024 * 1024;
const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const VALID_ROUTINES = new Set(['waqiah', 'mulk', 'baqarah_last3']);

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
    if (env && env.ASSETS && typeof env.ASSETS.fetch === 'function') {
      return env.ASSETS.fetch(request);
    }
    return new Response('Not found', { status: 404 });
  },
};
