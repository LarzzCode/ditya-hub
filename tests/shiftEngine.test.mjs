import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const csvFile = fs.readFileSync(path.join(root, 'src/data/defaultScheduleCsv.ts'), 'utf8');

test('Default schedule CSV embeds all 65 active warehouse personnel and Jan 2027 updates', () => {
  assert.ok(csvFile.includes('39,Admin WH,Gilar Wahiditya Eka Putra'));
  assert.ok(csvFile.includes('55,Supervisor,Daniel F Hutauruk'));
  assert.ok(csvFile.includes('3,Admin WH,Erlan,Existing (ex Nabati),Linc Contract,WH-A,Group A'));
  assert.ok(csvFile.includes('27,Picker,Doni Muhamad Fatah,Existing (ex Nabati),OS - Indopsiko,WH-CE,Group B'));
  assert.ok(csvFile.includes('53,Picker,Hendrik Herdiana,External (new hiring),OS - Indopsiko,WH-CE,Group C'));
  assert.ok(csvFile.includes('60,Checker,Ade Suhada'));
  assert.ok(csvFile.includes('64,Picker,Aris Yuniardi'));
  assert.ok(csvFile.includes('41,Checker,Egi,LINC JKT,JKT,WH-A,NON SHIFT'));

  const defaultCsv = csvFile.split('DEFAULT_SCHEDULE_CSV = `')[1].split('`;')[0].trim();
  const workerRosterFile = fs.readFileSync(path.join(root, 'worker/rosterData.js'), 'utf8');
  const workerCsv = workerRosterFile.split('ROSTER_CSV = `')[1].split('`;')[0].trim();
  assert.equal(defaultCsv, workerCsv, 'DEFAULT_SCHEDULE_CSV and worker/rosterData.js ROSTER_CSV must match exactly');

  const rows = defaultCsv.split(/\r?\n/);
  assert.equal(rows.length, 66); // 1 header + 65 active personnel (5 VACANT excluded)
  for (const r of rows) {
    assert.equal(r.split(',').length, 40, `Column count mismatch on row: ${r.slice(0, 40)}`);
  }

  const headerCols = rows[0].split(',');
  const colOf = (isoDate) => headerCols.indexOf(isoDate);
  const byName = (name) => rows.find((l) => l.includes(`,${name},`)).split(',');

  const gilar = byName('Gilar Wahiditya Eka Putra');
  assert.equal(gilar[colOf('2026-12-30')], '2');
  assert.equal(gilar[colOf('2026-12-31')], '2');
  assert.equal(gilar[colOf('2027-01-01')], 'OFF');
  assert.equal(gilar[colOf('2027-01-02')], '2');
  assert.equal(gilar[colOf('2027-01-03')], 'OFF');
  assert.equal(gilar[colOf('2027-01-05')], '1');
  assert.equal(gilar[colOf('2027-01-13')], '3');
  assert.equal(gilar[colOf('2027-01-21')], '2');
  assert.equal(gilar[colOf('2027-01-29')], '1');
  assert.equal(gilar[colOf('2027-01-31')], '1');

  const erlan = byName('Erlan');
  assert.equal(erlan[colOf('2027-01-01')], 'OFF');
  assert.equal(erlan[colOf('2027-01-02')], '3');
  assert.equal(erlan[colOf('2027-01-09')], '2');
  assert.equal(erlan[colOf('2027-01-17')], '1');

  const yoga = byName('Yoga Saefulloh Immamudin');
  assert.equal(yoga[colOf('2026-12-31')], '1');
  assert.equal(yoga[colOf('2027-01-01')], 'OFF');
  assert.equal(yoga[colOf('2027-01-02')], '1');
  assert.equal(yoga[colOf('2027-01-07')], '3');
  assert.equal(yoga[colOf('2027-01-31')], '3');

  const daniel = byName('Daniel F Hutauruk');
  assert.equal(daniel[colOf('2026-12-31')], '3');
  assert.equal(daniel[colOf('2027-01-01')], 'OFF');
  assert.equal(daniel[colOf('2027-01-03')], '2');
  assert.equal(daniel[colOf('2027-01-11')], '1');

  const egi = byName('Egi');
  assert.equal(egi[colOf('2027-01-01')], 'NON');
  assert.equal(egi[colOf('2027-01-02')], '5JK');
  assert.equal(egi[colOf('2027-01-03')], 'OFF');

  const ilyas = byName('M. Ilyas');
  assert.equal(ilyas[colOf('2027-01-02')], 'OFF');
  assert.equal(ilyas[colOf('2027-01-16')], '5JK');
  assert.equal(ilyas[colOf('2027-01-17')], 'OFF');
  assert.equal(ilyas[colOf('2027-01-19')], 'OFF');

  const latif = byName('Abdul Latif');
  assert.equal(latif[colOf('2027-01-11')], 'OFF');
  assert.equal(latif[colOf('2027-01-16')], 'NON');
  assert.equal(latif[colOf('2027-01-18')], 'OFF');
});

test('Codebase and UI copy contain zero em dashes per R-02', () => {
  const filesToScan = [
    'index.html',
    'DESIGN.md',
    'worker/index.js',
    'worker/rosterData.js',
    'src/App.tsx',
    'src/main.tsx',
    'src/index.css',
    'src/lib/shiftEngine.ts',
    'src/lib/publicWarehouseEngine.ts',
    'src/lib/warehouseAttendanceEngine.ts',
    'src/lib/deviceProfileEngine.ts',
    'src/lib/scheduleParser.ts',
    'src/lib/ecosystemData.ts',
    'src/lib/quickFinanceEngine.ts',
    'src/lib/prayerTimesEngine.ts',
    'src/lib/commuteWeather.ts',
    'src/lib/spotlightEngine.ts',
    'src/lib/scheduleShareCard.ts',
    'src/lib/shiftOverlap.ts',
    'src/lib/imageDropUtils.ts',
    'src/lib/skyAtmosphere.ts',
    'src/lib/tapticEngine.ts',
    'src/lib/privacyLock.ts',
    'src/lib/mobileGestures.ts',
    'src/lib/liveActivity.ts',
    'src/lib/lockScreenWidgets.ts',
    'src/lib/iosWebWidgets.ts',
    'src/lib/shiftCalendar.ts',
    'src/lib/homeLayoutEngine.ts',
    'src/lib/p2pRadarEngine.ts',
    'src/components/IosSwitch.tsx',
    'src/components/TapticFocusDialog.tsx',
    'src/components/NativeDialog.tsx',
    'src/components/ScheduleImportDialog.tsx',
    'src/components/FinanceConnectDialog.tsx',
    'src/components/QuickTransactionDialog.tsx',
    'src/components/TasbihHapticDialog.tsx',
    'src/components/AppleShortcutsDialog.tsx',
    'src/components/PersonDetailDialog.tsx',
    'src/components/QuranQuickReaderDialog.tsx',
    'src/components/ScheduleShareDialog.tsx',
    'src/components/ShiftOverlapDialog.tsx',
    'src/components/QuickLinksPanel.tsx',
    'src/components/HandoffPanel.tsx',
    'src/components/UptimeMonitorPanel.tsx',
    'src/components/WorkspaceUtilityDeck.tsx',
    'src/components/TelegramBotDialog.tsx',
    'src/components/StandByModeOverlay.tsx',
    'src/components/SpotlightDialog.tsx',
    'src/components/DityaDropDialog.tsx',
    'src/components/WeatherIcon.tsx',
    'src/components/WeatherRadarDialog.tsx',
    'src/components/LiveSkyAtmosphere.tsx',
    'src/components/PrivacyLockDialog.tsx',
    'src/components/PrivacyLockScreen.tsx',
    'src/components/DynamicIslandLiveActivity.tsx',
    'src/components/ControlCenterDrawer.tsx',
    'src/components/EcosystemWebWidgets.tsx',
    'src/components/ShiftHeroWidget.tsx',
    'src/components/IosShiftMonthCalendar.tsx',
    'src/components/PublicWarehousePortal.tsx',
    'src/components/WarehouseAttendancePanel.tsx',
    'src/components/SpatialTiltCard.tsx',
    'src/components/AirDropRadarPanel.tsx',
    'src/components/AppErrorBoundary.tsx',
  ];
  for (const rel of filesToScan) {
    const content = fs.readFileSync(path.join(root, rel), 'utf8');
    assert.equal(
      content.includes('\u2014'),
      false,
      `Found forbidden em dash in ${rel}`
    );
  }
});

test('UI copy contains zero informal pronouns or Tim Lu phrasing', () => {
  const srcFiles = [
    'src/App.tsx',
    'src/main.tsx',
    'src/lib/shiftEngine.ts',
    'src/lib/publicWarehouseEngine.ts',
    'src/lib/warehouseAttendanceEngine.ts',
    'src/lib/deviceProfileEngine.ts',
    'src/lib/ecosystemData.ts',
    'src/lib/quickFinanceEngine.ts',
    'src/lib/prayerTimesEngine.ts',
    'src/lib/commuteWeather.ts',
    'src/lib/spotlightEngine.ts',
    'src/lib/scheduleShareCard.ts',
    'src/lib/shiftOverlap.ts',
    'src/lib/imageDropUtils.ts',
    'src/lib/skyAtmosphere.ts',
    'src/lib/tapticEngine.ts',
    'src/lib/privacyLock.ts',
    'src/lib/mobileGestures.ts',
    'src/lib/liveActivity.ts',
    'src/lib/lockScreenWidgets.ts',
    'src/lib/iosWebWidgets.ts',
    'src/lib/shiftCalendar.ts',
    'src/lib/homeLayoutEngine.ts',
    'src/lib/p2pRadarEngine.ts',
    'src/components/IosSwitch.tsx',
    'src/components/TapticFocusDialog.tsx',
    'src/components/FinanceConnectDialog.tsx',
    'src/components/QuickTransactionDialog.tsx',
    'src/components/TasbihHapticDialog.tsx',
    'src/components/AppleShortcutsDialog.tsx',
    'src/components/PersonDetailDialog.tsx',
    'src/components/ScheduleImportDialog.tsx',
    'src/components/QuranQuickReaderDialog.tsx',
    'src/components/ScheduleShareDialog.tsx',
    'src/components/ShiftOverlapDialog.tsx',
    'src/components/QuickLinksPanel.tsx',
    'src/components/HandoffPanel.tsx',
    'src/components/UptimeMonitorPanel.tsx',
    'src/components/WorkspaceUtilityDeck.tsx',
    'src/components/TelegramBotDialog.tsx',
    'src/components/StandByModeOverlay.tsx',
    'src/components/SpotlightDialog.tsx',
    'src/components/DityaDropDialog.tsx',
    'src/components/WeatherIcon.tsx',
    'src/components/WeatherRadarDialog.tsx',
    'src/components/LiveSkyAtmosphere.tsx',
    'src/components/PrivacyLockDialog.tsx',
    'src/components/PrivacyLockScreen.tsx',
    'src/components/DynamicIslandLiveActivity.tsx',
    'src/components/ControlCenterDrawer.tsx',
    'src/components/EcosystemWebWidgets.tsx',
    'src/components/ShiftHeroWidget.tsx',
    'src/components/IosShiftMonthCalendar.tsx',
    'src/components/PublicWarehousePortal.tsx',
    'src/components/WarehouseAttendancePanel.tsx',
    'src/components/SpatialTiltCard.tsx',
    'src/components/AirDropRadarPanel.tsx',
    'src/components/AppErrorBoundary.tsx',
  ];
  const forbidden = /\b(gua|lu|lo|elu|gue|tim lu|shift &amp; ritme gua)\b/i;
  for (const rel of srcFiles) {
    const content = fs.readFileSync(path.join(root, rel), 'utf8');
    const match = content.match(forbidden);
    assert.equal(
      match,
      null,
      `Found informal copy "${match?.[0]}" in ${rel}`
    );
  }
});

test('NextUp countdown helpers exist and handle mid-shift, pre-shift, and midnight wrap', async () => {
  const ts = await import('typescript');
  const engineSrc = fs.readFileSync(path.join(root, 'src/lib/shiftEngine.ts'), 'utf8');
  const transpiled = ts.default.transpileModule(engineSrc, {
    compilerOptions: { module: ts.default.ModuleKind.ESNext, target: ts.default.ScriptTarget.ES2022 },
  }).outputText;
  const mod = await import(`data:text/javascript;base64,${Buffer.from(transpiled).toString('base64')}`);

  assert.equal(mod.formatDurationId(0), 'Sebentar lagi');
  assert.equal(mod.formatDurationId(45), '45 menit');
  assert.equal(mod.formatDurationId(120), '2 jam');
  assert.equal(mod.formatDurationId(95), '1 jam 35 menit');

  // 07:00 WIB on Shift 1 (06:00-14:00 active, next commute home at 14:00)
  const midShift1 = mod.getNextUpAgenda('1', '1', 7 * 60);
  assert.equal(midShift1.activeBlock?.id, 's1-work');
  assert.equal(midShift1.activeRemainingMin, 420);
  assert.equal(midShift1.nextBlock.id, 's1-back');
  assert.equal(midShift1.minutesUntilNext, 420);
  assert.equal(midShift1.isTomorrowNext, false);

  // 23:45 WIB on Shift 2 (sleep 23:30-05:30 wraps past midnight, next block tomorrow morning)
  const lateShift2 = mod.getNextUpAgenda('2', 'OFF', 23 * 60 + 45);
  assert.equal(lateShift2.activeBlock?.id, 's2-sleep');
  assert.equal(lateShift2.isTomorrowNext, true);
  assert.equal(lateShift2.nextBlock.id, 'off-quran-am');
  assert.equal(lateShift2.minutesUntilNext, 15 + 285);
});

async function transpileTsToTempDir(relFiles, tempDir) {
  const ts = await import('typescript');
  const queue = [...relFiles];
  const visited = new Set();
  while (queue.length > 0) {
    const rel = queue.shift();
    if (!rel || visited.has(rel)) continue;
    visited.add(rel);
    const fullPath = path.join(root, rel);
    const src = fs.readFileSync(fullPath, 'utf8');
    let out = ts.default.transpileModule(src, {
      compilerOptions: {
        module: ts.default.ModuleKind.ESNext,
        target: ts.default.ScriptTarget.ES2022,
      },
    }).outputText;
    const dirRel = path.posix.dirname(rel.replace(/\\/g, '/'));
    const siblingMatches = [...out.matchAll(/from\s+['"]\.\/([a-zA-Z0-9_-]+)['"]/g)];
    for (const m of siblingMatches) {
      const siblingRel = `${dirRel}/${m[1]}.ts`;
      if (!visited.has(siblingRel) && fs.existsSync(path.join(root, siblingRel))) {
        queue.push(siblingRel);
      }
    }
    out = out.replace(/from ['"]\.\/([a-zA-Z0-9_-]+)['"]/g, "from './$1.mjs'");
    const targetPath = path.join(tempDir, `${path.basename(rel, '.ts')}.mjs`);
    fs.writeFileSync(targetPath, out, 'utf8');
  }
}

test('Commute weather picks exact shift departure/return hours and raincoat alerts', async () => {
  const { pathToFileURL } = await import('node:url');
  const tmpDir = fs.mkdtempSync(path.join(root, 'node_modules', '.ditya-weather-'));
  try {
    await transpileTsToTempDir(['src/lib/shiftEngine.ts', 'src/lib/commuteWeather.ts'], tmpDir);
    const weatherMod = await import(pathToFileURL(path.join(tmpDir, 'commuteWeather.mjs')).href);

    const hourly = {
      time: [
        '2026-12-04T13:00',
        '2026-12-04T21:00',
        '2026-12-04T22:00',
        '2026-12-05T06:00',
      ],
      temperature_2m: [31.2, 26.8, 25.4, 24.1],
      precipitation_probability: [20, 15, 70, 50],
      weather_code: [1, 2, 61, 80],
    };

    const s2 = weatherMod.pickCommuteSlotsForShift('2', '2026-12-04', '2026-12-05', 9, hourly);
    assert.equal(s2.slots.length, 2);
    assert.equal(s2.slots[0].label, 'Berangkat S2');
    assert.equal(s2.slots[1].label, 'Pulang S2');
    assert.equal(s2.slots[1].rainProb, 70);
    assert.equal(s2.needsRaincoat, true);
    assert.equal(s2.advice, 'Siapkan jas hujan sebelum berangkat');

    const s3 = weatherMod.pickCommuteSlotsForShift('3', '2026-12-04', '2026-12-05', 18, hourly);
    assert.equal(s3.slots.length, 2);
    assert.equal(s3.slots[1].timeLabel, '06:00 Besok');
    assert.equal(s3.needsRaincoat, true);

    assert.equal(weatherMod.classifyWeatherScene(0, true), 'clear-day');
    assert.equal(weatherMod.classifyWeatherScene(0, false), 'clear-night');
    assert.equal(weatherMod.classifyWeatherScene(53, true), 'drizzle');
    assert.equal(weatherMod.classifyWeatherScene(63, false), 'rain');
    assert.equal(weatherMod.classifyWeatherScene(95, false), 'thunderstorm');
    assert.equal(weatherMod.classifyWeatherScene(45, true), 'fog');

    assert.ok(s2.current.scene);
    assert.ok(s2.ridingTips.length >= 1);

    const hours = Array.from({ length: 16 }, (_, idx) => `2026-12-05T${String(idx).padStart(2, '0')}:00`);
    const fullHourly = {
      time: hours,
      temperature_2m: hours.map(() => 31),
      precipitation_probability: hours.map(() => 60),
      weather_code: hours.map(() => 61),
      wind_speed_10m: hours.map(() => 28),
    };
    const twelveHour = weatherMod.pickCommuteSlotsForShift('2', '2026-12-05', '2026-12-06', 2, fullHourly);
    assert.equal(twelveHour.hourlyForecast.length, 12);
    assert.equal(twelveHour.hourlyForecast[0].hourLabel, '02:00');
    assert.ok(twelveHour.ridingTips.some((tip) => tip.includes('28 km/j')));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Spotlight query matches personnel tomorrow shifts, roster filters, finance, quran, and tools', async () => {
  const { pathToFileURL } = await import('node:url');
  const tmpDir = fs.mkdtempSync(path.join(root, 'node_modules', '.ditya-spotlight-'));
  try {
    await transpileTsToTempDir(
      ['src/lib/shiftEngine.ts', 'src/lib/ecosystemData.ts', 'src/lib/spotlightEngine.ts'],
      tmpDir
    );
    const spotMod = await import(pathToFileURL(path.join(tmpDir, 'spotlightEngine.mjs')).href);

    const mockDataset = {
      label: 'Mock',
      dates: ['2026-12-04', '2026-12-05'],
      people: [
        {
          id: 'p1',
          no: '1',
          position: 'Admin WH',
          roleGroup: 'Admin WH',
          name: 'Ajeng Pratama',
          source: 'Linc',
          company: 'Linc',
          warehouse: 'WH-A',
          group: 'Group B',
          shifts: { '2026-12-04': '1', '2026-12-05': '2' },
        },
        {
          id: 'p2',
          no: '2',
          position: 'Checker',
          roleGroup: 'Checker',
          name: 'Burhanudin',
          source: 'Linc',
          company: 'Linc',
          warehouse: 'WH-A',
          group: 'Group C',
          shifts: { '2026-12-04': '2', '2026-12-05': '2' },
        },
      ],
    };

    const baseCtx = {
      dataset: mockDataset,
      todayIso: '2026-12-04',
      tomorrowIso: '2026-12-05',
      financeSummary: {
        userEmail: 'gilar@example.com',
        totalBalance: 12500000,
        todayExpense: 45000,
        walletCount: 2,
        fetchedAt: '09:00',
      },
      isStealth: false,
      remindersEnabled: false,
    };

    const ajengBesok = spotMod.querySpotlight('ajeng besok', baseCtx);
    assert.ok(ajengBesok.some((r) => r.title === 'Ajeng Pratama' && r.badge === 'S2'));

    const siapaShift2 = spotMod.querySpotlight('siapa shift 2', baseCtx);
    assert.ok(siapaShift2.some((r) => r.action.type === 'roster_filter' && r.action.rosterTab === '2'));

    const sisaSaldo = spotMod.querySpotlight('sisa saldo', baseCtx);
    assert.ok(sisaSaldo.some((r) => r.action.type === 'navigate' && r.action.view === 'finance'));

    const mulk = spotMod.querySpotlight('al mulk', baseCtx);
    assert.ok(mulk.some((r) => r.action.type === 'quran_reader' && r.action.routineId === 'mulk'));

    const compress = spotMod.querySpotlight('compress gambar', baseCtx);
    assert.ok(compress.some((r) => r.action.type === 'external_url' && r.action.url.includes('image-compressor')));

    const standby = spotMod.querySpotlight('standby', baseCtx);
    assert.ok(standby.some((r) => r.action.type === 'open_standby'));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Sleep transition protocol handles OFF->S3 critical, OFF->S1 prep, and S3 recovery', async () => {
  const { pathToFileURL } = await import('node:url');
  const tmpDir = fs.mkdtempSync(path.join(root, 'node_modules', '.ditya-sleep-'));
  try {
    await transpileTsToTempDir(['src/lib/shiftEngine.ts'], tmpDir);
    const engineMod = await import(pathToFileURL(path.join(tmpDir, 'shiftEngine.mjs')).href);

    const crit = engineMod.buildSleepTransitionProtocol('OFF', '3', '3');
    assert.equal(crit.level, 'transition_critical');
    assert.equal(crit.badge, 'Transisi Shift 3');
    assert.equal(crit.tips.length, 3);

    const prep1 = engineMod.buildSleepTransitionProtocol('OFF', '1', '1');
    assert.equal(prep1.level, 'transition_prep');
    assert.equal(prep1.badge, 'Transisi Shift 1');

    const s3 = engineMod.buildSleepTransitionProtocol('3', 'OFF', 'OFF');
    assert.equal(s3.level, 'transition_prep');
    assert.equal(s3.badge, 'Mode Shift Malam');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Seven-day schedule share card builds 7 consecutive rows and WhatsApp summary', async () => {
  const { pathToFileURL } = await import('node:url');
  const tmpDir = fs.mkdtempSync(path.join(root, 'node_modules', '.ditya-share-'));
  try {
    await transpileTsToTempDir(
      ['src/lib/shiftEngine.ts', 'src/lib/scheduleShareCard.ts'],
      tmpDir
    );
    const shareMod = await import(pathToFileURL(path.join(tmpDir, 'scheduleShareCard.mjs')).href);
    const mockDataset = { label: 'Group C', dates: [], people: [] };

    const rows = shareMod.buildSevenDayScheduleRows(mockDataset, '2026-12-04');
    assert.equal(rows.length, 7);
    assert.equal(rows[0].isoDate, '2026-12-04');
    assert.equal(rows[0].code, '2');
    assert.equal(rows[6].isoDate, '2026-12-10');
    assert.equal(rows[6].code, 'OFF');

    const text = shareMod.buildSevenDayTextSummary(rows);
    assert.ok(text.includes('Gilar Wahiditya Eka Putra'));
    assert.equal(text.includes('\u2014'), false);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Worker /api/quran-sync handler handles CORS, set true/false, and merge with mock KV', async () => {
  const { pathToFileURL } = await import('node:url');
  const workerMod = await import(pathToFileURL(path.join(root, 'worker/index.js')).href);

  const store = new Map();
  const mockEnv = {
    DITYA_SYNC_KV: {
      async get(key, type) {
        const val = store.get(key) ?? null;
        if (!val) return null;
        return type === 'json' ? JSON.parse(val) : val;
      },
      async put(key, val) {
        store.set(key, String(val));
      },
    },
  };

  // Mark waqiah completed from AlQuranPWA origin
  const reqSetTrue = new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/quran-sync', {
    method: 'POST',
    headers: {
      Origin: 'https://alquranpwa.wahidityagilar6.workers.dev',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      mode: 'set',
      date: '2026-12-05',
      routineId: 'waqiah',
      completed: true,
    }),
  });
  const res1 = await workerMod.handleQuranSyncRequest(reqSetTrue, mockEnv);
  assert.equal(res1.status, 200);
  assert.equal(
    res1.headers.get('Access-Control-Allow-Origin'),
    'https://alquranpwa.wahidityagilar6.workers.dev'
  );
  const body1 = await res1.json();
  assert.equal(body1.checks['2026-12-05']?.waqiah, true);

  // Merge another routine from Ditya Hub
  const reqMerge = new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/quran-sync', {
    method: 'POST',
    headers: {
      Origin: 'https://ditya-hub.wahidityagilar6.workers.dev',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      mode: 'merge',
      checks: { '2026-12-05': { mulk: true } },
    }),
  });
  const res2 = await workerMod.handleQuranSyncRequest(reqMerge, mockEnv);
  const body2 = await res2.json();
  assert.equal(body2.checks['2026-12-05']?.waqiah, true);
  assert.equal(body2.checks['2026-12-05']?.mulk, true);

  // Uncheck waqiah explicitly
  const reqUnset = new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/quran-sync', {
    method: 'POST',
    headers: {
      Origin: 'https://alquranpwa.wahidityagilar6.workers.dev',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      mode: 'set',
      date: '2026-12-05',
      routineId: 'waqiah',
      completed: false,
    }),
  });
  const res3 = await workerMod.handleQuranSyncRequest(reqUnset, mockEnv);
  const body3 = await res3.json();
  assert.equal(Boolean(body3.checks['2026-12-05']?.waqiah), false);
  assert.equal(body3.checks['2026-12-05']?.mulk, true);
});

test('Worker /api/drop supports create, list, expiry pruning, delete by id, and clear all', async () => {
  const { pathToFileURL } = await import('node:url');
  const workerMod = await import(pathToFileURL(path.join(root, 'worker/index.js')).href);

  const store = new Map();
  // Seed one expired item to verify pruning
  store.set(
    'ditya_drop_items_v1',
    JSON.stringify([
      {
        id: 'old_expired',
        label: 'Lama',
        content: 'sudah kedaluwarsa',
        createdAt: '2026-12-01T00:00:00.000Z',
        expiresAt: Date.now() - 10_000,
      },
    ])
  );

  const mockEnv = {
    DITYA_SYNC_KV: {
      async get(key, type) {
        const val = store.get(key) ?? null;
        if (!val) return null;
        return type === 'json' ? JSON.parse(val) : val;
      },
      async put(key, val) {
        store.set(key, String(val));
      },
    },
  };

  // POST new drop item
  const reqPost = new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/drop', {
    method: 'POST',
    headers: {
      Origin: 'https://ditya-hub.wahidityagilar6.workers.dev',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      label: 'Nomor DO',
      content: 'DO-2026-88412',
    }),
  });
  const resPost = await workerMod.handleDropRequest(reqPost, mockEnv);
  assert.equal(resPost.status, 201);
  const postData = await resPost.json();
  assert.equal(postData.items.length, 1); // expired item was pruned
  assert.equal(postData.items[0].content, 'DO-2026-88412');

  const createdId = postData.items[0].id;

  // DELETE by id
  const reqDel = new Request(
    `https://ditya-hub.wahidityagilar6.workers.dev/api/drop?id=${encodeURIComponent(createdId)}`,
    { method: 'DELETE' }
  );
  const resDel = await workerMod.handleDropRequest(reqDel, mockEnv);
  assert.equal(resDel.status, 200);
  const delData = await resDel.json();
  assert.equal(delData.items.length, 0);
});

test('Schedule share card supports custom date selection and personnel multi-select', async () => {
  const { pathToFileURL } = await import('node:url');
  const tmpDir = fs.mkdtempSync(path.join(root, 'node_modules', '.ditya-custom-share-'));
  try {
    await transpileTsToTempDir(
      ['src/lib/shiftEngine.ts', 'src/lib/scheduleShareCard.ts'],
      tmpDir
    );
    const shareMod = await import(pathToFileURL(path.join(tmpDir, 'scheduleShareCard.mjs')).href);

    const mockDataset = {
      label: 'Test',
      dates: ['2026-12-06', '2026-12-08', '2026-12-10'],
      people: [
        {
          id: 'gilar',
          no: '29',
          position: 'Admin WH',
          roleGroup: 'Admin WH',
          name: 'Gilar Wahiditya Eka Putra',
          source: 'Linc',
          company: 'Linc',
          warehouse: 'WH-A',
          group: 'Group C',
          shifts: { '2026-12-06': '2', '2026-12-08': '2', '2026-12-10': 'OFF' },
        },
        {
          id: 'ajeng',
          no: '31',
          position: 'Admin WH',
          roleGroup: 'Admin WH',
          name: 'Ajeng Putri Wulan Guritno',
          source: 'Linc',
          company: 'Linc',
          warehouse: 'WH-A',
          group: 'Group C',
          shifts: { '2026-12-06': '2', '2026-12-08': '2', '2026-12-10': 'OFF' },
        },
      ],
    };

    const customRows = shareMod.buildCustomDateScheduleRows(mockDataset, [
      '2026-12-10',
      '2026-12-06',
      '2026-12-06',
    ]);
    assert.equal(customRows.length, 2);
    assert.equal(customRows[0].isoDate, '2026-12-06');
    assert.equal(customRows[1].isoDate, '2026-12-10');

    const peopleRows = shareMod.buildSelectedPeopleRows(
      mockDataset,
      ['gilar', 'ajeng'],
      '2026-12-06'
    );
    assert.equal(peopleRows.length, 2);
    assert.equal(peopleRows[1].code, '2');
    const summaryText = shareMod.buildSelectedPeopleTextSummary(peopleRows, '2026-12-06');
    assert.ok(summaryText.includes('Ajeng Putri Wulan Guritno'));
    assert.equal(summaryText.includes('\u2014'), false);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Worker /api/drop & /api/drop-image support image upload, inline/download fetch, KV cleanup on delete, and MIME validation', async () => {
  const { pathToFileURL } = await import('node:url');
  const workerMod = await import(pathToFileURL(path.join(root, 'worker/index.js')).href);

  const store = new Map();
  const mockEnv = {
    DITYA_SYNC_KV: {
      async get(key, type) {
        const entry = store.get(key) ?? null;
        if (!entry) return null;
        if (type === 'json') return JSON.parse(String(entry.value));
        if (type === 'arrayBuffer') return entry.value;
        return entry.value;
      },
      async getWithMetadata(key, type) {
        const entry = store.get(key) ?? null;
        if (!entry) return { value: null, metadata: null };
        const value = type === 'json' ? JSON.parse(String(entry.value)) : entry.value;
        return { value, metadata: entry.metadata ?? null };
      },
      async put(key, val, opts) {
        const storedVal =
          val instanceof Uint8Array
            ? val.buffer.slice(val.byteOffset, val.byteOffset + val.byteLength)
            : String(val);
        store.set(key, { value: storedVal, metadata: opts?.metadata ?? null });
      },
      async delete(key) {
        store.delete(key);
      },
    },
  };

  // Valid 1x1 PNG data URL
  const png1x1Base64 =
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
  const reqUpload = new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/drop', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      label: 'Surat Jalan',
      content: '',
      imageName: 'surat-jalan.png',
      imageDataUrl: `data:image/png;base64,${png1x1Base64}`,
    }),
  });

  const resUpload = await workerMod.handleDropRequest(reqUpload, mockEnv);
  assert.equal(resUpload.status, 201);
  const uploadJson = await resUpload.json();
  const created = uploadJson.item;
  assert.equal(created.hasImage, true);
  assert.equal(created.imageMime, 'image/png');
  assert.equal(created.imageName, 'surat-jalan.png');
  assert.equal(created.imageUrl, `/api/drop-image?id=${created.id}`);
  assert.ok(store.has(`ditya_drop_img_${created.id}`));

  // Invalid MIME rejected
  const reqBadMime = new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/drop', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      content: '',
      imageDataUrl: 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=',
    }),
  });
  const resBadMime = await workerMod.handleDropRequest(reqBadMime, mockEnv);
  assert.equal(resBadMime.status, 400);

  // Fetch inline image
  const reqImg = new Request(`https://ditya-hub.wahidityagilar6.workers.dev/api/drop-image?id=${created.id}`);
  const resImg = await workerMod.handleDropImageRequest(reqImg, mockEnv);
  assert.equal(resImg.status, 200);
  assert.equal(resImg.headers.get('Content-Type'), 'image/png');
  assert.ok((resImg.headers.get('Content-Disposition') || '').startsWith('inline;'));
  const imgBuf = await resImg.arrayBuffer();
  assert.ok(imgBuf.byteLength > 0);

  // Fetch as attachment download
  const reqImgDl = new Request(
    `https://ditya-hub.wahidityagilar6.workers.dev/api/drop-image?id=${created.id}&download=1`
  );
  const resImgDl = await workerMod.handleDropImageRequest(reqImgDl, mockEnv);
  assert.equal(resImgDl.status, 200);
  assert.ok((resImgDl.headers.get('Content-Disposition') || '').startsWith('attachment;'));

  // Delete item and verify image KV entry is also cleaned up
  const reqDel = new Request(
    `https://ditya-hub.wahidityagilar6.workers.dev/api/drop?id=${encodeURIComponent(created.id)}`,
    { method: 'DELETE' }
  );
  const resDel = await workerMod.handleDropRequest(reqDel, mockEnv);
  assert.equal(resDel.status, 200);
  assert.equal(store.has(`ditya_drop_img_${created.id}`), false);

  // Subsequent image fetch returns 404
  const resMissing = await workerMod.handleDropImageRequest(reqImg, mockEnv);
  assert.equal(resMissing.status, 404);
});

test('imageDropUtils builds accurate QR payloads and offline QR data URLs', async () => {
  const { pathToFileURL } = await import('node:url');
  const tmpDir = fs.mkdtempSync(path.join(root, 'node_modules', '.ditya-imgdrop-'));
  try {
    await transpileTsToTempDir(['src/lib/ecosystemData.ts', 'src/lib/imageDropUtils.ts'], tmpDir);
    const imgDropMod = await import(pathToFileURL(path.join(tmpDir, 'imageDropUtils.mjs')).href);

    const imgQr = imgDropMod.buildDropQrPayload(
      { content: 'Lampiran', hasImage: true, imageUrl: '/api/drop-image?id=drop_123' },
      'https://ditya-hub.wahidityagilar6.workers.dev'
    );
    assert.equal(imgQr.text, 'https://ditya-hub.wahidityagilar6.workers.dev/api/drop-image?id=drop_123');

    const urlQr = imgDropMod.buildDropQrPayload({
      content: 'Cek link ini https://elearning.ut.ac.id sekarang',
      hasImage: false,
    });
    assert.equal(urlQr.text, 'https://elearning.ut.ac.id');

    const textQr = imgDropMod.buildDropQrPayload({
      content: 'DO-2026-9988',
      hasImage: false,
    });
    assert.equal(textQr.text, 'DO-2026-9988');

    const qrDataUrl = await imgDropMod.generateQrDataUrl(textQr.text);
    assert.ok(qrDataUrl.startsWith('data:image/png;base64,'));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('computeShiftOverlap finds OFF, same-shift, and any-equal overlap dates accurately', async () => {
  const { pathToFileURL } = await import('node:url');
  const tmpDir = fs.mkdtempSync(path.join(root, 'node_modules', '.ditya-overlap-'));
  try {
    await transpileTsToTempDir(['src/lib/shiftEngine.ts', 'src/lib/shiftOverlap.ts'], tmpDir);
    const overlapMod = await import(pathToFileURL(path.join(tmpDir, 'shiftOverlap.mjs')).href);

    const mockDataset = {
      label: 'Test',
      dates: ['2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13'],
      people: [
        {
          id: 'p1',
          no: '1',
          position: 'Admin WH',
          roleGroup: 'Admin WH',
          name: 'Gilar Wahiditya',
          source: 'Linc',
          company: 'Linc',
          warehouse: 'WH-A',
          group: 'Group C',
          shifts: {
            '2026-12-10': 'OFF',
            '2026-12-11': '1',
            '2026-12-12': '1',
            '2026-12-13': 'OFF',
          },
        },
        {
          id: 'p2',
          no: '2',
          position: 'Admin WH',
          roleGroup: 'Admin WH',
          name: 'Ajeng Putri',
          source: 'Linc',
          company: 'Linc',
          warehouse: 'WH-A',
          group: 'Group C',
          shifts: {
            '2026-12-10': 'OFF',
            '2026-12-11': '2',
            '2026-12-12': '1',
            '2026-12-13': '1',
          },
        },
      ],
    };

    const offMatches = overlapMod.computeShiftOverlap(mockDataset, ['p1', 'p2'], 'same_off', '2026-12-11');
    assert.equal(offMatches.length, 1);
    assert.equal(offMatches[0].isoDate, '2026-12-10');
    assert.equal(offMatches[0].code, 'OFF');

    const shiftMatches = overlapMod.computeShiftOverlap(mockDataset, ['p1', 'p2'], 'same_shift', '2026-12-11');
    assert.equal(shiftMatches.length, 1);
    assert.equal(shiftMatches[0].isoDate, '2026-12-12');
    assert.equal(shiftMatches[0].code, '1');

    const anyMatches = overlapMod.computeShiftOverlap(mockDataset, ['p1', 'p2'], 'same_any', '2026-12-11');
    assert.equal(anyMatches.length, 2);

    const shareText = overlapMod.buildOverlapShareText(mockDataset.people, shiftMatches, 'same_shift');
    assert.ok(shareText.includes('Gilar Wahiditya'));
    assert.ok(shareText.includes('Shift 1'));
    assert.equal(shareText.includes('\u2014'), false);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Worker /api/shortcuts supports GET defaults, POST create/validate, and DELETE by id', async () => {
  const { pathToFileURL } = await import('node:url');
  const workerMod = await import(pathToFileURL(path.join(root, 'worker/index.js')).href);

  const store = new Map();
  const mockEnv = {
    DITYA_SYNC_KV: {
      async get(key, type) {
        const val = store.get(key) ?? null;
        if (!val) return null;
        return type === 'json' ? JSON.parse(val) : val;
      },
      async put(key, val) {
        store.set(key, String(val));
      },
    },
  };

  const resGet = await workerMod.handleShortcutsRequest(
    new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/shortcuts'),
    mockEnv
  );
  assert.equal(resGet.status, 200);
  const getBody = await resGet.json();
  assert.ok(getBody.items.length >= 4);

  const resBad = await workerMod.handleShortcutsRequest(
    new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/shortcuts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Bad Link', url: 'ftp://example.com', category: 'Kerja' }),
    }),
    mockEnv
  );
  assert.equal(resBad.status, 400);

  const resCreate = await workerMod.handleShortcutsRequest(
    new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/shortcuts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Absensi WH-A',
        url: 'https://example.com/absen',
        category: 'Kerja',
      }),
    }),
    mockEnv
  );
  assert.equal(resCreate.status, 201);
  const createdBody = await resCreate.json();
  assert.equal(createdBody.item.title, 'Absensi WH-A');

  const resDel = await workerMod.handleShortcutsRequest(
    new Request(
      `https://ditya-hub.wahidityagilar6.workers.dev/api/shortcuts?id=${encodeURIComponent(createdBody.item.id)}`,
      { method: 'DELETE' }
    ),
    mockEnv
  );
  assert.equal(resDel.status, 200);
  const delBody = await resDel.json();
  assert.equal(delBody.items.some((x) => x.id === createdBody.item.id), false);
});

