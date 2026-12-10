'use strict';

// Decides what the pet is doing. Pure: time comes in as nowMs, randomness is injected.
//
// Priority (highest first):
//   hidden > held > falling > camera > think > timed actions (landing, gotIt,
//   happy, dizzy, tricks) > hover > sleep > walk/pause

const DURATIONS = Object.freeze({
  wave: 1800,
  jump: 1000,
  spin: 1400,
  happy: 1000,
  dizzy: 2000,
  camera: 2500,
  gotIt: 800,
  landing: 600,
});
const CAMERA_FLASH_AT = 1200;
const SLEEP_AFTER_SEC = 300;
const TRICKS = Object.freeze(['wave', 'jump', 'spin']);

const WALK_MS = [3000, 10000];
const PAUSE_MS = [2000, 6000];
const TRICK_EVERY_MS = [30000, 90000];
const TURN_CHANCE = 0.3;
const RAPID_CLICKS = 3;
const RAPID_WINDOW_MS = 2000;

// States that block click reactions and menu tricks.
const BLOCKS_EVENTS = new Set(['hidden', 'held', 'falling', 'camera', 'think', 'landing']);
// States that hold a screenshot's camera back until the pet is visible and on the ground.
const BLOCKS_CAMERA = new Set(['hidden', 'held', 'falling']);
// How long a held-back screenshot still gets its camera. Win+Shift+S puts a full-screen
// overlay in front (which hides the pet) and the snip arrives just as it closes.
const HOLD_SCREENSHOT_MS = 3000;

function createBrain({ random = Math.random } = {}) {
  const between = ([min, max]) => min + random() * (max - min);

  let current = { state: null, since: 0 };
  let cycle = null; // { phase: 'pause' | 'walk', since, until }
  let inCycle = false;
  let action = null; // { name, since, until, flashed }
  let nextTrickAt = null;
  let clicks = [];
  let wasThinking = false;
  let wasLifted = false; // held or falling on the previous tick
  let heldShotAt = null; // a screenshot that arrived while the camera was blocked

  function startAction(name, nowMs) {
    action = { name, since: nowMs, until: nowMs + DURATIONS[name], flashed: false };
  }

  function startPhase(phase, nowMs, stayPut) {
    if (phase === 'walk' && stayPut) phase = 'pause';
    cycle = { phase, since: nowMs, until: nowMs + between(phase === 'walk' ? WALK_MS : PAUSE_MS) };
    return phase === 'walk' && random() < TURN_CHANCE;
  }

  function snapshot(state, nowMs, since, extra = {}) {
    if (state !== current.state || (since !== undefined && since !== current.since)) {
      current = { state, since: since ?? nowMs };
    }
    if (state !== 'walk' && state !== 'pause') inCycle = false;
    return { state: current.state, since: current.since, turnAround: false, flash: false, ...extra };
  }

  function update(nowMs, inputs) {
    if (nextTrickAt === null) nextTrickAt = nowMs + between(TRICK_EVERY_MS);

    const thinkingEnded = wasThinking && !inputs.thinking;
    wasThinking = inputs.thinking;

    if (inputs.hidden) {
      action = null;
      wasLifted = false;
      return snapshot('hidden', nowMs);
    }
    if (inputs.held || !inputs.onGround) {
      action = null;
      wasLifted = true;
      return snapshot(inputs.held ? 'held' : 'falling', nowMs);
    }
    if (wasLifted) {
      wasLifted = false;
      startAction('landing', nowMs);
    }

    if (action && nowMs >= action.until) action = null;
    if (heldShotAt !== null) {
      if (nowMs - heldShotAt <= HOLD_SCREENSHOT_MS) startAction('camera', nowMs);
      heldShotAt = null;
    }
    // No light bulb when thinking stopped because the app hung (the gate gave up).
    if (thinkingEnded && !inputs.thinkingGaveUp && !(action && action.name === 'camera')) startAction('gotIt', nowMs);

    if (action && action.name === 'camera') {
      const flash = !action.flashed && nowMs - action.since >= CAMERA_FLASH_AT;
      if (flash) action.flashed = true;
      return snapshot('camera', nowMs, action.since, { flash });
    }
    if (inputs.thinking) return snapshot('think', nowMs);
    if (action) return snapshot(action.name, nowMs, action.since);
    if (inputs.hovered) return snapshot('hover', nowMs);
    if (inputs.idleSec >= SLEEP_AFTER_SEC) return snapshot('sleep', nowMs);

    // Default life: alternate walking and pausing, with a trick now and then.
    if (nowMs >= nextTrickAt) {
      nextTrickAt = nowMs + between(TRICK_EVERY_MS);
      startAction(TRICKS[Math.floor(random() * TRICKS.length)], nowMs);
      return snapshot(action.name, nowMs, action.since);
    }

    let turnAround = false;
    if (!inCycle) {
      startPhase('pause', nowMs, inputs.stayPut);
      inCycle = true;
    } else if (nowMs >= cycle.until) {
      turnAround = startPhase(cycle.phase === 'walk' ? 'pause' : 'walk', nowMs, inputs.stayPut);
    } else if (cycle.phase === 'walk' && inputs.stayPut) {
      startPhase('pause', nowMs, true);
    }
    const snap = snapshot(cycle.phase, nowMs, cycle.since, { turnAround });
    inCycle = true;
    return snap;
  }

  function event(nowMs, type) {
    const state = current.state;
    if (type === 'screenshot') {
      if (BLOCKS_CAMERA.has(state)) heldShotAt = nowMs;
      else startAction('camera', nowMs);
      return;
    }
    if (BLOCKS_EVENTS.has(state)) return;
    if (type === 'click') {
      if (state === 'dizzy') return;
      clicks = clicks.filter((t) => nowMs - t < RAPID_WINDOW_MS);
      clicks.push(nowMs);
      if (clicks.length >= RAPID_CLICKS) {
        clicks = [];
        startAction('dizzy', nowMs);
      } else {
        startAction('happy', nowMs);
      }
      return;
    }
    if (TRICKS.includes(type)) startAction(type, nowMs);
  }

  return { update, event };
}

module.exports = { createBrain, DURATIONS, CAMERA_FLASH_AT, SLEEP_AFTER_SEC, TRICKS };
