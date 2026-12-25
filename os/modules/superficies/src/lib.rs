//! Cómputo de superficies por local, guardado en la carpeta propia del módulo y exportado a CSV.
#[derive(Clone, PartialEq, Debug)] pub struct Room { name: String, a: f64, b: f64 }
/// «Dormitorio 3,20 x 3,50» → nombre y lados en metros.
fn parse(s: &str) -> Option<Room> {
    let s = s.trim().replace(['×', 'X', '*'], "x"); let (l, r) = s.rsplit_once('x')?; let b = num(r)?;
    let (name, a) = l.trim().rsplit_once(' ').unwrap_or(("", l.trim())); let a = num(a)?;
    (a > 0.0 && b > 0.0 && a < 1000.0 && b < 1000.0).then(|| Room { name: if name.is_empty() { "Local".into() } else { name.trim().chars().take(40).collect() }, a, b })
}
/// «Estudio: Pérez» u «Obra: Casa 3», para el encabezado del informe. El primer dato dice si es el estudio.
fn label(s: &str) -> Option<(bool, String)> {
    let (k, v) = s.trim().split_once(':')?; let studio = match k.trim().to_lowercase().as_str() { "estudio" | "studio" => true, "obra" | "project" => false, _ => return None };
    Some((studio, v.trim().chars().take(60).collect()))
}
fn num(s: &str) -> Option<f64> { s.trim().replace(',', ".").parse().ok().filter(|v: &f64| v.is_finite()) }
fn csv(r: &[Room]) -> String {
    let n = |v: f64| format!("{v:.2}").replace('.', ","); let mut o = String::from("local;lado_a_m;lado_b_m;superficie_m2\n");
    for x in r { o += &format!("\"{}\";{};{};{}\n", x.name.replace('"', "\"\""), n(x.a), n(x.b), n(x.a * x.b)); }
    o + &format!("\"TOTAL\";;;{}\n", n(total(r)))
}
/// Informe A4 con la tabla de locales. PDF 1.4 con Helvetica, sin dependencias.
pub fn pdf(rooms: &[Room], studio: &str, work: &str, en: bool) -> Vec<u8> {
    let t = |e: &'static str, n: &'static str| if en { n } else { e }; let n = |v: f64| { let s = format!("{v:.2}"); if en { s } else { s.replace('.', ",") } };
    // WinAnsi: los caracteres de Latin-1 van por su código; lo demás no existe en la fuente incluida.
    let put = |o: &mut Vec<u8>, font: &str, size: f32, x: f32, y: f32, s: &str, right: bool| { let b: Vec<u8> = s.chars().map(|c| if (c as u32) < 256 { c as u32 as u8 } else { b'?' }).collect(); let w: f32 = if right { b.iter().map(|c| match c { b',' | b'.' | b' ' => 0.278, _ => 0.556 }).sum::<f32>() * size } else { 0.0 }; o.extend(format!("BT /{font} {size} Tf {:.2} {y:.2} Td (", x - w).bytes()); for c in b { if matches!(c, b'(' | b')' | b'\\') { o.push(b'\\'); } o.push(c); } o.extend(b") Tj ET\n"); };
    let per = 30; let pages = rooms.len().div_ceil(per).max(1); let mut streams = vec![];
    for p in 0..pages { let mut o = vec![]; if !studio.is_empty() { put(&mut o, "B", 10.0, 56.0, 800.0, studio, false); o.extend(b"0.6 w 56 792 m 539 792 l S\n"); } put(&mut o, "B", 20.0, 56.0, 762.0, if work.is_empty() { t("Superficies", "Areas") } else { work }, false); put(&mut o, "R", 9.0, 539.0, 766.0, &format!("{} / {pages}", p + 1), true); if !work.is_empty() { put(&mut o, "R", 10.0, 56.0, 746.0, t("Cómputo de superficies", "Schedule of areas"), false); } let mut y = 716.0;
        for (x, s, r) in [(56.0, t("Local", "Room"), false), (330.0, "a (m)", true), (430.0, "b (m)", true), (539.0, "m²", true)] { put(&mut o, "B", 10.0, x, y, s, r); } o.extend(format!("0.6 w 56 {} m 539 {} l S\n", y - 7.0, y - 7.0).bytes());
        for r in rooms.iter().skip(p * per).take(per) { y -= 20.0; put(&mut o, "R", 10.0, 56.0, y, &r.name, false); for (x, v) in [(330.0, r.a), (430.0, r.b), (539.0, r.a * r.b)] { put(&mut o, "R", 10.0, x, y, &n(v), true); } }
        if p + 1 == pages { o.extend(format!("56 {} m 539 {} l S\n", y - 8.0, y - 8.0).bytes()); y -= 24.0; put(&mut o, "B", 11.0, 56.0, y, "TOTAL", false); put(&mut o, "B", 11.0, 539.0, y, &n(total(rooms)), true); } put(&mut o, "R", 8.0, 56.0, 40.0, "Blackline OS", false); streams.push(o); }
    let mut out = b"%PDF-1.4\n%\xe2\xe3\xcf\xd3\n".to_vec(); let mut at = vec![]; let mut obj = |out: &mut Vec<u8>, b: Vec<u8>| { at.push(out.len()); let k = at.len(); out.extend(format!("{k} 0 obj\n").bytes()); out.extend(b); out.extend(b"\nendobj\n"); };
    obj(&mut out, b"<</Type/Catalog/Pages 2 0 R>>".to_vec()); let kids: String = (0..pages).map(|i| format!("{} 0 R ", 5 + i * 2)).collect(); obj(&mut out, format!("<</Type/Pages/Count {pages}/Kids[{kids}]>>").into_bytes());
    for f in ["Helvetica", "Helvetica-Bold"] { obj(&mut out, format!("<</Type/Font/Subtype/Type1/BaseFont/{f}/Encoding/WinAnsiEncoding>>").into_bytes()); }
    for (i, s) in streams.into_iter().enumerate() { obj(&mut out, format!("<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Resources<</Font<</R 3 0 R/B 4 0 R>>>>/Contents {} 0 R>>", 6 + i * 2).into_bytes()); let mut b = format!("<</Length {}>>stream\n", s.len()).into_bytes(); b.extend(s); b.extend(b"\nendstream"); obj(&mut out, b); }
    let x = out.len(); out.extend(format!("xref\n0 {}\n0000000000 65535 f \n", at.len() + 1).bytes()); for a in &at { out.extend(format!("{a:010} 00000 n \n").bytes()); } out.extend(format!("trailer<</Size {}/Root 1 0 R>>\nstartxref\n{x}\n%%EOF\n", at.len() + 1).bytes()); out
}
fn total(r: &[Room]) -> f64 { r.iter().map(|x| x.a * x.b).fold(0.0, |s, x| s + x) }
/// Carpeta del módulo: archivos reales en un equipo, almacenamiento del navegador en la versión en línea.
pub trait Store { fn read(&self, name: &str) -> String; fn write(&self, name: &str, data: &[u8]) -> std::io::Result<()>; }
pub struct App<S> { rooms: Vec<Room>, studio: String, work: String, en: bool, pro: bool, store: S }
/// Locales que se pueden cargar sin la licencia, para probar el módulo completo.
pub const TRIAL: usize = 3;
impl<S: Store> App<S> {
    pub fn new(en: bool, pro: bool, store: S) -> Self { let head = store.read("membrete.txt"); let mut head = head.lines(); let mut line = || head.next().unwrap_or("").chars().take(60).collect::<String>(); App { studio: line(), work: line(), rooms: store.read("locales.txt").lines().filter_map(parse).collect(), en, pro, store } }
    pub fn step(&mut self, event: Option<&str>) -> String {
        let en = self.en; let t = |e: &'static str, n: &'static str| if en { n } else { e }; let mut note = String::new();
        if let Some(j) = event.and_then(|e| serde_json::from_str::<serde_json::Value>(e).ok()) {
            match (j["event"].as_str(), j["id"].as_str()) { (Some("text"), _) if label(j["text"].as_str().unwrap_or("")).is_some() => { let (studio, v) = label(j["text"].as_str().unwrap_or("")).unwrap(); if !self.pro { note = t("El informe con el nombre de tu estudio es parte de Pro.", "The report with your studio’s name is part of Pro.").into(); } else { if studio { self.studio = v; } else { self.work = v; } self.store.write("membrete.txt", format!("{}\n{}\n", self.studio, self.work).as_bytes()).ok(); } }
                (Some("text"), _) if !self.pro && self.rooms.len() >= TRIAL => note = t("La prueba permite 3 locales. Con Pro no hay límite.", "The trial allows 3 rooms. Pro has no limit.").into(), (Some("text"), _) => match parse(j["text"].as_str().unwrap_or("")) { Some(r) if self.rooms.len() < 190 => self.rooms.push(r), _ => note = t("No se entendió. Ejemplo: Cocina 3 x 2,40", "Not understood. Example: Kitchen 3 x 2.40").into() }, (_, Some("demo")) if self.rooms.is_empty() => self.rooms = (if en { ["Living room 4.20 x 5", "Bedroom 3.20 x 3.50", "Kitchen 3 x 2.40"] } else { ["Estar 4,20 x 5", "Dormitorio 3,20 x 3,50", "Cocina 3 x 2,40"] }).iter().filter_map(|s| parse(s)).collect(), (_, Some("undo")) => { self.rooms.pop(); }
                (_, Some("pdf")) => note = match self.store.write("superficies.pdf", &pdf(&self.rooms, if self.pro { &self.studio } else { "" }, if self.pro { &self.work } else { "" }, en)) { Ok(_) => t("Informe guardado en superficies.pdf", "Report saved to superficies.pdf").into(), Err(e) => e.to_string() },
                (_, Some("csv")) => note = match self.store.write("superficies.csv", csv(&self.rooms).as_bytes()) { Ok(_) => t("Guardado en superficies.csv", "Saved to superficies.csv").into(), Err(e) => e.to_string() }, _ => {} }
            self.store.write("locales.txt", &self.rooms.iter().map(|r| format!("{} {} x {}\n", r.name, r.a, r.b)).collect::<String>().as_bytes()).ok();
        }
        let loc = |s: String| if en { s } else { s.replace('.', ",") }; let mut l: Vec<String> = self.rooms.iter().map(|r| format!("{}  ·  {}", r.name, loc(format!("{:.2} × {:.2} m  =  {:.2} m²", r.a, r.b, r.a * r.b)))).collect(); l.push(loc(format!("TOTAL  =  {:.2} m²", total(&self.rooms)))); if self.pro { l.push(if self.studio.is_empty() && self.work.is_empty() { t("Para el informe, escribí «Estudio: tu nombre» y «Obra: Casa del lago».", "For the report, type “Studio: your name” and “Project: Lake house”.").into() } else { [&self.studio, &self.work].into_iter().filter(|x| !x.is_empty()).cloned().collect::<Vec<_>>().join("  ·  ") }); } if !note.is_empty() { l.push(note); } if !self.pro { l.push(t("Prueba: hasta 3 locales, con CSV y PDF.", "Trial: up to 3 rooms, with CSV and PDF.").into()); }
        serde_json::json!({"title": t("Superficies", "Areas"), "lines": l, "input": t("Dormitorio 3,20 x 3,50", "Bedroom 3.20 x 3.50"), "buttons": if self.rooms.is_empty() { serde_json::json!([{"id":"demo","label":t("Cargar un ejemplo", "Load an example")}]) } else { serde_json::json!([{"id":"csv","label":t("Guardar CSV", "Save CSV")},{"id":"pdf","label":t("Informe PDF", "PDF report")},{"id":"undo","label":t("Quitar último", "Remove last")}]) }}).to_string()
    }
}
#[cfg(test)] #[test] fn locales() { let r = parse("Dormitorio principal 3,20 x 3,50").unwrap(); assert_eq!((r.name.as_str(), r.a, r.b), ("Dormitorio principal", 3.2, 3.5)); assert_eq!(parse("3x4").unwrap().name, "Local"); assert!(parse("hola").is_none() && parse("a -1 x 2").is_none()); assert!(csv(&[r]).ends_with("\"TOTAL\";;;11,20\n")); }
#[cfg(test)] #[test] fn informe() { let r: Vec<Room> = (0..70).map(|i| Room { name: format!("Baño (n.º {i})"), a: 1234.5, b: 2.0 }).collect(); let p = pdf(&r, "Estudio Ñandú", "Casa del lago", false); assert!(p.starts_with(b"%PDF-1.4") && p.ends_with(b"%%EOF\n")); if let Ok(d) = std::env::var("BLOS_PDF") { std::fs::write(d, &p).unwrap(); } assert!(pdf(&[], "", "", true).len() > 500); }
#[cfg(test)] #[test] fn membrete() {
    #[derive(Default)] struct M(std::cell::RefCell<std::collections::HashMap<String, Vec<u8>>>);
    impl Store for &M { fn read(&self, n: &str) -> String { self.0.borrow().get(n).map(|b| String::from_utf8_lossy(b).into()).unwrap_or_default() } fn write(&self, n: &str, d: &[u8]) -> std::io::Result<()> { self.0.borrow_mut().insert(n.into(), d.to_vec()); Ok(()) } }
    let has = |m: &M, s: &str| m.0.borrow()["superficies.pdf"].windows(s.len()).any(|w| w == s.as_bytes()); let say = |x: &str| format!(r#"{{"event":"text","text":"{x}"}}"#); let pdf = r#"{"event":"button","id":"pdf"}"#;
    let m = M::default(); let mut a = App::new(false, true, &m); a.step(Some(&say("Estudio: Perez"))); a.step(Some(&say("Cocina 3 x 2"))); a.step(Some(pdf)); assert!(has(&m, "Perez") && has(&m, "Cocina")); let mut a = App::new(false, true, &m); assert!(a.step(None).contains("Perez"));
    let mut a = App::new(false, false, &m); assert!(a.step(Some(&say("Obra: Casa"))).contains("parte de Pro")); a.step(Some(pdf)); assert!(!has(&m, "Perez"));
}
