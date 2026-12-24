// The service worker: a small script the browser runs between the app and the internet.
// It saves every file of the app, then answers from those copies, so the app opens offline.
//
// It never touches your entries. Those are in IndexedDB, so an update can't lose them.
//
// The two values below are filled in by: node tools/release.mjs
// A changed VERSION is how installed apps notice that there is an update.
const VERSION = 'b16b4dcdc19d';
const FILES = [
  './',
  'assets/fonts/anek-latin-ext.woff2',
  'assets/fonts/anek-latin.woff2',
  'assets/icons/apple-touch-icon.png',
  'assets/icons/icon-192.png',
  'assets/icons/icon-512.png',
  'assets/icons/icon-maskable-512.png',
  'assets/icons/icon.svg',
  'css/app.css',
  'css/tokens.css',
  'index.html',
  'js/app.js',
  'js/db.js',
  'js/device.js',
  'js/icons.js',
  'js/logic/backup.js',
  'js/logic/balances.js',
  'js/logic/csv.js',
  'js/logic/dates.js',
  'js/logic/history.js',
  'js/logic/items.js',
  'js/logic/money.js',
  'js/logic/quick.js',
  'js/logic/remind.js',
  'js/logic/search.js',
  'js/logic/split.js',
  'js/logic/upi.js',
  'js/offline.js',
  'js/router.js',
  'js/screens/backup.js',
  'js/screens/balance-list.js',
  'js/screens/entry-form.js',
  'js/screens/expense.js',
  'js/screens/friend-form.js',
  'js/screens/friend.js',
  'js/screens/friends.js',
  'js/screens/history.js',
  'js/screens/home.js',
  'js/screens/item-form.js',
  'js/screens/items.js',
  'js/screens/qr.js',
  'js/screens/settings.js',
  'js/screens/settle.js',
  'js/screens/simple.js',
  'js/screens/spending.js',
  'js/screens/split.js',
  'js/theme.js',
  'js/ui.js',
  'manifest.webmanifest',
  'vendor/qrcode.js',
];

const PREFIX = 'hostel-ledger-';
const CACHE = PREFIX + VERSION;

// Save the whole new version first. If one file fails, the old version stays in use.
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) =>
    cache.addAll(FILES.map((file) => new Request(file, { cache: 'reload' })))));
});

// The new version waits until the old one is closed, or until the user taps Update.
self.addEventListener('message', (event) => {
  if (event.data === 'switch') self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    // Other sites on the same address may have caches too, so only remove our own.
    await Promise.all(names.filter((name) => name.startsWith(PREFIX) && name !== CACHE).map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    // Only the app's own address opens the app, not other files such as the README.
    const isHome = request.mode === 'navigate' && new URL(request.url).pathname === new URL('./', location).pathname;
    return await cache.match(isHome ? './' : request, { ignoreSearch: true }) ?? fetch(request);
  })());
});
