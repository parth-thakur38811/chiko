'use strict';

const fs = require('node:fs');
const path = require('node:path');

const SIZES = Object.freeze({ small: 64, medium: 96, large: 128 });

const DEFAULTS = Object.freeze({
  size: 'medium',
  stayPut: false,
  hideFromCapture: true,
  startWithWindows: false,
  displayId: null,
});

// Each field is checked on its own, so one bad value doesn't reset the rest.
function sanitize(raw) {
  const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const bool = (key) => (typeof src[key] === 'boolean' ? src[key] : DEFAULTS[key]);
  return {
    size: Object.prototype.hasOwnProperty.call(SIZES, src.size) ? src.size : DEFAULTS.size,
    stayPut: bool('stayPut'),
    hideFromCapture: bool('hideFromCapture'),
    startWithWindows: bool('startWithWindows'),
    displayId: Number.isFinite(src.displayId) ? src.displayId : DEFAULTS.displayId,
  };
}

function loadSettings(filePath) {
  try {
    // Strip a byte-order mark: PowerShell and older Notepad write one, and JSON.parse
    // rejects it, which would reset every setting.
    return sanitize(JSON.parse(fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '')));
  } catch {
    return { ...DEFAULTS };
  }
}

// Write to a temp file and rename, so a crash mid-write never leaves a half file.
// Returns false instead of throwing when the file can't be written (locked, disk full):
// a throw in the main process would raise Electron's blocking error box.
function saveSettings(filePath, settings) {
  const tmp = filePath + '.tmp';
  try {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(tmp, JSON.stringify(sanitize(settings), null, 2));
    fs.renameSync(tmp, filePath);
    return true;
  } catch {
    try { fs.unlinkSync(tmp); } catch { /* never written */ }
    return false;
  }
}

module.exports = { SIZES, DEFAULTS, loadSettings, saveSettings };
