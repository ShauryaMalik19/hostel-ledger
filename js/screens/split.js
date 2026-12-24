// Split a bill: the total, who shared it, who paid, and how much each person's share is.
import { listFriends, listEntries, saveSplit } from '../db.js';
import { h, pageHeader, mainAction, emptyMessage, field, categorySelect, showProblems, runOnce, showToast, toggle } from '../ui.js';
import { icon } from '../icons.js';
import { backTo } from '../router.js';
import { searchFriends, shortName } from '../logic/search.js';
import { makeCustomLine } from '../logic/items.js';
import { formatPaise, parseRupees, amountProblem } from '../logic/money.js';
import { ME, equalShares, sharesTotal, splitEntries } from '../logic/split.js';
import { today } from '../logic/dates.js';

const FRIENDS_SHOWN = 6;

const panel = (title, ...children) => h('section', { class: 'panel stack-small', 'aria-label': title }, h('h2', { class: 'panel-title' }, title), ...children);

export async function splitScreen() {
  const [friends, entries] = await Promise.all([listFriends(), listEntries()]);
  const header = pageHeader({ title: 'Split a bill', help: 'Enter the total, then choose who shared it.', parent: '/' });

  if (friends.length === 0) {
    return h('div', { class: 'screen has-action' }, header,
      h('section', { class: 'panel list-panel' }, emptyMessage('No friends yet', 'Add a friend first, then come back here.')),
      mainAction('Add friend', '#/friends/new', 'plus'));
  }

  const ordered = searchFriends(friends, entries, '', today()); // recent and frequent first
  const nameOf = (id) => (id === ME ? 'Me' : friends.find((one) => one.id === id).name);
  const shortOf = (id) => shortName(friends.find((one) => one.id === id), friends);

  let includeMe = true;
  const picked = new Set(); // friend ids
  let paidBy = ME;
  let custom = false;
  const typed = new Map(); // id -> the custom amount as typed

  // I come first, then friends in the order they were picked.
  const people = () => [...(includeMe ? [ME] : []), ...picked];

  // ---- The bill ----

  const total = field({
    label: 'Total in rupees',
    input: h('input', { class: 'amount-input', name: 'total', type: 'text', inputmode: 'decimal', autocomplete: 'off', placeholder: '0', maxlength: '16' }),
  });
  const note = field({
    label: 'What was it for? (optional)',
    input: h('input', { name: 'note', type: 'text', maxlength: '200', autocomplete: 'off' }),
  });
  const category = field({ label: 'Category', input: categorySelect() });
  total.input.addEventListener('input', () => drawShares());

  // ---- Who shared it ----

  const peopleError = h('p', { class: 'field-error', role: 'alert' });
  const peopleList = h('div', { class: 'choices' });
  const searchBox = h('input', {
    class: 'search-input', type: 'search', 'aria-label': 'Search friends', placeholder: 'Search friends', autocomplete: 'off', oninput: () => drawPeople(),
  });

  function drawPeople() {
    const query = searchBox.value.trim();
    const shown = query
      ? searchFriends(friends, entries, query, today()).slice(0, FRIENDS_SHOWN)
      : ordered.filter((one, i) => i < FRIENDS_SHOWN || picked.has(one.id));
    peopleList.replaceChildren(
      ...(query ? [] : [toggle('Me', includeMe, () => { includeMe = !includeMe; changed(ME); }, ME)]),
      ...shown.map((one) => toggle(one.name, picked.has(one.id), () => {
        if (!picked.delete(one.id)) picked.add(one.id);
        searchBox.value = '';
        changed(one.id);
      }, one.id)),
      ...(query && shown.length === 0 ? [h('p', { class: 'row-note' }, 'No friend matches that.')] : []));
  }

  function changed(id) {
    if (paidBy !== ME && !picked.has(paidBy)) paidBy = ME;
    peopleError.textContent = '';
    drawPeople();
    drawPayers();
    drawShareRows();
    // The buttons were redrawn, so put the keyboard focus back on the same one.
    peopleList.querySelector(`[data-id="${id}"]`)?.focus({ preventScroll: true });
  }

  // ---- Who paid ----

  const payerList = h('div', { class: 'choices' });

  function drawPayers() {
    payerList.replaceChildren(...[ME, ...picked].map((id) => toggle(nameOf(id), paidBy === id, () => {
      paidBy = id;
      drawPayers();
      drawShares();
      payerList.querySelector(`[data-id="${id}"]`).focus({ preventScroll: true });
    }, id)));
  }

  // ---- Shares ----

  const modeList = h('div', { class: 'choices' });
  const shareRows = h('ul', { class: 'rows' });
  const summary = h('p', { class: 'preview', 'aria-live': 'polite' });
  const shareError = h('p', { class: 'field-error', role: 'alert' });

  function drawModes() {
    modeList.replaceChildren(...[['Equal', false], ['Custom', true]].map(([label, value]) => toggle(label, custom === value, () => {
      custom = value;
      drawModes();
      drawShareRows();
      modeList.querySelector(`[data-id="${label}"]`).focus({ preventScroll: true });
    }, label)));
  }

  // An empty custom amount counts as zero. A mistyped one gives null.
  const readTyped = (id) => ((typed.get(id) ?? '').trim() === '' ? 0 : parseRupees(typed.get(id)));

  function readShares() {
    const totalPaise = parseRupees(total.input.value) ?? 0;
    const ids = people();
    if (ids.length === 0) return [];
    return custom ? ids.map((id) => ({ id, amountPaise: readTyped(id) })) : equalShares(totalPaise, ids);
  }

  function drawShareRows() {
    shareRows.replaceChildren(...people().map((id) => h('li', { class: 'row share' },
      h('span', { class: 'row-main row-name' }, nameOf(id)),
      custom
        ? h('input', {
          class: 'share-input', type: 'text', inputmode: 'decimal', autocomplete: 'off', placeholder: '0', maxlength: '16',
          'aria-label': `Share for ${nameOf(id)} in rupees`, value: typed.get(id),
          oninput: (event) => { typed.set(id, event.target.value); drawShares(); },
        })
        : h('span', { class: 'money money-row' }))));
    drawShares();
  }

  // Says what is wrong with the shares, or '' if they can be saved.
  function sharesProblem(totalPaise, shares) {
    if (custom) {
      const wrong = shares.find((share) => share.amountPaise === null);
      if (wrong) return `Check the amount for ${nameOf(wrong.id)}.`;
      const left = totalPaise - sharesTotal(shares);
      if (left > 0) return `${formatPaise(left)} left to share.`;
      if (left < 0) return `${formatPaise(-left)} more than the total.`;
    } else if (shares.some((share) => share.amountPaise === 0)) return 'The total is too small for this many people.';
    if (splitEntries(paidBy, shares).length > 0) return '';
    if (paidBy === ME) return 'Only you have a share, so there is nothing to save.';
    return `${nameOf(paidBy)} paid and you have no share, so there is nothing to save.`;
  }

  function drawShares() {
    const totalPaise = parseRupees(total.input.value) ?? 0;
    const shares = readShares();
    if (!custom) shareRows.querySelectorAll('.money').forEach((cell, i) => { cell.textContent = formatPaise(shares[i].amountPaise); });
    const ready = totalPaise > 0 && picked.size > 0;
    const problem = ready ? sharesProblem(totalPaise, shares) : '';
    const result = ready && !problem ? splitEntries(paidBy, shares) : [];
    shareError.textContent = '';
    summary.textContent = problem
      || (result.length > 0 && paidBy !== ME ? `Only your share is saved, as money you owe ${shortOf(paidBy)}.` : '');
    const sum = formatPaise(sharesTotal(result));
    mainLabel.textContent = result.length === 0 ? 'Add split'
      : paidBy !== ME ? `Add ${sum} you owe ${shortOf(paidBy)}`
        : `Add ${sum} to ${result.length === 1 ? shortOf(result[0].friendId) : `${result.length} friends`}`;
  }

  // ---- Saving ----

  async function save() {
    const totalPaise = parseRupees(total.input.value);
    if (!showProblems([[total, amountProblem(totalPaise)]])) return;
    if (picked.size === 0) {
      peopleError.textContent = 'Pick at least one friend.';
      peopleError.scrollIntoView({ block: 'center' });
      return;
    }
    const shares = readShares();
    const problem = sharesProblem(totalPaise, shares);
    if (problem) {
      summary.textContent = '';
      shareError.textContent = problem;
      shareError.scrollIntoView({ block: 'center' });
      return;
    }
    const text = note.input.value.trim();
    const result = splitEntries(paidBy, shares);
    const undo = await saveSplit(
      { totalPaise, paidBy, includeMe, shares, date: today(), note: text, category: category.input.value },
      result.map((entry) => ({
        ...entry,
        lines: [makeCustomLine({ name: text || 'Split bill', pricePaise: entry.amountPaise, category: category.input.value })],
      })));
    backTo('/');
    const sum = formatPaise(sharesTotal(result));
    showToast(paidBy !== ME ? `Added ${sum} you owe ${shortOf(paidBy)}`
      : `Added ${sum} to ${result.length === 1 ? shortOf(result[0].friendId) : `${result.length} friends`}`, undo);
  }

  const mainLabel = h('span', { class: 'main-label' });
  const mainButton = h('button', { class: 'main-button', type: 'button', onclick: () => runOnce(mainButton, save) }, mainLabel);

  drawPeople();
  drawPayers();
  drawModes();
  drawShareRows();

  return h('div', { class: 'screen has-action' }, header,
    h('section', { class: 'panel stack', 'aria-label': 'The bill' }, total.element, note.element, category.element),
    panel('Who shared it?',
      friends.length > FRIENDS_SHOWN && h('div', { class: 'search search-inside' }, icon('search', 22), searchBox),
      peopleList, peopleError),
    panel('Who paid?', payerList),
    panel('Shares', modeList, shareRows, summary, shareError),
    h('div', { class: 'action-bar' }, mainButton));
}
