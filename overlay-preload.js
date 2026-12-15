const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('nexusOverlay', {
  onMetrics: callback => { const listener = (_event, metrics) => callback(metrics); ipcRenderer.on('overlay:metrics', listener); return () => ipcRenderer.removeListener('overlay:metrics', listener); },
  onSettings: callback => { const listener = (_event, settings) => callback(settings); ipcRenderer.on('overlay:settings', listener); return () => ipcRenderer.removeListener('overlay:settings', listener); },
  onOpacity: callback => { const listener = (_event, opacity) => callback(opacity); ipcRenderer.on('overlay:opacity', listener); return () => ipcRenderer.removeListener('overlay:opacity', listener); }
});
