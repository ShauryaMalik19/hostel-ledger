// Dark, light or same as phone.
//
// This runs before the page is drawn, so a light screen never flashes dark first.
// IndexedDB is too slow for that, so this one choice is kept in localStorage.
(() => {
  const PAGE = { dark: '#0D0F12', light: '#F1F2F4' }; // same as --page in tokens.css
  const phone = matchMedia('(prefers-color-scheme: light)');

  function read() {
    try {
      const saved = localStorage.getItem('hostel-ledger-theme');
      return ['dark', 'light', 'phone'].includes(saved) ? saved : 'dark';
    } catch {
      return 'dark';
    }
  }

  function apply() {
    const choice = read();
    const theme = choice === 'phone' ? (phone.matches ? 'light' : 'dark') : choice;
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]').content = PAGE[theme];
  }

  window.theme = {
    get: read,
    set(choice) {
      try { localStorage.setItem('hostel-ledger-theme', choice); } catch { /* storage is blocked */ }
      apply();
    },
  };
  phone.addEventListener('change', apply);
  apply();
})();
