export const OWNER_NAME = 'Gilar Wahiditya Eka Putra';

const GROUP_C_ANCHOR_UTC_DAY = Math.floor(Date.UTC(2026, 11, 4) / 86_400_000);
const GROUP_C_24_CYCLE = [
  '2', '2', '2', '2', '2', '2',
  'OFF', 'OFF',
  '1', '1', '1', '1', '1', '1',
  'OFF', 'OFF',
  '3', '3', '3', '3', '3', '3',
  'OFF', 'OFF',
];

const FALLBACK_GROUP_C_TEAMMATES = [
  'Ajeng Putri Wulan Guritno (Admin WH)',
  'Rudiyanto (Checker)',
  'Muhamad zakifaz (Checker)',
  'Muhamad Fadli Hidayat (Checker)',
  'Abdul Jalil (Picker)',
];

const ROSTER_CSV = `No,Position,Name,Source,Company,Warehouse,Group,2026-12-30,2026-12-31,2027-01-01,2027-01-02,2027-01-03,2027-01-04,2027-01-05,2027-01-06,2027-01-07,2027-01-08,2027-01-09,2027-01-10,2027-01-11,2027-01-12,2027-01-13,2027-01-14,2027-01-15,2027-01-16,2027-01-17,2027-01-18,2027-01-19,2027-01-20,2027-01-21,2027-01-22,2027-01-23,2027-01-24,2027-01-25,2027-01-26,2027-01-27,2027-01-28,2027-01-29,2027-01-30,2027-01-31
1,Supervisor,Burhan Habibi,External (new hiring),Linc Contract,All,Group A,OFF,OFF,OFF,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF
2,Leader,Teguh Pribadi Juliana,Existing (ex Nabati),Linc Contract,All,Group A,OFF,OFF,OFF,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF
3,Admin WH,Erlan,Existing (ex Nabati),Linc Contract,WH-A,Group A,OFF,OFF,OFF,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF
4,Admin WH,Ibnu Faldia Galih,External (new hiring),Linc Contract,WH-A,Group A,OFF,OFF,OFF,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF
5,Admin WH,Arif Wijayakusuma,External (new hiring),Linc Contract,WH-CE,Group A,OFF,OFF,OFF,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF
6,Admin WH,Muhammad Yudhis Pratama,External (new hiring),Linc Contract,WH-CE,Group A,OFF,OFF,OFF,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF
7,Checker,Muhammad Fatchi Ashari,Existing (ex Nabati),OS - Indopsiko,WH-A,Group A,OFF,OFF,OFF,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF
8,Checker,Rifki Riskika Pratama,External (new hiring),OS - Indopsiko,WH-A,Group A,OFF,OFF,OFF,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF
9,Checker,Maulana Ishaq,Existing (ex Nabati),OS - Indopsiko,WH-A,Group A,OFF,OFF,OFF,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF
10,Checker,Ridwan Nurfauz,Existing (ex Nabati),OS - Indopsiko,WH-CE,Group A,OFF,OFF,OFF,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF
11,Checker,Muhammad fikri hakim aly akbar fathurrohman,Existing (ex Nabati),OS - Indopsiko,WH-CE,Group A,OFF,OFF,OFF,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF
13,Picker,Aan Mardiansyah,Existing (ex Nabati),OS - Indopsiko,WH-A,Group A,OFF,OFF,OFF,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF
14,Picker,Nandang Kurniawan,External (new hiring),OS - Indopsiko,WH-A,Group A,OFF,OFF,OFF,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF
15,Picker,Adrian,Existing (ex Nabati),OS - Indopsiko,WH-A,Group A,OFF,OFF,OFF,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF
17,Picker,Akbar Saefulloh,Existing (ex Nabati),OS - Indopsiko,WH-CE,Group A,OFF,OFF,OFF,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF
19,Leader,Firmansyah,External (new hiring),Linc Contract,All,Group B,1,1,OFF,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3
20,Supervisor,Sigit Heryanto,External (new hiring),Linc Contract,All,Group B,1,1,OFF,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3
21,Admin WH,Yoga Saefulloh Immamudin,External (new hiring),Linc Contract,WH-A,Group B,1,1,OFF,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3
22,Admin WH,Iqbal Agung Pangestu,External (new hiring),Linc Contract,WH-A,Group B,1,1,OFF,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3
24,Checker,Asep Jajang,Existing (ex Nabati),OS - Indopsiko,WH-A,Group B,1,1,OFF,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3
25,Checker,Rayhan Suhandu,Existing (ex Nabati),OS - Indopsiko,WH-A,Group B,1,1,OFF,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3
26,Checker,Muhamad Iyan Fauzian,Existing (ex Nabati),OS - Indopsiko,WH-A,Group B,1,1,OFF,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3
28,Picker,Tegar,Existing (ex Nabati),OS - Indopsiko,WH-A,Group B,1,1,OFF,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3
29,Picker,Akbar Pratama Septiawan,Existing (ex Nabati),OS - Indopsiko,WH-A,Group B,1,1,OFF,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3
27,Picker,Doni Muhamad Fatah,Existing (ex Nabati),OS - Indopsiko,WH-CE,Group B,1,1,OFF,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3
31,Admin WH,Aditya Alam Cahya,External (new hiring),Linc Contract,WH-CE,Group B,1,1,OFF,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3
32,Admin WH,Faezal Yanuar Johni Amanah,External (new hiring),Linc Contract,WH-CE,Group B,1,1,OFF,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3
33,Checker,Ma'ruf Arifudin,Existing (ex Nabati),OS - Indopsiko,WH-CE,Group B,1,1,OFF,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3
34,Checker,Eggy Firmansyah,Existing (ex Nabati),OS - Indopsiko,WH-CE,Group B,1,1,OFF,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3
36,Picker,Iffat Al Faqiih,Existing (ex Nabati),OS - Indopsiko,WH-CE,Group B,1,1,OFF,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3
37,Supervisor,Reka,External (new hiring),Linc Contract,All,Group C,2,2,OFF,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1
38,Leader,De Akbar Nurdiansyah,External (new hiring),Linc Contract,All,Group C,2,2,OFF,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1
39,Admin WH,Gilar Wahiditya Eka Putra,External (new hiring),Linc Contract,WH-A,Group C,2,2,OFF,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1
40,Admin WH,Ajeng Putri Wulan Guritno,External (new hiring),Linc Contract,WH-A,Group C,2,2,OFF,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1
42,Checker,Rudiyanto,Existing (ex Nabati),OS - Indopsiko,WH-A,Group C,2,2,OFF,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1
43,Checker,Muhamad zakifaz,Existing (ex Nabati),OS - Indopsiko,WH-A,Group C,2,2,OFF,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1
44,Checker,Muhamad Fadli Hidayat,Existing (ex Nabati),OS - Indopsiko,WH-A,Group C,2,2,OFF,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1
45,Picker,Abdul Jalil,Existing (ex Nabati),OS - Indopsiko,WH-A,Group C,2,2,OFF,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1
47,Admin WH,M. Fida Swardika,External (new hiring),Linc Contract,WH-CE,Group C,2,2,OFF,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1
48,Admin WH,Viros Galan,External (new hiring),Linc Contract,WH-CE,Group C,2,2,OFF,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1
49,Checker,Raihan Komarudin,External (new hiring),OS - Indopsiko,WH-CE,Group C,2,2,OFF,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1
50,Checker,Risky Sudrajat,Existing (ex Nabati),OS - Indopsiko,WH-CE,Group C,2,2,OFF,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1
51,Picker,Ali Rahman,Existing (ex Nabati),OS - Indopsiko,WH-CE,Group C,2,2,OFF,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1
52,Picker,Frizqi Muhammad Syauqi,External (new hiring),OS - Indopsiko,WH-CE,Group C,2,2,OFF,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1
53,Picker,Hendrik Herdiana,External (new hiring),OS - Indopsiko,WH-CE,Group C,2,2,OFF,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1
54,Leader,Ahmad Ahyar,External (new hiring),Linc Contract,All,Group D,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2
55,Supervisor,Daniel F Hutauruk,External (new hiring),Linc Contract,All,Group D,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2
56,Admin WH,Enok Siti Maesyaroh,External (new hiring),Linc Contract,WH-A,Group D,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2
57,Admin WH,Rija Ainuluthfi,External (new hiring),Linc Contract,WH-A,Group D,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2
59,Checker,Muhammad Hasyim,Existing (ex Nabati),OS - Indopsiko,WH-A,Group D,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2
60,Checker,Ade Suhada,Existing (ex Nabati),OS - Indopsiko,WH-A,Group D,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2
61,Checker,Rizky Firmansah,External (new hiring),OS - Indopsiko,WH-A,Group D,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2
62,Picker,Osep padilah,Existing (ex Nabati),OS - Indopsiko,WH-A,Group D,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2
63,Picker,Juhri,External (new hiring),OS - Indopsiko,WH-A,Group D,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2
64,Picker,Aris Yuniardi,External (new hiring),OS - Indopsiko,WH-A,Group D,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2
65,Admin WH,Alviana Nugraha,External (new hiring),Linc Contract,WH-CE,Group D,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2
66,Admin WH,Yusril,External (new hiring),Linc Contract,WH-CE,Group D,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2
67,Checker,SUNARDI,Existing (ex Nabati),OS - Indopsiko,WH-CE,Group D,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2
69,Picker,Dhani Hidayat,Existing (ex Nabati),OS - Indopsiko,WH-CE,Group D,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2
12,Checker,Ibnu Aroby,LINC JKT,JKT,WH-CE,NON SHIFT,NON,NON,NON,5JK,OFF,NON,NON,NON,NON,NON,5JK,OFF,NON,NON,NON,NON,NON,5JK,OFF,NON,NON,NON,NON,NON,5JK,OFF,NON,NON,NON,NON,NON,5JK,OFF
16,Picker,Entis Sutisna,LINC JKT,JKT,WH-CE,NON SHIFT,NON,NON,NON,5JK,OFF,NON,NON,NON,NON,NON,5JK,OFF,NON,NON,NON,NON,NON,5JK,OFF,NON,NON,NON,NON,NON,5JK,OFF,NON,NON,NON,NON,NON,5JK,OFF
23,Admin WH,M. Ilyas,LINC JKT,JKT,WH-A,NON SHIFT,NON,NON,NON,OFF,OFF,NON,NON,NON,NON,NON,NON,OFF,NON,NON,NON,NON,NON,5JK,OFF,OFF,OFF,NON,NON,NON,NON,NON,NON,OFF,OFF,NON,NON,NON,NON
35,Picker,Dimas Fahlevi,LINC JKT,JKT,WH-A,NON SHIFT,NON,NON,NON,5JK,OFF,NON,NON,NON,NON,NON,5JK,OFF,NON,NON,NON,NON,NON,5JK,OFF,NON,NON,NON,NON,NON,5JK,OFF,NON,NON,NON,NON,NON,5JK,OFF
41,Checker,Egi,LINC JKT,JKT,WH-A,NON SHIFT,NON,NON,NON,5JK,OFF,NON,NON,NON,NON,NON,5JK,OFF,NON,NON,NON,NON,NON,5JK,OFF,NON,NON,NON,NON,NON,5JK,OFF,NON,NON,NON,NON,NON,5JK,OFF
58,Admin WH,Abdul Latif,LINC JKT,JKT,WH-CE,NON SHIFT,NON,NON,NON,OFF,OFF,NON,NON,NON,NON,NON,NON,OFF,OFF,NON,NON,NON,NON,NON,NON,OFF,OFF,NON,NON,NON,NON,NON,NON,OFF,OFF,NON,NON,NON,NON`;

