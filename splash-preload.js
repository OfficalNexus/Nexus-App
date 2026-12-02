const { contextBridge, ipcRenderer } = require('electron');

// The startup screen only receives progress; it can never ask the main process to do anything.
contextBridge.exposeInMainWorld('nexusSplash', {
  getState: () => ipcRenderer.invoke('splash:state'),
  onProgress: callback => { ipcRenderer.on('splash:progress', (_event, data) => callback(data)); },
  onExit: callback => { ipcRenderer.on('splash:exit', () => callback()); }
});
