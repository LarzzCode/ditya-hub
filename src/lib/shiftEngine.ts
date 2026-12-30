export type ShiftCode = '1' | '2' | '3' | 'OFF' | 'MID' | 'BACKUP' | 'NON' | '5JK' | '';

export interface PersonSchedule {
  id: string;
  no: string;
  position: string;
  roleGroup: string;
  name: string;
  source: string;
  company: string;
  warehouse: string;
  group: string;
  shifts: Record<string, ShiftCode>;
}

export interface ScheduleDataset {
  label: string;
  dates: string[];
  people: PersonSchedule[];
  importedAt?: string;
}

export interface ShiftMeta {
  code: ShiftCode;
  shortLabel: string;
  title: string;
  hours: string;
  departTime: string | null;
  arriveHomeTime: string | null;
  tone: 'cobalt' | 'indigo' | 'violet' | 'emerald' | 'amber' | 'neutral';
}

export interface DailyRhythmBlock {
  id: string;
  timeRange: string;
  startMinute: number;
  endMinute: number;
  title: string;
  detail: string;
  category: 'work' | 'commute' | 'study' | 'quran' | 'sleep' | 'venture';
}

export const OWNER_NAME = 'Gilar Wahiditya Eka Putra';
export const OWNER_GROUP = 'Group C';
export const OWNER_WAREHOUSE = 'WH-A';

// Anchor date 2026-12-04 starts Group C's 24-day cycle: 6xS2, 2xOFF, 6xS1, 2xOFF, 6xS3, 2xOFF.
const GROUP_C_ANCHOR_ISO = '2026-12-04';
const GROUP_C_24_CYCLE: ShiftCode[] = [
  '2', '2', '2', '2', '2', '2',
  'OFF', 'OFF',
  '1', '1', '1', '1', '1', '1',
  'OFF', 'OFF',
  '3', '3', '3', '3', '3', '3',
  'OFF', 'OFF',
];

const ID_DAYS_SHORT = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const ID_DAYS_LONG = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const ID_MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const ID_MONTHS_LONG = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

export function parseIsoParts(iso: string): { year: number; month: number; day: number } {
  const [y, m, d] = iso.split('-').map(Number);
  return { year: y, month: m, day: d };
}

// Pure Gregorian-to-epoch-day math keeps calendar dates immune to browser UTC offsets.
export function isoToEpochDays(iso: string): number {
  const { year, month, day } = parseIsoParts(iso);
  return Math.floor(Date.UTC(year, month - 1, day) / 86_400_000);
}

export function epochDaysToIso(days: number): string {
  const dt = new Date(days * 86_400_000);
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysIso(iso: string, deltaDays: number): string {
  return epochDaysToIso(isoToEpochDays(iso) + deltaDays);
}

export function diffDaysIso(targetIso: string, baseIso: string): number {
  return isoToEpochDays(targetIso) - isoToEpochDays(baseIso);
}

export function dayOfWeekIndex(iso: string): number {
  const dt = new Date(isoToEpochDays(iso) * 86_400_000);
  return dt.getUTCDay();
}

export function formatDateIdShort(iso: string): string {
  const { month, day } = parseIsoParts(iso);
  const dow = ID_DAYS_SHORT[dayOfWeekIndex(iso)];
  return `${dow}, ${day} ${ID_MONTHS_SHORT[month - 1]}`;
}

export function formatDateIdLong(iso: string): string {
  const { year, month, day } = parseIsoParts(iso);
  const dow = ID_DAYS_LONG[dayOfWeekIndex(iso)];
  return `${dow}, ${day} ${ID_MONTHS_LONG[month - 1]} ${year}`;
}

export function formatDateChip(iso: string): { dow: string; dayNum: string; monthShort: string } {
  const { month, day } = parseIsoParts(iso);
  return {
    dow: ID_DAYS_SHORT[dayOfWeekIndex(iso)],
    dayNum: String(day),
    monthShort: ID_MONTHS_SHORT[month - 1],
  };
}

export function getJakartaNow(now: Date = new Date()): {
  isoDate: string;
  timeLabel: string;
  minuteOfDay: number;
} {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);

  const map: Record<string, string> = {};
  for (const part of parts) {
    if (part.type !== 'literal') map[part.type] = part.value;
  }

  const hour = Number(map.hour || 0);
  const minute = Number(map.minute || 0);
  return {
    isoDate: `${map.year}-${map.month}-${map.day}`,
    timeLabel: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')} WIB`,
    minuteOfDay: hour * 60 + minute,
  };
}

