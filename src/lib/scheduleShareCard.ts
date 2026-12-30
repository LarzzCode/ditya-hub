import {
  OWNER_GROUP,
  OWNER_NAME,
  OWNER_WAREHOUSE,
  addDaysIso,
  formatDateIdShort,
  getShiftMeta,
  resolveOwnerShiftForDate,
  type ScheduleDataset,
  type ShiftCode,
} from './shiftEngine';

export interface SevenDayRow {
  isoDate: string;
  shortDate: string;
  code: ShiftCode;
  title: string;
  hours: string;
  commuteNote: string;
}

export interface PersonShareRow {
  id: string;
  name: string;
  position: string;
  group: string;
  warehouse: string;
  code: ShiftCode;
  title: string;
  hours: string;
}

function makeOwnerRowForIso(dataset: ScheduleDataset, isoDate: string): SevenDayRow {
  const resolved = resolveOwnerShiftForDate(dataset, isoDate);
  const meta = getShiftMeta(resolved.code);
  const commuteNote =
    meta.departTime && meta.arriveHomeTime
      ? `Berangkat ${meta.departTime} • Pulang ${meta.arriveHomeTime}`
      : 'Hari libur kerja';

  return {
    isoDate,
    shortDate: formatDateIdShort(isoDate),
    code: resolved.code,
    title: meta.title,
    hours: meta.hours,
    commuteNote,
  };
}

export function buildSevenDayScheduleRows(
  dataset: ScheduleDataset,
  startIso: string
): SevenDayRow[] {
  const rows: SevenDayRow[] = [];
  for (let i = 0; i < 7; i += 1) {
    rows.push(makeOwnerRowForIso(dataset, addDaysIso(startIso, i)));
  }
  return rows;
}

export function buildCustomDateScheduleRows(
  dataset: ScheduleDataset,
  selectedIsoDates: string[]
): SevenDayRow[] {
  const uniqueSorted = Array.from(new Set(selectedIsoDates)).sort();
  return uniqueSorted.map((isoDate) => makeOwnerRowForIso(dataset, isoDate));
}

export function buildSevenDayTextSummary(rows: SevenDayRow[]): string {
  if (rows.length === 0) return '';
  const first = rows[0];
  const last = rows[rows.length - 1];
  const headerRange =
    rows.length === 1
      ? `Tanggal: ${first.shortDate}`
      : `Tanggal: ${first.shortDate} s.d. ${last.shortDate} (${rows.length} hari terpilih)`;
  const lines = rows.map(
    (r) => `- ${r.shortDate}: ${r.title} (${r.hours})`
  );
  return [
    `Jadwal Kerja ${OWNER_NAME} (${OWNER_WAREHOUSE} • ${OWNER_GROUP})`,
    headerRange,
    '',
    ...lines,
  ].join('\n');
}

export function buildSelectedPeopleRows(
  dataset: ScheduleDataset,
  personIds: string[],
  dateIso: string
): PersonShareRow[] {
  const idSet = new Set(personIds);
  const matched = dataset.people.filter((p) => idSet.has(p.id));
  return matched.map((p) => {
    const code = p.shifts[dateIso] || '';
    const meta = getShiftMeta(code);
    return {
      id: p.id,
      name: p.name,
      position: p.position,
      group: p.group,
      warehouse: p.warehouse,
      code,
      title: meta.title,
      hours: meta.hours,
    };
  });
}