test('Worker /api/telegram-briefing builds clean briefing text and sends via mocked Telegram API', async () => {
  const { pathToFileURL } = await import('node:url');
  const workerMod = await import(pathToFileURL(path.join(root, 'worker/index.js')).href);

  const sampleText = workerMod.buildTelegramBriefingText({
    mode: 'morning',
    todayLabel: 'Jum, 11 Des',
    tomorrowLabel: 'Sab, 12 Des',
    todayCode: '1',
    tomorrowCode: '1',
    weather: {
      lines: ['Berangkat (05:00): 25C, Berawan (20% hujan)'],
      needsRaincoat: false,
    },
    quranDoneCount: 1,
  });
  assert.ok(sampleText.includes('Briefing Pagi'));
  assert.ok(sampleText.includes('Shift 1 Pagi'));
  assert.equal(sampleText.includes('\u2014'), false);

  const store = new Map();
  const sentCalls = [];
  const mockEnv = {
    TELEGRAM_BOT_TOKEN: 'dummy-test-token',
    TELEGRAM_CHAT_ID: '123456',
    DITYA_SYNC_KV: {
      async get(key, type) {
        const val = store.get(key) ?? null;
        if (!val) return null;
        return type === 'json' ? JSON.parse(val) : val;
      },
      async put(key, val) {
        store.set(key, String(val));
      },
    },
  };

  const mockFetch = async (url, init) => {
    const strUrl = String(url);
    if (strUrl.includes('open-meteo.com')) {
      return new Response(
        JSON.stringify({
          hourly: {
            time: [],
            temperature_2m: [],
            precipitation_probability: [],
            weather_code: [],
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    sentCalls.push({ url: strUrl, body: JSON.parse(init.body) });
    return new Response(JSON.stringify({ ok: true, result: { message_id: 99 } }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  };

  const resGet = await workerMod.handleTelegramBriefingRequest(
    new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/telegram-briefing'),
    mockEnv,
    mockFetch
  );
  assert.equal(resGet.status, 200);
  const statusJson = await resGet.json();
  assert.equal(statusJson.configured, true);

  const resPost = await workerMod.handleTelegramBriefingRequest(
    new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/telegram-briefing', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'morning' }),
    }),
    mockEnv,
    mockFetch
  );
  assert.equal(resPost.status, 200);
  const postJson = await resPost.json();
  assert.equal(postJson.ok, true);
  assert.equal(sentCalls.length, 1);
  assert.equal(sentCalls[0].body.chat_id, '123456');
  assert.equal(sentCalls[0].body.text.includes('\u2014'), false);
});

test('Telegram 30-min scheduler rules fire exact notifications across OFF, S1, S2, S3, Quran, and Lar Finance', async () => {
  const { pathToFileURL } = await import('node:url');
  const workerMod = await import(pathToFileURL(path.join(root, 'worker/index.js')).href);
  const rosterMod = await import(pathToFileURL(path.join(root, 'worker/rosterData.js')).href);

  // 1. Roster teammate lookup excludes Gilar and includes Group C colleagues
  const teamS2 = rosterMod.findTeammatesForShift('2026-12-04', '2');
  assert.ok(teamS2.groupCTeammates.some((n) => n.includes('Ajeng Putri Wulan Guritno')));
  assert.equal(
    teamS2.groupCTeammates.some((n) => n.includes('Gilar Wahiditya Eka Putra')),
    false
  );
  assert.equal(rosterMod.resolveOwnerShiftFromRosterOrCycle('2026-12-11'), 'OFF');
  assert.equal(rosterMod.resolveOwnerShiftFromRosterOrCycle('2026-12-12'), '1');

  assert.equal(rosterMod.resolveOwnerShiftFromRosterOrCycle('2027-01-01'), 'OFF');
  assert.equal(rosterMod.resolveOwnerShiftFromRosterOrCycle('2027-01-02'), '2');
  assert.equal(rosterMod.resolveOwnerShiftFromRosterOrCycle('2027-01-05'), '1');
  assert.equal(rosterMod.resolveOwnerShiftFromRosterOrCycle('2027-01-13'), '3');

  const teamJan2 = rosterMod.findTeammatesForShift('2027-01-02', '2');
  assert.equal(teamJan2.fromDataset, true);
  assert.ok(teamJan2.groupCTeammates.some((n) => n.includes('Ajeng Putri Wulan Guritno')));
  assert.equal(teamJan2.groupCTeammates.some((n) => n.includes('Gilar Wahiditya Eka Putra')), false);
  assert.equal(teamJan2.groupCTeammates.some((n) => n.includes('Egi')), false);
  assert.equal(teamJan2.groupCTeammates.some((n) => n.includes('Hendrik Herdiana')), false);

  const egiMatches = rosterMod.searchPersonnelRoster('Egi', ['2027-01-01', '2027-01-02', '2027-01-03']);
  assert.ok(egiMatches.length >= 1);
  assert.equal(egiMatches[0].name, 'Egi');
  assert.equal(egiMatches[0].shifts['2027-01-01'], 'NON');
  assert.equal(egiMatches[0].shifts['2027-01-02'], '5JK');
  assert.equal(egiMatches[0].shifts['2027-01-03'], 'OFF');

  const typesAt = (params) =>
    workerMod.determineDueTelegramNotifications(params).map((d) => d.type);

  // 2. 05:00 WIB on OFF -> ONLY daily_status (no pre_depart or pre_return)
  assert.deepEqual(
    typesAt({
      todayIso: '2026-12-11',
      yesterdayIso: '2026-12-10',
      hourWib: 5,
      minuteWib: 0,
      todayCode: 'OFF',
      yesterdayCode: 'OFF',
      quranToday: {},
    }),
    ['daily_status']
  );

  // 3. 12:30 WIB on OFF -> nothing fires; 12:30 WIB on Shift 2 -> pre_depart fires
  assert.deepEqual(
    typesAt({
      todayIso: '2026-12-11',
      yesterdayIso: '2026-12-10',
      hourWib: 12,
      minuteWib: 30,
      todayCode: 'OFF',
      yesterdayCode: 'OFF',
      quranToday: {},
    }),
    []
  );
  assert.deepEqual(
    typesAt({
      todayIso: '2026-12-04',
      yesterdayIso: '2026-12-03',
      hourWib: 12,
      minuteWib: 30,
      todayCode: '2',
      yesterdayCode: 'OFF',
      quranToday: {},
    }),
    ['pre_depart']
  );

  // 4. Shift 1: 04:30 -> pre_depart, 13:00 -> pre_return
  assert.deepEqual(
    typesAt({
      todayIso: '2026-12-12',
      yesterdayIso: '2026-12-11',
      hourWib: 4,
      minuteWib: 30,
      todayCode: '1',
      yesterdayCode: 'OFF',
      quranToday: {},
    }),
    ['pre_depart']
  );
  assert.deepEqual(
    typesAt({
      todayIso: '2026-12-12',
      yesterdayIso: '2026-12-11',
      hourWib: 13,
      minuteWib: 0,
      todayCode: '1',
      yesterdayCode: 'OFF',
      quranToday: {},
    }),
    ['pre_return']
  );

  // 5. Shift 2: 21:00 -> pre_return + finance_recap
  assert.deepEqual(
    typesAt({
      todayIso: '2026-12-04',
      yesterdayIso: '2026-12-03',
      hourWib: 21,
      minuteWib: 0,
      todayCode: '2',
      yesterdayCode: 'OFF',
      quranToday: {},
    }),
    ['pre_return', 'finance_recap']
  );

  // 6. Shift 3 at 20:30 WIB -> pre_depart + quran_night + finance_daily; next morning 05:00 -> daily_status + pre_return
  assert.deepEqual(
    typesAt({
      todayIso: '2026-12-20',
      yesterdayIso: '2026-12-19',
      hourWib: 20,
      minuteWib: 30,
      todayCode: '3',
      yesterdayCode: 'OFF',
      quranToday: {},
    }),
    ['pre_depart', 'quran_night', 'finance_daily']
  );
  assert.deepEqual(
    typesAt({
      todayIso: '2026-12-21',
      yesterdayIso: '2026-12-20',
      hourWib: 5,
      minuteWib: 0,
      todayCode: '3',
      yesterdayCode: '3',
      quranToday: {},
    }),
    ['daily_status', 'pre_return']
  );

  // 7. AlQuran morning (06:00) & night (20:30) respect completion state; Lar Finance always fires at 20:30
  assert.deepEqual(
    typesAt({
      todayIso: '2026-12-11',
      yesterdayIso: '2026-12-10',
      hourWib: 6,
      minuteWib: 0,
      todayCode: 'OFF',
      yesterdayCode: 'OFF',
      quranToday: {},
    }),
    ['quran_morning']
  );
  assert.deepEqual(
    typesAt({
      todayIso: '2026-12-11',
      yesterdayIso: '2026-12-10',
      hourWib: 6,
      minuteWib: 0,
      todayCode: 'OFF',
      yesterdayCode: 'OFF',
      quranToday: { waqiah: true },
    }),
    []
  );
  assert.deepEqual(
    typesAt({
      todayIso: '2026-12-11',
      yesterdayIso: '2026-12-10',
      hourWib: 20,
      minuteWib: 30,
      todayCode: 'OFF',
      yesterdayCode: 'OFF',
      quranToday: { mulk: true, baqarah_last3: true },
    }),
    ['finance_daily']
  );

  // 8. All 6 message templates build cleanly with zero em dashes
  const allTypes = ['daily_status', 'pre_depart', 'pre_return', 'quran_morning', 'quran_night', 'finance_daily'];
  for (const t of allTypes) {
    const msg = workerMod.buildScheduledTelegramMessage({
      type: t,
      todayLabel: 'Jum, 11 Des',
      shiftCode: t === 'daily_status' ? 'OFF' : '2',
      teammates: teamS2,
      weather: { lines: ['Jam Berangkat (13:00 WIB): 30C, Mendung (50% hujan, angin 8 km/j)'], needsRaincoat: true },
      quranToday: {},
    });
    assert.ok(msg.length > 25);
    assert.equal(msg.includes('\u2014'), false, `Em dash found in Telegram message type ${t}`);
  }
});

test('Worker /api/handoff supports POST validation, GET, PATCH done/unread toggle, and DELETE cleanup', async () => {
  const { pathToFileURL } = await import('node:url');
  const workerMod = await import(pathToFileURL(path.join(root, 'worker/index.js')).href);

  const store = new Map();
  const mockEnv = {
    DITYA_SYNC_KV: {
      async get(key, type) {
        const val = store.get(key) ?? null;
        if (!val) return null;
        return type === 'json' ? JSON.parse(val) : val;
      },
      async put(key, val) {
        store.set(key, String(val));
      },
    },
  };

  // Invalid URL -> 400
  const resBad = await workerMod.handleHandoffRequest(
    new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/handoff', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: 'not-a-url', fromDevice: 'HP' }),
    }),
    mockEnv
  );
  assert.equal(resBad.status, 400);

  // Create valid handoff item from HP
  const resPost = await workerMod.handleHandoffRequest(
    new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/handoff', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        url: 'https://example.com/riset-bisnis',
        title: 'Riset Produk',
        note: 'Baca di laptop',
        fromDevice: 'HP',
      }),
    }),
    mockEnv
  );
  assert.equal(resPost.status, 201);
  const postBody = await resPost.json();
  assert.equal(postBody.item.status, 'unread');
  assert.equal(postBody.item.fromDevice, 'HP');

  // Toggle status to done via PATCH
  const resPatch = await workerMod.handleHandoffRequest(
    new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/handoff', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: postBody.item.id, status: 'done' }),
    }),
    mockEnv
  );
  assert.equal(resPatch.status, 200);
  const patchBody = await resPatch.json();
  assert.equal(patchBody.items[0].status, 'done');

  // Clear done items via DELETE ?done=1
  const resClear = await workerMod.handleHandoffRequest(
    new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/handoff?done=1', {
      method: 'DELETE',
    }),
    mockEnv
  );
  assert.equal(resClear.status, 200);
  const clearBody = await resClear.json();
  assert.equal(clearBody.items.length, 0);
});

test('Worker /api/uptime & runUptimeChecks monitor websites and send Telegram down/recovery alerts', async () => {
  const { pathToFileURL } = await import('node:url');
  const workerMod = await import(pathToFileURL(path.join(root, 'worker/index.js')).href);

  const store = new Map();
  const tgAlerts = [];
  let simulateDownUrl = '';

  const mockEnv = {
    TELEGRAM_BOT_TOKEN: 'dummy-test-token',
    TELEGRAM_CHAT_ID: '123456',
    DITYA_SYNC_KV: {
      async get(key, type) {
        const val = store.get(key) ?? null;
        if (!val) return null;
        return type === 'json' ? JSON.parse(val) : val;
      },
      async put(key, val) {
        store.set(key, String(val));
      },
    },
  };

  const mockFetch = async (url, init) => {
    const strUrl = String(url);
    if (strUrl.includes('api.telegram.org')) {
      const body = JSON.parse(init.body);
      tgAlerts.push(body.text);
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    }
    if (simulateDownUrl && strUrl.includes(simulateDownUrl)) {
      return new Response('Service Unavailable', { status: 503 });
    }
    return new Response('OK', { status: 200 });
  };

  // GET default 4 targets
  const resGet = await workerMod.handleUptimeRequest(
    new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/uptime'),
    mockEnv,
    mockFetch
  );
  assert.equal(resGet.status, 200);
  const getBody = await resGet.json();
  assert.equal(getBody.items.length, 4);

  // Reject invalid URL
  const resBad = await workerMod.handleUptimeRequest(
    new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/uptime', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Bad', url: 'ftp://bad.local' }),
    }),
    mockEnv,
    mockFetch
  );
  assert.equal(resBad.status, 400);

  // Add custom target
  const resAdd = await workerMod.handleUptimeRequest(
    new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/uptime', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Toko Gilar', url: 'https://toko.example.com' }),
    }),
    mockEnv,
    mockFetch
  );
  assert.equal(resAdd.status, 201);
  const addBody = await resAdd.json();
  assert.equal(addBody.items.length, 5);
  const customId = addBody.item.id;

  // Simulate site going DOWN -> Telegram alert must be sent
  simulateDownUrl = 'toko.example.com';
  const checkDown = await workerMod.runUptimeChecks(mockEnv, { sendAlerts: true }, mockFetch);
  const tokoDown = checkDown.items.find((i) => i.id === customId);
  assert.equal(tokoDown.latest.ok, false);
  assert.equal(tokoDown.latest.status, 503);
  assert.ok(tgAlerts.some((t) => t.includes('ALERT WEB DOWN') && t.includes('Toko Gilar')));

  // Simulate recovery -> Telegram recovery alert must be sent
  simulateDownUrl = '';
  const checkUp = await workerMod.runUptimeChecks(mockEnv, { sendAlerts: true }, mockFetch);
  const tokoUp = checkUp.items.find((i) => i.id === customId);
  assert.equal(tokoUp.latest.ok, true);
  assert.ok(tgAlerts.some((t) => t.includes('WEB PULIH') && t.includes('Toko Gilar')));

  // Ensure zero em dashes in alerts
  for (const a of tgAlerts) {
    assert.equal(a.includes('\u2014'), false);
  }

  // Delete custom target
  const resDel = await workerMod.handleUptimeRequest(
    new Request(
      `https://ditya-hub.wahidityagilar6.workers.dev/api/uptime?id=${encodeURIComponent(customId)}`,
      { method: 'DELETE' }
    ),
    mockEnv,
    mockFetch
  );
  assert.equal(resDel.status, 200);
  const delBody = await resDel.json();
  assert.equal(delBody.items.some((i) => i.id === customId), false);
});

test('CSS defines .badge utility class and respects R-10 backdrop-filter dose cap', () => {
  const css = fs.readFileSync(path.join(root, 'src/index.css'), 'utf8');
  assert.ok(css.includes('.badge {'), 'Expected .badge base class in src/index.css');
  const standardMatches = css.match(/^\s*backdrop-filter:/gm) || [];
  assert.ok(
    standardMatches.length <= 2,
    `Expected backdrop-filter on <= 2 elements per R-10, found ${standardMatches.length}`
  );
});

test('Worker 2-way Telegram webhook validates secret/chat_id and executes all commands', async () => {
  const wranglerCfg = JSON.parse(fs.readFileSync(path.join(root, 'wrangler.json'), 'utf8'));
  assert.deepEqual(wranglerCfg.triggers?.crons, ['0,30 * * * *']);

  const { pathToFileURL } = await import('node:url');
  const workerMod = await import(
    pathToFileURL(path.join(root, 'worker/index.js')).href
  );

  const kvStore = new Map();
  const mockEnv = {
    TELEGRAM_BOT_TOKEN: '999999:TEST_SECRET_TOKEN_DO_NOT_LEAK',
    TELEGRAM_CHAT_ID: '7717115024',
    DITYA_SYNC_KV: {
      async get(key, type) {
        const val = kvStore.get(key) ?? null;
        if (val === null) return null;
        if (type === 'json') return JSON.parse(val);
        return val;
      },
      async put(key, val) {
        kvStore.set(key, typeof val === 'string' ? val : String(val));
      },
      async delete(key) {
        kvStore.delete(key);
      },
    },
  };

  const tgRequests = [];
  const mockFetch = async (url, init = {}) => {
    const urlStr = String(url);
    if (urlStr.includes('open-meteo.com')) {
      return new Response(
        JSON.stringify({
          hourly: {
            time: [
              '2026-12-11T09:00',
              '2026-12-11T16:00',
              '2026-12-12T05:00',
              '2026-12-12T14:00',
            ],
            temperature_2m: [28, 30, 24, 31],
            precipitation_probability: [15, 25, 10, 60],
            weather_code: [1, 2, 0, 61],
            wind_speed_10m: [8, 12, 6, 14],
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    if (urlStr.startsWith('https://api.telegram.org/')) {
      const parsedBody = init.body ? JSON.parse(init.body) : {};
      tgRequests.push({ url: urlStr, body: parsedBody });
      return new Response(JSON.stringify({ ok: true, result: { url: parsedBody.url || '' } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    return new Response('OK', { status: 200 });
  };

  const validSecret = await workerMod.deriveTelegramWebhookSecret(mockEnv.TELEGRAM_BOT_TOKEN);
  assert.match(validSecret, /^[0-9a-f]{48}$/);

  // 1. Reject invalid or missing secret header with 403
  const resForbidden = await workerMod.handleTelegramWebhookRequest(
    new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/telegram-webhook', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Telegram-Bot-Api-Secret-Token': 'wrong' },
      body: JSON.stringify({ message: { chat: { id: 7717115024 }, text: '/help' } }),
    }),
    mockEnv,
    mockFetch
  );
  assert.equal(resForbidden.status, 403);
  assert.equal(tgRequests.length, 0);

  // 2. Ignore unauthorized chat ID silently
  const resWrongChat = await workerMod.handleTelegramWebhookRequest(
    new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/telegram-webhook', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Telegram-Bot-Api-Secret-Token': validSecret,
      },
      body: JSON.stringify({ message: { chat: { id: 123456789 }, text: '/hariini' } }),
    }),
    mockEnv,
    mockFetch
  );
  assert.equal(resWrongChat.status, 200);
  const wrongChatJson = await resWrongChat.json();
  assert.equal(wrongChatJson.ignored, true);
  assert.equal(tgRequests.length, 0);

  // 3. Test POST /api/telegram-webhook/setup registers webhook + commands cleanly without leaking token
  const resSetup = await workerMod.handleTelegramWebhookSetupRequest(
    new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/telegram-webhook/setup', {
      method: 'POST',
      headers: { Origin: 'https://ditya-hub.wahidityagilar6.workers.dev' },
    }),
    mockEnv,
    mockFetch
  );
  assert.equal(resSetup.status, 200);
  const setupJson = await resSetup.json();
  assert.equal(setupJson.active, true);
  assert.equal(setupJson.callbackEnabled, true);
  assert.equal(setupJson.commandsCount, 19);
  assert.equal(JSON.stringify(setupJson).includes(mockEnv.TELEGRAM_BOT_TOKEN), false);

  const setWhCall = tgRequests.find((r) => r.url.endsWith('/setWebhook'));
  const setCmdCall = tgRequests.find((r) => r.url.endsWith('/setMyCommands'));
  assert.ok(setWhCall);
  assert.equal(setWhCall.body.secret_token, validSecret);
  assert.deepEqual(setWhCall.body.allowed_updates, ['message', 'callback_query']);
  assert.ok(setCmdCall);
  assert.equal(setCmdCall.body.commands.length, 19);
  assert.ok(setCmdCall.body.commands.some((c) => c.command === 'lock'));

  // 4. Execute every command directly via executeTelegramBotCommand (fixed timestamp 2026-12-11 10:00 WIB)
  const fixedNowMs = Date.UTC(2026, 11, 11, 3, 0, 0);
  const opts = { nowMs: fixedNowMs, fetchImpl: mockFetch };

  const helpOut = await workerMod.executeTelegramBotCommand('/help', mockEnv, opts);
  assert.ok(
    helpOut.includes('/hariini') &&
      helpOut.includes('/cari') &&
      helpOut.includes('/ceklis') &&
      helpOut.includes('/lock')
  );

  const lockOut = await workerMod.executeTelegramBotCommand('/lock', mockEnv, opts);
  assert.ok(lockOut.includes('Kunci Paksa Jarak Jauh Aktif'));

  const todayOut = await workerMod.executeTelegramBotCommand('/hariini', mockEnv, opts);
  assert.ok(todayOut.includes('Jum, 11 Des') && todayOut.includes('OFF'));

  const tomorrowOut = await workerMod.executeTelegramBotCommand('/besok', mockEnv, opts);
  assert.ok(tomorrowOut.includes('Sab, 12 Des') && tomorrowOut.includes('Shift 1'));

  const weekOut = await workerMod.executeTelegramBotCommand('/jadwal', mockEnv, opts);
  assert.ok(weekOut.includes('Ritme 7 Hari Kedepan') && weekOut.includes('Kam, 17 Des'));

  const date12Out = await workerMod.executeTelegramBotCommand('/jadwal 12', mockEnv, opts);
  assert.ok(date12Out.includes('2026-12-12') && date12Out.includes('Ajeng Putri Wulan Guritno'));

  const searchOut = await workerMod.executeTelegramBotCommand('/cari Ajeng', mockEnv, opts);
  assert.ok(searchOut.includes('Ajeng Putri Wulan Guritno') && searchOut.includes('WH-A Group C'));

  const weatherOut = await workerMod.executeTelegramBotCommand('/cuaca', mockEnv, opts);
  assert.ok(weatherOut.includes('Pilangsari'));

  const statusOut = await workerMod.executeTelegramBotCommand('/status', mockEnv, opts);
  assert.ok(statusOut.includes('4/4 Online') && statusOut.includes('Lar Finance'));

  const dropOut = await workerMod.executeTelegramBotCommand('/drop Tes catatan telegram', mockEnv, opts);
  assert.ok(dropOut.includes('Tersimpan ke Ditya Drop'));
  const savedDrop = JSON.parse(kvStore.get('ditya_drop_items_v1'));
  assert.equal(savedDrop[0].content, 'Tes catatan telegram');
  assert.equal(savedDrop[0].label, 'Dari Telegram');

  const handoffOut = await workerMod.executeTelegramBotCommand(
    '/handoff https://elearning.ut.ac.id Modul Sesi 3',
    mockEnv,
    opts
  );
  assert.ok(handoffOut.includes('Antrean Handoff') && handoffOut.includes('Modul Sesi 3'));
  const savedHandoff = JSON.parse(kvStore.get('ditya_handoff_items_v1'));
  assert.equal(savedHandoff[0].url, 'https://elearning.ut.ac.id');
  assert.equal(savedHandoff[0].title, 'Modul Sesi 3');

  const ceklisOut = await workerMod.executeTelegramBotCommand('/ceklis waqiah', mockEnv, opts);
  assert.ok(ceklisOut.includes('1/3 Tuntas'));
  const quranOut = await workerMod.executeTelegramBotCommand('/quran', mockEnv, opts);
  assert.ok(
    quranOut.includes("<b>Al-Waqi'ah</b>") &&
      quranOut.includes('(Sudah)') &&
      quranOut.includes('<b>Al-Mulk</b>') &&
      quranOut.includes('(Belum)')
  );

  // Zero em dashes & zero unescaped <-> arrows in all HTML bot responses per R-02 & HTML safety
  for (const reply of [
    helpOut,
    todayOut,
    tomorrowOut,
    weekOut,
    date12Out,
    searchOut,
    weatherOut,
    statusOut,
    dropOut,
    handoffOut,
    ceklisOut,
    quranOut,
  ]) {
    assert.equal(reply.includes('\u2014'), false);
    assert.equal(reply.includes('<->'), false);
    for (const tag of ['b', 'i', 'code', 'blockquote', 'a']) {
      const opens = (reply.match(new RegExp(`<${tag}(?:\\s|>)`, 'g')) || []).length;
      const closes = (reply.match(new RegExp(`</${tag}>`, 'g')) || []).length;
      assert.equal(opens, closes, `Unbalanced <${tag}> tag in reply: ${reply}`);
    }
  }

  // 5. Authorized end-to-end webhook POST /api/telegram-webhook sends HTML reply cleanly
  const resOwnerMsg = await workerMod.handleTelegramWebhookRequest(
    new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/telegram-webhook', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Telegram-Bot-Api-Secret-Token': validSecret,
      },
      body: JSON.stringify({
        message: { chat: { id: 7717115024 }, text: '/cari Ajeng' },
      }),
    }),
    mockEnv,
    mockFetch
  );
  assert.equal(resOwnerMsg.status, 200);
  const ownerResJson = await resOwnerMsg.json();
  assert.equal(ownerResJson.replied, true);
  const sendCall = tgRequests.find((r) => r.url.endsWith('/sendMessage'));
  assert.ok(sendCall);
  assert.equal(sendCall.body.chat_id, '7717115024');
  assert.equal(sendCall.body.parse_mode, 'HTML');
  assert.ok(sendCall.body.text.includes('Ajeng Putri Wulan Guritno'));
});

test('resolveSkyAtmosphere maps WIB hours, weather scenes, and manual overrides accurately', async () => {
  const { pathToFileURL } = await import('node:url');
  const tmpDir = fs.mkdtempSync(path.join(root, 'node_modules', '.ditya-sky-'));
  try {
    await transpileTsToTempDir(['src/lib/skyAtmosphere.ts'], tmpDir);
    const skyMod = await import(pathToFileURL(path.join(tmpDir, 'skyAtmosphere.mjs')).href);

    assert.equal(skyMod.resolveSkyAtmosphere(6 * 60, 'clear-day', 'auto').mood, 'dawn');
    assert.equal(skyMod.resolveSkyAtmosphere(11 * 60, 'clear-day', 'auto').mood, 'day');
    assert.equal(skyMod.resolveSkyAtmosphere(17 * 60 + 15, 'partly-cloudy-day', 'auto').mood, 'sunset');
    assert.equal(skyMod.resolveSkyAtmosphere(21 * 60 + 30, 'clear-night', 'auto').mood, 'night');
    assert.equal(skyMod.resolveSkyAtmosphere(21 * 60 + 30, 'clear-night', 'auto').hasStars, true);

    const rainAuto = skyMod.resolveSkyAtmosphere(11 * 60, 'rain', 'auto');
    assert.equal(rainAuto.mood, 'rain');
    assert.equal(rainAuto.hasRain, true);

    const stormAuto = skyMod.resolveSkyAtmosphere(21 * 60, 'thunderstorm', 'auto');
    assert.equal(stormAuto.mood, 'storm');
    assert.equal(stormAuto.hasStorm, true);

    assert.equal(skyMod.resolveSkyAtmosphere(12 * 60, 'cloudy', 'auto').mood, 'cloudy');
    assert.equal(skyMod.resolveSkyAtmosphere(22 * 60, 'clear-night', 'sunset').mood, 'sunset');

    const offState = skyMod.resolveSkyAtmosphere(12 * 60, 'rain', 'off');
    assert.equal(offState.active, false);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('privacyLock hashes/verifies salted PINs, enforces auto-lock, and tapticEngine returns valid patterns', async () => {
  const { pathToFileURL } = await import('node:url');
  const tmpDir = fs.mkdtempSync(path.join(root, 'node_modules', '.ditya-priv-'));
  try {
    await transpileTsToTempDir(['src/lib/privacyLock.ts', 'src/lib/tapticEngine.ts'], tmpDir);
    const privMod = await import(pathToFileURL(path.join(tmpDir, 'privacyLock.mjs')).href);
    const tapticMod = await import(pathToFileURL(path.join(tmpDir, 'tapticEngine.mjs')).href);

    assert.equal(privMod.isValidPinFormat('1234'), true);
    assert.equal(privMod.isValidPinFormat('123456'), true);
    assert.equal(privMod.isValidPinFormat('123'), false);
    assert.equal(privMod.isValidPinFormat('12a4'), false);

    const saltA = privMod.generateRandomHex(16);
    const saltB = privMod.generateRandomHex(16);
    assert.equal(saltA.length, 32);
    assert.notEqual(saltA, saltB);

    const hashA = await privMod.hashPinWithSalt('2468', saltA);
    const hashB = await privMod.hashPinWithSalt('2468', saltB);
    assert.equal(hashA.length, 64);
    assert.notEqual(hashA, hashB);

    const cfg = {
      enabled: true,
      pinHash: hashA,
      pinSalt: saltA,
      pinLength: 4,
      biometricCredentialId: null,
      biometricLabel: 'Sidik Jari / Windows Hello',
      autoLockMinutes: 5,
      lockOnStartup: true,
    };

    assert.equal(await privMod.verifyPinAgainstConfig('2468', cfg), true);
    assert.equal(await privMod.verifyPinAgainstConfig('9999', cfg), false);

    const baseMs = 1_700_000_000_000;
    assert.equal(privMod.shouldAutoLock(baseMs, baseMs + 50, -1), true);
    assert.equal(privMod.shouldAutoLock(0, baseMs + 50, -1), false);
    assert.equal(privMod.shouldAutoLock(baseMs, baseMs + 10 * 60_000, 0), false);
    assert.equal(privMod.shouldAutoLock(baseMs, baseMs + 2 * 60_000, 5), false);
    assert.equal(privMod.shouldAutoLock(baseMs, baseMs + 5 * 60_000, 5), true);

    const merged = privMod.mergeCloudWithLocalPrivacyLock(
      {
        enabled: true,
        pinHash: hashB,
        pinSalt: saltB,
        pinLength: 4,
        autoLockMinutes: -1,
        lockOnStartup: true,
      },
      { ...cfg, biometricCredentialId: 'local-cred-xyz' }
    );
    assert.equal(merged.pinHash, hashB);
    assert.equal(merged.biometricCredentialId, 'local-cred-xyz');
    assert.equal(merged.autoLockMinutes, -1);
    assert.equal(privMod.mergeCloudWithLocalPrivacyLock(null, cfg), null);

    for (const kind of ['tap', 'toggle', 'success', 'lock', 'error']) {
      const pat = tapticMod.getHapticPattern(kind);
      assert.ok(typeof pat === 'number' || Array.isArray(pat));
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Worker /api/privacy-lock syncs salted PIN config across devices and deletes cleanly', async () => {
  const { pathToFileURL } = await import('node:url');
  const workerMod = await import(pathToFileURL(path.join(root, 'worker/index.js')).href);
  const kvStore = new Map();
  const mockEnv = {
    DITYA_SYNC_KV: {
      async get(key, type) {
        const val = kvStore.get(key) ?? null;
        if (!val) return null;
        return type === 'json' ? JSON.parse(val) : val;
      },
      async put(key, val) {
        kvStore.set(key, String(val));
      },
      async delete(key) {
        kvStore.delete(key);
      },
    },
  };

  const badRes = await workerMod.handlePrivacyLockRequest(
    new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/privacy-lock', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pinHash: 'bad', pinSalt: 'bad', pinLength: 4 }),
    }),
    mockEnv
  );
  assert.equal(badRes.status, 400);

  const validHash = 'a'.repeat(64);
  const validSalt = 'b'.repeat(32);
  const postRes = await workerMod.handlePrivacyLockRequest(
    new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/privacy-lock', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        pinHash: validHash,
        pinSalt: validSalt,
        pinLength: 4,
        autoLockMinutes: -1,
        lockOnStartup: true,
      }),
    }),
    mockEnv
  );
  assert.equal(postRes.status, 200);

  const getRes = await workerMod.handlePrivacyLockRequest(
    new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/privacy-lock'),
    mockEnv
  );
  const getJson = await getRes.json();
  assert.equal(getJson.config.pinHash, validHash);
  assert.equal(getJson.config.autoLockMinutes, -1);

  const delRes = await workerMod.handlePrivacyLockRequest(
    new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/privacy-lock', {
      method: 'DELETE',
    }),
    mockEnv
  );
  assert.equal(delRes.status, 200);

  const getAfter = await workerMod.handlePrivacyLockRequest(
    new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/privacy-lock'),
    mockEnv
  );
  assert.equal((await getAfter.json()).config, null);
});

