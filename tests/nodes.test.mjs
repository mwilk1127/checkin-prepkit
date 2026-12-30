// Logic tests for the node-tracking block in CheckIn_PrepKit.html.
// Run: cd tests && node --test nodes.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import vm from 'node:vm';

const here = new URL('.', import.meta.url);
const html = readFileSync(new URL('../CheckIn_PrepKit.html', here), 'utf8');
const A = '/* ---------- nodes ---------- */', B = '/* ---------- end nodes ---------- */';
const i = html.indexOf(A), j = html.indexOf(B);
assert.ok(i >= 0 && j > i, 'nodes block markers not found in CheckIn_PrepKit.html');
const ctx = vm.createContext({});
vm.runInContext(html.slice(i, j), ctx);
const { ndParseCsv, ndParseWizard, ndWeekOf, ndLoginCandidates, nodeStats, ndIsAdminPerson } = ctx;

const HDR = '"Login Time","Tech","Station","Node","Steps","Duration","Status","Signed Off By","Sign-off Time"\n';
const row = (tech, status, by, when) => `"11/23/2026, 8:00:00 AM","${tech}","Station 1","1 X","9/9","5m","${status}","${by}","${when}"\n`;
const base = { adminLogin: 'manager', startISO: '2026-11-23', roster: [], aliases: {} };
const person = (login, fname, last, suf) => ({ key: login, fname, last, suf: suf || '', name: `${fname} ${last}` });
const plain = s => JSON.parse(JSON.stringify(s));

test('only signed-off rows count', () => {
  const csv = HDR + row('dbaker', 'in-progress', '', '') + row('dbaker', 'abandoned (handed off to manager)', '', '')
    + row('dbaker', 'signed-off (handed off to casey)', 'blaine', '11/24/2026, 9:00:00 AM');
  const s = nodeStats(ndParseWizard(csv).rows, base);
  assert.equal(s.other.get('dbaker').total, 1);
});

test('start date skips earlier rows', () => {
  const csv = HDR + row('dbaker', 'signed-off', 'blaine', '11/20/2026, 9:00:00 AM') + row('dbaker', 'signed-off', 'blaine', '11/23/2026, 9:00:00 AM');
  const s = nodeStats(ndParseWizard(csv).rows, base);
  assert.equal(s.other.get('dbaker').total, 1);
  assert.equal(s.skipped, 1);
});

test('week boundary', () => {
  assert.equal(ndWeekOf('2026-11-29'), '2026-11-23');
  assert.equal(ndWeekOf('2026-11-30'), '2026-11-30');
});

test('login candidates include suffix', () => {
  assert.deepEqual([...ndLoginCandidates({ fname: 'Tyler', last: 'Stone', suf: 'Jr.' })], ['tstone', 'tstonejr']);
});

test('case and whitespace', () => {
  const s = nodeStats(ndParseWizard(HDR + row(' DBaker ', 'signed-off', 'blaine', '11/24/2026, 9:00:00 AM')).rows,
    { ...base, roster: [person('k1', 'Dale', 'Baker')] });
  assert.equal(s.byKey.get('k1').total, 1);
});

test('a stored alias for a misspelled login maps to the right person, not a same-surname one', () => {
  const s = nodeStats(ndParseWizard(HDR + row('dwaliace', 'signed-off', 'blaine', '11/24/2026, 9:00:00 AM')).rows,
    { ...base, roster: [person('dw', 'Drew', 'Wallace'), person('hw', 'Hank', 'Wallace')], aliases: { dwaliace: 'dw' } });
  assert.equal(s.byKey.get('dw').total, 1);
  assert.equal(s.byKey.get('hw')?.total ?? 0, 0);
});

test('ambiguous roster', () => {
  const s = nodeStats(ndParseWizard(HDR + row('dwallace', 'signed-off', 'blaine', '11/24/2026, 9:00:00 AM')).rows,
    { ...base, roster: [person('a', 'Drew', 'Wallace'), person('b', 'Dana', 'Wallace')] });
  assert.equal(s.other.get('dwallace').total, 1);
  assert.equal(s.byKey.get('a')?.total ?? 0, 0);
  assert.equal(s.byKey.get('b')?.total ?? 0, 0);
});

test('stored alias wins', () => {
  const s = nodeStats(ndParseWizard(HDR + row('cmoney', 'signed-off', 'blaine', '11/24/2026, 9:00:00 AM')).rows,
    { ...base, roster: [person('mm', 'Mia', 'Moore')], aliases: { cmoney: 'mm' } });
  assert.equal(s.byKey.get('mm').total, 1);
  assert.equal(s.other.has('cmoney'), false);
});

test('csv quirks', () => {
  assert.deepEqual(plain(ndParseCsv('﻿"a","b, c"\r\n"1","2"\r\n\r\n')), [['a', 'b, c'], ['1', '2']]);
});

test('headers with a "(Local)" suffix (Wizard export from Dec 2026 on)', () => {
  const hdr = '"Login Time (Local)","Tech","Station","Node","Steps","Duration","Status","Signed Off By","Sign-off Time (Local)"\n';
  const d = ndParseWizard(hdr + row('dbaker', 'signed-off', 'blaine', '12/18/2026, 9:00:00 AM'));
  assert.ok(d, 'header not recognised');
  assert.equal(d.rows[0].signISO, '2026-12-18');
  assert.equal(d.rows[0].signedBy, 'blaine');
});

test('non-wizard file returns null', () => {
  assert.equal(ndParseWizard('"Name","Goal"\n"x","y"\n'), null);
});

test('pairing to someone not on the roster falls back to Other logins', () => {
  const s = nodeStats(ndParseWizard(HDR + row('cmoney', 'signed-off', 'blaine', '11/24/2026, 9:00:00 AM')).rows,
    { ...base, roster: [], aliases: { cmoney: 'mm' } });
  assert.equal(s.other.get('cmoney')?.total, 1);
  assert.equal(s.byKey.has('mm'), false);
});

test('admin login with digits or dots matches exactly', () => {
  const csv = HDR + row('j.doe2', 'signed-off', 'j.doe2', '11/24/2026, 9:00:00 AM');
  const s = nodeStats(ndParseWizard(csv).rows, { ...base, adminLogin: ' J.Doe2 ' });
  assert.equal(s.me.signed.total, 1);
  assert.equal(s.me.integrated.total, 1);
  assert.equal(s.other.size, 0);
});

test('a stored alias maps a nickname login to a roster person', () => {
  const s = nodeStats(ndParseWizard(HDR + row('rio', 'signed-off', 'ivan', '11/24/2026, 9:00:00 AM')).rows,
    { ...base, roster: [person('jm', 'Jordan', 'Mason')], aliases: { rio: 'jm' } });
  assert.equal(s.byKey.get('jm')?.total, 1);
  assert.equal(s.other.has('rio'), false);
});

test('the admin login stays in the You row and is not listed as a person', () => {
  const roster = [person('me', 'Morgan', 'Ellis'), person('jm', 'Jordan', 'Mason')];
  const s = nodeStats(ndParseWizard(HDR + row('mellis', 'signed-off', 'blaine', '11/24/2026, 9:00:00 AM')).rows, { ...base, adminLogin: 'mellis', roster });
  assert.equal(s.me.integrated.total, 1);
  assert.equal(s.byKey.has('me'), false);
  assert.equal(ndIsAdminPerson(roster[0], 'mellis'), true);
  assert.equal(ndIsAdminPerson(roster[1], 'mellis'), false);
});

