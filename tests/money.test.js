import test from 'node:test';
import assert from 'node:assert/strict';
import { formatPaise, parseRupees, paiseToInput } from '../js/logic/money.js';

test('shows the Indian number format', () => {
  assert.equal(formatPaise(0), '₹0');
  assert.equal(formatPaise(84200), '₹842');
  assert.equal(formatPaise(194000), '₹1,940');
  assert.equal(formatPaise(12050000), '₹1,20,500');
  assert.equal(formatPaise(99999999999), '₹99,99,99,999.99');
});

test('shows paise only when there are some', () => {
  assert.equal(formatPaise(4050), '₹40.50');
  assert.equal(formatPaise(5), '₹0.05');
  assert.equal(formatPaise(-4050), '-₹40.50');
});

test('reads typed amounts as whole paise', () => {
  assert.equal(parseRupees('40'), 4000);
  assert.equal(parseRupees('40.5'), 4050);
  assert.equal(parseRupees('.5'), 50);
  assert.equal(parseRupees(' ₹1,20,500 '), 12050000);
  assert.equal(parseRupees('120,500'), 12050000);
  // In decimals, 1.15 * 100 is 114.99999999999999
  assert.equal(parseRupees('1.15'), 115);
  assert.equal(parseRupees('19.99'), 1999);
});

test('refuses text that is not an amount', () => {
  for (const bad of ['', '.', 'abc', '-5', '1.234', '12,5', '1e5', '1 2', '1234567890']) {
    assert.equal(parseRupees(bad), null, bad);
  }
});

test('an amount survives being put back into the text box', () => {
  for (const paise of [5, 50, 100, 4050, 12050000, 99999999999]) {
    assert.equal(parseRupees(paiseToInput(paise)), paise);
  }
});
