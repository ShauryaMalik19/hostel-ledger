import test from 'node:test';
import assert from 'node:assert/strict';
import { upiProblem, upiLink, qrSquares } from '../js/logic/upi.js';

test('checks the shape of a UPI ID', () => {
  for (const good of ['asha@okbank', 'asha.rao-1@upi', '9000000000@ybl']) assert.equal(upiProblem(good), '', good);
  for (const bad of ['', 'asha', '@upi', 'asha@', 'asha rao@upi', 'asha@upi&am=1', 'a@b.com', 'asha@upi?x']) assert.notEqual(upiProblem(bad), '', bad);
});

test('builds the UPI link with two decimals', () => {
  assert.equal(upiLink({ upiId: 'asha@upi', name: 'Asha Rao', amountPaise: 43000 }), 'upi://pay?pa=asha@upi&pn=Asha%20Rao&am=430.00&cu=INR');
  assert.match(upiLink({ upiId: 'asha@upi', name: 'A', amountPaise: 5 }), /&am=0\.05&/);
  assert.match(upiLink({ upiId: 'asha@upi', name: 'A & B=C', amountPaise: 12050 }), /pn=A%20%26%20B%3DC&am=120\.50&/);
});

// A small QR reader, written from the QR standard and not from the library, so it
// checks the library's work. It assumes a clean picture and handles sizes 1 to 9 at level M.
const BLOCKS = [null, [16], [28], [44], [32, 32], [43, 43], [27, 27, 27, 27], [31, 31, 31, 31], [38, 38, 39, 39], [36, 36, 36, 37, 37]];
const MASKS = [
  (r, c) => (r + c) % 2, (r) => r % 2, (r, c) => c % 3, (r, c) => (r + c) % 3,
  (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2, (r, c) => ((r * c) % 2) + ((r * c) % 3),
  (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2, (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2,
];
function readQr(squares) {
  const size = squares.length;
  const version = (size - 17) / 4;
  const format = [0, 1, 2, 3, 4].map((c) => Number(squares[8][c])).map((bit, i) => bit ^ [1, 0, 1, 0, 1][i]);
  assert.deepEqual(format.slice(0, 2), [0, 0], 'level M');
  const mask = MASKS[format[2] * 4 + format[3] * 2 + format[4]];
  const middle = { 2: 18, 3: 22, 4: 26, 5: 30, 6: 34, 7: 22, 8: 24, 9: 26 }[version];
  const centres = version === 1 ? [] : version < 7 ? [6, middle] : [6, middle, size - 7];
  const isFixed = (r, c) => (r < 9 && c < 9) || (r < 9 && c >= size - 8) || (r >= size - 8 && c < 9) || r === 6 || c === 6
    || (version >= 7 && ((r < 6 && c >= size - 11) || (c < 6 && r >= size - 11)))
    || centres.some((y) => centres.some((x) => Math.abs(r - y) <= 2 && Math.abs(c - x) <= 2
      && !((y === 6 && x === 6) || (y === 6 && x === size - 7) || (y === size - 7 && x === 6))));
  const bits = [];
  let up = true;
  for (let right = size - 1; right > 0; right -= 2) {
    if (right === 6) right = 5;
    for (let i = 0; i < size; i += 1) {
      const r = up ? size - 1 - i : i;
      for (const c of [right, right - 1]) if (!isFixed(r, c)) bits.push(Number(squares[r][c]) ^ Number(mask(r, c) === 0));
    }
    up = !up;
  }
  const byte = (from, list = bits) => parseInt(list.slice(from, from + 8).join(''), 2);
  const blocks = BLOCKS[version].map(() => []);
  let next = 0;
  for (let i = 0; i < Math.max(...BLOCKS[version]); i += 1) {
    blocks.forEach((block, b) => { if (i < BLOCKS[version][b]) block.push(byte((next++) * 8)); });
  }
  const data = blocks.flat().flatMap((value) => [...value.toString(2).padStart(8, '0')].map(Number));
  assert.equal(parseInt(data.slice(0, 4).join(''), 2), 4, 'byte mode');
  return Array.from({ length: byte(4, data) }, (_, i) => String.fromCharCode(byte(12 + i * 8, data))).join('');
}

test('the QR code reads back as the same link', () => {
  const sizes = new Set();
  for (const text of ['hi', ...['A', 'Asha Rao', 'Venkatanarasimharaju Krishnamurthy', 'अ'.repeat(8)].flatMap((name) =>
    [5, 43000, 99999999999].map((amountPaise) => upiLink({ upiId: 'asha.rao@okbank', name, amountPaise })))]) {
    const squares = qrSquares(text);
    sizes.add(squares.length);
    assert.equal(readQr(squares), text);
  }
  assert.ok(sizes.size >= 4, 'several sizes were tried');
});
