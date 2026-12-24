import test from 'node:test';
import assert from 'node:assert/strict';
import {
  sortItems, findSameItem, newItemProblem, makeLine, makeCustomLine, linesTotal, describeLines, findLastExpense, repeatLines,
} from '../js/logic/items.js';

const maggi = { id: '1', name: 'Maggi', pricePaise: 3000, category: 'Food', pinned: false };
const auto = { id: '2', name: 'Auto', pricePaise: 5000, category: 'Travel', pinned: false };
const drink = { id: '3', name: 'Cold drink', pricePaise: 4000, category: 'Drinks', pinned: true };

test('pinned items come first, then A to Z', () => {
  const list = [maggi, auto, drink];
  assert.deepEqual(sortItems(list).map((item) => item.name), ['Cold drink', 'Auto', 'Maggi']);
  assert.equal(list[0], maggi, 'the original list is not changed');
});

test('spots an item that is already saved', () => {
  assert.equal(findSameItem([maggi, drink], '  cold  DRINK '), drink);
  assert.equal(findSameItem([maggi, drink], 'Cold'), undefined);
  assert.equal(findSameItem([maggi], 'Maggi', '1'), undefined, 'an item is not its own copy');
});

test('changing a price or name never changes an old entry', () => {
  const item = { ...maggi };
  const lines = [makeLine(item, 2)];
  item.pricePaise = 9900;
  item.name = 'Masala Maggi';
  assert.equal(lines[0].name, 'Maggi');
  assert.equal(linesTotal(lines), 6000);
  assert.equal(linesTotal([makeLine(item, 2)]), 19800);
});

test('describes the lines of an entry', () => {
  const custom = makeCustomLine({ name: '', pricePaise: 500 });
  assert.equal(describeLines([makeLine(maggi, 2), makeLine(auto, 1), custom]), 'Maggi × 2, Auto, Custom amount');
});

test('finds the last expense', () => {
  const entry = (id, createdAt, type = 'i_paid', friendId = 'k') => ({ id, createdAt, type, friendId });
  const entries = [entry('a', '2026-01-02'), entry('b', '2026-01-03'), entry('c', '2026-01-04', 'they_paid'), entry('d', '2026-01-05', 'i_paid', 'gone')];
  assert.equal(findLastExpense(entries, [{ id: 'k' }]).id, 'b');
  assert.equal(findLastExpense([...entries, { ...entry('e', '2026-01-06'), splitId: 's' }], [{ id: 'k' }]).id, 'b', 'skips splits');
  assert.equal(findLastExpense([], []), null);
});

test('repeating uses a new price only if the item changed since', () => {
  const entry = { createdAt: '2026-01-02', lines: [{ ...makeLine(maggi, 2), pricePaise: 2500 }] };
  assert.equal(linesTotal(repeatLines(entry, [{ ...maggi, updatedAt: '2026-01-01' }])), 5000);
  assert.equal(linesTotal(repeatLines(entry, [{ ...maggi, updatedAt: '2026-01-03' }])), 6000);
  assert.equal(linesTotal(repeatLines(entry, [])), 5000, 'the item was deleted');
  assert.equal(entry.lines[0].pricePaise, 2500, 'the old entry is not changed');
  const old = repeatLines({ amountPaise: 700, note: 'Tea' }, []);
  assert.deepEqual([old[0].name, linesTotal(old)], ['Tea', 700]);
});

test('checks the name of a new item', () => {
  assert.equal(newItemProblem([maggi], 'Tea'), '');
  assert.match(newItemProblem([maggi], ''), /Enter a name/);
  assert.match(newItemProblem([maggi], 'maggi'), /already/);
  assert.match(newItemProblem([], 'a'.repeat(61)), /60/);
});

test('adds up several lines', () => {
  assert.equal(linesTotal([]), 0);
  assert.equal(linesTotal([makeLine(maggi, 2), makeLine(auto, 1)]), 11000);
});
