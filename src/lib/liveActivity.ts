import { formatFocusCountdown, type FocusTimerState } from './tapticEngine';
import type { ShiftCalendarAgenda } from './shiftCalendar';

export type LiveActivityKind =
  | 'focus_timer'
  | 'ecosystem_sentinel'
  | 'cloud_inbox'
  | 'upcoming_agenda';

export type LiveActivityTone = 'cobalt' | 'emerald' | 'amber' | 'danger' | 'focus';

export type LiveActivityCtaTarget =
  | 'open_focus_timer'
  | 'open_monitor'
  | 'open_handoff'
  | 'open_drop'
  | 'open_jadwal';

export interface LiveActivityItem {
  id: string;
  kind: LiveActivityKind;
  priority: number;
  tone: LiveActivityTone;
  badge: string;
  compactTitle: string;
  compactSubtitle: string;
  expandedHeadline: string;
  expandedDetail: string;
  progressPercent?: number;
  ctaLabel: string;
  ctaTarget: LiveActivityCtaTarget;
}

export interface UptimeMonitorSummary {
  id: string;
  name: string;
  status: 'online' | 'slow' | 'offline';
  latencyMs: number | null;
}

export interface BuildLiveActivitiesInput {
  nowMs?: number;
  focusTimer?: FocusTimerState | null;
  uptimeMonitors?: ReadonlyArray<UptimeMonitorSummary>;
  unreadHandoffCount?: number;
  activeDropCount?: number;
  upcomingAgenda?: ShiftCalendarAgenda | null;
  todayIso?: string;
}

