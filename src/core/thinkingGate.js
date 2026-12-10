'use strict';

// Turns noisy "is the cursor busy?" samples into a steady thinking on/off.
// - Starts after the cursor has been busy continuously for onDelayMs.
// - Ends once the cursor has been normal for offDelayMs, but never before minMs.
// - A cursor stuck busy for maxMs makes it give up until the cursor is normal again.
function createThinkingGate({ onDelayMs = 400, offDelayMs = 500, minMs = 1500, maxMs = 20000 } = {}) {
  let busySince = null;
  let normalSince = null;
  let thinkingSince = null;
  let gaveUp = false;

  function update(nowMs, busy) {
    if (busy) {
      if (busySince === null) busySince = nowMs;
      normalSince = null;
    } else {
      busySince = null;
      if (normalSince === null) normalSince = nowMs;
      gaveUp = false;
    }

    if (thinkingSince === null) {
      if (busy && !gaveUp && nowMs - busySince >= onDelayMs) thinkingSince = nowMs;
    } else {
      const thinkingFor = nowMs - thinkingSince;
      if (thinkingFor >= maxMs) {
        thinkingSince = null;
        gaveUp = busy;
      } else if (!busy && nowMs - normalSince >= offDelayMs && thinkingFor >= minMs) {
        thinkingSince = null;
      }
    }
    return thinkingSince !== null;
  }

  // True while thinking is off only because the cursor has been stuck busy too long.
  return { update, gaveUp: () => gaveUp };
}

module.exports = { createThinkingGate };
