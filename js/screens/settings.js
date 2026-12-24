// Settings, and how to install the app on each kind of device.
import { h, pageHeader, toggle } from '../ui.js';
import { deviceKind, isInstalled } from '../device.js';

const THEMES = [['dark', 'Dark'], ['light', 'Light'], ['phone', 'Same as phone']];

const GUIDES = {
  iphone: ['iPhone', [
    'Open this page in Safari.',
    'Tap the Share button, the square with an arrow pointing up.',
    'Scroll down and tap Add to Home Screen.',
    'Tap Add.',
  ], 'The installed app starts empty, because iPhone keeps its data apart from Safari. Already added entries in Safari? Save a backup there, then bring it back in the installed app.'],
  android: ['Android', [
    'Open this page in Chrome.',
    'Tap the three dots at the top right.',
    'Tap Install app or Add to Home screen.',
    'Tap Install.',
  ], 'Your entries in Chrome are there in the installed app too.'],
  computer: ['Computer', [
    'Open this page in Chrome or Edge.',
    'Click the install icon at the right end of the address bar.',
    'Click Install.',
  ], 'To use it on your phone, open this page there. Each device keeps its own data.'],
};

// A row of buttons where one is always chosen.
function chooser(options, chosen, onpick) {
  const box = h('div', { class: 'choices' });
  const draw = (now) => box.replaceChildren(...options.map(([value, label]) => toggle(label, value === now, () => {
    onpick(value);
    draw(value);
    box.querySelector(`[data-id="${value}"]`).focus({ preventScroll: true });
  }, value)));
  draw(chosen);
  return box;
}

export async function settingsScreen() {
  return h('div', { class: 'screen' },
    pageHeader({ title: 'Settings', help: 'These stay on this device.', parent: '/' }),
    h('section', { class: 'panel stack-small', 'aria-labelledby': 'theme-title' },
      h('h2', { class: 'panel-title', id: 'theme-title' }, 'Theme'),
      chooser(THEMES, window.theme.get(), window.theme.set)),
    h('section', { class: 'panel list-panel', 'aria-label': 'More' },
      h('ul', { class: 'rows' }, h('li', {},
        h('a', { class: 'row', href: '#/install' },
          h('span', { class: 'row-main' },
            h('span', { class: 'row-name' }, 'Install the app'),
            h('span', { class: 'row-note' }, isInstalled() ? 'Already installed on this device' : 'Open it from your home screen, even offline')))))));
}

export async function installScreen() {
  const steps = h('div', { class: 'stack-small', 'aria-live': 'polite' });
  const draw = (kind) => {
    const [, list, note] = GUIDES[kind];
    steps.replaceChildren(h('ol', { class: 'steps' }, list.map((step) => h('li', {}, step))), h('p', { class: 'row-note' }, note));
  };
  const kind = deviceKind();
  draw(kind);
  return h('div', { class: 'screen' },
    pageHeader({ title: 'Install the app', help: isInstalled() ? 'You are using the installed app.' : 'It gets its own icon and works offline.', parent: '/settings' }),
    h('section', { class: 'panel stack-small', 'aria-label': 'Steps' },
      chooser(Object.entries(GUIDES).map(([value, [label]]) => [value, label]), kind, draw), steps));
}
