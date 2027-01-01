import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../js/league.js';

const pts = (s) => Object.fromEntries(Object.entries(L.scoreDay(s)).filter(([, v]) => v));

test('daily points', () => {
  assert.deepEqual(pts({ bill: 3, josh: 4, pat: 7 }), { bill: 3 });
  assert.deepEqual(pts({ bill: 3, josh: 3, pat: 4, izzy: 4 }), { bill: 1, josh: 1 }, 'only ties for first score');
  assert.deepEqual(pts({ bill: 7, josh: 7 }), {}, 'all fail');
  assert.deepEqual(pts({ bill: 7, josh: 6, pat: 8 }), { josh: 3 });
  assert.deepEqual(pts({ bill: 8, josh: 7 }), {}, 'fail does not beat a DNP');
  assert.deepEqual(pts({}), {});
});

test('months are separate and ranks are shared when level', () => {
  const days = { '2026-01-31': { bill: 2, josh: 3 }, '2026-02-01': { josh: 2, bill: 2, pat: 5 } };
  assert.equal(L.monthStandings(days, '2026-01')[0].points, 3);
  const feb = L.monthStandings(days, '2026-02');
  assert.deepEqual(feb.slice(0, 3).map((r) => [r.id, r.points, r.rank]), [['bill', 1, 1], ['josh', 1, 1], ['izzy', 0, 3]]);
});

test('year ranks by months won, then points; the current month is not won yet', () => {
  const days = {
    '2026-01-01': { bill: 2, josh: 3 }, // Jan: Bill
    '2026-02-01': { josh: 2, bill: 3 }, // Feb: Josh
    '2026-03-01': { pat: 2, josh: 3 }, '2026-03-02': { pat: 2, josh: 3 }, '2026-03-03': { josh: 2 }, // Mar: Pat 6, Josh 3
  };
  const mid = L.yearStandings(days, '2026', '2026-03-31');
  assert.deepEqual(mid.slice(0, 3).map((r) => [r.id, r.months, r.points]), [['josh', 1, 6], ['bill', 1, 3], ['pat', 0, 6]]);
  const end = L.yearStandings(days, '2026', '2026-04-01');
  assert.deepEqual(end.slice(0, 3).map((r) => [r.id, r.months, r.rank]), [['josh', 1, 1], ['pat', 1, 1], ['bill', 1, 3]]);
});

test('level months credit everyone at the top; empty months credit nobody', () => {
  const days = { '2026-01-01': { bill: 2, josh: 2 } };
  assert.deepEqual(L.monthLeaders(days, '2026-01').map((r) => r.id), ['bill', 'josh']);
  assert.deepEqual(L.monthLeaders(days, '2026-02'), []);
});

test('breakdown', () => {
  const b = L.breakdown({ '2026-01-01': { bill: 2 }, '2026-01-02': { bill: 7 }, '2026-01-03': { bill: 4 }, '2026-01-04': { pat: 1 }, '2026-01-05': { bill: 8 } }, 'bill', '2026');
  assert.deepEqual(b, { counts: [0, 1, 0, 1, 0, 0, 1], played: 3, solved: 2, dnp: 1, average: 3 });
});

test('dates', () => {
  assert.equal(L.wordleNumber('2024-01-01'), 926);
  assert.equal(L.addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(L.addMonths('2026-01', -1), '2025-12');
  assert.equal(L.currentDay(new Date(2026, 11, 31)), '2027-01-01', 'waits at the season start');
  assert.equal(L.currentDay(new Date(2027, 1, 3)), '2027-02-03');
});
