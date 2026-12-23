//! Fondos de pantalla. Son dibujos propios, calculados por el sistema: no hay imágenes guardadas y salen nítidos a cualquier tamaño.
use crate::canvas::{mix, Color};
pub const NAMES: [(&str, &str); 5] = [("Relieve", "Contours"), ("Aurora", "Aurora"), ("Planos", "Planes"), ("Arcos", "Arches"), ("Grafito", "Graphite")];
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
        _ => { let (bg, ln) = if light { (0xf0f3f7, 0xdfe5ec) } else { (0x0d0f12, 0x181b20) }; let g = ((m / 27.0) as i32).max(8); for y in 0..h { for x in 0..w { out.push(if x % g == 0 || y % g == 0 { ln } else { mix(bg, if light { 0xffffff } else { 0x1b2129 }, ((1.0 - y as f32 / fh) * 90.0) as u32) }); } } }
    }
    out
}
#[cfg(test)] mod tests { use super::*;
    #[test] fn todos_los_fondos_a_cualquier_tamaño() { for k in 0..6 { for l in [false, true] { for (w, h) in [(1, 1), (7, 300), (320, 480), (1280, 800)] { assert_eq!(paint(k, w, h, l).len(), (w * h) as usize, "{k} {w}x{h}"); } } } }
}
