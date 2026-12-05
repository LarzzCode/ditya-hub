const ALLOWED_ORIGINS = new Set([
  'https://alquranpwa.wahidityagilar6.workers.dev',
  'https://ditya-hub.wahidityagilar6.workers.dev',
]);

const KV_KEY = 'quran_checks_v1';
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
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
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

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/api/quran-sync') {
      return handleQuranSyncRequest(request, env);
    }
    if (env && env.ASSETS && typeof env.ASSETS.fetch === 'function') {
      return env.ASSETS.fetch(request);
    }
    return new Response('Not found', { status: 404 });
  },
};