test('mobileGestures resolves horizontal tab swipes and pull-to-refresh damping accurately', async () => {
  const { pathToFileURL } = await import('node:url');
  const tmpDir = fs.mkdtempSync(path.join(root, 'node_modules', '.ditya-gest-'));
  try {
    await transpileTsToTempDir(['src/lib/mobileGestures.ts'], tmpDir);
    const gestMod = await import(pathToFileURL(path.join(tmpDir, 'mobileGestures.mjs')).href);

    assert.equal(gestMod.resolveSwipeTargetView('home', -120, 12, 220), 'shift');
    assert.equal(gestMod.resolveSwipeTargetView('home', 120, 10, 220), null);
    assert.equal(gestMod.resolveSwipeTargetView('tools', -120, 10, 220), null);
    assert.equal(gestMod.resolveSwipeTargetView('shift', 120, 10, 220), 'home');
    assert.equal(gestMod.resolveSwipeTargetView('home', -90, 95, 220), null);
    assert.equal(gestMod.resolveSwipeTargetView('home', -40, 5, 220), null);
    assert.equal(gestMod.resolveSwipeTargetView('home', -120, 5, 900), null);

    assert.equal(gestMod.computePullRefreshProgress(0).ready, false);
    assert.equal(gestMod.computePullRefreshProgress(100).ready, false);
    const readyState = gestMod.computePullRefreshProgress(160);
    assert.equal(readyState.ready, true);
    assert.equal(readyState.pullPx, 83);

    // Horizontal live drag physics + edge rubber-banding
    assert.equal(gestMod.computeHorizontalDragOffset('home', 3), 0);
    assert.equal(gestMod.computeHorizontalDragOffset('home', 120), 26); // edge rubber band
    assert.equal(gestMod.computeHorizontalDragOffset('home', 400), 36); // edge cap
    assert.equal(gestMod.computeHorizontalDragOffset('tools', -400), -36); // edge cap
    assert.equal(gestMod.computeHorizontalDragOffset('shift', -100), -62); // normal drag
    assert.equal(gestMod.computeHorizontalDragOffset('shift', 300), 110); // normal cap
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('buildLiveActivities prioritizes focus timer, ecosystem sentinel, cloud inbox, and calendar agenda without duplicating weather', async () => {
  const { pathToFileURL } = await import('node:url');
  const tmpDir = fs.mkdtempSync(path.join(root, 'node_modules', '.ditya-live-act-'));
  try {
    await transpileTsToTempDir(
      ['src/lib/tapticEngine.ts', 'src/lib/shiftCalendar.ts', 'src/lib/liveActivity.ts'],
      tmpDir
    );
    const liveMod = await import(pathToFileURL(path.join(tmpDir, 'liveActivity.mjs')).href);

    const activeActs = liveMod.buildLiveActivities({
      focusTimer: {
        active: true,
        running: true,
        label: 'Fokus Kuliah UT',
        durationSec: 1500,
        remainingSec: 900,
      },
      uptimeMonitors: [
        { id: 'dh', name: 'Ditya Hub', status: 'online', latencyMs: 110 },
        { id: 'lar', name: 'Lar Finance', status: 'offline', latencyMs: null },
      ],
      unreadHandoffCount: 2,
      activeDropCount: 1,
      todayIso: '2026-12-14',
      upcomingAgenda: {
        id: 'ag_1',
        title: 'UAS Sistem Informasi',
        category: 'Kuliah UT',
        dateIso: '2026-12-14',
        note: 'Ujian jam 19:00 WIB',
        notifyTelegram: true,
        createdAt: '2026-12-14T00:00:00Z',
      },
    });

    assert.equal(activeActs.length, 4);
    assert.equal(activeActs[0].kind, 'focus_timer');
    assert.equal(activeActs[0].tone, 'focus');
    assert.equal(activeActs[0].progressPercent, 40);
    assert.equal(activeActs[0].ctaTarget, 'open_focus_timer');

    const sentinelItem = activeActs.find((a) => a.kind === 'ecosystem_sentinel');
    assert.equal(sentinelItem.tone, 'danger');
    assert.equal(sentinelItem.ctaTarget, 'open_monitor');

    const inboxItem = activeActs.find((a) => a.kind === 'cloud_inbox');
    assert.equal(inboxItem.ctaTarget, 'open_handoff');
    assert.equal(inboxItem.badge, '3 Baru');

    const agendaItem = activeActs.find((a) => a.kind === 'upcoming_agenda');
    assert.equal(agendaItem.ctaTarget, 'open_jadwal');

    assert.equal(
      activeActs.some((a) => /weather|rain|shift|quran/i.test(a.kind)),
      false
    );

    const healthyActs = liveMod.buildLiveActivities({
      uptimeMonitors: [
        { id: 'dh', name: 'Ditya Hub', status: 'online', latencyMs: 120 },
        { id: 'lar', name: 'Lar Finance', status: 'online', latencyMs: 140 },
      ],
    });
    assert.equal(healthyActs[0].kind, 'ecosystem_sentinel');
    assert.equal(healthyActs[0].tone, 'emerald');
    assert.ok(healthyActs[0].compactSubtitle.includes('130ms'));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('lockScreenWidgets builds shift countdown, weather states, and Quran SVG ring geometry accurately', async () => {
  const { pathToFileURL } = await import('node:url');
  const tmpDir = fs.mkdtempSync(path.join(root, 'node_modules', '.ditya-lockw-'));
  try {
    await transpileTsToTempDir(['src/lib/shiftEngine.ts', 'src/lib/lockScreenWidgets.ts'], tmpDir);
    const engineMod = await import(pathToFileURL(path.join(tmpDir, 'shiftEngine.mjs')).href);
    const lockMod = await import(pathToFileURL(path.join(tmpDir, 'lockScreenWidgets.mjs')).href);

    const nextUpShift2 = engineMod.getNextUpAgenda('2', '2', 16 * 60);
    const model = lockMod.buildLockScreenWidgetsModel({
      timeLabel: '16:00',
      dateLongLabel: 'Minggu, 13 Desember 2026',
      skyLabel: 'Senja',
      shiftCode: '2',
      shiftTitle: 'Shift 2 Siang',
      shiftHours: '14:00 - 22:00 WIB',
      nextUp: nextUpShift2,
      commuteWeather: {
        locationLabel: 'Pilangsari',
        current: {
          tempC: 28.4,
          feelsLikeC: 31,
          humidity: 80,
          windKmh: 10,
          rainProb: 70,
          weatherCode: 61,
          condition: 'Hujan',
          isDay: true,
          scene: 'rain',
        },
        slots: [],
        hourlyForecast: [],
        needsRaincoat: true,
        advice: 'Siapkan jas hujan sebelum berangkat',
        ridingTips: [],
        fetchedAt: '2026-12-13T16:00:00',
      },
      weatherLoading: false,
      quranDoneCount: 2,
      quranTotalCount: 3,
      quranStreakDays: 4,
    });

    assert.equal(model.clockDisplay, '16:00');
    assert.equal(model.atmosphereTag, 'Senja • Pilangsari');
    assert.equal(model.shiftWidget.badge, 'S2');
    assert.ok(model.shiftWidget.countdownText.includes('Sisa dinas'));
    assert.equal(model.weatherWidget.state, 'ready');
    assert.equal(model.weatherWidget.tone, 'amber');
    assert.equal(model.weatherWidget.tempAndCond, '28°C • Hujan');
    assert.equal(model.quranWidget.ratioLabel, '2/3');
    assert.equal(model.quranWidget.allDone, false);
    assert.ok(model.quranWidget.ringDashOffset > 0 && model.quranWidget.ringDashOffset < model.quranWidget.ringCircumference);

    // Loading weather fallback + completed Quran streak
    const nextUpOff = engineMod.getNextUpAgenda('OFF', '1', 21 * 60);
    const offModel = lockMod.buildLockScreenWidgetsModel({
      timeLabel: '21:00 WIB',
      dateLongLabel: 'Senin, 14 Desember 2026',
      skyLabel: 'Malam Berbintang',
      shiftCode: 'OFF',
      shiftTitle: 'Hari Libur Kerja',
      shiftHours: 'Pemulihan Penuh',
      nextUp: nextUpOff,
      commuteWeather: null,
      weatherLoading: true,
      quranDoneCount: 3,
      quranTotalCount: 3,
      quranStreakDays: 5,
    });

    assert.equal(offModel.clockDisplay, '21:00');
    assert.equal(offModel.shiftWidget.badge, 'OFF');
    assert.equal(offModel.shiftWidget.tone, 'emerald');
    assert.equal(offModel.weatherWidget.state, 'loading');
    assert.equal(offModel.weatherWidget.tempAndCond, 'Memuat cuaca...');
    assert.equal(offModel.quranWidget.allDone, true);
    assert.equal(offModel.quranWidget.ringDashOffset, 0);
    assert.equal(offModel.quranWidget.sublabel, 'Streak 5 hari terjaga');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('iosWebWidgets resolves live web health badges, Quran SVG ring, and featured shortcuts cleanly', async () => {
  const { pathToFileURL } = await import('node:url');
  const tmpDir = fs.mkdtempSync(path.join(root, 'node_modules', '.ditya-iosw-'));
  try {
    await transpileTsToTempDir(
      ['src/lib/shiftEngine.ts', 'src/lib/ecosystemData.ts', 'src/lib/iosWebWidgets.ts'],
      tmpDir
    );
    const ecoMod = await import(pathToFileURL(path.join(tmpDir, 'ecosystemData.mjs')).href);
    const widgetMod = await import(pathToFileURL(path.join(tmpDir, 'iosWebWidgets.mjs')).href);

    const onlineBadge = widgetMod.resolveWebHealthBadge(
      [
        {
          id: 'fin',
          name: 'Lar Finance',
          url: 'https://lar-finance.wahidityagilar6.workers.dev',
          latest: { t: '2026-12-13T12:00:00Z', ok: true, status: 200, ms: 118 },
          uptimePct: 100,
          avgMs: 118,
          samples: [],
        },
        {
          id: 'tools',
          name: 'Ditya Tools',
          url: 'https://ditya-tools.vercel.app',
          latest: { t: '2026-12-13T12:00:00Z', ok: false, status: 503, ms: 420 },
          uptimePct: 95,
          avgMs: 220,
          samples: [],
        },
      ],
      'https://lar-finance.wahidityagilar6.workers.dev/',
      'Arus Kas Supabase'
    );
    assert.equal(onlineBadge.state, 'online');
    assert.equal(onlineBadge.label, 'Online • 118 ms');

    const downBadge = widgetMod.resolveWebHealthBadge(
      [
        {
          id: 'tools',
          name: 'Ditya Tools',
          url: 'https://ditya-tools.vercel.app',
          latest: { t: '2026-12-13T12:00:00Z', ok: false, status: 503, ms: 420 },
          uptimePct: 95,
          avgMs: 220,
          samples: [],
        },
      ],
      'https://ditya-tools.vercel.app',
      '7 utilitas bebas iklan'
    );
    assert.equal(downBadge.state, 'down');
    assert.equal(downBadge.label, 'HTTP 503');

    const idleBadge = widgetMod.resolveWebHealthBadge([], 'https://alquranpwa.wahidityagilar6.workers.dev', 'Sinkron Cloud');
    assert.equal(idleBadge.state, 'idle');
    assert.equal(idleBadge.label, 'Sinkron Cloud');

    const qProgress = widgetMod.buildQuranWidgetProgress({ waqiah: true, mulk: false, baqarah_last3: true }, 4);
    assert.equal(qProgress.doneCount, 2);
    assert.equal(qProgress.ratioLabel, '2/3');
    assert.equal(qProgress.allDone, false);
    assert.equal(qProgress.streakLabel, 'Streak 4 hari');
    assert.ok(qProgress.ringDashOffset > 0 && qProgress.ringDashOffset < qProgress.ringCircumference);

    const featured = widgetMod.pickFeaturedDityaTools(ecoMod.DITYA_TOOL_SHORTCUTS);
    assert.equal(featured.length, 3);
    assert.deepEqual(
      featured.map((t) => t.id),
      ['image-to-pdf', 'image-compressor', 'pdf-merge']
    );
    assert.equal(featured[0].shortLabel, 'Foto ke PDF');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('shiftCalendar builds Monday-first monthly grid, 2027 projection, summary, and colleague preview', async () => {
  const { pathToFileURL } = await import('node:url');
  const tmpDir = fs.mkdtempSync(path.join(root, 'node_modules', '.ditya-cal-'));
  try {
    await transpileTsToTempDir(['src/lib/shiftEngine.ts', 'src/lib/shiftCalendar.ts'], tmpDir);
    const engineMod = await import(pathToFileURL(path.join(tmpDir, 'shiftEngine.mjs')).href);
    const calMod = await import(pathToFileURL(path.join(tmpDir, 'shiftCalendar.mjs')).href);
    const { DEFAULT_SCHEDULE_CSV, DEFAULT_SCHEDULE_LABEL } = await import('../src/data/defaultScheduleCsv.ts');
    const parserMod = await (async () => {
      await transpileTsToTempDir(['src/lib/scheduleParser.ts'], tmpDir);
      return import(pathToFileURL(path.join(tmpDir, 'scheduleParser.mjs')).href);
    })();
    const dataset = parserMod.parseDelimitedSchedule(DEFAULT_SCHEDULE_CSV, DEFAULT_SCHEDULE_LABEL);

    // Jan 2027 starts on Friday (leading offset Mon-Thu = 4 days, 31 days -> 35 cells)
    const jan2027 = calMod.buildMonthCalendarGrid({
      year: 2027,
      month: 1,
      dataset,
      todayIso: '2026-12-13',
      selectedIso: '2027-01-15',
      agendas: [
        {
          id: 'ag1',
          dateIso: '2027-01-15',
          title: 'UAS Sistem Informasi UT',
          category: 'Kuliah UT',
          note: 'Jam 19:00 WIB',
          notifyTelegram: true,
          createdAt: '2026-12-13T00:00:00Z',
        },
      ],
    });

    assert.equal(jan2027.cells.length, 35);
    assert.equal(jan2027.cells[0].isoDate, '2026-12-28'); // Monday
    assert.equal(jan2027.cells[0].inCurrentMonth, false);
    const cell01 = jan2027.cells.find((c) => c.isoDate === '2027-01-01');
    assert.ok(cell01);
    assert.equal(cell01.shiftCode, 'OFF');
    assert.equal(cell01.isProjected, false);
    const cell15 = jan2027.cells.find((c) => c.isoDate === '2027-01-15');
    assert.ok(cell15);
    assert.equal(cell15.isSelected, true);
    assert.equal(cell15.isProjected, false);
    assert.equal(cell15.agendas.length, 1);
    assert.equal(
      jan2027.summary.s1Days + jan2027.summary.s2Days + jan2027.summary.s3Days + jan2027.summary.offDays,
      31
    );
    assert.equal(jan2027.summary.agendaCount, 1);

    const feb2027 = calMod.buildMonthCalendarGrid({
      year: 2027,
      month: 2,
      dataset,
      todayIso: '2026-12-13',
      selectedIso: '2027-02-15',
      agendas: [],
    });
    const febCell15 = feb2027.cells.find((c) => c.isoDate === '2027-02-15');
    assert.ok(febCell15);
    assert.equal(febCell15.isProjected, true);

    const nextAg = calMod.findNextUpcomingAgenda(
      [
        { id: 'old', dateIso: '2026-12-10', title: 'Past', category: 'Pribadi', note: '', notifyTelegram: true, createdAt: '' },
        { id: 'next', dateIso: '2027-01-15', title: 'UAS UT', category: 'Kuliah UT', note: '', notifyTelegram: true, createdAt: '' },
      ],
      '2026-12-13'
    );
    assert.equal(nextAg.id, 'next');

    const { colleagues, totalCount } = calMod.pickTodayShiftColleagues(dataset, '2027-01-05', '1');
    assert.ok(totalCount > 10);
    assert.equal(colleagues.length, 4);
    assert.equal(colleagues.some((c) => c.name.includes('Gilar')), false);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Worker /api/agendas stores pinned agendas and runScheduledTelegramChecks sends H-1 & Hari-H reminders', async () => {
  const { pathToFileURL } = await import('node:url');
  const workerMod = await import(pathToFileURL(path.join(root, 'worker/index.js')).href);

  const kvStore = new Map();
  const mockEnv = {
    TELEGRAM_BOT_TOKEN: '123456:TEST_TOKEN',
    TELEGRAM_CHAT_ID: '7717115024',
    DITYA_SYNC_KV: {
      async get(key, type) {
        const val = kvStore.get(key) ?? null;
        if (!val) return null;
        return type === 'json' ? JSON.parse(val) : val;
      },
      async put(key, val) {
        kvStore.set(key, String(val));
      },
    },
  };

  // POST pinned agenda for 2026-12-14
  const postRes = await workerMod.handleAgendasRequest(
    new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/agendas', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        dateIso: '2026-12-14',
        title: 'UAS Sistem Informasi UT',
        category: 'Kuliah UT',
        note: 'Bawa kartu ujian',
        notifyTelegram: true,
      }),
    }),
    mockEnv,
    Date.UTC(2026, 11, 13, 12, 0)
  );
  assert.equal(postRes.status, 201);
  const createdJson = await postRes.json();
  assert.equal(createdJson.agendas.length, 1);

  // Trigger cron at 2026-12-13 20:00 WIB (13:00 UTC) -> should send H-1 reminder for 2026-12-14
  const sentMessages = [];
  const mockFetch = async (url, init) => {
    if (String(url).includes('sendMessage')) {
      sentMessages.push(JSON.parse(init.body));
    }
    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  };

  await workerMod.runScheduledTelegramChecks(mockEnv, Date.UTC(2026, 11, 13, 13, 0), mockFetch);
  assert.ok(sentMessages.some((m) => m.text.includes('Pengingat Agenda Besok (H-1)') && m.text.includes('UAS Sistem Informasi UT')));
  assert.equal(sentMessages.some((m) => m.text.includes('\u2014')), false);

  // DELETE agenda
  const delRes = await workerMod.handleAgendasRequest(
    new Request(`https://ditya-hub.wahidityagilar6.workers.dev/api/agendas?id=${createdJson.item.id}`, {
      method: 'DELETE',
    }),
    mockEnv,
    Date.UTC(2026, 11, 13, 13, 5)
  );
  assert.equal(delRes.status, 200);
  assert.equal((await delRes.json()).agendas.length, 0);
});

test('Home coordinates match CV. Gilar Buana Permai Pilangsari across frontend and worker', async () => {
  const { pathToFileURL } = await import('node:url');
  const tmpDir = fs.mkdtempSync(path.join(root, 'node_modules', '.ditya-home-geo-'));
  try {
    await transpileTsToTempDir(['src/lib/commuteWeather.ts'], tmpDir);
    const wxMod = await import(pathToFileURL(path.join(tmpDir, 'commuteWeather.mjs')).href);
    const workerMod = await import(pathToFileURL(path.join(root, 'worker/index.js')).href);

    assert.equal(wxMod.PILANGSARI_LAT, -6.6150747);
    assert.equal(wxMod.PILANGSARI_LON, 108.2124651);
    assert.equal(wxMod.PILANGSARI_HOME_NAME, 'CV. Gilar Buana Permai');
    assert.equal(workerMod.PILANGSARI_HOME_LAT, -6.6150747);
    assert.equal(workerMod.PILANGSARI_HOME_LON, 108.2124651);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Telegram Bot 2.0 saves sent photos to Ditya Drop and handles inline callback_query actions', async () => {
  const { pathToFileURL } = await import('node:url');
  const workerMod = await import(pathToFileURL(path.join(root, 'worker/index.js')).href);

  const kvStore = new Map();
  const mockEnv = {
    TELEGRAM_BOT_TOKEN: '123456:BOT2_TOKEN',
    TELEGRAM_CHAT_ID: '7717115024',
    DITYA_SYNC_KV: {
      async get(key, type) {
        const val = kvStore.get(key) ?? null;
        if (!val) return null;
        if (type === 'arrayBuffer') return val;
        return type === 'json' ? JSON.parse(val) : val;
      },
      async getWithMetadata(key) {
        const val = kvStore.get(key) ?? null;
        return { value: val, metadata: { contentType: 'image/jpeg', fileName: 'surat.jpg' } };
      },
      async put(key, val) {
        kvStore.set(key, val instanceof Uint8Array ? val : String(val));
      },
      async delete(key) {
        kvStore.delete(key);
      },
    },
  };

  const tgCalls = [];
  const fakeJpegBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]);
  const mockFetch = async (url, init) => {
    const u = String(url);
    if (u.includes('/getFile?')) {
      return new Response(JSON.stringify({ ok: true, result: { file_path: 'photos/surat_jalan.jpg' } }), { status: 200 });
    }
    if (u.includes('/file/bot123456:BOT2_TOKEN/photos/surat_jalan.jpg')) {
      return new Response(fakeJpegBytes, { status: 200 });
    }
    if (u.includes('open-meteo.com')) {
      return new Response(JSON.stringify({ hourly: { time: [], temperature_2m: [], precipitation_probability: [], weather_code: [], wind_speed_10m: [] } }), { status: 200 });
    }
    const parsedBody = init?.body ? JSON.parse(init.body) : null;
    tgCalls.push({ url: u, body: parsedBody });
    return new Response(JSON.stringify({ ok: true, result: { message_id: 99 } }), { status: 200 });
  };

  const validSecret = await workerMod.deriveTelegramWebhookSecret(mockEnv.TELEGRAM_BOT_TOKEN);

  // 1. Send Photo + Caption via webhook -> saved to Ditya Drop + replied with dd:<id> inline button
  const photoWebhookRes = await workerMod.handleTelegramWebhookRequest(
    new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/telegram-webhook', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Telegram-Bot-Api-Secret-Token': validSecret,
      },
      body: JSON.stringify({
        message: {
          message_id: 501,
          chat: { id: 7717115024 },
          caption: 'Surat Jalan WH',
          photo: [{ file_id: 'small_1', file_size: 400 }, { file_id: 'large_1', file_size: 8192 }],
        },
      }),
    }),
    mockEnv,
    mockFetch
  );
  assert.equal(photoWebhookRes.status, 200);
  const photoWebhookJson = await photoWebhookRes.json();
  assert.equal(photoWebhookJson.photoDrop, true);
  assert.ok(photoWebhookJson.itemId.startsWith('drop_'));

  const dropListRes = await workerMod.handleDropRequest(
    new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/drop'),
    mockEnv
  );
  const dropListJson = await dropListRes.json();
  assert.equal(dropListJson.items.length, 1);
  assert.equal(dropListJson.items[0].hasImage, true);
  assert.equal(dropListJson.items[0].source, 'telegram');
  assert.equal(dropListJson.items[0].label, 'Surat Jalan WH');

  const sendPhotoMsg = tgCalls.find((c) => c.url.endsWith('/sendMessage'));
  assert.ok(sendPhotoMsg);
  assert.equal(sendPhotoMsg.body.reply_markup.inline_keyboard[0][0].callback_data, `dd:${photoWebhookJson.itemId}`);
  assert.ok(sendPhotoMsg.body.reply_markup.inline_keyboard[0][0].callback_data.length <= 64);

  // 2. Callback query: q:waqiah checks Al-Waqiah, answers callback, edits message with quran_panel
  const qRes = await workerMod.handleTelegramWebhookRequest(
    new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/telegram-webhook', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Telegram-Bot-Api-Secret-Token': validSecret,
      },
      body: JSON.stringify({
        callback_query: {
          id: 'cb_1',
          from: { id: 7717115024 },
          message: { message_id: 777, chat: { id: 7717115024 } },
          data: 'q:waqiah',
        },
      }),
    }),
    mockEnv,
    mockFetch
  );
  assert.equal(qRes.status, 200);
  assert.ok(tgCalls.some((c) => c.url.endsWith('/answerCallbackQuery') && c.body.callback_query_id === 'cb_1'));
  const editQuran = tgCalls.find((c) => c.url.endsWith('/editMessageText') && c.body.message_id === 777);
  assert.ok(editQuran);
  assert.ok(editQuran.body.text.includes('1/3') || editQuran.body.text.includes('Al-Waqi'));
  assert.equal(editQuran.body.text.includes('\u2014'), false);

  // 3. Callback query: dd:<itemId> deletes item from Ditya Drop
  const delCbRes = await workerMod.handleTelegramCallbackQuery(
    {
      id: 'cb_del',
      message: { message_id: 778, chat: { id: 7717115024 } },
      data: `dd:${photoWebhookJson.itemId}`,
    },
    mockEnv,
    { fetchImpl: mockFetch }
  );
  assert.equal(delCbRes.handled, true);
  assert.equal(delCbRes.action, 'delete_drop');

  const dropAfterDel = await (
    await workerMod.handleDropRequest(new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/drop'), mockEnv)
  ).json();
  assert.equal(dropAfterDel.items.length, 0);
});

test('Worker /api/privacy-lock/passkey enforces PIN authorization, issues WebAuthn options, and validates unknown credentials', async () => {
  const { pathToFileURL } = await import('node:url');
  const workerMod = await import(pathToFileURL(path.join(root, 'worker/index.js')).href);

  const kvStore = new Map();
  const mockEnv = {
    DITYA_SYNC_KV: {
      async get(key, type) {
        const val = kvStore.get(key) ?? null;
        if (!val) return null;
        return type === 'json' ? JSON.parse(val) : val;
      },
      async put(key, val) {
        kvStore.set(key, String(val));
      },
      async delete(key) {
        kvStore.delete(key);
      },
    },
  };

  // Setup SHA-256 PIN '123456'
  const pinSalt = '0123456789abcdef0123456789abcdef';
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${pinSalt}:123456`));
  const pinHash = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');

  await workerMod.handlePrivacyLockRequest(
    new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/privacy-lock', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pinHash, pinSalt, pinLength: 6, autoLockMinutes: -1, lockOnStartup: true }),
    }),
    mockEnv
  );

  // Wrong PIN rejected with 401
  const wrongPinRes = await workerMod.handlePrivacyLockPasskeyRequest(
    new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/privacy-lock/passkey', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'register-options', pin: '000000', label: 'HP Test' }),
    }),
    mockEnv
  );
  assert.equal(wrongPinRes.status, 401);

  // Valid PIN issues registration options with production RP ID
  const okOptRes = await workerMod.handlePrivacyLockPasskeyRequest(
    new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/privacy-lock/passkey', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'register-options', pin: '123456', label: 'HP Test' }),
    }),
    mockEnv,
    Date.UTC(2026, 11, 14, 12, 0)
  );
  assert.equal(okOptRes.status, 200);
  const okOptJson = await okOptRes.json();
  assert.equal(okOptJson.options.rp.id, 'ditya-hub.wahidityagilar6.workers.dev');
  assert.ok(typeof okOptJson.challengeToken === 'string' && okOptJson.options.challenge.length > 10);

  // Seed one mock stored passkey and verify GET /api/privacy-lock strips publicKey
  kvStore.set(
    'ditya_privacy_passkeys_v1',
    JSON.stringify([
      {
        id: 'cred_demo_1',
        publicKey: 'SECRET_PUBLIC_KEY_BYTES',
        counter: 0,
        transports: ['internal'],
        deviceType: 'multiDevice',
        backedUp: true,
        label: 'HP Android',
        createdAt: '2026-12-14T12:00:00Z',
      },
    ])
  );

  const lockCfgRes = await workerMod.handlePrivacyLockRequest(
    new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/privacy-lock'),
    mockEnv
  );
  const lockCfgJson = await lockCfgRes.json();
  assert.equal(lockCfgJson.config.passkeys.length, 1);
  assert.equal(lockCfgJson.config.passkeys[0].label, 'HP Android');
  assert.equal(lockCfgJson.config.passkeys[0].publicKey, undefined);

  // auth-options returns rpId & allowCredentials constrained to cred_demo_1
  const authOptRes = await workerMod.handlePrivacyLockPasskeyRequest(
    new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/privacy-lock/passkey', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'auth-options' }),
    }),
    mockEnv,
    Date.UTC(2026, 11, 14, 12, 1)
  );
  assert.equal(authOptRes.status, 200);
  const authOptJson = await authOptRes.json();
  assert.equal(authOptJson.options.rpId, 'ditya-hub.wahidityagilar6.workers.dev');
  assert.equal(authOptJson.options.allowCredentials[0].id, 'cred_demo_1');

  // auth-verify with unknown credential ID returns 404 (so client triggers signalUnknownCredential)
  const unknownVerifyRes = await workerMod.handlePrivacyLockPasskeyRequest(
    new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/privacy-lock/passkey', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'auth-verify',
        challengeToken: authOptJson.challengeToken,
        credential: { id: 'nonexistent_cred_999' },
      }),
    }),
    mockEnv
  );
  assert.equal(unknownVerifyRes.status, 404);

  // DELETE requires valid PIN and removes credential cleanly
  const badDelRes = await workerMod.handlePrivacyLockPasskeyRequest(
    new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/privacy-lock/passkey?id=cred_demo_1', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin: '999999' }),
    }),
    mockEnv
  );
  assert.equal(badDelRes.status, 401);

  const okDelRes = await workerMod.handlePrivacyLockPasskeyRequest(
    new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/privacy-lock/passkey?id=cred_demo_1', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin: '123456' }),
    }),
    mockEnv
  );
  assert.equal(okDelRes.status, 200);
  assert.equal((await okDelRes.json()).passkeys.length, 0);
});

test('Worker Security Sentinel logs intrusions with 60s alert cooldown, enforces remote-lock PIN, and pre-issues passkeyAuth', async () => {
  const { pathToFileURL } = await import('node:url');
  const workerMod = await import(pathToFileURL(path.join(root, 'worker/index.js')).href);
  const { webcrypto } = await import('node:crypto');

  const store = new Map();
  const mockEnv = {
    TELEGRAM_BOT_TOKEN: '123456:SENTINEL_TOKEN',
    TELEGRAM_CHAT_ID: '7717115024',
    DITYA_SYNC_KV: {
      async get(key, type) {
        const val = store.get(key) ?? null;
        if (!val) return null;
        return type === 'json' ? JSON.parse(val) : val;
      },
      async put(key, val) {
        store.set(key, String(val));
      },
      async delete(key) {
        store.delete(key);
      },
    },
  };

  // Seed enabled PIN (123456) and stored passkey credential
  const pinSalt = 'abcdef0123456789';
  const digest = await webcrypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(`${pinSalt}:123456`)
  );
  const pinHash = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');

  store.set(
    'ditya_privacy_lock_v1',
    JSON.stringify({
      enabled: true,
      pinHash,
      pinSalt,
      pinLength: 6,
      autoLockMinutes: -1,
      lockOnStartup: true,
      autoPromptBiometric: true,
    })
  );
  store.set(
    'ditya_privacy_passkeys_v1',
    JSON.stringify([
      {
        id: 'cred_iphone11_1',
        publicKey: 'pQECAyYgASFYIJl1Z2h-kG0V6A_fakePublicKeyDataForPreIssueTest000111222',
        counter: 1,
        transports: ['internal'],
        deviceType: 'singleDevice',
        backedUp: true,
        label: 'iPhone 11 (Face ID)',
        createdAt: '2026-12-14T10:00:00Z',
      },
    ])
  );

  // 1. GET /api/privacy-lock pre-issues passkeyAuth challenge + autoPromptBiometric
  const lockGetRes = await workerMod.handlePrivacyLockRequest(
    new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/privacy-lock', {
      method: 'GET',
    }),
    mockEnv,
    Date.UTC(2026, 11, 14, 5, 0, 0)
  );
  assert.equal(lockGetRes.status, 200);
  const lockGetJson = await lockGetRes.json();
  assert.equal(lockGetJson.config.autoPromptBiometric, true);
  assert.ok(lockGetJson.config.passkeyAuth?.challengeToken?.startsWith('pka_'));
  assert.ok(lockGetJson.config.passkeyAuth?.options?.challenge);

  // 2. Intrusion reporting sends Telegram alert once and suppresses duplicate within 60s
  const sentMessages = [];
  const mockFetch = async (url, init) => {
    const body = init?.body ? JSON.parse(init.body) : {};
    sentMessages.push({ url: String(url), body });
    return new Response(JSON.stringify({ ok: true, result: { message_id: 101 } }), { status: 200 });
  };

  const intrudeReq = () =>
    new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/privacy-lock/sentinel', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'CF-Connecting-IP': '103.10.20.30',
        'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari/604.1',
      },
      body: JSON.stringify({ action: 'intrusion', attempts: 3 }),
    });

  const firstIntrusion = await workerMod.handlePrivacySentinelRequest(
    intrudeReq(),
    mockEnv,
    Date.UTC(2026, 11, 14, 5, 1, 0),
    mockFetch
  );
  assert.equal(firstIntrusion.status, 200);
  const firstJson = await firstIntrusion.json();
  assert.equal(firstJson.telegramAlertSent, true);
  assert.equal(firstJson.sentinel.intrusionTotal, 1);
  assert.equal(sentMessages.length, 1);
  assert.equal(sentMessages[0].body.reply_markup.inline_keyboard[0][0].callback_data, 'sec:lock');

  const secondIntrusion = await workerMod.handlePrivacySentinelRequest(
    intrudeReq(),
    mockEnv,
    Date.UTC(2026, 11, 14, 5, 1, 20),
    mockFetch
  );
  const secondJson = await secondIntrusion.json();
  assert.equal(secondJson.telegramAlertSent, false);
  assert.equal(sentMessages.length, 1);

  // 3. Remote lock validates PIN (401 on wrong PIN, 200 + updates forceLockAt on right PIN)
  const badRemoteLock = await workerMod.handlePrivacySentinelRequest(
    new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/privacy-lock/sentinel', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'remote-lock', pin: '000000' }),
    }),
    mockEnv,
    Date.UTC(2026, 11, 14, 5, 2, 0),
    mockFetch
  );
  assert.equal(badRemoteLock.status, 401);

  const okRemoteLock = await workerMod.handlePrivacySentinelRequest(
    new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/privacy-lock/sentinel', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'remote-lock', pin: '123456' }),
    }),
    mockEnv,
    Date.UTC(2026, 11, 14, 5, 3, 0),
    mockFetch
  );
  assert.equal(okRemoteLock.status, 200);
  const remoteLockJson = await okRemoteLock.json();
  assert.equal(remoteLockJson.forceLockAt, '2026-12-14T05:03:00.000Z');

  // 4. Telegram inline callbacks sec:lock & sec:log work cleanly
  const secLogCb = await workerMod.handleTelegramCallbackQuery(
    {
      id: 'cb_sec_log',
      data: 'sec:log',
      from: { id: 7717115024 },
      message: { message_id: 101, chat: { id: 7717115024 } },
    },
    mockEnv,
    { nowMs: Date.UTC(2026, 11, 14, 5, 4, 0), fetchImpl: mockFetch }
  );
  assert.equal(secLogCb.handled, true);
  assert.equal(secLogCb.action, 'sec_log');

  const secLockCb = await workerMod.handleTelegramCallbackQuery(
    {
      id: 'cb_sec_lock',
      data: 'sec:lock',
      from: { id: 7717115024 },
      message: { message_id: 101, chat: { id: 7717115024 } },
    },
    mockEnv,
    { nowMs: Date.UTC(2026, 11, 14, 5, 5, 0), fetchImpl: mockFetch }
  );
  assert.equal(secLockCb.handled, true);
  assert.equal(secLockCb.action, 'sec_lock');
  assert.equal(secLockCb.forceLockAt, '2026-12-14T05:05:00.000Z');
});

test('privacyLock strips hybrid transport on iOS and keeps unconsumed preIssued challenge on NotAllowedError', async () => {
  const { pathToFileURL } = await import('node:url');
  const tmpDir = fs.mkdtempSync(path.join(root, 'node_modules', '.ditya-ios-pk-'));
  try {
    await transpileTsToTempDir(['src/lib/privacyLock.ts'], tmpDir);
    const privMod = await import(pathToFileURL(path.join(tmpDir, 'privacyLock.mjs')).href);

    const iosNormalized = privMod.normalizeAllowCredentialsForDevice(
      [{ id: 'hh0ON5HAFXj7_Z8V6_fyDw7pW3c', type: 'public-key', transports: ['internal', 'hybrid'] }],
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1'
    );
    assert.deepEqual(iosNormalized[0].transports, ['internal']);

    const winNormalized = privMod.normalizeAllowCredentialsForDevice(
      [{ id: 'hh0ON5HAFXj7_Z8V6_fyDw7pW3c', type: 'public-key', transports: ['internal', 'hybrid'] }],
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/134.0.0.0'
    );
    assert.deepEqual(winNormalized[0].transports, ['internal', 'hybrid']);

    // Simulate NotAllowedError inside navigator.credentials.get with pre-issued auth: consumedChallenge stays false
    const origWindow = globalThis.window;
    const origNav = globalThis.navigator;
    try {
      globalThis.window = { PublicKeyCredential: function PublicKeyCredential() {} };
      Object.defineProperty(globalThis, 'navigator', {
        configurable: true,
        value: {
          userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X)',
          credentials: {
            get: async () => {
              const err = new Error('NotAllowed');
              err.name = 'NotAllowedError';
              throw err;
            },
          },
        },
      });

      const outcome = await privMod.authenticateWithCloudPasskey(undefined, {
        challengeToken: 'pka_test_unconsumed',
        options: {
          challenge: 'dGVzdC1jaGFsbGVuZ2U',
          rpId: 'ditya-hub.wahidityagilar6.workers.dev',
          allowCredentials: [{ id: 'hh0ON5HAFXj7_Z8V6_fyDw7pW3c', type: 'public-key', transports: ['internal', 'hybrid'] }],
        },
      });
      assert.equal(outcome.verified, false);
      assert.equal(outcome.cancelled, true);
      assert.equal(outcome.consumedChallenge, false);
    } finally {
      globalThis.window = origWindow;
      Object.defineProperty(globalThis, 'navigator', { configurable: true, value: origNav });
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Worker Ditya AirDrop Pro supports multi-format binary files, 3d/pinned TTL, PDF inline, PATCH pin, and Telegram doc sync', async () => {
  const { pathToFileURL } = await import('node:url');
  const workerMod = await import(pathToFileURL(path.join(root, 'worker/index.js')).href);
  const tmpDir = fs.mkdtempSync(path.join(root, 'node_modules', '.ditya-airdrop-'));
  try {
    await transpileTsToTempDir(['src/lib/ecosystemData.ts', 'src/lib/imageDropUtils.ts'], tmpDir);
    const utilsMod = await import(pathToFileURL(path.join(tmpDir, 'imageDropUtils.mjs')).href);

    // Client classification check
    const xlsxMeta = utilsMod.validateAndClassifyDropFile({
      name: 'jadwal-wh.xlsx',
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      size: 4096,
    });
    assert.equal(xlsxMeta.category, 'spreadsheet');
    assert.equal(xlsxMeta.monogram, 'XLS');
    assert.throws(() =>
      utilsMod.validateAndClassifyDropFile({ name: 'evil.html', type: 'text/html', size: 100 })
    );

    const store = new Map();
    const mockEnv = {
      TELEGRAM_BOT_TOKEN: '123456:AIRDROP_BOT',
      TELEGRAM_CHAT_ID: '7717115024',
      DITYA_SYNC_KV: {
        async get(key, type) {
          const entry = store.get(key) ?? null;
          if (!entry) return null;
          if (type === 'json') return JSON.parse(String(entry.value));
          if (type === 'arrayBuffer') return entry.value;
          return entry.value;
        },
        async getWithMetadata(key, type) {
          const entry = store.get(key) ?? null;
          if (!entry) return { value: null, metadata: null };
          const value = type === 'json' ? JSON.parse(String(entry.value)) : entry.value;
          return { value, metadata: entry.metadata ?? null };
        },
        async put(key, val, opts) {
          const storedVal =
            val instanceof Uint8Array
              ? val.buffer.slice(val.byteOffset, val.byteOffset + val.byteLength)
              : String(val);
          store.set(key, { value: storedVal, metadata: opts?.metadata ?? null });
        },
        async delete(key) {
          store.delete(key);
        },
      },
    };

    const t0 = Date.UTC(2026, 11, 15, 10, 0, 0);

    // 1. Reject dangerous HTML file on /api/drop-file
    const badFileRes = await workerMod.handleDropFileUploadRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/drop-file?name=trap.html', {
        method: 'POST',
        headers: { 'Content-Type': 'text/html' },
        body: new TextEncoder().encode('<script>alert(1)</script>'),
      }),
      mockEnv,
      t0
    );
    assert.equal(badFileRes.status, 400);

    // 2. Upload PDF with 3d retention -> GET allows inline + nosniff
    const pdfRes = await workerMod.handleDropFileUploadRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/drop-file?name=modul-ut.pdf&ttl=3d&label=Modul+UT', {
        method: 'POST',
        headers: { 'Content-Type': 'application/pdf' },
        body: new TextEncoder().encode('%PDF-1.4\n%test'),
      }),
      mockEnv,
      t0
    );
    assert.equal(pdfRes.status, 201);
    const pdfJson = await pdfRes.json();
    assert.equal(pdfJson.item.fileCategory, 'pdf');
    assert.equal(pdfJson.item.ttlMode, '3d');
    assert.equal(pdfJson.item.pinned, false);

    const getPdfRes = await workerMod.handleDropImageRequest(
      new Request(`https://ditya-hub.wahidityagilar6.workers.dev${pdfJson.item.fileUrl}`),
      mockEnv
    );
    assert.equal(getPdfRes.status, 200);
    assert.equal(getPdfRes.headers.get('Content-Type'), 'application/pdf');
    assert.equal(getPdfRes.headers.get('X-Content-Type-Options'), 'nosniff');
    assert.ok((getPdfRes.headers.get('Content-Disposition') || '').startsWith('inline;'));

    // 3. Upload XLSX with 24h TTL -> forces attachment even without ?download=1
    const xlsxRes = await workerMod.handleDropFileUploadRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/drop-file?name=shift.xlsx&ttl=24h', {
        method: 'POST',
        headers: { 'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' },
        body: new Uint8Array([0x50, 0x4b, 0x03, 0x04]),
      }),
      mockEnv,
      t0 + 1000
    );
    assert.equal(xlsxRes.status, 201);
    const xlsxJson = await xlsxRes.json();
    const getXlsxRes = await workerMod.handleDropImageRequest(
      new Request(`https://ditya-hub.wahidityagilar6.workers.dev${xlsxJson.item.fileUrl}`),
      mockEnv
    );
    assert.equal(getXlsxRes.status, 200);
    assert.ok((getXlsxRes.headers.get('Content-Disposition') || '').startsWith('attachment;'));

    // 4. PATCH /api/drop pins PDF permanently, and 25 hours later 24h XLSX expires while PDF survives
    const patchRes = await workerMod.handleDropRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/drop', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: pdfJson.item.id, pinned: true }),
      }),
      mockEnv,
      t0 + 2000
    );
    assert.equal(patchRes.status, 200);
    const patchJson = await patchRes.json();
    assert.equal(patchJson.item.pinned, true);
    assert.equal(patchJson.item.expiresAt, 0);

    // 5. Telegram sends an Excel document with #pin caption -> saved to AirDrop Pro
    const tgFetch = async (url) => {
      const u = String(url);
      if (u.includes('/getFile?')) {
        return new Response(JSON.stringify({ ok: true, result: { file_path: 'documents/rekap.xlsx' } }), { status: 200 });
      }
      if (u.includes('/file/bot123456:AIRDROP_BOT/documents/rekap.xlsx')) {
        return new Response(new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x14]), { status: 200 });
      }
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    };
    const tgSaved = await workerMod.saveTelegramPhotoDrop(
      mockEnv,
      {
        caption: 'Rekap Stok Desember #pin',
        document: {
          file_id: 'doc_xlsx_1',
          file_name: 'rekap-stok.xlsx',
          mime_type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          file_size: 512,
        },
      },
      t0 + 3000,
      mockEnv.TELEGRAM_BOT_TOKEN,
      tgFetch
    );
    assert.equal(tgSaved.ok, true);
    assert.equal(tgSaved.item.fileCategory, 'spreadsheet');
    assert.equal(tgSaved.item.pinned, true);
    assert.equal(tgSaved.item.label, 'Rekap Stok Desember');

    // 6. Add unpinned item + DELETE ?unpinned=1 preserves both pinned items and clears unpinned
    const laterRes = await workerMod.handleDropRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/drop?unpinned=1', {
        method: 'DELETE',
      }),
      mockEnv,
      t0 + 4000
    );
    assert.equal(laterRes.status, 200);
    const laterJson = await laterRes.json();
    assert.equal(laterJson.items.length, 2);
    assert.ok(laterJson.items.every((i) => i.pinned === true));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Public Warehouse Portal engine and route isolation protect private modules', async () => {
  const { pathToFileURL } = await import('node:url');
  const tmpDir = fs.mkdtempSync(path.join(root, 'node_modules', '.ditya-jwh-'));
  try {
    await transpileTsToTempDir(
      [
        'src/lib/shiftEngine.ts',
        'src/data/defaultScheduleCsv.ts',
        'src/lib/scheduleParser.ts',
        'src/lib/publicWarehouseEngine.ts',
      ],
      tmpDir
    );
    const engine = await import(pathToFileURL(path.join(tmpDir, 'publicWarehouseEngine.mjs')).href);
    const parser = await import(pathToFileURL(path.join(tmpDir, 'scheduleParser.mjs')).href);
    const csvMod = await import(pathToFileURL(path.join(tmpDir, 'defaultScheduleCsv.mjs')).href);

    assert.equal(engine.isPublicWarehouseRoute('/jadwal-wh'), true);
    assert.equal(engine.isPublicWarehouseRoute('/jadwal-wh/'), true);
    assert.equal(engine.isPublicWarehouseRoute('/JADWAL-WH'), true);
    assert.equal(engine.isPublicWarehouseRoute('/'), false);
    assert.equal(engine.isPublicWarehouseRoute('/jadwal'), false);

    // Duty shift active calculation across Shift 1, 2, 3, and past-midnight Shift 3
    const s1 = engine.getActiveDutyShiftInfo(8 * 60 + 30);
    assert.equal(s1.activeShift, '1');
    assert.equal(s1.nextShift, '2');
    assert.equal(s1.usesPreviousCalendarDateForNightShift, false);

    const s2 = engine.getActiveDutyShiftInfo(16 * 60);
    assert.equal(s2.activeShift, '2');
    assert.equal(s2.nextShift, '3');

    const s3Late = engine.getActiveDutyShiftInfo(23 * 60 + 15);
    assert.equal(s3Late.activeShift, '3');
    assert.equal(s3Late.usesPreviousCalendarDateForNightShift, false);

    const s3AfterMidnight = engine.getActiveDutyShiftInfo(2 * 60 + 30);
    assert.equal(s3AfterMidnight.activeShift, '3');
    assert.equal(s3AfterMidnight.usesPreviousCalendarDateForNightShift, true);

    const shiftMod = await import(pathToFileURL(path.join(tmpDir, 'shiftEngine.mjs')).href);
    assert.equal(shiftMod.normalizeShiftCode('NON'), 'NON');
    assert.equal(shiftMod.normalizeShiftCode('5JK'), '5JK');
    assert.equal(shiftMod.normalizeShiftCode('SJK'), '5JK');

    // Parse full 65-person schedule and verify headcounts, filter, matrix, and spotlight
    const ds = parser.parseDelimitedSchedule(csvMod.DEFAULT_SCHEDULE_CSV, csvMod.DEFAULT_SCHEDULE_LABEL);
    assert.equal(ds.people.length, 65);

    const countsJan1 = engine.computeDailyShiftHeadcounts(ds, '2027-01-01', 'SEMUA');
    assert.equal(countsJan1.total, 65);
    assert.equal(countsJan1.off, 59);
    assert.equal(countsJan1.mid, 6);
    assert.equal(countsJan1.s1, 0);
    assert.equal(countsJan1.s2, 0);
    assert.equal(countsJan1.s3, 0);

    const countsJan2 = engine.computeDailyShiftHeadcounts(ds, '2027-01-02', 'SEMUA');
    assert.equal(countsJan2.total, 65);
    assert.equal(countsJan2.s1 + countsJan2.s2 + countsJan2.s3 + countsJan2.off + countsJan2.mid, 65);
    assert.equal(countsJan2.s1, 15);
    assert.equal(countsJan2.s2, 15);
    assert.equal(countsJan2.s3, 15);
    assert.equal(countsJan2.off, 16);
    assert.equal(countsJan2.mid, 4);

    const erlan = ds.people.find((p) => p.name === 'Erlan');
    assert.ok(erlan);
    const filtered = engine.filterPublicPersonnel(ds, {
      dateIso: '2027-01-02',
      warehouseTab: 'WH-A',
      groupFilter: 'Group A',
      pinnedPersonId: erlan.id,
    });
    assert.ok(filtered.length >= 6);
    assert.equal(filtered[0].person.id, erlan.id);
    assert.equal(filtered[0].isPinned, true);

    const matrix = engine.buildWarehouseGroupMatrix(ds, '2027-01-01', 10);
    assert.equal(matrix.dates.length, 10);
    assert.equal(matrix.whA.length, 4);
    assert.equal(matrix.whCe.length, 4);
    assert.equal(matrix.whA[0].group, 'Group A');
    assert.equal(matrix.whCe[0].group, 'Group A');

    const spotlight = engine.buildPersonSpotlightModel(ds, erlan, '2027-01-02');
    assert.equal(spotlight.sevenDayStrip.length, 7);
    assert.equal(spotlight.todayCode, '3');
    assert.equal(spotlight.nextOffIso, '2027-01-07');
    assert.equal(spotlight.daysUntilOff, 5);

    const groupSummaryJan2 = engine.buildDailyGroupSummary(ds, '2027-01-02');
    assert.equal(groupSummaryJan2.length, 4);
    assert.equal(groupSummaryJan2.find((g) => g.group === 'Group A')?.todayCode, '3');
    assert.equal(groupSummaryJan2.find((g) => g.group === 'Group B')?.todayCode, '1');
    assert.equal(groupSummaryJan2.find((g) => g.group === 'Group C')?.todayCode, '2');
    assert.equal(groupSummaryJan2.find((g) => g.group === 'Group D')?.todayCode, 'OFF');

    // Static isolation checks: /jadwal-wh is universal, removes creator footer/portfolio link, never leaks private modules, and R-10 <= 2
    const mainSrc = fs.readFileSync(path.join(root, 'src/main.tsx'), 'utf8');
    const portalSrc = fs.readFileSync(path.join(root, 'src/components/PublicWarehousePortal.tsx'), 'utf8');
    const attendanceSrc = fs.readFileSync(path.join(root, 'src/components/WarehouseAttendancePanel.tsx'), 'utf8');
    const cssSrc = fs.readFileSync(path.join(root, 'src/index.css'), 'utf8');

    assert.ok(mainSrc.includes('isPublicWarehouseRoute'));
    assert.ok(mainSrc.includes('PublicWarehousePortal'));
    assert.equal(portalSrc.includes('Dibuat oleh'), false);
    assert.equal(portalSrc.includes('portogilar.vercel.app'), false);
    for (const forbiddenUniversalToken of [
      'Jadwal Saya',
      'Pilih Nama Saya',
      'Pin Nama Pribadi',
      'href="/"',
      '/api/privacy-lock',
      '/api/quran-sync',
      '/api/drop',
      '/api/handoff',
      '/api/uptime',
      'lar-finance',
    ]) {
      assert.equal(
        portalSrc.includes(forbiddenUniversalToken),
        false,
        `Portal leaked private or personal token: ${forbiddenUniversalToken}`
      );
      assert.equal(
        attendanceSrc.includes(forbiddenUniversalToken),
        false,
        `Attendance panel leaked private or personal token: ${forbiddenUniversalToken}`
      );
    }
    const backdropMatches = cssSrc.match(/backdrop-filter\s*:/g) || [];
    // Total includes standard + -webkit- properties; ensure max 4 lines (2 rules) matching baseline
    assert.ok(backdropMatches.length <= 4, `Expected max 2 backdrop-filter rules (4 lines), got ${backdropMatches.length}`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Worker /api/public-roster enforces PIN write guard and sanitizes public dataset', async () => {
  const { pathToFileURL } = await import('node:url');
  const esbuild = await import('esbuild');
  const tmpDir = fs.mkdtempSync(path.join(root, 'node_modules', '.ditya-pub-worker-'));
  try {
    const outFile = path.join(tmpDir, 'worker-bundle.mjs');
    await esbuild.build({
      entryPoints: [path.join(root, 'worker/index.js')],
      bundle: true,
      format: 'esm',
      outfile: outFile,
    });
    const workerMod = await import(pathToFileURL(outFile).href);

    const kvMap = new Map();
    const pinSalt = 'abcdef0123456789';
    const digest = await crypto.subtle.digest(
      'SHA-256',
      new TextEncoder().encode(`${pinSalt}:2468`)
    );
    const pinHash = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
    kvMap.set(
      'ditya_privacy_lock_v1',
      JSON.stringify({ enabled: true, pinHash, pinSalt, pinLength: 4 })
    );

    const mockEnv = {
      DITYA_SYNC_KV: {
        async get(key, type) {
          const val = kvMap.get(key);
          if (val === undefined) return null;
          return type === 'json' ? JSON.parse(val) : val;
        },
        async put(key, val) {
          kvMap.set(key, val);
        },
        async delete(key) {
          kvMap.delete(key);
        },
      },
    };

    const getEmpty = await workerMod.handlePublicRosterRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/public-roster'),
      mockEnv
    );
    assert.equal(getEmpty.status, 200);
    assert.equal((await getEmpty.json()).dataset, null);

    const sampleDataset = {
      label: 'Jadwal Januari 2027',
      dates: ['2027-01-01', '2027-01-02'],
      secretAdminKey: 'should-strip',
      people: [
        {
          id: 'p-1',
          no: '1',
          position: 'Admin WH',
          roleGroup: 'Admin WH',
          name: 'Erlan',
          source: 'External',
          company: 'Linc Contract',
          warehouse: 'WH-A',
          group: 'Group A',
          salary: 9999999,
          shifts: { '2027-01-01': '1', '2027-01-02': 'OFF' },
        },
      ],
    };

    // Wrong PIN -> 401
    const unauthPost = await workerMod.handlePublicRosterRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/public-roster', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: '0000', dataset: sampleDataset }),
      }),
      mockEnv
    );
    assert.equal(unauthPost.status, 401);

    // Valid PIN -> 200 and private properties stripped
    const okPost = await workerMod.handlePublicRosterRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/public-roster', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: '2468', dataset: sampleDataset }),
      }),
      mockEnv,
      1797400000000
    );
    assert.equal(okPost.status, 200);
    const okJson = await okPost.json();
    assert.equal(okJson.ok, true);
    assert.equal(okJson.dataset.secretAdminKey, undefined);
    assert.equal(okJson.dataset.people[0].salary, undefined);
    assert.equal(okJson.dataset.people[0].shifts['2027-01-01'], '1');

    // Public GET returns sanitized dataset without needing PIN
    const getPopulated = await workerMod.handlePublicRosterRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/public-roster'),
      mockEnv
    );
    assert.equal(getPopulated.status, 200);
    const popJson = await getPopulated.json();
    assert.equal(popJson.dataset.label, 'Jadwal Januari 2027');
    assert.equal(popJson.dataset.people[0].name, 'Erlan');

    // DELETE requires valid PIN
    const badDel = await workerMod.handlePublicRosterRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/public-roster', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: '9999' }),
      }),
      mockEnv
    );
    assert.equal(badDel.status, 401);

    const okDel = await workerMod.handlePublicRosterRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/public-roster', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: '2468' }),
      }),
      mockEnv
    );
    assert.equal(okDel.status, 200);
    assert.equal((await okDel.json()).dataset, null);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('homeLayoutEngine normalizes layout, reorders, resizes, guards last widget, and bounds 3D tilt', async () => {
  const { pathToFileURL } = await import('node:url');
  const tmpDir = fs.mkdtempSync(path.join(root, 'node_modules', '.ditya-layout-'));
  try {
    await transpileTsToTempDir(['src/lib/homeLayoutEngine.ts'], tmpDir);
    const engine = await import(pathToFileURL(path.join(tmpDir, 'homeLayoutEngine.mjs')).href);

    const def = engine.createDefaultHomeLayout();
    assert.deepEqual(def.order, ['shift', 'finance', 'quran', 'tools', 'utility']);
    assert.equal(def.sizes.shift, 'wide');
    assert.equal(def.sizes.finance, 'compact');
    assert.equal(def.spatialTiltEnabled, true);

    // Recovers duplicates / invalid IDs and refuses hiding all 5 widgets
    const normalized = engine.normalizeHomeLayout({
      order: ['quran', 'invalid_id', 'quran', 'shift'],
      sizes: { quran: 'wide', finance: 'mega' },
      hidden: ['shift', 'finance', 'quran', 'tools', 'utility'],
      spatialTiltEnabled: false,
    });
    assert.deepEqual(normalized.order, ['quran', 'shift', 'finance', 'tools', 'utility']);
    assert.equal(normalized.sizes.quran, 'wide');
    assert.equal(normalized.sizes.finance, 'compact');
    assert.deepEqual(normalized.hidden, []);
    assert.equal(normalized.spatialTiltEnabled, false);

    // Reorder + moveStep + toggleSize
    const reordered = engine.reorderHomeWidgets(def, 'tools', 'shift');
    assert.deepEqual(reordered.order, ['tools', 'shift', 'finance', 'quran', 'utility']);

    const stepped = engine.moveHomeWidgetByStep(def, 'finance', -1);
    assert.deepEqual(stepped.order, ['finance', 'shift', 'quran', 'tools', 'utility']);

    const resized = engine.toggleHomeWidgetSize(def, 'finance');
    assert.equal(resized.sizes.finance, 'wide');

    // Prevent hiding last visible widget
    let cur = def;
    for (const id of ['shift', 'finance', 'quran', 'tools']) {
      cur = engine.setHomeWidgetHidden(cur, id, true);
    }
    assert.equal(cur.hidden.length, 4);
    cur = engine.setHomeWidgetHidden(cur, 'utility', true);
    assert.equal(cur.hidden.length, 4);
    cur = engine.setHomeWidgetHidden(cur, 'finance', false);
    assert.equal(cur.hidden.includes('finance'), false);

    // Pointer & Gyroscope 3D tilt math clamping
    const corner = engine.computePointerTilt(3, -3, 5.5);
    assert.equal(corner.rotateX, 5.5);
    assert.equal(corner.rotateY, 5.5);
    assert.equal(corner.glareX, 86);
    assert.equal(corner.glareY, 14);

    const neutralGyro = engine.computeGyroTilt(42, 0, 6);
    assert.equal(neutralGyro.rotateX, 0);
    assert.equal(neutralGyro.rotateY, 0);
    assert.equal(neutralGyro.glareX, 50);

    const tiltedGyro = engine.computeGyroTilt(74, -32, 6);
    assert.equal(tiltedGyro.rotateX, -6);
    assert.equal(tiltedGyro.rotateY, -6);

    // Landscape orientation normalization, axis remapping, and gimbal-lock damping
    assert.equal(engine.normalizeScreenAngle(-90), 270);
    assert.equal(engine.normalizeScreenAngle(90), 90);
    assert.equal(engine.normalizeScreenAngle(180), 180);
    assert.equal(engine.normalizeScreenAngle(360), 0);

    const remap90 = engine.remapGyroToScreen(15, -35, 90);
    assert.equal(remap90.pitch, 35);
    assert.equal(remap90.roll, 15);

    const remap270 = engine.remapGyroToScreen(-15, 35, 270);
    assert.equal(remap270.pitch, 35);
    assert.equal(remap270.roll, 15);

    const landscapeNeutral = engine.computeGyroTilt(0, -35, 6, 90);
    assert.equal(landscapeNeutral.rotateX, 0);
    assert.equal(landscapeNeutral.rotateY, 0);

    const landscapeSecondary = engine.computeGyroTilt(0, 35, 6, -90);
    assert.equal(landscapeSecondary.rotateX, 0);
    assert.equal(landscapeSecondary.rotateY, 0);

    const landscapeTilt = engine.computeGyroTilt(28, -63, 6, 90);
    assert.equal(landscapeTilt.rotateX, -6);
    assert.equal(landscapeTilt.rotateY, 6);

    // Gimbal-lock spike near |gamma| > 82 should remain strictly bounded
    const gimbal = engine.computeGyroTilt(175, -89, 5.5, 90, 35);
    assert.ok(Math.abs(gimbal.rotateX) <= 5.5);
    assert.ok(Math.abs(gimbal.rotateY) <= 5.5);
    assert.ok(Number.isFinite(gimbal.rotateX) && Number.isFinite(gimbal.rotateY));

    const upsideDown = engine.computeGyroTilt(-42, 0, 6, 180, 42);
    assert.equal(upsideDown.rotateX, 0);
    assert.equal(upsideDown.rotateY, 0);

    // 120Hz Spring LERP convergence and settle check
    const step1 = engine.stepTiltSpring(engine.NEUTRAL_TILT_VECTOR, {
      rotateX: 5,
      rotateY: -5,
      glareX: 80,
      glareY: 20,
    }, 0.25);
    assert.equal(step1.settled, false);
    assert.equal(step1.next.rotateX, 1.25);
    assert.equal(step1.next.rotateY, -1.25);

    const stepClose = engine.stepTiltSpring(
      { rotateX: 0.01, rotateY: -0.01, glareX: 50.05, glareY: 49.95 },
      engine.NEUTRAL_TILT_VECTOR,
      0.5
    );
    assert.equal(stepClose.settled, true);
    assert.equal(stepClose.next.rotateX, 0);
    assert.equal(stepClose.next.rotateY, 0);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Worker /api/home-layout persists, sanitizes, and resets Home Screen layout in KV', async () => {
  const { pathToFileURL } = await import('node:url');
  const esbuild = await import('esbuild');
  const tmpDir = fs.mkdtempSync(path.join(root, 'node_modules', '.ditya-layout-worker-'));
  try {
    const outFile = path.join(tmpDir, 'worker-bundle.mjs');
    await esbuild.build({
      entryPoints: [path.join(root, 'worker/index.js')],
      bundle: true,
      format: 'esm',
      outfile: outFile,
    });
    const workerMod = await import(pathToFileURL(outFile).href);

    const kvMap = new Map();
    const mockEnv = {
      DITYA_SYNC_KV: {
        async get(key, type) {
          const val = kvMap.get(key);
          if (val === undefined) return null;
          return type === 'json' ? JSON.parse(val) : val;
        },
        async put(key, val) {
          kvMap.set(key, val);
        },
        async delete(key) {
          kvMap.delete(key);
        },
      },
    };

    const getInitial = await workerMod.handleHomeLayoutRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/home-layout'),
      mockEnv
    );
    assert.equal(getInitial.status, 200);
    assert.equal((await getInitial.json()).layout, null);

    const postRes = await workerMod.handleHomeLayoutRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/home-layout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          order: ['finance', 'quran', 'shift'],
          sizes: { finance: 'wide', quran: 'compact', bad: 'wide' },
          hidden: ['tools'],
          spatialTiltEnabled: true,
        }),
      }),
      mockEnv,
      1797600000000
    );
    assert.equal(postRes.status, 200);
    const postJson = await postRes.json();
    assert.equal(postJson.ok, true);
    assert.deepEqual(postJson.layout.order, ['finance', 'quran', 'shift', 'tools', 'utility']);
    assert.equal(postJson.layout.sizes.finance, 'wide');
    assert.deepEqual(postJson.layout.hidden, ['tools']);

    const getSaved = await workerMod.handleHomeLayoutRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/home-layout'),
      mockEnv
    );
    assert.equal(getSaved.status, 200);
    assert.equal((await getSaved.json()).layout.order[0], 'finance');

    const delRes = await workerMod.handleHomeLayoutRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/home-layout', {
        method: 'DELETE',
      }),
      mockEnv
    );
    assert.equal(delRes.status, 200);
    assert.equal((await delRes.json()).layout, null);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('p2pRadarEngine normalizes room codes, detects devices, maps radar positions, and calculates transfer metrics', async () => {
  const { pathToFileURL } = await import('node:url');
  const tmpDir = fs.mkdtempSync(path.join(root, 'node_modules', '.ditya-p2p-'));
  try {
    await transpileTsToTempDir(['src/lib/p2pRadarEngine.ts'], tmpDir);
    const engine = await import(pathToFileURL(path.join(tmpDir, 'p2pRadarEngine.mjs')).href);

    assert.equal(engine.normalizeRoomCode('  Ditya Space! 2026  '), 'ditya-space-2026');
    assert.equal(engine.normalizeRoomCode(''), 'ditya-personal');

    assert.equal(engine.detectFriendlyDeviceProfile('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)').deviceType, 'iphone');
    assert.equal(engine.detectFriendlyDeviceProfile('Mozilla/5.0 (Windows NT 10.0; Win64; x64)').deviceType, 'windows');
    assert.equal(engine.detectFriendlyDeviceProfile('Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0)').deviceType, 'mac');
    assert.equal(engine.detectFriendlyDeviceProfile('Mozilla/5.0 (Linux; Android 14)').deviceType, 'android');

    const pos1 = engine.buildPeerRadarPositions([
      { id: 'p1', name: 'iPhone Gilar', deviceType: 'iphone', lastSeen: 100 },
    ]);
    assert.equal(pos1.length, 1);
    assert.equal(pos1[0].xPct, 50);
    assert.equal(pos1[0].yPct, 22);

    const pos4 = engine.buildPeerRadarPositions([
      { id: 'p1', name: 'A', deviceType: 'iphone', lastSeen: 100 },
      { id: 'p2', name: 'B', deviceType: 'windows', lastSeen: 100 },
      { id: 'p3', name: 'C', deviceType: 'mac', lastSeen: 100 },
      { id: 'p4', name: 'D', deviceType: 'android', lastSeen: 100 },
    ]);
    assert.equal(pos4.length, 4);
    for (const item of pos4) {
      assert.ok(item.xPct >= 15 && item.xPct <= 85);
      assert.ok(item.yPct >= 15 && item.yPct <= 85);
    }

    const metrics = engine.calculateTransferMetrics(50 * 1024 * 1024, 100 * 1024 * 1024, 5000);
    assert.equal(metrics.pct, 50);
    assert.equal(metrics.speedLabel, '10.0 MB/s');
    assert.equal(metrics.etaSeconds, 5);
    assert.equal(metrics.etaLabel, '5 dtk lagi');

    const offer = engine.createFileOfferMessage({
      transferId: 'tx_1',
      name: 'video-gudang.mp4',
      size: 120 * 1024 * 1024,
      mime: 'video/mp4',
    });
    const parsed = engine.parseP2pControlMessage(JSON.stringify(offer));
    assert.deepEqual(parsed, offer);
    assert.equal(engine.parseP2pControlMessage('not-json'), null);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Worker /api/p2p-signal announces peers, relays WebRTC signals, acks, prunes stale peers, and leaves cleanly', async () => {
  const { pathToFileURL } = await import('node:url');
  const esbuild = await import('esbuild');
  const tmpDir = fs.mkdtempSync(path.join(root, 'node_modules', '.ditya-p2p-worker-'));
  try {
    const outFile = path.join(tmpDir, 'worker-bundle.mjs');
    await esbuild.build({
      entryPoints: [path.join(root, 'worker/index.js')],
      bundle: true,
      format: 'esm',
      outfile: outFile,
    });
    const workerMod = await import(pathToFileURL(outFile).href);

    const kvMap = new Map();
    const mockEnv = {
      DITYA_SYNC_KV: {
        async get(key, type) {
          const val = kvMap.get(key);
          if (val === undefined) return null;
          return type === 'json' ? JSON.parse(val) : val;
        },
        async put(key, val) {
          kvMap.set(key, val);
        },
        async delete(key) {
          kvMap.delete(key);
        },
      },
    };

    const t0 = 1798000000000;
    const annA = await workerMod.handleP2pSignalRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/p2p-signal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'announce',
          room: 'ditya-personal',
          peerId: 'iphone_1',
          name: 'iPhone Gilar',
          deviceType: 'iphone',
        }),
      }),
      mockEnv,
      t0
    );
    assert.equal(annA.status, 200);
    assert.equal((await annA.json()).peers.length, 0);

    const annB = await workerMod.handleP2pSignalRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/p2p-signal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'announce',
          room: 'ditya-personal',
          peerId: 'laptop_1',
          name: 'Laptop Gilar',
          deviceType: 'windows',
        }),
      }),
      mockEnv,
      t0 + 1000
    );
    const annBJson = await annB.json();
    assert.equal(annBJson.peers.length, 1);
    assert.equal(annBJson.peers[0].id, 'iphone_1');

    // Relay offer signal laptop_1 -> iphone_1
    const sigRes = await workerMod.handleP2pSignalRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/p2p-signal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'signal',
          room: 'ditya-personal',
          from: 'laptop_1',
          to: 'iphone_1',
          kind: 'offer',
          payload: { type: 'offer', sdp: 'v=0 mock' },
        }),
      }),
      mockEnv,
      t0 + 2000
    );
    const sigJson = await sigRes.json();
    assert.equal(sigJson.ok, true);

    // Poll by iphone_1 receives offer
    const pollRes = await workerMod.handleP2pSignalRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/p2p-signal?room=ditya-personal&peerId=iphone_1'),
      mockEnv,
      t0 + 3000
    );
    const pollJson = await pollRes.json();
    assert.equal(pollJson.peers.length, 1);
    assert.equal(pollJson.signals.length, 1);
    assert.equal(pollJson.signals[0].kind, 'offer');

    // Ack removes delivered signal
    await workerMod.handleP2pSignalRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/p2p-signal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'ack',
          room: 'ditya-personal',
          peerId: 'iphone_1',
          signalIds: [sigJson.signalId],
        }),
      }),
      mockEnv,
      t0 + 4000
    );
    const afterAck = await (
      await workerMod.handleP2pSignalRequest(
        new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/p2p-signal?room=ditya-personal&peerId=iphone_1'),
        mockEnv,
        t0 + 4500
      )
    ).json();
    assert.equal(afterAck.signals.length, 0);

    // Stale peer > 35s auto-pruned
    const laterPoll = await (
      await workerMod.handleP2pSignalRequest(
        new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/p2p-signal?room=ditya-personal&peerId=iphone_1'),
        mockEnv,
        t0 + 40000
      )
    ).json();
    assert.equal(laterPoll.peers.length, 0);

    // Leave removes peer cleanly
    await workerMod.handleP2pSignalRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/p2p-signal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'leave', room: 'ditya-personal', peerId: 'laptop_1' }),
      }),
      mockEnv,
      t0 + 2000
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('parseJsonResponseSafe rejects HTML fallbacks cleanly and buildOverlapShareText supports custom portal footer', async () => {
  const { pathToFileURL } = await import('node:url');
  const tmpDir = fs.mkdtempSync(path.join(root, 'node_modules', '.ditya-audit-'));
  try {
    await transpileTsToTempDir(
      ['src/lib/shiftEngine.ts', 'src/lib/shiftOverlap.ts', 'src/lib/ecosystemData.ts'],
      tmpDir
    );
    const eco = await import(pathToFileURL(path.join(tmpDir, 'ecosystemData.mjs')).href);
    const overlap = await import(pathToFileURL(path.join(tmpDir, 'shiftOverlap.mjs')).href);

    const htmlRes = new Response('<!doctype html><html><body>Fallback</body></html>', {
      status: 200,
      headers: { 'Content-Type': 'text/html' },
    });
    await assert.rejects(
      () => eco.parseJsonResponseSafe(htmlRes, 'Gagal memuat monitor'),
      /mengembalikan HTML/
    );

    const jsonRes = new Response(JSON.stringify({ ok: true, count: 3 }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
    assert.deepEqual(await eco.parseJsonResponseSafe(jsonRes, 'Gagal'), { ok: true, count: 3 });

    const text = overlap.buildOverlapShareText(
      [{ id: '1', name: 'A' }, { id: '2', name: 'B' }],
      [{ isoDate: '2026-12-06', code: 'OFF', shiftTitle: 'Libur', shiftHours: 'Istirahat', isUpcoming: true }],
      'same_off',
      'Dikirim dari Portal Jadwal WH Linc Group (/jadwal-wh)'
    );
    assert.ok(text.includes('Dikirim dari Portal Jadwal WH Linc Group (/jadwal-wh)'));
    assert.equal(text.includes('Dikirim dari Ditya Hub (WH-A)'), false);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('shouldIgnoreGestureTarget blocks tab swipe inside sliders, strips, and scrollable horizontal containers', async () => {
  const { pathToFileURL } = await import('node:url');
  const tmpDir = fs.mkdtempSync(path.join(root, 'node_modules', '.ditya-gesture-'));
  const origWindow = globalThis.window;
  const origDocument = globalThis.document;
  try {
    await transpileTsToTempDir(['src/lib/mobileGestures.ts'], tmpDir);
    const gestures = await import(pathToFileURL(path.join(tmpDir, 'mobileGestures.mjs')).href);

    const makeMockEl = (matchedSelectors = [], scrollInfo = { overflowX: 'visible', scrollWidth: 320, clientWidth: 320 }, parent = null) => ({
      scrollWidth: scrollInfo.scrollWidth,
      clientWidth: scrollInfo.clientWidth,
      parentElement: parent,
      __overflowX: scrollInfo.overflowX,
      closest(selector) {
        return matchedSelectors.some((item) => selector.includes(item)) ? this : null;
      },
    });

    assert.equal(gestures.shouldIgnoreGestureTarget(null), false);
    assert.equal(gestures.shouldIgnoreGestureTarget(makeMockEl(['.ios-rhythm-week-strip'])), true);
    assert.equal(gestures.shouldIgnoreGestureTarget(makeMockEl(['.dh-sky-picker'])), true);
    assert.equal(gestures.shouldIgnoreGestureTarget(makeMockEl(['[data-no-tab-swipe="true"]'])), true);
    assert.equal(gestures.shouldIgnoreGestureTarget(makeMockEl(['.jwh-date-ribbon'])), true);
    assert.equal(gestures.shouldIgnoreGestureTarget(makeMockEl(['.dh-wx-hourly-strip'])), true);
    assert.equal(gestures.shouldIgnoreGestureTarget(makeMockEl(['table'])), true);

    const fakeBody = { parentElement: null };
    const scrollableParent = makeMockEl([], { overflowX: 'auto', scrollWidth: 640, clientWidth: 340 }, fakeBody);
    const childCard = makeMockEl([], { overflowX: 'visible', scrollWidth: 200, clientWidth: 200 }, scrollableParent);
    const nonScrollParent = makeMockEl([], { overflowX: 'auto', scrollWidth: 340, clientWidth: 340 }, fakeBody);
    const plainChild = makeMockEl([], { overflowX: 'visible', scrollWidth: 200, clientWidth: 200 }, nonScrollParent);

    globalThis.document = { body: fakeBody };
    globalThis.window = {
      getComputedStyle: (el) => ({ overflowX: el.__overflowX || 'visible' }),
    };

    assert.equal(gestures.shouldIgnoreGestureTarget(childCard), true);
    assert.equal(gestures.shouldIgnoreGestureTarget(plainChild), false);
  } finally {
    if (origWindow === undefined) delete globalThis.window;
    else globalThis.window = origWindow;
    if (origDocument === undefined) delete globalThis.document;
    else globalThis.document = origDocument;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('productivityEngine tracks 5 core habits, custom habits, streaks, rankings, weekly bars, and merges cleanly', async () => {
  const { pathToFileURL } = await import('node:url');
  const tmpDir = fs.mkdtempSync(path.join(root, 'node_modules', '.ditya-prod-'));
  try {
    await transpileTsToTempDir(
      ['src/lib/ecosystemData.ts', 'src/lib/productivityEngine.ts'],
      tmpDir
    );
    const prod = await import(pathToFileURL(path.join(tmpDir, 'productivityEngine.mjs')).href);

    let store = prod.createDefaultProductivityStore();
    assert.equal(store.habits.length, 5);
    assert.deepEqual(
      store.habits.map((h) => h.id),
      ['read-15m', 'podcast-1', 'english', 'lar-finance', 'stretch-15m']
    );

    // Core habits cannot be removed
    const protectedStore = prod.removeCustomHabit(store, 'read-15m');
    assert.equal(protectedStore.habits.length, 5);

    // Add and remove custom habit
    store = prod.addCustomHabit(store, 'Riset Ide Bisnis', 'Minimal 20 menit');
    assert.equal(store.habits.length, 6);
    const customId = store.habits[5].id;
    store = prod.toggleHabitForDate(store, '2026-12-19', customId);
    store = prod.removeCustomHabit(store, customId);
    assert.equal(store.habits.length, 5);
    assert.equal(store.completions['2026-12-19'], undefined);

    // Populate 3 consecutive days ending yesterday (grace period test)
    store = prod.toggleHabitForDate(store, '2026-12-16', 'read-15m');
    store = prod.toggleHabitForDate(store, '2026-12-17', 'read-15m');
    store = prod.toggleHabitForDate(store, '2026-12-17', 'lar-finance');
    store = prod.toggleHabitForDate(store, '2026-12-18', 'read-15m');
    store = prod.toggleHabitForDate(store, '2026-12-18', 'lar-finance');
    store = prod.toggleHabitForDate(store, '2026-12-18', 'stretch-15m');

    const graceStreak = prod.computeProductivityStreak(store, '2026-12-19');
    assert.equal(graceStreak.currentStreak, 3);
    assert.equal(graceStreak.bestStreak, 3);
    assert.equal(graceStreak.isActiveToday, false);

    // Toggle all 5 today -> streak 4, perfectDaysTotal 1
    for (const h of store.habits) {
      store = prod.toggleHabitForDate(store, '2026-12-19', h.id);
    }
    const liveStreak = prod.computeProductivityStreak(store, '2026-12-19');
    assert.equal(liveStreak.currentStreak, 4);
    assert.equal(liveStreak.bestStreak, 4);
    assert.equal(liveStreak.perfectDaysTotal, 1);
    assert.equal(liveStreak.completedTodayCount, 5);

    // Rankings put read-15m (4x) at top
    const rankings = prod.computeActivityRankings(store, '2026-12-19', 30);
    assert.equal(rankings.items[0].habit.id, 'read-15m');
    assert.equal(rankings.items[0].count, 4);
    assert.equal(rankings.items[0].isTop, true);
    assert.equal(rankings.totalCompletionsInWindow, 11);

    // Weekly bars return 7 entries ending today
    const bars = prod.computeWeeklyActivityBars(store, '2026-12-19');
    assert.equal(bars.length, 7);
    assert.equal(bars[6].isoDate, '2026-12-19');
    assert.equal(bars[6].isToday, true);
    assert.equal(bars[6].doneCount, 5);
    assert.equal(bars[6].pct, 100);

    // Merge unions completions across devices without overwriting
    let remote = prod.createDefaultProductivityStore();
    remote = prod.toggleHabitForDate(remote, '2026-12-15', 'english');
    const merged = prod.mergeProductivityStores(store, remote, '2026-12-19');
    assert.deepEqual(merged.completions['2026-12-15'], ['english']);
    assert.equal(merged.completions['2026-12-19'].length, 5);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Worker /api/productivity persists and sanitizes checklist data in KV', async () => {
  const { pathToFileURL } = await import('node:url');
  const tmpDir = fs.mkdtempSync(path.join(root, 'node_modules', '.ditya-prod-worker-'));
  try {
    const workerOut = path.join(tmpDir, 'worker.mjs');
    const esbuild = await import('esbuild');
    await esbuild.build({
      entryPoints: [path.join(root, 'worker/index.js')],
      bundle: true,
      format: 'esm',
      outfile: workerOut,
    });
    const workerMod = await import(pathToFileURL(workerOut).href);

    const kvMap = new Map();
    const mockEnv = {
      DITYA_SYNC_KV: {
        async get(key, type) {
          const raw = kvMap.get(key);
          if (raw === undefined) return null;
          return type === 'json' ? JSON.parse(raw) : raw;
        },
        async put(key, val) {
          kvMap.set(key, String(val));
        },
      },
    };

    const t0 = Date.UTC(2026, 11, 19, 5, 0, 0);

    const initial = await (
      await workerMod.handleProductivityRequest(
        new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/productivity'),
        mockEnv,
        t0
      )
    ).json();
    assert.equal(initial.store, null);

    const postRes = await workerMod.handleProductivityRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/productivity', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          habits: [
            { id: 'custom-1', title: 'Review Tuton UT', detail: '1 modul', category: 'Kuliah', tone: 'cobalt' },
          ],
          completions: {
            '2026-12-19': ['read-15m', 'lar-finance', 'custom-1', 'unknown-id', 'read-15m'],
            'bad-date': ['read-15m'],
          },
        }),
      }),
      mockEnv,
      t0
    );
    assert.equal(postRes.status, 200);
    const saved = await postRes.json();
    assert.equal(saved.ok, true);
    assert.equal(saved.store.habits.length, 6);
    assert.deepEqual(saved.store.completions['2026-12-19'], ['read-15m', 'lar-finance', 'custom-1']);
    assert.equal(saved.store.completions['bad-date'], undefined);

    const fetched = await (
      await workerMod.handleProductivityRequest(
        new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/productivity'),
        mockEnv,
        t0
      )
    ).json();
    assert.equal(fetched.store.habits.length, 6);
    assert.deepEqual(fetched.store.completions['2026-12-19'], ['read-15m', 'lar-finance', 'custom-1']);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('continuityEngine validates all WebRTC Continuity messages, formats battery honestly, and defines 10 Stream Deck actions', async () => {
  const { pathToFileURL } = await import('node:url');
  const tmpDir = fs.mkdtempSync(path.join(root, 'node_modules', '.ditya-cont-'));
  try {
    await transpileTsToTempDir(['src/lib/continuityEngine.ts'], tmpDir);
    const cont = await import(pathToFileURL(path.join(tmpDir, 'continuityEngine.mjs')).href);

    assert.equal(cont.CONTINUITY_DECK_BUTTONS.length, 10);
    assert.equal(cont.describeRemoteAction({ action: 'navigate_tab', tab: 'shift' }), 'Pindah ke tab Jadwal');
    assert.equal(cont.describeRemoteAction({ action: 'lock_screen' }), 'Layar dikunci');

    // Valid command & ack messages
    const cmd = cont.parseContinuityMessage(
      JSON.stringify({ type: 'continuity_cmd', cmdId: 'c1', command: { action: 'toggle_stealth' } })
    );
    assert.equal(cmd?.type, 'continuity_cmd');
    assert.equal(cmd?.command.action, 'toggle_stealth');

    const badCmd = cont.parseContinuityMessage(
      JSON.stringify({ type: 'continuity_cmd', cmdId: 'c1', command: { action: 'hack_pc' } })
    );
    assert.equal(badCmd, null);

    const ack = cont.parseContinuityMessage(
      JSON.stringify({ type: 'continuity_cmd_ack', cmdId: 'c1', ok: true, label: 'Selesai' })
    );
    assert.equal(ack?.type, 'continuity_cmd_ack');
    assert.equal(ack?.ok, true);

    // Telemetry validation & clamping
    const tel = cont.parseContinuityMessage(
      JSON.stringify({
        type: 'continuity_telemetry',
        telemetry: {
          deviceName: 'Laptop Gilar',
          deviceType: 'windows',
          batteryLevel: 142,
          charging: true,
          batterySupported: true,
          activeView: 'finance',
          isStealth: true,
        },
      })
    );
    assert.equal(tel?.type, 'continuity_telemetry');
    assert.equal(tel?.telemetry.batteryLevel, 100);

    // Honest battery formatting
    assert.equal(cont.formatBatteryTelemetry(null).label, 'Menunggu koneksi');
    assert.equal(
      cont.formatBatteryTelemetry({
        deviceName: 'iPhone',
        deviceType: 'iphone',
        batteryLevel: null,
        charging: null,
        batterySupported: false,
        activeView: 'home',
        isStealth: false,
        online: true,
        connectionType: '4G',
        updatedAt: 1,
      }).label,
      'Dibatasi browser'
    );
    const lowBat = cont.formatBatteryTelemetry({
      deviceName: 'Laptop',
      deviceType: 'windows',
      batteryLevel: 15,
      charging: false,
      batterySupported: true,
      activeView: 'home',
      isStealth: false,
      online: true,
      connectionType: 'WIFI',
      updatedAt: 1,
    });
    assert.equal(lowBat.label, '15%');
    assert.equal(lowBat.tone, 'danger');

    // Camera request & photo metadata
    const camReq = cont.parseContinuityMessage(
      JSON.stringify({ type: 'continuity_camera_request', requestId: 'r1', enhanceMode: 'document' })
    );
    assert.equal(camReq?.type, 'continuity_camera_request');
    assert.equal(camReq?.enhanceMode, 'document');

    const meta = cont.parseContinuityMessage(
      JSON.stringify({
        type: 'continuity_photo_meta',
        photoId: 'p1',
        name: 'surat-jalan.jpg',
        mime: 'image/jpeg',
        size: 12345,
        width: 1280,
        height: 960,
        enhanced: true,
        capturedAt: 1700000000,
      })
    );
    assert.equal(meta?.type, 'continuity_photo_meta');
    assert.equal(meta?.enhanced, true);

    const done = cont.parseContinuityMessage(
      JSON.stringify({ type: 'continuity_photo_done', photoId: 'p1' })
    );
    assert.equal(done?.type, 'continuity_photo_done');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('gravityPhysicsEngine simulates gravity fall, collisions, shake, gyro remap, hit testing, and habit sync', async () => {
  const { pathToFileURL } = await import('node:url');
  const tmpDir = fs.mkdtempSync(path.join(root, 'node_modules', '.ditya-grav-'));
  try {
    await transpileTsToTempDir(
      ['src/lib/homeLayoutEngine.ts', 'src/lib/gravityPhysicsEngine.ts'],
      tmpDir
    );
    const grav = await import(pathToFileURL(path.join(tmpDir, 'gravityPhysicsEngine.mjs')).href);

    const sampleHabits = [
      { id: 'h1', title: 'Membaca 15 menit', detail: '', category: 'Wawasan', tone: 'cobalt', isDefault: true },
      { id: 'h2', title: 'Menonton 1 Podcast', detail: '', category: 'Wawasan', tone: 'indigo', isDefault: true },
      { id: 'h3', title: 'Belajar Bahasa Inggris', detail: '', category: 'Skill', tone: 'violet', isDefault: true },
    ];

    const bodies = grav.createGravityBodies(sampleHabits, new Set(['h3']), 340, 360);
    assert.equal(bodies.length, 3);
    assert.equal(bodies[2].done, true);
    assert.equal(grav.isPointInDoneZone(bodies[2].y, 360), true);

    const startY0 = bodies[0].y;
    for (let i = 0; i < 40; i += 1) {
      grav.stepGravityWorld(bodies, { gx: 0, gy: grav.DEFAULT_GRAVITY_Y }, 340, 360, 0.016);
    }
    assert.ok(bodies[0].y > startY0, 'Unchecked capsule should fall downward under gravity');
    for (const b of bodies) {
      assert.ok(b.x >= b.width / 2 + 7 && b.x <= 340 - b.width / 2 - 7);
      assert.ok(b.y >= b.height / 2 + 7 && b.y <= 360 - b.height / 2 - 7);
    }

    // Hit test center of first body
    const hit = grav.hitTestGravityBody(bodies, bodies[0].x, bodies[0].y);
    assert.equal(hit?.id, bodies[0].id);
    assert.equal(grav.hitTestGravityBody(bodies, -50, -50), null);

    // Shake applies upward impulse
    grav.shakeGravityBodies(bodies);
    assert.ok(bodies[0].vy < -200);

    // Gyro portrait & landscape gravity remap
    const gPortrait = grav.computeGravityFromGyro(45, 0, 0);
    assert.equal(gPortrait.gx, 0);
    assert.ok(gPortrait.gy > 800);

    const gLandscape = grav.computeGravityFromGyro(25, -45, 90);
    assert.ok(gLandscape.gx > 200);
    assert.ok(gLandscape.gy > 800);

    // Sync keeps existing positions and spawns newly added custom habit
    const synced = grav.syncGravityBodiesWithHabits(
      bodies,
      [
        ...sampleHabits,
        { id: 'h4', title: 'Riset Bisnis', detail: '', category: 'Custom', tone: 'amber', isDefault: false },
      ],
      new Set(['h3', 'h1']),
      340,
      360
    );
    assert.equal(synced.length, 4);
    assert.equal(synced[0].done, true);
    assert.equal(synced[3].id, 'h4');

    // Particles spawn and decay cleanly
    const particles = grav.spawnCompletionParticles(120, 200, '#10B981', 12);
    assert.equal(particles.length, 12);
    const afterStep = grav.stepGravityParticles(particles, 0.02);
    assert.equal(afterStep.length, 12);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('privacyLock detects device profiles so desktop opens PIN and mobile/iOS auto-prompts Face ID', async () => {
  const { pathToFileURL } = await import('node:url');
  const tmpDir = fs.mkdtempSync(path.join(root, 'node_modules', '.ditya-lockdev-'));
  try {
    await transpileTsToTempDir(['src/lib/privacyLock.ts'], tmpDir);
    const mod = await import(pathToFileURL(path.join(tmpDir, 'privacyLock.mjs')).href);

    const cfgWithPasskey = {
      autoPromptBiometric: true,
      biometricCredentialId: null,
      passkeys: [
        {
          id: 'pk-iphone',
          label: 'iPhone (Face ID)',
          deviceType: 'singleDevice',
          backedUp: false,
          transports: ['internal'],
          createdAt: '2026-12-20T00:00:00Z',
        },
      ],
    };

    const iphone = mod.detectLockDeviceProfile({
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1',
      platform: 'iPhone',
      maxTouchPoints: 5,
    });
    assert.equal(iphone.kind, 'ios');
    assert.equal(iphone.isMobile, true);
    assert.equal(iphone.prefersBiometricPrimary, true);
    assert.equal(iphone.biometricMethodLabel, 'Face ID');
    assert.equal(mod.shouldAutoPromptBiometricForDevice(cfgWithPasskey, iphone), true);

    const ipadDesktopMode = mod.detectLockDeviceProfile({
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15',
      platform: 'MacIntel',
      maxTouchPoints: 5,
    });
    assert.equal(ipadDesktopMode.kind, 'ios');
    assert.equal(ipadDesktopMode.prefersBiometricPrimary, true);
    assert.equal(ipadDesktopMode.deviceTag, 'iPad');
    assert.equal(mod.shouldAutoPromptBiometricForDevice(cfgWithPasskey, ipadDesktopMode), true);

    const android = mod.detectLockDeviceProfile({
      userAgent: 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36',
      platform: 'Linux armv8l',
      maxTouchPoints: 5,
      userAgentDataMobile: true,
    });
    assert.equal(android.kind, 'android');
    assert.equal(android.prefersBiometricPrimary, true);
    assert.equal(mod.shouldAutoPromptBiometricForDevice(cfgWithPasskey, android), true);

    const winDesktop = mod.detectLockDeviceProfile({
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36',
      platform: 'Win32',
      maxTouchPoints: 0,
      userAgentDataMobile: false,
    });
    assert.equal(winDesktop.kind, 'desktop');
    assert.equal(winDesktop.isMobile, false);
    assert.equal(winDesktop.prefersBiometricPrimary, false);
    assert.equal(mod.shouldAutoPromptBiometricForDevice(cfgWithPasskey, winDesktop), false);

    const macDesktop = mod.detectLockDeviceProfile({
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_7) AppleWebKit/605.1.15 Safari/605.1.15',
      platform: 'MacIntel',
      maxTouchPoints: 0,
      userAgentDataMobile: false,
    });
    assert.equal(macDesktop.kind, 'desktop');
    assert.equal(macDesktop.prefersBiometricPrimary, false);
    assert.equal(mod.shouldAutoPromptBiometricForDevice(cfgWithPasskey, macDesktop), false);

    // Disabled toggle or empty credentials still suppresses auto-prompt on mobile
    assert.equal(
      mod.shouldAutoPromptBiometricForDevice({ ...cfgWithPasskey, autoPromptBiometric: false }, iphone),
      false
    );
    assert.equal(
      mod.shouldAutoPromptBiometricForDevice(
        { autoPromptBiometric: true, biometricCredentialId: null, passkeys: [] },
        iphone
      ),
      false
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Telegram 21:00 WIB daily Lar Finance transactions recap supports live Supabase, KV snapshot fallback, and /transaksi command', async () => {
  const { pathToFileURL } = await import('node:url');
  const esbuild = await import('esbuild');
  const tmpDir = fs.mkdtempSync(path.join(root, 'node_modules', '.ditya-fin-recap-'));
  try {
    const outFile = path.join(tmpDir, 'worker-bundle.mjs');
    await esbuild.build({
      entryPoints: [path.join(root, 'worker/index.js')],
      bundle: true,
      format: 'esm',
      outfile: outFile,
    });
    const workerMod = await import(pathToFileURL(outFile).href);

    // 1. Trigger fires strictly at 21:00 WIB
    const due2030 = workerMod.determineDueTelegramNotifications({
      todayIso: '2026-12-24',
      yesterdayIso: '2026-12-23',
      hourWib: 20,
      minuteWib: 30,
      todayCode: 'OFF',
      yesterdayCode: 'OFF',
      quranToday: { waqiah: true, mulk: true, baqarah_last3: true },
    });
    assert.equal(due2030.some((d) => d.type === 'finance_recap'), false);

    const due2100 = workerMod.determineDueTelegramNotifications({
      todayIso: '2026-12-24',
      yesterdayIso: '2026-12-23',
      hourWib: 21,
      minuteWib: 0,
      todayCode: 'OFF',
      yesterdayCode: 'OFF',
      quranToday: { waqiah: true, mulk: true, baqarah_last3: true },
    });
    assert.equal(due2100.some((d) => d.type === 'finance_recap'), true);

    const due2130 = workerMod.determineDueTelegramNotifications({
      todayIso: '2026-12-24',
      yesterdayIso: '2026-12-23',
      hourWib: 21,
      minuteWib: 30,
      todayCode: 'OFF',
      yesterdayCode: 'OFF',
      quranToday: { waqiah: true, mulk: true, baqarah_last3: true },
    });
    assert.equal(due2130.some((d) => d.type === 'finance_recap'), false);

    // Mock KV
    const kvMap = new Map();
    const mockKv = {
      async get(key, type) {
        if (!kvMap.has(key)) return null;
        const raw = kvMap.get(key);
        return type === 'json' ? JSON.parse(raw) : raw;
      },
      async put(key, value) {
        kvMap.set(key, typeof value === 'string' ? value : JSON.stringify(value));
      },
      async delete(key) {
        kvMap.delete(key);
      },
    };

    // 2. Live Supabase REST mode at 21:00 WIB (14:00 UTC)
    const sentMessages = [];
    const mockFetchLive = async (url, init) => {
      const u = String(url);
      if (u.includes('/rest/v1/transactions')) {
        return new Response(
          JSON.stringify([
            {
              id: 1,
              amount: 25000,
              transaction_date: '2026-12-24',
              description: 'Makan siang gudang',
              created_at: '2026-12-24T05:30:00Z',
              categories: { name: 'Makan & Minum', type: 'expense' },
              wallets: { name: 'Cash' },
            },
            {
              id: 2,
              amount: 150000,
              transaction_date: '2026-12-24',
              description: 'Bonus lembur',
              created_at: '2026-12-24T09:15:00Z',
              tags: ['time:08:15'],
              categories: { name: 'Side Income', type: 'income' },
              wallets: { name: 'SeaBank' },
            },
          ]),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (u.includes('/rest/v1/transfers')) {
        return new Response(
          JSON.stringify([
            {
              id: 'tr_live_1',
              amount: 100000,
              transfer_date: '2026-12-24',
              created_at: '2026-12-24T06:00:00Z',
              from_wallet: { name: 'BCA' },
              to_wallet: { name: 'Tunai' },
            },
          ]),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (u.includes('api.telegram.org') && u.endsWith('/sendMessage')) {
        sentMessages.push(JSON.parse(init.body));
        return new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response('not mocked', { status: 404 });
    };

    const ts2100 = Date.UTC(2026, 11, 24, 14, 0, 0); // 2026-12-24 21:00 WIB
    const envLive = {
      TELEGRAM_BOT_TOKEN: '123456:TESTTOKEN',
      TELEGRAM_CHAT_ID: '999888777',
      DITYA_SYNC_KV: mockKv,
      SUPABASE_URL: 'https://demo.supabase.co',
      SUPABASE_SERVICE_ROLE_KEY: 'service-role-mock',
    };

    const run1 = await workerMod.runScheduledTelegramChecks(envLive, ts2100, mockFetchLive);
    assert.equal(run1.sentCount, 1);
    assert.equal(sentMessages.length, 1);
    const liveHtml = sentMessages[0].text;
    assert.ok(liveHtml.includes('Detail Transaksi Harian'));
    assert.ok(liveHtml.includes('Makan &amp; Minum'));
    assert.ok(liveHtml.includes('Makan siang gudang'));
    assert.ok(liveHtml.includes('Side Income'));
    assert.ok(liveHtml.includes('Bonus lembur'));
    assert.ok(liveHtml.includes('08:15 WIB'));
    assert.ok(liveHtml.includes('Transfer Antar Dompet (1)'));
    assert.ok(liveHtml.includes('BCA → Tunai'));
    assert.ok(liveHtml.includes('+Rp 150.000'));
    assert.ok(liveHtml.includes('-Rp 25.000'));
    assert.ok(liveHtml.includes('+Rp 125.000'));
    assert.equal(liveHtml.includes('\u2014'), false);

    // Deduplicated on second run
    const run2 = await workerMod.runScheduledTelegramChecks(envLive, ts2100, mockFetchLive);
    assert.equal(run2.sentCount, 0);

    // 3. KV Snapshot fallback via /api/finance-daily-sync when Supabase secrets absent
    const envKvOnly = {
      TELEGRAM_BOT_TOKEN: '123456:TESTTOKEN',
      TELEGRAM_CHAT_ID: '999888777',
      DITYA_SYNC_KV: mockKv,
    };
    const syncReq = new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/finance-daily-sync', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://ditya-hub.wahidityagilar6.workers.dev',
      },
      body: JSON.stringify({
        dateIso: '2026-12-25',
        totalBalance: 2450000,
        todayIncome: 50000,
        todayExpense: 18000,
        transactions: [
          {
            id: 'tx_1',
            type: 'expense',
            amount: 18000,
            category: 'Transport',
            wallet: 'GoPay',
            description: 'Bensin Pertalite',
            createdAt: '2026-12-25T01:00:00',
          },
          {
            id: 'tx_2',
            type: 'income',
            amount: 50000,
            category: 'Jualan',
            wallet: 'Cash',
            description: 'Transfer pesanan',
            createdAt: '2026-12-25T08:00:00Z',
          },
        ],
        transfers: [
          {
            id: 'tr_1',
            amount: 75000,
            fromWallet: 'BCA',
            toWallet: 'GoPay',
            transferDate: '2026-12-25',
            createdAt: '2026-12-25T02:00:00',
          },
        ],
        recentDays: [
          {
            dateIso: '2026-12-23',
            todayIncome: 0,
            todayExpense: 12000,
            transactions: [
              {
                id: 'tx_prev',
                type: 'expense',
                amount: 12000,
                category: 'Food',
                wallet: 'Tunai',
                description: 'Kopi susu',
                createdAt: '2026-12-23T03:00:00Z',
              },
            ],
            transfers: [],
          },
        ],
      }),
    });
    const syncRes = await workerMod.handleFinanceDailySyncRequest(syncReq, envKvOnly);
    assert.equal(syncRes.status, 200);
    const syncJson = await syncRes.json();
    assert.equal(syncJson.ok, true);
    assert.equal(syncJson.count, 2);
    assert.equal(syncJson.transferCount, 1);
    assert.equal(syncJson.syncedDays, 2);

    // 4. /transaksi command reads KV snapshot cleanly (including naive UTC timestamp -> WIB & transfer)
    const cmdOut = await workerMod.executeTelegramBotCommandWithMarkup('/transaksi 25', envKvOnly, {
      nowMs: Date.UTC(2026, 11, 25, 14, 0, 0),
    });
    assert.ok(cmdOut.text.includes('Bensin Pertalite'));
    assert.ok(cmdOut.text.includes('08:00 WIB'));
    assert.ok(cmdOut.text.includes('BCA → GoPay'));
    assert.ok(cmdOut.text.includes('Transfer pesanan'));
    assert.ok(cmdOut.text.includes('Rp 2.450.000'));
    assert.ok(cmdOut.text.includes('Snapshot Ditya Hub'));
    assert.ok(cmdOut.replyMarkup?.inline_keyboard?.[0]?.some((btn) => btn.callback_data === 'fin:refresh:2026-12-25'));

    const cmdPrev = await workerMod.executeTelegramBotCommandWithMarkup('/transaksi 23', envKvOnly, {
      nowMs: Date.UTC(2026, 11, 25, 14, 0, 0),
    });
    assert.ok(cmdPrev.text.includes('Kopi susu'));
    assert.ok(cmdPrev.text.includes('-Rp 12.000'));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Sunday Wrapped weekly recap fires strictly on Sunday 20:00 WIB, aggregates 7 days, and supports /wrapped', async () => {
  const { pathToFileURL } = await import('node:url');
  const esbuild = await import('esbuild');
  const tmpDir = fs.mkdtempSync(path.join(root, 'node_modules', '.ditya-wrapped-'));
  try {
    const outFile = path.join(tmpDir, 'worker-bundle.mjs');
    await esbuild.build({
      entryPoints: [path.join(root, 'worker/index.js')],
      bundle: true,
      format: 'esm',
      outfile: outFile,
    });
    const workerMod = await import(pathToFileURL(outFile).href);

    // 2026-12-27 is Sunday; 2026-12-26 is Saturday
    const sun2000 = workerMod.determineDueTelegramNotifications({
      todayIso: '2026-12-27',
      yesterdayIso: '2026-12-26',
      hourWib: 20,
      minuteWib: 0,
      todayCode: 'OFF',
      yesterdayCode: 'OFF',
      quranToday: {},
    });
    assert.equal(sun2000.some((d) => d.type === 'weekly_wrapped'), true);

    const sat2000 = workerMod.determineDueTelegramNotifications({
      todayIso: '2026-12-26',
      yesterdayIso: '2026-12-25',
      hourWib: 20,
      minuteWib: 0,
      todayCode: 'OFF',
      yesterdayCode: 'OFF',
      quranToday: {},
    });
    assert.equal(sat2000.some((d) => d.type === 'weekly_wrapped'), false);

    const kvMap = new Map([
      [
        'ditya_finance_daily:2026-12-24',
        JSON.stringify({
          dateIso: '2026-12-24',
          totalBalance: 5181512,
          totalIncome: 1000000,
          totalExpense: 30000,
          items: [
            { id: '1', type: 'expense', amount: 20000, category: 'Transport' },
            { id: '2', type: 'expense', amount: 10000, category: 'Food' },
            { id: '3', type: 'income', amount: 1000000, category: 'Gaji' },
          ],
        }),
      ],
      [
        'ditya_finance_daily:2026-12-26',
        JSON.stringify({
          dateIso: '2026-12-26',
          totalBalance: 5131512,
          totalIncome: 0,
          totalExpense: 50000,
          items: [{ id: '4', type: 'expense', amount: 50000, category: 'Transport' }],
        }),
      ],
      [
        'ditya_productivity_v1',
        JSON.stringify({
          habits: [{ id: 'read-15m', title: 'Membaca 15 menit' }],
          completions: {
            '2026-12-24': ['read-15m', 'podcast-1'],
            '2026-12-25': ['read-15m'],
            '2026-12-27': ['read-15m'],
          },
        }),
      ],
      [
        'quran_checks_v1',
        JSON.stringify({
          checks: {
            '2026-12-24': { waqiah: true, mulk: true, baqarah_last3: true },
            '2026-12-25': { waqiah: true, mulk: true, baqarah_last3: false },
            '2026-12-27': { waqiah: true, mulk: false, baqarah_last3: false },
          },
        }),
      ],
    ]);
    const mockEnv = {
      TELEGRAM_BOT_TOKEN: '123456:TESTTOKEN',
      TELEGRAM_CHAT_ID: '999888777',
      DITYA_SYNC_KV: {
        async get(key, type) {
          if (!kvMap.has(key)) return null;
          const raw = kvMap.get(key);
          return type === 'json' ? JSON.parse(raw) : raw;
        },
        async put(key, value) {
          kvMap.set(key, typeof value === 'string' ? value : JSON.stringify(value));
        },
      },
    };

    const cmdOut = await workerMod.executeTelegramBotCommandWithMarkup('/wrapped 2026-12-27', mockEnv, {
      nowMs: Date.UTC(2026, 11, 27, 13, 0, 0),
    });
    assert.ok(cmdOut.text.includes('Sunday Wrapped'));
    assert.ok(cmdOut.text.includes('+Rp 1.000.000'));
    assert.ok(cmdOut.text.includes('-Rp 80.000'));
    assert.ok(cmdOut.text.includes('Transport'));
    assert.ok(cmdOut.text.includes('4 aktivitas'));
    assert.ok(cmdOut.text.includes('6/21'));
    assert.ok(cmdOut.text.includes('Membaca 15 menit'));
    assert.equal(cmdOut.text.includes('\u2014'), false);
    assert.ok(
      cmdOut.replyMarkup?.inline_keyboard?.some((row) =>
        row.some((btn) => btn.callback_data === 'wrap:refresh:2026-12-27')
      )
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('buildLiveActivities emits commute_tracker with 4 stages in H-2h window and suppresses on OFF', async () => {
  const { pathToFileURL } = await import('node:url');
  const tmpDir = fs.mkdtempSync(path.join(root, 'node_modules', '.ditya-commute-'));
  try {
    await transpileTsToTempDir(
      ['src/lib/tapticEngine.ts', 'src/lib/shiftCalendar.ts', 'src/lib/liveActivity.ts'],
      tmpDir
    );
    const mod = await import(pathToFileURL(path.join(tmpDir, 'liveActivity.mjs')).href);

    // Shift 2 starts at 14:00 (840). At 13:10 (790), delta = 50 -> stage "Di Jalan" (idx 2)
    const activeRain = mod.buildLiveActivities({
      commute: {
        shiftCode: '2',
        minuteOfDay: 13 * 60 + 10,
        departSlot: { tempC: 29, rainProb: 80, condition: 'Hujan', needsRaincoat: true },
      },
    });
    const commuteItem = activeRain.find((a) => a.kind === 'commute_tracker');
    assert.ok(commuteItem);
    assert.equal(commuteItem.tone, 'amber');
    assert.equal(commuteItem.badge, 'Jas Hujan');
    assert.equal(commuteItem.stages.length, 4);
    assert.equal(commuteItem.stages[0].done, true);
    assert.equal(commuteItem.stages[1].done, true);
    assert.equal(commuteItem.stages[2].active, true);
    assert.equal(commuteItem.ctaTarget, 'open_commute_maps');

    // OFF day suppresses commute tracker
    const offList = mod.buildLiveActivities({
      commute: { shiftCode: 'OFF', minuteOfDay: 13 * 60 + 10, departSlot: null },
    });
    assert.equal(offList.some((a) => a.kind === 'commute_tracker'), false);

    // Outside H-2h window suppresses commute tracker
    const earlyList = mod.buildLiveActivities({
      commute: { shiftCode: '2', minuteOfDay: 10 * 60, departSlot: null },
    });
    assert.equal(earlyList.some((a) => a.kind === 'commute_tracker'), false);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('quickFinanceEngine parses Indonesian shorthand, matches wallets/categories/rules, and computes Safe-to-Spend accurately', async () => {
  const { pathToFileURL } = await import('node:url');
  const tmpDir = fs.mkdtempSync(path.join(root, 'node_modules', '.ditya-qfin-'));
  try {
    await transpileTsToTempDir(['src/lib/quickFinanceEngine.ts'], tmpDir);
    const mod = await import(pathToFileURL(path.join(tmpDir, 'quickFinanceEngine.mjs')).href);

    // Shorthand parser cases
    const p1 = mod.parseQuickTransactionInput('-25k kopi bca');
    assert.equal(p1.type, 'expense');
    assert.equal(p1.amount, 25000);
    assert.equal(p1.description, 'kopi');
    assert.equal(p1.walletHint, 'bca');

    const p2 = mod.parseQuickTransactionInput('+150k omzet tunai');
    assert.equal(p2.type, 'income');
    assert.equal(p2.amount, 150000);
    assert.equal(p2.description, 'omzet');
    assert.equal(p2.walletHint, 'tunai');

    const p3 = mod.parseQuickTransactionInput('25rb makan siang gopay');
    assert.equal(p3.type, 'expense');
    assert.equal(p3.amount, 25000);
    assert.equal(p3.description, 'makan siang');
    assert.equal(p3.walletHint, 'gopay');

    const p4 = mod.parseQuickTransactionInput('keluar 18.500 bensin @cash #transport 2026-12-20');
    assert.equal(p4.type, 'expense');
    assert.equal(p4.amount, 18500);
    assert.equal(p4.description, 'bensin');
    assert.equal(p4.walletHint, 'cash');
    assert.equal(p4.categoryHint, 'transport');
    assert.equal(p4.dateIso, '2026-12-20');

    const p5 = mod.parseQuickTransactionInput('masuk 1.5jt gaji seabank');
    assert.equal(p5.type, 'income');
    assert.equal(p5.amount, 1500000);
    assert.equal(p5.description, 'gaji');
    assert.equal(p5.walletHint, 'seabank');

    const p6 = mod.parseQuickTransactionInput('kopi 12,5k');
    assert.equal(p6.type, 'expense');
    assert.equal(p6.amount, 12500);
    assert.equal(p6.description, 'kopi');
    assert.equal(p6.walletHint, '');

    assert.equal(mod.parseQuickTransactionInput('beli 2 kopi'), null);

    // Wallet / category / rules matching
    const wallets = [
      { id: 'w-bca', name: 'BCA' },
      { id: 'w-cash', name: 'Cash' },
      { id: 'w-sea', name: 'SeaBank' },
    ];
    assert.equal(mod.resolveWalletMatch(wallets, 'tunai')?.id, 'w-cash');
    assert.equal(mod.resolveWalletMatch(wallets, 'bca')?.id, 'w-bca');
    assert.equal(mod.resolveWalletMatch(wallets, '', 'w-sea')?.id, 'w-sea');

    const categories = [
      { id: 1, name: 'Makan & Minum', type: 'expense' },
      { id: 2, name: 'Transportasi', type: 'expense' },
      { id: 3, name: 'Lainnya', type: 'expense' },
      { id: 10, name: 'Side Income', type: 'income' },
      { id: 11, name: 'Gaji Utama', type: 'income' },
    ];
    const rules = [
      {
        transactionType: 'expense',
        matchOperator: 'contains',
        matchValue: 'kopi kenangan',
        categoryId: 3,
        walletId: 'w-bca',
        priority: 1,
      },
    ];
    assert.equal(mod.resolveCategoryMatch(categories, 'expense', 'kopi susu', '', [])?.id, 1);
    assert.equal(mod.resolveCategoryMatch(categories, 'expense', 'bensin', 'transport', [])?.id, 2);
    assert.equal(mod.resolveCategoryMatch(categories, 'expense', 'kopi kenangan', '', rules)?.id, 3);
    assert.equal(mod.resolveCategoryMatch(categories, 'income', 'gaji desember', '', [])?.id, 11);

    // Safe-to-Spend calculations
    // Before payday: Dec 20 -> payday Dec 25 -> 5 days remaining
    const stsBefore = mod.computeSafeToSpend({
      todayIso: '2026-12-20',
      totalBalance: 900000,
      todayExpense: 100000,
      config: { paydayDay: 25, protectedReserve: 500000, monthlyBudgetCap: 0 },
    });
    // startOfDayLiquid = 900k + 100k - 500k = 500k -> 500k / 5 = 100k/day -> remaining 0 -> caution
    assert.equal(stsBefore.daysRemaining, 5);
    assert.equal(stsBefore.nextPaydayIso, '2026-12-25');
    assert.equal(stsBefore.dailyAllowance, 100000);
    assert.equal(stsBefore.remainingToday, 0);
    assert.equal(stsBefore.paceStatus, 'caution');

    // On payday: Dec 25 -> rolls to Jan 25 (31 days)
    const stsRollover = mod.computeSafeToSpend({
      todayIso: '2026-12-25',
      totalBalance: 3100000,
      todayExpense: 0,
      config: { paydayDay: 25, protectedReserve: 0, monthlyBudgetCap: 0 },
    });
    assert.equal(stsRollover.nextPaydayIso, '2027-01-25');
    assert.equal(stsRollover.daysRemaining, 31);
    assert.equal(stsRollover.dailyAllowance, 100000);
    assert.equal(stsRollover.paceStatus, 'safe');

    // Feb 28 clamping for paydayDay = 31 (non-leap year 2026)
    const stsFeb = mod.computeSafeToSpend({
      todayIso: '2026-02-18',
      totalBalance: 1000000,
      todayExpense: 150000,
      config: { paydayDay: 31, protectedReserve: 0, monthlyBudgetCap: 0 },
    });
    assert.equal(stsFeb.nextPaydayIso, '2026-02-28');
    assert.equal(stsFeb.daysRemaining, 10);
    // startOfDay = 1.15M -> allowance 115k -> spent 150k -> over
    assert.equal(stsFeb.dailyAllowance, 115000);
    assert.equal(stsFeb.remainingToday, -35000);
    assert.equal(stsFeb.paceStatus, 'over');

    // Monthly budget cap clamps pool
    const stsCap = mod.computeSafeToSpend({
      todayIso: '2026-12-20',
      totalBalance: 5000000,
      todayExpense: 20000,
      last31DaysExpenseByDate: { '2026-12-10': 600000 },
      config: { paydayDay: 25, protectedReserve: 0, monthlyBudgetCap: 1000000 },
    });
    // remainingCapBeforeToday = 400k / 5 days = 80k/day -> remainingToday = 60k -> safe
    assert.equal(stsCap.dailyAllowance, 80000);
    assert.equal(stsCap.remainingToday, 60000);
    assert.equal(stsCap.paceStatus, 'safe');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Spotlight surfaces quick transaction shorthand and liveActivity emits finance_guardrail safely', async () => {
  const { pathToFileURL } = await import('node:url');
  const tmpDir = fs.mkdtempSync(path.join(root, 'node_modules', '.ditya-spot-fin-'));
  try {
    await transpileTsToTempDir(
      ['src/lib/spotlightEngine.ts', 'src/lib/liveActivity.ts'],
      tmpDir
    );
    const spotMod = await import(pathToFileURL(path.join(tmpDir, 'spotlightEngine.mjs')).href);
    const liveMod = await import(pathToFileURL(path.join(tmpDir, 'liveActivity.mjs')).href);

    const mockDataset = { label: 'Mock', dates: ['2026-12-25'], people: [] };
    const results = spotMod.querySpotlight('-25k kopi bca', {
      dataset: mockDataset,
      todayIso: '2026-12-25',
      tomorrowIso: '2026-12-26',
      financeSummary: {
        userEmail: 'u@example.com',
        totalBalance: 1000000,
        todayExpense: 0,
        walletCount: 1,
        fetchedAt: '10:00',
        wallets: [{ id: 'w1', name: 'BCA' }],
      },
      isStealth: false,
      remindersEnabled: false,
    });
    assert.equal(results[0].action.type, 'open_quick_transaction');
    assert.equal(results[0].action.draftText, '-25k kopi bca');
    assert.ok(results[0].title.includes('25.000'));

    // Guardrail hidden on safe
    const safeActs = liveMod.buildLiveActivities({
      financeGuardrail: {
        paceStatus: 'safe',
        dailyAllowance: 100000,
        remainingToday: 60000,
        todayExpense: 40000,
        daysRemaining: 10,
        isStealth: false,
      },
    });
    assert.equal(safeActs.some((a) => a.kind === 'finance_guardrail'), false);

    // Guardrail caution emits amber
    const cautionActs = liveMod.buildLiveActivities({
      financeGuardrail: {
        paceStatus: 'caution',
        dailyAllowance: 100000,
        remainingToday: 15000,
        todayExpense: 85000,
        daysRemaining: 5,
        isStealth: false,
      },
    });
    const cautionItem = cautionActs.find((a) => a.kind === 'finance_guardrail');
    assert.ok(cautionItem);
    assert.equal(cautionItem.tone, 'amber');
    assert.ok(cautionItem.compactSubtitle.includes('Rp15rb'));

    // Guardrail over emits danger and respects Stealth Mode
    const overStealthActs = liveMod.buildLiveActivities({
      financeGuardrail: {
        paceStatus: 'over',
        dailyAllowance: 100000,
        remainingToday: -25000,
        todayExpense: 125000,
        daysRemaining: 5,
        isStealth: true,
      },
    });
    const overItem = overStealthActs.find((a) => a.kind === 'finance_guardrail');
    assert.ok(overItem);
    assert.equal(overItem.tone, 'danger');
    assert.equal(overItem.compactSubtitle, 'Mode sensor aktif');
    assert.equal(overItem.expandedDetail.includes('25rb'), false);
    assert.equal(overItem.ctaTarget, 'open_finance');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Worker /catat, shorthand +/- messages, fin:undo callback, KV queue fallback, and budget config routes', async () => {
  const { pathToFileURL } = await import('node:url');
  const esbuild = await import('esbuild');
  const tmpDir = fs.mkdtempSync(path.join(root, 'node_modules', '.ditya-worker-catat-'));
  try {
    const outFile = path.join(tmpDir, 'worker-bundle.mjs');
    await esbuild.build({
      entryPoints: [path.join(root, 'worker/index.js')],
      bundle: true,
      format: 'esm',
      outfile: outFile,
    });
    const workerMod = await import(pathToFileURL(outFile).href);

    const kvMap = new Map();
    const mockKv = {
      async get(key, type) {
        if (!kvMap.has(key)) return null;
        const raw = kvMap.get(key);
        return type === 'json' ? JSON.parse(raw) : raw;
      },
      async put(key, value) {
        kvMap.set(key, typeof value === 'string' ? value : JSON.stringify(value));
      },
      async delete(key) {
        kvMap.delete(key);
      },
    };

    // 1. Budget config route GET/POST
    const envBase = {
      DITYA_SYNC_KV: mockKv,
      TELEGRAM_BOT_TOKEN: '123456:TESTTOKEN',
      TELEGRAM_CHAT_ID: '999888777',
    };
    const saveCfgRes = await workerMod.handleFinanceBudgetConfigRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/finance-budget-config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ paydayDay: 45, protectedReserve: 500000, monthlyBudgetCap: -10 }),
      }),
      envBase
    );
    assert.equal(saveCfgRes.status, 200);
    const saveCfgJson = await saveCfgRes.json();
    assert.equal(saveCfgJson.config.paydayDay, 31);
    assert.equal(saveCfgJson.config.protectedReserve, 500000);
    assert.equal(saveCfgJson.config.monthlyBudgetCap, 0);

    // Seed balance so Safe-to-Spend renders
    await mockKv.put(
      'ditya_finance_latest_balance_v1',
      JSON.stringify({ totalBalance: 1500000, dateIso: '2026-12-25', updatedAt: '2026-12-25T01:00:00Z' })
    );

    // 2. Live Supabase mode: /catat -25k kopi bca + fin:undo:sb
    const insertCalls = [];
    const deleteCalls = [];
    const tgCalls = [];
    const mockFetchLive = async (url, init = {}) => {
      const u = String(url);
      if (u.includes('/rest/v1/wallets')) {
        return new Response(
          JSON.stringify([
            { id: 'w-bca-1', name: 'BCA', user_id: 'user-uuid-1' },
            { id: 'w-cash-1', name: 'Cash', user_id: 'user-uuid-1' },
          ]),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (u.includes('/rest/v1/categories')) {
        return new Response(
          JSON.stringify([
            { id: 11, name: 'Makan & Minum', type: 'expense' },
            { id: 22, name: 'Side Income', type: 'income' },
          ]),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (u.includes('/rest/v1/category_rules')) {
        return new Response(JSON.stringify([]), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      if (u.includes('/rest/v1/transactions') && init.method === 'POST') {
        const body = JSON.parse(init.body);
        insertCalls.push(body);
        return new Response(
          JSON.stringify([{ id: 777, created_at: '2026-12-25T03:00:00Z' }]),
          { status: 201, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (u.includes('/rest/v1/transactions') && init.method === 'DELETE') {
        deleteCalls.push(u);
        return new Response(null, { status: 204 });
      }
      if (u.includes('api.telegram.org')) {
        tgCalls.push({ url: u, body: JSON.parse(init.body || '{}') });
        return new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response('not mocked', { status: 404 });
    };

    const envLive = {
      ...envBase,
      SUPABASE_URL: 'https://demo.supabase.co',
      SUPABASE_SERVICE_ROLE_KEY: 'srv-key',
      SUPABASE_USER_ID: 'user-uuid-1',
    };
    const nowMs = Date.UTC(2026, 11, 25, 3, 0, 0); // 2026-12-25 10:00 WIB

    const catatRes = await workerMod.executeTelegramBotCommandWithMarkup(
      '/catat -25k kopi bca',
      envLive,
      { nowMs, fetchImpl: mockFetchLive }
    );
    assert.equal(insertCalls.length, 1);
    assert.equal(insertCalls[0].user_id, 'user-uuid-1');
    assert.equal(insertCalls[0].amount, 25000);
    assert.equal(insertCalls[0].category_id, 11);
    assert.equal(insertCalls[0].wallet_id, 'w-bca-1');
    assert.equal(insertCalls[0].payment_method, 'BCA');
    assert.ok(insertCalls[0].tags.includes('time:10:00'));
    assert.ok(insertCalls[0].tags.includes('telegram'));
    assert.ok(catatRes.text.includes('Jatah Aman Hari Ini'));
    const undoBtn = catatRes.replyMarkup.inline_keyboard[0][0];
    assert.equal(undoBtn.callback_data, 'fin:undo:sb:777:2026-12-25');

    // Verify shorthand without /catat also works
    const shortRes = await workerMod.executeTelegramBotCommandWithMarkup(
      '-15k roti cash',
      envLive,
      { nowMs, fetchImpl: mockFetchLive }
    );
    assert.equal(insertCalls.length, 2);
    assert.equal(insertCalls[1].amount, 15000);
    assert.equal(insertCalls[1].wallet_id, 'w-cash-1');
    assert.ok(shortRes.text.includes('Tercatat'));

    // Undo callback deletes Supabase record and reverses KV balance
    const undoCbRes = await workerMod.handleTelegramCallbackQuery(
      {
        id: 'cb-1',
        data: 'fin:undo:sb:777:2026-12-25',
        from: { id: 999888777 },
        message: { message_id: 55, chat: { id: 999888777 } },
      },
      envLive,
      { nowMs, fetchImpl: mockFetchLive }
    );
    assert.equal(undoCbRes.handled, true);
    assert.equal(undoCbRes.action, 'fin_undo');
    assert.equal(deleteCalls.length, 1);
    assert.ok(deleteCalls[0].includes('id=eq.777'));

    // 3. KV queue fallback mode (no Supabase secrets) + /api/finance-quick-queue ack + fin:undo:q
    const qRes = await workerMod.executeTelegramBotCommandWithMarkup(
      '/catat +150k omzet tunai',
      envBase,
      { nowMs, fetchImpl: mockFetchLive }
    );
    assert.ok(qRes.text.includes('Masuk antrean Ditya Hub'));
    const qUndoData = qRes.replyMarkup.inline_keyboard[0][0].callback_data;
    assert.ok(qUndoData.startsWith('fin:undo:q:q_'));

    const qListRes = await workerMod.handleFinanceQuickQueueRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/finance-quick-queue'),
      envBase
    );
    const qListJson = await qListRes.json();
    assert.equal(qListJson.items.length, 1);
    assert.equal(qListJson.items[0].amount, 150000);
    assert.equal(qListJson.items[0].type, 'income');

    // Cancel queued item via fin:undo:q
    const qUndoCb = await workerMod.handleTelegramCallbackQuery(
      {
        id: 'cb-2',
        data: qUndoData,
        from: { id: 999888777 },
        message: { message_id: 56, chat: { id: 999888777 } },
      },
      envBase,
      { nowMs, fetchImpl: mockFetchLive }
    );
    assert.equal(qUndoCb.handled, true);

    const qAfterUndo = await (
      await workerMod.handleFinanceQuickQueueRequest(
        new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/finance-quick-queue'),
        envBase
      )
    ).json();
    assert.equal(qAfterUndo.items.length, 0);

    // Queue another item and ack via POST
    await workerMod.executeTelegramBotCommandWithMarkup('/catat -10k parkir', envBase, {
      nowMs,
      fetchImpl: mockFetchLive,
    });
    const qSecondList = await (
      await workerMod.handleFinanceQuickQueueRequest(
        new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/finance-quick-queue'),
        envBase
      )
    ).json();
    assert.equal(qSecondList.items.length, 1);
    const ackRes = await workerMod.handleFinanceQuickQueueRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/finance-quick-queue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'ack', ids: [qSecondList.items[0].queueId] }),
      }),
      envBase
    );
    const ackJson = await ackRes.json();
    assert.equal(ackJson.ok, true);
    assert.equal(ackJson.remaining, 0);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('v52 Feature #1: Majalengka prayer times Kemenag RI, pre-adzan Live Activity, and Worker /sholat', async () => {
  const { pathToFileURL } = await import('node:url');
  const esbuild = await import('esbuild');
  const tmpDir = fs.mkdtempSync(path.join(root, 'node_modules', '.ditya-v52-prayer-'));
  try {
    await transpileTsToTempDir(
      ['src/lib/prayerTimesEngine.ts', 'src/lib/liveActivity.ts'],
      tmpDir
    );
    const prayerMod = await import(
      pathToFileURL(path.join(tmpDir, 'prayerTimesEngine.mjs')).href
    );
    const liveMod = await import(
      pathToFileURL(path.join(tmpDir, 'liveActivity.mjs')).href
    );

    const schedule = prayerMod.computeMajalengkaPrayerTimes('2026-12-25');
    assert.equal(schedule.prayers.length, 5);
    assert.deepEqual(
      schedule.prayers.map((p) => p.key),
      ['subuh', 'dzuhur', 'ashar', 'maghrib', 'isya']
    );
    const byKey = Object.fromEntries(schedule.prayers.map((p) => [p.key, p]));
    // Majalengka late December Kemenag RI solar sanity bounds (WIB minutes)
    assert.ok(byKey.subuh.minuteOfDay >= 4 * 60 + 5 && byKey.subuh.minuteOfDay <= 4 * 60 + 25, byKey.subuh.timeLabel);
    assert.ok(byKey.dzuhur.minuteOfDay >= 11 * 60 + 45 && byKey.dzuhur.minuteOfDay <= 12 * 60, byKey.dzuhur.timeLabel);
    assert.ok(byKey.ashar.minuteOfDay >= 15 * 60 + 10 && byKey.ashar.minuteOfDay <= 15 * 60 + 35, byKey.ashar.timeLabel);
    assert.ok(byKey.maghrib.minuteOfDay >= 17 * 60 + 55 && byKey.maghrib.minuteOfDay <= 18 * 60 + 20, byKey.maghrib.timeLabel);
    assert.ok(byKey.isya.minuteOfDay >= 19 * 60 + 10 && byKey.isya.minuteOfDay <= 19 * 60 + 35, byKey.isya.timeLabel);
    assert.equal(schedule.imsakMin, byKey.subuh.minuteOfDay - 10);

    // Strictly ascending order
    for (let i = 1; i < schedule.prayers.length; i += 1) {
      assert.ok(schedule.prayers[i].minuteOfDay > schedule.prayers[i - 1].minuteOfDay);
    }

    // After-Isya rollover to tomorrow's Subuh
    const lateStatus = prayerMod.getPrayerStatusAtMinute('2026-12-25', 23 * 60 + 30, '2026-12-26');
    assert.equal(lateStatus.status.isTomorrowNext, true);
    assert.equal(lateStatus.status.nextPrayer.key, 'subuh');
    assert.equal(lateStatus.status.isPreAdzanWindow, false);

    // Pre-adzan window H-30m gating in Live Activity
    const at20m = prayerMod.getPrayerStatusAtMinute(
      '2026-12-25',
      byKey.maghrib.minuteOfDay - 20,
      '2026-12-26'
    );
    assert.equal(at20m.status.isPreAdzanWindow, true);
    const itemsInWindow = liveMod.buildLiveActivities({
      prayerCountdown: {
        nextLabel: at20m.status.nextPrayer.label,
        nextTimeLabel: at20m.status.nextPrayer.timeLabel,
        minutesUntilNext: at20m.status.minutesUntilNext,
        isPreAdzanWindow: at20m.status.isPreAdzanWindow,
        locationLabel: at20m.schedule.locationLabel,
      },
    });
    const prayerCard = itemsInWindow.find((it) => it.kind === 'prayer_countdown');
    assert.ok(prayerCard);
    assert.equal(prayerCard.ctaTarget, 'open_quran');

    const at45m = prayerMod.getPrayerStatusAtMinute(
      '2026-12-25',
      byKey.maghrib.minuteOfDay - 45,
      '2026-12-26'
    );
    assert.equal(at45m.status.isPreAdzanWindow, false);
    const itemsOutside = liveMod.buildLiveActivities({
      prayerCountdown: {
        nextLabel: at45m.status.nextPrayer.label,
        nextTimeLabel: at45m.status.nextPrayer.timeLabel,
        minutesUntilNext: at45m.status.minutesUntilNext,
        isPreAdzanWindow: at45m.status.isPreAdzanWindow,
      },
    });
    assert.equal(itemsOutside.some((it) => it.kind === 'prayer_countdown'), false);

    // Worker /sholat command
    const outFile = path.join(tmpDir, 'worker-bundle.mjs');
    await esbuild.build({
      entryPoints: [path.join(root, 'worker/index.js')],
      bundle: true,
      format: 'esm',
      outfile: outFile,
    });
    const workerMod = await import(pathToFileURL(outFile).href);
    const nowMs = Date.UTC(2026, 11, 25, 3, 0, 0); // 10:00 WIB
    const cmdOut = await workerMod.executeTelegramBotCommandWithMarkup('/sholat', {}, { nowMs });
    assert.ok(cmdOut.text.includes('Pilangsari, Majalengka'));
    assert.ok(cmdOut.text.includes('Subuh'));
    assert.ok(cmdOut.text.includes('Dzuhur'));
    assert.ok(cmdOut.text.includes('Isya'));
    assert.equal(cmdOut.text.includes('\u2014'), false);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('v52 Feature #2: Subscriptions bill sentinel, Safe-to-Spend autoLockBills, /tagihan, bill:pay, and 07:00 WIB alert', async () => {
  const { pathToFileURL } = await import('node:url');
  const esbuild = await import('esbuild');
  const tmpDir = fs.mkdtempSync(path.join(root, 'node_modules', '.ditya-v52-bills-'));
  try {
    await transpileTsToTempDir(['src/lib/quickFinanceEngine.ts'], tmpDir);
    const qfMod = await import(
      pathToFileURL(path.join(tmpDir, 'quickFinanceEngine.mjs')).href
    );

    const rawSubs = [
      { id: 'sub-wifi', name: 'IndiHome', amount: 300000, due_date: 27, category_id: 5, payment_method: 'BCA' },
      { id: 'sub-listrik', name: 'Token PLN', amount: 200000, due_date: 20, category_id: 5, payment_method: 'Cash' },
      { id: 'sub-cloud', name: 'iCloud+', amount: 49000, due_date: 10, category_id: 9, payment_method: 'BCA' },
    ];
    const monthTxs = [
      { description: 'Pembayaran PLN Desember', amount: 200000, category_id: 5, tags: ['bill:sub-listrik'] },
      { description: 'icloud+', amount: 49000, category_id: 9, tags: [] },
    ];
    const evalRes = qfMod.evaluateSubscriptionItems(rawSubs, monthTxs, '2026-12-25');
    assert.equal(evalRes.unpaidBillsTotal, 300000);
    assert.equal(evalRes.unpaidCount, 1);
    assert.equal(evalRes.dueSoonCount, 1);
    const wifi = evalRes.subscriptions.find((s) => s.id === 'sub-wifi');
    const listrik = evalRes.subscriptions.find((s) => s.id === 'sub-listrik');
    const cloud = evalRes.subscriptions.find((s) => s.id === 'sub-cloud');
    assert.equal(wifi.isPaid, false);
    assert.equal(wifi.dueStatus, 'due_soon');
    assert.equal(listrik.isPaid, true);
    assert.equal(cloud.isPaid, true);

    const stsLocked = qfMod.computeSafeToSpend({
      todayIso: '2026-12-25',
      totalBalance: 1300000,
      todayExpense: 0,
      unpaidBillsTotal: 300000,
      config: { paydayDay: 25, protectedReserve: 0, monthlyBudgetCap: 0, autoLockBills: true },
    });
    assert.equal(stsLocked.lockedBillsAmount, 300000);
    assert.equal(stsLocked.spendablePool, 1000000);

    const stsUnlocked = qfMod.computeSafeToSpend({
      todayIso: '2026-12-25',
      totalBalance: 1300000,
      todayExpense: 0,
      unpaidBillsTotal: 300000,
      config: { paydayDay: 25, protectedReserve: 0, monthlyBudgetCap: 0, autoLockBills: false },
    });
    assert.equal(stsUnlocked.lockedBillsAmount, 0);
    assert.equal(stsUnlocked.spendablePool, 1300000);

    // Worker flow
    const outFile = path.join(tmpDir, 'worker-bundle.mjs');
    await esbuild.build({
      entryPoints: [path.join(root, 'worker/index.js')],
      bundle: true,
      format: 'esm',
      outfile: outFile,
    });
    const workerMod = await import(pathToFileURL(outFile).href);

    const kvMap = new Map();
    const mockKv = {
      async get(key, type) {
        if (!kvMap.has(key)) return null;
        const raw = kvMap.get(key);
        return type === 'json' ? JSON.parse(raw) : raw;
      },
      async put(key, value) {
        kvMap.set(key, typeof value === 'string' ? value : JSON.stringify(value));
      },
      async delete(key) {
        kvMap.delete(key);
      },
    };
    const envBase = {
      DITYA_SYNC_KV: mockKv,
      TELEGRAM_BOT_TOKEN: '123456:TESTTOKEN',
      TELEGRAM_CHAT_ID: '999888777',
    };

    const syncRes = await workerMod.handleFinanceDailySyncRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/finance-daily-sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dateIso: '2026-12-25',
          totalBalance: 1500000,
          todayExpense: 0,
          todayIncome: 0,
          subscriptions: [
            { id: 'sub-wifi', name: 'IndiHome', amount: 300000, dueDate: 27, categoryId: 5, paymentMethod: 'BCA', isPaid: false },
          ],
        }),
      }),
      envBase
    );
    assert.equal(syncRes.status, 200);
    assert.ok(kvMap.has('ditya_finance_bills_v1'));

    const tagihanOut = await workerMod.executeTelegramBotCommandWithMarkup('/tagihan', envBase, {
      nowMs: Date.UTC(2026, 11, 25, 0, 5, 0), // 07:05 WIB
    });
    assert.ok(tagihanOut.text.includes('IndiHome'));
    assert.equal(tagihanOut.text.includes('\u2014'), false);
    assert.equal(tagihanOut.replyMarkup.inline_keyboard[0][0].callback_data, 'bill:pay:sub-wifi');

    // 07:05 WIB sentinel fires once and dedups on 2nd run
    const sentMsgs = [];
    const mockTgFetch = async (url, init = {}) => {
      const u = String(url);
      if (u.includes('api.telegram.org')) {
        sentMsgs.push({ url: u, body: JSON.parse(init.body || '{}') });
        return new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response('not mocked', { status: 404 });
    };
    const cronNowMs = Date.UTC(2026, 11, 25, 0, 5, 0); // 07:05 WIB
    await workerMod.runScheduledTelegramChecks(envBase, cronNowMs, mockTgFetch);
    const billAlertsFirst = sentMsgs.filter((m) => String(m.body?.text || '').includes('IndiHome'));
    assert.equal(billAlertsFirst.length, 1);

    await workerMod.runScheduledTelegramChecks(envBase, cronNowMs, mockTgFetch);
    const billAlertsSecond = sentMsgs.filter((m) => String(m.body?.text || '').includes('IndiHome'));
    assert.equal(billAlertsSecond.length, 1);

    // bill:pay callback inserts transaction into mocked Supabase with bill:<id> tag & marks paid in KV
    const sbInserts = [];
    const mockSbFetch = async (url, init = {}) => {
      const u = String(url);
      if (u.includes('/rest/v1/subscriptions')) {
        return new Response(
          JSON.stringify([
            { id: 'sub-wifi', name: 'IndiHome', amount: 300000, due_date: 27, category_id: 5, payment_method: 'BCA', categories: { name: 'Internet' } },
          ]),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (u.includes('/rest/v1/transactions') && (!init.method || init.method === 'GET')) {
        return new Response(JSON.stringify([]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (u.includes('/rest/v1/wallets')) {
        return new Response(
          JSON.stringify([{ id: 'w-bca', name: 'BCA', user_id: 'u-1' }]),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (u.includes('/rest/v1/transactions') && init.method === 'POST') {
        sbInserts.push(JSON.parse(init.body));
        return new Response(JSON.stringify([{ id: 901 }]), {
          status: 201,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (u.includes('api.telegram.org')) {
        return new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response('not mocked', { status: 404 });
    };

    const envLive = {
      ...envBase,
      SUPABASE_URL: 'https://demo.supabase.co',
      SUPABASE_SERVICE_ROLE_KEY: 'srv-key',
      SUPABASE_USER_ID: 'u-1',
    };
    const payCb = await workerMod.handleTelegramCallbackQuery(
      {
        id: 'cb-bill-1',
        data: 'bill:pay:sub-wifi',
        from: { id: 999888777 },
        message: { message_id: 88, chat: { id: 999888777 } },
      },
      envLive,
      { nowMs: cronNowMs, fetchImpl: mockSbFetch }
    );
    assert.equal(payCb.handled, true);
    assert.equal(payCb.mode, 'supabase_live');
    assert.equal(sbInserts.length, 1);
    assert.ok(sbInserts[0].tags.includes('bill:sub-wifi'));
    assert.ok(sbInserts[0].tags.includes('tagihan-rutin'));

    const savedBillsAfter = JSON.parse(kvMap.get('ditya_finance_bills_v1'));
    assert.equal(savedBillsAfter.bills[0].isPaid, true);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('v52 Feature #3: Apple Shortcuts bridge hashes token with SHA-256 and supports shift/sholat/catat/drop/lock', async () => {
  const { pathToFileURL } = await import('node:url');
  const esbuild = await import('esbuild');
  const tmpDir = fs.mkdtempSync(path.join(root, 'node_modules', '.ditya-v52-shortcut-'));
  try {
    const outFile = path.join(tmpDir, 'worker-bundle.mjs');
    await esbuild.build({
      entryPoints: [path.join(root, 'worker/index.js')],
      bundle: true,
      format: 'esm',
      outfile: outFile,
    });
    const workerMod = await import(pathToFileURL(outFile).href);

    const kvMap = new Map();
    const mockKv = {
      async get(key, type) {
        if (!kvMap.has(key)) return null;
        const raw = kvMap.get(key);
        return type === 'json' ? JSON.parse(raw) : raw;
      },
      async put(key, value) {
        kvMap.set(key, typeof value === 'string' ? value : JSON.stringify(value));
      },
      async delete(key) {
        kvMap.delete(key);
      },
    };
    const env = { DITYA_SYNC_KV: mockKv };
    const nowMs = Date.UTC(2026, 11, 25, 3, 0, 0);

    // 1. Rotate generates dhsc_... raw token once and stores only hash in KV
    const postCfg = await workerMod.handleShortcutConfigRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/shortcut-config', {
        method: 'POST',
      }),
      env
    );
    assert.equal(postCfg.status, 200);
    const postJson = await postCfg.json();
    assert.ok(postJson.token.startsWith('dhsc_'));
    const rawKvRec = kvMap.get('ditya_shortcut_bridge_v1');
    assert.equal(rawKvRec.includes(postJson.token), false);
    const parsedRec = JSON.parse(rawKvRec);
    assert.equal(parsedRec.tokenHash, await workerMod.sha256HexWorker(postJson.token));

    // GET config never exposes raw token
    const getCfg = await workerMod.handleShortcutConfigRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/shortcut-config'),
      env
    );
    const getJson = await getCfg.json();
    assert.equal(getJson.configured, true);
    assert.equal(JSON.stringify(getJson).includes(postJson.token), false);

    // 2. Reject missing or wrong token with 401
    const unauth1 = await workerMod.handleShortcutBridgeRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/shortcut?action=sholat'),
      env,
      { nowMs }
    );
    assert.equal(unauth1.status, 401);

    const unauth2 = await workerMod.handleShortcutBridgeRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/shortcut?action=sholat&token=dhsc_wrong'),
      env,
      { nowMs }
    );
    assert.equal(unauth2.status, 401);

    // 3. Valid token executes shift (text), sholat, catat, drop, lock
    const mockFetch = async () => new Response(JSON.stringify({}), { status: 404 });

    const shiftRes = await workerMod.handleShortcutBridgeRequest(
      new Request(
        `https://ditya-hub.wahidityagilar6.workers.dev/api/shortcut?action=shift&day=tomorrow&format=text&token=${postJson.token}`
      ),
      env,
      { nowMs, fetchImpl: mockFetch }
    );
    assert.equal(shiftRes.status, 200);
    assert.ok((shiftRes.headers.get('Content-Type') || '').includes('text/plain'));
    const shiftText = await shiftRes.text();
    assert.ok(shiftText.includes('Jadwal besok'));
    assert.equal(shiftText.includes('\u2014'), false);

    const sholatRes = await workerMod.handleShortcutBridgeRequest(
      new Request(
        `https://ditya-hub.wahidityagilar6.workers.dev/api/shortcut?action=sholat&token=${postJson.token}`
      ),
      env,
      { nowMs, fetchImpl: mockFetch }
    );
    const sholatJson = await sholatRes.json();
    assert.equal(sholatJson.ok, true);
    assert.ok(sholatJson.speech.includes('Sholat berikutnya'));

    const catatRes = await workerMod.handleShortcutBridgeRequest(
      new Request(
        `https://ditya-hub.wahidityagilar6.workers.dev/api/shortcut?action=catat&text=${encodeURIComponent('-15k kopi')}&token=${postJson.token}`
      ),
      env,
      { nowMs, fetchImpl: mockFetch }
    );
    const catatJson = await catatRes.json();
    assert.equal(catatJson.ok, true);
    assert.ok(catatJson.speech.includes('15.000'));

    const dropRes = await workerMod.handleShortcutBridgeRequest(
      new Request(
        `https://ditya-hub.wahidityagilar6.workers.dev/api/shortcut?action=drop&format=text&token=${postJson.token}`,
        { method: 'POST', body: 'Catatan back tap iPhone' }
      ),
      env,
      { nowMs, fetchImpl: mockFetch }
    );
    assert.equal(dropRes.status, 200);
    assert.ok((await dropRes.text()).includes('Ditya Drop'));

    const lockRes = await workerMod.handleShortcutBridgeRequest(
      new Request(
        `https://ditya-hub.wahidityagilar6.workers.dev/api/shortcut?action=lock&token=${postJson.token}`
      ),
      env,
      { nowMs, fetchImpl: mockFetch }
    );
    const lockJson = await lockRes.json();
    assert.equal(lockJson.ok, true);
    assert.ok(lockJson.speech.includes('dikunci'));

    const updatedMeta = JSON.parse(kvMap.get('ditya_shortcut_bridge_v1'));
    assert.equal(updatedMeta.lastAction, 'lock');
    assert.ok(Boolean(updatedMeta.lastUsedAt));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('v52.1: Structured Siri Form/Multipart catat preserves normal Telegram flow, supports tagihan and ask router', async () => {
  const { pathToFileURL } = await import('node:url');
  const esbuild = await import('esbuild');
  const tmpDir = fs.mkdtempSync(path.join(root, 'node_modules', '.ditya-v521-siri-'));
  try {
    const outFile = path.join(tmpDir, 'worker-bundle.mjs');
    await esbuild.build({
      entryPoints: [path.join(root, 'worker/index.js')],
      bundle: true,
      format: 'esm',
      outfile: outFile,
    });
    const workerMod = await import(pathToFileURL(outFile).href);

    const kvMap = new Map();
    const mockKv = {
      async get(key, type) {
        if (!kvMap.has(key)) return null;
        const raw = kvMap.get(key);
        return type === 'json' ? JSON.parse(raw) : raw;
      },
      async put(key, value) {
        kvMap.set(key, typeof value === 'string' ? value : JSON.stringify(value));
      },
      async delete(key) {
        kvMap.delete(key);
      },
    };

    const env = {
      DITYA_SYNC_KV: mockKv,
      SUPABASE_URL: 'https://demo.supabase.co',
      SUPABASE_SERVICE_ROLE_KEY: 'srv-key',
      SUPABASE_USER_ID: 'u-1',
    };
    const nowMs = Date.UTC(2026, 11, 25, 3, 0, 0);

    // Seed bills cache for action=tagihan and ask router
    await mockKv.put(
      'ditya_finance_bills_v1',
      JSON.stringify({
        monthKey: '2026-12',
        bills: [
          { id: 'sub-wifi', name: 'IndiHome', amount: 300000, dueDate: 27, categoryId: 5, paymentMethod: 'Bank BCA', isPaid: false },
          { id: 'sub-pln', name: 'PLN', amount: 200000, dueDate: 10, categoryId: 5, paymentMethod: 'Cash', isPaid: true },
        ],
      })
    );

    // Generate token
    const postCfg = await workerMod.handleShortcutConfigRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/shortcut-config', { method: 'POST' }),
      env
    );
    const { token } = await postCfg.json();

    const sbInserts = [];
    const mockFetch = async (url, init = {}) => {
      const u = String(url);
      if (u.includes('/rest/v1/wallets')) {
        return new Response(
          JSON.stringify([
            { id: 'w-bca', name: 'Bank BCA', user_id: 'u-1' },
            { id: 'w-cash', name: 'Cash', user_id: 'u-1' },
          ]),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (u.includes('/rest/v1/categories')) {
        return new Response(
          JSON.stringify([
            { id: 11, name: 'Makan & Minum', type: 'expense' },
            { id: 22, name: 'Gaji & Bonus', type: 'income' },
          ]),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (u.includes('/rest/v1/category_rules')) {
        return new Response(JSON.stringify([]), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      if (u.includes('/rest/v1/transactions') && init.method === 'POST') {
        const body = JSON.parse(init.body);
        sbInserts.push(body);
        return new Response(
          JSON.stringify([{ id: 1000 + sbInserts.length, created_at: '2026-12-25T03:00:00Z' }]),
          { status: 201, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response(JSON.stringify({}), { status: 404 });
    };

    // 1. Structured application/x-www-form-urlencoded POST (multi-word wallet Bank BCA)
    const formBody = new URLSearchParams({
      type: 'Pengeluaran',
      amount: '25.000',
      description: 'Kopi susu',
      wallet: 'Bank BCA',
    });
    const resForm = await workerMod.handleShortcutBridgeRequest(
      new Request(
        `https://ditya-hub.wahidityagilar6.workers.dev/api/shortcut?action=catat&format=text&token=${token}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: formBody.toString(),
        }
      ),
      env,
      { nowMs, fetchImpl: mockFetch }
    );
    assert.equal(resForm.status, 200);
    const textForm = await resForm.text();
    assert.ok(textForm.includes('25.000'));
    assert.ok(textForm.includes('Bank BCA'));
    assert.equal(textForm.includes('\u2014'), false);
    assert.equal(sbInserts[0].amount, 25000);
    assert.equal(sbInserts[0].description, 'Kopi susu');
    assert.equal(sbInserts[0].wallet_id, 'w-bca');
    assert.ok(sbInserts[0].tags.includes('apple-shortcut'));

    // 2. Structured multipart/form-data POST (income with 150k suffix)
    const mp = new FormData();
    mp.set('type', 'Pemasukan');
    mp.set('amount', '150k');
    mp.set('description', 'Bonus lembur');
    const resMp = await workerMod.handleShortcutBridgeRequest(
      new Request(
        `https://ditya-hub.wahidityagilar6.workers.dev/api/shortcut?action=catat&token=${token}`,
        { method: 'POST', body: mp }
      ),
      env,
      { nowMs, fetchImpl: mockFetch }
    );
    assert.equal(resMp.status, 200);
    const jsonMp = await resMp.json();
    assert.equal(jsonMp.ok, true);
    assert.equal(sbInserts[1].amount, 150000);
    assert.equal(sbInserts[1].category_id, 22);
    assert.ok(sbInserts[1].tags.includes('apple-shortcut'));

    // 3. Normal Telegram /catat remains 100% intact with 'telegram' tag
    const tgRes = await workerMod.executeTelegramBotCommandWithMarkup(
      '/catat -20k bensin',
      env,
      { nowMs, fetchImpl: mockFetch }
    );
    assert.ok(tgRes.text.includes('20.000'));
    assert.equal(sbInserts[2].amount, 20000);
    assert.ok(sbInserts[2].tags.includes('telegram'));
    assert.equal(sbInserts[2].tags.includes('apple-shortcut'), false);

    // 4. action=tagihan speech
    const tagihanRes = await workerMod.handleShortcutBridgeRequest(
      new Request(
        `https://ditya-hub.wahidityagilar6.workers.dev/api/shortcut?action=tagihan&format=text&token=${token}`
      ),
      env,
      { nowMs, fetchImpl: mockFetch }
    );
    assert.equal(tagihanRes.status, 200);
    const tagihanText = await tagihanRes.text();
    assert.ok(tagihanText.includes('IndiHome'));
    assert.ok(tagihanText.includes('300.000'));
    assert.equal(tagihanText.includes('\u2014'), false);

    // 5. All-in-One action=ask via form-urlencoded
    const askCases = [
      { q: 'besok', expect: 'Jadwal besok' },
      { q: 'cek adzan', expect: 'Sholat berikutnya' },
      { q: 'tagihan', expect: 'IndiHome' },
      { q: 'drop catatan siri', expect: 'Ditya Drop' },
    ];
    for (const c of askCases) {
      const r = await workerMod.handleShortcutBridgeRequest(
        new Request(
          `https://ditya-hub.wahidityagilar6.workers.dev/api/shortcut?action=ask&format=text&token=${token}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({ q: c.q }).toString(),
          }
        ),
        env,
        { nowMs, fetchImpl: mockFetch }
      );
      assert.equal(r.status, 200, `ask failed for ${c.q}`);
      const t = await r.text();
      assert.ok(t.includes(c.expect), `Expected "${c.expect}" in "${t}"`);
      assert.equal(t.includes('\u2014'), false);
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('v52.2: 4-layer anti-duplicate protection (15s worker dedup, claim lease, single-flight flush, DB dedup) and #apple-shortcut tag', async () => {
  const { pathToFileURL } = await import('node:url');
  const esbuild = await import('esbuild');
  const tmpDir = fs.mkdtempSync(path.join(root, 'node_modules', '.ditya-v522-dedup-'));
  try {
    const workerOut = path.join(tmpDir, 'worker-bundle.mjs');
    await esbuild.build({
      entryPoints: [path.join(root, 'worker/index.js')],
      bundle: true,
      format: 'esm',
      outfile: workerOut,
    });
    const workerMod = await import(pathToFileURL(workerOut).href);

    const kvMap = new Map();
    const mockKv = {
      async get(key, type) {
        if (!kvMap.has(key)) return null;
        const raw = kvMap.get(key);
        return type === 'json' ? JSON.parse(raw) : raw;
      },
      async put(key, value) {
        kvMap.set(key, typeof value === 'string' ? value : JSON.stringify(value));
      },
      async delete(key) {
        kvMap.delete(key);
      },
    };
    const envQueueOnly = { DITYA_SYNC_KV: mockKv };
    const cfgRes = await workerMod.handleShortcutConfigRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/shortcut-config', { method: 'POST' }),
      envQueueOnly
    );
    const { token } = await cfgRes.json();

    // 1. Worker 15s rapid-duplicate guard (two identical Siri calls 2s apart queue ONLY 1 item)
    const t0 = Date.UTC(2026, 11, 25, 18, 0, 0); // 01:00 WIB
    const makeCatatReq = () =>
      new Request(
        `https://ditya-hub.wahidityagilar6.workers.dev/api/shortcut?action=catat&token=${token}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            type: 'Pengeluaran',
            amount: '10000',
            description: 'Test',
            wallet: 'Cash',
          }).toString(),
        }
      );

    await workerMod.handleShortcutBridgeRequest(makeCatatReq(), envQueueOnly, { nowMs: t0 });
    await workerMod.handleShortcutBridgeRequest(makeCatatReq(), envQueueOnly, { nowMs: t0 + 2000 });
    const qAfter2s = JSON.parse(kvMap.get('ditya_finance_pending_tx_v1'));
    assert.equal(qAfter2s.length, 1);
    assert.equal(qAfter2s[0].sourceTag, 'apple-shortcut');

    // Call 20s later is allowed to queue normally
    await workerMod.handleShortcutBridgeRequest(makeCatatReq(), envQueueOnly, { nowMs: t0 + 20000 });
    const qAfter20s = JSON.parse(kvMap.get('ditya_finance_pending_tx_v1'));
    assert.equal(qAfter20s.length, 2);

    // 2. Claim lease grants exclusive lease to caller 1, caller 2 gets [] until ack
    const claim1 = await (
      await workerMod.handleFinanceQuickQueueRequest(
        new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/finance-quick-queue', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'claim', leaseMs: 45000 }),
        }),
        envQueueOnly
      )
    ).json();
    assert.equal(claim1.items.length, 2);

    const claim2 = await (
      await workerMod.handleFinanceQuickQueueRequest(
        new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/finance-quick-queue', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'claim', leaseMs: 45000 }),
        }),
        envQueueOnly
      )
    ).json();
    assert.equal(claim2.items.length, 0);

    // 3. Client flushPendingTelegramTransactions: single-flight mutex, stale KV guard, DB dedup, sourceTag
    const ecoOut = path.join(tmpDir, 'ecosystemData-bundle.mjs');
    await esbuild.build({
      entryPoints: [path.join(root, 'src/lib/ecosystemData.ts')],
      bundle: true,
      platform: 'node',
      format: 'esm',
      outfile: ecoOut,
    });
    const ecoMod = await import(pathToFileURL(ecoOut).href);

    const origFetch = globalThis.fetch;
    const staleItem = {
      queueId: 'q_siri_stale_1',
      type: 'expense',
      amount: 10000,
      description: 'Test',
      walletHint: 'Cash',
      categoryHint: '',
      sourceTag: 'apple-shortcut',
      dateIso: '2026-12-26',
      timeWib: '01:00 WIB',
      createdAt: '2026-12-25T18:00:00Z',
    };
    const dbRows = [];
    let fetchMode = 'stale';
    globalThis.fetch = async (url, init = {}) => {
      if (String(url).includes('/api/finance-quick-queue')) {
        const body = init.body ? JSON.parse(init.body) : {};
        if (body.action === 'claim') {
          return new Response(
            JSON.stringify({ ok: true, items: fetchMode === 'empty' ? [] : [staleItem] }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          );
        }
        return new Response(JSON.stringify({ ok: true, remaining: 0 }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return origFetch(url, init);
    };

    const makeMockClient = () => ({
      auth: {
        async getSession() {
          return { data: { session: { user: { id: 'u-1' } } }, error: null };
        },
      },
      from() {
        return {
          select() {
            const chain = {
              eq() { return chain; },
              async limit() {
                return { data: [...dbRows], error: null };
              },
            };
            return chain;
          },
          insert(payload) {
            return {
              select() {
                return {
                  async single() {
                    const row = { id: 500 + dbRows.length + 1, created_at: '2026-12-25T18:00:00Z', ...payload };
                    dbRows.push(row);
                    return { data: row, error: null };
                  },
                };
              },
            };
          },
        };
      },
    });

    const summary = {
      wallets: [{ id: 'w-cash', name: 'Cash' }],
      categories: [{ id: 1, name: 'Others', type: 'expense' }],
      categoryRules: [],
    };
    try {
      // Simultaneous calls coalesce via single-flight mutex -> ONLY 1 insert
      await Promise.all([
        ecoMod.flushPendingTelegramTransactions(makeMockClient(), summary),
        ecoMod.flushPendingTelegramTransactions(makeMockClient(), summary),
      ]);
      assert.equal(dbRows.length, 1);
      assert.ok(dbRows[0].tags.includes('apple-shortcut'));
      assert.equal(dbRows[0].tags.includes('telegram'), false);

      // Follow-up call receiving stale pre-ack KV item inserts 0 extra rows
      const staleRes = await ecoMod.flushPendingTelegramTransactions(makeMockClient(), summary);
      assert.equal(staleRes.flushedCount, 0);
      assert.equal(dbRows.length, 1);

      // Simulate "second device" seeing a different queueId for the exact same time:01:00 transaction
      staleItem.queueId = 'q_siri_other_device_2';
      const dupDbRes = await ecoMod.flushPendingTelegramTransactions(makeMockClient(), summary);
      assert.equal(dupDbRes.flushedCount, 0);
      assert.equal(dbRows.length, 1);
    } finally {
      globalThis.fetch = origFetch;
      fetchMode = 'empty';
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('v53: Direct-to-Supabase 24/7 Worker session (/api/finance-worker-auth) never stores password, auto-refreshes, and disconnects cleanly', async () => {
  const { pathToFileURL } = await import('node:url');
  const esbuild = await import('esbuild');
  const tmpDir = fs.mkdtempSync(path.join(root, 'node_modules', '.ditya-v53-auth-'));
  try {
    const workerOut = path.join(tmpDir, 'worker-bundle.mjs');
    await esbuild.build({
      entryPoints: [path.join(root, 'worker/index.js')],
      bundle: true,
      format: 'esm',
      outfile: workerOut,
    });
    const workerMod = await import(pathToFileURL(workerOut).href);

    const kvMap = new Map();
    const mockKv = {
      async get(key, type) {
        if (!kvMap.has(key)) return null;
        const raw = kvMap.get(key);
        return type === 'json' ? JSON.parse(raw) : raw;
      },
      async put(key, value) {
        kvMap.set(key, typeof value === 'string' ? value : JSON.stringify(value));
      },
      async delete(key) {
        kvMap.delete(key);
      },
    };
    const env = { DITYA_SYNC_KV: mockKv };

    const authCalls = [];
    const sbInserts = [];
    const mockFetch = async (url, init = {}) => {
      const u = String(url);
      if (u.includes('grant_type=password')) {
        authCalls.push('password');
        return new Response(
          JSON.stringify({
            access_token: 'acc-tok-1',
            refresh_token: 'ref-tok-1',
            expires_in: 3600,
            user: { id: 'u-worker-1' },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (u.includes('grant_type=refresh_token')) {
        authCalls.push('refresh');
        return new Response(
          JSON.stringify({
            access_token: 'acc-tok-2',
            refresh_token: 'ref-tok-2',
            expires_in: 3600,
            user: { id: 'u-worker-1' },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (u.includes('/rest/v1/wallets')) {
        return new Response(
          JSON.stringify([{ id: 'w-cash', name: 'Cash', user_id: 'u-worker-1' }]),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (u.includes('/rest/v1/categories')) {
        return new Response(
          JSON.stringify([{ id: 7, name: 'Makan', type: 'expense' }]),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (u.includes('/rest/v1/category_rules')) {
        return new Response(JSON.stringify([]), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      if (u.includes('/rest/v1/transactions') && init.method === 'POST') {
        sbInserts.push({
          auth: init.headers?.Authorization || '',
          body: JSON.parse(init.body),
        });
        return new Response(
          JSON.stringify([{ id: 2000 + sbInserts.length, created_at: '2026-12-25T18:00:00Z' }]),
          { status: 201, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response(JSON.stringify({}), { status: 404 });
    };

    // 1. Connect via POST /api/finance-worker-auth
    const connRes = await workerMod.handleFinanceWorkerAuthRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/finance-worker-auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          supabaseUrl: 'https://demo.supabase.co',
          supabaseAnonKey: 'anon-key-xyz',
          email: 'gilar@example.com',
          password: 'SecretPass123!',
        }),
      }),
      env,
      { fetchImpl: mockFetch, nowMs: Date.now() }
    );
    assert.equal(connRes.status, 200);
    const connJson = await connRes.json();
    assert.equal(connJson.status.source, 'kv_session');
    assert.equal(connJson.status.emailMasked, 'gi***@example.com');

    // Password is NEVER persisted in KV
    const rawKv = kvMap.get('ditya_finance_worker_session_v1');
    assert.equal(rawKv.includes('SecretPass123!'), false);

    // GET never leaks tokens
    const getRes = await workerMod.handleFinanceWorkerAuthRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/finance-worker-auth'),
      env,
      { fetchImpl: mockFetch }
    );
    const getJson = await getRes.json();
    assert.equal(getJson.configured, true);
    assert.equal(getJson.source, 'kv_session');
    assert.equal(JSON.stringify(getJson).includes('acc-tok-1'), false);
    assert.equal(JSON.stringify(getJson).includes('ref-tok-1'), false);

    // Generate shortcut token & send Siri transaction -> direct supabase_live write!
    const scRes = await workerMod.handleShortcutConfigRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/shortcut-config', { method: 'POST' }),
      env
    );
    const { token } = await scRes.json();

    const t0 = Date.UTC(2026, 11, 25, 18, 0, 0);
    const siri1 = await (
      await workerMod.handleShortcutBridgeRequest(
        new Request(
          `https://ditya-hub.wahidityagilar6.workers.dev/api/shortcut?action=catat&token=${token}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({
              type: 'Pengeluaran',
              amount: '15000',
              description: 'Mie ayam',
              wallet: 'Cash',
            }).toString(),
          }
        ),
        env,
        { nowMs: t0, fetchImpl: mockFetch }
      )
    ).json();
    assert.equal(siri1.ok, true);
    assert.equal(siri1.data.mode, 'supabase_live');
    assert.equal(sbInserts.length, 1);
    assert.equal(sbInserts[0].auth, 'Bearer acc-tok-1');
    assert.ok(sbInserts[0].body.tags.includes('apple-shortcut'));

    // 2. Expire session -> auto-refresh rotates refresh token and inserts directly
    const savedBefore = JSON.parse(kvMap.get('ditya_finance_worker_session_v1'));
    savedBefore.expiresAtMs = Date.now() - 10000;
    kvMap.set('ditya_finance_worker_session_v1', JSON.stringify(savedBefore));

    const siri2 = await (
      await workerMod.handleShortcutBridgeRequest(
        new Request(
          `https://ditya-hub.wahidityagilar6.workers.dev/api/shortcut?action=catat&token=${token}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({
              type: 'Pengeluaran',
              amount: '12000',
              description: 'Es teh',
              wallet: 'Cash',
            }).toString(),
          }
        ),
        env,
        { nowMs: t0 + 30000, fetchImpl: mockFetch }
      )
    ).json();
    assert.equal(siri2.ok, true);
    assert.equal(siri2.data.mode, 'supabase_live');
    assert.equal(sbInserts.length, 2);
    assert.equal(sbInserts[1].auth, 'Bearer acc-tok-2');
    assert.ok(authCalls.includes('refresh'));
    const savedAfter = JSON.parse(kvMap.get('ditya_finance_worker_session_v1'));
    assert.equal(savedAfter.refreshToken, 'ref-tok-2');

    // 3. DELETE disconnects session cleanly
    const delJson = await (
      await workerMod.handleFinanceWorkerAuthRequest(
        new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/finance-worker-auth', {
          method: 'DELETE',
        }),
        env
      )
    ).json();
    assert.equal(delJson.ok, true);
    assert.equal(delJson.status.source, 'none');
    assert.equal(kvMap.has('ditya_finance_worker_session_v1'), false);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('v53.1: Cloudflare KV write diet skips unchanged finance sync, uptime alerts, shortcut meta, and no-op P2P leave', async () => {
  const { pathToFileURL } = await import('node:url');
  const esbuild = await import('esbuild');
  const tmpDir = fs.mkdtempSync(path.join(root, 'node_modules', '.ditya-v531-kv-'));
  try {
    const workerOut = path.join(tmpDir, 'worker-bundle.mjs');
    await esbuild.build({
      entryPoints: [path.join(root, 'worker/index.js')],
      bundle: true,
      format: 'esm',
      outfile: workerOut,
    });
    const workerMod = await import(pathToFileURL(workerOut).href);

    const kvMap = new Map();
    const putKeys = [];
    const mockKv = {
      async get(key, type) {
        if (!kvMap.has(key)) return null;
        const raw = kvMap.get(key);
        return type === 'json' ? JSON.parse(raw) : raw;
      },
      async put(key, value) {
        putKeys.push(key);
        kvMap.set(key, typeof value === 'string' ? value : JSON.stringify(value));
      },
      async delete(key) {
        kvMap.delete(key);
      },
    };
    const env = { DITYA_SYNC_KV: mockKv };

    // 1. finance-daily-sync diff check: 1st = 6 puts, 2nd identical = 0 puts, 3rd (1 tx + bal change) = 2 puts
    const basePayload = {
      dateIso: '2026-12-26',
      totalBalance: 1000000,
      todayIncome: 0,
      todayExpense: 10000,
      transactions: [
        { id: 't1', type: 'expense', amount: 10000, category: 'Makan', wallet: 'Cash', description: 'Kopi', timeWib: '08:00 WIB' },
      ],
      transfers: [],
      recentDays: [
        { dateIso: '2026-12-25', transactions: [], transfers: [] },
        { dateIso: '2026-12-24', transactions: [], transfers: [] },
        { dateIso: '2026-12-23', transactions: [], transfers: [] },
      ],
      subscriptions: [
        { id: 's1', name: 'IndiHome', amount: 300000, dueDate: 27, categoryId: 5, paymentMethod: 'BCA', isPaid: false },
      ],
    };

    const sync1 = await (
      await workerMod.handleFinanceDailySyncRequest(
        new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/finance-daily-sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(basePayload),
        }),
        env
      )
    ).json();
    assert.equal(sync1.kvWrites, 6);

    putKeys.length = 0;
    const sync2 = await (
      await workerMod.handleFinanceDailySyncRequest(
        new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/finance-daily-sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(basePayload),
        }),
        env
      )
    ).json();
    assert.equal(sync2.kvWrites, 0);
    assert.equal(putKeys.length, 0);

    putKeys.length = 0;
    const updatedPayload = {
      ...basePayload,
      totalBalance: 985000,
      todayExpense: 25000,
      transactions: [
        ...basePayload.transactions,
        { id: 't2', type: 'expense', amount: 15000, category: 'Makan', wallet: 'Cash', description: 'Roti', timeWib: '09:00 WIB' },
      ],
    };
    const sync3 = await (
      await workerMod.handleFinanceDailySyncRequest(
        new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/finance-daily-sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(updatedPayload),
        }),
        env
      )
    ).json();
    assert.equal(sync3.kvWrites, 2);
    assert.equal(putKeys.length, 2);

    // 2. runUptimeChecks skips UPTIME_ALERTS_KV_KEY write when alert states are unchanged
    let siteStatus = 200;
    const mockUptimeFetch = async () => new Response('ok', { status: siteStatus });
    putKeys.length = 0;
    await workerMod.runUptimeChecks(env, { sendAlerts: false }, mockUptimeFetch);
    assert.equal(putKeys.length, 2); // Initial seed of history + alerts

    putKeys.length = 0;
    await workerMod.runUptimeChecks(env, { sendAlerts: false }, mockUptimeFetch);
    assert.equal(putKeys.length, 1); // Only history updated, alerts untouched

    siteStatus = 500;
    putKeys.length = 0;
    await workerMod.runUptimeChecks(env, { sendAlerts: false }, mockUptimeFetch);
    assert.equal(putKeys.length, 2); // Status flipped down -> alerts updated immediately

    // 3. Shortcut metadata write throttled within 30m for identical action, immediate on action change
    const scRes = await workerMod.handleShortcutConfigRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/shortcut-config', { method: 'POST' }),
      env
    );
    const { token } = await scRes.json();
    const t0 = Date.UTC(2026, 11, 26, 1, 0, 0);

    putKeys.length = 0;
    await workerMod.handleShortcutBridgeRequest(
      new Request(`https://ditya-hub.wahidityagilar6.workers.dev/api/shortcut?action=sholat&token=${token}`),
      env,
      { nowMs: t0, fetchImpl: mockUptimeFetch }
    );
    assert.equal(putKeys.filter((k) => k === 'ditya_shortcut_bridge_v1').length, 1);

    putKeys.length = 0;
    await workerMod.handleShortcutBridgeRequest(
      new Request(`https://ditya-hub.wahidityagilar6.workers.dev/api/shortcut?action=sholat&token=${token}`),
      env,
      { nowMs: t0 + 60_000, fetchImpl: mockUptimeFetch }
    );
    assert.equal(putKeys.filter((k) => k === 'ditya_shortcut_bridge_v1').length, 0);

    putKeys.length = 0;
    await workerMod.handleShortcutBridgeRequest(
      new Request(`https://ditya-hub.wahidityagilar6.workers.dev/api/shortcut?action=shift&token=${token}`),
      env,
      { nowMs: t0 + 65_000, fetchImpl: async () => new Response('{}', { status: 404 }) }
    );
    assert.equal(putKeys.filter((k) => k === 'ditya_shortcut_bridge_v1').length, 1);

    // 4. P2P leave for absent peer performs 0 KV puts
    putKeys.length = 0;
    const leaveRes = await workerMod.handleP2pSignalRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/p2p-signal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'leave', room: 'TESTROOM', peerId: 'ghost-peer' }),
      }),
      env
    );
    assert.equal(leaveRes.status, 200);
    assert.equal(putKeys.length, 0);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('v55: warehouseAttendanceEngine filters shift roster (incl. NON/5JK), merges backups, formats WA report, and builds Apps Script', async () => {
  const { pathToFileURL } = await import('node:url');
  const tmpDir = fs.mkdtempSync(path.join(root, 'node_modules', '.ditya-absen-eng-'));
  try {
    await transpileTsToTempDir(
      [
        'src/lib/shiftEngine.ts',
        'src/data/defaultScheduleCsv.ts',
        'src/lib/scheduleParser.ts',
        'src/lib/warehouseAttendanceEngine.ts',
      ],
      tmpDir
    );
    const parserMod = await import(pathToFileURL(path.join(tmpDir, 'scheduleParser.mjs')).href);
    const csvMod = await import(pathToFileURL(path.join(tmpDir, 'defaultScheduleCsv.mjs')).href);
    const attMod = await import(pathToFileURL(path.join(tmpDir, 'warehouseAttendanceEngine.mjs')).href);

    const ds = parserMod.parseDelimitedSchedule(csvMod.DEFAULT_SCHEDULE_CSV, csvMod.DEFAULT_SCHEDULE_LABEL);

    // On 2027-01-02: Group A=S3 (15), Group B=S1 (15), Group C=S2 (15), Group D=OFF, NON SHIFT=4 active (5JK)
    const s2People = attMod.getScheduledPeopleForAttendanceShift(ds, '2027-01-02', '2');
    assert.equal(s2People.length, 15);
    assert.equal(s2People[0].position, 'Supervisor');
    assert.equal(s2People[1].position, 'Leader');

    const nonPeople = attMod.getScheduledPeopleForAttendanceShift(ds, '2027-01-02', 'NON');
    assert.equal(nonPeople.length, 4);
    assert.ok(nonPeople.some((p) => p.name === 'Egi'));

    // On-duty SPV/Leader sorting puts Group C leads first for 2027-01-02 Shift 2
    const leads = attMod.getSpvLeaderOptions(ds, '2027-01-02', '2');
    assert.ok(leads.length >= 4);
    assert.equal(leads[0].isOnDuty, true);
    assert.equal(leads[0].name, 'Reka');

    // Merge draft with saved record and backup employee
    const erlan = ds.people.find((p) => p.name === 'Erlan');
    const savedRecord = {
      recordKey: '2027-01-02|2',
      monthKey: '2027-01',
      dateIso: '2027-01-02',
      shiftCode: '2',
      submittedBy: 'Reka',
      tkbmCount: 8,
      tkbmNote: 'WH-A 5 org, WH-CE 3 org',
      entries: [
        {
          personId: s2People[0].id,
          no: s2People[0].no,
          name: s2People[0].name,
          position: s2People[0].position,
          warehouse: s2People[0].warehouse,
          group: s2People[0].group,
          status: 'H',
          note: '',
          isBackup: false,
        },
        {
          personId: s2People[2].id,
          no: s2People[2].no,
          name: s2People[2].name,
          position: s2People[2].position,
          warehouse: s2People[2].warehouse,
          group: s2People[2].group,
          status: 'T',
          note: 'Telat 15 menit',
          isBackup: false,
        },
        {
          personId: erlan.id,
          no: erlan.no,
          name: erlan.name,
          position: erlan.position,
          warehouse: erlan.warehouse,
          group: erlan.group,
          status: 'H',
          note: 'Backup admin',
          isBackup: true,
        },
      ],
      summary: { total: 3, H: 2, T: 1, I: 0, S: 0, C: 0, A: 0, unmarked: 0 },
      updatedAt: '2027-01-02T07:00:00Z',
      sheetsSyncStatus: 'unconfigured',
      sheetsSyncedAt: '',
      sheetsSyncError: '',
    };

    const draft = attMod.buildInitialAttendanceDraft(ds, '2027-01-02', '2', savedRecord);
    assert.equal(draft.length, 16); // 15 scheduled + 1 backup
    assert.equal(draft.find((e) => e.personId === s2People[2].id)?.status, 'T');
    assert.equal(draft.find((e) => e.personId === erlan.id)?.isBackup, true);

    const sum = attMod.computeAttendanceSummary(draft);
    assert.equal(sum.total, 16);
    assert.equal(sum.H, 2);
    assert.equal(sum.T, 1);
    assert.equal(sum.unmarked, 13);

    const waReport = attMod.buildAttendanceWhatsappReport({ ...savedRecord, entries: draft, summary: sum });
    assert.ok(waReport.includes('TKBM (Tenaga Kerja Bongkar Muat):* 8 orang'));
    assert.ok(waReport.includes('WH-A 5 org, WH-CE 3 org'));
    assert.ok(waReport.includes('Telat 15 menit'));
    assert.ok(waReport.includes('Erlan'));
    assert.equal(waReport.includes('\u2014'), false);

    const script = attMod.buildGoogleAppsScriptCode('secret123456');
    assert.ok(script.includes("const SHARED_SECRET = 'secret123456';"));
    assert.ok(script.includes('Absen_Karyawan'));
    assert.ok(script.includes('Rekap_TKBM'));
    assert.ok(script.includes('upsert_shift_attendance'));
    assert.equal(script.includes('\u2014'), false);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('v55: Worker /api/wh-attendance-auth, config, and attendance API enforce password lock, HMAC sessions, SSRF guard, KV write diet, and Sheets sync', async () => {
  const { pathToFileURL } = await import('node:url');
  const esbuild = await import('esbuild');
  const tmpDir = fs.mkdtempSync(path.join(root, 'node_modules', '.ditya-absen-worker-'));
  try {
    const outFile = path.join(tmpDir, 'worker-bundle.mjs');
    await esbuild.build({
      entryPoints: [path.join(root, 'worker/index.js')],
      bundle: true,
      format: 'esm',
      outfile: outFile,
    });
    const workerMod = await import(pathToFileURL(outFile).href);

    const kvMap = new Map();
    const putKeys = [];
    const pinSalt = '1122334455667788';
    const pinDigest = await crypto.subtle.digest(
      'SHA-256',
      new TextEncoder().encode(`${pinSalt}:2468`)
    );
    const pinHash = Array.from(new Uint8Array(pinDigest), (b) => b.toString(16).padStart(2, '0')).join('');
    kvMap.set(
      'ditya_privacy_lock_v1',
      JSON.stringify({ enabled: true, pinHash, pinSalt, pinLength: 4 })
    );

    const mockEnv = {
      DITYA_SYNC_KV: {
        async get(key, type) {
          const val = kvMap.get(key);
          if (val === undefined) return null;
          return type === 'json' ? JSON.parse(val) : val;
        },
        async put(key, val) {
          putKeys.push(key);
          kvMap.set(key, String(val));
        },
        async delete(key) {
          kvMap.delete(key);
        },
      },
    };

    const t0 = Date.UTC(2027, 0, 2, 7, 0, 0);

    // 1. Initial GET auth status shows unconfigured and requiresAdminPin=true
    const statusRes = await workerMod.handleWhAttendanceAuthRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/wh-attendance-auth'),
      mockEnv,
      t0
    );
    assert.equal(statusRes.status, 200);
    const statusJson = await statusRes.json();
    assert.equal(statusJson.configured, false);
    assert.equal(statusJson.requiresAdminPin, true);

    // 2. Setup rejects wrong admin PIN
    const badSetupRes = await workerMod.handleWhAttendanceAuthRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/wh-attendance-auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'setup',
          password: 'LincWH2027',
          confirmPassword: 'LincWH2027',
          adminPin: '9999',
          officerName: 'Reka',
        }),
      }),
      mockEnv,
      t0
    );
    assert.equal(badSetupRes.status, 401);

    // 3. Setup with valid admin PIN succeeds and issues session token
    const setupRes = await workerMod.handleWhAttendanceAuthRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/wh-attendance-auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'setup',
          password: 'LincWH2027',
          confirmPassword: 'LincWH2027',
          adminPin: '2468',
          officerName: 'Reka',
        }),
      }),
      mockEnv,
      t0
    );
    assert.equal(setupRes.status, 200);
    const setupJson = await setupRes.json();
    assert.equal(setupJson.ok, true);
    assert.ok(setupJson.token.startsWith('v1.'));

    // 4. Login wrong password = 401 (0 KV puts); valid password = 200 (0 KV puts)
    putKeys.length = 0;
    const badLogin = await workerMod.handleWhAttendanceAuthRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/wh-attendance-auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'login', password: 'WrongPassword!' }),
      }),
      mockEnv,
      t0 + 1000
    );
    assert.equal(badLogin.status, 401);
    assert.equal(putKeys.length, 0);

    const okLogin = await workerMod.handleWhAttendanceAuthRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/wh-attendance-auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'login', password: 'LincWH2027', officerName: 'De Akbar Nurdiansyah' }),
      }),
      mockEnv,
      t0 + 2000
    );
    assert.equal(okLogin.status, 200);
    const loginJson = await okLogin.json();
    assert.equal(putKeys.length, 0);
    const token1 = loginJson.token;

    // 5. Protected attendance GET/POST reject missing token with 401
    const unauthGet = await workerMod.handleWhAttendanceRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/wh-attendance?month=2027-01'),
      mockEnv,
      t0 + 3000
    );
    assert.equal(unauthGet.status, 401);

    // 6. SPV cannot configure Google Sheets (403); Master Admin can, with SSRF guard
    const spvForbiddenSheets = await workerMod.handleWhAttendanceConfigRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/wh-attendance-config', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token1}`,
        },
        body: JSON.stringify({
          action: 'update-sheets',
          webhookUrl: 'https://script.google.com/macros/s/AKfycbxBlockedSpv/exec',
        }),
      }),
      mockEnv,
      t0 + 3500
    );
    assert.equal(spvForbiddenSheets.status, 403);

    const masterLoginRes = await workerMod.handleWhAttendanceAuthRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/wh-attendance-auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'login',
          username: 'Gilarwdy',
          password: 'GilarGanteng911',
        }),
      }),
      mockEnv,
      t0 + 3800
    );
    assert.equal(masterLoginRes.status, 200);
    const masterToken = (await masterLoginRes.json()).token;

    const ssrfRes = await workerMod.handleWhAttendanceConfigRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/wh-attendance-config', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${masterToken}`,
        },
        body: JSON.stringify({
          action: 'update-sheets',
          webhookUrl: 'https://evil.example.com/steal',
        }),
      }),
      mockEnv,
      t0 + 4000
    );
    assert.equal(ssrfRes.status, 400);

    // 7. Master Admin saves valid Google Apps Script webhook URL
    const sheetsUrl = 'https://script.google.com/macros/s/AKfycbxMockDeploymentId123/exec';
    const saveCfgRes = await workerMod.handleWhAttendanceConfigRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/wh-attendance-config', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${masterToken}`,
        },
        body: JSON.stringify({
          action: 'update-sheets',
          webhookUrl: sheetsUrl,
        }),
      }),
      mockEnv,
      t0 + 5000
    );
    assert.equal(saveCfgRes.status, 200);
    const saveCfgJson = await saveCfgRes.json();
    assert.equal(saveCfgJson.sheetsConnected, true);
    assert.ok(saveCfgJson.sheetsSecret);

    // 8. Save shift attendance + TKBM pushes to mock Sheets webhook and stores in monthly KV
    const webhookCalls = [];
    const mockFetch = async (url, init) => {
      webhookCalls.push({ url, body: JSON.parse(init.body) });
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    };

    const payload = {
      dateIso: '2027-01-02',
      shiftCode: '2',
      submittedBy: 'De Akbar Nurdiansyah',
      tkbmCount: 7,
      tkbmNote: 'WH-A 4, WH-CE 3',
      entries: [
        {
          personId: 'p-gilar',
          no: '39',
          name: 'Gilar Wahiditya Eka Putra',
          position: 'Admin WH',
          warehouse: 'WH-A',
          group: 'Group C',
          status: 'H',
          note: '',
          isBackup: false,
        },
      ],
    };

    putKeys.length = 0;
    const saveAttRes = await workerMod.handleWhAttendanceRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/wh-attendance', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token1}`,
        },
        body: JSON.stringify(payload),
      }),
      mockEnv,
      t0 + 6000,
      mockFetch
    );
    assert.equal(saveAttRes.status, 200);
    const saveAttJson = await saveAttRes.json();
    assert.equal(saveAttJson.record.tkbmCount, 7);
    assert.equal(saveAttJson.record.sheetsSyncStatus, 'synced');
    assert.equal(saveAttJson.skippedKvWrite, false);
    assert.equal(webhookCalls.length, 1);
    assert.equal(webhookCalls[0].url, sheetsUrl);
    assert.equal(webhookCalls[0].body.secret, saveCfgJson.sheetsSecret);
    assert.equal(webhookCalls[0].body.type, 'upsert_shift_attendance');
    assert.equal(webhookCalls[0].body.tkbmRow[4], 7);
    assert.equal(putKeys.filter((k) => k === 'ditya_wh_attendance_month_v1:2027-01').length, 1);

    // 9. Re-saving identical synced attendance skips KV write and webhook call
    putKeys.length = 0;
    const resameRes = await workerMod.handleWhAttendanceRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/wh-attendance', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token1}`,
        },
        body: JSON.stringify(payload),
      }),
      mockEnv,
      t0 + 7000,
      mockFetch
    );
    assert.equal(resameRes.status, 200);
    const resameJson = await resameRes.json();
    assert.equal(resameJson.skippedKvWrite, true);
    assert.equal(putKeys.length, 0);
    assert.equal(webhookCalls.length, 1);

    // 10. Password change increments tokenVersion and invalidates old token1
    const chgRes = await workerMod.handleWhAttendanceConfigRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/wh-attendance-config', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token1}`,
        },
        body: JSON.stringify({
          action: 'change-password',
          currentPassword: 'LincWH2027',
          newPassword: 'NewSpvPass2027',
          confirmPassword: 'NewSpvPass2027',
        }),
      }),
      mockEnv,
      t0 + 8000
    );
    assert.equal(chgRes.status, 200);
    const chgJson = await chgRes.json();
    assert.ok(chgJson.token);
    assert.notEqual(chgJson.token, token1);

    const oldTokenCheck = await workerMod.handleWhAttendanceRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/wh-attendance?month=2027-01', {
        headers: { Authorization: `Bearer ${token1}` },
      }),
      mockEnv,
      t0 + 9000
    );
    assert.equal(oldTokenCheck.status, 401);

    const newTokenCheck = await workerMod.handleWhAttendanceRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/wh-attendance?month=2027-01', {
        headers: { Authorization: `Bearer ${chgJson.token}` },
      }),
      mockEnv,
      t0 + 9000
    );
    assert.equal(newTokenCheck.status, 200);
    const monthJson = await newTokenCheck.json();
    assert.equal(monthJson.records.length, 1);
    assert.equal(monthJson.records[0].tkbmCount, 7);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('v56: legacyCssDownlevelPlugin compiles light-dark(), logical properties, dvh/clamp/min/max, and flex gap for Android 8.1 WebView', async () => {
  const postcss = (await import('postcss')).default;
  const { legacyCssDownlevelPlugin } = await import('../scripts/legacyCssPlugin.mjs');
  const sample = `
    :root {
      --bg: light-dark(#EEF2FA, #090D1A);
      --tint: light-dark(rgba(59, 130, 246, 0.16), rgba(37, 99, 235, 0.2));
    }
    .box {
      inline-size: min(92vw, 560px);
      min-block-size: 100dvh;
      padding-inline: 1rem 2rem;
      margin-block: 0.5rem;
      font-size: clamp(0.85rem, 2.4vw, 1.25rem);
      inset: 0;
      display: flex;
      gap: 0.75rem;
      place-items: center;
      color: light-dark(#0D1528, #F4F6FF);
    }
  `;
  const result = await postcss([legacyCssDownlevelPlugin()]).process(sample, { from: undefined });
  const out = result.css;
  assert.equal(out.includes('light-dark('), false, 'Expected zero light-dark() calls remaining');
  assert.ok(out.includes('html[data-theme="light"]'), 'Expected html[data-theme="light"] override rule');
  assert.ok(out.includes('@media (prefers-color-scheme: light)'), 'Expected prefers-color-scheme: light media rule');
  assert.ok(out.includes('#090D1A'), 'Expected dark default token');
  assert.ok(out.includes('#EEF2FA'), 'Expected light override token');
  assert.ok(out.includes('width:'), 'Expected inline-size converted to width');
  assert.ok(out.includes('min-height:'), 'Expected min-block-size converted to min-height');
  assert.ok(out.includes('100vh'), 'Expected dvh fallback to vh');
  assert.ok(out.includes('padding-left: 1rem') && out.includes('padding-right: 2rem'), 'Expected padding-inline expansion');
  assert.ok(out.includes('margin-top: 0.5rem') && out.includes('margin-bottom: 0.5rem'), 'Expected margin-block expansion');
  assert.ok(out.includes('top: 0') && out.includes('left: 0'), 'Expected inset expansion');
  assert.ok(out.includes('align-items: center') && out.includes('justify-content: center'), 'Expected place-items fallback');
  assert.ok(out.includes('html.no-flex-gap .box > * + *'), 'Expected flex-gap fallback rule');
});

