// Runs in a sandbox with context isolation. Exposes only two narrow actions to the page.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('qsApp', {
  setPinned: (on) => ipcRenderer.invoke('window:set-pinned', Boolean(on)),
  copy: (text) => ipcRenderer.invoke('clipboard:write', String(text))
});
