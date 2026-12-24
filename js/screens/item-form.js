// Adds a saved item, or edits one when the address has an id.
import { getItem, listItems, saveItem, deleteItem } from '../db.js';
import { h, pageHeader, field, categorySelect, showProblems, runOnce, showToast } from '../ui.js';
import { backTo } from '../router.js';
import { findSameItem } from '../logic/items.js';
import { parseRupees, paiseToInput, amountProblem } from '../logic/money.js';

export async function itemFormScreen({ id }) {
  const [item, items] = await Promise.all([id ? getItem(id) : null, listItems()]);
  if (id && !item) return null;

  const name = field({
    label: 'Name',
    input: h('input', { name: 'name', type: 'text', maxlength: '60', autocomplete: 'off', autocapitalize: 'sentences', value: item?.name, 'data-focus': !item }),
  });
  const price = field({
    label: 'Price in rupees',
    hint: item && 'Old entries keep the price they were saved with.',
    input: h('input', { class: 'amount-input', name: 'price', type: 'text', inputmode: 'decimal', autocomplete: 'off', placeholder: '0', maxlength: '16', value: item && paiseToInput(item.pricePaise) }),
  });
  const category = field({ label: 'Category', input: categorySelect(item?.category) });

  async function save() {
    const values = {
      name: name.input.value.trim().replace(/\s+/g, ' '),
      pricePaise: parseRupees(price.input.value),
      category: category.input.value,
    };
    const nameProblem = !values.name ? 'Enter a name.'
      : findSameItem(items, values.name, id) ? 'You already have an item with this name.' : '';
    if (!showProblems([[name, nameProblem], [price, amountProblem(values.pricePaise)]])) return;
    const undo = await saveItem({ id, ...values });
    backTo('/items');
    showToast(item ? 'Item changed' : `Saved ${values.name}`, undo);
  }

  async function remove() {
    const undo = await deleteItem(id);
    backTo('/items');
    showToast(`Deleted ${item.name}`, undo);
  }

  const saveButton = h('button', { class: 'main-button', type: 'submit' }, item ? 'Save changes' : 'Save item');
  const form = h('form', {
    class: 'panel stack',
    novalidate: true,
    onsubmit: (event) => { event.preventDefault(); runOnce(saveButton, save); },
  }, name.element, price.element, category.element, saveButton);

  const deleteButton = item && h('button', {
    class: 'plain-button wide', type: 'button', onclick: () => runOnce(deleteButton, remove),
  }, 'Delete item');

  return h('div', { class: 'screen' },
    pageHeader({
      title: item ? 'Edit item' : 'New item',
      help: item ? 'Changes only affect new entries.' : 'It stays saved until you delete it.',
      parent: '/items',
    }),
    form, deleteButton);
}
