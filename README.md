# Hostel Ledger

A phone app that keeps track of what hostel friends owe me and what I owe them. It works offline and needs no account.

**Live app:** https://shauryamalik19.github.io/hostel-ledger/

| Home | Add expense | History | Light theme |
|---|---|---|---|
| ![Home screen with totals and menu](docs/home.jpg) | ![Adding two Maggi and a cold drink](docs/add-expense.jpg) | ![List of all entries](docs/history.jpg) | ![Friends list in the light theme](docs/friends-light.jpg) |

All names and amounts in the screenshots are made up.

## Features

- Add an expense in a few taps, or type it in one line, like `ka maggi 2`
- Saved items with prices, repeat last, and undo
- Split a bill equally or by custom amounts, down to the last paisa
- Settle up in full or in part
- Reminder messages for WhatsApp, which I always send myself
- A UPI QR code with the amount filled in. The app never handles the payment
- History with search and filters, and spending by category
- Backup and restore, and CSV export for Excel or Google Sheets
- Dark and light themes
- Installs on iPhone, Android and computers, and works offline

## Privacy

There is no server. Everything stays in the browser on my device, and the app sends nothing by itself. My UPI ID is left out of backups. A backup file does contain friends' names and numbers, so it should be kept private.

## How it works

Plain HTML, CSS and JavaScript, with no framework and no build step.

| Part | Where |
|---|---|
| Screens | `js/screens/` |
| Rules for money, splits, search and backups | `js/logic/` |
| Saving data (IndexedDB) | `js/db.js` |
| Offline use and updates | `sw.js`, `js/offline.js` |
| Colours and sizes | `css/tokens.css`, explained in `DESIGN.md` |

Balances are never stored. They are worked out from the entries each time, so they can't go out of step. Money is counted in whole paise, which avoids rounding errors.

## Run it

Needs Python. In this folder:

```
python -m http.server 8000 --bind 127.0.0.1
```

Then open `http://localhost:8000`. Offline mode is off at that address, so changes show right away. To try offline mode, open `http://127.0.0.1:8000`.

The tests need Node.js 22 or newer:

```
node --test
```

## Release a new version

```
node tools/release.mjs
node --test
```

The first command gives `sw.js` a new version number. Then upload the changed files. Installed apps notice the new version and show an Update button. Entries are kept.

## What I learned

- Storing money as whole paise, because `0.1 + 0.2` is not exactly `0.3` in JavaScript
- Working out balances from entries, instead of saving a total that can go wrong
- Using IndexedDB, and changing its structure later without losing data
- How a service worker makes a website open offline, and how to update it safely
- Checking a file completely before letting it replace any data
- Showing names and notes as plain text, so nobody can sneak code in through them

## Credits

- Font: [Anek Latin](https://github.com/EkType/Anek) (SIL Open Font License)
- Icons: [Lucide](https://lucide.dev) (ISC License)
- QR codes: Kazuhiko Arase's QR Code Generator (MIT License), in `vendor/`
