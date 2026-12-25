//! Puente con la página: misma interfaz, dibujada en un lienzo del navegador.
#![cfg(target_arch = "wasm32")]
use blos::{event::Event, module, platform, shell::Shell, sysinfo};
use std::{cell::RefCell, path::{Path, PathBuf}};
thread_local!(static SHELL: RefCell<Option<(Shell, Vec<u8>)>> = const { RefCell::new(None) });
struct Files(PathBuf);
impl superficies::Store for Files { fn read(&self, n: &str) -> String { platform::text(&self.0.join(n)).unwrap_or_default() } fn write(&self, n: &str, t: &[u8]) -> std::io::Result<()> { platform::write(&self.0.join(n), t) } }
fn make(id: &str, dir: &Path, en: bool, pro: bool) -> Option<module::App> { match id { "unidades" => { let mut a = unidades::App::new(en); Some(Box::new(move |e| a.step(e))) } "superficies" => { let mut a = superficies::App::new(en, pro, Files(dir.into())); Some(Box::new(move |e| a.step(e))) } _ => None } }
/// Memoria para que la página escriba un texto o un archivo; la función que lo recibe la libera.
#[no_mangle] pub extern "C" fn blos_alloc(n: usize) -> *mut u8 { Box::into_raw(vec![0u8; n].into_boxed_slice()) as *mut u8 }
fn take(p: *mut u8, n: usize) -> Vec<u8> { unsafe { Box::from_raw(std::ptr::slice_from_raw_parts_mut(p, n)) }.into_vec() } // SAFETY: viene de blos_alloc con el mismo largo
fn text(p: *mut u8, n: usize) -> String { String::from_utf8_lossy(&take(p, n)).into_owned() }
fn with<R: Default>(f: impl FnOnce(&mut Shell) -> R) -> R { SHELL.with_borrow_mut(|s| s.as_mut().map(|s| f(&mut s.0)).unwrap_or_default()) }
#[no_mangle] pub extern "C" fn blos_file(p: *mut u8, pn: usize, b: *mut u8, bn: usize) { platform::put(&text(p, pn), take(b, bn)); }
#[no_mangle] pub extern "C" fn blos_start(w: i32, h: i32, touch: i32, en: i32, utc: i32, dev: *mut u8, dn: usize) {
    sysinfo::web::DEVICE.with_borrow_mut(|d| *d = text(dev, dn)); module::register(make); let root = Path::new("/data");
    if !platform::exists(&root.join("config.json")) { platform::write(&root.join("config.json"), format!("{{\"lang\":\"{}\",\"keyboard\":\"es\",\"utc_minutes\":{utc}}}", if en > 0 { "en" } else { "es" }).as_bytes()).ok(); }
    let mods = [include_str!("../../modules/superficies/module.json"), include_str!("../../modules/unidades/module.json")].iter().filter_map(|m| serde_json::from_str(m).ok()).collect();
    let mut s = Shell::new(w, h, root, mods); s.set_touch(touch > 0); SHELL.with_borrow_mut(|x| *x = Some((s, vec![])));
}
#[no_mangle] pub extern "C" fn blos_resize(w: i32, h: i32) { with(|s| s.resize(w, h)) }
/// 0 mover, 1 apretar, 2 soltar, 3 rueda. Devuelve 1 si hay que redibujar.
#[no_mangle] pub extern "C" fn blos_pointer(k: i32, x: i32, y: i32, touch: i32) -> i32 { with(|s| { if k == 1 { s.set_touch(touch > 0) } s.pointer(match k { 0 => Event::Move(x, y), 1 => Event::Press(x, y), 2 => Event::Release(x, y), _ => Event::Scroll(y) }) as i32 }) }
/// Un carácter Unicode, o de -1 a -8 las teclas de control.
#[no_mangle] pub extern "C" fn blos_key(k: i32) { with(|s| if let Some(e) = match k { -1 => Some(Event::Enter), -2 => Some(Event::Back), -3 => Some(Event::Esc), -4 => Some(Event::Tab), -5 => Some(Event::Up), -6 => Some(Event::Down), -7 => Some(Event::Left), -8 => Some(Event::Right), -9 => Some(Event::Lock), -10 => Some(Event::Quit), -11 => Some(Event::Find), -12 => Some(Event::Nav(0, -1)), -13 => Some(Event::Nav(0, 1)), -14 => Some(Event::Nav(-1, 0)), -15 => Some(Event::Nav(1, 0)), -16 => Some(Event::Menu), k => char::from_u32(k as u32).map(Event::Char) } { s.event(e) }) }
#[no_mangle] pub extern "C" fn blos_import(p: *mut u8, pn: usize, b: *mut u8, bn: usize) { let (n, d) = (text(p, pn), take(b, bn)); with(|s| s.import(&n, &d)) }
/// Estado de la carpeta vinculada (ver Shell::set_folder) y su nombre.
#[no_mangle] pub extern "C" fn blos_folder(k: i32, p: *mut u8, n: usize) { let s = text(p, n); with(|x| x.set_folder(k.clamp(0, 3) as u8, s)) }
/// La página puede apagar el equipo y abrir sus paneles (edición conectada).
#[no_mangle] pub extern "C" fn blos_host(on: i32) { with(|s| s.set_host(on > 0)) }
/// 1 con la pantalla bloqueada.
#[no_mangle] pub extern "C" fn blos_locked() -> i32 { with(|s| s.locked() as i32) }
/// Aviso de la página para la persona.
#[no_mangle] pub extern "C" fn blos_say(p: *mut u8, n: usize) { let s = text(p, n); with(|x| x.say(s)) }
/// Carga de la batería, si el navegador la informa.
#[no_mangle] pub extern "C" fn blos_battery(p: i32, charging: i32) { sysinfo::web::BATTERY.with_borrow_mut(|b| *b = Some((p.clamp(0, 100) as u32, charging > 0))) }
/// 1 si la pantalla cambia sola cada segundo.
#[no_mangle] pub extern "C" fn blos_ticking() -> i32 { with(|s| s.ticking() as i32) }
/// Lugar que el navegador le da a la página, en bytes.
#[no_mangle] pub extern "C" fn blos_quota(used: f64, all: f64) { sysinfo::web::QUOTA.with_borrow_mut(|q| *q = (used as u64, all as u64)) }
/// Dibuja y devuelve los puntos en RGBA.
#[no_mangle] pub extern "C" fn blos_draw() -> *const u8 { SHELL.with_borrow_mut(|s| { let Some((s, px)) = s else { return std::ptr::null() }; s.poll(); s.draw(); px.clear(); px.extend(s.pixels().iter().flat_map(|p| [(p >> 16) as u8, (p >> 8) as u8, *p as u8, 255])); px.as_ptr() }) }
