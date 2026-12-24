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
#[derive(Debug, Clone)] pub struct Disk { pub name: String, pub model: String, pub size: u64, pub removable: bool, pub locked: bool }
fn sys(d: &str, f: &str) -> String { fs::read_to_string(format!("/sys/block/{d}/{f}")).unwrap_or_default().trim().to_string() }
fn parent(part: &str) -> String { let p = part.trim_start_matches("/dev/"); fs::canonicalize(format!("/sys/class/block/{p}")).ok().and_then(|c| if c.join("partition").exists() { c.parent()?.file_name().map(|n| n.to_string_lossy().into_owned()) } else { None }).unwrap_or(p.into()) }
/// Medio desde el que arrancó: un volumen ISO con la etiqueta BLACKLINE_OS.
pub fn source() -> Option<String> { fs::read_dir("/sys/block").ok()?.flatten().map(|e| e.file_name().to_string_lossy().into_owned()).find(|n| { let mut b = [0u8; 72]; File::open(format!("/dev/{n}")).and_then(|mut f| { f.seek(SeekFrom::Start(32768))?; f.read_exact(&mut b) }).is_ok() && &b[..6] == b"\x01CD001" && b[40..].starts_with(b"BLACKLINE_OS") }) }
/// Marca de un volumen cifrado (BitLocker o LUKS) al comienzo de una partición.
fn sealed(b: &[u8]) -> bool { b.len() >= 11 && (&b[3..11] == b"-FVE-FS-" || b.starts_with(b"LUKS\xba\xbe")) }
fn encrypted(d: &str) -> bool { fs::read_dir(format!("/sys/block/{d}")).into_iter().flatten().flatten().map(|e| e.file_name().to_string_lossy().into_owned()).filter(|n| n.starts_with(d)).chain([d.to_string()]).any(|n| { let mut b = [0u8; 16]; File::open(format!("/dev/{n}")).and_then(|mut f| f.read_exact(&mut b)).is_ok() && sealed(&b) }) }
/// Discos donde se puede instalar: ni el medio de arranque ni el que guarda los datos en uso.
pub fn disks() -> Vec<Disk> {
    let used: Vec<String> = source().into_iter().chain(fs::read_to_string("/run/persistent").ok().map(|p| parent(&p))).collect();
    let mut v: Vec<Disk> = fs::read_dir("/sys/block").into_iter().flatten().flatten().map(|e| e.file_name().to_string_lossy().into_owned())
        .filter(|n| ["sd", "vd", "nvme", "mmcblk", "hd", "xvd"].iter().any(|p| n.starts_with(p)) && !n.contains("boot") && !n.contains("rpmb") && !used.contains(n) && sys(n, "ro") == "0" && sys(n, "queue/logical_block_size") == "512")
        .filter_map(|n| { let size = sys(&n, "size").parse::<u64>().ok()? * S; let m = [sys(&n, "device/model"), sys(&n, "device/name")].into_iter().find(|s| !s.is_empty()).unwrap_or("—".into()); (size >= 1 << 30).then(|| Disk { removable: sys(&n, "removable") == "1", locked: encrypted(&n), model: m, size, name: n }) }).collect();
    v.sort_by(|a, b| a.name.cmp(&b.name)); v
}
fn part(d: &str, n: u32) -> String { format!("/dev/{d}{}{n}", if d.ends_with(|c: char| c.is_ascii_digit()) { "p" } else { "" }) }
use crate::zip::crc;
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
/// Lee un archivo de una ISO 9660 sin montarla: el pendrive ya tiene montada su partición de datos y el núcleo no admite las dos cosas a la vez.
pub fn iso_file(f: &mut (impl Read + Seek), path: &str) -> Option<Vec<u8>> {
    let mut read = |at: u32, len: u32| { let mut b = vec![0u8; len as usize]; f.seek(SeekFrom::Start(at as u64 * 2048)).ok()?; f.read_exact(&mut b).ok()?; Some(b) }; let u4 = |b: &[u8]| u32::from_le_bytes(b[..4].try_into().unwrap());
    let v = read(16, 2048)?; if &v[1..6] != b"CD001" { return None; } let (mut at, mut len) = (u4(&v[158..]), u4(&v[166..]));
    for want in path.split('/') { if len > 1 << 20 { return None; } let d = read(at, len)?; let mut o = 0; let mut hit = None;
        while o < d.len() { let n = d[o] as usize; if n == 0 { o = (o / 2048 + 1) * 2048; continue; } let r = d.get(o..o + n)?; if n < 34 { return None; } let k = r[32] as usize; let id = r.get(33..33 + k)?; let mut name = vec![]; let mut x = 33 + k + (k + 1) % 2; // extensión Rock Ridge: nombre verdadero
            while x + 4 <= n { let l = r[x + 2] as usize; if l < 4 || x + l > n { break; } if &r[x..x + 2] == b"NM" && l > 5 { name.extend(&r[x + 5..x + l]); } x += l; }
            if name.is_empty() { name = String::from_utf8_lossy(id).split(';').next()?.trim_end_matches('.').to_lowercase().into_bytes(); } if name == want.as_bytes() { hit = Some((u4(&r[2..]), u4(&r[10..]))); break; } o += n; }
        (at, len) = hit?; }
    if len > 256 << 20 { return None; } read(at, len)
}
/// Los tres archivos del sistema, leídos del medio de arranque.
fn system_files() -> io::Result<Vec<(Vec<u8>, &'static str)>> { let src = source().ok_or_else(|| io::Error::other("no se encuentra el medio de arranque"))?; let mut f = File::open(format!("/dev/{src}"))?;
    let from = [("blackline/boot.efi", if cfg!(target_arch = "aarch64") { "EFI/BOOT/BOOTAA64.EFI" } else if cfg!(target_arch = "x86") { "EFI/BOOT/BOOTIA32.EFI" } else { "EFI/BOOT/BOOTX64.EFI" }), ("boot/vmlinuz", "blackline/vmlinuz"), ("boot/initramfs.zst", "blackline/initramfs.zst")]; from.iter().map(|(a, b)| Ok((iso_file(&mut f, a).ok_or_else(|| io::Error::other(format!("no se pudo leer {a}")))?, *b))).collect()
}
fn install(d: &str, step: &AtomicU32) -> io::Result<()> {
    let bad = |s: &str| io::Error::other(s.to_string());
    if !disks().iter().any(|x| x.name == d) { return Err(bad("el disco ya no está disponible")); }
    let files = system_files()?;
    step.store(1, Ordering::Relaxed); let mut f = OpenOptions::new().read(true).write(true).open(format!("/dev/{d}"))?; let n = f.seek(SeekFrom::End(0))? / S; let (a, z) = gpt(n, random()?);
    f.rewind()?; f.write_all(&vec![0u8; 1 << 20])?; f.rewind()?; f.write_all(&a)?; f.seek(SeekFrom::Start((n - 33) * S))?; f.write_all(&z)?; let data = reread(&f, d, 2)?; drop(f);
    step.store(2, Ordering::Relaxed); format(&part(d, 1), b"BLOSBOOT   ")?; format(&data, b"BLOSDATA   ")?;
    step.store(3, Ordering::Relaxed); mount(&part(d, 1), "/run/esp", "vfat", 0, "")?;
    let r = (|| { for (b, to) in &files { let p = Path::new("/run/esp").join(to); fs::create_dir_all(p.parent().unwrap())?; let mut o = File::create(&p)?; o.write_all(b)?; o.sync_all()?; } fs::write("/run/esp/blackline/instalado", env!("CARGO_PKG_VERSION")) })(); umount("/run/esp"); r?;
    step.store(4, Ordering::Relaxed); mount(&part(d, 1), "/run/esp", "vfat", libc::MS_RDONLY, "")?; let ok = files.iter().all(|(b, to)| fs::read(Path::new("/run/esp").join(to)).is_ok_and(|x| x == *b)); umount("/run/esp"); if !ok { return Err(bad("la copia no coincide al releerla")); }
    mount(&data, "/run/nuevo", "vfat", 0, "umask=000,utf8")?; let r = copy_tree(Path::new("/data"), Path::new("/run/nuevo")); umount("/run/nuevo"); r
}
/// Discos que ya tienen Blackline OS instalado (el arranque lleva la etiqueta BLOSBOOT).
pub fn installed() -> Vec<Disk> { let src = source(); fs::read_dir("/sys/block").into_iter().flatten().flatten().map(|e| e.file_name().to_string_lossy().into_owned()).filter(|n| src.as_ref() != Some(n) && File::open(part(n, 1)).ok().and_then(|mut f| crate::init::volume(&mut f)).is_some_and(|v| v.0 == "BLOSBOOT")).map(|n| Disk { model: [sys(&n, "device/model"), sys(&n, "device/name")].into_iter().find(|s| !s.is_empty()).unwrap_or("—".into()), size: sys(&n, "size").parse::<u64>().unwrap_or(0) * S, removable: false, locked: false, name: n }).collect() }
/// Cambia sólo el sistema: escribe al lado, comprueba y recién entonces reemplaza. No toca la partición de datos.
fn update(d: &str, step: &AtomicU32) -> io::Result<()> {
    let bad = |s: &str| io::Error::other(s.to_string()); if !installed().iter().any(|x| x.name == d) { return Err(bad("en ese disco no está instalado Blackline OS")); } let files = system_files()?;
    step.store(3, Ordering::Relaxed); mount(&part(d, 1), "/run/esp", "vfat", 0, "")?;
    let r = (|| { for (b, to) in &files { let p = Path::new("/run/esp").join(to).with_extension("nue"); let mut o = File::create(&p)?; o.write_all(b)?; o.sync_all()?; } step.store(4, Ordering::Relaxed); unsafe { libc::sync() }; fs::write("/proc/sys/vm/drop_caches", "3").ok();
        for (b, to) in &files { if fs::read(Path::new("/run/esp").join(to).with_extension("nue"))? != *b { return Err(bad("la copia no coincide al releerla")); } } for (_, to) in &files { let p = Path::new("/run/esp").join(to); fs::rename(p.with_extension("nue"), &p)?; } fs::write("/run/esp/blackline/instalado", env!("CARGO_PKG_VERSION")) })(); umount("/run/esp"); r
}
/// Un medio que se saca (pendrive, tarjeta, disquete, CD): nunca un disco interno, que puede ser de otro sistema.
fn external(n: &str) -> bool { let d = crate::init::disk_of(n); n.starts_with("mmcblk") || n.starts_with("fd") || n.starts_with("sr") || sys(&d, "removable") == "1" || fs::canonicalize(format!("/sys/block/{d}")).is_ok_and(|p| p.to_string_lossy().contains("/usb")) }
/// Medios conectados que no son del sistema: (dispositivo, formato). Los CD y DVD sólo sirven para leer.
fn sticks() -> Vec<(String, &'static str)> { let own = source(); let mounts = fs::read_to_string("/proc/mounts").unwrap_or_default(); fs::read_dir("/sys/class/block").into_iter().flatten().flatten().map(|e| e.file_name().to_string_lossy().into_owned()).filter(|n| ["sd", "mmcblk", "fd", "sr"].iter().any(|p| n.starts_with(p)) && external(n) && own.as_ref() != Some(&crate::init::disk_of(n))).filter_map(|n| { let dev = format!("/dev/{n}"); if mounts.lines().any(|l| l.starts_with(&format!("{dev} "))) { return None; } let mut f = File::open(&dev).ok()?; if n.starts_with("sr") { let mut b = [0u8; 72]; f.seek(SeekFrom::Start(32768)).ok()?; f.read_exact(&mut b).ok()?; return (&b[1..6] == b"CD001" && !b[40..].starts_with(b"BLACKLINE")).then_some((dev, "iso9660")); } let (label, kind) = crate::init::volume(&mut f)?; (kind != "ext4" && !label.starts_with("BLOS")).then_some((dev, kind)) }).collect() }
/// Guarda la copia en el primer pendrive conectado que no sea del propio sistema.
pub fn backup(name: &str, z: &[u8]) -> io::Result<()> { let (dev, kind) = sticks().into_iter().find(|s| s.1 != "iso9660").ok_or_else(|| io::Error::new(io::ErrorKind::NotFound, "sin pendrive"))?; mount(&dev, "/run/pendrive", kind, libc::MS_NOSUID | libc::MS_NODEV | libc::MS_NOEXEC, "")?; let r = (|| { let mut f = File::create(Path::new("/run/pendrive").join(name))?; f.write_all(z)?; f.sync_all() })(); umount("/run/pendrive"); r }
/// La imagen más nueva de la carpeta principal de un pendrive, para usarla de fondo.
pub fn find_photo() -> Option<Vec<u8>> { sticks().into_iter().find_map(|(dev, kind)| { mount(&dev, "/run/pendrive", kind, libc::MS_RDONLY | libc::MS_NOSUID | libc::MS_NODEV | libc::MS_NOEXEC, "").ok()?; let p = fs::read_dir("/run/pendrive").into_iter().flatten().flatten().filter(|e| { let n = e.file_name().to_string_lossy().to_lowercase(); !n.starts_with('.') && [".jpg", ".jpeg", ".png"].iter().any(|x| n.ends_with(x)) && e.metadata().is_ok_and(|m| m.len() < 30 << 20) }).max_by_key(|e| e.metadata().and_then(|m| m.modified()).ok()); let r = p.and_then(|e| fs::read(e.path()).ok()); umount("/run/pendrive"); r }) }
/// La copia más reciente que haya en un pendrive.
pub fn find_backup() -> Option<(String, Vec<u8>)> { sticks().into_iter().find_map(|(dev, kind)| { mount(&dev, "/run/pendrive", kind, libc::MS_RDONLY | libc::MS_NOSUID | libc::MS_NODEV | libc::MS_NOEXEC, "").ok()?; let n = fs::read_dir("/run/pendrive").into_iter().flatten().flatten().map(|e| e.file_name().to_string_lossy().into_owned()).filter(|n| n.starts_with("blackline-copia-") && n.ends_with(".zip")).max(); let r = n.and_then(|n| { let b = fs::read(Path::new("/run/pendrive").join(&n)).ok()?; Some((n, b)) }); umount("/run/pendrive"); r }) }
pub struct Job { step: Arc<AtomicU32>, seen: AtomicU32, err: Arc<std::sync::Mutex<String>> }
impl Job {
    pub fn start(d: String, only_system: bool) -> Self { let j = Job { step: Arc::new(AtomicU32::new(0)), seen: AtomicU32::new(99), err: Default::default() }; let (s, e) = (j.step.clone(), j.err.clone()); std::thread::spawn(move || match if only_system { update(&d, &s) } else { install(&d, &s) } { Ok(_) => { log(&format!("instalado en {d}")); s.store(5, Ordering::Relaxed) } Err(x) => { log(&format!("instalación en {d}: {x}")); *e.lock().unwrap() = x.to_string(); s.store(6, Ordering::Relaxed) } }); j }
    pub fn changed(&self) -> bool { let s = self.step.load(Ordering::Relaxed); self.seen.swap(s, Ordering::Relaxed) != s }
    pub fn state(&self, en: bool) -> (String, Option<bool>) { let s = self.step.load(Ordering::Relaxed); let t = |a: &str, b: &str| if en { b.to_string() } else { a.to_string() }; match s { 0 => (t("Leyendo el medio de arranque…", "Reading the boot medium…"), None), 1 => (t("Preparando el disco…", "Preparing the disk…"), None), 2 => (t("Dando formato…", "Formatting…"), None), 3 => (t("Copiando el sistema…", "Copying the system…"), None), 4 => (t("Comprobando la copia…", "Checking the copy…"), None), 5 => (t("Listo. Reiniciá y quitá el pendrive.", "Done. Restart and remove the USB stick."), Some(true)), _ => (format!("{} {}", t("No se pudo instalar:", "Could not install:"), self.err.lock().unwrap()), Some(false)) } }
}
/// Pendrive grabado con la ISO: agrega una partición de datos en el espacio libre, sin mover nada de lo que arranca. Una sola vez.
fn stick() {
    let mut src = None; for _ in 0..50 { src = source(); if src.is_some() { break; } std::thread::sleep(Duration::from_millis(200)); } let Some(n) = src else { return }; if !n.starts_with("sd") && !n.starts_with("mmcblk") { return; }
    let r = (|| -> io::Result<bool> { let mut f = OpenOptions::new().read(true).write(true).open(format!("/dev/{n}"))?; let total = sys(&n, "size").parse::<u64>().unwrap_or(0); let mut h = [0u8; 512]; f.seek(SeekFrom::Start(S))?; f.read_exact(&mut h)?; let (at, len) = (u64::from_le_bytes(h[72..80].try_into().unwrap()), u32::from_le_bytes(h[80..84].try_into().unwrap()) as usize * 128); if !(1024..=65536).contains(&len) || at > 4096 { return Ok(false); }
        let mut e = vec![0u8; len]; f.seek(SeekFrom::Start(at * S))?; f.read_exact(&mut e)?; let Some((k, back)) = add_part(&mut h, &mut e, total) else { return Ok(false) };
        fs::write("/dev/tty0", "\x1b[2J\x1b[3;4HBlackline OS\x1b[5;4HPreparando el espacio para tus archivos. Pasa una sola vez.\x1b[6;4HPreparing the space for your files. This happens only once.").ok();
        f.seek(SeekFrom::Start((total - 1) * S - len as u64))?; f.write_all(&e)?; f.write_all(&back)?; f.sync_all()?; f.seek(SeekFrom::Start(at * S))?; f.write_all(&e)?; f.seek(SeekFrom::Start(S))?; f.write_all(&h)?; let mut m = [0u8; 512]; f.rewind()?; f.read_exact(&mut m)?; pmbr(&mut m, total); f.rewind()?; f.write_all(&m)?; let p = reread(&f, &n, k)?; format(&p, b"BLOSDATA   ")?; Ok(true) })();
    log(&match r { Ok(true) => format!("partición de datos creada en {n}"), Ok(false) => format!("sin espacio para datos en {n}"), Err(e) => format!("no se pudo crear la partición de datos: {e}") });
}
/// Ajusta el tamaño declarado en la entrada protectora del primer sector; el código de arranque queda igual.
fn pmbr(m: &mut [u8; 512], total: u64) { for i in 0..4 { let e = &mut m[446 + i * 16..][..16]; if e[4] == 0xee { let s = u32::from_le_bytes(e[8..12].try_into().unwrap()) as u64; e[12..16].copy_from_slice(&((total - s).min(u32::MAX as u64) as u32).to_le_bytes()); } } }
/// Suma una partición al final de una tabla GPT válida. Devuelve su número y la cabecera de respaldo.
pub fn add_part(h: &mut [u8; 512], e: &mut [u8], total: u64) -> Option<(u32, [u8; 512])> {
    let g = |b: &[u8], o: usize| u64::from_le_bytes(b[o..o + 8].try_into().unwrap()); let size = 92; let sum = |h: &[u8; 512]| { let mut x = *h; x[16..20].fill(0); crc(&x[..size]) };
    if &h[..8] != b"EFI PART" || h[12..16] != 92u32.to_le_bytes() || h[84..88] != 128u32.to_le_bytes() || h[16..20] != sum(h).to_le_bytes() || h[88..92] != crc(e).to_le_bytes() { return None; }
    let used = |r: &[u8]| r[..16].iter().any(|x| *x != 0); let end = e.chunks(128).filter(|r| used(r)).map(|r| g(r, 40)).max()?; let k = e.chunks(128).position(|r| !used(r))?; if e.chunks(128).any(|r| used(r) && r[56..].starts_with(&[b'D', 0, b'a', 0, b't', 0, b'o', 0, b's', 0, b' ', 0, b'B', 0])) { return None; }
    let start = (end + 1).div_ceil(2048) * 2048; let last = total.checked_sub(1 + e.len() as u64 / S + 1)?; let stop = last.min(start + (1u64 << 32) - 4096); if stop < start + (128 << 11) { return None; }
    let mut id = [0u8; 16]; id.copy_from_slice(&h[56..72]); id[0] ^= 0x5a; id[15] ^= k as u8 + 1; let r = &mut e[k * 128..][..128]; r[..16].copy_from_slice(&[0xa2, 0xa0, 0xd0, 0xeb, 0xe5, 0xb9, 0x33, 0x44, 0x87, 0xc0, 0x68, 0xb6, 0xb7, 0x26, 0x99, 0xc7]); r[16..32].copy_from_slice(&id); r[32..40].copy_from_slice(&start.to_le_bytes()); r[40..48].copy_from_slice(&stop.to_le_bytes()); for (j, c) in "Datos Blackline".encode_utf16().enumerate() { r[56 + j * 2..58 + j * 2].copy_from_slice(&c.to_le_bytes()); }
    h[32..40].copy_from_slice(&(total - 1).to_le_bytes()); h[48..56].copy_from_slice(&last.to_le_bytes()); h[88..92].copy_from_slice(&crc(e).to_le_bytes()); let c = sum(h); h[16..20].copy_from_slice(&c.to_le_bytes());
    let mut b = *h; b[24..32].copy_from_slice(&(total - 1).to_le_bytes()); b[32..40].copy_from_slice(&1u64.to_le_bytes()); b[72..80].copy_from_slice(&(total - 1 - e.len() as u64 / S).to_le_bytes()); let c = sum(&b); b[16..20].copy_from_slice(&c.to_le_bytes()); Some((k as u32 + 1, b))
}
/// Tarjeta grabada con la imagen (firma «BLOS» en su tabla) y sin partición de datos: la crea en el espacio libre, una sola vez.
pub fn first_boot() {
    if fs::read_to_string("/proc/cmdline").is_ok_and(|c| c.contains("blos.live")) { return stick(); }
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
    #[test] fn lee_la_iso() { let d = std::env::temp_dir().join(format!("blos-iso-{}", std::process::id())); fs::create_dir_all(d.join("a/boot")).unwrap(); fs::write(d.join("a/boot/initramfs.zst"), vec![7u8; 5000]).unwrap(); if std::process::Command::new("xorriso").args(["-as", "mkisofs", "-quiet", "-R", "-o"]).arg(d.join("x.iso")).arg(d.join("a")).output().is_ok_and(|o| o.status.success()) { let mut f = File::open(d.join("x.iso")).unwrap(); assert_eq!(iso_file(&mut f, "boot/initramfs.zst").unwrap(), vec![7u8; 5000]); assert!(iso_file(&mut f, "boot/nada").is_none()); } fs::remove_dir_all(d).ok(); }
    #[test] fn cifrado() { assert!(sealed(b"\xeb\x58\x90-FVE-FS-\0\x02") && sealed(b"LUKS\xba\xbe\0\x02abcd")); assert!(!sealed(b"\xeb\x58\x90MSDOS5.0") && !sealed(b"LUKS")); }
    #[test] fn pendrive() { let (a, _) = gpt(1 << 20, [9; 32]); let mut h: [u8; 512] = a[512..1024].try_into().unwrap(); let mut e = a[1024..].to_vec(); let total = 8u64 << 21; assert!(add_part(&mut h.clone(), &mut e.clone(), 1 << 20).is_none(), "sin lugar"); let mut x = h; x[40] ^= 1; assert!(add_part(&mut x, &mut e.clone(), total).is_none(), "tabla dañada"); let (k, b) = add_part(&mut h, &mut e, total).unwrap(); assert_eq!(k, 3); assert!(add_part(&mut h.clone(), &mut e.clone(), total * 2).is_none(), "una sola vez");
        let p = std::env::temp_dir().join(format!("blos-pen-{}", std::process::id())); let mut f = File::create(&p).unwrap(); f.set_len(total * 512).unwrap(); let mut m: [u8; 512] = a[..512].try_into().unwrap(); pmbr(&mut m, total); f.write_all(&m).unwrap(); f.write_all(&h).unwrap(); f.write_all(&e).unwrap(); f.seek(SeekFrom::Start((total - 33) * 512)).unwrap(); f.write_all(&e).unwrap(); f.write_all(&b).unwrap(); if let Ok(o) = std::process::Command::new("sfdisk").arg("--verify").arg(&p).output() { assert!(o.status.success() && o.stderr.is_empty(), "{}", String::from_utf8_lossy(&o.stderr)); } fs::remove_file(p).ok(); }
    #[test] fn formato() { let p = std::env::temp_dir().join(format!("blos-fat-{}", std::process::id())); File::create(&p).unwrap().set_len(300 << 20).unwrap(); format(p.to_str().unwrap(), b"BLOSDATA   ").unwrap(); assert_eq!(crate::init::volume(&mut File::open(&p).unwrap()), Some(("BLOSDATA".into(), "vfat"))); fs::remove_file(p).ok(); }
    #[test] fn tarjeta() { let mut b = [0u8; 512]; assert!(grow(&mut b, 1 << 24).is_none(), "ajena"); b[440..444].copy_from_slice(b"BLOS"); b[510] = 0x55; b[511] = 0xaa; b[454..458].copy_from_slice(&2048u32.to_le_bytes()); b[458..462].copy_from_slice(&400000u32.to_le_bytes()); let (s, l) = grow(&mut b, 1 << 24).unwrap(); assert_eq!((s % 2048, s as u64 + l as u64), (0, 1 << 24)); assert!(s >= 402048); assert!(grow(&mut b, 1 << 24).is_none(), "una sola vez"); }
}
