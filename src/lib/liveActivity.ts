import { formatFocusCountdown, type FocusTimerState } from './tapticEngine';
import { formatCompactRupiah } from './quickFinanceEngine';
import type { ShiftCalendarAgenda } from './shiftCalendar';

export type LiveActivityKind =
  | 'commute_tracker'
  | 'focus_timer'
  | 'prayer_countdown'
  | 'ecosystem_sentinel'
  | 'finance_guardrail'
  | 'cloud_inbox'
  | 'upcoming_agenda';

export type LiveActivityTone = 'cobalt' | 'emerald' | 'amber' | 'danger' | 'focus';

export type LiveActivityCtaTarget =
  | 'open_commute_maps'
  | 'open_focus_timer'
  | 'open_quran'
  | 'open_monitor'
  | 'open_handoff'
  | 'open_drop'
  | 'open_jadwal'
  | 'open_finance'
  | 'open_quick_transaction';

export interface LiveActivityStage {
  label: string;
  done: boolean;
  active: boolean;
}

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
  stages?: LiveActivityStage[];
  ctaLabel: string;
  ctaTarget: LiveActivityCtaTarget;
}

export interface UptimeMonitorSummary {
  id: string;
  name: string;
  status: 'online' | 'slow' | 'offline';
  latencyMs: number | null;
}

export interface CommuteActivityInput {
  shiftCode: string;
  minuteOfDay: number;
  departSlot?: {
    tempC: number;
    rainProb: number;
    condition: string;
    needsRaincoat: boolean;
  } | null;
}

export interface FinanceGuardrailInput {
  paceStatus: 'safe' | 'caution' | 'over';
  dailyAllowance: number;
  remainingToday: number;
  todayExpense: number;
  daysRemaining: number;
  isStealth: boolean;
}

export interface PrayerCountdownActivityInput {
  nextLabel: string;
  nextTimeLabel: string;
  minutesUntilNext: number;
  isPreAdzanWindow: boolean;
  progressPercent?: number;
  locationLabel?: string;
}

export interface BuildLiveActivitiesInput {
  nowMs?: number;
  commute?: CommuteActivityInput | null;
  focusTimer?: FocusTimerState | null;
  prayerCountdown?: PrayerCountdownActivityInput | null;
  uptimeMonitors?: ReadonlyArray<UptimeMonitorSummary>;
  financeGuardrail?: FinanceGuardrailInput | null;
  unreadHandoffCount?: number;
  activeDropCount?: number;
  upcomingAgenda?: ShiftCalendarAgenda | null;
  todayIso?: string;
}

const SHIFT_START_MINUTES: Record<string, { startMin: number; label: string }> = {
  '1': { startMin: 6 * 60, label: 'Shift 1 (06:00)' },
  '2': { startMin: 14 * 60, label: 'Shift 2 (14:00)' },
  '3': { startMin: 22 * 60, label: 'Shift 3 (22:00)' },
};

export function buildLiveCommuteActivity(
  input?: CommuteActivityInput | null
): LiveActivityItem | null {
  if (!input) return null;
  const shiftMeta = SHIFT_START_MINUTES[input.shiftCode];
  if (!shiftMeta) return null;

  const safeMin = ((Math.floor(input.minuteOfDay) % 1440) + 1440) % 1440;
  const deltaMin = shiftMeta.startMin - safeMin;
  // Active window: H-120 min (2h before start) through +15 min after start
  if (deltaMin > 120 || deltaMin < -15) return null;

  const totalSpan = 135;
  const elapsed = 120 - deltaMin;
  const progressPercent = Math.max(0, Math.min(100, Math.round((elapsed / totalSpan) * 100)));

  let activeIdx = 0;
  let stageHeadline = 'Siap-siap Berangkat';
  let countdownText = `Masuk ${deltaMin} mnt lagi`;
  if (deltaMin <= -5) {
    activeIdx = 3;
    stageHeadline = 'Tiba Area WH-A';
    countdownText = 'Waktunya absen & briefing';
  } else if (deltaMin <= 5) {
    activeIdx = 3;
    stageHeadline = 'Mendekati Gerbang WH-A';
    countdownText = deltaMin > 0 ? `${deltaMin} mnt menuju masuk` : 'Jam masuk sekarang';
  } else if (deltaMin <= 55) {
    activeIdx = 2;
    stageHeadline = 'Perjalanan ke PT Nabati';
    countdownText = `${deltaMin} mnt menuju masuk`;
  } else if (deltaMin <= 70) {
    activeIdx = 1;
    stageHeadline = 'Waktunya Berangkat';
    countdownText = `${deltaMin} mnt menuju masuk`;
  }

  const stageNames = ['Siap-siap', 'Berangkat', 'Di Jalan', 'Tiba WH-A'];
  const stages: LiveActivityStage[] = stageNames.map((label, idx) => ({
    label,
    done: idx < activeIdx,
    active: idx === activeIdx,
  }));

  const slot = input.departSlot;
  const needsRaincoat = Boolean(slot?.needsRaincoat);
  const weatherCompact = slot
    ? needsRaincoat
      ? `Hujan ${slot.rainProb}%`
      : `${Math.round(slot.tempC)}°C ${slot.condition}`
    : shiftMeta.label;
  const weatherDetail = slot
    ? needsRaincoat
      ? `Peluang hujan ${slot.rainProb}% (${slot.condition}, ${Math.round(slot.tempC)}°C) di rute Pilangsari. Siapkan jas hujan sebelum jalan.`
      : `Prakiraan rute Pilangsari ${Math.round(slot.tempC)}°C, ${slot.condition} (peluang hujan ${slot.rainProb}%).`
    : 'Pantau estimasi waktu tempuh sekitar 60 menit dari Pilangsari menuju PT Kaldu Sari Nabati.';

  return {
    id: `commute-tracker-${input.shiftCode}`,
    kind: 'commute_tracker',
    priority: 1,
    tone: needsRaincoat ? 'amber' : 'cobalt',
    badge: needsRaincoat ? 'Jas Hujan' : 'Rute WH',
    compactTitle: `${stageHeadline}`,
    compactSubtitle: `${countdownText} · ${weatherCompact}`,
    expandedHeadline: `${shiftMeta.label} · ${stageHeadline}`,
    expandedDetail: weatherDetail,
    progressPercent,
    stages,
    ctaLabel: 'Rute Maps',
    ctaTarget: 'open_commute_maps',
  };
}

