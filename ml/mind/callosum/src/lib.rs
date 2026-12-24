//! Blackline Mind · el cuerpo calloso: lee un mensaje y decide qué región tiene que atenderlo.
//! La misma función de lectura se usa al entrenar (PyTorch la llama como biblioteca) y en el navegador (WebAssembly), así que no pueden diferir.
#![cfg_attr(target_arch = "wasm32", no_std)]
use core::ptr::addr_of_mut;

const DIM: usize = 4096;
const HALF: usize = DIM / 2;
const KINDS: usize = 7;
const TEXT: usize = 1200;

#[cfg(target_arch = "wasm32")]
#[panic_handler]
fn panic(_: &core::panic::PanicInfo) -> ! { core::arch::wasm32::unreachable() }

static mut INPUT: [u8; TEXT] = [0; TEXT];
static mut X: [f32; DIM] = [0.0; DIM];
static mut OUT: [f32; KINDS] = [0.0; KINDS];
/// Lo que eligió cada lado por su cuenta: 1 si coinciden.
static mut AGREE: i32 = 0;
/// Lo que esta persona le enseñó, sumado a lo entrenado.
static mut OWN: [f32; DIM * KINDS] = [0.0; DIM * KINDS];
/// Pesos entrenados, en 8 bits: [escala f32][sesgos f32 × 7][i8 × 4096 × 7]. Los carga la página.
static mut NET: [u8; 4 + 4 * KINDS + DIM * KINDS] = [0; 4 + 4 * KINDS + DIM * KINDS];

fn put(x: &mut [f32; DIM], part: &[&[u8]], kind: u8, side: usize) {
    let mut h: u32 = 0x811c_9dc5 ^ kind as u32;
    for b in part.iter().flat_map(|p| p.iter()) { h = (h ^ *b as u32).wrapping_mul(0x0100_0193) }
    h ^= h >> 15;
    x[side + h as usize % HALF] += 1.0;
}
fn root(v: f32) -> f32 { let mut r = if v > 1.0 { v } else { 1.0 }; for _ in 0..24 { r = 0.5 * (r + v / r) } r }

/// Dos lecturas en espejo del mismo mensaje, cada una en su mitad del vector. El texto llega en minúsculas y sin acentos.
/// Izquierda: palabra por palabra, en orden, y los números con su tamaño y su unidad. Derecha: la forma, por trozos, signos y largo.
fn read(s: &[u8], x: &mut [f32; DIM]) {
    x.fill(0.0);
    let word = |b: u8| b.is_ascii_alphanumeric() || b >= 128;
    let (mut i, mut last, mut n, mut nums) = (0usize, (0usize, 0usize), 0u32, 0u32);
    while i < s.len() {
        if !word(s[i]) {
            if s[i] != b' ' { put(x, &[&s[i..i + 1]], 3, HALF) }
            i += 1; continue;
        }
        let a = i;
        while i < s.len() && word(s[i]) { i += 1 }
        let raw = &s[a..i];
        let digits = raw.iter().take_while(|b| b.is_ascii_digit()).count();
        // «120m2» se lee como un número y su unidad; el tamaño del número, por su cantidad de cifras.
        let w: &[u8] = if digits == raw.len() { b"0" } else { raw };
        if digits > 0 {
            nums += 1;
            put(x, &[b"#", &[b'0' + digits.min(9) as u8]], 8, 0);
            let mut j = if digits < raw.len() { a + digits } else { i };
            while j < s.len() && s[j] == b' ' { j += 1 }
            let k = j;
            while j < s.len() && (word(s[j]) || matches!(s[j], b'%' | b'$' | b'/' | b'*' | b'+')) && j - k < 6 { j += 1 }
            if j > k { put(x, &[b"0", &s[k..j]], 9, 0) }
        }
        put(x, &[w], 1, 0); put(x, &[w], 4, 0);
        put(x, &[if last.0 == last.1 { b"^" } else { &s[last.0..last.1] }, b" ", w], 2, 0);
        if n < 2 { put(x, &[w], 5 + n as u8, 0) }
        if w.len() > 3 { for g in w.windows(4) { put(x, &[g], 7, HALF) } } else { put(x, &[w], 10, HALF) }
        if w.len() > 2 { put(x, &[&w[..3]], 11, HALF); put(x, &[&w[w.len() - 3..]], 12, HALF) }
        last = (a, i); n += 1;
    }
    put(x, &[&[b'a' + match n { 0..=2 => n as u8, 3..=5 => 3, 6..=10 => 4, 11..=20 => 5, _ => 6 }]], 13, HALF);
    put(x, &[&[b'a' + nums.min(4) as u8]], 14, HALF);
    for h in x.chunks_mut(HALF) {
        let mut t = 0.0; for v in h.iter() { t += v * v }
        if t > 0.0 { let k = 1.0 / root(t); for v in h.iter_mut() { *v *= k } }
    }
}

#[no_mangle] pub extern "C" fn input() -> *mut u8 { addr_of_mut!(INPUT) as *mut u8 }
#[no_mangle] pub extern "C" fn net() -> *mut u8 { addr_of_mut!(NET) as *mut u8 }
#[no_mangle] pub extern "C" fn features() -> *const f32 { addr_of_mut!(X) as *const f32 }
#[no_mangle] pub extern "C" fn own() -> *mut f32 { addr_of_mut!(OWN) as *mut f32 }
#[no_mangle] pub extern "C" fn out() -> *const f32 { addr_of_mut!(OUT) as *const f32 }

#[no_mangle] pub extern "C" fn agree() -> i32 { unsafe { *addr_of_mut!(AGREE) } }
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
        let mut side = [(f32::MIN, 0usize); 2];
        for (k, o) in out.iter_mut().enumerate() {
            let mut z = [0.0f32; 2];
            for (i, v) in x.iter().enumerate() { if *v != 0.0 { z[i / HALF] += v * (net[4 + 4 * KINDS + k * DIM + i] as i8 as f32 * scale + own[k * DIM + i]) } }
            let bias = f(4 + 4 * k);
            for (m, z) in side.iter_mut().zip(z) { if z + bias * 0.5 > m.0 { *m = (z + bias * 0.5, k) } }
            *o = z[0] + z[1] + bias;
        }
        *addr_of_mut!(AGREE) = (side[0].1 == side[1].1) as i32;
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
