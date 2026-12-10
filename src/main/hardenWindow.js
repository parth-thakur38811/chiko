'use strict';

const RELOADS_PER_MINUTE = 3;

// Locks a window's page down to what Chiko needs: it never navigates or opens windows,
// and a crashed page reloads (but not in a loop if it keeps crashing).
function hardenWindow(win, { now = () => Date.now() } = {}) {
  const wc = win.webContents;
  wc.on('will-navigate', (event) => event.preventDefault());
  wc.setWindowOpenHandler(() => ({ action: 'deny' }));
  let reloads = [];
  wc.on('render-process-gone', () => {
    const t = now();
    reloads = reloads.filter((at) => t - at < 60000);
    if (reloads.length >= RELOADS_PER_MINUTE || win.isDestroyed()) return;
    reloads.push(t);
    wc.reload();
  });
}

module.exports = { hardenWindow };
