//! Pensar sin palabras, segundo motor: los ambientes se consultan entre sí por las puertas, por los muros y con toda la casa.
//! Dos hemisferios en espejo, con el mismo núcleo: uno consulta por las puertas y el otro por los muros. Cuatro puentes angostos los comunican en cada vuelta.
//! Lo único que viaja son vectores de 24 números; cada vuelta corrige lo que cada ambiente piensa de sí mismo.
#![no_std]
use core::ptr::addr_of_mut;
include!("bonds_weights.rs");
const D: usize = 24;
const M: usize = 64;
const K: usize = 6;
const C: usize = 4;
const Q: usize = 6;
#[panic_handler]
fn panic(_: &core::panic::PanicInfo) -> ! { core::arch::wasm32::unreachable() }
static mut N: usize = 0;
static mut S: [f32; M * D] = [0.0; M * D];
static mut E: [[f32; M * D]; 2] = [[0.0; M * D]; 2];
static mut S2: [[f32; M * D]; 2] = [[0.0; M * D]; 2];
static mut T: [[f32; M * D]; 2] = [[0.0; M * D]; 2];
static mut DOOR: [f32; M * M] = [0.0; M * M];
static mut WALL: [f32; M * M] = [0.0; M * M];
static mut O: [f32; M * K] = [0.0; M * K];
#[no_mangle] pub extern "C" fn state() -> *mut f32 { addr_of_mut!(S) as *mut f32 }
#[no_mangle] pub extern "C" fn door() -> *mut f32 { addr_of_mut!(DOOR) as *mut f32 }
#[no_mangle] pub extern "C" fn wall() -> *mut f32 { addr_of_mut!(WALL) as *mut f32 }
#[no_mangle] pub extern "C" fn opinion() -> *mut f32 { addr_of_mut!(O) as *mut f32 }
#[no_mangle] pub extern "C" fn reset(n: usize) { unsafe { N = if n < M { n } else { M }; (*addr_of_mut!(DOOR)).fill(0.0); (*addr_of_mut!(WALL)).fill(0.0) } }
fn soft(v: f32) -> f32 { v / (1.0 + if v < 0.0 { -v } else { v }) }
fn sigmoid(v: f32) -> f32 { let mut e = 1.0 - v as f64 / 65536.0; for _ in 0..16 { e *= e } (1.0 / (1.0 + e)) as f32 }
/// Pesos en orden: propio, forma, vecinos, casa (D×D cada uno), sesgo (D), apertura (D), lado (2×D), lectura (K×D), sesgo de lectura (K) y, por puente, subida (Q×D), bajada (D×Q), llave (D) y su sesgo.
const BIAS: usize = 4 * D * D;
const OUT: usize = BIAS + 4 * D;
const BRIDGE: usize = OUT + K * D + K;
fn voice() { unsafe {
    let (h, o) = (&*addr_of_mut!(S2), &mut *addr_of_mut!(O));
    for i in 0..N { for k in 0..K { let mut v = BONDS[OUT + K * D + k]; for d in 0..D { v += BONDS[OUT + k * D + d] * (h[0][i * D + d] + h[1][i * D + d]) } o[i * K + k] = v } }
} }
#[no_mangle] pub extern "C" fn begin() { unsafe {
    let (s, e) = (&*addr_of_mut!(S), &mut *addr_of_mut!(E));
    for side in 0..2 { for i in 0..N { for d in 0..D { e[side][i * D + d] = s[i * D + d] + BONDS[BIAS + 2 * D + side * D + d] } } }
    *addr_of_mut!(S2) = *addr_of_mut!(E)
} voice() }
/// Una vuelta: cada hemisferio consulta lo suyo y escucha al otro por los puentes. Devuelve cuánto cambió el pensamiento, en promedio.
#[no_mangle] pub extern "C" fn round() -> f32 { unsafe {
    let (h, t, e, graph) = (&mut *addr_of_mut!(S2), &mut *addr_of_mut!(T), &*addr_of_mut!(E), [&*addr_of_mut!(DOOR), &*addr_of_mut!(WALL)]);
    for side in 0..2 {
        let (s, z, g) = (&h[side], &h[1 - side], graph[side]);
        let mut all = [0.0f32; D];
        for i in 0..N { for d in 0..D { all[d] += s[i * D + d] / N as f32 } }
        for i in 0..N {
            let (mut near, mut br) = ([0.0f32; D], [0.0f32; D]);
            for j in 0..N { let p = g[i * M + j]; if p != 0.0 { for d in 0..D { near[d] += p * s[j * D + d] } } }
            for c in 0..C {
                let w = BRIDGE + c * (2 * Q * D + D + 1);
                let mut key = BONDS[w + 2 * Q * D + D];
                for d in 0..D { key += BONDS[w + 2 * Q * D + d] * z[i * D + d] }
                let key = sigmoid(key);
                for q in 0..Q { let mut v = 0.0; for d in 0..D { v += BONDS[w + q * D + d] * z[i * D + d] } let v = soft(v) * key; for d in 0..D { br[d] += BONDS[w + Q * D + d * Q + q] * v } }
            }
            for o in 0..D {
                let mut v = BONDS[BIAS + o] + br[o];
                for d in 0..D { let k = o * D + d; v += BONDS[k] * s[i * D + d] + BONDS[D * D + k] * e[side][i * D + d] + BONDS[2 * D * D + k] * near[d] + BONDS[3 * D * D + k] * all[d] }
                t[side][i * D + o] = s[i * D + o] + BONDS[BIAS + D + o] * (soft(v) - s[i * D + o]);
            }
        }
    }
    let mut moved = 0.0;
    for side in 0..2 { for i in 0..N * D { let d = t[side][i] - h[side][i]; moved += if d < 0.0 { -d } else { d }; h[side][i] = t[side][i] } }
    voice();
    if N > 0 { moved / (2 * N * D) as f32 } else { 0.0 }
} }
