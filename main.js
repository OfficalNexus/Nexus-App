const { app, BrowserWindow, ipcMain, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { execFile, spawn } = require('child_process');
const { autoUpdater } = require('electron-updater');
const { discoverGames, optimizeGame, restoreGame } = require('./game-profiles');
const cleaner = require('./cleaner');
const updateConfig = require('./update-config');
const health = require('./health');
const startup = require('./startup');
const apps = require('./apps');

// ---- Auto-update (electron-updater, GitHub Releases) ----------------------
// Flow: check -> download in the background -> "Install and restart" -> silent
// per-user install -> Nexus relaunches on the new version.
autoUpdater.autoDownload = true;
autoUpdater.autoInstallOnAppQuit = true; // also installs if the user just closes the app
autoUpdater.allowPrerelease = false; // turned on only for people who enable Beta updates (see applyUpdateChannel)
autoUpdater.allowDowngrade = false;

let updateState = { status: 'idle' };

function normalizeNotes(notes) {
  if (!notes) return '';
  if (typeof notes === 'string') return notes.replace(/<[^>]*>/g, '').trim();
  if (Array.isArray(notes)) return notes.map(n => n && n.note ? String(n.note).replace(/<[^>]*>/g, '') : '').filter(Boolean).join('\n').trim();
  return '';
}

function setUpdateState(next) {
  updateState = next;
  for (const win of BrowserWindow.getAllWindows()) {
    if (!win.isDestroyed()) win.webContents.send('update:state', updateState);
  }
}

autoUpdater.on('checking-for-update', () => {
  if (updateState.status !== 'downloading' && updateState.status !== 'ready') setUpdateState({ status: 'checking' });
});
autoUpdater.on('update-available', info => setUpdateState({ status: 'downloading', version: info.version, notes: normalizeNotes(info.releaseNotes), percent: 0, transferred: 0, total: 0, bytesPerSecond: 0 }));
autoUpdater.on('download-progress', progress => setUpdateState({ ...updateState, status: 'downloading', percent: Math.round(progress.percent || 0), transferred: progress.transferred || 0, total: progress.total || 0, bytesPerSecond: progress.bytesPerSecond || 0 }));
autoUpdater.on('update-downloaded', info => setUpdateState({ status: 'ready', version: info.version, notes: normalizeNotes(info.releaseNotes), transferred: updateState.total || 0, total: updateState.total || 0, verified: true }));
autoUpdater.on('update-not-available', () => setUpdateState({ status: 'none' }));
autoUpdater.on('error', error => setUpdateState({ status: 'error', message: error && error.message ? error.message : 'Update failed' }));

// ---- Beta channel ---------------------------------------------------------
// New versions are first published on GitHub as a pre-release. People with Beta updates on can see
// pre-releases, everyone else only sees the latest full release. Promoting the release makes it public.
let appConfig = { ...updateConfig.DEFAULTS };
function applyUpdateChannel() {
  autoUpdater.allowPrerelease = appConfig.betaUpdates === true;
}

async function checkForUpdates() {
  if (!app.isPackaged) { setUpdateState({ status: 'dev' }); return updateState; }
  if (updateState.status === 'downloading' || updateState.status === 'ready') return updateState;
  try { await autoUpdater.checkForUpdates(); }
  catch (error) { setUpdateState({ status: 'error', message: error.message }); }
  return updateState;
}

function scanWindowsDevices() {
  if (process.platform !== 'win32') return Promise.resolve({ devices: [], message: 'Device scanning is available in the Windows build.' });
  // Keep this read-only query focused on gaming input devices. HIDClass can also
  // contain unrelated sensors and buttons, so names are checked before inclusion.
  const script = `$controllerWords = '(?i)(controller|gamepad|dualshock|dualsense|playstation|xbox|joy[- ]?con|steam deck|8bitdo|switch pro)'
$mouseWords = '(?i)(mouse|touchpad|trackpad)'
$keyboardWords = '(?i)(keyboard|keypad|typing)'
Get-PnpDevice -PresentOnly | ForEach-Object {
  $label = "$($_.FriendlyName) $($_.InstanceId)"
  $category = $null
  if ($_.Class -eq 'Mouse' -or $label -match $mouseWords) { $category = 'Mouse' }
  elseif ($_.Class -eq 'Keyboard' -or $label -match $keyboardWords) { $category = 'Keyboard' }
  elseif ($label -match $controllerWords) { $category = 'Controller' }
  if ($category) {
    [PSCustomObject]@{ Class = $category; FriendlyName = $_.FriendlyName; Status = $_.Status; InstanceId = $_.InstanceId; ProblemCode = $_.ProblemCode }
  }
} | Sort-Object Class,FriendlyName,InstanceId | ConvertTo-Json -Compress`;
  return new Promise(resolve => {
    execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', script], { windowsHide: true, maxBuffer: 8 * 1024 * 1024 }, (error, stdout) => {
      if (error) return resolve({ devices: [], message: error.message });
      try {
        const parsed = JSON.parse(stdout || '[]');
        const list = Array.isArray(parsed) ? parsed : [parsed];
        const seen = new Set();
        const devices = list.filter(item => {
          if (!item || !item.FriendlyName) return false;
          const key = `${item.Class}|${item.FriendlyName}|${item.InstanceId || ''}`;
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        }).map(item => ({ className: item.Class || 'Other', name: item.FriendlyName, status: item.Status || 'Unknown', instanceId: item.InstanceId || '', problemCode: item.ProblemCode ?? 0 }));
        resolve({ devices, message: devices.length ? '' : 'No supported mouse, keyboard, or controller was found.' });
      } catch (_) { resolve({ devices: [], message: 'Windows returned an unreadable device list.' }); }
    });
  });
}

