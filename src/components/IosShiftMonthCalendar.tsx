import React, { useEffect, useId, useMemo, useState } from 'react';
import {
  formatDateChip,
  formatDateIdLong,
  formatDateIdShort,
  getShiftMeta,
  resolveOwnerShiftForDate,
  type ScheduleDataset,
  type ShiftCode,
} from '../lib/shiftEngine';
import {
  AGENDA_CATEGORIES,
  CALENDAR_WEEKDAYS_ID,
  buildMonthCalendarGrid,
  formatMonthYearId,
  parseYearMonth,
  shiftYearMonth,
  type AgendaCategory,
  type ShiftCalendarAgenda,
} from '../lib/shiftCalendar';
import type { TapticKind } from '../lib/tapticEngine';

interface IosShiftMonthCalendarProps {
  dataset: ScheduleDataset;
  todayIso: string;
  selectedDate: string;
  agendas: ShiftCalendarAgenda[];
  agendasLoading: boolean;
  onSelectDate: (isoDate: string) => void;
  onCreateAgenda: (input: {
    dateIso: string;
    title: string;
    category: AgendaCategory;
    note?: string;
    notifyTelegram?: boolean;
  }) => Promise<void>;
  onDeleteAgenda: (id: string) => Promise<void>;
  chipScrollerRef: React.RefObject<HTMLDivElement | null>;
  dateInputId: string;
  onTriggerTaptic?: (kind: TapticKind) => void;
}

type CalendarViewMode = 'month' | 'strip';

function compactShiftCodeLabel(code: ShiftCode): string {
  if (code === '1') return 'S1';
  if (code === '2') return 'S2';
  if (code === '3') return 'S3';
  if (code === 'OFF') return 'OFF';
  if (code === 'MID') return 'MID';
  if (code === 'BACKUP') return 'BKP';
  return '-';
}

function shiftToneAttr(code: ShiftCode): string {
  if (code === '1') return 's1';
  if (code === '2') return 's2';
  if (code === '3') return 's3';
  if (code === 'OFF') return 'off';
  return 'mid';
}

