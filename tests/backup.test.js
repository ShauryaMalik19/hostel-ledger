import test from 'node:test';
import assert from 'node:assert/strict';
import { makeBackup, readBackup, backupOverdue } from '../js/logic/backup.js';
import { makeCsv } from '../js/logic/csv.js';
import { balancesByFriend } from '../js/logic/balances.js';

const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const time = '2026-12-01T10:00:00.000Z';
const stamps = (n) => ({ id: id(n), createdAt: time, updatedAt: time, deletedAt: null });
const line = { itemId: id(20), name: 'Maggi', pricePaise: 3000, category: 'Food', quantity: 2 };

const sample = () => ({
  friends: [
    { ...stamps(1), name: 'Kabir Sethi', nickname: '', phone: '+91 90000 00000' },
    { ...stamps(2), name: 'अनन्या "Anu", <b>Rao</b>', nickname: 'Anu', phone: '' },
  ],
  entries: [
    { ...stamps(10), friendId: id(1), type: 'i_paid', amountPaise: 6000, date: '2026-12-01', note: '', category: null, lines: [line], splitId: null },
    { ...stamps(11), friendId: id(2), type: 'they_paid', amountPaise: 3334, date: '2026-12-02', note: '', lines: [{ ...line, itemId: null, name: 'Dinner', pricePaise: 3334, quantity: 1 }], splitId: id(30) },
    // Made by the first version, before entries had a category.
    { ...stamps(12), friendId: id(1), type: 'they_paid_back', amountPaise: 1050, date: '2026-12-03', note: 'Cash\nin two parts', lines: [], splitId: null },
  ],
  items: [{ ...stamps(20), name: 'Maggi', pricePaise: 3500, category: 'Food', pinned: true }],
  splits: [{ ...stamps(30), totalPaise: 10000, paidBy: id(2), includeMe: true, shares: [{ id: 'me', amountPaise: 3334 }, { id: id(2), amountPaise: 6666 }], date: '2026-12-02', note: 'Dinner', category: 'Food' }],
});

test('backup then restore gives the same data', () => {
  const before = sample();
  const { data, savedAt, problem } = readBackup(makeBackup(before, time));
  assert.equal(problem, undefined);
  assert.equal(savedAt, time);
  assert.deepEqual(data, before);
  assert.deepEqual(balancesByFriend(data.entries), balancesByFriend(before.entries));
  assert.deepEqual(readBackup(makeBackup({ friends: [], entries: [], items: [], splits: [] }, time)).data, { friends: [], entries: [], items: [], splits: [] });
});

test('settings such as the UPI ID never get into a backup', () => {
  const text = makeBackup({ ...sample(), settings: [{ key: 'upi', value: { upiId: 'asha@upi' } }] }, time);
  assert.doesNotMatch(text, /asha@upi|settings/);
});

test('files that are not backups are rejected', () => {
  for (const text of ['', 'hello', '{', '[]', 'null', '42', '"x"', '{}', '{"app":"other","version":1}']) assert.ok(readBackup(text).problem, text);
  assert.match(readBackup(JSON.stringify({ app: 'hostel-ledger', version: 2 })).problem, /newer version/);
  const good = makeBackup(sample(), time);
  assert.ok(readBackup(good.slice(0, -20)).problem, 'cut off in the middle');
});

test('one wrong value anywhere rejects the whole file', () => {
  const broken = {
    'missing list': (file) => { delete file.items; },
    'list is an object': (file) => { file.friends = {}; },
    'bad time': (file) => { file.savedAt = 'soon'; },
    'record is null': (file) => { file.friends[0] = null; },
    'bad id': (file) => { file.friends[0].id = '"><script>'; },
    'same id twice': (file) => { file.friends[1].id = file.friends[0].id; },
    'empty name': (file) => { file.friends[0].name = '  '; },
    'name is a number': (file) => { file.friends[0].name = 5; },
    'missing amount': (file) => { delete file.entries[0].amountPaise; },
    'decimal amount': (file) => { file.entries[0].amountPaise = 10.5; },
    'negative amount': (file) => { file.entries[0].amountPaise = -5; },
    'amount as text': (file) => { file.entries[0].amountPaise = '6000'; },
    'unknown type': (file) => { file.entries[0].type = 'toString'; },
    'day that does not exist': (file) => { file.entries[0].date = '2026-02-30'; },
    'missing friend': (file) => { file.entries[0].friendId = id(99); },
    'bad line': (file) => { file.entries[0].lines[0].quantity = 0; },
    'unknown category': (file) => { file.items[0].category = 'Rent'; },
    'negative share': (file) => { file.splits[0].shares[0].amountPaise = -1; },
  };
  for (const [name, change] of Object.entries(broken)) {
    const file = JSON.parse(makeBackup(sample(), time));
    change(file);
    const result = readBackup(JSON.stringify(file));
    assert.ok(result.problem, name);
    assert.equal(result.data, undefined, name);
  }
});

test('unknown extra fields are dropped', () => {
  const file = JSON.parse(makeBackup(sample(), time));
  file.friends[0].extra = 'x';
  file.entries[0].lines[0].extra = 'x';
  assert.deepEqual(readBackup(JSON.stringify(file)).data, sample());
});

test('reminds after two weeks', () => {
  const entries = [{ createdAt: '2026-12-10T10:00:00Z' }, { createdAt: '2026-12-01T10:00:00Z' }];
  assert.equal(backupOverdue([], null, '2026-12-24'), null);
  assert.equal(backupOverdue(entries, null, '2026-12-14'), null);
  assert.equal(backupOverdue(entries, null, '2026-12-15'), 14);
  assert.equal(backupOverdue(entries, '2026-12-20T10:00:00Z', '2026-12-24'), null);
  assert.equal(backupOverdue(entries, '2026-12-04T10:00:00Z', '2026-12-24'), 20);
});

test('makes a spreadsheet table', () => {
  const { entries, friends } = sample();
  const rows = makeCsv(entries, friends).split('\r\n');
  assert.equal(rows[0], '\uFEFFDate,Friend,What happened,For,Category,Amount (₹),Change to what they owe me (₹)');
  assert.equal(rows[1], '2026-12-03,Kabir Sethi,They paid me back,"Cash\nin two parts",,10.5,-10.5');
  assert.equal(rows[2], '2026-12-02,"अनन्या ""Anu"", <b>Rao</b>",They paid for me,Dinner,Food,33.34,-33.34');
  assert.equal(rows[3], '2026-12-01,Kabir Sethi,I paid for them,Maggi × 2,Food,60,60');
});

test('names and notes can never run as formulas', () => {
  const entry = { ...sample().entries[2], note: '=HYPERLINK("http://x")' };
  assert.match(makeCsv([entry], [{ id: id(1), name: '+cmd' }]), /,'\+cmd,.*"'=HYPERLINK\(""http/);
});
