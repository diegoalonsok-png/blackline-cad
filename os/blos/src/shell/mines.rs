//! Buscaminas: tres tamaños y seis carátulas. El primer toque nunca pierde; las banderas se ponen con su botón, que sirve igual con el dedo.
use super::*;
/// 0–8 minas alrededor, 9 mina. `seen` descubierta, `flag` con bandera.
#[derive(Clone, Default, PartialEq, Debug)] pub(super) struct Field { pub w: usize, pub h: usize, pub mines: usize, cell: Vec<u8>, seen: Vec<bool>, flag: Vec<bool>, pub lost: Option<usize>, ready: bool }
#[derive(Default)] pub(super) struct Mines { pub f: Field, size: u8, flagging: bool, pub skin: u8, from: u64, took: u64, seed: u64, covers: bool }
const SIZES: [(usize, usize, usize); 3] = [(9, 9, 10), (16, 16, 40), (30, 16, 99)];
/// (español, inglés, mesa, tapada, luz del borde, descubierta, línea, bandera, mina, números)
type Skin = (&'static str, &'static str, Color, Color, Color, Color, Color, Color, Color, [Color; 8]);
const SKINS: [Skin; 6] = [
    ("Plano azul", "Blueprint", 0x0f2438, 0x2b6cb8, 0x5b9be0, 0x16324d, 0x24507a, 0xf0b84a, 0xe0523f, [0x7cc4ff, 0x7fe0a4, 0xff9a8a, 0xc9b0ff, 0xffc26b, 0x7fe6e0, 0xffffff, 0xb8c6d6]),
    ("Papel", "Paper", 0xe9e5da, 0xcfc8b6, 0xf6f2e8, 0xf6f2e8, 0xb9b09a, 0xb02a35, 0x22262b, [0x1f5fbf, 0x2c7a3f, 0xb02a35, 0x4a3a9a, 0x8a4a12, 0x1d7a80, 0x22262b, 0x6b6456]),
    ("Obra", "Building site", 0x23272d, 0xe2a41c, 0xf7c95a, 0x343a42, 0x4a525c, 0xd9432f, 0x111418, [0x8fd0ff, 0x9fe0a0, 0xff9c8c, 0xd0b8ff, 0xf7c95a, 0x8fe6e0, 0xffffff, 0xaab4c0]),
    ("Jardín", "Garden", 0x1f3d25, 0x5da24f, 0x8acb75, 0xd9c79a, 0xb9a673, 0xc93a34, 0x3a2a1c, [0x1f56a8, 0x2a6b2e, 0xb52b2b, 0x4b2f8a, 0x7b3d10, 0x176a70, 0x1b1b1b, 0x5d5136]),
    ("Noche", "Night", 0x0b0d10, 0x2a2f37, 0x434a55, 0x14171b, 0x2a2f37, 0x8dcce0, 0xd58483, [0x8dcce0, 0x8fd6a4, 0xf0a08f, 0xb9a6f0, 0xf0b84a, 0x7fd6cf, 0xf0f2f5, 0x8a93a0]),
    ("Ladrillo", "Brick", 0x4a2a20, 0xb0583c, 0xd2805f, 0xe8d8c6, 0xc7ad94, 0x1d4f8f, 0x2b1a14, [0x1f56a8, 0x2a6b2e, 0xa82424, 0x4b2f8a, 0x7b3d10, 0x176a70, 0x1b1b1b, 0x6a5848])];
