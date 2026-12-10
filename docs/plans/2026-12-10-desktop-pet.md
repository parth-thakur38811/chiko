# Chiko Desktop Pet Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A cute blue box-robot desktop pet for Windows 11 that walks along the taskbar, does tricks, thinks while something loads, and pulls out a camera when you take a screenshot.

**Architecture:** Electron app. Pure, unit-tested logic lives in `src/core/` (ground, motion, thinking gate, screenshot rules, settings, behavior "brain") and in a Node-testable controller in `src/main/`. The Electron main process owns position and physics and moves one small transparent pet window. The renderer owns the look: an inline SVG sprite animated with CSS, switched by `data-state`. Windows signals (busy cursor, full-screen app, clipboard sequence number) come through `koffi` FFI. There are no keyboard hooks.

**Tech Stack:** Electron (latest stable), koffi (Win32 FFI), electron-builder (packaging), `node:test` for tests, plain CommonJS JS/HTML/CSS with no frameworks or bundler.

**Spec:** `docs/specs/2026-12-10-desktop-pet-design.md`

## Global Constraints

- Windows 11 is the target. Node 24. CommonJS everywhere. No frameworks, no bundler.
- Runtime dependencies: `electron` (dev), `electron-builder` (dev), `koffi`. Nothing else without a reason in the task.
- No global keyboard hooks of any kind.
- Pet window: frameless, transparent, `type: 'toolbar'` (keeps it out of Alt+Tab), `alwaysOnTop` at level `'screen-saver'`, `focusable: false`, `skipTaskbar: true`, `hasShadow: false`, `resizable: false`. Show it only with `showInactive()`.
- Colors: front face `#9DD0FB`, side face `#4A90E2`, screen `#0E1A40`, eyes glowing cyan-white. Flat shading, gentle gradients, no outlines. Original art only.
- Sizes (pet height in px): small 64, medium 96 (default), large 128. The pet is 1.2× as wide as it is tall. The window is a square 3× the pet height.
- Timings: walk 3–10 s; pause 2–6 s; trick every 30–90 s; blink every 3–6 s; thinking on-delay 400 ms, off-delay 500 ms, minimum 1.5 s, maximum 20 s; sleep after 300 s idle; camera 2.5 s with the flash at 1.2 s; full-screen flash about 150 ms; screenshot dedupe 3 s; drag threshold 4 px; rapid clicks = 3 within 2 s; walk speed 40 px/s at 96 px (scaled by size); jump height 1.5× pet height.
- Priority: hidden > held > falling/landing > camera > think > other timed actions (gotIt, happy, dizzy, tricks) > hover > sleep > walk/pause.
- Poll rates: cursor 200 ms, full-screen 2000 ms, clipboard 500 ms, idle 1000 ms; main tick 16 ms.
- Working name **Chiko** (productName `Chiko`, appId `com.chiko.desktoppet`). MIT license.
- The art faces **left** (matching the reference 3/4 view) and is mirrored when facing right.

## Review Focus

1. **A busy cursor that never goes away** (a hung app): the pet stops thinking after 20 s and doesn't start again until the cursor has been normal. Test in Task 3.
2. **A monitor unplugged, or the taskbar moved or resized while running:** the pet moves to a valid display and ground and never floats or vanishes. Tests in Task 8.
3. **The Screenshots folder is missing, deleted, or already full of old files:** no crash, no camera for old files, deleted files or non-images, and the camera starts working once the folder appears. Tests in Task 4.
4. **A corrupt or hand-edited settings file:** fall back to the defaults field by field, no crash. Tests in Task 5.
5. **Display scaling at 125%/150%, and monitors at negative coordinates:** the ground is correct, and window bounds are always integers with a constant width and height, so the window size doesn't creep. Tests in Tasks 1 and 8.

---

### Task 1: Project setup and ground logic

**Files:**
- Create: `package.json`, `.gitignore`, `LICENSE` (MIT, "Copyright (c) 2026 Chiko contributors"), `src/core/ground.js`
- Test: `test/ground.test.js`

