import test from 'node:test';
import assert from 'node:assert/strict';
import { matchesFriend, searchFriends, shortName } from '../js/logic/search.js';
import { friendlyDate } from '../js/logic/dates.js';

const rahul = { id: 'r', name: 'Rahul Verma', nickname: 'Chintu' };
const kabir = { id: 'k', name: 'Kabir Sethi', nickname: '' };
const meera = { id: 'm', name: 'Meera Iyer', nickname: '' };

test('finds a friend by initials, nickname or part of the name', () => {
  for (const query of ['rv', 'R.V.', 'r v', 'chin', 'hul', 'VERMA', 'rahul  verma', '']) {
    assert.ok(matchesFriend(rahul, query), query);
  }
  for (const query of ['vr', 'kabir', '.', 'rahul x']) {
    assert.ok(!matchesFriend(rahul, query), query);
  }
});

test('finds names with accents and Hindi letters', () => {
  assert.ok(matchesFriend({ name: 'José' }, 'jose'));
  assert.ok(matchesFriend({ name: 'कबीर' }, 'कबी'));
});

test('recent and frequent friends come first, then A to Z', () => {
  const entries = [
    { friendId: 'r', date: '2026-08-01' },
    { friendId: 'm', date: '2026-12-23' },
    { friendId: 'm', date: '2026-12-20' },
  ];
  const ids = (list) => list.map((friend) => friend.id);
  assert.deepEqual(ids(searchFriends([kabir, rahul, meera], entries, '', '2026-12-24')), ['m', 'r', 'k']);
  assert.deepEqual(ids(searchFriends([rahul, meera, kabir], [], '', '2026-12-24')), ['k', 'm', 'r']);
});

test('dates read naturally', () => {
  assert.equal(friendlyDate('2026-12-24', '2026-12-24'), 'Today');
  assert.equal(friendlyDate('2026-11-30', '2026-12-01'), 'Yesterday');
  assert.equal(friendlyDate('2026-12-03', '2026-12-24'), '3 Dec');
  assert.equal(friendlyDate('2025-12-03', '2026-12-24'), '3 Dec 2025');
});

test('short names stay clear when two friends share a first name', () => {
  const people = [{ id: '1', name: 'Kabir Sethi' }, { id: '2', name: 'Rahul Verma' }, { id: '3', name: 'rahul Jain' }];
  assert.deepEqual(people.map((one) => shortName(one, people)), ['Kabir', 'Rahul Verma', 'rahul Jain']);
});
