// Every entry of every friend, with search and filters.
import { listFriends, listEntries } from '../db.js';
import { h, pageHeader, emptyMessage, entryRow } from '../ui.js';
import { icon } from '../icons.js';
import { filterEntries, monthsOf } from '../logic/history.js';
import { CATEGORIES } from '../logic/items.js';
import { monthLabel } from '../logic/dates.js';

const PAGE = 100; // rows drawn at a time, so a long history stays fast

export async function historyScreen() {
  const [friendList, entries] = await Promise.all([listFriends(), listEntries()]);
  const friends = new Map(friendList.map((friend) => [friend.id, friend]));

  // Kept with this place in the browser's history, so the filters are still there
  // after opening an entry and coming back, but not on a fresh visit.
  const filters = { query: '', friendId: '', category: '', month: '', ...history.state?.filters };
  let limit = PAGE;

  const panel = h('section', { class: 'panel list-panel', 'aria-label': 'Entries' });
  const count = h('p', { class: 'row-note', role: 'status' });
  const clear = h('button', {
    class: 'text-button',
    type: 'button',
    onclick: () => {
      for (const input of [search, friend, category, month]) input.value = '';
      change();
      search.focus();
    },
  }, 'Clear filters');

  const search = h('input', {
    class: 'search-input', type: 'search', 'aria-label': 'Search entries', placeholder: 'Item, note or friend', autocomplete: 'off', oninput: () => change(),
  });
  const picker = (label, all, options) => h('select', { class: 'filter', 'aria-label': label, onchange: () => change() },
    h('option', { value: '' }, all), options.map(([value, text]) => h('option', { value }, text)));
  const friend = picker('Friend', 'All friends', [...friendList].sort((a, b) => a.name.localeCompare(b.name)).map((one) => [one.id, one.name]));
  const category = picker('Category', 'All categories', CATEGORIES.map((name) => [name, name]));
  const month = picker('Month', 'All months', monthsOf(entries).map((one) => [one, monthLabel(one)]));

  function change() {
    Object.assign(filters, { query: search.value, friendId: friend.value, category: category.value, month: month.value });
    history.replaceState({ ...history.state, filters }, '');
    limit = PAGE;
    draw();
  }

  function draw() {
    const found = filterEntries(entries, friends, filters);
    count.textContent = found.length === 1 ? '1 entry' : `${found.length} entries`;
    clear.hidden = !Object.values(filters).some(Boolean);
    panel.replaceChildren(...(found.length === 0
      ? [entries.length > 0 ? emptyMessage('No match', 'Try fewer filters or another word.') : emptyMessage('No entries yet', 'Everything you add shows up here.')]
      : [h('ul', { class: 'rows' }, found.slice(0, limit).map((entry) => entryRow(entry, friends.get(entry.friendId)))),
        ...(found.length > limit ? [h('button', { class: 'plain-button wide more', type: 'button', onclick: () => { limit += PAGE; draw(); } }, 'Show more')] : [])]));
  }

  search.value = filters.query;
  friend.value = filters.friendId;
  category.value = filters.category;
  month.value = filters.month;
  draw();

  return h('div', { class: 'screen' },
    pageHeader({ title: 'History', help: 'Tap an entry to change or delete it.', parent: '/' }),
    entries.length > 0 && h('div', { class: 'stack-small' },
      h('div', { class: 'search' }, icon('search', 22), search),
      h('div', { class: 'filters' }, friend, category, month),
      h('div', { class: 'title-bar count-bar' }, count, clear)),
    panel);
}
