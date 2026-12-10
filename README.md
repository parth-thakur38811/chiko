# Chiko

A small blue box-robot that lives on your Windows taskbar. Chiko walks along the top
of the taskbar, shows off now and then, thinks while a program is loading, and pulls
out a camera when you take a screenshot.

<!-- GIF goes here: docs/chiko.gif.
     Record it with `npm start -- --capturable --stay-put`. Without --capturable,
     Chiko hides itself from screen capture, so the recording would come out empty. -->

## What it does

- **Walks the taskbar.** Chiko strolls along the top edge of the taskbar, pauses, and
  turns around at the screen edges. With the taskbar on the side or hidden, it walks
  along the bottom of the screen.
- **Tricks.** Every so often it waves, jumps or spins on its own.
- **Thinks.** When the mouse cursor turns into the busy or "app starting" cursor
  (a program launching, an app working), a thought bubble appears. When the work is
  done, a light bulb pops up.
- **Takes a picture when you do.** Take a screenshot and Chiko holds up a camera,
  and the screen flashes.
- **Plays along.** Hover to get its attention, click for hearts, click three times
  fast to make it dizzy. Drag it anywhere, even onto another monitor. Let go in the
  air and it falls back to the taskbar.
- **Sleeps.** After 5 minutes with no mouse or keyboard input, it dozes off.
- **Stays out of the way.** Clicks pass straight through everything except Chiko
  itself. It never takes keyboard focus. It hides while a full-screen app (a game, a
  video, a slideshow) is in front. It is not in Alt+Tab or on the taskbar.
- **Not in your screenshots.** By default Chiko (and its flash) is invisible to
  screenshots and screen recordings, so it never photobombs. Turn off
  *Hide from screenshots* in the menu if you want it in the picture.
- **Menu.** Right-click Chiko or click its tray icon for tricks, three sizes, Stay put
  (no walking), Hide from screenshots, Start with Windows, and Quit.

## Install

Download from the [Releases](../../releases) page:

- `Chiko Setup <version>.exe` installs Chiko for your user (no admin needed).
  Uninstalling also removes its *Start with Windows* entry.
- `Chiko <version>.exe` is portable: run it from anywhere, without installing. It
  still saves its settings in `%APPDATA%\Chiko`, and *Start with Windows* adds a
  startup entry that points at the exe, so keep the exe where it is.

The builds are not code-signed yet, so Windows SmartScreen may warn the first time.
Choose **More info → Run anyway**.

Chiko is for Windows 10 and 11.

## Run from source

You need [Node.js](https://nodejs.org) 22 or newer.

```powershell
npm install
npm start
```

## Build

```powershell
npm run dist
```

The installer and the portable exe land in `dist/`.

## How the detection works

Chiko doesn't hook the keyboard or read other programs. It polls a few things Windows
already exposes:

- **Thinking** looks at the shape of the mouse cursor, 5 times a second. It reacts
  to the system busy cursor and the "app starting" cursor. Work that shows no busy
  cursor isn't noticed. Most web pages loading in a browser fall into that group,
  since browsers show a spinner in the tab instead. If the busy cursor never goes
  away (a frozen app), Chiko stops thinking after 20 seconds.
- **Screenshots** are noticed two ways, and either one triggers the camera:
  - a new image appears in your Screenshots folder (`Pictures\Screenshots` unless
    you've moved it). That's where Win+PrtScn and the Snipping Tool save by default.
  - the clipboard gets an image with no text or HTML alongside it. That's what
    PrtScn and Win+Shift+S produce. An image copied from a web page or a document
    carries HTML or text too, so it doesn't count.

  A screenshot that is neither saved to that folder nor copied to the clipboard isn't
  noticed. Some third-party tools save elsewhere; point Chiko at their folder with
  `--screenshots-dir`.
- **Full screen** means the window in front covers the whole monitor Chiko is on (a
  maximized window doesn't count), or Windows reports an exclusive full-screen game
  or presentation mode. It's checked every second, and Chiko hides after two checks in
  a row, so the brief full-screen overlay of Win+Shift+S doesn't make it vanish. A
  screenshot taken while Chiko is hidden still gets its camera when Chiko comes back.

## Privacy

- No keyboard hooks, no screen reading.
- The clipboard is never opened or read. Chiko only asks Windows which *kinds* of
  data are on it (image, text, HTML).
- The Screenshots folder is watched for new file names; the files aren't opened.
- No network access. Nothing leaves your computer.
- Settings are saved in `%APPDATA%\Chiko\settings.json`.

## Command-line flags

| Flag | What it does |
| --- | --- |
| `--verbose` | Logs every state change and the window position to the console. |
| `--capturable` | Lets screen capture see Chiko for this run (for recording a GIF). |
| `--stay-put` | No walking for this run; tricks still happen. |
| `--screenshots-dir=PATH` | Watch this folder for new screenshots instead of your Screenshots folder. |

From source, pass flags after `--`, for example `npm start -- --verbose`.

## Contributing

```powershell
npm test
```

The tests use Node's built-in runner and cover the logic: walking and falling,
the behaviour picker, the thinking and screenshot rules, settings, the menu, and
the window controller.

To look at the art, render the gallery of every state to a PNG:

```powershell
npm run render -- "page=1&t=0.5" gallery.png 1300 780
```

`page` picks 10 states at a time. `t` freezes every animation at that fraction of
its length (`0.5` is mid-animation). The gallery itself is `src/renderer/gallery.html`.

Layout:

- `src/core/`: plain logic with no Electron in it (ground, motion, behaviour, rules,
  settings). This is where the tests point.
- `src/main/`: the Electron main process (windows, menu, tray, Windows detectors).
- `src/renderer/`: the sprite (one SVG), its CSS animations, and the pages.

## License

[MIT](LICENSE) © 2026 Parth Thakur
