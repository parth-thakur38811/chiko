'use strict';

// Turns the raw "is a full-screen app in front?" check into the pet's hidden flag.
// Hiding needs `confirm` full-screen checks in a row, so a brief full-screen overlay
// (the Win+Shift+S snipping overlay, a game's alt-tab flash) doesn't make the pet
// blink out. Coming back is immediate.
function createFullscreenGate({ confirm = 2 } = {}) {
  let streak = 0;
  return {
    update(isFullscreen) {
      streak = isFullscreen ? streak + 1 : 0;
      return streak >= confirm;
    },
  };
}

module.exports = { createFullscreenGate };
