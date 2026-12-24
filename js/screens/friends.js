import { listFriends, listEntries } from '../db.js';
import { h, pageHeader, mainAction, emptyMessage, friendRow } from '../ui.js';
import { icon } from '../icons.js';
import { balancesByFriend } from '../logic/balances.js';
import { searchFriends } from '../logic/search.js';
import { today } from '../logic/dates.js';

// Kept while you open a friend and come back.
let query = '';

export async function friendsScreen() {
  const [friends, entries] = await Promise.all([listFriends(), listEntries()]);
  const balances = balancesByFriend(entries);
  const panel = h('section', { class: 'panel list-panel', 'aria-label': 'Friends' });

  function draw() {
    const found = searchFriends(friends, entries, query, today());
    panel.replaceChildren(found.length > 0
      ? h('ul', { class: 'rows' }, found.map((friend) => friendRow(friend, balances.get(friend.id) ?? 0)))
      : friends.length > 0
        ? emptyMessage('No match', 'Try a nickname, initials or part of the name.')
        : emptyMessage('No friends yet', 'Add the first person you share costs with.'));
  }

  const search = h('input', {
    class: 'search-input',
    type: 'search',
    'aria-label': 'Search friends',
    placeholder: 'Name, nickname or initials',
    autocomplete: 'off',
    autocorrect: 'off',
    spellcheck: 'false',
    oninput: () => { query = search.value; draw(); },
  });
  if (friends.length === 0) query = '';
  search.value = query;
  draw();

  return h('div', { class: 'screen has-action' },
    pageHeader({ title: 'Friends', help: 'Tap a friend to see or add entries.', parent: '/' }),
    friends.length > 0 && h('div', { class: 'search' }, icon('search', 22), search),
    panel,
    mainAction('Add friend', '#/friends/new', 'plus'));
}
