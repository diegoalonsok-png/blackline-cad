//! Módulo de ejemplo para Blackline OS: un contador que recuerda su valor.
use serde_json::{json, Value};
use std::{env, fs, io::{self, BufRead, Write}, path::PathBuf};

fn main() {
    let en = env::var("BLOS_LANG").is_ok_and(|l| l == "en");
    let t = |es: &str, ing: &str| if en { ing.to_string() } else { es.to_string() };
    let file = PathBuf::from(env::var("BLOS_DATA").unwrap_or_default()).join("contador.txt"); // carpeta propia (permiso «data»)
    let mut n: i64 = fs::read_to_string(&file).ok().and_then(|s| s.trim().parse().ok()).unwrap_or(0);
    let show = |n: i64, note: &str| {
        let mut lines = vec![format!("{}{n}", t("Cuenta: ", "Count: "))];
        if !note.is_empty() { lines.push(note.into()); }
        println!("{}", json!({"title": t("Mi módulo", "My module"), "lines": lines, "input": t("Escribí un número para sumar", "Type a number to add"),
            "buttons": [{"id": "mas", "label": "+1"}, {"id": "cero", "label": t("A cero", "Reset")}]}));
        io::stdout().flush().ok();
    };
    show(n, "");
    for line in io::stdin().lock().lines().map_while(Result::ok) {
        let e: Value = serde_json::from_str(&line).unwrap_or_default();
        let mut note = String::new();
        match (e["event"].as_str(), e["id"].as_str()) {
            (Some("button"), Some("mas")) => n += 1,
            (Some("button"), Some("cero")) => n = 0,
            (Some("text"), _) => match e["text"].as_str().unwrap_or("").trim().parse::<i32>() { Ok(k) => n = n.saturating_add(k as i64), Err(_) => note = t("Eso no es un número", "That is not a number") },
            _ => {}
        }
        fs::write(&file, n.to_string()).ok();
        show(n, &note);
    }
}
