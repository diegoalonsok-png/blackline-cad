//! Módulos: programas aparte que hablan JSON por línea. Corren sin privilegios, sin red y viendo sólo sus archivos.
use serde::{Deserialize, Serialize};
use std::{collections::HashMap, ffi::CString, io::{Read, Write}, os::{fd::AsRawFd, unix::process::CommandExt}, path::{Path, PathBuf}, process::{Child, Command, Stdio}};
#[derive(Deserialize, Clone, Debug)] pub struct Manifest { pub id: String, pub name: HashMap<String, String>, pub summary: HashMap<String, String>, #[allow(dead_code)] pub version: String, pub exec: String, pub plan: String, #[serde(default)] pub permissions: Vec<String>, #[serde(skip)] pub dir: PathBuf }
#[derive(Deserialize, Clone, Debug, Default, PartialEq)] pub struct Button { pub id: String, pub label: String }
#[derive(Deserialize, Clone, Debug, Default)] pub struct View { #[serde(default)] pub title: String, #[serde(default)] pub lines: Vec<String>, #[serde(default)] pub buttons: Vec<Button>, #[serde(default)] pub input: Option<String> }
#[derive(Serialize)] pub struct Msg<'a> { pub event: &'a str, #[serde(skip_serializing_if = "Option::is_none")] pub id: Option<&'a str>, #[serde(skip_serializing_if = "Option::is_none")] pub text: Option<&'a str> }
fn safe(s: &str) -> bool { !s.is_empty() && s.len() < 40 && s.bytes().all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-') }
pub fn load(dir: &Path) -> Vec<Manifest> {
    let mut v: Vec<Manifest> = std::fs::read_dir(dir).into_iter().flatten().flatten().filter_map(|e| {
        let mut m: Manifest = serde_json::from_slice(&std::fs::read(e.path().join("module.json")).ok()?).ok()?;
        m.dir = e.path(); (safe(&m.id) && safe(&m.exec) && ["free", "pro"].contains(&m.plan.as_str())).then_some(m) }).collect();
    v.sort_by(|a, b| a.id.cmp(&b.id)); v
}
pub struct Running { child: Child, buf: Vec<u8>, pub view: View, pub fd: i32 }
#[repr(C)] struct Ruleset { fs: u64 }
#[repr(C, packed)] struct PathRule { access: u64, fd: i32 }
const FS_ALL: u64 = 0x1fff; const FS_READ: u64 = 0x1 | 0x4 | 0x8; // ejecutar, leer archivo, listar
/// Se ejecuta entre fork y exec: sólo llamadas al sistema, sin memoria nueva.
fn confine(code: &CString, data: Option<&CString>) -> std::io::Result<()> {
    let err = std::io::Error::last_os_error;
    // SAFETY: estructuras según linux/landlock.h; los descriptores se cierran al terminar.
    unsafe {
        let lim = |r, v| { let l = libc::rlimit { rlim_cur: v, rlim_max: v }; libc::setrlimit(r, &l) };
        lim(libc::RLIMIT_AS, 256 << 20); lim(libc::RLIMIT_NPROC, 32); lim(libc::RLIMIT_NOFILE, 64); lim(libc::RLIMIT_CORE, 0); lim(libc::RLIMIT_FSIZE, 64 << 20);
        if libc::unshare(libc::CLONE_NEWNET | libc::CLONE_NEWIPC | libc::CLONE_NEWUTS) < 0 { return Err(err()); }
        if libc::prctl(libc::PR_SET_NO_NEW_PRIVS, 1, 0, 0, 0) < 0 { return Err(err()); }
        let rs = Ruleset { fs: FS_ALL }; let fd = libc::syscall(libc::SYS_landlock_create_ruleset, &rs, std::mem::size_of::<Ruleset>(), 0) as i32;
        if fd < 0 { return Err(err()); }
        for (p, access) in [(Some(code), FS_READ), (data, FS_ALL)] { let Some(p) = p else { continue };
            let d = libc::open(p.as_ptr(), libc::O_PATH | libc::O_CLOEXEC); if d < 0 { return Err(err()); }
            let r = PathRule { access, fd: d }; if libc::syscall(libc::SYS_landlock_add_rule, fd, 1, &r, 0) < 0 { return Err(err()); } libc::close(d); }
        if libc::setgroups(0, std::ptr::null()) < 0 || libc::setgid(65534) < 0 || libc::setuid(65534) < 0 { return Err(err()); }
        if libc::syscall(libc::SYS_landlock_restrict_self, fd, 0) < 0 { return Err(err()); }
        libc::close(fd); Ok(())
    }
}
impl Running {
    pub fn start(m: &Manifest, data_root: &Path, lang: &str) -> std::io::Result<Self> {
        let data = m.permissions.iter().any(|p| p == "data").then(|| data_root.join(&m.id));
        if let Some(d) = &data { std::fs::create_dir_all(d)?; std::os::unix::fs::chown(d, Some(65534), Some(65534)).ok(); }
        let c = |p: &Path| CString::new(p.as_os_str().as_encoded_bytes()).unwrap(); let (code, dc) = (c(&m.dir), data.as_deref().map(c));
        let mut cmd = Command::new(m.dir.join(&m.exec)); cmd.env_clear().env("BLOS_LANG", lang).stdin(Stdio::piped()).stdout(Stdio::piped()).stderr(Stdio::null()).current_dir(data.as_deref().unwrap_or(&m.dir));
        if let Some(d) = &data { cmd.env("BLOS_DATA", d); }
        // SAFETY: confine sólo usa llamadas al sistema.
        unsafe { cmd.pre_exec(move || confine(&code, dc.as_ref())) };
        let child = cmd.spawn()?; let fd = child.stdout.as_ref().unwrap().as_raw_fd();
        unsafe { libc::fcntl(fd, libc::F_SETFL, libc::O_NONBLOCK); libc::fcntl(child.stdin.as_ref().unwrap().as_raw_fd(), libc::F_SETFL, libc::O_NONBLOCK); }
        Ok(Running { child, buf: vec![], view: View::default(), fd })
    }
    pub fn send(&mut self, m: Msg) { let mut s = serde_json::to_vec(&m).unwrap(); s.push(b'\n'); if let Some(i) = self.child.stdin.as_mut() { i.write_all(&s).ok(); } }
    /// Devuelve (hubo vista nueva, sigue vivo).
    pub fn pump(&mut self) -> (bool, bool) {
        let (mut b, mut new) = ([0u8; 4096], false);
        for _ in 0..64 { match self.child.stdout.as_mut().unwrap().read(&mut b) { Ok(n) if n > 0 => self.buf.extend(&b[..n]), _ => break } }
        while let Some(i) = self.buf.iter().position(|c| *c == b'\n') { let l: Vec<u8> = self.buf.drain(..=i).collect(); if let Ok(mut v) = serde_json::from_slice::<View>(&l) { v.lines.truncate(200); v.buttons.truncate(24); self.view = v; new = true; } }
        if self.buf.len() > 1 << 20 { self.buf.clear(); }
        (new, matches!(self.child.try_wait(), Ok(None)))
    }
}
impl Drop for Running { fn drop(&mut self) { self.child.kill().ok(); self.child.wait().ok(); } }
