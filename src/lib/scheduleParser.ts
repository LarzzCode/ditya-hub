import {
  classifyRoleGroup,
  normalizePositionDisplay,
  normalizeShiftCode,
  type PersonSchedule,
  type ScheduleDataset,
  type ShiftCode,
} from './shiftEngine';

function splitDelimitedLine(line: string, delimiter: ',' | '\t' | ';'): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function detectDelimiter(text: string): ',' | '\t' | ';' {
  const sample = text.split(/\r?\n/).slice(0, 15).join('\n');
  const tabs = (sample.match(/\t/g) || []).length;
  const commas = (sample.match(/,/g) || []).length;
  const semis = (sample.match(/;/g) || []).length;
  if (tabs > commas && tabs > semis) return '\t';
  if (semis > commas) return ';';
  return ',';
}

// Convert ISO strings, DD/MM/YYYY, or Excel serial numbers into YYYY-MM-DD.
function parseCellToIsoDate(cell: unknown): string | null {
  if (cell == null) return null;

  if (typeof cell === 'number' && cell > 40000 && cell < 60000) {
    const utcMs = Math.round((cell - 25569) * 86_400_000);
    const dt = new Date(utcMs);
    const y = dt.getUTCFullYear();
    const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
    const d = String(dt.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  const raw = String(cell).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    return raw;
  }

  const slashMatch = raw.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (slashMatch) {
    const d = slashMatch[1].padStart(2, '0');
    const m = slashMatch[2].padStart(2, '0');
    const y = slashMatch[3];
    return `${y}-${m}-${d}`;
  }

  return null;
}

export function parseRowsToDataset(rows: unknown[][], label: string): ScheduleDataset {
  let headerRowIdx = -1;
  const dateColumns: Array<{ colIndex: number; iso: string }> = [];

  for (let r = 0; r < rows.length; r += 1) {
    const row = rows[r] || [];
    const foundDates: Array<{ colIndex: number; iso: string }> = [];
    for (let c = 0; c < row.length; c += 1) {
      const iso = parseCellToIsoDate(row[c]);
      if (iso) foundDates.push({ colIndex: c, iso });
    }
    if (foundDates.length >= 5) {
      headerRowIdx = r;
      dateColumns.push(...foundDates);
      break;
    }
  }

  if (headerRowIdx === -1 || dateColumns.length === 0) {
    throw new Error(
      'Baris tanggal (format YYYY-MM-DD atau DD/MM/YYYY minimal 5 kolom tanggal) tidak ditemukan di file.'
    );
  }

  const headerCells = (rows[headerRowIdx] || []).map((c) => String(c ?? '').trim().toLowerCase());
  const findCol = (names: string[], fallback: number): number => {
    const idx = headerCells.findIndex((h) => names.includes(h));
    return idx >= 0 ? idx : fallback;
  };

  const noCol = findCol(['no', 'nomor'], 0);
  const posCol = findCol(['position', 'posisi', 'jabatan'], 1);
  const nameCol = findCol(['name', 'nama'], 2);
  const sourceCol = findCol(['source', 'sumber'], 3);
  const companyCol = findCol(['company', 'perusahaan', 'vendor'], 4);
  const whCol = findCol(['warehouse', 'wh', 'gudang'], 5);
  const groupCol = findCol(['group', 'grup'], 6);

  const people: PersonSchedule[] = [];

  for (let r = headerRowIdx + 1; r < rows.length; r += 1) {
    const row = rows[r];
    if (!row || row.length === 0) continue;

    const rawName = String(row[nameCol] ?? '').trim();
    const rawPos = String(row[posCol] ?? '').trim();
    if (!rawName || rawName.toLowerCase() === 'vacant' || rawName.toLowerCase() === 'name') {
      continue;
    }

    const shifts: Record<string, ShiftCode> = {};
    let hasAnyShift = false;
    for (const { colIndex, iso } of dateColumns) {
      const normalized = normalizeShiftCode(String(row[colIndex] ?? ''));
      shifts[iso] = normalized;
      if (normalized) hasAnyShift = true;
    }

    if (!hasAnyShift && !rawPos) continue;

    const no = String(row[noCol] ?? r).trim();
    const position = normalizePositionDisplay(rawPos);
    const warehouse = String(row[whCol] ?? 'All').trim() || 'All';
    const group = String(row[groupCol] ?? 'Non').trim() || 'Non';

    people.push({
      id: `${no}-${rawName}-${warehouse}-${r}`,
      no,
      position,
      roleGroup: classifyRoleGroup(position),
      name: rawName,
      source: String(row[sourceCol] ?? '').trim(),
      company: String(row[companyCol] ?? '').trim(),
      warehouse,
      group,
      shifts,
    });
  }

  if (people.length === 0) {
    throw new Error('Tidak ada baris personel valid yang terdeteksi di bawah baris tanggal.');
  }

  return {
    label,
    dates: dateColumns.map((d) => d.iso),
    people,
    importedAt: new Date().toISOString(),
  };
}

export function parseDelimitedSchedule(text: string, label: string): ScheduleDataset {
  const delimiter = detectDelimiter(text);
  const rows = text
    .split(/\r?\n/)
    .filter((line) => line.trim().length > 0)
    .map((line) => splitDelimitedLine(line, delimiter));
  return parseRowsToDataset(rows, label);
}

export async function parseUploadedScheduleFile(file: File): Promise<ScheduleDataset> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.csv') || lower.endsWith('.tsv') || lower.endsWith('.txt')) {
    const text = await file.text();
    return parseDelimitedSchedule(text, file.name);
  }

  if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) {
    const XLSX = await import('xlsx');
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: 'array' });

    for (const sheetName of workbook.SheetNames) {
      const sheet = workbook.Sheets[sheetName];
      const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, raw: true });
      try {
        return parseRowsToDataset(rows, `${file.name} (${sheetName})`);
      } catch {
        // Check next sheet if the first tab only holds summary metadata.
      }
    }
    throw new Error('Tidak ditemukan tab jadwal dengan kolom tanggal YYYY-MM-DD di file Excel tersebut.');
  }

  throw new Error('Format file belum didukung. Gunakan file .xlsx, .xls, atau .csv.');
}
