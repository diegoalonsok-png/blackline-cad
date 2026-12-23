//! Instalación en un disco (UEFI, GPT) y partición de datos de las tarjetas ya grabadas. Nunca escribe sin un pedido explícito.
use crate::init::{log, mount};
use std::{fs::{self, File, OpenOptions}, io::{self, Read, Seek, SeekFrom, Write}, os::fd::AsRawFd, path::Path, sync::{atomic::{AtomicU32, Ordering}, Arc}, time::Duration};
const S: u64 = 512; const ESP: u64 = 300 << 11; // 300 MB en sectores
/// Lee licencia.txt de los pendrives y tarjetas conectados, montados sólo para lectura.
pub fn find_license() -> Vec<String> {
    let mounts = fs::read_to_string("/proc/mounts").unwrap_or_default(); let mut v = vec![];
    for n in fs::read_dir("/sys/class/block").into_iter().flatten().flatten().map(|e| e.file_name().to_string_lossy().into_owned()) { let dev = format!("/dev/{n}"); if n.starts_with("loop") || n.starts_with("ram") || mounts.lines().any(|l| l.starts_with(&format!("{dev} "))) { continue; }
        let Some((_, kind)) = File::open(&dev).ok().and_then(|mut f| crate::init::volume(&mut f)) else { continue }; if mount(&dev, "/run/pendrive", kind, libc::MS_RDONLY | libc::MS_NOSUID | libc::MS_NODEV | libc::MS_NOEXEC, "").is_err() { continue; }
        if let Ok(f) = File::open("/run/pendrive/licencia.txt") { let mut t = String::new(); if f.take(4096).read_to_string(&mut t).is_ok() { v.push(t.trim().to_string()); } } umount("/run/pendrive"); }
    v
}
#[derive(Debug, Clone)] pub struct Disk { pub name: String, pub model: String, pub size: u64, pub removable: bool }
fn sys(d: &str, f: &str) -> String { fs::read_to_string(format!("/sys/block/{d}/{f}")).unwrap_or_default().trim().to_string() }
fn parent(part: &str) -> String { let p = part.trim_start_matches("/dev/"); fs::canonicalize(format!("/sys/class/block/{p}")).ok().and_then(|c| if c.join("partition").exists() { c.parent()?.file_name().map(|n| n.to_string_lossy().into_owned()) } else { None }).unwrap_or(p.into()) }
/// Medio desde el que arrancó: un volumen ISO con la etiqueta BLACKLINE_OS.
pub fn source() -> Option<String> { fs::read_dir("/sys/block").ok()?.flatten().map(|e| e.file_name().to_string_lossy().into_owned()).find(|n| { let mut b = [0u8; 72]; File::open(format!("/dev/{n}")).and_then(|mut f| { f.seek(SeekFrom::Start(32768))?; f.read_exact(&mut b) }).is_ok() && &b[..6] == b"\x01CD001" && b[40..].starts_with(b"BLACKLINE_OS") }) }
/// Discos donde se puede instalar: ni el medio de arranque ni el que guarda los datos en uso.
pub fn disks() -> Vec<Disk> {
    let used: Vec<String> = source().into_iter().chain(fs::read_to_string("/run/persistent").ok().map(|p| parent(&p))).collect();
    let mut v: Vec<Disk> = fs::read_dir("/sys/block").into_iter().flatten().flatten().map(|e| e.file_name().to_string_lossy().into_owned())
        .filter(|n| ["sd", "vd", "nvme", "mmcblk", "hd", "xvd"].iter().any(|p| n.starts_with(p)) && !n.contains("boot") && !n.contains("rpmb") && !used.contains(n) && sys(n, "ro") == "0" && sys(n, "queue/logical_block_size") == "512")
        .filter_map(|n| { let size = sys(&n, "size").parse::<u64>().ok()? * S; let m = [sys(&n, "device/model"), sys(&n, "device/name")].into_iter().find(|s| !s.is_empty()).unwrap_or("—".into()); (size >= 1 << 30).then(|| Disk { removable: sys(&n, "removable") == "1", model: m, size, name: n }) }).collect();
    v.sort_by(|a, b| a.name.cmp(&b.name)); v
}
fn part(d: &str, n: u32) -> String { format!("/dev/{d}{}{n}", if d.ends_with(|c: char| c.is_ascii_digit()) { "p" } else { "" }) }
fn crc(b: &[u8]) -> u32 { !b.iter().fold(!0u32, |c, x| (0..8).fold(c ^ *x as u32, |c, _| (c >> 1) ^ (0xedb88320 & (c & 1).wrapping_neg()))) }
/// Tabla GPT con arranque y datos: (principio del disco, final del disco).
pub fn gpt(sectors: u64, id: [u8; 32]) -> (Vec<u8>, Vec<u8>) {
    let (first, last) = (34u64, sectors - 34); let a = 2048; let b = a + ESP; let end = (last.min(b + (1u64 << 32) - 4096) + 1) / 2048 * 2048 - 1; let mut e = vec![0u8; 128 * 128];
    let types: [[u8; 16]; 2] = [[0x28, 0x73, 0x2a, 0xc1, 0x1f, 0xf8, 0xd2, 0x11, 0xba, 0x4b, 0, 0xa0, 0xc9, 0x3e, 0xc9, 0x3b], [0xa2, 0xa0, 0xd0, 0xeb, 0xe5, 0xb9, 0x33, 0x44, 0x87, 0xc0, 0x68, 0xb6, 0xb7, 0x26, 0x99, 0xc7]];
    for (i, (s, t, n)) in [(a, b - 1, "Blackline OS"), (b, end, "Datos")].into_iter().enumerate() { let r = &mut e[i * 128..][..128]; r[..16].copy_from_slice(&types[i]); r[16..32].copy_from_slice(&id[..16]); r[16] ^= i as u8 + 1; r[32..40].copy_from_slice(&s.to_le_bytes()); r[40..48].copy_from_slice(&t.to_le_bytes()); for (j, c) in n.encode_utf16().enumerate() { r[56 + j * 2..58 + j * 2].copy_from_slice(&c.to_le_bytes()); } }
    let head = |me: u64, other: u64, table: u64| { let mut h = vec![0u8; 512]; h[..8].copy_from_slice(b"EFI PART"); h[10] = 1; h[12] = 92; for (o, v) in [(24, me), (32, other), (40, first), (48, last), (72, table)] { h[o..o + 8].copy_from_slice(&v.to_le_bytes()); } h[56..72].copy_from_slice(&id[16..]); h[80] = 128; h[84] = 128; h[88..92].copy_from_slice(&crc(&e).to_le_bytes()); let c = crc(&h[..92]); h[16..20].copy_from_slice(&c.to_le_bytes()); h };
    let mut mbr = vec![0u8; 512]; mbr[447..454].copy_from_slice(&[0, 2, 0, 0xee, 0xff, 0xff, 0xff]); mbr[454] = 1; mbr[458..462].copy_from_slice(&((sectors - 1).min(u32::MAX as u64) as u32).to_le_bytes()); mbr[510] = 0x55; mbr[511] = 0xaa;
    ([mbr, head(1, sectors - 1, 2), e.clone()].concat(), [e.clone(), head(sectors - 1, 1, sectors - 33)].concat())
}
fn random<const N: usize>() -> io::Result<[u8; N]> { let mut b = [0u8; N]; File::open("/dev/urandom")?.read_exact(&mut b)?; for i in (0..N).step_by(16) { b[i + 7] = b[i + 7] & 15 | 0x40; b[i + 8] = b[i + 8] & 63 | 0x80; } Ok(b) }
/// El núcleo vuelve a leer la tabla; espera a que aparezca la partición `n`.
fn reread(f: &File, d: &str, n: u32) -> io::Result<String> { f.sync_all()?; for _ in 0..40 { unsafe { libc::ioctl(f.as_raw_fd(), 0x125f as _, 0) }; let p = part(d, n); std::thread::sleep(Duration::from_millis(150)); if Path::new(&p).exists() { return Ok(p); } } Err(io::Error::other("el núcleo no reconoció la partición nueva")) }
fn format(p: &str, label: &[u8; 11]) -> io::Result<()> { let mut f = OpenOptions::new().read(true).write(true).open(p)?; let n = f.seek(SeekFrom::End(0))? / S; f.rewind()?; fatfs::format_volume(&mut f, fatfs::FormatVolumeOptions::new().total_sectors(n as u32).fat_type(fatfs::FatType::Fat32).volume_label(*label))?; f.sync_all() }
fn copy_tree(a: &Path, b: &Path) -> io::Result<()> { for e in fs::read_dir(a)?.flatten() { let (p, q) = (e.path(), b.join(e.file_name())); let k = e.file_type()?; if k.is_dir() { fs::create_dir_all(&q)?; copy_tree(&p, &q)?; } else if k.is_file() { fs::copy(&p, &q)?; } } Ok(()) }
fn umount(p: &str) { let c = std::ffi::CString::new(p).unwrap(); unsafe { libc::sync(); libc::umount2(c.as_ptr(), 0) }; }
fn install(d: &str, step: &AtomicU32) -> io::Result<()> {
    let bad = |s: &str| io::Error::other(s.to_string());
    if !disks().iter().any(|x| x.name == d) { return Err(bad("el disco ya no está disponible")); } let src = source().ok_or_else(|| bad("no se encuentra el medio de arranque"))?;
    if !Path::new("/run/medio/blackline").exists() { mount(&format!("/dev/{src}"), "/run/medio", "iso9660", libc::MS_RDONLY, "")?; }
    let from = [("blackline/boot.efi", if cfg!(target_arch = "aarch64") { "EFI/BOOT/BOOTAA64.EFI" } else { "EFI/BOOT/BOOTX64.EFI" }), ("boot/vmlinuz", "blackline/vmlinuz"), ("boot/initramfs.zst", "blackline/initramfs.zst")]; let files: Vec<(Vec<u8>, &str)> = from.iter().map(|(a, b)| Ok((fs::read(format!("/run/medio/{a}"))?, *b))).collect::<io::Result<_>>()?;
    step.store(1, Ordering::Relaxed); let mut f = OpenOptions::new().read(true).write(true).open(format!("/dev/{d}"))?; let n = f.seek(SeekFrom::End(0))? / S; let (a, z) = gpt(n, random()?);
    f.rewind()?; f.write_all(&vec![0u8; 1 << 20])?; f.rewind()?; f.write_all(&a)?; f.seek(SeekFrom::Start((n - 33) * S))?; f.write_all(&z)?; let data = reread(&f, d, 2)?; drop(f);
    step.store(2, Ordering::Relaxed); format(&part(d, 1), b"BLOSBOOT   ")?; format(&data, b"BLOSDATA   ")?;
    step.store(3, Ordering::Relaxed); mount(&part(d, 1), "/run/esp", "vfat", 0, "")?;
    let r = (|| { for (b, to) in &files { let p = Path::new("/run/esp").join(to); fs::create_dir_all(p.parent().unwrap())?; let mut o = File::create(&p)?; o.write_all(b)?; o.sync_all()?; } fs::write("/run/esp/blackline/instalado", env!("CARGO_PKG_VERSION")) })(); umount("/run/esp"); r?;
    step.store(4, Ordering::Relaxed); mount(&part(d, 1), "/run/esp", "vfat", libc::MS_RDONLY, "")?; let ok = files.iter().all(|(b, to)| fs::read(Path::new("/run/esp").join(to)).is_ok_and(|x| x == *b)); umount("/run/esp"); if !ok { return Err(bad("la copia no coincide al releerla")); }
    mount(&data, "/run/nuevo", "vfat", 0, "umask=000,utf8")?; let r = copy_tree(Path::new("/data"), Path::new("/run/nuevo")); umount("/run/nuevo"); r
}
pub struct Job { step: Arc<AtomicU32>, seen: AtomicU32, err: Arc<std::sync::Mutex<String>> }
impl Job {
    pub fn start(d: String) -> Self { let j = Job { step: Arc::new(AtomicU32::new(0)), seen: AtomicU32::new(99), err: Default::default() }; let (s, e) = (j.step.clone(), j.err.clone()); std::thread::spawn(move || match install(&d, &s) { Ok(_) => { log(&format!("instalado en {d}")); s.store(5, Ordering::Relaxed) } Err(x) => { log(&format!("instalación en {d}: {x}")); *e.lock().unwrap() = x.to_string(); s.store(6, Ordering::Relaxed) } }); j }
    pub fn changed(&self) -> bool { let s = self.step.load(Ordering::Relaxed); self.seen.swap(s, Ordering::Relaxed) != s }
    pub fn state(&self, en: bool) -> (String, Option<bool>) { let s = self.step.load(Ordering::Relaxed); let t = |a: &str, b: &str| if en { b.to_string() } else { a.to_string() }; match s { 0 => (t("Leyendo el medio de arranque…", "Reading the boot medium…"), None), 1 => (t("Preparando el disco…", "Preparing the disk…"), None), 2 => (t("Dando formato…", "Formatting…"), None), 3 => (t("Copiando el sistema…", "Copying the system…"), None), 4 => (t("Comprobando la copia…", "Checking the copy…"), None), 5 => (t("Listo. Reiniciá y quitá el pendrive.", "Done. Restart and remove the USB stick."), Some(true)), _ => (format!("{} {}", t("No se pudo instalar:", "Could not install:"), self.err.lock().unwrap()), Some(false)) } }
}
/// Tarjeta grabada con la imagen (firma «BLOS» en su tabla) y sin partición de datos: la crea en el espacio libre, una sola vez.
pub fn first_boot() {
    if !fs::read_to_string("/proc/cmdline").is_ok_and(|c| c.contains("blos.grow")) { return; }
    for _ in 0..60 { for n in fs::read_dir("/sys/block").into_iter().flatten().flatten().map(|e| e.file_name().to_string_lossy().into_owned()) {
        let mut b = [0u8; 512]; let Ok(mut f) = OpenOptions::new().read(true).write(true).open(format!("/dev/{n}")) else { continue }; if f.read_exact(&mut b).is_err() { continue } let total = sys(&n, "size").parse::<u64>().unwrap_or(0);
        match grow(&mut b, total) { None if &b[440..444] == b"BLOS" => return, None => continue, Some(_) => {} }
        let r = (|| { f.rewind()?; f.write_all(&b)?; let p = reread(&f, &n, 2)?; format(&p, b"BLOSDATA   ") })(); log(&match r { Ok(_) => format!("partición de datos creada en {n}"), Err(e) => format!("no se pudo crear la partición de datos: {e}") }); return; }
        std::thread::sleep(Duration::from_millis(200)); }
}
/// Agrega la segunda entrada a la tabla si la tarjeta es de Blackline OS y está sin usar.
pub fn grow(b: &mut [u8; 512], total: u64) -> Option<(u32, u32)> { let u = |b: &[u8], o: usize| u32::from_le_bytes(b[o..o + 4].try_into().unwrap()); if &b[440..444] != b"BLOS" || b[510..] != [0x55, 0xaa] || b[462..510].iter().any(|x| *x != 0) { return None; } let start = (u(b, 454) as u64 + u(b, 458) as u64).div_ceil(2048) * 2048; let len = total.min(u32::MAX as u64).checked_sub(start)?; if len < 128 << 11 { return None; } b[466] = 0x0c; b[470..474].copy_from_slice(&(start as u32).to_le_bytes()); b[474..478].copy_from_slice(&(len as u32).to_le_bytes()); Some((start as u32, len as u32)) }
#[cfg(test)] mod tests { use super::*;
    #[test] fn tabla() { assert_eq!(crc(b"123456789"), 0xcbf43926); let n = 4 << 21; let (a, z) = gpt(n, [7; 32]); assert_eq!((a.len(), z.len()), (34 * 512, 33 * 512)); let p = std::env::temp_dir().join(format!("blos-gpt-{}", std::process::id())); let mut f = File::create(&p).unwrap(); f.set_len(n * 512).unwrap(); f.write_all(&a).unwrap(); f.seek(SeekFrom::Start((n - 33) * 512)).unwrap(); f.write_all(&z).unwrap();
        if let Ok(o) = std::process::Command::new("sfdisk").arg("--verify").arg(&p).output() { assert!(o.status.success() && o.stderr.is_empty(), "{}", String::from_utf8_lossy(&o.stderr)); } fs::remove_file(p).ok(); }
    #[test] fn formato() { let p = std::env::temp_dir().join(format!("blos-fat-{}", std::process::id())); File::create(&p).unwrap().set_len(300 << 20).unwrap(); format(p.to_str().unwrap(), b"BLOSDATA   ").unwrap(); assert_eq!(crate::init::volume(&mut File::open(&p).unwrap()), Some(("BLOSDATA".into(), "vfat"))); fs::remove_file(p).ok(); }
    #[test] fn tarjeta() { let mut b = [0u8; 512]; assert!(grow(&mut b, 1 << 24).is_none(), "ajena"); b[440..444].copy_from_slice(b"BLOS"); b[510] = 0x55; b[511] = 0xaa; b[454..458].copy_from_slice(&2048u32.to_le_bytes()); b[458..462].copy_from_slice(&400000u32.to_le_bytes()); let (s, l) = grow(&mut b, 1 << 24).unwrap(); assert_eq!((s % 2048, s as u64 + l as u64), (0, 1 << 24)); assert!(s >= 402048); assert!(grow(&mut b, 1 << 24).is_none(), "una sola vez"); }
}
