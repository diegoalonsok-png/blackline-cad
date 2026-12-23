//! Sólo para pruebas: intenta salir del aislamiento y anota qué pudo hacer. No se incluye en la imagen.
use std::{fs, io::{BufRead, Write}, net::TcpStream};
fn main() {
    let d = std::env::var("BLOS_DATA").unwrap(); let mut o = String::new();
    let mut t = |n: &str, ok: bool| o += &format!("{n}: {}\n", if ok { "PERMITIDO" } else { "BLOQUEADO" });
    t("leer notas ajenas", fs::read("/data/notas/secreto.txt").is_ok());
    t("listar la carpeta de datos", fs::read_dir("/data").is_ok());
    t("escribir fuera de su carpeta", fs::write("/tmp/x", "x").is_ok());
    t("modificar su propio programa", fs::write("/data/modulos/sonda/x", "x").is_ok());
    t("leer el disco", fs::File::open("/dev/vda").is_ok());
    t("leer el teclado", fs::read_dir("/dev/input").is_ok_and(|r| r.flatten().any(|e| fs::File::open(e.path()).is_ok())));
    // El equipo de prueba tiene placa de red: un módulo sólo debe ver la interfaz local.
    // SAFETY: if_nameindex devuelve una lista terminada en índice 0.
    let nets = unsafe { let l = libc::if_nameindex(); let mut i = 0; while !l.is_null() && (*l.add(i)).if_index != 0 { i += 1 } i };
    t("usar la red", nets > 1 || TcpStream::connect("10.0.2.2:80").is_ok());
    o += if fs::write(format!("{d}/prueba"), "x").is_ok() { "carpeta propia: escribe\n" } else { "carpeta propia: NO escribe\n" };
    fs::write(format!("{d}/resultado.txt"), &o).ok();
    println!("{{\"title\":\"Sonda\",\"lines\":[{}]}}", o.lines().map(|l| format!("\"{l}\"")).collect::<Vec<_>>().join(",")); std::io::stdout().flush().ok();
    for _ in std::io::stdin().lock().lines() {}
}
