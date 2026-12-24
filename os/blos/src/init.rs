//! Primer proceso: monta lo básico, carga controladores, busca la partición de datos y vigila la interfaz.
use std::{ffi::CString, fs, io::{Read, Seek, SeekFrom}, os::fd::AsRawFd, path::Path, process::Command, time::{Duration, Instant}};
pub use crate::platform::log;
pub fn mount(src: &str, to: &str, kind: &str, flags: libc::c_ulong, opt: &str) -> std::io::Result<()> {
    fs::create_dir_all(to).ok(); let c = |s: &str| CString::new(s).unwrap(); let (a, b, k, o) = (c(src), c(to), c(kind), c(opt));
    // SAFETY: cadenas terminadas en cero, vivas durante la llamada.
    if unsafe { libc::mount(a.as_ptr(), b.as_ptr(), k.as_ptr(), flags, o.as_ptr() as _) } < 0 { Err(std::io::Error::last_os_error()) } else { Ok(()) }
}
/// Etiqueta de volumen y tipo, leídos del propio disco (ext4 o FAT32).
pub fn volume(f: &mut (impl Read + Seek)) -> Option<(String, &'static str)> {
    let mut b = [0u8; 2048]; f.seek(SeekFrom::Start(0)).ok()?; f.read_exact(&mut b).ok()?;
    let text = |x: &[u8]| String::from_utf8_lossy(x).trim_end_matches(['\0', ' ']).to_string();
    if b[1080] == 0x53 && b[1081] == 0xef { return Some((text(&b[1144..1160]), "ext4")); }
    if &b[3..11] == b"EXFAT   " { return Some((String::new(), "exfat")); }
    if &b[3..11] == b"NTFS    " { return Some((String::new(), "ntfs3")); }
    if &b[54..59] == b"FAT12" || &b[54..59] == b"FAT16" { return Some((text(&b[43..54]), "vfat")); }
    if &b[82..87] == b"FAT32" { return Some((text(&b[71..82]), "vfat")); }
    None
}
/// Disco al que pertenece una partición (o el propio disco).
pub fn disk_of(n: &str) -> String { fs::canonicalize(format!("/sys/class/block/{n}")).ok().filter(|p| p.join("partition").exists()).and_then(|p| Some(p.parent()?.file_name()?.to_string_lossy().into_owned())).unwrap_or(n.into()) }
/// Monta los datos. Desde un medio externo prefiere los suyos y nunca usa los de un sistema instalado en el equipo; instalado, prefiere los de su disco.
fn data() {
    let line = fs::read_to_string("/proc/cmdline").unwrap_or_default(); let live = line.contains("blos.live");
    for turn in 0..20 { // un pendrive tarda unos segundos en aparecer
        let parts: Vec<String> = fs::read_dir("/sys/class/block").into_iter().flatten().flatten().map(|e| e.file_name().to_string_lossy().into_owned()).filter(|n| !n.starts_with("loop") && !n.starts_with("ram")).collect();
        let vols: Vec<(String, String, &str)> = parts.into_iter().filter_map(|n| { let (l, k) = volume(&mut fs::File::open(format!("/dev/{n}")).ok()?)?; Some((n, l, k)) }).collect(); let own = if live { crate::install::source() } else { None }; let installed: Vec<String> = vols.iter().filter(|v| v.1 == "BLOSBOOT").map(|v| disk_of(&v.0)).collect();
        let mut l: Vec<(bool, String, &str)> = vols.into_iter().filter(|v| v.1 == "BLOSDATA").filter_map(|(n, _, k)| { let d = disk_of(&n); let there = installed.contains(&d); if live && there { return None; } Some((!(own.as_ref() == Some(&d) || !live && there), n, k)) }).collect(); l.sort();
        for (other, n, kind) in l { if other && live && turn < 8 { break; } let dev = format!("/dev/{n}"); let opt = if kind == "vfat" { "umask=000,utf8" } else { "" };
            match mount(&dev, "/data", kind, libc::MS_NOSUID | libc::MS_NODEV | libc::MS_NOATIME, opt) { Ok(_) => { log(&format!("datos en {dev} ({kind})")); fs::write("/run/persistent", &dev).ok(); return; } Err(e) => log(&format!("no se pudo montar {dev}: {e}")) } }
        if Path::new("/run/no-usb-wait").exists() || line.contains("blos.nodata") { break; }
        std::thread::sleep(Duration::from_millis(150));
    }
    mount("tmpfs", "/data", "tmpfs", libc::MS_NOSUID | libc::MS_NODEV, "size=50%").ok(); log("datos en memoria: no hay una partición BLOSDATA");
}
fn drivers() {
    let list = fs::read_to_string("/lib/drivers/order").unwrap_or_default(); let mut n = 0;
    for m in list.lines() { let Ok(f) = fs::File::open(format!("/lib/drivers/{m}")) else { continue };
        // SAFETY: descriptor válido y parámetros vacíos.
        if unsafe { libc::syscall(libc::SYS_finit_module, f.as_raw_fd(), c"".as_ptr(), 0) } == 0 { n += 1; } }
    log(&format!("{n} controladores cargados"));
}
/// Sin red ni reloj de placa la hora puede arrancar mal: nunca retrocede respecto de la última registrada, y avisa hasta que alguien la confirme.
fn clock() { let last = fs::read_to_string("/data/.hora").ok().and_then(|s| s.trim().parse().ok()).unwrap_or(0u64).max(1_796_083_200); if crate::platform::now() < last { crate::platform::set_time(last); fs::write("/run/hora-sin-confirmar", "").ok(); log("la hora no está confirmada"); } }
fn stop(cmd: libc::c_int) -> ! {
    // SAFETY: fin ordenado del equipo.
    unsafe { libc::kill(-1, libc::SIGTERM); std::thread::sleep(Duration::from_millis(300)); libc::kill(-1, libc::SIGKILL); libc::sync(); libc::umount2(c"/data".as_ptr(), 0); libc::sync(); libc::reboot(cmd); }
    loop { std::thread::sleep(Duration::from_secs(1)); }
}
pub fn run() -> ! {
    let _ = mount("devtmpfs", "/dev", "devtmpfs", libc::MS_NOSUID, "mode=755"); let _ = mount("proc", "/proc", "proc", 14, ""); let _ = mount("sysfs", "/sys", "sysfs", 14, "");
    let _ = mount("tmpfs", "/run", "tmpfs", 6, "mode=755"); let _ = mount("tmpfs", "/tmp", "tmpfs", 6, "mode=1777");
    log(&format!("Blackline OS {} · {}", env!("CARGO_PKG_VERSION"), std::env::consts::ARCH));
    drivers(); crate::install::first_boot(); data(); clock();
    let nets: Vec<String> = fs::read_dir("/sys/class/net").into_iter().flatten().flatten().map(|e| e.file_name().to_string_lossy().into_owned()).collect(); log(&format!("interfaces de red: {}", nets.join(" ")));
    if let Ok(t) = fs::File::options().write(true).open("/dev/tty0") { unsafe { libc::ioctl(t.as_raw_fd(), 0x4B3A as _, 1) }; } // KD_GRAPHICS
    let mut fails: Vec<Instant> = vec![];
    loop {
        fails.retain(|t| t.elapsed() < Duration::from_secs(60)); let safe = fails.len() >= 3;
        if safe { log("inicio seguro: módulos desactivados"); }
        match Command::new("/init").arg("shell").env("BLOS_SAFE", if safe { "1" } else { "" }).spawn() {
            Ok(c) => { let pid = c.id() as i32; let code = loop { let mut st = 0; let p = unsafe { libc::waitpid(-1, &mut st, 0) }; if p == pid { break st; } if p < 0 { break -1; } };
                if libc::WIFEXITED(code) { match libc::WEXITSTATUS(code) { 10 => { log("apagado"); stop(libc::RB_POWER_OFF) } 11 => { log("reinicio"); stop(libc::RB_AUTOBOOT) } _ => {} } }
                log(&format!("la interfaz terminó de forma inesperada (estado {code:#x}); se reinicia")); }
            Err(e) => log(&format!("no se pudo iniciar la interfaz: {e}")),
        }
        fails.push(Instant::now()); std::thread::sleep(Duration::from_millis(if fails.len() > 5 { 5000 } else { 400 }));
    }
}
#[cfg(test)] #[test] fn etiquetas() { let mut b = vec![0u8; 4096]; b[1080] = 0x53; b[1081] = 0xef; b[1144..1152].copy_from_slice(b"BLOSDATA"); assert_eq!(volume(&mut std::io::Cursor::new(&b)), Some(("BLOSDATA".into(), "ext4"))); let mut f = vec![0u8; 2048]; f[82..87].copy_from_slice(b"FAT32"); f[71..82].copy_from_slice(b"BLOSDATA   "); assert_eq!(volume(&mut std::io::Cursor::new(&f)), Some(("BLOSDATA".into(), "vfat"))); assert_eq!(volume(&mut std::io::Cursor::new(vec![0u8; 100])), None); }
