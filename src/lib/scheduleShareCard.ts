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

export function buildSevenDayScheduleRows(
  dataset: ScheduleDataset,
  startIso: string
): SevenDayRow[] {
  const rows: SevenDayRow[] = [];
  for (let i = 0; i < 7; i += 1) {
    const isoDate = addDaysIso(startIso, i);
    const resolved = resolveOwnerShiftForDate(dataset, isoDate);
    const meta = getShiftMeta(resolved.code);
    const commuteNote =
      meta.departTime && meta.arriveHomeTime
        ? `Berangkat ${meta.departTime} • Pulang ${meta.arriveHomeTime}`
        : 'Hari libur kerja';

    rows.push({
      isoDate,
      shortDate: formatDateIdShort(isoDate),
      code: resolved.code,
      title: meta.title,
      hours: meta.hours,
      commuteNote,
    });
  }
  return rows;
}

export function buildSevenDayTextSummary(rows: SevenDayRow[]): string {
  if (rows.length === 0) return '';
  const first = rows[0];
  const last = rows[rows.length - 1];
  const lines = rows.map(
    (r) => `- ${r.shortDate}: ${r.title} (${r.hours})`
  );
  return [
    `Jadwal Kerja ${OWNER_NAME} (${OWNER_WAREHOUSE} • ${OWNER_GROUP})`,
    `Periode: ${first.shortDate} s.d. ${last.shortDate}`,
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
  return { bg: '#1A2440', border: '#5D74A8', text: '#F4F6FF', label: code || '-' };
}

export async function renderSevenDayCardPng(rows: SevenDayRow[]): Promise<{
  blob: Blob;
  dataUrl: string;
  filename: string;
  textSummary: string;
}> {
  const width = 1080;
  const height = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D tidak tersedia di browser ini.');
  }

  // Background spatial gradient
  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  bgGrad.addColorStop(0, '#090D1A');
  bgGrad.addColorStop(0.55, '#101833');
  bgGrad.addColorStop(1, '#1A143A');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle top ambient glows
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

  // Header container card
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
  ctx.fillText(`DITYA HUB  •  ${OWNER_WAREHOUSE} (${OWNER_GROUP})`, padX + 36, 112);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 40px system-ui, -apple-system, sans-serif';
  ctx.fillText('Jadwal Kerja 7 Hari', padX + 36, 166);

  const rangeText =
    rows.length > 0 ? `${rows[0].shortDate} s.d. ${rows[rows.length - 1].shortDate}` : '';
  ctx.fillStyle = '#DCE5FF';
  ctx.font = '500 25px system-ui, -apple-system, sans-serif';
  ctx.fillText(`${OWNER_NAME}  •  ${rangeText}`, padX + 36, 218);

  // 7 day rows
  const rowStartY = 296;
  const rowHeight = 122;
  const rowGap = 16;

  rows.forEach((row, idx) => {
    const y = rowStartY + idx * (rowHeight + rowGap);
    drawRoundedRect(ctx, padX, y, cardW, rowHeight, 24);
    ctx.fillStyle = idx === 0 ? '#182342' : '#131B31';
    ctx.fill();
    ctx.lineWidth = idx === 0 ? 2 : 1.5;
    ctx.strokeStyle = idx === 0 ? '#60A5FA' : '#253356';
    ctx.stroke();

    // Left date & commute
    ctx.fillStyle = idx === 0 ? '#93C5FD' : '#A9B8DC';
    ctx.font = '700 21px system-ui, -apple-system, sans-serif';
    ctx.fillText(idx === 0 ? `${row.shortDate}  (Hari Pertama)` : row.shortDate, padX + 32, y + 42);

    ctx.fillStyle = '#F4F6FF';
    ctx.font = '700 29px system-ui, -apple-system, sans-serif';
    ctx.fillText(`${row.title}  •  ${row.hours}`, padX + 32, y + 80);

    ctx.fillStyle = '#A9B8DC';
    ctx.font = '500 20px system-ui, -apple-system, sans-serif';
    ctx.fillText(row.commuteNote, padX + 32, y + 108);

    // Right shift pill
    const badge = badgeColorsForShift(row.code);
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
  });

  // Footer caption
  ctx.fillStyle = '#A9B8DC';
  ctx.font = '500 21px system-ui, -apple-system, sans-serif';
  ctx.fillText('ditya-hub.wahidityagilar6.workers.dev  •  Pilangsari - Linc Group WH-A', padX, 1296);

  const dataUrl = canvas.toDataURL('image/png');
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((out) => {
      if (out) resolve(out);
      else reject(new Error('Gagal menghasilkan berkas PNG jadwal.'));
    }, 'image/png');
  });

  const startIso = rows[0]?.isoDate || 'jadwal';
  return {
    blob,
    dataUrl,
    filename: `jadwal-7-hari-${startIso}.png`,
    textSummary: buildSevenDayTextSummary(rows),
  };
}
