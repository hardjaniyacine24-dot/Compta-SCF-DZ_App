
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('compta', {
  version: () => ipcRenderer.invoke('app:version'),

  companies: {
    list: () => ipcRenderer.invoke('companies:list'),
    add: data => ipcRenderer.invoke('companies:add', data)
  },

  accounts: {
    list: () => ipcRenderer.invoke('accounts:list')
  },

  dashboard: {
    summary: () => ipcRenderer.invoke('dashboard:summary')
  },

  journal: {
    list: filters => ipcRenderer.invoke('journal:list', filters),
    add: data => ipcRenderer.invoke('journal:add', data)
  }
});