export function buildSelectedPeopleTextSummary(
  rows: PersonShareRow[],
  dateIso: string
): string {
  if (rows.length === 0) return '';
  const dateLabel = formatDateIdShort(dateIso);
  const lines = rows.map(
    (r) => `- ${r.name} (${r.position} • ${r.group}): ${r.title} (${r.hours})`
  );
  return [
    `Jadwal Personel Linc Group (${dateLabel})`,
    `Total: ${rows.length} personel`,
    '',
    ...lines,
  ].join('\n');
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function badgeColorsForShift(code: ShiftCode): { bg: string; border: string; text: string; label: string } {
  if (code === '1') {
    return { bg: '#172554', border: '#60A5FA', text: '#BFDBFE', label: 'S1' };
  }
  if (code === '2') {
    return { bg: '#1E2756', border: '#818CF8', text: '#E0E7FF', label: 'S2' };
  }
  if (code === '3') {
    return { bg: '#2E1065', border: '#A78BFA', text: '#DDD6FE', label: 'S3' };
  }
  if (code === 'OFF') {
    return { bg: '#064E3B', border: '#34D399', text: '#A7F3D0', label: 'OFF' };
  }
  if (code === 'MID' || code === 'BACKUP' || code === 'NON' || code === '5JK') {
    const label = code === 'MID' ? 'MID' : code === 'BACKUP' ? 'BKP' : code;
    return { bg: '#451A03', border: '#FBBF24', text: '#FDE68A', label };
  }
  return { bg: '#1A2440', border: '#5D74A8', text: '#F4F6FF', label: code || '-' };
}

function paintCardCanvasBackdrop(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  kickerText: string,
  titleText: string,
  subtitleText: string
): number {
  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  bgGrad.addColorStop(0, '#090D1A');
  bgGrad.addColorStop(0.55, '#101833');
  bgGrad.addColorStop(1, '#1A143A');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  const glowLeft = ctx.createRadialGradient(180, 120, 20, 180, 120, 420);
  glowLeft.addColorStop(0, 'rgba(37, 99, 235, 0.28)');
  glowLeft.addColorStop(1, 'rgba(37, 99, 235, 0)');
  ctx.fillStyle = glowLeft;
  ctx.fillRect(0, 0, width, 600);

  const glowRight = ctx.createRadialGradient(900, 200, 20, 900, 200, 400);
  glowRight.addColorStop(0, 'rgba(109, 40, 217, 0.28)');
  glowRight.addColorStop(1, 'rgba(109, 40, 217, 0)');
  ctx.fillStyle = glowRight;
  ctx.fillRect(400, 0, 680, 620);

  const padX = 64;
  const cardW = width - padX * 2;

  drawRoundedRect(ctx, padX, 56, cardW, 208, 30);
  const headerGrad = ctx.createLinearGradient(padX, 56, padX + cardW, 264);
  headerGrad.addColorStop(0, '#1E2756');
  headerGrad.addColorStop(1, '#2B226E');
  ctx.fillStyle = headerGrad;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#6366F1';
  ctx.stroke();

  ctx.fillStyle = '#BFDBFE';
  ctx.font = '700 22px system-ui, -apple-system, sans-serif';
  ctx.fillText(kickerText, padX + 36, 112);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 40px system-ui, -apple-system, sans-serif';
  ctx.fillText(titleText, padX + 36, 166);

  ctx.fillStyle = '#DCE5FF';
  ctx.font = '500 24px system-ui, -apple-system, sans-serif';
  ctx.fillText(subtitleText, padX + 36, 218);

  return padX;
}

function drawRightShiftPill(
  ctx: CanvasRenderingContext2D,
  padX: number,
  cardW: number,
  y: number,
  rowHeight: number,
  code: ShiftCode
) {
  const badge = badgeColorsForShift(code);
  const pillW = 104;
  const pillH = 54;
  const pillX = padX + cardW - pillW - 28;
  const pillY = y + (rowHeight - pillH) / 2;
  drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 16);
  ctx.fillStyle = badge.bg;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = badge.border;
  ctx.stroke();

  ctx.fillStyle = badge.text;
  ctx.font = '800 24px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(badge.label, pillX + pillW / 2, pillY + pillH / 2 + 1);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

async function canvasToPngResult(
  canvas: HTMLCanvasElement,
  filename: string,
  textSummary: string
): Promise<{ blob: Blob; dataUrl: string; filename: string; textSummary: string }> {
  const dataUrl = canvas.toDataURL('image/png');
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((out) => {
      if (out) resolve(out);
      else reject(new Error('Gagal menghasilkan berkas PNG jadwal.'));
    }, 'image/png');
  });
  return { blob, dataUrl, filename, textSummary };
}

