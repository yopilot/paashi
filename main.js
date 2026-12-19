// Pookie — desktop companion. Main process: window, tray, hotkey, storage, system hooks.
const {
  app, BrowserWindow, Tray, Menu, ipcMain, screen, globalShortcut,
  powerMonitor, Notification, nativeImage, shell,
} = require('electron');
const path = require('path');
const fs = require('fs');

app.setAppUserModelId('com.pookie.cutewidget');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

// Screenshot runs use their own data folder so they never touch the real one.
if (process.env.CW_SHOTS) {
  app.setPath('userData', path.join(process.env.CW_SHOTS, 'userdata'));
}

if (!process.env.CW_SHOTS && !app.requestSingleInstanceLock()) {
  app.quit();
}

const ASSETS = path.join(__dirname, 'assets');
const DATA_FILE = () => path.join(app.getPath('userData'), 'pookie-data.json');

let win = null;
let tray = null;
let size = { w: 640, h: 620 };
let hiddenByUser = false;
let dndUntil = 0;
let currentHotkey = null;
let hotCornerOn = true;

// ---------- storage ----------
function loadData() {
  try {
    return JSON.parse(fs.readFileSync(DATA_FILE(), 'utf8'));
  } catch {
    return null;
  }
}

function saveData(data) {
  const file = DATA_FILE();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmp, file);
}

// ---------- window ----------
function place() {
  if (!win) return;
  const wa = screen.getPrimaryDisplay().workArea;
  win.setBounds({
    x: wa.x,
    y: wa.y + wa.height - size.h,
    width: size.w,
    height: size.h,
  });
}

function createWindow() {
  win = new BrowserWindow({
    width: size.w,
    height: size.h,
    transparent: true,
    backgroundColor: '#00000000',
    frame: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    hasShadow: false,
    show: false,
    type: 'toolbar',
    icon: path.join(ASSETS, 'icon.ico'),
    title: 'Pookie',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
    },
  });

  win.setAlwaysOnTop(true, 'screen-saver');
  win.setIgnoreMouseEvents(true, { forward: true });
  place();
  win.loadFile(path.join(__dirname, 'src', 'index.html'));

  win.once('ready-to-show', () => {
    win.showInactive();
    if (process.env.CW_SHOTS) runShots(process.env.CW_SHOTS);
  });

  win.on('closed', () => { win = null; });
}

function send(channel, ...args) {
  if (win && !win.isDestroyed()) win.webContents.send(channel, ...args);
}

function summon() {
  if (!win) return;
  if (hiddenByUser) setHidden(false);
  send('cmd', 'summon');
}

function setHidden(hidden) {
  hiddenByUser = hidden;
  if (!win) return;
  if (hidden) win.hide();
  else win.showInactive();
  send('hidden', hidden);
  buildTrayMenu();
}

// ---------- tray ----------
function buildTrayMenu() {
  if (!tray) return;
  const dnd = Date.now() < dndUntil;
  const autostart = app.getLoginItemSettings(loginArgs()).openAtLogin;
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Call her', click: summon },
    { label: 'Tuck her away', click: () => send('cmd', 'tuck') },
    { type: 'separator' },
    { label: 'Tasks & reminders', click: () => { summon(); send('cmd', 'panel:tasks'); } },
    { label: 'Notes', click: () => { summon(); send('cmd', 'panel:notes'); } },
    { label: 'Settings', click: () => { summon(); send('cmd', 'panel:settings'); } },
    { type: 'separator' },
    {
      label: dnd ? 'Do not disturb is on (turn off)' : 'Do not disturb for 1 hour',
      click: () => {
        dndUntil = dnd ? 0 : Date.now() + 60 * 60 * 1000;
        send('dnd', dndUntil);
        buildTrayMenu();
      },
    },
    { label: hiddenByUser ? 'Show her again' : 'Hide her completely', click: () => setHidden(!hiddenByUser) },
    { label: 'Start with Windows', type: 'checkbox', checked: autostart, click: (item) => setAutostart(item.checked) },
    { type: 'separator' },
    { label: 'Quit', click: () => app.quit() },
  ]));
}

function createTray() {
  const img = nativeImage.createFromPath(path.join(ASSETS, 'tray.png'));
  tray = new Tray(img);
  tray.setToolTip('Pookie');
  tray.on('click', summon);
  tray.on('double-click', summon);
  buildTrayMenu();
}

// ---------- autostart ----------
function loginArgs() {
  return app.isPackaged
    ? { path: process.execPath, args: [] }
    : { path: process.execPath, args: [path.resolve(__dirname)] };
}

function setAutostart(on) {
  app.setLoginItemSettings({ openAtLogin: !!on, ...loginArgs() });
  buildTrayMenu();
  send('autostart', !!on);
}