export function normalizeShiftCode(raw: string | undefined | null): ShiftCode {
  const cleaned = String(raw ?? '').trim().toUpperCase();
  if (cleaned === '1' || cleaned === 'S1' || cleaned === 'SHIFT 1') return '1';
  if (cleaned === '2' || cleaned === 'S2' || cleaned === 'SHIFT 2') return '2';
  if (cleaned === '3' || cleaned === 'S3' || cleaned === 'SHIFT 3') return '3';
  if (cleaned === 'OFF' || cleaned === 'LIBUR' || cleaned === 'L' || cleaned === 'CT' || cleaned === 'CUTI') return 'OFF';
  if (cleaned === 'MID' || cleaned === 'MIDDLE') return 'MID';
  if (cleaned === 'BACKUP' || cleaned === 'BKP') return 'BACKUP';
  if (cleaned === 'NON' || cleaned === 'NON SHIFT' || cleaned === 'NS' || cleaned === 'REGULER') return 'NON';
  if (cleaned === '5JK' || cleaned === 'SJK' || cleaned === '5 JAM') return '5JK';
  return '';
}

export function getShiftMeta(code: ShiftCode): ShiftMeta {
  switch (code) {
    case '1':
      return {
        code: '1',
        shortLabel: 'S1',
        title: 'Shift 1 Pagi',
        hours: '06:00 - 14:00 WIB',
        departTime: '05:00 WIB',
        arriveHomeTime: '15:00 WIB',
        tone: 'cobalt',
      };
    case '2':
      return {
        code: '2',
        shortLabel: 'S2',
        title: 'Shift 2 Siang',
        titleShort: undefined,
        hours: '14:00 - 22:00 WIB',
        departTime: '13:00 WIB',
        arriveHomeTime: '23:00 WIB',
        tone: 'indigo',
      } as ShiftMeta;
    case '3':
      return {
        code: '3',
        shortLabel: 'S3',
        title: 'Shift 3 Malam',
        hours: '22:00 - 06:00 WIB',
        departTime: '21:00 WIB',
        arriveHomeTime: '07:00 WIB',
        tone: 'violet',
      };
    case 'OFF':
      return {
        code: 'OFF',
        shortLabel: 'OFF',
        title: 'Libur Kerja (OFF)',
        hours: 'Istirahat & fokus mandiri',
        departTime: null,
        arriveHomeTime: null,
        tone: 'emerald',
      };
    case 'MID':
      return {
        code: 'MID',
        shortLabel: 'MID',
        title: 'Shift Middle',
        hours: 'Jam operasional tengah',
        departTime: null,
        arriveHomeTime: null,
        tone: 'amber',
      };
    case 'BACKUP':
      return {
        code: 'BACKUP',
        shortLabel: 'BKP',
        title: 'Siaga Backup',
        hours: 'Cadangan operasional',
        departTime: null,
        arriveHomeTime: null,
        tone: 'amber',
      };
    case 'NON':
      return {
        code: 'NON',
        shortLabel: 'NON',
        title: 'Non-Shift Reguler',
        hours: '08:00 - 16:00 WIB',
        departTime: null,
        arriveHomeTime: null,
        tone: 'amber',
      };
    case '5JK':
      return {
        code: '5JK',
        shortLabel: '5JK',
        title: 'Non-Shift 5 Jam Kerja',
        hours: '08:00 - 13:00 WIB',
        departTime: null,
        arriveHomeTime: null,
        tone: 'amber',
      };
    default:
      return {
        code: '',
        shortLabel: '-',
        title: 'Belum Dijadwalkan',
        hours: 'Data belum terisi',
        departTime: null,
        arriveHomeTime: null,
        tone: 'neutral',
      };
  }
}

export function projectGroupCShift(iso: string): ShiftCode {
  const diff = diffDaysIso(iso, GROUP_C_ANCHOR_ISO);
  const mod = ((diff % 24) + 24) % 24;
  return GROUP_C_24_CYCLE[mod];
}

export function findOwnerPerson(dataset: ScheduleDataset): PersonSchedule | undefined {
  return (
    dataset.people.find((p) => p.name.toLowerCase().includes('gilar wahiditya')) ||
    dataset.people.find((p) => p.group === OWNER_GROUP && p.position.toLowerCase().includes('admin'))
  );
}

