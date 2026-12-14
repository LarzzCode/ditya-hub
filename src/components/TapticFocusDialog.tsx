import React from 'react';
import {
  FOCUS_LABEL_OPTIONS,
  FOCUS_TIMER_PRESETS,
  formatFocusCountdown,
  type FocusTimerState,
  type TapticKind,
  type TapticMode,
} from '../lib/tapticEngine';
import { IosSwitch } from './IosSwitch';
import { NativeDialog } from './NativeDialog';

interface TapticFocusDialogProps {
  open: boolean;
  onClose: () => void;
  tapticMode: TapticMode;
  onChangeTapticMode: (mode: TapticMode) => void;
  focusTimer: FocusTimerState;
  onSelectFocusPreset: (minutes: number) => void;
  onSelectFocusLabel: (label: string) => void;
  onToggleFocusRunning: () => void;
  onResetFocusTimer: () => void;
  onTriggerTaptic: (kind: TapticKind) => void;
}

const TAPTIC_MODES: ReadonlyArray<{
  mode: TapticMode;
  title: string;
  desc: string;
}> = [
  {
    mode: 'all',
    title: 'Getar + Audio',
    desc: 'Taptic iOS penuh dengan umpan balik suara halus.',
  },
  {
    mode: 'haptic_only',
    title: 'Getar Saja (Hening)',
    desc: 'Hanya getaran fisik tanpa suara saat kerja atau kuliah.',
  },
  {
    mode: 'off',
    title: 'Nonaktif',
    desc: 'Matikan seluruh getaran Taptic dan suara klik.',
  },
];

export const TapticFocusDialog: React.FC<TapticFocusDialogProps> = ({
  open,
  onClose,
  tapticMode,
  onChangeTapticMode,
  focusTimer,
  onSelectFocusPreset,
  onSelectFocusLabel,
  onToggleFocusRunning,
  onResetFocusTimer,
  onTriggerTaptic,
}) => {
  const isSilentOnly = tapticMode === 'haptic_only';
  const progressPct =
    focusTimer.durationSec > 0
      ? Math.max(
          0,
          Math.min(
            100,
            Math.round(
              ((focusTimer.durationSec - focusTimer.remainingSec) / focusTimer.durationSec) * 100
            )
          )
        )
      : 0;

  return (
    <NativeDialog
      open={open}
      onClose={onClose}
      title="Taptic Engine & Focus Timer"
      subtitle="Atur mode getaran iPhone 11, mode hening tanpa audio, dan timer fokus langsung di Dynamic Island."
    >
      <div className="dh-dialog-body">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
            <span className="dh-label" style={{ marginBottom: 0 }}>
              Mode Umpan Balik Taptic
            </span>
            <button
              type="button"
              onClick={() => onTriggerTaptic('success')}
              disabled={tapticMode === 'off'}
              className="dh-btn"
            >
              Uji Taptic
            </button>
          </div>

          <div className="dh-taptic-mode-grid" role="group" aria-label="Pilih mode Taptic Engine">
            {TAPTIC_MODES.map((opt) => (
              <button
                key={opt.mode}
                type="button"
                aria-pressed={tapticMode === opt.mode}
                onClick={() => onChangeTapticMode(opt.mode)}
                className="dh-taptic-mode-card"
              >
                <span className="dh-taptic-mode-title">{opt.title}</span>
                <span className="dh-taptic-mode-sub">{opt.desc}</span>
              </button>
            ))}
          </div>

          <IosSwitch
            label="Mode Hening (Tanpa Audio Klik)"
            description="Pertahankan getaran Taptic pada switch & pull-to-refresh tanpa mengeluarkan suara"
            checked={isSilentOnly}
            disabled={tapticMode === 'off'}
            onChange={(next) => onChangeTapticMode(next ? 'haptic_only' : 'all')}
          />
        </div>

        <section className="dh-timer-card" aria-label="Timer Fokus Produktif">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
            <div className="dh-label" style={{ marginBottom: 0 }}>
              Timer Fokus Dynamic Island
            </div>
            <span className={`badge ${focusTimer.running ? 'badge-cobalt' : 'badge-neutral'}`}>
              {focusTimer.running
                ? 'Sedang Berjalan'
                : focusTimer.active
                  ? 'Dijeda'
                  : 'Siap Dimulai'}
            </span>
          </div>

          <div className="dh-chip-rail" role="group" aria-label="Pilih kategori fokus">
            {FOCUS_LABEL_OPTIONS.map((lbl) => (
              <button
                key={lbl}
                type="button"
                aria-pressed={focusTimer.label === lbl}
                onClick={() => {
                  onTriggerTaptic('tap');
                  onSelectFocusLabel(lbl);
                }}
                className="dh-pill-chip"
              >
                {lbl}
              </button>
            ))}
          </div>

          <div className="dh-timer-readout">
            <div>
              <div className="dh-person-sub">{focusTimer.label}</div>
              <div className="dh-timer-clock tabular">
                {formatFocusCountdown(focusTimer.remainingSec)}
              </div>
            </div>
            <span className="dh-person-sub tabular">{progressPct}% selesai</span>
          </div>

          <div className="dh-timer-presets" role="group" aria-label="Durasi timer fokus">
            {FOCUS_TIMER_PRESETS.map((mins) => {
              const isSelected = focusTimer.durationSec === mins * 60;
              return (
                <button
                  key={mins}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => {
                    onTriggerTaptic('tap');
                    onSelectFocusPreset(mins);
                  }}
                  className={`dh-btn ${isSelected ? 'dh-btn-primary' : ''}`}
                >
                  {mins}m
                </button>
              );
            })}
          </div>

          <div className="dh-utility-actions">
            <button
              type="button"
              onClick={onToggleFocusRunning}
              className="dh-btn dh-btn-primary"
            >
              {focusTimer.running
                ? 'Jeda Timer'
                : focusTimer.active && focusTimer.remainingSec < focusTimer.durationSec
                  ? 'Lanjutkan Fokus'
                  : 'Mulai Fokus'}
            </button>
            <button
              type="button"
              onClick={() => {
                onTriggerTaptic('tap');
                onResetFocusTimer();
              }}
              className="dh-btn"
            >
              Reset
            </button>
          </div>
        </section>
      </div>
    </NativeDialog>
  );
};
