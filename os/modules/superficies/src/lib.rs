//! Cómputo de superficies por local, guardado en la carpeta propia del módulo y exportado a CSV.
#[derive(Clone, PartialEq, Debug)] pub struct Room { name: String, a: f64, b: f64 }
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
/// Carpeta del módulo: archivos reales en un equipo, almacenamiento del navegador en la versión en línea.
pub trait Store { fn read(&self, name: &str) -> String; fn write(&self, name: &str, text: &str) -> std::io::Result<()>; }
pub struct App<S> { rooms: Vec<Room>, en: bool, store: S }
impl<S: Store> App<S> {
    pub fn new(en: bool, store: S) -> Self { App { rooms: store.read("locales.txt").lines().filter_map(parse).collect(), en, store } }
    pub fn step(&mut self, event: Option<&str>) -> String {
        let en = self.en; let t = |e: &'static str, n: &'static str| if en { n } else { e }; let mut note = String::new();
        if let Some(j) = event.and_then(|e| serde_json::from_str::<serde_json::Value>(e).ok()) {
            match (j["event"].as_str(), j["id"].as_str()) { (Some("text"), _) => match parse(j["text"].as_str().unwrap_or("")) { Some(r) if self.rooms.len() < 190 => self.rooms.push(r), _ => note = t("No se entendió. Ejemplo: Cocina 3 x 2,40", "Not understood. Example: Kitchen 3 x 2.40").into() }, (_, Some("undo")) => { self.rooms.pop(); }
                (_, Some("csv")) => note = match self.store.write("superficies.csv", &csv(&self.rooms)) { Ok(_) => t("Guardado en superficies.csv", "Saved to superficies.csv").into(), Err(e) => e.to_string() }, _ => {} }
            self.store.write("locales.txt", &self.rooms.iter().map(|r| format!("{} {} x {}\n", r.name, r.a, r.b)).collect::<String>()).ok();
        }
        let mut l: Vec<String> = self.rooms.iter().map(|r| format!("{}  ·  {:.2} × {:.2} m  =  {:.2} m²", r.name, r.a, r.b, r.a * r.b)).collect(); l.push(format!("TOTAL  =  {:.2} m²", total(&self.rooms))); if !note.is_empty() { l.push(note); }
        serde_json::json!({"title": t("Superficies", "Areas"), "lines": l, "input": t("Dormitorio 3,20 x 3,50", "Bedroom 3.20 x 3.50"), "buttons": [{"id":"csv","label":t("Guardar CSV", "Save CSV")},{"id":"undo","label":t("Quitar último", "Remove last")}]}).to_string()
    }
}
#[cfg(test)] #[test] fn locales() { let r = parse("Dormitorio principal 3,20 x 3,50").unwrap(); assert_eq!((r.name.as_str(), r.a, r.b), ("Dormitorio principal", 3.2, 3.5)); assert_eq!(parse("3x4").unwrap().name, "Local"); assert!(parse("hola").is_none() && parse("a -1 x 2").is_none()); assert!(csv(&[r]).ends_with("\"TOTAL\";;;11,20\n")); }
