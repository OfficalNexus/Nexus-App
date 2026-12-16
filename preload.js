const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('aurora', {
  version: () => ipcRenderer.invoke('app:version'),
  reportBug: () => ipcRenderer.invoke('app:report-bug'),
  checkForUpdate: () => ipcRenderer.invoke('app:check-update'),
  getUpdateState: () => ipcRenderer.invoke('app:update-state'),
  getUpdateConfig: () => ipcRenderer.invoke('updates:get-config'),
  setAutomaticUpdateChecks: enabled => ipcRenderer.invoke('updates:set-automatic', Boolean(enabled)),
  getStartupPreferences: () => ipcRenderer.invoke('startup:get-preferences'),
  setStartupPreferences: preferences => ipcRenderer.invoke('startup:set-preferences', {
    startWithWindows: Boolean(preferences && preferences.startWithWindows),
    startMinimized: Boolean(preferences && preferences.startMinimized),
    openAutomatically: preferences ? preferences.openAutomatically !== false : true,
    closeToTray: Boolean(preferences && preferences.closeToTray)
  }),
  getGeneralPreferences: () => ipcRenderer.invoke('general:get-preferences'),
  setGeneralPreferences: preferences => ipcRenderer.invoke('general:set-preferences', {
    rememberWindowBounds: Boolean(preferences && preferences.rememberWindowBounds),
    showNotifications: preferences ? preferences.showNotifications !== false : true,
    openLastPage: Boolean(preferences && preferences.openLastPage),
    pauseBackgroundWhileGaming: preferences ? preferences.pauseBackgroundWhileGaming !== false : true
  }),
  resetAllPreferences: () => ipcRenderer.invoke('general:reset'),
  getGameConfig: () => ipcRenderer.invoke('game:get'),
  setGameGuard: enabled => ipcRenderer.invoke('game:set', Boolean(enabled)),
  detectGame: force => ipcRenderer.invoke('game:detect', Boolean(force)),
  setBetaUpdates: enabled => ipcRenderer.invoke('updates:set-beta', Boolean(enabled)),
  installUpdate: () => ipcRenderer.invoke('app:install-update'),
  onUpdateState: callback => {
    const listener = (_event, state) => callback(state);
    ipcRenderer.on('update:state', listener);
    return () => ipcRenderer.removeListener('update:state', listener);
  },
  scanDevices: () => ipcRenderer.invoke('devices:scan'),
  systemInfo: () => ipcRenderer.invoke('system:info'),
  systemInfoLive: () => ipcRenderer.invoke('system:live'),
  overlayShow: () => ipcRenderer.invoke('overlay:show'),
  overlayHide: () => ipcRenderer.invoke('overlay:hide'),
  overlayMove: enabled => ipcRenderer.invoke('overlay:move', Boolean(enabled)),
  overlaySettings: () => ipcRenderer.invoke('overlay:settings'),
  setOverlaySettings: settings => ipcRenderer.invoke('overlay:set-settings', settings || {}),
  overlayOpacity: () => ipcRenderer.invoke('overlay:opacity'),
  setOverlayOpacity: value => ipcRenderer.invoke('overlay:set-opacity', Number(value)),
  overlayDefaultPosition: () => ipcRenderer.invoke('overlay:default-position'),
  overlayState: () => ipcRenderer.invoke('overlay:state'),
  isAdmin: () => ipcRenderer.invoke('app:is-admin'),
  appsState: () => ipcRenderer.invoke('apps:state'),
  appsCheck: (accepted, force) => ipcRenderer.invoke('apps:check', Boolean(accepted), Boolean(force)),
  appsUpdate: id => ipcRenderer.invoke('apps:update', String(id)),
  onAppsProgress: callback => {
    const listener = (_event, update) => callback(update);
    ipcRenderer.on('apps:progress', listener);
    return () => ipcRenderer.removeListener('apps:progress', listener);
  },
  startupList: () => ipcRenderer.invoke('startup:list'),
  startupSet: (id, enabled) => ipcRenderer.invoke('startup:set', String(id), Boolean(enabled)),
  healthList: () => ipcRenderer.invoke('health:list'),
  healthRun: () => ipcRenderer.invoke('health:run'),
  healthOpen: key => ipcRenderer.invoke('health:open', String(key)),
  memoryStats: () => ipcRenderer.invoke('memory:stats'),
  memoryTrim: () => ipcRenderer.invoke('memory:trim'),
  memoryPurgeStandby: () => ipcRenderer.invoke('memory:purge-standby'),
  onHealthProgress: callback => {
    const listener = (_event, update) => callback(update);
    ipcRenderer.on('health:progress', listener);
    return () => ipcRenderer.removeListener('health:progress', listener);
  },
  cleanScan: () => ipcRenderer.invoke('clean:scan'),
  cleanRun: id => ipcRenderer.invoke('clean:run', id),
  discoverGames: () => ipcRenderer.invoke('games:discover'),
  optimizeGame: game => ipcRenderer.invoke('games:optimize', game),
  restoreGame: game => ipcRenderer.invoke('games:restore', game),
  relaunch: () => ipcRenderer.invoke('app:relaunch'),
  window: {
    minimize: () => ipcRenderer.invoke('window:minimize'),
    toggleMaximize: () => ipcRenderer.invoke('window:toggle-maximize'),
    close: () => ipcRenderer.invoke('window:close')
  }
});
