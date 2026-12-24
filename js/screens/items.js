import { listItems, pinItem } from '../db.js';
import { h, pageHeader, mainAction, emptyMessage, money, runOnce } from '../ui.js';
import { icon } from '../icons.js';
import { sortItems } from '../logic/items.js';

export async function itemsScreen() {
  let items = await listItems();
  const panel = h('section', { class: 'panel list-panel', 'aria-label': 'Saved items' });

  function itemRow(item) {
    const pin = h('button', {
      class: 'icon-only pin',
      type: 'button',
      'data-item': item.id,
      'aria-label': `Pin ${item.name}`,
      'aria-pressed': String(item.pinned),
      onclick: () => runOnce(pin, async () => {
        await pinItem(item.id, !item.pinned);
        items = await listItems();
        draw();
        // The list was redrawn, so put the keyboard focus back on the same item.
        panel.querySelector(`[data-item="${item.id}"]`).focus({ preventScroll: true });
      }),
    }, icon('pin', 22));
    return h('li', { class: 'item' },
      h('a', { class: 'row', href: `#/item/${item.id}` },
        h('span', { class: 'row-main' },
          h('span', { class: 'row-name' }, item.name),
          h('span', { class: 'row-note' }, item.category)),
        h('span', { class: 'row-side' }, money(item.pricePaise))),
      pin);
  }

  const group = (title, list) => [
    h('h2', { class: 'group-title' }, title),
    h('ul', { class: 'rows' }, list.map(itemRow)),
  ];

  function draw() {
    const sorted = sortItems(items);
    const pinned = sorted.filter((item) => item.pinned);
    const others = sorted.filter((item) => !item.pinned);
    if (items.length === 0) {
      panel.replaceChildren(emptyMessage('No saved items', 'Add things you buy often, like Maggi or an auto ride.'));
    } else if (pinned.length === 0) {
      panel.replaceChildren(h('ul', { class: 'rows' }, others.map(itemRow)));
    } else {
      panel.replaceChildren(...group('Pinned', pinned), ...(others.length > 0 ? group('Others', others) : []));
    }
  }

  draw();
  return h('div', { class: 'screen has-action' },
    pageHeader({ title: 'Items', help: 'Tap an item to change it. Pin favourites to the top.', parent: '/' }),
    panel,
    mainAction('Add item', '#/items/new', 'plus'));
}
