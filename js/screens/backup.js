// Save a copy of all data, bring one back, or export a spreadsheet.
import { readAllData, replaceAllData, getSetting, saveSetting } from '../db.js';
import { h, pageHeader, runOnce, showToast } from '../ui.js';
import { refresh } from '../router.js';
import { giveFile, isDataKept, askToKeepData } from '../device.js';
import { makeBackup, readBackup } from '../logic/backup.js';
import { makeCsv } from '../logic/csv.js';
import { balancesByFriend, totals } from '../logic/balances.js';
import { formatPaise } from '../logic/money.js';
import { friendlyDate, today, toDateText } from '../logic/dates.js';

const MAX_BYTES = 20 * 1024 * 1024;

const dayOf = (time) => friendlyDate(toDateText(new Date(time)));
const count = (list, one, many) => `${list.length} ${list.length === 1 ? one : many}`;

// One side of the comparison shown before replacing data.
function summary(title, data) {
  const { getPaise, owePaise } = totals(balancesByFriend(data.entries));
  return h('div', { class: 'compare' },
    h('h3', { class: 'row-name' }, title),
    h('p', { class: 'row-note' }, [count(data.friends, 'friend', 'friends'), count(data.entries, 'entry', 'entries'), count(data.items, 'item', 'items')].join(', ')),
    h('p', { class: 'row-note' }, `You'll get ${formatPaise(getPaise)}, you owe ${formatPaise(owePaise)}`));
}

export async function backupScreen() {
  const [data, lastBackupAt, kept] = await Promise.all([readAllData(), getSetting('lastBackupAt'), isDataKept()]);

  // ---- Save ----

  const saveButton = h('button', {
    class: 'main-button',
    type: 'button',
    onclick: () => runOnce(saveButton, async () => {
      const time = new Date().toISOString();
      if (!await giveFile(`hostel-ledger-backup-${today()}.json`, 'application/json', makeBackup(await readAllData(), time))) return;
      await saveSetting('lastBackupAt', time);
      showToast('Backup file made');
      refresh();
    }),
  }, 'Save a backup');

  const csvButton = h('button', {
    class: 'plain-button wide',
    type: 'button',
    onclick: () => runOnce(csvButton, async () => {
      const now = await readAllData();
      if (await giveFile(`hostel-ledger-${today()}.csv`, 'text/csv', makeCsv(now.entries, now.friends))) showToast('Spreadsheet file made');
    }),
  }, 'Export to CSV');

  // ---- Restore ----

  const restore = h('div', { class: 'stack' });

  // Phones often don't know what a .json file is, so any file can be picked. It is checked anyway.
  const picker = h('input', { type: 'file', class: 'file-input', 'aria-label': 'Choose a backup file', onchange: () => openFile(picker.files[0]) });
  const chooseButton = h('button', { class: 'plain-button wide', type: 'button', onclick: () => { picker.value = ''; picker.click(); } }, 'Choose a backup file');

  function drawChoose(problem = '') {
    restore.replaceChildren(
      h('p', { class: 'row-note' }, 'You see what is inside before anything changes.'),
      chooseButton, picker,
      h('p', { class: 'field-error', role: 'alert' }, problem));
  }

  async function openFile(file) {
    if (!file) return;
    let result;
    try {
      result = file.size > MAX_BYTES ? { problem: "This file is too big to be a backup." } : readBackup(await file.text());
    } catch {
      result = { problem: "This file couldn't be opened." };
    }
    if (result.problem) drawChoose(`${result.problem} Nothing was changed.`);
    else drawPreview(result);
  }

  function drawPreview({ savedAt, data: incoming }) {
    const replaceButton = h('button', {
      class: 'plain-button',
      type: 'button',
      onclick: () => runOnce(replaceButton, async () => {
        const undoData = await replaceAllData(incoming);
        await saveSetting('lastBackupAt', savedAt);
        showToast('Backup restored', async () => {
          await undoData();
          await saveSetting('lastBackupAt', lastBackupAt);
        });
        refresh();
      }),
    }, 'Replace my data');
    restore.replaceChildren(
      h('div', {}, summary(`In the backup, made ${dayOf(savedAt).replace(/^(Today|Yesterday)/, (word) => word.toLowerCase())}`, incoming), summary('On this device now', data)),
      h('p', {}, 'Everything on this device will be replaced by the backup. They are not joined together.'),
      h('div', { class: 'dialog-buttons' },
        h('button', { class: 'plain-button', type: 'button', onclick: () => { drawChoose(); chooseButton.focus(); } }, 'Cancel'), replaceButton));
    restore.querySelector('button').focus();
  }
  drawChoose();

  // ---- Browser storage ----

  const keepText = h('p', { class: 'row-note', role: 'status' }, kept
    ? 'Your browser has agreed to keep this data, even when space runs low.'
    : 'Your browser may clear this data when space runs low. Installing the app and saving backups keeps you safe.');
  const keepButton = !kept && h('button', {
    class: 'plain-button wide',
    type: 'button',
    onclick: () => runOnce(keepButton, async () => {
      if (await askToKeepData()) refresh();
      else keepText.textContent = 'Your browser said no for now. Install the app, use it for a few days, then try again.';
    }),
  }, 'Ask to keep my data');

  return h('div', { class: 'screen' },
    pageHeader({ title: 'Backup', help: 'Your data is only on this device, so keep a copy.', parent: '/' }),
    h('section', { class: 'panel stack', 'aria-labelledby': 'save-title' },
      h('h2', { class: 'panel-title', id: 'save-title' }, 'Save a copy'),
      h('p', { class: 'row-note' }, `${lastBackupAt ? `Last backup: ${dayOf(lastBackupAt)}.` : 'No backup yet.'} Keep the file private: it has your friends' names and numbers. Your UPI ID is left out.`),
      saveButton),
    h('section', { class: 'panel stack', 'aria-labelledby': 'restore-title' }, h('h2', { class: 'panel-title', id: 'restore-title' }, 'Bring back a copy'), restore),
    h('section', { class: 'panel stack', 'aria-labelledby': 'csv-title' },
      h('h2', { class: 'panel-title', id: 'csv-title' }, 'Spreadsheet'),
      h('p', { class: 'row-note' }, 'All entries for Excel or Google Sheets. It can\'t be brought back into the app.'), csvButton),
    h('section', { class: 'panel stack', 'aria-labelledby': 'keep-title' }, h('h2', { class: 'panel-title', id: 'keep-title' }, 'Storage'), keepText, keepButton));
}
