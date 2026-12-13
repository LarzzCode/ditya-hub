import {
  DEFAULT_QURAN_WEB_URL,
  DITYA_TOOLS_WEB_URL,
  DITYA_TOOL_SHORTCUTS,
  LAR_FINANCE_WEB_URL,
  QURAN_ROUTINES,
} from './ecosystemData';

export type StageWindowMode = 'closed' | 'slide_over' | 'split_view' | 'minimized';
export type StageExpandedMode = 'slide_over' | 'split_view';
export type StageAppId = 'quran' | 'tools' | 'finance' | 'custom';
export type StageEmbedPolicy = 'iframe_ready' | 'protected_external';

export interface StageAppDescriptor {
  id: StageAppId;
  title: string;
  subtitle: string;
  url: string;
  badge: string;
  embedPolicy: StageEmbedPolicy;
}

export interface StageSubRouteItem {
  id: string;
  label: string;
  url: string;
}

const PROTECTED_EMBED_HOSTS = new Set([
  'lar-finance.wahidityagilar6.workers.dev',
  'github.com',
  'gist.github.com',
  'web.whatsapp.com',
  'wa.me',
  'api.whatsapp.com',
  'accounts.google.com',
  'docs.google.com',
  'drive.google.com',
  'mail.google.com',
  'dash.cloudflare.com',
  'supabase.com',
  'app.supabase.com',
  't.me',
  'telegram.org',
  'elearning.ut.ac.id',
  'sia.ut.ac.id',
]);

export function normalizeStageUrl(rawUrl: string, fallbackUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return fallbackUrl;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    // Fall back safely on invalid URL
  }
  return fallbackUrl;
}

export function detectStageEmbedPolicy(rawUrl: string): StageEmbedPolicy {
  try {
    const parsed = new URL(normalizeStageUrl(rawUrl, DEFAULT_QURAN_WEB_URL));
    const host = parsed.hostname.toLowerCase();
    if (PROTECTED_EMBED_HOSTS.has(host)) {
      return 'protected_external';
    }
    return 'iframe_ready';
  } catch {
    return 'protected_external';
  }
}

function extractHostLabel(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname.replace(/^www\./, '');
  } catch {
    return rawUrl;
  }
}

export function buildEcosystemStageApps(
  externalQuranUrl?: string
): Record<'quran' | 'tools' | 'finance', StageAppDescriptor> {
  const quranUrl = normalizeStageUrl(externalQuranUrl || '', DEFAULT_QURAN_WEB_URL);
  return {
    quran: {
      id: 'quran',
      title: 'AlQuran PWA',
      subtitle: 'Wirid harian & mushaf digital',
      url: quranUrl,
      badge: 'Quran',
      embedPolicy: detectStageEmbedPolicy(quranUrl),
    },
    tools: {
      id: 'tools',
      title: 'Ditya Tools',
      subtitle: '7 utilitas PDF, gambar, dan QR bebas iklan',
      url: DITYA_TOOLS_WEB_URL,
      badge: 'Tools',
      embedPolicy: 'iframe_ready',
    },
    finance: {
      id: 'finance',
      title: 'Lar Finance',
      subtitle: 'Ringkasan kas live & jendela pop-out aman',
      url: LAR_FINANCE_WEB_URL,
      badge: 'Finance',
      embedPolicy: 'protected_external',
    },
  };
}

export function buildStageSubRoutes(
  appId: StageAppId,
  externalQuranUrl?: string
): StageSubRouteItem[] {
  if (appId === 'quran') {
    const quranBase = normalizeStageUrl(externalQuranUrl || '', DEFAULT_QURAN_WEB_URL).replace(/\/+$/, '');
    return [
      { id: 'quran-home', label: 'Utama', url: quranBase },
      ...QURAN_ROUTINES.map((routine) => ({
        id: routine.id,
        label:
          routine.id === 'waqiah'
            ? "Al-Waqi'ah"
            : routine.id === 'mulk'
            ? 'Al-Mulk'
            : 'Al-Baqarah 284-286',
        url: `${quranBase}/?routine=${routine.queryParam}`,
      })),
    ];
  }

  if (appId === 'tools') {
    return [
      { id: 'tools-all', label: 'Semua Tools', url: DITYA_TOOLS_WEB_URL },
      ...DITYA_TOOL_SHORTCUTS.map((tool) => ({
        id: tool.id,
        label: tool.name,
        url: tool.url,
      })),
    ];
  }

  return [];
}

export function resolveStageLaunch(
  input: {
    appId?: StageAppId;
    url?: string;
    title?: string;
    preferredMode?: StageExpandedMode;
  },
  externalQuranUrl?: string,
  currentMode?: StageWindowMode
): { app: StageAppDescriptor; mode: StageExpandedMode } {
  const ecosystemApps = buildEcosystemStageApps(externalQuranUrl);
  const mode: StageExpandedMode =
    input.preferredMode || (currentMode === 'split_view' ? 'split_view' : 'slide_over');

  if (input.appId === 'quran' || input.appId === 'tools' || input.appId === 'finance') {
    const baseApp = ecosystemApps[input.appId];
    if (input.url && input.url.trim()) {
      const cleanUrl = normalizeStageUrl(input.url, baseApp.url);
      return {
        app: {
          ...baseApp,
          title: input.title?.trim() || baseApp.title,
          url: cleanUrl,
          embedPolicy:
            input.appId === 'finance' ? 'protected_external' : detectStageEmbedPolicy(cleanUrl),
        },
        mode,
      };
    }
    return { app: baseApp, mode };
  }

  const rawUrl = input.url?.trim() || '';
  const cleanUrl = normalizeStageUrl(rawUrl, DITYA_TOOLS_WEB_URL);
  const host = extractHostLabel(cleanUrl);
  const quranHost = extractHostLabel(ecosystemApps.quran.url);
  const toolsHost = extractHostLabel(ecosystemApps.tools.url);
  const financeHost = extractHostLabel(ecosystemApps.finance.url);

  if (host === quranHost) {
    return {
      app: {
        ...ecosystemApps.quran,
        title: input.title?.trim() || ecosystemApps.quran.title,
        url: cleanUrl,
      },
      mode,
    };
  }

  if (host === toolsHost) {
    return {
      app: {
        ...ecosystemApps.tools,
        title: input.title?.trim() || ecosystemApps.tools.title,
        url: cleanUrl,
      },
      mode,
    };
  }

  if (host === financeHost) {
    return {
      app: {
        ...ecosystemApps.finance,
        title: input.title?.trim() || ecosystemApps.finance.title,
        url: cleanUrl,
      },
      mode,
    };
  }

  return {
    app: {
      id: 'custom',
      title: input.title?.trim() || host,
      subtitle: host,
      url: cleanUrl,
      badge: 'Tautan',
      embedPolicy: detectStageEmbedPolicy(cleanUrl),
    },
    mode,
  };
}

export function openFloatingPopoutWindow(url: string): boolean {
  if (typeof window === 'undefined') return false;
  const width = Math.min(440, Math.max(340, Math.round(window.screen.availWidth * 0.34)));
  const height = Math.min(780, Math.max(540, Math.round(window.screen.availHeight * 0.84)));
  const left = Math.max(0, (window.screen.availWidth || 1280) - width - 24);
  const top = 56;
  const features = `width=${width},height=${height},left=${left},top=${top},popup=yes,resizable=yes,scrollbars=yes`;
  const popup = window.open(url, 'ditya_hub_stage_popout', features);
  if (popup) {
    popup.focus?.();
    return true;
  }
  const tab = window.open(url, '_blank', 'noopener,noreferrer');
  return Boolean(tab);
}
