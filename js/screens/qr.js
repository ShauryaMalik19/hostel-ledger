// Shows a QR code that a friend can scan with any UPI app to pay me.
import { getFriend, listEntries, getSetting, saveSetting } from '../db.js';
import { h, pageHeader, field, showProblems, runOnce } from '../ui.js';
import { balanceOf } from '../logic/balances.js';
import { formatPaise, parseRupees, paiseToInput, amountProblem } from '../logic/money.js';
import { upiProblem, upiLink, qrSquares } from '../logic/upi.js';

const SVG = 'http://www.w3.org/2000/svg';
const EDGE = 4; // the empty border that scanners need

function qrPicture(text, label) {
  const rows = qrSquares(text);
  const size = rows.length + EDGE * 2;
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', `0 0 ${size} ${size}`);
  svg.setAttribute('class', 'qr');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', label);
  svg.setAttribute('shape-rendering', 'crispEdges');
  const path = document.createElementNS(SVG, 'path');
  path.setAttribute('d', rows.flatMap((row, y) => row.map((dark, x) => (dark ? `M${x + EDGE} ${y + EDGE}h1v1h-1z` : ''))).join(''));
  svg.append(path);
  return svg;
}

export async function qrScreen({ id }) {
  const [friend, all, saved] = await Promise.all([getFriend(id), listEntries(), getSetting('upi')]);
  if (!friend) return null;
  let mine = saved; // { upiId, name }
  const balance = balanceOf(all.filter((entry) => entry.friendId === id));
  const content = h('div', { class: 'stack-panels' });

  function drawForm() {
    const upiId = field({
      label: 'Your UPI ID',
      hint: 'Saved only on this device. It is never put in a backup.',
      input: h('input', {
        name: 'upi', type: 'text', inputmode: 'email', maxlength: '130', placeholder: 'name@bank', autocomplete: 'off',
        autocapitalize: 'none', autocorrect: 'off', spellcheck: 'false', value: mine?.upiId,
      }),
    });
    const name = field({
      label: 'Your name',
      hint: 'Your friend sees this in their UPI app.',
      input: h('input', { name: 'payee', type: 'text', maxlength: '50', autocomplete: 'off', autocapitalize: 'words', value: mine?.name }),
    });
    const button = h('button', { class: 'main-button', type: 'submit' }, 'Save and show QR code');
    content.replaceChildren(h('form', {
      class: 'panel stack',
      novalidate: true,
      onsubmit: (event) => {
        event.preventDefault();
        runOnce(button, async () => {
          const values = { upiId: upiId.input.value.trim(), name: name.input.value.trim().replace(/\s+/g, ' ') };
          if (!showProblems([[upiId, upiProblem(values.upiId)], [name, values.name ? '' : 'Enter your name.']])) return;
          await saveSetting('upi', values);
          mine = values;
          drawCode();
          window.scrollTo(0, 0);
        });
      },
    }, upiId.element, name.element, button));
  }

  function drawCode() {
    const amount = field({
      label: 'Amount in rupees',
      input: h('input', {
        class: 'amount-input', name: 'amount', type: 'text', inputmode: 'decimal', autocomplete: 'off', placeholder: '0', maxlength: '16',
        value: balance > 0 && paiseToInput(balance),
      }),
    });
    const picture = h('div', { class: 'qr-box' });
    const caption = h('p', { class: 'qr-caption', 'aria-live': 'polite' });
    const draw = () => {
      const paise = parseRupees(amount.input.value);
      const problem = amountProblem(paise);
      picture.replaceChildren(problem ? '' : qrPicture(upiLink({ ...mine, amountPaise: paise }), `UPI QR code for ${formatPaise(paise)}`));
      picture.hidden = Boolean(problem);
      caption.textContent = problem || `${formatPaise(paise)} to ${mine.upiId}`;
    };
    amount.input.addEventListener('input', draw);
    draw();
    content.replaceChildren(
      h('section', { class: 'panel stack', 'aria-label': 'QR code' }, picture, caption, amount.element),
      h('section', { class: 'panel stack', 'aria-label': 'After paying' },
        h('p', { class: 'row-note' }, "This app can't see payments. When the money reaches you, save it in Settle up."),
        h('a', { class: 'plain-button wide', href: `#/settle/${id}` }, 'Go to Settle up'),
        h('button', { class: 'plain-button wide', type: 'button', onclick: drawForm }, 'Change my UPI ID')));
  }

  if (mine) drawCode(); else drawForm();
  return h('div', { class: 'screen' },
    pageHeader({ title: 'UPI QR code', help: `For ${friend.name} to scan with any UPI app.`, parent: `/settle/${id}` }),
    content);
}
