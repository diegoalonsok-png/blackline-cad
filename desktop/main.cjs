const { app, BrowserWindow, shell, session, ipcMain, dialog } = require('electron');
const path = require('node:path'), fs = require('node:fs'), os = require('node:os'), { execFile } = require('node:child_process');
const ORIGIN = 'https://blackline-cad.org';
// The sign-in page lives on the account API. It must open inside the app so the session cookie
// lands in this app's profile (the trial and the paid plan are tied to that account).
// Payment pages (Stripe, Mercado Pago) are not trusted here and open in the system browser.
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
// Treat the renderer IPC payload as untrusted. All lights are bounded plain data.
function sanitizeBlenderLights(raw) {
  const clamp = (v,d,a,b) => typeof v === 'number' && Number.isFinite(v) ? Math.max(a,Math.min(b,v)) : d;
  const types = new Set(['point','spot','linear','ceiling','globe','distant','panel']);
  return (Array.isArray(raw)?raw:[]).slice(0,48).filter(v=>v&&types.has(v.type)&&v.enabled!==false&&[v.x,v.y,v.z].every(Number.isFinite)).map(v=>({
    type:v.type, name:String(v.name||'Light').slice(0,60),
    x:clamp(v.x,0,-1e6,1e6),y:clamp(v.y,0,-1e6,1e6),z:clamp(v.z,0,-1e6,1e6),
    power:clamp(v.power,12,0,80),color:typeof v.color==='string'&&/^#[0-9a-f]{6}$/i.test(v.color)?v.color:'#fff2dd',
    angleDeg:clamp(v.angleDeg,30,3,90),azimuth:clamp(v.azimuth,0,-360,360),elevation:clamp(v.elevation,-75,-90,90),
    length:clamp(v.length,1.2,.1,12)
  }));
}
ipcMain.handle('blender:render', async (event, job) => {
  if (!fromSite(event)) throw new Error('Origen no permitido');
  const exe = findBlender(); if (!exe) return { error: 'missing' };
  if (blenderBusy) return { error: 'busy' };
  const style = ['croquis', 'blanco', 'color', 'native'].includes(job?.style) ? job.style : 'color';
  const glb = job?.glb instanceof Uint8Array ? job.glb : null; if (!glb || glb.byteLength > 200e6) throw new Error('Escena inválida');
  const num = (v, d) => Number.isFinite(Number(v)) ? Number(v) : d, vec = (a) => Array.isArray(a) && a.length === 3 ? a.map(v => num(v, 0)) : [0, 0, 0];
  const cam = { position: vec(job.camera?.position), target: vec(job.camera?.target), fov: num(job.camera?.fov, 35), ortho: !!job.camera?.ortho, orthoScale: num(job.camera?.orthoScale, 20),
    sunAzimuth: num(job.camera?.sunAzimuth, 215), sunElevation: num(job.camera?.sunElevation, 42), sunEnabled: job.camera?.sunEnabled !== false, sunPower: Math.min(2.5, Math.max(0, num(job.camera?.sunPower, 1))), lights: sanitizeBlenderLights(job.camera?.lights),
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

function createWindow() {
  const win = new BrowserWindow({ width: 1440, height: 900, backgroundColor: '#0c1216', autoHideMenuBar: true, webPreferences: { nodeIntegration: false, contextIsolation: true, sandbox: true, webSecurity: true, preload: path.join(__dirname, 'preload.cjs') } });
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