export function resolveOwnerShiftForDate(
  dataset: ScheduleDataset,
  iso: string
): { code: ShiftCode; isProjected: boolean } {
  const owner = findOwnerPerson(dataset);
  const recorded = owner?.shifts[iso];
  if (recorded) {
    return { code: recorded, isProjected: false };
  }
  return { code: projectGroupCShift(iso), isProjected: true };
}

export function computeOwnerStreakAndNextOff(dataset: ScheduleDataset, selectedIso: string): {
  streakIndex: number;
  streakTotal: number;
  nextOffIso: string;
  daysUntilNextOff: number;
  tomorrowShift: ShiftCode;
} {
  const current = resolveOwnerShiftForDate(dataset, selectedIso).code;
  const tomorrowShift = resolveOwnerShiftForDate(dataset, addDaysIso(selectedIso, 1)).code;

  let back = 0;
  while (back < 14 && resolveOwnerShiftForDate(dataset, addDaysIso(selectedIso, -(back + 1))).code === current) {
    back += 1;
  }
  let forward = 0;
  while (forward < 14 && resolveOwnerShiftForDate(dataset, addDaysIso(selectedIso, forward + 1)).code === current) {
    forward += 1;
  }

  let daysUntilNextOff = 0;
  let nextOffIso = selectedIso;
  for (let step = 1; step <= 14; step += 1) {
    const probe = addDaysIso(selectedIso, step);
    if (resolveOwnerShiftForDate(dataset, probe).code === 'OFF') {
      daysUntilNextOff = step;
      nextOffIso = probe;
      break;
    }
  }

  return {
    streakIndex: back + 1,
    streakTotal: back + 1 + forward,
    nextOffIso,
    daysUntilNextOff,
    tomorrowShift,
  };
}

export function buildOwnerHeadline(todayCode: ShiftCode, tomorrowCode: ShiftCode): string {
  const tomorrowMeta = getShiftMeta(tomorrowCode);
  if (todayCode === 'OFF') {
    if (tomorrowCode === 'OFF') {
      return 'Hari ini dan besok jadwal libur kerja';
    }
    return `Hari ini libur kerja, besok masuk ${tomorrowMeta.title}`;
  }
  const todayMeta = getShiftMeta(todayCode);
  if (tomorrowCode === 'OFF') {
    return `Hari terakhir ${todayMeta.title}, besok mulai libur`;
  }
  return `Hari ini tugas ${todayMeta.title} di gudang WH-A`;
}

