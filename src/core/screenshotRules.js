'use strict';

// A screenshot tool puts only an image on the clipboard. Copying an image from a
// web page or document also puts HTML or text there, so those don't count.
function isScreenshotClipboard(formats) {
  return formats.some((f) => f.startsWith('image/')) && !formats.some((f) => f.startsWith('text/'));
}

function isScreenshotFile(name) {
  return /\.(png|jpe?g)$/i.test(name) && !/^[~.]/.test(name);
}

// Two signals for the same screenshot (folder + clipboard) within windowMs count once.
function createDeduper(windowMs = 3000) {
  let lastFired = -Infinity;
  return {
    shouldFire(nowMs) {
      if (nowMs - lastFired < windowMs) return false;
      lastFired = nowMs;
      return true;
    },
  };
}

// Polls the clipboard's sequence number; a change to an image-only clipboard is a
// screenshot. The first poll only records a baseline. Sequence 0 means unsupported.
function createClipboardTracker({ getSequence, getFormats }) {
  let lastSeq = null;
  return {
    poll() {
      const seq = getSequence();
      if (!seq) return false;
      if (lastSeq === null || seq === lastSeq) {
        lastSeq = seq;
        return false;
      }
      lastSeq = seq;
      return isScreenshotClipboard(getFormats());
    },
  };
}

module.exports = { isScreenshotClipboard, isScreenshotFile, createDeduper, createClipboardTracker };
