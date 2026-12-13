import React from 'react';
import {
  formatDateChip,
  formatDateIdShort,
  type ShiftCode,
  type ShiftMeta,
} from '../lib/shiftEngine';
import type {
  ShiftCalendarAgenda,
  ShiftColleagueChip,
} from '../lib/shiftCalendar';
import type { TapticKind } from '../lib/tapticEngine';

interface ShiftHeroWidgetProps {
  todayIso: string;
  ownerGroup: string;
  totalPeopleCount: number;
  todayCode: ShiftCode;
  todayMeta: ShiftMeta;
  tomorrowCode: ShiftCode;
  tomorrowMeta: ShiftMeta;
  headline: string;
  streakIndex: number;
  streakTotal: number;
  daysUntilNextOff: number;
  nextOffIso: string;
  activeDutyShift: '1' | '2' | '3';
  colleagues: ShiftColleagueChip[];
  totalColleagues: number;
  nextAgenda: ShiftCalendarAgenda | null;
  onOpenShiftView: () => void;
  onOpenShareDialog: () => void;
  onTriggerTaptic?: (kind: TapticKind) => void;
}

export const ShiftHeroWidget: React.FC<ShiftHeroWidgetProps> = ({
  todayIso,
  ownerGroup,
  totalPeopleCount,
  todayCode,
  todayMeta,
  tomorrowCode,
  tomorrowMeta,
  headline,
  streakIndex,
  streakTotal,
  daysUntilNextOff,
  nextOffIso,
  activeDutyShift,
  colleagues,
  totalColleagues,
  nextAgenda,
  onOpenShiftView,
  onOpenShareDialog,
  onTriggerTaptic,
}) => {
  const dateChip = formatDateChip(todayIso);
  const extraCount = Math.max(0, totalColleagues - colleagues.length);
  const cycleText =
    todayCode === 'OFF'
      ? `Libur ke-${streakIndex} dari ${streakTotal}`
      : `Hari ke-${streakIndex} dari ${streakTotal}`;

  const nextOffText =
    todayCode === 'OFF' && tomorrowCode === 'OFF'
      ? 'Besok masih OFF'
      : `${daysUntilNextOff} hari lagi • ${formatDateIdShort(nextOffIso)}`;

  const tomorrowHoursCompact = tomorrowMeta.hours.replace(/\s*WIB/i, '');

  return (
    <article
      className="ios-web-widget ios-shift-hero stagger-in"
      style={{ '--i': 1 } as React.CSSProperties}
    >
      <div className="ios-widget-header">
        <button
          type="button"
          onClick={() => {
            onTriggerTaptic?.('tap');
            onOpenShiftView();
          }}
          className="ios-widget-head-btn"
        >
          <span className="ios-cal-squircle" aria-hidden="true">
            <span className="ios-cal-squircle-dow">{dateChip.dow.toUpperCase()}</span>
            <span className="ios-cal-squircle-day tabular">{dateChip.dayNum}</span>
          </span>
          <span className="ios-widget-head-text">
            <span className="ios-widget-app-name">Jadwal Kerja WH-A</span>
            <span className="ios-widget-app-sub tabular">
              {ownerGroup} • {totalPeopleCount} personel gudang
            </span>
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            onTriggerTaptic?.('tap');
            onOpenShareDialog();
          }}
          aria-label="Bagikan kartu jadwal ke WhatsApp"
          title="Bagikan Jadwal ke WhatsApp"
          className="ios-widget-ext-btn"
        >
          <svg width="17" height="17" viewBox="0 0 20 20" fill="none" aria-hidden="true">
            <path
              d="M10 12.5V3.5M10 3.5L6.8 6.7M10 3.5L13.2 6.7"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M5 10.5V15.2C5 16 5.6 16.6 6.4 16.6H13.6C14.4 16.6 15 16 15 15.2V10.5"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
            />
          </svg>
        </button>
      </div>

      <button
        type="button"
        onClick={() => {
          onTriggerTaptic?.('tap');
          onOpenShiftView();
        }}
        className="ios-shift-hero-body"
      >
        <div className="ios-shift-hero-stage">
          <div className="ios-shift-hero-main">
            <div className="ios-shift-badge-row">
              <span className="ios-shift-pill" data-tone={todayMeta.tone}>
                {todayMeta.title}
              </span>
              <span className="ios-shift-cycle tabular">{cycleText}</span>
            </div>

            <div className="ios-shift-hours tabular">{todayMeta.hours}</div>
            <p className="ios-shift-headline">{headline}</p>
          </div>

          <div className="ios-colleague-cluster">
            <div className="ios-colleague-avatars" aria-hidden="true">
              {colleagues.map((person) => (
                <span
                  key={person.id}
                  className="ios-colleague-badge"
                  data-lead={person.isSpvOrLeader ? 'true' : 'false'}
                  title={`${person.name} (${person.roleLabel})`}
                >
                  {person.initials}
                </span>
              ))}
              {extraCount > 0 ? (
                <span className="ios-colleague-more tabular">+{extraCount}</span>
              ) : null}
            </div>
            <span className="ios-colleague-caption tabular">
              {todayCode === 'OFF'
                ? `Dinas Shift ${activeDutyShift} saat ini`
                : `Partner Shift ${todayCode} hari ini`}
            </span>
          </div>
        </div>

        <div className="ios-shift-inset-trio">
          <div className="ios-widget-inset-cell">
            <span className="ios-widget-cell-label">Shift Besok</span>
            <span className="ios-widget-cell-val tabular">
              {tomorrowMeta.shortLabel} • {tomorrowHoursCompact}
            </span>
          </div>

          <div className="ios-widget-inset-cell">
            <span className="ios-widget-cell-label">Libur Berikutnya</span>
            <span className="ios-widget-cell-val tabular">{nextOffText}</span>
          </div>

          <div className="ios-widget-inset-cell">
            <span className="ios-widget-cell-label">Agenda Kalender</span>
            <span className="ios-widget-cell-val tabular">
              {nextAgenda
                ? `${formatDateIdShort(nextAgenda.dateIso)} • ${nextAgenda.title}`
                : 'Ketuk buka kalender & pin'}
            </span>
          </div>
        </div>
      </button>
    </article>
  );
};
