// Add expense: type it in one line, or pick a friend and tap items.
// Also edits an old entry that was made here, when it is given one.
import { listFriends, listEntries, listItems, saveEntryAndItem, deleteEntry } from '../db.js';
import { h, pageHeader, mainAction, emptyMessage, money, field, categorySelect, showProblems, runOnce, showToast } from '../ui.js';
import { icon } from '../icons.js';
import { back, backTo } from '../router.js';
import { ENTRY_TYPES } from '../logic/balances.js';
import { searchFriends, shortName } from '../logic/search.js';
import {
  sortItems, newItemProblem, makeLine, makeCustomLine, linesTotal, describeLines, findLastExpense, repeatLines, MAX_QUANTITY,
} from '../logic/items.js';
import { formatPaise, parseRupees, paiseToInput, amountProblem } from '../logic/money.js';
import { readQuick } from '../logic/quick.js';
import { today } from '../logic/dates.js';

const FRIENDS_SHOWN = 6;

const errorLine = () => h('p', { class: 'field-error', role: 'alert' });

function choices(list, labelOf, onpick) {
  return h('div', { class: 'choices' }, list.map((one) =>
    h('button', { class: 'plain-button choice', type: 'button', onclick: () => onpick(one) }, labelOf(one))));
}

export async function expenseScreen({ entry = null } = {}) {
  const [friends, entries, savedItems] = await Promise.all([listFriends(), listEntries(), listItems()]);

  if (friends.length === 0) {
    return h('div', { class: 'screen has-action' },
      pageHeader({ title: 'Add expense', help: 'Record something you paid for.', parent: '/' }),
      h('section', { class: 'panel list-panel' }, emptyMessage('No friends yet', 'Add a friend first, then come back here.')),
      mainAction('Add friend', '#/friends/new', 'plus'));
  }

  const nameOf = (one) => shortName(one, friends);
  let friend = entry ? friends.find((one) => one.id === entry.friendId) : null;
  if (entry && !friend) return null;

  // ---- The yellow button ----

  const mainLabel = h('span', { class: 'main-label' });
  const mainButton = h('button', { class: 'main-button', type: 'button', onclick: () => runOnce(mainButton, save) }, mainLabel);

  function drawButton() {
    const { who, totalPaise } = quickInput.input.value.trim() ? quickResult() : { who: friend, totalPaise: linesTotal(readLines()) };
    mainLabel.textContent = [
      entry ? 'Save' : 'Add', totalPaise > 0 && formatPaise(totalPaise), who && `${entry ? 'for' : 'to'} ${nameOf(who)}`,
    ].filter(Boolean).join(' ');
  }

  // ---- Which friend ----

  const friendPanel = h('section', { class: 'panel stack-small', 'aria-label': 'Friend' });
  const friendError = errorLine();
  const friendList = h('div');
  const friendSearch = h('div', { class: 'search search-inside' }, icon('search', 22),
    h('input', {
      class: 'search-input', type: 'search', 'aria-label': 'Search friends', placeholder: 'Search friends', autocomplete: 'off',
      oninput: drawFriendList,
    }));
  const searchBox = friendSearch.querySelector('input');

  function drawFriendList() {
    const found = searchFriends(friends, entries, searchBox.value, today()).slice(0, FRIENDS_SHOWN);
    friendList.replaceChildren(found.length > 0
      ? choices(found, (one) => one.name, (one) => {
        pickFriend(one);
        friendPanel.querySelector('button').focus({ preventScroll: true });
      })
      : h('p', { class: 'row-note' }, 'No friend matches that.'));
  }

  function pickFriend(one) {
    friend = one;
    friendError.textContent = '';
    searchBox.value = '';
    if (friend) {
      friendPanel.replaceChildren(h('div', { class: 'picked' },
        h('span', { class: 'row-name' }, friend.name),
        !entry && h('button', {
          class: 'text-button',
          type: 'button',
          'aria-label': `Change friend, now ${friend.name}`,
          onclick: () => {
            pickFriend(null);
            friendList.querySelector('button').focus({ preventScroll: true });
          },
        }, 'Change')));
    } else {
      drawFriendList();
      friendPanel.replaceChildren(
        h('h2', { class: 'panel-title' }, 'Who for?'),
        ...(friends.length > FRIENDS_SHOWN ? [friendSearch] : []),
        friendList, friendError);
    }
    drawButton();
  }

  // ---- Which items ----

  let things = []; // the rows to tap: saved items, plus old lines that are being edited or repeated
  const counts = new Map(); // item id -> how many
  const itemRows = h('ul', { class: 'rows' });
  const itemError = errorLine();

  function itemRow(thing) {
    const count = h('span', { class: 'count' });
    const less = h('button', {
      class: 'icon-only less',
      type: 'button',
      'aria-label': `One less ${thing.name}`,
      onclick: () => change(-1),
    }, icon('minus', 22));
    const more = h('button', { class: 'row', type: 'button', onclick: () => change(1) },
      h('span', { class: 'row-main' },
        h('span', { class: 'row-name' }, thing.name),
        h('span', { class: 'row-note' }, formatPaise(thing.pricePaise))),
      count);
    function draw() {
      const quantity = counts.get(thing.id) ?? 0;
      count.replaceChildren(quantity > 0 ? `× ${quantity}` : icon('plus', 22));
      count.classList.toggle('count-on', quantity > 0);
      more.setAttribute('aria-label', `Add ${thing.name}, ${formatPaise(thing.pricePaise)}${quantity > 0 ? `, ${quantity} added` : ''}`);
      less.hidden = quantity === 0;
    }
    function change(step) {
      counts.set(thing.id, Math.min(MAX_QUANTITY, Math.max(0, (counts.get(thing.id) ?? 0) + step)));
      itemError.textContent = '';
      draw();
      if (less.hidden && step < 0) more.focus({ preventScroll: true });
      drawButton();
    }
    draw();
    return h('li', { class: 'item' }, more, less);
  }

  // ---- Custom amount ----

  const amount = field({
    label: 'Amount in rupees',
    input: h('input', { class: 'amount-input', name: 'amount', type: 'text', inputmode: 'decimal', autocomplete: 'off', placeholder: '0', maxlength: '16' }),
  });
  const customNote = field({
    label: 'Note (optional)',
    input: h('input', { name: 'custom-note', type: 'text', maxlength: '200', autocomplete: 'off' }),
  });
  const category = field({ label: 'Category', input: categorySelect('Other') });
  const keep = h('input', { type: 'checkbox', name: 'keep' });
  const customBox = h('div', { class: 'stack custom', oninput: drawCustom }, amount.element, customNote.element, category.element,
    h('label', { class: 'check' }, keep, 'Save to Items for next time'));
  const customToggle = h('button', {
    class: 'text-button',
    type: 'button',
    onclick: () => {
      openCustom(customBox.hidden);
      if (!customBox.hidden) amount.input.focus();
      drawButton();
    },
  });

  function openCustom(open, line) {
    customBox.hidden = !open;
    customToggle.textContent = open ? 'Remove custom' : 'Custom amount';
    amount.input.value = line ? paiseToInput(line.pricePaise) : '';
    customNote.input.value = line?.name ?? '';
    category.input.value = line?.category ?? 'Other';
    keep.checked = false;
    amount.setError('');
    drawCustom();
  }

  function drawCustom() {
    customNote.element.querySelector('label').textContent = keep.checked ? 'Note (used as the item name)' : 'Note (optional)';
    customNote.setError('');
    itemError.textContent = '';
    drawButton();
  }

  const readCustom = () => ({ name: customNote.input.value.trim(), pricePaise: parseRupees(amount.input.value), category: category.input.value });

  function readLines() {
    const lines = things.filter((thing) => counts.get(thing.id) > 0).map((thing) => makeLine(thing, counts.get(thing.id)));
    const custom = readCustom();
    if (!customBox.hidden && custom.pricePaise > 0) lines.push(makeCustomLine(custom));
    return lines;
  }

  // Shows these lines as already tapped. Their own prices are used, not the saved items' prices.
  function fillLines(lines) {
    const old = lines.filter((line) => line.itemId);
    const deleted = old.filter((line) => !savedItems.some((item) => item.id === line.itemId));
    things = [
      ...deleted.map((line) => ({ ...line, id: line.itemId })),
      ...sortItems(savedItems).map((item) => ({ ...item, ...old.find((line) => line.itemId === item.id) })),
    ];
    counts.clear();
    for (const line of old) counts.set(line.itemId, line.quantity);
    itemRows.replaceChildren(...things.map(itemRow));
    const custom = lines.find((line) => !line.itemId);
    openCustom(Boolean(custom) || things.length === 0, custom);
  }

  const itemPanel = h('section', { class: 'panel list-panel', 'aria-labelledby': 'what-title' },
    h('div', { class: 'title-bar' }, h('h2', { class: 'panel-title', id: 'what-title' }, 'What for?'), customToggle),
    itemError, customBox, itemRows);

  // ---- Quick text ----

  let chosen = {};
  const quickInput = field({
    label: 'Type it in one line',
    input: h('input', {
      name: 'quick', type: 'text', maxlength: '200', placeholder: 'ka maggi 2', autocomplete: 'off', autocapitalize: 'none',
      autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'done', oninput: drawQuick,
    }),
  });
  const quickPreview = h('div', { class: 'quick-preview', 'aria-live': 'polite' });

  function quickResult() {
    const result = readQuick(quickInput.input.value, friends, savedItems, chosen);
    return { ...result, who: result.friend, totalPaise: result.line ? linesTotal([result.line]) : 0 };
  }

  // While something is typed here, its preview takes the place of the panels below.
  function drawQuick() {
    const typed = quickInput.input.value.trim() !== '';
    for (const part of [friendPanel, itemPanel, repeatButton]) if (part) part.hidden = typed;
    quickPreview.hidden = !typed;
    drawButton();
    if (!typed) return;
    const { friends: people, friend: who, items, line, problem, totalPaise } = quickResult();
    const pick = (change) => {
      chosen = { ...chosen, ...change };
      drawQuick();
      quickInput.input.focus({ preventScroll: true });
    };
    quickPreview.replaceChildren(...[
      who && h('p', { class: 'row-name' }, who.name),
      !who && people.length > 1 && h('p', { class: 'row-name' }, 'Which friend?'),
      !who && people.length > 1 && choices(people.slice(0, FRIENDS_SHOWN), (one) => one.name, (one) => pick({ friendId: one.id })),
      !who && people.length > FRIENDS_SHOWN && h('p', { class: 'row-note' }, 'More friends match. Type more of the name.'),
      line && h('div', { class: 'picked' },
        h('span', { class: 'row-main' },
          h('span', { class: 'row-name' }, describeLines([line])),
          line.quantity > 1 && h('span', { class: 'row-note' }, `${formatPaise(line.pricePaise)} each`)),
        money(totalPaise)),
      !line && items.length > 1 && h('p', { class: 'row-name' }, 'Which item?'),
      !line && items.length > 1 && choices(items, (one) => one.name, (one) => pick({ itemId: one.id })),
      problem && h('p', { class: 'row-note' }, problem),
    ].filter(Boolean));
  }

  // ---- Repeat last ----

  const last = entry ? null : findLastExpense(entries, friends);
  const lastLines = last && repeatLines(last, savedItems);
  const repeatButton = last && h('button', {
    class: 'row repeat',
    type: 'button',
    onclick: () => {
      fillLines(lastLines);
      pickFriend(friends.find((one) => one.id === last.friendId));
    },
  },
  h('span', { class: 'row-main' },
    h('span', { class: 'row-name' }, 'Repeat last'),
    h('span', { class: 'row-note one-line' }, `${nameOf(friends.find((one) => one.id === last.friendId))}: ${describeLines(lastLines)}`)),
  money(linesTotal(lastLines)));

  // ---- Extra fields when editing ----

  const typeField = entry && field({
    label: 'What happened',
    input: h('select', { name: 'type' }, ['i_paid', 'they_paid'].map((type) =>
      h('option', { value: type, selected: type === entry.type }, ENTRY_TYPES[type].label))),
  });
  const date = entry && field({
    label: 'Date',
    input: h('input', { name: 'date', type: 'date', max: today(), value: entry.date }),
  });

  // ---- Saving ----

  async function save() {
    if (quickInput.input.value.trim()) {
      const { who, line } = quickResult();
      if (!who || !line) {
        quickInput.input.focus();
        return;
      }
      await store(who, [line], null);
      return;
    }

    const lines = readLines();
    const custom = readCustom();
    const customUsed = !customBox.hidden && Boolean(amount.input.value.trim() || custom.name || keep.checked);
    friendError.textContent = friend ? '' : 'Pick a friend.';
    itemError.textContent = lines.length > 0 || customUsed ? '' : 'Tap an item or add a custom amount.';
    if (!friend) {
      friendPanel.scrollIntoView({ block: 'center' });
      return;
    }
    if (itemError.textContent) {
      itemError.scrollIntoView({ block: 'center' });
      return;
    }
    const day = date?.input.value;
    const dateProblem = !entry ? '' : !day ? 'Choose a date.' : day > today() ? 'Choose today or an earlier date.' : '';
    if (!showProblems([
      ...(customUsed ? [
        [amount, amountProblem(custom.pricePaise)],
        [customNote, keep.checked ? newItemProblem(savedItems, custom.name) : ''],
      ] : []),
      ...(date ? [[date, dateProblem]] : []),
    ])) return;
    await store(friend, lines, customUsed && keep.checked ? { ...custom, name: custom.name.replace(/\s+/g, ' ') } : null);
  }

  async function store(who, lines, item) {
    const amountPaise = linesTotal(lines);
    const undo = await saveEntryAndItem({
      id: entry?.id,
      friendId: who.id,
      type: typeField?.input.value ?? 'i_paid',
      amountPaise,
      date: date?.input.value ?? today(),
      note: entry?.note ?? '',
      lines,
    }, item);
    if (entry) back(`/friend/${who.id}`);
    else backTo('/');
    const message = entry ? 'Entry changed' : `Added ${formatPaise(amountPaise)} to ${nameOf(who)}`;
    showToast(item ? `${message}, item saved` : message, undo);
  }

  const deleteButton = entry && h('button', {
    class: 'plain-button wide',
    type: 'button',
    onclick: () => runOnce(deleteButton, async () => {
      const undo = await deleteEntry(entry.id);
      back(`/friend/${entry.friendId}`);
      showToast('Entry deleted', undo);
    }),
  }, 'Delete entry');

  // ---- Put it together ----

  const quickPanel = !entry && h('form', {
    class: 'panel quick',
    novalidate: true,
    onsubmit: (event) => { event.preventDefault(); runOnce(mainButton, save); },
  }, quickInput.element, quickPreview, repeatButton);

  fillLines(entry?.lines ?? []);
  pickFriend(friend);
  drawQuick();

  return h('div', { class: 'screen has-action' },
    pageHeader({
      title: entry ? 'Edit entry' : 'Add expense',
      help: entry?.splitId ? "Part of a split. Changing it doesn't change the other shares."
        : entry ? 'Items already in this entry keep their old price.' : 'Type it, or pick a friend and tap items.',
      parent: entry ? `/friend/${entry.friendId}` : '/',
    }),
    quickPanel, friendPanel, itemPanel,
    entry && h('section', { class: 'panel stack', 'aria-label': 'Details' }, typeField.element, date.element),
    deleteButton,
    h('div', { class: 'action-bar' }, mainButton));
}