export function buildLiveActivities(input: BuildLiveActivitiesInput): LiveActivityItem[] {
  const items: LiveActivityItem[] = [];
  const monitors = Array.isArray(input.uptimeMonitors) ? input.uptimeMonitors : [];
  const unreadHandoff = Math.max(0, Number(input.unreadHandoffCount || 0));
  const activeDrop = Math.max(0, Number(input.activeDropCount || 0));

  // 0. Live Commute Tracker (Pilangsari -> PT Nabati, active H-2h before shift start)
  const commuteActivity = buildLiveCommuteActivity(input.commute);
  if (commuteActivity) {
    items.push(commuteActivity);
  }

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

  // 1b. Pre-adzan live countdown (Majalengka Kemenag RI, H-30m window only)
  if (
    input.prayerCountdown &&
    input.prayerCountdown.isPreAdzanWindow &&
    input.prayerCountdown.minutesUntilNext >= 0 &&
    input.prayerCountdown.minutesUntilNext <= 30
  ) {
    const pc = input.prayerCountdown;
    const mins = Math.max(0, Math.round(pc.minutesUntilNext));
    items.push({
      id: 'prayer-countdown',
      kind: 'prayer_countdown',
      priority: mins <= 10 ? 1 : 2,
      tone: 'emerald',
      badge: 'Adzan',
      compactTitle: `${pc.nextLabel} ${pc.nextTimeLabel} WIB`,
      compactSubtitle: mins === 0 ? 'Waktu adzan tiba' : `${mins} mnt lagi · Majalengka`,
      expandedHeadline: `Menuju Adzan ${pc.nextLabel} (${pc.nextTimeLabel} WIB)`,
      expandedDetail: `${mins === 0 ? 'Waktu sholat baru saja masuk' : `Tersisa ${mins} menit menuju adzan`} untuk wilayah ${pc.locationLabel || 'Pilangsari, Majalengka'} (Kemenag RI).`,
      progressPercent: Math.max(5, Math.min(100, Math.round(((30 - mins) / 30) * 100))),
      ctaLabel: 'Jadwal Sholat',
      ctaTarget: 'open_quran',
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

  // 2b. Finance Safe-to-Spend Guardrail (active only on caution/over)
  if (
    input.financeGuardrail &&
    input.financeGuardrail.dailyAllowance > 0 &&
    (input.financeGuardrail.paceStatus === 'over' ||
      input.financeGuardrail.paceStatus === 'caution')
  ) {
    const fg = input.financeGuardrail;
    const isOver = fg.paceStatus === 'over';
    const compactDelta = fg.isStealth
      ? 'Mode sensor aktif'
      : isOver
      ? `Lebih ${formatCompactRupiah(Math.abs(fg.remainingToday), false)} · H-${fg.daysRemaining} gajian`
      : `Sisa ${formatCompactRupiah(fg.remainingToday, false)} · H-${fg.daysRemaining} gajian`;
    const detailText = fg.isStealth
      ? `Pengeluaran harian ${isOver ? 'telah melewati' : 'mendekati'} batas aman (${fg.daysRemaining} hari menuju gajian). Matikan Stealth untuk lihat nominal.`
      : isOver
      ? `Pengeluaran hari ini ${formatCompactRupiah(fg.todayExpense, false)} melewati jatah ${formatCompactRupiah(fg.dailyAllowance, false)}/hari (${fg.daysRemaining} hari menuju gajian).`
      : `Pengeluaran hari ini ${formatCompactRupiah(fg.todayExpense, false)} dari jatah ${formatCompactRupiah(fg.dailyAllowance, false)}/hari (${fg.daysRemaining} hari menuju gajian).`;

    items.push({
      id: 'finance-guardrail',
      kind: 'finance_guardrail',
      priority: isOver ? 2 : 3,
      tone: isOver ? 'danger' : 'amber',
      badge: isOver ? 'Batas Kas' : 'Jatah Kas',
      compactTitle: isOver ? 'Melewati Jatah Harian' : 'Mendekati Batas Harian',
      compactSubtitle: compactDelta,
      expandedHeadline: isOver ? 'Pengeluaran Melewati Batas Aman' : 'Mendekati Jatah Aman Hari Ini',
      expandedDetail: detailText,
      progressPercent: isOver
        ? 100
        : Math.min(99, Math.round((fg.todayExpense / fg.dailyAllowance) * 100)),
      ctaLabel: 'Cek Kas',
      ctaTarget: 'open_finance',
    });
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

  return items.sort((a, b) => a.priority - b.priority);
}
