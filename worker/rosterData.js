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

const ROSTER_CSV = `No,Position,Name,Source,Company,Warehouse,Group,2026-11-29,2026-11-30,2026-12-01,2026-12-02,2026-12-03,2026-12-04,2026-12-05,2026-12-06,2026-12-07,2026-12-08,2026-12-09,2026-12-10,2026-12-11,2026-12-12,2026-12-13,2026-12-14,2026-12-15,2026-12-16,2026-12-17,2026-12-18,2026-12-19,2026-12-20,2026-12-21,2026-12-22,2026-12-23,2026-12-24,2026-12-25,2026-12-26,2026-12-27,2026-12-28,2026-12-29,2026-12-30,2026-12-31
1,Supervisor,Burhan Habibi,External (new hiring),Linc Contract,All,Group A,3,OFF,2,2,2,2,OFF,1,1,1,1,1,1,2,2,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,OFF,1,1,1,1,OFF,OFF
2,Leader,Teguh Pribadi Juliana,Existing (ex Nabati),Linc Contract,All,Group A,1,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,2,OFF,OFF,1,OFF,1,1,1,1,OFF,OFF
3,Admin WH,Erlan,Existing (ex Nabati),Linc Contract,WH-A,Group A,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,OFF,1,1,1,1,OFF,OFF
4,Admin WH,Ibnu Faldia Galih,External (new hiring),Linc Contract,WH-A,Group A,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,OFF,1,1,1,1,OFF,OFF
5,Admin WH,Irwin Maulana,LINC JKT,JKT,WH-A,Group A,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,OFF,1,1,1,1,OFF,OFF
6,Admin WH,Arif Wijayakusuma,External (new hiring),Linc Contract,WH-CE,Group A,1,OFF,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,OFF,1,1,1,1,OFF,OFF
7,Admin WH,Muhammad Yudhis Pratama,External (new hiring),Linc Contract,WH-CE,Group A,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,OFF,1,1,1,1,OFF,OFF
8,Checker,Muhammad Fatchi Ashari,Existing (ex Nabati),OS - Indopsiko,WH-A,Group A,2,OFF,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,OFF,1,1,1,1,OFF,OFF
9,Checker,Hamdani,LINC JKT,JKT,WH-A,Group A,3,3,OFF,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,OFF,1,1,1,1,OFF,OFF
10,Checker,Rifki Riskika Pratama,External (new hiring),OS - Indopsiko,WH-A,Group A,1,OFF,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,OFF,1,1,1,1,OFF,OFF
11,Checker,Maulana Ishaq,Existing (ex Nabati),OS - Indopsiko,WH-A,Group A,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,OFF,1,1,1,1,OFF,OFF
12,Checker,Ridwan Nurfauz,Existing (ex Nabati),OS - Indopsiko,WH-CE,Group A,2,OFF,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,OFF,1,1,1,1,OFF,OFF
13,Checker,Muhammad fikri hakim aly akbar fathurrohman,Existing (ex Nabati),OS - Indopsiko,WH-CE,Group A,2,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,OFF,1,1,1,1,OFF,OFF
14,Checker,Ibnu Aroby,LINC JKT,JKT,WH-CE,Group A,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,OFF,1,1,1,1,OFF,OFF
15,Picker,Aan Mardiansyah,Existing (ex Nabati),OS - Indopsiko,WH-A,Group A,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,OFF,1,1,1,1,OFF,OFF
16,Picker,Nandang Kurniawan,External (new hiring),OS - Indopsiko,WH-A,Group A,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,OFF,1,1,1,1,OFF,OFF
17,Picker,Adrian,Existing (ex Nabati),OS - Indopsiko,WH-A,Group A,2,OFF,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,OFF,1,1,1,1,OFF,OFF
18,Picker,Entis Sutisna,LINC JKT,JKT,WH-CE,Group A,1,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,OFF,1,1,1,1,OFF,OFF
19,Picker,Akbar Saefulloh,Existing (ex Nabati),OS - Indopsiko,WH-CE,Group A,1,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,OFF,1,1,1,1,OFF,OFF
33,Leader,Firmansyah,External (new hiring),Linc Contract,All,Group B,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,2,2,2,OFF,2,2,OFF,OFF,1,1
39,Supervisor,Sigit Heryanto,External (new hiring),Linc Contract,All,Group B,2,1,1,1,1,OFF,3,3,3,3,3,2,2,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,OFF,2,2,OFF,OFF,1,1
21,Admin WH,Yoga Saefulloh Immamudin,External (new hiring),Linc Contract,WH-A,Group B,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,OFF,2,2,OFF,OFF,1,1
22,Admin WH,Iqbal Agung Pangestu,External (new hiring),Linc Contract,WH-A,Group B,OFF,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,OFF,2,2,OFF,OFF,1,1
25,Admin WH,M. Ilyas,LINC JKT,JKT,WH-A,Group B,OFF,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,OFF,2,2,OFF,OFF,1,1
26,Checker,Asep Jajang,Existing (ex Nabati),OS - Indopsiko,WH-A,Group B,OFF,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,OFF,2,2,OFF,OFF,1,1
27,Checker,Rayhan Suhandu,Existing (ex Nabati),OS - Indopsiko,WH-A,Group B,1,1,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,OFF,2,2,OFF,OFF,1,1
28,Checker,Muhamad Iyan Fauzian,Existing (ex Nabati),OS - Indopsiko,WH-A,Group B,3,OFF,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,OFF,2,2,OFF,OFF,1,1
29,Checker,Doni Muhamad Fatah,Existing (ex Nabati),OS - Indopsiko,WH-A,Group B,OFF,OFF,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,OFF,2,2,OFF,OFF,1,1
35,Picker,Tegar,Existing (ex Nabati),OS - Indopsiko,WH-A,Group B,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,OFF,2,2,OFF,OFF,1,1
36,Picker,Akbar Pratama Septiawan,Existing (ex Nabati),OS - Indopsiko,WH-A,Group B,3,OFF,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,OFF,2,2,OFF,OFF,1,1
23,Admin WH,Aditya Alam Cahya,External (new hiring),Linc Contract,WH-CE,Group B,1,1,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,OFF,2,2,OFF,OFF,1,1
24,Admin WH,Faezal Yanuar Johni Amanah,External (new hiring),Linc Contract,WH-CE,Group B,1,1,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,OFF,2,2,OFF,OFF,1,1
30,Checker,Ma'ruf Arifudin,Existing (ex Nabati),OS - Indopsiko,WH-CE,Group B,3,OFF,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,OFF,2,2,OFF,OFF,1,1
31,Checker,Eggy Firmansyah,Existing (ex Nabati),OS - Indopsiko,WH-CE,Group B,3,3,OFF,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,OFF,2,2,OFF,OFF,1,1
32,Checker,Hafidz Alghifari,LINC JKT,JKT,WH-CE,Group B,OFF,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,OFF,2,2,OFF,OFF,1,1
34,Picker,Dimas Fahlevi,LINC JKT,JKT,WH-CE,Group B,OFF,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,OFF,2,2,OFF,OFF,1,1
38,Picker,Iffat Al Faqiih,Existing (ex Nabati),OS - Indopsiko,WH-CE,Group B,2,OFF,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,OFF,2,2,OFF,OFF,1,1
40,Supervisor,Reka,External (new hiring),Linc Contract,All,Group C,2,3,3,OFF,1,1,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2
41,Leader,De Akbar Nurdiansyah,External (new hiring),Linc Contract,All,Group C,2,2,2,2,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,3,3,3,3,3,OFF,OFF,2,2,2,2
42,Admin WH,Gilar Wahiditya Eka Putra,External (new hiring),Linc Contract,WH-A,Group C,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2
43,Admin WH,Ajeng Putri Wulan Guritno,External (new hiring),Linc Contract,WH-A,Group C,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2
44,Checker,Egi,LINC JKT,JKT,WH-A,Group C,OFF,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2
47,Checker,Rudiyanto,Existing (ex Nabati),OS - Indopsiko,WH-A,Group C,1,1,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2
48,Checker,Muhamad zakifaz,Existing (ex Nabati),OS - Indopsiko,WH-A,Group C,OFF,1,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2
49,Checker,Muhamad Fadli Hidayat,Existing (ex Nabati),OS - Indopsiko,WH-A,Group C,2,OFF,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2
52,Picker,Abdul Jalil,Existing (ex Nabati),OS - Indopsiko,WH-A,Group C,OFF,1,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2
54,Picker,Hendrik Herdiana,External (new hiring),OS - Indopsiko,WH-A,Group C,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2
45,Admin WH,M. Fida Swardika,External (new hiring),Linc Contract,WH-CE,Group C,2,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2
46,Admin WH,Viros Galan,External (new hiring),Linc Contract,WH-CE,Group C,2,2,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2
50,Checker,Raihan Komarudin,External (new hiring),OS - Indopsiko,WH-CE,Group C,OFF,1,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2
51,Checker,Risky Sudrajat,Existing (ex Nabati),OS - Indopsiko,WH-CE,Group C,OFF,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2
53,Checker,Arman Jaelani,LINC JKT,JKT,WH-CE,Group C,OFF,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2
56,Picker,Ali Rahman,Existing (ex Nabati),OS - Indopsiko,WH-CE,Group C,2,OFF,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2
57,Picker,Frizqi Muhammad Syauqi,External (new hiring),OS - Indopsiko,WH-CE,Group C,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2
69,Leader,Ahmad Ahyar,External (new hiring),Linc Contract,All,Group D,OFF,1,1,1,1,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3,OFF,OFF,1,1,1,OFF,OFF,3,3,3,3,3,3
76,Supervisor,Daniel Fernanda,External (new hiring),Linc Contract,All,Group D,1,2,OFF,3,3,3,3,CT,CT,OFF,OFF,3,3,3,3,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3
58,Admin WH,Enok Siti Maesyaroh,External (new hiring),Linc Contract,WH-A,Group D,OFF,3,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3
59,Admin WH,Rija Ainuluthfi,External (new hiring),Linc Contract,WH-A,Group D,2,2,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3
62,Admin WH,Abdul Latif,LINC JKT,JKT,WH-A,Group D,3,3,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3
63,Checker,Mohammad Hasyim,Existing (ex Nabati),OS - Indopsiko,WH-A,Group D,3,3,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3
64,Checker,Rivanny Dicka Febryana,Existing (ex Nabati),OS - Indopsiko,WH-A,Group D,2,3,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3
65,Checker,Gawung Yudhastia,LINC JKT,JKT,WH-A,Group D,2,2,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3
66,Checker,Rizky Firmansah,External (new hiring),OS - Indopsiko,WH-A,Group D,1,3,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3
70,Picker,Osep padilah,Existing (ex Nabati),OS - Indopsiko,WH-A,Group D,2,2,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3
71,Picker,Juhri,External (new hiring),OS - Indopsiko,WH-A,Group D,2,2,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3
60,Admin WH,Alviana Nugraha,External (new hiring),Linc Contract,WH-CE,Group D,1,2,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3
61,Admin WH,Yusril,External (new hiring),Linc Contract,WH-CE,Group D,2,3,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3
67,Checker,SUNARDI,Existing (ex Nabati),OS - Indopsiko,WH-CE,Group D,2,3,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3
68,Checker,M. Firman firdaus,External (new hiring),OS - Indopsiko,WH-CE,Group D,2,OFF,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3
73,Picker,Dhani Hidayat,Existing (ex Nabati),OS - Indopsiko,WH-CE,Group D,3,3,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3
74,Picker,Agus Gunawan,External (new hiring),OS - Indopsiko,WH-CE,Group D,1,1,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3
75,Checker,Jepriyanto,LINC JKT,JKT,WH-CE,Group D,3,3,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3,3,3,3,3,3
77,Leader Admin,Muhammad Suharya,External (new hiring),Linc Contract,All,Non,2,2,OFF,3,3,3,3,OFF,3,3,3,3,3,3,OFF,OFF,2,2,2,2,2,2,OFF,OFF,1,1,1,1,1,1,OFF,OFF,3
78,Admin Inventory,Aji Suntomo,Existing (ex Nabati),OS - Indopsiko,All,Non,,2,2,2,2,2,2,OFF,1,1,1,1,1,1,OFF,3,3,3,3,3,3,OFF,2,2,2,2,OFF,2,OFF,1,1,1,1
79,Admin Inventory,Akmal As'ad,Existing (ex Nabati),Linc Contract,All,Non,,3,3,3,3,3,3,OFF,2,2,2,2,2,2,OFF,1,1,1,1,1,1,OFF,3,3,3,3,OFF,3,OFF,2,2,2,2
80,Admin Inventory,Achmad Fauzi,Existing (ex Nabati),Linc Contract,All,Non,,1,1,1,1,1,1,OFF,3,3,3,3,3,3,OFF,2,2,2,2,2,2,OFF,1,1,1,1,OFF,1,OFF,3,3,3,3
81,Stocker,Ahmad Saepul Bahri,Existing (Ex Nabati),Linc Contract,All,Non,,2,2,2,2,2,2,OFF,1,1,1,1,1,1,OFF,3,3,3,3,3,3,OFF,2,2,2,2,OFF,2,OFF,1,1,1,1
82,Stocker,Ahmad Fadilah,External (new hiring),OS - Indopsiko,All,Non,,2,2,2,2,2,2,OFF,1,1,1,1,1,1,OFF,3,3,3,3,3,3,OFF,2,2,2,2,OFF,2,OFF,1,1,1,1
83,Stocker,Farhan Faiz Al Muaz,External (new hiring),Linc Contract,All,Non,,3,3,3,3,3,3,OFF,2,2,2,2,2,2,OFF,1,1,1,1,1,1,OFF,3,3,3,3,OFF,3,OFF,2,2,2,2
84,Stocker,Ade Irawan,Existing (ex Nabati),Linc Contract,All,Non,,3,3,3,3,3,3,OFF,2,2,2,2,2,2,OFF,1,1,1,1,1,1,OFF,3,3,3,3,OFF,3,OFF,2,2,2,2
85,Stocker,Syaeful Yusuf,Existing (ex Nabati),Linc Contract,All,Non,,1,1,1,1,1,1,OFF,3,3,3,3,3,3,OFF,2,2,2,2,2,2,OFF,1,1,1,1,OFF,1,OFF,3,3,3,3
86,Stocker,Andi Shahputra,External (new hiring),OS - Indopsiko,All,Non,,1,1,1,1,1,1,OFF,3,3,3,3,3,3,OFF,2,2,2,2,2,2,OFF,1,1,1,1,OFF,1,OFF,3,3,3,3
87,Stock Transfer,Anggara,External (new hiring),Linc Contract,All,Non,,OFF,OFF,1,1,2,2,3,3,OFF,OFF,1,1,2,2,3,3,OFF,OFF,1,1,2,2,3,3,OFF,OFF,1,1,2,2,3,3
88,Stock Transfer,Naufal 'Ainurrafiq,External (new hiring),Linc Contract,All,Non,,3,3,OFF,OFF,1,1,2,2,3,3,OFF,OFF,1,1,2,2,3,3,OFF,OFF,1,1,2,2,3,3,OFF,OFF,1,1,2,2
89,Stock Transfer,Rifky Nurhidayat,External (new hiring),Linc Contract,All,Non,,2,2,3,3,OFF,OFF,1,1,2,2,3,3,OFF,OFF,1,1,2,2,3,3,OFF,OFF,1,1,2,2,3,3,OFF,OFF,1,1
90,Stock Transfer,M. Haidar Firdaus,External (new hiring),Linc Contract,All,Non,,1,1,2,2,3,3,OFF,OFF,1,1,2,2,3,3,OFF,OFF,1,1,2,2,3,3,OFF,OFF,1,1,2,2,3,3,OFF,OFF
91,Operator RR,RR1,External (new hiring),SML,WH-A,Non,,1,1,1,1,1,1,BACKUP,2,2,2,2,2,2,BACKUP,3,3,3,3,3,3,BACKUP,1,1,1,1,1,1,BACKUP,2,2,2,2
92,Operator RR,RR2,External (new hiring),SML,WH-A,Non,,1,1,1,1,1,1,BACKUP,2,2,2,2,2,2,BACKUP,3,3,3,3,3,3,BACKUP,1,1,1,1,1,1,BACKUP,2,2,2,2
93,Operator RR,RR3,External (new hiring),SML,WH-A,Non,,1,1,1,1,1,1,BACKUP,2,2,2,2,2,2,BACKUP,3,3,3,3,3,3,BACKUP,1,1,1,1,1,1,BACKUP,2,2,2,2
94,Operator RR,RR4,External (new hiring),SML,WH-A,Non,,2,2,2,2,2,2,BACKUP,3,3,3,3,3,3,BACKUP,1,1,1,1,1,1,BACKUP,2,2,2,2,2,2,BACKUP,3,3,3,3
95,Operator RR,RR5,External (new hiring),SML,WH-A,Non,,2,2,2,2,2,2,BACKUP,3,3,3,3,3,3,BACKUP,1,1,1,1,1,1,BACKUP,2,2,2,2,2,2,BACKUP,3,3,3,3
96,Operator RR,RR6,External (new hiring),SML,WH-A,Non,,2,2,2,2,2,2,BACKUP,3,3,3,3,3,3,BACKUP,1,1,1,1,1,1,BACKUP,2,2,2,2,2,2,BACKUP,3,3,3,3
97,Operator RR,RR7,External (new hiring),SML,WH-A,Non,,3,3,3,3,3,3,BACKUP,1,1,1,1,1,1,BACKUP,2,2,2,2,2,2,BACKUP,3,3,3,3,3,3,BACKUP,1,1,1,1
98,Operator RR,RR8,External (new hiring),SML,WH-A,Non,,3,3,3,3,3,3,BACKUP,1,1,1,1,1,1,BACKUP,2,2,2,2,2,2,BACKUP,3,3,3,3,3,3,BACKUP,1,1,1,1
99,Operator RR,RR9,External (new hiring),SML,WH-A,Non,,3,3,3,3,3,3,BACKUP,1,1,1,1,1,1,BACKUP,2,2,2,2,2,2,BACKUP,3,3,3,3,3,3,BACKUP,1,1,1,1
100,Oparator PM,PM1,External (new hiring),SML,WH-A,Non,,1,1,1,1,1,1,BACKUP,2,2,2,2,2,2,BACKUP,3,3,3,3,3,3,BACKUP,1,1,1,1,1,1,BACKUP,2,2,2,2
101,Oparator PM,PM2,External (new hiring),SML,WH-A,Non,,1,1,1,1,1,1,BACKUP,2,2,2,2,2,2,BACKUP,3,3,3,3,3,3,BACKUP,1,1,1,1,1,1,BACKUP,2,2,2,2
102,Oparator PM,PM3,External (new hiring),SML,WH-A,Non,,2,2,2,2,2,2,BACKUP,3,3,3,3,3,3,BACKUP,1,1,1,1,1,1,BACKUP,2,2,2,2,2,2,BACKUP,3,3,3,3
103,Oparator PM,PM4,External (new hiring),SML,WH-A,Non,,2,2,2,2,2,2,BACKUP,3,3,3,3,3,3,BACKUP,1,1,1,1,1,1,BACKUP,2,2,2,2,2,2,BACKUP,3,3,3,3
104,Oparator PM,PM5,External (new hiring),SML,WH-A,Non,,3,3,3,3,3,3,BACKUP,1,1,1,1,1,1,BACKUP,2,2,2,2,2,2,BACKUP,3,3,3,3,3,3,BACKUP,1,1,1,1
105,Oparator PM,PM6,External (new hiring),SML,WH-A,Non,,3,3,3,3,3,3,BACKUP,1,1,1,1,1,1,BACKUP,2,2,2,2,2,2,BACKUP,3,3,3,3,3,3,BACKUP,1,1,1,1
106,Operator CB,CB1,External (new hiring),SML,WH-A,Non,,1,1,1,1,1,1,BACKUP,2,2,2,2,2,2,BACKUP,3,3,3,3,3,3,BACKUP,1,1,1,1,1,1,BACKUP,2,2,2,2
107,Operator CB,CB2,External (new hiring),SML,WH-A,Non,,2,2,2,2,2,2,BACKUP,3,3,3,3,3,3,BACKUP,1,1,1,1,1,1,BACKUP,2,2,2,2,2,2,BACKUP,3,3,3,3
108,Operator CB,CB3,External (new hiring),SML,WH-A,Non,,3,3,3,3,3,3,BACKUP,1,1,1,1,1,1,BACKUP,2,2,2,2,2,2,BACKUP,3,3,3,3,3,3,BACKUP,1,1,1,1
109,Operator RR,RR10,External (new hiring),SML,WH-C,Non,,1,1,1,1,1,1,BACKUP,2,2,2,2,2,2,BACKUP,3,3,3,3,3,3,BACKUP,1,1,1,1,1,1,BACKUP,2,2,2,2
110,Operator RR,RR11,External (new hiring),SML,WH-C,Non,,2,2,2,2,2,2,BACKUP,3,3,3,3,3,3,BACKUP,1,1,1,1,1,1,BACKUP,2,2,2,2,2,2,BACKUP,3,3,3,3
111,Operator RR,RR12,External (new hiring),SML,WH-C,Non,,3,3,3,3,3,3,BACKUP,1,1,1,1,1,1,BACKUP,2,2,2,2,2,2,BACKUP,3,3,3,3,3,3,BACKUP,1,1,1,1
112,Oparator PM,PM7,External (new hiring),SML,WH-C,Non,,1,1,1,1,1,1,BACKUP,2,2,2,2,2,2,BACKUP,3,3,3,3,3,3,BACKUP,1,1,1,1,1,1,BACKUP,2,2,2,2
113,Oparator PM,PM7,External (new hiring),SML,WH-C,Non,,2,2,2,2,2,2,BACKUP,3,3,3,3,3,3,BACKUP,1,1,1,1,1,1,BACKUP,2,2,2,2,2,2,BACKUP,3,3,3,3
114,Oparator PM,PM9,External (new hiring),SML,WH-C,Non,,3,3,3,3,3,3,BACKUP,1,1,1,1,1,1,BACKUP,2,2,2,2,2,2,BACKUP,3,3,3,3,3,3,BACKUP,1,1,1,1
115,Operator CB,CB3,External (new hiring),SML,WH-C,Non,,1,1,1,1,1,1,BACKUP,2,2,2,2,2,2,BACKUP,3,3,3,3,3,3,BACKUP,1,1,1,1,1,1,BACKUP,2,2,2,2
116,Operator CB,CB4,External (new hiring),SML,WH-C,Non,,2,2,2,2,2,2,BACKUP,3,3,3,3,3,3,BACKUP,1,1,1,1,1,1,BACKUP,2,2,2,2,2,2,BACKUP,3,3,3,3
117,Operator CB,CB5,External (new hiring),SML,WH-C,Non,,3,3,3,3,3,3,BACKUP,1,1,1,1,1,1,BACKUP,2,2,2,2,2,2,BACKUP,3,3,3,3,3,3,BACKUP,1,1,1,1
118,Operator RR,RR13,External (new hiring),SML,WH-E,Non,,1,1,1,1,1,1,BACKUP,2,2,2,2,2,2,BACKUP,3,3,3,3,3,3,BACKUP,1,1,1,1,1,1,BACKUP,2,2,2,2
119,Operator RR,RR14,External (new hiring),SML,WH-E,Non,,2,2,2,2,2,2,BACKUP,3,3,3,3,3,3,BACKUP,1,1,1,1,1,1,BACKUP,2,2,2,2,2,2,BACKUP,3,3,3,3
120,Operator RR,RR15,External (new hiring),SML,WH-E,Non,,3,3,3,3,3,3,BACKUP,1,1,1,1,1,1,BACKUP,2,2,2,2,2,2,BACKUP,3,3,3,3,3,3,BACKUP,1,1,1,1
121,Oparator PM,PM7,External (new hiring),SML,WH-E,Non,,1,1,1,1,1,1,BACKUP,2,2,2,2,2,2,BACKUP,3,3,3,3,3,3,BACKUP,1,1,1,1,1,1,BACKUP,2,2,2,2
122,Oparator PM,PM7,External (new hiring),SML,WH-E,Non,,2,2,2,2,2,2,BACKUP,3,3,3,3,3,3,BACKUP,1,1,1,1,1,1,BACKUP,2,2,2,2,2,2,BACKUP,3,3,3,3
123,Oparator PM,PM9,External (new hiring),SML,WH-E,Non,,3,3,3,3,3,3,BACKUP,1,1,1,1,1,1,BACKUP,2,2,2,2,2,2,BACKUP,3,3,3,3,3,3,BACKUP,1,1,1,1`;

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
      shifts[dateColumns[j]] = rawShift === 'CT' || rawShift === 'CUTI' ? 'OFF' : rawShift;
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
