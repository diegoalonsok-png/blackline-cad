//! Lienzo en memoria: rectángulos redondeados, líneas y texto con suavizado.
use ab_glyph::{point, Font, FontRef, GlyphId, PxScale, ScaleFont};
use std::collections::HashMap;

pub type Color = u32;
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Rect { pub x: i32, pub y: i32, pub w: i32, pub h: i32 }
impl Rect {
    pub fn new(x: i32, y: i32, w: i32, h: i32) -> Self { Rect { x, y, w, h } }
    pub fn has(&self, x: i32, y: i32) -> bool { x >= self.x && y >= self.y && x < self.x + self.w && y < self.y + self.h }
    /// La parte común con otro rectángulo (vacía si no se tocan).
    pub fn cut(&self, o: Rect) -> Self { let (x, y) = (self.x.max(o.x), self.y.max(o.y)); Rect::new(x, y, ((self.x + self.w).min(o.x + o.w) - x).max(0), ((self.y + self.h).min(o.y + o.h) - y).max(0)) }
    pub fn inset(&self, d: i32) -> Self { Rect::new(self.x + d, self.y + d, self.w - 2 * d, self.h - 2 * d) }
}
#[derive(Clone, Copy, PartialEq, Eq, Hash)]
pub enum Weight { Regular, Bold, Serif }
struct Glyph { w: i32, h: i32, dx: i32, dy: i32, a: Vec<u8> }

