import test from 'node:test';
import assert from 'node:assert/strict';
import { ME, equalShares, sharesTotal, splitEntries } from '../js/logic/split.js';
import { balancesByFriend } from '../js/logic/balances.js';

const amounts = (total, count) => equalShares(total, Array.from({ length: count }, (_, i) => `p${i}`)).map((share) => share.amountPaise);

test('leftover paise go to the first people', () => {
  assert.deepEqual(amounts(10000, 3), [3334, 3333, 3333]);
  assert.deepEqual(amounts(20000, 3), [6667, 6667, 6666]);
  assert.deepEqual(amounts(9000, 3), [3000, 3000, 3000]);
  assert.deepEqual(amounts(2, 3), [1, 1, 0]);
});

test('equal shares always add up to the total and differ by one paisa at most', () => {
  for (const total of [1, 99, 100, 10001, 33333, 99999999999]) {
    for (let count = 1; count <= 40; count += 1) {
      const list = amounts(total, count);
      assert.equal(list.reduce((sum, one) => sum + one, 0), total, `${total} between ${count}`);
      assert.ok(Math.max(...list) - Math.min(...list) <= 1);
    }
  }
});

test('when I pay, each friend owes me their own share', () => {
  const shares = equalShares(10000, [ME, 'k', 'r']);
  const entries = splitEntries(ME, shares);
  assert.deepEqual(entries, [
    { friendId: 'k', type: 'i_paid', amountPaise: 3333 },
    { friendId: 'r', type: 'i_paid', amountPaise: 3333 },
  ]);
  assert.equal(sharesTotal(entries) + shares[0].amountPaise, 10000);
});

test('when I pay but did not share, friends owe me the whole total', () => {
  assert.equal(sharesTotal(splitEntries(ME, equalShares(10000, ['k', 'r', 'z']))), 10000);
});

test('when a friend pays, only my share is recorded, as money I owe them', () => {
  const entries = splitEntries('k', equalShares(10000, [ME, 'k', 'r']));
  assert.deepEqual(entries, [{ friendId: 'k', type: 'they_paid', amountPaise: 3334 }]);
  assert.deepEqual([...balancesByFriend(entries)], [['k', -3334]]);
});

test('nothing is recorded when it is not about me, or a share is zero', () => {
  assert.deepEqual(splitEntries('k', equalShares(10000, ['k', 'r'])), []);
  assert.deepEqual(splitEntries('k', [{ id: ME, amountPaise: 0 }, { id: 'k', amountPaise: 500 }]), []);
  assert.deepEqual(splitEntries(ME, [{ id: 'k', amountPaise: 0 }, { id: 'r', amountPaise: 500 }]).map((one) => one.friendId), ['r']);
});
