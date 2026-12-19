import React, { useMemo, useState } from 'react';
import { ProductivityGravityArena } from './ProductivityGravityArena';
import { GRAVITY_MODE_STORAGE_KEY } from '../lib/gravityPhysicsEngine';
import {
  MAX_CUSTOM_HABITS,
  computeActivityRankings,
  computeProductivityStreak,
  computeWeeklyActivityBars,
  type ProductivityStore,
  type ProductivityTone,
} from '../lib/productivityEngine';
import type { TapticKind } from '../lib/tapticEngine';

interface ProductivityChecklistCardProps {
  store: ProductivityStore;
  selectedDate: string;
  selectedDateLabel: string;
  todayIso: string;
  onToggleHabit: (isoDate: string, habitId: string) => void;
  onAddCustomHabit: (title: string, detail: string) => void;
  onRemoveCustomHabit: (habitId: string) => void;
  onTriggerTaptic?: (kind: TapticKind) => void;
}

const RING_RADIUS = 25;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

function toneColorVar(tone: ProductivityTone): string {
  switch (tone) {
    case 'indigo':
      return '#4F46E5';
    case 'violet':
      return 'var(--violet-solid)';
    case 'emerald':
      return '#059669';
    case 'amber':
      return '#D97706';
    default:
      return 'var(--cobalt-solid)';
  }
}

function toneBadgeClass(tone: ProductivityTone): string {
  switch (tone) {
    case 'indigo':
      return 'badge-indigo';
    case 'violet':
      return 'badge-violet';
    case 'emerald':
      return 'badge-emerald';
    case 'amber':
      return 'badge-amber';
    default:
      return 'badge-cobalt';
  }
}