**Interfaces:**
- Produces: `Display = { id: number, bounds: Rect, workArea: Rect }`, `Rect = { x, y, width, height }` (DIP, same shape as Electron's).
- Produces: `computeGround(display: Display) -> { groundY: number, minX: number, maxX: number }`
- Produces: `displayAt(displays: Display[], point: {x, y}) -> Display`: the display containing the point, or else the nearest one (by distance from the point to the rectangle).
- Produces: `displayById(displays: Display[], id: number|null, primaryId: number) -> Display`: falls back to the primary display.

- [ ] **Step 1: Initialize the repo and package**

Run `git init`. Create `package.json` with `"name": "chiko-desktop-pet"`, `"productName": "Chiko"`, `"main": "src/main/main.js"`, and scripts `"start": "electron ."`, `"test": "node --test \"test/**/*.test.js\""`, `"render": "electron scripts/render.js"`, `"dist": "electron-builder --win"`. Then run `npm i -D electron@latest electron-builder@latest` and `npm i koffi@latest`. `.gitignore` lists `node_modules/`, `dist/`, `*.log`.

- [ ] **Step 2: Write the failing tests**

```js
const d = (id, x, y, w, h, wa) => ({ id, bounds: { x, y, width: w, height: h }, workArea: wa ?? { x, y, width: w, height: h } });
// bottom taskbar
assert.deepEqual(computeGround(d(1, 0, 0, 1920, 1080, { x: 0, y: 0, width: 1920, height: 1032 })), { groundY: 1032, minX: 0, maxX: 1920 });
// left taskbar → bottom of screen
assert.equal(computeGround(d(1, 0, 0, 1920, 1080, { x: 48, y: 0, width: 1872, height: 1080 })).groundY, 1080);
// top taskbar → bottom of screen
assert.equal(computeGround(d(1, 0, 0, 1920, 1080, { x: 0, y: 48, width: 1920, height: 1032 })).groundY, 1080);
// auto-hidden taskbar (workArea == bounds)
assert.equal(computeGround(d(1, 0, 0, 1920, 1080)).groundY, 1080);
// secondary monitor at negative coordinates
assert.deepEqual(computeGround(d(2, -1920, -200, 1920, 1080, { x: -1920, y: -200, width: 1920, height: 1040 })), { groundY: 840, minX: -1920, maxX: 0 });
// 125% scaling (DIP)
assert.equal(computeGround(d(1, 0, 0, 1536, 864, { x: 0, y: 0, width: 1536, height: 816 })).groundY, 816);
// displayAt
const ds = [d(1, 0, 0, 1920, 1080), d(2, -1920, 0, 1920, 1080)];
assert.equal(displayAt(ds, { x: -100, y: 300 }).id, 2);
assert.equal(displayAt(ds, { x: 500, y: -400 }).id, 1);
// displayById
assert.equal(displayById(ds, 99, 1).id, 1);
assert.equal(displayById(ds, 2, 1).id, 2);
```

- [ ] **Step 3: Run `npm test`.** Expected: FAIL, with "Cannot find module '../src/core/ground'".
- [ ] **Step 4: Implement `src/core/ground.js`.** The ground is the bottom of the work area if that is above the bottom of the display; otherwise it's the bottom of the display.
- [ ] **Step 5: Run `npm test`.** Expected: all PASS.
- [ ] **Step 6: Commit** with `git add -A && git commit -m "chore: scaffold Electron project; feat: ground logic"`

### Task 2: Motion

**Files:**
- Create: `src/core/motion.js`
- Test: `test/motion.test.js`

**Interfaces:**
- Produces: `stepWalk({ x, dir }, { speed, dtMs, minX, maxX, halfWidth }) -> { x, dir }`. `x` is the pet's horizontal center, `dir` is `1 | -1`, and `speed` is in px/s. It clamps to `[minX+halfWidth, maxX-halfWidth]` and flips `dir` when it hits an edge.
- Produces: `stepFall({ y, vy }, { dtMs, groundY, gravity = 2400 }) -> { y, vy, landed }`. `y` is the feet position. It uses semi-implicit Euler (`vy += g·dt` first, then `y += vy·dt`).
- Produces: `windowBoundsFor({ x, feetY }, winSize) -> Rect`, with x and y rounded to integers and `width = height = winSize`. The pet's feet sit at the window's bottom center.

- [ ] **Step 1: Write the failing tests**

```js
assert.deepEqual(stepWalk({ x: 500, dir: 1 }, { speed: 40, dtMs: 1000, minX: 0, maxX: 1920, halfWidth: 58 }), { x: 540, dir: 1 });
assert.deepEqual(stepWalk({ x: 1850, dir: 1 }, { speed: 40, dtMs: 1000, minX: 0, maxX: 1920, halfWidth: 58 }), { x: 1862, dir: -1 });
assert.deepEqual(stepWalk({ x: 70, dir: -1 }, { speed: 40, dtMs: 1000, minX: 0, maxX: 1920, halfWidth: 58 }), { x: 58, dir: 1 });
assert.deepEqual(stepFall({ y: 100, vy: 0 }, { dtMs: 100, groundY: 1032 }), { y: 124, vy: 240, landed: false });
assert.deepEqual(stepFall({ y: 1030, vy: 500 }, { dtMs: 16, groundY: 1032 }), { y: 1032, vy: 0, landed: true });
assert.deepEqual(windowBoundsFor({ x: 960.4, feetY: 1032 }, 288), { x: 816, y: 744, width: 288, height: 288 });
```

- [ ] **Step 2: Run `npm test`.** Expected: FAIL (module not found).
- [ ] **Step 3: Implement `src/core/motion.js`.**
- [ ] **Step 4: Run `npm test`.** Expected: all PASS.
- [ ] **Step 5: Commit** with `git commit -am "feat: walking and falling motion"` (`git add` the new files first)

### Task 3: Thinking gate

**Files:**
- Create: `src/core/thinkingGate.js`
- Test: `test/thinkingGate.test.js`

**Interfaces:**
- Produces: `createThinkingGate({ onDelayMs = 400, offDelayMs = 500, minMs = 1500, maxMs = 20000 } = {}) -> { update(nowMs: number, busy: boolean) -> boolean }`. It is called at irregular sample times. "Continuously busy" means every sample since the first busy sample has been busy. After `maxMs` of thinking it returns false and keeps returning false until it gets a not-busy sample.

- [ ] **Step 1: Write the failing tests** (`at = (g, t, b) => g.update(t, b)`)

```js
test('short busy blip does not think', () => { const g = createThinkingGate(); at(g, 0, true); assert.equal(at(g, 300, true), false); });
test('thinks after 400ms busy', () => { const g = createThinkingGate(); at(g, 0, true); assert.equal(at(g, 400, true), true); });
test('a brief normal blip does not stop thinking', () => { const g = createThinkingGate(); at(g, 0, true); at(g, 400, true); at(g, 2000, false); assert.equal(at(g, 2200, true), true); });
test('stops 500ms after cursor is normal', () => { const g = createThinkingGate(); at(g, 0, true); at(g, 400, true); at(g, 2000, false); assert.equal(at(g, 2400, false), true); assert.equal(at(g, 2500, false), false); });
test('thinks for at least 1.5s', () => { const g = createThinkingGate(); at(g, 0, true); at(g, 400, true); at(g, 500, false); assert.equal(at(g, 1000, false), true); assert.equal(at(g, 1900, false), false); });
test('gives up after 20s of a stuck busy cursor', () => { const g = createThinkingGate(); at(g, 0, true); at(g, 400, true); assert.equal(at(g, 20400, true), false); assert.equal(at(g, 60000, true), false); at(g, 60100, false); at(g, 61000, true); assert.equal(at(g, 61400, true), true); });
```

- [ ] **Step 2: Run `npm test`.** Expected: FAIL.
- [ ] **Step 3: Implement `src/core/thinkingGate.js`.**
- [ ] **Step 4: Run `npm test`.** Expected: all PASS.
- [ ] **Step 5: Commit** with `git add -A && git commit -m "feat: thinking gate with debounce, minimum and give-up"`

### Task 4: Screenshot detection (Node side)

**Files:**
- Create: `src/core/screenshotRules.js`, `src/main/screenshotFolderWatcher.js`
- Test: `test/screenshotRules.test.js`, `test/screenshotFolderWatcher.test.js`

**Interfaces:**
- Produces: `isScreenshotClipboard(formats: string[]) -> boolean`: true when some format starts with `image/` and none starts with `text/`.
- Produces: `isScreenshotFile(name: string) -> boolean`: `.png`, `.jpg` or `.jpeg` (case-insensitive), and not starting with `~` or `.`.
- Produces: `createDeduper(windowMs = 3000) -> { shouldFire(nowMs) -> boolean }`: measured from the last event that fired.
- Produces: `createClipboardTracker({ getSequence: () => number, getFormats: () => string[] }) -> { poll() -> boolean }`. The first poll only records a baseline. A sequence of `0` means unsupported, and the result is always false.
- Produces: `watchScreenshotFolder({ folder, onShot: (fullPath) => void, pollMs = 5000, maxAgeMs = 10000 }) -> stop()`. Uses `fs.watch`. It fires at most once per file name. It ignores a file that no longer exists or whose mtime is older than `maxAgeMs`. While the folder is missing it checks for it every `pollMs`, and if the watcher errors it goes back to checking.

- [ ] **Step 1: Write the failing rule tests**

```js
assert.equal(isScreenshotClipboard(['image/png']), true);
assert.equal(isScreenshotClipboard(['text/html', 'image/png']), false);
assert.equal(isScreenshotClipboard(['image/png', 'text/plain']), false);
assert.equal(isScreenshotClipboard([]), false);
assert.equal(isScreenshotFile('Screenshot 2026-12-10 101500.png'), true);
assert.equal(isScreenshotFile('a.JPG'), true);
assert.equal(isScreenshotFile('notes.txt'), false);
assert.equal(isScreenshotFile('~tmp123.png'), false);
const dd = createDeduper(); assert.equal(dd.shouldFire(0), true); assert.equal(dd.shouldFire(2999), false); assert.equal(dd.shouldFire(3000), true);
// clipboard tracker with a scripted fake: seq 5 image (baseline → false), 5 (false), 6 image (true), 7 html+image (false); always-0 seq → false
```

- [ ] **Step 2: Write the failing folder-watcher tests.** These are async, use a temp dir under `os.tmpdir()`, `pollMs: 50`, and wait up to 1500 ms.
  - `does not fire for files that already existed`
  - `fires once for a new png` (writing to the same file twice still means one call)
  - `ignores non-image files and deletions`
  - `waits for a missing folder to appear, then fires for a new png`
  - `stop() prevents further calls`
- [ ] **Step 3: Run `npm test`.** Expected: FAIL.
- [ ] **Step 4: Implement both modules.**
- [ ] **Step 5: Run `npm test`.** Expected: all PASS.
- [ ] **Step 6: Commit** with `git add -A && git commit -m "feat: screenshot detection rules and folder watcher"`

### Task 5: Settings

**Files:**
- Create: `src/core/settings.js`
- Test: `test/settings.test.js`

**Interfaces:**
- Produces: `SIZES = { small: 64, medium: 96, large: 128 }`
- Produces: `DEFAULTS = { size: 'medium', stayPut: false, hideFromCapture: true, startWithWindows: false, displayId: null }`
- Produces: `loadSettings(filePath) -> Settings`: each field is validated on its own (wrong type or unknown size → that field's default).
- Produces: `saveSettings(filePath, settings) -> void`: creates the directory, writes to `filePath + '.tmp'`, then renames.

- [ ] **Step 1: Write the failing tests:** missing file → `DEFAULTS`; `'{nope'` → `DEFAULTS`; `{"size":"large"}` → `{ ...DEFAULTS, size: 'large' }`; `{"size":"huge","stayPut":"yes","displayId":7}` → `{ ...DEFAULTS, displayId: 7 }`; a save/load round-trip into a directory that doesn't exist yet.
- [ ] **Step 2: Run `npm test`.** Expected: FAIL.
- [ ] **Step 3: Implement `src/core/settings.js`.**
- [ ] **Step 4: Run `npm test`.** Expected: all PASS.
- [ ] **Step 5: Commit** with `git add -A && git commit -m "feat: settings load/save with per-field defaults"`

### Task 6: Behavior brain

**Files:**
- Create: `src/core/brain.js`
- Test: `test/brain.test.js`

**Interfaces:**
- Produces: `createBrain({ random = Math.random } = {}) -> { update(nowMs, inputs) -> Snapshot, event(nowMs, type) -> void }`
- `inputs = { thinking, idleSec, hidden, held, onGround, stayPut, hovered }`
- `type ∈ 'click' | 'screenshot' | 'wave' | 'jump' | 'spin'`
- `Snapshot = { state, since, turnAround, flash }`, where `state ∈ 'pause' | 'walk' | 'wave' | 'jump' | 'spin' | 'think' | 'gotIt' | 'camera' | 'happy' | 'dizzy' | 'held' | 'falling' | 'landing' | 'sleep' | 'hover' | 'hidden'`. `since` is the start time of the current state (it changes when an action restarts). `turnAround` is true only on the tick a walk segment starts and the brain decides to turn (`random() < 0.3`). `flash` is true exactly once per camera, on the first tick at least `CAMERA_FLASH_AT` into it.
- Exports `DURATIONS = { wave: 1800, jump: 1000, spin: 1400, happy: 1000, dizzy: 2000, camera: 2500, gotIt: 800, landing: 600 }`, `CAMERA_FLASH_AT = 1200`, `SLEEP_AFTER_SEC = 300`, `TRICKS = ['wave', 'jump', 'spin']`.
- Rules:
  - Durations are `min + random()·(max − min)`. A trick is chosen as `TRICKS[floor(random()·3)]`.
  - A trick that comes due fires at the next tick where the resolved state would be walk or pause, then the next one is scheduled.
  - An event is dropped if a higher-priority state is active. `screenshot` is dropped while hidden, held or falling.
  - A click starts `happy`. The third click within 2 s starts `dizzy` instead and clears the click history.
  - The change from `think` to not thinking starts `gotIt`.
  - The change from `falling` to on the ground starts `landing`.
  - After any timed action, hover or sleep, a fresh `pause` segment starts.
  - `stayPut` turns walk segments into pause.

- [ ] **Step 1: Write the failing tests.** Use `random: () => 0` and a helper `run(b, from, to, inputs, step = 100)` that calls `update` every `step` ms and returns the last snapshot. `base = { thinking: false, idleSec: 0, hidden: false, held: false, onGround: true, stayPut: false, hovered: false }`.
  - `starts in pause, walks at 2000ms, pauses again at 5000ms` (the walk tick has `turnAround === true`)
  - `does a wave at 30000ms that lasts 1800ms then pauses`
  - `thinking beats walking; gotIt for 800ms afterwards`
  - `screenshot during think shows camera, then returns to think if still thinking`
  - `flash is true exactly once, at >=1200ms into camera`
  - `held → falling when released in air → landing for 600ms when on ground → pause`
  - `click → happy for 1000ms; three clicks within 2s → dizzy`
  - `click is ignored while thinking`
  - `idleSec 300 → sleep; idleSec 0 → pause`
  - `hidden → hidden; screenshot while hidden never shows camera`
  - `stayPut never walks`
  - `hover interrupts walk; leaving hover → pause`
  - `menu event spin → spin for 1400ms`
- [ ] **Step 2: Run `npm test`.** Expected: FAIL.
- [ ] **Step 3: Implement `src/core/brain.js`** following the priority order in Global Constraints.
- [ ] **Step 4: Run `npm test`.** Expected: all PASS.
- [ ] **Step 5: Commit** with `git add -A && git commit -m "feat: behavior brain state machine"`

### Task 7: The pet's look (sprite, animations, gallery, icons)

**Files:**
- Create: `src/renderer/sprite.js`, `src/renderer/pet.css`, `src/renderer/gallery.html`, `src/renderer/gallery.js`, `scripts/render.js`
- Create (generated, committed): `build/icon.png` (256), `assets/tray.png` (32), `assets/tray@2x.png` (64)

**Interfaces:**
- Produces: `window.ChikoSprite = { markup: string }`, a classic script (no modules) holding the stage markup.
- Produces the DOM contract used by Task 8:
  - `#stage[data-state][data-facing="left|right"]` with CSS variable `--size` (the pet height in px), and the class `.blink` for blinking.
  - Inside `#stage`: an `<svg id="pet" viewBox="0 0 120 100">` with the feet at y=100.
  - `#rig` (mirrored when `data-facing="right"`), containing `#front`, `#side`, `#screen`, `#port`, `#eyes` (expression groups `.eyes-happy`, `.eyes-neutral`, `.eyes-up`, `.eyes-dots`, `.eyes-wide`, `.eyes-dizzy`, `.eyes-wink`, `.eyes-sleep`, `.eyes-hearts`), `#leg-fl`, `#leg-fr`, `#leg-bl`, `#leg-br`, and `#arm` (which contains `#camera`).
  - Overlays outside `#rig`: `#bubble`, `#bulb`, `#heart`, `#zzz`, `#burst`.
  - Every shape that should catch the mouse has the class `hit` (the faces, the port and the legs).
- Produces: `electron scripts/render.js "<gallery query>" <out.png> [width height]`. It renders `gallery.html?<query>` offscreen (`webPreferences.offscreen: true`, `transparent: true`) and writes a PNG with alpha. Gallery queries: `t=<0..1>` freezes every animation at that fraction (Web Animations API: `pause()` then `currentTime = t × duration`), and `icon=<px>` draws a single pet at that size on a transparent background.
- State → look (the CSS durations must equal `DURATIONS`):

| state | eyes | body / legs | extras |
|---|---|---|---|
| pause | happy, slow look-around | gentle breathe | |
| walk | happy | legs alternate (0.5 s cycle), body bob | |
| hover | happy, shifted up | still, slight lean back | |
| wave | happy | arm out of the port, 3 waves | |
| jump | happy, wide at the peak | squash → rise 1.5× → land squash | |
| spin | happy, dizzy for the last 40% | scaleX 1 → −1 → 1 with squash | |
| think | dots | still | bubble with pulsing dots |
| gotIt | happy | small hop | bulb |
| camera | wink | arm raises the camera to the face | burst at 48% (1.2 s of 2.5 s) |
| happy | hearts | bounce | heart floats up |
| dizzy | dizzy | wobble | |
| held | wide | legs dangle and wiggle, sway | |
| falling | wide | legs spread | |
| landing | happy | squash then recover | |
| sleep | sleep | sits low, slow breathe | floating Z's |

- [ ] **Step 1: Draw the sprite in `sprite.js` to match the reference.** A rounded front face (light), a skewed side face (darker) on the right, the inset dark screen, glowing arc eyes (via an SVG blur filter), a raised side port with a dark inset, and four two-tone blocky legs.
- [ ] **Step 2: Write `pet.css`** covering the layout (the SVG at the bottom center of `#stage`, sized `calc(var(--size) * 1.2)` wide by `var(--size)` tall), the expression mapping, and every row of the table.
- [ ] **Step 3: Write `gallery.html`/`gallery.js`** (a labelled grid of all 15 visible states, plus one `data-facing="right"` and the three sizes) and `scripts/render.js`.
- [ ] **Step 4: Render the gallery** at `t=0.25`, `0.5` and `0.75` into the scratchpad and look at the PNGs. Check each one against the reference image: front lighter than side, dark screen, glowing arcs, two-tone legs, side port, and an overall cute look. Every state should be visibly different. Fix and re-render until it passes.
- [ ] **Step 5: Render the icons** with `icon=256 → build/icon.png`, `icon=32 → assets/tray.png`, `icon=64 → assets/tray@2x.png`.
- [ ] **Step 6: Commit** with `git add -A && git commit -m "feat: pet sprite, state animations, gallery and icons"`

### Task 8: Pet window, controller and interaction

**Files:**
- Create: `src/main/cliArgs.js`, `src/main/petController.js`, `src/main/petWindow.js`, `src/main/main.js`, `src/preload.js`, `src/renderer/index.html`, `src/renderer/pet.js`
- Test: `test/cliArgs.test.js`, `test/petController.test.js`

**Interfaces:**
- Consumes: ground and motion (Tasks 1–2), `createBrain` (Task 6), `SIZES` (Task 5), the DOM contract (Task 7).
- Produces: `parseArgs(argv: string[]) -> { debug: boolean, capturable: boolean, screenshotsDir: string|null }` for `--debug`, `--capturable` and `--screenshots-dir=<path>`.
- Produces: `createPetController({ brain, screen, setBounds, setVisible, send, sizePx = 96, displayId = null, stayPut = false })`, which returns `{ tick(nowMs, signals) -> { snapshot, display }, event(nowMs, type), startDrag(), endDrag(), setSize(px), setStayPut(bool), getDisplayId() -> number }`.
  - `screen = { getAllDisplays(), getPrimaryDisplay(), getCursorScreenPoint() }` (the Electron shapes).
  - `signals = { thinking, idleSec, hidden, hovered }`.
  - It starts on the ground at the center of `displayById(...)`, with `dir = 1`. It re-reads the displays on every tick: if the pet's display is gone it moves to the primary display's ground, and while it's on the ground `feetY` follows `groundY`.
  - Walk speed is `40 × sizePx / 96` px/s, and `halfWidth` is `0.6 × sizePx`.
  - While held, the position is the cursor minus the grab offset taken at `startDrag()`. On `endDrag()` it adopts `displayAt(cursor)`, clamps x, and snaps to the ground if below it, or starts falling if above it.
  - It calls `setBounds(windowBoundsFor(..., 3 × sizePx))` only when the rounded rectangle changes.
  - It calls `setVisible` only on a change into or out of `hidden`.
- Produces IPC (via `send` and `preload.js` → `window.petAPI`):
  - main → renderer: `'pet:state' {state, since}` (sent only when `state` or `since` changes) and `'pet:config' {sizePx, facing: 'left'|'right'}` (sent when facing or size changes).
  - renderer → main: `'pet:set-ignore' bool`, `'pet:hover' bool`, `'pet:drag-start'`, `'pet:drag-end'`, `'pet:click'`, `'pet:context-menu'`.
  - `petAPI = { onState(cb), onConfig(cb), setIgnoreMouse(b), hover(b), dragStart(), dragEnd(), click(), contextMenu() }`.

- [ ] **Step 1: Write the failing `cliArgs` tests** (no flags → all false/null; `--screenshots-dir=C:\x` → `'C:\x'`). Implement them and make them pass.
- [ ] **Step 2: Write the failing controller tests.** These use a fake screen (`d(1,0,0,1920,1080,{…height:1032})`, primary 1, cursor settable) and a fake brain whose state is set by the test and which records the inputs it receives.
  - `starts on the ground at the center of the saved display` → last bounds `{x:816,y:744,width:288,height:288}`
  - `walk moves right about 40 px/s at 96 px` (1 s of 16 ms ticks → x within ±1 of 1000)
  - `speed scales with size` (128 px → about 53.3 px/s)
  - `turnAround flips facing and sends pet:config`
  - `drag follows the cursor with the grab offset; release in the air falls and lands on the ground` (the brain sees `held` and then `onGround: false`; it ends with `feetY === 1032`)
  - `release over the taskbar snaps to the ground`
  - `release on another display adopts it` (`getDisplayId() === 2`)
  - `display removed → pet moves to the primary display's ground`
  - `taskbar height change moves the ground`
  - `setBounds always gets integer x/y and the same width/height`
  - `pet:state is sent only on a state/since change`
  - `hidden calls setVisible(false) once and setVisible(true) when it ends`
- [ ] **Step 3: Run `npm test`.** Expected: FAIL. Implement `petController.js`. Run `npm test`. Expected: all PASS.
- [ ] **Step 4: Build the Electron shell.**
  - `petWindow.js`: `createPetWindow(sizePx) -> BrowserWindow` with the Global Constraints options, `contextIsolation: true`, `setIgnoreMouseEvents(true, { forward: true })`, and loading `src/renderer/index.html`.
  - `preload.js` exposes `petAPI`.
  - `pet.js` does the following:
    - Applies `data-state` (restarting animations when `since` changes), `data-facing` and `--size`.
    - Runs the 3–6 s blink timer.
    - Hit-tests forwarded `mousemove` events with `elementFromPoint(...).closest('.hit')` and sends `setIgnoreMouse`/`hover` only when the result changes. It sends ignore=true on `mouseleave`, and never sends ignore while the pointer is captured.
    - On `pointerdown`, calls `setPointerCapture`. Moving more than 4 px means `dragStart`. On `pointerup`, sends `dragEnd`, or `click` if it wasn't a drag. The `contextmenu` event sends `contextMenu`.
  - `main.js` does the following:
    - Runs a 16 ms tick feeding `{ thinking: false, idleSec: powerMonitor.getSystemIdleTime(), hidden: false, hovered }` (idle is read every 1 s).
    - Wires the IPC.
    - Re-asserts `setAlwaysOnTop(true, 'screen-saver')` every 5 s.
    - Applies `setContentProtection(!args.capturable)`.
    - Logs state changes when `--debug` is passed.
- [ ] **Step 5: Verify live.** Run `npm start -- --debug --capturable` in the background. Then check each of these with desktop screenshots and the log:
  - The pet stands on the top edge of the taskbar.
  - It walks, pauses and turns at the screen edges.
  - It flips to face the way it walks.
  - A trick shows up in the log within 90 s.
  - Clicking next to the pet reaches the desktop or taskbar.
  - Hover → `hover`; click → `happy`; three fast clicks → `dizzy`.
  - Dragging it up and letting go makes it fall and land.
  - Notepad keeps keyboard focus after you click the pet.
  - The pet doesn't appear in Alt+Tab or on the taskbar.
- [ ] **Step 6: Commit** with `git add -A && git commit -m "feat: pet window, controller, drag/click/hover"`

### Task 9: Menu, tray, settings and startup

**Files:**
- Create: `src/main/menu.js`
- Modify: `src/main/main.js`
- Test: `test/menu.test.js`

**Interfaces:**
- Consumes: `loadSettings`/`saveSettings`/`SIZES` (Task 5) and the controller (Task 8).
- Produces: `buildMenuTemplate(settings, onAction: (action, value?) => void) -> MenuItemConstructorOptions[]`. The items, in order:
  - Wave, Jump, Spin, separator
  - Size submenu (radio: Small/Medium/Large), Stay put (checkbox), Hide from screenshots (checkbox), Start with Windows (checkbox), separator
  - Quit Chiko
- Actions: `'wave'|'jump'|'spin'|'size'(name)|'stayPut'(bool)|'hideFromCapture'(bool)|'startWithWindows'(bool)|'quit'`.

- [ ] **Step 1: Write the failing tests.** The labels come out in order. The radio for the current size is checked and the checkboxes reflect the settings. Calling each item's `click` calls `onAction` with the right action and value.
- [ ] **Step 2: Run `npm test`.** Expected: FAIL. Implement `menu.js`. Run `npm test`. Expected: all PASS.
- [ ] **Step 3: Wire it into `main.js`.**
  - Use `app.requestSingleInstanceLock()`, and quit if the lock isn't granted.
  - Settings live at `path.join(app.getPath('userData'), 'settings.json')`. Save them after each menu action, and save `displayId` after each drag end.
  - Create a `Tray` with `assets/tray.png` (tooltip "Chiko"), plus a context menu on `pet:context-menu` (`menu.popup({ window })`). Rebuild both after every change.
  - Size → `controller.setSize` and window resize.
  - Hide from screenshots → `setContentProtection` (the `--capturable` flag still overrides it for the session).
  - Start with Windows → `app.setLoginItemSettings({ openAtLogin, args: app.isPackaged ? [] : [app.getAppPath()] })`.
- [ ] **Step 4: Verify live.**
  - Right-click → menu; Wave/Jump/Spin play.
  - Size changes stick after a restart.
  - Stay put stops walking.
  - With Hide from screenshots on and no `--capturable` flag, a desktop screenshot doesn't show the pet.
  - Launching a second instance exits immediately.
  - Quit from the tray works.
- [ ] **Step 5: Commit** with `git add -A && git commit -m "feat: context menu, tray, persisted settings"`

### Task 10: Windows detectors and the flash

**Files:**
- Create: `src/main/win32.js`, `src/main/flashWindow.js`, `src/renderer/flash.html`
- Modify: `src/main/main.js`
- Test: `test/win32.test.js`

**Interfaces:**
- Consumes: `createThinkingGate` (Task 3), the screenshot modules (Task 4), and `controller.event(now, 'screenshot')` / `snapshot.flash` (Tasks 6 and 8).
- Produces: `createWin32({ platform = process.platform } = {}) -> { isCursorBusy() -> boolean, isFullscreenAppActive() -> boolean, getClipboardSequence() -> number }`. On a platform other than Windows, or if koffi fails to load, it returns stubs (`false`, `false`, `0`) and logs once.
  - Busy cursor: `user32 GetCursorInfo(CURSORINFO*)`, where CURSORINFO is `{ cbSize: uint32, flags: uint32, hCursor: uintptr, ptScreenPos: {x: long, y: long} }`, with `cbSize = sizeof`. Compare `hCursor` (as a String) with `LoadCursorW(0, 32514)` (IDC_WAIT) and `LoadCursorW(0, 32650)` (IDC_APPSTARTING), both loaded once.
  - Full screen: `shell32 SHQueryUserNotificationState(int*)`. The values `2`, `3` and `4` mean full screen.
  - Clipboard: `user32 GetClipboardSequenceNumber() -> uint32`.
- Produces: `createFlashWindow() -> { flash(display), setHideFromCapture(bool) }`. One reusable, hidden, click-through, non-focusable, topmost (`'screen-saver'`) transparent window. `flash` sets its bounds to `display.bounds`, calls `showInactive()`, sends `'flash:go'` (white overlay: opacity 0 → 0.7 → 0 over 150 ms), and hides after 250 ms.

- [ ] **Step 1: Write the failing tests:** `createWin32({ platform: 'linux' })` returns `false`/`false`/`0`. On `win32` only (`{ skip: process.platform !== 'win32' }`), the real functions return a boolean, a boolean and a number without throwing.
- [ ] **Step 2: Run `npm test`.** Expected: FAIL. Implement `win32.js`. Run `npm test`. Expected: all PASS.
- [ ] **Step 3: Wire it into `main.js`.**
  - Every 200 ms: `thinking = gate.update(now, win32.isCursorBusy())`.
  - Every 2000 ms: `hidden = win32.isFullscreenAppActive()`, skipped while the flash is showing.
  - Every 500 ms: `clipboardTracker.poll()`, where `clipboardTracker = createClipboardTracker({ getSequence: win32.getClipboardSequence, getFormats: () => clipboard.availableFormats() })`.
  - `watchScreenshotFolder({ folder: args.screenshotsDir ?? path.join(app.getPath('pictures'), 'Screenshots') })`.
  - Both screenshot sources go through one `createDeduper()` and then `controller.event(now, 'screenshot')`.
  - When `snapshot.flash` is set, call `flashWindow.flash(display)`.
  - The flash window follows the hide-from-capture setting.
- [ ] **Step 4: Verify live.** Run `npm start -- --debug --capturable --screenshots-dir=<scratch>`.
  - Launching an app such as Notepad shows `think` → `gotIt` in the log and on screen.
  - Dropping a new png into the scratch folder plays the camera with a screen flash.
  - Copying an image from a web page plays no camera.
  - A video in full screen hides the pet, and leaving full screen brings it back.
  - CPU stays under about 2% while walking. Measure the change in total `(Get-Process electron).CPU` over 30 s, divided by 30 and by the number of logical cores.
- [ ] **Step 5: Commit** with `git add -A && git commit -m "feat: busy-cursor thinking, screenshot camera and flash, fullscreen hiding"`

### Task 11: Packaging and README

**Files:**
- Modify: `package.json` (the `build` section)
- Create: `README.md`

**Interfaces:**
- Consumes: everything above.

- [ ] **Step 1: Add the electron-builder config:**
  - `appId: com.chiko.desktoppet`, `productName: Chiko`
  - `files: ["src/**", "assets/**", "package.json"]`
  - `asarUnpack: ["node_modules/koffi/**"]`
  - `win.icon: build/icon.png`
  - `win.target: ["nsis", "portable"]`
- [ ] **Step 2: Run `npm run dist`.** Expected: `dist/` contains `Chiko Setup <version>.exe` and a portable `Chiko <version>.exe`. Run the portable exe and check that the pet appears, then quit it from the tray.
- [ ] **Step 3: Write `README.md`.** It covers:
  - What Chiko is, with a placeholder for a GIF and a note to record it with `--capturable`.
  - Features.
  - Install (from Releases) and run from source (`npm install`, `npm start`).
  - Build (`npm run dist`).
  - How the detection works, and its limitations (busy cursor only; screenshots via the Screenshots folder or a clipboard image).
  - Privacy: no keyboard hooks, no network, nothing leaves the machine.
  - The CLI flags.
  - Contributing (`npm test`, `npm run render`).
  - The MIT license.
- [ ] **Step 4: Run `npm test`.** Expected: all PASS.
- [ ] **Step 5: Commit** with `git add -A && git commit -m "build: Windows installer and portable exe; docs: README"`
