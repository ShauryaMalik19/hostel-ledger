// Starts the service worker (sw.js), which keeps a copy of the app for offline use.
// When a new version has been downloaded, offers to switch to it.
import { showUpdate } from './ui.js';

// Not on localhost: while building the app, an old copy would hide every change.
// Use http://127.0.0.1:8000 to try the offline version on the same computer.
export async function startOffline() {
  if (!('serviceWorker' in navigator) || location.hostname === 'localhost') return;
  try {
    // On the very first visit there is no old version, so nothing needs a reload.
    const hadOldVersion = Boolean(navigator.serviceWorker.controller);
    const registration = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });

    const offer = () => {
      if (registration.waiting && hadOldVersion) showUpdate(() => registration.waiting?.postMessage('switch'));
    };
    offer();
    registration.addEventListener('updatefound', () => {
      registration.installing?.addEventListener('statechange', offer);
    });
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadOldVersion) location.reload(); });

    // An installed app can stay open for days, so look again when it comes back.
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) registration.update().catch(() => {}); // offline is fine
    });
  } catch (error) {
    console.error(error);
  }
}
