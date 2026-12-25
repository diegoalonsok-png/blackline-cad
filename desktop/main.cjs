const { app, BrowserWindow, Menu, shell, session, ipcMain, dialog, net } = require('electron');
const path = require('node:path'), fs = require('node:fs'), os = require('node:os'), { execFile } = require('node:child_process');
const ORIGIN = 'https://blackline-cad.org';
// The sign-in page lives on the account API. It must open inside the app so the session cookie
// lands in this app's profile (the trial and the paid plan are tied to that account).
// Payment pages (Stripe, Mercado Pago) are not trusted here and open in the system browser.
const FIXED = require('./suite.cjs'), remote = require('./remote.cjs'); let SUITE = FIXED;
const API_ORIGIN = 'https://api.blackline-cad.org';
function trusted(url) { try { const o = new URL(url).origin; return o === ORIGIN || o === API_ORIGIN; } catch { return false; } }
function external(url) { try { if (new URL(url).protocol === 'https:') shell.openExternal(url).catch(console.error); } catch {} }

// ---- Render con Blender instalado en la computadora del usuario (gratis, local) ----
const BLENDER_PREFS = () => path.join(app.getPath('userData'), 'blender.json');
function blenderCandidates() {
  const list = [];
  try { const saved = JSON.parse(fs.readFileSync(BLENDER_PREFS(), 'utf8')).path; if (saved) list.push(saved); } catch {}
  if (process.platform === 'darwin') list.push('/Applications/Blender.app/Contents/MacOS/Blender', path.join(os.homedir(), 'Applications/Blender.app/Contents/MacOS/Blender'));
  if (process.platform === 'win32') {
    for (const root of [process.env.ProgramFiles, process.env['ProgramFiles(x86)']].filter(Boolean)) {
      const base = path.join(root, 'Blender Foundation');
      try { for (const d of fs.readdirSync(base).sort().reverse()) list.push(path.join(base, d, 'blender.exe')); } catch {}
    }
  }
  if (process.platform === 'linux') list.push('/usr/bin/blender', '/usr/local/bin/blender', '/snap/bin/blender');
  return list;
}
function findBlender() { return blenderCandidates().find(p => { try { return fs.statSync(p).isFile(); } catch { return false; } }) || null; }
function fromSite(event) { try { return new URL(event.senderFrame.url).origin === ORIGIN; } catch { return false; } }
let blenderBusy = false;
ipcMain.handle('blender:available', (event) => fromSite(event) ? { found: !!findBlender() } : { found: false });
ipcMain.handle('blender:choose', async (event) => {
  if (!fromSite(event)) return { found: false };
  const r = await dialog.showOpenDialog({ title: 'Elegí el programa Blender', properties: ['openFile'], filters: process.platform === 'win32' ? [{ name: 'Blender', extensions: ['exe'] }] : [] });
  if (r.canceled || !r.filePaths[0]) return { found: !!findBlender() };
  let p = r.filePaths[0]; if (p.endsWith('.app')) p = path.join(p, 'Contents/MacOS/Blender');
  fs.writeFileSync(BLENDER_PREFS(), JSON.stringify({ path: p })); return { found: !!findBlender() };
});
ipcMain.handle('blender:render', async (event, job) => {
  if (!fromSite(event)) throw new Error('Origen no permitido');
  const exe = findBlender(); if (!exe) return { error: 'missing' };
  if (blenderBusy) return { error: 'busy' };
  const style = ['croquis', 'blanco', 'color'].includes(job?.style) ? job.style : 'color';
  const glb = job?.glb instanceof Uint8Array ? job.glb : null; if (!glb || glb.byteLength > 200e6) throw new Error('Escena inválida');
  const num = (v, d) => Number.isFinite(Number(v)) ? Number(v) : d, vec = (a) => Array.isArray(a) && a.length === 3 ? a.map(v => num(v, 0)) : [0, 0, 0];
  const cam = { position: vec(job.camera?.position), target: vec(job.camera?.target), fov: num(job.camera?.fov, 35), ortho: !!job.camera?.ortho, orthoScale: num(job.camera?.orthoScale, 20),
    sunAzimuth: num(job.camera?.sunAzimuth, 215), sunElevation: num(job.camera?.sunElevation, 42),
    width: Math.min(3840, Math.max(320, Math.round(num(job.camera?.width, 1600)))), height: Math.min(2160, Math.max(240, Math.round(num(job.camera?.height, 1000)))), samples: Math.min(256, Math.max(8, Math.round(num(job.camera?.samples, 64)))) };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cad2d3d-render-'));
  const scene = path.join(dir, 'escena.glb'), script = path.join(dir, 'render.py'), out = path.join(dir, 'render.png');
  fs.writeFileSync(scene, glb); fs.writeFileSync(script, fs.readFileSync(path.join(__dirname, 'blender-render.py')));
  blenderBusy = true;
  try {
    await new Promise((resolve, reject) => execFile(exe, ['-b', '--factory-startup', '-P', script, '--', scene, style, JSON.stringify(cam), out], { timeout: 15 * 60 * 1000, maxBuffer: 32 * 1024 * 1024 }, (err) => err ? reject(err) : resolve()));
    return { png: new Uint8Array(fs.readFileSync(out)) };
  } catch (e) { return { error: 'failed', detail: String(e.message || e).slice(0, 400) }; }
  finally { blenderBusy = false; try { fs.rmSync(dir, { recursive: true, force: true }); } catch {} }
});

