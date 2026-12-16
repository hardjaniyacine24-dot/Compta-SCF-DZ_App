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
    // عرض قائمة القيود
    list: filters => ipcRenderer.invoke('journal:list', filters),

    // إضافة قيد
    add: data => ipcRenderer.invoke('journal:add', data),

    // عرض تفاصيل قيد
    get: id => ipcRenderer.invoke('journal:get', id),

    // تعديل قيد غير مرحّل
    update: (id, data) =>
      ipcRenderer.invoke('journal:update', id, data),

    // حذف قيد غير مرحّل
    delete: id => ipcRenderer.invoke('journal:delete', id)
  }
});
