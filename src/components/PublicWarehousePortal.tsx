import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { NativeDialog } from './NativeDialog';
import { DEFAULT_SCHEDULE_CSV, DEFAULT_SCHEDULE_LABEL } from '../data/defaultScheduleCsv';
import { parseDelimitedSchedule } from '../lib/scheduleParser';
import {
  formatDateChip,
  formatDateIdLong,
  formatDateIdShort,
  getJakartaNow,
  getShiftMeta,
  type PersonSchedule,
  type ScheduleDataset,
  type ShiftCode,
} from '../lib/shiftEngine';
import {
  buildOverlapShareText,
  computeShiftOverlap,
  type OverlapMode,
} from '../lib/shiftOverlap';
import {
  loadTapticEnabled,
  saveTapticEnabled,
  triggerTaptic,
} from '../lib/tapticEngine';
import {
  PUBLIC_PORTAL_PATH,
  PUBLIC_THEME_STORAGE_KEY,
  buildDailyGroupSummary,
  buildPersonSpotlightModel,
  buildWarehouseGroupMatrix,
  clampPublicDatasetDate,
  computeDailyShiftHeadcounts,
  fetchPublicCloudRoster,
  filterPublicPersonnel,
  formatRemainingShiftDuration,
  getActiveDutyShiftInfo,
  renderPersonSevenDayPng,
  resolvePublicPersonShift,
  type PublicShiftFilter,
  type PublicWarehouseTab,
} from '../lib/publicWarehouseEngine';

import { WarehouseAttendancePanel } from './WarehouseAttendancePanel';
import { addDaysIso } from '../lib/shiftEngine';

type PortalTab = 'daftar' | 'matriks' | 'bareng' | 'absen';
type PortalTheme = 'dark' | 'light';
type TabDirection = 'forward' | 'backward' | 'none';

interface ViewTransitionDoc {
  startViewTransition?: (cb: () => void) => { finished?: Promise<unknown> };
}

const CREATOR_NAME = 'Gilar Wahiditya Eka Putra';
const CREATOR_PORTFOLIO_URL = 'https://portogilar.vercel.app/';

function getTabOrder(tab: PortalTab): number {
  if (tab === 'daftar') return 0;
  if (tab === 'matriks') return 1;
  if (tab === 'bareng') return 2;
  return 3;
}

function getBadgeClassForShift(code: ShiftCode): string {
  if (code === '1') return 'badge-cobalt';
  if (code === '2') return 'badge-indigo';
  if (code === '3') return 'badge-violet';
  if (code === 'OFF') return 'badge-emerald';
  if (code === 'MID' || code === 'BACKUP' || code === 'NON' || code === '5JK') return 'badge-amber';
  return 'badge-neutral';
}

function formatCompactShiftTag(code: ShiftCode): string {
  const meta = getShiftMeta(code);
  return meta.shortLabel || '-';
}

