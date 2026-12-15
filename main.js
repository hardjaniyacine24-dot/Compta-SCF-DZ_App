const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const { initDatabase } = require('./src/database/db');

let db;
function createWindow() {
  const win = new BrowserWindow({
    width: 1440, height: 900, minWidth: 1100, minHeight: 700,
    backgroundColor: '#f3f6fa',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });
  win.loadFile(path.join(__dirname, 'src/renderer/index.html'));
}
app.whenReady().then(() => {
  db = initDatabase();
  registerIpc();
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });

function registerIpc() {
  ipcMain.handle('app:version', () => app.getVersion());
  ipcMain.handle('companies:list', () => db.prepare('SELECT * FROM companies ORDER BY name').all());
  ipcMain.handle('companies:add', (_, data) => {
    const q = db.prepare(`INSERT INTO companies(name, nif, nis, rc, address, phone, created_at)
      VALUES(@name,@nif,@nis,@rc,@address,@phone,datetime('now'))`);
    return q.run({
      name: clean(data.name), nif: clean(data.nif), nis: clean(data.nis),
      rc: clean(data.rc), address: clean(data.address), phone: clean(data.phone)
    });
  });
  ipcMain.handle('accounts:list', () => db.prepare('SELECT * FROM accounts ORDER BY account_number').all());
  ipcMain.handle('dashboard:summary', () => ({
    companies: db.prepare('SELECT COUNT(*) n FROM companies').get().n,
    accounts: db.prepare('SELECT COUNT(*) n FROM accounts').get().n,
    entries: db.prepare('SELECT COUNT(*) n FROM journal_entries').get().n
  }));
}
function clean(v) { return String(v ?? '').trim().slice(0, 500); }
