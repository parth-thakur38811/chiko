'use strict';

const { computeGround, displayAt, displayById } = require('../core/ground');
const { stepWalk, stepFall, windowBoundsFor, windowSizeFor } = require('../core/motion');

const BASE_SIZE = 96;
const BASE_SPEED = 40; // px/s at the base size
const MAX_DT_MS = 100; // a stalled tick never teleports the pet

// Owns where the pet is: walking, being held, falling, which display it lives on.
// Electron-free: the window, screen and IPC are passed in, so it can be tested.
function createPetController({ brain, screen, setBounds, setVisible, send, sizePx = BASE_SIZE, displayId = null, stayPut = false }) {
  let size = sizePx;
  let stay = stayPut;
  let display = displayById(screen.getAllDisplays(), displayId, screen.getPrimaryDisplay().id);
  let ground = computeGround(display);
  let x = (ground.minX + ground.maxX) / 2;
  let feetY = ground.groundY;
  let dir = 1;
  let vy = 0;
  let grounded = true;
  let held = false;
  let grab = { dx: 0, dy: 0 };
  let lastTick = null;
  let lastBounds = null;
  let lastState = null;
  let lastSince = null;
  let lastConfig = null;
  let visible = true;

  const halfWidth = () => 0.6 * size;
  const clampX = () => {
    x = Math.min(Math.max(x, ground.minX + halfWidth()), ground.maxX - halfWidth());
  };

  function sendConfig() {
    const config = { sizePx: size, facing: dir > 0 ? 'right' : 'left' };
    if (!lastConfig || lastConfig.sizePx !== config.sizePx || lastConfig.facing !== config.facing) {
      lastConfig = config;
      send('pet:config', config);
    }
  }

  function placeWindow() {
    const b = windowBoundsFor({ x, feetY }, windowSizeFor(size));
    if (!lastBounds || b.x !== lastBounds.x || b.y !== lastBounds.y || b.width !== lastBounds.width) {
      lastBounds = b;
      setBounds(b);
    }
  }

  // Keep the pet on a display that still exists, standing on its current ground.
  function refreshDisplay() {
    const all = screen.getAllDisplays();
    const current = all.find((d) => d.id === display.id);
    if (current) {
      display = current;
      ground = computeGround(display);
    } else {
      display = displayById(all, null, screen.getPrimaryDisplay().id);
      ground = computeGround(display);
      x = (ground.minX + ground.maxX) / 2;
      if (!held) {
        feetY = ground.groundY;
        grounded = true;
        vy = 0;
      }
    }
  }

  function tick(nowMs, signals) {
    const dtMs = lastTick === null ? 0 : Math.min(Math.max(nowMs - lastTick, 0), MAX_DT_MS);
    lastTick = nowMs;
    refreshDisplay();
    // Hidden mid-drag (a full-screen app came up), the release never reaches the pet:
    // let go now, or it would stay stuck to the cursor when it comes back.
    if (signals.hidden && held) endDrag();

    if (held) {
      const c = screen.getCursorScreenPoint();
      x = c.x - grab.dx;
      feetY = c.y - grab.dy;
    } else {
      clampX();
      if (grounded) {
        feetY = ground.groundY;
      } else {
        const fall = stepFall({ y: feetY, vy }, { dtMs, groundY: ground.groundY });
        feetY = fall.y;
        vy = fall.vy;
        grounded = fall.landed;
      }
    }

    const snapshot = brain.update(nowMs, {
      thinking: signals.thinking,
      thinkingGaveUp: !!signals.thinkingGaveUp,
      idleSec: signals.idleSec,
      hidden: signals.hidden,
      hovered: signals.hovered,
      held,
      onGround: grounded,
      stayPut: stay,
    });

    if (snapshot.turnAround) dir = -dir;
    if (snapshot.state === 'walk') {
      const step = stepWalk({ x, dir }, {
        speed: (BASE_SPEED * size) / BASE_SIZE,
        dtMs,
        minX: ground.minX,
        maxX: ground.maxX,
        halfWidth: halfWidth(),
      });
      x = step.x;
      dir = step.dir;
    }

    const shouldShow = snapshot.state !== 'hidden';
    if (shouldShow !== visible) {
      visible = shouldShow;
      setVisible(visible);
    }
    if (snapshot.state !== lastState || snapshot.since !== lastSince) {
      lastState = snapshot.state;
      lastSince = snapshot.since;
      send('pet:state', { state: snapshot.state, since: snapshot.since });
    }
    sendConfig();
    placeWindow();
    return { snapshot, display };
  }

  function startDrag() {
    const c = screen.getCursorScreenPoint();
    grab = { dx: c.x - x, dy: c.y - feetY };
    held = true;
    grounded = false;
    vy = 0;
  }

  function endDrag() {
    if (!held) return;
    held = false;
    display = displayAt(screen.getAllDisplays(), screen.getCursorScreenPoint());
    ground = computeGround(display);
    clampX();
    vy = 0;
    if (feetY >= ground.groundY) {
      feetY = ground.groundY;
      grounded = true;
    } else {
      grounded = false;
    }
  }

  function setSize(px) {
    size = px;
    clampX();
    sendConfig();
    placeWindow();
  }

  // A renderer that just loaded missed earlier messages: send the current ones again.
  function resend() {
    if (lastConfig) send('pet:config', lastConfig);
    if (lastState !== null) send('pet:state', { state: lastState, since: lastSince });
  }

  placeWindow();
  sendConfig();

  return {
    resend,
    tick,
    event: (nowMs, type) => brain.event(nowMs, type),
    startDrag,
    endDrag,
    setSize,
    setStayPut: (value) => { stay = value; },
    getDisplayId: () => display.id,
  };
}

module.exports = { createPetController };
