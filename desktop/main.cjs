const { app, BrowserWindow, Menu, shell, session, ipcMain, dialog } = require('electron');
const path = require('node:path'), fs = require('node:fs'), os = require('node:os'), { execFile } = require('node:child_process');
const ORIGIN = 'https://blackline-cad.org';
// The sign-in page lives on the account API. It must open inside the app so the session cookie
// lands in this app's profile (the trial and the paid plan are tied to that account).
// Payment pages (Stripe, Mercado Pago) are not trusted here and open in the system browser.
const SUITE = require('./suite.cjs');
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
const asked = (argv) => SUITE.find(a => argv.includes('--app=' + a.id));
function front(win) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); return win; }
function openApp(id) {
  const a = SUITE.find(a => a.id === id) || SUITE[0], old = windows.get(a.id);
  if (old && !old.isDestroyed()) return front(old);
  const win = createWindow(a); windows.set(a.id, win); win.on('closed', () => windows.delete(a.id)); return win;
}
function openLauncher() {
  if (launcher && !launcher.isDestroyed()) return front(launcher);
  launcher = new BrowserWindow({ width: 900, height: 620, minWidth: 420, minHeight: 420, title: 'Blackline', backgroundColor: '#17191b', autoHideMenuBar: true, icon: process.platform === 'darwin' ? undefined : iconOf('cad', 'png'), webPreferences: { nodeIntegration: false, contextIsolation: true, sandbox: true, preload: path.join(__dirname, 'launcher-preload.cjs') } });
  launcher.webContents.on('will-navigate', e => e.preventDefault()); launcher.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  launcher.on('closed', () => { launcher = null; }); launcher.loadFile(path.join(__dirname, 'launcher.html')).catch(console.error); return launcher;
}
const fromLauncher = (event) => !!launcher && !launcher.isDestroyed() && event.sender === launcher.webContents;
ipcMain.handle('suite:list', (event) => fromLauncher(event) ? { apps: SUITE.map(({ id, name, es, en }) => ({ id, name, es, en })), es: spanish(), startCad: prefs().start === 'cad' } : null);
ipcMain.handle('suite:open', (event, id) => { if (fromLauncher(event) && SUITE.some(a => a.id === id)) openApp(id); });
ipcMain.handle('suite:start', (event, on) => { if (fromLauncher(event)) savePrefs({ start: on ? 'cad' : 'suite' }); });
function menus() {
  const list = SUITE.map((a, i) => ({ label: a.name, accelerator: 'CmdOrCtrl+Alt+' + (i + 1), click: () => openApp(a.id) })), all = { label: word('All programs', 'Todos los programas'), accelerator: 'CmdOrCtrl+Alt+0', click: () => openLauncher() };
  Menu.setApplicationMenu(Menu.buildFromTemplate([...(process.platform === 'darwin' ? [{ role: 'appMenu' }] : []), { label: word('Programs', 'Programas'), submenu: [all, { type: 'separator' }, ...list] }, { role: 'editMenu' }, { role: 'viewMenu' }, { role: 'windowMenu' }]));
  if (process.platform === 'darwin') app.dock?.setMenu(Menu.buildFromTemplate([all, { type: 'separator' }, ...list.map(({ label, click }) => ({ label, click }))]));
  if (process.platform === 'win32') app.setUserTasks(SUITE.map(a => ({ program: process.execPath, arguments: '--app=' + a.id, iconPath: iconOf(a.id, 'ico'), iconIndex: 0, title: a.name, description: spanish() ? a.es : a.en })));
}

function createWindow(suiteApp) {
  const HOME = ORIGIN + suiteApp.path, size = prefs()['size-' + suiteApp.id] || {}, side = (v, d) => Number.isFinite(v) ? Math.max(480, Math.min(6000, v)) : d;
  const win = new BrowserWindow({ width: side(size.width, 1440), height: side(size.height, 900), title: suiteApp.name, icon: process.platform === 'darwin' ? undefined : iconOf(suiteApp.id, process.platform === 'win32' ? 'ico' : 'png'), backgroundColor: '#0c1216', autoHideMenuBar: true, webPreferences: { nodeIntegration: false, contextIsolation: true, sandbox: true, webSecurity: true, preload: path.join(__dirname, 'preload.cjs') } });
  win.on('close', () => { if (!win.isMaximized() && !win.isFullScreen()) { const [width, height] = win.getSize(); savePrefs({ ['size-' + suiteApp.id]: { width, height } }); } });
  // En Windows cada programa se agrupa y se ancla por separado en la barra de tareas.
  if (process.platform === 'win32') win.setAppDetails({ appId: 'org.blackline.cad' + (suiteApp.id === 'cad' ? '' : '.' + suiteApp.id), appIconPath: iconOf(suiteApp.id, 'ico'), appIconIndex: 0, relaunchCommand: `"${process.execPath}" --app=${suiteApp.id}`, relaunchDisplayName: suiteApp.name });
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
  let bad = 0; const show = openLauncher(); await new Promise(ok => show.webContents.once('did-finish-load', ok));
  const cards = await show.webContents.executeJavaScript("new Promise(r=>setTimeout(()=>r(document.querySelectorAll('#apps button').length),800))"); if (cards !== SUITE.length) bad++; console.log('SMOKE launcher', cards);
  for (const a of SUITE) {
    const win = openApp(a.id), code = await new Promise(ok => { const t = setTimeout(() => ok(0), 60000); win.webContents.on('did-navigate', (_e, _u, status) => { clearTimeout(t); ok(status); }); });
    await new Promise(ok => setTimeout(ok, 2500)); const ok = code >= 200 && code < 400 && win.webContents.getURL().startsWith(ORIGIN); if (!ok) bad++; console.log('SMOKE', a.id, code, win.webContents.getTitle()); win.destroy();
  }
  app.exit(bad ? 1 : 0);
}
if (!app.requestSingleInstanceLock()) app.quit();
else {
  // Otro acceso directo con el programa ya abierto: se muestra ese programa en esta misma sesión.
  app.on('second-instance', (_event, argv) => { const a = asked(argv); if (a) openApp(a.id); else if (prefs().start === 'cad') openApp('cad'); else openLauncher(); });
  app.whenReady().then(() => {
    // Micrófono para dictar en Mind, pantalla completa y copiar; sólo para el propio sitio. Todo lo demás queda negado.
    const may = (wc, permission, details) => trusted(details?.requestingUrl || details?.securityOrigin || wc?.getURL() || '') && (['fullscreen', 'clipboard-sanitized-write'].includes(permission) || permission === 'media' && (details?.mediaTypes || []).length > 0 && details.mediaTypes.every(t => t === 'audio'));
    session.defaultSession.setPermissionRequestHandler((wc, permission, callback, details) => callback(may(wc, permission, details)));
    app.on('web-contents-created', (_event, contents) => { contents.on('will-attach-webview', event => event.preventDefault()); });
    menus();
    if (process.argv.includes('--smoke')) return smoke().catch(e => { console.error(e); app.exit(1); });
    const a = asked(process.argv), start = () => a ? openApp(a.id) : prefs().start === 'cad' ? openApp('cad') : openLauncher();
    start(); app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) start(); });
  });
}
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