let cachedParsed = null;

function parseRoster() {
  if (cachedParsed) return cachedParsed;
  const lines = ROSTER_CSV.trim().split(/\r?\n/);
  const headers = lines[0].split(',');
  const dateColumns = headers.slice(7);
  const people = [];
  for (let i = 1; i < lines.length; i += 1) {
    const cols = lines[i].split(',');
    const shifts = {};
    for (let j = 0; j < dateColumns.length; j += 1) {
      const rawShift = String(cols[7 + j] || '').trim().toUpperCase();
      shifts[dateColumns[j]] =
        rawShift === 'CT' || rawShift === 'CUTI'
          ? 'OFF'
          : rawShift === 'SJK'
            ? '5JK'
            : rawShift;
    }
    people.push({
      no: String(cols[0] || '').trim(),
      position: String(cols[1] || '').trim(),
      name: String(cols[2] || '').trim(),
      warehouse: String(cols[5] || '').trim(),
      group: String(cols[6] || '').trim(),
      shifts,
    });
  }
  cachedParsed = { dateColumns, people };
  return cachedParsed;
}

export function resolveGroupCShiftCycle(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const targetDay = Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
  const diff = targetDay - GROUP_C_ANCHOR_UTC_DAY;
  const idx = ((diff % GROUP_C_24_CYCLE.length) + GROUP_C_24_CYCLE.length) % GROUP_C_24_CYCLE.length;
  return GROUP_C_24_CYCLE[idx];
}