export async function renderSevenDayCardPng(
  rows: SevenDayRow[],
  customTitle?: string
): Promise<{
  blob: Blob;
  dataUrl: string;
  filename: string;
  textSummary: string;
}> {
  const width = 1080;
  const rowStartY = 296;
  const rowHeight = 122;
  const rowGap = 16;
  const height = Math.max(760, rowStartY + rows.length * (rowHeight + rowGap) + 90);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D tidak tersedia di browser ini.');

  const heading =
    customTitle ||
    (rows.length === 7 ? 'Jadwal Kerja 7 Hari' : `Jadwal Kerja (${rows.length} Hari Terpilih)`);
  const rangeText =
    rows.length === 0
      ? ''
      : rows.length === 1
      ? rows[0].shortDate
      : `${rows[0].shortDate} s.d. ${rows[rows.length - 1].shortDate}`;

  const padX = paintCardCanvasBackdrop(
    ctx,
    width,
    height,
    `DITYA HUB  •  ${OWNER_WAREHOUSE} (${OWNER_GROUP})`,
    heading,
    `${OWNER_NAME}  •  ${rangeText}`
  );
  const cardW = width - padX * 2;

  rows.forEach((row, idx) => {
    const y = rowStartY + idx * (rowHeight + rowGap);
    drawRoundedRect(ctx, padX, y, cardW, rowHeight, 24);
    ctx.fillStyle = idx === 0 ? '#182342' : '#131B31';
    ctx.fill();
    ctx.lineWidth = idx === 0 ? 2 : 1.5;
    ctx.strokeStyle = idx === 0 ? '#60A5FA' : '#253356';
    ctx.stroke();

    ctx.fillStyle = idx === 0 ? '#93C5FD' : '#A9B8DC';
    ctx.font = '700 21px system-ui, -apple-system, sans-serif';
    ctx.fillText(row.shortDate, padX + 32, y + 42);

    ctx.fillStyle = '#F4F6FF';
    ctx.font = '700 29px system-ui, -apple-system, sans-serif';
    ctx.fillText(`${row.title}  •  ${row.hours}`, padX + 32, y + 80);

    ctx.fillStyle = '#A9B8DC';
    ctx.font = '500 20px system-ui, -apple-system, sans-serif';
    ctx.fillText(row.commuteNote, padX + 32, y + 108);

    drawRightShiftPill(ctx, padX, cardW, y, rowHeight, row.code);
  });

  ctx.fillStyle = '#A9B8DC';
  ctx.font = '500 21px system-ui, -apple-system, sans-serif';
  ctx.fillText('ditya-hub.wahidityagilar6.workers.dev  •  Pilangsari - Linc Group WH-A', padX, height - 42);

  const startIso = rows[0]?.isoDate || 'jadwal';
  return canvasToPngResult(
    canvas,
    rows.length === 7 ? `jadwal-7-hari-${startIso}.png` : `jadwal-pilihan-${startIso}.png`,
    buildSevenDayTextSummary(rows)
  );
}

export async function renderSelectedPeopleCardPng(
  rows: PersonShareRow[],
  dateIso: string
): Promise<{
  blob: Blob;
  dataUrl: string;
  filename: string;
  textSummary: string;
}> {
  const width = 1080;
  const rowStartY = 296;
  const rowHeight = 112;
  const rowGap = 14;
  const height = Math.max(760, rowStartY + rows.length * (rowHeight + rowGap) + 90);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D tidak tersedia di browser ini.');

  const dateLabel = formatDateIdShort(dateIso);
  const padX = paintCardCanvasBackdrop(
    ctx,
    width,
    height,
    'DITYA HUB  •  LINC GROUP WAREHOUSE',
    'Jadwal Personel Gudang',
    `${dateLabel}  •  ${rows.length} personel terpilih`
  );
  const cardW = width - padX * 2;

  rows.forEach((row, idx) => {
    const y = rowStartY + idx * (rowHeight + rowGap);
    const isOwner = row.name.toLowerCase().includes('gilar wahiditya');
    drawRoundedRect(ctx, padX, y, cardW, rowHeight, 22);
    ctx.fillStyle = isOwner ? '#182342' : '#131B31';
    ctx.fill();
    ctx.lineWidth = isOwner ? 2 : 1.5;
    ctx.strokeStyle = isOwner ? '#60A5FA' : '#253356';
    ctx.stroke();

    ctx.fillStyle = '#F4F6FF';
    ctx.font = '700 27px system-ui, -apple-system, sans-serif';
    ctx.fillText(row.name.slice(0, 42), padX + 30, y + 44);

    ctx.fillStyle = '#A9B8DC';
    ctx.font = '500 20px system-ui, -apple-system, sans-serif';
    ctx.fillText(
      `${row.position} • ${row.warehouse} • ${row.group}  |  ${row.hours}`,
      padX + 30,
      y + 82
    );

    drawRightShiftPill(ctx, padX, cardW, y, rowHeight, row.code);
  });

  ctx.fillStyle = '#A9B8DC';
  ctx.font = '500 21px system-ui, -apple-system, sans-serif';
  ctx.fillText('ditya-hub.wahidityagilar6.workers.dev  •  Jadwal Shift Personel WH', padX, height - 42);

  return canvasToPngResult(
    canvas,
    `jadwal-personel-${dateIso}.png`,
    buildSelectedPeopleTextSummary(rows, dateIso)
  );
}
