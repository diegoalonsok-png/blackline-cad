//! Lienzo en memoria: rectángulos redondeados, líneas y texto con suavizado.
use ab_glyph::{point, Font, FontRef, GlyphId, PxScale, ScaleFont};
use std::collections::HashMap;

pub type Color = u32;
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Rect { pub x: i32, pub y: i32, pub w: i32, pub h: i32 }
impl Rect {
    pub fn new(x: i32, y: i32, w: i32, h: i32) -> Self { Rect { x, y, w, h } }
    pub fn has(&self, x: i32, y: i32) -> bool { x >= self.x && y >= self.y && x < self.x + self.w && y < self.y + self.h }
    pub fn inset(&self, d: i32) -> Self { Rect::new(self.x + d, self.y + d, self.w - 2 * d, self.h - 2 * d) }
}
#[derive(Clone, Copy, PartialEq, Eq, Hash)]
pub enum Weight { Regular, Bold }
struct Glyph { w: i32, h: i32, dx: i32, dy: i32, a: Vec<u8> }

/// Tema de contraste alto, para sol directo o baja visión: fondo blanco, trazos y texto negros.
fn high(c: Color) -> Color { match c { 0x0d0f12 | 0x111216 | 0x17191e | 0x1d2026 | 0x191b21 | 0x0e1014 | 0x111315 | 0x14161a => 0xffffff, 0x181b20 => 0xf1f1f1, 0x1d3a47 => 0xcbe6f1, 0x353a43 | 0x32353d | 0x777d88 | 0x3b5a68 | 0xf0f2f5 | 0xf5f6f8 => 0x000000, 0x23272e | 0x262a31 => 0x8a8a8a, 0xa6aeb9 | 0x6f7884 => 0x2b2b2b, 0x8dcce0 => 0x00486b, 0xf0b84a => 0x7a4a00, 0xd58483 => 0xb00020, 0x2a1a1c => 0xffe5e8, c => c } }
pub struct Canvas {
    pub contrast: bool,
    pub w: i32,
    pub h: i32,
    pub px: Vec<Color>,
    fonts: [FontRef<'static>; 2],
    cache: HashMap<(GlyphId, u32, Weight), Glyph>,
}
fn mix(bg: Color, fg: Color, a: u32) -> Color {
    if a >= 255 { return fg; }
    let f = |s: u32| { let (b, c) = ((bg >> s) & 255, (fg >> s) & 255); ((b * (255 - a) + c * a + 127) / 255) << s };
    f(16) | f(8) | f(0)
}
impl Canvas {
    pub fn new(w: i32, h: i32) -> Self {
        let f = |b: &'static [u8]| FontRef::try_from_slice(b).expect("tipografía incluida");
        Canvas { contrast: false, w, h, px: vec![0; (w * h) as usize], cache: HashMap::new(),
            fonts: [f(include_bytes!("../assets/Inter-Regular.otf")), f(include_bytes!("../assets/Inter-SemiBold.otf"))] }
    }
    fn blend(&mut self, x: i32, y: i32, c: Color, a: u32) {
        if a > 0 && x >= 0 && y >= 0 && x < self.w && y < self.h { let p = &mut self.px[(y * self.w + x) as usize]; *p = mix(*p, c, a); }
    }
    pub fn fill(&mut self, r: Rect, c: Color) { let c = if self.contrast { high(c) } else { c };
        let (x0, x1) = (r.x.clamp(0, self.w), (r.x + r.w).clamp(0, self.w));
        for y in r.y.clamp(0, self.h)..(r.y + r.h).clamp(0, self.h) { let o = (y * self.w) as usize; if x1 > x0 { self.px[o + x0 as usize..o + x1 as usize].fill(c); } }
    }
    /// Rectángulo redondeado; `border` se dibuja hacia adentro.
    pub fn round(&mut self, r: Rect, rad: i32, fill: Option<Color>, border: Option<(Color, f32)>) { let (fill, border) = if self.contrast { (fill.map(high), border.map(|b| (high(b.0), b.1))) } else { (fill, border) };
        let rad = (rad as f32).min(r.w as f32 / 2.0).min(r.h as f32 / 2.0);
        let (hw, hh) = (r.w as f32 / 2.0, r.h as f32 / 2.0);
        for y in r.y.max(0)..(r.y + r.h).min(self.h) {
            for x in r.x.max(0)..(r.x + r.w).min(self.w) {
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
    pub fn line(&mut self, a: (f32, f32), b: (f32, f32), width: f32, c: Color) { let c = if self.contrast { high(c) } else { c };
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
    pub fn text_width(&self, s: &str, size: f32, wt: Weight) -> i32 {
        let f = self.fonts[wt as usize].as_scaled(PxScale::from(size * 1.21));
        s.chars().map(|c| f.h_advance(f.glyph_id(c))).sum::<f32>().ceil() as i32
    }
    /// `y` es el borde superior de la línea; devuelve la x final.
    pub fn text(&mut self, x: i32, y: i32, s: &str, size: f32, wt: Weight, c: Color) -> i32 { let c = if self.contrast { high(c) } else { c };
        let scale = PxScale::from(size * 1.21); // Inter: 1 em = altura / 1,21
        let mut pen = x as f32;
        let base = y as f32 + self.fonts[wt as usize].as_scaled(scale).ascent();
        for ch in s.chars() {
            let id = self.fonts[wt as usize].glyph_id(ch);
            let key = (id, size.to_bits(), wt);
            if !self.cache.contains_key(&key) {
                let g = id.with_scale_and_position(scale, point(0.0, 0.0));
                let gl = match self.fonts[wt as usize].outline_glyph(g) {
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
            pen += self.fonts[wt as usize].as_scaled(scale).h_advance(id);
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
