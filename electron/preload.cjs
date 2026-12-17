const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  isElectron: true,
  setSize: (width, height) => ipcRenderer.invoke('window:set-size', { width, height }),
  minimize: () => ipcRenderer.invoke('window:minimize'),
  close: () => ipcRenderer.invoke('window:close'),
  toggleAlwaysOnTop: () => ipcRenderer.invoke('window:toggle-always-on-top'),
  getAlwaysOnTop: () => ipcRenderer.invoke('window:get-always-on-top'),
  openExternal: (url) => ipcRenderer.invoke('shell:open-external', url),
  onAlwaysOnTopChanged: (callback) => {
    const handler = (_event, value) => callback(value);
    ipcRenderer.on('window:always-on-top-changed', handler);
    return () => ipcRenderer.removeListener('window:always-on-top-changed', handler);
  },
});
