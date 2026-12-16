const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('compta', {
  version: () => ipcRenderer.invoke('app:version'),

  // المؤسسات
  companies: {
    list: () => ipcRenderer.invoke('companies:list'),
    add: data => ipcRenderer.invoke('companies:add', data)
  },

  // المخطط المحاسبي
  accounts: {
    list: () => ipcRenderer.invoke('accounts:list')
  },

  // لوحة التحكم
  dashboard: {
    summary: () => ipcRenderer.invoke('dashboard:summary')
  },

  // القيود المحاسبية
  journal: {
    list: filters =>
      ipcRenderer.invoke('journal:list', filters),

    add: data =>
      ipcRenderer.invoke('journal:add', data),

    get: id =>
      ipcRenderer.invoke('journal:get', id),

    update: (id, data) =>
      ipcRenderer.invoke('journal:update', id, data),

    delete: id =>
      ipcRenderer.invoke('journal:delete', id),

    // ترحيل القيد
    post: id =>
      ipcRenderer.invoke('journal:post', id)
  },

  // السنوات المالية
  fiscalYears: {
    list: companyId =>
      ipcRenderer.invoke('fiscal-years:list', companyId),

    add: data =>
      ipcRenderer.invoke('fiscal-years:add', data),

    close: id =>
      ipcRenderer.invoke('fiscal-years:close', id)
  }
});
