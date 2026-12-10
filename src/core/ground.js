'use strict';

// Where the pet stands on a display. Coordinates are DIP, as Electron reports them.
// If the work area stops above the bottom of the display, the taskbar is at the
// bottom and the pet stands on its top edge. Otherwise (taskbar on a side, at the
// top, or auto-hidden) the pet stands on the bottom edge of the screen.
function computeGround(display) {
  const { bounds, workArea } = display;
  const screenBottom = bounds.y + bounds.height;
  const workBottom = workArea.y + workArea.height;
  return {
    groundY: workBottom < screenBottom ? workBottom : screenBottom,
    minX: bounds.x,
    maxX: bounds.x + bounds.width,
  };
}

function distanceToRect(point, r) {
  const dx = Math.max(r.x - point.x, 0, point.x - (r.x + r.width));
  const dy = Math.max(r.y - point.y, 0, point.y - (r.y + r.height));
  return Math.hypot(dx, dy);
}

// The display containing the point, or the nearest one if none does.
function displayAt(displays, point) {
  let best = displays[0];
  let bestDist = Infinity;
  for (const display of displays) {
    const dist = distanceToRect(point, display.bounds);
    if (dist < bestDist) {
      best = display;
      bestDist = dist;
    }
  }
  return best;
}

function displayById(displays, id, primaryId) {
  return (
    displays.find((d) => d.id === id) ||
    displays.find((d) => d.id === primaryId) ||
    displays[0]
  );
}

module.exports = { computeGround, displayAt, displayById };
