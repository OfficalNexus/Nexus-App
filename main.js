const { app, BrowserWindow, ipcMain, shell, Tray, Menu, nativeImage, screen } = require('electron');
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
const powershell = require('./powershell');
const gameguard = require('./gameguard');
const memory = require('./memory');
const systemInfo = require('./system-info');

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
let mainWindow = null;
let tray = null;
let overlayWindow = null;
let overlayTimer = null;
let overlayInFlight = false;
let overlayMoving = false;
let overlaySettings = { cpu: true, memory: true, gpu: true, fps: false, temperature: false };
let overlayOpacity = 0.92;
let overlayBoundsTimer = 0;
let isQuitting = false;
const startupLaunch = process.argv.includes('--nexus-startup');
const launchHidden = () => startupLaunch && appConfig.startMinimized === true && appConfig.openAutomatically !== true;
function applyUpdateChannel() {
  autoUpdater.allowPrerelease = appConfig.betaUpdates === true;
}

// Background checks wait while a game is running, so an update download never competes with a game for the network.
let backgroundRetry = null;
async function backgroundUpdateCheck() {
  clearTimeout(backgroundRetry);
  if (appConfig.automaticUpdateChecks !== true) return;
  if (appConfig.pauseBackgroundWhileGaming !== false && appConfig.gameGuard !== false) {
    const game = await gameguard.detect({ force: true });
    if (game.running) { backgroundRetry = setTimeout(backgroundUpdateCheck, 30 * 60 * 1000); return; }
  }
  await checkForUpdates();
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
  $label = ([string]$_.FriendlyName + ' ' + [string]$_.InstanceId)
  $category = $null
  if ($_.Class -eq 'Mouse' -or $label -match $mouseWords) { $category = 'Mouse' }
  elseif ($_.Class -eq 'Keyboard' -or $label -match $keyboardWords) { $category = 'Keyboard' }
  elseif ($label -match $controllerWords) { $category = 'Controller' }
  if ($category) {
    [PSCustomObject]@{ Class = $category; FriendlyName = $_.FriendlyName; Status = $_.Status; InstanceId = $_.InstanceId; ProblemCode = $_.ProblemCode }
  }
} | Sort-Object Class,FriendlyName,InstanceId | ConvertTo-Json -Compress`;
  return new Promise(resolve => {
    powershell.run(script, { timeout: 60000, strict: false }).then(stdout => {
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
    }).catch(() => resolve({ devices: [], message: 'Windows could not list the devices.' }));
  });
}

// Use app-owned chrome so the title bar matches the Nexus interface.
app.setName('Nexus');

// ---- Startup screen ---------------------------------------------------------
// The loading bar follows real startup steps (interface, permissions, update check). SPLASH_MIN_MS is only a
// floor so the screen never flashes past; change it here if you want the startup screen shorter or longer.
const SPLASH_MIN_MS = 1800;
const SPLASH_EXIT_MS = 280;
const SPLASH_FAILSAFE_MS = 15000;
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
    backgroundColor: '#111315',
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
    if (!splash.isDestroyed() && !launchHidden()) splash.show();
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
  const show = () => { if (!win.isDestroyed() && !launchHidden()) win.show(); };
  if (!splashWindow || splashWindow.isDestroyed()) { show(); return; }
  // Let the bar reach 100% and rest there for a moment before the app opens.
  const wait = Math.max(0, SPLASH_MIN_MS - (Date.now() - splashStartedAt)) + 450;
  setTimeout(() => {
    if (!splashWindow || splashWindow.isDestroyed()) { show(); return; }
    splashWindow.webContents.send('splash:exit');
    setTimeout(() => { show(); closeSplash(); }, SPLASH_EXIT_MS);
  }, wait);
}

function createTray(win) {
  if (tray || !win || win.isDestroyed()) return;
  try {
    const icon = nativeImage.createFromPath(path.join(__dirname, 'assets', 'nexus-tray-icon.png'));
    tray = new Tray(icon);
    tray.setToolTip('Nexus — Windows Checker');
    const showWindow = () => { if (win.isDestroyed()) return; win.show(); win.focus(); };
    tray.setContextMenu(Menu.buildFromTemplate([
      { label: 'Open Nexus', click: showWindow },
      { type: 'separator' },
      { label: 'Exit Nexus', click: () => { isQuitting = true; app.quit(); } }
    ]));
    tray.on('click', showWindow);
  } catch (_) { tray = null; }
}

async function pushOverlayMetrics() {
  if (!overlayWindow || overlayWindow.isDestroyed() || overlayInFlight) return;
  overlayInFlight = true;
  try { overlayWindow.webContents.send('overlay:metrics', await systemInfo.live()); } catch (_) { /* Overlay is optional. */ }
  finally { overlayInFlight = false; }
}

function defaultOverlayPosition() {
  const area = screen.getPrimaryDisplay().workArea;
  return { x: Math.round(area.x + area.width - 390 - 24), y: area.y + 24 };
}

function showOverlay() {
  if (overlayWindow && !overlayWindow.isDestroyed()) { overlayWindow.setFocusable(overlayMoving); overlayWindow.showInactive(); overlayWindow.setIgnoreMouseEvents(!overlayMoving, { forward: true }); overlayWindow.webContents.send('overlay:opacity', overlayOpacity); pushOverlayMetrics(); return true; }
  const saved = appConfig.overlayBounds;
  const position = saved && Number.isFinite(saved.x) && Number.isFinite(saved.y) ? { x: saved.x, y: saved.y } : defaultOverlayPosition();
  overlayWindow = new BrowserWindow({
    width: 390,
    height: 112,
    x: position.x,
    y: position.y,
    title: '',
    frame: false,
    transparent: true,
    resizable: false,
    movable: true,
    focusable: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    show: false,
    hasShadow: false,
    backgroundColor: '#00000000',
    webPreferences: {
      preload: path.join(__dirname, 'overlay-preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });
  overlayWindow.setAlwaysOnTop(true, 'floating');
  overlayWindow.setTitle('');
  overlayWindow.setIgnoreMouseEvents(!overlayMoving, { forward: true });
  overlayWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  overlayWindow.loadFile('overlay.html');
  overlayWindow.once('ready-to-show', () => { if (overlayWindow && !overlayWindow.isDestroyed()) overlayWindow.showInactive(); });
  overlayWindow.on('move', () => {
    clearTimeout(overlayBoundsTimer);
    overlayBoundsTimer = setTimeout(() => {
      if (!overlayWindow || overlayWindow.isDestroyed()) return;
      const bounds = overlayWindow.getBounds();
      appConfig = { ...appConfig, overlayBounds: { x: bounds.x, y: bounds.y } };
      try { updateConfig.saveConfig(app.getPath('userData'), appConfig); } catch (_) { /* Position saving is optional. */ }
    }, 180);
  });
  overlayWindow.on('closed', () => { clearInterval(overlayTimer); overlayTimer = null; overlayInFlight = false; overlayMoving = false; overlayWindow = null; });
  clearInterval(overlayTimer);
  overlayTimer = setInterval(pushOverlayMetrics, 500);
  pushOverlayMetrics();
  overlayWindow.webContents.once('did-finish-load', () => { overlayWindow.webContents.send('overlay:settings', overlaySettings); overlayWindow.webContents.send('overlay:opacity', overlayOpacity); });
  return true;
}

function hideOverlay() {
  clearInterval(overlayTimer);
  overlayTimer = null;
  overlayInFlight = false;
  overlayMoving = false;
  if (overlayWindow && !overlayWindow.isDestroyed()) {
    overlayWindow.setIgnoreMouseEvents(true, { forward: true });
    overlayWindow.setFocusable(false);
    overlayWindow.destroy();
  }
  overlayWindow = null;
  return true;
}

function setOverlayMoving(enabled) {
  overlayMoving = Boolean(enabled);
  if (overlayWindow && !overlayWindow.isDestroyed()) {
    overlayWindow.setFocusable(overlayMoving);
    overlayWindow.setIgnoreMouseEvents(!overlayMoving, { forward: true });
    if (overlayMoving) overlayWindow.focus();
    else { overlayWindow.blur(); }
  }
  return { moving: overlayMoving };
}

function resetOverlayPosition() {
  const position = defaultOverlayPosition();
  appConfig = { ...appConfig, overlayBounds: position };
  try { updateConfig.saveConfig(app.getPath('userData'), appConfig); } catch (_) { /* Position saving is optional. */ }
  if (overlayWindow && !overlayWindow.isDestroyed()) overlayWindow.setPosition(position.x, position.y);
  return true;
}

function applyStartupLoginItem() {
  try { app.setLoginItemSettings({ openAtLogin: appConfig.startWithWindows === true, args: ['--nexus-startup'] }); }
  catch (_) { /* Login-item registration is optional on unsupported environments. */ }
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
    const [, game] = await Promise.all([
      withTimeout(cleaner.isAdmin(), 6000),
      appConfig.gameGuard !== false ? withTimeout(gameguard.detect(), 8000) : Promise.resolve(null)
    ]);
    if (game && game.running) {
      splashProgress('updates', 74, 96, 'Update check skipped', 'A game is running, so Nexus will not use your network or disk right now');
      await new Promise(resolve => setTimeout(resolve, 600));
    } else {
      splashProgress('updates', 74, 94, appConfig.automaticUpdateChecks === true ? 'Checking for updates' : 'Automatic update checks off', appConfig.automaticUpdateChecks === true && app.isPackaged ? 'Contacting the Nexus update feed' : 'Use the update button whenever you want to check');
      await withTimeout(app.isPackaged && appConfig.automaticUpdateChecks === true ? checkForUpdates() : new Promise(resolve => setTimeout(resolve, 180)), 3000);
      splashProgress('updates', 94, 96, 'Update check complete', updateStartupDetail());
      await new Promise(resolve => setTimeout(resolve, 350));
    }
  } catch (_) { /* Startup steps are informational. The app opens either way. */ }
  splashProgress('ready', 100, 100, 'Ready', 'Opening Nexus');
  finishStartupSplash(win);
}

function createWindow() {
  const remembered = appConfig.rememberWindowBounds === true ? appConfig.windowBounds : null;
  const win = new BrowserWindow({
    width: remembered?.width || 1220,
    height: remembered?.height || 860,
    ...(remembered && Number.isFinite(remembered.x) && Number.isFinite(remembered.y) ? { x: remembered.x, y: remembered.y } : {}),
    minWidth: 900,
    minHeight: 640,
    title: 'Nexus — Windows Checker',
    backgroundColor: '#111315',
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
      sandbox: true,
      backgroundThrottling: true
    }
  });
  mainWindow = win;
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', event => event.preventDefault());
  win.webContents.session.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
  win.webContents.on('console-message', (_event, level, message, line, sourceId) => { if (level >= 2) console.error(`[Nexus renderer] ${sourceId}:${line} ${message}`); });
  win.webContents.on('render-process-gone', (_event, details) => { console.error(`[Nexus renderer process] ${details.reason || 'unknown'} ${details.exitCode ?? ''}`); });
  win.on('close', event => {
    if (appConfig.closeToTray === true && !isQuitting) {
      event.preventDefault();
      win.hide();
    }
  });
  let boundsTimer = 0;
  const rememberBounds = () => {
    if (appConfig.rememberWindowBounds !== true || win.isDestroyed()) return;
    clearTimeout(boundsTimer);
    boundsTimer = setTimeout(() => {
      if (win.isDestroyed()) return;
      appConfig = { ...appConfig, windowBounds: win.getBounds() };
      try { updateConfig.saveConfig(app.getPath('userData'), appConfig); } catch (_) { /* Optional convenience only. */ }
    }, 250);
  };
  win.on('resize', rememberBounds);
  win.on('move', rememberBounds);
  win.loadFile('index.html');
  win.webContents.once('did-finish-load', () => {
    if (!splashWindow || splashWindow.isDestroyed()) { startupFinished = true; if (!win.isDestroyed() && !launchHidden()) win.show(); return; }
    splashProgress('interface', 54, 54, 'Interface loaded', 'Fonts, pages and settings are ready');
    runStartupSequence(win);
  });
  win.webContents.on('did-fail-load', () => {
    startupFinished = true;
    closeSplash();
    if (!win.isDestroyed() && !launchHidden()) win.show();
  });
  // Last resort: never leave anyone stuck on the startup screen.
  setTimeout(() => finishStartupSplash(win), SPLASH_FAILSAFE_MS);
  win.on('closed', () => { if (mainWindow === win) mainWindow = null; });
  return win;
}

app.whenReady().then(() => {
  ipcMain.handle('app:version', () => app.getVersion());
  ipcMain.handle('app:report-bug', () => {
    const title = encodeURIComponent(`Bug report — Nexus ${app.getVersion()}`);
    const body = encodeURIComponent(`## Nexus bug report\n\n**Nexus version:** ${app.getVersion()}\n**Windows version:** \n\n### What happened?\n\n### Steps to reproduce\n1. \n2. \n3. \n\n### Expected behavior\n\n### Additional details\n`);
    const url = `https://github.com/OfficalNexus/Nexus-App/issues/new?title=${title}&body=${body}`;
    return shell.openExternal(url).then(() => true).catch(() => false);
  });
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
  ipcMain.handle('updates:get-config', () => ({ beta: appConfig.betaUpdates === true, automatic: appConfig.automaticUpdateChecks === true }));
  ipcMain.handle('updates:set-automatic', (_event, enabled) => {
    const previous = appConfig;
    appConfig = { ...appConfig, automaticUpdateChecks: enabled === true };
    try { updateConfig.saveConfig(app.getPath('userData'), appConfig); }
    catch (_) { appConfig = previous; return { ok: false, automatic: previous.automaticUpdateChecks === true }; }
    return { ok: true, automatic: appConfig.automaticUpdateChecks === true };
  });
  ipcMain.handle('startup:get-preferences', () => ({
    startWithWindows: appConfig.startWithWindows === true,
    startMinimized: appConfig.startMinimized === true,
    openAutomatically: appConfig.openAutomatically !== false,
    closeToTray: appConfig.closeToTray === true
  }));
  ipcMain.handle('startup:set-preferences', (_event, preferences) => {
    const previous = appConfig;
    const next = preferences && typeof preferences === 'object' ? preferences : {};
    appConfig = {
      ...appConfig,
      startWithWindows: next.startWithWindows === true,
      startMinimized: next.startMinimized === true,
      openAutomatically: next.openAutomatically !== false,
      closeToTray: next.closeToTray === true
    };
    try {
      updateConfig.saveConfig(app.getPath('userData'), appConfig);
      applyStartupLoginItem();
      return { ok: true, startWithWindows: appConfig.startWithWindows, startMinimized: appConfig.startMinimized, openAutomatically: appConfig.openAutomatically, closeToTray: appConfig.closeToTray };
    } catch (_) {
      appConfig = previous;
      applyStartupLoginItem();
      return { ok: false, startWithWindows: previous.startWithWindows === true, startMinimized: previous.startMinimized === true, openAutomatically: previous.openAutomatically !== false, closeToTray: previous.closeToTray === true };
    }
  });
  ipcMain.handle('general:get-preferences', () => ({
    rememberWindowBounds: appConfig.rememberWindowBounds === true,
    showNotifications: appConfig.showNotifications !== false,
    openLastPage: appConfig.openLastPage === true,
    pauseBackgroundWhileGaming: appConfig.pauseBackgroundWhileGaming !== false
  }));
  ipcMain.handle('general:set-preferences', (_event, preferences) => {
    const previous = appConfig;
    const next = preferences && typeof preferences === 'object' ? preferences : {};
    appConfig = { ...appConfig, rememberWindowBounds: next.rememberWindowBounds === true, showNotifications: next.showNotifications !== false, openLastPage: next.openLastPage === true, pauseBackgroundWhileGaming: next.pauseBackgroundWhileGaming !== false };
    try {
      updateConfig.saveConfig(app.getPath('userData'), appConfig);
      return { ok: true, rememberWindowBounds: appConfig.rememberWindowBounds, showNotifications: appConfig.showNotifications, openLastPage: appConfig.openLastPage, pauseBackgroundWhileGaming: appConfig.pauseBackgroundWhileGaming };
    } catch (_) {
      appConfig = previous;
      return { ok: false, rememberWindowBounds: previous.rememberWindowBounds === true, showNotifications: previous.showNotifications !== false, openLastPage: previous.openLastPage === true, pauseBackgroundWhileGaming: previous.pauseBackgroundWhileGaming !== false };
    }
  });
  ipcMain.handle('general:reset', () => {
    appConfig = { ...updateConfig.DEFAULTS };
    try { updateConfig.saveConfig(app.getPath('userData'), appConfig); applyStartupLoginItem(); return { ok: true }; }
    catch (_) { return { ok: false }; }
  });
  // Game awareness: reads which programs are running (like Task Manager) so heavy tasks can wait. It never touches a game.
  ipcMain.handle('game:get', () => ({ enabled: appConfig.gameGuard !== false }));
  ipcMain.handle('game:set', (_event, enabled) => {
    const previous = appConfig;
    appConfig = { ...appConfig, gameGuard: enabled === true };
    try { updateConfig.saveConfig(app.getPath('userData'), appConfig); }
    catch (_) { appConfig = previous; return { ok: false, enabled: previous.gameGuard !== false }; }
    return { ok: true, enabled: appConfig.gameGuard !== false };
  });
  ipcMain.handle('game:detect', (_event, force) => (appConfig.gameGuard === false ? { supported: true, running: false, games: [], antiCheat: false, off: true } : gameguard.detect({ force: force === true })));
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
  ipcMain.handle('system:info', () => systemInfo.info());
  ipcMain.handle('system:live', () => systemInfo.live());
  ipcMain.handle('overlay:show', () => showOverlay());
  ipcMain.handle('overlay:hide', () => hideOverlay());
  ipcMain.handle('overlay:move', (_event, enabled) => setOverlayMoving(enabled));
  ipcMain.handle('overlay:settings', () => ({ ...overlaySettings }));
  ipcMain.handle('overlay:set-settings', (_event, settings) => {
    if (settings && typeof settings === 'object') overlaySettings = { ...overlaySettings, ...Object.fromEntries(Object.keys(overlaySettings).map(key => [key, settings[key] === true])) };
    if (overlayWindow && !overlayWindow.isDestroyed()) overlayWindow.webContents.send('overlay:settings', overlaySettings);
    return { ...overlaySettings };
  });
  ipcMain.handle('overlay:opacity', () => overlayOpacity);
  ipcMain.handle('overlay:set-opacity', (_event, value) => {
    const number = Number(value);
    if (Number.isFinite(number)) overlayOpacity = Math.max(0.05, Math.min(1, number));
    if (overlayWindow && !overlayWindow.isDestroyed()) overlayWindow.webContents.send('overlay:opacity', overlayOpacity);
    return overlayOpacity;
  });
  ipcMain.handle('overlay:default-position', () => resetOverlayPosition());
  ipcMain.handle('overlay:state', () => ({ visible: Boolean(overlayWindow && !overlayWindow.isDestroyed() && overlayWindow.isVisible()), moving: overlayMoving, opacity: overlayOpacity, settings: { ...overlaySettings } }));
  ipcMain.handle('memory:stats', () => memory.stats());
  ipcMain.handle('memory:trim', async () => {
    if (appConfig.gameGuard !== false) {
      const game = await gameguard.detect({ force: true });
      if (game && game.running) return { ok: false, paused: true, message: 'Memory trimming is paused while a game is running.' };
    }
    return memory.trimIdleApps();
  });
  ipcMain.handle('memory:purge-standby', async () => {
    if (appConfig.gameGuard !== false) {
      const game = await gameguard.detect({ force: true });
      if (game && game.running) return { ok: false, paused: true, message: 'Standby-memory purge is paused while a game is running.' };
    }
    return memory.purgeStandbyList();
  });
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
  applyStartupLoginItem();
  ipcMain.handle('splash:state', () => splashLast);
  createSplashWindow();
  const window = createWindow();
  createTray(window);
  splashProgress('interface', 30, 52, 'Loading the interface', 'Fonts, pages and settings');
  // Automatic update checks are opt-in. Manual checks remain available from the update button.
  if (app.isPackaged) setInterval(backgroundUpdateCheck, 4 * 60 * 60 * 1000);
  app.on('activate', () => {
    if (mainWindow && !mainWindow.isDestroyed()) { mainWindow.show(); mainWindow.focus(); }
    else { const window = createWindow(); createTray(window); }
  });
});

app.on('before-quit', () => {
  isQuitting = true;
  clearInterval(overlayTimer);
  overlayMoving = false;
  if (overlayWindow && !overlayWindow.isDestroyed()) overlayWindow.destroy();
  overlayWindow = null;
  if (tray) { tray.destroy(); tray = null; }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
