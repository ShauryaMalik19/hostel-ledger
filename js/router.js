// Changes screens. Each screen has an address after the # sign, like #/friends.
// Changing it adds to the browser's history, so the phone's back button works.

// The addresses visited so far, oldest first, and where we are in that list.
// Kept in sessionStorage so a page refresh doesn't lose it.
const saved = JSON.parse(sessionStorage.getItem('trail') ?? 'null');
let trail = saved ?? [];
let position = -1;
const scrollAt = {};
let showScreen;

export const currentPath = () => location.hash.slice(1) || '/';

function remember() {
  sessionStorage.setItem('trail', JSON.stringify(trail));
}

export function startRouter(show) {
  showScreen = show;
  history.scrollRestoration = 'manual';
  window.addEventListener('hashchange', arrive);
  arrive();
}

function arrive() {
  const from = position;
  if (from >= 0) scrollAt[from] = window.scrollY;
  if (Number.isInteger(history.state?.position)) {
    position = history.state.position; // back, forward or refresh
  } else {
    position = from + 1; // a new screen
    trail.length = position;
    history.replaceState({ position }, '');
  }
  trail[position] = currentPath();
  remember();
  const direction = from < 0 ? 'none' : position < from ? 'back' : 'forward';
  showScreen(currentPath(), { direction, scrollY: direction === 'back' ? scrollAt[position] ?? 0 : 0 });
}

// Shows another screen in place of this one, so Back skips this one.
function replace(path) {
  history.replaceState({ position }, '', `#${path}`);
  trail[position] = path;
  remember();
  showScreen(path, { direction: 'back', scrollY: 0 });
}

// Goes back to a screen we came through. If we never did, shows it here instead.
export function backTo(path) {
  const index = trail.lastIndexOf(path, position - 1);
  if (position > 0 && index >= 0) history.go(index - position);
  else replace(path);
}

// The back arrow: the previous screen, or `parent` if the app was opened here.
export function back(parent) {
  if (position > 0) history.back();
  else replace(parent);
}

// Draws the current screen again after its data changed.
export function refresh() {
  showScreen(currentPath(), { direction: 'none', scrollY: window.scrollY });
}
