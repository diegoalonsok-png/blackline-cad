//! Datos del equipo leídos del núcleo; lo que no existe en un aparato no se muestra.
#[cfg(target_os = "linux")] use std::fs::read_to_string as rd;
#[cfg(target_os = "linux")] fn mem(k: &str) -> u64 { rd("/proc/meminfo").unwrap_or_default().lines().find(|l| l.starts_with(k)).and_then(|l| l.split_whitespace().nth(1)?.parse().ok()).unwrap_or(0) * 1024 }
pub fn size(b: u64) -> String { let g = b as f64 / (1u64 << 30) as f64; if g >= 1.0 { format!("{g:.1} GB") } else if b >= 1 << 20 { format!("{} MB", b >> 20) } else { format!("{} kB", b >> 10) } }
#[cfg(target_os = "linux")] pub fn battery() -> Option<(u32, bool)> { std::fs::read_dir("/sys/class/power_supply").ok()?.flatten().find_map(|e| { let r = |f: &str| rd(e.path().join(f)).ok().map(|s| s.trim().to_string()); (r("type")? == "Battery").then_some(())?; Some((r("capacity")?.parse().ok()?, r("status")? == "Charging")) }) }
/// Uso en porcentaje: 0 procesador (desde la lectura anterior), 1 memoria, 2 espacio de datos.
#[cfg(target_os = "linux")] pub fn load() -> Vec<(u8, u32)> {
    static LAST: std::sync::Mutex<(u64, u64)> = std::sync::Mutex::new((0, 0)); let mut v = vec![];
    if let Some(n) = rd("/proc/stat").ok().and_then(|s| Some(s.lines().next()?.split_whitespace().skip(1).filter_map(|x| x.parse::<u64>().ok()).collect::<Vec<_>>())).filter(|n| n.len() > 4) { let all: u64 = n.iter().take(8).sum(); let idle = n[3] + n[4]; if let Ok(mut l) = LAST.lock() { let (a, i) = (all.saturating_sub(l.0), idle.saturating_sub(l.1)); if a > 0 { v.push((0, (100 * a.saturating_sub(i) / a) as u32)); } *l = (all, idle); } }
    let tot = mem("MemTotal"); if tot > 0 { v.push((1, (100 * tot.saturating_sub(mem("MemAvailable")) / tot) as u32)); } let (t, f) = disk(); if t > 0 { v.push((2, (100 * t.saturating_sub(f) / t) as u32)); } v
}
/// (total, libre) de la carpeta de datos.
#[cfg(target_os = "linux")] pub fn disk() -> (u64, u64) { let mut s: libc::statvfs = unsafe { std::mem::zeroed() }; if unsafe { libc::statvfs(c"/data".as_ptr(), &mut s) } < 0 { return (0, 0); } (s.f_blocks as u64 * s.f_frsize as u64, s.f_bavail as u64 * s.f_frsize as u64) }
#[cfg(target_os = "linux")] pub fn rows(en: bool, w: i32, h: i32) -> Vec<(String, String)> {
    let t = |a: &str, b: &str| if en { b.to_string() } else { a.to_string() }; let cpu = rd("/proc/cpuinfo").unwrap_or_default();
    let model = rd("/proc/device-tree/model").ok().map(|s| s.trim_end_matches('\0').to_string()).or_else(|| { let v = rd("/sys/class/dmi/id/sys_vendor").unwrap_or_default(); let p = rd("/sys/class/dmi/id/product_name").unwrap_or_default(); let s = format!("{} {}", v.trim(), p.trim()).trim().to_string(); (!s.is_empty()).then_some(s) });
    let name = cpu.lines().find(|l| l.starts_with("model name")).and_then(|l| l.split(": ").nth(1)).unwrap_or(std::env::consts::ARCH).to_string();
    let cores = std::thread::available_parallelism().map_or(1, |n| n.get()); let up = rd("/proc/uptime").ok().and_then(|s| s.split('.').next()?.parse::<u64>().ok()).unwrap_or(0); let (tot, free) = disk();
    let mut v = vec![(t("Sistema", "System"), format!("Blackline OS {}", env!("CARGO_PKG_VERSION")))]; if let Some(m) = model { v.push((t("Equipo", "Device"), m)); }
    v.extend([(t("Procesador", "Processor"), format!("{name} · {cores} {}", t("núcleos", "cores"))), (t("Memoria", "Memory"), format!("{} {} {}", size(mem("MemAvailable")), t("libres de", "free of"), size(mem("MemTotal")))),
        (t("Pantalla", "Display"), format!("{w} × {h}")), (t("Datos", "Storage"), format!("{} {} {} · {}", size(free), t("libres de", "free of"), size(tot), if std::path::Path::new("/run/persistent").exists() { t("en disco", "on disk") } else { t("en memoria: se borran al apagar", "in memory: erased at power-off") })),
        (t("Núcleo", "Kernel"), format!("Linux {}", rd("/proc/sys/kernel/osrelease").unwrap_or_default().trim())), (t("Encendido hace", "Uptime"), format!("{} h {:02} min", up / 3600, up / 60 % 60))]);
    if let Some((p, c)) = battery() { v.push((t("Batería", "Battery"), format!("{p} %{}", if c { t(" · cargando", " · charging") } else { String::new() }))); } v
}

/// En el navegador: lo que la página informa del aparato.
#[cfg(not(target_os = "linux"))] pub mod web { use std::cell::RefCell; thread_local!(pub static DEVICE: RefCell<String> = const { RefCell::new(String::new()) }; pub static QUOTA: RefCell<(u64, u64)> = const { RefCell::new((0, 0)) }; pub static BATTERY: RefCell<Option<(u32, bool)>> = const { RefCell::new(None) }); }
/// El navegador sólo informa cuánto lugar usa la página.
#[cfg(not(target_os = "linux"))] pub fn load() -> Vec<(u8, u32)> { let q = web::QUOTA.with_borrow(|q| *q); if q.1 > 0 { vec![(2, (100 * q.0 / q.1).min(100) as u32)] } else { vec![] } }
#[cfg(not(target_os = "linux"))] pub fn battery() -> Option<(u32, bool)> { web::BATTERY.with_borrow(|b| *b) }
#[cfg(not(target_os = "linux"))] pub fn rows(en: bool, w: i32, h: i32) -> Vec<(String, String)> {
    let t = |a: &str, b: &str| if en { b.to_string() } else { a.to_string() };
    let mut v = vec![(t("Sistema", "System"), format!("Blackline OS {} · {}", env!("CARGO_PKG_VERSION"), t("versión en línea", "online version"))), (t("Equipo", "Device"), web::DEVICE.with_borrow(|d| d.clone())), (t("Pantalla", "Display"), format!("{w} × {h}")),
        (t("Datos", "Storage"), format!("{} · {}", size(crate::platform::used().max(1024)), t("guardados en este navegador, sin enviarse a ningún servidor", "kept in this browser, never sent to a server")))]; let q = web::QUOTA.with_borrow(|q| *q); if q.1 > 0 { v.push((t("Espacio", "Space"), format!("{} {}", size(q.1.saturating_sub(q.0)), t("libres según el navegador", "free according to the browser")))); } v
}