export function resolveOwnerShiftFromRosterOrCycle(isoDate) {
  const { people } = parseRoster();
  const owner = people.find((p) => p.name.toLowerCase() === OWNER_NAME.toLowerCase());
  const raw = owner?.shifts?.[isoDate];
  if (raw === '1' || raw === '2' || raw === '3' || raw === 'OFF') {
    return raw;
  }
  return resolveGroupCShiftCycle(isoDate);
}

export function findTeammatesForShift(isoDate, shiftCode) {
  if (shiftCode !== '1' && shiftCode !== '2' && shiftCode !== '3') {
    return {
      groupCTeammates: [],
      otherWhAAdmins: [],
      supervisors: [],
      leaders: [],
      fromDataset: false,
    };
  }

  const { dateColumns, people } = parseRoster();
  if (!dateColumns.includes(isoDate)) {
    return {
      groupCTeammates: [...FALLBACK_GROUP_C_TEAMMATES],
      otherWhAAdmins: [],
      supervisors: [],
      leaders: [],
      fromDataset: false,
    };
  }

  const groupCTeammates = [];
  const otherWhAAdmins = [];
  const supervisors = [];
  const leaders = [];

  for (const person of people) {
    if (person.name.toLowerCase() === OWNER_NAME.toLowerCase()) continue;
    if (person.shifts[isoDate] !== shiftCode) continue;

    if (person.position === 'Supervisor') {
      supervisors.push(person.name);
    } else if (person.position === 'Leader') {
      leaders.push(person.name);
    } else if (person.warehouse === 'WH-A' && person.group === 'Group C') {
      groupCTeammates.push(`${person.name} (${person.position})`);
    } else if (person.warehouse === 'WH-A' && person.position === 'Admin WH') {
      otherWhAAdmins.push(`${person.name} (${person.group})`);
    }
  }

  return {
    groupCTeammates,
    otherWhAAdmins,
    supervisors,
    leaders,
    fromDataset: true,
  };
}

export function searchPersonnelRoster(query, isoDates = []) {
  const q = typeof query === 'string' ? query.trim().toLowerCase() : '';
  if (q.length < 2) return [];

  const { people } = parseRoster();
  const matches = [];

  for (const person of people) {
    const nameLower = person.name.toLowerCase();
    const hay = `${nameLower} ${person.position.toLowerCase()} ${person.group.toLowerCase()} ${person.warehouse.toLowerCase()}`;
    if (!hay.includes(q)) continue;

    let rank = 2;
    if (nameLower === q) rank = 0;
    else if (nameLower.startsWith(q)) rank = 1;
    else if (nameLower.includes(q)) rank = 1.5;

    const shifts = {};
    for (const iso of isoDates) {
      shifts[iso] = person.shifts[iso] || '-';
    }

    matches.push({
      rank,
      name: person.name,
      position: person.position,
      warehouse: person.warehouse,
      group: person.group,
      shifts,
    });
  }

  matches.sort((a, b) => a.rank - b.rank || a.name.localeCompare(b.name));
  return matches.slice(0, 5).map(({ rank: _rank, ...rest }) => rest);
}
