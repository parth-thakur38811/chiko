// Pet window renderer: shows the state main sends, blinks, and turns the mouse
// into hover / click / drag / right-click messages. Only the pet's own shapes
// (.hit) catch the mouse; everywhere else the window lets clicks through.
(function () {
  const stage = document.getElementById('stage');
  stage.innerHTML = window.ChikoSprite.markup;
  const api = window.petAPI;
  const DRAG_THRESHOLD_PX = 4;

  api.onState(({ state }) => {
    // Clearing and re-setting the attribute restarts one-shot animations.
    stage.dataset.state = '';
    stage.getBoundingClientRect();
    stage.dataset.state = state;
  });

  // 24 animation frames a second (film rate) is plenty for a cartoon, and costs a fraction of
  // repainting at the display's own rate (see frameClock.js).
  const ANIMATION_FPS = 24;
  const SLEEP_FPS = 8; // the snooze and the floating Z's are slow; fewer repaints while away
  const clock = window.ChikoFrameClock.createFrameClock({
    getAnimations: () => document.getAnimations(),
    isPaused: () => stage.dataset.state === 'hidden',
    minFrameMs: () => (stage.dataset.state === 'sleep' ? 1000 / SLEEP_FPS : 0),
  });
  setInterval(clock.tick, 1000 / ANIMATION_FPS);

  api.onConfig(({ sizePx, facing }) => {
    stage.style.setProperty('--size', sizePx + 'px');
    stage.dataset.facing = facing;
  });

  (function blink() {
    setTimeout(() => {
      stage.classList.add('blink');
      setTimeout(() => {
        stage.classList.remove('blink');
        blink();
      }, 140);
    }, 3000 + Math.random() * 3000);
  })();

  let over = false;
  let ignoring = true;
  let press = null; // { x, y, id } while the left button is down on the pet
  let dragging = false;

  function setIgnore(value) {
    if (value !== ignoring) {
      ignoring = value;
      api.setIgnoreMouse(value);
    }
  }

  function setOver(value) {
    if (value !== over) {
      over = value;
      api.hover(value);
    }
    setIgnore(!value);
  }

  const isPet = (clientX, clientY) => {
    const el = document.elementFromPoint(clientX, clientY);
    return !!(el && el.closest('.hit'));
  };

  document.addEventListener('mousemove', (e) => {
    if (!press) setOver(isPet(e.clientX, e.clientY));
  });
  document.addEventListener('mouseleave', () => {
    if (!press) setOver(false);
  });

  stage.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !e.target.closest('.hit')) return;
    press = { x: e.screenX, y: e.screenY, id: e.pointerId };
    dragging = false;
    stage.setPointerCapture(e.pointerId);
  });

  stage.addEventListener('pointermove', (e) => {
    if (!press || dragging) return;
    if (Math.hypot(e.screenX - press.x, e.screenY - press.y) > DRAG_THRESHOLD_PX) {
      dragging = true;
      api.dragStart();
    }
  });

  // Ends a press exactly once, however it ends. A drag always ends with dragEnd, or the
  // pet would stay stuck to the cursor.
  function finish(e, cancelled) {
    if (!press) return;
    const { id } = press;
    const wasDragging = dragging;
    press = null;
    dragging = false;
    if (wasDragging) api.dragEnd();
    else if (!cancelled) api.click();
    try { stage.releasePointerCapture(id); } catch { /* already released */ }
    setOver(isPet(e.clientX, e.clientY));
  }
  stage.addEventListener('pointerup', (e) => finish(e, false));
  stage.addEventListener('pointercancel', (e) => finish(e, true));
  // e.g. a menu or another window took the mouse mid-drag, so no pointerup will come.
  stage.addEventListener('lostpointercapture', (e) => finish(e, true));

  document.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    if (press) return; // no menu mid-press: it would swallow the release
    if (e.target.closest && e.target.closest('.hit')) api.contextMenu();
  });

  api.ready();
})();
