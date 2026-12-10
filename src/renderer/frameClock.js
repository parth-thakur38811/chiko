// Runs the pet's CSS animations from a slow clock instead of the display's refresh rate.
// Left alone, Chromium repaints the whole SVG sprite on every display frame (144 times a
// second on a 144 Hz screen), because animated parts inside an SVG cannot be handed to
// the compositor. Each tick pauses every animation and moves it on by the real time that
// passed, so the easing curves are unchanged; only the number of repaints drops.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ChikoFrameClock = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // getAnimations: () => Animation[] (document.getAnimations in the page).
  // isPaused: () => boolean; while true nothing moves, and no time is made up later.
  // minFrameMs: () => number; ticks closer together than this are skipped (fewer
  // repaints for slow scenes, such as sleeping).
  function createFrameClock({ getAnimations, isPaused = () => false, minFrameMs = () => 0, now = () => performance.now() }) {
    let last = now();
    return {
      tick() {
        const t = now();
        if (isPaused()) {
          last = t;
          return;
        }
        const dt = t - last;
        if (dt < minFrameMs()) return;
        last = t;
        for (const animation of getAnimations()) {
          if (animation.playState !== 'paused') animation.pause();
          const current = animation.currentTime || 0;
          const end = animation.effect ? animation.effect.getComputedTiming().endTime : Infinity;
          if (current >= end) continue;
          animation.currentTime = Math.min(current + dt, end);
        }
      },
    };
  }

  return { createFrameClock };
});