export function buildDailyRhythm(shiftCode: ShiftCode): DailyRhythmBlock[] {
  if (shiftCode === '1') {
    return [
      {
        id: 's1-quran-am',
        timeRange: '04:15 - 04:55',
        startMinute: 255,
        endMinute: 295,
        title: "Subuh & Surat Al-Waqi'ah",
        detail: 'Persiapan pagi sebelum berangkat subuh dari Pilangsari.',
        category: 'quran',
      },
      {
        id: 's1-go',
        timeRange: '05:00 - 06:00',
        startMinute: 300,
        endMinute: 360,
        title: 'Perjalanan Pilangsari ke WH-A',
        detail: 'Estimasi 1 jam perjalanan motor menuju Linc Group.',
        category: 'commute',
      },
      {
        id: 's1-work',
        timeRange: '06:00 - 14:00',
        startMinute: 360,
        endMinute: 840,
        title: 'Kerja Admin WH-A (Shift 1)',
        detail: 'Operasional stok gudang, administrasi penerimaan, dan koordinasi Group C.',
        category: 'work',
      },
      {
        id: 's1-back',
        timeRange: '14:00 - 15:00',
        startMinute: 840,
        endMinute: 900,
        title: 'Perjalanan pulang ke Pilangsari',
        detail: 'Pulang kerja sore dan istirahat sejenak di rumah.',
        category: 'commute',
      },
      {
        id: 's1-study',
        timeRange: '16:30 - 18:30',
        startMinute: 990,
        endMinute: 1110,
        title: 'Kuliah Sistem Informasi UT (2 jam)',
        detail: 'Fokus materi modul, diskusi, atau cicil tugas Tuton Semester 3.',
        category: 'study',
      },
      {
        id: 's1-quran-pm',
        timeRange: '20:45 - 21:15',
        startMinute: 1245,
        endMinute: 1275,
        title: 'Al-Mulk & 3 Ayat Terakhir Al-Baqarah',
        detail: 'Wirid penutup malam dan cek pengeluaran harian Lar Finance.',
        category: 'quran',
      },
      {
        id: 's1-sleep',
        timeRange: '21:30 - 04:00',
        startMinute: 1290,
        endMinute: 1680,
        title: 'Tidur utama (6,5 jam)',
        detail: 'Tidur lebih awal supaya badan segar saat bangun pukul 04:00.',
        category: 'sleep',
      },
    ];
  }

  if (shiftCode === '2') {
    return [
      {
        id: 's2-quran-am',
        timeRange: '05:30 - 06:15',
        startMinute: 330,
        endMinute: 375,
        title: "Bangun pagi & Surat Al-Waqi'ah",
        detail: 'Awali pagi dengan tenang setelah tidur pulang malam.',
        category: 'quran',
      },
      {
        id: 's2-study',
        timeRange: '08:00 - 10:00',
        startMinute: 480,
        endMinute: 600,
        title: 'Kuliah Sistem Informasi UT (2 jam)',
        detail: 'Otak masih segar di pagi hari untuk kejar modul dan Tuton.',
        category: 'study',
      },
      {
        id: 's2-venture',
        timeRange: '10:15 - 11:45',
        startMinute: 615,
        endMinute: 705,
        title: 'Riset bisnis & side income',
        detail: 'Slot produktif sebelum makan siang untuk garap aset modal usaha.',
        category: 'venture',
      },
      {
        id: 's2-go',
        timeRange: '13:00 - 14:00',
        startMinute: 780,
        endMinute: 840,
        title: 'Perjalanan Pilangsari ke WH-A',
        detail: 'Berangkat pukul 13:00 agar tiba tepat sebelum serah terima Shift 2.',
        category: 'commute',
      },
      {
        id: 's2-work',
        timeRange: '14:00 - 22:00',
        startMinute: 840,
        endMinute: 1320,
        title: 'Kerja Admin WH-A (Shift 2)',
        detail: 'Operasional gudang siang sampai malam bersama personel Group C.',
        category: 'work',
      },
      {
        id: 's2-back',
        timeRange: '22:00 - 23:00',
        startMinute: 1320,
        endMinute: 1380,
        title: 'Perjalanan pulang malam ke Pilangsari',
        detail: 'Perjalanan 1 jam kembali ke rumah.',
        category: 'commute',
      },
      {
        id: 's2-quran-pm',
        timeRange: '23:05 - 23:30',
        startMinute: 1385,
        endMinute: 1410,
        title: 'Al-Mulk & 3 Ayat Terakhir Al-Baqarah',
        detail: 'Bacaan malam singkat sebelum langsung istirahat.',
        category: 'quran',
      },
      {
        id: 's2-sleep',
        timeRange: '23:30 - 05:30',
        startMinute: 1410,
        endMinute: 1770,
        title: 'Tidur utama (6 jam)',
        detail: 'Tidur penuh sampai subuh tanpa terpotong alarm pagi buta.',
        category: 'sleep',
      },
    ];
  }

  if (shiftCode === '3') {
    return [
      {
        id: 's3-back',
        timeRange: '06:00 - 07:00',
        startMinute: 360,
        endMinute: 420,
        title: "Pulang Shift 3 & Surat Al-Waqi'ah",
        detail: 'Tiba di Pilangsari pukul 07:00, sarapan ringan lalu wirid pagi.',
        category: 'quran',
      },
      {
        id: 's3-sleep',
        timeRange: '08:00 - 14:00',
        startMinute: 480,
        endMinute: 840,
        title: 'Tidur pemulihan pagi-siang (6 jam)',
        detail: 'Kamar gelap dan HP mode hening supaya kualitas tidur tetap utuh.',
        category: 'sleep',
      },
      {
        id: 's3-study',
        timeRange: '16:00 - 18:00',
        startMinute: 960,
        endMinute: 1080,
        title: 'Kuliah Sistem Informasi UT (2 jam)',
        detail: 'Slot belajar sore setelah bangun tidur siang.',
        category: 'study',
      },
      {
        id: 's3-quran-pm',
        timeRange: '19:30 - 20:00',
        startMinute: 1170,
        endMinute: 1200,
        title: 'Al-Mulk & 3 Ayat Terakhir Al-Baqarah',
        detail: 'Dibaca bada Isya sebelum bersiap berangkat shift malam.',
        category: 'quran',
      },
      {
        id: 's3-go',
        timeRange: '21:00 - 22:00',
        startMinute: 1260,
        endMinute: 1320,
        title: 'Perjalanan malam Pilangsari ke WH-A',
        detail: 'Berangkat 1 jam sebelum Shift 3 dimulai pukul 22:00.',
        category: 'commute',
      },
      {
        id: 's3-work',
        timeRange: '22:00 - 06:00',
        startMinute: 1320,
        endMinute: 1800,
        title: 'Kerja Admin WH-A (Shift 3)',
        detail: 'Operasional shift malam bersama rekan satu shift.',
        category: 'work',
      },
    ];
  }

  return [
    {
      id: 'off-quran-am',
      timeRange: '04:45 - 05:30',
      startMinute: 285,
      endMinute: 330,
      title: "Subuh & Surat Al-Waqi'ah",
      detail: 'Awali hari libur tanpa buru-buru kejar jam berangkat.',
      category: 'quran',
    },
    {
      id: 'off-study',
      timeRange: '08:30 - 10:30',
      startMinute: 510,
      endMinute: 630,
      title: 'Kuliah Sistem Informasi UT (2 jam)',
      detail: 'Bereskan diskusi dan tugas Tuton supaya hari kerja lebih ringan.',
      category: 'study',
    },
    {
      id: 'off-venture',
      timeRange: '13:00 - 16:00',
      startMinute: 780,
      endMinute: 960,
      title: 'Eksekusi side income & riset usaha',
      detail: 'Waktu emas 3 jam saat libur untuk nambah sumber pemasukan modal usaha.',
      category: 'venture',
    },
    {
      id: 'off-finance',
      timeRange: '19:30 - 20:15',
      startMinute: 1170,
      endMinute: 1215,
      title: 'Evaluasi kas Lar Finance & persiapan shift esok',
      detail: 'Cek sisa budget bulanan dan pastikan perlengkapan kerja siap.',
      category: 'work',
    },
    {
      id: 'off-quran-pm',
      timeRange: '21:15 - 21:45',
      startMinute: 1275,
      endMinute: 1305,
      title: 'Al-Mulk & 3 Ayat Terakhir Al-Baqarah',
      detail: 'Wirid malam sebelum istirahat penuh.',
      category: 'quran',
    },
    {
      id: 'off-sleep',
      timeRange: '22:00 - 04:30',
      startMinute: 1320,
      endMinute: 1710,
      title: 'Tidur pemulihan (6,5 jam)',
      detail: 'Reset stamina sebelum masuk rangkaian 6 hari kerja berikutnya.',
      category: 'sleep',
    },
  ];
}

