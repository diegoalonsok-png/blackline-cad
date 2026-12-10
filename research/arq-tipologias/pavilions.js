/* Tipologías propias de pabellones: P (dos pabellones con puente), T (ala de dormitorios y ala social cruzada),
 * U (patio entre dos alas) y N (lineal con decks). Cada una pasa los controles del generador y el sanitario del CAD. */
'use strict';
const T = require('./tipologias.js'), r3 = (n) => Math.round(n * 1000) / 1000, sum = (l) => r3(l.reduce((s, q) => s + q[2], 0));
const win = (q) => (q[1] === 'dorm' || q[1] === 'estudio' ? 1.5 : 0.6);
// Apila locales hacia el norte entre x0 y x1; puertas a «hall».
function stack(S, list, x0, x1, y, hall, side) {
  const bathAt = side === 'W' ? 'end' : 'start';
  for (const [id, type, d, main, suiteOf] of list) {
    S.rooms.push({ id, type, x0, y0: r3(y), x1, y1: r3(y + d), main: !!main }); y = r3(y + d);
    if (type === 'suite') S.doors.push({ a: id, b: suiteOf, width: 0.7, at: side === 'W' ? 'start' : 'end', into: id });
    else S.doors.push({ a: id, b: hall, width: type === 'dorm' || type === 'estudio' ? 0.8 : 0.7, at: bathAt, into: id });
    S.windows.push({ room: id, side, width: win([id, type]), ...(type === 'bath' ? { at: bathAt } : {}) });
  }
  return y;
}
const blank = () => ({ rooms: [], doors: [], windows: [], passages: [], decks: [] });
// Dormitorio principal a todo el ancho del ala, en la punta norte o sur, con su baño en suite contiguo.
T.schemeP = (p) => {
  const S = blank(), { list, Wd, g, Wr, Ls, Lk, off, dm } = p, c = 1.1, xh = r3(Wd + g), xr = r3(xh + c), W = r3(xr + Wr);
  const top = stack(S, list, xr, W, 0, 'hallN', 'E'), D = r3(top + dm);
  S.rooms.push({ id: 'd1', type: 'dorm', main: true, x0: xh, y0: top, x1: W, y1: D }, { id: 'hallN', type: 'hall', x0: xh, y0: 0, x1: xr, y1: top });
  S.doors.push({ a: 'd1', b: 'hallN', width: 0.75, margin: 0.01, into: 'd1' }); S.windows.push({ room: 'd1', side: 'N', width: 1.8 }, { room: 'hallN', side: 'S', width: 0.6 });
  const y0 = off, y1 = r3(y0 + Ls), y2 = r3(y1 + Lk), yb = r3(y1 - 2.4);
  S.rooms.push({ id: 'living', type: 'living', x0: 0, y0, x1: Wd, y1, big: true }, { id: 'kitchen', type: 'kitchen', x0: 0, y0: y1, x1: Wd, y1: y2 }, { id: 'bridge', type: 'hall', label: 'ACCESO', x0: Wd, y0: yb, x1: xh, y1 });
  if (p.open) { S.rooms.find((r) => r.id === 'living').group = 'social'; S.rooms.find((r) => r.id === 'kitchen').group = 'social'; } else S.passages.push({ a: 'kitchen', b: 'living', width: 1.6, at: 'start' });
  S.passages.push({ a: 'bridge', b: 'living', width: 1.4 }, { a: 'bridge', b: 'hallN', width: 1.4 });
  S.doors.push({ a: 'bridge', b: 'EXT', side: 'S', width: 0.9 });
  S.windows.push({ room: 'bridge', side: 'N', width: 1.4 }, { room: 'living', side: 'W', width: 3 }, { room: 'living', side: 'S', width: 2.4 }, { room: 'kitchen', side: 'N', width: 1.6 });
  S.decks.push([-0.15 - 0, r3(y0 - 2.4), Wd + 0.15, r3(y0 - 0.15)].map(r3), [r3(Wd + 0.15), r3(y1 + 0.15), r3(xh - 0.15), y2]);
  return { ...S, W, D };
};
T.schemeT = (p) => {
  const S = blank(), { list, Wr, Wl, Wk, Ds, m, dm } = p, c = 1.1, xh = r3(Wr + c), W = r3(xh + Wl + Wk);
  S.rooms.push({ id: 'd1', type: 'dorm', main: true, x0: 0, y0: 0, x1: xh, y1: dm });
  const D = stack(S, list, 0, Wr, dm, 'hall', 'W');
  S.rooms.push({ id: 'hall', type: 'hall', x0: Wr, y0: dm, x1: xh, y1: D }, { id: 'living', type: 'living', x0: xh, y0: r3(dm + m), x1: r3(xh + Wl), y1: r3(dm + m + Ds), big: true }, { id: 'kitchen', type: 'kitchen', x0: r3(xh + Wl), y0: r3(dm + m), x1: W, y1: r3(dm + m + Ds) });
  if (p.open) for (const r of S.rooms) { if (r.id === 'living' || r.id === 'kitchen') r.group = 'social'; } else S.passages.push({ a: 'kitchen', b: 'living', width: 1.6, at: 'start' });
  S.passages.push({ a: 'hall', b: 'living', width: 1.2, at: 'start' });
  S.doors.push({ a: 'd1', b: 'hall', width: 0.75, margin: 0.01, into: 'd1' }, { a: 'living', b: 'EXT', side: 'S', width: 0.9, at: 'start', margin: 0.25 });
  S.windows.push({ room: 'd1', side: 'W', width: 1.5 }, { room: 'living', side: 'N', width: 3 }, { room: 'living', side: 'S', width: 1.8, at: 'end' }, { room: 'kitchen', side: 'E', width: 1.4 }, { room: 'hall', side: 'N', width: 0.6 });
  S.decks.push([r3(xh + 0.15), r3(dm + m + Ds + 0.15), W, r3(dm + m + Ds + 2.9)]);
  return { ...S, W, D };
};
T.schemeU = (p) => {
  const S = blank(), { left, right, Wa, Wp, Ds, kw } = p, c = 1.1, xa = r3(Wa + c), xb = r3(xa + Wp), W = r3(xb + c + Wa);
  S.rooms.push({ id: 'kitchen', type: 'kitchen', x0: 0, y0: 0, x1: kw, y1: Ds }, { id: 'living', type: 'living', x0: kw, y0: 0, x1: W, y1: Ds, big: true });
  const ya = stack(S, left, 0, Wa, Ds, 'hallA', 'W'), yb = stack(S, right, r3(xb + c), W, Ds, 'hallB', 'E');
  S.rooms.push({ id: 'hallA', type: 'hall', x0: Wa, y0: Ds, x1: xa, y1: ya }, { id: 'hallB', type: 'hall', x0: xb, y0: Ds, x1: r3(xb + c), y1: yb });
  if (p.open) for (const r of S.rooms) { if (r.id === 'living' || r.id === 'kitchen') r.group = 'social'; } else S.passages.push({ a: 'kitchen', b: 'living', width: 1.6, at: 'start' });
  S.passages.push({ a: 'hallA', b: 'living', width: 0.9 }, { a: 'hallB', b: 'living', width: 0.9 });
  S.doors.push({ a: 'living', b: 'EXT', side: 'S', width: 1.2, kind: 'double-door' });
  S.windows.push({ room: 'living', side: 'N', width: Math.min(3.6, Wp - 1) }, { room: 'living', side: 'S', width: 2, at: 'end' }, { room: 'kitchen', side: 'S', width: 1.4 }, { room: 'hallA', side: 'N', width: 0.6 }, { room: 'hallB', side: 'N', width: 0.6 });
  return { ...S, W, D: Math.max(ya, yb), patio: [xa, Ds, xb, Math.min(ya, yb)] };
};
T.schemeN = (p) => {
  const S = blank(), { list, Wr, Ls, kd, dm } = p, c = 1.1, W = r3(Wr + c);
  S.rooms.push({ id: 'living', type: 'living', x0: 0, y0: 0, x1: W, y1: Ls, big: true }, { id: 'kitchen', type: 'kitchen', x0: 0, y0: Ls, x1: Wr, y1: r3(Ls + kd) });
  const top = stack(S, list, 0, Wr, r3(Ls + kd), 'hall', 'W'), D = r3(top + dm);
  S.rooms.push({ id: 'hall', type: 'hall', x0: Wr, y0: Ls, x1: W, y1: top }, { id: 'd1', type: 'dorm', main: true, x0: 0, y0: top, x1: W, y1: D });
  if (p.open) for (const r of S.rooms) { if (r.id === 'living' || r.id === 'kitchen') r.group = 'social'; } else S.passages.push({ a: 'kitchen', b: 'living', width: 1.6 });
  S.passages.push({ a: 'hall', b: 'living', width: 0.9 });
  S.doors.push({ a: 'd1', b: 'hall', width: 0.75, margin: 0.01, into: 'd1' }, { a: 'hall', b: 'EXT', side: 'E', width: 0.9, at: 'start', into: 'hall' });
  S.windows.push({ room: 'living', side: 'S', width: 2.6 }, { room: 'living', side: 'W', width: 2.4 }, { room: 'living', side: 'E', width: 2.4 }, { room: 'kitchen', side: 'W', width: 1.2 }, { room: 'd1', side: 'N', width: 1.8 });
  S.decks.push([-2.2, 0, -0.15, r3(Ls + kd)], [r3(W + 0.15), r3(Ls - 1), r3(W + 1.6), r3(Ls + 3)]);
  return { ...S, W, D };
};
const D2 = (n, d) => ['d' + n, 'dorm', d], Ba = (d) => ['b1', 'bath', d], Bs = (d) => ['b2', 'bath', d], La = ['l1', 'lav', 1.8], Es = ['e1', 'estudio', 2.8];
function* candidates() {
  for (const f of [1, 1.1, 1.2]) for (const b of [2.5, 2.8]) {
    const d = r3(3.1 * f), dm = r3(3.5 * f);
    const L2 = [D2(2, d), Ba(b)], L3 = [D2(3, d), Ba(b), D2(2, d)], L3b = [D2(3, d), Ba(b), D2(2, d), Bs(b)], L4 = [D2(4, d), D2(3, d), Ba(b), D2(2, d), Bs(b)], L3l = [Es, D2(3, d), Ba(b), D2(2, d)];
    const sets = [['2D', 2, 1, L2], ['3D', 3, 1, L3], ['3D', 3, 2, L3b], ['4D', 4, 2, L4], ['3D', 3, 1, L3l]];
    for (const [k, dorms, baths, list] of sets) for (const open of [true, false]) for (const Wr of [3.4, 3.8]) {
      const h = sum(list);
      for (const Ls of [6.2, 7, 8]) {
        for (const Wd of [4.8, 5.6]) for (const g of [2.4, 3.4]) if (h + dm > Ls + 1) yield ['P', k + '-P', dorms, baths, { list, Wd, g, Wr, Ls, Lk: 3.2, off: 0, dm, open }];
        for (const kd of [2.8, 3.2]) yield ['N', k + '-N', dorms, baths, { list, Wr, Ls: r3(Ls - 1), kd, dm, open }];
        for (const Ds of [4.6, 5.2]) for (const m of [0.6, 2.4]) if (m + Ds < h) yield ['T', k + '-T', dorms, baths, { list, Wr, Wl: Ls, Wk: 3, Ds, m, dm, open }];
      }
    }
    for (const open of [true, false]) for (const Wa of [3.4, 3.8]) for (const Wp of [4.6, 5.6]) for (const Ds of [4.6, 5.2]) {
      yield ['U', '3D-U', 3, 2, { left: [Bs(b), ['d1', 'dorm', dm, true]], right: [D2(2, d), Ba(b), D2(3, d)], Wa, Wp, Ds, kw: Wa, open }];
      yield ['U', '2D-U', 2, 2, { left: [Bs(b), ['d1', 'dorm', dm, true]], right: [Ba(b), D2(2, d)], Wa, Wp, Ds, kw: Wa, open }];
      yield ['U', '4D-U', 4, 2, { left: [Bs(b), ['d1', 'dorm', dm, true], D2(4, d)], right: [D2(2, d), Ba(b), D2(3, d)], Wa, Wp, Ds, kw: Wa, open }];
    }
  }
}
module.exports = { candidates, SCHEMES: { P: 'Dos pabellones con puente', T: 'En T', U: 'En U con patio', N: 'Lineal con deck' } };
if (require.main === module) {
  const { build } = require('./build.js'), res = {}, why = {};
  for (const [s, k, , , p] of candidates()) { let r; try { r = build(s, p, { code: '' }); } catch (e) { why[s + ' EXC ' + e.message] = (why[s + ' EXC ' + e.message] || 0) + 1; continue; } const ks = [...r.errors, ...r.warn].map((x) => s + ' ' + x.replace(/[\d.]+/g, '#')); if (!ks.length) res[k] = (res[k] || 0) + 1; for (const x of ks) why[x] = (why[x] || 0) + 1; }
  console.log(res, Object.entries(why).sort((a, b) => b[1] - a[1]).slice(0, 16));
}
