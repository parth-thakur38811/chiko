'use strict';

// x is the pet's horizontal center; dir is 1 (right) or -1 (left); speed is px/s.
function stepWalk({ x, dir }, { speed, dtMs, minX, maxX, halfWidth }) {
  const lo = minX + halfWidth;
  const hi = maxX - halfWidth;
  const next = x + (dir * speed * dtMs) / 1000;
  if (next >= hi) return { x: hi, dir: -1 };
  if (next <= lo) return { x: lo, dir: 1 };
  return { x: next, dir };
}

// y is the feet position. Semi-implicit Euler: update velocity, then position.
function stepFall({ y, vy }, { dtMs, groundY, gravity = 2400 }) {
  const nextVy = vy + (gravity * dtMs) / 1000;
  const nextY = y + (nextVy * dtMs) / 1000;
  if (nextY >= groundY) return { y: groundY, vy: 0, landed: true };
  return { y: nextY, vy: nextVy, landed: false };
}

// The pet window: 2x the pet height wide (the camera held out to either side) and
// 2.6x tall (the jump lifts the pet 1.5x its height). Every pixel of a transparent
// window is redrawn each animation frame, so it is kept no bigger than that.
function windowSizeFor(sizePx) {
  return { width: Math.round(2 * sizePx), height: Math.round(2.6 * sizePx) };
}

// Feet at the bottom center of the window.
function windowBoundsFor({ x, feetY }, { width, height }) {
  return {
    x: Math.round(x - width / 2),
    y: Math.round(feetY - height),
    width,
    height,
  };
}

module.exports = { stepWalk, stepFall, windowBoundsFor, windowSizeFor };