export function isBlockActiveAtMinute(block: DailyRhythmBlock, minuteOfDay: number): boolean {
  if (block.endMinute <= 1440) {
    return minuteOfDay >= block.startMinute && minuteOfDay < block.endMinute;
  }
  return minuteOfDay >= block.startMinute || minuteOfDay < block.endMinute - 1440;
}

export interface NextUpAgenda {
  activeBlock: DailyRhythmBlock | null;
  activeRemainingMin: number;
  nextBlock: DailyRhythmBlock;
  minutesUntilNext: number;
  isTomorrowNext: boolean;
}

export function formatDurationId(totalMinutes: number): string {
  const mins = Math.max(0, Math.round(totalMinutes));
  if (mins <= 0) return 'Sebentar lagi';
  if (mins < 60) return `${mins} menit`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem === 0 ? `${hrs} jam` : `${hrs} jam ${rem} menit`;
}

export function getNextUpAgenda(
  todayShift: ShiftCode,
  tomorrowShift: ShiftCode,
  minuteOfDay: number
): NextUpAgenda {
  const todayBlocks = buildDailyRhythm(todayShift);
  const activeBlock =
    todayBlocks.find((block) => isBlockActiveAtMinute(block, minuteOfDay)) || null;

  let activeRemainingMin = 0;
  if (activeBlock) {
    if (activeBlock.endMinute <= 1440) {
      activeRemainingMin = Math.max(0, activeBlock.endMinute - minuteOfDay);
    } else if (minuteOfDay >= activeBlock.startMinute) {
      activeRemainingMin = Math.max(0, activeBlock.endMinute - minuteOfDay);
    } else {
      activeRemainingMin = Math.max(0, activeBlock.endMinute - 1440 - minuteOfDay);
    }
  }

  const upcomingToday = todayBlocks
    .filter((block) => block.id !== activeBlock?.id && block.startMinute > minuteOfDay)
    .sort((a, b) => a.startMinute - b.startMinute)[0];

  if (upcomingToday) {
    return {
      activeBlock,
      activeRemainingMin,
      nextBlock: upcomingToday,
      minutesUntilNext: Math.max(0, upcomingToday.startMinute - minuteOfDay),
      isTomorrowNext: false,
    };
  }

  const tomorrowBlocks = buildDailyRhythm(tomorrowShift).sort(
    (a, b) => a.startMinute - b.startMinute
  );
  const firstTomorrow = tomorrowBlocks[0] || todayBlocks[0];
  return {
    activeBlock,
    activeRemainingMin,
    nextBlock: firstTomorrow,
    minutesUntilNext: Math.max(0, 1440 - minuteOfDay + firstTomorrow.startMinute),
    isTomorrowNext: true,
  };
}