// Use app-owned chrome so the title bar matches the Nexus interface.
app.setName('Nexus');

// ---- Startup screen ---------------------------------------------------------
// The loading bar follows real startup steps (interface, permissions, update check). SPLASH_MIN_MS is only a
// floor so the screen never flashes past; change it here if you want the startup screen shorter or longer.
const SPLASH_MIN_MS = 6000;
const SPLASH_EXIT_MS = 420;
const SPLASH_FAILSAFE_MS = 25000;
let splashWindow = null;
let splashStartedAt = 0;
let splashLast = null;
let startupFinished = false;

function splashProgress(stage, percent, ceiling, label, detail) {
  splashLast = { stage, percent, ceiling, label, detail, startedAt: splashStartedAt, minMs: SPLASH_MIN_MS, version: app.getVersion() };
  if (splashWindow && !splashWindow.isDestroyed()) splashWindow.webContents.send('splash:progress', splashLast);
}

function createSplashWindow() {
  const splash = new BrowserWindow({
    width: 520,
    height: 340,
    center: true,
    show: false,
    frame: false,
    transparent: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    backgroundColor: '#080a17',
    webPreferences: {
      preload: path.join(__dirname, 'splash-preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });
  splash.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  splash.webContents.on('will-navigate', event => event.preventDefault());
  splash.loadFile('splash.html');
  splash.once('ready-to-show', () => {
    if (!splash.isDestroyed()) splash.show();
  });
  splash.on('closed', () => {
    if (splashWindow === splash) splashWindow = null;
  });
  splashWindow = splash;
  splashStartedAt = Date.now();
  startupFinished = false;
  splashProgress('start', 6, 30, 'Starting Nexus', 'Getting everything ready');
  return splash;
}

function withTimeout(task, ms) {
  return Promise.race([
    Promise.resolve(task).catch(() => undefined),
    new Promise(resolve => setTimeout(resolve, ms))
  ]);
}

function closeSplash() {
  if (splashWindow && !splashWindow.isDestroyed()) splashWindow.close();
  splashWindow = null;
}

function finishStartupSplash(win) {
  if (startupFinished) return;
  startupFinished = true;
  const show = () => { if (!win.isDestroyed()) win.show(); };
  if (!splashWindow || splashWindow.isDestroyed()) { show(); return; }
  // Let the bar reach 100% and rest there for a moment before the app opens.
  const wait = Math.max(0, SPLASH_MIN_MS - (Date.now() - splashStartedAt)) + 450;
  setTimeout(() => {
    if (!splashWindow || splashWindow.isDestroyed()) { show(); return; }
    splashWindow.webContents.send('splash:exit');
    setTimeout(() => { show(); closeSplash(); }, SPLASH_EXIT_MS);
  }, wait);
}

function updateStartupDetail() {
  const status = updateState.status;
  if (status === 'none') return 'You are on the latest version';
  if (status === 'downloading' || status === 'ready') return `Update ${updateState.version || ''} found. Downloading in the background`.replace('  ', ' ');
  if (status === 'error') return 'Could not reach the update server. Continuing';
  if (status === 'dev') return 'Update checks are off in development builds';
  return 'Update check finished';
}

async function runStartupSequence(win) {
  try {
    splashProgress('permissions', 54, 72, 'Checking Windows permissions', 'Making sure Nexus can clean system folders');
    await withTimeout(cleaner.isAdmin(), 6000);
    splashProgress('updates', 74, 94, 'Checking for updates', app.isPackaged ? 'Contacting the Nexus update feed' : 'Update checks are off in development builds');
    await withTimeout(app.isPackaged ? checkForUpdates() : new Promise(resolve => setTimeout(resolve, 500)), 9000);
    splashProgress('updates', 94, 96, 'Update check complete', updateStartupDetail());
    await new Promise(resolve => setTimeout(resolve, 350));
  } catch (_) { /* Startup steps are informational. The app opens either way. */ }
  splashProgress('ready', 100, 100, 'Ready', 'Opening Nexus');
  finishStartupSplash(win);
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1220,
    height: 860,
    minWidth: 900,
    minHeight: 640,
    title: 'Nexus — Windows Checker',
    backgroundColor: '#080a17',
    show: false,
    autoHideMenuBar: true,
    frame: false,
    titleBarStyle: 'hidden',
    resizable: true,
    hasShadow: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', event => event.preventDefault());
  win.webContents.session.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
  win.loadFile('index.html');
  win.webContents.once('did-finish-load', () => {
    if (!splashWindow || splashWindow.isDestroyed()) { startupFinished = true; if (!win.isDestroyed()) win.show(); return; }
    splashProgress('interface', 54, 54, 'Interface loaded', 'Fonts, pages and settings are ready');
    runStartupSequence(win);
  });
  win.webContents.on('did-fail-load', () => {
    startupFinished = true;
    closeSplash();
    if (!win.isDestroyed()) win.show();
  });
  // Last resort: never leave anyone stuck on the startup screen.
  setTimeout(() => finishStartupSplash(win), SPLASH_FAILSAFE_MS);
  return win;
}

app.whenReady().then(() => {
  ipcMain.handle('app:version', () => app.getVersion());
  ipcMain.handle('window:minimize', event => {
    BrowserWindow.fromWebContents(event.sender)?.minimize();
  });
  ipcMain.handle('window:toggle-maximize', event => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (!win) return false;
    if (win.isMaximized()) win.unmaximize();
    else win.maximize();
    return win.isMaximized();
  });
  ipcMain.handle('window:close', event => {
    BrowserWindow.fromWebContents(event.sender)?.close();
  });
  ipcMain.handle('app:relaunch', () => {
    app.relaunch();
    app.exit(0);
  });
  ipcMain.handle('app:check-update', () => checkForUpdates());
  ipcMain.handle('app:update-state', () => updateState);
  ipcMain.handle('updates:get-config', () => ({ beta: appConfig.betaUpdates === true }));
  ipcMain.handle('updates:set-beta', async (_event, enabled) => {
    const previous = appConfig;
    appConfig = { ...appConfig, betaUpdates: enabled === true };
    try { updateConfig.saveConfig(app.getPath('userData'), appConfig); }
    catch (_) { appConfig = previous; applyUpdateChannel(); return { ok: false, beta: previous.betaUpdates === true }; }
    applyUpdateChannel();
    const pending = updateState.status === 'downloading' || updateState.status === 'ready';
    checkForUpdates().catch(() => {}); // starts right away; progress reaches the window through update:state
    return { ok: true, beta: appConfig.betaUpdates === true, pending };
  });
  ipcMain.handle('app:install-update', () => {
    if (updateState.status !== 'ready') return false;
    // isSilent = true (no installer UI), isForceRunAfter = true (relaunch Nexus when done)
    setImmediate(() => autoUpdater.quitAndInstall(true, true));
    return true;
  });
  ipcMain.handle('devices:scan', () => scanWindowsDevices());
  ipcMain.handle('app:is-admin', () => cleaner.isAdmin());
  // Health check: read-only. The window can only start it or open one of a few fixed Windows settings pages.
  let healthRunning = false;
  ipcMain.handle('health:list', () => health.definitions());
  ipcMain.handle('health:run', async event => {
    if (healthRunning) return { ok: false, busy: true };
    healthRunning = true;
    try {
      const results = await health.run(update => { if (!event.sender.isDestroyed()) event.sender.send('health:progress', update); }, 3, { appUpdatesConsent: appConfig.appUpdatesConsent === true });
      return { ok: true, results };
    } catch (_) { return { ok: false }; }
    finally { healthRunning = false; }
  });
  ipcMain.handle('health:open', (_event, key) => {
    const target = health.OPEN_TARGETS[String(key)];
    if (!target) return false;
    try {
      if (target.uri) { shell.openExternal(target.uri).catch(() => {}); return true; }
      const child = spawn(target.exe, target.args || [], { detached: true, stdio: 'ignore' });
      child.on('error', () => {});
      child.unref();
      return true;
    } catch (_) { return false; }
  });
  // App updates (winget). Nothing is accepted until the person clicks the button that says so.
  ipcMain.handle('apps:state', () => ({ consent: appConfig.appUpdatesConsent === true }));
  ipcMain.handle('apps:check', async (_event, accepted, force) => {
    if (accepted === true && appConfig.appUpdatesConsent !== true) {
      appConfig = { ...appConfig, appUpdatesConsent: true };
      try { updateConfig.saveConfig(app.getPath('userData'), appConfig); } catch (_) { /* It still works for this session. */ }
    }
    if (appConfig.appUpdatesConsent !== true) return { supported: true, needsConsent: true, entries: [] };
    return apps.check({ accept: true, force: force === true });
  });
  ipcMain.handle('apps:update', (event, id) => apps.update(String(id), progress => {
    if (!event.sender.isDestroyed()) event.sender.send('apps:progress', { id: String(id), ...progress });
  }));
  ipcMain.handle('startup:list', () => startup.list());
  ipcMain.handle('startup:set', (_event, id, enabled) => startup.setEnabled(String(id), enabled === true));
  ipcMain.handle('clean:scan', () => cleaner.scan());
  // The renderer sends only a category id; every path is built inside cleaner.js from a fixed whitelist.
  ipcMain.handle('clean:run', (_event, id) => cleaner.clean(String(id)));
  ipcMain.handle('games:discover', () => discoverGames());
  ipcMain.handle('games:optimize', (_event, game) => optimizeGame(game));
  ipcMain.handle('games:restore', (_event, game) => restoreGame(game));
  appConfig = updateConfig.loadConfig(app.getPath('userData'));
  applyUpdateChannel();
  ipcMain.handle('splash:state', () => splashLast);
  createSplashWindow();
  createWindow();
  splashProgress('interface', 30, 52, 'Loading the interface', 'Fonts, pages and settings');
  // The first update check now happens during startup. Later checks run quietly in the background.
  if (app.isPackaged) setInterval(checkForUpdates, 4 * 60 * 60 * 1000);
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
