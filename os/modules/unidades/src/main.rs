//! Conversor de unidades. Ejemplo mínimo de módulo: lee eventos y escribe vistas, una por línea.
use std::io::{BufRead, Write};
/// 1 pie = 0,3048 m exactos (acuerdo internacional de 1959).
fn lines(v: f64, en: bool) -> Vec<String> {
    let ft = v / 0.3048; let whole = ft.abs().trunc(); let inch = (ft.abs() - whole) * 12.0;
    let f = |x: f64, d: usize| { let s = format!("{x:.d$}"); if en { s } else { s.replace('.', ",") } };
    let t = |es: &str, e: &str| if en { e.to_string() } else { es.to_string() };
    vec![format!("{} m  =  {} cm  =  {} mm", f(v, 3), f(v * 100.0, 1), f(v * 1000.0, 0)),
        format!("{} m  =  {} {}  ({}{}' {}\")", f(v, 3), f(ft, 4), t("pies", "ft"), if v < 0.0 { "-" } else { "" }, whole, f(inch, 2)),
        format!("{} m²  =  {} {}", f(v, 3), f(v / 0.3048f64.powi(2), 3), t("pies²", "sq ft")),
        format!("{} {}  =  {} m", f(v, 3), t("pies", "ft"), f(v * 0.3048, 4)),
        format!("{} {}  =  {} cm", f(v, 3), t("pulgadas", "in"), f(v * 2.54, 3))]
}
fn main() {
    let en = std::env::var("BLOS_LANG").is_ok_and(|l| l == "en"); let mut v = 1.0;
    let show = |v: f64| { let j = serde_json::json!({"title": if en {"Units"} else {"Unidades"}, "lines": lines(v, en), "input": if en {"Type a value and press Enter"} else {"Escribí un valor y Enter"}}); println!("{j}"); std::io::stdout().flush().ok(); };
    show(v);
    for l in std::io::stdin().lock().lines().map_while(Result::ok) { let j: serde_json::Value = serde_json::from_str(&l).unwrap_or_default(); if j["event"] == "text" { if let Ok(n) = j["text"].as_str().unwrap_or("").trim().replace(',', ".").parse::<f64>() { if n.is_finite() && n.abs() < 1e12 { v = n; } } show(v); } }
}
#[cfg(test)] #[test] fn exactas() { let l = lines(3.048, false); assert!(l[1].contains("10,0000 pies"), "{}", l[1]); assert!(lines(1.0, true)[4].contains("2.540 cm")); }