// ---- La suite: cada programa en su ventana ----
const PREFS = () => path.join(app.getPath('userData'), 'suite.json');
function prefs() { try { return JSON.parse(fs.readFileSync(PREFS(), 'utf8')) || {}; } catch { return {}; } }
function savePrefs(p) { try { fs.writeFileSync(PREFS(), JSON.stringify({ ...prefs(), ...p })); } catch (e) { console.error(e); } }
const spanish = () => /^es/i.test(app.getLocale()), word = (en, es) => spanish() ? es : en;
const windows = new Map(); let launcher = null;
const iconOf = (id, ext) => app.isPackaged ? path.join(process.resourcesPath, 'icons', id + '.' + ext) : path.join(__dirname, 'icons', id + '.' + ext);
const iconUrl = (a) => FIXED.some(b => b.id === a.id) ? 'icons/' + a.id + '.png' : a.icon ? ORIGIN + a.icon : 'icons/cad.png', iconId = (id) => FIXED.some(b => b.id === id) ? id : 'cad';
const asked = (argv) => SUITE.find(a => argv.includes('--app=' + a.id));
function front(win) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); return win; }
function openApp(id) {
  const a = SUITE.find(a => a.id === id) || SUITE[0], old = windows.get(a.id);
  if (old && !old.isDestroyed()) return front(old);
  const win = createWindow(a); windows.set(a.id, win); win.on('closed', () => windows.delete(a.id)); return win;
}
function openLauncher() {
  if (launcher && !launcher.isDestroyed()) return front(launcher);
  launcher = new BrowserWindow({ width: 960, height: 700, minWidth: 420, minHeight: 420, title: 'Blackline', backgroundColor: '#17191b', autoHideMenuBar: true, icon: process.platform === 'darwin' ? undefined : iconOf('cad', 'png'), webPreferences: { nodeIntegration: false, contextIsolation: true, sandbox: true, preload: path.join(__dirname, 'launcher-preload.cjs') } });
  launcher.webContents.on('will-navigate', e => e.preventDefault()); launcher.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  launcher.on('closed', () => { launcher = null; }); launcher.loadFile(path.join(__dirname, 'launcher.html')).catch(console.error); return launcher;
}
const fromLauncher = (event) => !!launcher && !launcher.isDestroyed() && event.sender === launcher.webContents;
ipcMain.handle('suite:list', (event) => fromLauncher(event) ? { apps: SUITE.map(a => ({ id: a.id, name: a.name, es: a.es, en: a.en, icon: iconUrl(a) })), es: spanish(), startCad: prefs().start === 'cad', version: app.getVersion(), ready: news } : null);
ipcMain.handle('suite:open', (event, id) => { if (fromLauncher(event) && SUITE.some(a => a.id === id)) openApp(id); });
ipcMain.handle('suite:start', (event, on) => { if (fromLauncher(event)) savePrefs({ start: on ? 'cad' : 'suite' }); });
// ---- Al día: los programas salen de la lista del sitio y la aplicación se renueva sola ----
// El contenido de cada programa ya es siempre el publicado: se lee de blackline-cad.org al abrirlo.
// Windows y Linux (AppImage) bajan la versión nueva y la ponen al cerrar; la copia de Microsoft Store la renueva la tienda;
// macOS y el paquete .deb avisan y abren la descarga, porque el sistema no deja reemplazarlos sin firma comercial o sin permiso.
let news = null, updater = null; const FEED = () => (process.platform === 'win32' ? 'windows-' : 'linux-') + process.arch;
const kind = () => process.platform === 'darwin' ? (Number(process.versions.electron.split('.')[0]) < 40 ? 'mac-legacy' : process.arch === 'arm64' ? 'mac-arm64' : 'mac-intel') : process.platform === 'linux' && !process.env.APPIMAGE ? 'linux-deb' : null;
function tell(n) { news = n; menus(); if (launcher && !launcher.isDestroyed()) launcher.webContents.send('suite:changed'); }
function setSuite(list) { if (!list || JSON.stringify(list) === JSON.stringify(SUITE)) return; SUITE = list; menus(); if (launcher && !launcher.isDestroyed()) launcher.webContents.send('suite:changed'); }
async function refresh() {
  try {
    const r = await net.fetch(ORIGIN + '/suite.json', { cache: 'no-store', signal: AbortSignal.timeout(15000) }); if (!r.ok) return; const j = await r.json(), list = remote.apps(j);
    if (list) { savePrefs({ apps: list }); setSuite(list); }
    const k = kind(), u = k && !process.windowsStore && remote.update(j, app.getVersion(), k);
    if (u) { const first = prefs().told !== u.version; tell({ version: u.version, url: u.url }); if (first) { savePrefs({ told: u.version }); const a = await dialog.showMessageBox({ type: 'info', title: 'Blackline', message: word('Version ', 'Versión ') + u.version, detail: word('A new version of the suite is ready to download.', 'Hay una versión nueva de la suite para descargar.'), buttons: [word('Download', 'Descargar'), word('Later', 'Más tarde')], defaultId: 0, cancelId: 1 }); if (a.response === 0) external(u.url); } }
  } catch (e) { console.error('suite.json:', e.message); }
}
function selfUpdate(feed = ORIGIN + '/app-updates/' + FEED() + '/') {
  if (!app.isPackaged || process.windowsStore || process.platform === 'darwin' || process.platform === 'linux' && !process.env.APPIMAGE) return null;
  if (!updater) {
    updater = require('electron-updater').autoUpdater; Object.assign(updater, { autoDownload: true, autoInstallOnAppQuit: true, disableDifferentialDownload: true, allowDowngrade: false, logger: null });
    updater.setFeedURL({ provider: 'generic', url: feed }); updater.on('update-downloaded', i => tell({ version: i.version, restart: true })); updater.on('error', e => console.error('update:', e.message));
  }
  return updater.checkForUpdates().catch(e => { console.error('update:', e.message); return null; });
}
function applyNews() { if (news?.restart) updater.quitAndInstall(true, true); else if (news?.url) external(news.url); }
ipcMain.handle('suite:update', (event) => { if (fromLauncher(event)) applyNews(); });
async function lookNow() { await refresh(); await selfUpdate(); if (!news) dialog.showMessageBox({ type: 'info', title: 'Blackline', message: word('Version ', 'Versión ') + app.getVersion(), detail: process.windowsStore ? word('Microsoft Store keeps this copy up to date.', 'Microsoft Store mantiene al día esta copia.') : word('This is the latest version. The programs always open as published on the site.', 'Es la última versión. Los programas se abren siempre como están publicados en el sitio.') }); }
function menus() {
  const list = SUITE.map((a, i) => ({ label: a.name, ...(i < 9 ? { accelerator: 'CmdOrCtrl+Alt+' + (i + 1) } : {}), click: () => openApp(a.id) })), all = { label: word('All programs', 'Todos los programas'), accelerator: 'CmdOrCtrl+Alt+0', click: () => openLauncher() };
  Menu.setApplicationMenu(Menu.buildFromTemplate([...(process.platform === 'darwin' ? [{ role: 'appMenu' }] : []), { label: word('Programs', 'Programas'), submenu: [all, { type: 'separator' }, ...list] }, { role: 'editMenu' }, { role: 'viewMenu' }, { role: 'windowMenu' }, { label: word('Help', 'Ayuda'), submenu: [...(news ? [{ label: news.restart ? word('Restart and update to ', 'Reiniciar y actualizar a ') + news.version : word('Download version ', 'Descargar la versión ') + news.version, click: applyNews }, { type: 'separator' }] : []), { label: word('Check for updates', 'Buscar actualizaciones'), click: lookNow }, { label: word('Version ', 'Versión ') + app.getVersion(), enabled: false }] }]));
  if (process.platform === 'darwin') app.dock?.setMenu(Menu.buildFromTemplate([all, { type: 'separator' }, ...list.map(({ label, click }) => ({ label, click }))]));
  if (process.platform === 'win32') app.setUserTasks(SUITE.map(a => ({ program: process.execPath, arguments: '--app=' + a.id, iconPath: iconOf(iconId(a.id), 'ico'), iconIndex: 0, title: a.name, description: spanish() ? a.es : a.en })));
}

