import test from 'node:test';
import assert from 'node:assert/strict';
import { unpaidEntries } from '../js/logic/balances.js';
import { filterEntries, monthsOf, spendingByCategory, owingLongest } from '../js/logic/history.js';
import { reminderText, whatsappLink, whatsappNumber } from '../js/logic/remind.js';
import { monthLabel } from '../js/logic/dates.js';

let count = 0;
const entry = (type, rupees, date, extra = {}) => {
  count += 1;
  return { id: `e${count}`, friendId: 'k', type, amountPaise: rupees * 100, date, note: '', lines: [], splitId: null, createdAt: String(count).padStart(4, '0'), ...extra };
};
const line = (name, rupees, category, quantity = 1) => ({ itemId: name, name, pricePaise: rupees * 100, category, quantity });
const kabir = { id: 'k', name: 'Kabir Sethi', nickname: '' };
const rahul = { id: 'r', name: 'Rahul Verma', nickname: 'Chintu' };
const friends = new Map([['k', kabir], ['r', rahul]]);

test('payments clear the oldest entries first', () => {
  const a = entry('i_paid', 100, '2026-12-01');
  const b = entry('i_paid', 50, '2026-12-05');
  const c = entry('i_paid', 30, '2026-12-09');
  const paid = (rupees) => entry('they_paid_back', rupees, '2026-12-10');
  assert.deepEqual(unpaidEntries([c, a, b]), [a, b, c]);
  assert.deepEqual(unpaidEntries([a, b, c, paid(60)]), [a, b, c], 'partly paid still counts');
  assert.deepEqual(unpaidEntries([a, b, c, paid(100)]), [b, c]);
  assert.deepEqual(unpaidEntries([a, b, c, paid(180)]), []);
  assert.deepEqual(unpaidEntries([a, paid(500)]), []);
});

test('finds who has owed me the longest', () => {
  const entries = [
    entry('i_paid', 100, '2026-10-01'), entry('they_paid_back', 100, '2026-11-01'), entry('i_paid', 20, '2026-12-05'),
    entry('i_paid', 10, '2026-11-20', { friendId: 'r' }),
    entry('they_paid', 10, '2026-01-01', { friendId: 'z' }),
  ];
  assert.deepEqual(owingLongest([kabir, rahul, { id: 'z' }], entries).map((row) => [row.friend.id, row.since]), [['r', '2026-11-20'], ['k', '2026-12-05']]);
});

const maggi = entry('i_paid', 110, '2026-12-03', { lines: [line('Maggi', 30, 'Food', 2), line('Auto', 50, 'Travel')] });
const movie = entry('i_paid', 200, '2026-12-04', { friendId: 'r', note: 'Movie night', category: 'Fun' });
const old = entry('they_paid', 40, '2025-11-30', { note: 'Tea' });
const back = entry('they_paid_back', 60, '2026-12-04');
const all = [maggi, movie, old, back];
const find = (filters) => filterEntries(all, friends, filters).map((one) => one.id);

test('history is newest first and can be searched', () => {
  assert.deepEqual(find(), [back.id, movie.id, maggi.id, old.id]);
  assert.deepEqual(find({ query: 'maggi' }), [maggi.id]);
  assert.deepEqual(find({ query: 'MOVIE chintu' }), [movie.id]);
  assert.deepEqual(find({ query: 'rv' }), [movie.id]);
  assert.deepEqual(find({ query: 'paid me back' }), [back.id]);
  assert.deepEqual(find({ query: 'zzz' }), []);
});

test('history filters work alone and together', () => {
  assert.deepEqual(find({ friendId: 'r' }), [movie.id]);
  assert.deepEqual(find({ month: '2026-12' }), [back.id, movie.id, maggi.id]);
  assert.deepEqual(find({ category: 'Travel' }), [maggi.id]);
  assert.deepEqual(find({ category: 'Other' }), [old.id], 'an entry with no category is Other, a payback has none');
  assert.deepEqual(find({ friendId: 'k', month: '2026-12', category: 'Food', query: 'auto' }), [maggi.id]);
  assert.deepEqual(monthsOf(all), ['2026-12', '2025-11']);
});

test('spending adds up by category for one month', () => {
  assert.deepEqual(spendingByCategory(all, [], '2026-12'), [
    { category: 'Fun', paise: 20000 }, { category: 'Food', paise: 6000 }, { category: 'Travel', paise: 5000 },
  ]);
  assert.deepEqual(spendingByCategory(all, [], '2025-11'), [], 'what a friend paid is not my spending');
});

test('spending includes my own share of a bill I paid', () => {
  const split = { id: 's', paidBy: 'me', date: '2026-12-04', category: 'Food', shares: [{ id: 'me', amountPaise: 3334 }, { id: 'k', amountPaise: 3333 }] };
  const share = entry('i_paid', 0, '2026-12-04', { amountPaise: 3333, splitId: 's', lines: [{ ...line('Dinner', 0, 'Food'), pricePaise: 3333 }] });
  assert.deepEqual(spendingByCategory([share], [split], '2026-12'), [{ category: 'Food', paise: 6667 }]);
  assert.deepEqual(spendingByCategory([], [split], '2026-12'), [], 'its entries were deleted');
  assert.deepEqual(spendingByCategory([share], [{ ...split, paidBy: 'k' }], '2026-12'), [{ category: 'Food', paise: 3333 }]);
});

test('writes a polite reminder with recent unpaid things', () => {
  const start = "Hi Kabir, a small reminder about the ₹";
  const end = " Please send it whenever it's convenient. Thank you!";
  assert.equal(reminderText('Kabir', [maggi]), `${start}110 for Maggi × 2, Auto.${end}`);
  assert.equal(reminderText('Kabir', [entry('i_paid', 5, '2026-12-01')]), `${start}5.${end}`);
  const many = ['Tea', 'Pen', 'Bus', 'Tea', 'Cake'].map((note) => entry('i_paid', 10, '2026-12-05', { note }));
  assert.equal(reminderText('Kabir', many), `${start}50 for Cake, Tea, Bus and a few other things.${end}`);
  assert.equal(reminderText('Kabir', [...many, entry('they_paid_back', 30, '2026-12-06')]), `${start}20 for Cake and Tea.${end}`);
});

test('makes a WhatsApp link', () => {
  for (const phone of ['90000 00000', '090000-00000', '+91 90000 00000', '919000000000', '0091 9000000000']) assert.equal(whatsappNumber(phone), '919000000000', phone);
  assert.equal(whatsappNumber('+1 (202) 555-0100'), '12025550100');
  assert.equal(whatsappLink('', 'a & b\n₹5'), 'https://wa.me/?text=a%20%26%20b%0A%E2%82%B95');
});

test('month labels name the year only when needed', () => {
  assert.equal(monthLabel('2026-12', '2026-12-24'), 'December');
  assert.equal(monthLabel('2025-11', '2026-12-24'), 'November 2025');
});
