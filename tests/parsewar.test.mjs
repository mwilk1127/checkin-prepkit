// Logic tests for parseWar() in CheckIn_PrepKit.html. All data here is made up.
// Run: cd tests && node --test parsewar.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('../CheckIn_PrepKit.html', import.meta.url), 'utf8');
const slice = (a, b) => {
  const i = html.indexOf(a), j = html.indexOf(b, i);
  assert.ok(i >= 0 && j > i, `markers not found: ${a} .. ${b}`);
  return html.slice(i, j);
};
// Minimal stand-in for the bundled SheetJS: parseDate only needs SSF.parse_date_code for Excel serial numbers.
const XLSX = { SSF: { parse_date_code: n => { const d = new Date(Date.UTC(1899, 11, 30) + n * 864e5); return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate() }; } } };
const ctx = vm.createContext({ XLSX });
vm.runInContext(slice('/* ---------- nodes ---------- */', '/* ---------- end nodes ---------- */'), ctx); // provides ndWeekOf
vm.runInContext(
  slice('const pad=', '/* ---------- settings') + html.match(/const norm=[^\n]*\n/)[0] +
  slice('const col=(', 'function parseGoals') + '\nthis.parseWar=parseWar;', ctx);
const parse = rows => JSON.parse(JSON.stringify(ctx.parseWar(rows, 0))); // plain objects, so deepEqual works across the vm realm

const OLD = ['Report Number', 'Full Name', 'Reporting Start Date', 'Reporting End Date', 'Project Name',
  'Actual Activities Performed', 'EWW Hours', 'EWW Actual Activities', 'Status'];
const NEW = ['Report Number', 'Candidate', 'Reporting End Date', 'Project',
  'Actual Activities Performed', 'Actual EWW Hours Worked', 'EWW Actual Activities', 'WAR Status'];

test('original layout parses every field', () => {
  const out = parse([OLD, ['R1', 'Pat Example', '2026-06-29', '2026-07-05', 'Proj A', 'did things', 2.5, 'weekend', 'Approved']]);
  assert.deepEqual(out, [{ id: 'R1', name: 'Pat Example', start: '2026-06-29', end: '2026-07-05', project: 'Proj A',
    text: 'did things', eww: 2.5, ewwText: 'weekend', status: 'Approved' }]);
});

test('newer layout maps renamed columns and derives the start date', () => {
  const out = parse([NEW, ['R2', 'Sam Sample', '2026-07-05', 'Proj B', 'more things', 3, 'late night', 'Pending']]);
  assert.deepEqual(out, [{ id: 'R2', name: 'Sam Sample', start: '2026-06-29', end: '2026-07-05', project: 'Proj B',
    text: 'more things', eww: 3, ewwText: 'late night', status: 'Pending' }]);
});

test('derived start is the Monday of the week, for any weekday and Excel serial dates', () => {
  const start = d => parse([NEW, ['R', 'A B', d, 'P', 't', null, '', 's']])[0].start;
  assert.equal(start('2026-06-29'), '2026-06-29'); // Monday
  assert.equal(start('2026-07-01'), '2026-06-29'); // Wednesday
  assert.equal(start('2026-07-05'), '2026-06-29'); // Sunday
  assert.equal(parse([NEW, ['R', 'A B', 46208, 'P', 't', null, '', 's']])[0].end, '2026-07-05');
});

test('original names win when both layouts are present', () => {
  const H = ['Full Name', 'Candidate', 'Reporting Start Date', 'Actual Activities Performed'];
  assert.equal(parse([H, ['Old Name', 'New Name', '2026-06-29', 'x']])[0].name, 'Old Name');
});

test('blank start cell is still skipped when the start column exists', () => {
  const out = parse([OLD, ['R1', 'Pat Example', '', '2026-07-05', 'P', 't', 1, '', 's'],
                          ['R2', 'Lee Made-Up', '2026-06-29', '', 'P', 't', 1, '', 's']]);
  assert.deepEqual(out.map(r => r.name), ['Lee Made-Up']);
  assert.equal(out[0].end, '2026-06-29'); // end falls back to start
});

test('non-numeric EWW hours become null', () => {
  const out = parse([OLD, ['R1', 'Pat Example', '2026-06-29', '', 'P', 't', 'n/a', '', 's']]);
  assert.equal(out[0].eww, null);
});

test('missing name column throws', () => {
  assert.throws(() => parse([['Actual Activities Performed', 'Reporting End Date']]), /no employee name column/);
});

test('missing date columns throws', () => {
  assert.throws(() => parse([['Candidate', 'Actual Activities Performed']]), /no report date column/);
});

test('right headers but no usable rows throws', () => {
  assert.throws(() => parse([NEW, ['R1', '', '2026-07-05', 'P', 't', 1, '', 's'], ['R2', 'Pat Example', '', 'P', 't', 1, '', 's']]),
    /no row has both a name and a report date/);
});
