# Desktop Pet — Design

Date: 2026-12-10
Working name: **Chiko** (placeholder; the owner picks the final name before publishing)

## Intent

A cute desktop companion that lives on the Windows taskbar. It's a pet, not an assistant: it walks around, does tricks, reacts to what you're doing, and lets you pick it up. The look is a specific blue robot the owner supplied (described below). The project goes on GitHub later, so other people should be able to clone it and run it easily.

**Success:** it's on screen all day, it looks like the reference picture, it moves smoothly and with personality, and it never gets in your way.

## The look

Based on the owner's reference image: a chunky box robot seen in 3/4 view from the front-left.

- **Body:** a rounded box. The front face is light blue (about `#9DD0FB`) and the right side face is a deeper blue (about `#4A90E2`), which gives it a soft 3D look. Flat shading with gentle gradients, no outlines.
- **Face:** a dark navy screen (about `#0E1A40`) inset in the front face, with rounded corners.
- **Eyes:** two glowing cyan-white arcs (`^ ^`) on the screen, with a soft glow.
- **Side port:** a small raised square on the right side face, with a darker blue square inset.
- **Legs:** four short blocky legs, each two-tone (light front, dark side).
- **Size:** about 96 px tall by default, with Small (64) and Large (128) options.

**Expressions** (eyes only, drawn on the screen): happy arcs (default), open pills (neutral/curious), blink, looking up (thinking), bouncing loading dots (thinking), wide circles (surprised or held), spirals (dizzy), wink (camera), closed lines (asleep), hearts (petted).

**Arm (my call):** the reference has no arms, but waving and holding a camera need one. A little stubby arm pops out of the side port when it's needed and tucks back in afterwards, as if the port is a gadget hatch. (The alternative was waving a front leg, but then it has nothing to hold the camera with.)

When walking left the whole sprite is mirrored, so it always faces the way it walks.

## Behavior

### Default life (on the taskbar)

- Its feet rest on the **top edge of the taskbar**. If the taskbar isn't at the bottom (it's on the side, at the top, or auto-hidden), it walks along the bottom edge of the screen instead.
- It **walks** slowly (about 40 px/s at default size) for 3–10 s, then **pauses** for 2–6 s: it blinks, looks around, maybe sits. At the screen edge it turns around.
- Every 30–90 s (random) it does a **trick** in place:
  - **Wave:** the arm pops out and waves 3 times, with happy eyes.
  - **Jump:** it squashes down, springs up about 1.5× its height, and lands with a squash.
  - **Spin:** a full 360° turn on the spot (the body squashes horizontally as it turns), then a brief dizzy-spiral face.
- It **blinks** every 3–6 s in most states.
- **Sleep (my addition):** after 5 minutes with no mouse or keyboard activity it sits down and sleeps (closed eyes, floating "Z"s). It wakes up the moment you're back. This also saves CPU while you're away.

### Interaction

- **Hover:** it stops and looks up at you with happy eyes.
- **Click:** a little happy bounce, heart eyes, and a small heart pops up.
- **Rapid clicks** (3 or more within 2 s): it gets dizzy, spins, and shows spiral eyes.
- **Drag:** press and move more than 4 px to pick it up. While it's held its legs dangle and wiggle and its eyes go wide. Let go and it falls with gravity, squashes on landing, shakes itself off, and walks on. If you drop it over another monitor, it lives on that monitor's taskbar from then on.
- **Right-click:** a menu with Wave / Jump / Spin, Size (S/M/L), Stay put (stop walking), Hide from screenshots, Start with Windows, and Quit.
- **Tray icon:** the same menu, so it can always be quit even when hidden.

### Thinking (something is loading)

- **Signal:** the Windows system cursor is the busy cursor (spinning circle) or the "working in background" cursor (arrow plus circle). Windows shows these when apps start and while browsers load pages. It's checked about 5 times a second.
- It starts thinking only after the cursor has been busy for **400 ms**, so tiny blips don't make it flicker. It stays in the thinking state for at least 1.5 s.
- **Animation:** it stops, its eyes turn into three bouncing loading dots, and a thought bubble with pulsing dots floats above its head.
- When the cursor has been normal for 500 ms: a quick "got it!" (a small lightbulb above its head, happy eyes), then back to life.
- **Known limitation:** loading that never changes the system cursor (a game's progress bar, a spinner inside a web page that's already loaded) won't trigger it.

### Camera (you took a screenshot)

