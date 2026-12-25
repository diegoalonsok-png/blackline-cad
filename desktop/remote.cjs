// Lo que el sitio le informa a la aplicación instalada: la lista de programas del día y la última versión.
// Sólo se aceptan rutas del propio sitio e instaladores publicados en el repositorio.
const RELEASES = 'https://github.com/diegoalonsok-png/blackline-cad/releases/download/';
const text = (v, n) => typeof v === 'string' ? v.replace(/[\u0000-\u001f]/g, '').trim().slice(0, n) : '';
function apps(json) {
  if (!Array.isArray(json?.apps)) return null; const seen = new Set(), out = [];
  for (const a of json.apps.slice(0, 40)) {
    const id = text(a?.id, 24), name = text(a?.name, 40), path = text(a?.path, 80), icon = text(a?.icon, 120);
    if (!/^[a-z][a-z0-9-]*$/.test(id) || seen.has(id) || !name || !/^\/(?!\/)[a-z0-9/_-]*(?:#[a-z0-9-]+)?$/i.test(path)) continue;
    seen.add(id); out.push({ id, name, path, es: text(a.es, 90), en: text(a.en, 90), icon: /^\/(?!\/)[a-z0-9/_-]+\.png$/i.test(icon) ? icon : '' });
  }
  return out.length && seen.has('cad') ? out : null;
}
function newer(a, b) { const n = v => /^\d+\.\d+\.\d+$/.test(v || '') ? v.split('.').map(Number) : null, x = n(a), y = n(b); if (!x || !y) return false; for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; }
// El instalador que corresponde a este equipo, si el sitio publicó uno más nuevo.
function update(json, have, kind) { const v = json?.desktop?.version, f = text(json?.desktop?.files?.[kind], 200); return newer(v, have) && f.startsWith(RELEASES) && !f.includes('..') ? { version: v, url: f } : null; }
module.exports = { apps, newer, update, RELEASES };
