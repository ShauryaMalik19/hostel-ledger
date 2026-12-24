// Small building blocks shared by the screens.
import { icon } from './icons.js';
import { formatPaise } from './logic/money.js';
import { CATEGORIES, entryText } from './logic/items.js';
import { ENTRY_TYPES } from './logic/balances.js';
import { friendlyDate } from './logic/dates.js';
import { back, refresh } from './router.js';

// Makes an HTML element: h('a', { href: '#/' }, 'Home').
// Text is always added as plain text, so a name like "<b>Dev</b>" can't become HTML.
export function h(tag, props = {}, ...children) {
  const element = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;
    if (key.startsWith('on')) element.addEventListener(key.slice(2), value);
    else element.setAttribute(key, value === true ? '' : value);
  }
  element.append(...children.flat().filter((child) => child !== null && child !== undefined && child !== false));
  return element;
}

// ---- Screen parts ----

export function pageHeader({ title, help, parent, action }) {
  return h('header', { class: 'page-header' },
    h('div', { class: 'page-bar' },
      h('button', { class: 'icon-only', type: 'button', 'aria-label': 'Back', onclick: () => back(parent) }, icon('back', 26)),
      action),
    h('h1', { class: 'page-title', tabindex: '-1' }, title),
    h('p', { class: 'page-help' }, help));
}

// The yellow button fixed near the bottom.
export function mainAction(label, href, iconName) {
  return h('div', { class: 'action-bar' },
    h('a', { class: 'main-button', href }, iconName && icon(iconName, 24), label));
}

export function emptyMessage(title, text) {
  return h('div', { class: 'empty' }, h('p', { class: 'empty-title' }, title), h('p', {}, text));
}

const lastShown = new Map();

// An amount of money. Give it a key and it moves slightly when its value changes.
export function money(paise, { tone, size = 'row', key } = {}) {
  const changed = key && lastShown.has(key) && lastShown.get(key) !== paise;
  if (key) lastShown.set(key, paise);
  const classes = ['money', `money-${size}`, tone && `tone-${tone}`, changed && 'money-changed'];
  return h('span', { class: classes.filter(Boolean).join(' ') }, formatPaise(Math.abs(paise)));
}

// The words and colour that go with a balance.
export function describeBalance(paise) {
  if (paise > 0) return { words: 'owes you', tone: 'get' };
  if (paise < 0) return { words: 'you owe', tone: 'owe' };
  return { words: 'settled', tone: null };
}

// One entry. Give it the friend too when the list has entries of several friends.
export function entryRow(entry, friend) {
  const type = ENTRY_TYPES[entry.type].label;
  const day = friendlyDate(entry.date);
  const text = entryText(entry);
  return h('li', {},
    h('a', { class: 'row', href: `#/entry/${entry.id}` },
      h('span', { class: 'row-main' },
        h('span', { class: 'row-name' }, friend ? friend.name : type),
        h('span', { class: 'row-note' }, friend ? `${type} · ${day}` : day),
        text && h('span', { class: 'row-note' }, text)),
      h('span', { class: 'row-side' }, money(entry.amountPaise))));
}

export function friendRow(friend, balance, href = `#/friend/${friend.id}`) {
  const { words, tone } = describeBalance(balance);
  return h('li', {},
    h('a', { class: 'row', href },
      h('span', { class: 'row-main' },
        h('span', { class: 'row-name' }, friend.name),
        friend.nickname && h('span', { class: 'row-note' }, friend.nickname)),
      h('span', { class: 'row-side' },
        balance !== 0 && money(balance, { tone }),
        h('span', { class: 'row-note' }, words))));
}

// Makes large amounts smaller until they fit their space.
export function fitAmounts(root = document) {
  for (const element of root.querySelectorAll('.money-large, .money-medium')) {
    element.style.fontSize = '';
    let size = parseFloat(getComputedStyle(element).fontSize);
    while (size > 14 && element.scrollWidth > element.clientWidth) {
      size -= 1;
      element.style.fontSize = `${size}px`;
    }
  }
}

// ---- Forms ----

// A label, its input and a place for an error message.
export function field({ label, input, hint }) {
  const id = `field-${input.getAttribute('name')}`;
  const error = h('p', { class: 'field-error', id: `${id}-error`, role: 'alert' });
  input.id = id;
  input.setAttribute('aria-describedby', `${error.id}${hint ? ` ${id}-hint` : ''}`);
  const setError = (message) => {
    error.textContent = message;
    input.setAttribute('aria-invalid', message ? 'true' : 'false');
  };
  input.addEventListener('input', () => setError(''));
  return {
    input,
    setError,
    element: h('div', { class: 'field' },
      h('label', { for: id }, label), input,
      hint && h('p', { class: 'field-hint', id: `${id}-hint` }, hint), error),
  };
}

// A button that stays pressed. The tick shows it too, so it isn't only a colour.
export function toggle(label, on, onclick, id) {
  return h('button', { class: 'plain-button choice', type: 'button', 'aria-pressed': String(on), 'data-id': id, onclick }, on && icon('check', 18), label);
}

export function categorySelect(selected = 'Food') {
  return h('select', { name: 'category' }, CATEGORIES.map((name) =>
    h('option', { value: name, selected: name === selected }, name)));
}

// Shows each problem next to its field. Returns true if there were none.
export function showProblems(problems) {
  const found = problems.filter(([, message]) => message);
  for (const [target, message] of found) target.setError(message);
  found[0]?.[0].input.focus();
  return found.length === 0;
}

// Runs a save or delete once, even on a double tap, and says so if it fails.
export async function runOnce(button, work) {
  if (button.disabled) return;
  button.disabled = true;
  try {
    await work();
  } catch (error) {
    console.error(error);
    showToast("That didn't save. Nothing was changed, so please try again.");
  } finally {
    button.disabled = false;
  }
}

// ---- Messages ----

const toastBox = document.getElementById('toast');
let toastTimer;

export function hideToast() {
  clearTimeout(toastTimer);
  toastBox.replaceChildren();
}

// A short message near the bottom. `undo` adds an Undo button.
export function showToast(message, undo) {
  hideToast();
  const button = undo && h('button', {
    class: 'toast-undo',
    type: 'button',
    onclick: () => runOnce(button, async () => {
      await undo();
      showToast('Undone');
      refresh();
    }),
  }, 'Undo');
  toastBox.append(h('div', { class: 'toast' }, h('span', { class: 'toast-text' }, message), button));
  toastTimer = setTimeout(hideToast, undo ? 7000 : 4000);
}

// Shown when a new version of the app is ready. It waits for a tap, because switching reloads the app.
export function showUpdate(onupdate) {
  hideToast();
  toastBox.append(h('div', { class: 'toast' }, h('span', { class: 'toast-text' }, 'A new version is ready'),
    h('button', { class: 'toast-undo', type: 'button', onclick: onupdate }, 'Update')));
}

// Asks a yes or no question. Resolves to true only if they confirm.
export function ask({ title, text, confirm }) {
  return new Promise((resolve) => {
    const dialog = h('dialog', { class: 'dialog', 'aria-labelledby': 'dialog-title' },
      h('h2', { id: 'dialog-title' }, title),
      h('p', {}, text),
      h('form', { method: 'dialog', class: 'dialog-buttons' },
        h('button', { class: 'plain-button', value: 'no' }, 'Cancel'),
        h('button', { class: 'plain-button', value: 'yes' }, confirm)));
    dialog.addEventListener('close', () => {
      dialog.remove();
      resolve(dialog.returnValue === 'yes');
    });
    document.body.append(dialog);
    dialog.showModal();
  });
}