export const ProductivityChecklistCard: React.FC<ProductivityChecklistCardProps> = ({
  store,
  selectedDate,
  selectedDateLabel,
  todayIso,
  onToggleHabit,
  onAddCustomHabit,
  onRemoveCustomHabit,
  onTriggerTaptic,
}) => {
  const [addFormOpen, setAddFormOpen] = useState(false);
  const [customTitle, setCustomTitle] = useState('');
  const [customDetail, setCustomDetail] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'list' | 'gravity'>(() => {
    try {
      const saved = localStorage.getItem(GRAVITY_MODE_STORAGE_KEY);
      return saved === 'gravity' ? 'gravity' : 'list';
    } catch {
      return 'list';
    }
  });

  const handleSelectViewMode = (mode: 'list' | 'gravity') => {
    if (mode === viewMode) return;
    onTriggerTaptic?.('toggle');
    setViewMode(mode);
    try {
      localStorage.setItem(GRAVITY_MODE_STORAGE_KEY, mode);
    } catch {
      // Ignore storage quota errors
    }
  };

  const selectedDoneSet = useMemo(
    () => new Set(store.completions[selectedDate] || []),
    [store.completions, selectedDate]
  );

  const totalHabits = store.habits.length;
  const doneSelectedCount = useMemo(
    () => store.habits.filter((h) => selectedDoneSet.has(h.id)).length,
    [selectedDoneSet, store.habits]
  );
  const completionPct =
    totalHabits > 0 ? Math.round((doneSelectedCount / totalHabits) * 100) : 0;
  const ringOffset = RING_CIRCUMFERENCE * (1 - completionPct / 100);

  const streak = useMemo(
    () => computeProductivityStreak(store, todayIso),
    [store, todayIso]
  );

  const ranking = useMemo(
    () => computeActivityRankings(store, todayIso, 30),
    [store, todayIso]
  );

  const weeklyBars = useMemo(
    () => computeWeeklyActivityBars(store, todayIso),
    [store, todayIso]
  );

  const customCount = useMemo(
    () => store.habits.filter((h) => !h.isDefault).length,
    [store.habits]
  );
  const canAddMore = customCount < MAX_CUSTOM_HABITS;
  const isTodaySelected = selectedDate === todayIso;

  const handleSubmitCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = customTitle.trim();
    if (!trimmed) {
      setFormError('Isi nama target terlebih dahulu.');
      return;
    }
    if (!canAddMore) {
      setFormError(`Maksimal ${MAX_CUSTOM_HABITS} target custom.`);
      return;
    }
    onTriggerTaptic?.('success');
    onAddCustomHabit(trimmed, customDetail.trim());
    setCustomTitle('');
    setCustomDetail('');
    setFormError(null);
    setAddFormOpen(false);
  };

  return (
    <div className="dh-card ios-prod-card stagger-in" style={{ '--i': 4 } as React.CSSProperties}>
      <div className="ios-prod-header">
        <div className="ios-prod-head-copy">
          <h2 className="ios-prod-title">Checklist Produktivitas Harian</h2>
          <p className="ios-prod-subtitle tabular">
            {isTodaySelected ? 'Hari ini' : selectedDateLabel}: {doneSelectedCount} dari {totalHabits} target selesai
          </p>
        </div>

        <div className="ios-prod-ring-wrap" aria-label={`Progres ${completionPct} persen`}>
          <svg width="62" height="62" viewBox="0 0 62 62" className="ios-prod-ring-svg" aria-hidden="true">
            <circle
              cx="31"
              cy="31"
              r={RING_RADIUS}
              fill="none"
              stroke="var(--border-subtle)"
              strokeWidth="5.5"
            />
            <circle
              cx="31"
              cy="31"
              r={RING_RADIUS}
              fill="none"
              stroke={completionPct >= 100 ? '#059669' : 'var(--cobalt-solid)'}
              strokeWidth="5.5"
              strokeLinecap="round"
              strokeDasharray={RING_CIRCUMFERENCE}
              strokeDashoffset={ringOffset}
              transform="rotate(-90 31 31)"
              className="ios-prod-ring-progress"
            />
          </svg>
          <span className="ios-prod-ring-label tabular">{completionPct}%</span>
        </div>
      </div>

      <div className="ios-prod-streak-strip" role="group" aria-label="Ringkasan streak produktivitas">
        <div className="ios-prod-stat-tile" data-accent={streak.currentStreak > 0 ? 'amber' : 'neutral'}>
          <span className="ios-prod-stat-icon" aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 20 20" fill="none">
              <path
                d="M10.4 2.3C10.9 5.1 13.7 6.8 14.9 9.3C16.2 12 14.8 15.8 11.4 17C8.1 18.1 4.6 16.1 4.3 12.6C4.1 10.2 5.4 8.2 6.8 7C6.8 8.3 7.5 9.2 8.2 9.4C7.9 6.6 8.9 4.3 10.4 2.3Z"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          <div className="ios-prod-stat-text">
            <span className="ios-prod-stat-label">Streak Aktif</span>
            <strong className="ios-prod-stat-value tabular">{streak.currentStreak} Hari</strong>
          </div>
        </div>

        <div className="ios-prod-stat-tile" data-accent="cobalt">
          <span className="ios-prod-stat-icon" aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 20 20" fill="none">
              <path
                d="M6 3.5H14V8.5C14 10.7 12.2 12.5 10 12.5C7.8 12.5 6 10.7 6 8.5V3.5Z"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinejoin="round"
              />
              <path d="M10 12.5V16.2M7.2 16.5H12.8" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
              <path d="M6 5.2H3.8C3.8 7.5 4.6 8.8 6 9M14 5.2H16.2C16.2 7.5 15.4 8.8 14 9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </span>
          <div className="ios-prod-stat-text">
            <span className="ios-prod-stat-label">Rekor Terbaik</span>
            <strong className="ios-prod-stat-value tabular">{streak.bestStreak} Hari</strong>
          </div>
        </div>

        <div className="ios-prod-stat-tile" data-accent="emerald">
          <span className="ios-prod-stat-icon" aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 20 20" fill="none">
              <circle cx="10" cy="10" r="7.2" stroke="currentColor" strokeWidth="1.7" />
              <path d="M6.8 10.2L9 12.4L13.5 7.6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          <div className="ios-prod-stat-text">
            <span className="ios-prod-stat-label">Hari Tuntas</span>
            <strong className="ios-prod-stat-value tabular">{streak.perfectDaysTotal} Hari</strong>
          </div>
        </div>
      </div>

      <div
        role="tablist"
        aria-label="Pilih mode tampilan checklist produktivitas"
        className="ios-prod-mode-switch"
        style={{ '--prod-seg-idx': viewMode === 'list' ? 0 : 1 } as React.CSSProperties}
      >
        <span className="ios-prod-mode-thumb" aria-hidden="true" />
        <button
          type="button"
          role="tab"
          aria-selected={viewMode === 'list'}
          className="ios-prod-mode-btn"
          onClick={() => handleSelectViewMode('list')}
        >
          Daftar
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={viewMode === 'gravity'}
          className="ios-prod-mode-btn"
          onClick={() => handleSelectViewMode('gravity')}
        >
          Gravity
        </button>
      </div>

      {viewMode === 'gravity' ? (
        <ProductivityGravityArena
          habits={store.habits}
          doneSet={selectedDoneSet}
          selectedDate={selectedDate}
          onToggleHabit={onToggleHabit}
          onTriggerTaptic={onTriggerTaptic}
        />
      ) : (
      <div className="ios-prod-list-wrap">
        <ul className="ios-prod-list" role="list">
          {store.habits.map((habit) => {
            const isDone = selectedDoneSet.has(habit.id);
            const accentColor = toneColorVar(habit.tone);
            return (
              <li
                key={habit.id}
                className="ios-prod-item"
                data-done={isDone ? 'true' : 'false'}
              >
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={isDone}
                  className="ios-prod-row-btn"
                  onClick={() => {
                    onTriggerTaptic?.(isDone ? 'tap' : 'success');
                    onToggleHabit(selectedDate, habit.id);
                  }}
                >
                  <span
                    className="ios-prod-check-circle"
                    data-done={isDone ? 'true' : 'false'}
                    style={
                      isDone
                        ? { backgroundColor: accentColor, borderColor: accentColor }
                        : undefined
                    }
                    aria-hidden="true"
                  >
                    {isDone ? (
                      <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
                        <path
                          d="M3.2 8.4L6.4 11.6L12.8 4.8"
                          stroke="#FFFFFF"
                          strokeWidth="2.3"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    ) : null}
                  </span>

                  <span className="ios-prod-row-copy">
                    <span className="ios-prod-row-top">
                      <span className="ios-prod-habit-title" data-done={isDone ? 'true' : 'false'}>
                        {habit.title}
                      </span>
                      <span className={`dh-shift-mini ${toneBadgeClass(habit.tone)} ios-prod-cat-pill`}>
                        {habit.category}
                      </span>
                    </span>
                    <span className="ios-prod-habit-detail">{habit.detail}</span>
                  </span>
                </button>

                {!habit.isDefault ? (
                  <button
                    type="button"
                    className="ios-prod-delete-btn"
                    aria-label={`Hapus target ${habit.title}`}
                    title="Hapus target custom"
                    onClick={() => {
                      onTriggerTaptic?.('tap');
                      onRemoveCustomHabit(habit.id);
                    }}
                  >
                    <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                      <path
                        d="M3.5 4.5H12.5M6.2 2.8H9.8M5 4.5L5.5 12.6C5.5 13.1 5.9 13.5 6.4 13.5H9.6C10.1 13.5 10.5 13.1 10.5 12.6L11 4.5"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </button>
                ) : null}
              </li>
            );
          })}
        </ul>
      </div>
      )}

      <div className="ios-prod-add-bar">
        <button
          type="button"
          className="dh-btn ios-prod-add-toggle"
          aria-expanded={addFormOpen}
          aria-controls="ios-prod-custom-form"
          disabled={!canAddMore && !addFormOpen}
          onClick={() => {
            onTriggerTaptic?.('tap');
            setAddFormOpen((prev) => !prev);
            setFormError(null);
          }}
        >
          {addFormOpen ? 'Tutup Form' : canAddMore ? '+ Target Custom' : `Maks ${MAX_CUSTOM_HABITS} Custom`}
        </button>
      </div>

      <div className="ios-disclosure" hidden={!addFormOpen}>
        <form id="ios-prod-custom-form" className="ios-prod-custom-form" onSubmit={handleSubmitCustom}>
          <div className="ios-prod-form-fields">
            <label className="ios-prod-field">
              <span className="ios-prod-field-label">Nama target</span>
              <input
                type="text"
                value={customTitle}
                onChange={(e) => {
                  setCustomTitle(e.target.value);
                  if (formError) setFormError(null);
                }}
                maxLength={64}
                placeholder="Contoh: Review materi UT 20 menit"
                className="dh-input"
              />
            </label>
            <label className="ios-prod-field">
              <span className="ios-prod-field-label">Catatan singkat (opsional)</span>
              <input
                type="text"
                value={customDetail}
                onChange={(e) => setCustomDetail(e.target.value)}
                maxLength={120}
                placeholder="Contoh: Kerjakan minimal 1 modul per hari"
                className="dh-input"
              />
            </label>
          </div>
          {formError ? (
            <p className="ios-prod-form-error" role="alert">
              {formError}
            </p>
          ) : null}
          <div className="ios-prod-form-actions">
            <button type="submit" className="dh-btn dh-btn-primary">
              Simpan Target
            </button>
          </div>
        </form>
      </div>

      <div className="ios-prod-analytics-grid">
        <section className="ios-prod-chart-panel" aria-labelledby="prod-ranking-heading">
          <div className="ios-prod-chart-head">
            <div>
              <h3 id="prod-ranking-heading" className="ios-prod-chart-title">
                Aktivitas Paling Sering Dilakukan
              </h3>
              <p className="ios-prod-chart-sub tabular">
                30 hari terakhir ({ranking.totalCompletionsInWindow} total centang)
              </p>
            </div>
          </div>

          {ranking.totalCompletionsInWindow === 0 ? (
            <div className="ios-prod-empty-chart" role="status">
              Belum ada aktivitas tercatat dalam 30 hari terakhir. Centang salah satu target di atas untuk mulai membentuk grafik dan streak.
            </div>
          ) : (
            <ol className="ios-prod-rank-list">
              {ranking.items.map((item, idx) => (
                <li key={item.habit.id} className="ios-prod-rank-row">
                  <div className="ios-prod-rank-meta">
                    <span className="ios-prod-rank-name-wrap">
                      <span className="ios-prod-rank-pos tabular">{idx + 1}</span>
                      <span className="ios-prod-rank-name">{item.habit.title}</span>
                      {item.isTop ? (
                        <span className="ios-prod-top-tag">Teratas</span>
                      ) : null}
                    </span>
                    <span className="ios-prod-rank-count tabular">
                      {item.count}x ({item.consistencyPct}%)
                    </span>
                  </div>
                  <div className="ios-prod-bar-track" aria-hidden="true">
                    <div
                      className="ios-prod-bar-fill"
                      style={{
                        width: item.count > 0 ? `${Math.max(8, item.pctOfTop)}%` : '0%',
                        backgroundColor: toneColorVar(item.habit.tone),
                      }}
                    />
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section className="ios-prod-chart-panel" aria-labelledby="prod-weekly-heading">
          <div className="ios-prod-chart-head">
            <div>
              <h3 id="prod-weekly-heading" className="ios-prod-chart-title">
                Ritme 7 Hari Terakhir
              </h3>
              <p className="ios-prod-chart-sub">
                Jumlah target selesai per hari
              </p>
            </div>
          </div>

          <div className="ios-prod-week-bars" role="img" aria-label="Grafik batang aktivitas 7 hari terakhir">
            {weeklyBars.map((bar) => (
              <div
                key={bar.isoDate}
                className="ios-prod-week-col"
                data-today={bar.isToday ? 'true' : 'false'}
              >
                <span className="ios-prod-week-val tabular">
                  {bar.doneCount}
                </span>
                <div className="ios-prod-week-track" aria-hidden="true">
                  <div
                    className="ios-prod-week-fill"
                    style={{
                      height: bar.doneCount > 0 ? `${Math.max(12, bar.pct)}%` : '0%',
                    }}
                  />
                </div>
                <span className="ios-prod-week-day">{bar.dayLabel}</span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