export const PublicWarehousePortal: React.FC = () => {
  const defaultDataset = useMemo(
    () => parseDelimitedSchedule(DEFAULT_SCHEDULE_CSV, DEFAULT_SCHEDULE_LABEL),
    []
  );

  const [cloudDataset, setCloudDataset] = useState<{
    dataset: ScheduleDataset;
    updatedAt: string;
  } | null>(null);

  const dataset = cloudDataset?.dataset || defaultDataset;

  const [jakartaNow, setJakartaNow] = useState(() => getJakartaNow());
  useEffect(() => {
    const timer = window.setInterval(() => {
      setJakartaNow(getJakartaNow());
    }, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const [theme, setTheme] = useState<PortalTheme>(() => {
    try {
      const saved = localStorage.getItem(PUBLIC_THEME_STORAGE_KEY);
      if (saved === 'light' || saved === 'dark') return saved;
    } catch {
      // Ignore storage error
    }
    return 'dark';
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.style.colorScheme = theme;
    const metaScheme = document.querySelector('meta[name="color-scheme"]');
    if (metaScheme) metaScheme.setAttribute('content', theme);
    try {
      localStorage.setItem(PUBLIC_THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage error
    }
  }, [theme]);

  useEffect(() => {
    document.title = 'Portal Jadwal WH · Linc Group';
  }, []);

  const [tapticOn, setTapticOn] = useState<boolean>(() => loadTapticEnabled());

  const firePortalTaptic = useCallback(
    (kind: 'tap' | 'toggle' | 'success') => {
      triggerTaptic(kind, tapticOn);
    },
    [tapticOn]
  );

  useEffect(() => {
    let cancelled = false;
    void fetchPublicCloudRoster().then((res) => {
      if (cancelled || !res.dataset) return;
      setCloudDataset({ dataset: res.dataset, updatedAt: res.updatedAt });
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const [selectedDate, setSelectedDate] = useState<string>(() =>
    clampPublicDatasetDate(defaultDataset, getJakartaNow().isoDate)
  );

  useEffect(() => {
    setSelectedDate((prev) => clampPublicDatasetDate(dataset, prev));
  }, [dataset]);

  const [activeTab, setActiveTab] = useState<PortalTab>('daftar');
  const [absenUnlocked, setAbsenUnlocked] = useState<boolean>(false);
  const [tabDirection, setTabDirection] = useState<TabDirection>('none');
  const [warehouseTab, setWarehouseTab] = useState<PublicWarehouseTab>('SEMUA');
  const [groupFilter, setGroupFilter] = useState<string>('ALL');
  const [shiftFilter, setShiftFilter] = useState<PublicShiftFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const [detailPerson, setDetailPerson] = useState<PersonSchedule | null>(null);
  const [detailPng, setDetailPng] = useState<{
    blob: Blob;
    dataUrl: string;
    filename: string;
    textSummary: string;
  } | null>(null);
  const [pngGenerating, setPngGenerating] = useState<boolean>(false);

  const [toastMsg, setToastMsg] = useState<string>('');
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg('');
    }, 2400);
  }, []);

  // View Transitions helper with strict pointer-events & reduced-motion safety.
  const runPortalViewTransition = useCallback((update: () => void) => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const doc = document as unknown as ViewTransitionDoc;
    if (prefersReduced || typeof doc.startViewTransition !== 'function') {
      update();
      return;
    }
    const rootEl = document.documentElement;
    rootEl.classList.add('jwh-vt-cards');
    try {
      const vt = doc.startViewTransition(() => {
        flushSync(update);
      });
      void vt?.finished?.finally(() => {
        rootEl.classList.remove('jwh-vt-cards');
      });
    } catch {
      rootEl.classList.remove('jwh-vt-cards');
      update();
    }
  }, []);

  const switchTab = useCallback(
    (nextTab: PortalTab, extraUpdate?: () => void) => {
      if (nextTab === activeTab) {
        if (extraUpdate) {
          runPortalViewTransition(extraUpdate);
        }
        return;
      }
      const nextDir: TabDirection =
        getTabOrder(nextTab) > getTabOrder(activeTab) ? 'forward' : 'backward';
      firePortalTaptic('tap');
      setTabDirection(nextDir);
      runPortalViewTransition(() => {
        if (extraUpdate) extraUpdate();
        setActiveTab(nextTab);
      });
    },
    [activeTab, firePortalTaptic, runPortalViewTransition]
  );

  // Open detail dialog if ?person=<id> is supplied on first load.
  const urlPersonHandledRef = useRef(false);
  useEffect(() => {
    if (urlPersonHandledRef.current) return;
    urlPersonHandledRef.current = true;
    try {
      const params = new URLSearchParams(window.location.search);
      const pid = params.get('person');
      if (!pid) return;
      const matched = dataset.people.find((p) => p.id === pid);
      if (matched) {
        setDetailPerson(matched);
      }
    } catch {
      // Ignore query errors
    }
  }, [dataset.people]);

  // Live Duty Shift Hero model
  const activeDuty = useMemo(
    () => getActiveDutyShiftInfo(jakartaNow.minuteOfDay),
    [jakartaNow.minuteOfDay]
  );

  const headcounts = useMemo(
    () => computeDailyShiftHeadcounts(dataset, selectedDate, warehouseTab),
    [dataset, selectedDate, warehouseTab]
  );

  const dailyGroups = useMemo(
    () => buildDailyGroupSummary(dataset, selectedDate),
    [dataset, selectedDate]
  );

  const filteredRoster = useMemo(
    () =>
      filterPublicPersonnel(dataset, {
        dateIso: selectedDate,
        query: searchQuery,
        warehouseTab,
        groupFilter,
        shiftFilter,
        pinnedPersonId: null,
      }),
    [dataset, selectedDate, searchQuery, warehouseTab, groupFilter, shiftFilter]
  );

  // Matrix window state
  const [matrixStartIso, setMatrixStartIso] = useState<string>(() =>
    clampPublicDatasetDate(defaultDataset, getJakartaNow().isoDate)
  );
  useEffect(() => {
    setMatrixStartIso((prev) => clampPublicDatasetDate(dataset, prev));
  }, [dataset]);

  const groupMatrix = useMemo(
    () => buildWarehouseGroupMatrix(dataset, matrixStartIso, 10),
    [dataset, matrixStartIso]
  );

  const stepMatrixWindow = useCallback(
    (delta: number) => {
      firePortalTaptic('tap');
      const idx = dataset.dates.indexOf(groupMatrix.dates[0] || matrixStartIso);
      const base = idx >= 0 ? idx : 0;
      const nextIdx = Math.max(0, Math.min(Math.max(0, dataset.dates.length - 10), base + delta));
      if (dataset.dates[nextIdx]) {
        setMatrixStartIso(dataset.dates[nextIdx]);
      }
    },
    [dataset.dates, firePortalTaptic, groupMatrix.dates, matrixStartIso]
  );

  // Cek Bareng Overlap state (universal, starts empty for every visitor)
  const [overlapIds, setOverlapIds] = useState<string[]>([]);
  const [overlapMode, setOverlapMode] = useState<OverlapMode>('same_off');
  const [overlapSearch, setOverlapSearch] = useState<string>('');

  const overlapPeople = useMemo(
    () =>
      overlapIds
        .map((id) => dataset.people.find((p) => p.id === id))
        .filter((p): p is PersonSchedule => Boolean(p)),
    [dataset.people, overlapIds]
  );

  const overlapMatches = useMemo(
    () => computeShiftOverlap(dataset, overlapIds, overlapMode, jakartaNow.isoDate),
    [dataset, overlapIds, overlapMode, jakartaNow.isoDate]
  );

  const overlapSearchCandidates = useMemo(() => {
    const q = overlapSearch.trim().toLowerCase();
    return dataset.people
      .filter((p) => !overlapIds.includes(p.id))
      .filter((p) =>
        q
          ? `${p.name} ${p.position} ${p.group} ${p.warehouse}`.toLowerCase().includes(q)
          : true
      )
      .slice(0, 12);
  }, [dataset.people, overlapIds, overlapSearch]);

  // Date ribbon auto-scroll when date or tab becomes active
  const dateRibbonRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (activeTab !== 'daftar') return;
    const container = dateRibbonRef.current;
    if (!container) return;
    const activeChip = container.querySelector<HTMLElement>(`[data-date="${selectedDate}"]`);
    if (activeChip) {
      activeChip.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    }
  }, [activeTab, selectedDate]);

  // Generate PNG helper for any employee
  const handleGeneratePng = useCallback(
    async (person: PersonSchedule, startIso: string, autoDownload = false) => {
      setPngGenerating(true);
      try {
        const result = await renderPersonSevenDayPng(dataset, person, startIso);
        setDetailPng(result);
        if (autoDownload) {
          const url = URL.createObjectURL(result.blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = result.filename;
          document.body.appendChild(link);
          link.click();
          link.remove();
          window.setTimeout(() => URL.revokeObjectURL(url), 1500);
          firePortalTaptic('success');
          showToast(`Kartu PNG ${person.name} berhasil diunduh`);
        }
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Gagal membuat kartu PNG.');
      } finally {
        setPngGenerating(false);
      }
    },
    [dataset, firePortalTaptic, showToast]
  );

  const handleCopyLink = useCallback(
    async (personId?: string | null) => {
      firePortalTaptic('success');
      const origin = typeof window !== 'undefined' ? window.location.origin : '';
      const targetUrl = personId
        ? `${origin}${PUBLIC_PORTAL_PATH}?person=${encodeURIComponent(personId)}`
        : `${origin}${PUBLIC_PORTAL_PATH}`;
      try {
        await navigator.clipboard.writeText(targetUrl);
        showToast(personId ? 'Tautan jadwal personel disalin' : 'Tautan Portal Jadwal WH disalin');
      } catch {
        showToast(targetUrl);
      }
    },
    [firePortalTaptic, showToast]
  );

  const handleShareDetailPng = useCallback(async () => {
    if (!detailPng) return;
    firePortalTaptic('success');
    const file = new File([detailPng.blob], detailPng.filename, { type: 'image/png' });
    const nav = navigator as Navigator & {
      canShare?: (data?: ShareData) => boolean;
    };
    if (typeof nav.share === 'function' && nav.canShare?.({ files: [file] })) {
      try {
        await nav.share({
          files: [file],
          title: 'Kartu Jadwal WH Linc Group',
          text: detailPng.textSummary,
        });
        return;
      } catch {
        // Fallback to direct download
      }
    }
    const url = URL.createObjectURL(detailPng.blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = detailPng.filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    showToast('Gambar jadwal PNG diunduh');
  }, [detailPng, firePortalTaptic, showToast]);

  const activeTabIndex = getTabOrder(activeTab);
  const activeDutyMeta = getShiftMeta(activeDuty.activeShift);
  const clampedTodayIso = clampPublicDatasetDate(dataset, jakartaNow.isoDate);
  const isViewingToday = selectedDate === clampedTodayIso;
  const useCardViewTransitions = filteredRoster.length <= 45;

  const openDetailForPerson = useCallback(
    (person: PersonSchedule) => {
      firePortalTaptic('tap');
      setDetailPng(null);
      setDetailPerson(person);
    },
    [firePortalTaptic]
  );

  const handleSelectGroupTile = useCallback(
    (groupName: string) => {
      const nextGroup = groupFilter === groupName ? 'ALL' : groupName;
      firePortalTaptic('tap');
      if (activeTab !== 'daftar') {
        switchTab('daftar', () => {
          setGroupFilter(nextGroup);
          setShiftFilter('ALL');
        });
      } else {
        runPortalViewTransition(() => {
          setGroupFilter(nextGroup);
          setShiftFilter('ALL');
        });
      }
    },
    [activeTab, firePortalTaptic, groupFilter, runPortalViewTransition, switchTab]
  );

  return (
    <div className="jwh-portal-shell">
      {/* Liquid Glass Topbar */}
      <header className="ios-topbar" aria-label="Header Portal Jadwal Warehouse">
        <div className="ios-topbar-row jwh-topbar-row">
          <div className="ios-brand jwh-brand-wrap">
            <span className="ios-monogram jwh-monogram" aria-hidden="true">
              WH
            </span>
            <div className="ios-brand-meta">
              <strong className="jwh-brand-title">Portal Jadwal WH</strong>
              <span className="jwh-brand-sub">
                Linc Group · {dataset.people.length} Personel
                {cloudDataset?.updatedAt ? ' · Tersinkron' : ''}
              </span>
            </div>
          </div>

          <div className="jwh-topbar-actions">
            <span className="jwh-clock-pill" aria-live="polite">
              <span className="jwh-live-dot" aria-hidden="true" />
              <span>
                {jakartaNow.timeLabel} · {formatDateIdShort(jakartaNow.isoDate)}
              </span>
            </span>

            <button
              type="button"
              className="ios-round-btn jwh-icon-btn"
              onClick={() => {
                const next = !tapticOn;
                setTapticOn(next);
                saveTapticEnabled(next);
                triggerTaptic('toggle', next);
                showToast(next ? 'Feedback sentuhan aktif' : 'Feedback sentuhan hening');
              }}
              aria-pressed={tapticOn}
              aria-label={tapticOn ? 'Matikan getar sentuhan' : 'Aktifkan getar sentuhan'}
              title={tapticOn ? 'Taptic aktif' : 'Taptic nonaktif'}
            >
              <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                <rect
                  x="6.5"
                  y="3"
                  width="7"
                  height="14"
                  rx="2"
                  stroke="currentColor"
                  strokeWidth="1.7"
                />
                <path
                  d="M3.5 7.5V12.5M16.5 7.5V12.5"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                  opacity={tapticOn ? 1 : 0.35}
                />
              </svg>
            </button>

            <button
              type="button"
              className="ios-round-btn jwh-icon-btn"
              onClick={() => {
                firePortalTaptic('toggle');
                setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
              }}
              aria-label={theme === 'dark' ? 'Ubah ke tema terang' : 'Ubah ke tema gelap'}
              title={theme === 'dark' ? 'Tema Terang' : 'Tema Gelap'}
            >
              {theme === 'dark' ? (
                <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                  <circle cx="10" cy="10" r="3.6" stroke="currentColor" strokeWidth="1.7" />
                  <path
                    d="M10 2.5V4.2M10 15.8V17.5M2.5 10H4.2M15.8 10H17.5M4.7 4.7L5.9 5.9M14.1 14.1L15.3 15.3M15.3 4.7L14.1 5.9M5.9 14.1L4.7 15.3"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                  />
                </svg>
              ) : (
                <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                  <path
                    d="M15.8 12.6A6.5 6.5 0 0 1 7.4 4.2a6.6 6.6 0 1 0 8.4 8.4Z"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinejoin="round"
                  />
                </svg>
              )}
            </button>

            <button
              type="button"
              className="dh-btn dh-btn-primary jwh-share-btn"
              aria-label="Salin Link Portal Jadwal WH"
              onClick={() => void handleCopyLink(null)}
            >
              <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                <path
                  d="M11.8 8.2L8.2 11.8M7.1 10.6L5.8 11.9a2.8 2.8 0 0 0 4 4l1.3-1.3M12.9 9.4l1.3-1.3a2.8 2.8 0 0 0-4-4L8.9 5.4"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span className="jwh-share-btn-label">Salin Link</span>
            </button>
          </div>
        </div>
      </header>

      {/* Hero Split: Live Shift Gudang + Ringkasan Grup Universal (A-D) */}
      <section className="jwh-hero-grid" aria-label="Ringkasan shift dan grup gudang">
        {/* Card A: Live Shift Bertugas Sekarang */}
        <article className="jwh-live-hero jwh-hero-enter" style={{ '--enter-idx': 0 } as React.CSSProperties}>
          <div className="jwh-live-head">
            <div style={{ minInlineSize: 0 }}>
              <span className="jwh-live-kicker">
                <span className="jwh-live-dot" aria-hidden="true" />
                <span>Shift Gudang Aktif (WIB)</span>
              </span>
              <h1 className="jwh-live-title">{activeDutyMeta.title}</h1>
              <p className="jwh-live-sub">
                {activeDuty.timeRange} · {formatDateIdLong(selectedDate)}
              </p>
            </div>
            <span className="jwh-period-pill">{dataset.label}</span>
          </div>

          <div className="jwh-progress-wrap">
            <div className="jwh-progress-meta">
              <span>{Math.round(activeDuty.progress * 100)}% shift berjalan</span>
              <span>
                {formatRemainingShiftDuration(activeDuty.nextShiftInMinutes)} ({activeDuty.nextShiftLabel})
              </span>
            </div>
            <div className="jwh-progress-track" aria-hidden="true">
              <div
                className="jwh-progress-fill"
                style={{ '--duty-progress': activeDuty.progress.toFixed(3) } as React.CSSProperties}
              />
            </div>
          </div>

          <div className="jwh-headcount-grid" role="group" aria-label="Ringkasan jumlah personel per shift">
            {(
              [
                { filter: '1' as PublicShiftFilter, label: 'Shift 1 Pagi', value: headcounts.s1 },
                { filter: '2' as PublicShiftFilter, label: 'Shift 2 Siang', value: headcounts.s2 },
                { filter: '3' as PublicShiftFilter, label: 'Shift 3 Malam', value: headcounts.s3 },
                { filter: 'OFF' as PublicShiftFilter, label: 'Libur (OFF)', value: headcounts.off },
              ] as const
            ).map((tile) => {
              const selected = activeTab === 'daftar' && shiftFilter === tile.filter;
              return (
                <button
                  key={tile.filter}
                  type="button"
                  className="jwh-stat-pill"
                  aria-pressed={selected}
                  onClick={() => {
                    firePortalTaptic('tap');
                    switchTab('daftar', () => {
                      setShiftFilter((prev) => (prev === tile.filter ? 'ALL' : tile.filter));
                    });
                  }}
                >
                  <span className="jwh-stat-pill-label">{tile.label}</span>
                  <span className="jwh-stat-pill-value">{tile.value} org</span>
                </button>
              );
            })}
          </div>
        </article>

        {/* Card B: Universal Group A-D Daily Summary */}
        <article
          className="jwh-group-overview-card jwh-hero-enter"
          style={{ '--enter-idx': 1 } as React.CSSProperties}
          aria-label="Ringkasan jadwal Group A sampai D"
        >
          <div className="jwh-group-overview-head">
            <div style={{ minInlineSize: 0 }}>
              <span className="jwh-overview-kicker">Ringkasan Grup · Universal</span>
              <h2 className="jwh-overview-title">Pola Group A - D</h2>
              <p className="jwh-overview-sub">
                Ketuk kartu grup untuk menyaring daftar {formatDateIdShort(selectedDate)}.
              </p>
            </div>
            {groupFilter !== 'ALL' ? (
              <button
                type="button"
                className="jwh-filter-pill jwh-reset-group-btn"
                onClick={() => {
                  firePortalTaptic('tap');
                  runPortalViewTransition(() => setGroupFilter('ALL'));
                }}
              >
                Reset Grup
              </button>
            ) : null}
          </div>

          <div className="jwh-group-grid" role="group" aria-label="Pilih grup untuk memfilter jadwal">
            {dailyGroups.map((item, idx) => {
              const isSelected = groupFilter === item.group;
              return (
                <button
                  key={item.group}
                  type="button"
                  className="jwh-group-tile"
                  aria-pressed={isSelected}
                  style={{ '--tile-idx': idx } as React.CSSProperties}
                  onClick={() => handleSelectGroupTile(item.group)}
                >
                  <div className="jwh-group-tile-top">
                    <span className="jwh-group-tile-name">{item.group}</span>
                    <span className="jwh-group-tile-count">{item.memberCount} org</span>
                  </div>
                  <div className="jwh-group-tile-body">
                    <span className={`jwh-shift-badge ${getBadgeClassForShift(item.todayCode)}`}>
                      {formatCompactShiftTag(item.todayCode)}
                    </span>
                    <span className="jwh-group-tile-next">
                      Besok: {formatCompactShiftTag(item.tomorrowCode)}
                    </span>
                  </div>
                  {item.overrideCount > 0 ? (
                    <span className="jwh-group-override-note">
                      {item.overrideCount} penyesuaian
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </article>
      </section>

      {/* iOS 27 Sliding Segmented Control */}
      <nav
        aria-label="Mode tampilan portal jadwal warehouse"
        className="jwh-hero-enter"
        style={{ '--enter-idx': 2 } as React.CSSProperties}
      >
        <div
          role="tablist"
          aria-label="Pilih mode tampilan jadwal warehouse"
          className="jwh-seg-shell"
          style={{ '--seg-idx': activeTabIndex } as React.CSSProperties}
        >
          <span className="jwh-seg-thumb" aria-hidden="true" />
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'daftar'}
            className="jwh-seg-btn"
            onClick={() => switchTab('daftar')}
          >
            <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <path
                d="M6.5 5.5H16M6.5 10H16M6.5 14.5H16M3.5 5.5H3.6M3.5 10H3.6M3.5 14.5H3.6"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
              />
            </svg>
            <span className="jwh-seg-long">Daftar Harian</span>
            <span className="jwh-seg-short">Harian</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'matriks'}
            className="jwh-seg-btn"
            onClick={() => switchTab('matriks')}
          >
            <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <rect x="3" y="3.5" width="14" height="13" rx="2.5" stroke="currentColor" strokeWidth="1.7" />
              <path d="M3 8H17M8.5 8V16.5M13 8V16.5" stroke="currentColor" strokeWidth="1.5" />
            </svg>
            <span className="jwh-seg-long">Matriks Grup</span>
            <span className="jwh-seg-short">Matriks</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'bareng'}
            className="jwh-seg-btn"
            onClick={() => switchTab('bareng')}
          >
            <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <circle cx="7.5" cy="7" r="2.6" stroke="currentColor" strokeWidth="1.7" />
              <circle cx="13.2" cy="7.8" r="2.1" stroke="currentColor" strokeWidth="1.6" />
              <path
                d="M3.2 15.8C3.6 13.2 5.3 11.7 7.5 11.7C9.7 11.7 11.4 13.2 11.8 15.8M12.2 12.3C14.1 12.3 15.7 13.4 16.5 15.4"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
              />
            </svg>
            <span className="jwh-seg-long">Cek Bareng</span>
            <span className="jwh-seg-short">Bareng</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'absen'}
            className="jwh-seg-btn"
            onClick={() => switchTab('absen')}
          >
            {absenUnlocked ? (
              <svg width="14" height="14" viewBox="0 0 20 20" fill="none" className="jwh-seg-lock-icon" aria-hidden="true">
                <rect x="4" y="9" width="12" height="8" rx="2.2" stroke="currentColor" strokeWidth="1.7" />
                <path d="M7 9V6.5C7 4.567 8.343 3 10 3C11.35 3 12.49 4.04 12.86 5.45" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
              </svg>
            ) : (
              <svg width="14" height="14" viewBox="0 0 20 20" fill="none" className="jwh-seg-lock-icon" aria-hidden="true">
                <rect x="4" y="9" width="12" height="8" rx="2.2" stroke="currentColor" strokeWidth="1.7" />
                <path d="M7 9V6.5C7 4.567 8.343 3 10 3C11.657 3 13 4.567 13 6.5V9" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
              </svg>
            )}
            <span>Absen</span>
          </button>
        </div>
      </nav>

      {/* TAB 1: DAFTAR HARIAN */}
      {activeTab === 'daftar' ? (
        <section
          role="tabpanel"
          aria-label="Daftar Shift Harian Personel"
          className="jwh-panel"
          data-dir={tabDirection}
        >
          <div className="jwh-surface-card">
            <div className="jwh-section-head">
              <div style={{ minInlineSize: 0 }}>
                <h2 className="jwh-section-title">{formatDateIdLong(selectedDate)}</h2>
                <p className="jwh-section-sub">
                  Menampilkan {filteredRoster.length} dari {dataset.people.length} personel gudang
                  {groupFilter !== 'ALL' ? ` · ${groupFilter}` : ''}
                </p>
              </div>
              <div className="jwh-head-actions">
                {groupFilter !== 'ALL' ? (
                  <button
                    type="button"
                    className="dh-btn jwh-compact-btn"
                    onClick={() => {
                      firePortalTaptic('tap');
                      runPortalViewTransition(() => setGroupFilter('ALL'));
                    }}
                  >
                    Semua Grup ({groupFilter})
                  </button>
                ) : null}
                {!isViewingToday ? (
                  <button
                    type="button"
                    className="dh-btn dh-btn-primary jwh-compact-btn"
                    onClick={() => {
                      firePortalTaptic('tap');
                      runPortalViewTransition(() => setSelectedDate(clampedTodayIso));
                    }}
                  >
                    Ke Hari Ini
                  </button>
                ) : null}
              </div>
            </div>

            {/* Single-Row Horizontal Date Ribbon */}
            <div
              ref={dateRibbonRef}
              className="jwh-date-ribbon"
              role="group"
              aria-label="Pilih tanggal jadwal"
            >
              {dataset.dates.map((iso) => {
                const chip = formatDateChip(iso);
                const selected = iso === selectedDate;
                const isToday = iso === clampedTodayIso;
                return (
                  <button
                    key={iso}
                    type="button"
                    data-date={iso}
                    className="jwh-date-chip"
                    aria-pressed={selected}
                    aria-label={formatDateIdLong(iso)}
                    onClick={() => {
                      firePortalTaptic('tap');
                      runPortalViewTransition(() => setSelectedDate(iso));
                    }}
                  >
                    <span className="jwh-date-chip-dow">{chip.dow}</span>
                    <span className="jwh-date-chip-day">{chip.dayNum}</span>
                    <span className="jwh-date-chip-month">{chip.monthShort}</span>
                    {isToday ? <span className="jwh-date-chip-dot" aria-hidden="true" /> : null}
                  </button>
                );
              })}
            </div>

            {/* Search Input */}
            <div className="jwh-search-wrap">
              <svg
                width="18"
                height="18"
                viewBox="0 0 20 20"
                fill="none"
                className="jwh-search-icon"
                aria-hidden="true"
              >
                <circle cx="9" cy="9" r="6" stroke="currentColor" strokeWidth="1.7" />
                <path
                  d="M13.5 13.5L17.2 17.2"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                />
              </svg>
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama, Group A-D, atau posisi..."
                aria-label="Cari personel gudang"
                className="jwh-search-input"
              />
              {searchQuery ? (
                <button
                  type="button"
                  className="jwh-search-clear"
                  aria-label="Bersihkan pencarian"
                  onClick={() => setSearchQuery('')}
                >
                  <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                    <path
                      d="M5 5L15 15M15 5L5 15"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                    />
                  </svg>
                </button>
              ) : null}
            </div>

            {/* Warehouse & Shift Pills */}
            <div className="jwh-filter-row" role="group" aria-label="Filter gudang">
              {(
                [
                  { id: 'SEMUA' as PublicWarehouseTab, label: 'Semua Area' },
                  { id: 'WH-A' as PublicWarehouseTab, label: 'WH-A (Group A-D)' },
                  { id: 'WH-CE' as PublicWarehouseTab, label: 'WH-CE (Group A-D)' },
                  { id: 'MANAJEMEN' as PublicWarehouseTab, label: 'SPV & Leader' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  className="jwh-filter-pill"
                  aria-pressed={warehouseTab === tab.id}
                  onClick={() => {
                    firePortalTaptic('tap');
                    runPortalViewTransition(() => {
                      setWarehouseTab(tab.id);
                      if (tab.id !== 'SEMUA') setGroupFilter('ALL');
                    });
                  }}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="jwh-filter-row" role="group" aria-label="Filter shift harian">
              {(
                [
                  { id: 'ALL' as PublicShiftFilter, label: `Semua (${headcounts.total})` },
                  { id: '1' as PublicShiftFilter, label: `Shift 1 (${headcounts.s1})` },
                  { id: '2' as PublicShiftFilter, label: `Shift 2 (${headcounts.s2})` },
                  { id: '3' as PublicShiftFilter, label: `Shift 3 (${headcounts.s3})` },
                  { id: 'OFF' as PublicShiftFilter, label: `Libur OFF (${headcounts.off})` },
                  ...(headcounts.mid > 0
                    ? [{ id: 'MID' as PublicShiftFilter, label: `Non-Shift / MID (${headcounts.mid})` }]
                    : []),
                ] as const
              ).map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  className="jwh-filter-pill"
                  aria-pressed={shiftFilter === pill.id}
                  onClick={() => {
                    firePortalTaptic('tap');
                    runPortalViewTransition(() => setShiftFilter(pill.id));
                  }}
                >
                  {pill.label}
                </button>
              ))}
            </div>
          </div>

          {filteredRoster.length === 0 ? (
            <div className="jwh-surface-card" role="status">
              <strong>Tidak ada personel yang cocok</strong>
              <p className="jwh-section-sub">
                Coba ubah kata kunci pencarian atau pilih filter shift lain.
              </p>
              <div>
                <button
                  type="button"
                  className="dh-btn dh-btn-primary"
                  onClick={() => {
                    firePortalTaptic('tap');
                    setSearchQuery('');
                    setGroupFilter('ALL');
                    setWarehouseTab('SEMUA');
                    setShiftFilter('ALL');
                  }}
                >
                  Reset Semua Filter
                </button>
              </div>
            </div>
          ) : (
            <div className="jwh-roster-grid">
              {filteredRoster.map((entry, idx) => {
                const { person, code, tomorrowCode } = entry;
                const meta = getShiftMeta(code);
                const tMeta = getShiftMeta(tomorrowCode);
                return (
                  <article
                    key={person.id}
                    className="jwh-person-card"
                    data-stagger={idx < 24 ? 'true' : undefined}
                    style={
                      {
                        '--stagger-idx': idx,
                        ...(useCardViewTransitions
                          ? { viewTransitionName: `jwh-card-${person.id}` }
                          : {}),
                      } as React.CSSProperties
                    }
                  >
                    <button
                      type="button"
                      className="jwh-person-trigger"
                      onClick={() => openDetailForPerson(person)}
                    >
                      <div className="jwh-person-top">
                        <div className="jwh-person-copy">
                          <span className="jwh-person-name">{person.name}</span>
                          <span className="jwh-person-meta">
                            {person.position} · {person.warehouse} · {person.group}
                          </span>
                        </div>
                        <span className="jwh-person-chevron" aria-hidden="true">
                          <svg width="16" height="16" viewBox="0 0 20 20" fill="none">
                            <path
                              d="M7.5 5L12.5 10L7.5 15"
                              stroke="currentColor"
                              strokeWidth="1.9"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </svg>
                        </span>
                      </div>

                      <div className="jwh-person-bottom">
                        <span className={`jwh-shift-badge ${getBadgeClassForShift(code)}`}>
                          {code === 'OFF' || !meta.shortLabel || meta.title.includes(`(${meta.shortLabel})`)
                            ? meta.title
                            : `${meta.title} (${meta.shortLabel})`}
                        </span>
                        <span className="jwh-tomorrow-note">Besok: {tMeta.shortLabel || '-'}</span>
                      </div>
                    </button>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      ) : null}

      {/* TAB 2: MATRIKS GRUP 10 HARI */}
      {activeTab === 'matriks' ? (
        <section
          role="tabpanel"
          aria-label="Matriks Grup 10 Hari WH-A dan WH-CE"
          className="jwh-panel"
          data-dir={tabDirection}
        >
          <div className="jwh-surface-card">
            <div className="jwh-section-head">
              <div style={{ minInlineSize: 0 }}>
                <h2 className="jwh-section-title">Matriks Pola Grup 10 Hari</h2>
                <p className="jwh-section-sub">
                  Ketuk baris atau sel grup untuk melihat anggotanya. Titik kuning menandakan ada penyesuaian shift individu.
                </p>
              </div>
              <div className="jwh-head-actions">
                <button
                  type="button"
                  className="dh-btn jwh-compact-btn"
                  onClick={() => stepMatrixWindow(-5)}
                >
                  &lt; Sebelumnya
                </button>
                <button
                  type="button"
                  className="dh-btn jwh-compact-btn"
                  onClick={() => {
                    firePortalTaptic('tap');
                    setMatrixStartIso(clampedTodayIso);
                  }}
                >
                  Hari Ini
                </button>
                <button
                  type="button"
                  className="dh-btn jwh-compact-btn"
                  onClick={() => stepMatrixWindow(5)}
                >
                  Berikutnya &gt;
                </button>
              </div>
            </div>

            {(
              [
                { title: 'Gudang WH-A (Group A - D)', warehouse: 'WH-A' as const, rows: groupMatrix.whA },
                { title: 'Gudang WH-CE (Group A - D)', warehouse: 'WH-CE' as const, rows: groupMatrix.whCe },
              ] as const
            ).map((section) => (
              <div key={section.warehouse} className="jwh-matrix-section">
                <h3 className="jwh-matrix-heading">{section.title}</h3>
                <div className="jwh-matrix-wrap">
                  <table className="jwh-matrix-table">
                    <thead>
                      <tr>
                        <th className="jwh-matrix-sticky" scope="col">
                          Grup
                        </th>
                        {groupMatrix.dates.map((iso) => {
                          const chip = formatDateChip(iso);
                          return (
                            <th key={iso} scope="col">
                              <div>{chip.dow}</div>
                              <div>
                                {chip.dayNum} {chip.monthShort}
                              </div>
                            </th>
                          );
                        })}
                      </tr>
                    </thead>
                    <tbody>
                      {section.rows.map((row) => (
                        <tr key={row.group}>
                          <td className="jwh-matrix-sticky">
                            <button
                              type="button"
                              className="jwh-matrix-row-btn"
                              onClick={() => {
                                switchTab('daftar', () => {
                                  setWarehouseTab(section.warehouse);
                                  setGroupFilter(row.group);
                                  setShiftFilter('ALL');
                                });
                              }}
                            >
                              <strong className="jwh-matrix-row-name">{row.group}</strong>
                              <span className="jwh-matrix-row-count">
                                {row.memberCount} personel
                              </span>
                            </button>
                          </td>
                          {row.cells.map((cell) => (
                            <td key={cell.dateIso}>
                              <button
                                type="button"
                                className={`jwh-matrix-cell-badge ${getBadgeClassForShift(cell.dominantCode)}`}
                                aria-label={`${row.group} tanggal ${formatDateIdShort(cell.dateIso)}: ${getShiftMeta(cell.dominantCode).title}${cell.overrideCount > 0 ? `, ${cell.overrideCount} penyesuaian individu` : ''}`}
                                onClick={() => {
                                  switchTab('daftar', () => {
                                    setSelectedDate(cell.dateIso);
                                    setWarehouseTab(section.warehouse);
                                    setGroupFilter(row.group);
                                    setShiftFilter('ALL');
                                  });
                                }}
                              >
                                {formatCompactShiftTag(cell.dominantCode)}
                                {cell.overrideCount > 0 ? (
                                  <span
                                    className="jwh-matrix-override-dot"
                                    title={`${cell.overrideCount} penyesuaian shift individu`}
                                  />
                                ) : null}
                              </button>
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {/* TAB 3: CEK LIBUR & SHIFT BARENG */}
      {activeTab === 'bareng' ? (
        <section
          role="tabpanel"
          aria-label="Cek Libur dan Shift Bareng"
          className="jwh-panel"
          data-dir={tabDirection}
        >
          <div className="jwh-overlap-grid">
            <div className="jwh-surface-card">
              <div>
                <h2 className="jwh-section-title">Pilih 2 sampai 4 Rekan Gudang</h2>
                <p className="jwh-section-sub">
                  Temukan tanggal libur bersama atau jadwal satu shift yang cocok di antara tim WH-A, WH-CE, maupun SPV.
                </p>
              </div>

              <div className="jwh-selected-chips" aria-label="Personel terpilih">
                {overlapPeople.length === 0 ? (
                  <span className="jwh-section-sub">
                    Belum ada personel dipilih. Ketuk nama di bawah untuk menambahkan.
                  </span>
                ) : (
                  overlapPeople.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      className="jwh-filter-pill"
                      aria-pressed="true"
                      onClick={() => {
                        firePortalTaptic('tap');
                        setOverlapIds((prev) => prev.filter((id) => id !== p.id));
                      }}
                    >
                      <span>{p.name}</span>
                      <span aria-hidden="true">×</span>
                    </button>
                  ))
                )}
              </div>

              <input
                type="search"
                value={overlapSearch}
                onChange={(e) => setOverlapSearch(e.target.value)}
                placeholder="Cari nama atau Group A-D..."
                aria-label="Cari personel untuk dicocokkan"
                className="dh-input"
              />

              <div className="jwh-candidate-wrap">
                {overlapSearchCandidates.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className="jwh-filter-pill"
                    disabled={overlapIds.length >= 4}
                    onClick={() => {
                      if (overlapIds.length >= 4) return;
                      firePortalTaptic('tap');
                      setOverlapIds((prev) => [...prev, p.id]);
                    }}
                  >
                    + {p.name} ({p.group})
                  </button>
                ))}
              </div>
            </div>

            <div className="jwh-surface-card">
              <div className="jwh-section-head">
                <h2 className="jwh-section-title">Hasil Kecocokan Tanggal</h2>
                <div className="jwh-head-actions">
                  {(
                    [
                      { id: 'same_off' as OverlapMode, label: 'Libur Bareng (OFF)' },
                      { id: 'same_shift' as OverlapMode, label: 'Satu Shift Kerja' },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      className="jwh-filter-pill"
                      aria-pressed={overlapMode === m.id}
                      onClick={() => {
                        firePortalTaptic('tap');
                        setOverlapMode(m.id);
                      }}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              {overlapIds.length < 2 ? (
                <p className="jwh-section-sub">
                  Pilih minimal 2 personel untuk menghitung kecocokan tanggal pada periode aktif.
                </p>
              ) : overlapMatches.length === 0 ? (
                <p className="jwh-section-sub">
                  Belum ditemukan tanggal yang sama pada periode {dataset.label}.
                </p>
              ) : (
                <>
                  <div className="jwh-candidate-wrap">
                    {overlapMatches.map((match) => (
                      <button
                        key={match.isoDate}
                        type="button"
                        className={`jwh-shift-badge jwh-overlap-badge ${getBadgeClassForShift(match.code)}`}
                        onClick={() => {
                          switchTab('daftar', () => {
                            setSelectedDate(match.isoDate);
                          });
                        }}
                      >
                        {formatDateIdShort(match.isoDate)} · {formatCompactShiftTag(match.code)}
                      </button>
                    ))}
                  </div>
                  <div>
                    <button
                      type="button"
                      className="dh-btn dh-btn-primary"
                      onClick={async () => {
                        firePortalTaptic('success');
                        const summary = buildOverlapShareText(
                          overlapPeople,
                          overlapMatches,
                          overlapMode,
                          'Dikirim dari Portal Jadwal WH Linc Group (/jadwal-wh)'
                        );
                        try {
                          await navigator.clipboard.writeText(summary);
                          showToast('Hasil cocok jadwal disalin untuk WhatsApp');
                        } catch {
                          showToast('Salin ringkasan tidak tersedia di browser ini');
                        }
                      }}
                    >
                      Salin Ringkasan ke WhatsApp
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </section>
      ) : null}

      {/* TAB 4: ABSEN SPV & LEADER (TERKUNCI PASSWORD) */}
      {activeTab === 'absen' ? (
        <section
          role="tabpanel"
          aria-label="Absensi Karyawan Shift dan TKBM Khusus SPV dan Leader"
          className="jwh-panel"
          data-dir={tabDirection}
        >
          <WarehouseAttendancePanel
            dataset={dataset}
            defaultDateIso={
              activeDuty.usesPreviousCalendarDateForNightShift
                ? addDaysIso(jakartaNow.isoDate, -1)
                : jakartaNow.isoDate
            }
            defaultShiftBucket={activeDuty.activeShift}
            isCustomCloudSchedule={Boolean(cloudDataset)}
            cloudScheduleUpdatedAt={cloudDataset?.updatedAt || ''}
            onScheduleDatasetChange={(nextDs, updatedAt) => {
              setCloudDataset(nextDs ? { dataset: nextDs, updatedAt } : null);
            }}
            onUnlockChange={setAbsenUnlocked}
            onToast={showToast}
            onTaptic={firePortalTaptic}
          />
        </section>
      ) : null}

      {/* Universal Creator Footer */}
      <footer
        className="jwh-footer-bar jwh-hero-enter"
        style={{ '--enter-idx': 3 } as React.CSSProperties}
      >
        <div className="jwh-footer-meta">
          <div className="jwh-footer-sig">Portal Jadwal WH · Linc Group</div>
          <div className="jwh-footer-note">
            Jadwal universal untuk seluruh personel WH-A, WH-CE, SPV, dan Leader.
          </div>
          <div className="jwh-footer-creator">
            Dibuat oleh <strong>{CREATOR_NAME}</strong>
          </div>
        </div>
        <a
          href={CREATOR_PORTFOLIO_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="jwh-porto-link"
        >
          <span>Portofolio · portogilar.vercel.app</span>
          <svg
            width="16"
            height="16"
            viewBox="0 0 20 20"
            fill="none"
            className="jwh-porto-arrow"
            aria-hidden="true"
          >
            <path
              d="M6 14L14 6M14 6H7.5M14 6V12.5"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </a>
      </footer>

      {/* Public Person Detail Dialog */}
      <NativeDialog
        open={Boolean(detailPerson)}
        onClose={() => setDetailPerson(null)}
        title={detailPerson?.name || 'Detail Personel'}
        subtitle={
          detailPerson
            ? `${detailPerson.position} · ${detailPerson.warehouse} · ${detailPerson.group}${detailPerson.company ? ` · ${detailPerson.company}` : ''}`
            : undefined
        }
      >
        {detailPerson ? (
          <div className="jwh-detail-stack">
            <div className="jwh-head-actions">
              <button
                type="button"
                className="dh-btn dh-btn-primary"
                onClick={() => void handleCopyLink(detailPerson.id)}
              >
                Salin Link Personel
              </button>
              <button
                type="button"
                className="dh-btn"
                disabled={pngGenerating}
                onClick={() => void handleGeneratePng(detailPerson, selectedDate, false)}
              >
                {pngGenerating ? 'Membuat PNG...' : 'Pratinjau Kartu 7 Hari'}
              </button>
            </div>

            {detailPng ? (
              <div className="jwh-png-preview-box">
                <img
                  src={detailPng.dataUrl}
                  alt={`Kartu jadwal 7 hari ${detailPerson.name}`}
                  className="jwh-png-preview-img"
                />
                <div className="jwh-head-actions">
                  <button
                    type="button"
                    className="dh-btn dh-btn-primary"
                    onClick={() => void handleShareDetailPng()}
                  >
                    Unduh / Bagikan PNG
                  </button>
                </div>
              </div>
            ) : null}

            {(() => {
              const summary = buildPersonSpotlightModel(dataset, detailPerson, selectedDate).periodStats;
              return (
                <div className="jwh-detail-metrics">
                  <div className="jwh-detail-metric-box">
                    <span className="jwh-detail-metric-label">Shift 1 / 2 / 3</span>
                    <span className="jwh-detail-metric-val">
                      {summary.s1} · {summary.s2} · {summary.s3}
                    </span>
                  </div>
                  <div className="jwh-detail-metric-box">
                    <span className="jwh-detail-metric-label">Hari Masuk</span>
                    <span className="jwh-detail-metric-val">{summary.workDays} hari</span>
                  </div>
                  <div className="jwh-detail-metric-box">
                    <span className="jwh-detail-metric-label">Total Libur OFF</span>
                    <span className="jwh-detail-metric-val">{summary.offDays} hari</span>
                  </div>
                </div>
              );
            })()}

            <div className="jwh-detail-cal-grid">
              {dataset.dates.map((iso) => {
                const code = resolvePublicPersonShift(detailPerson, iso);
                const isSelected = iso === selectedDate;
                return (
                  <button
                    key={iso}
                    type="button"
                    className="jwh-detail-cal-cell"
                    aria-pressed={isSelected}
                    onClick={() => {
                      firePortalTaptic('tap');
                      setSelectedDate(iso);
                    }}
                  >
                    <span className="jwh-detail-cal-date">{formatDateIdShort(iso)}</span>
                    <span className={`jwh-shift-badge ${getBadgeClassForShift(code)}`}>
                      {formatCompactShiftTag(code)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}
      </NativeDialog>

      {toastMsg ? (
        <div className="jwh-toast" role="status" aria-live="polite">
          {toastMsg}
        </div>
      ) : null}
    </div>
  );
};