impl Field {
    pub(super) fn new(k: usize) -> Field { let (w, h, mines) = SIZES[k.min(2)]; let n = w * h; Field { w, h, mines, cell: vec![0; n], seen: vec![false; n], flag: vec![false; n], lost: None, ready: false } }
    fn near(&self, i: usize) -> Vec<usize> { let (x, y) = ((i % self.w) as i32, (i / self.w) as i32); (-1..=1).flat_map(|b| (-1..=1).map(move |a| (x + a, y + b))).filter(|p| *p != (x, y) && p.0 >= 0 && p.1 >= 0 && p.0 < self.w as i32 && p.1 < self.h as i32).map(|p| p.1 as usize * self.w + p.0 as usize).collect() }
    /// Reparte las minas lejos del primer toque: esa casilla y sus vecinas quedan libres.
    fn lay(&mut self, first: usize, mut seed: u64) { let safe = self.near(first); let mut v: Vec<usize> = (0..self.cell.len()).filter(|i| *i != first && !safe.contains(i)).collect(); seed |= 1; for i in (1..v.len()).rev() { seed ^= seed << 13; seed ^= seed >> 7; seed ^= seed << 17; v.swap(i, (seed % (i as u64 + 1)) as usize); } for i in v.into_iter().take(self.mines) { self.cell[i] = 9; } for i in 0..self.cell.len() { if self.cell[i] != 9 { self.cell[i] = self.near(i).iter().filter(|j| self.cell[**j] == 9).count() as u8; } } self.ready = true; }
    fn show(&mut self, i: usize) { let mut todo = vec![i]; while let Some(i) = todo.pop() { if self.seen[i] || self.flag[i] { continue; } self.seen[i] = true; if self.cell[i] == 9 { self.lost = Some(i); return; } if self.cell[i] == 0 { todo.extend(self.near(i)); } } }
    pub(super) fn won(&self) -> bool { self.ready && self.lost.is_none() && (0..self.cell.len()).all(|i| self.seen[i] || self.cell[i] == 9) }
    fn left(&self) -> i32 { self.mines as i32 - self.flag.iter().filter(|f| **f).count() as i32 }
    fn touch(&mut self, i: usize, flagging: bool, seed: u64) {
        if i >= self.cell.len() || self.lost.is_some() || self.won() { return; }
        // Un número con sus banderas puestas abre lo que falta alrededor.
        if self.seen[i] { let v = self.near(i); if self.cell[i] > 0 && v.iter().filter(|j| self.flag[**j]).count() == self.cell[i] as usize { for j in v { if self.lost.is_none() { self.show(j); } } } return; }
        if flagging { self.flag[i] = !self.flag[i]; return; } if self.flag[i] { return; } if !self.ready { self.lay(i, seed); } self.show(i);
    }
}
impl Shell {
    /// 0 partida nueva, 1 bandera, 2 carátulas, 10–12 tamaño, 20–25 carátula; 100 en adelante: una casilla.
    pub(super) fn mine_act(&mut self, k: u16) {
        let m = &mut self.mines; match k { 0 => { m.f = Field::new(m.size as usize); m.from = 0; m.took = 0; self.focus = usize::MAX; } 1 => m.flagging = !m.flagging, 2 => { m.covers = !m.covers; self.focus = usize::MAX; } 10..=12 => { m.size = (k - 10) as u8; m.flagging = false; return self.mine_act(0); } 20..=25 => { m.skin = (k - 20) as u8; self.save_config(); }
            _ if k >= 100 => { let now = fs::millis(); if m.from == 0 { m.from = now.max(1); m.seed = now.wrapping_mul(0x9e37_79b9_7f4a_7c15) ^ m.seed.rotate_left(17); } let over = m.f.lost.is_some() || m.f.won(); m.f.touch((k - 100) as usize, m.flagging, m.seed); if !over && (m.f.lost.is_some() || m.f.won()) { m.took = now.saturating_sub(m.from) / 1000; } } _ => {} }
    }
    fn mine_cell(&mut self, r: Rect, k: &Skin, v: Option<u8>, flag: bool, hot: bool) {
        let open = v.is_some(); let (x, y, w) = (r.x as f32, r.y as f32, r.w as f32); let b = (w * 0.07).max(1.0).round() as i32; self.c.fill(r, if open { k.6 } else { k.4 }); let i = if open { Rect::new(r.x, r.y, r.w - 1, r.h - 1) } else { Rect::new(r.x + b, r.y + b, r.w - b, r.h - b) }; self.c.fill(i, if open { k.5 } else { k.3 }); if !open { self.c.fill(Rect::new(r.x + r.w - 1, r.y, 1, r.h), k.2); self.c.fill(Rect::new(r.x, r.y + r.h - 1, r.w, 1), k.2); }
        if flag { self.c.fill(Rect::new((x + w * 0.42) as i32, (y + w * 0.22) as i32, b.max(2), (w * 0.58) as i32), k.2); self.c.poly(&[(x + w * 0.45, y + w * 0.2), (x + w * 0.82, y + w * 0.36), (x + w * 0.45, y + w * 0.52)], k.7, k.7); }
        match v { Some(9) => { let c: Vec<(f32, f32)> = (0..16).map(|i| { let t = i as f32 / 16.0 * std::f32::consts::TAU; let q = w * if i % 2 == 0 { 0.36 } else { 0.25 }; (x + w * 0.5 + q * t.cos(), y + w * 0.5 + q * t.sin()) }).collect(); self.c.poly(&c, k.8, k.8); } Some(n) if n > 0 => { let z = w * 0.62; let s = n.to_string(); let tw = self.c.text_width(&s, z, Bold); self.c.text(r.x + (r.w - tw) / 2, r.y + ((w - z * 1.21) / 2.0) as i32, &s, z, Bold, k.9[n as usize - 1]); } _ => {} }
        if hot { let one = 2.4 * self.s; self.c.round(r, 1, None, Some((ACCENT, one))); }
    }
    pub(super) fn mines_page(&mut self, b: Rect, area: Rect, y: &mut i32) {
        if self.mines.f.w == 0 { self.mine_act(0); } let k = SKINS[self.mines.skin.min(5) as usize]; let g = self.u(8); let bh = self.u(38);
        let dark = { let c = k.2; ((c >> 16) * 3 + (c >> 8 & 255) * 6 + (c & 255)) / 10 < 128 }; let ink = if dark { 0xfffffe } else { 0x14181d }; self.c.fill(area, k.2);
        let n = self.t("Nueva", "New"); let fl = self.t("Bandera", "Flag"); let cv = self.t("Carátula", "Cover"); let mut x = b.x; let row = [(n, Act::Mine(0), false), (fl, Act::Mine(1), self.mines.flagging), (cv, Act::Mine(2), self.mines.covers), ("9 × 9".into(), Act::Mine(10), self.mines.size == 0), ("16 × 16".into(), Act::Mine(11), self.mines.size == 1), ("30 × 16".into(), Act::Mine(12), self.mines.size == 2)];
        for (s, a, on) in row { let w = self.c.text_width(&s, 14.0 * self.s, Regular) + self.u(28); if x + w > b.x + b.w && x > b.x { x = b.x; *y += bh + g; } self.button(Rect::new(x, *y, w, bh), &s, a, on); x += w + g; } *y += bh + g;
        let f = self.mines.f.clone(); let s = if f.won() { format!("{} {} s", self.t("¡Campo limpio! En", "Field cleared! In"), self.mines.took) } else if f.lost.is_some() { self.t("Había una mina. Tocá Nueva para volver a empezar.", "There was a mine. Press New to start again.") } else { format!("{} {}", self.t("Minas por marcar:", "Mines to flag:"), f.left()) }; let z = 14.0 * self.s; self.c.text_fit(b.x, *y + self.u(4), b.w, &s, z, Bold, ink); *y += self.u(32);
        if self.mines.covers { let n = if self.tall { 3 } else { 6 }; let w = (b.w - g * (n - 1)) / n; let h = self.u(64); for (i, s) in SKINS.iter().enumerate() { let i = i as i32; let q = Rect::new(b.x + i % n * (w + g), *y + i / n * (h + g), w, h); let f = self.hit(q, Act::Mine(20 + i as u16)); let on = self.mines.skin as i32 == i; let (rad, bd) = (self.u(6), if on || f { 2.6 } else { 1.0 } * self.s); self.c.round(q, rad, Some(s.2), Some((if on || f { ACCENT } else { s.6 }, bd))); let t = self.u(24); let (tx, ty) = (q.x + self.u(10), q.y + self.u(8)); self.mine_cell(Rect::new(tx, ty, t, t), s, None, true, false); self.mine_cell(Rect::new(tx + t, ty, t, t), s, Some(1), false, false); self.mine_cell(Rect::new(tx + t * 2, ty, t, t), s, Some(3), false, false); let d = ((s.2 >> 16) * 3 + (s.2 >> 8 & 255) * 6 + (s.2 & 255)) / 10 < 128; let name = if self.en { s.1 } else { s.0 }; self.c.text_fit(tx, q.y + self.u(39), w - self.u(16), name, 13.0 * self.s, Regular, if d { 0xfffffe } else { 0x14181d }); } *y += (6 / n) * (h + g); }
        // En una pantalla alta el campo ancho se acuesta: 30 × 16 se ve como 16 × 30.
        let turn = self.tall && f.w > f.h; let (cw, ch) = if turn { (f.h, f.w) } else { (f.w, f.h) }; let room = (area.y + area.h - *y - self.u(12)).max(self.u(160)); let t = (b.w / cw as i32).min(room / ch as i32).clamp(self.u(16), self.u(46)); let x0 = b.x + (b.w - t * cw as i32) / 2; let over = f.lost.is_some() || f.won();
        for i in 0..f.cell.len() { let (cx, cy) = if turn { (i / f.w, i % f.w) } else { (i % f.w, i / f.w) }; let q = Rect::new(x0 + cx as i32 * t, *y + cy as i32 * t, t, t); let hot = !over && self.hit(q, Act::Mine(100 + i as u16)); let v = if f.seen[i] || over && f.cell[i] == 9 && !f.flag[i] { Some(f.cell[i]) } else { None }; self.mine_cell(q, &k, v, f.flag[i], hot || f.lost == Some(i)); }
        *y += t * ch as i32 + self.u(8);
    }
    /// Los juegos del sistema y, en la edición conectada, la puerta a los que se instalan.
    pub(super) fn games_page(&mut self, b: Rect, y: &mut i32) {
        let (h, s) = (self.t("Juegos", "Games"), self.t("Buscaminas y Solitario vienen con el sistema y funcionan sin conexión.", "Minesweeper and Solitaire come with the system and work offline.")); self.heading(b, y, &h, &s);
        let l = vec![(Page::Mines, self.t("Buscaminas", "Minesweeper"), self.t("Tres tamaños y seis carátulas", "Three sizes and six covers"), None, Act::Go(Page::Mines)), (Page::Cards, self.t("Solitario", "Solitaire"), self.t("Ocho dorsos y cuatro mesas", "Eight card backs and four tables"), None, Act::Go(Page::Cards))]; self.cards(b, y, l); *y += self.u(14);
        if WEB { let h = self.t("Juegos de Blackline", "Blackline games"); self.txt(b.x, *y, &h, 16.0, Bold, TEXT); *y += self.u(28);
            let l = vec![(Page::Games, self.t("Ajedrez", "Chess"), self.t("Piezas de arquitectura y aves; también en línea", "Buildings and birds as pieces; also online"), None, Act::Launch3(4)), (Page::Games, self.t("Solitario de los arquitectos", "Architects solitaire"), self.t("Cincuenta y dos retratos a lápiz", "Fifty-two pencil portraits"), None, Act::Launch3(5)), (Page::Games, self.t("Cubo de los elementos", "Elements cube"), self.t("La tabla periódica, en cinco estilos", "The periodic table, in five styles"), None, Act::Launch3(6)), (Page::Games, self.t("Torres", "Towers"), self.t("Columnas, arcos y casas que caen", "Falling columns, arches and houses"), None, Act::Launch3(7))]; self.cards(b, y, l); *y += self.u(14); }
        let h = self.t("Juegos que se instalan", "Games you can install"); self.txt(b.x, *y, &h, 16.0, Bold, TEXT); *y += self.u(28);
        let s = self.t("La edición conectada instala Steam y el lanzador de Minecraft desde Flathub, con tu cuenta: tocá el equipo en la barra y elegí Juegos. Necesitan una PC de 64 bits, una placa de video con Vulkan u OpenGL y lugar en el disco.", "The connected edition installs Steam and the Minecraft launcher from Flathub, with your account: open the computer panel in the bar and choose Games. They need a 64-bit PC, a graphics card with Vulkan or OpenGL, and disk space."); for l in self.c.wrap(&s, b.w, 14.0 * self.s, Regular) { self.txt(b.x, *y, l.trim_end(), 14.0, Regular, MUTED); *y += self.u(21); } *y += self.u(12);
        for (n, es, en, ok) in GAMES { let r = Rect::new(b.x, *y, b.w, self.u(58)); let (rad, one) = (self.u(8), self.s); self.c.round(r, rad, Some(PANEL), Some((EDGE, one))); self.c.text_fit(r.x + self.u(14), r.y + self.u(9), r.w - self.u(28), n, 15.0 * self.s, Bold, TEXT); let t = self.t(es, en); self.c.text_fit(r.x + self.u(14), r.y + self.u(32), r.w - self.u(28), &t, 13.0 * self.s, Regular, if ok { MUTED } else { RED }); *y += self.u(66); }
    }
}
/// (nombre, español, inglés, si funciona en Linux). Los nombres pertenecen a sus editores.
const GAMES: [(&str, &str, &str, bool); 5] = [
    ("Minecraft: Java Edition", "Con su lanzador oficial y tu cuenta de Microsoft", "With its official launcher and your Microsoft account", true),
    ("Counter-Strike 2", "Gratis en Steam. Versión nativa para Linux; necesita Vulkan", "Free on Steam. Native Linux version; needs Vulkan", true),
    ("Portal 2", "Se compra en Steam. Versión nativa para Linux", "Sold on Steam. Native Linux version", true),
    ("Half-Life 2", "Se compra en Steam. Versión nativa para Linux", "Sold on Steam. Native Linux version", true),
    ("League of Legends", "No se puede: su sistema antitrampas sólo admite Windows y Mac", "Not possible: its anti-cheat only supports Windows and Mac", false)];
