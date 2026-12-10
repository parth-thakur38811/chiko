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
    return sanitize(JSON.parse(fs.readFileSync(filePath, 'utf8')));
  } catch {
    return { ...DEFAULTS };
  }
}

// Write to a temp file and rename, so a crash mid-write never leaves a half file.
function saveSettings(filePath, settings) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmp = filePath + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(sanitize(settings), null, 2));
  fs.renameSync(tmp, filePath);
}

module.exports = { SIZES, DEFAULTS, loadSettings, saveSettings };
