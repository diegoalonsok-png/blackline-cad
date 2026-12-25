use std::{io::{BufRead, Write}, path::PathBuf};
struct Dir(PathBuf);
impl superficies::Store for Dir { fn read(&self, n: &str) -> String { std::fs::read_to_string(self.0.join(n)).unwrap_or_default() } fn write(&self, n: &str, t: &[u8]) -> std::io::Result<()> { std::fs::write(self.0.join(n), t) } }
fn main() {
    let dir = Dir(std::env::var("BLOS_DATA").unwrap_or_else(|_| ".".into()).into()); let mut a = superficies::App::new(std::env::var("BLOS_LANG").is_ok_and(|l| l == "en"), std::env::var("BLOS_PRO").is_ok_and(|l| l == "1"), dir); let show = |s: String| { println!("{s}"); std::io::stdout().flush().ok(); }; show(a.step(None));
    for l in std::io::stdin().lock().lines().map_while(Result::ok) { show(a.step(Some(&l))); }
}
