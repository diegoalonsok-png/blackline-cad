//! Archivos, reloj y registro. En el navegador los archivos viven en memoria y la página los guarda en el aparato.
use std::path::{Path, PathBuf};
pub const WEB: bool = cfg!(target_arch = "wasm32");
#[cfg(not(target_arch = "wasm32"))] mod imp {
    use super::*; use std::{fs, io};
    pub fn now() -> u64 { std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map_or(0, |d| d.as_secs()) }
    pub fn millis() -> u64 { std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map_or(0, |d| d.as_millis() as u64) }
    pub fn log(s: &str) { if fs::write("/dev/kmsg", format!("<5>blos: {s}\n")).is_err() { eprintln!("blos: {s}"); } }
    pub fn read(p: &Path) -> io::Result<Vec<u8>> { fs::read(p) }
    pub fn write(p: &Path, b: &[u8]) -> io::Result<()> { if let Some(d) = p.parent() { fs::create_dir_all(d)?; } let t = p.with_extension("tmp"); fs::write(&t, b)?; fs::File::open(&t)?.sync_all().ok(); fs::rename(&t, p) }
    pub fn remove(p: &Path) { fs::remove_file(p).ok(); }
    pub fn is_dir(p: &Path) -> bool { p.is_dir() }
    pub fn exists(p: &Path) -> bool { p.exists() }
    pub fn mkdir(p: &Path) { fs::create_dir_all(p).ok(); }
    pub fn inside(root: &Path, p: &Path) -> bool { matches!((p.canonicalize(), root.canonicalize()), (Ok(a), Ok(b)) if a.starts_with(&b)) }
    pub fn list(d: &Path) -> Vec<(PathBuf, bool, u64)> { fs::read_dir(d).into_iter().flatten().flatten().filter_map(|e| { let m = e.metadata().ok()?; Some((e.path(), m.is_dir(), m.len())) }).collect() }
    /// Pone en hora el equipo y su reloj de placa, si tiene. Necesita ser el sistema (uid 0).
    #[cfg(target_os = "linux")] pub fn set_time(t: u64) -> bool { use std::os::fd::AsRawFd; let v = libc::timeval { tv_sec: t as _, tv_usec: 0 }; if unsafe { libc::settimeofday(&v, std::ptr::null()) } != 0 { return false; }
        let d = crate::shell::civil((t / 86400) as i64); let r: [i32; 9] = [(t % 60) as i32, (t / 60 % 60) as i32, (t / 3600 % 24) as i32, d.2 as i32, d.1 as i32 - 1, d.0 as i32 - 1900, 0, 0, 0]; if let Ok(f) = fs::OpenOptions::new().write(true).open("/dev/rtc0") { unsafe { libc::ioctl(f.as_raw_fd(), 0x4024700a as _, r.as_ptr()) }; } true }
    #[cfg(not(target_os = "linux"))] pub fn set_time(_: u64) -> bool { false }
    pub fn download(_: &str, _: &[u8]) {} pub fn import() {} pub fn buy(_: bool) {} pub fn folder() {} pub fn photo() {} pub fn launch(_: i32, _: bool) -> bool { false } pub fn visit(_: &str, _: bool) -> bool { false }
}
#[cfg(target_arch = "wasm32")] mod imp {
    use super::*; use std::{cell::RefCell, collections::BTreeMap, io};
    #[link(wasm_import_module = "env")] extern "C" { fn js_now() -> f64; fn js_store(p: *const u8, pl: usize, b: *const u8, bl: usize); fn js_remove(p: *const u8, pl: usize); fn js_download(p: *const u8, pl: usize, b: *const u8, bl: usize); fn js_import(); fn js_buy(en: i32); fn js_folder(); fn js_photo(); fn js_launch(k: i32, en: i32); fn js_visit(p: *const u8, pl: usize, en: i32); }
    thread_local!(static FILES: RefCell<BTreeMap<String, Vec<u8>>> = const { RefCell::new(BTreeMap::new()) });
    fn key(p: &Path) -> String { p.to_string_lossy().into_owned() }
    // SAFETY: la página lee los bytes durante la llamada, sin guardarse el puntero.
    pub fn now() -> u64 { (unsafe { js_now() } / 1000.0) as u64 }
    pub fn millis() -> u64 { (unsafe { js_now() }) as u64 }
    pub fn log(_: &str) {}
    pub fn set_time(_: u64) -> bool { false }
    pub fn put(p: &str, b: Vec<u8>) { FILES.with_borrow_mut(|f| f.insert(p.into(), b)); }
    pub fn read(p: &Path) -> io::Result<Vec<u8>> { FILES.with_borrow(|f| f.get(&key(p)).cloned()).ok_or_else(|| io::ErrorKind::NotFound.into()) }
    pub fn write(p: &Path, b: &[u8]) -> io::Result<()> { let k = key(p); unsafe { js_store(k.as_ptr(), k.len(), b.as_ptr(), b.len()) }; put(&k, b.to_vec()); Ok(()) }
    pub fn remove(p: &Path) { let k = key(p); unsafe { js_remove(k.as_ptr(), k.len()) }; FILES.with_borrow_mut(|f| f.remove(&k)); }
    pub fn exists(p: &Path) -> bool { FILES.with_borrow(|f| f.contains_key(&key(p))) || is_dir(p) }
    pub fn is_dir(p: &Path) -> bool { let k = key(p) + "/"; FILES.with_borrow(|f| f.range(k.clone()..).next().is_some_and(|x| x.0.starts_with(&k))) }
    pub fn mkdir(_: &Path) {}
    pub fn inside(root: &Path, p: &Path) -> bool { p.starts_with(root) && !p.components().any(|c| c == std::path::Component::ParentDir) && exists(p) }
    pub fn list(d: &Path) -> Vec<(PathBuf, bool, u64)> { let k = key(d) + "/"; let mut v: Vec<(PathBuf, bool, u64)> = vec![];
        FILES.with_borrow(|f| for (n, b) in f.range(k.clone()..).take_while(|x| x.0.starts_with(&k)) { let r = &n[k.len()..]; let (name, dir) = match r.split_once('/') { Some((a, _)) => (a, true), None => (r, false) }; let p = d.join(name); if !v.iter().any(|x| x.0 == p) { v.push((p, dir, b.len() as u64)); } }); v }
    pub fn used() -> u64 { FILES.with_borrow(|f| f.values().map(|b| b.len() as u64).sum()) }
    pub fn download(n: &str, b: &[u8]) { unsafe { js_download(n.as_ptr(), n.len(), b.as_ptr(), b.len()) } }
    pub fn buy(en: bool) { unsafe { js_buy(en as i32) } }
    pub fn photo() { unsafe { js_photo() } }
    /// 0 Video, 1 Música, 2 CAD2D3D BIM.
    pub fn launch(k: i32, en: bool) -> bool { unsafe { js_launch(k, en as i32) } true }
    pub fn visit(u: &str, en: bool) -> bool { unsafe { js_visit(u.as_ptr(), u.len(), en as i32) } true }
    pub fn folder() { unsafe { js_folder() } }
    pub fn import() { unsafe { js_import() } }
}
pub use imp::*;
pub fn text(p: &Path) -> Option<String> { String::from_utf8(read(p).ok()?).ok() }
/// Todos los archivos de la persona, con su ruta relativa (sin módulos ni archivos internos).
pub fn collect(root: &Path) -> Vec<(String, Vec<u8>)> { fn go(root: &Path, d: &Path, v: &mut Vec<(String, Vec<u8>)>) { let mut l = list(d); l.sort(); for (p, dir, _) in l { if dir { go(root, &p, v) } else if let (Ok(r), Ok(b)) = (p.strip_prefix(root), read(&p)) { v.push((r.to_string_lossy().into_owned(), b)); } } } let mut v = vec![]; for d in ["notas", "modulos-datos"] { go(root, &root.join(d), &mut v); } if let Ok(b) = read(&root.join("licencia.txt")) { v.push(("licencia.txt".into(), b)); } v }
