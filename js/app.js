// Starts the app and decides which screen belongs to which address.
import { startRouter, refresh } from './router.js';
import { h, fitAmounts, hideToast } from './ui.js';
import { homeScreen } from './screens/home.js';
import { friendsScreen } from './screens/friends.js';
import { friendScreen } from './screens/friend.js';
import { friendFormScreen } from './screens/friend-form.js';
import { entryFormScreen } from './screens/entry-form.js';
import { expenseScreen } from './screens/expense.js';
import { splitScreen } from './screens/split.js';
import { settleListScreen, settleScreen, remindListScreen, remindScreen } from './screens/settle.js';
import { qrScreen } from './screens/qr.js';
import { historyScreen } from './screens/history.js';
import { spendingScreen } from './screens/spending.js';
import { balanceListScreen } from './screens/balance-list.js';
import { itemsScreen } from './screens/items.js';
import { itemFormScreen } from './screens/item-form.js';
import { backupScreen } from './screens/backup.js';
import { settingsScreen, installScreen } from './screens/settings.js';
import { notFoundScreen } from './screens/simple.js';
import { listEntries } from './db.js';
import { askToKeepData } from './device.js';
import { startOffline } from './offline.js';

// ":id" matches any one part of the address and is handed to the screen.
// `form` marks screens with typing in them, which must not be redrawn by surprise.
const ROUTES = [
  { path: '/', screen: homeScreen },
  { path: '/friends', screen: friendsScreen },
  { path: '/friends/new', screen: friendFormScreen, form: true },
  { path: '/friend/:id', screen: friendScreen },
  { path: '/friend/:id/edit', screen: friendFormScreen, form: true },
  { path: '/friend/:id/add/:type', screen: entryFormScreen, form: true },
  { path: '/entry/:entryId', screen: entryFormScreen, form: true },
  { path: '/items', screen: itemsScreen },
  { path: '/items/new', screen: itemFormScreen, form: true },
  { path: '/item/:id', screen: itemFormScreen, form: true },
  { path: '/expense', screen: () => expenseScreen(), form: true },
  { path: '/split', screen: splitScreen, form: true },
  { path: '/settle', screen: settleListScreen },
  { path: '/settle/:id', screen: settleScreen, form: true },
  { path: '/remind', screen: remindListScreen },
  { path: '/remind/:id', screen: remindScreen, form: true },
  { path: '/qr/:id', screen: qrScreen, form: true },
  { path: '/history', screen: historyScreen },
  { path: '/spending', screen: spendingScreen },
  { path: '/get', screen: () => balanceListScreen('get') },
  { path: '/owe', screen: () => balanceListScreen('owe') },
  { path: '/backup', screen: backupScreen, form: true },
  { path: '/settings', screen: settingsScreen },
  { path: '/install', screen: installScreen },
];

function findRoute(path) {
  const parts = path.split('/');
  for (const route of ROUTES) {
    const wanted = route.path.split('/');
    if (wanted.length !== parts.length) continue;
    const params = {};
    const matches = wanted.every((part, i) => {
      if (!part.startsWith(':')) return part === parts[i];
      params[part.slice(1)] = parts[i];
      return parts[i] !== '';
    });
    if (matches) return { route, params };
  }
  return { route: { screen: notFoundScreen }, params: {} };
}

function errorScreen() {
  return h('div', { class: 'screen' },
    h('h1', { class: 'page-title', tabindex: '-1' }, "Couldn't open your data"),
    h('p', { class: 'page-help' }, 'Your entries have not been deleted.'),
    h('section', { class: 'panel stack' },
      h('p', {}, 'Close other tabs of this app and try again. Private browsing windows can also block storage.'),
      h('button', { class: 'plain-button', type: 'button', onclick: () => location.reload() }, 'Try again')));
}

const main = document.getElementById('app');
let latest = 0;
let formOpen = false;

async function show(path, { direction, scrollY }) {
  const turn = ++latest;
  const { route, params } = findRoute(path);
  document.querySelector('dialog')?.close();
  // Not when only redrawing, or a message such as Undo would vanish at once.
  if (route.form && direction !== 'none') hideToast();

  let screen;
  try {
    screen = await route.screen(params) ?? notFoundScreen();
  } catch (error) {
    console.error(error);
    screen = errorScreen();
  }
  // A newer screen was asked for while this one was loading.
  if (turn !== latest) return;

  formOpen = Boolean(route.form);
  if (direction !== 'none') screen.classList.add(`enter-${direction}`);
  main.replaceChildren(screen);
  fitAmounts(main);
  window.scrollTo(0, scrollY);

  const title = screen.querySelector('h1');
  document.title = path === '/' ? 'Hostel Ledger' : `${title.textContent} · Hostel Ledger`;
  // Tells screen readers that a new screen opened.
  if (direction !== 'none') (screen.querySelector('[data-focus]') ?? title).focus({ preventScroll: true });
}

window.addEventListener('resize', () => fitAmounts(main));

// An installed app can stay open for days. Redraw on return so the month is right.
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && !formOpen && !document.querySelector('dialog')) refresh();
});

// Wait for the font (one second at most) so amounts are measured at the right width.
await Promise.race([
  Promise.all([document.fonts.load('700 56px "Anek Latin"', '₹0'), document.fonts.load('400 16px "Anek Latin"')]).catch(() => {}),
  new Promise((resolve) => { setTimeout(resolve, 1000); }),
]);
startRouter(show);
startOffline();
// Once there is something to lose, ask the browser to keep it.
listEntries().then((entries) => { if (entries.length > 0) askToKeepData(); }, () => {});