function createWindow(suiteApp) {
  const HOME = ORIGIN + suiteApp.path, size = prefs()['size-' + suiteApp.id] || {}, side = (v, d) => Number.isFinite(v) ? Math.max(480, Math.min(6000, v)) : d;
  const win = new BrowserWindow({ width: side(size.width, 1440), height: side(size.height, 900), title: suiteApp.name, icon: process.platform === 'darwin' ? undefined : iconOf(iconId(suiteApp.id), process.platform === 'win32' ? 'ico' : 'png'), backgroundColor: '#0c1216', autoHideMenuBar: true, webPreferences: { nodeIntegration: false, contextIsolation: true, sandbox: true, webSecurity: true, preload: path.join(__dirname, 'preload.cjs') } });
  win.on('close', () => { if (!win.isMaximized() && !win.isFullScreen()) { const [width, height] = win.getSize(); savePrefs({ ['size-' + suiteApp.id]: { width, height } }); } });
  // En Windows cada programa se agrupa y se ancla por separado en la barra de tareas.
  if (process.platform === 'win32') win.setAppDetails({ appId: 'org.blackline.cad' + (suiteApp.id === 'cad' ? '' : '.' + suiteApp.id), appIconPath: iconOf(iconId(suiteApp.id), 'ico'), appIconIndex: 0, relaunchCommand: `"${process.execPath}" --app=${suiteApp.id}`, relaunchDisplayName: suiteApp.name });
  win.webContents.on('will-navigate', (event, url) => { if (!trusted(url)) { event.preventDefault(); external(url); } });
  win.webContents.setWindowOpenHandler(({url}) => { if (trusted(url)) return {action:'allow',overrideBrowserWindowOptions:{webPreferences:{nodeIntegration:false,contextIsolation:true,sandbox:true}}}; external(url); return {action:'deny'}; });
  win.webContents.on('will-redirect', (event, url) => { if (!trusted(url)) { event.preventDefault(); external(url); } });
  win.webContents.on('render-process-gone', (_event, details) => { console.error('CAD renderer exited:', details.reason); });
  // Sin conexión: explica el motivo y deja reintentar, en lugar de una ventana vacía.
  win.webContents.on('did-fail-load', (_event, code, _desc, _url, isMainFrame) => {
    if (!isMainFrame || code === -3) return;
    win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent('<meta charset="utf-8"><body style="margin:0;height:100vh;display:grid;place-content:center;text-align:center;background:#0c1216;color:#edf1f5;font:18px system-ui"><h1>' + suiteApp.name + '</h1><p>Sin conexión a Internet. / No Internet connection.</p><p><a style="color:#8fd0ff" href="' + HOME + '">Reintentar / Retry</a></p>')).catch(console.error);
  });
  // Interfaz un 4 % más chica que el tamaño del navegador (pedido del usuario); nítida porque la escala es nativa.
  win.webContents.on('did-finish-load', () => { if (win.webContents.getZoomFactor() === 1) win.webContents.setZoomFactor(0.96); });
  win.loadURL(HOME).catch(console.error);
  return win;
}
// Comprobación automática (--smoke): abre cada programa y sale con error si alguno no responde.
async function smoke() {
  let bad = 0; await refresh(); const show = openLauncher(); await new Promise(ok => show.webContents.once('did-finish-load', ok));
  const cards = await show.webContents.executeJavaScript("new Promise(r=>setTimeout(()=>r(document.querySelectorAll('#apps button').length),800))"); if (cards !== SUITE.length) bad++; const log = [['launcher', cards]];
  for (const a of SUITE) {
    const win = openApp(a.id), code = await new Promise(ok => { const t = setTimeout(() => ok(0), 60000); win.webContents.on('did-navigate', (_e, _u, status) => { clearTimeout(t); ok(status); }); });
    await new Promise(ok => setTimeout(ok, 2500)); const ok = code >= 200 && code < 400 && win.webContents.getURL().startsWith(ORIGIN); if (!ok) bad++; log.push([a.id, code, win.webContents.getTitle()]); win.destroy();
  }
  log.push(['version', app.getVersion(), bad ? 'FALLA' : 'BIEN']); const said = log.map(l => 'SMOKE ' + l.join(' ')).join('\n'); console.log(said); if (process.env.BLACKLINE_LOG) fs.writeFileSync(process.env.BLACKLINE_LOG, said);
  app.exit(bad ? 1 : 0);
}
// --smoke-update: comprueba la renovación contra un servidor de prueba de este mismo equipo.
async function smokeUpdate() {
  const feed = process.env.BLACKLINE_FEED || ''; if (!/^http:\/\/127\.0\.0\.1:\d+\/$/.test(feed)) return app.exit(2);
  const done = setTimeout(() => app.exit(3), 240000); selfUpdate(feed); if (!updater) return app.exit(4);
  updater.on('update-downloaded', i => { clearTimeout(done); if (process.env.BLACKLINE_LOG) fs.writeFileSync(process.env.BLACKLINE_LOG, 'UPDATE ' + i.version); updater.autoInstallOnAppQuit = false; app.exit(0); }); updater.on('error', e => { if (process.env.BLACKLINE_LOG) fs.writeFileSync(process.env.BLACKLINE_LOG, 'ERROR ' + e.message); app.exit(5); });
}
if (!app.requestSingleInstanceLock()) app.quit();
else {
  // Otro acceso directo con el programa ya abierto: se muestra ese programa en esta misma sesión.
  app.on('second-instance', (_event, argv) => { const a = asked(argv); if (a) openApp(a.id); else if (prefs().start === 'cad') openApp('cad'); else openLauncher(); });
  app.whenReady().then(() => {
    // Micrófono para dictar en Mind, pantalla completa y copiar; sólo para el propio sitio. Todo lo demás queda negado.
    const may = (wc, permission, details) => trusted(details?.requestingUrl || details?.securityOrigin || wc?.getURL() || '') && (['fullscreen', 'clipboard-sanitized-write', 'persistent-storage', 'pointerLock'].includes(permission) || permission === 'media' && (details?.mediaTypes || []).length > 0 && details.mediaTypes.every(t => t === 'audio'));
    session.defaultSession.setPermissionRequestHandler((wc, permission, callback, details) => callback(may(wc, permission, details)));
    app.on('web-contents-created', (_event, contents) => { contents.on('will-attach-webview', event => event.preventDefault()); });
    const kept = remote.apps(prefs()); if (kept) SUITE = kept; menus();
    if (process.argv.includes('--smoke-update')) return smokeUpdate();
    if (process.argv.includes('--smoke')) return smoke().catch(e => { console.error(e); app.exit(1); });
    const a = asked(process.argv), start = () => a ? openApp(a.id) : prefs().start === 'cad' ? openApp('cad') : openLauncher();
    start(); refresh(); setTimeout(selfUpdate, 15000); setInterval(() => { refresh(); if (!news) selfUpdate(); }, 6 * 3600e3); app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) start(); });
  });
}
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
