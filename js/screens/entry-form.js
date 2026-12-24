// Adds an entry of one type, or edits an old entry when the address has an entryId.
// Settle up uses it too, with the whole balance filled in.
import { getFriend, getEntry, listEntries, saveEntryAndItem, deleteEntry, listItems } from '../db.js';
import { h, pageHeader, field, categorySelect, showProblems, runOnce, showToast } from '../ui.js';
import { expenseScreen } from './expense.js';
import { newItemProblem } from '../logic/items.js';
import { back, backTo } from '../router.js';
import { ENTRY_TYPES, balanceOf, effectOf } from '../logic/balances.js';
import { formatPaise, parseRupees, paiseToInput, amountProblem } from '../logic/money.js';
import { today } from '../logic/dates.js';

const isPayback = (type) => type === 'they_paid_back' || type === 'i_paid_back';

// Tells the user what the balance will be after saving.
function previewText(name, before, entry) {
  const after = before + effectOf(entry);
  const result = after > 0 ? `${name} will owe you ${formatPaise(after)}.`
    : after < 0 ? `You will owe ${name} ${formatPaise(-after)}.`
      : `You and ${name} will be settled.`;
  // A payback that ends on the other side of zero was more than what was owed.
  const tooMuch = isPayback(entry.type) && after * ENTRY_TYPES[entry.type].sign > 0;
  return tooMuch ? `This is more than what was owed. ${result}` : result;
}

export async function entryFormScreen({ id, type, entryId, settle = false }) {
  const entry = entryId ? await getEntry(entryId) : null;
  if (entryId ? !entry : !Object.hasOwn(ENTRY_TYPES, type)) return null;
  // Entries made of items are edited on the same screen that made them.
  if (entry?.lines?.length) return expenseScreen({ entry });
  const friendId = entry?.friendId ?? id;
  const [friend, all, items] = await Promise.all([getFriend(friendId), listEntries(), listItems()]);
  if (!friend) return null;
  const balanceWithout = balanceOf(all.filter((other) => other.friendId === friendId && other.id !== entryId));
  const startPaise = entry?.amountPaise ?? (settle ? Math.abs(balanceWithout) : null);

  const amount = field({
    label: 'Amount in rupees',
    hint: settle && 'This is the full amount. Change it if only part was paid.',
    input: h('input', {
      class: 'amount-input', name: 'amount', type: 'text', inputmode: 'decimal', autocomplete: 'off',
      placeholder: '0', maxlength: '16', value: startPaise && paiseToInput(startPaise), 'data-focus': !entry && !settle,
    }),
  });
  const typeField = entry && field({
    label: 'What happened',
    input: h('select', { name: 'type' }, Object.entries(ENTRY_TYPES).map(([key, { label }]) =>
      h('option', { value: key, selected: key === entry.type }, label))),
  });
  const date = field({
    label: 'Date',
    input: h('input', { name: 'date', type: 'date', max: today(), value: entry?.date ?? today() }),
  });
  const note = field({
    label: 'Note (optional)',
    input: h('input', { name: 'note', type: 'text', maxlength: '200', autocomplete: 'off', value: entry?.note }),
  });
  // Paybacks have no category and can't become an item.
  const category = field({ label: 'Category', input: categorySelect(entry?.category ?? 'Other') });
  // "Save for next time" turns this one-off entry into a saved item too.
  const keep = h('input', { type: 'checkbox', name: 'keep' });
  const expenseOnly = h('div', { class: 'stack' }, category.element,
    h('label', { class: 'check' }, keep, 'Save to Items for next time'));
  const wantsItem = () => keep.checked && !expenseOnly.hidden;

  const preview = h('p', { class: 'preview', 'aria-live': 'polite' });

  const read = () => {
    const chosen = typeField ? typeField.input.value : type;
    return {
      type: chosen,
      amountPaise: parseRupees(amount.input.value),
      date: date.input.value,
      note: note.input.value.trim(),
      category: isPayback(chosen) ? null : category.input.value,
    };
  };

  function drawPreview() {
    const values = read();
    expenseOnly.hidden = isPayback(values.type);
    if (!wantsItem()) note.setError('');
    note.element.querySelector('label').textContent = wantsItem() ? 'Note (used as the item name)' : 'Note (optional)';
    preview.textContent = values.amountPaise ? previewText(friend.name, balanceWithout, values) : '';
  }

  // An edit can start from the friend's page or from History, so go back to where it started.
  const leave = () => (entry ? back(`/friend/${friendId}`) : backTo(settle ? '/settle' : `/friend/${friendId}`));

  async function save() {
    const values = read();
    const dateProblem = !values.date ? 'Choose a date.' : values.date > today() ? 'Choose today or an earlier date.' : '';
    const nameProblem = wantsItem() ? newItemProblem(items, values.note) : '';
    if (!showProblems([[amount, amountProblem(values.amountPaise)], [date, dateProblem], [note, nameProblem]])) return;

    const item = wantsItem()
      ? { name: values.note.replace(/\s+/g, ' '), pricePaise: values.amountPaise, category: values.category }
      : null;
    const undo = await saveEntryAndItem({ id: entry?.id, friendId, ...values }, item);
    leave();
    const sum = formatPaise(values.amountPaise);
    const message = entry ? 'Entry changed'
      : !settle ? `Added ${sum}`
        : type === 'they_paid_back' ? `${friend.name} paid back ${sum}` : `You paid back ${sum} to ${friend.name}`;
    showToast(item ? `${message}, item saved` : message, undo);
  }

  async function remove() {
    const undo = await deleteEntry(entry.id);
    leave();
    showToast('Entry deleted', undo);
  }

  const saveButton = h('button', { class: 'main-button', type: 'submit' }, entry ? 'Save changes' : settle ? 'Save payment' : 'Save entry');
  const form = h('form', {
    class: 'panel stack',
    novalidate: true,
    oninput: drawPreview,
    onsubmit: (event) => { event.preventDefault(); runOnce(saveButton, save); },
  }, amount.element, typeField?.element, date.element, note.element, expenseOnly, preview, saveButton);

  const deleteButton = entry && h('button', {
    class: 'plain-button wide', type: 'button', onclick: () => runOnce(deleteButton, remove),
  }, 'Delete entry');

  drawPreview();
  return h('div', { class: 'screen' },
    pageHeader({
      title: entry ? 'Edit entry' : ENTRY_TYPES[type].label,
      help: `With ${friend.name}`,
      parent: settle ? '/settle' : `/friend/${friendId}`,
    }),
    form, deleteButton,
    settle && type === 'they_paid_back' && h('a', { class: 'plain-button wide', href: `#/qr/${friendId}` }, 'Show UPI QR code'));
}