test('v56: deviceProfileEngine detects Samsung J2 Core / Android 8.1 / 1 GB RAM / DityaNative as lite and honors overrides', async () => {
  const { pathToFileURL } = await import('node:url');
  const tmpDir = fs.mkdtempSync(path.join(root, 'node_modules', '.ditya-device-prof-'));
  try {
    await transpileTsToTempDir(['src/lib/deviceProfileEngine.ts'], tmpDir);
    const mod = await import(pathToFileURL(path.join(tmpDir, 'deviceProfileEngine.mjs')).href);

    assert.equal(
      mod.detectHardwareLiteDefault({
        userAgent: 'Mozilla/5.0 (Linux; Android 8.1.0; SM-J260G Build/M1AJB) AppleWebKit/537.36 Chrome/69.0.3497.100 Mobile Safari/537.36',
        deviceMemory: 1,
        hardwareConcurrency: 4,
        hasNativeBridge: false,
      }),
      true
    );
    assert.equal(
      mod.detectHardwareLiteDefault({
        userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/130.0.0.0 Mobile Safari/537.36',
        deviceMemory: 8,
        hardwareConcurrency: 8,
        hasNativeBridge: true,
      }),
      true
    );
    assert.equal(
      mod.detectHardwareLiteDefault({
        userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15',
        deviceMemory: 6,
        hardwareConcurrency: 6,
        hasNativeBridge: false,
      }),
      false
    );
    assert.equal(
      mod.resolveEffectivePerfMode('full', {
        userAgent: 'SM-J260G',
        deviceMemory: 1,
        hasNativeBridge: true,
      }),
      'full'
    );
    assert.equal(
      mod.resolveEffectivePerfMode('lite', {
        userAgent: 'Desktop Chrome',
        deviceMemory: 16,
        hasNativeBridge: false,
      }),
      'lite'
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('v56: Worker /api/realtime-feed serves 0-write GET, deduplicates events, bootstraps schedule, and hooks ecosystem mutations', async () => {
  const { pathToFileURL } = await import('node:url');
  const esbuild = await import('esbuild');
  const tmpDir = fs.mkdtempSync(path.join(root, 'node_modules', '.ditya-rt-worker-'));
  try {
    const outFile = path.join(tmpDir, 'worker-bundle.mjs');
    await esbuild.build({
      entryPoints: [path.join(root, 'worker/index.js')],
      bundle: true,
      format: 'esm',
      outfile: outFile,
    });
    const workerMod = await import(pathToFileURL(outFile).href);

    const kvMap = new Map();
    const putKeys = [];
    const mockEnv = {
      DITYA_SYNC_KV: {
        async get(key, type) {
          const val = kvMap.get(key);
          if (val === undefined) return null;
          return type === 'json' ? JSON.parse(val) : val;
        },
        async put(key, val) {
          putKeys.push(key);
          kvMap.set(key, String(val));
        },
        async delete(key) {
          kvMap.delete(key);
        },
      },
    };

    const t0 = Date.UTC(2027, 0, 2, 10, 0, 0);

    // 1. GET bootstrap=1 does 0 KV writes and returns schedule context
    const bootRes = await workerMod.handleRealtimeFeedRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/realtime-feed?since=0&bootstrap=1'),
      mockEnv,
      t0
    );
    assert.equal(bootRes.status, 200);
    const bootJson = await bootRes.json();
    assert.equal(bootJson.ok, true);
    assert.equal(putKeys.length, 0);
    assert.ok(bootJson.schedule && typeof bootJson.schedule.todayShift === 'string');

    // 2. Deduplication by event id skips second KV write
    const ev1 = await workerMod.appendRealtimeFeedEvent(
      mockEnv,
      { id: 'dup:1', category: 'system', title: 'Test 1', body: 'Body 1', targetPath: '/#home' },
      t0 + 1000
    );
    assert.ok(ev1 && ev1.seq > 0);
    assert.equal(putKeys.length, 1);
    await workerMod.appendRealtimeFeedEvent(
      mockEnv,
      { id: 'dup:1', category: 'system', title: 'Test 1 Again', body: 'Body 2', targetPath: '/#home' },
      t0 + 2000
    );
    assert.equal(putKeys.length, 1);

    // 3. POST ping_test appends event and GET since=prevSeq returns it with 0 KV writes
    const pingRes = await workerMod.handleRealtimeFeedRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/realtime-feed', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'ping_test' }),
      }),
      mockEnv,
      t0 + 3000
    );
    assert.equal(pingRes.status, 200);
    putKeys.length = 0;
    const pollRes = await workerMod.handleRealtimeFeedRequest(
      new Request(`https://ditya-hub.wahidityagilar6.workers.dev/api/realtime-feed?since=${ev1.seq}`),
      mockEnv,
      t0 + 3500
    );
    const pollJson = await pollRes.json();
    assert.equal(putKeys.length, 0);
    assert.equal(pollJson.events.length, 1);
    assert.equal(pollJson.events[0].category, 'system');

    // 4. Ecosystem mutations (Drop, Handoff, Agenda, Sentinel) automatically emit events
    const prevSeq = pollJson.lastSeq;
    await workerMod.handleDropRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/drop', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ label: 'Catatan Tes', content: 'Halo J2 Core' }),
      }),
      mockEnv,
      t0 + 4000
    );
    await workerMod.handleHandoffRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/handoff', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: 'https://example.com', title: 'Tautan Tes', fromDevice: 'Laptop' }),
      }),
      mockEnv
    );
    await workerMod.handleAgendasRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/agendas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dateIso: '2027-01-05', title: 'Briefing Pagi', category: 'Kerja' }),
      }),
      mockEnv,
      t0 + 5000
    );
    await workerMod.appendSentinelEvent(
      mockEnv,
      { type: 'pin_intrusion', attempts: 3, deviceLabel: 'Chrome Android' },
      t0 + 6000
    );

    const afterRes = await workerMod.handleRealtimeFeedRequest(
      new Request(`https://ditya-hub.wahidityagilar6.workers.dev/api/realtime-feed?since=${prevSeq}`),
      mockEnv,
      t0 + 6500
    );
    const afterJson = await afterRes.json();
    const cats = afterJson.events.map((e) => e.category);
    assert.ok(cats.includes('drop'), 'Expected drop event in realtime feed');
    assert.ok(cats.includes('handoff'), 'Expected handoff event in realtime feed');
    assert.ok(cats.includes('agenda'), 'Expected agenda event in realtime feed');
    assert.ok(cats.includes('security'), 'Expected security event in realtime feed');

    // 5. runScheduledTelegramChecks keeps exact return shape without Telegram secrets
    const schedRes = await workerMod.runScheduledTelegramChecks(mockEnv, Date.UTC(2027, 0, 2, 14, 0, 0));
    assert.equal(schedRes.sentCount, 0);
    assert.equal(schedRes.skipped, 'secrets_missing');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('v57: warehouseAttendanceEngine analytics, area-split TKBM, lock checks, and SPV quick schedule patches', async () => {
  const { pathToFileURL } = await import('node:url');
  const tmpDir = fs.mkdtempSync(path.join(root, 'node_modules', '.ditya-att-p2-'));
  try {
    await transpileTsToTempDir(
      [
        'src/lib/shiftEngine.ts',
        'src/lib/scheduleParser.ts',
        'src/lib/warehouseAttendanceEngine.ts',
      ],
      tmpDir
    );
    const engine = await import(pathToFileURL(path.join(tmpDir, 'warehouseAttendanceEngine.mjs')).href);

    // 1. Area-split TKBM resolution & legacy v55 total-only fallback
    const splitNew = engine.resolveRecordTkbmAreaSplit({ tkbmCount: 9, tkbmWhA: 5, tkbmWhCe: 4 });
    assert.equal(splitNew.tkbmWhA, 5);
    assert.equal(splitNew.tkbmWhCe, 4);
    assert.equal(splitNew.tkbmCount, 9);
    assert.equal(splitNew.isLegacyUnassigned, false);

    const splitLegacy = engine.resolveRecordTkbmAreaSplit({ tkbmCount: 7 });
    assert.equal(splitLegacy.tkbmWhA, 0);
    assert.equal(splitLegacy.tkbmWhCe, 0);
    assert.equal(splitLegacy.tkbmCount, 7);
    assert.equal(splitLegacy.isLegacyUnassigned, true);

    // 2. Lock check helper
    const baseMs = Date.UTC(2027, 0, 2, 6, 0, 0);
    const freshRec = { manualLocked: false, createdAt: new Date(baseMs).toISOString(), updatedAt: new Date(baseMs).toISOString() };
    assert.equal(engine.isShiftRecordLocked(freshRec, 24, baseMs + 2 * 3600 * 1000).locked, false);
    const autoLocked = engine.isShiftRecordLocked(freshRec, 24, baseMs + 26 * 3600 * 1000);
    assert.equal(autoLocked.locked, true);
    assert.equal(autoLocked.reason, 'auto');
    assert.equal(engine.isShiftRecordLocked(freshRec, 0, baseMs + 72 * 3600 * 1000).locked, false);
    const manualLocked = engine.isShiftRecordLocked({ ...freshRec, manualLocked: true }, 24, baseMs + 1000);
    assert.equal(manualLocked.locked, true);
    assert.equal(manualLocked.reason, 'manual');

    // 3. Monthly analytics across split + legacy records
    const dataset = {
      label: 'Jadwal Tes Januari 2027',
      dates: ['2027-01-01', '2027-01-02'],
      people: [
        { id: 'p-a', no: '1', position: 'Picker', roleGroup: 'Operator', name: 'Andi', source: '', company: '', warehouse: 'WH-A', group: 'Group A', shifts: { '2027-01-01': '1', '2027-01-02': '1' } },
        { id: 'p-b', no: '2', position: 'Checker', roleGroup: 'Operator', name: 'Budi', source: '', company: '', warehouse: 'WH-CE', group: 'Group B', shifts: { '2027-01-01': '1', '2027-01-02': '2' } },
        { id: 'p-c', no: '3', position: 'Admin WH', roleGroup: 'Admin WH', name: 'Citra', source: '', company: '', warehouse: 'WH-A', group: 'Group C', shifts: { '2027-01-01': '2', '2027-01-02': '1' } },
      ],
    };

    const records = [
      {
        recordKey: '2027-01-01|1',
        monthKey: '2027-01',
        dateIso: '2027-01-01',
        shiftCode: '1',
        submittedBy: 'Reka',
        tkbmCount: 9,
        tkbmWhA: 5,
        tkbmWhCe: 4,
        tkbmNote: 'Split OK',
        revision: 2,
        entries: [
          { personId: 'p-a', no: '1', name: 'Andi', position: 'Picker', warehouse: 'WH-A', group: 'Group A', status: 'H', note: '', isBackup: false },
          { personId: 'p-b', no: '2', name: 'Budi', position: 'Checker', warehouse: 'WH-CE', group: 'Group B', status: 'T', note: '10 mnt', isBackup: false },
        ],
        summary: { total: 2, H: 1, T: 1, I: 0, S: 0, C: 0, A: 0, unmarked: 0 },
        updatedAt: new Date(baseMs).toISOString(),
        sheetsSyncStatus: 'synced',
        sheetsSyncedAt: '',
        sheetsSyncError: '',
      },
      {
        recordKey: '2027-01-02|1',
        monthKey: '2027-01',
        dateIso: '2027-01-02',
        shiftCode: '1',
        submittedBy: 'Reka',
        tkbmCount: 7,
        tkbmNote: 'Legacy',
        revision: 1,
        entries: [
          { personId: 'p-a', no: '1', name: 'Andi', position: 'Picker', warehouse: 'WH-A', group: 'Group A', status: 'A', note: 'Tanpa kabar', isBackup: false },
          { personId: 'p-c', no: '3', name: 'Citra', position: 'Admin WH', warehouse: 'WH-A', group: 'Group C', status: 'I', note: 'Keperluan', isBackup: false },
        ],
        summary: { total: 2, H: 0, T: 0, I: 1, S: 0, C: 0, A: 1, unmarked: 0 },
        updatedAt: new Date(baseMs + 3600 * 1000).toISOString(),
        sheetsSyncStatus: 'unconfigured',
        sheetsSyncedAt: '',
        sheetsSyncError: '',
      },
    ];

    const analytics = engine.computeMonthlyAttendanceAnalytics(records, dataset, '2027-01');
    assert.equal(analytics.recordedShiftsCount, 2);
    assert.equal(analytics.markedEntriesTotal, 4);
    assert.equal(analytics.overallAttendancePct, 50);
    assert.equal(analytics.punctualPct, 25);
    assert.equal(analytics.tkbmTotal, 16);
    assert.equal(analytics.tkbmWhATotal, 5);
    assert.equal(analytics.tkbmWhCeTotal, 4);
    assert.equal(analytics.tkbmUnassignedTotal, 7);
    assert.equal(analytics.dailyTkbmSeries.length, 2);
    assert.equal(analytics.peakTkbmDay?.dateIso, '2027-01-01');
    const whA = analytics.warehouseMetrics.find((w) => w.warehouse === 'WH-A');
    const whCe = analytics.warehouseMetrics.find((w) => w.warehouse === 'WH-CE');
    assert.equal(whA?.tkbmTotal, 5);
    assert.equal(whCe?.tkbmTotal, 4);
    assert.equal(analytics.attentionEmployees.length, 1);
    assert.equal(analytics.attentionEmployees[0].name, 'Andi');

    // 4. Quick patches & shift swap
    const swapPatches = engine.buildShiftSwapPatches(dataset, 'p-b', 'p-c', '2027-01-02');
    assert.equal(swapPatches.length, 2);
    const patched = engine.applyQuickPatchesToDataset(dataset, swapPatches, 'Reka');
    assert.equal(patched.changedCells, 2);
    assert.equal(patched.dataset.people.find((p) => p.id === 'p-b')?.shifts['2027-01-02'], '1');
    assert.equal(patched.dataset.people.find((p) => p.id === 'p-c')?.shifts['2027-01-02'], '2');

    // 5. WhatsApp report split/revision & 3-sheet Apps Script headers
    const waText = engine.buildAttendanceWhatsappReport(records[0]);
    assert.ok(waText.includes('*TKBM (Tenaga Kerja Bongkar Muat):* 9 orang'));
    assert.ok(waText.includes('Rincian Area TKBM: WH-A 5 orang | WH-CE 4 orang'));
    assert.ok(waText.includes('Revisi: #2'));
    const gas = engine.buildGoogleAppsScriptCode('secret123');
    for (const token of ['Absen_Karyawan', 'Absen_TKBM', 'Rekap Absensi', 'TKBM WH-A', 'TKBM WH-CE', 'Total TKBM', 'Revisi']) {
      assert.ok(gas.includes(token), `Expected Apps Script token ${token}`);
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('v57: Worker /api/wh-attendance area-split TKBM, auto-lock 423 override, auditLog, and SPV /api/public-roster Bearer auth', async () => {
  const { pathToFileURL } = await import('node:url');
  const esbuild = await import('esbuild');
  const tmpDir = fs.mkdtempSync(path.join(root, 'node_modules', '.ditya-att-p2-worker-'));
  try {
    const outFile = path.join(tmpDir, 'worker-bundle.mjs');
    await esbuild.build({
      entryPoints: [path.join(root, 'worker/index.js')],
      bundle: true,
      format: 'esm',
      outfile: outFile,
    });
    const workerMod = await import(pathToFileURL(outFile).href);

    const kvMap = new Map();
    const putKeys = [];
    const pinSalt = 'fedcba9876543210';
    const digest = await crypto.subtle.digest(
      'SHA-256',
      new TextEncoder().encode(`${pinSalt}:2468`)
    );
    const pinHash = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
    kvMap.set(
      'ditya_privacy_lock_v1',
      JSON.stringify({ enabled: true, pinHash, pinSalt, pinLength: 4 })
    );

    const mockEnv = {
      DITYA_SYNC_KV: {
        async get(key, type) {
          const val = kvMap.get(key);
          if (val === undefined) return null;
          return type === 'json' ? JSON.parse(val) : val;
        },
        async put(key, val) {
          putKeys.push(key);
          kvMap.set(key, String(val));
        },
        async delete(key) {
          kvMap.delete(key);
        },
      },
    };

    const t0 = Date.UTC(2027, 0, 2, 6, 0, 0);

    // 1. Setup & login SPV password
    const setupRes = await workerMod.handleWhAttendanceAuthRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/wh-attendance-auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'setup',
          password: 'LincWH2027',
          confirmPassword: 'LincWH2027',
          adminPin: '2468',
          officerName: 'Reka',
        }),
      }),
      mockEnv,
      t0
    );
    assert.equal(setupRes.status, 200);
    const setupJson = await setupRes.json();
    const spvToken = setupJson.token;
    assert.ok(spvToken);

    // Master Admin configures Sheets webhook
    const masterLogin1 = await workerMod.handleWhAttendanceAuthRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/wh-attendance-auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'login', username: 'Gilarwdy', password: 'GilarGanteng911' }),
      }),
      mockEnv,
      t0 + 500
    );
    assert.equal(masterLogin1.status, 200);
    const masterToken = (await masterLogin1.json()).token;

    const sheetsUrl = 'https://script.google.com/macros/s/AKfycbxPhase2Test/exec';
    const cfgRes = await workerMod.handleWhAttendanceConfigRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/wh-attendance-config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${masterToken}` },
        body: JSON.stringify({ action: 'update-sheets', webhookUrl: sheetsUrl }),
      }),
      mockEnv,
      t0 + 1000
    );
    assert.equal(cfgRes.status, 200);

    const webhookCalls = [];
    const mockFetch = async (url, init) => {
      webhookCalls.push({ url, body: JSON.parse(init.body) });
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    };

    // 2. Save initial attendance with WH-A / WH-CE split
    const baseEntries = [
      { personId: 'p-1', no: '1', name: 'Erlan', position: 'Admin WH', warehouse: 'WH-A', group: 'Group A', status: 'H', note: '', isBackup: false },
    ];
    const save1 = await workerMod.handleWhAttendanceRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/wh-attendance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${spvToken}` },
        body: JSON.stringify({
          dateIso: '2027-01-02',
          shiftCode: '1',
          submittedBy: 'Reka',
          tkbmCount: 0,
          tkbmWhA: 5,
          tkbmWhCe: 4,
          tkbmNote: 'Pagi ramai',
          entries: baseEntries,
        }),
      }),
      mockEnv,
      t0,
      mockFetch
    );
    assert.equal(save1.status, 200);
    const json1 = await save1.json();
    assert.equal(json1.record.tkbmCount, 9);
    assert.equal(json1.record.tkbmWhA, 5);
    assert.equal(json1.record.tkbmWhCe, 4);
    assert.equal(json1.record.revision, 1);
    assert.equal(json1.record.auditLog.length, 1);
    assert.equal(json1.record.auditLog[0].action, 'created');
    assert.equal(webhookCalls[0].body.tkbmRow.length, 14);
    assert.equal(webhookCalls[0].body.tkbmRow[4], 9);
    assert.ok(webhookCalls[0].body.tkbmRow[5].includes('WH-A: 5, WH-CE: 4'));
    assert.equal(webhookCalls[0].body.v2.schemaVersion, 2);
    assert.equal(webhookCalls[0].body.v2.tkbmRow.length, 10);
    assert.equal(webhookCalls[0].body.v2.tkbmRow[3], 5);
    assert.equal(webhookCalls[0].body.v2.tkbmRow[4], 4);
    assert.equal(webhookCalls[0].body.v2.tkbmRow[5], 9);
    assert.equal(webhookCalls[0].body.v2.tkbmRow[8], 'Rev #1');
    assert.equal(webhookCalls[0].body.v2.empRows[0].length, 13);

    // 3. Edit within 24h window (+2h)
    const save2 = await workerMod.handleWhAttendanceRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/wh-attendance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${spvToken}` },
        body: JSON.stringify({
          dateIso: '2027-01-02',
          shiftCode: '1',
          submittedBy: 'Reka',
          tkbmCount: 0,
          tkbmWhA: 6,
          tkbmWhCe: 4,
          tkbmNote: 'Tambah 1 org WH-A',
          entries: baseEntries,
        }),
      }),
      mockEnv,
      t0 + 2 * 3600 * 1000,
      mockFetch
    );
    assert.equal(save2.status, 200);
    const json2 = await save2.json();
    assert.equal(json2.record.tkbmCount, 10);
    assert.equal(json2.record.revision, 2);
    assert.equal(json2.record.auditLog.length, 2);
    assert.equal(json2.record.auditLog[0].action, 'updated');
    assert.ok(json2.record.auditLog[0].summaryText.includes('TKBM'));

    // 4. Re-login at +26h (since session TTL is 12h), then edit past 24h without / with wrong unlockPassword -> 423 and 0 KV writes
    const reloginRes = await workerMod.handleWhAttendanceAuthRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/wh-attendance-auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'login',
          password: 'LincWH2027',
          officerName: 'Reka',
        }),
      }),
      mockEnv,
      t0 + 26 * 3600 * 1000
    );
    assert.equal(reloginRes.status, 200);
    const spvToken2 = (await reloginRes.json()).token;
    assert.ok(spvToken2);

    putKeys.length = 0;
    const lockedNoPwd = await workerMod.handleWhAttendanceRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/wh-attendance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${spvToken2}` },
        body: JSON.stringify({
          dateIso: '2027-01-02',
          shiftCode: '1',
          submittedBy: 'Reka',
          tkbmWhA: 7,
          tkbmWhCe: 4,
          tkbmNote: 'Late edit',
          entries: baseEntries,
        }),
      }),
      mockEnv,
      t0 + 26 * 3600 * 1000,
      mockFetch
    );
    assert.equal(lockedNoPwd.status, 423);
    assert.equal((await lockedNoPwd.json()).locked, true);
    assert.equal(putKeys.length, 0);

    const lockedBadPwd = await workerMod.handleWhAttendanceRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/wh-attendance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${spvToken2}` },
        body: JSON.stringify({
          dateIso: '2027-01-02',
          shiftCode: '1',
          submittedBy: 'Reka',
          tkbmWhA: 7,
          tkbmWhCe: 4,
          tkbmNote: 'Late edit',
          unlockPassword: 'WrongPassword',
          entries: baseEntries,
        }),
      }),
      mockEnv,
      t0 + 26 * 3600 * 1000,
      mockFetch
    );
    assert.equal(lockedBadPwd.status, 423);
    assert.equal(putKeys.length, 0);

    // 5. Retry past 24h with valid unlockPassword -> 200, rev #3, action unlocked_edit
    const save3 = await workerMod.handleWhAttendanceRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/wh-attendance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${spvToken2}` },
        body: JSON.stringify({
          dateIso: '2027-01-02',
          shiftCode: '1',
          submittedBy: 'Reka',
          tkbmWhA: 7,
          tkbmWhCe: 4,
          tkbmNote: 'Koreksi terlambat',
          unlockPassword: 'LincWH2027',
          entries: baseEntries,
        }),
      }),
      mockEnv,
      t0 + 26 * 3600 * 1000,
      mockFetch
    );
    assert.equal(save3.status, 200);
    const json3 = await save3.json();
    assert.equal(json3.record.revision, 3);
    assert.equal(json3.record.auditLog[0].action, 'unlocked_edit');

    // 6. Auto-lock policy update validation (Master-only; SPV receives 403)
    const spvPolicyForbidden = await workerMod.handleWhAttendanceConfigRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/wh-attendance-config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${spvToken2}` },
        body: JSON.stringify({ action: 'update-policy', autoLockHours: 48 }),
      }),
      mockEnv,
      t0 + 27 * 3600 * 1000
    );
    assert.equal(spvPolicyForbidden.status, 403);

    const masterLogin2 = await workerMod.handleWhAttendanceAuthRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/wh-attendance-auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'login', username: 'Gilarwdy', password: 'GilarGanteng911' }),
      }),
      mockEnv,
      t0 + 27 * 3600 * 1000
    );
    assert.equal(masterLogin2.status, 200);
    const masterToken2 = (await masterLogin2.json()).token;

    const badPolicy = await workerMod.handleWhAttendanceConfigRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/wh-attendance-config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${masterToken2}` },
        body: JSON.stringify({ action: 'update-policy', autoLockHours: 5 }),
      }),
      mockEnv,
      t0 + 27 * 3600 * 1000
    );
    assert.equal(badPolicy.status, 400);

    const okPolicy = await workerMod.handleWhAttendanceConfigRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/wh-attendance-config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${masterToken2}` },
        body: JSON.stringify({ action: 'update-policy', autoLockHours: 48 }),
      }),
      mockEnv,
      t0 + 27 * 3600 * 1000
    );
    assert.equal(okPolicy.status, 200);
    assert.equal((await okPolicy.json()).autoLockHours, 48);

    // 7. SPV Bearer token on /api/public-roster POST & DELETE without private PIN
    const rosterDataset = {
      label: 'Jadwal SPV Januari 2027',
      dates: ['2027-01-01', '2027-01-02'],
      people: [
        {
          id: 'p-1',
          no: '1',
          position: 'Admin WH',
          roleGroup: 'Admin WH',
          name: 'Erlan',
          source: 'External',
          company: 'Linc Contract',
          warehouse: 'WH-A',
          group: 'Group A',
          shifts: { '2027-01-01': '1', '2027-01-02': '2' },
        },
      ],
    };

    const badBearer = await workerMod.handlePublicRosterRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/public-roster', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer invalid.token.here' },
        body: JSON.stringify({ dataset: rosterDataset }),
      }),
      mockEnv,
      t0 + 28 * 3600 * 1000
    );
    assert.equal(badBearer.status, 401);

    const spvPost = await workerMod.handlePublicRosterRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/public-roster', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${spvToken2}` },
        body: JSON.stringify({ dataset: rosterDataset, officerName: 'Reka' }),
      }),
      mockEnv,
      t0 + 28 * 3600 * 1000
    );
    assert.equal(spvPost.status, 200);
    const spvPostJson = await spvPost.json();
    assert.equal(spvPostJson.ok, true);
    assert.equal(spvPostJson.skippedKvWrite, false);
    assert.equal(spvPostJson.dataset.updatedBy, 'Reka');

    putKeys.length = 0;
    const spvDupPost = await workerMod.handlePublicRosterRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/public-roster', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${spvToken2}` },
        body: JSON.stringify({ dataset: rosterDataset, officerName: 'Reka' }),
      }),
      mockEnv,
      t0 + 29 * 3600 * 1000
    );
    assert.equal(spvDupPost.status, 200);
    assert.equal((await spvDupPost.json()).skippedKvWrite, true);
    assert.equal(putKeys.length, 0);

    const spvDel = await workerMod.handlePublicRosterRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/public-roster', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${spvToken2}` },
        body: JSON.stringify({ officerName: 'Reka' }),
      }),
      mockEnv,
      t0 + 30 * 3600 * 1000
    );
    assert.equal(spvDel.status, 200);
    assert.equal((await spvDel.json()).dataset, null);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('v58: Google Apps Script 3-sheet engine creates Absen_Karyawan, Absen_TKBM, Rekap Absensi, migrates wiped/legacy Rekap_TKBM, and passes strict setValues range checks', async () => {
  const { pathToFileURL } = await import('node:url');
  const esbuild = await import('esbuild');
  const tmpDir = fs.mkdtempSync(path.join(root, 'node_modules', '.ditya-gas-v58-'));
  try {
    await transpileTsToTempDir(
      ['src/lib/shiftEngine.ts', 'src/lib/warehouseAttendanceEngine.ts'],
      tmpDir
    );
    const attMod = await import(pathToFileURL(path.join(tmpDir, 'warehouseAttendanceEngine.mjs')).href);

    const outFile = path.join(tmpDir, 'worker-bundle.mjs');
    await esbuild.build({
      entryPoints: [path.join(root, 'worker/index.js')],
      bundle: true,
      format: 'esm',
      outfile: outFile,
    });
    const workerMod = await import(pathToFileURL(outFile).href);

    function createMockSheet(name, initialGrid = []) {
      const grid = initialGrid.map((r) => r.slice());
      const meta = {
        tabColor: '',
        frozenRows: 0,
        hiddenGridlines: false,
        merges: [],
        widths: {},
        borders: [],
      };
      const ensureSize = (rows, cols) => {
        while (grid.length < rows) grid.push([]);
        for (let r = 0; r < rows; r += 1) {
          while (grid[r].length < cols) grid[r].push('');
        }
      };
      const sheetObj = {
        _grid: grid,
        _meta: meta,
        getName: () => name,
        getLastRow: () => {
          for (let r = grid.length - 1; r >= 0; r -= 1) {
            if (grid[r].some((v) => v !== '' && v !== null && v !== undefined)) return r + 1;
          }
          return 0;
        },
        getLastColumn: () => {
          let maxC = 0;
          for (let r = 0; r < grid.length; r += 1) {
            for (let c = grid[r].length - 1; c >= 0; c -= 1) {
              if (grid[r][c] !== '' && grid[r][c] !== null && grid[r][c] !== undefined) {
                if (c + 1 > maxC) maxC = c + 1;
                break;
              }
            }
          }
          return maxC;
        },
        setTabColor: (c) => { meta.tabColor = c; },
        setFrozenRows: (n) => { meta.frozenRows = n; },
        setHiddenGridlines: (b) => { meta.hiddenGridlines = b; },
        setColumnWidth: (c, w) => { meta.widths[c] = w; },
        setRowHeight: () => {},
        getRange: (r1, c1, numRows = 1, numCols = 1) => ({
          getValues: () => {
            const out = [];
            for (let r = 0; r < numRows; r += 1) {
              const row = [];
              for (let c = 0; c < numCols; c += 1) {
                row.push((grid[r1 - 1 + r] && grid[r1 - 1 + r][c1 - 1 + c]) ?? '');
              }
              out.push(row);
            }
            return out;
          },
          setValues: (matrix) => {
            if (!Array.isArray(matrix) || matrix.length !== numRows) {
              throw new Error(`The number of rows in the data does not match the number of rows in the range. The data has ${matrix?.length} but the range has ${numRows}`);
            }
            for (let r = 0; r < numRows; r += 1) {
              if (!Array.isArray(matrix[r]) || matrix[r].length !== numCols) {
                throw new Error(`The number of columns in the data does not match the number of columns in the range. The data has ${matrix[r]?.length} but the range has ${numCols}`);
              }
            }
            ensureSize(r1 - 1 + numRows, c1 - 1 + numCols);
            for (let r = 0; r < numRows; r += 1) {
              for (let c = 0; c < numCols; c += 1) {
                grid[r1 - 1 + r][c1 - 1 + c] = matrix[r][c];
              }
            }
          },
          clearContent: () => {
            for (let r = 0; r < numRows; r += 1) {
              for (let c = 0; c < numCols; c += 1) {
                if (grid[r1 - 1 + r]) grid[r1 - 1 + r][c1 - 1 + c] = '';
              }
            }
          },
          setBackgrounds: (bgs) => {
            assert.equal(bgs.length, numRows);
            for (const row of bgs) assert.equal(row.length, numCols);
            meta.lastBgs = bgs;
          },
          setFontColors: (fgs) => {
            assert.equal(fgs.length, numRows);
            for (const row of fgs) assert.equal(row.length, numCols);
          },
          setFontWeights: (wts) => {
            assert.equal(wts.length, numRows);
            for (const row of wts) assert.equal(row.length, numCols);
          },
          setHorizontalAlignments: (als) => {
            assert.equal(als.length, numRows);
            for (const row of als) assert.equal(row.length, numCols);
          },
          setFontSizes: (fss) => {
            assert.equal(fss.length, numRows);
            for (const row of fss) assert.equal(row.length, numCols);
          },
          setVerticalAlignment: () => {},
          setFontFamily: () => {},
          setFontSize: () => {},
          setNumberFormat: () => {},
          setBorder: () => { meta.borders.push([r1, c1, numRows, numCols]); },
          merge: () => { meta.merges.push([r1, c1, numRows, numCols]); },
          breakApart: () => { meta.merges = []; },
        }),
      };
      return sheetObj;
    }

    // Simulate the exact user spreadsheet state: blank Sheet1, wiped 1x1 Rekap_TKBM, and v55 Absen_Karyawan
    const sheets = [
      createMockSheet('Sheet1', []),
      createMockSheet('Rekap_TKBM', [['']]),
      createMockSheet('Absen_Karyawan', [
        ['Shift_Key', 'Timestamp_WIB', 'Tanggal', 'Shift', 'No', 'Nama', 'Posisi', 'Warehouse', 'Group', 'Backup', 'Status', 'Keterangan', 'Pengisi'],
        ['2027-01-01|1', '2027-01-01 07:00:00', '2027-01-01', 'Shift 1', '1', 'Andi', 'Picker', 'WH-A', 'Group A', 'Tidak', 'Hadir', '', 'Reka'],
      ]),
    ];
    let activeSheet = sheets[0];
    const mockSS = {
      getSheetByName: (name) => sheets.find((s) => s.getName() === name) || null,
      insertSheet: (name) => {
        const s = createMockSheet(name, []);
        sheets.push(s);
        return s;
      },
      deleteSheet: (target) => {
        const idx = sheets.indexOf(target);
        if (idx >= 0) sheets.splice(idx, 1);
      },
      getSheets: () => sheets.slice(),
      setActiveSheet: (s) => { activeSheet = s; },
      moveActiveSheet: (pos) => {
        const idx = sheets.indexOf(activeSheet);
        if (idx >= 0) {
          sheets.splice(idx, 1);
          sheets.splice(Math.max(0, pos - 1), 0, activeSheet);
        }
      },
    };

    const mockGlobals = {
      SpreadsheetApp: {
        getActiveSpreadsheet: () => mockSS,
        BorderStyle: { SOLID: 'SOLID' },
      },
      ContentService: {
        MimeType: { JSON: 'application/json' },
        createTextOutput: (str) => ({
          _text: str,
          setMimeType: function () { return this; },
        }),
      },
      LockService: {
        getScriptLock: () => ({ waitLock: () => {}, releaseLock: () => {} }),
      },
      Utilities: {
        formatDate: (d) => d.toISOString().slice(0, 10),
      },
    };

    const gasCode = attMod.buildGoogleAppsScriptCode('sec999');
    assert.equal(gasCode.includes('\u2014'), false);
    const runner = new Function(
      'SpreadsheetApp', 'ContentService', 'LockService', 'Utilities',
      `${gasCode}\nreturn { doPost };`
    );
    const { doPost } = runner(
      mockGlobals.SpreadsheetApp,
      mockGlobals.ContentService,
      mockGlobals.LockService,
      mockGlobals.Utilities
    );

    // Capture real webhook payloads produced by worker/index.js
    const kvMap = new Map();
    const pinSalt = 'aaaabbbbccccdddd';
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${pinSalt}:2468`));
    const pinHash = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
    kvMap.set('ditya_privacy_lock_v1', JSON.stringify({ enabled: true, pinHash, pinSalt, pinLength: 4 }));
    const mockEnv = {
      DITYA_SYNC_KV: {
        async get(k, t) { const v = kvMap.get(k); return v === undefined ? null : t === 'json' ? JSON.parse(v) : v; },
        async put(k, v) { kvMap.set(k, String(v)); },
        async delete(k) { kvMap.delete(k); },
      },
    };

    const t0 = Date.UTC(2027, 0, 2, 7, 0, 0);
    const setupRes = await workerMod.handleWhAttendanceAuthRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/wh-attendance-auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'setup', password: 'LincWH2027', confirmPassword: 'LincWH2027', adminPin: '2468', officerName: 'Daniel F Hutauruk' }),
      }),
      mockEnv,
      t0
    );
    const { token } = await setupRes.json();

    const masterLoginRes = await workerMod.handleWhAttendanceAuthRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/wh-attendance-auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'login', username: 'Gilarwdy', password: 'GilarGanteng911' }),
      }),
      mockEnv,
      t0 + 50
    );
    assert.equal(masterLoginRes.status, 200);
    const masterToken = (await masterLoginRes.json()).token;

    await workerMod.handleWhAttendanceConfigRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/wh-attendance-config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${masterToken}` },
        body: JSON.stringify({ action: 'update-sheets', webhookUrl: 'https://script.google.com/macros/s/AKfycbxV58Test/exec' }),
      }),
      mockEnv,
      t0 + 100
    );

    const cfgStored = JSON.parse(kvMap.get('ditya_wh_attendance_config_v1'));
    cfgStored.sheetsSecret = 'sec999';
    kvMap.set('ditya_wh_attendance_config_v1', JSON.stringify(cfgStored));

    const liveFetch = async (_url, init) => {
      const out = doPost({ postData: { contents: init.body } });
      return new Response(out._text, { status: 200, headers: { 'Content-Type': 'application/json' } });
    };

    // Ping confirms schemaVersion 2 & 3 sheets
    const pingRes = await workerMod.handleWhAttendanceConfigRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/wh-attendance-config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${masterToken}` },
        body: JSON.stringify({ action: 'test-sheets' }),
      }),
      mockEnv,
      t0 + 200,
      liveFetch
    );
    const pingJson = await pingRes.json();
    assert.equal(pingJson.ok, true);
    assert.equal(pingJson.schemaVersion, 2);
    assert.deepEqual(pingJson.sheets, ['Absen_Karyawan', 'Absen_TKBM', 'Rekap Absensi']);

    // Sync Shift 2 (Jan 2) replicating user's exact scenario (TKBM A:6 CE:0, 2 staff)
    const syncRes = await workerMod.handleWhAttendanceRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/wh-attendance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          dateIso: '2027-01-02',
          shiftCode: '2',
          submittedBy: 'Daniel F Hutauruk',
          tkbmWhA: 6,
          tkbmWhCe: 0,
          tkbmNote: 'Bongkar rutin',
          entries: [
            { personId: 'p-d', no: '1', name: 'Daniel F Hutauruk', position: 'Leader', warehouse: 'WH-A', group: 'Group C', status: 'H', note: '', isBackup: false },
            { personId: 'p-e', no: '2', name: 'Budi', position: 'Checker', warehouse: 'WH-CE', group: 'Group C', status: 'A', note: 'Alpha', isBackup: false },
          ],
        }),
      }),
      mockEnv,
      t0 + 300,
      liveFetch
    );
    assert.equal(syncRes.status, 200);
    const syncJson = await syncRes.json();
    assert.equal(syncJson.record.sheetsSyncStatus, 'synced');

    // Verify workbook has strictly the 3 clean ordered tabs
    assert.deepEqual(
      sheets.map((s) => s.getName()),
      ['Absen_Karyawan', 'Absen_TKBM', 'Rekap Absensi']
    );

    const empSheet = mockSS.getSheetByName('Absen_Karyawan');
    const tkbmSheet = mockSS.getSheetByName('Absen_TKBM');
    const rekapSheet = mockSS.getSheetByName('Rekap Absensi');

    // Verify migrated v55 row + new Shift 2 rows sorted chronologically
    assert.equal(empSheet._grid[0][0], 'ID Shift');
    assert.equal(empSheet._grid[0].length, 13);
    assert.equal(empSheet._grid.length, 4); // header + Andi (migrated) + Daniel + Budi
    assert.equal(empSheet._grid[1][1], '2027-01-01');
    assert.equal(empSheet._grid[1][4], 'Andi');
    assert.equal(empSheet._grid[1][8], 'Terjadwal');
    assert.equal(empSheet._grid[2][4], 'Daniel F Hutauruk');
    assert.equal(empSheet._grid[2][9], 'Hadir');
    assert.equal(empSheet._grid[3][9], 'Alpha');
    assert.equal(empSheet._meta.lastBgs[3][9], '#FEE2E2'); // Alpha soft red

    // Verify Absen_TKBM
    assert.equal(tkbmSheet._grid[0][0], 'ID Shift');
    assert.equal(tkbmSheet._grid[0].length, 10);
    assert.equal(tkbmSheet._grid.length, 2); // header + 2027-01-02|2
    assert.equal(tkbmSheet._grid[1][3], 6); // TKBM WH-A
    assert.equal(tkbmSheet._grid[1][4], 0); // TKBM WH-CE
    assert.equal(tkbmSheet._grid[1][5], 6); // Total TKBM
    assert.equal(tkbmSheet._grid[1][8], 'Rev #1');

    // Verify Rekap Absensi executive layout
    assert.equal(rekapSheet._meta.hiddenGridlines, true);
    assert.ok(rekapSheet._meta.merges.length >= 4);
    const flatText = rekapSheet._grid.map((r) => r.join(' ')).join('\n');
    assert.ok(flatText.includes('REKAPITULASI ABSENSI KARYAWAN & TKBM WAREHOUSE'));
    assert.ok(flatText.includes('1. RINGKASAN KEHADIRAN PER GUDANG & GRUP'));
    assert.ok(flatText.includes('2. REKAP HARIAN PER SHIFT (KARYAWAN & TKBM)'));
    assert.ok(flatText.includes('3. REKAP AKUMULASI PER KARYAWAN'));
    assert.ok(flatText.includes('Daniel F Hutauruk'));
    assert.ok(flatText.includes('TOTAL KESELURUHAN'));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('v59: Master Admin Gilarwdy RBAC hides Sheets from SPV, supports per-WH TKBM notes & default final lock, deletes/clears 3 Google Sheets tabs in testing mode, and blocks wipe in live mode', async () => {
  const { pathToFileURL } = await import('node:url');
  const esbuild = await import('esbuild');
  const tmpDir = fs.mkdtempSync(path.join(root, 'node_modules', '.ditya-v59-'));
  try {
    await transpileTsToTempDir(
      ['src/lib/shiftEngine.ts', 'src/lib/warehouseAttendanceEngine.ts'],
      tmpDir
    );
    const attMod = await import(pathToFileURL(path.join(tmpDir, 'warehouseAttendanceEngine.mjs')).href);

    const outFile = path.join(tmpDir, 'worker-bundle.mjs');
    await esbuild.build({
      entryPoints: [path.join(root, 'worker/index.js')],
      bundle: true,
      format: 'esm',
      outfile: outFile,
    });
    const workerMod = await import(pathToFileURL(outFile).href);

    // Mock 3-sheet Apps Script workbook
    function createMockSheet(name) {
      const grid = [];
      const ensureSize = (rows, cols) => {
        while (grid.length < rows) grid.push([]);
        for (let r = 0; r < rows; r += 1) {
          while (grid[r].length < cols) grid[r].push('');
        }
      };
      return {
        _grid: grid,
        getName: () => name,
        getLastRow: () => {
          for (let r = grid.length - 1; r >= 0; r -= 1) {
            if (grid[r].some((v) => v !== '' && v !== null && v !== undefined)) return r + 1;
          }
          return 0;
        },
        getLastColumn: () => {
          let maxC = 0;
          for (let r = 0; r < grid.length; r += 1) {
            for (let c = grid[r].length - 1; c >= 0; c -= 1) {
              if (grid[r][c] !== '' && grid[r][c] !== null && grid[r][c] !== undefined) {
                if (c + 1 > maxC) maxC = c + 1;
                break;
              }
            }
          }
          return maxC;
        },
        setTabColor: () => {},
        setFrozenRows: () => {},
        setHiddenGridlines: () => {},
        setColumnWidth: () => {},
        setRowHeight: () => {},
        getRange: (r1, c1, numRows = 1, numCols = 1) => ({
          getValues: () => {
            const out = [];
            for (let r = 0; r < numRows; r += 1) {
              const row = [];
              for (let c = 0; c < numCols; c += 1) {
                row.push((grid[r1 - 1 + r] && grid[r1 - 1 + r][c1 - 1 + c]) ?? '');
              }
              out.push(row);
            }
            return out;
          },
          setValues: (matrix) => {
            ensureSize(r1 - 1 + numRows, c1 - 1 + numCols);
            for (let r = 0; r < numRows; r += 1) {
              for (let c = 0; c < numCols; c += 1) {
                grid[r1 - 1 + r][c1 - 1 + c] = matrix[r][c];
              }
            }
          },
          clearContent: () => {
            for (let r = 0; r < numRows; r += 1) {
              for (let c = 0; c < numCols; c += 1) {
                if (grid[r1 - 1 + r]) grid[r1 - 1 + r][c1 - 1 + c] = '';
              }
            }
          },
          setBackgrounds: () => {},
          setFontColors: () => {},
          setFontWeights: () => {},
          setHorizontalAlignments: () => {},
          setFontSizes: () => {},
          setVerticalAlignment: () => {},
          setFontFamily: () => {},
          setFontSize: () => {},
          setNumberFormat: () => {},
          setBorder: () => {},
          merge: () => {},
          breakApart: () => {},
        }),
      };
    }

    const sheets = [createMockSheet('Sheet1')];
    let activeSheet = sheets[0];
    const mockSS = {
      getSheetByName: (name) => sheets.find((s) => s.getName() === name) || null,
      insertSheet: (name) => {
        const s = createMockSheet(name);
        sheets.push(s);
        return s;
      },
      deleteSheet: (target) => {
        const idx = sheets.indexOf(target);
        if (idx >= 0) sheets.splice(idx, 1);
      },
      getSheets: () => sheets.slice(),
      setActiveSheet: (s) => { activeSheet = s; },
      moveActiveSheet: (pos) => {
        const idx = sheets.indexOf(activeSheet);
        if (idx >= 0) {
          sheets.splice(idx, 1);
          sheets.splice(Math.max(0, pos - 1), 0, activeSheet);
        }
      },
    };
    const gasCode = attMod.buildGoogleAppsScriptCode('secV59');
    const runner = new Function(
      'SpreadsheetApp', 'ContentService', 'LockService', 'Utilities',
      `${gasCode}\nreturn { doPost };`
    );
    const { doPost } = runner(
      { getActiveSpreadsheet: () => mockSS, BorderStyle: { SOLID: 'SOLID' } },
      { MimeType: { JSON: 'application/json' }, createTextOutput: (s) => ({ _text: s, setMimeType() { return this; } }) },
      { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
      { formatDate: (d) => d.toISOString().slice(0, 10) }
    );
    const liveFetch = async (_url, init) => {
      const out = doPost({ postData: { contents: init.body } });
      return new Response(out._text, { status: 200, headers: { 'Content-Type': 'application/json' } });
    };

    const kvMap = new Map();
    const mockEnv = {
      DITYA_SYNC_KV: {
        async get(k, t) { const v = kvMap.get(k); return v === undefined ? null : t === 'json' ? JSON.parse(v) : v; },
        async put(k, v) { kvMap.set(k, String(v)); },
        async delete(k) { kvMap.delete(k); },
        async list({ prefix = '' } = {}) {
          return { keys: [...kvMap.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })) };
        },
      },
    };

    const t0 = Date.UTC(2027, 0, 2, 7, 0, 0);

    // 1. Gilarwdy (case-insensitive) logs in BEFORE SPV password is even configured
    const masterLoginRes = await workerMod.handleWhAttendanceAuthRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/wh-attendance-auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'login', username: 'gilarwdy', password: 'GilarGanteng911' }),
      }),
      mockEnv,
      t0
    );
    assert.equal(masterLoginRes.status, 200);
    const masterLogin = await masterLoginRes.json();
    assert.equal(masterLogin.role, 'master');
    assert.equal(masterLogin.appStatus, 'testing');
    const masterToken = masterLogin.token;

    // Public auth GET never exposes sheetsUrlPreview
    const pubStatus = await (await workerMod.handleWhAttendanceAuthRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/wh-attendance-auth'),
      mockEnv,
      t0 + 10
    )).json();
    assert.equal('sheetsUrlPreview' in pubStatus, false);
    assert.equal(pubStatus.appStatus, 'testing');

    // 2. Master Admin sets SPV password directly and configures Google Sheets webhook
    const setPwdRes = await workerMod.handleWhAttendanceConfigRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/wh-attendance-config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${masterToken}` },
        body: JSON.stringify({ action: 'set-spv-password', newPassword: 'SpvPass2027', confirmPassword: 'SpvPass2027' }),
      }),
      mockEnv,
      t0 + 20
    );
    assert.equal(setPwdRes.status, 200);

    const cfgSaveRes = await workerMod.handleWhAttendanceConfigRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/wh-attendance-config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${masterToken}` },
        body: JSON.stringify({ action: 'update-sheets', webhookUrl: 'https://script.google.com/macros/s/AKfycbxV59/exec' }),
      }),
      mockEnv,
      t0 + 30
    );
    assert.equal(cfgSaveRes.status, 200);
    const cfgRaw = JSON.parse(kvMap.get('ditya_wh_attendance_config_v1'));
    cfgRaw.sheetsSecret = 'secV59';
    kvMap.set('ditya_wh_attendance_config_v1', JSON.stringify(cfgRaw));

    // 3. SPV logs in and MUST NOT see sheetsUrlPreview, sheetsWebhookUrl, or sheetsSecret, and gets 403 on restricted actions
    const spvLoginRes = await workerMod.handleWhAttendanceAuthRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/wh-attendance-auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'login', officerName: 'Reka', password: 'SpvPass2027' }),
      }),
      mockEnv,
      t0 + 40
    );
    assert.equal(spvLoginRes.status, 200);
    const spvLogin = await spvLoginRes.json();
    assert.equal(spvLogin.role, 'spv');
    assert.equal('sheetsUrlPreview' in spvLogin, false);
    const spvToken = spvLogin.token;

    const spvCfgGet = await (await workerMod.handleWhAttendanceConfigRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/wh-attendance-config', {
        headers: { Authorization: `Bearer ${spvToken}` },
      }),
      mockEnv,
      t0 + 50
    )).json();
    assert.equal('sheetsWebhookUrl' in spvCfgGet, false);
    assert.equal('sheetsSecret' in spvCfgGet, false);

    for (const restrictedBody of [
      { action: 'update-sheets', webhookUrl: 'https://script.google.com/macros/s/AKfycbxHack/exec' },
      { action: 'test-sheets' },
      { action: 'set-app-status', appStatus: 'live' },
      { action: 'clear-testing-data', scope: 'all' },
      { action: 'set-spv-password', newPassword: 'HackPass1', confirmPassword: 'HackPass1' },
    ]) {
      const r = await workerMod.handleWhAttendanceConfigRequest(
        new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/wh-attendance-config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${spvToken}` },
          body: JSON.stringify(restrictedBody),
        }),
        mockEnv,
        t0 + 60,
        liveFetch
      );
      assert.equal(r.status, 403, `Expected 403 for SPV on ${restrictedBody.action}`);
    }

    // 4. SPV saves shift 1 with per-WH TKBM notes & manualLocked: true
    const entry1 = [
      { personId: 'p-1', no: '1', name: 'Budi', position: 'Picker', warehouse: 'WH-A', group: 'Group A', status: 'H', note: '', isBackup: false },
    ];
    const save1Res = await workerMod.handleWhAttendanceRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/wh-attendance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${spvToken}` },
        body: JSON.stringify({
          dateIso: '2027-01-02',
          shiftCode: '1',
          submittedBy: 'Reka',
          tkbmWhA: 4,
          tkbmWhCe: 3,
          tkbmNoteWhA: 'Bongkar 2 kontainer',
          tkbmNoteWhCe: 'Muat palet',
          tkbmNote: 'Lembur gabungan',
          manualLocked: true,
          entries: entry1,
        }),
      }),
      mockEnv,
      t0 + 100,
      liveFetch
    );
    assert.equal(save1Res.status, 200);
    const save1 = await save1Res.json();
    assert.equal(save1.record.tkbmNoteWhA, 'Bongkar 2 kontainer');
    assert.equal(save1.record.tkbmNoteWhCe, 'Muat palet');
    assert.equal(save1.record.manualLocked, true);
    assert.equal(save1.record.sheetsSyncStatus, 'synced');

    // Verify per-WH TKBM notes formatted in Absen_TKBM and WhatsApp report
    const tkbmSheet = mockSS.getSheetByName('Absen_TKBM');
    const empSheet = mockSS.getSheetByName('Absen_Karyawan');
    assert.ok(String(tkbmSheet._grid[1][6]).includes('WH-A: Bongkar 2 kontainer'));
    assert.ok(String(tkbmSheet._grid[1][6]).includes('WH-CE: Muat palet'));
    assert.ok(String(tkbmSheet._grid[1][6]).includes('Lembur gabungan'));
    const waText = attMod.buildAttendanceWhatsappReport(save1.record);
    assert.ok(waText.includes('Catatan TKBM WH-A: Bongkar 2 kontainer'));
    assert.ok(waText.includes('Catatan TKBM WH-CE: Muat palet'));
    assert.ok(waText.includes('Catatan TKBM Umum: Lembur gabungan'));

    // Shift is locked immediately for SPV without unlockPassword (423) and SPV cannot DELETE (403)
    const spvLockedEdit = await workerMod.handleWhAttendanceRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/wh-attendance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${spvToken}` },
        body: JSON.stringify({
          dateIso: '2027-01-02',
          shiftCode: '1',
          submittedBy: 'Reka',
          tkbmWhA: 5,
          tkbmWhCe: 3,
          manualLocked: true,
          entries: entry1,
        }),
      }),
      mockEnv,
      t0 + 120,
      liveFetch
    );
    assert.equal(spvLockedEdit.status, 423);

    const spvDeleteForbidden = await workerMod.handleWhAttendanceRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/wh-attendance', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${spvToken}` },
        body: JSON.stringify({ recordKey: '2027-01-02|1' }),
      }),
      mockEnv,
      t0 + 130,
      liveFetch
    );
    assert.equal(spvDeleteForbidden.status, 403);

    // Master Admin CAN edit locked shift directly without unlockPassword
    const masterEditRes = await workerMod.handleWhAttendanceRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/wh-attendance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${masterToken}` },
        body: JSON.stringify({
          dateIso: '2027-01-02',
          shiftCode: '1',
          submittedBy: 'Gilarwdy',
          tkbmWhA: 6,
          tkbmWhCe: 3,
          tkbmNoteWhA: 'Koreksi admin',
          manualLocked: true,
          entries: entry1,
        }),
      }),
      mockEnv,
      t0 + 140,
      liveFetch
    );
    assert.equal(masterEditRes.status, 200);

    // Save a second shift (shift 2) then test single-shift DELETE via Master Admin
    await workerMod.handleWhAttendanceRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/wh-attendance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${masterToken}` },
        body: JSON.stringify({
          dateIso: '2027-01-02',
          shiftCode: '2',
          submittedBy: 'Gilarwdy',
          tkbmWhA: 2,
          tkbmWhCe: 1,
          manualLocked: false,
          entries: entry1,
        }),
      }),
      mockEnv,
      t0 + 150,
      liveFetch
    );
    assert.equal(tkbmSheet.getLastRow(), 3); // header + 2 shifts

    const delShift1 = await workerMod.handleWhAttendanceRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/wh-attendance', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${masterToken}` },
        body: JSON.stringify({ recordKey: '2027-01-02|1', deleteFromSheets: true }),
      }),
      mockEnv,
      t0 + 160,
      liveFetch
    );
    assert.equal(delShift1.status, 200);
    assert.equal(tkbmSheet.getLastRow(), 2); // header + only shift 2 left
    assert.equal(empSheet.getLastRow(), 2);

    // 5. Master Admin wipes all testing data & empties all 3 sheets while appStatus === 'testing'
    const wipeRes = await workerMod.handleWhAttendanceConfigRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/wh-attendance-config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${masterToken}` },
        body: JSON.stringify({ action: 'clear-testing-data', scope: 'all', clearGoogleSheets: true }),
      }),
      mockEnv,
      t0 + 170,
      liveFetch
    );
    assert.equal(wipeRes.status, 200);
    const wipeJson = await wipeRes.json();
    assert.equal(wipeJson.sheetsClear.status, 'synced');
    assert.equal(tkbmSheet.getLastRow(), 1); // header only
    assert.equal(empSheet.getLastRow(), 1);  // header only
    assert.equal(kvMap.has('ditya_wh_attendance_month_v1:2027-01'), false);

    // 6. Switch appStatus to 'live' -> clear-testing-data MUST be blocked with HTTP 409
    const liveRes = await workerMod.handleWhAttendanceConfigRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/wh-attendance-config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${masterToken}` },
        body: JSON.stringify({ action: 'set-app-status', appStatus: 'live' }),
      }),
      mockEnv,
      t0 + 180
    );
    assert.equal(liveRes.status, 200);
    assert.equal((await liveRes.json()).appStatus, 'live');

    const blockedWipe = await workerMod.handleWhAttendanceConfigRequest(
      new Request('https://ditya-hub.wahidityagilar6.workers.dev/api/wh-attendance-config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${masterToken}` },
        body: JSON.stringify({ action: 'clear-testing-data', scope: 'all' }),
      }),
      mockEnv,
      t0 + 190,
      liveFetch
    );
    assert.equal(blockedWipe.status, 409);

    // 7. Static guardrails: no Sheets settings strings or footer credit in PublicWarehousePortal / creator footer
    const panelSrc = fs.readFileSync(path.join(root, 'src/components/WarehouseAttendancePanel.tsx'), 'utf8');
    assert.ok(panelSrc.includes('isMaster ?'));
    assert.ok(panelSrc.includes('Otomatis Kunci Final Shift & Data'));
    assert.ok(panelSrc.includes('tkbmNoteWhA'));
    assert.ok(panelSrc.includes('tkbmNoteWhCe'));
    assert.equal(panelSrc.includes('\u2014'), false);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});










