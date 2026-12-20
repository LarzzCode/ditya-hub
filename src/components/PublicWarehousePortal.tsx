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
  PUBLIC_MY_PERSON_STORAGE_KEY,
  PUBLIC_PORTAL_PATH,
  PUBLIC_THEME_STORAGE_KEY,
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

type PortalTab = 'daftar' | 'matriks' | 'bareng';
type PortalTheme = 'dark' | 'light';

interface ViewTransitionDoc {
  startViewTransition?: (cb: () => void) => { finished?: Promise<unknown> };
}

function getBadgeClassForShift(code: ShiftCode): string {
  if (code === '1') return 'badge-cobalt';
  if (code === '2') return 'badge-indigo';
  if (code === '3') return 'badge-violet';
  if (code === 'OFF') return 'badge-emerald';
  if (code === 'MID' || code === 'BACKUP') return 'badge-amber';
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

  const [pinnedPersonId, setPinnedPersonId] = useState<string | null>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const fromUrl = params.get('person');
      if (fromUrl) return fromUrl;
      return localStorage.getItem(PUBLIC_MY_PERSON_STORAGE_KEY);
    } catch {
      return null;
    }
  });

  const pinnedPerson = useMemo(
    () => (pinnedPersonId ? dataset.people.find((p) => p.id === pinnedPersonId) ?? null : null),
    [dataset.people, pinnedPersonId]
  );

  const [selectedDate, setSelectedDate] = useState<string>(() =>
    clampPublicDatasetDate(defaultDataset, getJakartaNow().isoDate)
  );

  useEffect(() => {
    setSelectedDate((prev) => clampPublicDatasetDate(dataset, prev));
  }, [dataset]);

  const [activeTab, setActiveTab] = useState<PortalTab>('daftar');
  const [warehouseTab, setWarehouseTab] = useState<PublicWarehouseTab>('SEMUA');
  const [groupFilter, setGroupFilter] = useState<string>('ALL');
  const [shiftFilter, setShiftFilter] = useState<PublicShiftFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [showPinPicker, setShowPinPicker] = useState<boolean>(false);
  const [pinPickerQuery, setPinPickerQuery] = useState<string>('');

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

  const handleTogglePinPerson = useCallback(
    (person: PersonSchedule) => {
      firePortalTaptic('toggle');
      const nextId = pinnedPersonId === person.id ? null : person.id;
      setPinnedPersonId(nextId);
      setShowPinPicker(false);
      try {
        if (nextId) localStorage.setItem(PUBLIC_MY_PERSON_STORAGE_KEY, nextId);
        else localStorage.removeItem(PUBLIC_MY_PERSON_STORAGE_KEY);
      } catch {
        // Ignore storage error
      }
      showToast(nextId ? `${person.name} disematkan ke Jadwal Saya` : 'Pin Jadwal Saya dilepas');
    },
    [firePortalTaptic, pinnedPersonId, showToast]
  );

  // Live Duty Shift Hero model
  const activeDuty = useMemo(
    () => getActiveDutyShiftInfo(jakartaNow.minuteOfDay),
    [jakartaNow.minuteOfDay]
  );

  const headcounts = useMemo(
    () => computeDailyShiftHeadcounts(dataset, selectedDate, warehouseTab),
    [dataset, selectedDate, warehouseTab]
  );

  const spotlightModel = useMemo(
    () =>
      pinnedPerson
        ? buildPersonSpotlightModel(
            dataset,
            pinnedPerson,
            clampPublicDatasetDate(dataset, jakartaNow.isoDate)
          )
        : null,
    [dataset, pinnedPerson, jakartaNow.isoDate]
  );

  const filteredRoster = useMemo(
    () =>
      filterPublicPersonnel(dataset, {
        dateIso: selectedDate,
        query: searchQuery,
        warehouseTab,
        groupFilter,
        shiftFilter,
        pinnedPersonId,
      }),
    [dataset, selectedDate, searchQuery, warehouseTab, groupFilter, shiftFilter, pinnedPersonId]
  );

  const pinCandidates = useMemo(() => {
    const q = pinPickerQuery.trim().toLowerCase();
    const list = q
      ? dataset.people.filter((p) =>
          `${p.name} ${p.group} ${p.position} ${p.warehouse}`.toLowerCase().includes(q)
        )
      : dataset.people;
    return list.slice(0, 12);
  }, [dataset.people, pinPickerQuery]);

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

  // Cek Bareng Overlap state (never hardcodes private owner unless visitor pinned themselves)
  const [overlapIds, setOverlapIds] = useState<string[]>(() =>
    pinnedPersonId ? [pinnedPersonId] : []
  );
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
      .slice(0, 10);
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

  const activeTabIndex = activeTab === 'daftar' ? 0 : activeTab === 'matriks' ? 1 : 2;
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

  return (
    <div className="ios-shell jwh-portal-shell">
      {/* Liquid Glass Topbar */}
      <header className="ios-topbar" aria-label="Header Portal Jadwal Warehouse">
        <div className="ios-topbar-row">
          <div className="ios-brand" style={{ flex: '1 1 auto', minInlineSize: 0 }}>
            <span className="ios-monogram" aria-hidden="true">
              WH
            </span>
            <div className="ios-brand-meta">
              <strong className="jwh-brand-title">Portal Jadwal WH</strong>
              <span className="jwh-brand-sub">
                Linc Group · {dataset.people.length} Personel
                {cloudDataset?.updatedAt ? ' · Cloud Aktif' : ''}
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
              className="ios-round-btn"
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
              className="ios-round-btn"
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
              className="dh-btn dh-btn-primary"
              onClick={() => void handleCopyLink(pinnedPersonId)}
              style={{ minBlockSize: '40px', paddingInline: '0.85rem' }}
            >
              Salin Link
            </button>
          </div>
        </div>
      </header>

      {/* Hero Split: Live Shift Bertugas Sekarang + Pin Jadwal Saya */}
      <section className="jwh-hero-grid" aria-label="Ringkasan shift gudang saat ini">
        {/* Card A: Live Shift Bertugas Sekarang */}
        <article className="jwh-live-hero">
          <div>
            <div className="jwh-live-head">
              <div>
                <span className="jwh-live-kicker">
                  <span className="jwh-live-dot" aria-hidden="true" />
                  <span>Berlangsung Saat Ini (WIB)</span>
                </span>
                <h1 className="jwh-live-title">{activeDutyMeta.title}</h1>
                <p className="jwh-live-sub">
                  {activeDuty.timeRange} · {formatDateIdLong(selectedDate)}
                </p>
              </div>
              <span
                className="jwh-shift-badge badge-neutral"
                style={{
                  background: 'rgba(9, 13, 26, 0.45)',
                  color: '#FFFFFF',
                  borderColor: 'rgba(255, 255, 255, 0.35)',
                }}
              >
                {dataset.label}
              </span>
            </div>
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
                    runPortalViewTransition(() => {
                      setActiveTab('daftar');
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

        {/* Card B: Jadwal Saya Personal Pin */}
        <article className="jwh-my-card" aria-label="Kartu Jadwal Saya">
          {spotlightModel ? (
            <>
              <div className="jwh-my-head">
                <div style={{ minInlineSize: 0 }}>
                  <span
                    style={{
                      fontSize: '0.74rem',
                      fontWeight: 760,
                      color: 'var(--cobalt-tint-text)',
                      textTransform: 'uppercase',
                      letterSpacing: '0.04em',
                    }}
                  >
                    Jadwal Saya Tersemat
                  </span>
                  <h2
                    style={{
                      margin: '0.18rem 0 0',
                      fontSize: '1.16rem',
                      fontWeight: 820,
                      lineHeight: 1.24,
                    }}
                  >
                    {spotlightModel.person.name}
                  </h2>
                  <p style={{ margin: '0.16rem 0 0', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                    {spotlightModel.person.position} · {spotlightModel.person.warehouse} ·{' '}
                    {spotlightModel.person.group}
                  </p>
                </div>

                <div style={{ display: 'flex', gap: '0.35rem', flexShrink: 0 }}>
                  <button
                    type="button"
                    className="dh-btn"
                    style={{ minBlockSize: '38px', paddingInline: '0.72rem', fontSize: '0.78rem' }}
                    onClick={() => {
                      firePortalTaptic('tap');
                      setShowPinPicker((v) => !v);
                    }}
                  >
                    Ganti
                  </button>
                </div>
              </div>

              <div className="jwh-my-metrics">
                <div className="jwh-my-metric-box">
                  <span className="jwh-my-metric-label">Hari Ini</span>
                  <span className="jwh-my-metric-val">
                    {getShiftMeta(spotlightModel.todayCode).title}
                  </span>
                </div>
                <div className="jwh-my-metric-box">
                  <span className="jwh-my-metric-label">Besok</span>
                  <span className="jwh-my-metric-val">
                    {getShiftMeta(spotlightModel.tomorrowCode).title}
                  </span>
                </div>
                <div className="jwh-my-metric-box">
                  <span className="jwh-my-metric-label">Libur Berikutnya</span>
                  <span className="jwh-my-metric-val">
                    {spotlightModel.daysUntilOff === 0
                      ? 'Hari Ini (OFF)'
                      : spotlightModel.daysUntilOff !== null && spotlightModel.nextOffIso
                        ? `${spotlightModel.daysUntilOff} hari (${formatDateIdShort(spotlightModel.nextOffIso)})`
                        : 'Tidak tercatat'}
                  </span>
                </div>
              </div>

              <div>
                <div className="jwh-mini-strip" aria-label="Pratinjau 7 hari jadwal tersemat">
                  {spotlightModel.sevenDayStrip.map((slot) => (
                    <button
                      key={slot.dateIso}
                      type="button"
                      className="jwh-mini-slot"
                      aria-current={selectedDate === slot.dateIso ? 'date' : undefined}
                      onClick={() => {
                        firePortalTaptic('tap');
                        runPortalViewTransition(() => {
                          setActiveTab('daftar');
                          setSelectedDate(clampPublicDatasetDate(dataset, slot.dateIso));
                        });
                      }}
                    >
                      <span className="jwh-mini-slot-day">{slot.dow}</span>
                      <span className="jwh-mini-slot-num">{slot.dayNum}</span>
                      <span
                        className={`jwh-shift-badge ${getBadgeClassForShift(slot.code)}`}
                        style={{ padding: '0.1rem 0.36rem', fontSize: '0.68rem' }}
                      >
                        {formatCompactShiftTag(slot.code)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
                <button
                  type="button"
                  className="dh-btn dh-btn-primary"
                  disabled={pngGenerating}
                  onClick={() =>
                    void handleGeneratePng(spotlightModel.person, spotlightModel.focusIso, true)
                  }
                >
                  {pngGenerating ? 'Membuat PNG...' : 'Unduh Kartu 7 Hari (PNG)'}
                </button>
                <button
                  type="button"
                  className="dh-btn"
                  onClick={() => openDetailForPerson(spotlightModel.person)}
                >
                  Lihat Detail Lengkap
                </button>
              </div>
            </>
          ) : (
            <>
              <div>
                <span
                  style={{
                    fontSize: '0.74rem',
                    fontWeight: 760,
                    color: 'var(--cobalt-tint-text)',
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em',
                  }}
                >
                  Pin Nama Pribadi
                </span>
                <h2 style={{ margin: '0.22rem 0 0', fontSize: '1.15rem', fontWeight: 820 }}>
                  Pantau Jadwal Anda Sekali Buka
                </h2>
                <p style={{ margin: '0.32rem 0 0', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                  Sematkan nama Anda agar shift hari ini, besok, hitung mundur hari libur, dan unduh kartu PNG 7 hari langsung tampil di sini tanpa login.
                </p>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.48rem' }}>
                <button
                  type="button"
                  className="dh-btn dh-btn-primary"
                  onClick={() => {
                    firePortalTaptic('tap');
                    setShowPinPicker((v) => !v);
                  }}
                >
                  {showPinPicker ? 'Tutup Pemilih Nama' : 'Pilih Nama Saya'}
                </button>
              </div>
            </>
          )}

          {showPinPicker ? (
            <div
              style={{
                paddingTop: '0.65rem',
                borderTop: '1px solid var(--border-subtle)',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.5rem',
              }}
            >
              <input
                type="search"
                value={pinPickerQuery}
                onChange={(e) => setPinPickerQuery(e.target.value)}
                placeholder="Ketik nama atau grup Anda (contoh: Group C)..."
                aria-label="Cari nama untuk disematkan"
                className="dh-input"
              />
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: '0.38rem',
                  maxBlockSize: '150px',
                  overflowY: 'auto',
                }}
              >
                {pinCandidates.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className="jwh-filter-pill"
                    aria-pressed={pinnedPersonId === p.id}
                    onClick={() => handleTogglePinPerson(p)}
                    style={{ minBlockSize: '36px', fontSize: '0.76rem' }}
                  >
                    <span>{p.name}</span>
                    <span style={{ opacity: 0.72 }}>{p.group}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </article>
      </section>

      {/* iOS 27 Sliding Segmented Control */}
      <nav aria-label="Mode tampilan portal jadwal warehouse">
        <div
          role="tablist"
          aria-label="Pilih mode tampilan jadwal warehouse"
          className="jwh-seg-shell"
          style={{ '--seg-idx': activeTabIndex } as React.CSSProperties}
        >
          <span className="jwh-seg-thumb" aria-hidden="true" />
          {(
            [
              { id: 'daftar' as PortalTab, label: 'Daftar Harian' },
              { id: 'matriks' as PortalTab, label: 'Matriks Grup' },
              { id: 'bareng' as PortalTab, label: 'Cek Bareng' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              className="jwh-seg-btn"
              onClick={() => {
                firePortalTaptic('tap');
                runPortalViewTransition(() => setActiveTab(tab.id));
              }}
            >
              <span>{tab.label}</span>
            </button>
          ))}
        </div>
      </nav>

      {/* TAB 1: DAFTAR HARIAN */}
      {activeTab === 'daftar' ? (
        <section role="tabpanel" aria-label="Daftar Shift Harian Personel" className="jwh-panel">
          <div className="jwh-surface-card">
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.6rem',
                flexWrap: 'wrap',
              }}
            >
              <div>
                <h2 style={{ margin: 0, fontSize: '1rem', fontWeight: 800 }}>
                  {formatDateIdLong(selectedDate)}
                </h2>
                <p style={{ margin: '0.12rem 0 0', fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                  Menampilkan {filteredRoster.length} dari {dataset.people.length} personel gudang
                  {groupFilter !== 'ALL' ? ` · ${groupFilter}` : ''}
                </p>
              </div>
              <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                {groupFilter !== 'ALL' ? (
                  <button
                    type="button"
                    className="dh-btn"
                    style={{ minBlockSize: '38px', fontSize: '0.78rem' }}
                    onClick={() => {
                      firePortalTaptic('tap');
                      runPortalViewTransition(() => setGroupFilter('ALL'));
                    }}
                  >
                    Semua Grup ({groupFilter}) ×
                  </button>
                ) : null}
                {!isViewingToday ? (
                  <button
                    type="button"
                    className="dh-btn dh-btn-primary"
                    style={{ minBlockSize: '38px', fontSize: '0.78rem' }}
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
                const myCode = pinnedPerson ? resolvePublicPersonShift(pinnedPerson, iso) : '';
                return (
                  <button
                    key={iso}
                    type="button"
                    data-date={iso}
                    className="jwh-date-chip"
                    aria-pressed={selected}
                    aria-label={`${formatDateIdLong(iso)}${myCode ? `, jadwal tersemat Shift ${myCode}` : ''}`}
                    onClick={() => {
                      firePortalTaptic('tap');
                      runPortalViewTransition(() => setSelectedDate(iso));
                    }}
                  >
                    <span className="jwh-date-chip-dow">{chip.dow}</span>
                    <span className="jwh-date-chip-day">{chip.dayNum}</span>
                    <span className="jwh-date-chip-month">
                      {myCode ? formatCompactShiftTag(myCode) : chip.monthShort}
                    </span>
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
                placeholder="Cari nama rekan, Group A-H, Admin WH, Checker, atau Picker..."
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
                    ? [{ id: 'MID' as PublicShiftFilter, label: `MID / BKP (${headcounts.mid})` }]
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
              <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                Coba ubah kata kunci pencarian atau pilih filter shift lain.
              </p>
              <div>
                <button
                  type="button"
                  className="dh-btn dh-btn-primary"
                  onClick={() => {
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
                const { person, code, tomorrowCode, isPinned } = entry;
                const meta = getShiftMeta(code);
                const tMeta = getShiftMeta(tomorrowCode);
                return (
                  <article
                    key={person.id}
                    className="jwh-person-card"
                    data-pinned={isPinned ? 'true' : undefined}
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
                    <div className="jwh-person-top">
                      <button
                        type="button"
                        className="jwh-person-trigger"
                        onClick={() => openDetailForPerson(person)}
                      >
                        <span className="jwh-person-name">{person.name}</span>
                        <span className="jwh-person-meta">
                          {person.position} · {person.warehouse} · {person.group}
                        </span>
                      </button>

                      <button
                        type="button"
                        className="jwh-pin-btn"
                        aria-pressed={isPinned}
                        aria-label={
                          isPinned
                            ? `Lepas pin ${person.name}`
                            : `Pin ${person.name} sebagai Jadwal Saya`
                        }
                        title={isPinned ? 'Tersemat sebagai Jadwal Saya' : 'Pin Jadwal Saya'}
                        onClick={() => handleTogglePinPerson(person)}
                      >
                        <svg width="17" height="17" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                          <path
                            d="M10 2.5L12.3 7.2L17.5 7.9L13.7 11.6L14.6 16.8L10 14.3L5.4 16.8L6.3 11.6L2.5 7.9L7.7 7.2L10 2.5Z"
                            fill={isPinned ? 'currentColor' : 'none'}
                            stroke="currentColor"
                            strokeWidth="1.6"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </button>
                    </div>

                    <div className="jwh-person-bottom">
                      <span className={`jwh-shift-badge ${getBadgeClassForShift(code)}`}>
                        {code === 'OFF' || !meta.shortLabel || meta.title.includes(`(${meta.shortLabel})`)
                          ? meta.title
                          : `${meta.title} (${meta.shortLabel})`}
                      </span>
                      <span className="jwh-tomorrow-note">Besok: {tMeta.shortLabel || '-'}</span>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      ) : null}

      {/* TAB 2: MATRIKS GRUP 10 HARI */}
      {activeTab === 'matriks' ? (
        <section role="tabpanel" aria-label="Matriks Grup 10 Hari WH-A dan WH-CE" className="jwh-panel">
          <div className="jwh-surface-card">
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.6rem',
                flexWrap: 'wrap',
              }}
            >
              <div>
                <h2 style={{ margin: 0, fontSize: '1.02rem', fontWeight: 800 }}>
                  Matriks Pola Grup 10 Hari
                </h2>
                <p style={{ margin: '0.14rem 0 0', fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                  Ketuk baris grup untuk melihat daftar anggotanya. Titik kuning menandakan ada penyesuaian shift individu.
                </p>
              </div>
              <div style={{ display: 'flex', gap: '0.42rem', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="dh-btn"
                  style={{ minBlockSize: '38px', fontSize: '0.78rem' }}
                  onClick={() => stepMatrixWindow(-5)}
                >
                  &lt; Sebelumnya
                </button>
                <button
                  type="button"
                  className="dh-btn"
                  style={{ minBlockSize: '38px', fontSize: '0.78rem' }}
                  onClick={() => {
                    firePortalTaptic('tap');
                    setMatrixStartIso(clampedTodayIso);
                  }}
                >
                  Hari Ini
                </button>
                <button
                  type="button"
                  className="dh-btn"
                  style={{ minBlockSize: '38px', fontSize: '0.78rem' }}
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
              <div key={section.warehouse} style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                <h3 style={{ margin: '0.2rem 0 0', fontSize: '0.9rem', fontWeight: 780 }}>
                  {section.title}
                </h3>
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
                                firePortalTaptic('tap');
                                runPortalViewTransition(() => {
                                  setWarehouseTab(section.warehouse);
                                  setGroupFilter(row.group);
                                  setShiftFilter('ALL');
                                  setActiveTab('daftar');
                                });
                              }}
                            >
                              <strong style={{ fontSize: '0.82rem' }}>{row.group}</strong>
                              <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>
                                {row.memberCount} personel
                              </span>
                            </button>
                          </td>
                          {row.cells.map((cell) => (
                            <td key={cell.dateIso}>
                              <button
                                type="button"
                                className={`jwh-matrix-cell-badge ${getBadgeClassForShift(cell.dominantCode)}`}
                                style={{ borderStyle: 'solid', cursor: 'pointer' }}
                                aria-label={`${row.group} tanggal ${formatDateIdShort(cell.dateIso)}: ${getShiftMeta(cell.dominantCode).title}${cell.overrideCount > 0 ? `, ${cell.overrideCount} penyesuaian individu` : ''}`}
                                onClick={() => {
                                  firePortalTaptic('tap');
                                  runPortalViewTransition(() => {
                                    setSelectedDate(cell.dateIso);
                                    setWarehouseTab(section.warehouse);
                                    setGroupFilter(row.group);
                                    setShiftFilter('ALL');
                                    setActiveTab('daftar');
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
        <section role="tabpanel" aria-label="Cek Libur dan Shift Bareng" className="jwh-panel">
          <div className="jwh-overlap-grid">
            <div className="jwh-surface-card">
              <div>
                <h2 style={{ margin: 0, fontSize: '1.02rem', fontWeight: 800 }}>
                  Pilih 2 sampai 4 Rekan Gudang
                </h2>
                <p style={{ margin: '0.14rem 0 0', fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                  Temukan tanggal libur bersama atau jadwal satu shift yang cocok di antara tim WH-A, WH-CE, maupun SPV.
                </p>
              </div>

              <div className="jwh-selected-chips" aria-label="Personel terpilih">
                {overlapPeople.length === 0 ? (
                  <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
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
                placeholder="Tambah personel (ketik nama atau Group A-H)..."
                aria-label="Cari personel untuk dicocokkan"
                className="dh-input"
              />

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.38rem' }}>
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
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.5rem',
                  flexWrap: 'wrap',
                }}
              >
                <h2 style={{ margin: 0, fontSize: '1.02rem', fontWeight: 800 }}>
                  Hasil Kecocokan Tanggal
                </h2>
                <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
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
                <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                  Pilih minimal 2 personel untuk menghitung kecocokan tanggal pada periode aktif.
                </p>
              ) : overlapMatches.length === 0 ? (
                <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                  Belum ditemukan tanggal yang sama pada periode {dataset.label}.
                </p>
              ) : (
                <>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
                    {overlapMatches.map((match) => (
                      <button
                        key={match.isoDate}
                        type="button"
                        className={`jwh-shift-badge ${getBadgeClassForShift(match.code)}`}
                        style={{ cursor: 'pointer', minBlockSize: '36px' }}
                        onClick={() => {
                          firePortalTaptic('tap');
                          runPortalViewTransition(() => {
                            setSelectedDate(match.isoDate);
                            setActiveTab('daftar');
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

      {/* Editorial Footer */}
      <footer className="jwh-footer-bar">
        <div>
          <div className="jwh-footer-sig">
            Portal Jadwal WH Linc Group · Dirancang &amp; Dibangun oleh Ditya
          </div>
          <div>
            Data baca-saja untuk seluruh personel WH-A, WH-CE, SPV, dan Leader.
          </div>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
          <a
            href="/"
            className="dh-btn"
            style={{ minBlockSize: '38px', fontSize: '0.78rem', textDecoration: 'none' }}
          >
            Ditya Hub
          </a>
        </div>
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
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
              <button
                type="button"
                className={`dh-btn ${pinnedPersonId === detailPerson.id ? 'dh-btn-primary' : ''}`}
                onClick={() => handleTogglePinPerson(detailPerson)}
              >
                {pinnedPersonId === detailPerson.id
                  ? 'Tersemat di Jadwal Saya'
                  : 'Pin sebagai Jadwal Saya'}
              </button>
              <button
                type="button"
                className="dh-btn"
                onClick={() => void handleCopyLink(detailPerson.id)}
              >
                Salin Link Jadwal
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
              <div
                style={{
                  padding: '0.7rem',
                  borderRadius: '16px',
                  background: 'var(--bg-raised)',
                  border: '1px solid var(--border-subtle)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.55rem',
                }}
              >
                <img
                  src={detailPng.dataUrl}
                  alt={`Kartu jadwal 7 hari ${detailPerson.name}`}
                  style={{ borderRadius: '12px', maxBlockSize: '300px', objectFit: 'contain' }}
                />
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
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
                <div className="jwh-my-metrics">
                  <div className="jwh-my-metric-box">
                    <span className="jwh-my-metric-label">Total Shift 1 / 2 / 3</span>
                    <span className="jwh-my-metric-val">
                      {summary.s1} · {summary.s2} · {summary.s3}
                    </span>
                  </div>
                  <div className="jwh-my-metric-box">
                    <span className="jwh-my-metric-label">Hari Masuk</span>
                    <span className="jwh-my-metric-val">{summary.workDays} hari</span>
                  </div>
                  <div className="jwh-my-metric-box">
                    <span className="jwh-my-metric-label">Total Libur OFF</span>
                    <span className="jwh-my-metric-val">{summary.offDays} hari</span>
                  </div>
                </div>
              );
            })()}

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(112px, 1fr))',
                gap: '0.42rem',
              }}
            >
              {dataset.dates.map((iso) => {
                const code = resolvePublicPersonShift(detailPerson, iso);
                const myCode =
                  pinnedPerson && pinnedPerson.id !== detailPerson.id
                    ? resolvePublicPersonShift(pinnedPerson, iso)
                    : '';
                const isSelected = iso === selectedDate;
                return (
                  <button
                    key={iso}
                    type="button"
                    onClick={() => {
                      firePortalTaptic('tap');
                      setSelectedDate(iso);
                    }}
                    style={{
                      padding: '0.45rem 0.55rem',
                      borderRadius: '12px',
                      border: isSelected
                        ? '2px solid var(--cobalt-solid)'
                        : '1px solid var(--border-subtle)',
                      background: isSelected ? 'var(--cobalt-tint-bg)' : 'var(--bg-raised)',
                      color: 'var(--text-primary)',
                      fontFamily: 'inherit',
                      textAlign: 'left',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.2rem',
                    }}
                  >
                    <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-secondary)' }}>
                      {formatDateIdShort(iso)}
                    </span>
                    <span className={`jwh-shift-badge ${getBadgeClassForShift(code)}`}>
                      {formatCompactShiftTag(code)}
                    </span>
                    {myCode ? (
                      <span style={{ fontSize: '0.68rem', color: 'var(--text-secondary)' }}>
                        Saya: {formatCompactShiftTag(myCode)}
                      </span>
                    ) : null}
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
