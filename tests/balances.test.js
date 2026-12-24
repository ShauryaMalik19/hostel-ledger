import test from 'node:test';
import assert from 'node:assert/strict';
import { balanceOf, balancesByFriend, totals, monthSummary } from '../js/logic/balances.js';

const entry = (type, rupees, friendId = 'kabir', date = '2026-12-10') =>
  ({ type, amountPaise: rupees * 100, friendId, date });

test('each button moves the balance the right way', () => {
  assert.equal(balanceOf([entry('i_paid', 100)]), 10000);
  assert.equal(balanceOf([entry('they_paid', 100)]), -10000);
  assert.equal(balanceOf([entry('they_paid_back', 100)]), -10000);
  assert.equal(balanceOf([entry('i_paid_back', 100)]), 10000);
});

test('no entries means a balance of zero', () => {
  assert.equal(balanceOf([]), 0);
});

test('partial payments leave the rest owed', () => {
  assert.equal(balanceOf([entry('i_paid', 100), entry('they_paid_back', 40)]), 6000);
  assert.equal(balanceOf([entry('they_paid', 100), entry('i_paid_back', 40)]), -6000);
});

test('paying back everything settles, paying too much flips the balance', () => {
  assert.equal(balanceOf([entry('i_paid', 100), entry('they_paid_back', 100)]), 0);
  assert.equal(balanceOf([entry('i_paid', 100), entry('they_paid_back', 150)]), -5000);
});

test('totals add up each side separately and skip settled friends', () => {
  const balances = balancesByFriend([
    entry('i_paid', 500, 'kabir'),
    entry('i_paid', 342, 'meera'),
    entry('they_paid', 135, 'dev'),
    entry('i_paid', 50, 'zoya'),
    entry('they_paid_back', 50, 'zoya'),
  ]);
  assert.deepEqual(totals(balances), { getPaise: 84200, getCount: 2, owePaise: 13500, oweCount: 1 });
});

test('month summary counts only what I paid and what friends paid back', () => {
  const summary = monthSummary([
    entry('i_paid', 1940),
    entry('they_paid_back', 1098),
    entry('they_paid', 700),
    entry('i_paid_back', 300),
    entry('i_paid', 9999, 'kabir', '2026-11-30'),
  ], '2026-12');
  assert.deepEqual(summary, { paidPaise: 194000, backPaise: 109800, percent: 57 });
});

test('month percentage stops at 100 and is empty when I paid nothing', () => {
  assert.equal(monthSummary([entry('i_paid', 10), entry('they_paid_back', 50)], '2026-12').percent, 100);
  assert.equal(monthSummary([entry('they_paid_back', 50)], '2026-12').percent, null);
  assert.equal(monthSummary([entry('i_paid', 1000), entry('they_paid_back', 999)], '2026-12').percent, 99);
});
