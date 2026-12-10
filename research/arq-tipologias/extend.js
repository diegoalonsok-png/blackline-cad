/* Suma tipologías nuevas al catálogo publicado sin tocar las existentes.
 * Cada planta pasa dos controles: el del generador (puertas, muebles, proporciones) y el sanitario del CAD.
 * Uso: node research/arq-tipologias/extend.js [--dry] · después: python3 a_dxf.py … y dwg.mjs (ver --help de cada uno) */
'use strict';
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..', '..'), OUT = path.join(ROOT, 'assets/arq-tipologias/v1'), TMP = '/tmp/arq-tipologias';
// Control sanitario del propio CAD
const src = fs.readFileSync(path.join(ROOT, 'cad-arq-pro.js'), 'utf8'), a = src.indexOf('function arqCheckSanitary('), b = src.indexOf('async function insertCataloguePlanById', a);
const check = new Function(src.slice(a, b) + ';return arqCheckSanitary')();
const w = {}; new Function('window', fs.readFileSync(path.join(ROOT, 'assets/cad2d-arq-generators.js'), 'utf8'))(w);
const lib = w.CAD2D_ARQ_LIBRARY.library;
const roomsOf = (h) => h.rooms.map((r) => ({ id: r.id, kind: r.type, name: (h.labels.find((l) => l.room === r.id) || {}).text || r.type, clearBounds: [r.cx0, r.cy0, r.cx1 - r.cx0, r.cy1 - r.cy0].map((n) => +n.toFixed(3)) }));
function sanitary(r) {
  try {
    const q = check({ ...r.plan, rooms: roomsOf(r.house) }, lib); if (q.issues.length) return false;
    if (q.moved.length) { r.plan.blocks = q.plan.blocks.map(({ footprint, ...x }) => x); r.house.plan = r.plan; }
    return true;
  } catch (e) { return false; }
}
const C = require('./catalog.js');
const step = (x, y, s = 5) => { const o = []; for (let k = x; k <= y; k += s) o.push(k); return o; };
const GRID = { M: step(24, 46, 2), '1D': step(38, 72, 2), '2D': step(52, 110), '2D2B': step(70, 140), '3D': step(85, 190), '3DE': step(115, 230), '4D': step(135, 300), '2D-B': step(65, 115), '3D-B': step(90, 160), '1D-L': step(48, 90), '2D-L': step(62, 137), '3D-L': step(90, 210), '2D-H': step(80, 150), '3D-H': step(105, 210), '4D-H': step(150, 290) };
const restyle = process.argv.includes('--restyle') ? new Set(JSON.parse(fs.readFileSync(process.argv[process.argv.indexOf('--restyle') + 1], 'utf8'))) : null;
let index = JSON.parse(fs.readFileSync(path.join(OUT, 'index.json'), 'utf8'));
if (restyle) index = index.filter((x) => !restyle.has(x.code)); // rehace solo la lámina, en estilo técnico
const have = new Set(index.map((x) => x.program + '|' + x.area));
for (const L of [C.PROGRAMS, C.B_PROGRAMS, C.L_PROGRAMS, C.H_PROGRAMS]) for (const p of L) { for (const L2 of [p.col, p.left, p.right]) if (L2) for (const c of L2) if (c[1] === 'bath' || c[1] === 'suite') c[2] = Math.max(c[2], 2.8); p.areas = (GRID[p.key] || []).filter((n) => !have.has(p.key + '|' + n)); }
const only = process.argv[process.argv.indexOf('--only') + 1];
for (const L of [C.PROGRAMS, C.B_PROGRAMS, C.L_PROGRAMS, C.H_PROGRAMS]) for (const p of L) if (process.argv.includes('--only') && p.key !== only) p.areas = [];
const kept = {}, items = C.generate(12).filter((it) => { const k = it.prog.key + '|' + it.area; if ((kept[k] || 0) >= 4 || !sanitary(it.r)) return false; kept[k] = (kept[k] || 0) + 1; return true; });
const by = {}; for (const it of items) by[it.prog.key] = (by[it.prog.key] || 0) + 1; console.log(items.length, 'nuevas', JSON.stringify(by));
if (process.argv.includes('--dry')) process.exit(0);

const { drawing, SCHEME } = require('./export.js'), { render } = require('./render.js');
const f2 = (n) => n.toFixed(2).replace('.', ','), STYLES = ['acuarela', 'color', 'acuarela', 'tecnico'], rows = [], seen = {};
fs.mkdirSync(TMP, { recursive: true });
for (const [n, it] of items.entries()) {
  const p = it.prog, h = it.r.house, k = p.key + it.area, letter = String.fromCharCode(97 + (seen[k] = (seen[k] ?? -1) + 1)), code = 'T-' + p.key + '-' + String(it.area).padStart(3, '0') + letter, style = restyle ? 'linea' : STYLES[n % STYLES.length];
  if (restyle && !restyle.has(code)) continue;
  const prog = p.key === 'M' ? 'Monoambiente' : p.dorms + (p.dorms === 1 ? ' dormitorio' : ' dormitorios') + ' · ' + p.baths + (p.baths === 1 ? ' baño' : ' baños');
  const title = 'VIVIENDA ' + it.area + ' m² · ' + prog.toUpperCase(), subtitle = SCHEME[it.v.scheme] + ' · ' + f2(h.W + 0.3) + ' × ' + f2(h.D + 0.3) + ' m' + (it.v.p.kitchenOpen ? ' · cocina integrada' : '');
  const plan = { ...it.r.plan, name: title, code, area: it.area, rooms: roomsOf(h) };
  const ents = drawing(h, it, { title, subtitle, code });
  plan.blocks = plan.blocks.map(({ box, footprint, ...x }) => x);
  if (restyle && fs.readFileSync(path.join(OUT, code + '.json'), 'utf8') !== JSON.stringify(plan)) { console.log('distinta', code); continue; }
  if (!restyle) fs.writeFileSync(path.join(OUT, code + '.json'), JSON.stringify(plan));
  if (!restyle) fs.writeFileSync(path.join(TMP, code + '.draw.json'), JSON.stringify(ents));
  const svg = path.join(TMP, code + '.svg'), png = path.join(TMP, code + '.png');
  fs.writeFileSync(svg, render(h, { title, subtitle, code, seed: n * 7 + it.area }, { ppm: 48, style }));
  execFileSync('rsvg-convert', ['-w', '1000', svg, '-o', png]);
  execFileSync('convert', [png, '-quality', '62', '-sampling-factor', '4:2:0', '-strip', '-interlace', 'JPEG', path.join(OUT, code + '.jpg')]);
  execFileSync('convert', [png, '-resize', '520x', '-quality', '70', '-strip', path.join(OUT, code + '.webp')]);
  for (const f of [svg, png]) fs.unlinkSync(f);
  rows.push({ code, name: (title.charAt(0) + title.slice(1).toLowerCase()), program: p.key, dorms: p.dorms, baths: p.baths, area: it.area, dims: [+(h.W + 0.3).toFixed(2), +(h.D + 0.3).toFixed(2)], scheme: it.v.scheme, schemeName: SCHEME[it.v.scheme], kitchenOpen: !!it.v.p.kitchenOpen, style, rooms: h.labels.map((l) => l.text + ' ' + l.sub) });
}
// Cada programa deja su parte; «extend-join.js» las une al índice publicado.
fs.writeFileSync(path.join(TMP, 'index-' + (process.argv.includes('--only') ? only : 'all') + '.json'), JSON.stringify(rows));