export const IosShiftMonthCalendar: React.FC<IosShiftMonthCalendarProps> = ({
  dataset,
  todayIso,
  selectedDate,
  agendas,
  agendasLoading,
  onSelectDate,
  onCreateAgenda,
  onDeleteAgenda,
  chipScrollerRef,
  dateInputId,
  onTriggerTaptic,
}) => {
  const titleInputId = useId();
  const catSelectId = useId();
  const noteInputId = useId();
  const tgCheckId = useId();

  const [viewMode, setViewMode] = useState<CalendarViewMode>('month');
  const [cursorYm, setCursorYm] = useState(() => parseYearMonth(selectedDate));
  const [isFormOpen, setIsFormOpen] = useState(false);

  const [agendaTitle, setAgendaTitle] = useState('');
  const [agendaCategory, setAgendaCategory] = useState<AgendaCategory>('Kuliah UT');
  const [agendaNote, setAgendaNote] = useState('');
  const [agendaNotifyTg, setAgendaNotifyTg] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    const targetYm = parseYearMonth(selectedDate);
    setCursorYm((curr) =>
      curr.year === targetYm.year && curr.month === targetYm.month ? curr : targetYm
    );
  }, [selectedDate]);

  const monthGrid = useMemo(
    () =>
      buildMonthCalendarGrid({
        year: cursorYm.year,
        month: cursorYm.month,
        dataset,
        todayIso,
        selectedIso: selectedDate,
        agendas,
      }),
    [agendas, cursorYm.month, cursorYm.year, dataset, selectedDate, todayIso]
  );

  const selectedShift = useMemo(
    () => resolveOwnerShiftForDate(dataset, selectedDate),
    [dataset, selectedDate]
  );
  const selectedShiftMeta = useMemo(
    () => getShiftMeta(selectedShift.code),
    [selectedShift.code]
  );

  const selectedDayAgendas = useMemo(
    () => agendas.filter((item) => item.dateIso === selectedDate),
    [agendas, selectedDate]
  );

  const upcomingAgendas = useMemo(
    () => agendas.filter((item) => item.dateIso >= todayIso).slice(0, 3),
    [agendas, todayIso]
  );

  const todayYm = useMemo(() => parseYearMonth(todayIso), [todayIso]);
  const isDifferentMonthOrDate =
    cursorYm.year !== todayYm.year ||
    cursorYm.month !== todayYm.month ||
    selectedDate !== todayIso;

  const handleSaveAgenda = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = agendaTitle.trim();
    if (!cleanTitle) {
      setFormError('Judul agenda wajib diisi.');
      return;
    }

    setSubmitting(true);
    setFormError(null);
    try {
      await onCreateAgenda({
        dateIso: selectedDate,
        title: cleanTitle,
        category: agendaCategory,
        note: agendaNote.trim(),
        notifyTelegram: agendaNotifyTg,
      });
      onTriggerTaptic?.('success');
      setAgendaTitle('');
      setAgendaNote('');
      setIsFormOpen(false);
    } catch (err) {
      onTriggerTaptic?.('error');
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan agenda.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="dh-card stagger-in" style={{ '--i': 3, marginBottom: '1rem' } as React.CSSProperties}>
      <div className="ios-cal-topbar">
        <div role="tablist" aria-label="Tampilan pemilih tanggal shift" className="ios-cal-mode-tabs">
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'month'}
            onClick={() => {
              onTriggerTaptic?.('tap');
              setViewMode('month');
            }}
            className="ios-cal-mode-btn"
          >
            Kalender Bulanan
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'strip'}
            onClick={() => {
              onTriggerTaptic?.('tap');
              setViewMode('strip');
            }}
            className="ios-cal-mode-btn"
          >
            Strip Tanggal
          </button>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.45rem' }}>
          {isDifferentMonthOrDate ? (
            <button
              type="button"
              onClick={() => {
                onTriggerTaptic?.('tap');
                setCursorYm(todayYm);
                onSelectDate(todayIso);
              }}
              className="dh-btn"
            >
              Hari Ini
            </button>
          ) : null}

          <label
            htmlFor={dateInputId}
            className="dh-btn"
            style={{ paddingBlock: '0.15rem', borderRadius: '999px' }}
          >
            <span style={{ fontSize: '0.78rem' }}>Lompat:</span>
            <input
              id={dateInputId}
              type="date"
              value={selectedDate}
              onChange={(e) => {
                if (e.target.value) {
                  onTriggerTaptic?.('tap');
                  onSelectDate(e.target.value);
                }
              }}
              style={{
                background: 'transparent',
                border: 'none',
                color: 'inherit',
                fontFamily: 'inherit',
                fontWeight: 700,
                fontSize: '0.82rem',
                minHeight: '38px',
              }}
            />
          </label>
        </div>
      </div>

      {viewMode === 'month' ? (
        <>
          <div className="ios-cal-nav">
            <button
              type="button"
              onClick={() => {
                onTriggerTaptic?.('tap');
                setCursorYm((curr) => shiftYearMonth(curr.year, curr.month, -1));
              }}
              aria-label="Bulan sebelumnya"
              className="ios-cal-nav-btn"
            >
              <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                <path
                  d="M12.5 4.5L7 10L12.5 15.5"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>

            <h2 className="ios-cal-month-title tabular">
              {formatMonthYearId(cursorYm.year, cursorYm.month)}
            </h2>

            <button
              type="button"
              onClick={() => {
                onTriggerTaptic?.('tap');
                setCursorYm((curr) => shiftYearMonth(curr.year, curr.month, 1));
              }}
              aria-label="Bulan berikutnya"
              className="ios-cal-nav-btn"
            >
              <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                <path
                  d="M7.5 4.5L13 10L7.5 15.5"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
          </div>

          <div className="ios-cal-summary tabular" aria-label="Ringkasan beban shift bulan ini">
            <span className="ios-cal-sum-pill" data-shift="s1">
              S1: {monthGrid.summary.s1Days} hr
            </span>
            <span className="ios-cal-sum-pill" data-shift="s2">
              S2: {monthGrid.summary.s2Days} hr
            </span>
            <span className="ios-cal-sum-pill" data-shift="s3">
              S3: {monthGrid.summary.s3Days} hr
            </span>
            <span className="ios-cal-sum-pill" data-shift="off">
              OFF: {monthGrid.summary.offDays} hr
            </span>
            <span className="ios-cal-sum-pill" data-shift="agenda">
              Agenda: {monthGrid.summary.agendaCount}
            </span>
          </div>

          <div className="ios-cal-weekdays" aria-hidden="true">
            {CALENDAR_WEEKDAYS_ID.map((wd) => (
              <span key={wd} className="ios-cal-weekday">
                {wd}
              </span>
            ))}
          </div>

          <div className="ios-cal-grid" role="grid" aria-label={`Kalender shift ${formatMonthYearId(cursorYm.year, cursorYm.month)}`}>
            {monthGrid.cells.map((cell) => {
              const shortCode = compactShiftCodeLabel(cell.shiftCode);
              const shiftMeta = getShiftMeta(cell.shiftCode);
              const hasAgenda = cell.agendas.length > 0;
              return (
                <button
                  key={cell.isoDate}
                  type="button"
                  onClick={() => {
                    onTriggerTaptic?.('tap');
                    onSelectDate(cell.isoDate);
                  }}
                  aria-pressed={cell.isSelected}
                  aria-label={`${formatDateIdLong(cell.isoDate)}, ${shiftMeta.title}${
                    hasAgenda ? `, ${cell.agendas.length} agenda` : ''
                  }`}
                  data-outside={cell.inCurrentMonth ? 'false' : 'true'}
                  data-today={cell.isToday ? 'true' : 'false'}
                  data-selected={cell.isSelected ? 'true' : 'false'}
                  className="ios-cal-cell tabular"
                >
                  <span className="ios-cal-cell-top">
                    <span className="ios-cal-day-num">{cell.dayNumber}</span>
                    {hasAgenda ? (
                      <span
                        className="ios-cal-agenda-dot"
                        title={`${cell.agendas.length} agenda`}
                        aria-hidden="true"
                      >
                        {cell.agendas.length > 1 ? cell.agendas.length : ''}
                      </span>
                    ) : null}
                  </span>
                  <span className="ios-cal-shift-tag" data-shift={shiftToneAttr(cell.shiftCode)}>
                    {shortCode}
                  </span>
                </button>
              );
            })}
          </div>
        </>
      ) : (
        <div
          ref={chipScrollerRef}
          className="dh-chip-scroller"
          role="region"
          aria-label="Daftar tanggal jadwal"
          tabIndex={0}
        >
          {dataset.dates.map((iso) => {
            const chip = formatDateChip(iso);
            const code = resolveOwnerShiftForDate(dataset, iso).code;
            const meta = getShiftMeta(code);
            const selected = iso === selectedDate;
            const isTodayChip = iso === todayIso;

            return (
              <button
                key={iso}
                type="button"
                onClick={() => {
                  onTriggerTaptic?.('tap');
                  onSelectDate(iso);
                }}
                aria-pressed={selected}
                aria-label={`${formatDateIdLong(iso)}, status ${meta.title}`}
                className="dh-pill-chip tabular"
              >
                <span>
                  {isTodayChip ? 'Hari Ini' : `${chip.dow} ${chip.dayNum} ${chip.monthShort}`}
                </span>
                <span>• {meta.shortLabel}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Pinned Agenda Tray for Selected Date */}
      <div className="ios-cal-agenda-tray">
        <div className="ios-cal-agenda-head">
          <div style={{ minInlineSize: 0 }}>
            <div className="ios-cal-agenda-date tabular">
              {formatDateIdLong(selectedDate)} • {selectedShiftMeta.title}
            </div>
            <div className="dh-person-sub">
              {selectedShift.isProjected
                ? 'Proyeksi siklus 6-2 (sinkron agenda ke @DityaHub_Bot)'
                : 'Jadwal resmi roster WH-A (pengingat H-1 pukul 20:00 WIB)'}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              onTriggerTaptic?.('tap');
              setFormError(null);
              setIsFormOpen((prev) => !prev);
            }}
            aria-expanded={isFormOpen}
            className={`dh-btn ${isFormOpen ? '' : 'dh-btn-primary'}`}
          >
            {isFormOpen ? 'Tutup Form' : '+ Pin Agenda'}
          </button>
        </div>

        {isFormOpen ? (
          <form onSubmit={(e) => void handleSaveAgenda(e)} className="ios-cal-form">
            <div className="ios-cal-form-grid">
              <div className="dh-field">
                <label htmlFor={titleInputId} className="dh-label">
                  Judul Agenda ({formatDateIdShort(selectedDate)})
                </label>
                <input
                  id={titleInputId}
                  type="text"
                  maxLength={80}
                  required
                  value={agendaTitle}
                  onChange={(e) => setAgendaTitle(e.target.value)}
                  placeholder="Misal: UAS Sistem Informasi UT / Gajian"
                  className="dh-input"
                />
              </div>

              <div className="dh-field">
                <label htmlFor={catSelectId} className="dh-label">
                  Kategori
                </label>
                <select
                  id={catSelectId}
                  value={agendaCategory}
                  onChange={(e) => setAgendaCategory(e.target.value as AgendaCategory)}
                  className="dh-input"
                >
                  {AGENDA_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="dh-field">
              <label htmlFor={noteInputId} className="dh-label">
                Catatan Singkat (opsional)
              </label>
              <input
                id={noteInputId}
                type="text"
                maxLength={160}
                value={agendaNote}
                onChange={(e) => setAgendaNote(e.target.value)}
                placeholder="Misal: Jam 19:00 WIB atau siapkan berkas"
                className="dh-input"
              />
            </div>

            <div className="ios-cal-form-foot">
              <label htmlFor={tgCheckId} className="ios-cal-check-label">
                <input
                  id={tgCheckId}
                  type="checkbox"
                  checked={agendaNotifyTg}
                  onChange={(e) => setAgendaNotifyTg(e.target.checked)}
                  className="dh-checkbox"
                />
                <span>Ingatkan H-1 &amp; Hari-H via @DityaHub_Bot</span>
              </label>

              <button type="submit" disabled={submitting} className="dh-btn dh-btn-primary">
                {submitting ? 'Menyimpan...' : 'Simpan Agenda'}
              </button>
            </div>

            {formError ? (
              <div className="dh-person-sub" role="alert" style={{ color: 'var(--danger-tint-text)' }}>
                {formError}
              </div>
            ) : null}
          </form>
        ) : null}

        {agendasLoading && agendas.length === 0 ? (
          <div className="dh-person-sub" role="status">
            Memuat agenda kalender lintas perangkat...
          </div>
        ) : selectedDayAgendas.length > 0 ? (
          <div className="ios-cal-agenda-list">
            {selectedDayAgendas.map((item) => (
              <div key={item.id} className="ios-cal-agenda-item">
                <div style={{ minInlineSize: 0, flex: '1 1 180px' }}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.38rem' }}>
                    <span className="badge badge-violet">{item.category}</span>
                    {item.notifyTelegram ? (
                      <span className="badge badge-cobalt">Telegram H-1</span>
                    ) : null}
                    <span className="ios-cal-agenda-title">{item.title}</span>
                  </div>
                  {item.note ? (
                    <div className="dh-person-sub" style={{ marginTop: '0.2rem' }}>
                      {item.note}
                    </div>
                  ) : null}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onTriggerTaptic?.('tap');
                    void onDeleteAgenda(item.id);
                  }}
                  aria-label={`Hapus agenda ${item.title}`}
                  className="dh-btn"
                >
                  Hapus
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div className="ios-cal-agenda-empty">
            <span className="dh-person-sub">
              Belum ada agenda disematkan pada {formatDateIdShort(selectedDate)}.
            </span>
            {upcomingAgendas.length > 0 ? (
              <div className="ios-cal-upcoming-rail">
                {upcomingAgendas.map((up) => (
                  <button
                    key={up.id}
                    type="button"
                    onClick={() => {
                      onTriggerTaptic?.('tap');
                      onSelectDate(up.dateIso);
                    }}
                    className="dh-pill-chip tabular"
                  >
                    <span>{formatDateIdShort(up.dateIso)}</span>
                    <span>• {up.title}</span>
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
};
