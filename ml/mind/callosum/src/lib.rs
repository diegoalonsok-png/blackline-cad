//! Blackline Mind · el cuerpo calloso: lee un mensaje y decide qué región tiene que atenderlo.
//! La misma función de lectura se usa al entrenar (PyTorch la llama como biblioteca) y en el navegador (WebAssembly), así que no pueden diferir.
#![cfg_attr(target_arch = "wasm32", no_std)]
use core::ptr::addr_of_mut;

const DIM: usize = 4096;
const KINDS: usize = 7;
const TEXT: usize = 1200;

#[cfg(target_arch = "wasm32")]
#[panic_handler]
fn panic(_: &core::panic::PanicInfo) -> ! { core::arch::wasm32::unreachable() }

static mut INPUT: [u8; TEXT] = [0; TEXT];
static mut X: [f32; DIM] = [0.0; DIM];
static mut OUT: [f32; KINDS] = [0.0; KINDS];
/// Lo que esta persona le enseñó, sumado a lo entrenado.
static mut OWN: [f32; DIM * KINDS] = [0.0; DIM * KINDS];
/// Pesos entrenados, en 8 bits: [escala f32][sesgos f32 × 7][i8 × 4096 × 7]. Los carga la página.
static mut NET: [u8; 4 + 4 * KINDS + DIM * KINDS] = [0; 4 + 4 * KINDS + DIM * KINDS];

fn put(x: &mut [f32; DIM], part: &[&[u8]], kind: u8) {
    let mut h: u32 = 0x811c_9dc5 ^ kind as u32;
    for b in part.iter().flat_map(|p| p.iter()) { h = (h ^ *b as u32).wrapping_mul(0x0100_0193) }
    h ^= h >> 15;
    x[h as usize % DIM] += 1.0;
}
fn root(v: f32) -> f32 { let mut r = if v > 1.0 { v } else { 1.0 }; for _ in 0..24 { r = 0.5 * (r + v / r) } r }

/// Palabras, pares de palabras y trozos de 4 letras. El texto llega en minúsculas y sin acentos.
fn read(s: &[u8], x: &mut [f32; DIM]) {
    x.fill(0.0);
    let word = |b: u8| b.is_ascii_alphanumeric() || b >= 128;
    let (mut i, mut last, mut n) = (0usize, (0usize, 0usize), 0u32);
    while i < s.len() {
        if !word(s[i]) {
            if matches!(s[i], b'?' | b'!' | b'=' | b'+' | b'*' | b'/' | b'%' | b'{' | b'(' | b'<') { put(x, &[&s[i..i + 1]], 3) }
            i += 1; continue;
        }
        let a = i;
        while i < s.len() && word(s[i]) { i += 1 }
        let w = &s[a..i];
        let w: &[u8] = if w.iter().all(|b| b.is_ascii_digit()) { b"0" } else { w };
        put(x, &[w], 1); put(x, &[w], 4);
        put(x, &[&s[last.0..last.1], b" ", w], 2);
        if n < 2 { put(x, &[w], 5 + n as u8) }
        if w.len() > 4 { for g in w.windows(4) { put(x, &[g], 7) } }
        last = (a, i); n += 1;
    }
    let mut t = 0.0; for v in x.iter() { t += v * v }
    if t > 0.0 { let k = 1.0 / root(t); for v in x.iter_mut() { *v *= k } }
}

#[no_mangle] pub extern "C" fn input() -> *mut u8 { addr_of_mut!(INPUT) as *mut u8 }
#[no_mangle] pub extern "C" fn net() -> *mut u8 { addr_of_mut!(NET) as *mut u8 }
#[no_mangle] pub extern "C" fn features() -> *const f32 { addr_of_mut!(X) as *const f32 }
#[no_mangle] pub extern "C" fn own() -> *mut f32 { addr_of_mut!(OWN) as *mut f32 }
#[no_mangle] pub extern "C" fn out() -> *const f32 { addr_of_mut!(OUT) as *const f32 }

/// Sólo la lectura: la usa el entrenamiento.
#[no_mangle] pub extern "C" fn embed(len: usize) {
    // Un solo hilo: ni el navegador ni el entrenamiento llaman a esto en paralelo.
    unsafe { read(&(&*addr_of_mut!(INPUT))[..len.min(TEXT)], &mut *addr_of_mut!(X)) }
}
fn exp(v: f32) -> f32 { let mut r = 1.0 + v / 1024.0; if r < 0.0 { r = 0.0 } for _ in 0..10 { r *= r } r }
/// Deja en out() la probabilidad de cada región y devuelve la más alta.
#[no_mangle] pub extern "C" fn route(len: usize) -> usize {
    embed(len);
    unsafe {
        let (net, x, own, out) = (&*addr_of_mut!(NET), &*addr_of_mut!(X), &*addr_of_mut!(OWN), &mut *addr_of_mut!(OUT));
        let f = |i: usize| f32::from_le_bytes([net[i], net[i + 1], net[i + 2], net[i + 3]]);
        let scale = f(0);
        for (k, o) in out.iter_mut().enumerate() {
            let mut z = f(4 + 4 * k);
            for (i, v) in x.iter().enumerate() { if *v != 0.0 { z += v * (net[4 + 4 * KINDS + k * DIM + i] as i8 as f32 * scale + own[k * DIM + i]) } }
            *o = z;
        }
        let (mut top, mut best) = (out[0], 0);
        for (k, o) in out.iter().enumerate() { if *o > top { top = *o; best = k } }
        let mut sum = 0.0; for o in out.iter_mut() { *o = exp(*o - top); sum += *o }
        for o in out.iter_mut() { *o /= sum }
        best
    }
}
/// La persona corrige: ese mensaje era para la región k. Paso acotado, para que un clic no borre lo aprendido.
#[no_mangle] pub extern "C" fn teach(len: usize, k: usize, rate: f32) -> usize {
    if k >= KINDS { return route(len) }
    for _ in 0..12 {
        if route(len) == k && unsafe { (*addr_of_mut!(OUT))[k] } > 0.7 { break }
        unsafe {
            let (x, own, out) = (&*addr_of_mut!(X), &mut *addr_of_mut!(OWN), &*addr_of_mut!(OUT));
            for (j, o) in out.iter().enumerate() {
                let g = rate * ((j == k) as u8 as f32 - o);
                for (i, v) in x.iter().enumerate() { if *v != 0.0 { let w = &mut own[j * DIM + i]; *w = (*w + g * v).clamp(-4.0, 4.0) } }
            }
        }
    }
    route(len)
}
