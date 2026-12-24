import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stampedWorker } from '../tools/release.mjs';

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8').replaceAll('\r\n', '\n');

test('sw.js is up to date (if not, run: node tools/release.mjs)', () => {
  assert.ok(read('sw.js') === stampedWorker(), 'run: node tools/release.mjs');
});

test('the theme colours of theme.js match tokens.css', () => {
  const [dark, light] = [...read('css/tokens.css').matchAll(/--page: (#\w+)/g)].map((match) => match[1]);
  assert.ok(read('js/theme.js').includes(`{ dark: '${dark}', light: '${light}' }`));
});
