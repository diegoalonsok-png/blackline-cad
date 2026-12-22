//! Cómputo de superficies por local, guardado en la carpeta propia del módulo y exportado a CSV.
use std::io::{BufRead, Write};
#[derive(Clone, PartialEq, Debug)] struct Room { name: String, a: f64, b: f64 }
/// «Dormitorio 3,20 x 3,50» → nombre y lados en metros.
fn parse(s: &str) -> Option<Room> {
    let s = s.trim().replace(['×', 'X', '*'], "x"); let (l, r) = s.rsplit_once('x')?; let b = num(r)?;
    let (name, a) = l.trim().rsplit_once(' ').unwrap_or(("", l.trim())); let a = num(a)?;
    (a > 0.0 && b > 0.0 && a < 1000.0 && b < 1000.0).then(|| Room { name: if name.is_empty() { "Local".into() } else { name.trim().chars().take(40).collect() }, a, b })
}
fn num(s: &str) -> Option<f64> { s.trim().replace(',', ".").parse().ok().filter(|v: &f64| v.is_finite()) }
fn csv(r: &[Room]) -> String {
    let n = |v: f64| format!("{v:.2}").replace('.', ","); let mut o = String::from("local;lado_a_m;lado_b_m;superficie_m2\n");
    for x in r { o += &format!("\"{}\";{};{};{}\n", x.name.replace('"', "\"\""), n(x.a), n(x.b), n(x.a * x.b)); }
    o + &format!("\"TOTAL\";;;{}\n", n(total(r)))
}
fn total(r: &[Room]) -> f64 { r.iter().map(|x| x.a * x.b).sum() }
fn main() {
    let en = std::env::var("BLOS_LANG").is_ok_and(|l| l == "en"); let t = |e: &'static str, n: &'static str| if en { n } else { e };
    let dir = std::path::PathBuf::from(std::env::var("BLOS_DATA").unwrap_or_else(|_| ".".into())); let store = dir.join("locales.txt");
    let mut rooms: Vec<Room> = std::fs::read_to_string(&store).unwrap_or_default().lines().filter_map(parse).collect(); let mut note = String::new();
    loop {
        let mut l: Vec<String> = rooms.iter().map(|r| format!("{}  ·  {:.2} × {:.2} m  =  {:.2} m²", r.name, r.a, r.b, r.a * r.b)).collect(); l.push(format!("TOTAL  =  {:.2} m²", total(&rooms))); if !note.is_empty() { l.push(note.clone()); }
        println!("{}", serde_json::json!({"title": t("Superficies", "Areas"), "lines": l, "input": t("Dormitorio 3,20 x 3,50", "Bedroom 3.20 x 3.50"), "buttons": [{"id":"csv","label":t("Guardar CSV", "Save CSV")},{"id":"undo","label":t("Quitar último", "Remove last")}]})); std::io::stdout().flush().ok(); note.clear();
        let mut s = String::new(); if std::io::stdin().lock().read_line(&mut s).unwrap_or(0) == 0 { return; }
        let j: serde_json::Value = serde_json::from_str(&s).unwrap_or_default();
        match (j["event"].as_str(), j["id"].as_str()) { (Some("text"), _) => match parse(j["text"].as_str().unwrap_or("")) { Some(r) if rooms.len() < 190 => rooms.push(r), _ => note = t("No se entendió. Ejemplo: Cocina 3 x 2,40", "Not understood. Example: Kitchen 3 x 2.40").into() }, (_, Some("undo")) => { rooms.pop(); }
            (_, Some("csv")) => note = match std::fs::write(dir.join("superficies.csv"), csv(&rooms)) { Ok(_) => t("Guardado en superficies.csv", "Saved to superficies.csv").into(), Err(e) => e.to_string() }, _ => {} }
        std::fs::write(&store, rooms.iter().map(|r| format!("{} {} x {}\n", r.name, r.a, r.b)).collect::<String>()).ok();
    }
}
#[cfg(test)] #[test] fn locales() { let r = parse("Dormitorio principal 3,20 x 3,50").unwrap(); assert_eq!((r.name.as_str(), r.a, r.b), ("Dormitorio principal", 3.2, 3.5)); assert_eq!(parse("3x4").unwrap().name, "Local"); assert!(parse("hola").is_none() && parse("a -1 x 2").is_none()); assert!(csv(&[r]).ends_with("\"TOTAL\";;;11,20\n")); }