- **Signals** (either one counts; two within 3 s count as a single screenshot):
  1. A new image file appears in the Windows Screenshots folder (Pictures\Screenshots, found through the system's Pictures path so a OneDrive-redirected folder works too). This catches Win+Shift+S, Print Screen, Win+PrtScn, and Snipping Tool, which saves there automatically by default.
  2. The clipboard gets a new image that **didn't come with HTML or text alongside it**. This catches screenshot tools that only copy to the clipboard (such as Alt+PrtScn). Copying an image from a web page also puts HTML on the clipboard, so it won't set the camera off.
- **Animation (about 2.5 s):** it stops, the arm pops out holding a tiny camera up to its face, and one eye winks. There's a light burst at the lens, and the **whole screen flashes soft white** for about 150 ms. Then it lowers the camera, tucks the arm away, and smiles.
- The flash happens *after* the screenshot is captured, so it never ends up in your screenshot.
- **Hide from screenshots (on by default, my call):** the pet window is excluded from screen capture, so it doesn't photobomb your screenshots or screen shares. You can turn this off in the menu, for example to record a GIF of the pet for the README.

### Priority

When several things want to happen at once:

**held/dragged > camera > thinking > click reaction > trick > walk/pause > sleep**

A higher-priority state interrupts a lower one. When it ends, the pet goes back to whatever is still true. For example, if a screenshot happens while it's thinking and the cursor is still busy afterwards, it goes back to thinking.

### Staying out of the way

- Only the pet's own visible pixels catch the mouse. Clicks on the transparent area around it go through to whatever is underneath, including the taskbar.
- It never takes keyboard focus and doesn't appear in Alt+Tab.
- It hides itself while a full-screen app, game, video or presentation is in front, and comes back afterwards.
- It sits above normal windows and above the taskbar when it's dragged over it.

## Goals

- All of the behaviors above, on Windows 11.
- It looks like the reference: cute, smooth (60 fps animation), with personality.
- Light on resources: under about 2% CPU while walking, close to 0% while asleep or hidden.
- Easy for someone from GitHub to run: `npm install` then `npm start`. A Windows installer and a portable .exe can be built for GitHub Releases.
- Settings (size, stay put, hide from screenshots, start with Windows, last monitor) are remembered between runs.

## Non-goals (for now)

- Any AI, chat or "agent" features.
- Sound effects.
- Testing on Mac or Linux. The code shouldn't rule them out, though: the Windows-only detectors should simply switch off elsewhere.
- Multiple pets, skins, or customization beyond size.
- Auto-update.

## Anti-goals (a failure even if it technically works)

- Blocking clicks on anything other than the pet itself.
- Stealing focus or interrupting typing.
- Noticeable CPU, GPU or battery drain.
- Ruining screenshots: no flash in the capture, and no photobombing by default.
- Flickering in and out of the thinking state, or getting stuck in it.
- Anything that looks like a keylogger. No global keyboard hooks, which matters for trust in a public repo and for antivirus false positives.
- Art copied from any existing character. Everything is drawn from scratch to match the owner's own design.

## Constraints

- Windows 11 (the owner's machine is build 26300). Node 24 is installed. Rust is not installed.
- It will be a public GitHub repo: original art, no secrets, an MIT license (my default; the owner can change it).

## Approaches considered

1. **Electron (chosen).** A transparent always-on-top window, with the pet drawn in SVG and animated with CSS/JS. Flat shapes, soft shading and glowing eyes are easy to draw in SVG, and the animations come out smooth. Windows integration goes through `koffi`, a prebuilt FFI library that calls Win32 functions without compiling anything. It's the most familiar stack for GitHub contributors and could work on Mac/Linux later. Trade-off: about 100 MB to download and about 100 MB of RAM.
2. **Tauri.** The same web-based drawing at about a tenth of the size, but it needs Rust (not installed), all the Windows code would be written in Rust, and transparent click-through windows are fiddlier.
3. **Native C# / WPF.** The lightest option with the most direct Windows access (.NET 10 is installed), but it's Windows-only, and hand-building polished animations in XAML is much slower. Fewer people could run it or contribute.

The owner was describing what the pet should do rather than how to build it, so the technology was my call. The owner agreed to Electron.

## Decided parts of the how

- **One small, moving pet window,** roughly 3× the pet's size so jumps, the thought bubble and hearts fit inside it. It's frameless, transparent, always on top at the highest level, not focusable, and hidden from the taskbar. The window moves along the taskbar as the pet walks. (A transparent window covering the whole screen was rejected: on Windows, a topmost window the size of the monitor can make the system think a full-screen app is running, which hides the taskbar and silences notifications.)
- **A separate full-screen window for the flash,** shown only for those 150 ms and click-through the whole time.
- **Click-through:** the window ignores the mouse but forwards mouse-move events. When the pointer is over the pet's shape, the window starts accepting clicks, and when the pointer leaves the shape it stops.
- **The main process owns position and physics** (walking, falling, which display it's on, where the ground is). **The renderer owns how it looks** (current state, expression, animations). They communicate by IPC, sending state changes only, not per-frame positions.
- **Where the ground is:** compare the display's full bounds with its work area. If the work area ends above the bottom of the display, the taskbar is at the bottom and the ground is the bottom of the work area. Otherwise the ground is the bottom of the display. This is recomputed when displays or the taskbar change.
- **Detectors run in the main process:** cursor state (Win32 `GetCursorInfo` compared with the shared system busy and "working in background" cursors), full-screen state (`SHQueryUserNotificationState`, checked every 2 s), the Screenshots folder watcher, the clipboard (`GetClipboardSequenceNumber` checked about every 500 ms, then a look at which formats are present), and user idle time (Electron's `powerMonitor`).
- **Hide from screenshots** uses Electron's content-protection setting, which excludes the window from capture on Windows 10 2004 and later.
- **No frameworks or bundler:** plain HTML/CSS/JS, so the code is easy to read and contribute to.

## Left to the builder

- Exact SVG shapes and colors (matching the reference), animation easing and timings within the ranges above, file layout, the tray icon artwork.
- Test approach. Pure logic (the state priorities and scheduling, ground calculation, the screenshot dedupe and filter rules) should be unit tested; the visuals are checked by running it.
- Packaging config (electron-builder: NSIS installer and portable exe), and the README.
