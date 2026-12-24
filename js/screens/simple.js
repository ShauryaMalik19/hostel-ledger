// Shown when an address leads nowhere.
import { h, pageHeader, emptyMessage } from '../ui.js';

export function notFoundScreen() {
  return h('div', { class: 'screen' },
    pageHeader({ title: 'Not found', help: 'This may have been deleted.', parent: '/' }),
    h('section', { class: 'panel list-panel' },
      emptyMessage('Nothing here', 'Use the back arrow to return.')));
}
