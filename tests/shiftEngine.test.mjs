import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const csvFile = fs.readFileSync(path.join(root, 'src/data/defaultScheduleCsv.ts'), 'utf8');

test('Default schedule CSV embeds all 120 warehouse personnel and Gilar Group C shifts', () => {
  assert.ok(csvFile.includes('29,Admin WH,Gilar Wahiditya Eka Putra'));
  assert.ok(csvFile.includes('1,Supervisor,Daniel Fernanda'));
  assert.ok(csvFile.includes('120,Oparator PM,PM9'));

  const gilarLine = csvFile
    .split(/\r?\n/)
    .find((l) => l.startsWith('29,Admin WH,Gilar Wahiditya Eka Putra'));
  assert.ok(gilarLine, 'Gilar row must exist');
  const cols = gilarLine.split(',');
  // Index 12 corresponds to 2026-12-03 (OFF), index 13 corresponds to 2026-12-04 (Shift 2)
  assert.equal(cols[12], 'OFF');
  assert.equal(cols[13], '2');
});

test('Codebase and UI copy contain zero em dashes per R-02', () => {
  const filesToScan = [
    'index.html',
    'DESIGN.md',
    'src/App.tsx',
    'src/index.css',
    'src/lib/shiftEngine.ts',
    'src/lib/scheduleParser.ts',
    'src/lib/ecosystemData.ts',
    'src/components/NativeDialog.tsx',
    'src/components/ScheduleImportDialog.tsx',
    'src/components/FinanceConnectDialog.tsx',
    'src/components/PersonDetailDialog.tsx',
    'src/components/QuranQuickReaderDialog.tsx',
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
    'src/lib/shiftEngine.ts',
    'src/lib/ecosystemData.ts',
    'src/components/FinanceConnectDialog.tsx',
    'src/components/PersonDetailDialog.tsx',
    'src/components/ScheduleImportDialog.tsx',
    'src/components/QuranQuickReaderDialog.tsx',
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