// ---------- hotkey ----------
function registerHotkey(accel) {
  if (currentHotkey) {
    try { globalShortcut.unregister(currentHotkey); } catch {}
    currentHotkey = null;
  }
  if (!accel) return false;
  try {
    const ok = globalShortcut.register(accel, () => send('cmd', 'toggle'));
    if (ok) currentHotkey = accel;
    return ok;
  } catch {
    return false;
  }
}

// ---------- hot corner: touch the bottom-left corner of the screen to wake her ----------
const corner = { inside: false, since: 0, fired: false };

function pollCorner() {
  if (!win || !hotCornerOn) return;
  const p = screen.getCursorScreenPoint();
  const display = screen.getPrimaryDisplay();
  const b = display.bounds;
  const wa = display.workArea;
  const inside =
    p.x >= b.x && p.x <= b.x + 8 &&
    p.y >= wa.y + wa.height - 48 && p.y <= b.y + b.height;
  if (!inside) {
    corner.inside = false;
    return;
  }
  if (!corner.inside) {
    corner.inside = true;
    corner.since = Date.now();
    corner.fired = false;
    return;
  }
  // a short dwell so sweeping past the corner doesn't count
  if (!corner.fired && Date.now() - corner.since >= 120) {
    corner.fired = true;
    if (hiddenByUser) setHidden(false);
    send('cmd', 'corner');
  }
}

// ---------- IPC ----------
ipcMain.handle('store:load', () => loadData());
ipcMain.handle('store:save', (_e, data) => { saveData(data); return true; });
ipcMain.on('mouse:ignore', (_e, ignore) => {
  if (win) win.setIgnoreMouseEvents(!!ignore, { forward: true });
});
ipcMain.handle('sys:idle', () => powerMonitor.getSystemIdleTime());
ipcMain.handle('win:layout', (_e, w, h) => {
  size = { w: Math.round(w), h: Math.round(h) };
  place();
  return true;
});
ipcMain.handle('hotkey:set', (_e, accel) => registerHotkey(accel));
ipcMain.handle('hotcorner:set', (_e, on) => { hotCornerOn = !!on; return true; });
ipcMain.handle('autostart:get', () => app.getLoginItemSettings(loginArgs()).openAtLogin);
ipcMain.handle('autostart:set', (_e, on) => { setAutostart(on); return true; });
ipcMain.handle('dnd:get', () => dndUntil);
ipcMain.handle('dnd:set', (_e, until) => { dndUntil = until; buildTrayMenu(); return true; });
ipcMain.on('notify', (_e, title, body) => {
  if (!Notification.isSupported()) return;
  const n = new Notification({ title, body, icon: path.join(ASSETS, 'face.png'), silent: false });
  n.on('click', summon);
  n.show();
});
ipcMain.on('open:data', () => shell.openPath(app.getPath('userData')));
ipcMain.on('win:focus', () => { if (win) win.focus(); });
ipcMain.on('app:quit', () => app.quit());

// ---------- screenshot harness (dev only: CW_SHOTS=<dir>) ----------
async function runShots(dir) {
  fs.mkdirSync(dir, { recursive: true });
  const logFile = path.join(dir, 'console.txt');
  fs.writeFileSync(logFile, '');
  win.webContents.on('console-message', (e, level, message, line, source) => {
    const m = message ?? e.message;
    const lvl = level ?? e.level;
    fs.appendFileSync(logFile, `[${lvl}] ${m} (${line ?? e.lineNumber ?? ''} ${source ?? e.sourceId ?? ''})\n`);
  });
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const js = (code) => win.webContents.executeJavaScript(code);
  const shot = async (name) => {
    const img = await win.webContents.capturePage();
    fs.writeFileSync(path.join(dir, name + '.png'), img.toPNG());
  };
  await wait(2500);
  await shot('01-peek');
  const steps = process.env.CW_STEPS_FILE ? JSON.parse(fs.readFileSync(process.env.CW_STEPS_FILE, 'utf8')) : [];
  let i = 2;
  for (const [name, code, delay] of steps) {
    try { await js(code); } catch (err) { fs.writeFileSync(path.join(dir, `error-${name}.txt`), String(err)); }
    await wait(Number(delay || 1400));
    await shot(String(i++).padStart(2, '0') + '-' + name);
  }
  app.quit();
}

// ---------- lifecycle ----------
app.on('second-instance', summon);

app.whenReady().then(() => {
  createWindow();
  createTray();

  setInterval(pollCorner, 80);

  screen.on('display-metrics-changed', place);
  screen.on('display-added', place);
  screen.on('display-removed', place);

  powerMonitor.on('lock-screen', () => send('sys', 'lock'));
  powerMonitor.on('unlock-screen', () => send('sys', 'unlock'));
  powerMonitor.on('suspend', () => send('sys', 'suspend'));
  powerMonitor.on('resume', () => send('sys', 'resume'));
});

app.on('will-quit', () => globalShortcut.unregisterAll());
app.on('window-all-closed', () => app.quit());
