const { app, BrowserWindow, shell, session } = require('electron');
const ORIGIN = 'https://blackline-cad.org';
function trusted(url) { try { return new URL(url).origin === ORIGIN; } catch { return false; } }
function external(url) { try { if (new URL(url).protocol === 'https:') shell.openExternal(url).catch(console.error); } catch {} }
function createWindow() {
  const win = new BrowserWindow({ width: 1440, height: 900, backgroundColor: '#0c1216', autoHideMenuBar: true, webPreferences: { nodeIntegration: false, contextIsolation: true, sandbox: true, webSecurity: true } });
  win.webContents.on('will-navigate', (event, url) => { if (!trusted(url)) { event.preventDefault(); external(url); } });
  win.webContents.setWindowOpenHandler(({url}) => { if (trusted(url)) return {action:'allow',overrideBrowserWindowOptions:{webPreferences:{nodeIntegration:false,contextIsolation:true,sandbox:true}}}; external(url); return {action:'deny'}; });
  win.webContents.on('will-redirect', (event, url) => { if (!trusted(url)) { event.preventDefault(); external(url); } });
  win.webContents.on('render-process-gone', (_event, details) => { console.error('CAD renderer exited:', details.reason); });
  win.loadURL(ORIGIN).catch(console.error);
}
app.whenReady().then(() => {
  session.defaultSession.setPermissionRequestHandler((_wc, _permission, callback) => callback(false));
  app.on('web-contents-created', (_event, contents) => {
    contents.on('will-attach-webview', event => event.preventDefault());
  });
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
