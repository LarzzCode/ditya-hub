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