export function buildLiveActivities(input: BuildLiveActivitiesInput): LiveActivityItem[] {
  const items: LiveActivityItem[] = [];
  const monitors = Array.isArray(input.uptimeMonitors) ? input.uptimeMonitors : [];
  const unreadHandoff = Math.max(0, Number(input.unreadHandoffCount || 0));
  const activeDrop = Math.max(0, Number(input.activeDropCount || 0));

  // 1. Live Focus Timer stream (always top priority when started or paused mid-session)
  if (input.focusTimer && input.focusTimer.active && input.focusTimer.durationSec > 0) {
    const { running, label, remainingSec, durationSec } = input.focusTimer;
    const elapsed = Math.max(0, durationSec - remainingSec);
    const pct = Math.max(0, Math.min(100, Math.round((elapsed / durationSec) * 100)));
    const clockStr = formatFocusCountdown(remainingSec);

    items.push({
      id: 'focus-timer',
      kind: 'focus_timer',
      priority: running ? 0 : 2,
      tone: 'focus',
      badge: running ? 'Fokus Live' : 'Jeda',
      compactTitle: `${label} · ${clockStr}`,
      compactSubtitle: running ? `${pct}% berjalan` : `Tersisa ${clockStr}`,
      expandedHeadline: `${label} (${clockStr})`,
      expandedDetail: running
        ? 'Timer fokus berjalan sinkron dengan Taptic Engine ketika selesai.'
        : 'Sesi fokus sedang dijeda. Lanjutkan atau atur ulang durasi.',
      progressPercent: pct,
      ctaLabel: 'Timer',
      ctaTarget: 'open_focus_timer',
    });
  }

  // 2. Cloud Ecosystem Sentinel (4 web uptime + latency)
  if (monitors.length > 0) {
    const offlineList = monitors.filter((m) => m.status === 'offline');
    const slowList = monitors.filter((m) => m.status === 'slow');
    const onlineCount = monitors.filter((m) => m.status !== 'offline').length;
    const validLatencies = monitors
      .map((m) => m.latencyMs)
      .filter((ms): ms is number => typeof ms === 'number' && Number.isFinite(ms) && ms > 0);
    const avgLatency =
      validLatencies.length > 0
        ? Math.round(validLatencies.reduce((acc, v) => acc + v, 0) / validLatencies.length)
        : null;

    if (offlineList.length > 0) {
      items.push({
        id: 'ecosystem-sentinel',
        kind: 'ecosystem_sentinel',
        priority: 1,
        tone: 'danger',
        badge: 'Alert Web',
        compactTitle: `${offlineList[0].name} Offline`,
        compactSubtitle: `${onlineCount}/${monitors.length} web aktif`,
        expandedHeadline: `${offlineList.length} Web Tidak Terjangkau`,
        expandedDetail: `Terdampak: ${offlineList.map((m) => m.name).join(', ')}. Periksa status worker & hosting segera.`,
        ctaLabel: 'Monitor',
        ctaTarget: 'open_monitor',
      });
    } else if (slowList.length > 0) {
      items.push({
        id: 'ecosystem-sentinel',
        kind: 'ecosystem_sentinel',
        priority: 2,
        tone: 'amber',
        badge: 'Latensi',
        compactTitle: `${slowList[0].name} Lambat`,
        compactSubtitle: `${onlineCount}/${monitors.length} online · ${avgLatency ?? 0}ms`,
        expandedHeadline: `${slowList.length} Web Merespons Lambat`,
        expandedDetail: `${slowList.map((m) => `${m.name} (${m.latencyMs ?? 0}ms)`).join(', ')}`,
        ctaLabel: 'Monitor',
        ctaTarget: 'open_monitor',
      });
    } else {
      items.push({
        id: 'ecosystem-sentinel',
        kind: 'ecosystem_sentinel',
        priority: 4,
        tone: 'emerald',
        badge: 'Ekosistem',
        compactTitle: `${onlineCount}/${monitors.length} Web Online`,
        compactSubtitle: avgLatency !== null ? `Rata-rata ${avgLatency}ms` : 'Semua aktif',
        expandedHeadline: `${onlineCount}/${monitors.length} Layanan Ekosistem Prima`,
        expandedDetail:
          avgLatency !== null
            ? `Latensi rata-rata ${avgLatency}ms di seluruh endpoint aktif.`
            : 'Seluruh endpoint ekosistem merespons normal.',
        ctaLabel: 'Monitor',
        ctaTarget: 'open_monitor',
      });
    }
  }

  // 3. Cloud Inbox (Unread Handoff links + Active Ditya Drop items)
  const totalInbox = unreadHandoff + activeDrop;
  if (totalInbox > 0) {
    const preferHandoff = unreadHandoff > 0;
    const parts: string[] = [];
    if (unreadHandoff > 0) parts.push(`${unreadHandoff} Antrean Handoff`);
    if (activeDrop > 0) parts.push(`${activeDrop} Item Drop`);

    items.push({
      id: 'cloud-inbox',
      kind: 'cloud_inbox',
      priority: 3,
      tone: 'cobalt',
      badge: `${totalInbox} Baru`,
      compactTitle: preferHandoff ? `${unreadHandoff} Handoff HP-Laptop` : `${activeDrop} Ditya Drop Aktif`,
      compactSubtitle: parts.join(' · '),
      expandedHeadline: `${totalInbox} Kiriman Siap Dibuka`,
      expandedDetail: `${parts.join(' dan ')} tersinkron lintas perangkat di Ditya Hub.`,
      ctaLabel: preferHandoff ? 'Handoff' : 'Drop',
      ctaTarget: preferHandoff ? 'open_handoff' : 'open_drop',
    });
  }

  // 4. Nearest Upcoming Calendar Agenda (if pinned in shift calendar)
  if (input.upcomingAgenda) {
    const ag = input.upcomingAgenda;
    const isToday = Boolean(input.todayIso && ag.dateIso === input.todayIso);
    items.push({
      id: `upcoming-agenda-${ag.id}`,
      kind: 'upcoming_agenda',
      priority: isToday ? 2 : 5,
      tone: isToday ? 'amber' : 'cobalt',
      badge: isToday ? 'Hari Ini' : ag.dateIso.slice(5).replace('-', '/'),
      compactTitle: ag.title,
      compactSubtitle: `${ag.category} · ${ag.dateIso}`,
      expandedHeadline: `${ag.title} (${ag.category})`,
      expandedDetail: ag.note ? ag.note : `Agenda terpin pada tanggal ${ag.dateIso} di kalender.`,
      ctaLabel: 'Jadwal',
      ctaTarget: 'open_jadwal',
    });
  }

  // Fallback compact healthy sentinel if no other items were supplied
  if (items.length === 0) {
    items.push({
      id: 'ecosystem-sentinel-idle',
      kind: 'ecosystem_sentinel',
      priority: 5,
      tone: 'emerald',
      badge: 'Ekosistem',
      compactTitle: 'Ekosistem Sinkron',
      compactSubtitle: 'Semua modul siap · Ketuk Timer atau Inbox',
      expandedHeadline: 'Ruang Kendali Ditya Hub Siap',
      expandedDetail: 'Dynamic Island menampilkan timer fokus, monitor 4 web, antrean Handoff/Drop, dan agenda kalender.',
      ctaLabel: 'Timer',
      ctaTarget: 'open_focus_timer',
    });
  }

  return items.sort((a, b) => a.priority - b.priority);
}
