// Adds a friend, or edits one when the address has an id.
import { getFriend, listFriends, listEntries, saveFriend, deleteFriend } from '../db.js';
import { h, pageHeader, field, showProblems, runOnce, showToast, ask } from '../ui.js';
import { backTo } from '../router.js';
import { balanceOf } from '../logic/balances.js';
import { formatPaise } from '../logic/money.js';
import { normalise } from '../logic/search.js';

const tidy = (text) => text.trim().replace(/\s+/g, ' ');

function phoneProblem(phone) {
  if (!phone) return '';
  const digits = phone.replace(/\D/g, '').length;
  return /^\+?[\d\s()-]+$/.test(phone) && digits >= 10 && digits <= 15
    ? '' : 'Enter a full phone number, or leave this empty.';
}

function deleteWarning(friend, balance, count) {
  const entries = count === 1 ? '1 entry' : `${count} entries`;
  const owed = balance > 0 ? `${friend.name} still owes you ${formatPaise(balance)}. `
    : balance < 0 ? `You still owe ${friend.name} ${formatPaise(-balance)}. ` : '';
  return `${owed}This also removes ${entries} from all your totals.`;
}

export async function friendFormScreen({ id }) {
  const [friend, friends, allEntries] = await Promise.all([id ? getFriend(id) : null, listFriends(), listEntries()]);
  if (id && !friend) return null;

  const name = field({
    label: 'Name',
    input: h('input', { name: 'name', type: 'text', maxlength: '60', autocomplete: 'off', autocapitalize: 'words', value: friend?.name, 'data-focus': !friend }),
  });
  const nickname = field({
    label: 'Nickname (optional)',
    input: h('input', { name: 'nickname', type: 'text', maxlength: '30', autocomplete: 'off', value: friend?.nickname }),
  });
  const phone = field({
    label: 'Phone number (optional)',
    hint: 'Used for WhatsApp reminders. It stays on this device.',
    input: h('input', { name: 'phone', type: 'tel', maxlength: '20', autocomplete: 'off', value: friend?.phone }),
  });

  function nameProblem(values) {
    if (!values.name) return 'Enter a name.';
    const twin = friends.some((other) => other.id !== id
      && normalise(other.name) === normalise(values.name)
      && normalise(other.nickname) === normalise(values.nickname));
    return twin ? 'You already have this friend. Add a surname or nickname to tell them apart.' : '';
  }

  async function save() {
    const values = { name: tidy(name.input.value), nickname: tidy(nickname.input.value), phone: tidy(phone.input.value) };
    if (!showProblems([[name, nameProblem(values)], [phone, phoneProblem(values.phone)]])) return;
    const { after } = await saveFriend({ id, ...values });
    // From "new", land on the friend's page, with Back leading to the list.
    backTo(`/friend/${after.id}`);
  }

  async function remove() {
    const entries = allEntries.filter((entry) => entry.friendId === id);
    if (entries.length > 0 && !await ask({
      title: `Delete ${friend.name}?`,
      text: deleteWarning(friend, balanceOf(entries), entries.length),
      confirm: 'Delete',
    })) return;
    const undo = await deleteFriend(id);
    backTo('/friends');
    showToast(`Deleted ${friend.name}`, undo);
  }

  const saveButton = h('button', { class: 'main-button', type: 'submit' }, friend ? 'Save changes' : 'Save friend');
  const form = h('form', {
    class: 'panel stack',
    novalidate: true,
    onsubmit: (event) => { event.preventDefault(); runOnce(saveButton, save); },
  }, name.element, nickname.element, phone.element, saveButton);

  const deleteButton = friend && h('button', {
    class: 'plain-button wide', type: 'button', onclick: () => runOnce(deleteButton, remove),
  }, 'Delete friend');

  return h('div', { class: 'screen' },
    pageHeader({
      title: friend ? 'Edit friend' : 'New friend',
      help: friend ? 'Changes show up everywhere.' : 'You only need to add each friend once.',
      parent: friend ? `/friend/${id}` : '/friends',
    }),
    form, deleteButton);
}
