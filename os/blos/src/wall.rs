//! Fondos de pantalla. Son dibujos propios, calculados por el sistema: no hay imágenes guardadas y salen nítidos a cualquier tamaño.
use crate::canvas::{mix, Color};
/// Los fondos en orden de número. El 5 queda para la imagen de la persona.
pub const NAMES: [(&str, &str); 17] = [("Relieve", "Contours"), ("Aurora", "Aurora"), ("Planos", "Planes"), ("Arcos", "Arches"), ("Grafito", "Graphite"), ("Tu imagen", "Your image"), ("Cianotipia", "Blueprint"), ("Tablero", "Drafting table"), ("Hormigón", "Concrete"), ("Bauhaus", "Bauhaus"), ("Pop", "Pop"), ("Neón", "Neon"), ("Terminal", "Terminal"), ("Arco", "Arc"), ("Isométrica", "Isometric"), ("Axonometría", "Axonometry"), ("Cápsulas", "Capsules")];
/// Dibujo de líneas sobre un fondo ya pintado, en unidades del lado menor.
struct Sheet<'a> { px: &'a mut [Color], w: i32, h: i32, m: f32, x: f32, y: f32 }
impl Sheet<'_> {
    fn ln(&mut self, a: (f32, f32), b: (f32, f32), wd: f32, c: Color, al: f32) { let f = |p: (f32, f32)| (self.x + p.0 * self.m, self.y + p.1 * self.m); let (a, b) = (f(a), f(b)); let hw = (wd * self.m / 2000.0).max(0.45); let (dx, dy) = (b.0 - a.0, b.1 - a.1); let l2 = (dx * dx + dy * dy).max(1e-6); let k = hw + 1.0; let (x0, x1) = (((a.0.min(b.0) - k) as i32).max(0), ((a.0.max(b.0) + k) as i32).min(self.w - 1)); let (y0, y1) = (((a.1.min(b.1) - k) as i32).max(0), ((a.1.max(b.1) + k) as i32).min(self.h - 1)); for y in y0..=y1 { for x in x0..=x1 { let (px, py) = (x as f32 + 0.5 - a.0, y as f32 + 0.5 - a.1); let t = ((px * dx + py * dy) / l2).clamp(0.0, 1.0); let d = (px - t * dx).hypot(py - t * dy); let o = (hw + 0.5 - d).clamp(0.0, 1.0) * al; if o > 0.0 { let p = &mut self.px[(y * self.w + x) as usize]; *p = mix(*p, c, (o * 255.0) as u32); } } } }
    fn path(&mut self, v: &[(f32, f32)], wd: f32, c: Color, al: f32) { for s in v.windows(2) { self.ln(s[0], s[1], wd, c, al); } }
    /// Cara llena de cuatro lados, sin huecos.
    fn face(&mut self, v: &[(f32, f32)], c: Color) { let q: Vec<_> = v.iter().map(|p| (self.x + p.0 * self.m, self.y + p.1 * self.m)).collect(); let lim = |f: fn(f32, f32) -> f32, s: fn(&(f32, f32)) -> f32, z: f32| q.iter().map(s).fold(z, f); let (x0, x1, y0, y1) = (lim(f32::min, |p| p.0, 1e9).max(0.0) as i32, (lim(f32::max, |p| p.0, -1e9) as i32 + 1).min(self.w), lim(f32::min, |p| p.1, 1e9).max(0.0) as i32, (lim(f32::max, |p| p.1, -1e9) as i32 + 1).min(self.h)); let n = q.len(); let area: f32 = (0..n).map(|i| { let (a, b) = (q[i], q[(i + 1) % n]); a.0 * b.1 - b.0 * a.1 }).sum(); let sg = area.signum(); for y in y0..y1 { for x in x0..x1 { let (fx, fy) = (x as f32 + 0.5, y as f32 + 0.5); if (0..n).all(|i| { let (a, b) = (q[i], q[(i + 1) % n]); ((b.0 - a.0) * (fy - a.1) - (b.1 - a.1) * (fx - a.0)) * sg >= 0.0 }) { self.px[(y * self.w + x) as usize] = c; } } } }
    fn rect(&mut self, x: f32, y: f32, w: f32, h: f32, wd: f32, c: Color, al: f32) { self.path(&[(x, y), (x + w, y), (x + w, y + h), (x, y + h), (x, y)], wd, c, al); }
    fn arc(&mut self, x: f32, y: f32, r: f32, from: f32, to: f32, wd: f32, c: Color, al: f32) { let n = ((to - from).abs() / 5.0).ceil().max(2.0) as i32; let v: Vec<_> = (0..=n).map(|i| { let a = (from + (to - from) * i as f32 / n as f32).to_radians(); (x + r * a.cos(), y + r * a.sin()) }).collect(); self.path(&v, wd, c, al); }
}
fn rgb(c: Color) -> [f32; 3] { [(c >> 16 & 255) as f32, (c >> 8 & 255) as f32, (c & 255) as f32] }
fn pack(c: [f32; 3]) -> Color { let f = |v: f32| v.clamp(0.0, 255.0) as u32; f(c[0]) << 16 | f(c[1]) << 8 | f(c[2]) }
fn lerp(a: [f32; 3], b: [f32; 3], t: f32) -> [f32; 3] { let t = t.clamp(0.0, 1.0); std::array::from_fn(|i| a[i] + (b[i] - a[i]) * t) }
fn smooth(a: f32, b: f32, x: f32) -> f32 { let t = ((x - a) / (b - a)).clamp(0.0, 1.0); t * t * (3.0 - 2.0 * t) }
/// Grano mínimo, para que los degradados no muestren escalones.
fn grain(x: i32, y: i32) -> f32 { let n = (x as u32).wrapping_mul(374761393).wrapping_add((y as u32).wrapping_mul(668265263)); let n = (n ^ (n >> 13)).wrapping_mul(1274126177); ((n >> 16) & 255) as f32 / 255.0 }
/// Altura del terreno en un punto: colinas suaves, siempre las mismas.
fn hill(u: f32, v: f32) -> f32 {
    let g = |a: f32, b: f32, s: f32, h: f32| h * (-((u - a).powi(2) + (v - b).powi(2)) / (s * s)).exp();
    g(0.35, 0.72, 0.42, 1.0) + g(1.32, 0.30, 0.50, 1.15) + g(0.80, 1.35, 0.55, 0.9) + g(1.70, 1.05, 0.38, 0.8) + g(0.10, 0.05, 0.36, 0.55) + 0.09 * (u * 4.1 + v * 2.3).sin() + 0.07 * (v * 5.3 - u * 1.7).sin()
}
pub fn paint(kind: u8, w: i32, h: i32, light: bool) -> Vec<Color> {
    let m = w.min(h).max(1) as f32; let (fw, fh) = (w as f32, h as f32); let mut out = Vec::with_capacity((w * h) as usize);
    match kind {
        0 | 1 => {
            // Se calcula una grilla gruesa y se interpola: el dibujo es suave y así tarda poco también en equipos viejos.
            let n = ((m / 180.0) as i32).max(1); let (gw, gh) = (w / n + 2, h / n + 2);
            if kind == 0 {
                let f: Vec<f32> = (0..gw * gh).map(|i| hill((i % gw * n) as f32 / m, (i / gw * n) as f32 / m)).collect();
                let (a, b, c, ink) = if light { (rgb(0xe8f0f4), rgb(0xc3dbe4), rgb(0xf6efe2), rgb(0x2f6f86)) } else { (rgb(0x0b1a26), rgb(0x124457), rgb(0x1c1730), rgb(0x9fdcef)) };
                for y in 0..h { let (j, ty) = (y / n, (y % n) as f32 / n as f32); for x in 0..w { let (i, tx) = (x / n, (x % n) as f32 / n as f32); let k = (j * gw + i) as usize; let (p, q, r, s) = (f[k], f[k + 1], f[k + gw as usize], f[k + gw as usize + 1]);
                    let z = (p * (1.0 - tx) + q * tx) * (1.0 - ty) + (r * (1.0 - tx) + s * tx) * ty; let (gx, gy) = (((q - p) * (1.0 - ty) + (s - r) * ty) / n as f32, ((r - p) * (1.0 - tx) + (s - q) * tx) / n as f32); let slope = gx.hypot(gy).max(1e-6);
                    let mut col = lerp(lerp(a, c, (x as f32 / fw + y as f32 / fh) * 0.5), b, z * 0.62); let lit = (gx + gy) / slope * (slope * m * 0.035).min(0.12) * 255.0; for v in &mut col { *v -= lit; }
                    let q = z * 16.0; let near = q.round(); let d = (q - near).abs() / (slope * 16.0); let major = (near as i32).rem_euclid(5) == 0; let wd = m / 1000.0 * if major { 1.3 } else { 0.75 }; let ln = (wd.max(0.55) + 0.5 - d).clamp(0.0, 1.0) * if major { 0.50 } else { 0.22 };
                    let col = lerp(col, ink, ln); let e = grain(x, y); out.push(pack(col.map(|v| v + e))); } }
            } else {
                let blobs: [(f32, f32, f32, Color); 5] = if light { [(0.12, 0.10, 0.62, 0xbfe3f2), (0.88, 0.18, 0.58, 0xf6d9c4), (0.70, 0.92, 0.66, 0xc9d3f7), (0.20, 0.88, 0.56, 0xcdeedd), (0.50, 0.48, 0.42, 0xfdf6ea)] } else { [(0.10, 0.12, 0.60, 0x14506b), (0.92, 0.10, 0.52, 0x7a3b57), (0.72, 0.95, 0.62, 0x2b3f9a), (0.16, 0.95, 0.54, 0x0d6a5e), (0.55, 0.42, 0.40, 0x1b2340)] };
                let f: Vec<[f32; 3]> = (0..gw * gh).map(|i| { let (u, v) = ((i % gw * n) as f32 / fw, (i / gw * n) as f32 / fh); let u = u + 0.05 * (v * 6.0).sin(); let v = v + 0.06 * (u * 5.0).cos(); let mut s = [0f32; 3]; let mut t = 0.0; for (a, b, r, c) in blobs { let k = (-((u - a).powi(2) + (v - b).powi(2)) / (r * r * 0.35)).exp() + 0.002; let c = rgb(c); for q in 0..3 { s[q] += c[q] * k; } t += k; } s.map(|x| x / t) }).collect();
                for y in 0..h { let (j, ty) = (y / n, (y % n) as f32 / n as f32); for x in 0..w { let (i, tx) = (x / n, (x % n) as f32 / n as f32); let k = (j * gw + i) as usize; let c = lerp(lerp(f[k], f[k + 1], tx), lerp(f[k + gw as usize], f[k + gw as usize + 1], tx), ty); let e = grain(x, y); out.push(pack(c.map(|v| v + e))); } }
            }
        }
        2 => {
            // Láminas plegadas, una sobre otra, cada una con su sombra.
            let sheets: [(f32, f32, f32, Color); 6] = if light { [(0.18, 0.55, 0.62, 0xdfe7ee), (0.36, -0.42, 0.50, 0xcddbe6), (0.52, 0.30, 0.78, 0xf3e6d6), (0.66, -0.20, 0.42, 0xb9cfde), (0.80, 0.48, 0.70, 0xe9eef3), (0.93, -0.35, 0.60, 0xa9c4d6)] } else { [(0.18, 0.55, 0.62, 0x172430), (0.36, -0.42, 0.50, 0x1d3543), (0.52, 0.30, 0.78, 0x4b3530), (0.66, -0.20, 0.42, 0x23495a), (0.80, 0.48, 0.70, 0x182833), (0.93, -0.35, 0.60, 0x10202b)] };
            let base = rgb(if light { 0xeef2f6 } else { 0x0f1820 }); let lines: Vec<([f32; 2], f32, [f32; 3])> = sheets.iter().map(|(at, ang, y, c)| { let n = [ang.cos(), ang.sin()]; (n, n[0] * at * fw + n[1] * y * fh, rgb(*c)) }).collect(); let deep = if light { 0.20 } else { 0.55 };
            for y in 0..h { for x in 0..w { let mut c = base; for (n, k, col) in &lines { let d = n[0] * x as f32 + n[1] * y as f32 - k; if d > 0.5 { c = lerp(*col, rgb(if light { 0xffffff } else { 0x0b1118 }), smooth(0.0, 0.9 * m, d) * 0.45); if d < 2.0 { c = lerp(c, rgb(0xffffff), 0.18); } } else { c = lerp(c, [0.0; 3], (1.0 - (-d / (0.16 * m)).min(1.0)).powi(2) * deep); } } let e = grain(x, y); out.push(pack(c.map(|v| v + e))); } }
        }
        3 => {
            // Arquivoltas concéntricas: medio punto arriba del arranque y jambas rectas abajo.
            let tones: [Color; 7] = if light { [0xfff4de, 0xf9dcb8, 0xf1c3a0, 0xe0a795, 0xc79aa3, 0xa9a0bd, 0x93adc9] } else { [0xf2b56b, 0xc9764f, 0x97504f, 0x673e53, 0x432f50, 0x2a2542, 0x171a30] };
            let (cx, cy, step) = (fw * if w > h { 0.66 } else { 0.5 }, fh * 0.60, m * 0.125);
            for y in 0..h { for x in 0..w { let dx = (x as f32 - cx).abs(); let dy = (cy - y as f32).max(0.0); let d = dx.hypot(dy) / step; let i = d.floor(); let k = i as usize; let c = rgb(tones[k.min(6)]); let next = rgb(tones[(k + 1).min(6)]); let t = d - i;
                let mut c = lerp(c, next, t * 0.35); if k > 0 { c = lerp(c, [0.0; 3], (1.0 - smooth(0.0, 0.32, t)) * if light { 0.10 } else { 0.34 }); } let aa = (t * step).min(1.0); if k > 0 && aa < 1.0 { c = lerp(lerp(rgb(tones[(k - 1).min(6)]), rgb(tones[k.min(6)]), 0.35), c, aa); }
                c = lerp(c, rgb(if light { 0x5c6d86 } else { 0x07090f }), smooth(cy, fh * 1.05, y as f32) * if light { 0.22 } else { 0.55 }); let e = grain(x, y); out.push(pack(c.map(|v| v + e))); } }
        }
        6 => {
            // Cianotipia: papel cuadriculado y la planta de una casa con cotas.
            let g = (m / 40.0).max(4.0); for y in 0..h { for x in 0..w { let e = grain(x, y) * 5.0; let v = smooth(1.1, 0.0, ((x as f32 / fw - 0.45).powi(2) + (y as f32 / fh - 0.45).powi(2)).sqrt()); let mut c = lerp(rgb(0x082a55), rgb(0x124a86), v); let on = |p: i32, s: f32| (p as f32 % s) < 1.0; if on(x, g * 5.0) || on(y, g * 5.0) { c = lerp(c, rgb(0x9fc8f0), 0.26); } else if on(x, g) || on(y, g) { c = lerp(c, rgb(0x9fc8f0), 0.10); } out.push(pack(c.map(|v| v + e))); } }
            let k = 0xeaf4ff; let tall = h > w; let mut s = Sheet { px: &mut out, w, h, m, x: if tall { fw * 0.10 } else { fw - m * 1.02 }, y: if tall { fh * 0.36 } else { fh * 0.13 } }; let (a, b) = (0.80, 0.52);
            for d in [0.0, 0.018] { s.rect(d, d, a - 2.0 * d, b - 2.0 * d, 3.4, k, 0.8); } for (p, q) in [((0.33, 0.018), (0.33, 0.20)), ((0.33, 0.28), (0.33, 0.502)), ((0.018, 0.27), (0.23, 0.27)), ((0.33, 0.33), (0.46, 0.33)), ((0.54, 0.33), (0.782, 0.33)), ((0.60, 0.33), (0.60, 0.502))] { s.ln(p, q, 3.4, k, 0.8); let (dx, dy) = if p.0 == q.0 { (0.012, 0.0) } else { (0.0, 0.012) }; s.ln((p.0 + dx, p.1 + dy), (q.0 + dx, q.1 + dy), 3.4, k, 0.8); }
            s.arc(0.33, 0.28, 0.08, 180.0, 270.0, 1.3, k, 0.6); s.ln((0.33, 0.28), (0.25, 0.28), 1.6, k, 0.7); s.arc(0.46, 0.33, 0.08, 0.0, 90.0, 1.3, k, 0.6); s.ln((0.46, 0.33), (0.46, 0.41), 1.6, k, 0.7); s.rect(0.06, 0.07, 0.15, 0.13, 1.4, k, 0.5); s.ln((0.06, 0.10), (0.21, 0.10), 1.2, k, 0.5); s.rect(0.44, 0.06, 0.26, 0.09, 1.4, k, 0.5); for i in 0..4 { s.rect(0.47 + 0.06 * i as f32, 0.17, 0.035, 0.03, 1.2, k, 0.5); } s.rect(0.64, 0.42, 0.07, 0.06, 1.4, k, 0.5); s.arc(0.745, 0.45, 0.022, 0.0, 360.0, 1.4, k, 0.5); for i in 0..9 { s.ln((0.03 + 0.03 * i as f32, 0.42), (0.03 + 0.03 * i as f32, 0.50), 1.2, k, 0.5); } s.ln((0.03, 0.42), (0.27, 0.42), 1.2, k, 0.5);
            for (y, xs) in [(b + 0.05, [0.0, 0.33, 0.60, a]), (b + 0.09, [0.0, a, a, a])] { s.ln((-0.01, y), (a + 0.01, y), 1.2, k, 0.7); for x in xs { s.ln((x - 0.009, y + 0.009), (x + 0.009, y - 0.009), 2.2, k, 0.8); s.ln((x, b + 0.012), (x, y + 0.012), 0.9, k, 0.35); } } s.arc(0.05, b + 0.19, 0.04, 0.0, 360.0, 1.5, k, 0.7); s.path(&[(0.05, b + 0.13), (0.035, b + 0.21), (0.05, b + 0.195), (0.065, b + 0.21), (0.05, b + 0.13)], 1.7, k, 0.8);
        }
        7 => {
            // Tablero: papel, líneas de construcción y el alzado de un templo de seis columnas.
            for y in 0..h { for x in 0..w { let e = (grain(x, y) - 0.5) * 7.0 + (grain(x / 7, y / 3) - 0.5) * 3.0; let v = (x as f32 / fw - 0.4).hypot(y as f32 / fh - 0.4); out.push(pack(lerp(rgb(0xf8f3e6), rgb(0xe6dbc1), v * 0.95).map(|c| c + e))); } }
            let (k, r) = (0x3a3329, 0xb0302a); let tall = h > w; let mut s = Sheet { px: &mut out, w, h, m, x: if tall { fw * 0.10 } else { fw - m * 1.05 }, y: if tall { fh * 0.36 } else { fh * 0.10 } }; let (l, base) = (0.80, 0.62);
            for i in 0..6 { let x = 0.075 + 0.13 * i as f32; s.ln((x, -0.05), (x, base + 0.13), 0.9, r, 0.38); } for y in [0.0, 0.168, 0.23, base] { s.ln((-0.08, y), (l + 0.08, y), 0.9, r, 0.32); } s.arc(l / 2.0, base, l / 2.0, 180.0, 360.0, 1.0, r, 0.4); s.arc(l / 2.0, 0.168, 0.168, 180.0, 360.0, 0.9, r, 0.3);
            s.path(&[(0.0, 0.168), (l / 2.0, 0.0), (l, 0.168), (0.0, 0.168)], 2.6, k, 0.75); s.path(&[(0.06, 0.158), (l / 2.0, 0.022), (l - 0.06, 0.158), (0.06, 0.158)], 1.2, k, 0.5); s.rect(0.02, 0.168, l - 0.04, 0.026, 1.6, k, 0.7); s.rect(0.03, 0.194, l - 0.06, 0.036, 1.6, k, 0.7);
            for i in 0..6 { let x = 0.075 + 0.13 * i as f32; s.rect(x - 0.034, 0.23, 0.068, 0.012, 1.6, k, 0.7); s.path(&[(x - 0.022, 0.256), (x - 0.03, base), (x + 0.03, base), (x + 0.022, 0.256)], 1.8, k, 0.72); s.path(&[(x - 0.033, 0.242), (x - 0.022, 0.256), (x + 0.022, 0.256), (x + 0.033, 0.242)], 1.4, k, 0.6); for j in [-0.013f32, -0.004, 0.005, 0.014] { s.ln((x + j * 0.78, 0.258), (x + j * 1.1, base), 0.8, k, 0.32); } }
            for i in 0..3 { let d = 0.022 * i as f32; s.rect(-d, base + 0.018 * i as f32, l + 2.0 * d, 0.018, 1.5, k, 0.7); } let y = base + 0.13; s.ln((0.0, y), (l, y), 1.1, k, 0.6); for i in 0..6 { let x = 0.075 + 0.13 * i as f32; s.ln((x - 0.008, y + 0.008), (x + 0.008, y - 0.008), 2.0, k, 0.7); }
        }
        8 => {
            // Hormigón a la vista: paños de encofrado, juntas y marcas de los separadores.
            let n = ((m / 160.0) as i32).max(1); let pw = m * 0.50; let ph = m * 0.34; for y in 0..h { for x in 0..w { let (fx, fy) = (x as f32, y as f32); let (i, j) = ((fx / pw) as i32, (fy / ph) as i32); let (u, v) = (fx % pw, fy % ph); let cloud = |s: f32| { let (a, b) = (fx / (m * s), fy / (m * s)); let (i, j) = (a as i32, b as i32); let (tx, ty) = (smooth(0.0, 1.0, a.fract()), smooth(0.0, 1.0, b.fract())); let g = |p, q| grain(p + 77, q + 31); (g(i, j) * (1.0 - tx) + g(i + 1, j) * tx) * (1.0 - ty) + (g(i, j + 1) * (1.0 - tx) + g(i + 1, j + 1) * tx) * ty }; let mut z = 66.0 + (grain(i * 5 + 3, j * 7 + 1) - 0.5) * 11.0 + (cloud(0.21) - 0.5) * 17.0 + (cloud(0.06) - 0.5) * 9.0 + (grain(x / n, y / n) - 0.5) * 7.0 + (1.0 - fx / fw - fy / fh) * 13.0; let jw = m / 420.0; let d = u.min(v); if d < jw { z -= 26.0; } else if d < jw * 2.0 { z += 9.0; } for (a, b) in [(0.16, 0.24), (0.84, 0.24), (0.16, 0.76), (0.84, 0.76)] { let q = ((u - pw * a).powi(2) + (v - ph * b).powi(2)).sqrt() / (m * 0.0105); if q < 1.0 { z -= 27.0 * (1.0 - q * 0.35); } else if q < 1.25 && v > ph * b { z += 11.0; } } out.push(pack([z, z * 1.004, z * 1.02])); } }
        }
        9 => {
            // Bauhaus: círculo, cuarto de círculo, triángulo y barras.
            let ox = if w > h { fw - m * 1.02 } else { fw * 0.12 }; let oy = if w > h { 0.0 } else { fh * 0.49 }; for y in 0..h { for x in 0..w { let (u, v) = ((x as f32 - ox) / m, (y as f32 - oy) / m); let mut c = rgb(0xf4efe0); let px = 1.0 / m; let cover = |d: f32| (0.5 - d / px).clamp(0.0, 1.0); let bx = |a: f32, b: f32, w: f32, h: f32| cover(((u - a - w / 2.0).abs() - w / 2.0).max((v - b - h / 2.0).abs() - h / 2.0));
                let mut on = |c0: Color, a: f32| { c = lerp(c, rgb(c0), a); }; on(0xc8201f, cover((u - 0.42).hypot(v - 0.36) - 0.27)); on(0x1d4e9e, if u >= 0.52 && v >= 0.36 { cover((u - 0.52).hypot(v - 0.36) - 0.40) } else { 0.0 }); on(0xf2b51d, cover(((u - 0.10) * 0.7071 - (v - 0.92) * -0.7071 - 0.0).max(-(u - 0.10)).max(v - 0.92).max(-0.0 - v + 0.50))); on(0x161617, bx(0.70, 0.08, 0.05, 0.62)); on(0x161617, bx(0.10, 0.60, 0.42, 0.028)); on(0x161617, bx(0.10, 0.65, 0.30, 0.014)); on(0xf4efe0, cover((u - 0.42).hypot(v - 0.36) - 0.07)); let e = (grain(x, y) - 0.5) * 3.0; out.push(pack(c.map(|v| v + e))); } }
        }
        10 => {
            // Pop: planos de color, trama de puntos y contorno negro.
            let s = m / 34.0; for y in 0..h { for x in 0..w { let (fx, fy) = (x as f32, y as f32); let d = fx * 0.42 + fy - (fw * 0.42 + fh) * 0.66; let e = fx * 0.42 + fy - (fw * 0.42 + fh) * 0.24; let lw = m / 130.0; let mut c = rgb(if d > 0.0 { 0xff4fa3 } else if e < 0.0 { 0x26d4ec } else { 0xffd23f }); let row = (fy / s).floor(); let u = (fx + if row as i32 % 2 == 0 { 0.0 } else { s / 2.0 }) % s - s / 2.0; let v = fy % s - s / 2.0; let t = if d > 0.0 { smooth(0.0, m * 0.55, d) } else if e < 0.0 { smooth(0.0, m * 0.5, -e) } else { smooth(m * 0.42, 0.0, -d) * 0.8 }; let a = (t * s * 0.46 - u.hypot(v) + 0.5).clamp(0.0, 1.0); c = lerp(c, rgb(if d > 0.0 { 0xffd23f } else if e < 0.0 { 0xfffffe } else { 0xff8a3d }), a); for q in [d, e] { let a = (lw - q.abs() / 1.085 + 0.5).clamp(0.0, 1.0); c = lerp(c, rgb(0x111112), a); } out.push(pack(c)); } }
        }
        11 => {
            // Neón: horizonte encendido y un piso de luz en perspectiva.
            let hz = fh * 0.64; for y in 0..h { for x in 0..w { let (fx, fy) = (x as f32, y as f32); let mut c = lerp(rgb(0x07060f), rgb(0x2a1042), smooth(0.0, hz, fy)); let dx = (fx - fw / 2.0) / fw; let near = (-(fy - hz).abs() / (m * 0.10)).exp() * (1.0 - dx.abs() * 0.9).max(0.0); c = lerp(c, rgb(0xff3cac), near * 0.62); if fy > hz { let z = (fy - hz) / (fh - hz); c = lerp(rgb(0x120a22), rgb(0x07060f), z); c = lerp(c, rgb(0xff3cac), (-(z * 9.0)).exp() * 0.5); let p = 0.18 / z.max(0.004); let gx = dx * fw / m * p * 14.0 * 0.9; let gz = p * 6.0; let wx = p * 14.0 / m * 1.1; let wz = 0.18 / (z * z).max(1e-5) * 6.0 / (fh - hz); let l = |g: f32, w: f32| { let d = (g - g.round()).abs(); (1.0 - d / w.max(1e-4) / 1.2).clamp(0.0, 1.0) * (1.0 / (1.0 + w * 3.0)) }; let a = l(gx, wx).max(l(gz, wz)); c = lerp(c, rgb(0x33e0ff), a * 0.75 * smooth(0.0, 0.10, z)); } let d = (fy - hz).abs(); if d < m / 420.0 { c = rgb(0xffb8e2); } let e = grain(x, y) * 1.5; out.push(pack(c.map(|v| v + e))); } }
        }
        12 => for y in 0..h { for x in 0..w { let v = (x as f32 / fw - 0.5).hypot(y as f32 / fh - 0.5); let c = lerp(rgb(0x0b1f0e), rgb(0x030503), v * 1.35); let k = if (y as f32 / (m / 270.0).max(1.0)) as i32 % 3 == 0 { 0.72 } else { 1.0 }; let e = grain(x, y) * 2.0; out.push(pack(c.map(|v| v * k + e))); } },
        13 => for y in 0..h { for x in 0..w { let c = lerp(rgb(if light { 0xf7f5f0 } else { 0x1c1e22 }), rgb(if light { 0xe8e4db } else { 0x131417 }), y as f32 / fh); let d = ((x as f32 - fw * 0.5).hypot(y as f32 - fh * 1.42) - fh * 0.80).abs(); let a = (0.9 * (m / 900.0).max(0.7) + 0.5 - d).clamp(0.0, 1.0) * 0.75; let e = grain(x, y); out.push(pack(lerp(c, rgb(0xe3a43a), a).map(|v| v + e))); } },
        14 => {
            // Trama isométrica con algunas caras apenas encendidas.
            let s = m * 0.115; let (a, b, ln) = if light { (0xf1f4f7, 0xdde4ea, 0x9fb0bd) } else { (0x24282d, 0x181b1f, 0x5b6a76) }; for y in 0..h { for x in 0..w { let (fx, fy) = (x as f32, y as f32); let c = lerp(rgb(a), rgb(b), (fx / fw + fy / fh) * 0.55); let q = fx / (s * 0.866); let u = fy / s + q * 0.5; let v = fy / s - q * 0.5 + 400.0; let u = u + 400.0; let q = q + 400.0; let near = |t: f32, k: f32| (t - t.round()).abs() * s * k; let d = near(u, 0.866).min(near(v, 0.866)).min(near(q, 0.866)); let g = grain((u.floor() as i32) * 3 + (q.floor() as i32) * 11, v.floor() as i32 * 7); let c = lerp(c, rgb(if light { 0xffffff } else { 0x3fc6dc }), if g > 0.90 { 0.13 } else if g > 0.72 { 0.045 } else { 0.0 }); let al = ((m / 1500.0).max(0.45) + 0.5 - d).clamp(0.0, 1.0) * 0.32; let e = grain(x, y); out.push(pack(lerp(c, rgb(ln), al).map(|v| v + e))); } }
        }
        15 => {
            // Papel gris cálido con puntos coral al tresbolillo y un pabellón desarmado en capas, con sus líneas de referencia.
            let g = m * 0.050; let rd = (m * 0.0016).max(0.8); let dot = rgb(0xff5348); let paper = rgb(0xebe9e6);
            for y in 0..h { for x in 0..w { let (fx, fy) = (x as f32 + 0.5, y as f32 + 0.5); let near = |o: f32| { let (a, b) = ((fx + o) / g, (fy + o) / g); ((a - a.round()) * g).hypot((b - b.round()) * g) }; let d = near(0.0).min(near(g * 0.5)); out.push(pack(lerp(paper, dot, (rd + 0.5 - d).clamp(0.0, 1.0) * 0.55))); } }
            let tall = h > w; let k = 0.052; let (ox, oy) = if tall { (fw / m * 0.50, fh / m * 0.74) } else { (fw / m - 0.62, 0.70) };
            let p = move |x: f32, y: f32, z: f32| (ox + (x - y) * 0.866 * k, oy + (x + y - 9.0) * 0.5 * k - z * k);
            let mut s = Sheet { px: &mut out, w, h, m, x: 0.0, y: 0.0 }; let (ink, red, pink, rose, white) = (0x1a1718, 0xd9524a, 0xf6cbc6, 0xec9f97, 0xfaf8f6);
            // Un prisma visto desde arriba: tapa y dos caras.
            let block = |s: &mut Sheet, a: (f32, f32), b: (f32, f32), z0: f32, z1: f32, top: Color, l: Color, r: Color| { let q = [p(a.0, a.1, z1), p(b.0, a.1, z1), p(b.0, b.1, z1), p(a.0, b.1, z1)]; let v = [p(a.0, b.1, z0), p(b.0, b.1, z0), p(b.0, a.1, z0)]; s.face(&q, top); s.face(&[q[3], q[2], v[1], v[0]], l); s.face(&[q[2], q[1], v[2], v[1]], r); s.path(&[q[0], q[1], q[2], q[3], q[0]], 1.3, ink, 0.85); s.path(&[q[3], v[0], v[1], v[2], q[1]], 1.3, ink, 0.85); s.ln(q[2], v[1], 1.3, ink, 0.85); };
            block(&mut s, (-1.0, -1.0), (9.0, 7.0), -0.55, -0.35, white, pink, rose); block(&mut s, (0.0, 0.0), (8.0, 6.0), -0.35, 0.0, white, pink, rose);
            for i in 1..8 { s.ln(p(i as f32, 0.0, 0.0), p(i as f32, 6.0, 0.0), 0.7, red, 0.45); } for i in 1..6 { s.ln(p(0.0, i as f32, 0.0), p(8.0, i as f32, 0.0), 0.7, red, 0.45); }
            // Muros y muebles, de atrás hacia adelante.
            let z = 1.5; block(&mut s, (0.0, 0.0), (8.0, 0.25), z, z + 2.1, ink, pink, rose); block(&mut s, (0.0, 0.25), (0.25, 6.0), z, z + 2.1, ink, pink, rose); block(&mut s, (4.6, 0.25), (4.8, 3.0), z, z + 2.1, ink, pink, rose);
            block(&mut s, (1.0, 0.8), (3.4, 1.7), z, z + 0.5, 0xff5348, 0xe0433a, 0xc8372d); block(&mut s, (5.6, 1.0), (7.2, 1.9), z, z + 0.7, white, pink, rose); block(&mut s, (1.4, 3.2), (3.0, 4.4), z, z + 0.65, white, pink, rose);
            for c in [(7.6, 2.6), (2.6, 5.6), (5.1, 5.6), (7.6, 5.6)] { block(&mut s, c, (c.0 + 0.25, c.1 + 0.25), z, z + 2.1, ink, white, rose); }
            // Cubierta con su lucernario.
            let z = 5.3; block(&mut s, (-0.6, -0.6), (8.6, 6.6), z, z + 0.3, white, pink, rose); block(&mut s, (2.4, 1.8), (5.6, 4.2), z + 0.3, z + 0.75, 0xf9ddd9, pink, rose); for i in 1..4 { let x = 2.4 + 0.8 * i as f32; s.ln(p(x, 1.8, z + 0.75), p(x, 4.2, z + 0.75), 0.9, ink, 0.6); }
            for c in [(0.0, 6.0), (8.0, 6.0), (8.0, 0.0)] { let (a, b) = (p(c.0, c.1, 0.0), p(c.0, c.1, z)); for j in 0..18 { let f = |t: f32| (a.0, a.1 + (b.1 - a.1) * t); s.ln(f(j as f32 / 18.0), f((j as f32 + 0.5) / 18.0), 0.8, red, 0.7); } }
            // Referencias: un punto con aro, un quiebre y la línea horizontal.
            for (a, dy) in [(p(4.0, 3.0, z + 0.75), -0.17), (p(2.2, 1.2, 2.0), -0.36), (p(8.0, 3.0, -0.2), 0.10)] { s.arc(a.0, a.1, 0.009, 0.0, 360.0, 1.0, red, 0.9); s.arc(a.0, a.1, 0.003, 0.0, 360.0, 3.0, ink, 1.0); if !tall || dy > -0.2 { let q = (a.0 + if dy < -0.2 { -0.10 } else { 0.05 }, a.1 + dy); let e = if dy < -0.2 { q.0 - 0.20 } else { (fw / m - 0.04).max(q.0 + 0.05) }; s.path(&[a, q, (e, q.1)], 1.0, red, 0.85); } }
        }
        16 => {
            // Dos torres con módulos enchufados, un puente y su gente: línea negra y colores plenos.
            out.resize((w * h) as usize, 0xe8dfdb); let tall = h > w; let mut s = Sheet { px: &mut out, w, h, m, x: 0.0, y: 0.0 }; let (ink, yel, och, white, sh, red, blue) = (0x1a1a1c, 0xf9c62f, 0xe5ae27, 0xfffffe, 0xd9cdc8, 0xdd0b2c, 0x2557d6);
            let k = if tall { 0.050 } else { 0.0445 }; let (ox, oy) = if tall { (fw / m * 0.56, fh / m - 0.42) } else { (fw / m - 0.52, 0.735) }; let p = move |x: f32, y: f32, z: f32| (ox + (x - y) * 0.866 * k, oy + (x + y) * 0.5 * k - z * k);
            let block = |s: &mut Sheet, a: (f32, f32, f32), b: (f32, f32, f32), top: Color, l: Color, r: Color| { let q = [p(a.0, a.1, b.2), p(b.0, a.1, b.2), p(b.0, b.1, b.2), p(a.0, b.1, b.2)]; let v = [p(a.0, b.1, a.2), p(b.0, b.1, a.2), p(b.0, a.1, a.2)]; s.face(&q, top); s.face(&[q[3], q[2], v[1], v[0]], l); s.face(&[q[2], q[1], v[2], v[1]], r); s.path(&[q[0], q[1], q[2], q[3], q[0]], 1.5, ink, 1.0); s.path(&[q[3], v[0], v[1], v[2], q[1]], 1.5, ink, 1.0); s.ln(q[2], v[1], 1.5, ink, 1.0); };
            // Ojo de buey en la cara izquierda (x) o derecha (y) de un módulo.
            let port = |s: &mut Sheet, left: bool, at: f32, c: f32, z: f32, r: f32, f: Color| { let v: Vec<_> = (0..=20).map(|i| { let t = i as f32 * std::f32::consts::TAU / 20.0; if left { p(c + r * t.cos(), at, z + r * t.sin()) } else { p(at, c + r * t.cos(), z + r * t.sin()) } }).collect(); s.face(&v[..20], f); s.path(&v, 1.3, ink, 1.0); };
            // Suelo: una losa con su trama.
            block(&mut s, (-7.0, -1.0, -0.4), (9.5, 9.5, 0.0), white, sh, sh); for i in 0..9 { let t = -5.0 + 1.65 * i as f32; s.ln(p(t, -1.0, 0.0), p(t, 9.5, 0.0), 0.8, ink, 0.28); } for i in 1..7 { let t = -1.0 + 1.5 * i as f32; s.ln(p(-7.0, t, 0.0), p(9.5, t, 0.0), 0.8, ink, 0.28); }
            let tower = |s: &mut Sheet, x: f32, y: f32, n: i32, odd: i32| {
                let c = 2.4; let lv = 1.55; let pod = |s: &mut Sheet, a: (f32, f32), b: (f32, f32), z: f32, full: bool| { let (t, l, r) = if full { (yel, yel, och) } else { (white, white, sh) }; block(s, (a.0, a.1, z), (b.0, b.1, z + 1.15), t, l, r); };
                for i in 0..n { let z = 0.9 + lv * i as f32; if (i + odd) % 3 != 0 { pod(s, (x - 2.5, y + 0.2), (x, y + c - 0.2), z, (i + odd) % 4 != 1); } if (i + odd) % 3 != 1 { pod(s, (x + 0.2, y - 2.5), (x + c - 0.2, y), z, i % 4 != 2); } }
                let top = 0.9 + lv * n as f32 + 0.5; block(s, (x, y, 0.0), (x + c, y + c, top), white, white, sh); for i in 0..=n { let z = 0.7 + lv * i as f32; s.path(&[p(x, y + c, z), p(x + c, y + c, z), p(x + c, y, z)], 1.0, ink, 0.8); } for t in [0.6, 1.2, 1.8] { s.ln(p(x + t, y + c, 0.0), p(x + t, y + c, top), 0.8, ink, 0.45); s.ln(p(x + c, y + t, 0.0), p(x + c, y + t, top), 0.8, ink, 0.45); }
                for i in 0..n { let z = 0.9 + lv * i as f32;
                    if (i + odd) % 4 != 3 { let d = 2.5 + 0.5 * ((i * 7 + odd) % 3) as f32; let f = (i + odd) % 5 != 2; pod(s, (x + 0.2, y + c), (x + c - 0.2, y + c + d), z, f); let cf = if (i + odd) % 3 == 0 { blue } else { white }; port(s, true, y + c + d, x + c * 0.5, z + 0.58, 0.36, cf); for j in 0..2 { port(s, false, x + c - 0.2, y + c + 0.75 + 1.05 * j as f32, z + 0.58, 0.27, if f { white } else { yel }); } }
                    if (i + odd) % 4 != 1 { let d = 2.5 + 0.5 * ((i * 5 + odd + 1) % 3) as f32; let f = (i + odd) % 5 != 4; pod(s, (x + c, y + 0.2), (x + c + d, y + c - 0.2), z, f); port(s, false, x + c + d, y + c * 0.5, z + 0.58, 0.36, if (i + odd) % 4 == 2 { red } else { white }); for j in 0..2 { port(s, true, y + c - 0.2, x + c + 0.75 + 1.05 * j as f32, z + 0.58, 0.27, if f { white } else { yel }); } }
                }
                // Grúa: el brazo que cambia los módulos.
                let (cx, cy) = (x + c * 0.5, y + c * 0.5); let h1 = top + 2.6; for d in [-0.22, 0.22] { s.ln(p(cx + d, cy, top), p(cx + d, cy, h1), 1.6, ink, 1.0); } for j in 0..6 { let z = top + 0.43 * j as f32; s.ln(p(cx - 0.22, cy, z), p(cx + 0.22, cy, z + 0.43), 1.0, ink, 1.0); } s.path(&[p(cx - 1.6, cy, h1), p(cx + 4.4, cy, h1), p(cx, cy, h1 + 0.8), p(cx - 1.6, cy, h1)], 1.6, ink, 1.0); s.ln(p(cx + 3.8, cy, h1), p(cx + 3.8, cy, h1 - 1.3), 1.2, red, 1.0); block(s, (cx - 1.7, cy - 0.3, h1 - 0.6), (cx - 0.9, cy + 0.3, h1), yel, yel, och);
            };
            tower(&mut s, -4.2, 1.4, 5, 1);
            // El puente entre las torres.
            block(&mut s, (-1.8, 2.0, 5.6), (3.4, 3.3, 6.7), white, white, sh); for i in 0..5 { port(&mut s, true, 3.3, -1.2 + 0.98 * i as f32, 6.15, 0.26, if i % 2 == 0 { yel } else { white }); }
            tower(&mut s, 3.4, 1.6, 8, 0);
            for (x, y, c, g) in [(1.0, 8.2, red, 1.45), (2.3, 8.7, blue, 1.3), (-1.8, 7.2, ink, 1.35), (8.6, 7.6, red, 1.3)] { let o = p(x, y, 0.0); let u = k * g; let e = |a: f32, b: f32| (o.0 + a * u, o.1 - b * u); s.face(&[e(-0.17, 0.0), e(-0.24, 0.92), e(0.24, 0.92), e(0.17, 0.0)], c); s.face(&[e(-0.33, 0.78), e(-0.24, 0.96), e(0.24, 0.96), e(0.33, 0.78)], c); let v: Vec<_> = (0..14).map(|i| { let t = i as f32 * std::f32::consts::TAU / 14.0; e(0.15 * t.cos(), 1.17 + 0.18 * t.sin()) }).collect(); s.face(&v, c); }
        }
        _ => { let (bg, ln) = if light { (0xf0f3f7, 0xdfe5ec) } else { (0x0d0f12, 0x181b20) }; let g = ((m / 27.0) as i32).max(8); for y in 0..h { for x in 0..w { out.push(if x % g == 0 || y % g == 0 { ln } else { mix(bg, if light { 0xffffff } else { 0x1b2129 }, ((1.0 - y as f32 / fh) * 90.0) as u32) }); } } }
    }
    out
}
#[cfg(test)] mod tests { use super::*;
    #[test] fn todos_los_fondos_a_cualquier_tamaño() { for k in 0..16 { for l in [false, true] { for (w, h) in [(1, 1), (7, 300), (320, 480), (1280, 800)] { assert_eq!(paint(k, w, h, l).len(), (w * h) as usize, "{k} {w}x{h}"); } } } }
}
