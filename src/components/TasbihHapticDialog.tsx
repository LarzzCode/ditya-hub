import React, { useEffect, useState } from 'react';
import {
  TASBIH_PRESETS,
  loadLocalTasbihState,
  saveLocalTasbihState,
  type TasbihState,
} from '../lib/prayerTimesEngine';
import type { TapticKind } from '../lib/tapticEngine';
import { NativeDialog } from './NativeDialog';

interface TasbihHapticDialogProps {
  open: boolean;
  onClose: () => void;
  todayIso: string;
  onTriggerTaptic: (kind: TapticKind) => void;
}

const TARGET_OPTIONS: ReadonlyArray<{ value: 33 | 99 | 0; label: string }> = [
  { value: 33, label: '33' },
  { value: 99, label: '99' },
  { value: 0, label: 'Bebas' },
];

const RING_SIZE = 196;
const RING_RADIUS = 86;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export const TasbihHapticDialog: React.FC<TasbihHapticDialogProps> = ({
  open,
  onClose,
  todayIso,
  onTriggerTaptic,
}) => {
  const [state, setState] = useState<TasbihState>(() => loadLocalTasbihState(todayIso));
  const [statusNote, setStatusNote] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setState(loadLocalTasbihState(todayIso));
    setStatusNote(null);
  }, [open, todayIso]);

  const updateAndSave = (next: TasbihState) => {
    setState(next);
    saveLocalTasbihState(next);
  };

  const handleSelectPreset = (preset: string) => {
    onTriggerTaptic('tap');
    setStatusNote(null);
    updateAndSave({
      ...state,
      dateIso: todayIso,
      preset,
      count: 0,
    });
  };

  const handleSelectTarget = (target: 33 | 99 | 0) => {
    onTriggerTaptic('tap');
    setStatusNote(null);
    updateAndSave({
      ...state,
      dateIso: todayIso,
      target,
    });
  };

  const handleTapCount = () => {
    const nextCount = state.count + 1;
    const nextTotal = state.totalToday + 1;
    const hitMilestone = state.target > 0 && nextCount > 0 && nextCount % state.target === 0;

    updateAndSave({
      ...state,
      dateIso: todayIso,
      count: nextCount,
      totalToday: nextTotal,
    });

    if (hitMilestone) {
      onTriggerTaptic('success');
      setStatusNote(`Putaran ${state.target} selesai.`);
    } else {
      onTriggerTaptic('tap');
      if (statusNote) setStatusNote(null);
    }
  };

  const handleResetRound = () => {
    onTriggerTaptic('toggle');
    setStatusNote('Putaran diulang ke 0.');
    updateAndSave({
      ...state,
      dateIso: todayIso,
      count: 0,
    });
  };

  const handleResetToday = () => {
    onTriggerTaptic('toggle');
    setStatusNote('Total dzikir hari ini diatur ulang.');
    updateAndSave({
      ...state,
      dateIso: todayIso,
      count: 0,
      totalToday: 0,
    });
  };

  const progressRatio =
    state.target > 0
      ? state.count > 0 && state.count % state.target === 0
        ? 1
        : (state.count % state.target) / state.target
      : 0;
  const strokeDashoffset = RING_CIRCUMFERENCE * (1 - progressRatio);
  const targetSubtext =
    state.target > 0 ? `${state.count} / ${state.target}` : 'Hitungan bebas';

  return (
    <NativeDialog
      open={open}
      onClose={onClose}
      title="Tasbih Haptic Digital"
      subtitle="Ketuk lingkaran untuk menghitung dzikir dengan umpan balik Taptic."
    >
      <div className="dh-tasbih-wrap">
        <div className="dh-tasbih-presets" role="group" aria-label="Pilih bacaan dzikir">
          {TASBIH_PRESETS.map((preset) => {
            const active = state.preset === preset;
            return (
              <button
                key={preset}
                type="button"
                aria-pressed={active}
                className="dh-tasbih-pill"
                onClick={() => handleSelectPreset(preset)}
              >
                {preset}
              </button>
            );
          })}
        </div>

        <div className="dh-tasbih-targets" role="group" aria-label="Target putaran dzikir">
          {TARGET_OPTIONS.map((opt) => {
            const active = state.target === opt.value;
            return (
              <button
                key={opt.label}
                type="button"
                aria-pressed={active}
                className="dh-tasbih-pill dh-tasbih-target-pill tabular"
                onClick={() => handleSelectTarget(opt.value)}
              >
                {opt.label === 'Bebas' ? 'Bebas' : `Target ${opt.label}`}
              </button>
            );
          })}
        </div>

        <div className="dh-tasbih-stage">
          <button
            type="button"
            className="dh-tasbih-orb"
            onClick={handleTapCount}
            aria-label={`Tambah hitungan ${state.preset}, saat ini ${state.count}`}
          >
            <svg
              width={RING_SIZE}
              height={RING_SIZE}
              viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`}
              className="dh-tasbih-ring"
              aria-hidden="true"
            >
              <circle
                cx={RING_SIZE / 2}
                cy={RING_SIZE / 2}
                r={RING_RADIUS}
                fill="none"
                stroke="currentColor"
                strokeOpacity="0.14"
                strokeWidth="6"
              />
              {state.target > 0 ? (
                <circle
                  cx={RING_SIZE / 2}
                  cy={RING_SIZE / 2}
                  r={RING_RADIUS}
                  fill="none"
                  stroke="var(--emerald-tint-text)"
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeDasharray={RING_CIRCUMFERENCE}
                  strokeDashoffset={strokeDashoffset}
                  transform={`rotate(-90 ${RING_SIZE / 2} ${RING_SIZE / 2})`}
                  className="dh-tasbih-ring-arc"
                />
              ) : null}
            </svg>
            <span className="dh-tasbih-orb-content">
              <span className="dh-tasbih-count tabular">{state.count}</span>
              <span className="dh-tasbih-preset-label">{state.preset}</span>
              <span className="dh-tasbih-sub tabular">{targetSubtext}</span>
            </span>
          </button>

          <p className="dh-tasbih-note" role="status" aria-live="polite">
            {statusNote || 'Sentuh bagian tengah lingkaran setiap selesai satu bacaan.'}
          </p>
        </div>

        <div className="dh-tasbih-footer">
          <span className="dh-tasbih-total tabular">
            Total hari ini: <strong>{state.totalToday}</strong>
          </span>
          <div className="dh-tasbih-footer-actions">
            <button type="button" className="dh-btn" onClick={handleResetRound}>
              Ulangi Putaran
            </button>
            <button type="button" className="dh-btn" onClick={handleResetToday}>
              Reset Hari Ini
            </button>
          </div>
        </div>
      </div>
    </NativeDialog>
  );
};
