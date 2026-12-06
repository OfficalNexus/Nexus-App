const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('aurora', {
  version: () => ipcRenderer.invoke('app:version'),
  checkForUpdate: () => ipcRenderer.invoke('app:check-update'),
  getUpdateState: () => ipcRenderer.invoke('app:update-state'),
  getUpdateConfig: () => ipcRenderer.invoke('updates:get-config'),
  setBetaUpdates: enabled => ipcRenderer.invoke('updates:set-beta', Boolean(enabled)),
  installUpdate: () => ipcRenderer.invoke('app:install-update'),
  onUpdateState: callback => {
    const listener = (_event, state) => callback(state);
    ipcRenderer.on('update:state', listener);
    return () => ipcRenderer.removeListener('update:state', listener);
  },
  scanDevices: () => ipcRenderer.invoke('devices:scan'),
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