/// Tema de contraste alto, para sol directo o baja visión: fondo blanco, trazos y texto negros.
fn high(c: Color) -> Color { match c { 0x0d0f12 | 0x111216 | 0x17191e | 0x1d2026 | 0x191b21 | 0x0e1014 | 0x111315 | 0x14161a => 0xffffff, 0x181b20 => 0xf1f1f1, 0x1d3a47 => 0xcbe6f1, 0x353a43 | 0x32353d | 0x777d88 | 0x3b5a68 | 0xf0f2f5 | 0xf5f6f8 => 0x000000, 0x23272e | 0x262a31 => 0x8a8a8a, 0xa6aeb9 | 0x6f7884 => 0x2b2b2b, 0x8dcce0 => 0x00486b, 0xf0b84a => 0x7a4a00, 0xd58483 => 0xb00020, 0x2a1a1c => 0xffe5e8, c => c } }
/// Tema claro: los mismos papeles de cada color, sobre fondo claro.
fn light(c: Color) -> Color { match c { 0x0d0f12 => 0xf4f6f9, 0x111216 | 0x17191e | 0x191b21 | 0x0e1014 | 0x14161a => 0xffffff, 0x1d2026 => 0xeceff4, 0x111315 => 0xf7f9fb, 0x181b20 => 0xe9edf2, 0x353a43 => 0xcbd3dd, 0x32353d => 0xdde2e9, 0x23272e | 0x262a31 => 0xe1e6ed, 0x777d88 => 0x8b95a3, 0xf0f2f5 | 0xf5f6f8 => 0x15181d, 0xa6aeb9 => 0x525d6a, 0x6f7884 => 0x66717f, 0xf0b84a => 0x8a5a00, 0xd58483 => 0xb3261e, 0x2a1a1c => 0xfdecea, c => c } }
/// Color de acento: (texto y trazos, fondo de lo elegido) para el tema oscuro y para el claro.
pub const ACCENTS: [[Color; 4]; 8] = [[0x8dcce0, 0x1d3a47, 0x0b6480, 0xd3ecf5], [0x8fd6a4, 0x1c3d2a, 0x1f7040, 0xd5f0de], [0xf0c070, 0x45350f, 0x805300, 0xfbe9c6], [0xf0a08c, 0x4a261d, 0xa83c26, 0xfcdfd7], [0xbda7f0, 0x33284f, 0x6440b8, 0xe7dffb], [0x96caff, 0x1b3654, 0x155da2, 0xd6e8fb], [0xf29bc1, 0x4a2038, 0xa82a68, 0xfbdcea], [0xd3d8de, 0x343a42, 0x3f4853, 0xe0e4e9]];
/// Paletas de los estilos (`shell/styles.rs`), en orden: fondo, panel, realce, borde, texto, texto secundario, acento, fondo de lo elegido. La 0 son los colores de siempre.
pub const SKINS: [[Color; 8]; 12] = [[0; 8], [0x1e2226, 0x25292e, 0x2f353c, 0x4b535c, 0xeef1f4, 0xabb3bc, 0x4fcfe4, 0x17424c], [0x15171a, 0x1b1d21, 0x25282d, 0x3b3f46, 0xf1efea, 0x9da3ab, 0xe3a43a, 0x40311a], [0x0d0b16, 0x15121f, 0x1f1b2e, 0x40365e, 0xf4f1ff, 0xaaa1ca, 0x33e0ff, 0x123b4d], [0xfffdf2, 0xfffffe, 0xffe98a, 0x111112, 0x111112, 0x4a4a4a, 0xc4005f, 0xffd3e8], [0x0b3160, 0x0f3b70, 0x184a84, 0x5f8fc4, 0xfffffe, 0xbdd3ec, 0xa9dcff, 0x275d9b], [0xf4eee0, 0xfbf7ec, 0xeee5d0, 0xc4b594, 0x2a2722, 0x655d4e, 0xb0302a, 0xf0d9cf], [0x2a2b2d, 0x353639, 0x454649, 0x5d5e62, 0xece9e3, 0xb4b1ab, 0xff9446, 0x543420], [0xf4efe0, 0xfffbf0, 0xe9e0c8, 0x1a1a1b, 0x161617, 0x504b42, 0xc8201f, 0xf7d9a0], [0x060a06, 0x0a120a, 0x112212, 0x23542a, 0xb8ffc4, 0x67c27b, 0x4dff6a, 0x0f3a18], [0xebe9e6, 0xf7f5f3, 0xf3dfdb, 0xd9a39d, 0x111112, 0x5f5855, 0xc8372d, 0xfbd0cb], [0xe8dfdb, 0xfffffe, 0xf6efec, 0x1a1a1c, 0x1a1a1b, 0x57504d, 0xcf0a28, 0xffe08a]];
pub struct Canvas {
    pub contrast: bool,
    pub light: bool,
    pub accent: usize,
    /// Estilo en uso: 0 es el de siempre; los demás toman su paleta de `SKINS`.
    pub skin: usize,
    /// Tipografía: 0 Roboto, 1 Gelasio (con serifa), 2 Roboto Mono.
    pub face: usize,
    /// Redondeo de los íconos, como parte de su ancho.
    pub corner: f32,
    /// Imagen de la persona para el fondo, y su número de versión.
    photo: Option<image::DynamicImage>,
    photo_id: u32,
    /// Fondo de pantalla ya dibujado y su versión chica y difusa, para los vidrios.
    back: Vec<Color>,
    soft: (i32, i32, Vec<[f32; 3]>),
    key: Option<(u8, bool, bool, u32)>,
    clip: Rect,
    pub w: i32,
    pub h: i32,
    pub px: Vec<Color>,
    /// Las tipografías de CAD2D3D: Roboto normal y media, y una itálica con serifa para los acentos. La cuarta sólo aporta flechas y símbolos que Roboto no trae.
    fonts: [FontRef<'static>; 8],
    cache: HashMap<(GlyphId, u32, usize), Glyph>,
}
pub fn mix(bg: Color, fg: Color, a: u32) -> Color {
    if a >= 255 { return fg; }
    let f = |s: u32| { let (b, c) = ((bg >> s) & 255, (fg >> s) & 255); ((b * (255 - a) + c * a + 127) / 255) << s };
    f(16) | f(8) | f(0)
}
/// Cubre toda la superficie con la imagen, sin deformarla.
fn fill_with(p: &image::DynamicImage, w: i32, h: i32) -> Vec<Color> { p.resize_to_fill(w.max(1) as u32, h.max(1) as u32, image::imageops::FilterType::Triangle).to_rgb8().pixels().map(|c| (c[0] as u32) << 16 | (c[1] as u32) << 8 | c[2] as u32).collect() }
fn open_photo(b: &[u8]) -> Option<image::DynamicImage> { use image::ImageDecoder; let mut r = image::ImageReader::new(std::io::Cursor::new(b)).with_guessed_format().ok()?; let mut l = image::Limits::default(); l.max_image_width = Some(12000); l.max_image_height = Some(12000); l.max_alloc = Some(200 << 20); r.limits(l);
    let mut d = r.into_decoder().ok()?; let turn = d.orientation().ok()?; let mut p = image::DynamicImage::from_decoder(d).ok()?; p.apply_orientation(turn); if p.width().max(p.height()) > 3000 { p = p.thumbnail(3000, 3000); } Some(image::DynamicImage::ImageRgb8(p.to_rgb8())) }
impl Canvas {
    pub fn new(w: i32, h: i32) -> Self {
        let f = |b: &'static [u8]| FontRef::try_from_slice(b).expect("tipografía incluida");
        Canvas { contrast: false, light: false, accent: 0, skin: 0, face: 0, corner: 0.26, photo: None, photo_id: 0, back: vec![], soft: (0, 0, vec![]), key: None, clip: Rect::new(0, 0, w, h), w, h, px: vec![0; (w * h) as usize], cache: HashMap::new(),
            fonts: [f(include_bytes!("../assets/Roboto-Regular.ttf")), f(include_bytes!("../assets/Roboto-Medium.ttf")), f(include_bytes!("../assets/Gelasio-Italic.ttf")), f(include_bytes!("../assets/Inter-Simbolos.otf")), f(include_bytes!("../assets/Gelasio-Regular.ttf")), f(include_bytes!("../assets/Gelasio-SemiBold.ttf")), f(include_bytes!("../assets/RobotoMono-Regular.ttf")), f(include_bytes!("../assets/RobotoMono-Medium.ttf"))] }
    }
    /// Traduce un color de la interfaz al tema en uso; los demás pasan sin cambios.
    pub fn tone(&self, c: Color) -> Color {
        if self.contrast { return high(c); }
        let a = ACCENTS[self.accent.min(ACCENTS.len() - 1)]; let k = self.light as usize * 2;
        if self.skin > 0 { let p = SKINS[self.skin.min(11)]; let (hi, on) = if self.accent >= 8 { (p[6], p[7]) } else { (a[k], a[k + 1]) }; return match c { 0x0d0f12 | 0x0e1014 | 0x111315 => p[0], 0x111216 | 0x17191e | 0x191b21 | 0x14161a => p[1], 0x1d2026 => p[2], 0x353a43 | 0x32353d => p[3], 0x181b20 => mix(p[0], p[3], 70), 0x23272e | 0x262a31 => mix(p[1], p[3], 120), 0x777d88 => mix(p[3], p[4], 90), 0xf0f2f5 | 0xf5f6f8 => p[4], 0xa6aeb9 => p[5], 0x6f7884 => mix(p[5], p[1], 50), 0x8dcce0 => hi, 0x1d3a47 => on, 0x3b5a68 => mix(hi, p[1], 130), c if self.light => light(c), c => c }; }
        match c { 0x8dcce0 => a[k], 0x1d3a47 => a[k + 1], 0x3b5a68 => mix(a[k], if self.light { 0xffffff } else { 0x0d0f12 }, 140), c if self.light => light(c), c => c }
    }
    /// Limita todo lo que se dibuje después a un rectángulo; `None` lo quita.
    pub fn clip(&mut self, r: Option<Rect>) { let all = Rect::new(0, 0, self.w, self.h); self.clip = r.map_or(all, |r| r.cut(all)); }
    fn blend(&mut self, x: i32, y: i32, c: Color, a: u32) {
        if a > 0 && self.clip.has(x, y) { let p = &mut self.px[(y * self.w + x) as usize]; *p = mix(*p, c, a); }
    }
    pub fn fill(&mut self, r: Rect, c: Color) { let c = self.tone(c);
        let r = r.cut(self.clip); let (x0, x1) = (r.x, r.x + r.w);
        for y in r.y..r.y + r.h { let o = (y * self.w) as usize; if x1 > x0 { self.px[o + x0 as usize..o + x1 as usize].fill(c); } }
    }
    /// Rectángulo redondeado; `border` se dibuja hacia adentro.
    pub fn round(&mut self, r: Rect, rad: i32, fill: Option<Color>, border: Option<(Color, f32)>) { let (fill, border) = (fill.map(|c| self.tone(c)), border.map(|b| (self.tone(b.0), b.1))); let k = r.cut(self.clip);
        let rad = (rad as f32).min(r.w as f32 / 2.0).min(r.h as f32 / 2.0);
        let (hw, hh) = (r.w as f32 / 2.0, r.h as f32 / 2.0);
        for y in k.y..k.y + k.h {
            for x in k.x..k.x + k.w {
                let qx = ((x - r.x) as f32 + 0.5 - hw).abs() - hw + rad;
                let qy = ((y - r.y) as f32 + 0.5 - hh).abs() - hh + rad;
                let d = qx.max(qy).min(0.0) + qx.max(0.0).hypot(qy.max(0.0)) - rad;
                let cover = |v: f32| ((0.5 - v).clamp(0.0, 1.0) * 255.0) as u32;
                let out = cover(d);
                if out == 0 { continue; }
                if let Some((bc, bw)) = border {
                    let inner = cover(d + bw);
                    if inner < 255 { self.blend(x, y, bc, out - out * inner / 255); }
                    if let Some(f) = fill { self.blend(x, y, f, inner); }
                } else if let Some(f) = fill { self.blend(x, y, f, out); }
            }
        }
    }
    pub fn line(&mut self, a: (f32, f32), b: (f32, f32), width: f32, c: Color) { let c = self.tone(c);
        let (dx, dy) = (b.0 - a.0, b.1 - a.1);
        let l2 = (dx * dx + dy * dy).max(1e-6);
        let m = width / 2.0 + 1.0;
        for y in (a.1.min(b.1) - m) as i32..=(a.1.max(b.1) + m) as i32 {
            for x in (a.0.min(b.0) - m) as i32..=(a.0.max(b.0) + m) as i32 {
                let (px, py) = (x as f32 + 0.5 - a.0, y as f32 + 0.5 - a.1);
                let t = ((px * dx + py * dy) / l2).clamp(0.0, 1.0);
                let d = (px - t * dx).hypot(py - t * dy) - width / 2.0;
                self.blend(x, y, c, ((0.5 - d).clamp(0.0, 1.0) * 255.0) as u32);
            }
        }
    }
    /// Tipografía y dibujo de un carácter: si la elegida no lo tiene, el de símbolos.
    fn pick(&self, c: char, wt: Weight) -> (usize, GlyphId) { let k = match (self.face, wt) { (_, Weight::Serif) => 2, (1, Weight::Regular) => 4, (1, _) => 5, (2, Weight::Regular) => 6, (2, _) => 7, (_, Weight::Regular) => 0, _ => 1 }; let id = self.fonts[k].glyph_id(c); if id.0 == 0 { let s = self.fonts[3].glyph_id(c); if s.0 != 0 { return (3, s); } } (k, id) }
    /// `ab_glyph` mide por la altura total de la fuente; acá los tamaños son por cuerpo.
    fn scale(&self, k: usize, size: f32) -> PxScale { let f = &self.fonts[k]; let size = if k >= 6 { size * 0.92 } else { size }; PxScale::from(size * f.height_unscaled() / f.units_per_em().unwrap_or(1000.0)) }
    pub fn text_width(&self, s: &str, size: f32, wt: Weight) -> i32 {
        s.chars().map(|c| { let (k, id) = self.pick(c, wt); self.fonts[k].as_scaled(self.scale(k, size)).h_advance(id) }).sum::<f32>().ceil() as i32
    }
    /// `y` es el borde superior de la línea; devuelve la x final.
    pub fn text(&mut self, x: i32, y: i32, s: &str, size: f32, wt: Weight, c: Color) -> i32 { let c = self.tone(c);
        let mut pen = x as f32;
        let base = y as f32 + size * 0.96;
        for ch in s.chars() {
            let (k, id) = self.pick(ch, wt); let scale = self.scale(k, size);
            let key = (id, size.to_bits(), k);
            if !self.cache.contains_key(&key) {
                let g = id.with_scale_and_position(scale, point(0.0, 0.0));
                let gl = match self.fonts[k].outline_glyph(g) {
                    Some(o) => { let b = o.px_bounds(); let (w, h) = (b.width() as i32, b.height() as i32); let mut a = vec![0u8; (w * h) as usize];
                        o.draw(|gx, gy, v| if (gx as i32) < w && (gy as i32) < h { a[(gy as i32 * w + gx as i32) as usize] = (v.clamp(0.0, 1.0) * 255.0) as u8 });
                        Glyph { w, h, dx: b.min.x as i32, dy: b.min.y as i32, a } }
                    None => Glyph { w: 0, h: 0, dx: 0, dy: 0, a: vec![] },
                };
                self.cache.insert(key, gl);
            }
            let g = self.cache.remove(&key).unwrap();
            let (ox, oy) = (pen.round() as i32 + g.dx, base.round() as i32 + g.dy);
            for j in 0..g.h { for i in 0..g.w { self.blend(ox + i, oy + j, c, g.a[(j * g.w + i) as usize] as u32); } }
            self.cache.insert(key, g);
            pen += self.fonts[k].as_scaled(scale).h_advance(id);
        }
        pen as i32
    }
    /// Texto recortado con puntos suspensivos si no entra.
    pub fn text_fit(&mut self, x: i32, y: i32, max: i32, s: &str, size: f32, wt: Weight, c: Color) {
        if self.text_width(s, size, wt) <= max { self.text(x, y, s, size, wt, c); return; }
        let mut t: String = s.into();
        while !t.is_empty() && self.text_width(&format!("{t}…"), size, wt) > max { t.pop(); }
        self.text(x, y, &format!("{t}…"), size, wt, c);
    }
    pub fn wrap(&self, s: &str, max: i32, size: f32, wt: Weight) -> Vec<String> {
        let mut out = vec![];
        for par in s.split('\n') {
            let mut l = String::new();
            for word in par.split_inclusive(' ') {
                if !l.is_empty() && self.text_width(&format!("{l}{}", word.trim_end()), size, wt) > max { out.push(std::mem::take(&mut l)); }
                for ch in word.chars() { if self.text_width(&format!("{l}{ch}"), size, wt) > max && !l.is_empty() && ch != ' ' { out.push(std::mem::take(&mut l)); } l.push(ch); }
            }
            out.push(l);
        }
        out
    }
    /// Conserva las preferencias de aspecto al cambiar de tamaño.
    pub fn adopt(&mut self, o: Canvas) { self.contrast = o.contrast; self.light = o.light; self.accent = o.accent; self.face = o.face; self.corner = o.corner; self.photo = o.photo; self.photo_id = o.photo_id; }
    /// Prepara una imagen JPG o PNG para usarla de fondo. Falso si no se puede leer.
    pub fn set_photo(&mut self, b: &[u8]) -> bool { let p = open_photo(b); let ok = p.is_some(); if ok { self.photo = p; self.photo_id += 1; } ok }
    pub fn readable(b: &[u8]) -> bool { open_photo(b).is_some() }
    /// Una imagen recortada al cuadrado y reducida a `n` puntos por lado.
    pub fn small(b: &[u8], n: u32) -> Option<Vec<Color>> { let i = image::load_from_memory(b).ok()?.resize_to_fill(n, n, image::imageops::FilterType::Triangle).to_rgb8(); Some(i.pixels().map(|p| (p[0] as u32) << 16 | (p[1] as u32) << 8 | p[2] as u32).collect()) }
    /// La dibuja dentro de un cuadrado de puntas redondeadas.
    pub fn stamp(&mut self, r: Rect, p: &[Color], n: i32) { let q = r.cut(self.clip); let rad = r.w as f32 * 0.24; let (cx, cy, h) = (r.x as f32 + r.w as f32 / 2.0, r.y as f32 + r.h as f32 / 2.0, r.w as f32 / 2.0); for y in q.y..q.y + q.h { for x in q.x..q.x + q.w { let (dx, dy) = (((x as f32 + 0.5 - cx).abs() - h + rad).max(0.0), ((y as f32 + 0.5 - cy).abs() - h + rad).max(0.0)); let a = (rad - (dx * dx + dy * dy).sqrt() + 0.5).clamp(0.0, 1.0); if a <= 0.0 { continue; } let (u, v) = ((x - r.x) * n / r.w, (y - r.y) * n / r.h); let c = p[(v.clamp(0, n - 1) * n + u.clamp(0, n - 1)) as usize]; let i = (y * self.w + x) as usize; let o = self.px[i]; let m = |s: u32| { let (f, b) = ((c >> s & 255) as f32, (o >> s & 255) as f32); ((b + (f - b) * a) as u32) << s }; self.px[i] = m(16) | m(8) | m(0); } } }
    pub fn has_photo(&self) -> bool { self.photo.is_some() }
    pub fn photo_thumb(&self, w: i32, h: i32) -> Option<Vec<Color>> { self.photo.as_ref().map(|p| fill_with(p, w, h)) }
    /// Pinta el fondo elegido; lo calcula sólo cuando cambia.
    pub fn backdrop(&mut self, kind: u8) {
        let key = (kind, self.light, self.contrast, self.photo_id);
        if self.key != Some(key) {
            self.back = if self.contrast { vec![0xffffff; (self.w * self.h) as usize] } else if let (5, Some(p)) = (kind, &self.photo) { fill_with(p, self.w, self.h) } else { crate::wall::paint(kind, self.w, self.h, self.light) }; self.key = Some(key);
            let n = (self.w.max(self.h) / 40).max(4); let (sw, sh) = (self.w / n + 2, self.h / n + 2); let rgb = |c: Color| [(c >> 16 & 255) as f32, (c >> 8 & 255) as f32, (c & 255) as f32];
            let at = |x: i32, y: i32| rgb(self.back[(y.clamp(0, self.h - 1) * self.w + x.clamp(0, self.w - 1)) as usize]);
            let v = (0..sw * sh).map(|i| { let (cx, cy) = (i % sw * n, i / sw * n); let mut s = [0f32; 3]; for a in -6..=6 { for b in -6..=6 { let p = at(cx + a * n / 3, cy + b * n / 3); for j in 0..3 { s[j] += p[j] / 169.0; } } } s }).collect(); self.soft = (n, sw, v);
        }
        self.px.copy_from_slice(&self.back);
    }
    fn blurred(&self, x: i32, y: i32) -> [f32; 3] { let (n, sw, v) = &self.soft; let (i, j) = (x / n, y / n); let (u, w) = ((x % n) as f32 / *n as f32, (y % n) as f32 / *n as f32); let k = (j * sw + i) as usize; let (a, b, c, d) = (v[k], v[k + 1], v[k + *sw as usize], v[k + *sw as usize + 1]); std::array::from_fn(|q| (a[q] * (1.0 - u) + b[q] * u) * (1.0 - w) + (c[q] * (1.0 - u) + d[q] * u) * w) }
    /// Claridad del fondo en un punto, de 0 a 1: decide si el texto encima va claro u oscuro.
    pub fn luma(&self, x: i32, y: i32) -> f32 { let p = self.blurred(x.clamp(0, self.w - 1), y.clamp(0, self.h - 1)); (p[0] * 0.299 + p[1] * 0.587 + p[2] * 0.114) / 255.0 }
    /// Vidrio: el fondo difuso teñido con `tint`, `a` de 0 a 255. Con contraste alto es una superficie lisa.
    pub fn glass(&mut self, r: Rect, rad: i32, tint: Color, a: u32, edge: Option<f32>) {
        if self.contrast { return self.round(r, rad, Some(tint), Some((0x353a43, edge.unwrap_or(1.0)))); }
        let t = self.tone(tint); let k = r.cut(self.clip); let line = if self.light { 0xffffff } else { 0x9aa6b4 };
        let (hw, hh, rad) = (r.w as f32 / 2.0, r.h as f32 / 2.0, (rad as f32).min(r.w as f32 / 2.0).min(r.h as f32 / 2.0));
        for y in k.y..k.y + k.h { for x in k.x..k.x + k.w {
            let (qx, qy) = (((x - r.x) as f32 + 0.5 - hw).abs() - hw + rad, ((y - r.y) as f32 + 0.5 - hh).abs() - hh + rad); let d = qx.max(qy).min(0.0) + qx.max(0.0).hypot(qy.max(0.0)) - rad; let o = (0.5 - d).clamp(0.0, 1.0); if o <= 0.0 { continue; }
            let p = self.blurred(x, y); let mut c = mix((p[0] as u32) << 16 | (p[1] as u32) << 8 | p[2] as u32, t, a);
            if let Some(e) = edge { let i = (0.5 - d - e).clamp(0.0, 1.0); c = mix(c, line, ((1.0 - i) * 70.0) as u32); } self.blend(x, y, c, (o * 255.0) as u32); } }
    }
    /// Sombra suave alrededor de un rectángulo redondeado.
    pub fn shadow(&mut self, r: Rect, rad: i32, size: i32, strength: f32) {
        if self.contrast { return; } let strength = if self.light { strength * 0.42 } else { strength }; let drop = size / 4; let q = Rect::new(r.x - size, r.y - size + drop, r.w + 2 * size, r.h + 2 * size).cut(self.clip); let (hw, hh, rad) = (r.w as f32 / 2.0, r.h as f32 / 2.0, rad as f32); let core = r.inset(rad as i32);
        for y in q.y..q.y + q.h { let mut x = q.x; while x < q.x + q.w { if y >= core.y && y < core.y + core.h && x >= r.x + 2 && x < r.x + r.w - 2 { x = r.x + r.w - 2; continue; }
            let (qx, qy) = (((x - r.x) as f32 + 0.5 - hw).abs() - hw + rad, ((y - drop - r.y) as f32 + 0.5 - hh).abs() - hh + rad); let d = qx.max(qy).min(0.0) + qx.max(0.0).hypot(qy.max(0.0)) - rad; let v = (1.0 - d.max(0.0) / size as f32).clamp(0.0, 1.0); self.blend(x, y, 0, (v * v * strength * 255.0) as u32); x += 1; } }
    }
    /// Placa de un ícono: esquinas muy redondas, degradado vertical y un filo de luz arriba.
    pub fn tile(&mut self, r: Rect, a: Color, b: Color) { self.grad(r, r.w as f32 * self.corner, a, b) }
    pub fn grad(&mut self, r: Rect, rad: f32, a: Color, b: Color) {
        let rad = rad.min(r.w as f32 / 2.0).min(r.h as f32 / 2.0); let (hw, hh) = (r.w as f32 / 2.0, r.h as f32 / 2.0); let k = r.cut(self.clip);
        for y in k.y..k.y + k.h { let g = mix(a, b, ((y - r.y) * 255 / r.h.max(1)) as u32); for x in k.x..k.x + k.w {
            let (qx, qy) = (((x - r.x) as f32 + 0.5 - hw).abs() - hw + rad, ((y - r.y) as f32 + 0.5 - hh).abs() - hh + rad); let d = qx.max(qy).min(0.0) + qx.max(0.0).hypot(qy.max(0.0)) - rad; let o = (0.5 - d).clamp(0.0, 1.0); if o <= 0.0 { continue; }
            let shine = if y - r.y < r.h / 2 { ((1.5 - (-d)).clamp(0.0, 1.0) * 90.0) as u32 } else { 0 }; self.blend(x, y, mix(g, 0xffffff, shine), (o * 255.0) as u32); } }
    }
    /// Caja redondeada con posición fraccionaria, degradado vertical y opacidad. No cambia con el tema: es para ilustraciones.
    #[allow(clippy::too_many_arguments)] pub fn soft_box(&mut self, x: f32, y: f32, w: f32, h: f32, rad: f32, a: Color, b: Color, alpha: u32) { let (hw, hh) = (w / 2.0, h / 2.0); let rad = rad.min(hw).min(hh); let k = Rect::new(x.floor() as i32, y.floor() as i32, w.ceil() as i32 + 2, h.ceil() as i32 + 2).cut(self.clip);
        for py in k.y..k.y + k.h { let g = mix(a, b, ((py as f32 + 0.5 - y) / h * 255.0).clamp(0.0, 254.0) as u32); for px in k.x..k.x + k.w { let (qx, qy) = ((px as f32 + 0.5 - x - hw).abs() - hw + rad, (py as f32 + 0.5 - y - hh).abs() - hh + rad); let d = qx.max(qy).min(0.0) + qx.max(0.0).hypot(qy.max(0.0)) - rad; self.blend(px, py, g, ((0.5 - d).clamp(0.0, 1.0) * alpha as f32) as u32); } } }
    /// Polígono con bordes suaves y degradado vertical.
    pub fn poly(&mut self, v: &[(f32, f32)], a: Color, b: Color) { if v.len() < 3 { return; } let lo = v.iter().fold((f32::MAX, f32::MAX), |m, p| (m.0.min(p.0), m.1.min(p.1))); let hi = v.iter().fold((f32::MIN, f32::MIN), |m, p| (m.0.max(p.0), m.1.max(p.1))); let k = Rect::new(lo.0.floor() as i32 - 1, lo.1.floor() as i32 - 1, (hi.0 - lo.0).ceil() as i32 + 3, (hi.1 - lo.1).ceil() as i32 + 3).cut(self.clip);
        for y in k.y..k.y + k.h { let g = mix(a, b, ((y as f32 + 0.5 - lo.1) / (hi.1 - lo.1).max(0.1) * 255.0).clamp(0.0, 254.0) as u32); for x in k.x..k.x + k.w { let (px, py) = (x as f32 + 0.5, y as f32 + 0.5); let (mut d, mut inside) = (f32::MAX, false); for i in 0..v.len() { let (p, q) = (v[i], v[(i + 1) % v.len()]); let (ex, ey) = (q.0 - p.0, q.1 - p.1); let (wx, wy) = (px - p.0, py - p.1); let t = ((wx * ex + wy * ey) / (ex * ex + ey * ey).max(1e-6)).clamp(0.0, 1.0); d = d.min((wx - ex * t).hypot(wy - ey * t)); if (p.1 > py) != (q.1 > py) && px < (q.0 - p.0) * (py - p.1) / (q.1 - p.1) + p.0 { inside = !inside; } } let d = if inside { -d } else { d }; self.blend(x, y, g, ((0.5 - d).clamp(0.0, 1.0) * 255.0) as u32); } } }
    /// Imagen chica con esquinas redondas.
    pub fn image(&mut self, r: Rect, rad: i32, px: &[Color]) { let (hw, hh, rad) = (r.w as f32 / 2.0, r.h as f32 / 2.0, rad as f32); for y in 0..r.h { for x in 0..r.w { let (qx, qy) = ((x as f32 + 0.5 - hw).abs() - hw + rad, (y as f32 + 0.5 - hh).abs() - hh + rad); let d = qx.max(qy).min(0.0) + qx.max(0.0).hypot(qy.max(0.0)) - rad; self.blend(r.x + x, r.y + y, px[(y * r.w + x) as usize], ((0.5 - d).clamp(0.0, 1.0) * 255.0) as u32); } } }
    /// Oscurece una zona: para leer texto claro sobre cualquier fondo.
    pub fn veil(&mut self, r: Rect, a: u32) { let r = r.cut(self.clip); for y in r.y..r.y + r.h { for x in r.x..r.x + r.w { self.blend(x, y, 0, a); } } }
    /// Marca del ecosistema: cubo isométrico en línea.
    pub fn cube(&mut self, r: Rect, c: Color) {
        let s = r.w.min(r.h) as f32; let (cx, cy) = (r.x as f32 + r.w as f32 / 2.0, r.y as f32 + r.h as f32 / 2.0);
        let (a, h, w) = (s * 0.5, s * 0.25, (s * 0.065).max(1.2)); let k = s * 0.433;
        let p = [(cx, cy - a), (cx + k, cy - h), (cx + k, cy + h), (cx, cy + a), (cx - k, cy + h), (cx - k, cy - h)];
        for i in 0..6 { self.line(p[i], p[(i + 1) % 6], w, c); }
        for i in [1, 3, 5] { self.line((cx, cy), p[i], w, c); }
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test] fn mezcla_y_recorte() {
        assert_eq!(mix(0x000000, 0xffffff, 255), 0xffffff); assert_eq!(mix(0x102030, 0xffffff, 0), 0x102030);
        let mut c = Canvas::new(40, 20); c.fill(Rect::new(-5, -5, 10, 10), 0xff); assert_eq!(c.px[0], 0xff); assert_eq!(c.px[6], 0);
        c.round(Rect::new(30, 10, 50, 50), 4, Some(1), Some((2, 1.0))); c.line((-9.0, -9.0), (99.0, 99.0), 2.0, 3);
    }
    #[test] fn texto_con_acentos_y_ajuste() {
        let mut c = Canvas::new(200, 40); let e = c.text(0, 0, "Ñandú", 16.0, Weight::Bold, 0xffffff); assert!(e > 20 && c.px.iter().any(|p| *p != 0));
        let l = c.wrap("uno dos tres cuatro cinco", 60, 16.0, Weight::Regular); assert!(l.len() > 2);
        for x in &l { assert!(c.text_width(x.trim_end(), 16.0, Weight::Regular) <= 60, "{x}"); } assert_eq!(l.concat(), "uno dos tres cuatro cinco");
    }
}
