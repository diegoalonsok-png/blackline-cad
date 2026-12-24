//! Centro de control en cuatro diseños, medidores del equipo y dock que agranda los íconos al pasar.
use super::*;
/// Los diseños se llaman como los instrumentos del tablero de dibujo.
pub(super) const BOARDS: [(&str, &str); 4] = [("Tablero", "Board"), ("Regla", "Rule"), ("Compás", "Compass"), ("Escuadra", "Square")];
const WHITE: Color = 0xfffffe;
type Switch = (String, bool, Act, &'static [Stroke]);
const MOON: &[Stroke] = &[&[(16., 4.5), (10., 6.), (7.5, 11.), (9., 16.), (14., 19.), (19., 17.), (14.5, 14.5), (13., 10.), (16., 4.5)]];
const SUN: &[Stroke] = &[&[(12., 8.), (15.5, 10.), (15.5, 14.), (12., 16.), (8.5, 14.), (8.5, 10.), (12., 8.)], &[(12., 3.), (12., 5.)], &[(12., 19.), (12., 21.)], &[(3., 12.), (5., 12.)], &[(19., 12.), (21., 12.)]];
const HALF: &[Stroke] = &[&[(12., 4.), (18., 7.), (20., 12.), (18., 17.), (12., 20.), (6., 17.), (4., 12.), (6., 7.), (12., 4.)], &[(12., 4.), (12., 20.)], &[(15., 7.), (15., 17.)]];
const DOWN: &[Stroke] = &[&[(12., 4.), (12., 14.)], &[(8., 10.), (12., 14.), (16., 10.)], &[(5., 19.), (19., 19.)]];
const BELL: &[Stroke] = &[&[(5., 17.), (7., 14.), (7., 9.5), (9., 6.), (12., 5.), (15., 6.), (17., 9.5), (17., 14.), (19., 17.), (5., 17.)], &[(10.5, 20.), (13.5, 20.)], &[(4., 4.), (20., 20.)]];
impl Shell {
    fn switches(&self) -> Vec<Switch> {
        let dark = !self.c.light && !self.contrast;
        vec![(self.t("Aspecto oscuro", "Dark mode"), dark, Act::Theme(dark as u8), MOON), (self.t("Luz cálida", "Warm light"), self.warm, Act::Warm, SUN), (self.t("Contraste alto", "High contrast"), self.contrast, Act::Contrast, HALF),
            (self.t("Sin avisos", "Quiet"), self.quiet, Act::Quiet, BELL), (self.t("Hacer copia", "Back up"), self.pending == 0 || self.linked(), Act::Backup, DOWN), (self.t("Teclado", "Keyboard"), self.keys, Act::Keys, KEYS)]
    }
    fn gauges(&self) -> Vec<(String, u32)> {
        let mut v: Vec<(String, u32)> = sysinfo::load().into_iter().map(|(k, p)| (match k { 0 => self.t("Procesador", "Processor"), 1 => self.t("Memoria", "Memory"), _ => self.t("Datos", "Storage") }, p)).collect();
        if let Some((p, ch)) = sysinfo::battery() { v.push((if ch { self.t("Cargando", "Charging") } else { self.t("Batería", "Battery") }, p)); } v
    }
    /// Botón redondo con su dibujo.
    fn knob(&mut self, c: Rect, s: &Switch) { let f = self.hit(c, s.2.clone()); let bd = if f { 2.0 * self.s } else { self.s }; self.c.round(c, c.w / 2, Some(if s.1 { ACCENT } else { RAISED }), Some((if f { ACCENT } else { EDGE }, bd))); let k = c.w * 24 / 44; self.glyph(s.3, Rect::new(c.x + (c.w - k) / 2, c.y + (c.h - k) / 2, k, k), if s.1 { BG } else { TEXT }); }
    fn centered(&mut self, x: i32, y: i32, w: i32, s: &str, z: f32, wt: Weight, c: Color) { let mut s = s.to_string(); let z = z * self.s; while self.c.text_width(&s, z, wt) > w && s.pop().is_some() {} let tw = self.c.text_width(&s, z, wt); self.c.text(x + (w - tw) / 2, y, &s, z, wt, c); }
    fn plate(&mut self, q: Rect) { let (rad, one) = (self.u(15), self.s); self.c.round(q, rad, Some(RAISED), Some((EDGE, one))); }
    /// Deslizador de brillo, acostado o parado.
    fn bright(&mut self, s: Rect) {
        let one = self.s; let up = s.h > s.w; let (long, wide) = if up { (s.h, s.w) } else { (s.w, s.h) }; let rad = wide / 2; let fw = wide + (long - wide) * (self.dim as i32 - 30) / 70; self.c.round(s, rad, Some(EDGE), None); let q = if up { Rect::new(s.x, s.y + s.h - fw, s.w, fw) } else { Rect::new(s.x, s.y, fw, s.h) }; self.c.round(q, rad, Some(WHITE), None);
        let k = wide - self.u(4); let m = self.u(2); let kn = if up { Rect::new(s.x + m, q.y + m, k, k) } else { Rect::new(s.x + fw - k - m, s.y + m, k, k) }; self.c.round(kn, k / 2, Some(0xf3f3f2), Some((0xb9bdc3, one))); self.hit(s, Act::Hold); self.slider = s;
    }
    fn ring(&mut self, cx: i32, cy: i32, r: i32, p: u32, w: f32) { let at = |a: f32| { let a = a * std::f32::consts::TAU; (cx as f32 + a.sin() * r as f32, cy as f32 - a.cos() * r as f32) }; for (n, c) in [(48, EDGE), ((p.min(100) as i32 * 48 + 50) / 100, ACCENT)] { for i in 0..n { self.c.line(at(i as f32 / 48.0), at((i + 1) as f32 / 48.0), w, c); } } }
    /// Lleva el brillo al punto tocado del deslizador.
    pub(super) fn slide(&mut self, x: i32, y: i32) { let s = self.slider; let v = if s.w > s.h { (x - s.x - s.h / 2) * 70 / (s.w - s.h) } else if s.h > s.w { (s.y + s.h - s.w / 2 - y) * 70 / (s.h - s.w) } else { return }; self.dim = (30 + v.clamp(0, 70)) as u8; }

    pub(super) fn control(&mut self, bar: bool, top: i32, bottom: i32) {
        let (w, h) = (self.c.w, self.c.h); let (m, g) = (self.u(14), self.u(10)); let pw = self.u(340).min(w - self.u(16)); let (sw, ga) = (self.switches(), self.gauges()); let n = ga.len() as i32; let has = (n > 0) as i32;
        // Alto de cada diseño: interruptores, brillo, medidores y los dos botones del pie.
        let inner = match self.board { 1 => 6 * self.u(38) + self.u(58) + n * self.u(26) + has * self.u(8), 2 => 2 * self.u(82) + self.u(62) + has * self.u(92), 3 => self.u(226) + has * (self.u(62) + g), _ => 3 * (self.u(56) + g) + self.u(86) + has * (self.u(62) + g) };
        let ph = 2 * m + inner + g + self.u(42); let y0 = if bar { (h - bottom - ph - self.u(8)).max(0) } else { (top + self.u(6)).min((h - ph).max(0)) }; let r = Rect::new(w - pw - self.u(8), y0, pw, ph.min(h - y0)); let (rad, one, sh) = (self.u(20), self.s, self.u(26)); self.hits.clear(); self.c.shadow(r, rad, sh, 0.5); self.c.glass(r, rad, PANEL, 214, Some(one));
        let b = Rect::new(r.x + m, r.y + m, r.w - 2 * m, ph - 2 * m); let light = self.t("Brillo de la imagen", "Picture brightness"); let pct = format!("{} %", self.dim);
        match self.board { 1 => self.board_rule(b, &sw, &ga, &light, &pct), 2 => self.board_compass(b, &sw, &ga, &light), 3 => self.board_square(b, &sw, &ga, &pct), _ => self.board_plain(b, &sw, &ga, &light, &pct) }
        let y = b.y + b.h - self.u(42); let bw = (b.w - g) / 2; let (a, c) = (self.t("Apariencia", "Appearance"), self.t("Portada", "Cover")); self.button(Rect::new(b.x, y, bw, self.u(42)), &a, Act::Go(Page::Look), false); self.button(Rect::new(b.x + bw + g, y, bw, self.u(42)), &c, Act::Cover, false); self.away = Some(r);
    }
    /// Medidores en una tarjeta: nombre, barra y número.
    fn meters(&mut self, q: Rect, ga: &[(String, u32)]) { if ga.is_empty() { return; } self.plate(q); let n = ga.len() as i32; let p = self.u(12); let cw = (q.w - p) / n; for (i, (l, v)) in ga.iter().enumerate() { let x = q.x + p + i as i32 * cw; let tw = cw - p; let z = 12.0 * self.s; self.c.text_fit(x, q.y + self.u(9), tw, l, z, Regular, MUTED); let s = format!("{v} %"); self.txt(x, q.y + self.u(25), &s, 15.0, Bold, TEXT); let bh = self.u(4); let t = Rect::new(x, q.y + q.h - self.u(13), tw, bh); self.c.round(t, bh / 2, Some(EDGE), None); let fw = (tw * (*v).min(100) as i32 / 100).max(bh); self.c.round(Rect::new(t.x, t.y, fw, bh), bh / 2, Some(ACCENT), None); } }
    fn board_plain(&mut self, b: Rect, sw: &[Switch], ga: &[(String, u32)], light: &str, pct: &str) {
        let g = self.u(10); let tile = self.u(56); let tw = (b.w - g) / 2;
        for (i, s) in sw.iter().enumerate() { let i = i as i32; let q = Rect::new(b.x + i % 2 * (tw + g), b.y + i / 2 * (tile + g), tw, tile); let f = self.hit(q, s.2.clone()); let (rad, bd) = (self.u(15), if f { 2.0 * self.s } else { self.s }); self.c.round(q, rad, Some(RAISED), Some((if f { ACCENT } else { EDGE }, bd))); let k = self.u(32); let c = Rect::new(q.x + self.u(10), q.y + (q.h - k) / 2, k, k); self.c.round(c, k / 2, Some(if s.1 { ACCENT } else { EDGE }), None); self.glyph(s.3, c.inset(self.u(6)), if s.1 { BG } else { TEXT }); let x = c.x + k + self.u(9); let ls = self.c.wrap(&s.0, q.x + q.w - x - self.u(4), 12.5 * self.s, Bold); let lh = self.u(16); let y = q.y + (q.h - lh * ls.len().min(2) as i32) / 2; for (j, l) in ls.iter().take(2).enumerate() { self.txt(x, y + j as i32 * lh, l.trim_end(), 12.5, Bold, TEXT); } }
        let y = b.y + 3 * (tile + g); let q = Rect::new(b.x, y, b.w, self.u(86)); self.plate(q); self.txt(q.x + self.u(13), q.y + self.u(10), light, 13.0, Bold, TEXT); let vw = self.c.text_width(pct, 13.0 * self.s, Regular); self.txt(q.x + q.w - vw - self.u(13), q.y + self.u(10), pct, 13.0, Regular, MUTED); self.bright(Rect::new(q.x + self.u(13), q.y + self.u(38), q.w - self.u(26), self.u(32))); self.meters(Rect::new(b.x, y + q.h + g, b.w, self.u(62)), ga);
    }
    /// Renglones con llave al costado y un brillo graduado como una regla.
    fn board_rule(&mut self, b: Rect, sw: &[Switch], ga: &[(String, u32)], light: &str, pct: &str) {
        let rh = self.u(38); let mut y = b.y; let hair = 1.max(self.s as i32);
        for s in sw { let q = Rect::new(b.x, y, b.w, rh); let f = self.hit(q, s.2.clone()); if f { let (rad, bd) = (self.u(8), 2.0 * self.s); self.c.round(q, rad, None, Some((ACCENT, bd))); } let k = self.u(20); self.glyph(s.3, Rect::new(q.x + self.u(4), q.y + (rh - k) / 2, k, k), if s.1 { ACCENT } else { MUTED }); self.txt(q.x + self.u(36), q.y + self.u(10), &s.0, 14.0, Regular, TEXT); let (kw, kh) = (self.u(38), self.u(20)); let t = Rect::new(q.x + q.w - kw - self.u(4), q.y + (rh - kh) / 2, kw, kh); self.c.round(t, kh / 2, Some(if s.1 { ACCENT } else { EDGE }), None); let d = kh - self.u(4); let kx = if s.1 { t.x + kw - d - self.u(2) } else { t.x + self.u(2) }; self.c.round(Rect::new(kx, t.y + self.u(2), d, d), d / 2, Some(WHITE), None); y += rh; self.c.fill(Rect::new(b.x, y - hair, b.w, hair), EDGE); }
        self.txt(b.x + self.u(4), y + self.u(9), light, 13.0, Regular, MUTED); let vw = self.c.text_width(pct, 13.0 * self.s, Bold); self.txt(b.x + b.w - vw - self.u(4), y + self.u(9), pct, 13.0, Bold, TEXT); let s = Rect::new(b.x + self.u(4), y + self.u(30), b.w - self.u(8), self.u(20)); self.hit(s, Act::Hold); self.slider = s; let n = 41; let on = (self.dim as i32 - 30) * (n - 1) / 70; for i in 0..n { let x = s.x + i * (s.w - self.u(2)) / (n - 1); let hh = if i % 10 == 0 { s.h } else if i % 5 == 0 { s.h * 3 / 4 } else { s.h / 2 }; let tw = self.u(2); self.c.fill(Rect::new(x, s.y + s.h - hh, tw, hh), if i <= on { ACCENT } else { EDGE }); } y += self.u(58);
        for (l, v) in ga { self.txt(b.x + self.u(4), y + self.u(6), l, 13.0, Regular, MUTED); let s = format!("{v} %"); let vw = self.c.text_width(&s, 13.0 * self.s, Bold); self.txt(b.x + b.w - vw - self.u(4), y + self.u(6), &s, 13.0, Bold, TEXT); let x = b.x + self.u(110); let t = Rect::new(x, y + self.u(12), b.w - self.u(166), self.u(3)); self.c.fill(t, EDGE); self.c.fill(Rect::new(t.x, t.y, t.w * (*v).min(100) as i32 / 100, t.h), ACCENT); y += self.u(26); }
    }
    /// Botones redondos y medidores en arco.
    fn board_compass(&mut self, b: Rect, sw: &[Switch], ga: &[(String, u32)], light: &str) {
        let cw = b.w / 3; let ch = self.u(82); for (i, s) in sw.iter().enumerate() { let i = i as i32; let k = self.u(48); let x = b.x + i % 3 * cw; let y = b.y + i / 3 * ch; self.knob(Rect::new(x + (cw - k) / 2, y, k, k), s); self.centered(x, y + k + self.u(7), cw - self.u(4), &s.0, 12.0, Regular, TEXT); }
        let y = b.y + 2 * ch; let s = Rect::new(b.x, y, b.w, self.u(46)); self.bright(s); let on = self.dim > 62; self.txt(s.x + self.u(18), s.y + self.u(15), if on { light } else { "" }, 13.0, Bold, 0x15181d); let y = y + self.u(62);
        let n = ga.len().max(1) as i32; let cw = b.w / n; for (i, (l, v)) in ga.iter().enumerate() { let x = b.x + i as i32 * cw; let r = self.u(26); let lw = 4.0 * self.s; self.ring(x + cw / 2, y + r + self.u(3), r, *v, lw); let s = format!("{v}"); self.centered(x, y + r - self.u(5), cw, &s, 14.0, Bold, TEXT); self.centered(x, y + 2 * r + self.u(13), cw - self.u(4), l, 12.0, Regular, MUTED); }
    }
    /// Dos llaves grandes, cuatro chicas y el brillo parado, a escuadra.
    fn board_square(&mut self, b: Rect, sw: &[Switch], ga: &[(String, u32)], pct: &str) {
        let g = self.u(10); let vw = self.u(62); let lw = b.w - vw - g; let hh = self.u(226); let th = self.u(62);
        for (i, s) in sw.iter().take(2).enumerate() { let q = Rect::new(b.x, b.y + i as i32 * (th + g), lw, th); let f = self.hit(q, s.2.clone()); let (rad, bd) = (self.u(31), if f { 2.0 * self.s } else { self.s }); self.c.round(q, rad, Some(if s.1 { ON } else { RAISED }), Some((if f || s.1 { ACCENT } else { EDGE }, bd))); let k = self.u(40); let c = Rect::new(q.x + self.u(11), q.y + (th - k) / 2, k, k); self.c.round(c, k / 2, Some(if s.1 { ACCENT } else { EDGE }), None); self.glyph(s.3, c.inset(self.u(8)), if s.1 { BG } else { TEXT }); self.c.text_fit(c.x + k + self.u(11), q.y + self.u(14), lw - k - self.u(34), &s.0, 14.0 * self.s, Bold, TEXT); let st = if s.1 { self.t("Activado", "On") } else { self.t("Desactivado", "Off") }; self.txt(c.x + k + self.u(11), q.y + self.u(33), &st, 12.5, Regular, MUTED); }
        let y = b.y + 2 * (th + g); let cw = lw / 4; for (i, s) in sw.iter().skip(2).enumerate() { let x = b.x + i as i32 * cw; let k = self.u(44).min(cw - self.u(6)); self.knob(Rect::new(x + (cw - k) / 2, y + self.u(4), k, k), s); let nm = [("Contraste", "Contrast"), ("Silencio", "Quiet"), ("Copia", "Back up"), ("Teclado", "Keys")][i as usize]; let short = self.t(nm.0, nm.1); self.centered(x, y + self.u(56), cw, &short, 11.5, Regular, MUTED); }
        self.bright(Rect::new(b.x + b.w - vw, b.y, vw, hh)); if self.dim > 45 { self.centered(b.x + b.w - vw, b.y + hh - self.u(28), vw, pct, 12.5, Bold, 0x15181d); } self.meters(Rect::new(b.x, b.y + hh + g, b.w, self.u(62)), ga);
    }
    /// Muestra chica de cada diseño para la página Apariencia.
    pub(super) fn mini_board(&mut self, r: Rect, k: u8) {
        if r.w < 12 || r.h < 12 { return; } let rad = self.u(6); self.c.round(r, rad, Some(BG), None); let p = Rect::new(r.x + r.w / 4, r.y + r.h / 12, r.w / 2, r.h * 5 / 6); self.c.round(p, rad, Some(PANEL), Some((EDGE, self.s))); let q = p.inset((p.w / 12).max(2)); let one = 1.max(self.u(1)); let bar = (q.h / 12).max(2);
        match k { 1 => for i in 0..6 { let y = q.y + i * q.h / 6; self.c.fill(Rect::new(q.x, y + bar, q.w / 2, one), MUTED); self.c.round(Rect::new(q.x + q.w - q.w / 5, y + bar / 2, q.w / 5, bar), bar / 2, Some(if i % 2 == 0 { ACCENT } else { EDGE }), None); },
            2 => { let d = (q.w / 5).min(q.h / 4); for i in 0..6 { self.c.round(Rect::new(q.x + i % 3 * q.w / 3 + (q.w / 3 - d) / 2, q.y + i / 3 * (d + bar), d, d), d / 2, Some(if i % 3 == 0 { ACCENT } else { EDGE }), None); } self.c.round(Rect::new(q.x, q.y + q.h - bar * 3, q.w, bar * 2), bar, Some(WHITE), None); }
            3 => { let v = q.w / 5; for i in 0..2 { self.c.round(Rect::new(q.x, q.y + i * q.h / 3, q.w - v - bar, q.h / 4), q.h / 8, Some(if i == 0 { ACCENT } else { EDGE }), None); } let d = (q.h / 6).min(q.w / 7); for i in 0..4 { self.c.round(Rect::new(q.x + i * (q.w - v - bar) / 4, q.y + q.h - d, d, d), d / 2, Some(EDGE), None); } self.c.round(Rect::new(q.x + q.w - v, q.y, v, q.h), v / 2, Some(WHITE), None); }
            _ => { for i in 0..6 { self.c.round(Rect::new(q.x + i % 2 * (q.w / 2 + 1), q.y + i / 2 * q.h / 5, q.w / 2 - 2, (q.h / 5 - 2).max(1)), bar / 2, Some(if i == 0 { ACCENT } else { EDGE }), None); } self.c.round(Rect::new(q.x, q.y + q.h - bar * 3, q.w, bar * 2), bar, Some(WHITE), None); } }
    }
    pub(super) fn look_boards(&mut self, b: Rect, y: &mut i32) {
        let g = self.u(12); let l = self.t("Centro de control", "Control centre"); self.txt(b.x, *y, &l, 14.0, Bold, TEXT); *y += self.u(26); let n = if self.tall { 2 } else { 4 }; let cw = ((b.w - g * (n - 1)) / n).min(self.u(170)); let ph = cw * 11 / 16;
        for (i, nm) in BOARDS.into_iter().enumerate() { let i = i as i32; let q = Rect::new(b.x + i % n * (cw + g), *y + i / n * (ph + self.u(36)), cw, ph); let name = self.t(nm.0, nm.1); self.option(q, &name, self.board == i as u8, Act::Board(i as u8)); self.mini_board(q.inset(self.u(4)), i as u8); } *y += (4 + n - 1) / n * (ph + self.u(36));
        if self.style == DOCK && !self.tall { let l = self.t("Agrandar los íconos del dock al pasar", "Enlarge dock icons on hover"); let bw = self.u(320).min(b.w); self.button(Rect::new(b.x, *y, bw, self.u(42)), &l, Act::Bulge, self.bulge); *y += self.u(60); }
    }

    /// El puntero está sobre el dock: hay que redibujar cuando entra, se mueve adentro o sale.
    pub(super) fn hovering(&mut self, x: i32, y: i32) -> bool {
        if self.menu && !self.cover { let at = |z: &Self, p: Option<(i32, i32)>| p.and_then(|(a, b)| z.hits.iter().rposition(|h| h.0.has(a, b))); let (old, new) = (at(self, self.hover_at), at(self, Some((x, y)))); self.hover_at = Some((x, y)); if old != new { if let Some(Act::Sub(k)) = new.map(|i| self.hits[i].1.clone()) { self.sub = k; } } return old != new; }
        let live = !self.touch && self.style == DOCK && !self.tall && !self.cover && !self.menu && self.panel == 0 && !self.keys; let step = self.u(4).max(1); let zone = Rect::new(self.dock_at.x - self.u(20), self.dock_at.y - self.u(6), self.dock_at.w + self.u(40), self.c.h); let now = if live && self.dock_at.w > 0 && zone.has(x, y) { Some(x / step * step) } else { None }; let new = now != self.hover; self.hover = now; new
    }
    /// Cuánto crece un ícono (0 a 1) según su distancia al puntero.
    pub(super) fn swell(&self, center: i32, reach: i32) -> f32 { let Some(x) = self.hover.filter(|_| self.bulge) else { return 0.0 }; let d = 1.0 - ((x - center).abs() as f32 / reach as f32).min(1.0); d * d * (3.0 - 2.0 * d) }
    /// Guarda cómo se veía la ventana al minimizarla.
    pub(super) fn keep_shot(&mut self) {
        let r = self.frame.cut(Rect::new(0, 0, self.c.w, self.c.h)); if self.on_desktop() || r.w < 40 || r.h < 40 { return; } let w = self.u(236); let h = (r.h * w / r.w).clamp(1, self.u(180)); let mut px = Vec::with_capacity((w * h) as usize);
        for y in 0..h { for x in 0..w { let (x0, x1) = (r.x + x * r.w / w, r.x + ((x + 1) * r.w / w).max(x * r.w / w + 1)); let (y0, y1) = (r.y + y * r.h / h, r.y + ((y + 1) * r.h / h).max(y * r.h / h + 1)); let mut s = [0u32; 4]; for yy in y0..y1.min(self.c.h) { for xx in x0..x1.min(self.c.w) { let p = self.c.px[(yy * self.c.w + xx) as usize]; s[0] += p >> 16 & 255; s[1] += p >> 8 & 255; s[2] += p & 255; s[3] += 1; } } let n = s[3].max(1); px.push(s[0] / n << 16 | s[1] / n << 8 | s[2] / n); } }
        self.shot = Some((self.key_of(), w, h, px));
    }
    /// Nombre de la aplicación sobre el ícono y, si su ventana está minimizada, cómo quedó.
    pub(super) fn dock_label(&mut self, q: Rect, key: &str, name: &str) {
        let shot = self.shot.take(); let seen = shot.as_ref().filter(|s| self.mini && s.0 == key && self.key_of() == key); let z = 13.0 * self.s; let tw = self.c.text_width(name, z, Bold); let (pw, ph) = seen.map_or((tw + self.u(24), self.u(30)), |s| (s.1 + self.u(16), s.2 + self.u(44))); let x = (q.x + (q.w - pw) / 2).clamp(self.u(6), (self.c.w - pw - self.u(6)).max(self.u(6))); let r = Rect::new(x, q.y - ph - self.u(12), pw, ph); let (rad, one, sh) = (self.u(if seen.is_some() { 14 } else { 10 }), self.s, self.u(14)); self.c.shadow(r, rad, sh, 0.4); self.c.round(r, rad, Some(PANEL), Some((EDGE, one)));
        if let Some(s) = seen { self.c.text_fit(r.x + self.u(12), r.y + self.u(9), pw - self.u(24), name, z, Bold, TEXT); let (light, contrast) = (self.c.light, self.c.contrast); self.c.light = false; self.c.contrast = false; let rad = self.u(8); self.c.image(Rect::new(r.x + self.u(8), r.y + self.u(34), s.1, s.2), rad, &s.3); self.c.light = light; self.c.contrast = contrast; } else { self.c.text(r.x + (pw - tw) / 2, r.y + self.u(7), name, z, Bold, TEXT); }
        self.shot = shot;
    }
}
#[cfg(test)] mod tests { use super::*;
    fn sh(n: &str) -> Shell { let d = std::env::temp_dir().join(format!("blos-t{}-{n}", std::process::id())); std::fs::remove_dir_all(&d).ok(); std::fs::create_dir_all(d.join("notas")).unwrap(); let mut s = Shell::new(1280, 800, &d, vec![]); s.cover = false; s.ink = false; s }
    #[test] fn cuatro_controles() { let mut s = sh("c"); for k in 0..4 { s.act(Act::Board(k)); s.act(Act::Panel(extras::CONTROL)); s.draw(); for a in [Act::Warm, Act::Contrast, Act::Quiet, Act::Backup, Act::Keys, Act::Hold, Act::Go(Page::Look), Act::Cover] { assert!(s.hits.iter().any(|h| h.1 == a), "diseño {k}: falta {a:?}"); } let r = s.slider; let (x, y) = (r.x + r.w - 1, r.y); s.pointer(Event::Press(x, y)); s.pointer(Event::Release(x, y)); assert_eq!(s.dim, 100, "diseño {k}"); s.pointer(Event::Press(r.x, r.y + r.h - 1)); s.pointer(Event::Release(r.x, r.y + r.h - 1)); assert_eq!(s.dim, 30, "diseño {k}"); s.act(Act::Panel(extras::CONTROL)); } assert_eq!(Shell::new(800, 600, &s.root.clone(), vec![]).board, 3, "se recuerda"); }
    #[test] fn dock_crece_y_muestra_la_ventana() { let mut s = sh("d"); s.act(Act::Go(Page::Calc)); s.draw(); s.act(Act::Mini); assert_eq!(s.shot.as_ref().map(|x| x.0.as_str()), Some("calc")); s.draw(); let w = s.dock_at.w; let q = s.hits.iter().rev().find(|h| h.1 == Act::Go(Page::Calc)).unwrap().0; let (x, y) = (q.x + q.w / 2, q.y + q.h / 2); assert!(s.pointer(Event::Move(x, y))); assert!(!s.pointer(Event::Move(x, y)), "quieto no redibuja"); s.draw(); assert!(s.dock_at.w > w); assert!(s.pointer(Event::Move(10, 10))); s.draw(); assert_eq!(s.dock_at.w, w); s.act(Act::Bulge); s.pointer(Event::Move(x, y)); s.draw(); assert_eq!(s.dock_at.w, w, "se puede apagar"); s.set_touch(true); s.pointer(Event::Move(x + 40, y)); assert!(s.hover.is_none(), "con el dedo no hay paso por encima"); }
    #[test] fn sin_avisos_calla_los_recordatorios() { let mut s = sh("q"); s.text = "hoy Pagar luz".chars().collect(); s.add_task(); assert_eq!(s.due_list().len(), 1); s.act(Act::Quiet); assert!(s.due_list().is_empty()); s.act(Act::Quiet); assert_eq!(s.due_list().len(), 1); }
}
