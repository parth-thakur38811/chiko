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

// The pet's feet sit at the bottom center of a square window.
function windowBoundsFor({ x, feetY }, winSize) {
  return {
    x: Math.round(x - winSize / 2),
    y: Math.round(feetY - winSize),
    width: winSize,
    height: winSize,
  };
}

module.exports = { stepWalk, stepFall, windowBoundsFor };
