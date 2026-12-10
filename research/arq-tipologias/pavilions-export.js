/* Publica una selección variada de pavilions.js en dibujo técnico. Después: a_dxf.py, dwg.mjs y extend-join.py. */
'use strict';
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..', '..'), OUT = path.join(ROOT, 'assets/arq-tipologias/v1'), TMP = '/tmp/arq-tipologias';
const { candidates, SCHEMES } = require('./pavilions.js'), { build } = require('./build.js'), { drawing } = require('./export.js'), { render } = require('./render.js');
const src = fs.readFileSync(path.join(ROOT, 'cad-arq-pro.js'), 'utf8'), a = src.indexOf('function arqCheckSanitary('), check = new Function(src.slice(a, src.indexOf('async function insertCataloguePlanById', a)) + ';return arqCheckSanitary')();
const w = {}; new Function('window', fs.readFileSync(path.join(ROOT, 'assets/cad2d-arq-generators.js'), 'utf8'))(w); const lib = w.CAD2D_ARQ_LIBRARY.library;
const roomsOf = (h) => h.rooms.map((r) => ({ id: r.id, kind: r.type, name: (h.labels.find((l) => l.room === r.id) || {}).text || r.type, clearBounds: [r.cx0, r.cy0, r.cx1 - r.cx0, r.cy1 - r.cy0].map((n) => +n.toFixed(3)) }));
fs.mkdirSync(TMP, { recursive: true });
// Recorrido salteado para que entren variantes distintas, no vecinas
const all = [...candidates()], order = all.map((_, i) => (i * 911) % all.length), kept = {}, rows = [], f2 = (n) => n.toFixed(2).replace('.', ',');
for (const i of [...new Set(order)]) {
  const [s, key, dorms, baths, p] = all[i], mine = kept[key] = kept[key] || []; if (mine.length >= 4) continue;
  let r; try { r = build(s, p, { code: '' }); } catch (e) { continue; } if (r.errors.length || r.warn.length) continue;
  const h = r.house, area = Math.round(r.area), ratio = h.W / h.D, sig = p.list ? p.list.map((q) => q[1]).join() : '';
  if (mine.some((m) => Math.abs(Math.log(m.area / area)) < 0.1 && (m.sig === sig || Math.abs(Math.log(m.ratio / ratio)) < 0.25))) continue;
  let q; try { q = check({ ...r.plan, rooms: roomsOf(h) }, lib); } catch (e) { continue; } if (q.issues.length) continue;
  if (q.moved.length) { r.plan.blocks = q.plan.blocks.map(({ footprint, ...x }) => x); h.plan = r.plan; }
  const code = 'T-' + key + '-' + String(area).padStart(3, '0') + String.fromCharCode(97 + mine.filter((m) => m.area === area).length); mine.push({ area, ratio, sig });
  const title = 'VIVIENDA ' + area + ' m² · ' + dorms + ' DORMITORIOS · ' + baths + (baths === 1 ? ' BAÑO' : ' BAÑOS'), subtitle = SCHEMES[s] + ' · ' + f2(h.W + 0.3) + ' × ' + f2(h.D + 0.3) + ' m' + (p.open ? ' · cocina integrada' : ''), it = { v: { scheme: s, p }, r };
  const ents = drawing(h, it, { title, subtitle, code }), plan = { ...r.plan, name: title, code, area, rooms: roomsOf(h) }; plan.blocks = plan.blocks.map(({ box, footprint, ...x }) => x);
  fs.writeFileSync(path.join(OUT, code + '.json'), JSON.stringify(plan)); fs.writeFileSync(path.join(TMP, code + '.draw.json'), JSON.stringify(ents));
  const svg = path.join(TMP, code + '.svg'), png = path.join(TMP, code + '.png'); fs.writeFileSync(svg, render(h, { title, subtitle, code, seed: i + 3 }, { ppm: 48, style: 'linea' }));
  execFileSync('rsvg-convert', ['-w', '1000', svg, '-o', png]); execFileSync('convert', [png, '-quality', '68', '-strip', '-interlace', 'JPEG', path.join(OUT, code + '.jpg')]); execFileSync('convert', [png, '-resize', '520x', '-quality', '75', '-strip', path.join(OUT, code + '.webp')]); fs.unlinkSync(svg); fs.unlinkSync(png);
  rows.push({ code, name: title.charAt(0) + title.slice(1).toLowerCase(), program: key, dorms, baths, area, dims: [+(h.W + 0.3).toFixed(2), +(h.D + 0.3).toFixed(2)], scheme: s, schemeName: SCHEMES[s], kitchenOpen: !!p.open, style: 'linea', rooms: h.labels.map((l) => l.text + ' ' + l.sub) });
}
fs.writeFileSync(path.join(TMP, 'index-pav.json'), JSON.stringify(rows)); console.log(rows.length, 'nuevas');
