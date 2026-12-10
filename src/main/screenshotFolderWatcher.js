'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { isScreenshotFile } = require('../core/screenshotRules');

// Watches the Windows Screenshots folder for new images. Fires at most once per
// file name, ignores deleted files and files whose mtime is older than maxAgeMs
// (an old picture moved in). If the folder is missing, deleted, or the watch fails,
// it checks for the folder every pollMs and starts watching once it exists; a
// screenshot that landed in the meantime (the one that created the folder) still counts.
function watchScreenshotFolder({ folder, onShot, pollMs = 5000, maxAgeMs = 10000 }) {
  const seen = new Set();
  let watcher = null;
  let pollTimer = null;
  let stopped = false;

  function check(name) {
    if (!name || seen.has(name) || !isScreenshotFile(name)) return;
    const full = path.join(folder, name);
    fs.stat(full, (err, st) => {
      if (stopped || err || !st.isFile() || seen.has(name)) return;
      if (Date.now() - st.mtimeMs > maxAgeMs) return;
      seen.add(name);
      onShot(full);
    });
  }

  function startWatching({ catchUp = false } = {}) {
    try {
      watcher = fs.watch(folder, { persistent: false }, (_event, name) => {
        // On Windows, deleting the watched folder raises no 'error': it floods
        // 'rename' events for the folder itself (a busy loop that pins a core and
        // keeps the deleted folder in use). Let go of it and wait for it to return.
        if (!fs.existsSync(folder)) {
          closeWatcher();
          schedulePoll();
          return;
        }
        check(name && String(name));
      });
      watcher.on('error', () => {
        closeWatcher();
        schedulePoll();
      });
      if (catchUp) fs.readdirSync(folder).forEach((name) => check(name));
    } catch {
      closeWatcher();
      watcher = null;
      schedulePoll();
    }
  }

  function closeWatcher() {
    if (watcher) {
      try { watcher.close(); } catch { /* already closed */ }
      watcher = null;
    }
  }

  function schedulePoll() {
    if (stopped || pollTimer) return;
    pollTimer = setTimeout(() => {
      pollTimer = null;
      if (stopped) return;
      if (fs.existsSync(folder)) startWatching({ catchUp: true });
      else schedulePoll();
    }, pollMs);
    pollTimer.unref?.();
  }

  if (fs.existsSync(folder)) startWatching();
  else schedulePoll();

  return function stop() {
    stopped = true;
    closeWatcher();
    if (pollTimer) clearTimeout(pollTimer);
    pollTimer = null;
  };
}

module.exports = { watchScreenshotFolder };
