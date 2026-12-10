// Renders the gallery offscreen to a PNG (with alpha).
// Usage: electron scripts/render.js "<gallery query>" <out.png> [width height]
//   e.g. electron scripts/render.js "t=0.5" out.png 1360 1240
//        electron scripts/render.js "icon=256" build/icon.png 256 256
const { app, BrowserWindow } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

const [query = '', out = 'gallery.png', w = '1360', h = '1240'] = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

app.whenReady().then(async () => {
  const win = new BrowserWindow({
    width: Number(w),
    height: Number(h),
    show: false,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    useContentSize: true,
    webPreferences: { offscreen: true },
  });
  let latest = null;
  win.webContents.on('paint', (_e, _dirty, image) => { latest = image; });
  win.webContents.setFrameRate(30);
  await win.loadFile(path.join(__dirname, '..', 'src', 'renderer', 'gallery.html'), { search: query });
  await sleep(700);
  const count = await win.webContents.executeJavaScript('window.chikoFreeze()');
  win.webContents.invalidate();
  await sleep(500);
  if (!latest) throw new Error('no frame painted');
  fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
  // Windows enforces a minimum window size, so crop to exactly what was asked for.
  let image = latest;
  const painted = image.getSize();
  if (painted.width > Number(w) || painted.height > Number(h)) {
    image = image.crop({ x: 0, y: 0, width: Math.min(painted.width, Number(w)), height: Math.min(painted.height, Number(h)) });
  }
  fs.writeFileSync(out, image.toPNG());
  const size = image.getSize();
  console.log(`wrote ${out} (${size.width}x${size.height}, ${count} animations frozen)`);
  app.quit();
}).catch((err) => {
  console.error(err);
  app.exit(1);
});