export interface SleepTransitionProtocol {
  level: 'transition_critical' | 'transition_prep' | 'steady';
  badge: string;
  title: string;
  summary: string;
  sleepTarget: string;
  caffeineCutoff: string;
  tips: string[];
}

export function buildSleepTransitionProtocol(
  todayShift: ShiftCode,
  tomorrowShift: ShiftCode,
  dayAfterShift: ShiftCode
): SleepTransitionProtocol {
  if (todayShift === 'OFF' && tomorrowShift === '3') {
    return {
      level: 'transition_critical',
      badge: 'Transisi Shift 3',
      title: 'Protokol H-1 Masuk Shift 3 Malam',
      summary:
        'Hari libur terakhir sebelum siklus Shift 3 malam. Geser jam tidur bertahap agar badan siap kerja pukul 22:00 WIB.',
      sleepTarget: 'Tidur larut 01:00 WIB + Power-nap 15:00 - 17:00 WIB',
      caffeineCutoff: 'Hindari kopi setelah 02:00 WIB saat dinas',
      tips: [
        'Jangan paksakan tidur terlalu cepat malam ini supaya besok siang mudah power-nap.',
        'Ambil power-nap 90 menit pukul 15:00 - 17:00 WIB sebelum mandi dan wirid bada Isya.',
        'Siapkan air putih dan makan malam bergizi sebelum berangkat pukul 21:00 WIB.',
      ],
    };
  }

  if (todayShift === 'OFF' && tomorrowShift === '1') {
    return {
      level: 'transition_prep',
      badge: 'Transisi Shift 1',
      title: 'Protokol H-1 Masuk Shift 1 Pagi',
      summary:
        'Besok berangkat pukul 05:00 WIB. Majukan jam tidur malam ini supaya durasi 6 sampai 7 jam terpenuhi sebelum subuh.',
      sleepTarget: 'Tidur lebih awal 21:00 - 04:00 WIB (7 jam)',
      caffeineCutoff: 'Stop kafein setelah 14:00 WIB hari ini',
      tips: [
        'Redupkan lampu dan jauhi layar ponsel mulai pukul 20:45 WIB.',
        'Siapkan seragam, perlengkapan gudang, dan jas hujan sebelum tidur.',
        'Pasang alarm bangun pukul 04:00 WIB agar Subuh dan Al-Waqi\'ah tenang.',
      ],
    };
  }

  if (todayShift === '3') {
    return {
      level: 'transition_prep',
      badge: 'Mode Shift Malam',
      title: 'Pemulihan Tidur Shift 3 Malam',
      summary:
        tomorrowShift === 'OFF'
          ? 'Malam terakhir Shift 3. Jaga tidur pemulihan pagi 6 jam penuh sebelum masuk hari libur besok.'
          : 'Kunci ketahanan Shift 3 adalah tidur pagi-siang minimal 6 jam di kamar gelap.',
      sleepTarget: 'Tidur utama 08:00 - 14:00 WIB (6 jam)',
      caffeineCutoff: 'Stop kafein setelah 02:00 WIB',
      tips: [
        'Pakai kacamata anti-silau saat perjalanan pulang pukul 06:00 WIB agar melatonin tetap terjaga.',
        'Langsung sarapan ringan, baca Al-Waqi\'ah, lalu masuk kamar gelap dengan HP mode hening.',
        'Hindari paparan sinar matahari langsung sebelum jam tidur pemulihan.',
      ],
    };
  }

  if (todayShift === '1') {
    return {
      level: 'steady',
      badge: 'Ritme Shift 1',
      title: 'Jaga Stamina Shift 1 Pagi',
      summary:
        'Pola kerja pagi memberi waktu belajar UT di sore hari, dengan syarat tidur malam tetap konsisten lebih awal.',
      sleepTarget: 'Tidur utama 21:30 - 04:00 WIB (6,5 jam)',
      caffeineCutoff: 'Stop kafein setelah 14:00 WIB',
      tips: [
        'Selesaikan belajar Sistem Informasi UT pukul 16:30 - 18:30 WIB agar malam tidak begadang.',
        'Minum air cukup setelah perjalanan pulang pukul 15:00 WIB.',
        'Tutup hari dengan Al-Mulk & 3 ayat terakhir Al-Baqarah pukul 20:45 WIB.',
      ],
    };
  }

  if (todayShift === '2') {
    return {
      level: 'steady',
      badge: 'Ritme Shift 2',
      title: 'Jaga Stamina Shift 2 Siang',
      summary:
        'Shift paling ideal untuk mengejar kuliah UT dan riset usaha di pagi hari sebelum berangkat pukul 13:00 WIB.',
      sleepTarget: 'Tidur utama 23:30 - 05:30 WIB (6 jam)',
      caffeineCutoff: 'Stop kafein setelah 16:00 WIB',
      tips: [
        'Manfaatkan pukul 08:00 - 11:45 WIB untuk kuliah UT dan pengembangan usaha saat fokus tertinggi.',
        'Setibanya di rumah pukul 23:00 WIB, langsung bersih-bersih dan hindari makan berat.',
        'Baca wirid malam singkat lalu tidur penuh 6 jam sampai subuh.',
      ],
    };
  }

  return {
    level: 'steady',
    badge: 'Pemulihan Libur',
    title: dayAfterShift === '3' ? 'Persiapan Awal Sebelum Shift 3' : 'Pemulihan Stamina Hari Libur',
    summary:
      dayAfterShift === '3'
        ? 'Dua hari menuju pergantian ke Shift 3. Jaga defisit tidur agar tetap nol sebelum transisi dimulai.'
        : 'Hari libur kerja adalah kesempatan mereset stamina fisik dan mempercepat progres kuliah UT maupun bisnis.',
    sleepTarget: 'Tidur penuh 22:00 - 04:30 WIB (6,5 jam)',
    caffeineCutoff: 'Stop kafein setelah 15:00 WIB',
    tips: [
      'Jaga jam bangun konsisten di subuh hari untuk shalat dan Al-Waqi\'ah.',
      'Gunakan blok 13:00 - 16:00 WIB untuk eksekusi target usaha tambahan.',
      'Evaluasi pengeluaran di Lar Finance pada malam hari sebelum tidur.',
    ],
  };
}

export const ROLE_ORDER = [
  'Supervisor',
  'Leader',
  'Admin WH',
  'Admin Inventory',
  'Checker',
  'Picker',
  'Stocker & Transfer',
  'Operator MHE',
] as const;

export function classifyRoleGroup(position: string): string {
  const p = position.trim().toLowerCase();
  if (p.includes('supervisor')) return 'Supervisor';
  if (p.includes('leader')) return 'Leader';
  if (p.includes('admin wh') || p === 'admin') return 'Admin WH';
  if (p.includes('admin inventory')) return 'Admin Inventory';
  if (p.includes('checker')) return 'Checker';
  if (p.includes('picker')) return 'Picker';
  if (p.includes('stocker') || p.includes('transfer')) return 'Stocker & Transfer';
  if (p.includes('operator') || p.includes('oparator')) return 'Operator MHE';
  return position.trim() || 'Lainnya';
}

export function normalizePositionDisplay(position: string): string {
  return position.trim().replace(/^Oparator\b/i, 'Operator');
}

export function getInitials(name: string): string {
  const words = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return 'WH';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}
