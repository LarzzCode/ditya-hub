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
  'Egi (Checker)',
  'Rudiyanto (Checker)',
  'Muhamad zakifaz (Checker)',
  'Abdul Jalil (Picker)',
  'Hendrik Herdiana (Picker)',
  'Muhamad Fadli Hidayat (Checker)',
];

const ROSTER_CSV = `No,Position,Name,Source,Company,Warehouse,Group,2026-11-28,2026-11-29,2026-11-30,2026-12-01,2026-12-02,2026-12-03,2026-12-04,2026-12-05,2026-12-06,2026-12-07,2026-12-08,2026-12-09,2026-12-10,2026-12-11,2026-12-12,2026-12-13,2026-12-14,2026-12-15,2026-12-16,2026-12-17,2026-12-18,2026-12-19,2026-12-20,2026-12-21,2026-12-22,2026-12-23,2026-12-24,2026-12-25,2026-12-26,2026-12-27,2026-12-28,2026-12-29,2026-12-30,2026-12-31
1,Supervisor,Daniel Fernanda,External (new hiring),Linc Contract,All,Non,1,1,2,OFF,3,3,2,1,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3
2,Supervisor,Reka,External (new hiring),Linc Contract,All,Non,2,2,3,3,OFF,1,1,2,1,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2
3,Supervisor,Sigit Heryanto,External (new hiring),Linc Contract,All,Non,OFF,2,1,1,1,1,OFF,3,2,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1
4,Supervisor,Burhan Habibi,External (new hiring),Linc Contract,All,Non,3,3,OFF,2,2,2,3,3,2,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF
5,Leader,Teguh Pribadi Juliana,Existing (ex Nabati),Linc Contract,All,Non,1,1,OFF,3,3,3,2,1,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF
6,Leader,Firmansyah,External (new hiring),Linc Contract,All,Non,3,3,3,OFF,OFF,2,2,1,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2
7,Leader,Ahmad Ahyar,External (new hiring),Linc Contract,All,Non,3,OFF,1,1,1,1,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1
8,Leader,De Akbar Nurdiansyah,External (new hiring),Linc Contract,All,Non,2,2,2,2,2,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1
9,Leader,Muhammad Suharya,External (new hiring),Linc Contract,All,Non,2,2,2,3,3,3,3,2,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3
10,Leader,Bushaeri,LINC JKT,JKT,All,Non,1,1,1,MID,MID,MID,MID,MID,OFF,MID,MID,MID,MID,MID,MID,OFF,MID,MID,MID,MID,MID,MID,OFF,MID,MID,MID,MID,MID,MID,OFF,MID,MID,MID,MID
11,Admin WH,Erlan,External (new hiring),Linc Contract,WH-A,Group A,2,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF
12,Admin WH,Ibnu Faldia Galih,External (new hiring),Linc Contract,WH-A,Group A,3,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF
13,Admin WH,Irwin Maulana,LINC JKT,JKT,WH-A,Group A,3,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF
15,Checker,Muhammad Fatchi Ashari,Existing (ex Nabati),OS - Indopsiko,WH-A,Group A,3,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF
16,Checker,Hamdani,LINC JKT,JKT,WH-A,Group A,2,3,3,OFF,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF
17,Checker,Rifki Riskika Pratama,External (new hiring),OS - Indopsiko,WH-A,Group A,1,1,OFF,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF
19,Picker,Aan Mardiansyah,Existing (ex Nabati),OS - Indopsiko,WH-A,Group A,3,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF
20,Picker,Nandang Kurniawan,External (new hiring),OS - Indopsiko,WH-A,Group A,1,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF
44,Checker,Maulana Ishaq,Existing (ex Nabati),OS - Indopsiko,WH-A,Group A,3,3,off,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF
62,Picker,Adrian,Existing (ex Nabati),OS - Indopsiko,WH-A,Group A,1,2,OFF,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF
21,Admin WH,Yoga Saefulloh Immamudin,External (new hiring),Linc Contract,WH-A,Group B,OFF,2,2,2,2,2,OFF,2,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1
22,Admin WH,Iqbal Agung Pangestu,External (new hiring),Linc Contract,WH-A,Group B,3,OFF,2,2,2,2,OFF,2,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1
23,Checker,Asep Jajang,Existing (ex Nabati),OS - Indopsiko,WH-A,Group B,3,OFF,2,2,2,2,OFF,1,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1
24,Checker,Rayhan Suhandu,Existing (ex Nabati),OS - Indopsiko,WH-A,Group B,OFF,1,1,2,2,2,OFF,2,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1
25,Checker,Muhamad Iyan Fauzian,Existing (ex Nabati),OS - Indopsiko,WH-A,Group B,3,3,OFF,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1
121,Checker,Doni Muhamad Fatah,Existing (ex Nabati),OS - Indopsiko,WH-A,Group B,,,,,,2,OFF,2,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1
26,Picker,Hansen Aldo Firmansyah,Existing (ex Nabati),OS - Indopsiko,WH-A,Group B,1,1,2,2,2,2,OFF,1,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1
27,Picker,Tegar,Existing (ex Nabati),OS - Indopsiko,WH-A,Group B,2,2,2,2,2,2,OFF,2,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1
28,Picker,Akbar Pratama Septiawan,Existing (ex Nabati),OS - Indopsiko,WH-A,Group B,2,3,off,2,2,2,OFF,2,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1
30,Admin WH,M. Ilyas,LINC JKT,JKT,WH-A,Group B,3,OFF,2,2,2,2,OFF,2,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1
29,Admin WH,Gilar Wahiditya Eka Putra,External (new hiring),Linc Contract,WH-A,Group C,OFF,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2
31,Admin WH,Ajeng Putri Wulan Guritno,External (new hiring),Linc Contract,WH-A,Group C,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2
32,Checker,Egi,LINC JKT,JKT,WH-A,Group C,3,OFF,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2
33,Checker,Rudiyanto,Existing (ex Nabati),OS - Indopsiko,WH-A,Group C,OFF,1,1,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2
34,Checker,Muhamad zakifaz,Existing (ex Nabati),OS - Indopsiko,WH-A,Group C,OFF,OFF,1,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2
37,Picker,Abdul Jalil,Existing (ex Nabati),OS - Indopsiko,WH-A,Group C,OFF,OFF,1,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2
38,Picker,Hendrik Herdiana,External (new hiring),OS - Indopsiko,WH-A,Group C,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2
72,Checker,Muhamad Fadli Hidayat,Existing (ex Nabati),OS - Indopsiko,WH-A,Group C,2,2,OFF,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2
14,Checker,Mohammad Hasyim,Existing (ex Nabati),OS - Indopsiko,WH-A,Group D,2,3,3,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3
18,Picker,BAGUS EKA SAPUTRA,Existing (ex Nabati),OS - Indopsiko,WH-A,Group D,1,2,2,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3
39,Admin WH,Abdul Latif,LINC JKT,JKT,WH-A,Group D,2,3,3,OFF,3,3,2,1,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3
40,Admin WH,Enok Siti Maesyaroh,External (new hiring),Linc Contract,WH-A,Group D,OFF,OFF,3,OFF,3,3,3,2,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3
41,Admin WH,Rija Ainuluthfi,External (new hiring),Linc Contract,WH-A,Group D,1,2,2,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3
42,Checker,Gawung Yudhastia,LINC JKT,JKT,WH-A,Group D,1,2,2,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3
43,Checker,Muhammad Asmawi,Existing (ex Nabati),OS - Indopsiko,WH-A,Group D,2,2,3,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3
45,Checker,Rizky Firmansah,External (new hiring),OS - Indopsiko,WH-A,Group D,1,1,3,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3
48,Picker,Juhri,External (new hiring),OS - Indopsiko,WH-A,Group D,1,2,2,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3
49,Admin WH,Arif Wijayakusuma,External (new hiring),Linc Contract,WH-CE,Group E,1,1,off,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF
50,Admin WH,Muhammad Yudhis Pratama,External (new hiring),Linc Contract,WH-CE,Group E,3,OFF,1,1,1,1,1,2,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF
51,Checker,Ridwan Nurfauz,Existing (ex Nabati),OS - Indopsiko,WH-CE,Group E,2,2,OFF,1,1,1,1,2,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF
52,Checker,Muhammad fikri hakim aly akbar fathurrohman,Existing (ex Nabati),OS - Indopsiko,WH-CE,Group E,2,2,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF
53,Checker,Ibnu Aroby,LINC JKT,JKT,WH-CE,Group E,2,off,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF
54,Picker,Entis Sutisna,LINC JKT,JKT,WH-CE,Group E,OFF,1,1,1,1,1,1,3,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF
55,Picker,Akbar Saefulloh,Existing (ex Nabati),OS - Indopsiko,WH-CE,Group E,OFF,1,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF
46,Picker,Iffat Al Faqiih,Existing (ex Nabati),OS - Indopsiko,WH-CE,Group F,2,2,off,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1
56,Picker,Dimas Fahlevi,LINC JKT,JKT,WH-CE,Group F,3,OFF,2,2,2,2,OFF,2,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1
57,Admin WH,Aditya Alam Cahya,External (new hiring),Linc Contract,WH-CE,Group F,OFF,1,1,2,2,2,OFF,2,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1
58,Admin WH,Faezal Yanuar Johni Amanah,External (new hiring),Linc Contract,WH-CE,Group F,OFF,1,1,2,2,2,OFF,2,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1
59,Checker,Hafidz Alghifari,LINC JKT,JKT,WH-CE,Group F,2,off,2,2,2,2,OFF,2,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1
60,Checker,Ma'ruf Arifudin,Existing (ex Nabati),OS - Indopsiko,WH-CE,Group F,2,3,off,2,2,2,OFF,1,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1
61,Checker,Eggy Firmansyah,Existing (ex Nabati),OS - Indopsiko,WH-CE,Group F,2,3,3,OFF,2,2,OFF,1,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1
47,Picker,Ali Rahman,Existing (ex Nabati),OS - Indopsiko,WH-CE,Group G,2,2,OFF,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2
63,Admin WH,M. Fida Swardika,External (new hiring),Linc Contract,WH-CE,Group G,2,2,3,3,OFF,OFF,3,3,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2
64,Admin WH,Rizal Hermawan,External (new hiring),Linc Contract,WH-CE,Group G,1,2,2,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2
65,Checker,Arman Jaelani,LINC JKT,JKT,WH-CE,Group G,3,OFF,3,3,OFF,OFF,2,3,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2
66,Checker,Abdul Fikri,External (new hiring),OS - Indopsiko,WH-CE,Group G,2,OFF,1,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2
67,Checker,Risky Sudrajat,Existing (ex Nabati),OS - Indopsiko,WH-CE,Group G,3,OFF,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2
68,Picker,Dufik Hermawan,External (new hiring),OS - Indopsiko,WH-CE,Group G,OFF,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2
35,Checker,SUNARDI,Existing (ex Nabati),OS - Indopsiko,WH-CE,Group H,2,2,3,OFF,3,3,2,1,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3
36,Picker,Dhani Hidayat,Existing (ex Nabati),OS - Indopsiko,WH-CE,Group H,3,3,3,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3
69,Admin WH,Alviana Nugraha,External (new hiring),Linc Contract,WH-CE,Group H,1,1,2,OFF,3,3,2,1,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3
70,Admin WH,Daffa Nurichwan,External (new hiring),Linc Contract,WH-CE,Group H,2,2,3,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3
71,Checker,M. Firman firdaus,External (new hiring),OS - Indopsiko,WH-CE,Group H,2,2,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3
73,Checker,Jepriyanto,LINC JKT,JKT,WH-CE,Group H,3,3,3,OFF,3,3,2,1,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3
74,Picker,Riyan Rukmana,External (new hiring),OS - Indopsiko,WH-CE,Group H,OFF,1,1,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3
75,Admin Inventory,Aji Suntomo,Existing (ex Nabati),OS - Indopsiko,All,Non,,,2,2,2,2,2,2,OFF,1,1,1,1,1,1,OFF,3,3,3,3,3,3,OFF,2,2,2,2,OFF,2,OFF,1,1,1,1
76,Admin Inventory,Akmal As'ad,Existing (ex Nabati),Linc Contract,All,Non,,,3,3,3,3,3,3,OFF,2,2,2,2,2,2,OFF,1,1,1,1,1,1,OFF,3,3,3,3,OFF,3,OFF,2,2,2,2
77,Admin Inventory,Achmad Fauzi,Existing (ex Nabati),Linc Contract,All,Non,,,1,1,1,1,1,1,OFF,3,3,3,3,3,3,OFF,2,2,2,2,2,2,OFF,1,1,1,1,OFF,1,OFF,3,3,3,3
78,Stocker,Ahmad Saepul Bahri,Existing (Ex Nabati),Linc Contract,All,Non,,,2,2,2,2,2,2,OFF,1,1,1,1,1,1,OFF,3,3,3,3,3,3,OFF,2,2,2,2,OFF,2,OFF,1,1,1,1
79,Stocker,Ahmad Fadilah,External (new hiring),OS - Indopsiko,All,Non,,,2,2,2,2,2,2,OFF,1,1,1,1,1,1,OFF,3,3,3,3,3,3,OFF,2,2,2,2,OFF,2,OFF,1,1,1,1
80,Stocker,Farhan Faiz Al Muaz,External (new hiring),Linc Contract,All,Non,,,3,3,3,3,3,3,OFF,2,2,2,2,2,2,OFF,1,1,1,1,1,1,OFF,3,3,3,3,OFF,3,OFF,2,2,2,2
81,Stocker,Ade Irawan,Existing (ex Nabati),Linc Contract,All,Non,,,3,3,3,3,3,3,OFF,2,2,2,2,2,2,OFF,1,1,1,1,1,1,OFF,3,3,3,3,OFF,3,OFF,2,2,2,2
82,Stocker,Syaeful Yusuf,Existing (ex Nabati),Linc Contract,All,Non,,,1,1,1,1,1,1,OFF,3,3,3,3,3,3,OFF,2,2,2,2,2,2,OFF,1,1,1,1,OFF,1,OFF,3,3,3,3
83,Stocker,Andi Shahputra,External (new hiring),OS - Indopsiko,All,Non,,,1,1,1,1,1,1,OFF,3,3,3,3,3,3,OFF,2,2,2,2,2,2,OFF,1,1,1,1,OFF,1,OFF,3,3,3,3
84,Stock Transfer,Anggara,External (new hiring),Linc Contract,All,Non,,,OFF,OFF,1,1,2,2,3,3,OFF,OFF,1,1,2,2,3,3,OFF,OFF,1,1,2,2,3,3,OFF,OFF,1,1,2,2,3,3
85,Stock Transfer,Naufal 'Ainurrafiq,External (new hiring),Linc Contract,All,Non,,,3,3,OFF,OFF,1,1,2,2,3,3,OFF,OFF,1,1,2,2,3,3,OFF,OFF,1,1,2,2,3,3,OFF,OFF,1,1,2,2
86,Stock Transfer,Rifky Nurhidayat,External (new hiring),Linc Contract,All,Non,,,2,2,3,3,OFF,OFF,1,1,2,2,3,3,OFF,OFF,1,1,2,2,3,3,OFF,OFF,1,1,2,2,3,3,OFF,OFF,1,1
87,Stock Transfer,M. Haidar Firdaus,External (new hiring),Linc Contract,All,Non,,,1,1,2,2,3,3,OFF,OFF,1,1,2,2,3,3,OFF,OFF,1,1,2,2,3,3,OFF,OFF,1,1,2,2,3,3,OFF,OFF
88,Operator RR,RR1,External (new hiring),SML,WH-A,Non,,,1,1,1,1,1,1,BACKUP,2,2,2,2,2,2,BACKUP,3,3,3,3,3,3,BACKUP,1,1,1,1,1,1,BACKUP,2,2,2,2
89,Operator RR,RR2,External (new hiring),SML,WH-A,Non,,,1,1,1,1,1,1,BACKUP,2,2,2,2,2,2,BACKUP,3,3,3,3,3,3,BACKUP,1,1,1,1,1,1,BACKUP,2,2,2,2
90,Operator RR,RR3,External (new hiring),SML,WH-A,Non,,,1,1,1,1,1,1,BACKUP,2,2,2,2,2,2,BACKUP,3,3,3,3,3,3,BACKUP,1,1,1,1,1,1,BACKUP,2,2,2,2
91,Operator RR,RR4,External (new hiring),SML,WH-A,Non,,,2,2,2,2,2,2,BACKUP,3,3,3,3,3,3,BACKUP,1,1,1,1,1,1,BACKUP,2,2,2,2,2,2,BACKUP,3,3,3,3
92,Operator RR,RR5,External (new hiring),SML,WH-A,Non,,,2,2,2,2,2,2,BACKUP,3,3,3,3,3,3,BACKUP,1,1,1,1,1,1,BACKUP,2,2,2,2,2,2,BACKUP,3,3,3,3
93,Operator RR,RR6,External (new hiring),SML,WH-A,Non,,,2,2,2,2,2,2,BACKUP,3,3,3,3,3,3,BACKUP,1,1,1,1,1,1,BACKUP,2,2,2,2,2,2,BACKUP,3,3,3,3
94,Operator RR,RR7,External (new hiring),SML,WH-A,Non,,,3,3,3,3,3,3,BACKUP,1,1,1,1,1,1,BACKUP,2,2,2,2,2,2,BACKUP,3,3,3,3,3,3,BACKUP,1,1,1,1
95,Operator RR,RR8,External (new hiring),SML,WH-A,Non,,,3,3,3,3,3,3,BACKUP,1,1,1,1,1,1,BACKUP,2,2,2,2,2,2,BACKUP,3,3,3,3,3,3,BACKUP,1,1,1,1
96,Operator RR,RR9,External (new hiring),SML,WH-A,Non,,,3,3,3,3,3,3,BACKUP,1,1,1,1,1,1,BACKUP,2,2,2,2,2,2,BACKUP,3,3,3,3,3,3,BACKUP,1,1,1,1
97,Oparator PM,PM1,External (new hiring),SML,WH-A,Non,,,1,1,1,1,1,1,BACKUP,2,2,2,2,2,2,BACKUP,3,3,3,3,3,3,BACKUP,1,1,1,1,1,1,BACKUP,2,2,2,2
98,Oparator PM,PM2,External (new hiring),SML,WH-A,Non,,,1,1,1,1,1,1,BACKUP,2,2,2,2,2,2,BACKUP,3,3,3,3,3,3,BACKUP,1,1,1,1,1,1,BACKUP,2,2,2,2
99,Oparator PM,PM3,External (new hiring),SML,WH-A,Non,,,2,2,2,2,2,2,BACKUP,3,3,3,3,3,3,BACKUP,1,1,1,1,1,1,BACKUP,2,2,2,2,2,2,BACKUP,3,3,3,3
100,Oparator PM,PM4,External (new hiring),SML,WH-A,Non,,,2,2,2,2,2,2,BACKUP,3,3,3,3,3,3,BACKUP,1,1,1,1,1,1,BACKUP,2,2,2,2,2,2,BACKUP,3,3,3,3
101,Oparator PM,PM5,External (new hiring),SML,WH-A,Non,,,3,3,3,3,3,3,BACKUP,1,1,1,1,1,1,BACKUP,2,2,2,2,2,2,BACKUP,3,3,3,3,3,3,BACKUP,1,1,1,1
102,Oparator PM,PM6,External (new hiring),SML,WH-A,Non,,,3,3,3,3,3,3,BACKUP,1,1,1,1,1,1,BACKUP,2,2,2,2,2,2,BACKUP,3,3,3,3,3,3,BACKUP,1,1,1,1
103,Operator CB,CB1,External (new hiring),SML,WH-A,Non,,,1,1,1,1,1,1,BACKUP,2,2,2,2,2,2,BACKUP,3,3,3,3,3,3,BACKUP,1,1,1,1,1,1,BACKUP,2,2,2,2
104,Operator CB,CB2,External (new hiring),SML,WH-A,Non,,,2,2,2,2,2,2,BACKUP,3,3,3,3,3,3,BACKUP,1,1,1,1,1,1,BACKUP,2,2,2,2,2,2,BACKUP,3,3,3,3
105,Operator CB,CB3,External (new hiring),SML,WH-A,Non,,,3,3,3,3,3,3,BACKUP,1,1,1,1,1,1,BACKUP,2,2,2,2,2,2,BACKUP,3,3,3,3,3,3,BACKUP,1,1,1,1
106,Operator RR,RR10,External (new hiring),SML,WH-C,Non,,,1,1,1,1,1,1,BACKUP,2,2,2,2,2,2,BACKUP,3,3,3,3,3,3,BACKUP,1,1,1,1,1,1,BACKUP,2,2,2,2
107,Operator RR,RR11,External (new hiring),SML,WH-C,Non,,,2,2,2,2,2,2,BACKUP,3,3,3,3,3,3,BACKUP,1,1,1,1,1,1,BACKUP,2,2,2,2,2,2,BACKUP,3,3,3,3
108,Operator RR,RR12,External (new hiring),SML,WH-C,Non,,,3,3,3,3,3,3,BACKUP,1,1,1,1,1,1,BACKUP,2,2,2,2,2,2,BACKUP,3,3,3,3,3,3,BACKUP,1,1,1,1
109,Oparator PM,PM7,External (new hiring),SML,WH-C,Non,,,1,1,1,1,1,1,BACKUP,2,2,2,2,2,2,BACKUP,3,3,3,3,3,3,BACKUP,1,1,1,1,1,1,BACKUP,2,2,2,2
110,Oparator PM,PM7,External (new hiring),SML,WH-C,Non,,,2,2,2,2,2,2,BACKUP,3,3,3,3,3,3,BACKUP,1,1,1,1,1,1,BACKUP,2,2,2,2,2,2,BACKUP,3,3,3,3
111,Oparator PM,PM9,External (new hiring),SML,WH-C,Non,,,3,3,3,3,3,3,BACKUP,1,1,1,1,1,1,BACKUP,2,2,2,2,2,2,BACKUP,3,3,3,3,3,3,BACKUP,1,1,1,1
112,Operator CB,CB3,External (new hiring),SML,WH-C,Non,,,1,1,1,1,1,1,BACKUP,2,2,2,2,2,2,BACKUP,3,3,3,3,3,3,BACKUP,1,1,1,1,1,1,BACKUP,2,2,2,2
113,Operator CB,CB4,External (new hiring),SML,WH-C,Non,,,2,2,2,2,2,2,BACKUP,3,3,3,3,3,3,BACKUP,1,1,1,1,1,1,BACKUP,2,2,2,2,2,2,BACKUP,3,3,3,3
114,Operator CB,CB5,External (new hiring),SML,WH-C,Non,,,3,3,3,3,3,3,BACKUP,1,1,1,1,1,1,BACKUP,2,2,2,2,2,2,BACKUP,3,3,3,3,3,3,BACKUP,1,1,1,1
115,Operator RR,RR13,External (new hiring),SML,WH-E,Non,,,1,1,1,1,1,1,BACKUP,2,2,2,2,2,2,BACKUP,3,3,3,3,3,3,BACKUP,1,1,1,1,1,1,BACKUP,2,2,2,2
116,Operator RR,RR14,External (new hiring),SML,WH-E,Non,,,2,2,2,2,2,2,BACKUP,3,3,3,3,3,3,BACKUP,1,1,1,1,1,1,BACKUP,2,2,2,2,2,2,BACKUP,3,3,3,3
117,Operator RR,RR15,External (new hiring),SML,WH-E,Non,,,3,3,3,3,3,3,BACKUP,1,1,1,1,1,1,BACKUP,2,2,2,2,2,2,BACKUP,3,3,3,3,3,3,BACKUP,1,1,1,1
118,Oparator PM,PM7,External (new hiring),SML,WH-E,Non,,,1,1,1,1,1,1,BACKUP,2,2,2,2,2,2,BACKUP,3,3,3,3,3,3,BACKUP,1,1,1,1,1,1,BACKUP,2,2,2,2
119,Oparator PM,PM7,External (new hiring),SML,WH-E,Non,,,2,2,2,2,2,2,BACKUP,3,3,3,3,3,3,BACKUP,1,1,1,1,1,1,BACKUP,2,2,2,2,2,2,BACKUP,3,3,3,3
120,Oparator PM,PM9,External (new hiring),SML,WH-E,Non,,,3,3,3,3,3,3,BACKUP,1,1,1,1,1,1,BACKUP,2,2,2,2,2,2,BACKUP,3,3,3,3,3,3,BACKUP,1,1,1,1`;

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
      shifts[dateColumns[j]] = String(cols[7 + j] || '').trim().toUpperCase();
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
