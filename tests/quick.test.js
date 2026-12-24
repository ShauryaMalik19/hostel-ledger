import test from 'node:test';
import assert from 'node:assert/strict';
import { readQuick } from '../js/logic/quick.js';

const kabir = { id: 'k', name: 'Kabir Sethi', nickname: '' };
const rahul = { id: 'r', name: 'Rahul Verma', nickname: 'Chintu' };
const rahul2 = { id: 'r2', name: 'Rahul Jain', nickname: '' };
const akash = { id: 'a', name: 'Akash Rao', nickname: '' };
const friends = [akash, kabir, rahul];

const item = (id, name, rupees, category) => ({ id, name, pricePaise: rupees * 100, category });
const maggi = item('1', 'Maggi', 30, 'Food');
const auto = item('2', 'Auto', 50, 'Travel');
const drink = item('3', 'Cold drink', 40, 'Drinks');
const items = [maggi, auto, drink];

// Short form of a result: friend, item id, name, price in rupees, how many.
function read(text, { people = friends, things = items, chosen } = {}) {
  const { friend, line, problem } = readQuick(text, people, things, chosen);
  assert.equal(problem, '', `"${text}" should be understood`);
  return [friend?.id, line.itemId, line.name, line.pricePaise / 100, line.quantity];
}
const problem = (text) => readQuick(text, friends, items).problem;

test('understands the two examples from the plan', () => {
  assert.deepEqual(read('ka maggi 2'), ['k', '1', 'Maggi', 30, 2]);
  assert.deepEqual(read('rahul 50 auto'), ['r', '2', 'Auto', 50, 1]);
});

test('finds friends by first name, full name, initials and nickname', () => {
  for (const name of ['kabir', 'KABIR', 'kabir sethi', 'kabir se', 'ks', 'k s', 'sethi']) {
    assert.deepEqual(read(`${name} maggi`), ['k', '1', 'Maggi', 30, 1], name);
  }
  assert.equal(read('chintu maggi')[0], 'r');
});

test('a longer name is only used if the rest still makes sense', () => {
  const dev = { id: 'd', name: 'Dev Autade', nickname: '' };
  assert.deepEqual(read('dev auto', { people: [dev] }), ['d', '2', 'Auto', 50, 1]);
});

test('small numbers count a saved item, larger ones are rupees', () => {
  assert.deepEqual(read('ka 2 maggi'), ['k', '1', 'Maggi', 30, 2]);
  assert.deepEqual(read('ka maggi 9'), ['k', '1', 'Maggi', 30, 9]);
  assert.deepEqual(read('ka maggi 10'), ['k', '1', 'Maggi', 10, 1]);
  assert.deepEqual(read('rahul auto 80'), ['r', '2', 'Auto', 80, 1]);
  assert.deepEqual(read('rahul auto 7.50'), ['r', '2', 'Auto', 7.5, 1]);
});

test('x and ₹ remove any doubt', () => {
  for (const text of ['ka maggi x12', 'ka maggi x 12', 'ka 12x maggi']) assert.equal(read(text)[4], 12, text);
  for (const text of ['ka ₹5 maggi', 'ka maggi rs 5', 'ka maggi 5rs', 'ka ₹ 5 maggi']) {
    assert.deepEqual(read(text), ['k', '1', 'Maggi', 5, 1], text);
  }
});

test('anything that is not saved needs a price', () => {
  assert.deepEqual(read('rahul 200 Movie ticket'), ['r', null, 'Movie ticket', 200, 1]);
  assert.deepEqual(read('rahul toffee 5'), ['r', null, 'toffee', 5, 1]);
  assert.deepEqual(read('rahul 1,250'), ['r', null, '', 1250, 1]);
  assert.match(problem('rahul pizza'), /not a saved item/);
  assert.match(problem('rahul pizza x2'), /not a saved item/);
});

test('part of an item name works for counting but not for a price', () => {
  assert.deepEqual(read('ka cold 2'), ['k', '3', 'Cold drink', 40, 2]);
  assert.deepEqual(read('ka 100 cold'), ['k', null, 'cold', 100, 1]);
});

test('an item with a number in its name can be typed', () => {
  const things = [...items, item('4', 'Coke 500', 45, 'Drinks')];
  assert.deepEqual(read('ka coke 500', { things }), ['k', '4', 'Coke 500', 45, 1]);
  assert.deepEqual(read('ka coke 500 2', { things }), ['k', '4', 'Coke 500', 45, 2]);
});

test('asks which friend when two match', () => {
  const people = [...friends, rahul2];
  const unsure = readQuick('rahul 50 auto', people, items);
  assert.deepEqual(unsure.friends, [rahul, rahul2]);
  assert.equal(unsure.friend, null);
  assert.equal(unsure.line.name, 'Auto', 'the rest is still understood');
  assert.equal(read('rahul 50 auto', { people, chosen: { friendId: 'r2' } })[0], 'r2');
  assert.equal(read('rahul jain 50 auto', { people })[0], 'r2');
  // An old answer is ignored once the text means someone else.
  assert.equal(read('ka maggi', { people, chosen: { friendId: 'r2' } })[0], 'k');
});

test('initials and the start of a name are equally good matches', () => {
  const riya = { id: 'ri', name: 'Riya Anand', nickname: '' };
  assert.deepEqual(readQuick('ra maggi', [kabir, rahul, riya], items).friends, [rahul, riya]);
});

test('asks which item when two match', () => {
  const things = [...items, item('5', 'Cold coffee', 60, 'Drinks')];
  const unsure = readQuick('ka cold 2', friends, things);
  assert.equal(unsure.items.length, 2);
  assert.equal(unsure.line, null);
  assert.deepEqual(read('ka cold 2', { things, chosen: { itemId: '5' } }), ['k', '5', 'Cold coffee', 60, 2]);
});

test('explains what is missing or wrong', () => {
  assert.equal(problem(''), '');
  assert.equal(problem('   '), '');
  assert.match(problem('zz maggi'), /No friend matches "zz"/);
  assert.match(problem('kabir'), /what you paid for/);
  assert.match(problem('kabir sethi'), /what you paid for/);
  assert.match(problem('ka maggi 0'), /above zero/);
  assert.match(problem('ka 0'), /above zero/);
  assert.match(problem('ka maggi x100'), /up to 99/);
  assert.match(problem('ka maggi 2 60'), /only one number/);
  assert.match(problem('ka 50 pizza 2'), /only one number/);
});

test('odd text never crashes', () => {
  for (const text of ['.', '₹', 'x', '2', '((', 'ka .', 'ka ₹', 'ka x', '<b>', 'ka ,', 'ka 99999999999']) {
    assert.doesNotThrow(() => readQuick(text, friends, items), text);
  }
});
