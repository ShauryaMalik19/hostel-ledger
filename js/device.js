// What kind of device this is, and the few things that depend on it.

export function deviceKind() {
  const agent = navigator.userAgent;
  // An iPad says it is a Mac, but a Mac has no touch screen.
  if (/iPhone|iPad|iPod/.test(agent) || (/Macintosh/.test(agent) && navigator.maxTouchPoints > 1)) return 'iphone';
  return /Android/.test(agent) ? 'android' : 'computer';
}

export function isInstalled() {
  return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
}

// Asks the browser not to clear this app's data when space runs low.
export async function askToKeepData() {
  try {
    return await navigator.storage?.persist?.() ?? false;
  } catch {
    return false;
  }
}

export async function isDataKept() {
  try {
    return await navigator.storage?.persisted?.() ?? false;
  } catch {
    return false;
  }
}

// Hands a file to the user. Returns false if they cancelled.
export async function giveFile(name, type, text) {
  const file = new File([text], name, { type });
  // An installed iPhone app can't download, so use the share sheet and "Save to Files".
  if (deviceKind() === 'iphone' && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return true;
    } catch (error) {
      if (error.name === 'AbortError') return false;
      throw error;
    }
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
  return true;
}
