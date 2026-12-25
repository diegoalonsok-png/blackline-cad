//! Pensar sin palabras, segundo motor: los ambientes se consultan entre sí por las puertas, por los muros y con toda la casa.
//! Lo único que viaja son vectores de 24 números; cada vuelta corrige lo que cada ambiente piensa de sí mismo.
#![no_std]
use core::ptr::addr_of_mut;
include!("bonds_weights.rs");
const D: usize = 24;
const M: usize = 64;
const K: usize = 6;
#[panic_handler]
fn panic(_: &core::panic::PanicInfo) -> ! { core::arch::wasm32::unreachable() }
static mut N: usize = 0;
static mut E: [f32; M * D] = [0.0; M * D];
static mut S: [f32; M * D] = [0.0; M * D];
static mut T: [f32; M * D] = [0.0; M * D];
static mut DOOR: [f32; M * M] = [0.0; M * M];
static mut WALL: [f32; M * M] = [0.0; M * M];
static mut O: [f32; M * K] = [0.0; M * K];
#[no_mangle] pub extern "C" fn state() -> *mut f32 { addr_of_mut!(S) as *mut f32 }
#[no_mangle] pub extern "C" fn door() -> *mut f32 { addr_of_mut!(DOOR) as *mut f32 }
#[no_mangle] pub extern "C" fn wall() -> *mut f32 { addr_of_mut!(WALL) as *mut f32 }
#[no_mangle] pub extern "C" fn opinion() -> *mut f32 { addr_of_mut!(O) as *mut f32 }
#[no_mangle] pub extern "C" fn reset(n: usize) { unsafe { N = if n < M { n } else { M }; (*addr_of_mut!(DOOR)).fill(0.0); (*addr_of_mut!(WALL)).fill(0.0) } }
fn soft(v: f32) -> f32 { v / (1.0 + if v < 0.0 { -v } else { v }) }
/// Pesos en orden: propio, forma, puertas, muros, casa (D×D cada uno), sesgo (D), apertura (D), lectura (K×D), sesgo de lectura (K).
fn voice() { unsafe {
    let (s, o) = (&*addr_of_mut!(S), &mut *addr_of_mut!(O));
    let (w, b) = (&BONDS[5 * D * D + 2 * D..], 5 * D * D + 2 * D + K * D);
    for i in 0..N { for k in 0..K { let mut v = BONDS[b + k]; for d in 0..D { v += w[k * D + d] * s[i * D + d] } o[i * K + k] = v } }
} }
#[no_mangle] pub extern "C" fn begin() { unsafe { *addr_of_mut!(E) = *addr_of_mut!(S) } voice() }
/// Una vuelta de consulta. Devuelve cuánto cambió el pensamiento, en promedio.
#[no_mangle] pub extern "C" fn round() -> f32 { unsafe {
    let (s, t, e, a, w) = (&mut *addr_of_mut!(S), &mut *addr_of_mut!(T), &*addr_of_mut!(E), &*addr_of_mut!(DOOR), &*addr_of_mut!(WALL));
    let mut all = [0.0f32; D];
    for i in 0..N { for d in 0..D { all[d] += s[i * D + d] / N as f32 } }
    let mut moved = 0.0;
    for i in 0..N {
        let (mut md, mut mw) = ([0.0f32; D], [0.0f32; D]);
        for j in 0..N { let (p, q) = (a[i * M + j], w[i * M + j]); if p != 0.0 || q != 0.0 { for d in 0..D { md[d] += p * s[j * D + d]; mw[d] += q * s[j * D + d] } } }
        for o in 0..D {
            let mut v = BONDS[5 * D * D + o];
            for d in 0..D { let k = o * D + d; v += BONDS[k] * s[i * D + d] + BONDS[D * D + k] * e[i * D + d] + BONDS[2 * D * D + k] * md[d] + BONDS[3 * D * D + k] * mw[d] + BONDS[4 * D * D + k] * all[d] }
            let g = BONDS[5 * D * D + D + o];
            t[i * D + o] = s[i * D + o] + g * (soft(v) - s[i * D + o]);
        }
    }
    for i in 0..N * D { let d = t[i] - s[i]; moved += if d < 0.0 { -d } else { d }; s[i] = t[i] }
    voice();
    if N > 0 { moved / (N * D) as f32 } else { 0.0 }
} }
