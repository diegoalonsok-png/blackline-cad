const { app, BrowserWindow, shell, session } = require('electron');
const ORIGIN = 'https://blackline-cad.org';
// The sign-in page lives on the account API. It must open inside the app so the session cookie
// lands in this app's profile (the trial and the paid plan are tied to that account).
// Payment pages (Stripe, Mercado Pago) are not trusted here and open in the system browser.
const API_ORIGIN = 'https://api.blackline-cad.org';
function trusted(url) { try { const o = new URL(url).origin; return o === ORIGIN || o === API_ORIGIN; } catch { return false; } }
function external(url) { try { if (new URL(url).protocol === 'https:') shell.openExternal(url).catch(console.error); } catch {} }
function createWindow() {
  const win = new BrowserWindow({ width: 1440, height: 900, backgroundColor: '#0c1216', autoHideMenuBar: true, webPreferences: { nodeIntegration: false, contextIsolation: true, sandbox: true, webSecurity: true } });
  win.webContents.on('will-navigate', (event, url) => { if (!trusted(url)) { event.preventDefault(); external(url); } });
  win.webContents.setWindowOpenHandler(({url}) => { if (trusted(url)) return {action:'allow',overrideBrowserWindowOptions:{webPreferences:{nodeIntegration:false,contextIsolation:true,sandbox:true}}}; external(url); return {action:'deny'}; });
  win.webContents.on('will-redirect', (event, url) => { if (!trusted(url)) { event.preventDefault(); external(url); } });
  win.webContents.on('render-process-gone', (_event, details) => { console.error('CAD renderer exited:', details.reason); });
  // Sin conexión: explica el motivo y deja reintentar, en lugar de una ventana vacía.
  win.webContents.on('did-fail-load', (_event, code, _desc, _url, isMainFrame) => {
    if (!isMainFrame || code === -3) return;
    win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent('<meta charset="utf-8"><body style="margin:0;height:100vh;display:grid;place-content:center;text-align:center;background:#0c1216;color:#edf1f5;font:18px system-ui"><h1>CAD2D3D BIM</h1><p>Sin conexión a Internet. / No Internet connection.</p><p><a style="color:#8fd0ff" href="' + ORIGIN + '">Reintentar / Retry</a></p>')).catch(console.error);
  });
  // Interfaz un 4 % más chica que el tamaño del navegador (pedido del usuario); nítida porque la escala es nativa.
  win.webContents.on('did-finish-load', () => { if (win.webContents.getZoomFactor() === 1) win.webContents.setZoomFactor(0.96); });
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