#[cfg(test)] mod tests { use super::*;
    #[test] fn reglas() { for (k, first) in [(0usize, 40usize), (1, 0), (2, 479)] { for seed in 1..40u64 { let mut f = Field::new(k); f.touch(first, false, seed * 7919); assert!(f.lost.is_none(), "el primer toque no pierde"); assert_eq!(f.cell[first], 0); assert_eq!(f.cell.iter().filter(|c| **c == 9).count(), f.mines); for i in 0..f.cell.len() { if f.seen[i] && f.cell[i] == 0 { assert!(f.near(i).iter().all(|j| f.seen[*j])); } } while !f.won() { let i = (0..f.cell.len()).find(|i| !f.seen[*i] && f.cell[*i] != 9).unwrap(); f.touch(i, false, 1); assert!(f.lost.is_none()); } assert_eq!(f.left(), f.mines as i32); } }
        let mut f = Field::new(0); f.touch(0, false, 5); let m = f.cell.iter().position(|c| *c == 9).unwrap(); f.touch(m, true, 5); assert!(f.flag[m]); f.touch(m, false, 5); assert!(!f.seen[m] && f.lost.is_none(), "una bandera protege"); f.touch(m, true, 5); f.touch(m, false, 5); assert_eq!(f.lost, Some(m)); let was = f.clone(); f.touch(1, true, 5); assert_eq!(f, was); }
    #[test] fn pantalla() { let d = std::env::temp_dir().join(format!("blos-min-{}", std::process::id())); std::fs::remove_dir_all(&d).ok(); std::fs::create_dir_all(d.join("notas")).unwrap(); for (w, h) in [(1280, 800), (420, 900), (800, 480)] { let mut s = Shell::new(w, h, &d, vec![]); s.cover = false; s.act(Act::Go(Page::Games)); s.draw(); s.act(Act::Go(Page::Mines)); for k in [0, 2, 10, 11, 12, 21, 23, 1, 150, 1, 170] { s.act(Act::Mine(k)); s.draw(); } assert_eq!(s.mines.skin, 3); } let s = Shell::new(800, 600, &d, vec![]); assert_eq!(s.mines.skin, 3, "la carátula se recuerda"); }
}
